// covatom-board: weekly ranking of cities and players.
//
//   GET  /v1/board?game=kabur-bang            cities, best players, last week's winner
//   POST /v1/score {game,id,name,group,score,lots}  → {rank, total, me}
//   POST /v1/leave {game,id}                  removes that player
//   GET  /v1/room/CODE  (WebSocket)          a play-together room, see room.ts
//
// Stored per week: a random id made by the game, the nickname, the city and the best score. No IP address, no account.
// Each week is its own table, dropped once it is two weeks old, so nothing builds up.
import { DurableObject } from 'cloudflare:workers';
import { isGroup } from '../../games/kabur-bang/src/kota';
import type { Room } from './room'; import { CODE } from './room-core';
import { type Entry, type Submission, ID, TOP, parse, total, weekEnds, weekOf } from './core';
export { Room } from './room';
export interface Env { BOARD: DurableObjectNamespace<Board>; ROOM: DurableObjectNamespace<Room>; LIMITER: RateLimit; ORIGINS: string }
const GAMES: Record<string, (g: string) => boolean> = { 'kabur-bang': isGroup };
interface City { id: string; total: number; players: number; top: Entry[] }
export interface View { week: number; ends: number; cities: City[]; players: (Entry & { city: string })[]; champion: string | null }

export class Board extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); this.sql.exec('CREATE TABLE IF NOT EXISTS city (week INTEGER, id TEXT, total INTEGER, players INTEGER, top TEXT, PRIMARY KEY (week, id)) WITHOUT ROWID'); }
  private table(week: number): string { return `p${Math.trunc(week)}`; }
  private open(week: number): string {
    const t = this.table(week); if (this.ready !== week) { this.sql.exec(`CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, name TEXT, city TEXT, score INTEGER) WITHOUT ROWID`); this.sql.exec(`CREATE INDEX IF NOT EXISTS ${t}_c ON ${t} (city, score DESC)`); for (let w = week - 2; w > week - 6; w--) { this.sql.exec(`DROP TABLE IF EXISTS ${this.table(w)}`); this.sql.exec('DELETE FROM city WHERE week = ?', w); } this.ready = week; } return t;
  }
  private ready = -1;
  private refresh(week: number, t: string, city: string, delta: number): void {
    const top = this.sql.exec<{ name: string; score: number }>(`SELECT name, score FROM ${t} WHERE city = ? ORDER BY score DESC LIMIT ${TOP}`, city).toArray();
    this.sql.exec('INSERT INTO city (week, id, total, players, top) VALUES (?1, ?2, ?3, MAX(0, ?4), ?5) ON CONFLICT (week, id) DO UPDATE SET total = ?3, players = MAX(0, players + ?4), top = ?5', week, city, total(top), delta, JSON.stringify(top));
  }
  submit(s: Submission): { rank: number; total: number; best: number } {
    const week = weekOf(Date.now()), t = this.open(week), old = this.sql.exec<{ name: string; city: string; score: number }>(`SELECT name, city, score FROM ${t} WHERE id = ?`, s.id).toArray()[0], best = Math.max(old?.score ?? 0, s.score);
    if (!old || old.city !== s.group || old.name !== s.name || old.score < s.score) {
      this.sql.exec(`INSERT INTO ${t} (id, name, city, score) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (id) DO UPDATE SET name = ?2, city = ?3, score = ?4`, s.id, s.name, s.group, best);
      this.refresh(week, t, s.group, old?.city === s.group ? 0 : 1); if (old && old.city !== s.group) this.refresh(week, t, old.city, -1);
    }
    const mine = this.sql.exec<{ total: number }>('SELECT total FROM city WHERE week = ? AND id = ?', week, s.group).toArray()[0]!.total;
    return { rank: 1 + this.sql.exec<{ n: number }>('SELECT COUNT(*) n FROM city WHERE week = ? AND total > ?', week, mine).one().n, total: mine, best };
  }
  leave(id: string): void { for (const w of [weekOf(Date.now()), weekOf(Date.now()) - 1]) { const t = this.open(weekOf(Date.now())).replace(/\d+$/, String(w)); if (!this.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", t).toArray().length) continue; const old = this.sql.exec<{ city: string }>(`DELETE FROM ${t} WHERE id = ? RETURNING city`, id).toArray()[0]; if (old) this.refresh(w, t, old.city, -1); } }
  view(): View {
    const week = weekOf(Date.now()); this.open(week); const read = (w: number) => this.sql.exec<{ id: string; total: number; players: number; top: string }>('SELECT id, total, players, top FROM city WHERE week = ? AND total > 0 ORDER BY total DESC, id', w).toArray();
    const cities = read(week).map((c) => ({ id: c.id, total: c.total, players: c.players, top: JSON.parse(c.top) as Entry[] }));
    return { week, ends: weekEnds(week), cities, players: cities.flatMap((c) => c.top.map((p) => ({ ...p, city: c.id }))).sort((a, b) => b.score - a.score).slice(0, 20), champion: read(week - 1)[0]?.id ?? null };
  }
}

let cache: { game: string; at: number; body: string } | null = null;
export default {
  async fetch(req, env): Promise<Response> {
    const u = new URL(req.url), origin = req.headers.get('origin') ?? '', ok = env.ORIGINS.split(',').includes(origin), h: Record<string, string> = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'origin', ...(ok ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } : {}) };
    const out = (b: unknown, status = 200) => new Response(typeof b === 'string' ? b : JSON.stringify(b), { status, headers: h });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    try {
      if (u.pathname.startsWith('/v1/room/')) {
        const code = u.pathname.slice(9); if (!CODE.test(code)) return out({ error: 'code' }, 404); if (!ok) return out({ error: 'origin' }, 403); if (req.headers.get('upgrade') !== 'websocket') return out({ error: 'websocket' }, 426);
        if (!(await env.LIMITER.limit({ key: 'r' + (req.headers.get('cf-connecting-ip') ?? 'none') })).success) return out({ error: 'slow down' }, 429); return await env.ROOM.get(env.ROOM.idFromName('kabur-bang:' + code)).fetch(req);
      }
      if (req.method === 'GET' && u.pathname === '/v1/board') {
        const game = u.searchParams.get('game') ?? ''; if (!Object.hasOwn(GAMES, game)) return out({ error: 'game' }, 404);
        if (cache?.game !== game || Date.now() - cache.at > 15000) cache = { game, at: Date.now(), body: JSON.stringify(await env.BOARD.get(env.BOARD.idFromName(game)).view()) }; return out(cache.body);
      }
      if (req.method === 'POST' && (u.pathname === '/v1/score' || u.pathname === '/v1/leave')) {
        if (!ok) return out({ error: 'origin' }, 403); if (!(await env.LIMITER.limit({ key: req.headers.get('cf-connecting-ip') ?? 'none' })).success) return out({ error: 'slow down' }, 429);
        if (Number(req.headers.get('content-length') ?? 0) > 600) return out({ error: 'size' }, 413); const text = await req.text(); if (text.length > 600) return out({ error: 'size' }, 413);
        let body: Record<string, unknown>; try { body = JSON.parse(text) as Record<string, unknown>; } catch { return out({ error: 'json' }, 400); }
        const game = typeof body?.game === 'string' ? body.game : ''; if (u.pathname === '/v1/leave') { if (!Object.hasOwn(GAMES, game) || !ID.test(String(body.id))) return out({ error: 'id' }, 400); await env.BOARD.get(env.BOARD.idFromName(game)).leave(String(body.id)); cache = null; return out({ ok: true }); }
        const s = Object.hasOwn(GAMES, game) ? parse(body, GAMES[game]!) : null; if (!s) return out({ error: 'score' }, 400);
        const r = await env.BOARD.get(env.BOARD.idFromName(game)).submit(s); cache = null; return out({ ...r, name: s.name });
      }
      return out({ error: 'not found' }, 404);
    } catch (e) { console.error(e); return out({ error: 'server' }, 500); }
  },
} satisfies ExportedHandler<Env>;
