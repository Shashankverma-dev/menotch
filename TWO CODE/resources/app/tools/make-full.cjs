#!/usr/bin/env node
// Makes the full download dist/TwoCode-Windows-<version>.zip: Electron (as TwoCode.exe) with the app in resources\app,
// the same app files as an update (tools/make-update.cjs). tools/make-setup.cjs turns it into TwoCode-Setup-<version>.exe.
//
//   node tools/make-full.cjs
//
// Uses Windows' own tar.exe to write the zip (fast, nothing to install; not Git's tar, which reads C: as a host name).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const core = require('../auto-update-core.cjs');

const repo = path.resolve(__dirname, '..');
const version = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).version;
const dist = path.join(repo, 'dist'), stage = path.join(dist, 'full-stage'), top = path.join(stage, 'TwoCode');
fs.rmSync(stage, { recursive: true, force: true });
// Electron itself, renamed, without its demo app
fs.cpSync(path.join(repo, 'node_modules', 'electron', 'dist'), top, { recursive: true });
fs.renameSync(path.join(top, 'electron.exe'), path.join(top, 'TwoCode.exe'));
fs.rmSync(path.join(top, 'resources', 'default_app.asar'), { force: true });
// the app
const list = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: repo, encoding: 'utf8' }).split('\n');
const files = core.appFileList(repo, list);
for (const f of files) { const to = path.join(top, 'resources', 'app', f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(repo, f), to); }
const zip = path.join(dist, 'TwoCode-Windows-' + version + '.zip');
fs.rmSync(zip, { force: true });
execFileSync(path.join(process.env.WINDIR || 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-c', '-f', zip, '-C', stage, 'TwoCode'], { stdio: 'inherit' });
fs.rmSync(stage, { recursive: true, force: true });
console.log(path.relative(repo, zip) + '  (' + files.length + ' app files, ' + (fs.statSync(zip).size / 1048576).toFixed(1) + ' MB)');
