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

function pruneExtraEntries(srcRoot, dstRoot) {
  if (!fs.existsSync(dstRoot)) return 0;
  let removed = 0;
  for (const ent of fs.readdirSync(dstRoot, { withFileTypes: true })) {
    const sPath = path.join(srcRoot, ent.name);
    const dPath = path.join(dstRoot, ent.name);
    if (!fs.existsSync(sPath)) {
      fs.rmSync(dPath, { recursive: true, force: true });
      removed++;
      continue;
    }
    if (ent.isDirectory()) {
      removed += pruneExtraEntries(sPath, dPath);
      if (fs.readdirSync(dPath).length === 0) {
        fs.rmdirSync(dPath);
      }
    }
  }
  return removed;
}

function verifyDirSha256(srcRoot, dstRoot, label) {
  const srcFiles = collectRelFiles(srcRoot);
  const srcSet = new Set(srcFiles.map((f) => f.toLowerCase()));
  const dstFiles = collectRelFiles(dstRoot);
  const mismatches = [];
  for (const rel of srcFiles) {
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
  for (const rel of dstFiles) {
    if (!srcSet.has(rel.toLowerCase())) {
      mismatches.push(`orphan:${rel}`);
    }
  }
  if (mismatches.length > 0) {
    throw new Error(`[sync-app] SHA-256 verification failed for ${label}: ${mismatches.slice(0, 8).join(', ')}`);
  }
  console.log(`[sync-app] SHA-256 bidirectional parity verified (${srcFiles.length} files) for ${label}`);
}

execFileSync(process.execPath, [path.join(__dirname, 'scripts', 'build-glass.js')], { stdio: 'inherit' });

const srcDir = path.join(__dirname, 'src');
const pkgSrc = path.join(__dirname, 'package.json');
const distDir = path.join(__dirname, 'dist', 'win-unpacked', 'resources', 'app', 'src');
const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Local');
const appDataDir = path.join(localAppData, 'Programs', 'MeNotch', 'resources', 'app', 'src');

const requiredModules = [
  'modules/menotch-core.exe',
  'modules/media-session.ps1',
  'modules/fast-shell-worker.ps1',
  'modules/lnk-parser.js'
];
for (const rel of requiredModules) {
  if (!fs.existsSync(path.join(srcDir, rel))) {
    throw new Error(`[sync-app] Missing required native module in src: ${rel}`);
  }
}

function syncTarget(dstSrcDir, label, requireExe = false) {
  const appRoot = path.dirname(dstSrcDir);
  if (!fs.existsSync(appRoot)) {
    console.warn(`[sync-app] ${label} resources directory not present; skipped:`, dstSrcDir);
    return false;
  }
  if (requireExe) {
    const installRoot = path.resolve(appRoot, '..', '..');
    const exePath = path.join(installRoot, 'MeNotch.exe');
    if (!fs.existsSync(exePath)) {
      console.warn(`[sync-app] ${label} incomplete installation (missing MeNotch.exe at ${exePath}); skipped.`);
      return false;
    }
  }
  const pruned = pruneExtraEntries(srcDir, dstSrcDir);
  if (pruned > 0) {
    console.log(`[sync-app] Pruned ${pruned} stale entry/entries from ${label}`);
  }
  fs.cpSync(srcDir, dstSrcDir, { recursive: true, force: true });
  verifyDirSha256(srcDir, dstSrcDir, label);

  const pkgDst = path.join(appRoot, 'package.json');
  fs.copyFileSync(pkgSrc, pkgDst);
  if (sha256File(pkgSrc) !== sha256File(pkgDst)) {
    throw new Error(`[sync-app] package.json hash mismatch for ${label}`);
  }
  console.log(`[sync-app] package.json parity verified for ${label}`);
  return true;
}

let syncedCount = 0;
console.log('Syncing src and package.json to dist win-unpacked...');
if (syncTarget(distDir, 'dist/win-unpacked')) syncedCount++;

console.log('Syncing src and package.json to LocalAppData MeNotch...');
if (syncTarget(appDataDir, 'LocalAppData/Programs/MeNotch', true)) syncedCount++;

if (syncedCount === 0) {
  throw new Error('[sync-app] No packaged MeNotch destination was found to synchronize.');
}

console.log(`Sync finished successfully (${syncedCount} destination(s) SHA-256 verified).`);

