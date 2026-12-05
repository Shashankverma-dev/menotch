#!/usr/bin/env node
// Makes an update for twocode.nl (wp-admin → TwoCode → App-updates). GitHub is not used for new versions.
//
//   node tools/make-update.cjs --init-key   once: makes your signing key (keep it safe, never commit it)
//   node tools/make-update.cjs              packs the app files into dist/TwoCode-app-<version>.zip and
//                                           writes dist/TwoCode-app-<version>.json (size, SHA-256, signature)
//
// The version comes from package.json; raise it before every update. The files are the same ones that go into
// resources\app of the Windows zip: everything git knows about, plus new files that are not ignored.
// The private key lives outside the repo: %USERPROFILE%\.twocode\update-signing-key.pem (or TWOCODE_UPDATE_KEY).
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const core = require('../auto-update-core.cjs');

const repo = path.resolve(__dirname, '..');
const keyFile = process.env.TWOCODE_UPDATE_KEY || path.join(os.homedir(), '.twocode', 'update-signing-key.pem');
const pubFile = path.join(repo, 'update-public-key.txt');

function initKey() {
  if (fs.existsSync(keyFile) && !process.argv.includes('--force')) {
    console.log('There is already a key: ' + keyFile + '\n(use --force to replace it; apps with the old public key will then refuse your updates)');
    return;
  }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(path.dirname(keyFile), { recursive: true });
  fs.writeFileSync(keyFile, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 });
  const pub = core.rawPublicKeyBase64(publicKey);
  fs.writeFileSync(pubFile, pub + '\n');
  console.log('Private key (keep it safe, make a backup, never share it):\n  ' + keyFile);
  console.log('Public key (in update-public-key.txt, and paste it in wp-admin → TwoCode → App-updates):\n  ' + pub);
}

function make() {
  if (!fs.existsSync(keyFile)) { console.error('No signing key yet. Run: node tools/make-update.cjs --init-key'); process.exit(1); }
  const privateKey = crypto.createPrivateKey(fs.readFileSync(keyFile));
  const pub = fs.existsSync(pubFile) ? fs.readFileSync(pubFile, 'utf8').trim() : '';
  if (pub !== core.rawPublicKeyBase64(crypto.createPublicKey(privateKey))) {
    console.error('update-public-key.txt does not belong to your private key. Fix that first, or the apps will refuse the update.'); process.exit(1);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8'));
  if (!core.validVersion(pkg.version)) { console.error('package.json has no valid version: ' + pkg.version); process.exit(1); }

  const list = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: repo, encoding: 'utf8' }).split('\n');
  const files = core.appFileList(repo, list).map(name => {
    const full = path.join(repo, name);
    return { name, data: fs.readFileSync(full), date: fs.statSync(full).mtime };
  });
  for (const must of ['package.json', pkg.main || 'main.js', 'auto-update.cjs', 'update-public-key.txt']) {
    if (!files.some(f => f.name === must)) { console.error('Missing in the update: ' + must + ' (is it ignored by git?)'); process.exit(1); }
  }
  const zip = core.makeZip(files);
  const manifest = {
    format: 'twocode-app-update/1',
    version: pkg.version,
    size: zip.length,
    sha256: crypto.createHash('sha256').update(zip).digest('hex'),
    signature: core.signPackage(zip, privateKey),
    files: files.length,
    electron: JSON.parse(fs.readFileSync(path.join(repo, 'node_modules', 'electron', 'package.json'), 'utf8')).version, // the TwoCode.exe it fits
    created: new Date().toISOString(),
  };
  core.verifyPackage(zip, manifest, core.publicKeyFromBase64(pub)); // the same check the app does
  const out = path.join(repo, 'dist');
  fs.mkdirSync(out, { recursive: true });
  const base = 'TwoCode-app-' + pkg.version;
  fs.writeFileSync(path.join(out, base + '.zip'), zip);
  fs.writeFileSync(path.join(out, base + '.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`dist/${base}.zip  (${files.length} files, ${(zip.length / 1024).toFixed(0)} KB)`);
  console.log(`dist/${base}.json`);
  console.log('Upload both in wp-admin → TwoCode → App-updates (with the full TwoCode-Windows.zip for new people).');
}

if (require.main === module) {
  if (process.argv.includes('--init-key')) initKey(); else make();
}
module.exports = { make, initKey };
