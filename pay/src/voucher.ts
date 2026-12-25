// Rules for vouchers: codes the owner hands out that open a product for free, forever or for some days.
// Pure, like core.ts. Storage and counting are in vouchers.ts.

export const DAY_MS = 86_400_000;

export interface Voucher {
  /** What people type, compared without dashes, spaces or letter case. */
  key: string;
  /** The code as the owner wrote it. */
  code: string;
  game: string;
  note: string;
  /** Free days, counted from the moment a device enters the code. Null is forever. */
  days: number | null;
  /** How many devices may use it. */
  max: number;
  /** After this moment nobody new can enter it. Null is no end. */
  last: number | null;
  off: boolean;
  created: number;
}

/** O and 0, and I, L and 1, count as the same, so a code read out loud still works. */
export function voucherKey(input: string): string | null {
  const s = input.trim().toUpperCase().replace(/[\s-]+/g, '');
  if (!/^[0-9A-Z]{4,24}$/.test(s) || /^(CV|NB)[0-9A-Z]{12}$/.test(s)) return null;
  return s.replace(/O/g, '0').replace(/[IL]/g, '1');
}

/** A random id the browser made for itself. Not linked to a person. */
export const DEVICE = /^[0-9a-z]{16,40}$/;

export type VoucherError = 'invalid' | 'voucher_ended' | 'voucher_full' | 'expired';
export const untilOf = (v: Pick<Voucher, 'days'>, at: number): number | null => (v.days === null ? null : at + v.days * DAY_MS);

/**
 * Whether a device may use a voucher. `at` is when this device entered it first, if it did: entering a code again
 * never starts the free days over and never takes a second place.
 */
export function claimOutcome(v: Voucher | null, game: string, used: number, at: number | null, now: number): { ok: true; until: number | null } | { ok: false; error: VoucherError } {
  if (!v || v.game !== game || v.off) return { ok: false, error: 'invalid' };
  if (at === null && v.last !== null && now > v.last) return { ok: false, error: 'voucher_ended' };
  if (at === null && used >= v.max) return { ok: false, error: 'voucher_full' };
  const until = untilOf(v, at ?? now);
  return until !== null && until <= now ? { ok: false, error: 'expired' } : { ok: true, until };
}

export interface NewVoucher {
  code: string;
  note: string;
  days: number | null;
  max: number;
  last: number | null;
}
const whole = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x >= lo && x <= hi;

/** What the owner filled in, checked. Without a code, `random` is used. */
export function parseVoucher(b: Record<string, unknown>, random: string, now: number): NewVoucher | null {
  const code = typeof b.code === 'string' && b.code.trim() ? b.code.trim().toUpperCase().replace(/\s+/g, '-') : random;
  const days = b.days ?? null, last = b.last ?? null;
  if (!voucherKey(code) || code.length > 30 || !whole(b.max, 1, 100_000)) return null;
  if (days !== null && !whole(days, 1, 3650)) return null;
  if (last !== null && !whole(last, now, now + 3650 * DAY_MS)) return null;
  return { code, days, last, max: b.max, note: typeof b.note === 'string' ? b.note.trim().slice(0, 80) : '' };
}
