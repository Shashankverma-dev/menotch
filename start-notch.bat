@echo off
setlocal enabledelayedexpansion
title MeNotch Launcher

echo ========================================================
echo   MeNotch - Sync ^& Launch Environment
echo ========================================================

cd /d "%~dp0"

:: 1. Force clear Electron/ASAR subshell overrides
set "ELECTRON_RUN_AS_NODE="
set "ELECTRON_NO_ASAR="

:: 2. Terminate only previous MeNotch instances cleanly (never kill unrelated electron.exe IDEs/apps)
echo [*] Terminating previous MeNotch instances...
set "MENOTCH_ROOT=%~dp0"
powershell -NoProfile -Command "$root = ($env:MENOTCH_ROOT -replace '\\$',''); Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -notlike '*Get-CimInstance*' -and ( ($_.Name -ieq 'MeNotch.exe') -or ($_.Name -ieq 'electron.exe' -and $_.CommandLine -and $_.CommandLine.IndexOf($root, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) -or ($_.CommandLine -like '*media-session.ps1*') -or ($_.CommandLine -like '*fast-shell-worker.ps1*') -or ($_.CommandLine -like '*notification-watch.ps1*') ) } | ForEach-Object { $p = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue; if ($p) { [void]$p.CloseMainWindow() } }; Start-Sleep -Milliseconds 350; Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -notlike '*Get-CimInstance*' -and ( ($_.Name -ieq 'MeNotch.exe') -or ($_.Name -ieq 'electron.exe' -and $_.CommandLine -and $_.CommandLine.IndexOf($root, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) -or ($_.CommandLine -like '*media-session.ps1*') -or ($_.CommandLine -like '*fast-shell-worker.ps1*') -or ($_.CommandLine -like '*notification-watch.ps1*') ) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1

:: 3. Build React glass bundle & sync src/ into installed/dist bundles if present
echo [*] Building ^& syncing latest source files...
node "%~dp0sync-app.js"
if errorlevel 1 (
    echo [!] sync-app.js failed with exit code %errorlevel%.
    exit /b %errorlevel%
)

:: 4. Launch MeNotch cleanly (attached with --dev, otherwise detached)
echo [*] Launching MeNotch...
echo --------------------------------------------------------
if /I "%~1"=="--dev" (
    shift
    if exist "%~dp0runtime\electron.exe" (
        "%~dp0runtime\electron.exe" . %1 %2 %3 %4 %5
        exit /b %errorlevel%
    )
    node "%~dp0scripts\run.js" %*
    exit /b %errorlevel%
)

set "EXE_PATH="
set "EXE_ARGS="
set "EXE_WORKDIR=%~dp0"

if exist "%~dp0dist\win-unpacked\MeNotch.exe" (
    set "EXE_PATH=%~dp0dist\win-unpacked\MeNotch.exe"
    set "EXE_WORKDIR=%~dp0dist\win-unpacked"
) else if exist "%LOCALAPPDATA%\Programs\MeNotch\MeNotch.exe" (
    set "EXE_PATH=%LOCALAPPDATA%\Programs\MeNotch\MeNotch.exe"
    set "EXE_WORKDIR=%LOCALAPPDATA%\Programs\MeNotch"
) else if exist "%~dp0runtime\electron.exe" (
    set "EXE_PATH=%~dp0runtime\electron.exe"
    set "EXE_ARGS=."
    set "EXE_WORKDIR=%~dp0"
)

if defined EXE_PATH (
    powershell -NoProfile -Command "Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue; Remove-Item Env:ELECTRON_NO_ASAR -ErrorAction SilentlyContinue; $argList = @(); if ($env:EXE_ARGS) { $argList += $env:EXE_ARGS }; $extra = '%*'.Trim(); if ($extra) { $argList += ($extra -split '\s+') }; if ($argList.Count -gt 0) { Start-Process -FilePath $env:EXE_PATH -ArgumentList $argList -WorkingDirectory $env:EXE_WORKDIR } else { Start-Process -FilePath $env:EXE_PATH -WorkingDirectory $env:EXE_WORKDIR }"
    if errorlevel 1 (
        echo [!] Failed to start MeNotch from "%EXE_PATH%".
        exit /b 1
    )
    echo [OK] MeNotch launched cleanly from "%EXE_PATH%".
    exit /b 0
)

echo [!] No MeNotch.exe or runtime\electron.exe found.
exit /b 1
