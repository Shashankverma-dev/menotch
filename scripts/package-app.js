const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { rcedit } = require('rcedit');
const { buildGlass } = require('./build-glass');

const rootDir = path.resolve(__dirname, '..');
const runtimeDir = path.join(rootDir, 'runtime');
const distDir = path.join(rootDir, 'dist', 'win-unpacked');
const appDir = path.join(distDir, 'resources', 'app');

async function packageApp() {
  console.log('[1/2] Staging MeNotch standalone distribution...');
  await buildGlass();

  // Terminate any running instance to release file locks on MeNotch.exe
  try {
    execSync('taskkill /F /IM MeNotch.exe /IM electron.exe 2>nul || exit 0', { stdio: 'ignore', shell: true });
    execSync('powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like \'*media-session.ps1*\' -or $_.CommandLine -like \'*notification-watch.ps1*\' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" 2>nul || exit 0', { stdio: 'ignore', shell: true });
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
  fs.cpSync(path.join(rootDir, 'src'), path.join(appDir, 'src'), { recursive: true });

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

