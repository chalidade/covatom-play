/** The rider, bike and album sheets. The rider and bike are previewed live on the home scene behind the sheet. */
import type { Assets } from './assets'; import { audio } from './audio'; import { CARDS } from './cards'; import type { Game } from './game'; import { BIO, getLang, type Key, t } from './i18n'; import { PUBLIC_URL, shareImage } from './native';
import { BIKES, type BikeId, HELMS, MAX_UPGRADE, type Need, RIDERS, type RiderId, type Upgrade, rupiah, upgradeCost } from './rules'; import { hasHelm, hasRider, persist, save } from './store'; import { btn, el, icon, sheet, toast } from './ui';
let ctx: { game: Game; assets: Assets }; export const initPanels = (c: typeof ctx) => { ctx = c; };
const COLORS = ['#b3131a', '#17181b', '#e8e6e0', '#1a4fb0', '#e2a40f', '#8fc7b5', '#d85a8a', '#d9571c'];
export const needText = (n: Need) => t(('need_' + n.stat) as Key, { n: n.stat === 'best' ? rupiah(n.goal) : n.goal });
const needBar = (n: Need): HTMLElement => { const bar = el('i'), v = Math.min(save.stats[n.stat], n.goal); bar.style.transform = `scaleX(${v / n.goal})`; return el('div', 'need', el('div', 'mt', el('span', '', needText(n)), el('b', '', n.stat === 'best' ? rupiah(v) : `${v}/${n.goal}`)), el('div', 'bar', bar)); };
let ticket = 0;
/** Shows a rider on the bike; a slow download never overwrites a later choice. */
async function preview(id: RiderId, bike: BikeId = save.bike): Promise<void> { const my = ++ticket; try { if (/siti|emak|caca/.test(id)) await ctx.assets.femaleClips(); await ctx.assets.person(RIDERS.find((r) => r.id === id)!.model); } catch { toast(t('loadFail')); return; } if (my === ticket && ctx.game.state === 'home') ctx.game.setBike(bike, id, save.colors[bike]!, save.helm); }
export function riderSheet(): void {
  audio.click(); let at = RIDERS.findIndex((r) => r.id === save.rider); const box = el('div', 'rider'); let x0 = 0;
  const go = (d: number) => { at = (at + d + RIDERS.length) % RIDERS.length; audio.click(); draw(); void preview(RIDERS[at]!.id); };
  const draw = () => {
    const r = RIDERS[at]!, own = hasRider(r.id), on = save.rider === r.id, [role, gripe, skill] = BIO[r.id]![getLang()];
    const use = btn('main', on ? t('used') : own ? t('pick') : t('locked'), () => { if (!own || on) return; save.rider = r.id; persist(); audio.win(); draw(); }); use.disabled = !own || on;
    box.replaceChildren(el('div', 'who', el('h3', '', r.name), el('span', '', role)), el('p', 'gripe', `“${gripe}”`), el('div', 'skill', el('small', '', t('skill')), el('b', '', skill)), own || !r.need ? el('div', 'dots', ...RIDERS.map((q, i) => el('i', `${i === at ? 'on' : ''}${hasRider(q.id) ? ' own' : ''}`))) : needBar(r.need), el('div', 'step', btn('ico', '', () => go(-1), 'left', t('prev')), use, btn('ico', '', () => go(1), 'right', t('next'))));
  };
  box.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); box.addEventListener('pointerup', (e) => { if (Math.abs(e.clientX - x0) > 50) go(e.clientX < x0 ? 1 : -1); });
  draw(); sheet('riders', [box], () => void preview(save.rider)).parentElement!.classList.add('low');
}
export function bikeSheet(): void {
  audio.click(); const wallet = el('b'), lists = el('div'), apply = () => { persist(); void preview(save.rider); };
  const pay = (cost: number): boolean => { if (save.wallet < cost) { toast(`${t('wallet')} ${rupiah(save.wallet)} / ${rupiah(cost)}`); return false; } save.wallet -= cost; audio.win(); return true; };
  const draw = () => {
    wallet.textContent = rupiah(save.wallet); const spec = BIKES.find((b) => b.id === save.bike)!;
    const stat = (k: Key, v: number) => el('div', 'st', el('span', '', t(k)), el('i', '', ...Array.from({ length: 5 }, (_, i) => el('u', i < v ? 'on' : ''))));
    lists.replaceChildren(
      el('div', 'opts', ...BIKES.map((b) => { const own = save.owned.includes(b.id), on = save.bike === b.id, o = btn(`opt${on ? ' on' : ''}`, b.name, () => { if (!own) { if (!pay(b.price)) return; save.owned.push(b.id); } else audio.click(); save.bike = b.id; apply(); draw(); }); o.append(el('small', '', on ? t('used') : own ? t('use') : rupiah(b.price))); return o; })),
      el('div', 'stats', stat('pull', spec.bars[0]), stat('brakes', spec.bars[1]), stat('handling', spec.bars[2])),
      el('h3', '', t('color')), el('div', 'cols', ...COLORS.map((c) => { const b = btn(`col${save.colors[save.bike] === c ? ' on' : ''}`, '', () => { save.colors[save.bike] = c; apply(); draw(); }, undefined, c); b.style.background = c; return b; })),
      el('h3', '', t('helm')), el('div', 'cols helm', ...HELMS.map((h) => { const own = hasHelm(h.id), b = btn(`col${save.helm === h.id ? ' on' : ''}${own ? '' : ' no'}`, '', () => { if (!own) { toast(needText(h.need!)); return; } save.helm = h.id; apply(); draw(); }, own ? undefined : 'lock', h.id); b.style.background = h.paint; b.style.color = h.stripe; return b; })),
      el('h3', '', t('gear')), ...(['kopi', 'magnet', 'akting'] as Upgrade[]).map((k) => { const lv = save.up[k], cost = upgradeCost(lv), b = btn('upg', t(`up_${k}` as Key), () => { if (cost === null || !pay(cost)) return; save.up[k]++; persist(); draw(); }); b.append(el('i', '', ...Array.from({ length: MAX_UPGRADE }, (_, i) => el('u', i < lv ? 'on' : ''))), el('b', '', cost === null ? t('max') : rupiah(cost))); return b; }), el('p', 'civic', `${t('stock')}: ${save.stock.kopi} ${t('got_kopi').toLowerCase()}, ${save.stock.karcis} ${t('got_karcis').toLowerCase()}`));
  };
  draw(); sheet('bikes', [el('div', 'wal', el('span', '', t('wallet')), wallet), lists]).parentElement!.classList.add('low');
}
export function albumSheet(): void {
  audio.click(); const own = new Set(save.cards), list = el('div', 'album', ...CARDS.map((c, i) => {
    const [a, b] = c[getLang()]; if (!own.has(i)) return el('div', 'kartu no', el('small', '', String(i + 1)), icon('lock'));
    const k = btn('kartu', '', () => void shareImage(null, `${a}. ${b}`, PUBLIC_URL).then((r) => { if (r === 'copied') toast(t('copied')); }), undefined, `${t('share')}: ${a}`); k.append(el('small', '', String(i + 1)), el('b', '', a), el('span', '', b)); return k; }));
  sheet('albumT', [el('p', 'civic', `${own.size}/${CARDS.length} · ${t('albumSub')}`), list]);
}
