/** The endless street: ground, shop fronts, parked bikes, trees, traffic, daylight. The player rides towards -Z. */
import * as THREE from 'three';
import type { Assets, Look } from './assets';
import { GAP, type Block, type Item as Pickup, type Lane, type LotPlan, type PlaceId, type Rng, mulberry } from './rules';
import { Person } from './people';
const FRONT = -4.75, PARK_X = -2.85, WIDTH: Record<PlaceId, number> = { mart: 9.7, warung: 6.4, atm: 3.9, kafe: 8.5, pasar: 8.4 };
const SKY: Record<Look, { sun: [number, number, number]; color: string; power: number; env: number; fog: string; far: number; hemi: number; tree: string; u: number; lamps: number }> = {
  siang: { sun: [6, 10, 3.5], color: '#fff1d8', power: 3.6, env: 0.62, fog: '#c3d3e0', far: 120, hemi: 0.5, tree: '#ffffff', u: 0.12, lamps: 0 },
  sore: { sun: [8, 4.6, -2.5], color: '#ffc07a', power: 3.7, env: 0.55, fog: '#e6c39c', far: 100, hemi: 0.45, tree: '#ffd9a8', u: -0.13, lamps: 0.35 },
  malam: { sun: [-5, 8, 4], color: '#8fa6e8', power: 0.75, env: 0.30, fog: '#3a3e63', far: 85, hemi: 0.35, tree: '#5b638f', u: -0.10, lamps: 1 },
};
/** Parked bikes use fewer materials than the player's, to save draw calls. */
const LUMP: Record<string, string> = { chrome: 'steel', cast: 'steel', alloy: 'steel', mirror: 'steel', gloss: 'plastic', rubber: 'plastic', seat: 'plastic', amber: 'red', lens: 'white', glow: 'white', paint2: 'white', plate: 'white' };
interface ParkedPart { mesh: THREE.InstancedMesh; paint: boolean }
interface Slot { type: number; m: THREE.Matrix4; color: THREE.Color }
export const LANE_W = 1.05;
export interface Coin { o: THREE.Object3D; z: number; x: number; taken: boolean }
export interface Obstacle { o: THREE.Object3D; kind: Block; x: number; z: number; hit: number; vx: number; vy: number }
export interface PickupObj { o: THREE.Object3D; kind: Pickup; x: number; z: number; taken: boolean }
export interface Lot { plan: LotPlan; z0: number; z1: number; group: THREE.Group; coins: Coin[]; parked: Slot[]; blocks: Obstacle[]; item: PickupObj | null; humpZ: number | null; boards: THREE.Vector3[]; hazardZ: number }
const PAINT = ['#b3131a', '#17181b', '#e8e6e0', '#1c479c', '#e2a40f', '#7f8890', '#0d6b52', '#d85a8a', '#3b2a6b'];

type Item = [string, THREE.Matrix4];
export class Street {
  lots: Lot[] = []; look: Look = 'siang'; sun = new THREE.DirectionalLight('#fff', 3); private hemi = new THREE.HemisphereLight('#dfeaff', '#6e6252', 0.6); private head = new THREE.SpotLight('#ffe9c4', 0, 26, 0.5, 0.6, 1.4); private lampLight = new THREE.PointLight('#ffd9a0', 0, 13, 1.6);
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>; private ground: { m: THREE.Object3D; step: number }[] = []; private parked: ParkedPart[][] = []; private treeMats: THREE.MeshBasicMaterial[] = []; private treeShadow: THREE.MeshBasicMaterial[] = []; private farEnd = 20; private traffic: { o: THREE.Object3D; v: number }[] = []; private mix = 1; private rain!: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>; private wet = 0; rainOn = false; /** The road belongs to the friends: no traffic. */ closed = false; private from: Look = 'siang'; private cursor = 14; private rng = mulberry(3); npcs: { p: Person; lot: Lot | null }[] = [];
  constructor(private scene: THREE.Scene, private assets: Assets) {
    const A = assets, s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -13, right: 13, top: 17, bottom: -15, near: 1, far: 60 }); s.shadow.normalBias = 0.035; s.shadow.bias = -0.0004; s.shadow.radius = 2.2;
    scene.add(s, s.target, this.hemi, this.head, this.head.target, this.lampLight); scene.fog = new THREE.Fog('#c3d3e0', 26, 120);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { a: { value: A.sky.siang.bg }, b: { value: A.sky.siang.bg }, k: { value: 1 }, ua: { value: 0 }, ub: { value: 0 }, fa: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D a,b; uniform float k,ua,ub; uniform vec3 fa; varying vec3 d; vec3 g(sampler2D t,vec3 n,float o){ vec2 uv=vec2(atan(n.x,-n.z)/6.2831853+.5+o,asin(clamp(n.y,-1.,1.))/3.1415927+.5); vec3 c=textureLod(t,uv,0.).rgb; return c; } void main(){ vec3 n=normalize(d); vec3 c=mix(g(a,n,ua),g(b,n,ub),k); c=mix(fa,c,smoothstep(-.005,.13,n.y)); gl_FragColor=vec4(c,1.); #include <colorspace_fragment>\n}'.replace('#include', '\n#include') }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
    this.plane('pave', -9, 2.4, 0); this.plane('road', 2.45, 10.45, -0.10); this.plane('pave', 10.5, 14.2, 0); this.buildCurb(2.2); this.buildCurb(10.2);
    const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.012, 2.2), new THREE.MeshStandardMaterial({ color: '#d9d7cf', roughness: 0.8 }), 40), mm = new THREE.Matrix4(); for (let i = 0; i < 40; i++) dash.setMatrixAt(i, mm.makeTranslation(6.45, -0.095, 20 - i * 5)); dash.receiveShadow = true; dash.frustumCulled = false; this.track(dash, 5);
    const wall = new THREE.Mesh(this.metric(new THREE.PlaneGeometry(200, 5), 200, 5), A.mat('t_worn')); wall.rotation.y = Math.PI / 2; wall.position.set(-9, 2.5, -70); this.track(wall, 2.4);
    for (let i = 0; i < 2; i++) { const map = A.trees[i]!; this.treeMats.push(new THREE.MeshBasicMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide })); const sh = new THREE.MeshBasicMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, colorWrite: false, depthWrite: false }); this.treeShadow.push(sh); }
    ['matic_lo', 'bebek_lo', 'skuter_lo'].forEach((n) => this.parked.push(this.instances(n, 30)));
    for (let i = 0; i < 2; i++) { const o = A.make('angkot'); o.rotation.y = i ? Math.PI : 0; o.position.set(i ? 4.6 : 8.4, -0.1, -40 - i * 30); if (i) o.traverse((c) => { if (c instanceof THREE.Mesh && (c.material as THREE.Material).name === 'car') { const m = (c.material as THREE.MeshStandardMaterial).clone(); m.color.set('#c9541a'); c.material = m; } }); scene.add(o); this.traffic.push({ o, v: i ? -6.5 : 7.5 }); }
    const n = 420, rp = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 9, y = Math.random() * 6, z = -Math.random() * 15; rp.set([x, y, z, x + 0.03, y + 0.34, z], i * 6); } const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#dfe8f2', transparent: true, opacity: 0, depthWrite: false })); this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
    this.setLook('siang', true);
  }
  /** Rain streaks, and pavement that gets darker and shinier. */
  private weather(dt: number, z: number): void {
    const was = this.wet; this.wet = Math.max(0, Math.min(1, this.wet + (this.rainOn ? dt / 1.6 : -dt / 5))); this.rain.visible = this.rainOn || this.rain.material.opacity > 0.01; this.rain.material.opacity += ((this.rainOn ? 0.42 : 0) - this.rain.material.opacity) * Math.min(1, dt * 3);
    if (this.rain.visible) { const p = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute, a = p.array as Float32Array; for (let i = 0; i < a.length; i += 6) { let y = a[i + 1]! - dt * 11; if (y < -0.2) y += 6; a[i + 1] = y; a[i + 4] = y + 0.34; } p.needsUpdate = true; this.rain.position.set(0, 0, z + 4.4); }
    if (was !== this.wet) { for (const [m, c] of [['pave', '#d6d3cc'], ['road', '#b9b9bd']] as const) { const mat = this.assets.mat(m); mat.roughness = 1 - this.wet * 0.62; mat.color.set(c).multiplyScalar(1 - this.wet * 0.42); mat.normalScale.setScalar(1 - this.wet * 0.45); } }
  }
  private metric(g: THREE.BufferGeometry, w: number, h: number): THREE.BufferGeometry { const uv = g.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return g; }
  private track(m: THREE.Object3D, step: number): void { this.scene.add(m); m.userData.z = m.position.z; this.ground.push({ m, step }); }
  private plane(mat: string, x0: number, x1: number, y: number): void {
    const m = new THREE.Mesh(this.metric(new THREE.PlaneGeometry(x1 - x0, 210), x1 - x0, 210), this.assets.mat(mat)); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, -80); m.receiveShadow = true; this.track(m, mat === 'road' ? 5 : 1.55);
  }
  private buildCurb(x: number): void {
    const n = 150, g = new THREE.BoxGeometry(0.34, 0.24, 0.98), w = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.85, map: this.assets.mat('t_conc').map, color: '#ffffff' }), n), m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { w.setMatrixAt(i, m.makeTranslation(x + 0.25, -0.02, 20 - i)); w.setColorAt(i, c.set(i % 2 ? '#e9e6da' : '#232325')); } w.receiveShadow = true; w.frustumCulled = false; this.track(w, 2);
  }
  /** One InstancedMesh per material of a simplified bike. */
  private instances(name: string, cap: number): ParkedPart[] {
    const root = this.assets.make(name), by = new Map<string, { mat: THREE.Material; list: THREE.Mesh[] }>(); root.updateMatrixWorld(true); root.traverse((o) => { if (o instanceof THREE.Mesh) { const k = LUMP[(o.material as THREE.Material).name] ?? (o.material as THREE.Material).name; const e = by.get(k) ?? { mat: this.assets.mats.get(k) ?? (o.material as THREE.Material), list: [] }; e.list.push(o); by.set(k, e); } });
    const out: ParkedPart[] = [];
    for (const { mat, list } of by.values()) {
      const pos: number[] = [], nor: number[] = [], idx: number[] = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
      for (const m of list) { const p = m.geometry.getAttribute('position'), n = m.geometry.getAttribute('normal'), b = pos.length / 3; nm.getNormalMatrix(m.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); } const ix = m.geometry.getIndex()!; for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
      const paint = mat.name === 'paint', mm = paint ? (mat as THREE.MeshStandardMaterial).clone() : mat; if (paint) (mm as THREE.MeshStandardMaterial).color.set('#ffffff'); const im = new THREE.InstancedMesh(g, mm, cap); im.castShadow = /paint$|rubber|seat|plastic|tan/.test(mat.name); im.receiveShadow = true; im.count = 0; im.frustumCulled = false; if (paint) im.setColorAt(0, new THREE.Color('#fff')); this.scene.add(im); out.push({ mesh: im, paint });
    }
    return out;
  }
  private refreshParked(): void {
    this.parked.forEach((parts, type) => { const all = this.lots.flatMap((l) => l.parked).filter((s) => s.type === type).slice(0, 30); for (const p of parts) { p.mesh.count = all.length; all.forEach((s, i) => { p.mesh.setMatrixAt(i, s.m); if (p.paint) p.mesh.setColorAt(i, s.color); }); p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; } });
  }
  private tree(g: THREE.Group, x: number, z: number, h: number, kind: number, flip = false): void {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(h, h), this.treeMats[kind]); o.position.set(x, h / 2 - 0.05, z); if (flip) o.scale.x = -1; g.add(o);
    const s = new THREE.Mesh(o.geometry, this.treeShadow[kind]); s.position.copy(o.position); s.lookAt(o.position.x + this.sun.position.x - this.sun.target.position.x, o.position.y, o.position.z + this.sun.position.z - this.sun.target.position.z); s.castShadow = true; g.add(s);
  }
  private put(list: Item[], name: string, x: number, z: number, yaw = 0, y = 0, scale = 1): void { if (this.assets.has(name)) list.push([name, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(scale, scale, scale))]); }
  addLot(plan: LotPlan): Lot {
    const last = this.lots[this.lots.length - 1], z0 = last ? last.z1 - GAP : 0, z1 = z0 - plan.length, g = new THREE.Group(), A = this.assets, r: Rng = this.rng; const lot: Lot = { plan, z0, z1, group: g, coins: [], parked: [], blocks: [], item: null, humpZ: plan.hump === null ? null : z0 - plan.hump, boards: [], hazardZ: z0 - plan.hazardAt };
    // facade: fill with narrow shops up to the main one, then up to the end of the gap
    const S: Item[] = [], w = WIDTH[plan.place], mid = z0 - Math.max(w / 2 + 2, plan.length * 0.55), fill = (to: number) => { while (this.cursor - 4.85 > to) { const c = this.cursor - 2.42; if (r() < 0.16) { this.put(S, 'tembok', FRONT, c, Math.PI / 2); if (plan.n % 2) this.tree(g, FRONT - 1.9, c, 8, 1, r() < 0.5); } else this.put(S, 'ruko' + Math.floor(r() * 5), FRONT, c, Math.PI / 2); this.cursor -= 4.85; } };
    fill(mid + w / 2); const m = Math.min(this.cursor - w / 2, mid); this.put(S, plan.place, FRONT, m, Math.PI / 2); this.cursor = m - w / 2; fill(z1 - GAP - 6);
    if (plan.place === 'kafe') for (const d of [-2.6, 2.6]) this.put(S, 'meja', FRONT + 1.0, m + d, 1.2);
    if (plan.place === 'warung') for (const d of [-1.7, 0.4, 1.9]) this.put(S, 'kursi', FRONT + 0.85 + r() * 0.2, m + d, 1.2 + r() * 2.4);
    for (const d of [w / 2 + 0.5, -w / 2 - 0.5]) this.put(S, 'pot1', FRONT + 0.5, m + d, r() * 6, 0, 1.25);
    // parked motorbikes
    let z = z0 - 1.6; const hole = z0 - plan.length * (0.3 + r() * 0.3); while (z > z1 + 0.8) { if (Math.abs(z - hole) > 0.9 && r() > 0.12) { const o = new THREE.Object3D(); o.position.set(PARK_X + (r() - 0.5) * 0.18, 0, z); o.rotation.set(0, -Math.PI / 2 + (r() - 0.5) * 0.16, 0); o.rotation.z = 0.06; o.updateMatrix(); lot.parked.push({ type: Math.floor(r() * 3), m: o.matrix.clone(), color: new THREE.Color(PAINT[Math.floor(r() * PAINT.length)]) }); } z -= 0.92; }
    // right-hand side: trees, lamp posts, wires, bin
    for (let k = z0 - (plan.n === 1 ? 7 : 2); k > z1 - GAP && !this.closed; k -= 11) { this.tree(g, 2.06, k, 7.2 + r() * 0.9, 0, r() < 0.5); }
    for (let k = z0 - 7.5; k > z1; k -= 26) this.put(S, 'lampu', 2.42, k, -Math.PI / 2); this.put(S, 'tiang', 2.5, z1 - 1.5); this.put(S, 'sampah', 2.05, z0 - 4.6, -1.4); this.wires(g, z1 - 1.5, last ? last.z1 - 1.5 : 14);
    // exit
    const line = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.012, 0.32), A.mat('yellow')); line.position.set(0.05, 0.004, z1); line.receiveShadow = true; g.add(line); for (const x of [-1.72, 1.86]) this.put(S, 'cone', x, z1 + 0.1);
    this.put(S, 'rambu', -2.0, z0 - 0.4, 0.18);
    if (plan.n % 2 === 0) this.put(S, 'papan', -3.9, z1 - GAP + 1.2, 0.2, 1.1);
    while (this.farEnd > z1 - 60) { this.put(S, 'ruko' + Math.floor(r() * 5), 14, this.farEnd, -Math.PI / 2); this.farEnd -= 4.85; }
    for (const c of plan.coins) { const o = A.make('coin'); o.position.set(c.lane * LANE_W, 0.78, z0 - c.at); g.add(o); lot.coins.push({ o, z: z0 - c.at, x: c.lane * LANE_W, taken: false }); }
    for (const row of plan.rows) for (const l of row.lanes) { const o = A.make(row.kind); o.position.set(l * LANE_W, 0, z0 - row.at); o.rotation.y = row.kind === 'gerobak' ? Math.PI / 2 * (r() < 0.5 ? 1 : -1) + (r() - 0.5) * 0.2 : (r() - 0.5) * 0.3; if (row.kind === 'cone') o.scale.setScalar(1.35); if (row.kind === 'lubang') { o.rotation.y = r() * 6; o.position.y = 0.004; } if (row.kind === 'gerobak') o.scale.setScalar(0.86); g.add(o); lot.blocks.push({ o, kind: row.kind, x: l * LANE_W, z: z0 - row.at, hit: 0, vx: 0, vy: 0 }); }
    if (plan.hump !== null) this.put(S, 'polisitidur', 0.05, z0 - plan.hump);
    if (plan.item) { const o = A.make(plan.item.kind), x = (plan.item.lane as Lane) * LANE_W, z = z0 - plan.item.at; o.position.set(x, 0.95, z); o.scale.setScalar(1.5); g.add(o); lot.item = { o, kind: plan.item.kind, x, z, taken: false }; }
    for (const me of A.merge(S)) g.add(me);
    this.scene.add(g); this.lots.push(lot); this.refreshParked(); this.seat(lot); return lot;
  }
  private wires(g: THREE.Group, a: number, b: number): void { const pts: number[] = []; for (const x of [-0.7, -0.25, 0.3, 0.75]) for (const y of [7.86]) for (let i = 0; i < 12; i++) for (const k of [i, i + 1]) { const t = k / 12; pts.push(2.45 + x, y - Math.sin(t * Math.PI) * 0.55, a + (b - a) * t); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#1c1d20' }))); }
  /** Puts shoppers next to the newest lots. */
  private seat(lot: Lot): void { const n = this.npcs.find((x) => !x.lot || !this.lots.includes(x.lot)); if (!n) return; n.lot = lot; n.p.root.position.set(-1.98, 0, lot.z0 - lot.plan.length * 0.42 - this.rng() * 2); n.p.root.rotation.y = -1.2 + this.rng() * 2.4; n.p.play(this.rng() < 0.5 ? 'phone_text' : 'idle', 0, 1, this.rng() * 3); }
  addNpc(p: Person): void { this.scene.add(p.root); this.npcs.push({ p, lot: null }); const l = this.lots[this.lots.length - 1]; if (l) this.seat(l); }
  dropBehind(z: number): void { while (this.lots.length && this.lots[0]!.z1 - GAP > z + 16) { this.free(this.lots.shift()!); this.refreshParked(); } }
  private free(l: Lot): void { this.scene.remove(l.group); for (const o of l.group.children) if (o instanceof THREE.Mesh && o.userData.own !== false) o.geometry.dispose(); }
  reset(seed = (Math.random() * 1e9) | 0): void { for (const l of this.lots) this.free(l); this.lots = []; this.cursor = 14; this.farEnd = 20; this.rng = mulberry(seed); for (const n of this.npcs) n.lot = null; this.rainOn = false; }
  setLook(l: Look, now = false): void {
    if (l === this.look && !now) return; this.from = this.look; this.look = l; this.mix = now ? 1 : 0; const u = this.sky.material.uniforms; u.a!.value = this.assets.sky[this.from].bg; u.b!.value = this.assets.sky[l].bg; u.ua!.value = SKY[this.from].u; u.ub!.value = SKY[l].u; if (now) { this.from = l; this.apply(1); }
    this.scene.environment = this.assets.sky[l].env;
  }
  private apply(k: number): void {
    const a = SKY[this.from], b = SKY[this.look], c = new THREE.Color(), d = new THREE.Color(), L = THREE.MathUtils.lerp; this.sun.color.copy(c.set(a.color).lerp(d.set(b.color), k)); this.sun.intensity = L(a.power, b.power, k); this.scene.environmentIntensity = L(a.env, b.env, k); this.hemi.intensity = L(a.hemi, b.hemi, k); const f = this.scene.fog as THREE.Fog; f.color.copy(c.set(a.fog).lerp(d.set(b.fog), k)); f.far = L(a.far, b.far, k); const u = this.sky.material.uniforms; u.k!.value = k; (u.fa!.value as THREE.Color).copy(f.color);
    for (const t of this.treeMats) t.color.copy(c.set(a.tree).lerp(d.set(b.tree), k)); const n = L(a.lamps, b.lamps, k); this.head.intensity = n * 60; this.lampLight.intensity = n * 34; const A = this.assets; A.mat('neon').emissiveIntensity = 0.7 + n * 3; A.mat('lampu').emissiveIntensity = 1 + n * 4; for (const [m, e] of [['s_mart', 0.35], ['s_atm', 0.4], ['s_kafe', 0.25], ['shelf', 0.2], ['s_screen', 0.8], ['s_warung', 0.05], ['s_pasar', 0.05]] as const) A.mat(m).emissiveIntensity = e + n * 0.75; for (let i = 0; i < 5; i++) A.mat('s_ruko' + i).emissiveIntensity = 0.05 + n * 0.55; const gl = A.mats.get('glow'); if (gl) gl.emissiveIntensity = 0.5 + n * 6;
  }
  update(dt: number, z: number, x = 0): void {
    if (this.mix < 1) { this.mix = Math.min(1, this.mix + dt / 2.5); this.apply(this.mix); }
    this.weather(dt, z);
    for (const g of this.ground) g.m.position.z = g.m.userData.z + Math.round(z / g.step) * g.step;
    const a = SKY[this.from].sun, b = SKY[this.look].sun, k = this.mix, zz = Math.round((z - 7) * 4) / 4; this.sun.target.position.set(0, 0, zz); this.sun.position.set(THREE.MathUtils.lerp(a[0], b[0], k) * 2.4, THREE.MathUtils.lerp(a[1], b[1], k) * 2.4, zz + THREE.MathUtils.lerp(a[2], b[2], k) * 2.4); this.sky.position.set(0, 0, z);
    this.head.position.set(x, 0.95, z - 0.75); this.head.target.position.set(x, 0.2, z - 9); const near = this.lots.find((l) => l.z0 - 7.5 < z + 1) ?? this.lots[0]; if (near) this.lampLight.position.set(0.95, 5.4, near.z0 - 7.5);
    for (const t of this.traffic) { t.o.visible = !this.closed; if (this.closed) continue; t.o.position.z += t.v * dt; if (t.v > 0 && t.o.position.z > z + 22) t.o.position.z = z - 70 - this.rng() * 60; if (t.v < 0 && t.o.position.z < z - 95) t.o.position.z = z + 16 + this.rng() * 50; t.o.traverse((w) => { if (/^wheel/.test(w.name)) w.rotation.x += (Math.abs(t.v) * dt) / 0.275; }); }
    for (const n of this.npcs) n.p.update(dt);
  }
}
