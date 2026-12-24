/**
 * Ads. Web: AdSense H5 Games Ads (off until VITE_ADSENSE_CLIENT is set and approved).
 * Android/iOS: AdMob with Google's consent flow; test ads until real unit IDs are given.
 * The game never depends on an ad: 'unavailable' means the player gets the reward for free.
 */
import { Capacitor } from '@capacitor/core';
type Info = { breakStatus?: string };
type Break = { type: string; name: string; beforeAd?: () => void; afterAd?: () => void; beforeReward?: (show: () => void) => void; adDismissed?: () => void; adViewed?: () => void; adBreakDone?: (i: Info) => void };
declare global { interface Window { adsbygoogle?: unknown[] } }
export type Reward = 'rewarded' | 'skipped' | 'unavailable';
const env = import.meta.env, CLIENT = String(env.VITE_ADSENSE_CLIENT ?? '').trim(), WEB_ON = /^ca-pub-\d{10,20}$/.test(CLIENT);
const plat = Capacitor.getPlatform(), native = Capacitor.isNativePlatform(), TEST = { android: { i: 'ca-app-pub-3940256099942544/1033173712', r: 'ca-app-pub-3940256099942544/5224354917' }, ios: { i: 'ca-app-pub-3940256099942544/4411468910', r: 'ca-app-pub-3940256099942544/1712485313' } }[plat === 'ios' ? 'ios' : 'android'];
const REAL = plat === 'ios' ? { i: env.VITE_ADMOB_IOS_INTERSTITIAL, r: env.VITE_ADMOB_IOS_REWARDED } : { i: env.VITE_ADMOB_ANDROID_INTERSTITIAL, r: env.VITE_ADMOB_ANDROID_REWARDED };
const valid = (s: unknown) => typeof s === 'string' && /^ca-app-pub-\d{16}\/\d{10}$/.test(s), testing = !(valid(REAL.i) && valid(REAL.r)), UNIT = testing ? TEST : { i: String(REAL.i), r: String(REAL.r) };
class Ads {
  private ready = false; private can = false; private rw = false; private it = false; private last = 0; pause: () => void = () => undefined; resume: () => void = () => undefined;
  private push(o: object): void { (window.adsbygoogle ||= []).push(o); }
  get rewardedLikely(): boolean { return native ? this.rw : WEB_ON && this.ready; }
  async init(): Promise<void> {
    if (!native) {
      if (!WEB_ON) return; const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous'; s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(CLIENT)}`; s.dataset.adFrequencyHint = '60s'; if (env.VITE_ADSENSE_TEST === 'true') s.dataset.adbreakTest = 'on'; document.head.append(s); this.push({ preloadAdBreaks: 'on', sound: 'on', onReady: () => { this.ready = true; } }); return;
    }
    try {
      const { AdMob, AdmobConsentStatus } = await import('@capacitor-community/admob'); await AdMob.initialize({ initializeForTesting: testing }); let c = await AdMob.requestConsentInfo(); if (c.status === AdmobConsentStatus.REQUIRED && c.isConsentFormAvailable) c = await AdMob.showConsentForm(); this.can = c.canRequestAds;
      if (plat === 'ios') { const t = await AdMob.trackingAuthorizationStatus(); if (t.status === 'notDetermined') await AdMob.requestTrackingAuthorization(); } this.fetch();
    } catch (e) { console.warn('[ads]', e); }
  }
  private fetch(): void { if (!this.can) return; void import('@capacitor-community/admob').then(async ({ AdMob }) => { if (!this.rw) try { await AdMob.prepareRewardVideoAd({ adId: UNIT.r, isTesting: testing }); this.rw = true; } catch { /* no fill */ } if (!this.it) try { await AdMob.prepareInterstitial({ adId: UNIT.i, isTesting: testing }); this.it = true; } catch { /* no fill */ } }); }
  async rewarded(name: string): Promise<Reward> {
    if (native) {
      if (!this.rw) { this.fetch(); return 'unavailable'; } this.rw = false; this.pause();
      try {
        const { AdMob, RewardAdPluginEvents: E } = await import('@capacitor-community/admob'); let got = false; const subs = [await AdMob.addListener(E.Rewarded, () => { got = true; })]; const closed = new Promise<void>((ok) => { void AdMob.addListener(E.Dismissed, () => ok()).then((h) => subs.push(h)); void AdMob.addListener(E.FailedToShow, () => ok()).then((h) => subs.push(h)); setTimeout(ok, 120000); });
        void AdMob.showRewardVideoAd().then((r) => { if (r) got = true; }).catch(() => undefined); await closed; for (const s of subs) void s.remove(); this.last = Date.now(); return got ? 'rewarded' : 'skipped';
      } catch { return 'unavailable'; } finally { this.resume(); this.fetch(); }
    }
    if (!WEB_ON || !this.ready) return 'unavailable';
    return new Promise((ok) => { let offered = false, viewed = false; const tm = setTimeout(() => { if (!offered) ok('unavailable'); }, 2500); const b: Break = { type: 'reward', name, beforeAd: () => this.pause(), afterAd: () => this.resume(), beforeReward: (show) => { offered = true; clearTimeout(tm); show(); }, adViewed: () => { viewed = true; }, adDismissed: () => { viewed = false; }, adBreakDone: () => { clearTimeout(tm); ok(viewed ? 'rewarded' : offered ? 'skipped' : 'unavailable'); } }; this.push(b); });
  }
  /** Between runs only: never in the first two runs, every third run after that, and at least 100 s apart. */
  async between(runs: number): Promise<void> {
    if (runs < 3 || runs % 3 || Date.now() - this.last < 100000) return;
    if (native) { if (!this.it) { this.fetch(); return; } this.it = false; this.pause(); try { const { AdMob, InterstitialAdPluginEvents: E } = await import('@capacitor-community/admob'); const closed = new Promise<void>((ok) => { void AdMob.addListener(E.Dismissed, () => ok()); void AdMob.addListener(E.FailedToShow, () => ok()); setTimeout(ok, 60000); }); await AdMob.showInterstitial(); await closed; this.last = Date.now(); } catch { /* skipped */ } finally { this.resume(); this.fetch(); } return; }
    if (!WEB_ON || !this.ready) return; await new Promise<void>((ok) => { const tm = setTimeout(ok, 30000); const b: Break = { type: 'next', name: 'between_runs', beforeAd: () => { this.last = Date.now(); this.pause(); }, afterAd: () => this.resume(), adBreakDone: () => { clearTimeout(tm); ok(); } }; this.push(b); });
  }
}
export const ads = new Ads();
