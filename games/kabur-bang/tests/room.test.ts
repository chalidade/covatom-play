import { describe, expect, it } from 'vitest';
import { newCode, readCode } from '../src/room-link';
import { CODE, move } from '../../../board/src/room-core';
import { DRIVE, Watcher, mulberry } from '../src/rules';
describe('room', () => {
  it('makes codes the server accepts and reads sloppy typing', () => { for (let i = 0; i < 200; i++) { const c = newCode(); expect(c).toMatch(CODE); expect(readCode(` ${c.slice(0, 2).toLowerCase()} ${c.slice(2)}`)).toBe(c); } for (const x of ['', null, 'ABCDE', 'BCDF', '<img>']) expect(readCode(x)).toBe(''); });
  it('sends moves the server accepts', () => expect(move([-12.3, 1.05, 5.6, 2, 12500, 4, 0])).not.toBeNull());
  it('gives a honked rider time to stop, and never honks at someone already being watched', () => { for (let lot = 1; lot < 80; lot++) { const w = new Watcher(lot, mulberry(lot)); w.poke(); expect(w.state).toBe('tell'); expect(w.dur + DRIVE.grace).toBeGreaterThan((DRIVE.vmax - DRIVE.caughtSpeed) / DRIVE.brake); w.state = 'look'; w.t = 1; w.poke(); expect(w.t).toBe(1); } });
});
