#!/usr/bin/env node
// Puts a new installer on download.twocode.nl/TwoCode-Setup.exe (Cloudflare R2) through api.twocode.nl, in parts of 20 MB:
// the installer is about 150 MB, and a single upload (wrangler r2 object put) failed. Every part is signed with your update
// key (%USERPROFILE%\.twocode\update-signing-key.pem) and checked by the server (website/cloud: setup-begin/-part/-end).
//
//   node tools/setup-r2.cjs                     dist/TwoCode-Setup-<version of package.json>.exe
//   node tools/setup-r2.cjs <file.exe>
//
// The site links to it with ?v=<newest version> (plugin 7.2.4), so Cloudflare's cache hands out the new one at once.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const repo = path.resolve(__dirname, '..');
const CLOUD = process.env.TWOCODE_CLOUD || 'https://api.twocode.nl/v1';
const PART = 20 * 1024 * 1024;
const keyFile = process.env.TWOCODE_UPDATE_KEY || path.join(os.homedir(), '.twocode', 'update-signing-key.pem');
const version = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).version;
const file = process.argv[2] || path.join(repo, 'dist', `TwoCode-Setup-${version}.exe`);
if (!fs.existsSync(keyFile)) { console.error('No update key at ' + keyFile); process.exit(1); }
if (!fs.existsSync(file)) { console.error('No installer at ' + file + ' (node tools/make-full.cjs, then node tools/make-setup.cjs <zip>)'); process.exit(1); }
const privateKey = crypto.createPrivateKey(fs.readFileSync(keyFile));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const sign = fields => { const payload = JSON.stringify({ ...fields, time: Math.floor(Date.now() / 1000) }); return { payload, sig: crypto.sign(null, Buffer.from(payload, 'utf8'), privateKey).toString('base64') }; };
const admin = async fields => {
  const res = await fetch(CLOUD + '/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sign(fields)) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error(j.error || 'api.twocode.nl answered ' + res.status);
  return j;
};

(async () => {
  const buf = fs.readFileSync(file), parts = Math.ceil(buf.length / PART);
  console.log(`${path.basename(file)}: ${(buf.length / 1048576).toFixed(1)} MB in ${parts} parts → download.twocode.nl/TwoCode-Setup.exe`);
  const { uploadId } = await admin({ action: 'setup-begin' });
  const done = [];
  for (let n = 1; n <= parts; n++) {
    const data = buf.subarray((n - 1) * PART, n * PART);
    for (let tries = 1; ; tries++) {
      try {
        const s = sign({ action: 'setup-part', uploadId, part: n, sha256: sha(data) });
        const res = await fetch(CLOUD + '/setup-part', { method: 'PUT', headers: { 'X-TwoCode-Payload': s.payload, 'X-TwoCode-Sig': s.sig, 'Content-Type': 'application/octet-stream' }, body: data });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j.ok) throw new Error(j.error || 'answered ' + res.status);
        done.push({ partNumber: j.partNumber, etag: j.etag }); break;
      } catch (e) { if (tries >= 3) throw new Error('part ' + n + ': ' + e.message); await new Promise(r => setTimeout(r, 2000 * tries)); }
    }
    console.log(`  ${n}/${parts}`);
  }
  const r = await admin({ action: 'setup-end', uploadId, parts: done, version: path.basename(file) });
  console.log(`Done: download.twocode.nl/TwoCode-Setup.exe is ${(r.size / 1048576).toFixed(1)} MB (${r.size === buf.length ? 'complete' : 'SIZE DIFFERS: ' + r.size + ' vs ' + buf.length}).`);
})().catch(e => { console.error('Not uploaded: ' + e.message); process.exit(1); });
