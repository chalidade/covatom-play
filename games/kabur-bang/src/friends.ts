/** Friends of a play-together round: real riders on the road to the right, following what the server relays. */
import * as THREE from 'three';
import type { Assets } from './assets'; import { Bike } from './bike'; import { t } from './i18n'; import { type BikeId, HELMS, RIDERS, type RiderId } from './rules';
export interface FriendLook { s: number; name: string; rider: string; bike: string; helm: string; color: string }
/** Road lanes, nearest first. */
const LANES = [3.1, 3.95, 4.8, 5.65], ROAD_Y = -0.1;
/** A soft dark patch instead of a real shadow: real ones double the cost of every friend. */
const BLOB = new THREE.CircleGeometry(0.5, 20), SHADE = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false });
interface Friend { look: FriendLook; bike: Bike | null; tag: THREE.Sprite; z: number; to: number; x: number; speed: number; age: number; level: number; caught: boolean; base: number; money: number; lot: number; gone: boolean; owe: number }
export class Friends {
  map = new Map<number, Friend>(); private pops: { o: THREE.Sprite; t: number }[] = [];
  constructor(private scene: THREE.Scene, private assets: Assets) {}
  private label(text: string, bg: string, ink: string): THREE.Sprite {
    const c = document.createElement('canvas'), g = c.getContext('2d')!, f = '800 60px "Barlow Condensed", sans-serif'; g.font = f; const w = Math.ceil(g.measureText(text).width) + 44; c.width = w; c.height = 104; g.font = f; g.fillStyle = bg; g.fillRect(0, 0, w, 82); g.beginPath(); g.moveTo(w / 2 - 15, 81); g.lineTo(w / 2 + 15, 81); g.lineTo(w / 2, 103); g.fill(); g.fillStyle = ink; g.textBaseline = 'middle'; g.fillText(text, 22, 43);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, fog: false, toneMapped: false, sizeAttenuation: false, transparent: true })); s.center.set(0.5, 0); s.scale.set((0.034 * w) / 104, 0.034, 1); s.renderOrder = 20; return s;
  }
  private drop(s: THREE.Sprite): void { this.scene.remove(s); s.material.map?.dispose(); s.material.dispose(); }
  clear(): void { for (const f of this.map.values()) { if (f.bike) this.scene.remove(f.bike.root); this.drop(f.tag); } this.map.clear(); for (const p of this.pops) this.drop(p.o); this.pops = []; }
  /** Puts everyone at the start line. Riders appear as soon as their model is here. */
  set(list: FriendLook[]): void {
    this.clear(); list.slice(0, LANES.length).forEach((look, i) => { const tag = this.label(look.name, '#ffffff', '#15161a'); this.scene.add(tag); const f: Friend = { look, bike: null, tag, z: 0, to: 0, x: 0, speed: 0, age: 0, level: 0, caught: false, base: LANES[i]!, money: 0, lot: 0, gone: false, owe: 0 }; this.map.set(look.s, f); void this.load(f); });
  }
  private async load(f: Friend): Promise<void> {
    const r = RIDERS.find((x) => x.id === f.look.rider) ?? RIDERS[0]!; try { if (/siti|emak|caca/.test(r.id)) await this.assets.femaleClips(); await this.assets.person(r.model); } catch { return; } if (this.map.get(f.look.s) !== f) return;
    f.bike = new Bike(this.assets, f.look.bike as BikeId, r.model as RiderId, f.look.color, HELMS.find((h) => h.id === f.look.helm) ?? HELMS[0]!); f.bike.root.rotation.y = Math.PI; f.bike.root.traverse((o) => { o.castShadow = false; }); const blob = new THREE.Mesh(BLOB, SHADE); blob.position.y = 0.012; blob.rotation.x = -Math.PI / 2; blob.scale.set(0.85, 1.9, 1); f.bike.root.add(blob); this.scene.add(f.bike.root); this.place(f);
  }
  move(s: number, v: number[]): void { const f = this.map.get(s); if (!f) return; f.to = v[0]!; f.x = v[1]!; f.speed = v[2]!; f.level = v[3]!; f.money = v[4]!; f.lot = v[5]!; if (v[6] === 1 && !f.caught) this.pop(f, t('caught')); f.caught = v[6] === 1; f.age = 0; }
  leave(s: number): void { const f = this.map.get(s); if (f) { f.gone = true; f.speed = 0; } }
  private pop(f: Friend, text: string): void { const o = this.label(text, '#e02318', '#ffffff'); o.position.set(f.base + f.x * 0.25, 2.75, f.z); this.scene.add(o); this.pops.push({ o, t: 1.6 }); }
  private place(f: Friend): void { const x = f.base + f.x * 0.25; f.tag.position.set(x, 2.02, f.z); if (f.bike) f.bike.root.position.set(x, ROAD_Y, f.z); }
  update(dt: number, z: number): void {
    for (const f of this.map.values()) {
      f.age += dt; const aim = f.to - f.speed * Math.min(0.6, f.age); f.z = Math.abs(aim - f.z) > 25 ? aim : f.z + (aim - f.z) * (1 - Math.exp(-7 * dt)); this.place(f); const seen = f.z > z - 75 && f.z < z + 14; f.tag.visible = seen && !f.gone; (f.tag.material as THREE.SpriteMaterial).color.set(f.level === 2 ? '#ff8d85' : f.level === 1 ? '#ffd21a' : '#ffffff');
      if (f.bike) { f.bike.root.visible = seen && !f.gone; f.owe += dt; if (f.bike.root.visible && (z - f.z < 22 || f.owe > 0.09)) { f.bike.update(f.owe, f.speed, f.speed > 1.5); f.owe = 0; } }
    }
    for (const p of this.pops) { p.t -= dt; p.o.position.y += dt * 0.25; if (p.t <= 0) this.drop(p.o); } this.pops = this.pops.filter((p) => p.t > 0);
  }
}
