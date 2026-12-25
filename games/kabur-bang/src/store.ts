/** Saved progress. localStorage, mirrored to native Preferences because iOS may clear web storage. */
import { Capacitor } from '@capacitor/core';
import type { Lang } from './i18n'; import { isGroup } from './kota';
import { type BikeId, HELMS, RIDERS, type RiderId, type StatKey, type Stats, met, GIFTS, MAX_UPGRADE, type Upgrade, dailyMissions, dayNumber, type Mission, type MissionKind } from './rules';
const KEY = 'kabur-bang.v1';
export interface Save { best: number; wallet: number; runs: number; bike: BikeId; rider: RiderId; helm: string; stats: Stats; cards: number[]; colors: Record<string, string>; owned: string[]; sound: boolean; music: boolean; lang: Lang | null; tut: boolean; day: number; prog: number[]; paid: boolean[]; name: string; up: Record<Upgrade, number>; stock: { kopi: number; karcis: number }; giftDay: number; giftAt: number; dailyDay: number; dailyBest: number; taught: string[]; city: string | null; pid: string; clip: boolean; week: { w: number; best: number; lots: number }; sent: string; rank: { w: number; n: number }; q: { r: number; s: number }; clipOff: number }
const noStats = (): Stats => ({ lots: 0, near: 0, acts: 0, chases: 0, coins: 0, caught: 0, reach: 0, best: 0 });
const fresh = (): Save => ({ helm: 'hitam', stats: noStats(), cards: [], best: 0, wallet: 0, runs: 0, bike: 'bebek', rider: 'udin', colors: { bebek: '#b3131a', matic: '#1a4fb0', skuter: '#8fc7b5' }, owned: ['bebek', 'udin', 'siti'], sound: true, music: true, lang: null, tut: false, day: 0, prog: [0, 0, 0], paid: [false, false, false], name: '', up: { kopi: 0, magnet: 0, akting: 0 }, stock: { kopi: 0, karcis: 0 }, giftDay: 0, giftAt: 0, dailyDay: 0, dailyBest: 0, taught: [], city: null, pid: '', clip: true, week: { w: 0, best: 0, lots: 0 }, sent: '', rank: { w: 0, n: 0 }, q: { r: 0, s: 0 }, clipOff: 0 });
function clean(x: unknown): Save {
  const f = fresh(); if (!x || typeof x !== 'object') return f; const o = x as Partial<Save>, num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
  return { ...f, best: num(o.best, 0), wallet: num(o.wallet, 0), runs: num(o.runs, 0), bike: (['bebek', 'matic', 'skuter'] as const).find((b) => b === o.bike) ?? 'bebek', rider: RIDERS.find((r) => r.id === o.rider)?.id ?? 'udin', helm: HELMS.find((h) => h.id === o.helm)?.id ?? 'hitam', cards: Array.isArray(o.cards) ? [...new Set(o.cards.filter((c): c is number => Number.isInteger(c) && c >= 0 && c < 500))] : [], stats: Object.fromEntries(Object.keys(noStats()).map((k) => [k, Math.max(num(o.stats?.[k as StatKey], 0), k === 'best' ? num(o.best, 0) : 0)])) as unknown as Stats, colors: { ...f.colors, ...Object.fromEntries(Object.entries(o.colors ?? {}).filter(([, c]) => /^#[0-9a-f]{6}$/i.test(String(c)))) }, owned: [...new Set([...f.owned, ...(Array.isArray(o.owned) ? o.owned.filter((s) => typeof s === 'string') : [])])], sound: o.sound !== false, music: o.music !== false, lang: o.lang === 'id' || o.lang === 'en' ? o.lang : null, tut: o.tut === true, day: num(o.day, 0), prog: [0, 1, 2].map((i) => num(o.prog?.[i], 0)), paid: [0, 1, 2].map((i) => o.paid?.[i] === true), name: typeof o.name === 'string' ? o.name.slice(0, 16) : '', up: { kopi: Math.min(MAX_UPGRADE, num(o.up?.kopi, 0)), magnet: Math.min(MAX_UPGRADE, num(o.up?.magnet, 0)), akting: Math.min(MAX_UPGRADE, num(o.up?.akting, 0)) }, stock: { kopi: Math.min(9, num(o.stock?.kopi, 0)), karcis: Math.min(9, num(o.stock?.karcis, 0)) }, giftDay: num(o.giftDay, 0), giftAt: num(o.giftAt, 0) % GIFTS.length, dailyDay: num(o.dailyDay, 0), dailyBest: num(o.dailyBest, 0), taught: Array.isArray(o.taught) ? o.taught.filter((s) => typeof s === 'string').slice(0, 20) : [], city: typeof o.city === 'string' && isGroup(o.city) ? o.city : null, pid: typeof o.pid === 'string' && /^[a-z0-9-]{16,40}$/.test(o.pid) ? o.pid : '', clip: o.clip !== false, week: { w: num(o.week?.w, 0), best: num(o.week?.best, 0), lots: num(o.week?.lots, 0) }, sent: typeof o.sent === 'string' ? o.sent.slice(0, 80) : '', rank: { w: num(o.rank?.w, 0), n: num(o.rank?.n, 0) }, q: { r: typeof o.q?.r === 'number' && o.q.r > 0.3 && o.q.r < 3 ? o.q.r : 0, s: Math.min(2, num(o.q?.s, 0)) }, clipOff: num(o.clipOff, 0) };
}
export const save: Save = fresh();
const native = Capacitor.isNativePlatform();
export async function loadSave(): Promise<void> {
  let raw: string | null = null; try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (!raw && native) { try { raw = (await (await import('@capacitor/preferences')).Preferences.get({ key: KEY })).value; } catch { /* first run */ } }
  let v: unknown = null; try { v = raw ? JSON.parse(raw) : null; } catch { /* damaged save */ } Object.assign(save, clean(v)); rollDay();
}
export function persist(): void { const s = JSON.stringify(save); try { localStorage.setItem(KEY, s); } catch { /* full or blocked */ } if (native) void import('@capacitor/preferences').then((m) => m.Preferences.set({ key: KEY, value: s })).catch(() => undefined); }
export function rollDay(): void { const d = dayNumber(); if (save.day !== d) { save.day = d; save.prog = [0, 0, 0]; save.paid = [false, false, false]; persist(); } if (save.dailyDay !== d) { save.dailyDay = d; save.dailyBest = 0; } }
export const giftReady = (): boolean => save.giftDay !== dayNumber();
export function claimGift(): void { if (!giftReady()) return; const g = GIFTS[save.giftAt]!; save.wallet += g.cash ?? 0; if (g.item) save.stock[g.item] = Math.min(9, save.stock[g.item] + 1); save.giftAt = (save.giftAt + 1) % GIFTS.length; save.giftDay = dayNumber(); persist(); }
/** True the first time it is asked about `k`. */
export function teach(k: string): boolean { if (save.taught.includes(k)) return false; save.taught.push(k); persist(); return true; }
export const missions = (): Mission[] => dailyMissions(save.day);
/** Adds (or, for "best of one run" missions, raises) progress. Returns the missions finished just now. */
export function progress(kind: MissionKind, n: number): Mission[] {
  const done: Mission[] = []; missions().forEach((m, i) => { if (m.kind !== kind || save.paid[i]) return; save.prog[i] = kind === 'reach' || kind === 'saved' ? Math.max(save.prog[i]!, n) : save.prog[i]! + n; if (save.prog[i]! >= m.goal) { save.paid[i] = true; save.wallet += m.reward; done.push(m); } }); return done;
}
/** Riders bought before unlocking came by playing stay unlocked. */
export const hasRider = (id: RiderId): boolean => met(RIDERS.find((r) => r.id === id)!.need, save.stats) || (id === 'kantor' && save.owned.includes(id));
export const hasHelm = (id: string): boolean => met(HELMS.find((h) => h.id === id)!.need, save.stats);
/** Counts something and returns what that unlocked. `max` keeps the highest value instead of adding. */
export function count(k: StatKey, n = 1, max = false): { rider?: RiderId; helm?: string }[] {
  const r = RIDERS.filter((x) => !hasRider(x.id)), h = HELMS.filter((x) => !hasHelm(x.id)); save.stats[k] = max ? Math.max(save.stats[k], n) : save.stats[k] + n;
  return [...r.filter((x) => hasRider(x.id)).map((x) => ({ rider: x.id })), ...h.filter((x) => hasHelm(x.id)).map((x) => ({ helm: x.id }))];
}
