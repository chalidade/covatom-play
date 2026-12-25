// After a deploy: does the live Worker still serve every product? Pays nothing.
//   node scripts/check-live.mjs <worker address> [--tagihan]
// With --tagihan it also opens one unpaid Covatom Math payment at BorderPay, to see that it accepts our key and return
// address. That bill shows up in the owner's BorderPay list, so it is not part of a normal deploy.
const base = process.argv[2], site = 'https://math.covatom.com';
const post = async (path, body, headers = {}) => { const r = await fetch(base + path, { method: 'POST', headers: { origin: site, 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { status: r.status, cors: r.headers.get('access-control-allow-origin'), ...(await r.json().catch(() => ({}))) }; };
const get = async (path) => (await fetch(base + path)).json();
let bad = 0;
const is = (what, got, want) => { const ok = got === want; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : `got ${got}, want ${want}`); };

is('BorderPay is live', (await get('/health')).borderpay, 'live');
for (const game of ['neon-blocks', 'covatom-math']) { const c = await get(`/v1/config?game=${game}`); is(`${game} is for sale, without test mode`, !!c.priceIdr && c.qris && !c.test, true); }
is('toowl still takes donations within its bounds', (await post('/v1/donate/create', { site: 'toowl', amount: 1 })).error, 'bad_amount');
is('an unknown code is refused', (await post('/v1/license', { game: 'covatom-math', key: 'TIDAKADA', device: 'a'.repeat(32) })).error, 'invalid');
is('the owner page has a password', (await post('/v1/admin/vouchers', { game: 'covatom-math', act: 'list' }, { authorization: 'Bearer bukan-kata-sandi' })).status, 401);
is('no pretend payments', (await fetch(`${base}/uji/bayar`)).status, 404);
is('math.covatom.com may call it', (await post('/v1/check', { game: 'covatom-math', key: 'TIDAKADA', device: 'a'.repeat(32) })).cors, site);
if (process.argv[3] === '--tagihan') {
  const p = await post('/v1/borderpay/create', { game: 'covatom-math' });
  is('BorderPay opens a payment page', /^https:\/\/([\w-]+\.)*borderpay\.id\//.test(p.payUrl ?? ''), true);
  is('which waits for money', p.reference && (await get(`/v1/borderpay/status?ref=${p.reference}`)).status, 'pending');
}
process.exit(bad ? 1 : 0);
