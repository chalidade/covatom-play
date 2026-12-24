/** All DOM: home, HUD, panels. Text goes through textContent only. */
import type { Key } from './i18n';
import { t } from './i18n';
const P: Record<string, string> = {
  pause: 'M7 4v16M17 4v16', play: 'M7 4l13 8-13 8z', close: 'M5 5l14 14M19 5L5 19', home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', garage: 'M3 21V9l9-6 9 6v12M7 21v-9h10v9M7 16h10', list: 'M9 6h12M9 12h12M9 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4.5v5M8 14.5v5', share: 'M12 15V3M7 8l5-5 5 5M5 13v8h14v-8', sword: 'M5 21l3-3M4 15l5 5M7.5 16.5L20 4v0l-3 .5L6 15', eye: 'M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12zM12 9.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6z', check: 'M4 12.5l5.5 5.5L20 7', phone: 'M8 2.5h8a1.5 1.5 0 011.5 1.5v16a1.5 1.5 0 01-1.5 1.5H8A1.5 1.5 0 016.5 20V4A1.5 1.5 0 018 2.5zM11 18.5h2',
};
export const icon = (n: keyof typeof P | string): SVGSVGElement => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', P[n] ?? ''); s.append(p); return s as SVGSVGElement; };
type Kid = Node | string | null | undefined | false;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; }
export function btn(cls: string, label: string, on: () => void, ic?: string, aria?: string): HTMLButtonElement { const b = el('button', cls, ic ? icon(ic) : null, label ? el('span', '', label) : null); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', (e) => { e.stopPropagation(); on(); }); return b; }
export const root = document.getElementById('ui')!;
export const hud = {
  box: el('div', 'hud'), money: el('div', 'money'), sub: el('div', 'sub'), goal: el('div', 'goal'), mark: el('div', 'mark'), pops: el('div', 'pops'), frame: el('div', 'frame'), tip: el('div', 'tip'), flash: el('div', 'flash'), shout: el('div', 'shout'),
};
let markState = '';
export function buildHud(onPause: () => void): void { const p = btn('ico pausebtn', '', onPause, 'pause', t('paused')); hud.money.setAttribute('role', 'status'); hud.box.append(hud.frame, el('div', 'top', el('div', 'left', hud.money, hud.sub, hud.goal), p), hud.mark, hud.pops, hud.tip, hud.shout); root.append(hud.box, hud.flash); }
export function marker(m: { x: number; y: number; state: string; k: number } | null): void {
  if (!m) { if (markState) { hud.mark.className = 'mark'; markState = ''; } return; } if (m.state !== markState) { markState = m.state; hud.mark.className = `mark on ${m.state}`; hud.mark.replaceChildren(m.state === 'tell' ? '?' : icon(m.state === 'look' ? 'eye' : 'phone')); } const w = innerWidth; hud.mark.style.transform = `translate(${Math.min(w - 30, Math.max(30, m.x)).toFixed(1)}px,${Math.max(118, m.y).toFixed(1)}px) translate(-50%,-100%)`;
}
export function pop(text: string, sub = '', cls = ''): void { while (hud.pops.childElementCount > 1) hud.pops.firstElementChild!.remove(); const e = el('div', 'pop ' + cls, el('b', '', text), sub ? el('i', '', sub) : null); hud.pops.append(e); setTimeout(() => e.remove(), 1300); }
export function shout(text: string): void { hud.shout.textContent = text; hud.shout.classList.add('on'); setTimeout(() => hud.shout.classList.remove('on'), 1450); }
export function flash(): void { hud.flash.classList.remove('on'); void hud.flash.offsetWidth; hud.flash.classList.add('on'); }
let toastT = 0; export function toast(s: string): void { document.querySelector('.toast')?.remove(); const e = el('div', 'toast', s); e.setAttribute('role', 'status'); root.append(e); clearTimeout(toastT); toastT = window.setTimeout(() => e.remove(), 2400); }
let sheetEl: HTMLElement | null = null; let sheetClose: (() => void) | null = null;
export function sheet(title: Key, body: Node[], onClose?: () => void): HTMLElement { closeSheet(); sheetClose = onClose ?? null; const s = el('section', 'sheet', el('header', '', el('h2', '', t(title)), btn('ico', '', closeSheet, 'close', t('close'))), ...body); s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', t(title)); const w = el('div', 'veil', s); w.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target === w) closeSheet(); }); root.append(w); sheetEl = w; return s; }
export function closeSheet(): boolean { if (!sheetEl) return false; sheetEl.remove(); sheetEl = null; const c = sheetClose; sheetClose = null; c?.(); return true; }
