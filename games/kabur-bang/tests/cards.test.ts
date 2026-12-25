import { describe, expect, it } from 'vitest';
import { CARDS, drawCard } from '../src/cards'; import { BIO } from '../src/i18n'; import { RIDERS, mulberry } from '../src/rules';
describe('album', () => {
  it('has complete, distinct cards in both languages', () => { for (const l of ['id', 'en'] as const) { expect(new Set(CARDS.map((c) => c[l][0])).size).toBe(CARDS.length); for (const c of CARDS) expect(c[l].every((s) => s.length > 2)).toBe(true); } });
  it('can be completed, and repeats once it is', () => { const r = mulberry(4), own: number[] = []; let draws = 0; while (own.length < CARDS.length && draws++ < 500) { const d = drawCard(own, r); expect(own.includes(d.card)).toBe(!d.fresh); if (d.fresh) own.push(d.card); } expect(own.length).toBe(CARDS.length); expect(drawCard(own, r).fresh).toBe(false); });
  it('describes every rider', () => { for (const r of RIDERS) expect(BIO[r.id]).toBeTruthy(); });
});
