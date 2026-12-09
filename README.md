# Vega TV — Android TV build

Android TV / Fire TV build of [Vega](https://github.com/vega-org/vega-app)
(React Native + Expo), with a GitHub Actions workflow that builds a
sideloadable TV APK on every push to `main` and publishes it to GitHub
Releases on version tags.

> This is a community fork for TV use. All credit for the app itself goes to
> the [vega-org](https://github.com/vega-org/vega-app) team. Vega is licensed
> under the PolyForm Noncommercial License 1.0.0 — see [LICENSE](LICENSE) and
> [NOTICE](NOTICE). Personal, noncommercial use only.

## Download

Grab the latest APK from
[Releases](https://github.com/jatinr333/vega-tv/releases) and sideload it on
your TV / Fire TV. Each release ships **one APK per CPU ABI**, so pick the
smaller download that matches the device:

| Asset | CPU ABI | Size | Use for |
| --- | --- | --- | --- |
| `vega-tv-*-arm32.apk` | `armeabi-v7a` | ~48 MB | Fire TV, most Android TV boxes/sticks (32-bit or mixed) |
| `vega-tv-*-arm64.apk` | `arm64-v8a` | ~57 MB | 64-bit-only TVs and boxes |

Check with `adb shell getprop ro.product.cpu.abilist` if unsure. A 32-bit
device lists `armeabi-v7a`; a 64-bit device lists `arm64-v8a` first. If
`arm64-v8a` is listed you can use either, but `arm64` is faster.

```bash
adb install vega-tv-v5.7.0-tv.2-arm32.apk
# or, if a previous build is already installed:
adb install -r vega-tv-v5.7.0-tv.2-arm32.apk
```

Both APKs are signed, declare `LEANBACK_LAUNCHER` + the TV banner, and install
over the same `com.vega` package (the in-app updater automatically downloads
the build matching the device's ABIs).

## How the TV build works

Upstream Vega already ships TV support, built on `react-native-tvos`:

- `EXPO_TV=1` / `APP_VARIANT=tv` enables the TV variant in `app.config.js`:
  `@react-native-tvos/config-tv` adds the Leanback launcher intent, the
  `android.software.leanback` feature and the 320×180 TV banner
  (`assets/tv-banner.png`), and makes touchscreen/camera/microphone optional
  so the APK install-accepts on TVs.
- Package `com.vega` (sideload variant) — installs alongside/over the
  upstream nightly TV APK.
- **Default provider source:** on first launch the app seeds
  [Zenda-Cross/vega-providers](https://github.com/Zenda-Cross/vega-providers)
  as the default source, so no URL typing is needed on the TV remote — open
  Settings → Extensions and install the providers you want. Remove the
  source there anytime; it won't be re-added.
- D-pad navigation lives in `src/lib/tv/` (`useTVRemote`, focus memory,
  `hasTVPreferredFocus` handling) and is used across the home shelves,
  search, details and the player screens.
- **Voice search:** the TV search screen has a mic button.
  `native-src/android/com/vega/VoiceSearchModule.kt` calls the platform
  recognizer, so on Android TV / Google TV pressing it speaks a query and
  searches the transcript. Fire OS does not expose an app recognizer (Alexa
  owns voice there), so the button raises the on-screen keyboard instead:
  hold the Alexa/mic button on the remote and speak to dictate into the
  field. `src/lib/services/voiceSearch.ts` wraps the native module so other
  screens can reuse it.
- `scripts/check-tv-device-support.py` runs in CI and fails the build if the
  merged manifest ever grows a `RECORD_AUDIO` permission or a required
  hardware feature a TV can't satisfy.

## GitHub Actions build

Workflow: [`.github/workflows/android-tv-build.yml`](.github/workflows/android-tv-build.yml)

| Trigger | Result |
| --- | --- |
| Push to `main` | Builds the release TV APKs, uploads them as the `vega-tv-apk` workflow artifact |
| Push a tag `v*` (e.g. `v5.7.0-tv.2`) | Builds + creates a GitHub Release with the APKs attached |
| Manual (Actions → Android TV Build → Run workflow) | Builds + workflow artifact |

Pipeline: Node 22 + JDK 17 → Android SDK/CMake → ARMv7 FFmpegKit (cached
composite action) → `npm ci` → `EXPO_TV=1 expo prebuild` → Gradle
`:app:assembleRelease` (ABI splits: arm32 + arm64) → TV-manifest + per-APK
FFmpeg ABI checks → collect APKs.

### Signing

- If the repo has the secrets `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`,
  `KEY_ALIAS`, `KEY_PASSWORD`, the release APK is signed with that keystore
  (recommended if you publish builds others will install over).
- Without them, CI signs with the bundled `debug.keystore`
  (`androiddebugkey` / `android`) — consistent across runs, fine for
  personal sideloading, but not a production identity.

### Optional secrets

| Secret | Purpose |
| --- | --- |
| `TMDB_API_KEY` | Bundled TMDB key baked into the build; otherwise the app asks for one in Settings on first run |
| `PROXY_API_URL` | Provider proxy URL baked into the build |

## Build locally

```bash
npm ci

# Run on a connected Android TV / emulator
npm run android:tv

# Generate the android/ project only (TV variant)
npm run prebuild:tv

# Or manually:
EXPO_TV=1 APP_VARIANT=tv npx expo prebuild --platform android --clean
cd android && ./gradlew :app:assembleRelease
# APK: android/app/build/outputs/apk/release/*.apk
```

## Cutting a release

```bash
git tag v5.7.0-tv.1
git push origin v5.7.0-tv.1
```

That triggers the workflow, which builds the APK and attaches it to a new
GitHub Release. Bump `version` in `package.json` and `versionCode` in
`app.config.js` before tagging so TV updates install over previous builds.

## Disclaimer

Vega does not host, store, or provide any media content, and is not
affiliated with any external providers or extensions. All content is
sourced by the user through third-party tools or their own integrations.
