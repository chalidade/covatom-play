/** Loads the packed models, the scanned textures and the skies, and keeps one shared material per name. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

declare const __ART__: string;
const url = (p: string) => new URL(`${p}?v=${__ART__}`, document.baseURI).href;
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader();
export type Look = 'siang' | 'sore' | 'malam';
/** metres covered by one tile, tint, extra roughness */
const SCAN: Record<string, [string, number, string, number?]> = {
  t_plas: ['plas', 2.4, '#efe6d2'], t_brick: ['brick', 1.7, '#ffffff'], t_conc: ['conc', 2.2, '#c9c5bb'], t_worn: ['worn', 2.4, '#ffffff'], t_zinc: ['zinc', 1.4, '#ffffff'], t_rust: ['rust', 1.6, '#d8b8a4'],
  t_shut: ['shut', 1.3, '#b9c0c2'], t_tile: ['tile', 1.2, '#f2eee4'], t_wood: ['wood', 1.4, '#c9a98a'], t_roof: ['roof', 1.8, '#ffffff'], pave: ['pave', 1.55, '#d6d3cc'], road: ['road', 5, '#b9b9bd'],
};
const PICS = ['shelf', 'sachet', 's_mart', 's_warung', 's_kafe', 's_atm', 's_gratis', 's_pasar', 's_screen', 's_bakso', 's_karcis', 's_ruko0', 's_ruko1', 's_ruko2', 's_ruko3', 's_ruko4'];
const LIT: Record<string, number> = { s_mart: 0.55, s_atm: 0.6, s_screen: 0.9, s_kafe: 0.35, shelf: 0.28 };

interface Part { mat: THREE.Material; pos: number[]; nor: number[]; uv: number[]; idx: number[] }
const CAST = /^(t_|frame|white|cone|terpal|s_iklan|cream|plastic_mono|outdoor|potted|steel|green)/;

export class Assets {
  mats = new Map<string, THREE.MeshStandardMaterial>();
  models = new Map<string, THREE.Object3D>();
  people = new Map<string, THREE.Object3D>();
  clips: Record<'male' | 'female', THREE.AnimationClip[]> = { male: [], female: [] };
  sky = {} as Record<Look, { bg: THREE.Texture; env: THREE.Texture }>;
  trees: THREE.Texture[] = [];
  private pending = new Map<string, Promise<THREE.Object3D>>();
  private aniso: number;
  constructor(private renderer: THREE.WebGLRenderer) { this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }

  private async tex(name: string, srgb: boolean, repeat = 0): Promise<THREE.Texture> {
    const t = await tl.loadAsync(url(`t/${name}.webp`)); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = this.aniso;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / repeat); }
    return t;
  }
  async load(progress: (p: number) => void): Promise<void> {
    let done = 0; const jobs: Promise<unknown>[] = []; const add = <T>(p: Promise<T>) => { jobs.push(p.then((v) => { progress(++done / jobs.length); return v; })); return p; };
    for (const [m, [f, size, tint]] of Object.entries(SCAN)) add(Promise.all([this.tex(f + '_c', true, size), this.tex(f + '_n', false, size), this.tex(f + '_a', false, size)]).then(([map, normalMap, arm]) => {
      const metal = /zinc|rust/.test(f);
      this.mats.set(m, new THREE.MeshStandardMaterial({ name: m, map, normalMap, roughnessMap: arm, aoMap: arm, metalnessMap: metal ? arm : null, metalness: metal ? 0.35 : 0, roughness: 1, color: tint, aoMapIntensity: 0.8 }));
    }));
    for (const n of PICS) add(this.tex(n, true).then((map) => { const e = LIT[n] ?? 0.08; this.mats.set(n, new THREE.MeshStandardMaterial({ name: n, map, roughness: 0.55, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: e })); }));
    for (const n of ['tree0', 'tree1']) add(this.tex(n, true).then((t) => { t.flipY = true; this.trees[Number(n[4])] = t; }));
    const pm = new THREE.PMREMGenerator(this.renderer), hdr = new HDRLoader();
    for (const l of ['siang', 'sore', 'malam'] as Look[]) add(Promise.all([hdr.loadAsync(url(`t/${l}.hdr`)), tl.loadAsync(url(`t/sky_${l}.webp`))]).then(([h, bg]) => {
      h.mapping = THREE.EquirectangularReflectionMapping; bg.colorSpace = THREE.SRGBColorSpace; bg.wrapS = THREE.RepeatWrapping; this.sky[l] = { bg, env: pm.fromEquirectangular(h).texture }; h.dispose();
    }));
    const kit = add(gltf.loadAsync(url('m/kit.glb')));
    add(this.person('kang1')); add(gltf.loadAsync(url('a/clips-male.glb')).then((g) => { this.clips.male = g.animations; }));
    await Promise.all(jobs);
    for (const c of [...(await kit).scene.children]) { this.prepare(c); this.models.set(c.name.replace(/^model:?/, ''), c); }
    pm.dispose();
  }
  /** Things that can arrive after the first screen is up. */
  async loadProps(): Promise<void> {
    const g = await gltf.loadAsync(url('m/props.glb'));
    for (const c of [...g.scene.children]) { c.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; } }); this.models.set(c.name.replace(/^model:?/, ''), c); }
  }
  /** Replaces the exported materials by the shared ones. */
  private prepare(root: THREE.Object3D): void {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return; o.castShadow = o.receiveShadow = true;
      const src = o.material as THREE.MeshStandardMaterial; let m = this.mats.get(src.name);
      if (!m) {
        m = src; m.vertexColors = false; this.mats.set(src.name, m);
        if (m.name === 'glass') { m.transparent = true; m.opacity = 0.22; m.depthWrite = false; m.roughness = 0.04; m.metalness = 0.1; m.envMapIntensity = 1.6; }
        if (m.name === 'paint' || m.name === 'car') m.envMapIntensity = 1.25;
      }
      o.material = m; if (m.name === 'glass' || m.name === 'neon') o.castShadow = false;
    });
  }
  private baked = new Map<string, Part[]>();
  /** A model's triangles in model space, one entry per material, ready to be merged. */
  parts(n: string): Part[] {
    let out = this.baked.get(n); if (out) return out; const root = this.models.get(n); if (!root) return []; out = []; const by = new Map<THREE.Material, Part>(), v = new THREE.Vector3(), nm = new THREE.Matrix3(); root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return; const mat = o.material as THREE.Material; let e = by.get(mat); if (!e) { e = { mat, pos: [], nor: [], uv: [], idx: [] }; by.set(mat, e); out!.push(e); }
      const g = o.geometry as THREE.BufferGeometry, p = g.getAttribute('position'), q = g.getAttribute('normal'), u = g.getAttribute('uv'), b = e.pos.length / 3; nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); e.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); e.nor.push(v.x, v.y, v.z); e.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
      const ix = g.getIndex(); for (let i = 0, c = ix ? ix.count : p.count; i < c; i++) e.idx.push((ix ? ix.getX(i) : i) + b);
    }); this.baked.set(n, out); return out;
  }
  /** Merges many placed models into one mesh per material. */
  merge(items: [string, THREE.Matrix4][]): THREE.Mesh[] {
    const by = new Map<THREE.Material, { nv: number; ni: number; list: [Part, THREE.Matrix4][] }>();
    for (const [n, m] of items) for (const p of this.parts(n)) { let e = by.get(p.mat); if (!e) by.set(p.mat, (e = { nv: 0, ni: 0, list: [] })); e.nv += p.pos.length / 3; e.ni += p.idx.length; e.list.push([p, m]); }
    const out: THREE.Mesh[] = [];
    for (const [mat, e] of by) {
      const pos = new Float32Array(e.nv * 3), nor = new Float32Array(e.nv * 3), uv = new Float32Array(e.nv * 2), idx = e.nv > 65535 ? new Uint32Array(e.ni) : new Uint16Array(e.ni); let v = 0, k = 0;
      for (const [p, mm] of e.list) { const m = mm.elements, n = p.pos.length / 3; for (let i = 0; i < n; i++) { const a = i * 3, o = (v + i) * 3, x = p.pos[a]!, y = p.pos[a + 1]!, z = p.pos[a + 2]!, nx = p.nor[a]!, ny = p.nor[a + 1]!, nz = p.nor[a + 2]!; pos[o] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!; pos[o + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!; pos[o + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!; nor[o] = m[0]! * nx + m[4]! * ny + m[8]! * nz; nor[o + 1] = m[1]! * nx + m[5]! * ny + m[9]! * nz; nor[o + 2] = m[2]! * nx + m[6]! * ny + m[10]! * nz; } uv.set(p.uv, v * 2); for (let i = 0; i < p.idx.length; i++) idx[k++] = p.idx[i]! + v; v += n; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); const me = new THREE.Mesh(g, mat); me.receiveShadow = true; me.castShadow = CAST.test(mat.name); out.push(me);
    }
    return out;
  }
  mat(n: string): THREE.MeshStandardMaterial { return this.mats.get(n)!; }
  make(n: string): THREE.Object3D { const m = this.models.get(n); if (!m) throw new Error('model ' + n); return m.clone(); }
  has(n: string): boolean { return this.models.has(n); }
  person(n: string): Promise<THREE.Object3D> {
    let p = this.pending.get(n);
    if (!p) { p = gltf.loadAsync(url(`a/${n}.glb`)).then((g) => { this.people.set(n, g.scene); return g.scene; }); p.catch(() => this.pending.delete(n)); this.pending.set(n, p); }
    return p;
  }
  async femaleClips(): Promise<void> { if (!this.clips.female.length) this.clips.female = (await gltf.loadAsync(url('a/clips-female.glb'))).animations; }
  clonePerson(n: string): THREE.Object3D { return cloneSkinned(this.people.get(n)!); }
}
