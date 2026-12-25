/** The run itself: riding, attendants, hazards, camera. Talks to the UI through GameEvents. */
import * as THREE from 'three';
import { audio } from './audio';
import type { Assets, Look } from './assets';
import { Bike } from './bike';
import { Friends } from './friends';
import { buzz } from './native';
import { Person } from './people';
import { ACT, type BikeId, COIN, DRIVE, FEE, HELMS, HUMP_SPEED, type Item, type Perks, RIDERS, type RiderId, perksOf, type LotPlan, type PlaceId, RAIN_BRAKE, type Rng, type Upgrade, Watcher, actNeedle, actZone, chaseSpeed, coffeeTime, drive, hardness, magnetTime, mulberry, nearMissBonus, nextTitle, planLot } from './rules';
import { LANE_W, type Lot, type Obstacle, Street } from './street';
export type State = 'home' | 'run' | 'caught' | 'over' | 'pause';
export interface GameEvents {
  score(saved: number, add: number): void; lot(plan: LotPlan): void; escaped(plan: LotPlan): void; near(combo: number, bonus: number): void; coin(n: number): void; caught(by: 'look' | 'time' | 'chase'): void; act(ok: boolean): void; item(kind: Item): void; rescued(): void; paid(): void; coffee(): void; chase(): void; rain(): void; bumped(): void; rank(min: number): void; hump(): void; over(shot: HTMLCanvasElement): void; hazard(kind: 'cat' | 'trolley'): void; suspicious(): void; bonus(): void; watch(level: 0 | 1 | 2): void;
}
interface Guard { p: Person; w: Watcher; lot: Lot; z: number; x: number; away: number; clip: string; yaw: number; bark: number; treat: number }
const GAP_MAX = 3, GAP_LOST = 0.7;
const LOOKS: Look[] = ['siang', 'sore', 'malam'], CLIPS = ['phone_text', 'phone_talk', 'drink', 'phone_text', 'idle_look_around'];
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt)), tmp = new THREE.Vector3(), head = new THREE.Vector3();
const near = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d; };

export class Game {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600); street: Street; bike!: Bike; state: State = 'home'; gas = false; z = 0; speed = 0; saved = 0; passed = 0; combo = 0; coins = 0; nears = 0; revived = false; private rng: Rng = mulberry(1); private planned = 0; private prev?: PlaceId; lot!: Lot; private patience = 0; private warned = false; private guards: Guard[] = []; private pool: Person[] = []; private satgas: Person | null = null; private cat: { o: THREE.Object3D; parts: THREE.Object3D[]; lot: Lot | null; x: number; dir: number; hit: number } | null = null; private cart: THREE.Object3D; private cartLot: Lot | null = null; private hzTold = false; private phones: THREE.Object3D[] = []; private t = 0; private caughtT = 0; private by: Guard | null = null; private armed = 0; private camPos = new THREE.Vector3(1.9, 1.35, -3.1); private camLook = new THREE.Vector3(0, 1, 0); private shake = 0; private level: 0 | 1 | 2 = 0; private shotWanted = false; private coinRun = 0; private wr: Rng = mulberry(2); x = 0; lane = 0; gap = GAP_MAX; coffee = 0; shield = false; magnet = 0; upgrades: Record<Upgrade, number> = { kopi: 0, magnet: 0, akting: 0 }; perks: Required<Perks> = perksOf('udin', 'bebek'); private humped = false; private toughUsed = false; private actT = 0; private acted = false; private flying: Obstacle[] = []; private cup: { o: THREE.Object3D; t: number; to: Person } | null = null; private rainTold = false; private stepT = 0; private sore = 0;
  friends: Friends; /** A play-together round: being caught costs money and time, nobody is out. */ match = false; /** Everything waits for the countdown. */ frozen = false;
  constructor(private renderer: THREE.WebGLRenderer, private assets: Assets, private ev: GameEvents) {
    this.street = new Street(this.scene, assets); this.friends = new Friends(this.scene, assets); const k = assets.make('kucing'), parts: THREE.Object3D[] = []; k.traverse((o) => { if (/^(leg|tail)/.test(o.name)) parts.push(o); }); k.visible = false; k.scale.setScalar(1.15); this.scene.add(k); this.cat = { o: k, parts, lot: null, x: 0, dir: 1, hit: 0 }; this.cart = assets.make('troli'); this.cart.visible = false; this.scene.add(this.cart); this.addPerson('kang1');
  }
  addPerson(n: string): void { const p = new Person(this.assets, n); p.root.visible = false; this.scene.add(p.root); const ph = this.assets.make('hp'); this.phones.push(ph); if (n === 'satgas') { this.satgas = p; return; } this.pool.push(p); const h = p.bone('R_Hand'); h.add(ph); ph.position.set(0.085, -0.03, 0.0); ph.rotation.set(0.2, 0, Math.PI / 2); ph.userData.owner = p; }
  setBike(id: BikeId, rider: RiderId, color: string, helm = 'hitam'): void { this.perks = perksOf(rider, id); if (this.bike) this.scene.remove(this.bike.root); this.bike = new Bike(this.assets, id, RIDERS.find((r) => r.id === rider)!.model, color, HELMS.find((h) => h.id === helm) ?? HELMS[0]!); this.bike.root.rotation.y = Math.PI; this.bike.root.position.z = this.z; this.scene.add(this.bike.root); }
  private person(i: number): Person { const busy = new Set(this.guards.map((g) => g.p)); const free = this.pool.filter((p) => !busy.has(p)); return free[i % Math.max(1, free.length)] ?? this.pool[0]!; }
  private extend(): void {
    const L = this.street.lots; while (this.planned < 3 || L[L.length - 1] === this.lot || L[L.length - 1]!.z1 > this.z - 50) {
      const plan = planLot(++this.planned, this.rng, this.prev); this.prev = plan.place; const lot = this.street.addLot(plan); this.staff(lot);
    }
  }
  private staff(lot: Lot): void {
    const n = lot.plan.n; if (lot.plan.bonus) { if (this.satgas) { this.satgas.root.visible = true; this.satgas.root.position.set(1.72, 0, lot.z1 + 7); this.satgas.root.rotation.y = -0.4 + Math.PI; this.satgas.play('talk', 0); } const p = this.person(n); if (this.pool.length > 1) { p.root.visible = true; p.root.position.set(1.7, 0, lot.z1 + 5.7); p.root.rotation.y = 0.1; p.play('idle', 0); p.mood = -0.4; p.look = null; this.guards.push({ p, w: new Watcher(n, this.wr), lot, z: lot.z1 + 5.7, x: 1.7, away: 0.1, clip: 'idle', yaw: 0.1, bark: 0, treat: 0 }); } return; }
    for (let i = 0; i < Math.min(lot.plan.guards, this.pool.length > 2 ? 2 : 1); i++) {
      const p = this.person(n + i), z = i ? lot.z0 - lot.plan.length * 0.5 : lot.plan.kind === 'chase' ? lot.z0 + 1.4 : lot.z1 - 1.3, x = i ? 1.82 : 1.66 + this.wr() * 0.12, away = Math.PI + (this.wr() - 0.5) * 1.5, clip = CLIPS[Math.floor(this.wr() * CLIPS.length)]!; p.root.visible = true; p.root.position.set(x, 0, z); p.root.rotation.y = away; p.play(clip, 0, 1, this.wr() * 2); p.mood = 0; p.talk = 0; p.look = null; this.phone(p, clip); this.guards.push({ p, w: this.watcher(lot), lot, z, x, away, clip, yaw: away, bark: 0, treat: 0 });
    }
  }
  private watcher(l: Lot): Watcher { return new Watcher(l.plan.n, this.wr, true, (l.plan.rain ? 0.28 : 0) + this.perks.warn, this.perks.stare); }
  private phone(p: Person, clip: string): void { for (const h of this.phones) if (h.userData.owner === p) h.visible = clip.startsWith('phone'); }
  reset(state: State, seed = (Math.random() * 2 ** 31) | 0): void {
    if (state === 'home') { this.match = false; this.friends.clear(); } this.frozen = false; this.street.closed = this.match; this.street.reset(seed ^ 0x5bd1); this.wr = mulberry(seed ^ 0x9e37); this.x = 0; this.lane = 0; this.gap = GAP_MAX; this.coffee = 0; this.shield = false; this.magnet = 0; this.acted = false; this.actT = 0; this.flying = []; this.rainTold = false; this.sore = 0; if (this.cup) { this.scene.remove(this.cup.o); this.cup = null; } audio.bpm = 138; audio.rain(false); for (const g of this.guards) g.p.root.visible = false; if (this.satgas) this.satgas.root.visible = false; this.guards = []; this.rng = mulberry(seed); this.planned = 0; this.prev = undefined; this.z = 0; this.speed = 0; this.saved = 0; this.passed = 0; this.combo = 0; this.coins = 0; this.nears = 0; this.revived = false; this.by = null; this.level = 0; this.coinRun = 0; this.cat!.lot = null; this.cat!.o.visible = false; this.cart.visible = false; this.cartLot = null; this.hzTold = false; this.bike.lookBack = 0; this.bike.rider.mood = 0; this.street.setLook('siang', true); this.extend(); this.enter(this.street.lots[0]!); this.state = state; this.bike.root.position.set(0, 0, 0);
    if (state === 'home') { const g = this.guards[0]; if (g) { g.p.root.position.set(-0.28, 0, 2.7); g.p.root.rotation.y = g.away = Math.PI - 0.55; g.p.play('phone_text', 0); this.phone(g.p, 'phone'); g.clip = 'phone_text'; } this.camPos.set(1.75, 1.35, -3.0); this.camLook.set(0.12, 1.0, 0); }
  }
  private enter(l: Lot): void { this.lot = l; this.gap = GAP_MAX; this.humped = false; this.toughUsed = false; if (this.near) { this.near = 0; this.ev.watch(0); } this.street.rainOn = l.plan.rain; audio.rain(l.plan.rain); audio.bpm = l.plan.kind === 'chase' ? 166 : 138 + 12 * hardness(l.plan.n); if (l.plan.rain && !this.rainTold && this.state === 'run') { this.rainTold = true; this.ev.rain(); } if (!l.plan.rain) this.rainTold = false; if (l.plan.kind === 'chase' && this.state === 'run') { this.ev.chase(); audio.whistle(false); } this.patience = l.plan.patience; this.warned = false; this.hzTold = false; const n = l.plan.n; this.street.setLook(LOOKS[Math.floor((n - 1) / 4) % 3]!); if (this.state === 'run') { this.ev.lot(l.plan); if (l.plan.bonus) { this.ev.bonus(); audio.siren(); } } if (l.plan.hazard === 'cat') { this.cat!.lot = l; this.cat!.x = 1.75; this.cat!.dir = -1; this.cat!.hit = 0; this.cat!.o.visible = true; } if (l.plan.hazard === 'trolley') { this.cartLot = l; this.cart.visible = true; } }
  start(seed?: number, stock: { kopi: number; karcis: boolean } = { kopi: 0, karcis: false }): void { this.reset('run', seed); this.coffee = Math.min(3, stock.kopi + this.perks.coffee); this.shield = stock.karcis || this.perks.ticket; audio.startMusic(); this.ev.lot(this.lot.plan); this.ev.score(0, 0); }
  revive(): void { this.revived = true; this.x = 0; this.lane = 0; this.gap = GAP_MAX; this.sore = 1.5; for (const b of this.lot.blocks) { if (b.z < this.z + 1 && b.z > this.z - 5) b.hit = 1; b.o.visible = b.hit === 0; } if (this.lot.item && !this.lot.item.taken) this.lot.item.o.visible = true; audio.rain(this.lot.plan.rain); this.state = 'run'; this.speed = 0; this.gas = false; this.patience = Math.max(9, this.lot.plan.patience * 0.7); this.warned = false; this.bike.lookBack = 0; this.bike.rider.mood = 0; for (const g of this.guards) { g.w = this.watcher(g.lot); g.treat = 0; g.w.t = g.w.dur = 2.4; g.p.root.position.set(g.x, 0, g.z); g.yaw = g.away; g.p.mood = 0; g.p.talk = 0; g.p.look = null; g.p.play(g.clip, 0); this.phone(g.p, g.clip); } for (const c of this.lot.coins) c.o.visible = !c.taken; this.by = null; this.setLevel(0); audio.startMusic(); audio.hold(0); }
  private setLevel(l: 0 | 1 | 2): void { if (l === this.level) return; this.level = l; audio.hold(l); this.ev.watch(l); }
  private catchBy(g: Guard | null, why: 'look' | 'time' | 'chase'): void {
    if (this.shield) { // the official ticket: shown once, and he has to let you go
      this.shield = false; for (const x of this.guards) if (x.lot === this.lot) { x.w.fool(3); x.treat = 0; } this.gap = GAP_MAX; this.sore = 1; this.patience = Math.max(this.patience, 8); this.warned = false; this.setLevel(0); audio.power(); buzz('medium'); this.ev.rescued(); return;
    }
    this.x = 0; this.lane = 0; this.bike.steer = 0; for (const b of this.lot.blocks) if (Math.abs(b.z - this.z + 1.5) < 5) b.o.visible = false; if (this.lot.item) this.lot.item.o.visible = false; audio.rain(false);
    this.state = 'caught'; this.caughtT = 0; this.by = g ?? this.guards.find((x) => x.lot === this.lot) ?? null; audio.whistle(); audio.stopMusic(); audio.hold(2); buzz('heavy'); this.shake = 0.5; this.combo = 0; this.speed = 0; this.gas = false; this.shotWanted = !this.match; for (const c of this.lot.coins) c.o.visible = false; // keep the close-up clear
    if (this.by) { const p = this.by.p; p.root.position.set(0.86, 0, this.z - 0.50); this.by.yaw = p.root.rotation.y = -2.05; p.play('talk', 0, 1.15, 0.9); this.phone(p, ''); p.mood = -1; p.talk = 1; p.look = head; } this.bike.lookBack = -0.75; this.bike.rider.mood = -0.6; this.ev.watch(0); this.level = 0; this.ev.caught(why); this.camPos.set(0.1, 1.6, this.z - 4.3); this.camLook.set(0.42, 1.2, this.z - 0.3);
  }
  /** Screen position of the head of the attendant who matters now, for the marker. */
  marker(w: number, h: number): { x: number; y: number; state: 'away' | 'tell' | 'look'; k: number } | null {
    if (this.state !== 'run' || this.lot.plan.kind !== 'normal') return null; let best: Guard | null = null; for (const g of this.guards) { if (g.lot !== this.lot || g.z > this.z + 0.5) continue; const rank = (x: Guard) => ({ away: 0, tell: 1, look: 2 })[x.w.state] * 100 - Math.abs(x.z - this.z); if (!best || rank(g) > rank(best)) best = g; } if (!best) return null;
    tmp.set(best.p.root.position.x, 2.08, best.p.root.position.z).project(this.camera); if (tmp.z > 1) return null; return { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h, state: best.w.state, k: best.w.t / best.w.dur };
  }
  update(dt: number): void {
    this.t += dt; if (this.state === 'pause') return; const run = this.state === 'run' && !this.frozen, gas = run && this.gas, was = this.speed;
    if (run) {
      const pl = this.lot.plan, inside = this.z < this.lot.z0 + 0.6, chase = pl.kind === 'chase' && inside, before = this.saved;
      if (chase) this.speed += (chaseSpeed(pl.n) - this.speed) * Math.min(1, dt * 2.2); else { this.speed = drive(this.speed, gas, dt, (pl.rain ? RAIN_BRAKE : 1) * this.perks.brake, this.perks.pull); if (this.speed > DRIVE.vmax && !pl.bonus) this.speed = Math.max(DRIVE.vmax, this.speed - 6 * dt); }
      if (pl.bonus && gas) this.speed = Math.min(DRIVE.vmax * 1.35, this.speed + 3 * dt); if (!gas && !chase && was > 2.4 && this.speed <= 2.4) audio.brake(was / 5);
      this.z -= this.speed * dt; this.sore -= dt; const tx = this.lane * LANE_W, dx = tx - this.x, rate = this.speed > 0.3 ? Math.min(5.2, 0.6 + this.speed * 1.35) * this.perks.steer : 0; this.x += Math.sign(dx) * Math.min(Math.abs(dx), rate * dt); this.bike.steer = Math.abs(dx) > 0.03 && rate ? -Math.sign(dx) * Math.min(1, Math.abs(dx) * 2) : 0;
      let lvl: 0 | 1 | 2 = 0; this.armed -= dt;
      if (chase) this.chase(dt); if (this.state !== 'run') return;
      for (const g of this.guards) {
        if (g.lot !== this.lot || pl.kind !== 'normal' || !inside || g.z > this.z + 0.6) continue; const c = g.w.step(dt); if (g.treat > 0) g.treat -= dt;
        if (c === 'tell') { this.armed = this.speed > 1.2 ? g.w.dur + DRIVE.grace + 0.12 : 0; audio.tell(); buzz('light'); }
        if (c === 'look') { if (this.speed <= DRIVE.caughtSpeed) this.armed = 0; if (this.level < 2) { this.acted = false; this.actT = Math.random() * ACT.period; } }
        if (g.w.state === 'look' && this.armed > 0 && this.speed <= DRIVE.caughtSpeed) { this.armed = 0; this.combo++; this.nears++; const b = nearMissBonus(this.combo) * this.perks.near; this.saved += b; audio.near(this.combo); buzz('medium'); this.ev.near(this.combo, b); this.ev.score(this.saved, b); }
        if (g.w.sees(this.speed)) { this.catchBy(g, 'look'); if (this.state !== 'run') return; } lvl = Math.max(lvl, g.w.state === 'look' ? 2 : g.w.state === 'tell' ? 1 : 0) as 0 | 1 | 2;
      }
      this.actT += dt; this.setLevel(lvl);
      if (inside && pl.kind === 'normal') { this.patience -= dt; if (this.patience < 4 && !this.warned) { this.warned = true; this.ev.suspicious(); } if (this.patience <= 0) { this.catchBy(null, 'time'); if (this.state !== 'run') return; } }
      this.extend(); this.collect(dt); this.obstacles(dt); this.hazards(dt); if (this.state !== 'run') return;
      if (this.z < this.lot.z1 - 0.4) { this.passed++; this.coinRun = 0; if (!pl.bonus) this.saved += pl.fare; audio.win(); buzz('medium'); this.ev.escaped(pl); this.ev.score(this.saved, pl.bonus ? 0 : pl.fare); for (const g of this.guards) if (g.lot === this.lot) { g.p.play('walk', 0.15, 1.4); g.p.mood = -1; g.p.talk = 1; g.bark = 1.6; this.phone(g.p, ''); g.yaw = near(g.yaw, Math.PI); } const i = this.street.lots.indexOf(this.lot); this.enter(this.street.lots[i + 1]!); this.setLevel(0); this.extend(); this.street.dropBehind(this.z); this.guards = this.guards.filter((g) => this.street.lots.includes(g.lot) || ((g.p.root.visible = false), false)); }
      const up = nextTitle(before); if (up && this.saved >= up.min) this.ev.rank(up.min);
    }
    this.debris(dt);
    this.bike.root.position.z = this.z; this.bike.root.position.x = this.x; this.bike.update(dt, this.speed, gas || (run && this.lot.plan.kind === 'chase')); audio.engine(this.speed, gas, run || this.state === 'home'); audio.tick();
    head.set(this.x, 1.5, this.z + 0.15); for (const g of this.guards) this.animate(g, dt); if (this.satgas?.root.visible) { this.satgas.update(dt); this.satgas.talk = 0.7; }
    for (const l of this.street.lots) { for (const c of l.coins) c.o.rotation.y = this.t * 2.6; if (l.item) { l.item.o.rotation.y = this.t * 1.8; l.item.o.position.y = 0.95 + Math.sin(this.t * 3) * 0.07; } } this.street.update(dt, this.z, this.x); this.moveCamera(dt);
    if (this.state === 'caught') { this.caughtT += dt; if (this.caughtT > 1.5) { if (this.match) { this.saved = Math.max(0, this.saved - FEE); this.revive(); this.ev.score(this.saved, 0); this.ev.paid(); } else { this.state = 'over'; this.snapNext = true; } } }
    if (this.friends.map.size) this.friends.update(dt, this.z);
  }
  /** Someone else in the round honked: here he turns around, in a chase he gains a step. */
  honked(): boolean { if (this.state !== 'run' || this.frozen || this.lot.plan.bonus) return false; if (this.lot.plan.kind === 'chase') { this.gap = Math.max(1.2, this.gap - 0.6); return true; } let hit = false; for (const g of this.guards) if (g.lot === this.lot && g.z < this.z + 0.6 && g.treat <= 0 && g.w.state === 'away') { g.w.poke(); this.armed = this.speed > 1.2 ? g.w.dur + DRIVE.grace + 0.12 : 0; hit = true; } if (hit) audio.tell(); return hit; }
  /** Time is up: the round stops where it stands. */
  stop(): void { this.state = 'over'; this.caughtT = 1.4; this.by = null; this.speed = 0; this.gas = false; this.x = 0; this.lane = 0; this.bike.steer = 0; this.friends.clear(); audio.stopMusic(); audio.rain(false); this.setLevel(0); this.ev.watch(0); for (const g of this.guards) g.p.root.visible = false; for (const b of this.lot.blocks) b.o.visible = false; for (const c of this.lot.coins) c.o.visible = false; if (this.lot.item) this.lot.item.o.visible = false; }
  /** What friends need to draw this rider: [z, x, speed, watched, money, lot, caught]. */
  pose(): number[] { return [this.z, this.x, this.speed, this.level, this.saved, this.passed, this.state === 'caught' ? 1 : 0].map((v) => Math.round(v * 100) / 100); }
  /** Changes lane; only takes effect while the bike rolls. */
  shift(d: -1 | 1): void { if (this.state !== 'run') return; const n = Math.max(-1, Math.min(1, this.lane + d)); if (n !== this.lane) { this.lane = n; audio.whoosh(); buzz('light'); } }
  /** The acting needle while he stares at a stopped rider, or null. */
  acting(): { needle: number; zone: [number, number] } | null { if (this.state !== 'run' || this.level !== 2 || this.acted || this.speed > DRIVE.caughtSpeed) return null; return { needle: actNeedle(this.actT), zone: actZone(this.lot.plan.n, this.upgrades.akting, this.perks.zone) }; }
  act(): void {
    const a = this.acting(); if (!a) return; this.acted = true; const ok = a.needle >= a.zone[0] && a.needle <= a.zone[1];
    for (const g of this.guards) if (g.lot === this.lot && g.w.state === 'look') { if (ok) g.w.fool(2.3 + this.wr() * 0.9); else g.w.doubt(0.8); }
    if (ok) { this.saved += ACT.bonus; audio.good(); buzz('medium'); this.setLevel(0); this.ev.score(this.saved, ACT.bonus); } else { audio.bad(); buzz('light'); } this.ev.act(ok);
  }
  /** Throws him a coffee: he stops caring for a while. In a chase he drops back. */
  useCoffee(): void {
    if (this.state !== 'run' || this.coffee < 1 || this.lot.plan.bonus || this.cup) return; const g = this.guards.filter((x) => x.lot === this.lot && (this.lot.plan.kind === 'chase' || x.z < this.z + 0.5)).sort((p, q) => Math.abs(p.z - this.z) - Math.abs(q.z - this.z))[0]; if (!g) return;
    this.coffee--; const o = this.assets.make('kopi'); this.scene.add(o); this.cup = { o, t: 0, to: g.p }; const s = coffeeTime(this.upgrades.kopi); if (this.lot.plan.kind === 'chase') this.gap = GAP_MAX + 1.6; else { g.w.fool(s); g.treat = s; this.setLevel(0); } this.patience += 2; audio.whoosh(); audio.good(); this.ev.coffee();
  }
  private chase(dt: number): void {
    this.gap = this.gap > GAP_MAX ? this.gap - 0.4 * dt : Math.min(GAP_MAX, this.gap + 0.1 * dt); this.stepT -= dt; if (this.stepT < 0) { this.stepT = 0.21; audio.step(); }
    const danger = this.gap < 1.7 ? 1 : 0; if (danger !== this.near) { this.near = danger; this.ev.watch(danger); } if (this.gap <= GAP_LOST) this.catchBy(null, 'chase');
  }
  private near: 0 | 1 = 0;
  private collect(dt: number): void {
    const L = this.lot; this.magnet = Math.max(0, this.magnet - dt);
    for (const c of L.coins) {
      if (c.taken) continue; const d = this.z - c.z; if (d < -0.4) continue; if (this.magnet > 0 && d < 3.6) c.o.position.x += (this.x - c.o.position.x) * Math.min(1, dt * 10);
      if (d < 0.5 && Math.abs(c.o.position.x - this.x) < 0.62) { c.taken = true; c.o.visible = false; this.coins++; this.saved += COIN + this.perks.coin; audio.coin(this.coinRun++); this.ev.coin(this.coins); this.ev.score(this.saved, COIN + this.perks.coin); }
    }
    const i = L.item; if (i && !i.taken && Math.abs(this.z - i.z) < 0.6 && Math.abs(i.x - this.x) < 0.7) { i.taken = true; i.o.visible = false; if (i.kind === 'kopi') this.coffee = Math.min(3, this.coffee + 1); else if (i.kind === 'karcis') this.shield = true; else this.magnet = magnetTime(this.upgrades.magnet); audio.power(); buzz('medium'); this.ev.item(i.kind); }
  }
  private obstacles(_dt: number): void {
    const hz = this.lot.humpZ; if (hz !== null && !this.humped && this.z < hz) { this.humped = true; if (this.speed > HUMP_SPEED) { const drop = Math.min(COIN, this.saved); this.saved -= drop; this.shake = 0.45; audio.thud(); buzz('heavy'); for (const g of this.guards) if (g.lot === this.lot && g.z < this.z && g.treat <= 0) g.w.alert(); this.ev.score(this.saved, 0); this.ev.hump(); } else audio.step(); }
    for (const b of this.lot.blocks) {
      if (b.hit || this.speed < 0.5 || Math.abs(this.z - b.z) > (b.kind === 'gerobak' ? 1.15 : 0.9) || Math.abs(this.x - b.x) > 0.66) continue;
      if (b.kind === 'lubang') { b.hit = 1; audio.thud(); buzz('heavy'); this.shake = 0.5; this.coinRun = 0; this.ev.bumped(); if (this.tough()) continue; if (this.lot.plan.kind === 'chase') { this.speed *= 0.55; if (this.sore <= 0) { this.gap -= 0.95; this.sore = 0.45; } } else { this.speed *= 0.1; this.gas = false; } continue; }
      b.hit = 0.001; const side = Math.sign(b.x - this.x) || (b.x > 0 ? 1 : -1); b.vx = side * (b.kind === 'gerobak' ? 1.9 : 3.2); b.vy = b.kind === 'gerobak' ? 0 : 3.4; this.flying.push(b); audio.thud(); buzz('heavy'); this.shake = 0.4; this.coinRun = 0; this.ev.bumped(); if (this.tough()) continue;
      if (this.lot.plan.kind === 'chase') { this.speed *= 0.6; if (this.sore <= 0) { this.gap -= 0.95; this.sore = 0.45; } } else { this.speed *= 0.12; this.gas = false; if (!this.lot.plan.bonus) for (const g of this.guards) if (g.lot === this.lot && g.z < this.z && g.treat <= 0) g.w.alert(); }
    }
  }
  /** Bu Yanti: the first knock in each lot changes nothing. */
  private tough(): boolean { if (!this.perks.tough || this.toughUsed) return false; this.toughUsed = true; return true; }
  /** Knocked-over things tumble aside; the thrown coffee flies. */
  private debris(dt: number): void {
    for (const b of this.flying) { b.hit += dt; b.vy -= 12 * dt; b.vx *= 1 - Math.min(1, dt * 2.4); b.o.position.x += b.vx * dt; b.o.position.y = Math.max(0, b.o.position.y + b.vy * dt); if (b.kind !== 'gerobak') { b.o.rotation.z += -b.vx * dt * 1.3; b.o.position.z -= dt * 1.2; } else b.o.rotation.y += b.vx * dt * 0.25; } this.flying = this.flying.filter((b) => b.hit < 1.1);
    const c = this.cup; if (c) { c.t += dt * 2.4; const k = Math.min(1, c.t), to = c.to.root.position; c.o.position.set(this.x + (to.x - this.x) * k, 1.1 + Math.sin(k * Math.PI) * 1.1 + 0.1 * k, this.z - 0.4 + (to.z - this.z + 0.4) * k); c.o.rotation.x += dt * 9; if (c.t >= 1) { this.scene.remove(c.o); this.cup = null; } }
  }
  private snapNext = false;
  private animate(g: Guard, dt: number): void {
    const p = g.p, r = p.root; if (this.by === g && (this.state === 'caught' || this.state === 'over')) { p.update(dt); return; }
    if (g.bark > 0) { g.bark -= dt; r.position.z -= dt * 1.5; r.position.x = damp(r.position.x, 0.6, 2, dt); r.rotation.y = damp(r.rotation.y, g.yaw, 9, dt); if (g.bark <= 0) { p.play('wave', 0.2); p.talk = 0.6; } p.update(dt); return; }
    if (g.lot.plan.kind === 'chase' && g.lot === this.lot && this.state === 'run' && this.z < g.lot.z0 - 1.2) { r.position.x = damp(r.position.x, this.x * 0.8 + 0.1, 5, dt); r.position.z = damp(r.position.z - this.z, 1.25 + this.gap, 5, dt) + this.z; r.rotation.y = damp(near(Math.PI, r.rotation.y), Math.PI, 10, dt); p.play('walk', 0.15, 2.5); this.phone(p, ''); p.look = null; p.mood = -1; p.talk = 0.8; p.update(dt); return; }
    const active = g.lot === this.lot && this.state === 'run' && g.lot.plan.kind === 'normal', toMe = Math.atan2(this.x - r.position.x, this.z - r.position.z);
    if (active && g.w.state === 'look') { g.yaw = near(g.yaw, toMe); r.rotation.y = damp(near(g.yaw, r.rotation.y), g.yaw, 17, dt); p.look = head; p.mood = -0.8; p.play('idle', 0.18); this.phone(p, ''); }
    else if (active && g.w.state === 'tell') { const k = 1 - g.w.t / g.w.dur, half = near(g.away, toMe); r.rotation.y = damp(near(g.away, r.rotation.y), g.away + (half - g.away) * (0.18 + 0.3 * k), 9, dt); p.look = head; p.mood = -0.3; }
    else if (!g.lot.plan.bonus) { r.rotation.y = damp(near(g.away, r.rotation.y), g.away, 7, dt); p.look = null; p.mood = 0; if (g.lot === this.lot || g.lot.plan.n > this.lot.plan.n) { const clip = g.treat > 0 ? 'drink' : g.clip; p.play(clip, 0.35); this.phone(p, clip); } }
    p.update(dt);
  }
  private hazards(dt: number): void {
    const c = this.cat!, L = this.lot; if (c.lot === L) { c.hit -= dt; const sp = c.hit > 0 ? 3.4 : 0.62; c.x += c.dir * sp * dt; if (c.x < -1.8) c.dir = 1; if (c.x > 1.8) c.dir = -1; const z = L.hazardZ; c.o.position.set(c.x, c.hit > 0 ? Math.max(0, Math.sin((0.9 - c.hit) * 5)) * 0.3 : 0, z); c.o.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2; c.parts.forEach((p, i) => { if (/^tail/.test(p.name)) p.rotation.y = Math.sin(this.t * 3) * 0.35; else p.rotation.x = Math.sin(this.t * sp * 14 + (i % 4 === 0 || i % 4 === 3 ? 0 : Math.PI)) * 0.45; }); if (!this.hzTold && this.z - z < 9) { this.hzTold = true; this.ev.hazard('cat'); } if (this.speed > 0.5 && c.hit <= 0 && Math.abs(c.x - this.x) < 0.46 && this.z - z < 1.15 && this.z - z > -0.6) { c.hit = 0.9; c.dir = c.x > 0 ? 1 : -1; this.bump(); audio.meow(); } }
    if (this.cartLot === L) { const z = L.hazardZ - 2, x = Math.sin(this.t * 0.75) * 1.75; this.cart.position.set(x, 0, z); this.cart.rotation.y = Math.PI / 2 + Math.sin(this.t * 0.75 + 0.5) * 0.35; if (!this.hzTold && this.z - z < 9) { this.hzTold = true; this.ev.hazard('trolley'); } if (this.speed > 0.5 && this.armedCart < this.t && Math.abs(x - this.x) < 0.62 && this.z - z < 1.2 && this.z - z > -0.6) { this.armedCart = this.t + 1.6; this.bump(); audio.clang(); } }
  }
  private armedCart = 0;
  private bump(): void { this.speed = 0; this.ev.bumped(); this.z += 0.25; this.shake = 0.35; this.gas = false; buzz('heavy'); for (const g of this.guards) if (g.lot === this.lot && g.z < this.z && g.treat <= 0) g.w.alert(); }
  private moveCamera(dt: number): void {
    const c = this.camera, asp = c.aspect, wide = asp > 0.8; let fov = 50; this.shake = Math.max(0, this.shake - dt);
    if (this.state === 'home') { const s = Math.sin(this.t * 0.25) * 0.25; tmp.set(1.85 + s, 1.32, this.z - 3.05); this.camPos.lerp(tmp, 1 - Math.exp(-3 * dt)); tmp.set(wide ? 0.6 : 0.12, wide ? 1.0 : 1.12, this.z + 0.2); this.camLook.lerp(tmp, 1 - Math.exp(-3 * dt)); fov = wide ? 42 : 47; }
    else if (this.state === 'caught' || this.state === 'over') { const k = Math.min(1, this.caughtT / 1.4); tmp.set(0.05 + 0.1 * k, 1.62, this.z - 4.4 + 0.45 * k); this.camPos.copy(tmp); this.camLook.set(wide ? -0.35 : 0.40, damp(this.camLook.y, this.state === 'over' && !wide ? 0.5 : 1.2, 6, dt), this.z - 0.3); fov = wide ? 38 : 49; }
    else { const ch = this.lot.plan.kind === 'chase' && this.z < this.lot.z0 + 0.6, r = Math.min(1.25, this.speed / DRIVE.vmax); tmp.set(0.45 + this.x * 0.85 - (ch ? 0.35 : 0), ch ? 3.35 : 2.42 + r * 0.1, this.z + (ch ? 8.1 : 5.1 + r * 0.55)); if (this.match) { tmp.x = 1.45 + this.x * 0.6; tmp.y = Math.max(tmp.y, 3.3); tmp.z += wide ? 1.5 : ch ? 1.2 : 4; } this.camPos.x = damp(this.camPos.x, tmp.x, 5, dt); this.camPos.y = damp(this.camPos.y, tmp.y, 5, dt); this.camPos.z = damp(this.camPos.z, tmp.z, 9, dt); this.camLook.x = damp(this.camLook.x, (wide ? -0.2 : 0.16) + this.x * (this.match ? 0.55 : 0.72) + (this.match ? 1.35 : 0), 5, dt); this.camLook.y = damp(this.camLook.y, 1.22, 5, dt); this.camLook.z = damp(this.camLook.z, this.z - 6.5, 9, dt); fov = ch ? 52 : 48 + r * 7; if (this.match && !wide) fov += 6; }
    c.fov = damp(c.fov, fov, 6, dt); const s = this.shake * 0.12; c.position.copy(this.camPos).add(tmp.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, 0)); c.lookAt(this.camLook); c.updateProjectionMatrix();
  }
  /** A close-up of one attendant for the picture maker. Changes the canvas size: the caller sets it back. */
  still(who: number, pose: string): HTMLCanvasElement {
    const kangs = this.pool.filter((p) => p.name.startsWith('kang')), p = kangs[who % kangs.length]!, z = this.z, cam = new THREE.Vector3(1.45, 1.56, z - 1.95), vis: THREE.Object3D[] = []; for (const o of [this.bike.root, this.cat!.o, this.cart, ...this.pool.map((x) => x.root), ...(this.satgas ? [this.satgas.root] : [])]) if (o.visible && o !== p.root) { o.visible = false; vis.push(o); }
    const r = p.root, keep = { v: r.visible, p: r.position.clone(), y: r.rotation.y, look: p.look, mood: p.mood, talk: p.talk }; r.visible = true; r.position.set(-0.1, 0, z + 0.05); r.rotation.y = Math.atan2(cam.x + 0.1, cam.z - r.position.z) + 0.12; p.look = cam; p.mood = pose === 'talk' ? -1 : pose === 'wave' ? 0.7 : -0.35; p.talk = pose === 'talk' ? 0.9 : 0; p.play('walk', 0); p.play(pose, 0, 1, pose === 'talk' ? 0.35 : pose === 'wave' ? 0.7 : 1.2); this.phone(p, pose); for (let i = 0; i < 12; i++) p.update(0.03);
    const c = this.camera, s = this.renderer.domElement, a = c.aspect, f = c.fov, out = document.createElement('canvas'); out.width = 1080; out.height = 1260; this.renderer.setPixelRatio(1); this.renderer.setSize(1080, 1260, false); c.aspect = 1080 / 1260; c.fov = 38; c.position.copy(cam); c.lookAt(-0.1, 1.72, z + 0.05); c.updateProjectionMatrix(); this.renderer.render(this.scene, c); out.getContext('2d')!.drawImage(s, 0, 0);
    c.aspect = a; c.fov = f; for (const o of vis) o.visible = true; r.visible = keep.v; r.position.copy(keep.p); r.rotation.y = keep.y; p.look = keep.look; p.mood = keep.mood; p.talk = keep.talk; const g = this.guards.find((x) => x.p === p), clip = this.by?.p === p ? 'talk' : g?.clip ?? 'idle'; p.play('walk', 0); p.play(clip, 0); this.phone(p, clip); return out;
  }
  render(): void {
    this.renderer.render(this.scene, this.camera);
    if (this.snapNext) { this.snapNext = false; if (!this.shotWanted) return; this.shotWanted = false; const y = this.camLook.y; this.camLook.y = 1.22; this.camera.lookAt(this.camLook); this.renderer.render(this.scene, this.camera); this.camLook.y = y; const s = this.renderer.domElement, c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d')!.drawImage(s, 0, 0); this.camera.lookAt(this.camLook); this.renderer.render(this.scene, this.camera); this.ev.over(c); }
  }
  warmup(): void { this.renderer.compile(this.scene, this.camera); }
}
