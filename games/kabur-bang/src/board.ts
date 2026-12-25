/** Client of the weekly city ranking (../../../board). The game never waits for it and works the same without it. */
import { save, persist } from './store';
export const API = import.meta.env.DEV ? 'http://localhost:8799' : 'https://covatom-board.chalidade.workers.dev', GAME = 'kabur-bang';
export interface Entry { name: string; score: number }
export interface View { week: number; ends: number; cities: { id: string; total: number; players: number; top: Entry[] }[]; players: (Entry & { city: string })[]; champion: string | null }
/** Weeks turn over on Monday 00:00 in Jakarta, as on the server. */
export const weekNow = (ms = Date.now()): number => Math.floor((Math.floor((ms + 7 * 3600e3) / 864e5) - 4) / 7);
async function call<T>(path: string, body?: unknown): Promise<T> {
  const c = new AbortController(), k = setTimeout(() => c.abort(), 7000);
  try { const r = await fetch(API + path, { signal: c.signal, credentials: 'omit', ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) }); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as T; } finally { clearTimeout(k); }
}
export const fetchBoard = (): Promise<View> => call<View>(`/v1/board?game=${GAME}`);
/** This phone's random id: made here, tied to nothing. */
export function myId(): string { if (!save.pid) { save.pid = randomId(); persist(); } return save.pid; }
export const randomId = (): string => crypto.randomUUID?.() ?? Array.from({ length: 24 }, () => 'abcdefghij0123456789'[Math.floor(Math.random() * 20)]).join('');
export function addWeek(score: number, lots: number): void { const w = weekNow(); if (save.week.w !== w) save.week = { w, best: 0, lots: 0 }; if (score > save.week.best) save.week = { w, best: score, lots }; }
/** Takes the player off the public list. */
export function leaveBoard(): void { const id = save.pid; save.sent = ''; save.rank = { w: 0, n: 0 }; persist(); if (id) void call('/v1/leave', { game: GAME, id }).catch(() => undefined); }
let busy = false;
/** Sends this week's best run, once per change. Resolves to the city's rank, or null when offline or when there is nothing to send. */
export async function sendBest(): Promise<{ rank: number; total: number } | null> {
  if (!save.city || busy || save.week.w !== weekNow() || save.week.best < 500) return null; const key = [save.week.w, save.week.best, save.city, save.name].join('|');
  if (key === save.sent && save.rank.w === save.week.w) return null; busy = true;
  try { const r = await call<{ rank: number; total: number }>('/v1/score', { game: GAME, id: myId(), name: save.name, group: save.city, score: save.week.best, lots: save.week.lots }); save.sent = key; save.rank = { w: save.week.w, n: r.rank }; persist(); return r; } catch { return null; } finally { busy = false; }
}
