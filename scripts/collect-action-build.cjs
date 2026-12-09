const fs = require('node:fs');
const path = require('node:path');

// Per-ABI APKs are renamed for the download page (arm32/arm64) so users and
// the in-app updater can tell them apart at a glance.
const ABI_SUFFIXES = [
  ['arm64-v8a', 'arm64'],
  ['armeabi-v7a', 'arm32'],
  ['x86_64', 'x86_64'],
  ['x86', 'x86'],
];

const abiSuffix = filename => {
  const match = ABI_SUFFIXES.find(([abi]) => filename.includes(abi));
  if (match) return match[1];
  return filename.includes('universal') ? 'universal' : 'apk';
};

const collectAndroidArtifact = (kind, destination, base) => {
  const expectedPackage = kind === 'apk' ? 'com.vega' : 'vega.app';
  const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');
  const packageMatch = gradle.match(/^\s*applicationId\s*(?:=\s*)?(["'])([^"']+)\1\s*;?\s*$/m);
  if (packageMatch?.[2] !== expectedPackage) {
    throw new Error(`Wrong package: expected ${expectedPackage}, found ${packageMatch?.[2] || 'no applicationId'}`);
  }
  const folder = kind === 'apk' ? 'android/app/build/outputs/apk/release' : 'android/app/build/outputs/bundle/release';
  const files = fs.readdirSync(folder).filter(name => name.endsWith(`.${kind}`) && !name.includes('unsigned'));
  if (!files.length) throw new Error(`No signed ${kind.toUpperCase()} found in ${folder}`);
  if (kind === 'apk' && files.length > 1) {
    // Release builds one APK per CPU ABI; --base names each collected copy.
    if (!base) throw new Error(`Found ${files.length} ABI APKs; pass --base <name> to collect them all`);
    fs.mkdirSync(destination, {recursive: true});
    for (const name of files) {
      const target = path.join(destination, `${base}-${abiSuffix(name)}.apk`);
      fs.copyFileSync(path.join(folder, name), target);
      console.log(`Collected ${name} -> ${target}`);
    }
    return;
  }
  // Single-artifact builds keep the original contract: copy to the given file.
  if (files.length !== 1) throw new Error(`Expected one signed ${kind.toUpperCase()}, found ${files.length}`);
  fs.copyFileSync(path.join(folder, files[0]), destination);
  if (kind === 'apk') fs.writeFileSync(path.join(path.dirname(destination), 'apk-name.txt'), files[0]);
};

const collectIosIpa = destination => {
  const {version} = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  if (!/^[0-9][a-zA-Z0-9.+_-]*$/.test(String(version || ''))) {
    throw new Error(`Invalid package.json version: ${version}`);
  }
  const source = path.join('artifacts', 'ios', 'Vega-iOS-unsigned.ipa');
  if (!fs.existsSync(source) || !fs.statSync(source).size) {
    throw new Error(`Missing or empty iOS IPA: ${source}`);
  }
  fs.mkdirSync(path.dirname(destination), {recursive: true});
  fs.copyFileSync(source, destination);
  fs.writeFileSync(path.join(path.dirname(destination), 'ipa-name.txt'), `vega-v${version}-ios-unsigned.ipa`);
};

const argv = process.argv.slice(2);
const baseFlag = argv.indexOf('--base');
const base = baseFlag === -1 ? undefined : argv.splice(baseFlag, 2)[1];
const [kind, destination] = argv;
if (!['apk', 'aab', 'ipa'].includes(kind) || !destination) {
  throw new Error('Usage: collect-action-build.cjs apk|aab|ipa destination [--base <name>]');
}
if (kind === 'ipa') collectIosIpa(destination);
else collectAndroidArtifact(kind, destination, base);
console.log(`Prepared ${path.basename(destination)}`);
