/** Connection to a play-together room (../../../board/src/room.ts). Reconnects by itself for a while. */
import { API, randomId } from './board'; import { save } from './store'; import type { FriendLook } from './friends';
export type Mate = FriendLook & { city: string };
export interface Row { s: number; name: string; city: string; money: number; lot: number }
export type Msg = { t: 'room'; me: number; host: number; race: number; racing: boolean; players: Mate[] } | { t: 'go'; seed: number; lead: number; dur: number; players: Mate[] } | { t: 'p'; s: number; v: number[] } | { t: 'h'; s: number } | { t: 'bye'; s: number } | { t: 'end'; rows: Row[] } | { t: 'full' };
/** One per visit: lets a dropped connection take its seat back. */
const VISIT = randomId();
const ABC = 'BCDFGHJKMNPQRTVWXZ';
export const newCode = (): string => Array.from(crypto.getRandomValues(new Uint32Array(5)), (n) => ABC[n % ABC.length]).join('');
/** Forgives lower case and spaces; '' when it cannot be a code. */
export const readCode = (s: string | null | undefined): string => { const c = (s ?? '').toUpperCase().replace(/[^A-Z]/g, ''); return c.length === 5 && [...c].every((x) => ABC.includes(x)) ? c : ''; };
export type LinkState = 'on' | 'retry' | 'lost';
/** Keeps trying until close(): phones cut the socket whenever the player switches to a chat app to invite someone. */
export class Link {
  private ws: WebSocket | null = null; private closed = false; private beat = 0; private timer = 0; private slow = 0; private heard = 0;
  /** Failed attempts since the last good one, and what went wrong last, for the lobby to show. */
  tries = 0; why = '';
  constructor(readonly code: string, private on: (m: Msg) => void, private state: (s: LinkState) => void) { document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake); addEventListener('pageshow', this.wake); this.open(); }
  /** Back on screen, or back online: do not wait for a timer, and do not trust a socket that slept. */
  private wake = (): void => { if (this.closed || document.hidden) return; const w = this.ws; if (w?.readyState === 1) { this.probe(w); return; } if (w?.readyState === 0 && performance.now() - this.heard < 2500) return; this.tries = 0; this.open(); };
  /** An answer must come within 4 seconds, or the socket is dead. */
  private probe(w: WebSocket): void { const at = performance.now(); try { w.send('ping'); } catch { this.fail(w, 'send'); return; } setTimeout(() => { if (this.ws === w && this.heard < at && !document.hidden) this.fail(w, 'sleep'); }, 4000); }
  retry(): void { if (this.closed) return; this.tries = 0; this.open(); }
  private open(): void {
    clearTimeout(this.timer); clearTimeout(this.slow); clearInterval(this.beat); const old = this.ws; this.ws = null; try { old?.close(); } catch { /* already closed */ }
    let ws: WebSocket; try { ws = new WebSocket(`${API.replace(/^http/, 'ws')}/v1/room/${this.code}`); } catch (e) { this.why = e instanceof Error ? e.name : 'new'; this.again(); return; }
    this.ws = ws; this.heard = performance.now(); let opened = false; this.slow = window.setTimeout(() => this.fail(ws, opened ? 'silent' : 'slow'), 9000);
    ws.onopen = () => { opened = true; if (this.ws !== ws) return; ws.send(JSON.stringify({ t: 'hi', pid: VISIT, name: save.name, city: save.city ?? '', rider: save.rider, bike: save.bike, helm: save.helm, color: save.colors[save.bike] })); this.beat = window.setInterval(() => { if (ws.readyState === 1) this.probe(ws); }, 20000); };
    ws.onmessage = (e) => { if (this.ws !== ws) return; this.heard = performance.now(); if (e.data === 'pong') return; let m: Msg; try { m = JSON.parse(String(e.data)) as Msg; } catch { return; } if (m.t === 'room') { clearTimeout(this.slow); this.tries = 0; this.why = ''; } if (m.t === 'full') this.closed = true; this.on(m); if (m.t === 'room') this.state('on'); };
    ws.onclose = (e) => { if (this.ws !== ws || this.closed) return; if (e.code === 4001 || e.code === 4002) { this.close(); this.state('lost'); return; } this.fail(ws, String(e.code)); };
  }
  private fail(ws: WebSocket, why: string): void { if (this.ws !== ws || this.closed) return; this.ws = null; try { ws.close(); } catch { /* already closed */ } this.why = why; this.again(); }
  private again(): void { clearInterval(this.beat); clearTimeout(this.slow); if (this.closed) return; this.tries++; this.state('retry'); clearTimeout(this.timer); this.timer = window.setTimeout(() => this.open(), Math.min(5000, 300 * 2 ** this.tries)); }
  send(m: unknown): boolean { if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(m)); return true; }
  close(): void { this.closed = true; clearInterval(this.beat); clearTimeout(this.timer); clearTimeout(this.slow); document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); removeEventListener('pageshow', this.wake); const w = this.ws; this.ws = null; try { w?.close(1000); } catch { /* already closed */ } }
}
