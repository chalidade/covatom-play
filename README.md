# Covatom Play — play.covatom.com

Game portal for Covatom. The home page lists every game; each game lives in its
own repository and is built into a sub-folder:

| Game | Source | URL |
|---|---|---|
| Kabur Bang! | [games/kabur-bang](games/kabur-bang) (this repo) | https://play.covatom.com/kabur-bang/ |
| Neon Blocks | [chalidade/blockblast](https://github.com/chalidade/blockblast) | https://play.covatom.com/neon-blocks/ |
| Negeri Wkwk | [chalidade/negeri-wkwk](https://github.com/chalidade/negeri-wkwk) | https://play.covatom.com/negeri-wkwk/ |

## How it works

1. `games.json` lists the games (slug, repo, build command, output folder, cover).
2. `scripts/build-portal.mjs` renders the home page, `404.html`, `sitemap.xml` and `robots.txt` into `dist/`.
3. `scripts/build-games.mjs` clones each game repo, runs its build, and copies the output to `dist/<slug>/`.
4. `.github/workflows/deploy.yml` deploys `dist/` to GitHub Pages on every push, on demand, every 3 hours, or when a game repo sends a `game-updated` dispatch.

The custom domain `play.covatom.com` is set in **Settings → Pages**, with a DNS
`CNAME` record `play → chalidade.github.io` at Rumahweb.

## Adding a new game

1. Make the game build to **relative paths** (Vite: `base: './'`) so it works from `/<slug>/`.
2. Add an entry to `games.json`:
   ```json
   {
     "slug": "my-game",
     "title": "My Game",
     "tagline": "One short sentence about the game.",
     "genre": "Arcade",
     "repo": "chalidade/my-game",
     "ref": "main",
     "build": "npm ci && npm run build",
     "dist": "dist",
     "cover": "covers/my-game.png"
   }
   ```
3. Add a 1200×750 cover image at `public/covers/my-game.png`.
4. Push. The game appears on the home page and at `play.covatom.com/my-game/`.

The game repo must be public (the build clones it without credentials).

## Instant updates from a game repo (optional)

Without this, game changes go live on the next 3-hourly rebuild. To publish
immediately after a push to a game repo:

1. Create a fine-grained personal access token with **Contents: read and write** on `chalidade/covatom-play` only.
2. In the game repo, add it as the secret `PORTAL_DISPATCH_TOKEN`.
3. Add this step at the end of the game's deploy workflow:
   ```yaml
   - name: Rebuild play.covatom.com
     if: ${{ env.PORTAL_DISPATCH_TOKEN != '' }}
     env:
       PORTAL_DISPATCH_TOKEN: ${{ secrets.PORTAL_DISPATCH_TOKEN }}
     run: |
       curl -fsS -X POST -H "Authorization: Bearer $PORTAL_DISPATCH_TOKEN" \
         -H "Accept: application/vnd.github+json" \
         https://api.github.com/repos/chalidade/covatom-play/dispatches \
         -d '{"event_type":"game-updated"}'
   ```

## Local development

```bash
npm run build        # portal + all games → dist/
npm run build:portal # home page only (fast)
npm run preview      # serve dist/ at http://localhost:4200
```

## Web purchases (Covatom Pay)

Every game can sell a web pack (Gumroad card/PayPal + BorderPay QRIS) with one import. See [pay/README.md](pay/README.md).
