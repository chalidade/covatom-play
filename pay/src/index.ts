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
//
// Game prices are the server's; nothing the browser sends sets them. A donation's amount is the donor's
// choice, kept within donations.json's bounds, and unlocks nothing. Keys are Worker secrets.
import games from '../../games.json';
import donations from '../donations.json';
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
  ipKey,
  licenseCodeFor,
  looksLikeGumroadKey,
  modeOk,
  normaliseCode,
  payPageUrl,
  sha256Hex,
  signToken,
  type BorderpayStatus,
  type Entitlement,
  type GumroadVerify,
} from './core';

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

const GAMES = new Map((games as GameEntry[]).filter((g) => g.pay).map((g) => [g.slug, g as GameEntry & { pay: PayConfig }]));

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
}

interface PaymentRecord {
  game: string;
  status: 'pending' | 'paid' | 'expired' | 'failed';
  amount: number;
  created: number;
  code?: string;
  method?: string;
}

interface LicenseRecord {
  game?: string; // missing on the first test records: neon-blocks
  src: 'borderpay';
  ref: string;
  uses: number;
  created: number;
  revoked?: boolean;
}

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const allowed = [env.SITE, ...env.ALLOWED_ORIGINS.split(','), ...[...DONATIONS.values()].map((d) => d.site)].map((s) => s.trim());
  if (!allowed.includes(origin)) return {};
  return { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'origin' };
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

const ip = (req: Request) => ipKey(req.headers.get('cf-connecting-ip') ?? 'unknown');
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
    qris: !!borderpayMode(env.BORDERPAY_API_KEY),
    gumroadUrl: g.pay.gumroadUrl ?? null,
    maxDevices: maxDevices(g.pay),
  });
}

function sdk(env: Env): Response {
  const body = SDK_SOURCE.replace('__PUBLIC_KEY__', env.LICENSE_PUBKEY);
  return new Response(body, {
    headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' },
  });
}

// ------------------------------------------------------------------ license

/**
 * Uses one of a code's devices and signs its token; or why not.
 * shortcut: KV has no atomic add, so activations at the same moment can pass the limit; move the count
 * to a Durable Object if codes get shared around.
 */
async function activate(env: Env, code: string, g: GameEntry & { pay: PayConfig }): Promise<{ token: string } | { error: 'invalid' | 'revoked' | 'too_many_devices' }> {
  const rec = await env.LICENSES.get<LicenseRecord>(`lic:${code}`, 'json');
  if (!rec || (rec.game ?? 'neon-blocks') !== g.slug) return { error: 'invalid' };
  if (rec.revoked) return { error: 'revoked' };
  if (rec.uses >= maxDevices(g.pay)) return { error: 'too_many_devices' };
  await env.LICENSES.put(`lic:${code}`, JSON.stringify({ ...rec, uses: rec.uses + 1 }));
  return { token: await issue(env, g.slug, 'borderpay', code) };
}

async function redeem(req: Request, env: Env): Promise<Response> {
  if (await limited(env, `license:${ip(req)}`)) return json(req, env, { error: 'too_many_requests' }, 429);
  const body = await readJson<{ game?: unknown; key?: unknown }>(req);
  const g = GAMES.get(typeof body?.game === 'string' ? body.game : 'neon-blocks');
  if (!g) return json(req, env, { error: 'unknown_game' }, 404);
  const raw = typeof body?.key === 'string' ? body.key.trim() : '';
  if (!raw || raw.length > 80) return json(req, env, { error: 'invalid' }, 400);

  const code = normaliseCode(raw);
  if (code) {
    const r = await activate(env, code, g);
    if ('token' in r) return json(req, env, { token: r.token, code });
    return r.error === 'too_many_devices' ? json(req, env, { error: r.error }, 403) : json(req, env, { error: 'invalid' }, 404);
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

  return json(req, env, { error: 'invalid' }, 400);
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
  if (!borderpayMode(env.BORDERPAY_API_KEY)) return json(req, env, { error: 'not_configured' }, 503);
  if (await limited(env, `create:${ip(req)}`)) return json(req, env, { error: 'too_many_requests' }, 429);
  const body = await readJson<{ game?: unknown }>(req);
  const g = GAMES.get(typeof body?.game === 'string' ? body.game : 'neon-blocks');
  if (!g) return json(req, env, { error: 'unknown_game' }, 404);
  const amount = g.pay.priceIdr;
  if (!Number.isSafeInteger(amount) || amount <= 0) return json(req, env, { error: 'not_configured' }, 503);

  const reference = crypto.randomUUID();
  const returnUrl = new URL(`/${g.slug}/`, env.SITE);
  returnUrl.searchParams.set('bp', reference);
  const rec: PaymentRecord = { game: g.slug, status: 'pending', amount, created: Date.now() };
  // Kept 30 days: long enough for a virtual account to be paid and the buyer to come back.
  await env.LICENSES.put(`bp:${reference}`, JSON.stringify(rec), { expirationTtl: 30 * 86400 });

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

/** Asks BorderPay about a payment and records it as paid (with its license) when it truly is. */
async function refresh(env: Env, reference: string): Promise<PaymentRecord | null> {
  const stored = await env.LICENSES.get<PaymentRecord>(`bp:${reference}`, 'json');
  if (!stored) return null;
  const rec: PaymentRecord = { ...stored, game: stored.game ?? 'neon-blocks' };
  const donation = rec.game.startsWith(DONATION);
  if (rec.status === 'paid' && (rec.code || donation)) return rec;
  const r = await bp<BorderpayStatus>(env, `/payments/${encodeURIComponent(reference)}`);
  if (r.status === 404 || !r.data) return rec;
  if (donation && borderpayPaid(r.data, reference, rec.amount)) {
    const paid: PaymentRecord = { ...rec, status: 'paid', method: typeof r.data.method === 'string' ? r.data.method.slice(0, 30) : undefined };
    await env.LICENSES.put(`bp:${reference}`, JSON.stringify(paid), { expirationTtl: 30 * 86400 });
    return paid;
  }
  if (borderpayPaid(r.data, reference, rec.amount)) {
    const code = await licenseCodeFor(reference, codeSecret(env));
    const lic = await env.LICENSES.get<LicenseRecord>(`lic:${code}`, 'json');
    if (!lic) await env.LICENSES.put(`lic:${code}`, JSON.stringify({ game: rec.game, src: 'borderpay', ref: reference, uses: 0, created: Date.now() } satisfies LicenseRecord));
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
  const g = GAMES.get(rec.game);
  if (!g) return json(req, env, { error: 'unknown_game' }, 404);
  // The reference is a random UUID only the buyer's browser knows: it can fetch its code and a token.
  const r = await activate(env, rec.code, g);
  if ('token' in r) return json(req, env, { status: 'paid', game: rec.game, code: rec.code, token: r.token });
  // 'failed' ends the SDK's polling. A license not visible yet (KV lag) is worth another poll.
  if (r.error === 'invalid') return json(req, env, { status: 'pending', game: rec.game });
  return json(req, env, { status: 'failed', game: rec.game, error: r.error });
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
      return json(req, env, { error: 'not_found' }, 404);
    } catch (e) {
      console.error(url.pathname, e);
      return json(req, env, { error: 'server_error' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
