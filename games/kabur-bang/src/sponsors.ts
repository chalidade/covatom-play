/** Brand placements. public/sponsors.json decides what the billboard and the shop poster show; without an active sponsor they carry our own "advertise here" art. */
import * as THREE from 'three';
export interface Sponsor { name: string; headline: string; sub?: string; bg: string; fg: string; accent?: string; image?: string; url: string; from: string; to: string }
const HEX = /^#[0-9a-f]{6}$/i, DAY = /^\d{4}-\d{2}-\d{2}$/;
export function pickSponsor(list: unknown, today: string): Sponsor | null {
  if (!Array.isArray(list)) return null;
  const ok = list.filter((s): s is Sponsor => !!s && typeof s === 'object' && typeof s.name === 'string' && typeof s.headline === 'string' && HEX.test(s.bg) && HEX.test(s.fg) && DAY.test(s.from) && DAY.test(s.to) && /^https:\/\//.test(s.url) && (s.image === undefined || /^sponsors\/[\w.-]+\.(webp|png|jpg)$/.test(s.image)) && s.from <= today && today <= s.to);
  return ok[0] ?? null;
}
export async function loadSponsor(): Promise<Sponsor | null> { try { const r = await fetch('sponsors.json', { cache: 'no-cache' }); return pickSponsor(((await r.json()) as { sponsors?: unknown }).sponsors, new Date().toISOString().slice(0, 10)); } catch { return null; } }
export async function billboard(s: Sponsor | null, fallback: string): Promise<THREE.CanvasTexture> {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 544; const g = c.getContext('2d')!; const x = s ?? { name: '', headline: fallback, sub: 'play.covatom.com/kabur-bang', bg: '#15161a', fg: '#ffffff', accent: '#ffd21a' } as Sponsor;
  g.fillStyle = x.bg; g.fillRect(0, 0, 1024, 544); let art = false; if (x.image) try { const im = new Image(); im.src = x.image; await im.decode(); const k = Math.max(1024 / im.width, 544 / im.height); g.drawImage(im, (1024 - im.width * k) / 2, (544 - im.height * k) / 2, im.width * k, im.height * k); art = true; } catch { /* fall back to text */ }
  if (!art) { g.fillStyle = x.accent ?? x.fg; g.fillRect(64, 96, 120, 14); g.fillStyle = x.fg; g.textBaseline = 'top'; let size = 124; const words = x.headline.split(' '); const wrap = () => { const L: string[] = []; let l = ''; for (const w of words) { const n = l ? l + ' ' + w : w; if (g.measureText(n).width > 896 && l) { L.push(l); l = w; } else l = n; } L.push(l); return L; }; let L: string[]; do { g.font = `800 ${size}px "Barlow Condensed", sans-serif`; L = wrap(); size -= 6; } while ((L.length * size > 270 || L.some((l) => g.measureText(l).width > 896)) && size > 40); L.forEach((l, i) => g.fillText(l.toUpperCase(), 64, 140 + i * (size + 8))); g.font = '600 40px "Barlow Condensed", sans-serif'; g.globalAlpha = 0.8; g.fillText(x.sub ?? x.name, 64, 452); g.globalAlpha = 1; }
  if (s) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(884, 500, 140, 44); g.fillStyle = '#fff'; g.font = '600 26px "Barlow Condensed", sans-serif'; g.textBaseline = 'middle'; g.fillText('Sponsor', 912, 523); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t;
}
