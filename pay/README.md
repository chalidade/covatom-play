# Covatom Pay

One purchase system for every game on play.covatom.com. Each game sells a single web pack:
- **Card / PayPal** (international) through Gumroad. The buyer gets a license key by email.
- **QRIS / VA / e-wallet** (Indonesia) through BorderPay. The pack unlocks right after paying, and the buyer gets a `CV-` code for other devices.

The server is a Cloudflare Worker at `https://covatom-pay.chalidade.workers.dev`. Prices and products for all games are set in **`../games.json`**.

Web only. Never put this in the Android or iOS app builds: Apple and Google require their own billing there.

## Adding a game (3 steps)

**1. Gumroad.** Create a product and add a "License key" block in its Content tab. Copy two things: the product ID shown in that block, and the product URL.

**2. `games.json`.** Add a `pay` block to the game:

```json
"pay": {
  "product": "Supporter Pack",
  "priceIdr": 49000,
  "priceUsd": "$2.99",
  "gumroadProductId": "xxxxxxxx==",
  "gumroadUrl": "https://chalidade.gumroad.com/l/my-game",
  "perks": ["No ads", "All skins"]
}
```

Push. CI deploys the server, or run `npm run deploy` in `pay/`. Without the Gumroad fields the game sells only through QRIS.

**3. In the game** (any framework, or plain HTML):

```js
const { CovatomPay } = await import('https://covatom-pay.chalidade.workers.dev/sdk.js');
const pay = await CovatomPay.init({ game: 'my-game' });   // the slug in games.json

if (pay.supporter) removeAds();                            // already bought on this browser
pay.onChange((p, reason) => { if (p.supporter) removeAds(); });

shopButton.onclick = () => pay.openShop();                 // ready-made shop sheet
```

`openShop()` covers both payment methods and license keys. If the game has its own shop UI, call these instead:

| Call | What it does |
| --- | --- |
| `pay.config` | `{ product, perks, priceUsd, priceIdr, card, qris }` |
| `pay.buyCard()` | Opens Gumroad in a new tab. |
| `await pay.buyQris()` | Goes to BorderPay and comes back to `play.covatom.com/<slug>/`. `init()` then finishes the payment by itself and fires `onChange(…, 'purchase')`. |
| `await pay.redeem(key)` | Activates a Gumroad key or a `CV-` code. Returns `{ ok }` or `{ ok: false, message }`. |
| `pay.supporter`, `pay.code` | Whether this browser owns the pack, and its code to use on other devices. |

The purchase is saved in the browser and checked against a signed token, so it still works offline.

## Products with a site of their own, and vouchers

Products that are not games on the portal (today: Covatom Math) are in **`pay/products.json`**. The `pay` block is the same as in `games.json`. `site` is where buyers go back to. With `vouchers: true` the product also takes vouchers: codes you hand out that open it for free, for some days or forever.

- **Making vouchers, and managing licences** (find by code or BorderPay reference, turn off, empty the device list): open `/admin` on the Worker. It needs the secret `ADMIN_PASSWORD` (`npx wrangler secret put ADMIN_PASSWORD`, at least 8 characters, better long).
- **Free days** count from the moment a device enters the code. Entering it again does not start them over and takes no second place.
- **Turning a voucher off** also locks devices that used it, the next time they ask `/v1/check`.
- `POST /v1/license {game, key, device}` takes licences and vouchers. `device` is a random id the browser makes (16 to 40 of `0-9a-z`). A voucher answers `{voucher: true, code, until}`, where `until` is null for forever. It gives no token, because the SDK reads every token as bought for good.
- `POST /v1/borderpay/create {game, device}`: with `device`, the buyer's own device takes the first place of the licence, so `maxDevices` counts it too.
- `POST /v1/check {game, key, device}` answers `{status: 'ok' | 'revoked' | 'expired' | 'unknown', until}` and takes no place. Treat `unknown` as no news, not as a refusal.

Vouchers live in a Durable Object (`src/vouchers.ts`), so a limit holds even when many people enter a code at once.

## Test Worker

Pushing a branch named `uji/…` deploys **`covatom-pay-uji`**: its own storage, no BorderPay key, and a pretend payment page where no money moves. Its `/admin` password is known to the owner; only its SHA-256 is in `wrangler.toml`. `node scripts/smoke.mjs <address> [admin password]` tries the whole flow on it or on `npx wrangler dev --env uji`.

## Donations (other sites)

Sites listed in **`pay/donations.json`** (today: toowl on `lab.covatom.com`) can take a donation of any amount within `minIdr`–`maxIdr` through BorderPay. Nothing is unlocked and no code or token is issued.

- `POST /v1/donate/create {site: 'toowl', amount: 25000, path: '/id/compress-pdf/'}` → `{reference, payUrl}`. BorderPay sends the donor back to `path` on that site with `?bp=<reference>`; a path on any other origin is refused.
- `GET /v1/borderpay/status?ref=` → `{status, donation: true}`.

A listed site's origin is allowed by CORS automatically. Call the API with `fetch`; there is no SDK for donations.

## Server setup (already done, kept for reference)

1. `npx wrangler login`, then `npm install` in `pay/`.
2. Signing key:
   - `npm run keys`, then `npx wrangler secret put SIGNING_KEY < signing-key.private.json`.
   - Put the printed public value in `wrangler.toml` as `LICENSE_PUBKEY`.
   - Keep the private file somewhere safe, then delete it.
3. BorderPay:
   - `npx wrangler secret put BORDERPAY_API_KEY` (`bp_test_…`, later `bp_live_…`).
   - `npx wrangler secret put BORDERPAY_WEBHOOK_TOKEN`.
   - Webhook URL: `https://covatom-pay.chalidade.workers.dev/v1/borderpay/webhook`.
4. Deploy: `npm run deploy`. The `Deploy pay` workflow also deploys on every push to `pay/` or `games.json` once the repo secret `CLOUDFLARE_API_TOKEN` is set.

Each game's return URL is `play.covatom.com/<slug>/`. Other origins allowed to call the server are listed in `ALLOWED_ORIGINS` in `wrangler.toml`.

## Support

- Revoke a code: `/admin` for products with vouchers. For games, edit the KV entry `lic:CV-…` (`npx wrangler kv key get --binding LICENSES --remote "lic:CV-…"`) and set `"revoked": true`.
- Change device limits: set `maxDevices` per game in `games.json` (default 5).
- Gumroad refunds stop working by themselves the next time the key is activated.
