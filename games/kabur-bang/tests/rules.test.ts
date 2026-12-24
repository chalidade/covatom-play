import { describe, expect, it } from 'vitest';
import { COIN, DRIVE, Watcher, dailyMissions, drive, mulberry, nearMissBonus, parseChallenge, planLot, rupiah, titleFor } from '../src/rules';
describe('rules', () => {
  it('formats rupiah', () => { expect(rupiah(1500000)).toBe('Rp1.500.000'); expect(rupiah(500)).toBe('Rp500'); });
  it('plans lots deterministically, every fifth is a bonus, never the same place twice in a row', () => {
    const run = () => { const r = mulberry(5); const out = []; let p; for (let n = 1; n <= 60; n++) { const l = planLot(n, r, p); p = l.place; out.push(l); } return out; };
    const a = run(); expect(a).toEqual(run());
    a.forEach((l, i) => { expect(l.bonus).toBe(l.n % 5 === 0); if (i) expect(l.place).not.toBe(a[i - 1]!.place); });
    expect(a.slice(0, 2).every((l) => l.hazard === 'none' && l.guards === 1)).toBe(true);
  });
  it('always warns before looking, and warns long enough to brake', () => {
    for (const lot of [1, 8, 40]) {
      const w = new Watcher(lot, mulberry(lot)); let prev = w.state, looks = 0;
      for (let i = 0; i < 60 * 300; i++) { const c = w.step(1 / 60); if (c === 'look') { looks++; expect(prev).toBe('tell'); } if (c) prev = c; }
      expect(looks).toBeGreaterThan(30);
      const stop = (DRIVE.vmax - DRIVE.caughtSpeed) / DRIVE.brake; expect(w.tellTime + DRIVE.grace - stop).toBeGreaterThan(0.08);
    }
  });
  it('only catches a moving rider, after the grace time', () => {
    const w = new Watcher(1, () => 0.5); while (w.step(1 / 60) !== 'look'); expect(w.sees(3)).toBe(false); w.step(0.2); expect(w.sees(3)).toBe(true); expect(w.sees(0)).toBe(false);
  });
  it('drives and brakes within limits', () => { let v = 0; for (let i = 0; i < 600; i++) v = drive(v, true, 1 / 60); expect(v).toBeLessThanOrEqual(DRIVE.vmax); expect(v).toBeGreaterThan(4.5); for (let i = 0; i < 40; i++) v = drive(v, false, 1 / 60); expect(v).toBe(0); });
  it('caps the near-miss bonus', () => { expect(nearMissBonus(1)).toBe(COIN); expect(nearMissBonus(50)).toBe(COIN * 6); });
  it('validates challenge links', () => {
    expect(parseChallenge('?t=38000&n=Budi')).toEqual({ target: 38000, name: 'Budi' });
    expect(parseChallenge('?t=38000&n=<img src=x>')!.name).toBe('img srcx');
    for (const s of ['', '?t=abc', '?t=-5', '?t=99999999', '?t=1e5']) expect(parseChallenge(s)).toBeNull();
  });
  it('gives titles and three different daily missions', () => {
    expect(titleFor(0).id).toBe('Donatur Tetap Parkir'); expect(titleFor(999999).id).toContain('Buronan');
    for (let d = 0; d < 50; d++) expect(new Set(dailyMissions(d).map((m) => m.kind)).size).toBe(3);
  });
});
