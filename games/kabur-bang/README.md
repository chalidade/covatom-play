# Kabur Bang!

One-finger 3D game: hold to ride away while the parking attendant is distracted, let go when he looks.
Web, Android and iOS come from the same code (Vite + three.js + Capacitor). Live at https://play.covatom.com/kabur-bang/

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # game rules
npm run build      # dist/
```

| Where | What |
|---|---|
| `src/rules.ts` | Pure rules: lots, fares, the attendant's attention, titles, missions, challenge links |
| `src/game.ts` | The run, hazards, camera |
| `src/street.ts` | The endless street, daylight, parked bikes, traffic |
| `src/people.ts`, `src/bike.ts` | Avatars, look-at, riding pose |
| `src/ads.ts` | AdSense H5 (web) and AdMob (apps) |
| `src/sponsors.ts`, `public/sponsors.json` | Brand placements |
| `blender/` | Bikes, shops and props as Python |
| `scripts/` | Asset pipeline, native setup |
| `dev/` | Headless test page helpers (Playwright), icon and cover renderer |

## Selling a brand slot

Add an entry to `public/sponsors.json` and push. The billboard, the shop poster and the result screen change on the start date and go back by themselves after the end date.

```json
{ "sponsors": [ { "name": "Kopi Contoh", "headline": "Ngopi dulu, baru kabur", "sub": "kopicontoh.id", "bg": "#0b5d3b", "fg": "#ffffff", "accent": "#ffd21a", "image": "sponsors/kopi.webp", "url": "https://kopicontoh.id/", "from": "2027-01-05", "to": "2027-02-05" } ] }
```

`image` is optional (1024x544, in `public/sponsors/`). The media kit for brands is `public/sponsor.html`.

## Android

Every push runs **Kabur Bang (Android)**, which produces a test APK. For the signed AAB, add these repository secrets once (they work for every game in this repo):
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
Package name: `com.covatom.kaburbang`. Real ads need the variables `KABUR_ADMOB_ANDROID_APP_ID`, `KABUR_ADMOB_ANDROID_INTERSTITIAL` and `KABUR_ADMOB_ANDROID_REWARDED`; without them the app shows Google's test ads.

## iOS

Run **Kabur Bang (iOS)** with `check` to compile for the simulator. `upload` sends a build to TestFlight and needs `APPSTORE_API_KEY_ID`, `APPSTORE_ISSUER_ID`, `APPSTORE_API_PRIVATE_KEY` (secrets) and `APPLE_TEAM_ID` (variable).

## Assets

People: Microsoft Rocketbox via ch-bas/rocketbox-threejs (MIT). Scans: Poly Haven and ambientCG (CC0). See `public/credits.html`.
