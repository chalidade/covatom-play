/** Pure game rules: no DOM, no three.js. Everything here is unit-tested. */
export const DRIVE = { accel: 4.2, brake: 12, vmax: 5.2, caughtSpeed: 0.35, grace: 0.15 };
export type PlaceId = 'mart' | 'warung' | 'atm' | 'pasar' | 'kafe';
export const PLACES: Record<PlaceId, { fare: number }> = { warung: { fare: 2000 }, mart: { fare: 2000 }, atm: { fare: 3000 }, pasar: { fare: 3000 }, kafe: { fare: 5000 } };
export const COIN = 500;
export const GAP = 7;
export type Rng = () => number;
export function mulberry(seed: number): Rng {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 for the first lot, 1 from about lot 16 on. */
export const hardness = (lot: number) => Math.min(1, Math.max(0, lot - 1) / 15);
export interface LotPlan { n: number; place: PlaceId; fare: number; length: number; bonus: boolean; guards: number; hazard: 'none' | 'cat' | 'trolley'; coins: number; patience: number }
export function planLot(n: number, rng: Rng, prev?: PlaceId): LotPlan {
  const h = hardness(n), bonus = n % 5 === 0;
  const order: PlaceId[] = ['warung', 'mart', 'atm', 'kafe', 'pasar'];
  let place = n <= 3 ? order[n - 1]! : order[Math.floor(rng() * order.length)]!;
  if (place === prev) place = order[(order.indexOf(place) + 1 + Math.floor(rng() * (order.length - 1))) % order.length]!;
  const length = bonus ? 24 : Math.round(lerp(15, 23, h) + rng() * 3);
  const guards = !bonus && n >= 7 && rng() < 0.3 + h * 0.25 ? 2 : 1;
  const hz = rng();
  const hazard = bonus || n < 3 ? 'none' : hz < 0.32 ? 'cat' : hz < 0.32 + (n >= 6 ? 0.2 : 0) ? 'trolley' : 'none';
  return { n, place, fare: PLACES[place].fare * (n > 10 ? 2 : 1), length, bonus, guards, hazard, coins: bonus ? 14 : 2 + Math.floor(rng() * 3), patience: length / 1.5 + lerp(9, 5.5, h) };
}
export type Watch = 'away' | 'tell' | 'look';
/** The attendant's attention: away -> tell ("?") -> look -> away. A tell may be a bluff. */
export class Watcher {
  state: Watch = 'away'; t: number; lookFor = 0; bluff = false; dur: number;
  constructor(private lot: number, private rng: Rng, first = true) { this.dur = this.t = first ? lerp(1.5, 2.1, rng()) : lerp(1.2, 2.8, rng()); }
  get tellTime() { return lerp(0.72, 0.46, hardness(this.lot)); }
  /** Returns the state it just changed to, or null. */
  step(dt: number): Watch | null {
    this.t -= dt; if (this.state === 'look') this.lookFor += dt;
    if (this.t > 0) return null;
    const h = hardness(this.lot), r = this.rng;
    if (this.state === 'away') { this.state = 'tell'; this.bluff = this.lot >= 4 && r() < lerp(0.14, 0.3, h); this.dur = this.t = this.tellTime; }
    else if (this.state === 'tell' && !this.bluff) { this.state = 'look'; this.lookFor = 0; this.dur = this.t = lerp(0.8, 1.5 + 0.5 * h, r()); }
    else { this.state = 'away'; this.dur = this.t = this.bluff ? lerp(0.5, 1.3, r()) : lerp(1.2, lerp(3.0, 2.1, h), r()); this.bluff = false; }
    return this.state;
  }
  /** Something made a noise: he turns around right away. */
  alert() { if (this.state !== 'look') { this.state = 'tell'; this.bluff = false; this.dur = this.t = 0.32; } }
  sees(speed: number) { return this.state === 'look' && this.lookFor > DRIVE.grace && speed > DRIVE.caughtSpeed; }
}
export function drive(v: number, gas: boolean, dt: number): number {
  return gas ? Math.min(DRIVE.vmax, v + DRIVE.accel * (1 - (v / DRIVE.vmax) * 0.55) * dt) : Math.max(0, v - DRIVE.brake * dt);
}
export const nearMissBonus = (combo: number) => COIN * Math.min(6, Math.max(1, combo));
export const TITLES: { min: number; id: string; en: string }[] = [
  { min: 0, id: 'Donatur Tetap Parkir', en: 'Loyal Parking Donor' }, { min: 6000, id: 'Warga Pasrah', en: 'Gave Up Too Soon' }, { min: 15000, id: 'Pura-pura Nelpon', en: 'Fake Phone Caller' },
  { min: 30000, id: 'Spesialis Kabur', en: 'Escape Specialist' }, { min: 55000, id: 'Ninja Minimarket', en: 'Minimart Ninja' }, { min: 90000, id: 'Legenda Receh', en: 'Loose Change Legend' }, { min: 150000, id: 'Buronan Paguyuban Parkir', en: 'Most Wanted by Parking Men' },
];
export const titleFor = (saved: number) => [...TITLES].reverse().find((t) => saved >= t.min)!;
export const rupiah = (n: number) => 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export interface Challenge { target: number; name: string }
/** Reads ?t=38000&n=Budi. Anything odd is ignored. */
export function parseChallenge(search: string): Challenge | null {
  const q = new URLSearchParams(search), raw = q.get('t') ?? '';
  if (!/^\d{3,7}$/.test(raw)) return null;
  const target = Number(raw); if (target < 500 || target > 5_000_000) return null;
  return { target, name: (q.get('n') ?? '').replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 16) };
}
export type MissionKind = 'lots' | 'near' | 'coins' | 'reach' | 'saved';
export interface Mission { kind: MissionKind; goal: number; reward: number }
export function dailyMissions(day: number): Mission[] {
  const r = mulberry(day * 7919 + 13), pool: Mission[] = [
    { kind: 'lots', goal: 12 + Math.floor(r() * 4) * 3, reward: 3000 }, { kind: 'near', goal: 5 + Math.floor(r() * 4) * 2, reward: 4000 }, { kind: 'coins', goal: 25 + Math.floor(r() * 4) * 10, reward: 3000 },
    { kind: 'reach', goal: 6 + Math.floor(r() * 5), reward: 5000 }, { kind: 'saved', goal: 20000 + Math.floor(r() * 5) * 5000, reward: 4000 }];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j]!, pool[i]!]; }
  return pool.slice(0, 3);
}
/** Local calendar day number. */
export const dayNumber = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
