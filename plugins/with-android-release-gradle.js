const fs = require('fs');
const path = require('path');
const {withDangerousMod} = require('expo/config-plugins');

/**
 * Ensures custom release build logic (APK renaming and buildTypes settings) is re-applied after prebuild.
 * Adds or updates a Gradle script at android/app/with-release-config.gradle and applies it.
 */
module.exports = function withAndroidReleaseGradle(config) {
  return withDangerousMod(config, [
    'android',
    async cfg => {
      const projectRoot = cfg.modRequest.projectRoot;
      const appDir = path.join(projectRoot, 'android', 'app');
      const buildGradle = path.join(appDir, 'build.gradle');
      const helperGradle = path.join(appDir, 'with-release-config.gradle');
      const abiSplitsGradle = path.join(appDir, 'with-abi-splits.gradle');

      // Lite TV build (VEGA_LITE=1, manual CI dispatch): drop the optional
      // heavy native libraries to minimize download size. Tradeoffs: no
      // FFmpeg codec fallback (Media3 still plays MP4/HLS/DASH/WebM via
      // platform decoders), no WARP tunnel binary,
      // no QR/barcode scanning models. The full build is unchanged.
      // NOTE: libjingle (WebRTC) must NOT be excluded — RN's TurboModule
      // delegate eagerly instantiates WebRTCModule at startup, which loads
      // libjingle_peerconnection_so.so and crashes with UnsatisfiedLinkError
      // if it is missing (verified on Fire TV, tv.5-lite).
      const lite = process.env.VEGA_LITE === '1';
      const liteJniExcludes = lite
        ? `        excludes += [
          '**/libusque.so',
          '**/libbarhopper_v3.so',
          '**/libavcodec.so',
          '**/libavformat.so',
          '**/libavutil.so',
          '**/libavfilter.so',
          '**/libavdevice.so',
          '**/libswscale.so',
          '**/libswresample.so',
          '**/libffmpegkit.so',
          '**/libffmpegkit_abidetect.so',
          '**/libffmpegJNI.so',
        ]`
        : '';
      const liteResourceExcludes = lite
        ? `      resources {
        excludes += [
          'assets/mlkit_barcode_models/**',
          'org/bouncycastle/pqc/crypto/picnic/**',
        ]
      }`
        : '';

      // Write helper gradle to add the APK rename logic if not present
      const helperContent = `// Auto-applied by with-android-release-gradle config plugin
if (project.android) {
  // Per-ABI release output, e.g. vega-armeabi-v7a-v5.7.0.apk. The CI collector
  // renames these to vega-tv-<version>-arm32/arm64.apk for the download page.
  def baseAppName = "vega"
  project.ext { appName = baseAppName }

  project.android.applicationVariants.all { variant ->
    variant.outputs.each { output ->
      def version = variant.versionName
      def newName = output.outputFile.name
      newName = newName.replace("app-", "\${project.ext.appName}-")
      newName = newName.replace("-release", "-v" + version)
      output.outputFileName = newName
    }
  }
}
`;
      fs.writeFileSync(helperGradle, helperContent, 'utf8');

      // Write ABI splits gradle. One APK per CPU ABI instead of a universal
      // APK that carries both copies of every native library: each download
      // is ~40% smaller, and the in-app updater picks the matching asset from
      // VegaDeviceMemory.supportedAbis.
      const abiSplitsContent = `// Auto-applied by with-android-release-gradle config plugin
if (project.android) {
  project.android {
    splits {
      abi {
        enable true
        reset()
        include 'armeabi-v7a', 'arm64-v8a'
        universalApk false
      }
    }
    // Deliberately no defaultConfig.ndk.abiFilters here: AGP rejects it
    // alongside ABI splits, and the React Native plugin adds it itself only
    // when splits are disabled.
    packagingOptions {
      jniLibs {
        useLegacyPackaging true
${liteJniExcludes}
      }
      dex {
        useLegacyPackaging true
      }
${liteResourceExcludes}
    }
  }
}
`;
      fs.writeFileSync(abiSplitsGradle, abiSplitsContent, 'utf8');

      // Intentionally avoid modifying signing configs here to prevent AGP DSL timing issues.

      // Idempotently ensure the helper is applied in build.gradle
      let gradleText = fs.readFileSync(buildGradle, 'utf8');
      if (!gradleText.includes("apply from: 'with-release-config.gradle'")) {
        // Apply near top of file after existing plugins
        gradleText = gradleText.replace(
          /(apply plugin:[\s\S]*?\n)(?=\n|def|android\s*\{)/,
          `$1apply from: 'with-release-config.gradle'\n`,
        );
      }

      if (!gradleText.includes("apply from: 'with-abi-splits.gradle'")) {
        gradleText = gradleText.replace(
          /(apply plugin:[\s\S]*?\n)(?=\n|def|android\s*\{)/,
          `$1apply from: 'with-abi-splits.gradle'\n`,
        );
      }

      // Remove any stale apply of with-signing-config.gradle (from earlier versions)
      gradleText = gradleText.replace(
        /^apply from: 'with-signing-config.gradle'\s*\n/m,
        '',
      );

      fs.writeFileSync(buildGradle, gradleText, 'utf8');

      return cfg;
    },
  ]);
};
