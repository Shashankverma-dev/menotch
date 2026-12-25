'use strict';

const { ensureElectron } = require('./ensure-electron');
const { buildRust } = require('./build-rust');
const { buildGlass } = require('./build-glass');

async function buildAll() {
  console.log('=== [1/3] Electron Runtime ===');
  await ensureElectron();

  console.log('=== [2/3] Native Rust Core ===');
  buildRust();

  console.log('=== [3/3] Glass Runtime & Renderer Bundles ===');
  await buildGlass();

  console.log('=== Build complete ===');
}

if (require.main === module) {
  buildAll().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}

module.exports = { buildAll };
