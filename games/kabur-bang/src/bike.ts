/** The player's motorbike with a rider sitting on it. The bike faces +Z in its own space. */
import * as THREE from 'three';
import type { Assets } from './assets';
import type { BikeId, Helm } from './rules';
import { Person, turnWorld, twoBone } from './people';
interface Fit { seat: [number, number]; grip: [number, number, number]; peg: [number, number, number]; r: number }
const FIT: Record<BikeId, Fit> = {
  matic: { seat: [0.80, -0.21], grip: [0.292, 1.005, 0.40], peg: [0.115, 0.345, 0.12], r: 0.265 }, bebek: { seat: [0.79, -0.24], grip: [0.292, 1.005, 0.39], peg: [0.185, 0.325, -0.0], r: 0.295 }, skuter: { seat: [0.755, -0.24], grip: [0.292, 1.005, 0.39], peg: [0.12, 0.315, 0.10], r: 0.225 },
};
const v = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion();
export class Bike {
  root = new THREE.Group(); tilt = new THREE.Group(); rider: Person; private wheels: THREE.Object3D[] = []; private fit: Fit; private base = new Map<THREE.Object3D, THREE.Quaternion>(); private footDown = 1; private wob = 0; lookBack = 0; steer = 0; private lean = 0; paint: THREE.MeshStandardMaterial; helmet: THREE.Object3D;
  constructor(assets: Assets, public id: BikeId, riderName: string, color: string, helm: Helm) {
    this.fit = FIT[id]; const m = assets.make(id); this.paint = assets.mat('paint').clone(); this.paint.color.set(color); const hp = assets.mat('paint').clone(); hp.color.set(helm.paint); const st = assets.mat('paint2').clone(); st.color.set(helm.stripe); if (helm.metal) { hp.metalness = 1; hp.roughness = 0.2; }
    m.traverse((o) => { if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === 'paint') o.material = this.paint; if (/^wheel/.test(o.name)) this.wheels.push(o); });
    this.tilt.add(m); this.root.add(this.tilt);
    const r = (this.rider = new Person(assets, riderName)); r.freeze('sit_chair_idle', 0.5); this.tilt.add(r.root); r.root.updateWorldMatrix(true, true);
    r.bone('Pelvis').getWorldPosition(p); r.root.position.set(-p.x, this.fit.seat[0] + 0.065 - p.y, this.fit.seat[1] - p.z); this.root.updateWorldMatrix(true, true);
    turnWorld(r.bone('Spine1'), q.setFromAxisAngle(v.set(1, 0, 0), 0.16)); turnWorld(r.bone('Neck'), q.setFromAxisAngle(v.set(1, 0, 0), -0.12));
    this.root.updateWorldMatrix(true, true); this.grip(); for (const b of r.bones.values()) this.base.set(b, b.quaternion.clone());
    this.helmet = assets.make('helm'); this.helmet.traverse((o) => { if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === 'paint') o.material = hp; else if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === 'paint2') o.material = st; });
    r.bone('Head').getWorldPosition(p); this.helmet.position.copy(p).add(v.set(0, 0.085, 0.030)); this.helmet.scale.setScalar(/siti|emak/.test(riderName) ? 1.16 : 1.06); this.root.add(this.helmet); this.helmet.updateWorldMatrix(true, true); r.bone('Head').attach(this.helmet);
    this.pose(0);
  }
  /** Curls the fingers around the handlebar. */
  private grip(): void {
    const r = this.rider; for (const k of ['L', 'R']) for (const f of [1, 2, 3, 4]) for (const [j, w] of [['', 0.75], ['1', 1.15], ['2', 0.7]] as const) {
      const b = r.bones.get(`${k}_Finger${f}${j}`); if (!b) continue; const palm = r.bone(`${k}_Finger1`).getWorldPosition(new THREE.Vector3()).sub(r.bone(`${k}_Finger4`).getWorldPosition(new THREE.Vector3())).normalize();
      turnWorld(b, q.setFromAxisAngle(palm, (k === 'L' ? -1 : 1) * w));
    }
  }
  /** Hands on the grips, feet on the board; the left foot goes down when standing still. */
  private pose(foot: number): void {
    const r = this.rider; for (const [b, qq] of this.base) b.quaternion.copy(qq); if (this.lookBack) turnWorld(r.bone('Head'), q.setFromAxisAngle(v.set(0, 1, 0), this.lookBack)); r.root.updateWorldMatrix(true, true);
    const w = (x: number, y: number, z: number, o: THREE.Vector3) => this.tilt.localToWorld(o.set(x, y, z));
    for (const [s, k] of [[1, 'L'], [-1, 'R']] as const) {
      w(s * (this.fit.grip[0] - 0.005), this.fit.grip[1] - 0.012, this.fit.grip[2] - 0.055, v); w(s * 0.62, 0.86, -0.25, p); twoBone(r.bone(`${k}_UpperArm`), r.bone(`${k}_Forearm`), r.bone(`${k}_Hand`), v, p); this.flat(r.bone(`${k}_Hand`), r.bone(`${k}_Finger2`), r.bone(`${k}_Finger1`), r.bone(`${k}_Finger4`), s);
      const f = s > 0 ? foot : 0, g = this.fit.peg; w(s * (g[0] + f * 0.19), g[1] + 0.085 - f * (g[1] - 0.02), g[2] - f * 0.10, v); w(s * (0.24 + f * 0.1), 1.0, 0.9, p); twoBone(r.bone(`${k}_Thigh`), r.bone(`${k}_Calf`), r.bone(`${k}_Foot`), v, p);
    }
  }
  /** Lays the hand across the grip: fingers forward and slightly down, knuckles level. */
  private flat(hand: THREE.Object3D, mid: THREE.Object3D, idx: THREE.Object3D, pinky: THREE.Object3D, s: number): void {
    const h = new THREE.Vector3().setFromMatrixPosition(hand.matrixWorld), d = new THREE.Vector3().setFromMatrixPosition(mid.matrixWorld).sub(h).normalize(); this.tilt.getWorldQuaternion(q); const want = new THREE.Vector3(s * 0.02, -0.12, 1).normalize().applyQuaternion(q), side = new THREE.Vector3(-s, s * 0, 0.1).normalize().applyQuaternion(q);
    turnWorld(hand, new THREE.Quaternion().setFromUnitVectors(d, want)); const k = new THREE.Vector3().setFromMatrixPosition(idx.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(pinky.matrixWorld)).projectOnPlane(want).normalize(); const g = side.projectOnPlane(want).normalize();
    turnWorld(hand, new THREE.Quaternion().setFromAxisAngle(want, Math.sign(new THREE.Vector3().crossVectors(k, g).dot(want)) * k.angleTo(g)));
  }
  update(dt: number, speed: number, gas: boolean): void {
    this.wob += dt; for (const w of this.wheels) w.rotation.x += (speed * dt) / this.fit.r;
    this.footDown += ((speed < 0.6 && !gas ? 1 : 0) - this.footDown) * Math.min(1, dt * 9);
    this.lean += (this.steer - this.lean) * Math.min(1, dt * 12); this.root.rotation.y = Math.PI + this.lean * 0.3; this.tilt.rotation.z = this.lean * 0.3 - this.footDown * 0.045 + Math.sin(this.wob * 5.5) * 0.012 * Math.min(1, speed); this.tilt.rotation.x = 0; this.tilt.position.y = Math.sin(this.wob * 31) * 0.0016 * (gas ? 1 : 0.5);
    this.root.updateWorldMatrix(true, true); this.pose(this.footDown);
  }
}
