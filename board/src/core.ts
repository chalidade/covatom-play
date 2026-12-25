// Pure rules of the weekly ranking. Tested in test/core.test.ts.
export const TOP = 10, ID = /^[a-z0-9-]{16,40}$/;
export interface Row { id: string; name: string; score: number }
export interface Entry { name: string; score: number }
export interface Submission { id: string; name: string; group: string; score: number; lots: number }
/** Week number; weeks turn over on Monday 00:00 in Jakarta (UTC+7). */
export const weekOf = (ms: number): number => Math.floor((Math.floor((ms + 7 * 3600e3) / 864e5) - 4) / 7);
export const weekEnds = (week: number): number => ((week + 1) * 7 + 4) * 864e5 - 7 * 3600e3;
const BAD = ['anjing', 'anjir', 'bangsat', 'kontol', 'memek', 'ngentot', 'entot', 'jembut', 'pepek', 'puki', 'jancok', 'jancuk', 'cukimai', 'bajingan', 'keparat', 'lonte', 'pelacur', 'perek', 'bencong', 'banci', 'homo', 'goblok', 'tolol', 'idiot', 'kafir', 'cina', 'pribumi', 'komunis', 'pki', 'bokep', 'porno', 'tempik', 'peler', 'pentil', 'toket', 'fuck', 'bitch', 'cunt', 'nigg', 'faggot', 'hitler', 'nazi', 'sex', 'judi', 'slot', 'gacor', 'maxwin', 'admin', 'covatom', 'presiden', 'jokowi', 'prabowo', 'gibran'];
export const NONAME = 'Tanpa nama';
/** A name anyone may see: letters, digits, spaces; no phone numbers, links or slurs. */
export function publicName(raw: unknown): string {
  const s = (typeof raw === 'string' ? raw : '').normalize('NFKC').replace(/[^\p{Script=Latin}\p{Nd} '-]/gu, '').replace(/\s+/g, ' ').trim();
  if (s.length < 2 || (s.match(/\d/g)?.length ?? 0) > 4) return NONAME;
  const k = s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[0134578]/g, (c) => ({ '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b' })[c] ?? c).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
  return BAD.some((b) => k.includes(b.replace(/(.)\1+/g, '$1'))) ? NONAME : s.slice(0, 12).trim();
}
/** Refuses what the game cannot produce. It stops careless cheating, not a determined one, so never attach a prize to this list. */
export function parse(x: unknown, isGroup: (g: string) => boolean): Submission | null {
  if (!x || typeof x !== 'object') return null; const o = x as Record<string, unknown>, { id, group, score, lots } = o;
  if (typeof id !== 'string' || !ID.test(id) || typeof group !== 'string' || !isGroup(group)) return null;
  if (!Number.isInteger(score) || !Number.isInteger(lots)) return null; const s = score as number, l = lots as number;
  if (s < 500 || s % 100 || l < 0 || l > 400 || s > 15000 + l * 25000) return null;
  return { id, name: publicName(o.name), group, score: s, lots: l };
}
/** A city's score is the sum of its ten best players, so a small town can beat a big one. */
export const total = (rows: Entry[]): number => rows.slice(0, TOP).reduce((a, r) => a + r.score, 0);
