import { describe, expect, it } from 'vitest';
import { normaliseCode, originAllowed, randomVoucher } from '../src/core';
import { DAY_MS, claimOutcome, parseVoucher, voucherKey, type Voucher } from '../src/voucher';

const now = 1_800_000_000_000;
const v = (x: Partial<Voucher> = {}): Voucher => ({ key: 'GURU', code: 'GURU', game: 'covatom-math', note: '', days: 7, max: 2, last: null, off: false, created: now, ...x });
const claim = (x: Partial<Voucher>, used = 0, at: number | null = null, t = now) => claimOutcome(v(x), 'covatom-math', used, at, t);

describe('voucher codes', () => {
  it('reads the same code however it is typed', () => {
    expect(voucherKey(' guru-hebat ')).toBe(voucherKey('GURU HEBAT'));
    expect(voucherKey('KOLO')).toBe(voucherKey('K010'));
  });
  it('leaves licence codes and nonsense alone', () => {
    expect(['CV-1234-5678-9ABC', 'abc', 'a'.repeat(25), 'kode!', ''].map(voucherKey)).toEqual([null, null, null, null, null]);
  });
  it('makes random codes that work and are never taken for a licence', () => {
    for (let i = 0; i < 200; i++) { const c = randomVoucher(); expect(voucherKey(c)).not.toBeNull(); expect(normaliseCode(c)).toBeNull(); }
  });
});

describe('using a voucher', () => {
  it('gives days from the first entry, or forever', () => {
    expect(claim({})).toEqual({ ok: true, until: now + 7 * DAY_MS });
    expect(claim({ days: null })).toEqual({ ok: true, until: null });
  });
  it('does not start over when the same device enters it again', () => {
    const at = now - 5 * DAY_MS;
    expect(claim({}, 2, at)).toEqual({ ok: true, until: at + 7 * DAY_MS });
    expect(claim({}, 2, now - 8 * DAY_MS)).toEqual({ ok: false, error: 'expired' });
  });
  it('stops at the limit and after the last day, but only for new devices', () => {
    expect(claim({}, 2)).toEqual({ ok: false, error: 'voucher_full' });
    expect(claim({ last: now - 1 })).toEqual({ ok: false, error: 'voucher_ended' });
    expect(claim({ last: now - 1 }, 2, now - DAY_MS).ok).toBe(true);
  });
  it('refuses a code that is off, missing or for something else', () => {
    expect(claim({ off: true }, 0, now)).toEqual({ ok: false, error: 'invalid' });
    expect(claimOutcome(null, 'covatom-math', 0, null, now).ok).toBe(false);
    expect(claimOutcome(v(), 'neon-blocks', 0, null, now).ok).toBe(false);
  });
});

describe('making a voucher', () => {
  it('takes good input and fills in a code', () => {
    expect(parseVoucher({ code: 'guru hebat', max: 5, days: 30, note: ' x ' }, 'R', now)).toEqual({ code: 'GURU-HEBAT', days: 30, max: 5, last: null, note: 'x' });
    expect(parseVoucher({ max: 5 }, 'ABCD-1234', now)).toMatchObject({ code: 'ABCD-1234', days: null });
  });
  it('refuses bad input', () => {
    for (const b of [{}, { max: 0 }, { max: 1.5 }, { max: 1, days: 0 }, { max: 1, days: '7' }, { max: 1, last: now - 1 }, { max: 1, code: 'ab' }, { max: 1, code: '<b>hai' }]) expect(parseVoucher(b, 'ABCD1234', now)).toBeNull();
  });
});

it('allows exact origins and one-level wildcards only', () => {
  const list = ['https://math.covatom.com', 'https://*.covatom-math.pages.dev'];
  expect(['https://math.covatom.com', 'https://uji.covatom-math.pages.dev'].every((o) => originAllowed(o, list))).toBe(true);
  expect(['', 'https://evil.com', 'http://uji.covatom-math.pages.dev', 'https://a.b.covatom-math.pages.dev', 'https://.covatom-math.pages.dev', 'https://evil.com/.covatom-math.pages.dev', 'https://covatom-math.pages.dev'].some((o) => originAllowed(o, list))).toBe(false);
});
