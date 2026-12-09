const fs = require('fs');
const { execFileSync } = require('child_process');
const s = fs.readFileSync('u:/notch/src/modules/media-session.ps1', 'utf8');
const m = s.match(/Add-Type -ReferencedAssemblies 'System\.Drawing' -TypeDefinition @'\r?\n([\s\S]*?)\r?\n'@/);
if (!m) { console.log('NO MATCH'); process.exit(1); }
let injected = m[1].replace(
  'if (SystemParametersInfo(0x002F, 0, ref target, 0)) {\n              changedAny = true;\n            }',
  'bool spiOk = SystemParametersInfo(0x002F, 0, ref target, 0); MONITORINFOEX mChk = new MONITORINFOEX(); mChk.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX)); GetMonitorInfo(MonitorFromRect(ref target, 2), ref mChk); Console.WriteLine("SPI_CALL=" + spiOk + " err=" + Marshal.GetLastWin32Error() + " workB_imm=" + mChk.rcWork.B); if (spiOk) changedAny = true;'
);
const ps = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies 'System.Drawing' -TypeDefinition @'
${injected}
'@
[TwoCode.Front]::SetNativeTaskbarSuppression($true, $true)
Start-Sleep -Milliseconds 100
[TwoCode.Front]::StoreOriginalWorkArea()
[int[]]$arr = @(0,0,1920,1016)
Write-Output ('RES=' + [TwoCode.Front]::SetDesktopWorkAreas($arr))
Start-Sleep -Milliseconds 150
`;
fs.writeFileSync('u:/notch/scratch/tmp_cs.ps1', ps, 'utf8');
try {
  const out = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'u:/notch/scratch/tmp_cs.ps1'], { stdio: 'pipe', encoding: 'utf8' });
  console.log('OUT:', out);
  console.log('PROBE:', execFileSync('node', ['u:/notch/scratch/probe_taskbar.js'], { encoding: 'utf8' }));
} catch (e) {
  console.log('STDERR:', e.stderr);
} finally {
  execFileSync('node', ['u:/notch/scratch/probe_restore_now.js'], { stdio: 'ignore' });
}
