const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const rootDir = path.resolve(__dirname, '..');
const entry = path.join(rootDir, 'src', 'renderer', 'glass-engine', 'index.tsx');
const outFile = path.join(rootDir, 'src', 'renderer', 'bundles', 'glass-runtime.js');
const cssSrc = path.join(rootDir, 'src', 'renderer', 'glass-engine', 'glass-host.css');
const cssOut = path.join(rootDir, 'src', 'renderer', 'bundles', 'glass-host.css');

async function buildGlass() {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: ['chrome126'],
    jsx: 'automatic',
    minify: true,
    sourcemap: false,
    outfile: outFile,
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });
  fs.copyFileSync(cssSrc, cssOut);
  console.log('[*] Built glass-runtime.js and glass-host.css');

  // Generate role-specific taskbar-shell.html (bar + mac-dock) without popup-only DOM (~897 lines smaller)
  const tbHtmlPath = path.join(rootDir, 'src', 'renderer', 'taskbar.html');
  const tbShellOut = path.join(rootDir, 'src', 'renderer', 'taskbar-shell.html');
  const tbHtml = fs.readFileSync(tbHtmlPath, 'utf8');
  const splitMarker = 'SYSTEM TRAY OVERFLOW FLYOUT';
  const markerIdx = tbHtml.indexOf(splitMarker);
  const scriptIdx = tbHtml.indexOf('<script src="bundles/glass-runtime.js"></script>');
  if (markerIdx > 0 && scriptIdx > markerIdx) {
    const commentStart = tbHtml.lastIndexOf('<!--', markerIdx);
    const headAndBar = tbHtml.slice(0, commentStart > 0 ? commentStart : markerIdx).trimEnd();
    const tail = tbHtml.slice(scriptIdx);
    fs.writeFileSync(tbShellOut, `${headAndBar}\n\n  ${tail}`, 'utf8');
    console.log(`[*] Built taskbar-shell.html (${headAndBar.split('\n').length + 4} lines vs ${tbHtml.split('\n').length} lines)`);
  }
}

if (require.main === module) {
  buildGlass().catch((err) => {
    console.error('[!] Failed to build glass runtime:', err);
    process.exit(1);
  });
}

module.exports = { buildGlass };
