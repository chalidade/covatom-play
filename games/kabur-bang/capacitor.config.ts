import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.covatom.kaburbang', appName: 'Kabur Bang!', webDir: 'dist', backgroundColor: '#15161a',
  android: { backgroundColor: '#15161a', allowMixedContent: false, webContentsDebuggingEnabled: false },
  ios: { backgroundColor: '#15161a', contentInset: 'never', scrollEnabled: false },
  plugins: { SystemBars: { insetsHandling: 'css', style: 'DARK' }, StatusBar: { style: 'DARK', backgroundColor: '#15161a', overlaysWebView: true }, SplashScreen: { launchShowDuration: 1200, launchAutoHide: false, backgroundColor: '#15161a', showSpinner: false, androidScaleType: 'CENTER_CROP', splashFullScreen: true, splashImmersive: true } },
};
export default config;
