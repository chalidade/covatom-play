#!/usr/bin/env bash
# Builds the web bundle and generates + configures the native project.  scripts/ci/prepare-native.sh android|ios
set -euo pipefail
P="$1"
{
  for v in ANDROID_INTERSTITIAL ANDROID_REWARDED IOS_INTERSTITIAL IOS_REWARDED; do n="KABUR_ADMOB_$v"; echo "VITE_ADMOB_$v=${!n:-}"; done
  echo "ADMOB_ANDROID_APP_ID=${KABUR_ADMOB_ANDROID_APP_ID:-}"
  echo "ADMOB_IOS_APP_ID=${KABUR_ADMOB_IOS_APP_ID:-}"
} > .env.production
npm run build
npx cap add "$P"
node scripts/patch-native.mjs --env .env.production
npx --yes @capacitor/assets@3 generate --"$P" --iconBackgroundColor '#ffd21a' --iconBackgroundColorDark '#ffd21a' --splashBackgroundColor '#15161a' --splashBackgroundColorDark '#15161a'
npx cap sync "$P"
