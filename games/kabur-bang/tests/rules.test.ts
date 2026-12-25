import { describe, expect, it } from 'vitest';
import { ACT, COIN, DRIVE, LANES, Watcher, RIDERS, actNeedle, actZone, closest, kindOf, met, perksOf, nextTitle, upgradeCost, dailyMissions, drive, mulberry, nearMissBonus, parseChallenge, planLot, rupiah, titleFor } from '../src/rules';
describe('rules', () => {
  it('formats rupiah', () => { expect(rupiah(1500000)).toBe('Rp1.500.000'); expect(rupiah(500)).toBe('Rp500'); });
  it('plans lots deterministically, every fifth is a bonus, never the same place twice in a row', () => {
    const run = () => { const r = mulberry(5); const out = []; let p; for (let n = 1; n <= 60; n++) { const l = planLot(n, r, p); p = l.place; out.push(l); } return out; };
    const a = run(); expect(a).toEqual(run());
    a.forEach((l, i) => { expect(l.bonus).toBe(l.n % 5 === 0); if (i) expect(l.place).not.toBe(a[i - 1]!.place); });
    expect(a.slice(0, 2).every((l) => l.hazard === 'none' && l.guards === 1)).toBe(true);
  });
  it('always warns before looking, and warns long enough to brake', () => {
    for (const lot of [1, 8, 20]) {
      const w = new Watcher(lot, mulberry(lot)); let prev = w.state, looks = 0;
      for (let i = 0; i < 60 * 300; i++) { const c = w.step(1 / 60); if (c === 'look') { looks++; expect(prev).toBe('tell'); } if (c) prev = c; }
      expect(looks).toBeGreaterThan(30);
      const stop = (DRIVE.vmax - DRIVE.caughtSpeed) / DRIVE.brake; expect(w.tellTime + DRIVE.grace - stop).toBeGreaterThan(0.08);
    }
  });
  it('only catches a moving rider, after the grace time', () => {
    const w = new Watcher(1, () => 0.5); while (w.step(1 / 60) !== 'look'); expect(w.sees(3)).toBe(false); w.step(0.2); expect(w.sees(3)).toBe(true); expect(w.sees(0)).toBe(false);
  });
  it('never blocks every lane, and leaves time to change lanes in a chase', () => {
    for (let seed = 0; seed < 40; seed++) { const r = mulberry(seed); let p; for (let n = 1; n <= 40; n++) { const l = planLot(n, r, p); p = l.place; let last = -99; for (const row of l.rows) { expect(row.lanes.length).toBeGreaterThan(0); expect(new Set(row.lanes).size).toBe(row.lanes.length); expect(row.lanes.length).toBeLessThan(3); expect(row.at - last).toBeGreaterThan(7); expect(row.at).toBeLessThan(l.length); last = row.at; for (const c of l.coins) if (Math.abs(c.at - row.at) < 1.3) expect(row.lanes).not.toContain(c.lane); if (l.item && Math.abs(l.item.at - row.at) < 2) expect(row.lanes).not.toContain(l.item.lane); } for (const c of l.coins) expect(LANES).toContain(c.lane); } }
    expect([1, 2, 3, 4, 5, 9, 10].map(kindOf)).toEqual(['normal', 'normal', 'normal', 'chase', 'bonus', 'chase', 'bonus']);
  });
  it('gives a fair window for acting', () => { for (let t = 0; t < 5; t += 0.01) { const x = actNeedle(t); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); } const [a, b] = actZone(99, 0); expect(((b - a) * ACT.period) / 2).toBeGreaterThan(0.1); });
  it('fooling and doubting change how long he looks', () => { const w = new Watcher(1, () => 0.5); while (w.step(1 / 60) !== 'look'); const t = w.t; w.doubt(1); expect(w.t).toBeCloseTo(t + 1); w.fool(4); expect(w.state).toBe('away'); expect(w.sees(5)).toBe(false); });
  it('unlocks riders by playing, and always points at the closest one', () => {
    const none = { lots: 0, near: 0, acts: 0, chases: 0, coins: 0, caught: 0, reach: 0, best: 0 }; expect(RIDERS.filter((r) => met(r.need, none)).map((r) => r.id)).toEqual(['udin', 'siti']);
    const c = closest({ ...none, acts: 10, lots: 5 })!; expect([c.id, c.left]).toEqual(['kantor', 2]); expect(closest({ lots: 1e6, near: 1e6, acts: 1e6, chases: 1e6, coins: 1e6, caught: 1e6, reach: 1e6, best: 1e9 })).toBeNull();
    const p = perksOf('siti', 'matic'); expect(p.pull).toBeCloseTo(1.15 * 1.18); expect(p.brake).toBeCloseTo(1.15 * 0.94);
    // the slowest-braking, fastest combination can still stop after the shortest warning
    for (const r of RIDERS) for (const b of ['bebek', 'matic', 'skuter'] as const) { const q = perksOf(r.id, b); expect(0.48 + q.warn + DRIVE.grace - (DRIVE.vmax - DRIVE.caughtSpeed) / (DRIVE.brake * q.brake)).toBeGreaterThan(0.08); }
  });
  it('keeps speed bumps clear of other things', () => { const r = mulberry(9); let p, seen = 0; for (let n = 1; n < 200; n++) { const l = planLot(n, r, p); p = l.place; if (l.hump === null) continue; seen++; expect(l.kind).toBe('normal'); for (const row of l.rows) expect(Math.abs(row.at - l.hump)).toBeGreaterThan(2.6); } expect(seen).toBeGreaterThan(20); });
  it('names the next title and ends upgrades', () => { expect(nextTitle(0)!.min).toBe(6000); expect(nextTitle(1e9)).toBeNull(); expect(upgradeCost(4)).toBeNull(); });
  it('drives and brakes within limits', () => { let v = 0; for (let i = 0; i < 600; i++) v = drive(v, true, 1 / 60); expect(v).toBeLessThanOrEqual(DRIVE.vmax); expect(v).toBeGreaterThan(4.5); for (let i = 0; i < 40; i++) v = drive(v, false, 1 / 60); expect(v).toBe(0); });
  it('caps the near-miss bonus', () => { expect(nearMissBonus(1)).toBe(COIN); expect(nearMissBonus(50)).toBe(COIN * 6); });
  it('validates challenge links', () => {
    expect(parseChallenge('?t=38000&n=Budi')).toEqual({ target: 38000, name: 'Budi' });
    expect(parseChallenge('?t=38000&n=Budi&k=bekasi')!.city).toBe('bekasi'); expect(parseChallenge('?t=38000&k=<b>')!.city).toBeUndefined();
    expect(parseChallenge('?t=38000&n=<img src=x>')!.name).toBe('img srcx');
    for (const s of ['', '?t=abc', '?t=-5', '?t=99999999', '?t=1e5']) expect(parseChallenge(s)).toBeNull();
  });
  it('gives titles and three different daily missions', () => {
    expect(titleFor(0).id).toBe('Donatur Tetap Parkir'); expect(titleFor(999999).id).toContain('Buronan');
    for (let d = 0; d < 50; d++) expect(new Set(dailyMissions(d).map((m) => m.kind)).size).toBe(3);
  });
});
