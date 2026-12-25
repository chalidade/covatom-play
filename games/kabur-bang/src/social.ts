/** Everything people do with each other: city, ranking, sharing, and the picture maker. */
import { type View, fetchBoard, leaveBoard, sendBest, weekNow } from './board'; import { audio } from './audio'; import { clip } from './clip'; import type { Game } from './game'; import { t } from './i18n'; import { CITIES, OTHER, cityOf } from './kota'; import { MAX, POSES, drawMeme, idea } from './meme'; import { PUBLIC_URL, shareImage, toWhatsApp } from './native'; import { rupiah } from './rules'; import { persist, save } from './store'; import { btn, closeSheet, el, sheet, toast } from './ui';
let ctx: { game: Game; resize(): void }; export const initSocial = (c: typeof ctx) => { ctx = c; };
export const cityName = (id: string | null = save.city): string => cityOf(id)?.name ?? (id === OTHER ? t('otherCity') : '');
export const rankNow = (): number => (save.rank.w === weekNow() ? save.rank.n : 0);
const cleanName = (s: string) => s.replace(/[^\p{L}\p{N} .'-]/gu, '').slice(0, 12);
export function nameField(): HTMLElement { const i = el('input'); i.maxLength = 12; i.value = save.name; i.placeholder = 'Budi'; i.autocomplete = 'off'; i.addEventListener('input', () => { save.name = cleanName(i.value); persist(); }); return el('label', 'fld', el('span', '', t('nick')), i); }
/** Choosing a city is also what puts the player on the public ranking, so it says so. */
export function citySheet(then: () => void): void {
  audio.click(); const find = el('input', 'find'), list = el('div', 'kota'); find.placeholder = t('findCity'); find.setAttribute('aria-label', t('findCity')); find.autocomplete = 'off';
  const pick = (id: string | null) => { save.city = id; persist(); audio.win(); void sendBest(); then(); };
  const draw = () => { const q = find.value.toLowerCase().trim(), hit = CITIES.filter((c) => !q || c.name.toLowerCase().includes(q) || c.id.includes(q) || c.spots.some((s) => s.toLowerCase().includes(q))); list.replaceChildren(...hit.map((c) => btn(save.city === c.id ? 'on' : '', c.name, () => pick(c.id))), btn(save.city === OTHER ? 'on' : '', t('otherCity'), () => pick(OTHER))); };
  find.addEventListener('input', draw); draw(); sheet('pickCity', [el('p', 'civic must', t('cityNote')), nameField(), find, list, save.city ? btn('link', t('leaveCity'), () => { save.city = null; leaveBoard(); then(); }) : null].filter((x) => x !== null)).classList.add('tall');
}
export function boardSheet(back: () => void): void {
  audio.click(); const box = el('div', 'board'), tabs = el('div', 'acts two'); let view: View | null = null, who = false;
  const row = (n: number, name: string, sub: string, v: number, me: boolean) => el('li', me ? 'me' : '', el('b', '', String(n)), el('span', '', name, sub ? el('small', '', sub) : null), el('em', '', rupiah(v)));
  const draw = () => {
    tabs.replaceChildren(btn(`ghost${who ? '' : ' on'}`, t('cities'), () => { who = false; draw(); }), btn(`ghost${who ? ' on' : ''}`, t('players'), () => { who = true; draw(); })); if (!view) return; const v = view, at = v.cities.findIndex((c) => c.id === save.city), mine = v.cities[at];
    if (at >= 0) save.rank = { w: v.week, n: at + 1 }; const days = Math.max(0, Math.ceil((v.ends - Date.now()) / 864e5)); const rows = who ? v.players.map((p, i) => row(i + 1, p.name, cityName(p.city), p.score, p.city === save.city && p.score === save.week.best && save.week.w === v.week)) : v.cities.map((c, i) => row(i + 1, cityName(c.id), t('nPlayers', { n: c.players }), c.total, c.id === save.city));
    box.replaceChildren(...[el('p', 'civic', `${t('endsIn', { n: days })}${v.champion ? ` ${t('champ', { t: cityName(v.champion) })}` : ''}`), rows.length ? el('ol', 'rk', ...rows) : el('p', 'none', t('emptyBoard')), !who && mine && at > 0 ? el('p', 'gap', t('gapUp', { n: rupiah(v.cities[at - 1]!.total - mine.total + 100), t: cityName(v.cities[at - 1]!.id) })) : null].filter((x) => x !== null)); box.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
  };
  const load = () => { box.replaceChildren(el('p', 'none', t('loadingBoard'))); void sendBest().then(fetchBoard).then((v) => { view = v; draw(); }).catch(() => box.replaceChildren(el('p', 'none', t('offBoard')), btn('ghost', t('retry'), load))); };
  draw(); load(); sheet('war', [btn('sw gf', save.city ? `${t('playFor')} ${cityName()}` : t('pickCity'), () => citySheet(() => { back(); if (save.city) boardSheet(back); else closeSheet(); }), 'pin'), tabs, box, btn('main', t('callCity'), () => toWhatsApp(t(save.city ? 'callText' : 'callAny', { x: cityName(), n: rankNow() || '-' }) + ' ' + PUBLIC_URL)), el('p', 'civic', t('topTen'))]).classList.add('tall');
}
export const send = (b: Blob | null, text: string, url = PUBLIC_URL): Promise<void> => shareImage(b, text, url).then((r) => { if (r === 'copied') toast(t(b ? 'savedFile' : 'copied')); });
export function shareSheet(text: string, picture: () => Promise<Blob | null>): void {
  audio.click(); let link = ''; const body: (Node | null)[] = [], v = el('video', 'clip');
  if (clip.making || clip.blob) { v.muted = v.loop = v.autoplay = v.playsInline = true; const b = btn('main', t('makingClip'), () => void send(clip.blob, text), 'film'); b.disabled = true; const label = b.querySelector('span')!; void Promise.resolve(clip.blob ?? clip.making).then((x) => { if (!x) { v.remove(); b.remove(); return; } link = URL.createObjectURL(x); v.src = link; void v.play().catch(() => undefined); b.disabled = false; label.textContent = t('sendClip'); }); body.push(v, b); }
  body.push(btn(body.length ? 'ghost' : 'main', t('sendPic'), () => void picture().then((b) => send(b, text)), 'pic'), btn('ghost', t('makeMeme'), memeSheet, 'chat')); sheet('share', body.filter((x) => x !== null), () => { if (link) URL.revokeObjectURL(link); }).classList.add('tall');
}
/** Pick a face, write a line, send it. The attendant is drawn live, so it needs the home scene. */
export function memeSheet(): void {
  audio.click(); let who = Math.floor(Math.random() * 3), pose = 0, shot = ctx.game.still(who, POSES[pose]!); ctx.resize(); const out = el('canvas', 'meme'), text = el('textarea'); text.maxLength = MAX; text.rows = 2; text.value = idea(); text.setAttribute('aria-label', t('memeSay'));
  const draw = () => drawMeme(out, shot, text.value.trim()), again = () => { shot = ctx.game.still(who, POSES[pose]!); ctx.resize(); draw(); }; text.addEventListener('input', draw); draw();
  sheet('meme', [out, text, el('div', 'acts three', btn('ghost', t('otherLine'), () => { text.value = idea(); audio.click(); draw(); }), btn('ghost', t('otherPose'), () => { pose = (pose + 1) % POSES.length; audio.click(); again(); }), btn('ghost', t('otherKang'), () => { who++; audio.click(); again(); })), btn('main', t('sendMeme'), () => out.toBlob((b) => void send(b, t('memeText')), 'image/jpeg', 0.9))]).classList.add('tall');
}
export const cityRow = (open: () => void): HTMLElement => { const b = btn('day', '', open, 'pin'), n = rankNow(); b.append(el('span', '', el('b', '', save.city ? cityName() : t('pickCity')), el('small', '', save.city ? (n ? t('rankWeek', { n }) : t('war')) : t('joinWar')))); return b; };
