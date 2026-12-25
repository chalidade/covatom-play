/** Main bareng: lobby, countdown, live ranking, honking, results. */
import { audio } from './audio'; import type { Game } from './game'; import { t } from './i18n'; import { PUBLIC_URL, buzz, shareImage, toWhatsApp } from './native'; import { Link, type Mate, type Msg, type Row, newCode, readCode } from './room-link'; import { rupiah } from './rules'; import { cityName, nameField } from './social'; import { persist, save } from './store'; import { btn, closeSheet, el, hud, icon, pop, sheet, toast } from './ui';
interface Hooks { game: Game; run(): void; home(): void; show(e: HTMLElement | null): void } let ctx: Hooks; export const initMabar = (c: Hooks) => { ctx = c; };
let link: Link | null = null, me = 0, host = 0, mates: Mate[] = [], wait = 0, start = 0, end = 0, racing = false, ticker = 0, pending: Row[] | null = null, honkAt = 0, lobbyOpen = false, box: HTMLElement | null = null, asked = 0, state: 'on' | 'retry' = 'retry', results = false;
export const inMatch = (): boolean => racing; const HONK = 9500;
const clock = el('div', 'mclock'), list = el('ol', 'mrank'), honk = el('button', 'honk'), big = el('div', 'three'); let built = false;
function build(): void { if (built) return; built = true; honk.type = 'button'; honk.append(icon('horn'), el('span', '', t('honk'))); honk.setAttribute('aria-label', t('honk')); honk.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); doHonk(); }); hud.box.append(clock, list, honk, big); }
const invite = (): string => `${PUBLIC_URL}?r=${link!.code}`;
export function leaveRoom(): void { link?.close(); link = null; stopRound(); mates = []; lobbyOpen = false; }
/** The first sheet: make a room, or type a friend's code. */
export function mabarSheet(code = ''): void {
  audio.unlock(); audio.click(); if (link) { lobby(); return; } if (code && save.name) { join(code); return; }
  const input = el('input', 'find code'); input.placeholder = t('codeHint'); input.maxLength = 7; input.value = code; input.autocomplete = 'off'; input.setAttribute('autocapitalize', 'characters'); input.setAttribute('aria-label', t('codeHint'));
  const enter = () => { const c = readCode(input.value); if (c) join(c); else toast(t('badCode')); }; input.addEventListener('keydown', (e) => { if (e.key === 'Enter') enter(); });
  sheet('mabar', code ? [el('p', 'lead', t('mabarSub')), nameField(), btn('main', t('joinRoom'), enter), el('p', 'civic must', t('mabarNote'))] : [el('p', 'lead', t('mabarSub')), nameField(), btn('main', t('makeRoom'), () => join(newCode())), el('div', 'joinrow', input, btn('ghost', t('joinRoom'), enter)), el('p', 'civic must', t('mabarNote'))]);
}
function join(code: string): void { link?.close(); mates = []; me = host = 0; state = 'retry'; link = new Link(code, onMsg, (s) => { if (s === 'lost') { toast(t('roomLost')); const was = racing; if (!was) { leaveRoom(); closeSheet(); if (document.body.dataset.s !== 'home') ctx.home(); } return; } if (state !== s) { state = s; if (lobbyOpen) draw(); } }); lobby(); }
function lobby(): void { box = el('div', 'lobby'); draw(); sheet('mabar', [box], () => { lobbyOpen = false; box = null; if (link && !racing) toast(t('stillIn')); }).classList.add('tall'); lobbyOpen = true; }
function draw(): void {
  if (!box || !link) return; const on = state === 'on' && me > 0, boss = me === host;
  const seats = Array.from({ length: 5 }, (_, i) => mates[i]).map((p) => el('li', p ? (p.s === me ? 'me' : '') : 'free', icon(p ? 'person' : 'plus'), el('span', '', p ? p.name : t('freeSeat'), p && (p.city || p.s === host) ? el('small', '', [p.s === host ? t('host') : '', cityName(p.city)].filter(Boolean).join(' · ')) : null)));
  const go = btn('main', wait > Date.now() ? t('roundOn', { n: Math.ceil((wait - Date.now()) / 1000) }) : boss ? (mates.length < 2 ? t('needTwo') : t('startRound')) : t('waitHost', { n: mates.find((p) => p.s === host)?.name ?? '' }), () => { audio.unlock(); if (Date.now() - asked < 1500) return; asked = Date.now(); link?.send({ t: 'go' }); }); go.disabled = !on || !boss || mates.length < 2 || wait > Date.now();
  box.replaceChildren(el('div', 'rcode', el('span', '', t('roomCode')), el('b', '', link.code)), btn('main alt', t('inviteWa'), () => toWhatsApp(`${t('inviteText')} ${invite()}`), 'chat'), btn('ghost', t('copyLink'), () => void shareImage(null, t('inviteText'), invite()).then((r) => { if (r === 'copied') toast(t('copied')); }), 'share'), on ? el('ol', 'seats', ...seats) : el('p', 'none', t('connecting')), go, el('p', 'civic', t('mabarRule')), btn('link', t('leaveRoom'), () => { const h = document.body.dataset.s !== 'home'; leaveRoom(); closeSheet(); if (h) ctx.home(); }));
}
function onMsg(m: Msg): void {
  if (m.t === 'room') { const before = mates.length; me = m.me; host = m.host; mates = m.players; wait = m.race && !racing ? Date.now() + m.race : 0; state = 'on'; if (before && mates.length > before) { audio.good(); if (!lobbyOpen && !racing) toast(t('joined', { n: mates[mates.length - 1]!.name })); } if (lobbyOpen) draw(); if (results) resultButtons(); if (racing) ranks(); }
  else if (m.t === 'go') begin(m); else if (m.t === 'p') { if (racing) ctx.game.friends.move(m.s, m.v); } else if (m.t === 'bye') { if (racing) ctx.game.friends.leave(m.s); }
  else if (m.t === 'h') { if (!racing) return; const n = mates.find((p) => p.s === m.s)?.name ?? ''; audio.horn(); buzz('medium'); ctx.game.honked(); pop(t('honked', { n }), t('honkedSub'), 'warn'); }
  else if (m.t === 'end') { pending = m.rows; if (!racing || Date.now() >= end) finish(); } else if (m.t === 'full') { toast(t('roomFull')); leaveRoom(); closeSheet(); }
}
let lastTable: Row[] = [], lastSent = 0, lastCount = -1, sentEnd = false, final: number[] | null = null;
function begin(m: Extract<Msg, { t: 'go' }>): void {
  build(); results = false; racing = true; pending = null; final = null; lastTable = []; sentEnd = false; lastCount = -1; honkAt = 0; mates = m.players; start = Date.now() + m.lead; end = start + m.dur; lobbyOpen = false; closeSheet(); ctx.run(); const g = ctx.game; g.match = true; g.upgrades = { kopi: 0, magnet: 0, akting: 0 }; g.start(m.seed); g.frozen = true; g.friends.set(m.players.filter((p) => p.s !== me)); hud.goal.textContent = ''; hud.box.classList.add('match'); audio.stopMusic(); clearInterval(ticker); ticker = window.setInterval(tick, 100); tick();
}
const mine = (): number[] => final ?? ctx.game.pose();
function tick(): void {
  if (!racing) return; const now = Date.now(), g = ctx.game, left = Math.max(0, end - now), s = Math.ceil(left / 1000); clock.textContent = now < start ? '1:30' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; clock.classList.toggle('low', left < 10500 && now > start);
  const c = Math.ceil((start - now) / 1000); if (c !== lastCount && c >= 0 && now < start + 900) { lastCount = c; big.textContent = c > 3 ? t('getReady') : c > 0 ? String(c) : t('goNow'); big.className = 'three on' + (c > 3 ? ' small' : ''); void big.offsetWidth; big.classList.add('hit'); if (c <= 3) { if (c) audio.tell(); else audio.win(); } } if (now > start + 800) big.className = 'three';
  if (g.frozen && now >= start) { g.frozen = false; audio.startMusic(); }
  if (now - lastSent >= 220 && now < end) { lastSent = now; link?.send({ t: 'p', v: mine() }); ranks(); } honk.classList.toggle('on', now > start && now < end && now >= honkAt && mates.length > 1);
  if (now >= end) { if (!final) { final = g.pose(); lastTable = table(); g.stop(); document.body.dataset.s = 'over'; hud.box.classList.remove('on'); audio.win(); buzz('heavy'); ctx.show(el('div', 'over', el('div', 'panel', el('div', 'big sm', t('timeUp')), el('p', 'none', t('counting'))))); } if (!sentEnd) sentEnd = !!link?.send({ t: 'f', v: final }); if (pending || now > end + 6500) finish(); }
}
/** Live standings, from what each phone last reported. */
function table(): Row[] { const f = ctx.game.friends.map; return mates.filter((p) => p.s === me || (f.has(p.s) && !f.get(p.s)!.gone)).map((p) => { const v = p.s === me ? mine() : null, x = f.get(p.s); return { s: p.s, name: p.name, city: p.city, money: v ? v[4]! : (x?.money ?? 0), lot: v ? v[5]! : (x?.lot ?? 0) }; }).sort((a, b) => b.money - a.money || b.lot - a.lot || a.s - b.s); }
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}rb` : String(n)); let rankKey = '';
function ranks(): void { const T = table(), k = T.map((r) => r.s + ':' + r.money).join(); if (k === rankKey) return; rankKey = k; list.replaceChildren(...T.map((r, i) => el('li', r.s === me ? 'me' : '', el('b', '', String(i + 1)), el('span', '', r.name), el('em', '', short(r.money))))); }
/** The best placed other player gets it. */
function doHonk(): void { const now = Date.now(); if (!racing || now < honkAt || now < start || now >= end) return; const to = table().find((r) => r.s !== me); if (!to || !link?.send({ t: 'h', to: to.s })) return; honkAt = now + HONK; honk.classList.remove('on'); audio.horn(); buzz('light'); toast(t('honkTo', { n: to.name })); }
function stopRound(): void { racing = false; clearInterval(ticker); hud.box.classList.remove('match'); big.className = 'three'; pending = null; rankKey = ''; results = false; }
let acts: HTMLElement | null = null;
function resultButtons(): void { if (!acts) return; const boss = me === host, b = btn('main', !link ? t('home') : boss ? (mates.length < 2 ? t('needTwo') : t('rematch')) : t('waitHost', { n: mates.find((p) => p.s === host)?.name ?? '' }), () => { if (!link) { ctx.home(); return; } if (Date.now() - asked < 1500) return; asked = Date.now(); link.send({ t: 'go' }); }); b.disabled = !!link && (!boss || mates.length < 2); acts.replaceChildren(b); }
function finish(): void {
  const rows = pending ?? lastTable, coins = ctx.game.coins, mineAt = rows.findIndex((r) => r.s === me); if (!racing) return; stopRound(); results = true; save.wallet += coins * 500; persist(); const last = rows.length > 1 && rows[rows.length - 1]!.money < rows[0]!.money ? rows[rows.length - 1]! : null; acts = el('div', 'acts'); resultButtons(); if (mineAt === 0) audio.power();
  const text = `${t('resultHead')}\n${rows.map((r, i) => `${i + 1}. ${r.name} ${rupiah(r.money)}`).join('\n')}\n${last ? t('loserPays', { n: last.name }) + '\n' : ''}`;
  ctx.show(el('div', 'over', el('div', 'panel', el('div', 'big sm', mineAt === 0 ? t('youWin') : t('winner', { n: rows[0]?.name ?? '' })), el('ol', 'rk', ...rows.map((r, i) => el('li', r.s === me ? 'me' : '', el('b', '', String(i + 1)), el('span', '', r.name, el('small', '', [cityName(r.city), t('nLots', { n: r.lot })].filter(Boolean).join(' · '))), el('em', '', rupiah(r.money))))), last ? el('div', 'news pays', icon('ticket'), el('span', '', t('loserPays', { n: last.name }))) : null, acts, el('div', 'acts two', btn('ghost', t('shareResult'), () => toWhatsApp(`${text}${link ? invite() : PUBLIC_URL}`), 'chat'), btn('ghost', t('roomBtn'), () => { if (link) lobby(); else mabarSheet(); }, 'people')), el('div', 'low', btn('link', t('home'), () => { leaveRoom(); ctx.home(); })))));
}
/** Leaving in the middle of a round. */
export function quitSheet(resume: () => void): void { ctx.show(el('div', 'over', el('div', 'panel', el('div', 'big sm', t('mabar')), el('p', 'none', t('stillRuns')), el('div', 'acts', btn('main', t('resume'), resume, 'play'), btn('ghost', t('leaveRoom'), () => { leaveRoom(); ctx.home(); }, 'home'))))); }
