import { describe, expect, it } from 'vitest';
import { weekNow } from '../src/board';
import { drawMeme, wrap } from '../src/meme';
import { weekOf } from '../../../board/src/core';
const g = { measureText: (s: string) => ({ width: s.length * 10 }) } as unknown as CanvasRenderingContext2D;
describe('sharing', () => {
  it('counts weeks exactly like the server', () => { for (let t = Date.UTC(2026, 11, 20); t < Date.UTC(2027, 1, 1); t += 3600e3) expect(weekNow(t)).toBe(weekOf(t)); });
  it('wraps any text inside the bubble', () => { for (const s of ['Kapan nikah? Dua ribu.', 'a'.repeat(70), 'x '.repeat(35), '']) { const L = wrap(g, s, 200); expect(L.every((x) => x.length <= 20)).toBe(true); expect(L.join('').replace(/\s/g, '')).toBe(s.replace(/\s/g, '')); } void drawMeme; });
});
