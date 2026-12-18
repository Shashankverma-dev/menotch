const { execSync, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const rootDir = path.resolve(__dirname, '..');
const isccCandidates = [
  path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Inno Setup 6', 'ISCC.exe'),
  'C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe',
  'C:\\Program Files\\Inno Setup 6\\ISCC.exe'
];

let isccPath = isccCandidates.find(p => fs.existsSync(p));
if (!isccPath) {
  try {
    const whereOut = execSync('where.exe iscc', { encoding: 'utf8' }).trim();
    if (whereOut) isccPath = whereOut.split('\n')[0].trim();
  } catch {}
}

async function buildInstaller() {
  if (!isccPath) {
    console.error('[Error] Inno Setup compiler (ISCC.exe) not found on system.');
    process.exit(1);
  }

  console.log('[Step 1/3] Packaging application runtime & resources...');
  const packageApp = require('./package-app.js');
  await packageApp();

  console.log('[Step 2/3] Compiling standalone Windows installer with Inno Setup...');
  const issFile = path.join(__dirname, 'installer.iss');
  const installerDir = path.join(rootDir, 'dist', 'installer');
  if (!fs.existsSync(installerDir)) fs.mkdirSync(installerDir, { recursive: true });
  try {
    execFileSync(isccPath, [issFile], { stdio: 'inherit' });
  } catch (err) {
    console.error('[Error] Inno Setup compilation failed:', err.message);
    process.exit(1);
  }

  const installerPath = path.join(rootDir, 'dist', 'installer', 'MeNotch-Setup.exe');
  if (!fs.existsSync(installerPath)) {
    console.error('[Error] Expected installer file was not found at:', installerPath);
    process.exit(1);
  }

  const stats = fs.statSync(installerPath);
  const sizeMb = (stats.size / (1024 * 1024)).toFixed(2);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(installerPath)).digest('hex');

  console.log('[Step 3/3] Build completed successfully!');
  console.log('====================================================');
  console.log(' Installer: ' + installerPath);
  console.log(' Size:      ' + sizeMb + ' MB (' + stats.size.toLocaleString() + ' bytes)');
  console.log(' SHA256:    ' + hash);
  console.log('====================================================');
}

buildInstaller().catch(err => {
  console.error(err);
  process.exit(1);
});

