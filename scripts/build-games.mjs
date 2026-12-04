#!/usr/bin/env node
/**
 * Builds every game listed in games.json from its own (public) repository and
 * places the output at dist/<slug>/, so each game is served at
 * https://play.covatom.com/<slug>/.
 *
 * Each game must build to relative asset paths (Vite `base: './'`) so it works
 * from a sub-folder.
 *
 *   node scripts/build-games.mjs            # all games
 *   node scripts/build-games.mjs blockblast # one game
 */
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(root, '.cache');
const dist = join(root, 'dist');
const only = process.argv[2];

const games = JSON.parse(readFileSync(join(root, 'games.json'), 'utf8')).filter((g) => !only || g.slug === only);
if (games.length === 0) throw new Error(only ? `No game with slug "${only}"` : 'games.json is empty');

const SLUG = /^[a-z0-9][a-z0-9-]{0,40}$/;
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const REF = /^[A-Za-z0-9_./-]+$/;

mkdirSync(cache, { recursive: true });
mkdirSync(dist, { recursive: true });

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, CI: 'true' } });

for (const g of games) {
  if (!SLUG.test(g.slug) || !REPO.test(g.repo) || !REF.test(g.ref ?? 'main')) {
    throw new Error(`Invalid slug/repo/ref in games.json entry: ${JSON.stringify(g)}`);
  }
  console.log(`\n▶ ${g.title}  (${g.repo}@${g.ref ?? 'main'} → /${g.slug}/)`);
  const src = join(cache, g.slug);
  rmSync(src, { recursive: true, force: true });
  run(`git clone --depth 1 --branch ${g.ref ?? 'main'} https://github.com/${g.repo}.git ${src}`, root);
  run(g.build, src);

  const out = join(src, g.dist ?? 'dist');
  if (!existsSync(join(out, 'index.html'))) throw new Error(`${g.slug}: build did not produce ${g.dist}/index.html`);
  const target = join(dist, g.slug);
  rmSync(target, { recursive: true, force: true });
  cpSync(out, target, { recursive: true });

  // Old URLs keep working: /<alias>/ redirects to /<slug>/ (keeps any query string).
  for (const alias of g.aliases ?? []) {
    if (!SLUG.test(alias)) throw new Error(`Invalid alias "${alias}" for ${g.slug}`);
    const dir = join(dist, alias);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'index.html'),
      `<!doctype html><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="/${g.slug}/">` +
        `<meta http-equiv="refresh" content="0; url=/${g.slug}/"><script>location.replace('/${g.slug}/' + location.search + location.hash)</script>` +
        `<a href="/${g.slug}/">Continue</a>`,
    );
  }
  console.log(`✓ ${g.slug} ready`);
}
