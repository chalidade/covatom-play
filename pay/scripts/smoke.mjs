// Buys and uses a licence on a Worker that simulates payments (the test Worker, or `wrangler dev --env uji`), no money.
//   node scripts/smoke.mjs <worker address> [admin password]
const [base, pw] = process.argv.slice(2), origin = 'https://uji.covatom-math.pages.dev', game = 'covatom-math';
const id = () => crypto.randomUUID().replaceAll('-', '');
const post = async (path, body, headers = {}) => { const r = await fetch(base + path, { method: 'POST', headers: { origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { status: r.status, cors: r.headers.get('access-control-allow-origin'), ...(await r.json()) }; };
let n = 0;
const is = (what, got, want) => { if (got !== want) { console.error(`FAIL ${what}: got ${got}, want ${want}`); process.exit(1); } console.log('ok', what); n++; };

const cfg = await (await fetch(`${base}/v1/config?game=${game}`)).json();
is('payments are simulated', cfg.test && cfg.qris, true);
const buyer = id(), made = await post('/v1/borderpay/create', { game, device: buyer });
is('a preview site may call it', made.cors, origin);
const paid = await fetch(`${made.payUrl}&hasil=lunas`, { method: 'POST', redirect: 'manual' });
is('the buyer goes back to the site that asked', paid.headers.get('location'), `${origin}/?bp=${made.reference}`);
let st;
for (let i = 0; i < 15 && st?.status !== 'paid'; i++) { if (i) await new Promise((r) => setTimeout(r, 3000)); st = await (await fetch(`${base}/v1/borderpay/status?ref=${made.reference}`)).json(); }
is('the payment is paid', st.status, 'paid');
const a = id(), enter = (device) => post('/v1/license', { game, key: st.code, device });
is('the code opens a second phone', (await enter(a)).code, st.code);
is('the buyer has the first place', (await enter(buyer)).code, st.code);
is('a third phone is refused', (await enter(id())).error, 'too_many_devices');
is('an unknown code is refused', (await post('/v1/license', { game, key: 'TIDAKADA', device: a })).error, 'invalid');
is('the owner page wants a password', (await post('/v1/admin/vouchers', { game, act: 'list' }, { authorization: 'Bearer salah-sekali' })).status, 401);

if (pw) {
  const own = (b) => post('/v1/admin/vouchers', { game, ...b }, { authorization: `Bearer ${pw}` }), use = (key, device) => post('/v1/license', { game, key, device }), look = (key, device) => post('/v1/check', { game, key, device });
  const find = async () => (await own({ act: 'list' })).licenses.find((l) => l.code === st.code);
  is('the licence is in the list', (await find())?.uses, 2);
  is('emptied, it takes phones again', (await own({ act: 'license_reset', code: st.code })).license.uses, 0);
  is('a new phone fits', (await enter(id())).code, st.code);
  await own({ act: 'license_off', code: st.code });
  is('a licence turned off reaches phones', (await look(st.code, a)).status, 'revoked');
  is('and takes no new ones', (await enter(id())).error, 'invalid');
  is('until it is on again', (await own({ act: 'license_on', code: st.code })).license.off, false);
  const { code } = await own({ act: 'create', days: 7, max: 1 }), first = await use(code, a);
  is('a voucher gives 7 days', Math.round((first.until - Date.now()) / 864e5), 7);
  is('entering it again changes nothing', (await use(code.toLowerCase(), a)).until, first.until);
  is('the second phone is one too many', (await use(code, id())).error, 'voucher_full');
  is('it still works', (await look(code, a)).status, 'ok');
  is('a phone that never entered it', (await look(code, id())).status, 'unknown');
  await own({ act: 'off', code });
  is('off reaches phones that used it', (await look(code, a)).status, 'revoked');
  is('a taken code is refused', (await own({ act: 'create', code, max: 1 })).error, 'code_taken');
  const many = (await own({ act: 'create', max: 3 })).code, all = await Promise.all(Array.from({ length: 6 }, () => use(many, id())));
  is('six phones at once, three places', all.filter((x) => x.voucher && x.until === null).length, 3);
}
console.log(`${n} checks passed`);
