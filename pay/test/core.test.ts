import { describe, expect, it } from 'vitest';
import {
  borderpayMode,
  borderpayPaid,
  gumroadOutcome,
  importPrivateKey,
  importPublicKey,
  licenseCodeFor,
  looksLikeGumroadKey,
  modeOk,
  normaliseCode,
  payPageUrl,
  signToken,
  verifyToken,
  type Entitlement,
} from '../src/core';

async function keys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { priv: await importPrivateKey(jwk), pub: await importPublicKey(jwk.x!, jwk.y!) };
}

const ent: Entitlement = { v: 1, app: 'neon-blocks', ent: 'supporter', src: 'borderpay', lid: 'abc', iat: 1 };

describe('entitlement tokens', () => {
  it('verifies a token signed with the matching key', async () => {
    const k = await keys();
    const t = await signToken(ent, k.priv);
    expect(await verifyToken(t, k.pub, 'neon-blocks')).toEqual(ent);
  });

  it('rejects other keys, other apps and edited payloads', async () => {
    const k = await keys();
    const other = await keys();
    const t = await signToken(ent, k.priv);
    expect(await verifyToken(t, other.pub, 'neon-blocks')).toBeNull();
    expect(await verifyToken(t, k.pub, 'other-game')).toBeNull();
    const [h, , sig] = t.split('.');
    const forged = btoa(JSON.stringify({ ...ent, src: 'gumroad' })).replace(/=+$/, '');
    expect(await verifyToken(`${h}.${forged}.${sig}`, k.pub, 'neon-blocks')).toBeNull();
    expect(await verifyToken('garbage', k.pub, 'neon-blocks')).toBeNull();
  });
});

describe('license codes', () => {
  it('derives the same readable code for the same payment', async () => {
    const a = await licenseCodeFor('ref-1', 'secret');
    expect(a).toMatch(/^CV-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(await licenseCodeFor('ref-1', 'secret')).toBe(a);
    expect(await licenseCodeFor('ref-2', 'secret')).not.toBe(a);
    expect(await licenseCodeFor('ref-1', 'other')).not.toBe(a);
  });

  it('normalises what players type', () => {
    expect(normaliseCode(' cv-ab12-cd34-ef56 ')).toBe('CV-AB12-CD34-EF56');
    expect(normaliseCode('CVAB12CD34EF56')).toBe('CV-AB12-CD34-EF56');
    expect(normaliseCode('CV-OOII-LLLL-0000')).toBe('CV-0011-1111-0000');
    expect(normaliseCode('CV-AB12-CD34-EF5U')).toBeNull();
    expect(normaliseCode('hello')).toBeNull();
  });

  it('recognises Gumroad keys', () => {
    expect(looksLikeGumroadKey('85DB562A-C11D4B06-A2335A6B-8C079166')).toBe(true);
    expect(looksLikeGumroadKey('CV-AB12-CD34-EF56')).toBe(false);
  });
});

describe('BorderPay checks', () => {
  it('reads key modes', () => {
    expect(borderpayMode('bp_test_x')).toBe('test');
    expect(borderpayMode('bp_live_x')).toBe('live');
    expect(borderpayMode('sk_x')).toBeNull();
    expect(borderpayMode(undefined)).toBeNull();
  });

  it('counts a payment only when paid for exactly our amount and reference', () => {
    expect(borderpayPaid({ status: 'paid', reference_id: 'r', order_amount: 79000 }, 'r', 79000)).toBe(true);
    expect(borderpayPaid({ status: 'paid', reference_id: 'r', order_amount: 1000 }, 'r', 79000)).toBe(false);
    expect(borderpayPaid({ status: 'paid', reference_id: 'x', order_amount: 79000 }, 'r', 79000)).toBe(false);
    expect(borderpayPaid({ status: 'pending', reference_id: 'r', order_amount: 79000 }, 'r', 79000)).toBe(false);
  });

  it('only trusts BorderPay pay pages', () => {
    expect(payPageUrl({ pay_url: 'https://borderpay.id/pay/abc' }, 'r')).toBe('https://borderpay.id/pay/abc');
    expect(payPageUrl({ pay_url: 'https://evil.example/pay' }, 'r')).toBe('https://borderpay.id/pay/r');
  });

  it('matches webhook mode to the key', () => {
    expect(modeOk('live', 'live', 'live')).toBe(true);
    expect(modeOk('test', undefined, 'live')).toBe(false);
    expect(modeOk(null, undefined, 'live')).toBe(false);
  });
});

describe('Gumroad checks', () => {
  const ok = { success: true, uses: 1, purchase: { product_id: 'p1' } };
  it('accepts a valid purchase and refuses the rest', () => {
    expect(gumroadOutcome(ok, 'p1', 5, false)).toBe('ok');
    expect(gumroadOutcome({ ...ok, purchase: { product_id: 'p2' } }, 'p1', 5, false)).toBe('invalid');
    expect(gumroadOutcome({ ...ok, purchase: { product_id: 'p1', refunded: true } }, 'p1', 5, false)).toBe('refunded');
    expect(gumroadOutcome({ ...ok, uses: 6 }, 'p1', 5, false)).toBe('too_many_devices');
    expect(gumroadOutcome({ ...ok, purchase: { product_id: 'p1', test: true } }, 'p1', 5, false)).toBe('invalid');
    expect(gumroadOutcome({ success: false }, 'p1', 5, false)).toBe('invalid');
  });
});

describe('old NB- codes', () => {
  it('still normalise', () => {
    expect(normaliseCode('nb-ab12-cd34-ef56')).toBe('NB-AB12-CD34-EF56');
  });
});

describe('donations', () => {
  it('accepts whole rupiah within the bounds only', async () => {
    const { donationAmount } = await import('../src/core');
    expect(donationAmount(25000, 5000, 2000000)).toBe(25000);
    expect(donationAmount('10000', 5000, 2000000)).toBe(10000);
    expect(donationAmount(4999, 5000, 2000000)).toBeNull();
    expect(donationAmount(2000001, 5000, 2000000)).toBeNull();
    expect(donationAmount(10000.5, 5000, 2000000)).toBeNull();
    expect(donationAmount('1e5', 5000, 2000000)).toBeNull();
    expect(donationAmount(undefined, 5000, 2000000)).toBeNull();
  });

  it('keeps the return URL on the donation site', async () => {
    const { donationReturnUrl } = await import('../src/core');
    const site = 'https://lab.covatom.com';
    expect(donationReturnUrl(site, '/id/compress-pdf/', 'r1')).toBe('https://lab.covatom.com/id/compress-pdf/?bp=r1');
    expect(donationReturnUrl(site, '/x/?q=a&bp=old#top', 'r2')).toBe('https://lab.covatom.com/x/?q=a&bp=r2');
    expect(donationReturnUrl(site, undefined, 'r3')).toBe('https://lab.covatom.com/?bp=r3');
    expect(donationReturnUrl(site, '//evil.com/', 'r')).toBeNull();
    expect(donationReturnUrl(site, 'https://evil.com/', 'r')).toBeNull();
    expect(donationReturnUrl(site, '/\\evil.com', 'r')).toBeNull();
  });
});
