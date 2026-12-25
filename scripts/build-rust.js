'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const crateDir = path.join(rootDir, 'native', 'menotch-core');
const srcDir = path.join(crateDir, 'src');
const builtExe = path.join(crateDir, 'target', 'release', 'menotch-core.exe');
const destExe = path.join(rootDir, 'src', 'modules', 'menotch-core.exe');

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function getLatestMtimeMs(paths) {
  let latest = 0;
  for (const p of paths) {
    if (!fs.existsSync(p)) continue;
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      for (const ent of fs.readdirSync(p, { withFileTypes: true })) {
        const sub = path.join(p, ent.name);
        latest = Math.max(latest, getLatestMtimeMs([sub]));
      }
    } else {
      latest = Math.max(latest, st.mtimeMs);
    }
  }
  return latest;
}

function checkToolchain() {
  let rustInfo = '';
  try {
    execFileSync('cargo', ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    rustInfo = execFileSync('rustc', ['-vV'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    throw new Error(
      '[build-rust] Rust toolchain (cargo/rustc) not found on PATH.\n' +
      'Install Rust MSVC via https://rustup.rs/ and ensure the stable-x86_64-pc-windows-msvc toolchain is installed.'
    );
  }

  const hostMatch = rustInfo.match(/^host:\s*(.+)$/m);
  const host = hostMatch ? hostMatch[1].trim() : '';
  if (!host.includes('windows-msvc')) {
    console.warn(`[build-rust] Warning: active rustc host is "${host}"; MSVC toolchain (x86_64-pc-windows-msvc) is recommended.`);
  }

  // Verify Windows SDK presence (best-effort diagnostic before compiling)
  const sdkRoots = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Windows Kits', '10', 'Include'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Windows Kits', '10', 'Include')
  ];
  const hasSdk = sdkRoots.some((d) => fs.existsSync(d));
  if (!hasSdk) {
    throw new Error(
      '[build-rust] Windows 10/11 SDK not detected under "Windows Kits\\10\\Include".\n' +
      'Install Microsoft C++ Build Tools with the "Desktop development with C++" workload and a Windows 10/11 SDK.'
    );
  }
}

function buildRust() {
  const force = process.argv.includes('--force');
  const lockFile = path.join(crateDir, 'Cargo.lock');
  if (!fs.existsSync(lockFile)) {
    throw new Error(`[build-rust] Missing ${lockFile}. Cargo.lock is required for --locked reproducible builds.`);
  }

  const inputs = [
    path.join(crateDir, 'Cargo.toml'),
    lockFile,
    srcDir
  ];
  const latestInput = getLatestMtimeMs(inputs);

  if (!force && fs.existsSync(destExe) && fs.statSync(destExe).mtimeMs >= latestInput) {
    console.log(`[build-rust] Reusing up-to-date menotch-core.exe (${destExe})`);
    return;
  }

  checkToolchain();

  console.log('[build-rust] Building native/menotch-core (cargo build --release --locked)...');
  execFileSync('cargo', ['build', '--release', '--locked'], {
    cwd: crateDir,
    stdio: 'inherit'
  });

  if (!fs.existsSync(builtExe)) {
    throw new Error(`[build-rust] Expected Rust binary not found at ${builtExe}`);
  }

  fs.mkdirSync(path.dirname(destExe), { recursive: true });
  fs.copyFileSync(builtExe, destExe);

  const hSrc = sha256File(builtExe);
  const hDst = sha256File(destExe);
  if (hSrc !== hDst) {
    throw new Error(`[build-rust] SHA-256 mismatch after copying menotch-core.exe (${hSrc} !== ${hDst})`);
  }
  console.log(`[build-rust] Copied & verified menotch-core.exe (SHA-256: ${hDst.slice(0, 12)})`);
}

if (require.main === module) {
  try {
    buildRust();
  } catch (err) {
    console.error(err.message || err);
    process.exit(1);
  }
}

module.exports = { buildRust };
