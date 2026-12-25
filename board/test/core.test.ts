import { describe, expect, it } from 'vitest';
import { CITIES, isGroup, kangLine, seasonLines, spotOf } from '../../games/kabur-bang/src/kota';
import { NONAME, parse, publicName, total, weekEnds, weekOf } from '../src/core';
const good = { id: 'abcdef0123456789abcd', name: 'Budi', group: 'bekasi', score: 38000, lots: 9 };
describe('week', () => {
  it('turns over on Monday 00:00 in Jakarta', () => {
    const a = Date.parse('2026-12-27T23:59:59+07:00'), b = Date.parse('2026-12-28T00:00:00+07:00'); expect(weekOf(b)).toBe(weekOf(a) + 1); expect(weekEnds(weekOf(a))).toBe(b); expect(weekOf(Date.parse('2027-01-03T23:59:00+07:00'))).toBe(weekOf(b));
  });
});
describe('names', () => {
  it('keeps ordinary names', () => { for (const n of ['Budi', 'Siti 21', "Ma'ruf", 'Ujang-Ops', 'Nur Cahaya', 'Dicky', 'Nicoline']) expect(publicName(n)).toBe(n); });
  it('hides slurs, phone numbers and junk', () => { for (const n of ['k0nt0l', 'B a n g s a t', 'anjiiing', '081234567', 'a', '', null, 'Admin', 'slot gacor']) expect(publicName(n)).toBe(NONAME); });
  it('drops markup and cuts long names', () => { expect(publicName('<b>Budi</b>')).toBe('bBudib'); expect(publicName('Budi Santoso Wijaya').length).toBeLessThanOrEqual(12); });
});
describe('scores', () => {
  it('accepts a normal run', () => expect(parse(good, isGroup)).toMatchObject({ score: 38000, group: 'bekasi', name: 'Budi' }));
  it('refuses impossible or malformed ones', () => { for (const x of [{ score: 9e6 }, { score: 38050 }, { score: -500 }, { score: '38000' }, { lots: 9999 }, { group: 'atlantis' }, { group: '__proto__' }, { id: 'x' }, { id: "a'; DROP TABLE city;--" }]) expect(parse({ ...good, ...x }, isGroup)).toBeNull(); expect(parse(null, isGroup)).toBeNull(); });
  it('sums only the ten best', () => expect(total(Array.from({ length: 15 }, (_, i) => ({ name: '', score: 100 * (15 - i) })))).toBe(10500));
});
describe('cities', () => {
  it('have unique ids and five places each', () => { expect(new Set(CITIES.map((c) => c.id)).size).toBe(CITIES.length); for (const c of CITIES) { expect(c.spots.length, c.id).toBe(5); expect(new Set(c.spots).size).toBe(5); expect(c.id).toMatch(/^[a-z]{3,20}$/); } });
  it('name a neighbourhood for every place', () => { for (const p of ['mart', 'warung', 'atm', 'pasar', 'kafe']) for (let n = 1; n < 30; n++) expect(spotOf('bekasi', p, n)).toBeTruthy(); expect(spotOf(null, 'mart', 1)).toBe(''); });
  it('speak the local way, and seasonally when it is time', () => { const d = new Date('2026-07-01T05:00:00Z'); expect(seasonLines(d)).toEqual([]); expect(kangLine('surabaya', () => 0, d)).toBe('Rong ewu, Cak!'); expect(kangLine(null, () => 0, d)).toBe('Dua ribu, Bang!'); expect(seasonLines(new Date('2026-12-31T05:00:00Z')).length).toBeGreaterThan(0); });
});
