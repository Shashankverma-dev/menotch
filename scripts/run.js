const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const rootDir = path.resolve(__dirname, '..');
const distExe = path.join(rootDir, 'dist', 'win-unpacked', 'MeNotch.exe');
const runtimeExe = path.join(rootDir, 'runtime', 'electron.exe');

const targetExe = fs.existsSync(distExe) ? distExe : (fs.existsSync(runtimeExe) ? runtimeExe : 'electron');
const targetCwd = fs.existsSync(distExe) ? path.dirname(distExe) : rootDir;
const baseArgs = fs.existsSync(distExe) ? [] : ['.'];
const targetArgs = [...baseArgs, ...process.argv.slice(2)];

// Automatically sync src/ changes to dist unpacked bundle before running
const distAppDir = path.join(rootDir, 'dist', 'win-unpacked', 'resources', 'app');
if (fs.existsSync(distAppDir)) {
  try {
    const srcDir = path.join(rootDir, 'src');
    const targetSrcDir = path.join(distAppDir, 'src');
    if (fs.existsSync(srcDir)) {
      fs.cpSync(srcDir, targetSrcDir, { recursive: true, force: true });
      console.log('[*] Synced src/ to dist/win-unpacked/resources/app/src/');
    }
  } catch (err) {
    console.warn('[!] Failed to auto-sync src to dist:', err.message);
  }
}

// Clean up any stale instances or orphan PowerShell daemons before launch
try {
  const { execSync } = require('child_process');
  execSync('taskkill /F /IM MeNotch.exe 2>nul', { stdio: 'ignore' });
} catch (_) {}

// Sanitize environment: force remove any node subshell overrides
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
delete env.ELECTRON_NO_ASAR;

console.log('[*] Spawning MeNotch from:', targetExe);
const child = spawn(targetExe, targetArgs, {
  cwd: targetCwd,
  env,
  stdio: 'inherit'
});

child.on('exit', (code, sig) => {
  console.log('[*] MeNotch exited with code:', code, 'signal:', sig);
  process.exit(code || 0);
});
