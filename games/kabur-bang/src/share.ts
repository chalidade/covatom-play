/** The 1080x1920 result card for Stories and WhatsApp Status. */
import { getLang, t } from './i18n'; import { rupiah, titleFor } from './rules';
export async function resultCard(shot: HTMLCanvasElement, saved: number, lots: number, city = ''): Promise<Blob | null> {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d')!, F = (w: number, s: number) => `${w} ${s}px "Barlow Condensed", sans-serif`, k = Math.max(1080 / shot.width, 1240 / shot.height), id = getLang() === 'id';
  g.fillStyle = '#ffd21a'; g.fillRect(0, 0, 1080, 1920); g.save(); g.beginPath(); g.rect(0, 0, 1080, 1240); g.clip(); g.drawImage(shot, (1080 - shot.width * k) / 2, (1240 - shot.height * k) * 0.45, shot.width * k, shot.height * k); g.restore();
  for (let x = -40; x < 1080; x += 80) { g.fillStyle = '#15161a'; g.beginPath(); g.moveTo(x, 1262); g.lineTo(x + 40, 1262); g.lineTo(x + 62, 1240); g.lineTo(x + 22, 1240); g.fill(); }
  g.fillStyle = '#15161a'; g.textBaseline = 'alphabetic'; g.font = F(600, 52); g.fillText(id ? 'Selamat dari Kang Parkir' : 'Saved from the parking man', 70, 1362); let s = 236; do g.font = F(800, s -= 6); while (g.measureText(rupiah(saved)).width > 940); g.fillText(rupiah(saved), 64, 1362 + s * 0.88); const y = 1362 + s * 0.88;
  g.font = F(700, 60); g.fillText(titleFor(saved)[getLang()], 70, y + 92); g.font = F(500, 46); g.fillText(id ? `Lolos ${lots} parkiran${city ? ` · ${city}` : ''}` : `${lots} lots escaped`, 70, y + 152);
  g.fillRect(0, 1784, 1080, 136); g.fillStyle = '#ffd21a'; g.font = F(800, 66); g.fillText('KABUR BANG!', 70, 1876); g.fillStyle = '#fff'; g.font = F(500, 42); g.textAlign = 'right'; g.fillText('play.covatom.com/kabur-bang', 1010, 1872); void t;
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.88));
}
