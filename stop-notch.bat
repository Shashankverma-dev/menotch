@echo off
title Stop MeNotch
echo Stopping all MeNotch and Electron processes...
taskkill /F /IM MeNotch.exe 2>nul
taskkill /F /IM electron.exe 2>nul
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*media-session.ps1*' -or $_.CommandLine -like '*notification-watch.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" >nul 2>&1
echo All notch processes terminated.
ping 127.0.0.1 -n 2 >nul
