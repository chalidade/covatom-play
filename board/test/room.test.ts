import { describe, expect, it } from 'vitest';
import { CODE, MAX, freeSlot, hello, move, ranking } from '../src/room-core';
const hi = { pid: 'abcdef0123456789abcd', name: 'Budi', city: 'bekasi', rider: 'siti', bike: 'matic', helm: 'hitam', color: '#ffffff' };
describe('room', () => {
  it('cleans what a player says about himself', () => {
    expect(hello(hi, 2, 5)).toMatchObject({ s: 2, name: 'Budi', city: 'bekasi', rider: 'siti', money: 0 }); expect(hello({ ...hi, pid: 'x' }, 1, 0)).toBeNull();
    expect(hello({ ...hi, name: 'k0nt0l', city: 'atlantis', rider: '../x', bike: {}, helm: '<b>', color: 'url(x)' }, 3, 0)).toMatchObject({ name: 'Pemain 3', city: '', rider: 'udin', bike: 'bebek', helm: 'hitam', color: '#b3131a' });
  });
  it('accepts only complete, finite moves and clamps them', () => { expect(move([-12.345, 1, 5, 0, 2000, 3, 0])).toEqual([-12.34, 1, 5, 0, 2000, 3, 0]); expect(move([-1e9, 9, 99, 7, 1e12, 9e9, 5])).toEqual([-9000, 2, 12, 2, 3e6, 400, 1]); for (const x of [null, [], [1, 2], [NaN, 0, 0, 0, 0, 0, 0], ['1', 0, 0, 0, 0, 0, 0]]) expect(move(x)).toBeNull(); });
  it('gives the lowest free seat', () => { expect(freeSlot([])).toBe(1); expect(freeSlot([1, 3])).toBe(2); expect(freeSlot(Array.from({ length: MAX }, (_, i) => i + 1))).toBe(0); });
  it('ranks by money, then distance, and leaves out spectators', () => { const p = (s: number, money: number, lot: number, racing = true) => ({ ...hello(hi, s, 0)!, money, lot, racing }); expect(ranking([p(1, 500, 2), p(2, 900, 1), p(3, 500, 4), p(4, 9999, 9, false)]).map((x) => x.s)).toEqual([2, 3, 1]); });
  it('has codes without vowels', () => { expect(CODE.test('BCDFG')).toBe(true); for (const c of ['BCDF', 'ABCDF', 'bcdfg', "BC'DF"]) expect(CODE.test(c)).toBe(false); });
});
