const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function collectRelFiles(rootDir, curDir = rootDir, out = []) {
  for (const ent of fs.readdirSync(curDir, { withFileTypes: true })) {
    const full = path.join(curDir, ent.name);
    if (ent.isDirectory()) collectRelFiles(rootDir, full, out);
    else if (ent.isFile()) out.push(path.relative(rootDir, full));
  }
  return out;
}

function verifyDirSha256(srcRoot, dstRoot, label) {
  const relFiles = collectRelFiles(srcRoot);
  const mismatches = [];
  for (const rel of relFiles) {
    const s = path.join(srcRoot, rel);
    const d = path.join(dstRoot, rel);
    if (!fs.existsSync(d)) {
      mismatches.push(`missing:${rel}`);
      continue;
    }
    if (sha256File(s) !== sha256File(d)) {
      mismatches.push(`hash_mismatch:${rel}`);
    }
  }
  if (mismatches.length > 0) {
    throw new Error(`[sync-app] SHA-256 verification failed for ${label}: ${mismatches.slice(0, 8).join(', ')}`);
  }
  console.log(`[sync-app] SHA-256 parity verified (${relFiles.length} files) for ${label}`);
}

execFileSync(process.execPath, [path.join(__dirname, 'scripts', 'build-glass.js')], { stdio: 'inherit' });

const srcDir = path.join(__dirname, 'src');
const distDir = path.join(__dirname, 'dist', 'win-unpacked', 'resources', 'app', 'src');
const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Local');
const appDataDir = path.join(localAppData, 'Programs', 'MeNotch', 'resources', 'app', 'src');

const requiredWorkers = [
  'modules/media-session.ps1',
  'modules/fast-shell-worker.ps1'
];
for (const rel of requiredWorkers) {
  if (!fs.existsSync(path.join(srcDir, rel))) {
    throw new Error(`[sync-app] Missing required native worker in src: ${rel}`);
  }
}

let syncedCount = 0;
console.log('Copying src to dist win-unpacked...');
if (fs.existsSync(path.dirname(distDir))) {
  fs.cpSync(srcDir, distDir, { recursive: true, force: true });
  verifyDirSha256(srcDir, distDir, 'dist/win-unpacked');
  syncedCount++;
} else {
  console.warn('[sync-app] dist/win-unpacked resources directory not present; skipped:', distDir);
}

console.log('Copying src to LocalAppData MeNotch...');
if (fs.existsSync(path.dirname(appDataDir))) {
  fs.cpSync(srcDir, appDataDir, { recursive: true, force: true });
  verifyDirSha256(srcDir, appDataDir, 'LocalAppData/Programs/MeNotch');
  syncedCount++;
} else {
  console.warn('[sync-app] LocalAppData MeNotch installation not present; skipped:', appDataDir);
}

if (syncedCount === 0) {
  throw new Error('[sync-app] No packaged MeNotch destination was found to synchronize.');
}

console.log(`Sync finished successfully (${syncedCount} destination(s) SHA-256 verified).`);

