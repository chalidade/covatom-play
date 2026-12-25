// Pure rules of a play-together room. Tested in test/room.test.ts.
import { isGroup } from '../../games/kabur-bang/src/kota';
import { ID, NONAME, publicName } from './core';
export const MAX = 5, LEAD = 4000, ROUND = 90000, HONK = 9000;
/** No vowels or look-alikes, so codes never spell a word and are easy to read out. */
export const CODE = /^[BCDFGHJKMNPQRTVWXZ]{5}$/;
export interface Player { s: number; name: string; city: string; rider: string; bike: string; helm: string; color: string }
export interface Seat extends Player { pid: string; at: number; money: number; lot: number; done: boolean; racing: boolean }
const pick = (v: unknown, list: readonly string[]): string => (typeof v === 'string' && list.includes(v) ? v : list[0]!);
export function hello(o: Record<string, unknown>, s: number, at: number): Seat | null {
  if (typeof o.pid !== 'string' || !ID.test(o.pid)) return null; const n = publicName(o.name);
  return { s, pid: o.pid, at, name: n === NONAME ? `Pemain ${s}` : n, city: typeof o.city === 'string' && isGroup(o.city) ? o.city : '', rider: pick(o.rider, ['udin', 'siti', 'kantor', 'caca', 'emak', 'ojol', 'pakrt', 'dodi']), bike: pick(o.bike, ['bebek', 'matic', 'skuter']), helm: typeof o.helm === 'string' && /^[a-z]{2,12}$/.test(o.helm) ? o.helm : 'hitam', color: typeof o.color === 'string' && /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#b3131a', money: 0, lot: 0, done: false, racing: false };
}
const num = (v: unknown, lo: number, hi: number, d: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * d) / d : null);
/** [z, x, speed, watched 0-2, money, lot, caught 0/1] or null when anything is off. */
export function move(v: unknown): number[] | null {
  if (!Array.isArray(v) || v.length !== 7) return null; const out = [num(v[0], -9000, 5, 100), num(v[1], -2, 2, 100), num(v[2], 0, 12, 100), num(v[3], 0, 2, 1), num(v[4], 0, 3e6, 1), num(v[5], 0, 400, 1), num(v[6], 0, 1, 1)]; return out.some((x) => x === null) ? null : (out as number[]);
}
export const freeSlot = (used: number[]): number => { for (let i = 1; i <= MAX; i++) if (!used.includes(i)) return i; return 0; };
export const ranking = (seats: Seat[]) => seats.filter((p) => p.racing).sort((a, b) => b.money - a.money || b.lot - a.lot || a.s - b.s).map((p) => ({ s: p.s, name: p.name, city: p.city, money: p.money, lot: p.lot }));
export const publicSeat = ({ s, name, city, rider, bike, helm, color }: Seat): Player => ({ s, name, city, rider, bike, helm, color });
