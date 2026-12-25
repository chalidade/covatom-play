// covatom-pay: one purchase backend for every play.covatom.com game.
//
// Games and prices live in ../../games.json (the "pay" block of each game). Adding a game there and
// redeploying is all the server needs. Games use the SDK this Worker serves at /sdk.js.
//
//   GET  /sdk.js                          the browser SDK (public key built in)
//   GET  /v1/config?game=slug             prices, perks and which payment methods are on
//   POST /v1/license       {game, key}    Gumroad key or CV- code → signed token
//   POST /v1/borderpay/create {game}      new QRIS / VA / e-wallet payment → {reference, payUrl}
//   GET  /v1/borderpay/status?ref=        poll a payment → {status, game, code?, token?}
//   POST /v1/borderpay/webhook            BorderPay's notification (x-borderpay-token)
//   POST /v1/donate/create {site, amount, path}  a donation (any amount within the site's bounds in
//                                         donations.json) → {reference, payUrl}; status via the same
//                                         /v1/borderpay/status, which then returns only {status, donation}
//   POST /v1/check         {game, key, device}  is a code this device entered before still good? → {status, until?}
//   GET  /admin                           the owner's page for making vouchers
//   POST /v1/admin/vouchers {game, act}   list, create, on, off, license_on, license_off, license_reset
//                                         (Authorization: Bearer <admin password>)
//
// Products that are not games on play.covatom.com (their own site, no portal page) are in ../products.json.
//
// Game prices are the server's; nothing the browser sends sets them. A donation's amount is the donor's
// choice, kept within donations.json's bounds, and unlocks nothing. Keys are Worker secrets.
import games from '../../games.json';
import donations from '../donations.json';
import products from '../products.json';
import ADMIN_PAGE from './admin.html';
import SDK_SOURCE from './sdk.client.js';
import {
  BORDERPAY_API,
  REFERENCE,
  borderpayMode,
  borderpayPaid,
  donationAmount,
  donationReturnUrl,
  gumroadOutcome,
  importPrivateKey,
  licenseCodeFor,
  looksLikeGumroadKey,
  modeOk,
  normaliseCode,
  originAllowed,
  payPageUrl,
  sha256Hex,
  randomVoucher,
  signToken,
  type BorderpayStatus,
  type Entitlement,
  type GumroadVerify,
} from './core';
import { DEVICE, parseVoucher, voucherKey } from './voucher';
import { Vouchers } from './vouchers';

export { Vouchers };

interface PayConfig {
  product: string;
  priceIdr: number;
  priceUsd: string;
  gumroadProductId?: string;
  gumroadUrl?: string;
  perks?: string[];
  maxDevices?: number;
}
interface GameEntry {
  slug: string;
  title: string;
  pay?: PayConfig;
  /** Set for products with a site of their own: buyers go back there. */
  site?: string;
  /** Also takes voucher codes. The game SDK does not know these, so only for sites that call the API themselves. */
  vouchers?: boolean;
}

interface DonationSite {
  slug: string;
  title: string;
  /** The site's origin; return URLs stay on it and it may call the API. */
  site: string;
  minIdr: number;
  maxIdr: number;
}

const DONATIONS = new Map((donations as DonationSite[]).map((d) => [d.slug, d]));
/** Payment records of donations carry this prefix in `game`; they never get a license. */
const DONATION = 'donate:';

const GAMES = new Map([...(games as GameEntry[]), ...(products as GameEntry[])].filter((g) => g.pay).map((g) => [g.slug, g as GameEntry & { pay: PayConfig }]));

interface RateLimit {
  limit(o: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  LICENSES: KVNamespace;
  LIMITER?: RateLimit;
  SITE: string; // https://play.covatom.com — return URLs are SITE/<slug>/
  ALLOWED_ORIGINS: string; // comma separated, besides SITE
  LICENSE_PUBKEY: string; // x.y of the signing key (public)
  GUMROAD_ALLOW_TEST?: string;
  // secrets
  SIGNING_KEY: string;
  BORDERPAY_API_KEY?: string;
  BORDERPAY_WEBHOOK_TOKEN?: string;
  VOUCHERS: DurableObjectNamespace<Vouchers>;
  /** Opens /admin. A secret in production; the test Worker has only its SHA-256 in wrangler.toml. */
  ADMIN_PASSWORD?: string;
  ADMIN_PASSWORD_SHA256?: string;
  /** "true" only on the test Worker: payments are made on a page of our own, without money. */
  SIMULATE_PAYMENTS?: string;
}

/** Never on when a BorderPay key is set. */
const simulated = (env: Env) => env.SIMULATE_PAYMENTS === 'true' && !env.BORDERPAY_API_KEY;
const canPay = (env: Env) => !!borderpayMode(env.BORDERPAY_API_KEY) || simulated(env);

interface PaymentRecord {
  game: string;
  status: 'pending' | 'paid' | 'expired' | 'failed';
  amount: number;
  created: number;
  code?: string;
  method?: string;
  /** The buyer's own device, when the site sent it: it takes the first place of the licence. */
  device?: string;
}

interface LicenseRecord {
  game?: string; // missing on the first test records: neon-blocks
  src: 'borderpay';
  ref: string;
  uses: number;
  /** Devices that sent an id with the code: entering it again takes no extra place. */
  devices?: string[];
  created: number;
  revoked?: boolean;
}

/** What the owner's list shows without reading every licence. */
type LicenseMeta = Pick<LicenseRecord, 'game' | 'ref' | 'uses' | 'created' | 'revoked'>;
async function putLicense(env: Env, code: string, rec: LicenseRecord): Promise<void> {
  const metadata: LicenseMeta = { game: rec.game, ref: rec.ref, uses: rec.uses, created: rec.created, revoked: rec.revoked };
  await env.LICENSES.put(`lic:${code}`, JSON.stringify(rec), { metadata });
}

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

const allowedOrigins = (env: Env) => [env.SITE, ...env.ALLOWED_ORIGINS.split(','), ...[...DONATIONS.values()].map((d) => d.site), ...[...GAMES.values()].flatMap((g) => g.site ?? [])].map((s) => s.trim());

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  if (!originAllowed(origin, allowedOrigins(env))) return {};
  return { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' };
}

function json(req: Request, env: Env, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...cors(req, env) } });
}

async function limited(env: Env, key: string): Promise<boolean> {
  if (!env.LIMITER) return false;
  const { success } = await env.LIMITER.limit({ key });
  return !success;
}

async function readJson<T>(req: Request, cap = 4096): Promise<T | null> {
  const text = await req.text();
  if (text.length > cap) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

const ip = (req: Request) => req.headers.get('cf-connecting-ip') ?? 'unknown';
const maxDevices = (g: PayConfig) => g.maxDevices ?? 5;

let keyCache: { raw: string; key: Promise<CryptoKey> } | null = null;
function signingKey(env: Env): Promise<CryptoKey> {
  if (keyCache?.raw !== env.SIGNING_KEY) keyCache = { raw: env.SIGNING_KEY, key: importPrivateKey(JSON.parse(env.SIGNING_KEY) as JsonWebKey) };
  return keyCache.key;
}

/** Secret material for deriving license codes: the private key's d (never leaves the Worker). */
const codeSecret = (env: Env) => (JSON.parse(env.SIGNING_KEY) as { d: string }).d;

async function issue(env: Env, game: string, src: Entitlement['src'], licenseId: string): Promise<string> {
  const lid = (await sha256Hex(licenseId)).slice(0, 16);
  return signToken({ v: 1, app: game, ent: 'supporter', src, lid, iat: Math.floor(Date.now() / 1000) }, await signingKey(env));
}

// ------------------------------------------------------------------- config

function config(req: Request, env: Env): Response {
  const g = GAMES.get(new URL(req.url).searchParams.get('game') ?? '');
  if (!g) return json(req, env, { error: 'unknown_game' }, 404);
  return json(req, env, {
    game: g.slug,
    title: g.title,
    product: g.pay.product,
    perks: g.pay.perks ?? [],
    priceUsd: g.pay.priceUsd,
    priceIdr: `Rp${g.pay.priceIdr.toLocaleString('id-ID')}`,
    card: !!(g.pay.gumroadUrl && g.pay.gumroadProductId),
    qris: canPay(env),
    vouchers: !!g.vouchers,
    test: simulated(env) || borderpayMode(env.BORDERPAY_API_KEY) === 'test',
    gumroadUrl: g.pay.gumroadUrl ?? null,
    maxDevices: maxDevices(g.pay),
  });
}

const publicHalf = (env: Env) => { const k = JSON.parse(env.SIGNING_KEY) as { x: string; y: string }; return `${k.x}.${k.y}`; };

function sdk(env: Env): Response {
  const body = SDK_SOURCE.replace('__PUBLIC_KEY__', env.LICENSE_PUBKEY || publicHalf(env));
  return new Response(body, {
    headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' },
  });
}

// ------------------------------------------------------------------ license

async function redeem(req: Request, env: Env): Promise<Response> {
  if (await limited(env, `license:${ip(req)}`)) return json(req, env, { error: 'too_many_requests' }, 429);
  const body = await readJson<{ game?: unknown; key?: unknown; device?: unknown }>(req);
  const g = GAMES.get(typeof body?.game === 'string' ? body.game : 'neon-blocks');
  if (!g) return json(req, env, { error: 'unknown_game' }, 404);
  const raw = typeof body?.key === 'string' ? body.key.trim() : '';
  if (!raw || raw.length > 80) return json(req, env, { error: 'invalid' }, 400);

  const device = typeof body?.device === 'string' && DEVICE.test(body.device) ? body.device : null;

  const code = normaliseCode(raw);
  if (code) {
    const rec = await env.LICENSES.get<LicenseRecord>(`lic:${code}`, 'json');
    if (!rec || rec.revoked || (rec.game ?? 'neon-blocks') !== g.slug) return json(req, env, { error: 'invalid' }, 404);
    if (!device || !rec.devices?.includes(device)) {
      if (rec.uses >= maxDevices(g.pay)) return json(req, env, { error: 'too_many_devices' }, 403);
      await putLicense(env, code, { ...rec, uses: rec.uses + 1, ...(device ? { devices: [...(rec.devices ?? []), device] } : {}) });
    }
    return json(req, env, { token: await issue(env, g.slug, 'borderpay', code), code });
  }

  if (looksLikeGumroadKey(raw) && g.pay.gumroadProductId) {
    const form = new URLSearchParams({ product_id: g.pay.gumroadProductId, license_key: raw, increment_uses_count: 'true' });
    const res = await fetch('https://api.gumroad.com/v2/licenses/verify', { method: 'POST', body: form, signal: AbortSignal.timeout(10_000) });
    if (res.status >= 500) return json(req, env, { error: 'try_again' }, 502);
    const r = (await res.json().catch(() => ({}))) as GumroadVerify;
    const outcome = gumroadOutcome(r, g.pay.gumroadProductId, maxDevices(g.pay), env.GUMROAD_ALLOW_TEST === 'true');
    if (outcome !== 'ok') return json(req, env, { error: outcome }, outcome === 'invalid' ? 404 : 403);
    return json(req, env, { token: await issue(env, g.slug, 'gumroad', raw.toUpperCase()) });
  }

  if (g.vouchers && device && voucherKey(raw)) {
    // No token: the SDK reads any token as bought for good. `until` is null (forever) or a moment in ms.
    const r = await vouchers(env).claim(g.slug, raw, device, Date.now());
    return r.ok ? json(req, env, { voucher: true, code: r.code, until: r.until }) : json(req, env, { error: r.error }, r.error === 'invalid' ? 404 : 403);
  }

  return json(req, env, { error: 'invalid' }, 400);
}

const vouchers = (env: Env) => env.VOUCHERS.get(env.VOUCHERS.idFromName('all'));

/** Asked now and then by a site that already opened something, so a code that was turned off stops working there too. */
async function check(req: Request, env: Env): Promise<Response> {
  if (await limited(env, `check:${ip(req)}`)) return json(req, env, { error: 'too_many_requests' }, 429);
  const body = await readJson<{ game?: unknown; key?: unknown; device?: unknown }>(req);
  const g = GAMES.get(typeof body?.game === 'string' ? body.game : '');
  const raw = typeof body?.key === 'string' ? body.key.trim() : '';
  if (!g || !raw || raw.length > 80) return json(req, env, { error: 'invalid' }, 400);
  const code = normaliseCode(raw);
  if (code) {
    const rec = await env.LICENSES.get<LicenseRecord>(`lic:${code}`, 'json');
    // KV may not know a brand new code everywhere yet: that is "unknown", never "revoked".
    return json(req, env, !rec || (rec.game ?? 'neon-blocks') !== g.slug ? { status: 'unknown' } : rec.revoked ? { status: 'revoked' } : { status: 'ok', until: null });
  }
  if (!g.vouchers || typeof body?.device !== 'string' || !DEVICE.test(body.device)) return json(req, env, { status: 'unknown' });
  return json(req, env, await vouchers(env).check(g.slug, raw, body.device, Date.now()));
}

// -------------------------------------------------------------------- admin

async function adminOk(req: Request, env: Env): Promise<boolean> {
  const got = /^Bearer (.{8,200})$/.exec(req.headers.get('authorization') ?? '')?.[1];
  const want = env.ADMIN_PASSWORD_SHA256 || (env.ADMIN_PASSWORD ? await sha256Hex(env.ADMIN_PASSWORD) : '');
  return !!got && !!want && tokenOk(await sha256Hex(got), want);
}

/** Every licence sold for one product, newest first. The list may lag a minute behind (KV). */
async function listLicenses(env: Env, game: string) {
  const out: { code: string; ref: string; uses: number; created: number; off: boolean }[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const r = await env.LICENSES.list<LicenseMeta>({ prefix: 'lic:', cursor });
    for (const k of r.keys) {
      // Licences from before the list existed have no metadata.
      const m = k.metadata ?? (await env.LICENSES.get<LicenseRecord>(k.name, 'json'));
      if (m && (m.game ?? 'neon-blocks') === game) out.push({ code: k.name.slice(4), ref: m.ref, uses: m.uses, created: m.created, off: !!m.revoked });
    }
    if (r.list_complete) break;
    cursor = r.cursor;
  }
  return out.sort((a, b) => b.created - a.created);
}

/** Only called from /admin on this same origin, so it sends no CORS headers. */
async function admin(req: Request, env: Env): Promise<Response> {
  const say = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: JSON_HEADERS });
  if (await limited(env, `admin:${ip(req)}`)) return say({ error: 'too_many_requests' }, 429);
  if (!env.ADMIN_PASSWORD && !env.ADMIN_PASSWORD_SHA256) return say({ error: 'not_configured' }, 503);
  if (!(await adminOk(req, env))) return say({ error: 'wrong_password' }, 401);
  const b = await readJson<Record<string, unknown>>(req);
  const g = GAMES.get(typeof b?.game === 'string' ? b.game : '');
  if (!b || !g?.vouchers) return say({ error: 'unknown_game' }, 404);
  const db = vouchers(env);
  if (b.act === 'create') {
    const n = parseVoucher(b, randomVoucher(), Date.now());
    if (!n) return say({ error: 'bad_voucher' }, 400);
    if (!(await db.create(g.slug, n, Date.now()))) return say({ error: 'code_taken' }, 409);
    return say({ ok: true, code: n.code });
  }
  if (b.act === 'on' || b.act === 'off') return (await db.turn(g.slug, String(b.code), b.act === 'off')) ? say({ ok: true }) : say({ error: 'not_found' }, 404);
  if (b.act === 'list') return say({ vouchers: await db.list(g.slug), licenses: await listLicenses(env, g.slug), maxDevices: maxDevices(g.pay) });
  if (b.act === 'license_on' || b.act === 'license_off' || b.act === 'license_reset') {
    const code = normaliseCode(String(b.code)), rec = code ? await env.LICENSES.get<LicenseRecord>(`lic:${code}`, 'json') : null;
    if (!code || !rec || (rec.game ?? 'neon-blocks') !== g.slug) return say({ error: 'not_found' }, 404);
    const next: LicenseRecord = b.act === 'license_reset' ? { ...rec, uses: 0, devices: [] } : { ...rec, revoked: b.act === 'license_off' };
    await putLicense(env, code, next);
    return say({ license: { code, ref: next.ref, uses: next.uses, created: next.created, off: !!next.revoked } });
  }
  return say({ error: 'invalid' }, 400);
}

function adminPage(env: Env): Response {
  const list = [...GAMES.values()].filter((g) => g.vouchers).map((g) => `<option value="${g.slug}">${g.title}</option>`).join('');
  const page = ADMIN_PAGE.replace('__GAMES__', list).replace('__TEST__', simulated(env) ? '<p class="test">Versi uji. Voucher di sini hanya berlaku di situs uji.</p>' : '');
  return new Response(page, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'" },
  });
}

// ---------------------------------------------------------------- BorderPay

async function bp<T>(env: Env, path: string, init?: RequestInit): Promise<{ status: number; data: T | null }> {
  const res = await fetch(`${BORDERPAY_API}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${env.BORDERPAY_API_KEY ?? ''}`, accept: 'application/json', 'content-type': 'application/json' },
    redirect: 'manual', // Workers support only follow|manual; a 3xx counts as an error below
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => null)) as T | null;
  return { status: res.status, data };
}

async function createPayment(req: Request, env: Env): Promise<Response> {
  if (!canPay(env)) return json(req, env, { error: 'not_configured' }, 503);
  if (await limited(env, `create:${ip(req)}`)) return json(req, env, { error: 'too_many_requests' }, 429);
  const body = await readJson<{ game?: unknown; device?: unknown }>(req);
  const g = GAMES.get(typeof body?.game === 'string' ? body.game : 'neon-blocks');
  if (!g) return json(req, env, { error: 'unknown_game' }, 404);
  const amount = g.pay.priceIdr;
  if (!Number.isSafeInteger(amount) || amount <= 0) return json(req, env, { error: 'not_configured' }, 503);

  const reference = crypto.randomUUID();
  // A product with a site of its own: back to the page that asked when it is one of ours (a preview), else to that site.
  const origin = req.headers.get('origin') ?? '';
  const returnUrl = g.site ? new URL('/', originAllowed(origin, allowedOrigins(env)) ? origin : g.site) : new URL(`/${g.slug}/`, env.SITE);
  returnUrl.searchParams.set('bp', reference);
  const device = typeof body?.device === 'string' && DEVICE.test(body.device) ? body.device : undefined;
  const rec: PaymentRecord = { game: g.slug, status: 'pending', amount, created: Date.now(), device };
  // Kept 30 days: long enough for a virtual account to be paid and the buyer to come back.
  await env.LICENSES.put(`bp:${reference}`, JSON.stringify(rec), { expirationTtl: 30 * 86400 });

  if (simulated(env)) {
    await env.LICENSES.put(`sim:${reference}`, returnUrl.toString(), { expirationTtl: 86400 });
    return json(req, env, { reference, payUrl: new URL(`/uji/bayar?ref=${reference}`, req.url).toString(), amount });
  }

  const r = await bp<{ pay_url?: string }>(env, '/payments', {
    method: 'POST',
    body: JSON.stringify({ amount, reference_id: reference, return_url: returnUrl.toString() }),
  });
  if (r.status < 200 || r.status >= 300) {
    console.error('borderpay create', r.status, JSON.stringify(r.data).slice(0, 300));
    return json(req, env, { error: 'gateway_error' }, 502);
  }
  return json(req, env, { reference, payUrl: payPageUrl(r.data, reference), amount });
}

async function createDonation(req: Request, env: Env): Promise<Response> {
  if (!borderpayMode(env.BORDERPAY_API_KEY)) return json(req, env, { error: 'not_configured' }, 503);
  if (await limited(env, `create:${ip(req)}`)) return json(req, env, { error: 'too_many_requests' }, 429);
  const body = await readJson<{ site?: unknown; amount?: unknown; path?: unknown }>(req);
  const d = DONATIONS.get(typeof body?.site === 'string' ? body.site : '');
  if (!d) return json(req, env, { error: 'unknown_site' }, 404);
  const amount = donationAmount(body?.amount, d.minIdr, d.maxIdr);
  if (amount === null) return json(req, env, { error: 'bad_amount', min: d.minIdr, max: d.maxIdr }, 400);
  const reference = crypto.randomUUID();
  const returnUrl = donationReturnUrl(d.site, body?.path, reference);
  if (!returnUrl) return json(req, env, { error: 'bad_path' }, 400);

  const rec: PaymentRecord = { game: DONATION + d.slug, status: 'pending', amount, created: Date.now() };
  await env.LICENSES.put(`bp:${reference}`, JSON.stringify(rec), { expirationTtl: 30 * 86400 });
  const r = await bp<{ pay_url?: string }>(env, '/payments', {
    method: 'POST',
    body: JSON.stringify({ amount, reference_id: reference, return_url: returnUrl }),
  });
  if (r.status < 200 || r.status >= 300) {
    console.error('borderpay donate', r.status, JSON.stringify(r.data).slice(0, 300));
    return json(req, env, { error: 'gateway_error' }, 502);
  }
  return json(req, env, { reference, payUrl: payPageUrl(r.data, reference), amount });
}

/** The test Worker's stand-in for BorderPay's answer. */
async function simulatedStatus(env: Env, rec: PaymentRecord, reference: string): Promise<{ status: number; data: BorderpayStatus | null }> {
  const status = (await env.LICENSES.get(`simdone:${reference}`)) ?? 'pending';
  return { status: 200, data: { reference_id: reference, order_amount: rec.amount, status, method: 'uji' } };
}

/** The test Worker's stand-in for BorderPay's payment page. Exists only while payments are simulated. */
async function simulatedPay(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url), ref = url.searchParams.get('ref') ?? '';
  const back = REFERENCE.test(ref) ? await env.LICENSES.get(`sim:${ref}`) : null;
  if (!back) return new Response('Pembayaran uji tidak ditemukan.', { status: 404 });
  if (req.method === 'POST') {
    await env.LICENSES.put(`simdone:${ref}`, url.searchParams.get('hasil') === 'lunas' ? 'paid' : 'failed', { expirationTtl: 86400 });
    return new Response(null, { status: 303, headers: { location: back } });
  }
  const button = (hasil: string, text: string) => `<form method="post" action="/uji/bayar?ref=${ref}&amp;hasil=${hasil}"><button>${text}</button></form>`;
  return new Response(`<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Pembayaran uji</title><style>body{font:17px/1.5 system-ui;max-width:420px;margin:12vh auto;padding:0 20px}button{width:100%;min-height:52px;margin-top:12px;font:600 17px system-ui}</style><h1>Pembayaran uji</h1><p>Ini pengganti halaman BorderPay. Tidak ada uang yang dibayar.</p>${button('lunas', 'Anggap sudah dibayar')}${button('batal', 'Batalkan')}</html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

/** Asks BorderPay about a payment and records it as paid (with its license) when it truly is. */
async function refresh(env: Env, reference: string): Promise<PaymentRecord | null> {
  const stored = await env.LICENSES.get<PaymentRecord>(`bp:${reference}`, 'json');
  if (!stored) return null;
  const rec: PaymentRecord = { ...stored, game: stored.game ?? 'neon-blocks' };
  const donation = rec.game.startsWith(DONATION);
  if (rec.status === 'paid' && (rec.code || donation)) return rec;
  const r = simulated(env) ? await simulatedStatus(env, rec, reference) : await bp<BorderpayStatus>(env, `/payments/${encodeURIComponent(reference)}`);
  if (r.status === 404 || !r.data) return rec;
  if (donation && borderpayPaid(r.data, reference, rec.amount)) {
    const paid: PaymentRecord = { ...rec, status: 'paid', method: typeof r.data.method === 'string' ? r.data.method.slice(0, 30) : undefined };
    await env.LICENSES.put(`bp:${reference}`, JSON.stringify(paid), { expirationTtl: 30 * 86400 });
    return paid;
  }
  if (borderpayPaid(r.data, reference, rec.amount)) {
    const code = await licenseCodeFor(reference, codeSecret(env));
    const lic = await env.LICENSES.get<LicenseRecord>(`lic:${code}`, 'json');
    if (!lic) await putLicense(env, code, { game: rec.game, src: 'borderpay', ref: reference, uses: rec.device ? 1 : 0, ...(rec.device ? { devices: [rec.device] } : {}), created: Date.now() });
    const paid: PaymentRecord = { ...rec, status: 'paid', code, method: typeof r.data.method === 'string' ? r.data.method.slice(0, 30) : undefined };
    await env.LICENSES.put(`bp:${reference}`, JSON.stringify(paid));
    return paid;
  }
  if (r.data.status === 'expired' || r.data.status === 'failed') {
    const done: PaymentRecord = { ...rec, status: r.data.status };
    await env.LICENSES.put(`bp:${reference}`, JSON.stringify(done), { expirationTtl: 7 * 86400 });
    return done;
  }
  return rec;
}

async function paymentStatus(req: Request, env: Env): Promise<Response> {
  const ref = new URL(req.url).searchParams.get('ref') ?? '';
  if (!REFERENCE.test(ref)) return json(req, env, { error: 'invalid' }, 400);
  if (await limited(env, `status:${ip(req)}`)) return json(req, env, { error: 'too_many_requests' }, 429);
  const rec = await refresh(env, ref);
  if (!rec) return json(req, env, { error: 'not_found' }, 404);
  if (rec.game.startsWith(DONATION)) return json(req, env, { status: rec.status, donation: true });
  if (rec.status !== 'paid' || !rec.code) return json(req, env, { status: rec.status, game: rec.game });
  // The reference is a random UUID only the buyer's browser knows: it can fetch its code and a token.
  return json(req, env, { status: 'paid', game: rec.game, code: rec.code, token: await issue(env, rec.game, 'borderpay', rec.code) });
}

async function tokenOk(got: string | null, want: string | undefined): Promise<boolean> {
  if (!want || !got) return false;
  const [a, b] = await Promise.all([sha256Hex(got), sha256Hex(want)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function webhook(req: Request, env: Env): Promise<Response> {
  if (!(await tokenOk(req.headers.get('x-borderpay-token'), env.BORDERPAY_WEBHOOK_TOKEN))) return new Response('unauthorized', { status: 401 });
  const body = await readJson<{ event?: unknown; mode?: unknown; data?: { reference_id?: unknown } }>(req, 100_000);
  if (!body) return new Response('bad body', { status: 400 });
  if (!modeOk(req.headers.get('x-borderpay-mode'), body.mode, borderpayMode(env.BORDERPAY_API_KEY))) return new Response('wrong mode', { status: 403 });
  const ref = typeof body.data?.reference_id === 'string' ? body.data.reference_id : '';
  if (!REFERENCE.test(ref)) return Response.json({ ok: true, ignored: true });
  try {
    // The body is only a hint: refresh() asks BorderPay itself and checks the amount.
    const rec = await refresh(env, ref);
    return Response.json({ ok: true, status: rec?.status ?? 'unknown' });
  } catch (e) {
    console.error('borderpay webhook', e);
    return Response.json({ error: 'retry' }, { status: 500 });
  }
}

// ------------------------------------------------------------------- router

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req, env) });
    try {
      if (req.method === 'GET' && url.pathname === '/sdk.js') return sdk(env);
      if (req.method === 'GET' && url.pathname === '/v1/config') return config(req, env);
      if (req.method === 'POST' && url.pathname === '/v1/license') return await redeem(req, env);
      if (req.method === 'POST' && url.pathname === '/v1/borderpay/create') return await createPayment(req, env);
      if (req.method === 'POST' && url.pathname === '/v1/donate/create') return await createDonation(req, env);
      if (req.method === 'GET' && url.pathname === '/v1/borderpay/status') return await paymentStatus(req, env);
      if (req.method === 'POST' && url.pathname === '/v1/borderpay/webhook') return await webhook(req, env);
      if (req.method === 'GET' && url.pathname === '/health') return Response.json({ ok: true, borderpay: borderpayMode(env.BORDERPAY_API_KEY) ?? 'off', games: [...GAMES.keys()], donations: [...DONATIONS.keys()] });
      if (req.method === 'POST' && url.pathname === '/v1/check') return await check(req, env);
      if (req.method === 'GET' && url.pathname === '/admin') return adminPage(env);
      if (req.method === 'POST' && url.pathname === '/v1/admin/vouchers') return await admin(req, env);
      if (simulated(env) && url.pathname === '/uji/bayar') return await simulatedPay(req, env);
      return json(req, env, { error: 'not_found' }, 404);
    } catch (e) {
      console.error(url.pathname, e);
      return json(req, env, { error: 'server_error' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
