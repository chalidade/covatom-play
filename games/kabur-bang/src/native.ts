/** Phone features: vibration, sharing, back button. All of them quietly do nothing on platforms without them. */
import { Capacitor } from '@capacitor/core';
export const isNative = Capacitor.isNativePlatform();
export const PUBLIC_URL = 'https://play.covatom.com/kabur-bang/';
export function buzz(kind: 'light' | 'medium' | 'heavy'): void {
  if (isNative) void import('@capacitor/haptics').then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: { light: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy }[kind] })).catch(() => undefined);
  else { try { navigator.vibrate?.({ light: 12, medium: 28, heavy: [60, 40, 90] }[kind] as number); } catch { /* unsupported */ } }
}
export async function initNative(onBack: () => boolean, onActive: (a: boolean) => void): Promise<void> {
  document.addEventListener('visibilitychange', () => onActive(!document.hidden)); if (!isNative) return;
  try {
    const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([import('@capacitor/app'), import('@capacitor/status-bar'), import('@capacitor/splash-screen')]);
    void App.addListener('backButton', () => { if (!onBack()) void App.minimizeApp(); }); void App.addListener('appStateChange', (s) => onActive(s.isActive)); await StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined); await SplashScreen.hide();
  } catch (e) { console.warn('[native]', e); }
}
const nameFor = (b: Blob) => `kabur-bang.${{ 'video/mp4': 'mp4', 'video/webm': 'webm' }[b.type] ?? 'jpg'}`;
/** Opens a chat app with the text ready; the player picks the group. */
export function toWhatsApp(text: string): void { window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); }
/** Shares a picture or video and a text. Returns 'copied' when only the clipboard was available. */
export async function shareImage(blob: Blob | null, text: string, url: string): Promise<'shared' | 'copied' | 'cancelled'> {
  try {
    if (isNative) {
      const { Share } = await import('@capacitor/share'); let files: string[] | undefined;
      if (blob) { const { Filesystem, Directory } = await import('@capacitor/filesystem'); const data = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.onerror = no; r.readAsDataURL(blob); }); files = [(await Filesystem.writeFile({ path: nameFor(blob), data, directory: Directory.Cache })).uri]; }
      await Share.share({ title: 'Kabur Bang!', text: `${text} ${url}`, ...(files ? { files } : { url }) }); return 'shared';
    }
    const file = blob ? new File([blob], nameFor(blob), { type: blob.type }) : null, full = `${text} ${url}`;
    if (file && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: full }); return 'shared'; }
    if (navigator.share) { await navigator.share({ title: 'Kabur Bang!', text, url }); return 'shared'; }
  } catch (e) { if ((e as Error).name === 'AbortError' || /cancel/i.test(String((e as Error).message))) return 'cancelled'; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); } catch { /* no clipboard */ }
  if (blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nameFor(blob); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  return 'copied';
}
