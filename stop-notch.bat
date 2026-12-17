@echo off
title Stop MeNotch
echo Stopping MeNotch and its native helpers (preserving unrelated Electron apps)...
set "MENOTCH_ROOT=%~dp0"
powershell -NoProfile -Command "$root = ($env:MENOTCH_ROOT -replace '\\$',''); $targets = { $_.ProcessId -ne $PID -and $_.CommandLine -notlike '*Get-CimInstance*' -and ( ($_.Name -ieq 'MeNotch.exe') -or ($_.Name -ieq 'electron.exe' -and $_.CommandLine -and $_.CommandLine.IndexOf($root, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) -or ($_.CommandLine -like '*media-session.ps1*') -or ($_.CommandLine -like '*fast-shell-worker.ps1*') -or ($_.CommandLine -like '*notification-watch.ps1*') ) }; Get-CimInstance Win32_Process | Where-Object $targets | ForEach-Object { $p = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue; if ($p) { [void]$p.CloseMainWindow() } }; Start-Sleep -Milliseconds 500; Get-CimInstance Win32_Process | Where-Object $targets | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1
echo All MeNotch processes terminated cleanly.
ping 127.0.0.1 -n 2 >nul
