const { spawn, execFileSync } = require('child_process');
const t0 = Date.now();
const ps = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'u:/notch/src/modules/media-session.ps1', '-ParentPid', String(process.pid)], { stdio: ['pipe', 'pipe', 'pipe'] });
ps.stderr.on('data', d => console.log('[PS_ERR]', d.toString()));
let sent = false;
ps.stdout.on('data', d => {
  const s = d.toString();
  for (const line of s.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.includes('helper_ready') && !sent) {
      sent = true;
      console.log('helper_ready at ms=', Date.now() - t0);
      ps.stdin.write('taskbar_hide 1\nworkarea_set_all 0 0 1920 1016\n');
      setTimeout(() => {
        console.log('PROBE_1:', execFileSync('node', ['u:/notch/scratch/probe_taskbar.js'], { encoding: 'utf8' }).replace(/\r?\n/g, ' | '));
        ps.stdin.write('quit\n');
        ps.stdin.end();
      }, 600);
    }
  }
});
ps.on('exit', c => {
  console.log('PS_EXIT', c, 'ms=', Date.now() - t0);
  console.log('PROBE_2:', execFileSync('node', ['u:/notch/scratch/probe_taskbar.js'], { encoding: 'utf8' }).replace(/\r?\n/g, ' | '));
  process.exit(0);
});
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 15000);
