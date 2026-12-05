#!/usr/bin/env node
// Publishes the current version by itself: no login, no Plesk, no uploading by hand. First on api.twocode.nl
// (Cloudflare, website/cloud: every app from beta 48 asks there), then on twocode.nl (for beta 47 and older).
//
//   node tools/publish.cjs "What is new, in English"                              the app update only (about 1 MB)
//   node tools/publish.cjs "What is new" --setup dist/TwoCode-Setup-<v>.exe        also a new installer for new people
//
// The installer is only needed when TwoCode.exe (Electron) changes: an older installer gets the newest app files on
// its first start anyway. dist/TwoCode-app-<version>.zip + .json are made first when they are missing
// (tools/make-update.cjs). Every request is signed with your update key (%USERPROFILE%\.twocode\update-signing-key.pem);
// twocode.nl only takes what that key signed (includes/updates.php in the site plugin, 6.2.0 or newer).
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const repo = path.resolve(__dirname, '..');
const SITE = process.env.TWOCODE_SITE || 'https://twocode.nl';
const CLOUD = process.env.TWOCODE_CLOUD || 'https://api.twocode.nl/v1';
const CHUNK = 2 * 1024 * 1024; // the same size as TCA_PUBLISH_CHUNK on the site
const keyFile = process.env.TWOCODE_UPDATE_KEY || path.join(os.homedir(), '.twocode', 'update-signing-key.pem');

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const notes = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--setup') || '';
const setup = flag('--setup');

if (!fs.existsSync(keyFile)) { console.error('No update key at ' + keyFile); process.exit(1); }
const privateKey = crypto.createPrivateKey(fs.readFileSync(keyFile));
const version = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).version;
const dist = n => path.join(repo, 'dist', n);
if (!fs.existsSync(dist(`TwoCode-app-${version}.zip`)) || !fs.existsSync(dist(`TwoCode-app-${version}.json`))) require('./make-update.cjs').make();
if (!notes) { console.error('Say what is new: node tools/publish.cjs "What is new"'); process.exit(1); }
// beta 45 went out with the whole command as its news (2026-10-31)
if (/^!|publish\.cjs/.test(notes)) { console.error('The news is the command itself. Only put the text between the quotes: node tools/publish.cjs "What is new"'); process.exit(1); }

const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
/** A request body: the JSON payload as a string, and the Ed25519 signature over exactly those bytes. */
const signed = (fields, extra) => {
  const payload = JSON.stringify({ ...fields, version, time: Math.floor(Date.now() / 1000) });
  return JSON.stringify({ payload, sig: crypto.sign(null, Buffer.from(payload, 'utf8'), privateKey).toString('base64'), ...extra });
};
let dumped = 0;
async function post(route, body, tries = 3, base = SITE + '/wp-json/twocode/v1') {
  // tests: TWOCODE_PUBLISH_DUMP=<folder> writes the requests there instead of sending them
  if (process.env.TWOCODE_PUBLISH_DUMP) {
    fs.mkdirSync(process.env.TWOCODE_PUBLISH_DUMP, { recursive: true });
    fs.writeFileSync(path.join(process.env.TWOCODE_PUBLISH_DUMP, String(++dumped).padStart(4, '0') + '-' + route + '.json'), body);
    const p = JSON.parse(JSON.parse(body).payload);
    return { ok: true, version, download: '(test)', url: p.part === p.parts - 1 ? `${SITE}/wp-content/uploads/twocode-updates/${version}/${p.name}` : undefined };
  }
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(`${base}/${route}`, { method: 'POST', body, headers: { 'Content-Type': 'application/json', 'User-Agent': 'TwoCode-publish/' + version } });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || j.ok === false) throw Object.assign(new Error(j.message || j.error || new URL(base).host + ' answered ' + res.status), { status: res.status });
      return j;
    } catch (e) {
      if (i >= tries || (e.status >= 400 && e.status < 500)) throw e; // a refusal does not get better by trying again
      await new Promise(r => setTimeout(r, 2000 * i));
    }
  }
}

(async () => {
  let download = '';
  if (setup) {
    const buf = fs.readFileSync(setup), name = path.basename(setup), parts = Math.ceil(buf.length / CHUNK), whole = sha(buf);
    if (!name.includes(version)) throw new Error(name + ' is not version ' + version);
    console.log(`sending ${name} (${(buf.length / 1048576).toFixed(1)} MB, ${parts} parts)`);
    for (let part = 0; part < parts; part++) {
      const data = buf.subarray(part * CHUNK, (part + 1) * CHUNK);
      const j = await post('app-publish-file', signed({ name, part, parts, partSha256: sha(data), sha256: whole }, { data: data.toString('base64') }));
      if (part % 10 === 9 || part === parts - 1) console.log(`  ${part + 1}/${parts}`);
      if (j.url) download = j.url;
    }
  }
  const info = JSON.parse(fs.readFileSync(dist(`TwoCode-app-${version}.json`), 'utf8'));
  const zip = fs.readFileSync(dist(`TwoCode-app-${version}.zip`));
  if (info.version !== version || sha(zip) !== info.sha256) throw new Error('dist/ does not belong to version ' + version + ': run tools/make-update.cjs again');
  const fields = { size: info.size, sha256: info.sha256, signature: info.signature, electron: info.electron || '', notes };
  // 1. api.twocode.nl: the version and its zip (into download.twocode.nl/app/, with latest.json), in one signed request
  let cloud = false;
  try {
    const j = await post('admin', signed({ action: 'release', ...fields, zip: zip.toString('base64') }), 3, CLOUD);
    cloud = true; console.log(`TwoCode ${j.version} is live on api.twocode.nl (beta 48 and newer get it within a few hours).`);
  } catch (e) { console.error('Not on api.twocode.nl: ' + e.message); }
  // 2. twocode.nl: for the apps that still ask there (beta 47 and older)
  try {
    const j = await post('app-publish', signed({ ...fields, download }, { zip: zip.toString('base64') }));
    console.log(`Also on twocode.nl (for older apps). twocode.nl/download → ${j.download}`);
  } catch (e) {
    if (!cloud) throw e;
    console.error('Not on twocode.nl (older apps then get it from download.twocode.nl): ' + e.message);
  }
  // without api.twocode.nl: straight into the bucket, the way round older apps use (tools/r2.cjs)
  if (!cloud && !process.env.TWOCODE_PUBLISH_DUMP) await require('./r2.cjs').publish(version, info, zip, notes).catch(e => console.error('Not on Cloudflare: ' + e.message));
})().catch(e => { console.error('Not published: ' + e.message); process.exit(1); });
