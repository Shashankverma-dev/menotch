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
    minify: false,
    sourcemap: false,
    outfile: outFile,
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });
  fs.copyFileSync(cssSrc, cssOut);
  console.log('[*] Built glass-runtime.js and glass-host.css');
}

if (require.main === module) {
  buildGlass().catch((err) => {
    console.error('[!] Failed to build glass runtime:', err);
    process.exit(1);
  });
}

module.exports = { buildGlass };
