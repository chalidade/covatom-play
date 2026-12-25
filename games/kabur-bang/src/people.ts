/** Realistic people: clip playback, head look-at, face shapes, and a small two-bone IK for riding. */
import * as THREE from 'three';
import type { Assets } from './assets';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const a = V(), b = V(), c = V(), t = V(), ab = V(), cb = V(), ac = V(), at = V(), ax = V(), q1 = Q(), q2 = Q(), pq = Q(), n1 = V(), n2 = V(), UP = new THREE.Vector3(0, 1, 0);

/** Rotates a bone by a world-space rotation. */
export function turnWorld(bone: THREE.Object3D, q: THREE.Quaternion): void {
  bone.parent!.getWorldQuaternion(pq); q1.copy(pq).invert().multiply(q).multiply(pq); bone.quaternion.premultiply(q1); bone.updateWorldMatrix(false, true);
}
export function twoBone(A: THREE.Object3D, B: THREE.Object3D, C: THREE.Object3D, target: THREE.Vector3, pole: THREE.Vector3): void {
  a.setFromMatrixPosition(A.matrixWorld); b.setFromMatrixPosition(B.matrixWorld); c.setFromMatrixPosition(C.matrixWorld);
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c), L = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, a.distanceTo(target)));
  ab.subVectors(a, b).normalize(); cb.subVectors(c, b).normalize();
  const now = Math.acos(THREE.MathUtils.clamp(ab.dot(cb), -1, 1)), want = Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - L * L) / (2 * l1 * l2), -1, 1));
  ax.crossVectors(ab, cb); if (ax.lengthSq() < 1e-6) { n1.subVectors(pole, b); ax.crossVectors(ab, n1); } ax.normalize();
  turnWorld(B, q2.setFromAxisAngle(ax, want - now));
  c.setFromMatrixPosition(C.matrixWorld); ac.subVectors(c, a).normalize(); at.subVectors(target, a).normalize(); turnWorld(A, q2.setFromUnitVectors(ac, at));
  b.setFromMatrixPosition(B.matrixWorld); n1.subVectors(b, a).projectOnPlane(at).normalize(); n2.subVectors(pole, a).projectOnPlane(at).normalize();
  if (n1.lengthSq() > 0.5 && n2.lengthSq() > 0.5) { const s = Math.sign(ax.crossVectors(n1, n2).dot(at)) || 1; turnWorld(A, q2.setFromAxisAngle(at, s * n1.angleTo(n2))); }
}

export class Person {
  root: THREE.Object3D; bones = new Map<string, THREE.Bone>(); mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>(); private current = ''; private faces: { mesh: THREE.Mesh; dict: Record<string, number> }[] = [];
  private blinkAt = 1 + Math.random() * 3; private clock = Math.random() * 10; mood = 0; talk = 0;
  look: THREE.Vector3 | null = null; private lookW = 0;
  constructor(assets: Assets, public name: string) {
    this.root = assets.clonePerson(name); const sex = /siti|npc1|emak|caca/.test(name) && assets.clips.female.length ? 'female' : 'male';
    this.root.traverse((o) => {
      if (o instanceof THREE.Bone) this.bones.set(o.name.replace(/^Bip01_?/, ''), o);
      if (o instanceof THREE.SkinnedMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.morphTargetDictionary && Object.keys(o.morphTargetDictionary).length) this.faces.push({ mesh: o, dict: o.morphTargetDictionary }); const m = o.material as THREE.MeshStandardMaterial; m.envMapIntensity = 0.9; }
    });
    this.mixer = new THREE.AnimationMixer(this.root);
    for (const cl of assets.clips[sex]) this.actions.set(cl.name, this.mixer.clipAction(cl));
  }
  bone(n: string): THREE.Bone { const x = this.bones.get(n); if (!x) throw new Error('bone ' + n); return x; }
  play(name: string, fade = 0.3, speed = 1, at = -1): void {
    if (this.current === name) return; const n = this.actions.get(name) ?? this.actions.get('idle')!; const p = this.actions.get(this.current);
    n.reset().setEffectiveWeight(1).setEffectiveTimeScale(speed); if (at >= 0) n.time = at; n.play(); if (p && p !== n) { if (fade) n.crossFadeFrom(p, fade, false); else p.stop(); } this.current = name;
  }
  /** Freezes one frame of a clip as the base pose. */
  freeze(name: string, time: number): void { this.play(name, 0); const x = this.actions.get(name)!; x.time = time; x.paused = true; this.mixer.update(0); }
  private face(k: string, v: number): void { for (const f of this.faces) { const i = f.dict[k]; if (i !== undefined) f.mesh.morphTargetInfluences![i] = v; } }
  update(dt: number): void {
    this.clock += dt; this.mixer.update(dt); this.blinkAt -= dt; if (this.blinkAt < -0.16) this.blinkAt = 1.6 + Math.random() * 3.5;
    const bl = this.blinkAt < 0 ? 1 - Math.abs(this.blinkAt + 0.08) / 0.08 : 0; this.face('EyeBlinkLeft', bl); this.face('EyeBlinkRight', bl);
    const angry = Math.max(0, -this.mood), happy = Math.max(0, this.mood); this.face('BrowDownLeft', angry); this.face('BrowDownRight', angry); this.face('MouthSmileLeft', happy * 0.8); this.face('MouthSmileRight', happy * 0.8);
    this.face('JawOpen', this.talk * (0.35 + 0.35 * Math.sin(this.clock * 17) * Math.sin(this.clock * 7.3)));
    this.lookW += ((this.look ? 1 : 0) - this.lookW) * Math.min(1, dt * 11);
    if (this.lookW > 0.01) this.headTo(this.look ?? this.lastLook, this.lookW);
  }
  private lastLook = V();
  /** Turns neck and head towards a world point, within what a neck can do. */
  headTo(p: THREE.Vector3, w: number): void {
    this.lastLook.copy(p); this.root.updateWorldMatrix(true, true); const h = this.bone('Head'); t.setFromMatrixPosition(h.matrixWorld); this.root.getWorldQuaternion(q2); const f = n1.set(0, 0, 1).applyQuaternion(q2);
    const d = n2.subVectors(p, t); const yaw = THREE.MathUtils.clamp(Math.atan2(f.clone().cross(d).y, f.dot(d)), -1.25, 1.25), pitch = THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.4, 0.5);
    const side = V().crossVectors(UP, f).normalize();
    for (const [bn, k] of [['Neck', 0.4], ['Head', 0.6]] as const) { const bo = this.bone(bn); turnWorld(bo, Q().setFromAxisAngle(UP, yaw * k * w)); turnWorld(bo, Q().setFromAxisAngle(side.clone().applyAxisAngle(UP, yaw * k * w), pitch * k * w)); }
  }
}
