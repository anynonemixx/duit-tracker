#!/usr/bin/env bash
# Build APK di komputer sendiri. Syarat: Node 20+, JDK 21, Android SDK (ANDROID_HOME terisi).
set -e
npm install
[ -d android ] || npx cap add android
npx @capacitor/assets generate --android --iconBackgroundColor '#0f766e' --iconBackgroundColorDark '#0f766e' || true
mkdir -p android/app/src/main/res/drawable
cp android-extras/ic_stat_duit.xml android/app/src/main/res/drawable/ic_stat_duit.xml
npx cap sync android
(cd android && chmod +x gradlew && ./gradlew assembleDebug)
echo
echo "APK siap: android/app/build/outputs/apk/debug/app-debug.apk"
