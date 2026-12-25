const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');
const { rcedit } = require('rcedit');
const { buildGlass } = require('./build-glass');

function verifyDirSha256(srcRoot, dstRoot) {
  const walk = (root, cur = root, out = []) => {
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) walk(root, full, out);
      else if (ent.isFile()) out.push(path.relative(root, full));
    }
    return out;
  };
  const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  const files = walk(srcRoot);
  const bad = [];
  for (const rel of files) {
    const s = path.join(srcRoot, rel);
    const d = path.join(dstRoot, rel);
    if (!fs.existsSync(d) || sha(s) !== sha(d)) bad.push(rel);
  }
  if (bad.length > 0) {
    throw new Error(`[package-app] Source->dist SHA-256 verification failed (${bad.length} files): ${bad.slice(0, 6).join(', ')}`);
  }
  console.log(`[package-app] SHA-256 parity verified (${files.length} src files).`);
}

const rootDir = path.resolve(__dirname, '..');
const runtimeDir = path.join(rootDir, 'runtime');
const distDir = path.join(rootDir, 'dist', 'win-unpacked');
const appDir = path.join(distDir, 'resources', 'app');

async function packageApp() {
  if (!fs.existsSync(path.join(runtimeDir, 'electron.exe'))) {
    throw new Error('[package-app] Missing runtime/electron.exe. Run "npm run build" first.');
  }
  if (!fs.existsSync(path.join(rootDir, 'src', 'modules', 'menotch-core.exe'))) {
    throw new Error('[package-app] Missing src/modules/menotch-core.exe. Run "npm run build" first.');
  }
  console.log('[1/2] Staging MeNotch standalone distribution...');
  await buildGlass();

  // Terminate only MeNotch instances launched from THIS distDir (preserve unrelated Electron/MeNotch installs)
  try {
    const distPrefix = distDir.replace(/'/g, "''").toLowerCase();
    execSync(`powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.ToLower().StartsWith('${distPrefix}') } | ForEach-Object { $p = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue; if ($p) { [void]$p.CloseMainWindow() } }; Start-Sleep -Milliseconds 300; Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.ToLower().StartsWith('${distPrefix}') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"`, { stdio: 'ignore' });
  } catch {}

  if (fs.existsSync(distDir)) {
    try {
      fs.rmSync(distDir, { recursive: true, force: true });
    } catch (err) {
      console.warn('Could not clean old distDir completely:', err.message);
    }
  }
  fs.mkdirSync(distDir, { recursive: true });

  // Copy runtime files
  const runtimeItems = fs.readdirSync(runtimeDir);
  for (const item of runtimeItems) {
    const srcPath = path.join(runtimeDir, item);
    let destName = item;
    if (item === 'electron.exe') destName = 'MeNotch.exe';
    const destPath = path.join(distDir, destName);
    
    const stat = fs.statSync(srcPath);
    if (stat.isDirectory()) {
      try {
        fs.cpSync(srcPath, destPath, { recursive: true });
      } catch (cpErr) {
        if (!fs.existsSync(destPath)) throw cpErr;
      }
    } else {
      try {
        fs.copyFileSync(srcPath, destPath);
      } catch (copyErr) {
        if (!fs.existsSync(destPath)) throw copyErr;
      }
    }
  }

  // Remove default_app.asar from resources
  const defaultAppAsar = path.join(distDir, 'resources', 'default_app.asar');
  if (fs.existsSync(defaultAppAsar)) {
    fs.unlinkSync(defaultAppAsar);
  }

  // Ensure resources/app directory exists
  fs.mkdirSync(appDir, { recursive: true });

  // Copy package.json
  fs.copyFileSync(path.join(rootDir, 'package.json'), path.join(appDir, 'package.json'));

  // Copy src/
  const srcRoot = path.join(rootDir, 'src');
  const dstSrcRoot = path.join(appDir, 'src');
  fs.cpSync(srcRoot, dstSrcRoot, { recursive: true });
  verifyDirSha256(srcRoot, dstSrcRoot);

  // Copy node_modules/
  fs.cpSync(path.join(rootDir, 'node_modules'), path.join(appDir, 'node_modules'), { recursive: true });

  // Copy root icon.ico for installer & shortcuts
  const targetIcon = path.join(rootDir, 'src', 'assets', 'icon.ico');
  if (fs.existsSync(targetIcon)) {
    fs.copyFileSync(targetIcon, path.join(distDir, 'icon.ico'));
  }

  // Patch PE executable resources with authentic MeNotch icon & metadata
  const targetExe = path.join(distDir, 'MeNotch.exe');
  if (fs.existsSync(targetExe) && fs.existsSync(targetIcon)) {
    console.log('Embedding brand icon and metadata into MeNotch.exe...');
    try {
      await rcedit(targetExe, {
        icon: targetIcon,
        'version-string': {
          ProductName: 'MeNotch',
          FileDescription: 'MeNotch: Windows Dynamic Island & Companion',
          CompanyName: 'MeNotch Team',
          LegalCopyright: 'Copyright (C) 2026 MeNotch Team'
        }
      });
      console.log('Successfully stamped MeNotch.exe with brand icon!');
    } catch (e) {
      console.warn('rcedit warning:', e.message);
    }
  }

  console.log('[2/2] Staging complete! Binary ready at:', targetExe);
}

if (require.main === module) {
  packageApp().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = packageApp;

