; Inno Setup Script for MeNotch: Unified Windows Dynamic Island & Companion
; Produces a single-file, zero-dependency Setup.exe installer for Windows 10 & 11

#define MyAppName "MeNotch"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "MeNotch Team"
#define MyAppURL "https://github.com/menotch"
#define MyAppExeName "MeNotch.exe"
#define MyAppAssocName MyAppName + " File"
#define MyAppAssocExt ".menotch"
#define MyAppAssocKey StringChange(MyAppAssocName, " ", "") + MyAppAssocExt

[Setup]
AppId={{E65C4F2B-9831-4A59-86DB-C7EFEA65D822}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={localappdata}\Programs\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir=..\dist\installer
OutputBaseFilename=MeNotch-Setup
SetupIconFile=..\src\assets\icon.ico
WizardSmallImageFile=..\src\assets\brand\wizard-small.bmp
WizardImageFile=..\src\assets\brand\wizard-large.bmp
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
ArchitecturesInstallIn64BitMode=x64
CloseApplications=yes
RestartApplications=no
UninstallDisplayIcon={app}\icon.ico

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "locationperm"; Description: "Allow device location access for accurate real-time weather & local forecasts (Recommended)"; GroupDescription: "Device Permissions & Weather Accuracy:"; Flags: checkedonce
Name: "autostart"; Description: "Start MeNotch automatically when Windows boots"; GroupDescription: "Startup & Integration:"; Flags: checkedonce
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\dist\win-unpacked\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"; Tasks: desktopicon

[Registry]
; Windows Startup Run entry (enabled by default task)
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "MeNotch"; ValueData: """{app}\{#MyAppExeName}"""; Flags: uninsdeletevalue; Tasks: autostart
; Clean up any legacy or duplicate electron autostart entry
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: none; ValueName: "electron.app.MeNotch"; Flags: deletevalue
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: none; ValueName: "electron.app.Electron"; Flags: deletevalue
; User location permission consent
Root: HKCU; Subkey: "Software\MeNotch"; ValueType: dword; ValueName: "LocationPermissionAllowed"; ValueData: 1; Flags: uninsdeletekey; Tasks: locationperm
; Allow Windows Location access for desktop apps
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\location\NonPackaged"; ValueType: string; ValueName: "Value"; ValueData: "Allow"; Tasks: locationperm

[Run]
Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent runasoriginaluser

[Code]
function InitializeSetup(): Boolean;
var
  ResultCode: Integer;
begin
  // Terminate only MeNotch and its native PowerShell helper daemons (never kill unrelated electron.exe IDEs/apps)
  Exec('taskkill.exe', '/F /IM MeNotch.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec('powershell.exe', '-NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like ''*media-session.ps1*'' -or $_.CommandLine -like ''*fast-shell-worker.ps1*'' -or $_.CommandLine -like ''*notification-watch.ps1*'' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Result := True;
end;

function InitializeUninstall(): Boolean;
var
  ResultCode: Integer;
begin
  // Terminate only MeNotch and its native PowerShell helper daemons before uninstallation begins
  Exec('taskkill.exe', '/F /IM MeNotch.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec('powershell.exe', '-NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like ''*media-session.ps1*'' -or $_.CommandLine -like ''*fast-shell-worker.ps1*'' -or $_.CommandLine -like ''*notification-watch.ps1*'' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Result := True;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID = wpSelectTasks then
  begin
    if not WizardIsTaskSelected('locationperm') then
    begin
      if MsgBox('Without location permission, MeNotch will estimate your city using your internet connection, which might show an ISP gateway city instead of your accurate device location.' + #13#10#13#10 + 'Do you want to allow device location access for accurate real-time weather?', mbConfirmation, MB_YESNO) = idYes then
      begin
        WizardSelectTasks('locationperm');
      end;
    end;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  AppExePath: String;
  SubkeyName: String;
  ResultCode: Integer;
begin
  if CurStep = ssInstall then
  begin
    // Double check to ensure MeNotch processes are terminated right before file extraction
    Exec('taskkill.exe', '/F /IM MeNotch.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
    Exec('powershell.exe', '-NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like ''*media-session.ps1*'' -or $_.CommandLine -like ''*fast-shell-worker.ps1*'' -or $_.CommandLine -like ''*notification-watch.ps1*'' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  end;

  if (CurStep = ssPostInstall) and WizardIsTaskSelected('locationperm') then
  begin
    AppExePath := ExpandConstant('{app}\{#MyAppExeName}');
    StringChangeEx(AppExePath, '\', '#', True);
    SubkeyName := 'Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\location\NonPackaged\' + AppExePath;
    RegWriteStringValue(HKCU, SubkeyName, 'Value', 'Allow');
  end;
end;

