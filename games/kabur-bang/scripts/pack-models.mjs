/** Packs the Blender models and the Poly Haven props into public/m/{kit,props}.glb.  node scripts/pack-models.mjs <poly haven folder> */
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, weld, prune, simplify, unpartition, meshopt, textureCompress, flatten, join } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import { readdirSync, statSync, mkdirSync } from 'node:fs'; import sharp from 'sharp';
const here = new URL('..', import.meta.url).pathname, PH = process.argv[2]; mkdirSync(here + 'public/m', { recursive: true });
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
async function load(file, name, ratio, error = 0.004, uv = true) {
  const doc = await io.read(file), root = doc.getRoot();
  if (!uv) for (const m of root.listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('TEXCOORD_0', null);
  await doc.transform(weld()); if (ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error }));
  const scene = root.listScenes()[0], g = doc.createNode('model:' + name); for (const c of scene.listChildren()) { scene.removeChild(c); g.addChild(c); } scene.addChild(g); return doc;
}
async function merge(docs, out, opts = []) {
  const all = docs[0]; for (const d of docs.slice(1)) mergeDocuments(all, d);
  const s = all.getRoot().listScenes(); for (const x of s.slice(1)) { for (const c of x.listChildren()) { x.removeChild(c); s[0].addChild(c); } x.dispose(); } all.getRoot().setDefaultScene(s[0]);
  const w = console.warn, l = console.log; await all.transform(dedup({ keepUniqueNames: true }), prune({ keepAttributes: true }), unpartition(), ...opts, meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(here + 'public/m/' + out, all); console.log(out, (statSync(here + 'public/m/' + out).size / 1024) | 0, 'KB');
}
const D = here + 'build-models/', docs = [];
for (const f of readdirSync(D).filter((f) => f.endsWith('.glb')).sort()) {
  const n = f.replace('.glb', ''), lo = n.endsWith('_lo'), bike = !lo && /matic|bebek|skuter/.test(n);
  docs.push(await load(D + f, n, bike ? 0.8 : lo ? 0.6 : /coin/.test(n) ? 0.14 : /pasar/.test(n) ? 0.3 : /angkot|kafe|tiang/.test(n) ? 0.5 : 1, bike ? 0.0008 : lo ? 0.012 : 0.002, !bike && !lo));
}
await merge(docs, 'kit.glb');
const P = [['furniture', 'plastic_monobloc_chair_01', 'kursi', .35], ['furniture', 'outdoor_table_chair_set_01', 'meja', .4], ['nature-5', 'potted_plant_02', 'pot1', .02]];
const pd = []; for (const [r, n, as, q] of P) pd.push(await load(`${PH}/polyhaven-models-${r}/${n}/1k/${n}_1k.gltf`, as, q, q < 0.1 ? 0.2 : 0.02));
await merge(pd, 'props.glb', [textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256], quality: 78 })]);
