/** Records the last lot into a vertical video, on the phone itself, so the moment of being caught can be posted. Off on slow phones. */
import { audio } from './audio'; import { getLang } from './i18n'; import { dayNumber, rupiah, titleFor } from './rules'; import { save } from './store';
const W = 540, H = 960, F = (w: number, s: number) => `${w} ${s}px "Barlow Condensed", sans-serif`, TYPES = ['avc1.42E01F,mp4a.40.2', 'avc1.4D401F,mp4a.40.2', 'avc1.42E01F,opus', 'avc1,mp4a.40.2'].map((c) => `video/mp4;codecs=${c}`).concat('video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm');
export interface End { shot: HTMLCanvasElement; saved: number; lots: number; city: string }
class Clip {
  private cv: HTMLCanvasElement | null = null; private g!: CanvasRenderingContext2D; private rec: MediaRecorder | null = null; private stream: MediaStream | null = null; private born = 0; private last = 0; private end: End | null = null; private endAt = 0; private shout = ''; private type = ''; private off = false;
  /** The finished clip of the last run; null while there is none. */
  blob: Blob | null = null; making: Promise<Blob | null> | null = null; private done: ((b: Blob | null) => void) | null = null;
  get able(): boolean { if (this.off || !save.clip || save.clipOff > dayNumber() || typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return false; const n = navigator as Navigator & { deviceMemory?: number }; if ((n.deviceMemory ?? 8) < 3 || (n.hardwareConcurrency ?? 8) < 4) return false; return !!(this.type ||= TYPES.find((x) => MediaRecorder.isTypeSupported(x)) ?? ''); }
  get active(): boolean { return !!this.rec; }
  /** The phone cannot keep up: no more recording until the next visit. */
  disable(): void { this.off = true; this.cancel(); }
  begin(): void { this.cancel(); this.blob = null; this.making = null; if (this.able) this.segment(); }
  private segment(): void {
    this.drop(); if (!this.cv) { this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.g = this.cv.getContext('2d', { alpha: false })!; }
    try {
      if (!this.stream) { this.stream = this.cv.captureStream(30); const a = audio.stream()?.getAudioTracks()[0]; if (a) this.stream.addTrack(a); }
      const parts: Blob[] = [], r = new MediaRecorder(this.stream, { mimeType: this.type, videoBitsPerSecond: 2_600_000, audioBitsPerSecond: 96_000 }); r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; r.onerror = () => this.disable();
      r.onstop = () => { if (this.rec !== r) return; this.rec = null; const b = parts.length ? new Blob(parts, { type: this.type.split(';')[0]! }) : null; this.blob = b; this.done?.(b); this.done = null; }; r.start(); this.rec = r; this.born = performance.now();
    } catch (e) { console.warn('[clip]', e); this.disable(); }
  }
  private drop(): void { const r = this.rec; this.rec = null; if (r && r.state !== 'inactive') { try { r.stop(); } catch { /* already gone */ } } }
  /** A new lot: start over, unless the recording is still short. */
  lot(): void { if (this.rec && !this.end && performance.now() - this.born > 7000) this.segment(); }
  caught(text: string): void { this.shout = text; }
  finish(e: End): void { if (!this.rec) return; this.end = e; this.endAt = performance.now(); this.making = new Promise((ok) => { this.done = ok; }); }
  cancel(): void { this.drop(); this.end = null; this.shout = ''; this.done?.(null); this.done = null; }
  pause(p: boolean): void { try { if (p && this.rec?.state === 'recording') this.rec.pause(); else if (!p && this.rec?.state === 'paused') this.rec.resume(); } catch { /* unsupported */ } }
  /** Copies the game picture, right after it was drawn, with the score on top. */
  frame(src: HTMLCanvasElement, now: number, h: { money: string; sub: string; level: string }): void {
    if (!this.rec || now - this.last < 31) return; this.last = now; const g = this.g; if (!this.end && now - this.born > 24000) { this.segment(); if (!this.rec) return; }
    if (this.end) { const k = (now - this.endAt) / 1000; this.card(this.end, k); if (k > 2.4) { this.end = null; this.shout = ''; try { this.rec.stop(); } catch { this.cancel(); } } return; }
    this.cover(src, 0, H, 1, 0.5); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    if (h.level === '1' || h.level === '2') { g.lineWidth = h.level === '2' ? 26 : 14; g.strokeStyle = h.level === '2' ? '#e02318' : '#ffd21a'; g.strokeRect(0, 0, W, H); }
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 10; g.fillStyle = '#fff'; g.font = F(800, 62); g.fillText(h.money, 28, 128); g.font = F(600, 25); g.fillText(h.sub, 30, 160); g.shadowBlur = 0;
    g.font = F(800, 27); const t = 'KABUR BANG!', w = g.measureText(t).width; g.fillStyle = '#ffd21a'; g.fillRect(W - w - 44, 92, w + 24, 40); g.fillStyle = '#15161a'; g.fillText(t, W - w - 32, 121); if (this.shout) this.bubble(this.shout);
  }
  private cover(src: HTMLCanvasElement, y: number, h: number, zoom: number, at: number): void { const k = Math.max(W / src.width, h / src.height) * zoom, w2 = src.width * k, h2 = src.height * k; this.g.save(); this.g.beginPath(); this.g.rect(0, y, W, h); this.g.clip(); this.g.drawImage(src, (W - w2) / 2, y + (h - h2) * at, w2, h2); this.g.restore(); }
  private bubble(text: string, y = 205): void { const g = this.g; let s = 54; do g.font = F(800, s -= 2); while (g.measureText(text).width > W - 100 && s > 20); const w = g.measureText(text).width; g.fillStyle = '#fff'; const x = (W - w) / 2 - 20; g.fillRect(x, y, w + 40, s * 1.45); g.beginPath(); g.moveTo(W * 0.56, y + s * 1.45); g.lineTo(W * 0.62, y + s * 1.45 + 24); g.lineTo(W * 0.62, y + s * 1.45); g.fill(); g.fillStyle = '#15161a'; g.fillText(text, x + 20, y + s * 1.06); }
  private card(e: End, k: number): void {
    const g = this.g, id = getLang() === 'id', y = 560; g.fillStyle = '#ffd21a'; g.fillRect(0, 0, W, H); this.cover(e.shot, 0, y, 1 + k * 0.02, 0.45); if (this.shout) this.bubble(this.shout, 34); g.fillStyle = '#ffd21a'; g.fillRect(0, y, W, H - y); g.fillStyle = '#15161a'; g.textAlign = 'left';
    g.font = F(700, 33); g.fillText(id ? `Ketangkap di parkiran ke-${e.lots + 1}${e.city ? `, ${e.city}` : ''}` : `Caught in lot ${e.lots + 1}`, 32, y + 56, W - 64); let s = 116; do g.font = F(800, s -= 4); while (g.measureText(rupiah(e.saved)).width > W - 64); g.fillText(rupiah(e.saved), 30, y + 62 + s * 0.86); const b = y + 62 + s * 0.86; g.font = F(700, 34); g.fillText(`${id ? 'Uang selamat' : 'Money saved'} · ${titleFor(e.saved)[getLang()]}`, 32, b + 46, W - 64);
    g.fillRect(0, b + 76, W, H); g.fillStyle = '#ffd21a'; g.font = F(800, 40); g.fillText(id ? 'Kamu bisa berapa?' : 'Can you beat it?', 32, b + 124); g.fillStyle = '#fff'; g.font = F(600, 29); g.fillText('play.covatom.com/kabur-bang', 32, b + 162);
  }
}
export const clip = new Clip();
