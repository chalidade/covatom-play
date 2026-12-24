import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
// Models and textures keep their names; this hash in the URL changes only when one of them does.
const h = createHash('sha1');
for (const d of ['a', 'm', 't']) for (const f of readdirSync(`public/${d}`).sort()) h.update(f).update(readFileSync(`public/${d}/${f}`));
export default defineConfig({ base: './', define: { __ART__: JSON.stringify(h.digest('hex').slice(0, 8)) }, build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
