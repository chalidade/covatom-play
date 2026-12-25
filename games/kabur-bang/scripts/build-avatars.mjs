/**
 * Prepares the realistic people: Microsoft Rocketbox avatars (MIT), converted by
 * ch-bas/rocketbox-threejs (MIT). Keeps a few face shapes, removes the police
 * equipment, and adds a hi-vis vest made from the avatar's own torso triangles.
 *   node scripts/build-avatars.mjs <folder with *.low.glb and rocketbox-anims-*.glb>
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt, prune, resample, dedup } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { readFileSync, statSync } from 'node:fs';
import sharp from 'sharp';
const SRC = process.argv[2], OUT = new URL('../public/a/', import.meta.url).pathname, TEX = new URL('../assets-src/', import.meta.url).pathname;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const KEEP = ['AK_01_BrowDownLeft', 'AK_02_BrowDownRight', 'AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight', 'AK_25_JawOpen', 'AK_44_MouthSmileLeft', 'AK_45_MouthSmileRight', 'AK_38_MouthPucker'];
const LIST = {
  kang1: { from: 'Wood_Male_01', vest: 'parkir' }, kang2: { from: 'Male_Adult_10', vest: 'parkir' }, kang3: { from: 'Male_Adult_09', vest: 'parkir2' },
  satgas: { from: 'Police_Male_01', vest: 'satgas', drop: /pistol|equipment/ },
  udin: { from: 'Male_Adult_17' }, siti: { from: 'Female_Adult_06' }, kantor: { from: 'Male_Adult_08' }, emak: { from: 'Female_Adult_10', cloth: [150, 52, 84] }, ojol: { from: 'Male_Adult_12', vest: 'ojol' }, pakrt: { from: 'Male_Adult_14' }, caca: { from: 'Female_Adult_12' },
  npc1: { from: 'Business_Female_01' }, npc2: { from: 'Male_Adult_01' },
};
const only = process.argv.slice(3);
for (const [name, o] of Object.entries(LIST)) {
  if (only.length && !only.includes(name)) continue;
  const doc = await io.read(`${SRC}/${o.from}.low.glb`), root = doc.getRoot(), buf = root.listBuffers()[0];
  for (const m of root.listMeshes()) {
    const names = m.getExtras().targetNames ?? [];
    const keep = names.map((n, i) => (KEEP.includes(n) ? i : -1)).filter((i) => i >= 0);
    for (const p of m.listPrimitives()) {
      if (o.drop?.test(p.getMaterial().getName())) { m.removePrimitive(p); p.dispose(); continue; }
      p.listTargets().forEach((t, i) => { if (!keep.includes(i)) { p.removeTarget(t); t.dispose(); } });
    }
    if (names.length) { m.setExtras({ targetNames: keep.map((i) => names[i].replace(/^AK_\d+_/, '')) }); m.setWeights(keep.map(() => 0)); }
  }
  for (const n of root.listNodes()) if (n.getWeights().length) n.setWeights([]);
  if (o.cloth) for (const t of root.listTextures()) if (/_color$/.test(t.getName())) { // repaint the black cloth, leave skin alone
    const { data, info } = await sharp(t.getImage()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) { const r = data[i], g = data[i + 1], b = data[i + 2], l = (r + g + b) / 3, k = Math.max(0, Math.min(1, (70 - l) / 25)) * (r - b > 22 ? 0 : 1), m = 0.72 + l / 60; for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, data[i + c] * (1 - k) + o.cloth[c] * m * k); }
    t.setImage(new Uint8Array(await sharp(data, { raw: info }).webp({ quality: 84 }).toBuffer()));
  }
  if (o.vest) {
    const mesh = root.listMeshes().find((m) => m.listPrimitives().some((p) => /_body$/.test(p.getMaterial().getName())));
    const body = mesh.listPrimitives().find((p) => /_body$/.test(p.getMaterial().getName()));
    const skin = root.listSkins()[0], jn = skin.listJoints().map((j) => j.getName());
    const node = root.listNodes().find((n) => n.getMesh() === mesh);
    const P = body.getAttribute('POSITION'), N = body.getAttribute('NORMAL'), J = body.getAttribute('JOINTS_0'), W = body.getAttribute('WEIGHTS_0'), I = body.getIndices();
    // rest-pose positions in metres: skin the vertices with the bind pose
    const mul = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
    const ibm = skin.getInverseBindMatrices(), jm = skin.listJoints().map((j, i) => { const b = ibm.getElement(i, []); return { b, w: j.getWorldMatrix() }; });
    const world = (i) => { const p = P.getElement(i, []), j = J.getElement(i, []), w = W.getElement(i, []); const r = [0, 0, 0]; for (let k = 0; k < 4; k++) if (w[k]) { const q = mul(jm[j[k]].w, mul(jm[j[k]].b, p)); for (let a = 0; a < 3; a++) r[a] += q[a] * w[k]; } return r; };
    const arm = (i) => { const j = J.getElement(i, []), w = W.getElement(i, []); let s = 0; for (let k = 0; k < 4; k++) if (/Forearm|Hand|Finger|Calf|Foot|Head$/.test(jn[j[k]])) s += w[k]; return s; };
    const wp = [], nr = [], key = new Map();
    for (let i = 0; i < P.getCount(); i++) { wp.push(world(i)); const n = N.getElement(i, []), k = wp[i].map((v) => v.toFixed(4)).join(); const a = key.get(k) ?? [0, 0, 0]; for (let c = 0; c < 3; c++) a[c] += n[c]; key.set(k, a); nr.push(k); }
    const scaleY = Math.max(...wp.map((p) => p[1]));
    // P may live in a scaled bind space: find metres-per-unit
    const a0 = P.getElement(0, []), a1 = P.getElement(50, []), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); const unit = d(a0, a1) / d(wp[0], wp[50]);
    const map = new Map(), pos = [], nor = [], uv = [], jo = [], we = [], ix = [];
    for (let t = 0; t < I.getCount(); t += 3) {
      const v = [I.getScalar(t), I.getScalar(t + 1), I.getScalar(t + 2)];
      const ys = v.map((i) => wp[i][1]);
      if (Math.min(...ys) > 1.75 || Math.max(...ys) < 0.86 || v.some((i) => arm(i) > 0.6) || v.every((i) => Math.abs(wp[i][0]) > 0.31)) continue;
      const e1 = [0, 1, 2].map((c) => wp[v[1]][c] - wp[v[0]][c]), e2 = [0, 1, 2].map((c) => wp[v[2]][c] - wp[v[0]][c]);
      const back = e1[0] * e2[1] - e1[1] * e2[0] < 0;
      for (const i of v) {
        const k = i + (back ? 'b' : 'f');
        if (!map.has(k)) {
          map.set(k, pos.length / 3);
          const n = key.get(nr[i]), l = Math.hypot(...n) || 1, p = P.getElement(i, []), off = (0.02 + 0.012 * Math.max(0, 1.1 - wp[i][1])) * unit;
          pos.push(p[0] + (n[0] / l) * off, p[1] + (n[1] / l) * off, p[2] + (n[2] / l) * off); nor.push(n[0] / l, n[1] / l, n[2] / l);
          const x = wp[i][0] * (back ? -1 : 1); uv.push(Math.min(0.4985, Math.max(0.0015, (x + 0.32) / 0.64 / 2)) + (back ? 0.5 : 0), Math.min(0.998, Math.max(0.002, 1 - (wp[i][1] - 0.8) / 0.82)));
          jo.push(...J.getElement(i, [])); we.push(...W.getElement(i, []));
        }
        ix.push(map.get(k));
      }
    }
    doc.createExtension(EXTTextureWebP).setRequired(true);
    const tex = doc.createTexture('vest').setImage(new Uint8Array(readFileSync(`${TEX}vest-${o.vest}.webp`))).setMimeType('image/webp');
    const mat = doc.createMaterial('vest').setBaseColorTexture(tex).setRoughnessFactor(0.72).setMetallicFactor(0).setAlphaMode('MASK').setAlphaCutoff(0.5).setDoubleSided(true);
    const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
    const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', new Uint16Array(ix))).setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nor))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(uv))).setAttribute('JOINTS_0', acc('VEC4', new Uint16Array(jo))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(we)));
    const vm = doc.createMesh('vest').addPrimitive(prim), vn = doc.createNode('vest').setMesh(vm).setSkin(node.getSkin()); vn.setTranslation(node.getTranslation()).setRotation(node.getRotation()).setScale(node.getScale());
    (node.getParentNode() ?? root.listScenes()[0]).addChild(vn);
    console.log(name, 'vest tris', ix.length / 3, 'height', scaleY.toFixed(2), 'unit', unit.toFixed(3));
  }
  await doc.transform(prune({ keepAttributes: false }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${OUT}${name}.glb`, doc); console.log(name, (statSync(`${OUT}${name}.glb`).size / 1024) | 0, 'KB');
}
if (!only.length || only.includes('clips')) for (const [f, clips] of [['male', ['idle', 'idle_look_around', 'walk', 'talk', 'wave', 'phone_text', 'phone_talk', 'drink', 'sit_chair_idle', 'idle_breathe']], ['female', ['idle', 'talk', 'phone_text', 'sit_chair_idle']]]) {
  const doc = await io.read(`${SRC}/rocketbox-anims-${f}.glb`);
  for (const a of doc.getRoot().listAnimations()) if (!clips.includes(a.getName())) { a.listChannels().forEach((c) => c.dispose()); a.listSamplers().forEach((c) => c.dispose()); a.dispose(); } else for (const c of a.listChannels()) if (/Finger[1-4][12]|Caninus|Cheek|Masseter|lip$|Mouth|Nose|Tongue|Eyebrow|Blink/.test(c.getTargetNode().getName())) { c.getSampler().dispose(); c.dispose(); }
  await doc.transform(resample(), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(`${OUT}clips-${f}.glb`, doc); console.log('clips', f, (statSync(`${OUT}clips-${f}.glb`).size / 1024) | 0, 'KB');
}
