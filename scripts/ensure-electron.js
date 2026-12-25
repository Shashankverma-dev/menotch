'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(rootDir, 'electron-runtime.json');
const cacheDir = path.join(rootDir, '.electron-cache');
const runtimeDir = path.join(rootDir, 'runtime');

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function downloadFile(url, destPath, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    if (redirectsLeft < 0) return reject(new Error('Too many redirects downloading Electron runtime'));
    const req = https.get(url, { headers: { 'User-Agent': 'MeNotch-Build/1.0' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, url).toString();
        return downloadFile(nextUrl, destPath, redirectsLeft - 1).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} downloading ${url}`));
      }
      const total = Number(res.headers['content-length'] || 0);
      let received = 0;
      let lastPct = -1;
      const out = fs.createWriteStream(destPath);
      res.on('data', (chunk) => {
        received += chunk.length;
        if (total > 0) {
          const pct = Math.floor((received / total) * 10) * 10;
          if (pct !== lastPct && pct % 20 === 0) {
            lastPct = pct;
            process.stdout.write(`[ensure-electron] Downloading ${pct}% (${(received / 1048576).toFixed(1)}/${(total / 1048576).toFixed(1)} MB)\n`);
          }
        }
      });
      res.pipe(out);
      out.on('finish', () => out.close(() => resolve()));
      out.on('error', (err) => {
        try { fs.unlinkSync(destPath); } catch {}
        reject(err);
      });
    });
    req.on('error', (err) => {
      try { fs.unlinkSync(destPath); } catch {}
      reject(err);
    });
  });
}

function readRuntimeVersion() {
  const versionFile = path.join(runtimeDir, 'version');
  if (!fs.existsSync(versionFile)) return null;
  return fs.readFileSync(versionFile, 'utf8').trim().replace(/^v/, '');
}

async function ensureElectron() {
  const force = process.argv.includes('--force');
  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const expectedVer = String(cfg.version).trim().replace(/^v/, '');
  const expectedSha = String(cfg.sha256).trim().toLowerCase();
  const runtimeExe = path.join(runtimeDir, 'electron.exe');

  if (!force && fs.existsSync(runtimeExe) && readRuntimeVersion() === expectedVer) {
    console.log(`[ensure-electron] Reusing verified runtime Electron v${expectedVer} (${runtimeDir})`);
    return;
  }

  fs.mkdirSync(cacheDir, { recursive: true });
  const zipPath = path.join(cacheDir, cfg.filename);

  let validCache = false;
  if (fs.existsSync(zipPath)) {
    const actual = await sha256File(zipPath);
    if (actual === expectedSha) {
      validCache = true;
      console.log(`[ensure-electron] Reusing cached archive ${cfg.filename} (SHA-256 verified).`);
    } else {
      console.warn(`[ensure-electron] Cached archive checksum mismatch; re-downloading ${cfg.filename}...`);
      try { fs.unlinkSync(zipPath); } catch {}
    }
  }

  if (!validCache) {
    const tmpPath = `${zipPath}.tmp`;
    try { fs.unlinkSync(tmpPath); } catch {}
    console.log(`[ensure-electron] Fetching Electron v${expectedVer} from ${cfg.url}`);
    await downloadFile(cfg.url, tmpPath);
    const actual = await sha256File(tmpPath);
    if (actual !== expectedSha) {
      try { fs.unlinkSync(tmpPath); } catch {}
      throw new Error(`[ensure-electron] SHA-256 verification FAILED! Expected ${expectedSha}, got ${actual}`);
    }
    fs.renameSync(tmpPath, zipPath);
    console.log(`[ensure-electron] Verified SHA-256: ${actual}`);
  }

  console.log(`[ensure-electron] Extracting ${cfg.filename} -> runtime/`);
  if (fs.existsSync(runtimeDir)) {
    fs.rmSync(runtimeDir, { recursive: true, force: true });
  }
  fs.mkdirSync(runtimeDir, { recursive: true });

  // Prefer built-in Windows tar.exe (much faster than Expand-Archive); fallback to PowerShell.
  try {
    execFileSync('tar.exe', ['-xf', zipPath, '-C', runtimeDir], { stdio: 'inherit' });
  } catch {
    execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${runtimeDir.replace(/'/g, "''")}' -Force`],
      { stdio: 'inherit' }
    );
  }

  const installedVer = readRuntimeVersion();
  if (!fs.existsSync(runtimeExe) || installedVer !== expectedVer) {
    throw new Error(`[ensure-electron] Extraction verification failed (exe=${fs.existsSync(runtimeExe)}, version=${installedVer}, expected=${expectedVer})`);
  }
  console.log(`[ensure-electron] Ready: Electron v${installedVer} at ${runtimeExe}`);
}

if (require.main === module) {
  ensureElectron().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}

module.exports = { ensureElectron };
