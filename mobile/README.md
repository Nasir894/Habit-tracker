# Habits 2027 for Android

The habit tracker as a phone app. It has everything the web app has, plus a Phone page that shows screen time and blocks apps.

- **Screen time**: minutes per app and unlocks, for each day. Habits such as "Less mobile" and "Stay away from reels" can fill in by themselves from it.
- **Blocking**: some apps, only Reels and Shorts, or the whole phone. It can start by hand, at set hours, after a daily limit, during time blocks, or all the time.
- **Strict**: no 5 minute breaks, and the rule cannot be changed while it is blocking.

Everything stays on the phone. Only groups go online, through the web app's server.

## Put it on a phone

1. Copy the APK to the phone and open it. Android asks to allow installs from that source.
2. If Play Protect refuses it, open Play Store, tap your picture, then Play Protect, then the gear, and pause app scanning. Install, then switch scanning on again.
3. In the app, open **Phone** and follow "Set up your phone". It opens the right settings pages.
4. If the blocking switch is grey, open the app's info page, tap the three dots and choose "Allow restricted settings".

## What it cannot do

- Websites are not blocked. Block the browser as well if you use Instagram or YouTube there.
- Settings, calls, the home screen and the keyboard always work, so a rule can never lock you out of the phone. It also means that somebody determined can switch the blocker off in Settings.
- Reels and Shorts are recognised by the names of the parts of their screens, in `modules/guard/android/.../Feeds.kt`. When Instagram, YouTube or Facebook renames them, that file needs an update. "Reels or Shorts not closing?" on the Phone page makes a report that shows the new names.

## Work on it

```bash
npm install
```

```bash
npm run typecheck && npm run lint && npm test
```

The rules and wording shared with the web app are in `../web/src/core`, which the app imports as `@core`. Rules for blocking and screen time are in `src/core`.

`npx expo start --web` opens the app in a browser with made-up apps and numbers (`modules/guard/index.web.ts`). It is handy for looking at screens. Blocking only works on a phone.

## Build the APK

You need the Android SDK and Java 17.

```bash
npx expo prebuild --platform android
```

```bash
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
```

The APK is in `android/app/build/outputs/apk/release`. The tests of the native rules run with `./gradlew :guard:testDebugUnitTest`.

`android/` is generated, so change `app.json` or `modules/guard` instead of files in it. Raise `version` and `android.versionCode` in `app.json` for each new release.

The APK is signed with the debug key that Expo ships in its template. That key is public, so it is fine for your own phone and not for a store. A build with another key cannot be installed over this one: save a backup in Settings before you switch.
