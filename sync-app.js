const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

execFileSync(process.execPath, [path.join(__dirname, 'scripts', 'build-glass.js')], { stdio: 'inherit' });

const srcDir = path.join(__dirname, 'src');
const distDir = path.join(__dirname, 'dist', 'win-unpacked', 'resources', 'app', 'src');
const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Local');
const appDataDir = path.join(localAppData, 'Programs', 'MeNotch', 'resources', 'app', 'src');

console.log('Copying src to dist win-unpacked...');
if (fs.existsSync(path.dirname(distDir))) {
  fs.cpSync(srcDir, distDir, { recursive: true, force: true });
  console.log('Dist sync complete!');
}

console.log('Copying src to LocalAppData MeNotch...');
if (fs.existsSync(path.dirname(appDataDir))) {
  fs.cpSync(srcDir, appDataDir, { recursive: true, force: true });
  console.log('LocalAppData sync complete!');
}

console.log('Sync finished successfully.');

