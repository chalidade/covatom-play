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
export type Lane = -1 | 0 | 1;
export const LANES: Lane[] = [-1, 0, 1];
export type Block = 'cone' | 'palang' | 'gerobak' | 'lubang';
export type Item = 'kopi' | 'karcis' | 'magnet';
export type LotKind = 'normal' | 'bonus' | 'chase';
/** Everything along a lot is placed in metres from its start. */
export interface Row { at: number; lanes: Lane[]; kind: Block }
export interface LotPlan { n: number; kind: LotKind; place: PlaceId; fare: number; length: number; bonus: boolean; rain: boolean; guards: number; hazard: 'none' | 'cat' | 'trolley'; hazardAt: number; rows: Row[]; coins: { at: number; lane: Lane }[]; hump: number | null; item: { at: number; lane: Lane; kind: Item } | null; patience: number }
const BLOCKS: Block[] = ['cone', 'palang', 'gerobak', 'lubang'];
/** Faster than this over a speed bump and the change falls out of your pocket. */
export const HUMP_SPEED = 3.2;
/** Lot 4, 9, 14... he chases you; lot 5, 10, 15... the patrol comes to the rescue. */
export const kindOf = (n: number): LotKind => (n % 5 === 0 ? 'bonus' : n % 5 === 4 ? 'chase' : 'normal');
export const chaseSpeed = (n: number) => 7.2 + 1.4 * hardness(n);
export function planLot(n: number, rng: Rng, prev?: PlaceId): LotPlan {
  const h = hardness(n), kind = kindOf(n), bonus = kind === 'bonus', chase = kind === 'chase', pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)]!;
  const order: PlaceId[] = ['warung', 'mart', 'atm', 'kafe', 'pasar'];
  let place = n <= 3 ? order[n - 1]! : pick(order);
  if (place === prev) place = order[(order.indexOf(place) + 1 + Math.floor(rng() * (order.length - 1))) % order.length]!;
  const length = bonus ? 30 : chase ? Math.round(lerp(66, 92, h)) : Math.round(lerp(16, 24, h) + rng() * 3);
  const block = (): Block => (n < 6 ? pick(BLOCKS.slice(0, 3)) : pick(BLOCKS));
  const guards = kind === 'normal' && n >= 7 && rng() < 0.3 + h * 0.25 ? 2 : 1, hz = rng();
  const hazard = kind !== 'normal' || n < 3 ? 'none' : hz < 0.32 ? 'cat' : hz < (n >= 6 ? 0.52 : 0.32) ? 'trolley' : 'none', hazardAt = length * (0.5 + rng() * 0.12);
  const rows: Row[] = [], coins: LotPlan['coins'] = []; let free: Lane = 0;
  if (chase) {
    const gap = lerp(9.6, 7.6, h); let last: Lane = 0;
    for (let at = 13; at < length - 4; at += gap + rng() * 1.2) {
      const two = rng() < lerp(0.35, 0.7, h); free = pick(LANES); if (free === last && rng() < 0.7) free = pick(LANES.filter((l) => l !== last)); const shut = LANES.filter((l) => l !== free);
      rows.push({ at, lanes: two ? shut : [last !== free ? last : pick(shut)], kind: block() }); for (const d of [-1.2, 0, 1.2]) coins.push({ at: at + d, lane: free }); last = free;
    }
  } else if (bonus) { for (let i = 0; i < 18; i++) coins.push({ at: 3 + i * 1.4, lane: Math.round(Math.sin(i / 2.6) * 1.2) as Lane }); }
  else {
    const want = n < 2 ? 0 : n < 6 ? 1 : 1 + (rng() < 0.4 + h * 0.4 ? 1 : 0), slots = [length * 0.3, length * 0.78].filter((a) => hazard === 'none' || Math.abs(a - hazardAt) > 3.4);
    for (let i = 0; i < Math.min(want, slots.length); i++) { const at = slots[i]!, open = pick(LANES), shut: Lane[] = n === 2 ? [0] : rng() < 0.3 + h * 0.3 ? LANES.filter((l) => l !== open) : [rng() < 0.6 ? 0 : pick(LANES)]; rows.push({ at, lanes: shut, kind: block() }); }
    const lane = n === 1 ? 0 : pick(LANES), start = 2.6 + rng() * (length - 9), count = 3 + Math.floor(rng() * 2); for (let i = 0; i < count; i++) { const at = start + i * 1.25, row = rows.find((r) => Math.abs(r.at - at) < 1.5); coins.push({ at, lane: row?.lanes.includes(lane) ? LANES.find((l) => !row.lanes.includes(l))! : lane }); }
  }
  // The first items teach what they do; after that they are a treat.
  let item: LotPlan['item'] = null; const lucky = rng(), what: Item | null = n === 3 ? 'kopi' : n === 6 ? 'karcis' : n === 8 ? 'magnet' : kind === 'normal' && n > 3 && lucky < 0.3 ? (lucky < 0.16 ? 'kopi' : lucky < 0.24 ? 'magnet' : 'karcis') : null;
  if (what) { const at = length * 0.54, row = rows.find((r) => Math.abs(r.at - at) < 2); item = { at, lane: pick(LANES.filter((l) => !row?.lanes.includes(l))), kind: what }; for (let i = coins.length - 1; i >= 0; i--) if (coins[i]!.lane === item.lane && Math.abs(coins[i]!.at - at) < 1) coins.splice(i, 1); }
  let hump: number | null = null; if (kind === 'normal' && n >= 3 && rng() < 0.45) hump = [0.62, 0.16, 0.9].map((k) => k * length).find((a) => rows.every((r) => Math.abs(r.at - a) > 2.6) && (hazard === 'none' || Math.abs(a - hazardAt) > 3.2) && (!item || Math.abs(item.at - a) > 1)) ?? null;
  return { n, kind, place, fare: PLACES[place].fare * (n > 10 ? 2 : 1), length, bonus, rain: n % 10 === 7 || n % 10 === 8, guards, hazard, hazardAt, rows, coins, hump, item, patience: length / 1.5 + lerp(11, 7, h) };
}
export type Watch = 'away' | 'tell' | 'look';
/** The attendant's attention: away -> tell ("?") -> look -> away. A tell may be a bluff. */
export class Watcher {
  state: Watch = 'away'; t: number; lookFor = 0; bluff = false; dur: number;
  constructor(private lot: number, private rng: Rng, first = true, private extra = 0, private stare = 1) { this.dur = this.t = first ? lerp(1.5, 2.1, rng()) : lerp(1.2, 2.8, rng()); }
  get tellTime() { return lerp(0.72, 0.48, hardness(this.lot)) - 0.14 * Math.min(1, Math.max(0, this.lot - 20) / 40) + this.extra + (this.lot === 1 ? 0.35 : this.lot === 2 ? 0.15 : 0); } // the first two lots are for learning
  /** Returns the state it just changed to, or null. */
  step(dt: number): Watch | null {
    this.t -= dt; if (this.state === 'look') this.lookFor += dt;
    if (this.t > 0) return null;
    const h = hardness(this.lot), r = this.rng;
    if (this.state === 'away') { this.state = 'tell'; this.bluff = this.lot >= 4 && r() < lerp(0.14, 0.3, h); this.dur = this.t = this.tellTime; }
    else if (this.state === 'tell' && !this.bluff) { this.state = 'look'; this.lookFor = 0; this.dur = this.t = lerp(1.1, 1.9 + 0.5 * h, r()) * this.stare; }
    else { this.state = 'away'; this.dur = this.t = this.bluff ? lerp(0.5, 1.3, r()) : lerp(1.2, lerp(3.0, 2.1, h), r()); this.bluff = false; }
    return this.state;
  }
  /** Something made a noise: he turns around right away. */
  alert() { if (this.state !== 'look') { this.state = 'tell'; this.bluff = false; this.dur = this.t = 0.32; } }
  /** Someone honked: he will turn around, with the usual warning. */
  poke() { if (this.state === 'away') { this.state = 'tell'; this.bluff = false; this.dur = this.t = this.tellTime; } }
  /** He believed the act, or got a coffee: busy for `s` seconds. */
  fool(s: number) { this.state = 'away'; this.bluff = false; this.dur = this.t = s; }
  /** A bad act makes him stare longer. */
  doubt(s: number) { if (this.state === 'look') { this.t += s; this.dur = this.t; } }
  sees(speed: number) { return this.state === 'look' && this.lookFor > DRIVE.grace && speed > DRIVE.caughtSpeed; }
}
export const RAIN_BRAKE = 0.6;
/** What being caught costs in a play-together round, where nobody is out. */
export const FEE = 2000;
export function drive(v: number, gas: boolean, dt: number, grip = 1, pull = 1): number {
  return gas ? Math.min(DRIVE.vmax, v + DRIVE.accel * pull * (1 - (v / DRIVE.vmax) * 0.55) * dt) : Math.max(0, v - DRIVE.brake * grip * dt);
}
export const nearMissBonus = (combo: number) => COIN * Math.min(6, Math.max(1, combo));
export const TITLES: { min: number; id: string; en: string }[] = [
  { min: 0, id: 'Donatur Tetap Parkir', en: 'Loyal Parking Donor' }, { min: 6000, id: 'Warga Pasrah', en: 'Gave Up Too Soon' }, { min: 15000, id: 'Pura-pura Nelpon', en: 'Fake Phone Caller' },
  { min: 30000, id: 'Spesialis Kabur', en: 'Escape Specialist' }, { min: 55000, id: 'Ninja Minimarket', en: 'Minimart Ninja' }, { min: 90000, id: 'Legenda Receh', en: 'Loose Change Legend' }, { min: 150000, id: 'Buronan Paguyuban Parkir', en: 'Most Wanted by Parking Men' },
];
export const titleFor = (saved: number) => [...TITLES].reverse().find((t) => saved >= t.min)!;
export const nextTitle = (saved: number) => TITLES.find((t) => t.min > saved) ?? null;
// --- acting: a needle sweeps 0..1..0; press while it is inside the zone
export const ACT = { period: 1.15, bonus: 500 };
export const actNeedle = (t: number) => { const p = (t / ACT.period) % 1; return p < 0.5 ? p * 2 : 2 - p * 2; };
export const actZone = (lot: number, upgrade: number, extra = 0): [number, number] => { const w = lerp(0.34, 0.2, hardness(lot)) + upgrade * 0.03 + extra; return [0.5 - w / 2, 0.5 + w / 2]; };
// --- who you ride as, what you ride, what you wear
export interface Stats { lots: number; near: number; acts: number; chases: number; coins: number; caught: number; reach: number; best: number }
export type StatKey = keyof Stats;
export interface Need { stat: StatKey; goal: number }
/** What a character or bike changes. Multipliers default to 1, additions to 0. */
export interface Perks { coin?: number; pull?: number; brake?: number; steer?: number; zone?: number; warn?: number; near?: number; ticket?: boolean; coffee?: number; stare?: number; tough?: boolean }
export type RiderId = 'udin' | 'siti' | 'kantor' | 'caca' | 'emak' | 'ojol' | 'pakrt' | 'dodi';
export interface Rider { id: RiderId; model: string; name: string; perks: Perks; need: Need | null }
export const RIDERS: Rider[] = [
  { id: 'udin', model: 'udin', name: 'Udin', perks: { coin: 100 }, need: null },
  { id: 'siti', model: 'siti', name: 'Siti', perks: { pull: 1.15, brake: 1.15 }, need: null },
  { id: 'kantor', model: 'kantor', name: 'Reza', perks: { zone: 0.12 }, need: { stat: 'acts', goal: 12 } },
  { id: 'caca', model: 'caca', name: 'Caca', perks: { near: 2 }, need: { stat: 'near', goal: 20 } },
  { id: 'emak', model: 'emak', name: 'Bu Yanti', perks: { tough: true }, need: { stat: 'chases', goal: 5 } },
  { id: 'ojol', model: 'ojol', name: 'Bang Yance', perks: { steer: 1.45, coffee: 1 }, need: { stat: 'lots', goal: 80 } },
  { id: 'pakrt', model: 'pakrt', name: 'Pak Slamet', perks: { ticket: true }, need: { stat: 'reach', goal: 14 } },
  { id: 'dodi', model: 'kang1', name: 'Mas Dodi', perks: { warn: 0.1, stare: 0.85 }, need: { stat: 'caught', goal: 25 } },
];
export type BikeId = 'bebek' | 'matic' | 'skuter';
export interface BikeSpec { id: BikeId; name: string; price: number; perks: Perks; bars: [number, number, number] }
/** bars: pull, brakes, handling, out of 5. */
export const BIKES: BikeSpec[] = [
  { id: 'bebek', name: 'Bebek', price: 0, perks: {}, bars: [3, 3, 3] },
  { id: 'matic', name: 'Matic', price: 12000, perks: { pull: 1.18, brake: 0.94 }, bars: [5, 2, 3] },
  { id: 'skuter', name: 'Skuter', price: 30000, perks: { brake: 1.28, steer: 0.92 }, bars: [3, 5, 2] },
];
export interface Helm { id: string; paint: string; stripe: string; metal?: boolean; need: Need | null }
export const HELMS: Helm[] = [
  { id: 'hitam', paint: '#202226', stripe: '#e9e6de', need: null }, { id: 'putih', paint: '#e9e6de', stripe: '#b3131a', need: null }, { id: 'proyek', paint: '#f0b90b', stripe: '#202226', need: { stat: 'lots', goal: 25 } },
  { id: 'pink', paint: '#e0649a', stripe: '#ffffff', need: { stat: 'near', goal: 40 } }, { id: 'merahputih', paint: '#c4121a', stripe: '#ffffff', need: { stat: 'chases', goal: 12 } }, { id: 'emas', paint: '#ffb21a', stripe: '#ffffff', metal: true, need: { stat: 'best', goal: 120000 } },
];
export const met = (need: Need | null, s: Stats) => !need || s[need.stat] >= need.goal;
/** The locked thing the player is closest to, for the "almost there" line. */
export function closest(s: Stats): { kind: 'rider' | 'helm'; id: string; need: Need; left: number; k: number } | null {
  const all = [...RIDERS.map((r) => ({ kind: 'rider' as const, id: r.id as string, need: r.need })), ...HELMS.map((h) => ({ kind: 'helm' as const, id: h.id, need: h.need }))];
  return all.filter((x): x is typeof x & { need: Need } => !!x.need && !met(x.need, s)).map((x) => ({ ...x, left: x.need.goal - s[x.need.stat], k: s[x.need.stat] / x.need.goal })).sort((a, b) => b.k - a.k)[0] ?? null;
}
export function perksOf(rider: RiderId, bike: BikeId): Required<Perks> {
  const a = RIDERS.find((r) => r.id === rider)!.perks, b = BIKES.find((x) => x.id === bike)!.perks, mul = (k: 'pull' | 'brake' | 'steer' | 'near' | 'stare') => (a[k] ?? 1) * (b[k] ?? 1);
  return { coin: a.coin ?? 0, pull: mul('pull'), brake: mul('brake'), steer: mul('steer'), near: mul('near'), stare: mul('stare'), zone: a.zone ?? 0, warn: a.warn ?? 0, ticket: a.ticket ?? false, coffee: a.coffee ?? 0, tough: a.tough ?? false };
}
// --- upgrades and daily check-in
export type Upgrade = 'kopi' | 'magnet' | 'akting';
export const MAX_UPGRADE = 4;
export const upgradeCost = (level: number) => [4000, 9000, 18000, 35000][level] ?? null;
export const coffeeTime = (level: number) => 4.5 + level * 0.9;
export const magnetTime = (level: number) => 9 + level * 2.5;
export interface Gift { cash?: number; item?: 'kopi' | 'karcis' }
export const GIFTS: Gift[] = [{ cash: 1000 }, { item: 'kopi' }, { cash: 2500 }, { item: 'karcis' }, { cash: 4000 }, { item: 'kopi' }, { cash: 12000 }];
export const rupiah = (n: number) => 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export interface Challenge { target: number; name: string; city?: string }
/** Reads ?t=38000&n=Budi&k=bekasi. Anything odd is ignored. */
export function parseChallenge(search: string): Challenge | null {
  const q = new URLSearchParams(search), raw = q.get('t') ?? '';
  if (!/^\d{3,7}$/.test(raw)) return null;
  const target = Number(raw); if (target < 500 || target > 5_000_000) return null;
  const k = q.get('k') ?? ''; return { ...(/^[a-z]{3,20}$/.test(k) ? { city: k } : {}), target, name: (q.get('n') ?? '').replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 16) };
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
