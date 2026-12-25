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
export class Link {
  private ws: WebSocket | null = null; private tries = 0; private closed = false; private beat = 0; private timer = 0;
  constructor(readonly code: string, private on: (m: Msg) => void, private state: (s: 'on' | 'retry' | 'lost') => void) { this.open(); }
  private open(): void {
    let ws: WebSocket; try { ws = new WebSocket(`${API.replace(/^http/, 'ws')}/v1/room/${this.code}`); } catch { this.again(); return; } this.ws = ws; const slow = setTimeout(() => ws.close(), 9000);
    ws.onopen = () => { clearTimeout(slow); ws.send(JSON.stringify({ t: 'hi', pid: VISIT, name: save.name, city: save.city ?? '', rider: save.rider, bike: save.bike, helm: save.helm, color: save.colors[save.bike] })); clearInterval(this.beat); this.beat = window.setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 25000); };
    ws.onmessage = (e) => { if (e.data === 'pong' || this.ws !== ws) return; let m: Msg; try { m = JSON.parse(String(e.data)) as Msg; } catch { return; } if (m.t === 'room') { this.tries = 0; this.state('on'); } if (m.t === 'full') this.closed = true; this.on(m); };
    ws.onclose = (e) => { clearTimeout(slow); if (this.ws !== ws || this.closed) return; if (e.code === 4001 || e.code === 4002) { this.closed = true; this.state('lost'); return; } this.again(); };
  }
  private again(): void { clearInterval(this.beat); if (this.closed) return; if (++this.tries > 6) { this.closed = true; this.state('lost'); return; } this.state('retry'); this.timer = window.setTimeout(() => this.open(), Math.min(6000, 600 * 2 ** this.tries)); }
  send(m: unknown): boolean { if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(m)); return true; }
  close(): void { this.closed = true; clearInterval(this.beat); clearTimeout(this.timer); const w = this.ws; this.ws = null; try { w?.close(1000); } catch { /* already closed */ } }
}
