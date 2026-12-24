import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ipKey } from '../src/core';
import worker, { type Env } from '../src/index';

// The Worker against an in-memory KV and a BorderPay that says every payment is paid.
let kv: Map<string, string>;
let env: Env;

beforeEach(async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  kv = new Map();
  env = {
    LICENSES: {
      get: async (k: string) => JSON.parse(kv.get(k) ?? 'null'),
      put: async (k: string, v: string) => void kv.set(k, v),
    } as unknown as KVNamespace,
    SITE: 'https://play.covatom.com',
    ALLOWED_ORIGINS: '',
    LICENSE_PUBKEY: '',
    SIGNING_KEY: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)),
    BORDERPAY_API_KEY: 'bp_live_x',
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
    init?.method === 'POST' ? Response.json({}) : Response.json({ status: 'paid', reference_id: url.split('/').pop(), order_amount: 79000 }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const call = async (path: string, body?: unknown) => {
  const res = await worker.fetch(new Request(`https://pay${path}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}), env);
  return { http: res.status, ...((await res.json()) as { reference?: string; status?: string; code?: string; token?: string; error?: string }) };
};
const buy = async () => `/v1/borderpay/status?ref=${(await call('/v1/borderpay/create', { game: 'neon-blocks' })).reference}`;

it('counts status and license activations against one device limit', async () => {
  const status = await buy();
  const { code } = await call(status);
  for (let i = 0; i < 2; i++) expect((await call(status)).token).toBeTruthy();
  for (let i = 0; i < 2; i++) expect((await call('/v1/license', { game: 'neon-blocks', key: code })).token).toBeTruthy();
  expect(await call(status)).toEqual({ http: 200, status: 'failed', game: 'neon-blocks', error: 'too_many_devices' });
  expect((await call('/v1/license', { game: 'neon-blocks', key: code })).http).toBe(403);
});

it('gives no token for a revoked code', async () => {
  const status = await buy();
  const { code } = await call(status);
  kv.set(`lic:${code}`, JSON.stringify({ ...JSON.parse(kv.get(`lic:${code}`)!), revoked: true }));
  expect(await call(status)).toMatchObject({ status: 'failed', error: 'revoked' });
  expect((await call('/v1/license', { game: 'neon-blocks', key: code })).http).toBe(404);
});

it('keeps the buyer polling while the license is not visible yet', async () => {
  const status = await buy();
  const { code } = await call(status);
  kv.delete(`lic:${code}`);
  const r = await call(status);
  expect(r.status).toBe('pending');
  expect(r.token).toBeUndefined();
});

it('counts an IPv6 /64 as one address', () => {
  expect(ipKey('2001:db8:1:1::5')).toBe(ipKey('2001:0DB8:1:1:aaaa:bbbb:cccc:dddd'));
  expect(ipKey('2001:db8:1:1::5')).not.toBe(ipKey('2001:db8:1:2::5'));
  expect(ipKey('::1')).toBe('0:0:0:0');
  expect(ipKey('9.9.9.9')).toBe('9.9.9.9');
});

it('the SDK keeps a payment through an early 404 and drops one that stays 404', async () => {
  const ref = '11111111-1111-4111-8111-111111111111';
  const key = 'covatom-pay:neon-blocks:ref';
  const saved = new Map([[key, JSON.stringify(ref)]]);
  vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v), removeItem: (k: string) => saved.delete(k) });
  vi.stubGlobal('window', { location: { href: 'https://play.covatom.com/neon-blocks/' } });
  vi.stubGlobal('fetch', async () => Response.json({ error: 'not_found' }, { status: 404 }));
  vi.useFakeTimers();
  // @ts-expect-error plain JS, declared as text for the Worker bundle
  const { CovatomPay } = await import('../src/sdk.client.js');
  await CovatomPay.init({ game: 'neon-blocks' });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(saved.has(key)).toBe(true);
  await vi.advanceTimersByTimeAsync(40_000);
  expect(saved.has(key)).toBe(false);
});
