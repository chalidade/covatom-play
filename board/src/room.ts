// One room of up to five friends. Nothing outlives the room: players live in the socket, a round in storage until it ends.
import { DurableObject } from 'cloudflare:workers';
import type { Env } from './index';
import { HONK, LEAD, MAX, ROUND, type Seat, freeSlot, hello, move, publicSeat, ranking } from './room-core';
interface Round { seed: number; ends: number }
export class Room extends DurableObject<Env> {
  private round: Round | null = null; private rate = new Map<WebSocket, { n: number; t: number; honk: number }>();
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); void ctx.blockConcurrencyWhile(async () => { this.round = (await ctx.storage.get<Round>('round')) ?? null; }); }
  private seat(ws: WebSocket): Seat | null { return (ws.deserializeAttachment() as Seat | null) ?? null; }
  private all(except?: WebSocket): { ws: WebSocket; p: Seat }[] { return this.ctx.getWebSockets().filter((w) => w !== except && w.readyState === WebSocket.READY_STATE_OPEN).flatMap((ws) => { const p = this.seat(ws); return p ? [{ ws, p }] : []; }).sort((a, b) => a.p.at - b.p.at); }
  private send(ws: WebSocket, m: unknown): void { try { ws.send(JSON.stringify(m)); } catch { /* closing */ } }
  private lobby(except?: WebSocket): void { const L = this.all(except), left = this.round ? Math.max(0, this.round.ends - Date.now()) : 0; for (const { ws, p } of L) this.send(ws, { t: 'room', me: p.s, host: L[0]!.p.s, race: left, racing: p.racing, players: L.map((x) => publicSeat(x.p)) }); }
  async fetch(): Promise<Response> {
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]; if (this.ctx.getWebSockets().length >= MAX + 3) return new Response('busy', { status: 429 });
    this.ctx.acceptWebSocket(server); return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string' || raw.length > 400) return ws.close(1009, 'size'); const now = Date.now(), r = this.rate.get(ws) ?? { n: 0, t: now, honk: 0 }; if (now - r.t > 5000) { r.n = 0; r.t = now; } this.rate.set(ws, r); if (++r.n > 60) return ws.close(1008, 'rate');
    let m: Record<string, unknown>; try { m = JSON.parse(raw) as Record<string, unknown>; } catch { return; } if (!m || typeof m !== 'object') return; const me = this.seat(ws);
    if (m.t === 'hi') {
      if (me) return; let old: Seat | null = null; for (const o of this.all(ws)) if (o.p.pid === m.pid) { old = o.p; o.ws.serializeAttachment(null); o.ws.close(4001, 'moved'); }
      const s = old?.s ?? freeSlot(this.all(ws).map((x) => x.p.s)); if (!s) { this.send(ws, { t: 'full' }); return ws.close(4002, 'full'); } const p = hello(m, s, old?.at ?? now); if (!p) return ws.close(1008, 'hello');
      if (old) { p.money = old.money; p.lot = old.lot; p.racing = old.racing; p.done = old.done; } ws.serializeAttachment(p); return this.lobby();
    }
    if (!me) return;
    if (m.t === 'p' && this.round && me.racing) { const v = move(m.v); if (!v) return; if (v[4] !== me.money || v[5] !== me.lot) { me.money = v[4]!; me.lot = v[5]!; ws.serializeAttachment(me); } for (const o of this.all(ws)) this.send(o.ws, { t: 'p', s: me.s, v }); return; }
    if (m.t === 'h' && this.round && me.racing && now - r.honk > HONK) { const to = this.all(ws).find((x) => x.p.s === m.to && x.p.racing); if (!to) return; r.honk = now; this.send(to.ws, { t: 'h', s: me.s }); return; }
    if (m.t === 'f' && this.round && me.racing) { const v = move(m.v); if (v) { me.money = v[4]!; me.lot = v[5]!; } if (now < this.round.ends - 1500) return; me.done = true; ws.serializeAttachment(me); if (this.all().every((x) => !x.p.racing || x.p.done)) await this.finish(); return; }
    if (m.t === 'go' && !this.round) {
      const L = this.all(); if (L[0]?.p.s !== me.s || L.length < 2) return; this.round = { seed: crypto.getRandomValues(new Uint32Array(1))[0]! >>> 1, ends: now + LEAD + ROUND }; await this.ctx.storage.put('round', this.round); await this.ctx.storage.setAlarm(this.round.ends + 3000);
      for (const { ws: w, p } of L) w.serializeAttachment({ ...p, money: 0, lot: 0, done: false, racing: true }); for (const { ws: w } of L) this.send(w, { t: 'go', seed: this.round.seed, lead: LEAD, dur: ROUND, players: L.map((x) => publicSeat(x.p)) });
    }
  }
  private async finish(): Promise<void> { if (!this.round) return; this.round = null; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); const L = this.all(), rows = ranking(L.map((x) => x.p)); for (const { ws, p } of L) { if (p.racing) this.send(ws, { t: 'end', rows }); ws.serializeAttachment({ ...p, racing: false, done: false }); } this.lobby(); }
  async alarm(): Promise<void> { await this.finish(); }
  private async gone(ws: WebSocket): Promise<void> { this.rate.delete(ws); const p = this.seat(ws); if (!p) return; const L = this.all(ws); if (!L.length) { this.round = null; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); return; } for (const o of L) this.send(o.ws, { t: 'bye', s: p.s }); this.lobby(ws); if (this.round && L.every((x) => !x.p.racing || x.p.done)) await this.finish(); }
  async webSocketClose(ws: WebSocket): Promise<void> { await this.gone(ws); }
  async webSocketError(ws: WebSocket): Promise<void> { await this.gone(ws); }
}
