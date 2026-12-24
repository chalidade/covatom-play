/** Saved progress. localStorage, mirrored to native Preferences because iOS may clear web storage. */
import { Capacitor } from '@capacitor/core';
import type { BikeId } from './bike';
import type { Lang } from './i18n';
import { dailyMissions, dayNumber, type Mission, type MissionKind } from './rules';
const KEY = 'kabur-bang.v1';
export interface Save { best: number; wallet: number; runs: number; bike: BikeId; rider: string; colors: Record<string, string>; owned: string[]; sound: boolean; music: boolean; lang: Lang | null; tut: boolean; day: number; prog: number[]; paid: boolean[]; name: string }
const fresh = (): Save => ({ best: 0, wallet: 0, runs: 0, bike: 'bebek', rider: 'udin', colors: { bebek: '#b3131a', matic: '#1a4fb0', skuter: '#8fc7b5' }, owned: ['bebek', 'udin', 'siti'], sound: true, music: true, lang: null, tut: false, day: 0, prog: [0, 0, 0], paid: [false, false, false], name: '' });
function clean(x: unknown): Save {
  const f = fresh(); if (!x || typeof x !== 'object') return f; const o = x as Partial<Save>, num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : d);
  return { ...f, best: num(o.best, 0), wallet: num(o.wallet, 0), runs: num(o.runs, 0), bike: (['bebek', 'matic', 'skuter'] as const).find((b) => b === o.bike) ?? 'bebek', rider: ['udin', 'siti', 'kantor'].includes(o.rider ?? '') ? o.rider! : 'udin', colors: { ...f.colors, ...Object.fromEntries(Object.entries(o.colors ?? {}).filter(([, c]) => /^#[0-9a-f]{6}$/i.test(String(c)))) }, owned: [...new Set([...f.owned, ...(Array.isArray(o.owned) ? o.owned.filter((s) => typeof s === 'string') : [])])], sound: o.sound !== false, music: o.music !== false, lang: o.lang === 'id' || o.lang === 'en' ? o.lang : null, tut: o.tut === true, day: num(o.day, 0), prog: [0, 1, 2].map((i) => num(o.prog?.[i], 0)), paid: [0, 1, 2].map((i) => o.paid?.[i] === true), name: typeof o.name === 'string' ? o.name.slice(0, 16) : '' };
}
export const save: Save = fresh();
const native = Capacitor.isNativePlatform();
export async function loadSave(): Promise<void> {
  let raw: string | null = null; try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (!raw && native) { try { raw = (await (await import('@capacitor/preferences')).Preferences.get({ key: KEY })).value; } catch { /* first run */ } }
  let v: unknown = null; try { v = raw ? JSON.parse(raw) : null; } catch { /* damaged save */ } Object.assign(save, clean(v)); rollDay();
}
export function persist(): void { const s = JSON.stringify(save); try { localStorage.setItem(KEY, s); } catch { /* full or blocked */ } if (native) void import('@capacitor/preferences').then((m) => m.Preferences.set({ key: KEY, value: s })).catch(() => undefined); }
export function rollDay(): void { const d = dayNumber(); if (save.day !== d) { save.day = d; save.prog = [0, 0, 0]; save.paid = [false, false, false]; persist(); } }
export const missions = (): Mission[] => dailyMissions(save.day);
/** Adds (or, for "best of one run" missions, raises) progress. Returns the missions finished just now. */
export function progress(kind: MissionKind, n: number): Mission[] {
  const done: Mission[] = []; missions().forEach((m, i) => { if (m.kind !== kind || save.paid[i]) return; save.prog[i] = kind === 'reach' || kind === 'saved' ? Math.max(save.prog[i]!, n) : save.prog[i]! + n; if (save.prog[i]! >= m.goal) { save.paid[i] = true; save.wallet += m.reward; done.push(m); } }); return done;
}
