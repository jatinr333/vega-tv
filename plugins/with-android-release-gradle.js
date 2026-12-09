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
    defaultConfig {
      ndk {
        def architectures = project.findProperty('reactNativeArchitectures') ?: 'armeabi-v7a,arm64-v8a'
        abiFilters.clear()
        abiFilters.addAll(architectures.toString().split(',').collect { it.trim() }.findAll { it })
      }
    }
    packagingOptions {
      jniLibs {
        useLegacyPackaging true
      }
      dex {
        useLegacyPackaging true
      }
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
