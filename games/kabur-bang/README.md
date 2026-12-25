# Kabur Bang!

One-thumb 3D game: hold to ride while the parking attendant is distracted, let go when he looks, swipe to change lane, and tap in time to act innocent. Every fourth lot he chases you, every fifth the patrol helps out.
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
| `src/cards.ts` | The album of everyday annoyances |
| `src/panels.ts` | Rider, bike and album sheets |
| `src/game.ts` | The run, hazards, camera |
| `src/street.ts` | The endless street, daylight, parked bikes, traffic |
| `src/people.ts`, `src/bike.ts` | Avatars, look-at, riding pose |
| `src/ads.ts` | AdSense H5 (web) and AdMob (apps) |
| `src/sponsors.ts`, `public/sponsors.json` | Brand placements |
| `blender/` | Bikes, shops and props as Python |
| `scripts/` | Asset pipeline, native setup |
| `dev/` | Headless test page helpers (Playwright), icon and cover renderer |

New rider: add the avatar to `scripts/build-avatars.mjs`, an entry to `RIDERS` in `src/rules.ts` (perks and what unlocks it) and a text to `BIO` in `src/i18n.ts`. `python3 dev/bot.py <rider> <bike>` shows how far bots with human reactions get.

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

## Sharing and the city ranking

- `src/kota.ts`: cities, their neighbourhoods, how the attendant speaks there, and seasonal lines (New Year, Ramadan, Lebaran, 17 August). Lines in regional languages deserve a check by a native speaker.
- `src/board.ts` + `../../board/`: weekly ranking. Optional; the game never waits for it.
- `src/clip.ts`: records the last lot as a 540x960 video on the phone. Off on weak phones, and it switches itself off when the frame rate drops.
- `src/meme.ts`: the picture maker. `src/social.ts`: all the sheets for these.

## Playing together (mabar)

2 to 5 friends, one 90-second round on the same street (same seed). Most money saved wins; being caught costs Rp2.000 and a few seconds, nobody is out. `src/mabar.ts` (lobby, countdown, ranking, results), `src/room-link.ts` (WebSocket, reconnects), `src/friends.ts` (riders on the right-hand road), server in `../../board/src/room.ts`. Each phone runs its own attendants and reports its own money, so it is a game among friends, not a competition with prizes. `dev/duo.py` plays a round with two real browsers.
