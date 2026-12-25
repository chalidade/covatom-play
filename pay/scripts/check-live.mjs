// After a deploy: does the live Worker still serve every product? Pays nothing. It does open one unpaid Covatom Math
// payment, because only that shows that BorderPay accepts our key and the address buyers go back to.
//   node scripts/check-live.mjs <worker address>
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
const p = await post('/v1/borderpay/create', { game: 'covatom-math' });
is('math.covatom.com may call it', p.cors, site);
is('BorderPay opens a payment page', /^https:\/\/([\w-]+\.)*borderpay\.id\//.test(p.payUrl ?? ''), true);
is('which waits for money', p.reference && (await get(`/v1/borderpay/status?ref=${p.reference}`)).status, 'pending');
process.exit(bad ? 1 : 0);
