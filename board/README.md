# covatom-board

Weekly ranking of cities and players for play.covatom.com games. A Cloudflare Worker with one SQLite Durable Object per game, separate from `pay/` so it can never affect purchases. No secrets of its own.

- A city's score is the sum of its ten best players that week. Weeks turn over on Monday 00:00 WIB.
- Stored: a random id made by the game, nickname, city, best score. No IP address or account. Lists are dropped after two weeks; `POST /v1/leave` removes one player at once.
- Scores come from the browser. The server refuses impossible ones and limits the rate, but a determined cheater can still post a fake score, so **do not attach a prize to this list**.
- Free plan limit: 100,000 requests a day. When it runs out the game keeps working and shows "ranking not available".

`npm run dev -- --port 8799` runs it locally (the game's dev server uses that port). `npm test` runs the rules. A push to `main` deploys it (`deploy-board.yml`). Cities live in `../games/kabur-bang/src/kota.ts`; another game adds its group check to `GAMES` in `src/index.ts`.

## Rooms

`GET /v1/room/CODE` (WebSocket) opens a play-together room of up to five: one Durable Object per code. It relays positions about 4 times a second and ends the round. No storage beyond the running round. Rough free-plan capacity: about 1,000 rounds a day, limited by Durable Object running time.
