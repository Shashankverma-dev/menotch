# What is playing on this PC, read from Windows itself (the same info as the media controls next to the volume):
# Spotify, YouTube in a browser, or any other app that plays. No login and no Spotify developer account needed.
# Started hidden by media-main.cjs. Writes one JSON line when something changes, and reads commands from stdin:
# play, pause, toggle, next, previous, seek <ms>, vol <0-100>, mute <0/1>. Stops when TwoCode closes its stdin.
# Robo's voice: "say <id> <nl|en> <text as base64>" makes a WAV with a Windows voice of that language and answers
# { spoke: id, file } (or { spoke: id, error: 'novoice' }); "listen" starts Windows' voice typing (Win+H) in Robo's chat.
# It also reports the Windows volume and whether something runs full screen (game mode), so TwoCode needs only this
# one PowerShell (people found its memory use too high). Wi-Fi and Bluetooth (beta 55): "net" answers { net }, "radio
# <wifi|bt> <0|1>" switches one (see NetState below).
param(
  [int]$ParentPid = 0,
  [string]$LaunchUtc = ""
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Say($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 6)); [Console]::Out.Flush() }
function Reply([string]$reqId, [bool]$ok, $data = $null, [string]$reason = '') {
  if ([string]::IsNullOrWhiteSpace($reqId)) { return }
  Say @{ reply = @{ reqId = $reqId; ok = $ok; reason = $reason; data = $data } }
}
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$script:awaitMethodCache = @{}
function Await($op, [Type]$type, [int]$timeoutMs = 1200) {
  $m = $script:awaitMethodCache[$type.FullName]
  if (-not $m) {
    $m = $asTask.MakeGenericMethod($type)
    $script:awaitMethodCache[$type.FullName] = $m
  }
  $t = $m.Invoke($null, @($op))
  [void]$t.Wait($timeoutMs)
  if ($t.IsCompleted) { $t.Result } else { $null }
}
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$Manager = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]
$Props = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]
$mgr = Await ($Manager::RequestAsync()) $Manager 3500
# PowerShell cannot hand a WinRT stream to .NET by itself; reflection can (it casts the COM object for us)
$asStream = [System.IO.WindowsRuntimeStreamExtensions].GetMethod('AsStreamForRead', [Type[]]@([Windows.Storage.Streams.IInputStream]))

# Integrated Native Windows Notification Listener (eliminates separate 100MB PowerShell process)
$script:notifListener = $null
$script:notifSeen = @{}
$script:notifListType = $null
$script:startupTime = [DateTime]::UtcNow.AddSeconds(-2)
if ($LaunchUtc) {
  try { $script:startupTime = [DateTimeOffset]::Parse($LaunchUtc).UtcDateTime } catch {}
}
$notifAt = [DateTime]::UtcNow.AddMilliseconds(400)
try {
  [void][Windows.UI.Notifications.Management.UserNotificationListener, Windows.UI.Notifications, ContentType = WindowsRuntime]
  [void][Windows.UI.Notifications.Management.UserNotificationListenerAccessStatus, Windows.UI.Notifications, ContentType = WindowsRuntime]
  [void][Windows.UI.Notifications.NotificationKinds, Windows.UI.Notifications, ContentType = WindowsRuntime]
  [void][Windows.UI.Notifications.UserNotification, Windows.UI.Notifications, ContentType = WindowsRuntime]
  [void][Windows.UI.Notifications.KnownNotificationBindings, Windows.UI.Notifications, ContentType = WindowsRuntime]

  $script:notifListType = [System.Collections.Generic.IReadOnlyList[object]].GetGenericTypeDefinition().MakeGenericType(@([Windows.UI.Notifications.UserNotification]))

  $nl = [Windows.UI.Notifications.Management.UserNotificationListener]::Current
  $st = $nl.GetAccessStatus()
  if ($st -ne 'Allowed') {
    try {
      $reqOp = $nl.RequestAccessAsync()
      $reqTask = $asTask.MakeGenericMethod([Windows.UI.Notifications.Management.UserNotificationListenerAccessStatus]).Invoke($null, @($reqOp))
      [void]$reqTask.Wait(3000)
      if ($reqTask.IsCompleted) { $st = $reqTask.Result } else { $st = 'Unspecified' }
    }
    catch {}
  }
  if ($st -eq 'Allowed') {
    $script:notifListener = $nl
    Say @{ notif_status = 'Allowed' }
  }
  else {
    Say @{ notif_status = [string]$st }
  }
}
catch {
  Say @{ notif_status = 'error'; error = $_.Exception.Message }
}

# Whatever really plays wins (Spotify first, then the app Windows calls "now playing", then any other: YouTube in a
# browser too). When nothing plays: the app you last listened to (paused), else Spotify (paused), like Windows' own controls.
$script:keep = ''
function Playing($x) { $x -and [int]$x.GetPlaybackInfo().PlaybackStatus -eq 4 }
function Pick {
  try {
    $all = @($mgr.GetSessions())
    if ($all.Count -eq 0) { $script:keep = ''; return $null }
    $spotify = $all | Where-Object { $_.SourceAppUserModelId -match 'spotify' } | Select-Object -First 1
    $now = $mgr.GetCurrentSession()
    $live = $(if (Playing $spotify) { $spotify } elseif (Playing $now) { $now } else { $all | Where-Object { Playing $_ } | Select-Object -First 1 })
    if ($live) { $script:keep = $live.SourceAppUserModelId; return $live }
    if ($script:keep) { $old = $all | Where-Object { $_.SourceAppUserModelId -eq $script:keep } | Select-Object -First 1; if ($old) { return $old } }
    if ($now) { $script:keep = $now.SourceAppUserModelId; return $now }
    if ($spotify) { $script:keep = $spotify.SourceAppUserModelId; return $spotify }
    $script:keep = $all[0].SourceAppUserModelId
    return $all[0]
  }
  catch { return $null }
}

# Game mode (game-mode-main.cjs): does something run full screen? The same answer Windows uses for "do not disturb
# while gaming": 2 = a full-screen app (also borderless games and videos), 3 = a full-screen Direct3D game, 4 =
# presentation mode, 7 = a Store app (only when it really fills the screen, see CheckFull). One line { fullscreen } when it changes.
# Unified P/Invoke C# Compilation (Single csc.exe process invocation for instant boot & zero CPU spike)
try {
  Add-Type -AssemblyName System.Drawing
  Add-Type -AssemblyName System.Web.Extensions -ErrorAction SilentlyContinue
  Add-Type -ReferencedAssemblies 'System.Drawing', 'System.Web.Extensions' -TypeDefinition @'
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Security;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;

namespace TwoCode {
  public static class Quns {
    [DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int state);
  }

  public static class Keys {
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vk);
  }

  public static class Front {
    public static int ParentPid = 0;

    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] public struct INFO { public int Size; public RECT Monitor; public RECT Work; public uint Flags; }
    [StructLayout(LayoutKind.Sequential)] public struct SYSTEM_POWER_STATUS {
      public byte ACLineStatus;
      public byte BatteryFlag;
      public byte BatteryLifePercent;
      public byte SystemStatusFlag;
      public int BatteryLifeTime;
      public int BatteryFullLifeTime;
    }
    [DllImport("kernel32.dll")] public static extern bool GetSystemPowerStatus(out SYSTEM_POWER_STATUS lpSystemPowerStatus);
    [DllImport("user32.dll")] public static extern bool IsHungAppWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
    [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr m, ref INFO i);
    [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int cmd);
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern void SwitchToThisWindow(IntPtr hWnd, bool fAltTab);
    [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int dwProcessId);
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
    [DllImport("shell32.dll")] public static extern int SHGetKnownFolderPath([MarshalAs(UnmanagedType.LPStruct)] Guid rfid, uint dwFlags, IntPtr hToken, out IntPtr ppszPath);
    [StructLayout(LayoutKind.Sequential)]
    public struct SHQUERYRBINFO {
      public int cbSize;
      public long i64Size;
      public long i64NumItems;
    }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern int SHQueryRecycleBinW(string pszRootPath, ref SHQUERYRBINFO pSHQueryRBInfo);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern int SHEmptyRecycleBinW(IntPtr hwnd, string pszRootPath, uint dwFlags);
    [DllImport("user32.dll", SetLastError = true)] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hWnd, uint gaFlags);
    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool EnumChildWindows(IntPtr hWndParent, EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern uint PrivateExtractIcons(string szFileName, int nIconIndex, int cxIcon, int cyIcon, IntPtr[] phicon, uint[] piconid, uint nIcons, uint flags);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] public static extern uint ExtractIconExW(string lpszFile, int nIconIndex, IntPtr[] phiconLarge, IntPtr[] phiconSmall, uint nIcons);
    [DllImport("shlwapi.dll", CharSet = CharSet.Unicode)] public static extern int SHLoadIndirectString(string pszSource, System.Text.StringBuilder pszOutBuf, uint cchOutBuf, IntPtr ppvReserved);
    [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr hIcon);
    [StructLayout(LayoutKind.Sequential)]
    public struct ICONINFO {
      [MarshalAs(UnmanagedType.Bool)] public bool fIcon;
      public int xHotspot;
      public int yHotspot;
      public IntPtr hbmMask;
      public IntPtr hbmColor;
    }
    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool GetIconInfo(IntPtr hIcon, out ICONINFO piconinfo);
    [DllImport("user32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool DrawIconEx(IntPtr hdc, int xLeft, int yTop, IntPtr hIcon, int cxWidth, int cyWidth, int istepIfAniCur, IntPtr hbrFlickerFreeDraw, uint diFlags);
    [DllImport("gdi32.dll")] public static extern IntPtr CreateCompatibleDC(IntPtr hdc);
    [DllImport("gdi32.dll")] [return: MarshalAs(UnmanagedType.Bool)] public static extern bool DeleteDC(IntPtr hdc);
    [StructLayout(LayoutKind.Sequential)]
    public struct BITMAPINFOHEADER {
      public uint biSize;
      public int biWidth;
      public int biHeight;
      public ushort biPlanes;
      public ushort biBitCount;
      public uint biCompression;
      public uint biSizeImage;
      public int biXPelsPerMeter;
      public int biYPelsPerMeter;
      public uint biClrUsed;
      public uint biClrImportant;
    }
    [DllImport("gdi32.dll")] public static extern int GetDIBits(IntPtr hdc, IntPtr hbm, uint start, uint cLines, [Out] byte[] lpvBits, ref BITMAPINFOHEADER lpbi, uint usage);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr FindWindow(string cls, string win);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr childAfter, string cls, string win);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", SetLastError = true)] public static extern IntPtr OpenDesktop(string name, uint flags, bool inherit, uint desiredAccess);
    [DllImport("user32.dll", SetLastError = true)] public static extern bool SetThreadDesktop(IntPtr hDesktop);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    [DllImport("dwmapi.dll", EntryPoint="DwmGetWindowAttribute")]
    static extern int GetVisibleFrame(IntPtr hwnd, int attribute, out RECT frame, int size);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);
    [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr hwnd, int dwAttribute, ref int pvAttribute, int cbAttribute);
    [DllImport("dwmapi.dll")] public static extern int DwmRegisterThumbnail(IntPtr hwndDestination, IntPtr hwndSource, out IntPtr phThumbnailId);
    [DllImport("dwmapi.dll")] public static extern int DwmUnregisterThumbnail(IntPtr hThumbnailId);
    [StructLayout(LayoutKind.Sequential)] public struct PSIZE { public int cx; public int cy; }
    [DllImport("dwmapi.dll")] public static extern int DwmQueryThumbnailSourceSize(IntPtr hThumbnail, out PSIZE pSize);
    [StructLayout(LayoutKind.Sequential)]
    public struct DWM_THUMBNAIL_PROPERTIES {
      public uint dwFlags;
      public RECT rcDestination;
      public RECT rcSource;
      public byte opacity;
      [MarshalAs(UnmanagedType.Bool)] public bool fVisible;
      [MarshalAs(UnmanagedType.Bool)] public bool fSourceClientAreaOnly;
    }
    [DllImport("dwmapi.dll")] public static extern int DwmUpdateThumbnailProperties(IntPtr hThumbnailId, ref DWM_THUMBNAIL_PROPERTIES ptnProperties);
    [DllImport("gdi32.dll")] static extern IntPtr CreateSolidBrush(uint crColor);
    [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellItemImageFactory {
      [PreserveSig]
      int GetImage(SIZE size, int flags, out IntPtr phbm);
    }
    [StructLayout(LayoutKind.Sequential)]
    public struct SIZE { public int cx; public int cy; }
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = true)]
    static extern int SHCreateItemFromParsingName([MarshalAs(UnmanagedType.LPWStr)] string pszPath, IntPtr pbc, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory ppv);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hWnd, IntPtr hdcBlt, uint nFlags);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool GetLayeredWindowAttributes(IntPtr hwnd, out uint crKey, out byte bAlpha, out uint dwFlags);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern int GetApplicationUserModelId(IntPtr hProcess, ref uint appUserModelIdLength, System.Text.StringBuilder appUserModelId);

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    public struct PROPERTYKEY { public Guid fmtid; public uint pid; }
    [StructLayout(LayoutKind.Explicit)]
    public struct PROPVARIANT {
      [FieldOffset(0)] public ushort vt;
      [FieldOffset(8)] public IntPtr pszVal;
    }
    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore {
      int GetCount(out uint cProps);
      int GetAt(uint iProp, out PROPERTYKEY pkey);
      int GetValue(ref PROPERTYKEY key, out PROPVARIANT pv);
    }
    [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr hwnd, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IPropertyStore propertyStore);
    [DllImport("ole32.dll")] static extern int PropVariantClear(ref PROPVARIANT pvar);

    [ComImport, Guid("a5cd92ff-29be-454c-8d04-d82879fb3f1b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IVirtualDesktopManager {
      int IsWindowOnCurrentVirtualDesktop(IntPtr topLevelWindow, [MarshalAs(UnmanagedType.Bool)] out bool onCurrentDesktop);
    }
    private static IVirtualDesktopManager _vdm = null;
    private static readonly object _vdmLock = new object();

    public static bool IsWindowOnCurrentDesktop(IntPtr hWnd) {
      if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return true;
      try {
        lock (_vdmLock) {
          if (_vdm == null) {
            Type vdmType = Type.GetTypeFromCLSID(new Guid("aa509086-5ca9-4c25-8f95-589d3c07b48a"));
            if (vdmType != null) _vdm = (IVirtualDesktopManager)Activator.CreateInstance(vdmType);
          }
          if (_vdm != null) {
            bool onCur = true;
            int hr = _vdm.IsWindowOnCurrentVirtualDesktop(hWnd, out onCur);
            if (hr == 0) return onCur;
          }
        }
      } catch {}
      return true;
    }

    public sealed class WindowIdentityInfo {
      public string Aumid = "";
      public string RelaunchIcon = "";
      public string RelaunchCmd = "";
      public string RelaunchName = "";
      public uint EffectivePid = 0;
      public string EffectivePath = "";
    }

    public static string ResolveIndirectString(string raw) {
      if (string.IsNullOrWhiteSpace(raw)) return "";
      string t = raw.Trim();
      if (!t.StartsWith("@")) return t;
      try {
        var sb = new System.Text.StringBuilder(1024);
        if (SHLoadIndirectString(t, sb, (uint)sb.Capacity, IntPtr.Zero) == 0) {
          string resolved = sb.ToString().Trim();
          if (!string.IsNullOrEmpty(resolved)) return resolved;
        }
      } catch {}
      return t;
    }

    private static string TryReadStoreString(IPropertyStore store, uint propId) {
      try {
        PROPERTYKEY pk = new PROPERTYKEY();
        pk.fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
        pk.pid = propId;
        PROPVARIANT pv = new PROPVARIANT();
        if (store.GetValue(ref pk, out pv) == 0) {
          try {
            if (pv.vt == 31 && pv.pszVal != IntPtr.Zero) {
              string val = Marshal.PtrToStringUni(pv.pszVal);
              if (!string.IsNullOrEmpty(val)) return val.Trim();
            }
          } finally {
            PropVariantClear(ref pv);
          }
        }
      } catch {}
      return "";
    }

    private static string QueryProcAumid(uint pid) {
      if (pid == 0) return "";
      IntPtr hProc = OpenProcess(0x1000, false, pid);
      if (hProc == IntPtr.Zero) return "";
      try {
        uint len = 260;
        var sb = new System.Text.StringBuilder((int)len);
        if (GetApplicationUserModelId(hProc, ref len, sb) == 0) {
          return sb.ToString().Trim();
        }
      } catch {}
      finally { CloseHandle(hProc); }
      return "";
    }

    public static WindowIdentityInfo GetWindowIdentity(IntPtr hWnd, uint pid, string clsName = "") {
      var info = new WindowIdentityInfo { EffectivePid = pid };
      try {
        Guid iid = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");
        IPropertyStore store = null;
        if (SHGetPropertyStoreForWindow(hWnd, ref iid, out store) == 0 && store != null) {
          try {
            info.Aumid = TryReadStoreString(store, 5);        // PKEY_AppUserModel_ID
            info.RelaunchCmd = TryReadStoreString(store, 2);  // PKEY_AppUserModel_RelaunchCommand
            info.RelaunchIcon = TryReadStoreString(store, 3); // PKEY_AppUserModel_RelaunchIconResource
            string rawName = TryReadStoreString(store, 4);    // PKEY_AppUserModel_RelaunchDisplayNameResource
            if (!string.IsNullOrEmpty(rawName)) {
              info.RelaunchName = ResolveIndirectString(rawName);
            }
          } finally {
            Marshal.ReleaseComObject(store);
          }
        }
      } catch {}

      if (string.IsNullOrEmpty(info.Aumid) && pid != 0) {
        info.Aumid = QueryProcAumid(pid);
      }
      if (pid != 0) {
        info.EffectivePath = GetProcessPath(pid);
      }

      string pLow = (info.EffectivePath ?? "").ToLowerInvariant();
      bool isFrameHost = string.Equals(clsName, "ApplicationFrameWindow", StringComparison.OrdinalIgnoreCase) ||
                         pLow.EndsWith("\\applicationframehost.exe");
      if (isFrameHost || string.IsNullOrEmpty(info.Aumid)) {
        uint corePid = 0;
        string corePath = "";
        string coreAumid = "";
        uint fallbackChildPid = 0;
        string fallbackChildPath = "";
        string fallbackChildAumid = "";
        try {
          EnumChildWindows(hWnd, (child, lp) => {
            uint cpid = 0;
            GetWindowThreadProcessId(child, out cpid);
            if (cpid == 0 || cpid == pid) return true;
            string cp = GetProcessPath(cpid);
            string cpLow = (cp ?? "").ToLowerInvariant();
            if (cpLow.EndsWith("\\applicationframehost.exe") || cpLow.EndsWith("\\runtimebroker.exe")) return true;

            var cClsSb = new System.Text.StringBuilder(64);
            GetClassName(child, cClsSb, 64);
            string cCls = cClsSb.ToString();
            string cAumid = QueryProcAumid(cpid);
            if (cCls == "Windows.UI.Core.CoreWindow" || !string.IsNullOrEmpty(cAumid)) {
              corePid = cpid;
              corePath = cp ?? "";
              coreAumid = cAumid;
              return false;
            }
            if (fallbackChildPid == 0 && !string.IsNullOrEmpty(cp)) {
              fallbackChildPid = cpid;
              fallbackChildPath = cp;
              fallbackChildAumid = cAumid;
            }
            return true;
          }, IntPtr.Zero);
        } catch {}

        uint chosenPid = corePid != 0 ? corePid : fallbackChildPid;
        string chosenPath = !string.IsNullOrEmpty(corePath) ? corePath : fallbackChildPath;
        string chosenAumid = !string.IsNullOrEmpty(coreAumid) ? coreAumid : fallbackChildAumid;
        if (isFrameHost && chosenPid != 0) {
          info.EffectivePid = chosenPid;
          if (!string.IsNullOrEmpty(chosenPath)) info.EffectivePath = chosenPath;
        }
        if (string.IsNullOrEmpty(info.Aumid) && !string.IsNullOrEmpty(chosenAumid)) {
          info.Aumid = chosenAumid;
        }
      }
      return info;
    }

    public static string GetWindowAumid(IntPtr hWnd, uint pid) {
      return GetWindowIdentity(hWnd, pid, "").Aumid;
    }

    [DllImport("user32.dll")] public static extern bool CloseDesktop(IntPtr hDesktop);
    [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SendNotifyMessage(IntPtr hWnd, uint Msg, UIntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern uint RegisterWindowMessageW(string lpString);
    [DllImport("user32.dll")] public static extern IntPtr MonitorFromRect(ref RECT lprc, uint dwFlags);
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] public struct WINDOWPLACEMENT {
      public int length;
      public int flags;
      public int showCmd;
      public POINT ptMinPosition;
      public POINT ptMaxPosition;
      public RECT rcNormalPosition;
    }
    [DllImport("user32.dll")] public static extern bool GetWindowPlacement(IntPtr hWnd, ref WINDOWPLACEMENT lpwndpl);
    [DllImport("user32.dll")] public static extern uint MapVirtualKeyW(uint uCode, uint uMapType);
    [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vKey);
    [DllImport("user32.dll")] public static extern IntPtr MonitorFromPoint(POINT pt, uint dwFlags);

    // Event-driven WinEventHook + Pooled Native DwmRegisterThumbnail Preview Host
    public delegate void WinEventDelegate(IntPtr hWinEventHook, uint eventType, IntPtr hwnd, int idObject, int idChild, uint dwEventThread, uint dwmsEventTime);
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint eventMin, uint eventMax, IntPtr hmodWinEventProc, WinEventDelegate lpfnWinEventProc, uint idProcess, uint idThread, uint dwFlags);
    [DllImport("user32.dll")] static extern bool UnhookWinEvent(IntPtr hWinEventHook);
    public delegate IntPtr WndProcDelegate(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct WNDCLASSEXW {
      public uint cbSize;
      public uint style;
      public WndProcDelegate lpfnWndProc;
      public int cbClsExtra;
      public int cbWndExtra;
      public IntPtr hInstance;
      public IntPtr hIcon;
      public IntPtr hCursor;
      public IntPtr hbrBackground;
      public string lpszMenuName;
      public string lpszClassName;
      public IntPtr hIconSm;
    }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern ushort RegisterClassExW(ref WNDCLASSEXW lpwcx);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateWindowExW(uint exStyle, string lpClassName, string lpWindowName, uint dwStyle, int X, int Y, int nWidth, int nHeight, IntPtr hWndParent, IntPtr hMenu, IntPtr hInstance, IntPtr lpParam);
    [DllImport("user32.dll")] static extern bool DestroyWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint crKey, byte bAlpha, uint dwFlags);
    [DllImport("user32.dll")] static extern IntPtr DefWindowProcW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    [StructLayout(LayoutKind.Sequential)] public struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int ptX; public int ptY; }
    [DllImport("user32.dll")] static extern int GetMessageW(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);
    [DllImport("user32.dll")] static extern bool PeekMessageW(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax, uint wRemoveMsg);
    [DllImport("user32.dll")] static extern bool TranslateMessage(ref MSG lpMsg);
    [DllImport("user32.dll")] static extern IntPtr DispatchMessageW(ref MSG lpMsg);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string lpModuleName);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode)] static extern int RegOpenKeyExW(IntPtr hKey, string lpSubKey, uint ulOptions, int samDesired, out IntPtr phkResult);
    [DllImport("advapi32.dll")] static extern int RegNotifyChangeKeyValue(IntPtr hKey, bool bWatchSubtree, uint dwNotifyFilter, IntPtr hEvent, bool fAsynchronous);
    [DllImport("advapi32.dll")] static extern int RegCloseKey(IntPtr hKey);

    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT lpPoint);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(POINT Point);
    [DllImport("kernel32.dll")] static extern uint GetCurrentProcessId();
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr hProcess, out uint lpExitCode);

    [StructLayout(LayoutKind.Sequential)]
    public struct RAWINPUTDEVICE {
      public ushort usUsagePage;
      public ushort usUsage;
      public uint dwFlags;
      public IntPtr hwndTarget;
    }
    [StructLayout(LayoutKind.Sequential)]
    public struct RAWINPUTHEADER {
      public uint dwType;
      public uint dwSize;
      public IntPtr hDevice;
      public IntPtr wParam;
    }
    [DllImport("user32.dll", SetLastError = true)]
    static extern bool RegisterRawInputDevices([In] RAWINPUTDEVICE[] pRawInputDevices, uint uiNumDevices, uint cbSize);
    [DllImport("user32.dll", SetLastError = true)]
    static extern uint GetRawInputData(IntPtr hRawInput, uint uiCommand, IntPtr pData, ref uint pcbSize, uint cbSizeHeader);

    public sealed class RawMouseClickEvent {
      public int X;
      public int Y;
      public string Button;
      public long TsMs;
      public long HitHwnd;
      public uint HitPid;
      public bool OwnedByNotch;
      public int Epoch;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct MOUSEINPUT {
      public int dx;
      public int dy;
      public uint mouseData;
      public uint dwFlags;
      public uint time;
      public IntPtr dwExtraInfo;
    }
    [StructLayout(LayoutKind.Sequential)]
    public struct KEYBDINPUT {
      public ushort wVk;
      public ushort wScan;
      public uint dwFlags;
      public uint time;
      public IntPtr dwExtraInfo;
    }
    [StructLayout(LayoutKind.Sequential)]
    public struct HARDWAREINPUT {
      public uint uMsg;
      public ushort wParamL;
      public ushort wParamH;
    }
    [StructLayout(LayoutKind.Explicit)]
    public struct INPUTUNION {
      [FieldOffset(0)] public MOUSEINPUT mi;
      [FieldOffset(0)] public KEYBDINPUT ki;
      [FieldOffset(0)] public HARDWAREINPUT hi;
    }
    [StructLayout(LayoutKind.Sequential)]
    public struct INPUT {
      public uint type;
      public INPUTUNION U;
    }
    [DllImport("user32.dll", SetLastError = true)]
    static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    public static string GetInputStructDiag() {
      int sz = Marshal.SizeOf(typeof(INPUT));
      int exp = (IntPtr.Size == 8) ? 40 : 28;
      return "sizeofInput=" + sz + ",expected=" + exp + ",ptrSize=" + IntPtr.Size + ",valid=" + (sz == exp);
    }

    public sealed class AppBarSpec {
      public string Device;
      public int Left;
      public int Top;
      public int Right;
      public int Bottom;
      public uint Edge;
      public long BarHwnd;
    }
    public sealed class AppBarSlot {
      public IntPtr Hwnd;
      public AppBarSpec Spec;
      public bool OwnsWindow;
      public RECT CommittedRc;
      public bool HasCommittedRc;
    }
    public sealed class AppBarResult {
      public string Device;
      public int MonL, MonT, MonR, MonB;
      public int ReqL, ReqT, ReqR, ReqB;
      public int ActL, ActT, ActR, ActB;
      public bool ReservedConfirmed;
      public long Hwnd;
      public string Reason;
    }

    public sealed class DwmSlotRequest {
      public long Hwnd;
      public int X;
      public int Y;
      public int W;
      public int H;
      public int Radius;
    }
    public sealed class DwmSlotResult {
      public long Hwnd;
      public bool Available;
      public string Reason;
      public int SrcW;
      public int SrcH;
    }

    private static volatile bool _winEventDirty = false;
    private static volatile bool _pkgCatalogDirty = false;
    private static Thread _pkgWatchThread = null;
    private static volatile bool _appBarDirty = false;
    private static volatile bool _abFullscreenActive = false;
    private static volatile bool _abRegistered = false;
    private static volatile bool _shellTaskbarRecreated = false;
    private static volatile bool _nativeTaskbarShown = false;
    private static volatile bool _nativeTaskbarShownPrimary = true;
    private static volatile bool _interactiveMoveActive = false;
    private static volatile bool _interactiveMoveDirty = false;
    private static IntPtr _interactiveMoveHwnd = IntPtr.Zero;
    private static long _interactiveMoveStartedAtMs = 0;
    private static string _interactiveMoveScreen = "";
    private static long _nativeShownCooldownPrimaryTicks = 0;
    private static long _nativeShownCooldownSecondaryTicks = 0;
    private static long _nativeShownCooldownTicks = 0;
    private static int _appBarsNeedReregister = 0;
    private static volatile bool _suppressNativePrimary = false;
    private static volatile bool _suppressNativeSecondary = false;
    private static volatile bool _releaseEdgeAutoHide = false;
    private static volatile bool _hasOrigAppBarState = false;
    private static int _origAppBarState = 0;
    private static volatile bool _alteredAppBarState = false;
    private static volatile bool _hasModifiedWorkArea = false;
    private static int _suppressSweepGen = 0;
    private static uint _wmTaskbarCreated = 0;
    private static readonly object _wakeLock = new object();
    private static System.Threading.Tasks.TaskCompletionSource<bool> _wakeTcs = null;
    private static readonly ConcurrentQueue<string> _asyncOutQueue = new ConcurrentQueue<string>();
    private static System.Threading.Timer _coalesceTimer = null;
    private static Thread _pumpThread = null;
    private static IntPtr _pumpHwnd = IntPtr.Zero;
    private static WinEventDelegate _winEventProcRef = null;
    private static WndProcDelegate _wndProcRef = null;
    private static readonly IntPtr[] _slotHwnds = new IntPtr[4];
    private static readonly IntPtr[] _slotThumbs = new IntPtr[4];
    private static readonly IntPtr[] _slotSrcHwnds = new IntPtr[4];
    private static readonly string[] _slotPosSigs = new string[4];
    private static DwmSlotRequest[] _pendingDwmReqs = new DwmSlotRequest[0];
    private static DwmSlotResult[] _lastDwmResults = new DwmSlotResult[0];
    private static long _dwmLatestGen = 0;
    private static long _dwmPendingGen = 0;
    private static long _dwmLastResultGen = 0;
    private static IntPtr _dwmOwnerHwnd = IntPtr.Zero;
    private static readonly ManualResetEventSlim _dwmSyncDone = new ManualResetEventSlim(true);
    private static readonly ManualResetEventSlim _dwmClearDone = new ManualResetEventSlim(true);
    private static readonly object _dwmLock = new object();
    private static readonly object _abLock = new object();
    private static readonly List<AppBarSlot> _appBarSlots = new List<AppBarSlot>();
    private static AppBarSpec[] _pendingAppBarSpecs = new AppBarSpec[0];
    private static AppBarResult[] _lastAppBarResults = new AppBarResult[0];
    private static readonly ManualResetEventSlim _abSyncDone = new ManualResetEventSlim(true);
    private static volatile bool _suppressSelfAppBarNotify = false;
    private static long _suppressSelfAppBarUntilMs = 0;
    private static volatile bool _abExternalPosChanged = false;
    private static readonly object _rawMouseLock = new object();
    private static readonly Queue<RawMouseClickEvent> _rawMouseQueue = new Queue<RawMouseClickEvent>();
    private static volatile bool _rawMouseWanted = false;
    private static volatile bool _rawMouseWatchActive = false;
    private static volatile int _rawMouseWatchEpoch = 0;
    private static long _rawMouseWatchStartMs = 0;
    private static IntPtr _rawMouseNotchHwnd = IntPtr.Zero;
    private static IntPtr _rawInputBuf = IntPtr.Zero;
    private static int _rawInputBufSize = 0;
    private static IntPtr _fgHook = IntPtr.Zero;
    private static IntPtr _minHook = IntPtr.Zero;
    private static IntPtr _moveSizeHook = IntPtr.Zero;
    private static IntPtr _objHook = IntPtr.Zero;
    private static IntPtr _cloakHook = IntPtr.Zero;

    private static long NowMs() {
      long freq = System.Diagnostics.Stopwatch.Frequency;
      if (freq <= 0) freq = 10000000L;
      return (System.Diagnostics.Stopwatch.GetTimestamp() * 1000L) / freq;
    }

    private static IntPtr SlotWndProc(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam) {
      if (msg == 0x0084) { // WM_NCHITTEST -> HTTRANSPARENT so DWM thumbnail host windows never intercept card clicks
        return new IntPtr(-1);
      }
      if (_wmTaskbarCreated != 0 && msg == _wmTaskbarCreated) {
        _shellTaskbarRecreated = true;
        if (!_alteredAppBarState) _hasOrigAppBarState = false;
        Interlocked.Exchange(ref _appBarsNeedReregister, 1);
        if (_pumpHwnd != IntPtr.Zero) {
          try {
            APPBARDATA abdRe = new APPBARDATA();
            abdRe.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
            abdRe.hWnd = _pumpHwnd;
            abdRe.uCallbackMessage = 0x8003;
            _abRegistered = (SHAppBarMessage(0, ref abdRe) != UIntPtr.Zero);
          } catch {}
        }
        _winEventDirty = true;
        lock (_wakeLock) {
          if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) {
            _wakeTcs.TrySetResult(true);
          }
        }
        return IntPtr.Zero;
      }
      if (msg == 0x8001) { // WM_APP_SYNC_DWM
        ApplyDwmSyncOnPumpThread((long)wParam);
        return IntPtr.Zero;
      }
      if (msg == 0x8002) { // WM_APP_CLEAR_DWM
        ClearDwmOnPumpThread((long)wParam);
        return IntPtr.Zero;
      }
      if (msg == 0x8003) { // WM_APP_AB_NOTIFY (ABN_FULLSCREENAPP)
        if ((int)wParam == 2) {
          _abFullscreenActive = (lParam != IntPtr.Zero);
          _winEventDirty = true;
          lock (_wakeLock) {
            if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) {
              _wakeTcs.TrySetResult(true);
            }
          }
        }
        return IntPtr.Zero;
      }
      if (msg == 0x8004) { // WM_APP_SYNC_APPBARS
        ApplyAppBarsOnPumpThread();
        return IntPtr.Zero;
      }
      if (msg == 0x8005) { // WM_APP_CLEAR_APPBARS
        ClearAppBarsOnPumpThread();
        return IntPtr.Zero;
      }
      if (msg == 0x8010) { // WM_APP_PERMON_AB_NOTIFY
        int abCode = (int)wParam;
        if (abCode == 1 && !_suppressSelfAppBarNotify && NowMs() >= _suppressSelfAppBarUntilMs) { // ABN_POSCHANGED
          _abExternalPosChanged = true;
          _appBarDirty = true;
          lock (_wakeLock) {
            if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) {
              _wakeTcs.TrySetResult(true);
            }
          }
        }
        return IntPtr.Zero;
      }
      if (msg == 0x8006) { // WM_APP_RAW_MOUSE_WATCH
        bool enable = (wParam != IntPtr.Zero);
        ApplyRawMouseWatchOnPumpThread(hWnd, enable);
        return IntPtr.Zero;
      }
      if (msg == 0x00FF) { // WM_INPUT
        if (_rawMouseWatchActive) {
          HandleRawMouseInputOnPumpThread(lParam);
        }
        return DefWindowProcW(hWnd, msg, wParam, lParam);
      }
      return DefWindowProcW(hWnd, msg, wParam, lParam);
    }

    private static void ApplyRawMouseWatchOnPumpThread(IntPtr targetHwnd, bool enable) {
      try {
        RAWINPUTDEVICE[] rid = new RAWINPUTDEVICE[1];
        rid[0].usUsagePage = 0x01; // HID_USAGE_PAGE_GENERIC
        rid[0].usUsage = 0x02;     // HID_USAGE_GENERIC_MOUSE
        if (enable && targetHwnd != IntPtr.Zero) {
          rid[0].dwFlags = 0x00000100u; // RIDEV_INPUTSINK (passive observation, never steals/blocks clicks)
          rid[0].hwndTarget = targetHwnd;
          _rawMouseWatchStartMs = NowMs();
          _rawMouseWatchActive = RegisterRawInputDevices(rid, 1u, (uint)Marshal.SizeOf(typeof(RAWINPUTDEVICE)));
        } else {
          rid[0].dwFlags = 0x00000001u; // RIDEV_REMOVE (requires hwndTarget == IntPtr.Zero)
          rid[0].hwndTarget = IntPtr.Zero;
          RegisterRawInputDevices(rid, 1u, (uint)Marshal.SizeOf(typeof(RAWINPUTDEVICE)));
          _rawMouseWatchActive = false;
        }
      } catch (Exception ex) {
        _rawMouseWatchActive = false;
        Console.Error.WriteLine("[MeNotch PS] ApplyRawMouseWatchOnPumpThread failed: " + ex.Message);
      }
    }

    private static void HandleRawMouseInputOnPumpThread(IntPtr hRawInput) {
      if (hRawInput == IntPtr.Zero) return;
      try {
        uint hdrSz = (uint)Marshal.SizeOf(typeof(RAWINPUTHEADER));
        uint pcbSize = 0;
        if (GetRawInputData(hRawInput, 0x10000003u /* RID_INPUT */, IntPtr.Zero, ref pcbSize, hdrSz) != 0 || pcbSize < hdrSz + 24u) {
          return;
        }
        if ((int)pcbSize > _rawInputBufSize || _rawInputBuf == IntPtr.Zero) {
          if (_rawInputBuf != IntPtr.Zero) {
            try { Marshal.FreeHGlobal(_rawInputBuf); } catch {}
          }
          int allocSz = Math.Max(64, (int)pcbSize);
          _rawInputBuf = Marshal.AllocHGlobal(allocSz);
          _rawInputBufSize = allocSz;
        }
        uint copied = GetRawInputData(hRawInput, 0x10000003u, _rawInputBuf, ref pcbSize, hdrSz);
        if (copied == unchecked((uint)-1) || copied < hdrSz + 24u) return;

        int dwType = Marshal.ReadInt32(_rawInputBuf, 0);
        if (dwType != 0) return; // RIM_TYPEMOUSE only

        // RAWMOUSE offset 4 is usButtonFlags identically on x86 and x64
        ushort bFlags = unchecked((ushort)Marshal.ReadInt16(_rawInputBuf, (int)hdrSz + 4));
        ushort btnDownMask = (ushort)(bFlags & 0x0015u); // LEFT_DOWN(0x1) | RIGHT_DOWN(0x4) | MIDDLE_DOWN(0x10)
        if (btnDownMask == 0) return;

        long now = NowMs();
        if ((now - _rawMouseWatchStartMs) < 55L) return;

        string btnName = (btnDownMask & 0x0001u) != 0 ? "left"
          : ((btnDownMask & 0x0004u) != 0 ? "right" : "middle");

        POINT pt;
        if (!GetCursorPos(out pt)) return;
        IntPtr hPt = WindowFromPoint(pt);
        IntPtr hRoot = (hPt != IntPtr.Zero) ? GetAncestor(hPt, 2u) : IntPtr.Zero;
        uint hitPid = 0;
        if (hRoot != IntPtr.Zero) GetWindowThreadProcessId(hRoot, out hitPid);
        else if (hPt != IntPtr.Zero) GetWindowThreadProcessId(hPt, out hitPid);

        IntPtr notchHwnd = _rawMouseNotchHwnd;
        bool ownedByNotch = false;
        if (notchHwnd != IntPtr.Zero && ParentPid > 0 && hitPid == (uint)ParentPid) {
          ownedByNotch = (hPt == notchHwnd) || (hRoot == notchHwnd) || (hRoot != IntPtr.Zero && GetWindow(hRoot, 4u) == notchHwnd);
        }

        lock (_rawMouseLock) {
          if (_rawMouseQueue.Count >= 16) _rawMouseQueue.Dequeue();
          _rawMouseQueue.Enqueue(new RawMouseClickEvent {
            X = pt.X,
            Y = pt.Y,
            Button = btnName,
            TsMs = now,
            HitHwnd = (hRoot != IntPtr.Zero ? hRoot : hPt).ToInt64(),
            HitPid = hitPid,
            OwnedByNotch = ownedByNotch,
            Epoch = _rawMouseWatchEpoch
          });
        }
        lock (_wakeLock) {
          if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) {
            _wakeTcs.TrySetResult(true);
          }
        }
      } catch {}
    }

    public static void SetRawMouseWatch(bool enable, int epoch, long notchHwndVal) {
      lock (_rawMouseLock) {
        _rawMouseWanted = enable;
        _rawMouseWatchEpoch = epoch;
        _rawMouseNotchHwnd = notchHwndVal > 0 ? new IntPtr(notchHwndVal) : IntPtr.Zero;
        if (!enable) {
          _rawMouseQueue.Clear();
          _rawMouseWatchActive = false;
        }
      }
      if (_pumpHwnd != IntPtr.Zero) {
        PostMessage(_pumpHwnd, 0x8006u, enable ? (IntPtr)1 : IntPtr.Zero, (IntPtr)epoch);
      }
    }

    public static RawMouseClickEvent[] ConsumeRawMouseClicks() {
      lock (_rawMouseLock) {
        if (_rawMouseQueue.Count == 0) return new RawMouseClickEvent[0];
        var arr = _rawMouseQueue.ToArray();
        _rawMouseQueue.Clear();
        return arr;
      }
    }

    private static bool IsProcessAlive(uint pid) {
      if (pid == 0) return false;
      IntPtr h = OpenProcess(0x1000u /* PROCESS_QUERY_LIMITED_INFORMATION */, false, pid);
      if (h == IntPtr.Zero) return false;
      try {
        uint exitCode = 0;
        if (GetExitCodeProcess(h, out exitCode)) {
          return exitCode == 259u; // STILL_ACTIVE
        }
        return false;
      } finally {
        CloseHandle(h);
      }
    }

    private static void CleanupOrphanedMeNotchAppBars() {
      uint curPid = GetCurrentProcessId();
      try {
        EnumWindows((h, lp) => {
          var clsSb = new System.Text.StringBuilder(64);
          if (GetClassName(h, clsSb, 64) <= 0 || clsSb.ToString() != "MeNotchDwmSlotCls") return true;
          var txtSb = new System.Text.StringBuilder(64);
          if (GetWindowText(h, txtSb, 64) <= 0 || txtSb.ToString() != "MeNotchAppBar") return true;
          uint ownPid = 0;
          GetWindowThreadProcessId(h, out ownPid);
          if (ownPid != curPid && !IsProcessAlive(ownPid)) {
            try {
              APPBARDATA abd = new APPBARDATA();
              abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
              abd.hWnd = h;
              SHAppBarMessage(1, ref abd); // ABM_REMOVE orphaned slot from crashed instance only
            } catch {}
          }
          return true;
        }, IntPtr.Zero);
      } catch {}
    }

    private static void WinEventCallback(IntPtr hHook, uint ev, IntPtr hwnd, int idObj, int idChild, uint tid, uint ms) {
      if (hwnd == IntPtr.Zero || idObj != 0 || idChild != 0) return;

      // Passive observation only: NEVER fight Explorer with ShowWindowAsync(0) loops inside WinEventHook
      if ((_suppressNativePrimary || _suppressNativeSecondary) && (ev == 0x8002 || ev == 0x8000)) {
        try {
          var clsSb = new System.Text.StringBuilder(64);
          if (GetClassName(hwnd, clsSb, 64) > 0) {
            string cls = clsSb.ToString();
            if ((cls == "Shell_TrayWnd" && _suppressNativePrimary) ||
                (cls == "Shell_SecondaryTrayWnd" && _suppressNativeSecondary)) {
              if (ev == 0x8000) {
                if (cls == "Shell_TrayWnd") {
                  _shellTaskbarRecreated = true;
                  _winEventDirty = true;
                }
              } else if (IsWindowVisible(hwnd)) {
                bool isPrim = (cls == "Shell_TrayWnd");
                long cdNow = NowMs();
                long cdCur = isPrim ? Interlocked.Read(ref _nativeShownCooldownPrimaryTicks) : Interlocked.Read(ref _nativeShownCooldownSecondaryTicks);
                long cdGlobal = Interlocked.Read(ref _nativeShownCooldownTicks);
                if (cdNow >= cdCur && cdNow >= cdGlobal) {
                  if (isPrim) {
                    Interlocked.Exchange(ref _nativeShownCooldownPrimaryTicks, cdNow + 700L);
                    _nativeTaskbarShownPrimary = true;
                  } else {
                    Interlocked.Exchange(ref _nativeShownCooldownSecondaryTicks, cdNow + 700L);
                  }
                  _nativeTaskbarShown = true;
                }
              }
              lock (_wakeLock) {
                if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) _wakeTcs.TrySetResult(true);
              }
              return;
            }
          }
        } catch {}
      }

      // Ignore child widgets inside apps (only wake on root top-level HWNDs)
      IntPtr root = GetAncestor(hwnd, 2);
      if (root != hwnd) {
        if (ev != 0x000A && ev != 0x000B) return;
        if (root == IntPtr.Zero) return;
        hwnd = root;
      }
      uint pid = 0;
      GetWindowThreadProcessId(hwnd, out pid);
      IntPtr ownerChk = Interlocked.CompareExchange(ref _dwmOwnerHwnd, IntPtr.Zero, IntPtr.Zero);
      if (ownerChk != IntPtr.Zero && (!IsWindow(ownerChk) || !IsWindowVisible(ownerChk))) {
        if (Interlocked.Exchange(ref _dwmOwnerHwnd, IntPtr.Zero) != IntPtr.Zero && _pumpHwnd != IntPtr.Zero) {
          long cGen = Interlocked.Increment(ref _dwmLatestGen);
          PostMessage(_pumpHwnd, 0x8002, new IntPtr(unchecked((int)cGen)), IntPtr.Zero);
        }
      }
      if (ParentPid > 0 && pid == (uint)ParentPid) return;

      if (ev == 0x000A) { // EVENT_SYSTEM_MOVESIZESTART
        _interactiveMoveHwnd = hwnd;
        _interactiveMoveStartedAtMs = NowMs();
        _interactiveMoveScreen = GetScreenCoords(hwnd);
        _interactiveMoveActive = true;
        _interactiveMoveDirty = true;
        lock (_wakeLock) {
          if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) _wakeTcs.TrySetResult(true);
        }
        return;
      }
      if (ev == 0x000B) { // EVENT_SYSTEM_MOVESIZEEND
        _interactiveMoveActive = false;
        _interactiveMoveHwnd = IntPtr.Zero;
        _interactiveMoveStartedAtMs = 0;
        _interactiveMoveDirty = true;
        _winEventDirty = true;
        lock (_wakeLock) {
          if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) _wakeTcs.TrySetResult(true);
        }
        return;
      }
      if (_interactiveMoveActive && hwnd == _interactiveMoveHwnd && (ev == 0x8001 || ev == 0x8003 || ev == 0x8017)) {
        _interactiveMoveActive = false;
        _interactiveMoveHwnd = IntPtr.Zero;
        _interactiveMoveStartedAtMs = 0;
        _interactiveMoveDirty = true;
      }
      // During active drag/move, do not churn window list on transient preview/Snap Assist objects
      if (_interactiveMoveActive) return;

      _winEventDirty = true;
      lock (_wakeLock) {
        if (_coalesceTimer == null) {
          _coalesceTimer = new System.Threading.Timer(_ => {
            lock (_wakeLock) {
              if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) {
                _wakeTcs.TrySetResult(true);
              }
            }
          }, null, 110, Timeout.Infinite);
        } else {
          try { _coalesceTimer.Change(110, Timeout.Infinite); } catch {}
        }
      }
    }

    private static void ClearAllDwmSlotsInternal() {
      for (int i = 0; i < 4; i++) {
        if (_slotThumbs[i] != IntPtr.Zero) {
          try { DwmUnregisterThumbnail(_slotThumbs[i]); } catch {}
          _slotThumbs[i] = IntPtr.Zero;
        }
        _slotSrcHwnds[i] = IntPtr.Zero;
        _slotPosSigs[i] = null;
        if (_slotHwnds[i] != IntPtr.Zero) {
          try { ShowWindow(_slotHwnds[i], 0); } catch {}
        }
      }
    }

    private static void ApplyDwmSyncOnPumpThread(long postedGen) {
      DwmSlotRequest[] reqs;
      long reqGen;
      IntPtr ownerHwnd;
      lock (_dwmLock) {
        reqs = _pendingDwmReqs ?? new DwmSlotRequest[0];
        reqGen = _dwmPendingGen;
        ownerHwnd = _dwmOwnerHwnd;
      }
      long liveGen = Interlocked.Read(ref _dwmLatestGen);
      if (reqGen != liveGen || (postedGen > 0 && reqGen != postedGen)) {
        // Newer sync superseded this queued message; never wipe the newer sync's slots/results
        _dwmSyncDone.Set();
        return;
      }
      if (ownerHwnd != IntPtr.Zero && (!IsWindow(ownerHwnd) || !IsWindowVisible(ownerHwnd))) {
        ClearAllDwmSlotsInternal();
        lock (_dwmLock) {
          _lastDwmResults = new DwmSlotResult[0];
          _dwmLastResultGen = 0;
        }
        _dwmSyncDone.Set();
        return;
      }
      var results = new List<DwmSlotResult>(reqs.Length);
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      try {
        if (hDef != IntPtr.Zero) { try { SetThreadDesktop(hDef); } catch {} }

        for (int i = 0; i < 4; i++) {
          if (Interlocked.Read(ref _dwmLatestGen) != reqGen) {
            return;
          }
          if (ownerHwnd != IntPtr.Zero && (!IsWindow(ownerHwnd) || !IsWindowVisible(ownerHwnd))) {
            ClearAllDwmSlotsInternal();
            lock (_dwmLock) {
              _lastDwmResults = new DwmSlotResult[0];
              _dwmLastResultGen = 0;
            }
            return;
          }
          if (i >= reqs.Length || reqs[i] == null || _slotHwnds[i] == IntPtr.Zero) {
            if (_slotThumbs[i] != IntPtr.Zero) {
              try { DwmUnregisterThumbnail(_slotThumbs[i]); } catch {}
              _slotThumbs[i] = IntPtr.Zero;
            }
            _slotSrcHwnds[i] = IntPtr.Zero;
            _slotPosSigs[i] = null;
            if (_slotHwnds[i] != IntPtr.Zero) ShowWindow(_slotHwnds[i], 0);
            continue;
          }
          DwmSlotRequest req = reqs[i];
          IntPtr src = new IntPtr(req.Hwnd);
          if (src == IntPtr.Zero || !IsWindow(src)) {
            if (_slotThumbs[i] != IntPtr.Zero) { try { DwmUnregisterThumbnail(_slotThumbs[i]); } catch {} _slotThumbs[i] = IntPtr.Zero; }
            _slotSrcHwnds[i] = IntPtr.Zero;
            _slotPosSigs[i] = null;
            ShowWindow(_slotHwnds[i], 0);
            results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = false, Reason = "invalid" });
            continue;
          }
          if (IsIconic(src)) {
            if (_slotThumbs[i] != IntPtr.Zero) { try { DwmUnregisterThumbnail(_slotThumbs[i]); } catch {} _slotThumbs[i] = IntPtr.Zero; }
            _slotSrcHwnds[i] = IntPtr.Zero;
            _slotPosSigs[i] = null;
            ShowWindow(_slotHwnds[i], 0);
            results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = false, Reason = "minimized" });
            continue;
          }
          IntPtr thumbId = (_slotSrcHwnds[i] == src && _slotThumbs[i] != IntPtr.Zero) ? _slotThumbs[i] : IntPtr.Zero;
          if (thumbId == IntPtr.Zero) {
            if (_slotThumbs[i] != IntPtr.Zero) {
              try { DwmUnregisterThumbnail(_slotThumbs[i]); } catch {}
              _slotThumbs[i] = IntPtr.Zero;
            }
            int hr = DwmRegisterThumbnail(_slotHwnds[i], src, out thumbId);
            if (hr != 0 || thumbId == IntPtr.Zero) {
              _slotSrcHwnds[i] = IntPtr.Zero;
              _slotPosSigs[i] = null;
              ShowWindow(_slotHwnds[i], 0);
              results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = false, Reason = "protected" });
              continue;
            }
          }
          PSIZE srcSz = new PSIZE();
          int hrSz = DwmQueryThumbnailSourceSize(thumbId, out srcSz);
          if (hrSz != 0 || srcSz.cx <= 0 || srcSz.cy <= 0) {
            try { DwmUnregisterThumbnail(thumbId); } catch {}
            _slotThumbs[i] = IntPtr.Zero;
            _slotSrcHwnds[i] = IntPtr.Zero;
            _slotPosSigs[i] = null;
            ShowWindow(_slotHwnds[i], 0);
            results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = false, Reason = "unavailable" });
            continue;
          }
          _slotThumbs[i] = thumbId;
          _slotSrcHwnds[i] = src;
          int sw = Math.Max(4, req.W);
          int sh = Math.Max(4, req.H);
          double scale = Math.Min((double)sw / srcSz.cx, (double)sh / srcSz.cy);
          int dw = Math.Max(1, (int)Math.Round(srcSz.cx * scale));
          int dh = Math.Max(1, (int)Math.Round(srcSz.cy * scale));
          int dx = (sw - dw) / 2;
          int dy = (sh - dh) / 2;
          int rad = Math.Max(0, Math.Min(req.Radius, Math.Min(dw, dh) / 2));
          string posSig = req.X + "|" + req.Y + "|" + sw + "|" + sh + "|" + dw + "|" + dh + "|" + rad;
          if (_slotPosSigs[i] != posSig) {
            SetWindowPos(_slotHwnds[i], new IntPtr(-1), req.X, req.Y, sw, sh, 0x0010 | 0x0004);
            IntPtr rgn = (rad > 0)
              ? CreateRoundRectRgn(dx, dy, dx + dw + 1, dy + dh + 1, rad * 2, rad * 2)
              : CreateRectRgn(dx, dy, dx + dw + 1, dy + dh + 1);
            if (rgn != IntPtr.Zero) {
              if (SetWindowRgn(_slotHwnds[i], rgn, IsWindowVisible(_slotHwnds[i])) == 0) DeleteObject(rgn);
            }
            DWM_THUMBNAIL_PROPERTIES props = new DWM_THUMBNAIL_PROPERTIES();
            props.dwFlags = 0x1 | 0x4 | 0x8 | 0x10;
            props.rcDestination = new RECT { L = dx, T = dy, R = dx + dw, B = dy + dh };
            props.opacity = 255;
            props.fVisible = true;
            props.fSourceClientAreaOnly = false;
            int hrUpd = DwmUpdateThumbnailProperties(thumbId, ref props);
            if (hrUpd != 0) {
              try { DwmUnregisterThumbnail(thumbId); } catch {}
              _slotThumbs[i] = IntPtr.Zero;
              _slotSrcHwnds[i] = IntPtr.Zero;
              _slotPosSigs[i] = null;
              ShowWindow(_slotHwnds[i], 0);
              results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = false, Reason = "update_failed_" + hrUpd });
              continue;
            }
            _slotPosSigs[i] = posSig;
          }
          if (Interlocked.Read(ref _dwmLatestGen) != reqGen) {
            return;
          }
          if (ownerHwnd != IntPtr.Zero && (!IsWindow(ownerHwnd) || !IsWindowVisible(ownerHwnd))) {
            ClearAllDwmSlotsInternal();
            lock (_dwmLock) {
              _lastDwmResults = new DwmSlotResult[0];
              _dwmLastResultGen = 0;
            }
            return;
          }
          SetWindowPos(_slotHwnds[i], new IntPtr(-1), req.X, req.Y, sw, sh, 0x0001 | 0x0002 | 0x0010 | 0x0040); // SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE | SWP_SHOWWINDOW
          results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = true, Reason = "ok", SrcW = srcSz.cx, SrcH = srcSz.cy });
        }
        lock (_dwmLock) {
          _lastDwmResults = results.ToArray();
          _dwmLastResultGen = reqGen;
        }
      } finally {
        if (hDef != IntPtr.Zero) { try { CloseDesktop(hDef); } catch {} }
        _dwmSyncDone.Set();
      }
    }

    private static void ClearDwmOnPumpThread(long clearGen) {
      if (clearGen <= 0 || Interlocked.Read(ref _dwmLatestGen) <= clearGen) {
        ClearAllDwmSlotsInternal();
        lock (_dwmLock) {
          _lastDwmResults = new DwmSlotResult[0];
          _dwmLastResultGen = 0;
        }
      }
      _dwmClearDone.Set();
    }

    public static void StartEventPump() {
      if (_pumpThread != null) return;
      _pumpThread = new Thread(() => {
        IntPtr hDef = IntPtr.Zero;
        try {
          hDef = OpenDesktop("Default", 0, false, 0x01FF);
          if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);
          // Per-Monitor V2 DPI context for accurate physical monitor, AppBar, and cursor coordinates.
          try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
          CleanupOrphanedMeNotchAppBars();
          _wndProcRef = new WndProcDelegate(SlotWndProc);
          IntPtr hInst = GetModuleHandle(null);
          WNDCLASSEXW wc = new WNDCLASSEXW();
          wc.cbSize = (uint)Marshal.SizeOf(typeof(WNDCLASSEXW));
          wc.lpfnWndProc = _wndProcRef;
          wc.hInstance = hInst;
          wc.hbrBackground = CreateSolidBrush(0x0016120E); // Opaque dark backing so DWM thumbnails never bleed background
          wc.lpszClassName = "MeNotchDwmSlotCls";
          RegisterClassExW(ref wc);

          // WS_EX_TOPMOST (0x8) | WS_EX_TRANSPARENT (0x20) | WS_EX_TOOLWINDOW (0x80) | WS_EX_NOACTIVATE (0x08000000)
          uint ex = 0x080000A8u;
          uint st = 0x80000000u; // WS_POPUP
          _wmTaskbarCreated = RegisterWindowMessageW("TaskbarCreated");
          _pumpHwnd = CreateWindowExW(ex, "MeNotchDwmSlotCls", "MeNotchPump", st, -32000, -32000, 1, 1, IntPtr.Zero, IntPtr.Zero, hInst, IntPtr.Zero);
          if (_pumpHwnd != IntPtr.Zero) {
            try {
              APPBARDATA abd = new APPBARDATA();
              abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
              abd.hWnd = _pumpHwnd;
              abd.uCallbackMessage = 0x8003;
              if (SHAppBarMessage(0, ref abd) != UIntPtr.Zero) _abRegistered = true; // ABM_NEW for instant ABN_FULLSCREENAPP
            } catch {}
          }
          for (int i = 0; i < 4; i++) {
            _slotHwnds[i] = CreateWindowExW(ex, "MeNotchDwmSlotCls", "MeNotchDwmSlot", st, -32000, -32000, 10, 10, IntPtr.Zero, IntPtr.Zero, hInst, IntPtr.Zero);
          }
          _winEventProcRef = new WinEventDelegate(WinEventCallback);
          _fgHook = SetWinEventHook(0x0003, 0x0003, IntPtr.Zero, _winEventProcRef, 0, 0, 0x0002); // EVENT_SYSTEM_FOREGROUND
          _moveSizeHook = SetWinEventHook(0x000A, 0x000B, IntPtr.Zero, _winEventProcRef, 0, 0, 0x0002); // MOVESIZESTART..END
          _minHook = SetWinEventHook(0x0016, 0x0017, IntPtr.Zero, _winEventProcRef, 0, 0, 0x0002); // MINIMIZESTART..END
          _objHook = SetWinEventHook(0x8000, 0x8003, IntPtr.Zero, _winEventProcRef, 0, 0, 0x0002); // CREATE..HIDE only (excludes LOCATION/NAME/VALUE spam)
          _cloakHook = SetWinEventHook(0x8017, 0x8018, IntPtr.Zero, _winEventProcRef, 0, 0, 0x0002); // CLOAKED..UNCLOAKED
          if (_rawMouseWanted && _pumpHwnd != IntPtr.Zero) {
            ApplyRawMouseWatchOnPumpThread(_pumpHwnd, true);
          }
          MSG m;
          while (GetMessageW(out m, IntPtr.Zero, 0, 0) > 0) {
            TranslateMessage(ref m);
            DispatchMessageW(ref m);
          }
          ApplyRawMouseWatchOnPumpThread(_pumpHwnd, false);
          if (_rawInputBuf != IntPtr.Zero) {
            try { Marshal.FreeHGlobal(_rawInputBuf); } catch {}
            _rawInputBuf = IntPtr.Zero;
            _rawInputBufSize = 0;
          }
        } catch {} finally {
          if (hDef != IntPtr.Zero) { try { CloseDesktop(hDef); } catch {} }
        }
      });
      _pumpThread.SetApartmentState(ApartmentState.STA);
      _pumpThread.IsBackground = true;
      _pumpThread.Start();
      StartPkgRegistryWatch();
    }

    private static void StartPkgRegistryWatch() {
      if (_pkgWatchThread != null) return;
      _pkgWatchThread = new Thread(() => {
        IntPtr hKey = IntPtr.Zero;
        AutoResetEvent ev = null;
        try {
          IntPtr hkcu = new IntPtr(unchecked((int)0x80000001));
          string subKey = @"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages";
          if (RegOpenKeyExW(hkcu, subKey, 0, 0x0010 /* KEY_NOTIFY */, out hKey) != 0 || hKey == IntPtr.Zero) return;
          ev = new AutoResetEvent(false);
          while (!_shutdownRestored) {
            IntPtr hWait = ev.SafeWaitHandle.DangerousGetHandle();
            int rc = RegNotifyChangeKeyValue(hKey, true, 0x0001u | 0x0004u /* NAME | LAST_SET */, hWait, true);
            if (rc != 0) break;
            while (!_shutdownRestored) {
              if (ev.WaitOne(1500)) {
                _pkgCatalogDirty = true;
                lock (_wakeLock) {
                  if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) {
                    _wakeTcs.TrySetResult(true);
                  }
                }
                break;
              }
            }
          }
        } catch {}
        finally {
          if (ev != null) { try { ev.Dispose(); } catch {} }
          if (hKey != IntPtr.Zero) { try { RegCloseKey(hKey); } catch {} }
        }
      });
      _pkgWatchThread.IsBackground = true;
      _pkgWatchThread.Start();
    }

    public static bool ConsumePkgCatalogDirty() {
      if (!_pkgCatalogDirty) return false;
      _pkgCatalogDirty = false;
      return true;
    }

    // ABN_FULLSCREENAPP is sent directly by Explorer to our AppBar pump. It
    // covers F11/borderless applications which do not always update
    // SHQueryUserNotificationState promptly (or at all on some Windows 11
    // builds).  The manager still receives the foreground monitor separately.
    public static bool IsAppBarFullscreenActive() {
      return _abFullscreenActive;
    }

    public static void WakeMainLoop() {
      lock (_wakeLock) {
        if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) {
          _wakeTcs.TrySetResult(true);
        }
      }
    }

    public static void EnqueueAsyncJson(string jsonLine) {
      if (string.IsNullOrEmpty(jsonLine)) return;
      _asyncOutQueue.Enqueue(jsonLine);
      WakeMainLoop();
    }

    public static string[] DrainAsyncJson() {
      if (_asyncOutQueue.IsEmpty) return new string[0];
      var list = new List<string>();
      string item;
      while (_asyncOutQueue.TryDequeue(out item)) {
        if (!string.IsNullOrEmpty(item)) list.Add(item);
      }
      return list.ToArray();
    }

    public static void ExtendNativeShownCooldown(long extraMs) {
      long target = NowMs() + Math.Max(0L, extraMs);
      while (true) {
        long cur = Interlocked.Read(ref _nativeShownCooldownTicks);
        if (target <= cur) break;
        if (Interlocked.CompareExchange(ref _nativeShownCooldownTicks, target, cur) == cur) break;
      }
    }

    public static bool IsShellOverlayOpen() {
      bool found = false;
      try {
        Func<IntPtr, string> procLower = (IntPtr w) => {
          try {
            uint pId = 0;
            GetWindowThreadProcessId(w, out pId);
            if (pId == 0) return "";
            IntPtr hP = OpenProcess(0x1000u, false, pId);
            if (hP == IntPtr.Zero) return "";
            try {
              var sb = new System.Text.StringBuilder(512);
              int sz = sb.Capacity;
              if (QueryFullProcessImageName(hP, 0, sb, ref sz)) {
                return System.IO.Path.GetFileNameWithoutExtension(sb.ToString()).ToLowerInvariant();
              }
            } finally { CloseHandle(hP); }
          } catch {}
          return "";
        };
        Func<IntPtr, bool> isCloaked = (IntPtr w) => {
          try {
            int cl = 0;
            return (DwmGetWindowAttribute(w, 14, out cl, 4) == 0 && cl != 0);
          } catch { return false; }
        };
        IntPtr fg = GetForegroundWindow();
        if (fg != IntPtr.Zero) {
          string fgProc = procLower(fg);
          if (fgProc == "startmenuexperiencehost" || fgProc == "searchhost" || fgProc == "shellexperiencehost") {
            return true;
          }
        }
        EnumWindows((w, lp) => {
          if (w == IntPtr.Zero || !IsWindowVisible(w)) return true;
          if (isCloaked(w)) return true;
          string p = procLower(w);
          if (p == "startmenuexperiencehost" || p == "searchhost" || p == "shellexperiencehost") {
            var sbC = new System.Text.StringBuilder(64);
            GetClassName(w, sbC, 64);
            string cls = sbC.ToString();
            if (cls == "Windows.UI.Core.CoreWindow" || cls == "ApplicationFrameWindow" || cls.IndexOf("Start", StringComparison.OrdinalIgnoreCase) >= 0) {
              found = true;
              return false;
            }
          }
          return true;
        }, IntPtr.Zero);
      } catch {}
      return found;
    }

    public static System.Threading.Tasks.Task<bool> WaitForWinEventAsync(int timeoutMs) {
      lock (_wakeLock) {
        if (_winEventDirty || !_asyncOutQueue.IsEmpty) return System.Threading.Tasks.Task.FromResult(true);
        _wakeTcs = new System.Threading.Tasks.TaskCompletionSource<bool>();
        var tcs = _wakeTcs;
        var t = new System.Threading.Timer(_ => { try { tcs.TrySetResult(false); } catch {} }, null, Math.Max(10, timeoutMs), Timeout.Infinite);
        tcs.Task.ContinueWith(_ => { try { t.Dispose(); } catch {} });
        return tcs.Task;
      }
    }

    private static void PumpThreadMessages() {
      MSG msg;
      while (PeekMessageW(out msg, IntPtr.Zero, 0, 0, 1)) {
        TranslateMessage(ref msg);
        DispatchMessageW(ref msg);
      }
    }

    private static void ClearAppBarsInternalOnPumpThread() {
      lock (_abLock) {
        for (int i = 0; i < _appBarSlots.Count; i++) {
          var sl = _appBarSlots[i];
          if (sl == null || sl.Hwnd == IntPtr.Zero) continue;
          try {
            APPBARDATA abd = new APPBARDATA();
            abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
            abd.hWnd = sl.Hwnd;
            SHAppBarMessage(1, ref abd); // ABM_REMOVE
          } catch (Exception ex) {
            Console.Error.WriteLine("[MeNotch PS] ABM_REMOVE failed: " + ex.Message);
          }
          if (sl.OwnsWindow) {
            try { DestroyWindow(sl.Hwnd); } catch {}
          }
        }
        _appBarSlots.Clear();
      }
      PumpThreadMessages();
    }

    private static void ClearAppBarsOnPumpThread() {
      ClearAppBarsInternalOnPumpThread();
      lock (_abLock) { _lastAppBarResults = new AppBarResult[0]; }
      _hasModifiedWorkArea = false;
      _abSyncDone.Set();
    }

    private static bool RectEqualTol(RECT a, RECT b, int tol) {
      return Math.Abs(a.L - b.L) <= tol && Math.Abs(a.T - b.T) <= tol &&
             Math.Abs(a.R - b.R) <= tol && Math.Abs(a.B - b.B) <= tol;
    }

    private static bool TryFindMonitorForSpec(List<MONITORINFOEX> mons, AppBarSpec sp, out MONITORINFOEX matched) {
      matched = new MONITORINFOEX();
      if (mons == null || mons.Count == 0 || sp == null) return false;
      if (!string.IsNullOrEmpty(sp.Device)) {
        foreach (var cm in mons) {
          if (string.Equals(cm.szDevice, sp.Device, StringComparison.OrdinalIgnoreCase)) {
            matched = cm;
            return true;
          }
        }
      }
      int cx = sp.Left + (sp.Right - sp.Left) / 2;
      int cy = sp.Top + (sp.Bottom - sp.Top) / 2;
      foreach (var cm in mons) {
        if (cx >= cm.rcMonitor.L && cx < cm.rcMonitor.R && cy >= cm.rcMonitor.T && cy < cm.rcMonitor.B) {
          matched = cm;
          return true;
        }
      }
      foreach (var cm in mons) {
        if (sp.Left >= cm.rcMonitor.L - 4 && sp.Right <= cm.rcMonitor.R + 4 && sp.Top >= cm.rcMonitor.T - 4 && sp.Bottom <= cm.rcMonitor.B + 4) {
          matched = cm;
          return true;
        }
      }
      return false;
    }

    private static bool VerifyAppBarWorkArea(MONITORINFOEX matched, uint edge, int wantH, RECT reqRc) {
      int gotH = Math.Abs(reqRc.B - reqRc.T);
      if (gotH < Math.Max(18, wantH - 4) || gotH > (wantH + 4)) return false;
      if (reqRc.L < matched.rcMonitor.L - 4 || reqRc.R > matched.rcMonitor.R + 4) return false;
      if (edge == 1u) {
        return Math.Abs(matched.rcWork.T - reqRc.B) <= 4 &&
               matched.rcWork.T > matched.rcMonitor.T + 10 &&
               matched.rcWork.T < matched.rcMonitor.B - 64;
      }
      return Math.Abs(matched.rcWork.B - reqRc.T) <= 4 &&
             matched.rcWork.B < matched.rcMonitor.B - 10 &&
             matched.rcWork.B > matched.rcMonitor.T + 64;
    }

    private static void ApplyAppBarsOnPumpThread() {
      AppBarSpec[] specs;
      lock (_abLock) { specs = _pendingAppBarSpecs ?? new AppBarSpec[0]; }
      bool needReregister = (Interlocked.Exchange(ref _appBarsNeedReregister, 0) != 0);
      bool extPosChanged = _abExternalPosChanged || needReregister;
      _abExternalPosChanged = false;
      IntPtr oldDpi = IntPtr.Zero;
      try { oldDpi = SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) { try { SetThreadDesktop(hDef); } catch {} }
      _suppressSelfAppBarNotify = true;
      _suppressSelfAppBarUntilMs = NowMs() + 2200L;
      try {
        List<AppBarSlot> existingSlots;
        lock (_abLock) { existingSlots = new List<AppBarSlot>(_appBarSlots); }

        var preMons = new List<MONITORINFOEX>();
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr hm, IntPtr dc, ref RECT rc, IntPtr data) => {
          MONITORINFOEX mi = new MONITORINFOEX();
          mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
          if (GetMonitorInfo(hm, ref mi)) preMons.Add(mi);
          return true;
        }, IntPtr.Zero);

        var nextSlots = new List<AppBarSlot>(specs.Length);
        var results = new List<AppBarResult>(specs.Length);
        IntPtr hInst = GetModuleHandle(null);
        bool anyMutated = false;

        // Diff existing AppBar slots against incoming specs so unchanged displays never churn
        var consumedExisting = new HashSet<int>();
        for (int i = 0; i < specs.Length; i++) {
          var sp = specs[i];
          if (sp == null || (sp.Right - sp.Left) < 100 || (sp.Bottom - sp.Top) < 20) {
            results.Add(new AppBarResult { Device = (sp != null && sp.Device != null) ? sp.Device : "", ReservedConfirmed = false, Reason = "invalid_spec" });
            continue;
          }

          int matchIdx = -1;
          for (int j = 0; j < existingSlots.Count; j++) {
            if (consumedExisting.Contains(j)) continue;
            var sl = existingSlots[j];
            if (sl == null || sl.Spec == null || sl.Hwnd == IntPtr.Zero || !IsWindow(sl.Hwnd)) continue;
            bool sameDev = !string.IsNullOrEmpty(sp.Device) && string.Equals(sl.Spec.Device, sp.Device, StringComparison.OrdinalIgnoreCase);
            bool sameEdge = sl.Spec.Edge == sp.Edge;
            if (string.IsNullOrEmpty(sp.Device) && string.IsNullOrEmpty(sl.Spec.Device))
              sameDev = sl.Spec.Left == sp.Left && sl.Spec.Top == sp.Top && sl.Spec.Right == sp.Right && sl.Spec.Bottom == sp.Bottom;
            if (sameDev && sameEdge) {
              matchIdx = j;
              break;
            }
          }

          AppBarSlot reuseSlot = (matchIdx >= 0) ? existingSlots[matchIdx] : null;
          if (reuseSlot != null) {
            consumedExisting.Add(matchIdx);
            bool sameRect = reuseSlot.Spec.Left == sp.Left && reuseSlot.Spec.Top == sp.Top &&
              reuseSlot.Spec.Right == sp.Right && reuseSlot.Spec.Bottom == sp.Bottom;
            if (sameRect && reuseSlot.HasCommittedRc && !extPosChanged) {
              MONITORINFOEX matchedPre;
              bool hasPre = TryFindMonitorForSpec(preMons, sp, out matchedPre);
              bool displacedFromEdge = (sp.Edge == 1u)
                ? (Math.Abs(reuseSlot.CommittedRc.T - sp.Top) > 4)
                : (Math.Abs(reuseSlot.CommittedRc.B - sp.Bottom) > 4);
              int reqThickness = Math.Abs(sp.Bottom - sp.Top);
              bool alreadyOk = hasPre && !displacedFromEdge &&
                VerifyAppBarWorkArea(matchedPre, sp.Edge, reqThickness, reuseSlot.CommittedRc);
              if (alreadyOk) {
                nextSlots.Add(reuseSlot);
                results.Add(new AppBarResult {
                  Device = matchedPre.szDevice ?? sp.Device ?? "",
                  MonL = matchedPre.rcMonitor.L, MonT = matchedPre.rcMonitor.T, MonR = matchedPre.rcMonitor.R, MonB = matchedPre.rcMonitor.B,
                  ReqL = reuseSlot.CommittedRc.L, ReqT = reuseSlot.CommittedRc.T, ReqR = reuseSlot.CommittedRc.R, ReqB = reuseSlot.CommittedRc.B,
                  ActL = matchedPre.rcWork.L, ActT = matchedPre.rcWork.T, ActR = matchedPre.rcWork.R, ActB = matchedPre.rcWork.B,
                  ReservedConfirmed = true,
                  Hwnd = reuseSlot.Hwnd.ToInt64(),
                  Reason = ""
                });
                continue;
              }
            }
          }

          anyMutated = true;
          IntPtr hw = IntPtr.Zero;
          bool ownsHw = false;

          if (reuseSlot != null && reuseSlot.Hwnd != IntPtr.Zero && IsWindow(reuseSlot.Hwnd)) {
            hw = reuseSlot.Hwnd;
            ownsHw = reuseSlot.OwnsWindow;
            if (needReregister) {
              try {
                APPBARDATA abdReg = new APPBARDATA();
                abdReg.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
                abdReg.hWnd = hw;
                abdReg.uCallbackMessage = 0x8010;
                SHAppBarMessage(0, ref abdReg); // Re-register with restarted Explorer
              } catch {}
            }
          } else {
            // Register our empty-region MeNotchAppBar slot HWND sized strictly to the reservation rect
            // so Win32 HWND minimum height never conflates with a slim bar/dock reservation.
            hw = CreateWindowExW(0x080000A8u, "MeNotchDwmSlotCls", "MeNotchAppBar", 0x90000000u,
              sp.Left, sp.Top, sp.Right - sp.Left, sp.Bottom - sp.Top, IntPtr.Zero, IntPtr.Zero, hInst, IntPtr.Zero);
            if (hw == IntPtr.Zero) {
              results.Add(new AppBarResult { Device = sp.Device ?? "", ReservedConfirmed = false, Reason = "create_window_failed" });
              continue;
            }
            IntPtr emptyRgn = CreateRectRgn(0, 0, 0, 0);
            if (emptyRgn != IntPtr.Zero && SetWindowRgn(hw, emptyRgn, false) == 0) {
              DeleteObject(emptyRgn);
            }
            APPBARDATA abdSlot = new APPBARDATA();
            abdSlot.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
            abdSlot.hWnd = hw;
            abdSlot.uCallbackMessage = 0x8010;
            if (SHAppBarMessage(0, ref abdSlot) == UIntPtr.Zero) {
              DestroyWindow(hw);
              results.Add(new AppBarResult { Device = sp.Device ?? "", ReservedConfirmed = false, Reason = "abm_new_failed" });
              continue;
            }
            ownsHw = true;
          }

          APPBARDATA abd = new APPBARDATA();
          abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
          abd.hWnd = hw;
          abd.uEdge = (sp.Edge == 1u) ? 1u : 3u;
          int reqH = sp.Bottom - sp.Top;
          abd.rc = new RECT { L = sp.Left, T = sp.Top, R = sp.Right, B = sp.Bottom };
          SHAppBarMessage(2, ref abd); // ABM_QUERYPOS
          if (abd.uEdge == 1u) {
            abd.rc.B = abd.rc.T + reqH;
          } else {
            abd.rc.T = abd.rc.B - reqH;
          }
          SHAppBarMessage(3, ref abd); // ABM_SETPOS
          if (ownsHw) {
            SetWindowPos(hw, new IntPtr(1), abd.rc.L, abd.rc.T, Math.Max(1, abd.rc.R - abd.rc.L), Math.Max(1, abd.rc.B - abd.rc.T), 0x0010);
          }
          PumpThreadMessages();
          var slotObj = new AppBarSlot { Hwnd = hw, Spec = sp, OwnsWindow = ownsHw, CommittedRc = abd.rc, HasCommittedRc = true };
          nextSlots.Add(slotObj);
          results.Add(new AppBarResult {
            Device = sp.Device ?? "",
            ReqL = abd.rc.L, ReqT = abd.rc.T, ReqR = abd.rc.R, ReqB = abd.rc.B,
            ReservedConfirmed = false,
            Hwnd = hw.ToInt64(),
            Reason = ""
          });
        }

        // Remove only AppBar slots that are no longer present in specs
        bool anyRemoved = false;
        for (int j = 0; j < existingSlots.Count; j++) {
          if (consumedExisting.Contains(j)) continue;
          var oldSl = existingSlots[j];
          if (oldSl == null || oldSl.Hwnd == IntPtr.Zero) continue;
          anyMutated = true;
          anyRemoved = true;
          try {
            APPBARDATA abdRmOld = new APPBARDATA();
            abdRmOld.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
            abdRmOld.hWnd = oldSl.Hwnd;
            SHAppBarMessage(1, ref abdRmOld);
          } catch {}
          if (oldSl.OwnsWindow) {
            try { DestroyWindow(oldSl.Hwnd); } catch {}
          }
        }
        lock (_abLock) {
          _appBarSlots.Clear();
          _appBarSlots.AddRange(nextSlots);
        }

        // Verify newly added/updated slots against actual OS MONITORINFOEX.rcWork
        if (anyMutated && results.Exists(r => !r.ReservedConfirmed && r.Hwnd != 0)) {
          int[] waitSteps = new int[] { 120, 140, 160, 180 };
          for (int pass = 0; pass < waitSteps.Length; pass++) {
            PumpThreadMessages();
            Thread.Sleep(waitSteps[pass]);
            PumpThreadMessages();

            var curMons = new List<MONITORINFOEX>();
            EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr hm, IntPtr dc, ref RECT rc, IntPtr data) => {
              MONITORINFOEX mi = new MONITORINFOEX();
              mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
              if (GetMonitorInfo(hm, ref mi)) curMons.Add(mi);
              return true;
            }, IntPtr.Zero);

            bool allConfirmed = true;
            for (int i = 0; i < specs.Length; i++) {
              var sp = specs[i];
              var res = results[i];
              if (res.ReservedConfirmed || res.Hwnd == 0 || sp == null) continue;
              MONITORINFOEX matched;
              bool hasMatch = TryFindMonitorForSpec(curMons, sp, out matched);
              if (!hasMatch) {
                res.ReservedConfirmed = false;
                res.Reason = "monitor_not_found";
                allConfirmed = false;
              } else {
                res.Device = matched.szDevice ?? res.Device;
                res.MonL = matched.rcMonitor.L; res.MonT = matched.rcMonitor.T; res.MonR = matched.rcMonitor.R; res.MonB = matched.rcMonitor.B;
                res.ActL = matched.rcWork.L; res.ActT = matched.rcWork.T; res.ActR = matched.rcWork.R; res.ActB = matched.rcWork.B;
                RECT reqRc = new RECT { L = res.ReqL, T = res.ReqT, R = res.ReqR, B = res.ReqB };
                int wantH = Math.Abs(sp.Bottom - sp.Top);
                bool okEdge = VerifyAppBarWorkArea(matched, sp.Edge, wantH, reqRc);
                res.ReservedConfirmed = okEdge;
                res.Reason = okEdge ? "" : "workarea_mismatch_or_excessive";
                if (!okEdge) {
                  allConfirmed = false;
                  if (pass == 1) {
                    try {
                      APPBARDATA abdRe = new APPBARDATA();
                      abdRe.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
                      abdRe.hWnd = new IntPtr(res.Hwnd);
                      abdRe.uEdge = (sp.Edge == 1u) ? 1u : 3u;
                      int rH = sp.Bottom - sp.Top;
                      abdRe.rc = new RECT { L = sp.Left, T = sp.Top, R = sp.Right, B = sp.Bottom };
                      SHAppBarMessage(2, ref abdRe);
                      if (abdRe.uEdge == 1u) abdRe.rc.B = abdRe.rc.T + rH;
                      else abdRe.rc.T = abdRe.rc.B - rH;
                      SHAppBarMessage(3, ref abdRe);
                      res.ReqL = abdRe.rc.L; res.ReqT = abdRe.rc.T; res.ReqR = abdRe.rc.R; res.ReqB = abdRe.rc.B;
                      var matchSlot = nextSlots.Find(s => s.Hwnd.ToInt64() == res.Hwnd);
                      if (matchSlot != null) {
                        matchSlot.CommittedRc = abdRe.rc;
                        matchSlot.HasCommittedRc = true;
                        if (matchSlot.OwnsWindow) {
                          SetWindowPos(new IntPtr(res.Hwnd), new IntPtr(1), abdRe.rc.L, abdRe.rc.T, Math.Max(1, abdRe.rc.R - abdRe.rc.L), Math.Max(1, abdRe.rc.B - abdRe.rc.T), 0x0010);
                        }
                      }
                      PumpThreadMessages();
                    } catch {}
                  }
                }
              }
            }
            if (allConfirmed) break;
          }
        } else if (anyRemoved) {
          // When removing obsolete AppBar slots while keeping unchanged slots (e.g. releasing bottom dock while preserving top menu bar),
          // wait briefly for Explorer to restore rcWork and refresh the reused results' actualWork bounds.
          PumpThreadMessages();
          Thread.Sleep(120);
          PumpThreadMessages();
        }

        if (anyRemoved) {
          var postMons = new List<MONITORINFOEX>();
          EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr hm, IntPtr dc, ref RECT rc, IntPtr data) => {
            MONITORINFOEX mi = new MONITORINFOEX();
            mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
            if (GetMonitorInfo(hm, ref mi)) postMons.Add(mi);
            return true;
          }, IntPtr.Zero);
          for (int i = 0; i < specs.Length; i++) {
            var sp = specs[i];
            var res = results[i];
            if (sp == null || res == null) continue;
            MONITORINFOEX matchedPost;
            if (TryFindMonitorForSpec(postMons, sp, out matchedPost)) {
              res.Device = matchedPost.szDevice ?? res.Device;
              res.MonL = matchedPost.rcMonitor.L; res.MonT = matchedPost.rcMonitor.T; res.MonR = matchedPost.rcMonitor.R; res.MonB = matchedPost.rcMonitor.B;
              res.ActL = matchedPost.rcWork.L; res.ActT = matchedPost.rcWork.T; res.ActR = matchedPost.rcWork.R; res.ActB = matchedPost.rcWork.B;
              if (res.ReservedConfirmed) {
                RECT reqRc = new RECT { L = res.ReqL, T = res.ReqT, R = res.ReqR, B = res.ReqB };
                int wantH = Math.Abs(sp.Bottom - sp.Top);
                if (!VerifyAppBarWorkArea(matchedPost, sp.Edge, wantH, reqRc)) {
                  res.ReservedConfirmed = false;
                  res.Reason = "workarea_post_remove_mismatch";
                }
              }
            }
          }
        }

        for (int i = 0; i < specs.Length; i++) {
          var res = results[i];
          if (!res.ReservedConfirmed && res.Hwnd != 0) {
            IntPtr badHwnd = new IntPtr(res.Hwnd);
            AppBarSlot badSlot = null;
            lock (_abLock) {
              badSlot = _appBarSlots.Find(s => s.Hwnd == badHwnd);
              _appBarSlots.RemoveAll(s => s.Hwnd == badHwnd);
            }
            try {
              APPBARDATA abdRm = new APPBARDATA();
              abdRm.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
              abdRm.hWnd = badHwnd;
              SHAppBarMessage(1, ref abdRm);
            } catch {}
            if (badSlot == null || badSlot.OwnsWindow) {
              try { DestroyWindow(badHwnd); } catch {}
            }
            res.Hwnd = 0;
          }
        }
        bool anyOk = results.Exists(r => r.ReservedConfirmed);
        _hasModifiedWorkArea = anyOk;
        lock (_abLock) { _lastAppBarResults = results.ToArray(); }
        // SHAppBarMessage(ABM_SETPOS) notifies Explorer (ABN_POSCHANGED), which can wake
        // Shell_TrayWnd / Shell_SecondaryTrayWnd in auto-hide mode. Re-apply suppression once
        // and extend the monotonic cooldown so our own AppBar update never triggers a false fallback.
        if (_suppressNativePrimary || _suppressNativeSecondary) {
          Interlocked.Exchange(ref _nativeShownCooldownTicks, NowMs() + 1800L);
          try {
            IntPtr hpPost = FindWindow("Shell_TrayWnd", null);
            if (_suppressNativePrimary && hpPost != IntPtr.Zero && IsWindowVisible(hpPost)) {
              ApplyWindowShowState(hpPost, false);
            }
            if (_suppressNativeSecondary) {
              IntPtr hsPost = IntPtr.Zero;
              while ((hsPost = FindWindowEx(IntPtr.Zero, hsPost, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
                if (IsWindowVisible(hsPost)) ApplyWindowShowState(hsPost, false);
              }
            }
          } catch {}
        }
      } catch (Exception ex) {
        Console.Error.WriteLine("[MeNotch PS] ApplyAppBarsOnPumpThread failed: " + ex.Message);
        lock (_abLock) { _lastAppBarResults = new AppBarResult[0]; }
      } finally {
        if (hDef != IntPtr.Zero) { try { CloseDesktop(hDef); } catch {} }
        if (oldDpi != IntPtr.Zero) { try { SetThreadDpiAwarenessContext(oldDpi); } catch {} }
        _appBarDirty = false;
        _suppressSelfAppBarNotify = false;
        _suppressSelfAppBarUntilMs = NowMs() + 1800L;
        _abSyncDone.Set();
      }
    }

    public static AppBarResult[] SyncAppBars(AppBarSpec[] specs) {
      if (_pumpHwnd == IntPtr.Zero) return new AppBarResult[0];
      lock (_abLock) { _pendingAppBarSpecs = specs ?? new AppBarSpec[0]; }
      _abSyncDone.Reset();
      PostMessage(_pumpHwnd, 0x8004, IntPtr.Zero, IntPtr.Zero);
      _abSyncDone.Wait(2800);
      lock (_abLock) { return _lastAppBarResults ?? new AppBarResult[0]; }
    }

    public static int ClearAppBars() {
      int prevCount = 0;
      lock (_abLock) { prevCount = _appBarSlots.Count; }
      if (_pumpHwnd == IntPtr.Zero) return prevCount;
      _abSyncDone.Reset();
      PostMessage(_pumpHwnd, 0x8005, IntPtr.Zero, IntPtr.Zero);
      _abSyncDone.Wait(1000);
      return prevCount;
    }

    public static bool ConsumeAppBarDirty() {
      if (!_appBarDirty) return false;
      _appBarDirty = false;
      return true;
    }

    private static uint KeyFlags(byte vk, bool isUp) {
      uint f = isUp ? 2u : 0u;
      if (vk == 0x5B || vk == 0x5C || vk == 0x5D || vk == 0x2E || vk == 0x2D ||
          vk == 0x21 || vk == 0x22 || vk == 0x23 || vk == 0x24 ||
          (vk >= 0x25 && vk <= 0x28)) {
        f |= 0x0001u;
      }
      return f;
    }

    private static bool DispatchWinChordOnCurrentThread(byte[] vks, out uint sentCount, out string localReason) {
      sentCount = 0;
      localReason = "";
      try {
        AllowSetForegroundWindow(-1);
        var seq = new List<INPUT>();
        byte[] checkMods = new byte[] { 0xA0, 0xA1, 0xA2, 0xA3, 0xA4, 0xA5, 0x5B, 0x5C };
        foreach (byte mv in checkMods) {
          bool inChord = false;
          foreach (byte cv in vks) { if (cv == mv) { inChord = true; break; } }
          if (!inChord && (GetAsyncKeyState(mv) & 0x8000) != 0) {
            seq.Add(new INPUT { type = 1, U = new INPUTUNION { ki = new KEYBDINPUT { wVk = mv, wScan = (ushort)MapVirtualKeyW(mv, 0), dwFlags = KeyFlags(mv, true) } } });
          }
        }
        int downStart = seq.Count;
        for (int i = 0; i < vks.Length; i++) {
          byte vk = vks[i];
          seq.Add(new INPUT { type = 1, U = new INPUTUNION { ki = new KEYBDINPUT { wVk = vk, wScan = (ushort)MapVirtualKeyW(vk, 0), dwFlags = KeyFlags(vk, false) } } });
        }
        for (int i = vks.Length - 1; i >= 0; i--) {
          byte vk = vks[i];
          seq.Add(new INPUT { type = 1, U = new INPUTUNION { ki = new KEYBDINPUT { wVk = vk, wScan = (ushort)MapVirtualKeyW(vk, 0), dwFlags = KeyFlags(vk, true) } } });
        }
        int cbSize = Marshal.SizeOf(typeof(INPUT));
        uint sent = SendInput((uint)seq.Count, seq.ToArray(), cbSize);
        sentCount = sent;
        if (sent == (uint)seq.Count) return true;
        int err = Marshal.GetLastWin32Error();
        if (sent > (uint)downStart && sent < (uint)seq.Count) {
          var releaseSeq = new List<INPUT>();
          int downEnd = Math.Min((int)sent, downStart + vks.Length);
          for (int i = downEnd - 1; i >= downStart; i--) {
            byte vk = (byte)seq[i].U.ki.wVk;
            releaseSeq.Add(new INPUT { type = 1, U = new INPUTUNION { ki = new KEYBDINPUT { wVk = vk, wScan = (ushort)MapVirtualKeyW(vk, 0), dwFlags = KeyFlags(vk, true) } } });
          }
          if (releaseSeq.Count > 0) {
            try { SendInput((uint)releaseSeq.Count, releaseSeq.ToArray(), cbSize); } catch {}
          }
        }
        localReason = "sendinput_err_" + err + "_sent_" + sent + "_of_" + seq.Count + "_cb_" + cbSize;
        return false;
      } catch (Exception ex) {
        localReason = ex.Message;
        Console.Error.WriteLine("[MeNotch PS] SendWinChord failed: " + ex.Message);
        return false;
      }
    }

    public static bool SendWinChord(byte[] vks, out string reason) {
      reason = "";
      if (vks == null || vks.Length == 0) {
        reason = "empty_keys";
        return false;
      }
      bool ok = false;
      string localReason = "";
      int expiredFlag = 0;
      bool joined = RunOnDefaultDesktop(() => {
        if (System.Threading.Interlocked.CompareExchange(ref expiredFlag, 0, 0) != 0) { localReason = "expired_before_dispatch"; return; }
        uint sentCount;
        ok = DispatchWinChordOnCurrentThread(vks, out sentCount, out localReason);
      }, 650);
      if (!joined) { System.Threading.Interlocked.Exchange(ref expiredFlag, 1); if (string.IsNullOrEmpty(localReason)) localReason = "desktop_worker_timeout"; }
      reason = localReason;
      return ok;
    }

    private static bool IsStartMenuForeground() {
      IntPtr fg = GetForegroundWindow();
      if (fg == IntPtr.Zero) return false;
      uint pid = 0;
      GetWindowThreadProcessId(fg, out pid);
      string path = GetProcessPath(pid);
      string p = string.IsNullOrEmpty(path) ? "" : System.IO.Path.GetFileNameWithoutExtension(path).ToLowerInvariant();
      return p == "startmenuexperiencehost";
    }

    private static bool IsStartMenuVisibleUncloaked() {
      bool found = false;
      try {
        EnumWindows((w, lp) => {
          if (w == IntPtr.Zero || !IsWindowVisible(w)) return true;
          int cloaked = 0;
          try {
            if (DwmGetWindowAttribute(w, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
          } catch {}
          uint pid = 0;
          GetWindowThreadProcessId(w, out pid);
          string path = GetProcessPath(pid);
          string p = string.IsNullOrEmpty(path) ? "" : System.IO.Path.GetFileNameWithoutExtension(path).ToLowerInvariant();
          if (p == "startmenuexperiencehost") {
            var sbC = new System.Text.StringBuilder(64);
            GetClassName(w, sbC, 64);
            string cls = sbC.ToString();
            if (cls == "Windows.UI.Core.CoreWindow" || cls == "ApplicationFrameWindow" || cls.IndexOf("Start", StringComparison.OrdinalIgnoreCase) >= 0) {
              found = true;
              return false;
            }
          }
          return true;
        }, IntPtr.Zero);
      } catch {}
      return found;
    }

    private static bool IsStartMenuActive() {
      return IsStartMenuForeground() || IsStartMenuVisibleUncloaked();
    }

    public static string OpenStartMenu() {
      bool ok = false;
      string method = "";
      int expiredFlag = 0;
      bool joined = RunOnDefaultDesktop(() => {
        if (System.Threading.Interlocked.CompareExchange(ref expiredFlag, 0, 0) != 0) { ok = false; method = "expired_before_dispatch"; return; }
        bool wasOpenBefore = IsStartMenuActive();
        string chordWhy = "";
        uint sentCount = 0;
        if (DispatchWinChordOnCurrentThread(new byte[] { 0x5B }, out sentCount, out chordWhy)) {
          if (WaitUntil(() => IsStartMenuActive() != wasOpenBefore, 520)) {
            ok = true;
            method = wasOpenBefore ? "closed_winkey" : "opened_winkey";
          } else {
            ok = false;
            method = "start_winkey_dispatched_unconfirmed";
          }
          return;
        }
        // Only fall back to SC_TASKLIST if SendInput delivered 0 events
        if (sentCount > 0) {
          ok = false;
          method = chordWhy;
          return;
        }
        if (System.Threading.Interlocked.CompareExchange(ref expiredFlag, 0, 0) != 0) { ok = false; method = "expired_before_dispatch"; return; }
        IntPtr shellWnd = FindWindow("Shell_TrayWnd", null);
        if (shellWnd != IntPtr.Zero) {
          uint expPid = 0;
          GetWindowThreadProcessId(shellWnd, out expPid);
          if (expPid != 0) AllowSetForegroundWindow((int)expPid);
          AllowSetForegroundWindow(-1);
          bool pmSent = PostMessage(shellWnd, 0x0112, new IntPtr(0xF130), IntPtr.Zero);
          if (pmSent && WaitUntil(() => IsStartMenuActive() != wasOpenBefore, 420)) {
            ok = true;
            method = wasOpenBefore ? "closed_syscommand" : "opened_syscommand";
            return;
          }
        }
        ok = false;
        method = (shellWnd == IntPtr.Zero) ? ("shell_tray_unavailable:" + chordWhy) : ("start_menu_rejected:" + chordWhy);
      }, 1400);
      if (!joined) {
        System.Threading.Interlocked.Exchange(ref expiredFlag, 1);
        if (string.IsNullOrEmpty(method)) method = "start_worker_timeout";
      }
      return (ok ? "ok|" : "err|") + method;
    }

    public static bool IsInteractiveMoveActive() {
      if (!_interactiveMoveActive) return false;
      long ageMs = (_interactiveMoveStartedAtMs > 0) ? (NowMs() - _interactiveMoveStartedAtMs) : 0;
      if (ageMs > 15000L || (_interactiveMoveHwnd != IntPtr.Zero && !IsWindow(_interactiveMoveHwnd))) {
        _interactiveMoveActive = false;
        _interactiveMoveHwnd = IntPtr.Zero;
        _interactiveMoveStartedAtMs = 0;
        _interactiveMoveDirty = true;
        return false;
      }
      return true;
    }

    public static bool ConsumeInteractiveMoveDirty(out bool active, out string hwndStr, out string screenStr) {
      IsInteractiveMoveActive();
      active = _interactiveMoveActive;
      hwndStr = (_interactiveMoveHwnd != IntPtr.Zero) ? _interactiveMoveHwnd.ToInt64().ToString() : "";
      screenStr = _interactiveMoveScreen ?? "";
      if (!_interactiveMoveDirty) return false;
      _interactiveMoveDirty = false;
      return true;
    }

    public static bool ConsumeWinEventDirty() {
      if (!_winEventDirty) return false;
      _winEventDirty = false;
      return true;
    }

    public static bool ConsumeShellTaskbarRecreated() {
      if (!_shellTaskbarRecreated) return false;
      _shellTaskbarRecreated = false;
      return true;
    }

    public static bool ConsumeNativeTaskbarShown() {
      if (!_nativeTaskbarShown) return false;
      _nativeTaskbarShown = false;
      return true;
    }

    public static bool ConsumeNativeTaskbarShown(out bool isPrimary) {
      isPrimary = _nativeTaskbarShownPrimary;
      if (!_nativeTaskbarShown) return false;
      _nativeTaskbarShown = false;
      return true;
    }

    public static DwmSlotResult[] SyncDwmPreviews(DwmSlotRequest[] reqs, long reqGen = 0, IntPtr ownerHwnd = default(IntPtr)) {
      if (_pumpHwnd == IntPtr.Zero) return new DwmSlotResult[0];
      long nextGen = reqGen > 0 ? reqGen : Interlocked.Increment(ref _dwmLatestGen);
      lock (_dwmLock) {
        if (nextGen < Interlocked.Read(ref _dwmLatestGen)) return new DwmSlotResult[0];
        Interlocked.Exchange(ref _dwmLatestGen, nextGen);
        _pendingDwmReqs = reqs ?? new DwmSlotRequest[0];
        _dwmPendingGen = nextGen;
        _dwmOwnerHwnd = ownerHwnd;
      }
      _dwmSyncDone.Reset();
      PostMessage(_pumpHwnd, 0x8001, new IntPtr(unchecked((int)nextGen)), IntPtr.Zero);
      bool finished = _dwmSyncDone.Wait(260);
      lock (_dwmLock) {
        if (!finished || _dwmLastResultGen != nextGen || Interlocked.Read(ref _dwmLatestGen) != nextGen) {
          return new DwmSlotResult[0];
        }
        return _lastDwmResults ?? new DwmSlotResult[0];
      }
    }

    public static void ClearDwmPreviews(long clearGen = 0) {
      if (_pumpHwnd == IntPtr.Zero) return;
      long nextGen = clearGen > 0 ? clearGen : Interlocked.Increment(ref _dwmLatestGen);
      lock (_dwmLock) {
        if (nextGen >= Interlocked.Read(ref _dwmLatestGen)) {
          Interlocked.Exchange(ref _dwmLatestGen, nextGen);
        }
        _pendingDwmReqs = new DwmSlotRequest[0];
        _dwmOwnerHwnd = IntPtr.Zero;
      }
      _dwmClearDone.Reset();
      PostMessage(_pumpHwnd, 0x8002, new IntPtr(unchecked((int)nextGen)), IntPtr.Zero);
      _dwmClearDone.Wait(180);
    }

    public static bool QueryRecycleBin(out long itemCount, out long totalBytes, out int hr) {
      itemCount = 0;
      totalBytes = 0;
      hr = 0;
      try {
        var info = new SHQUERYRBINFO();
        info.cbSize = Marshal.SizeOf(typeof(SHQUERYRBINFO));
        hr = SHQueryRecycleBinW(null, ref info);
        if (hr == 0) {
          itemCount = info.i64NumItems;
          totalBytes = info.i64Size;
          return true;
        }
      } catch (Exception ex) {
        Console.Error.WriteLine("[MeNotch PS] QueryRecycleBin error: " + ex.Message);
        hr = -1;
      }
      return false;
    }

    public static int EmptyRecycleBin(bool noConfirm) {
      try {
        uint flags = 0x00000002 | 0x00000004; // SHERB_NOPROGRESSUI | SHERB_NOSOUND
        if (noConfirm) flags |= 0x00000001; // SHERB_NOCONFIRMATION
        return SHEmptyRecycleBinW(IntPtr.Zero, null, flags);
      } catch (Exception ex) {
        Console.Error.WriteLine("[MeNotch PS] EmptyRecycleBin error: " + ex.Message);
        return -1;
      }
    }

    public static bool IsTaskbarWindow(IntPtr hWnd) {
      if (hWnd == IntPtr.Zero) return false;
      if (!IsWindowVisible(hWnd)) return false;

      // 0. Exclude MeNotch's own Electron dock/HUD windows strictly by owning PID (never by window title!)
      uint ownPid = 0;
      GetWindowThreadProcessId(hWnd, out ownPid);
      if (ParentPid > 0 && ownPid == (uint)ParentPid) return false;

      // 1. Check title
      var sbT = new System.Text.StringBuilder(256);
      GetWindowText(hWnd, sbT, 256);
      string t = sbT.ToString().Trim();
      if (string.IsNullOrEmpty(t)) return false;
      if (t == "Program Manager" || t == "Windows Input Experience" || t == "MeNotch Custom Taskbar Dock" || t == "MeNotch") return false;

      // 2. Check window class
      var sbC = new System.Text.StringBuilder(128);
      GetClassName(hWnd, sbC, 128);
      string cls = sbC.ToString();
      if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd" ||
          cls == "EdgeUiInputTopWndClass" || cls == "Windows.UI.Core.CoreWindow" || cls == "TopLevelWindowForOverflowXamlIsland") return false;

      // 3. Check extended window style (WS_EX_TOOLWINDOW vs WS_EX_APPWINDOW)
      int exStyle = GetWindowLong(hWnd, -20); // GWL_EXSTYLE
      bool isTool = (exStyle & 0x00000080) != 0; // WS_EX_TOOLWINDOW
      bool isApp = (exStyle & 0x00040000) != 0;  // WS_EX_APPWINDOW
      if (isTool && !isApp) return false;

      // 3b. Drop WS_EX_LAYERED windows with alpha == 0 (invisible helper windows)
      if ((exStyle & 0x00080000) != 0) {
        uint cKey = 0; byte alpha = 255; uint lwFlags = 0;
        if (GetLayeredWindowAttributes(hWnd, out cKey, out alpha, out lwFlags) && (lwFlags & 0x02) != 0 && alpha == 0) {
          return false;
        }
      }

      // 4. Check owner window
      IntPtr owner = GetWindow(hWnd, 4); // GW_OWNER
      if (owner != IntPtr.Zero && !isApp) return false;

      // 5. Check DWM Cloaked: drop DWM_CLOAKED_APP (1) & INHERITED (4); for DWM_CLOAKED_SHELL (2), keep hosted open/minimized UWP ApplicationFrameWindow
      int cloaked = 0;
      try { DwmGetWindowAttribute(hWnd, 14, out cloaked, 4); } catch {}
      if (cloaked != 0) {
        if (cloaked == 2 && cls == "ApplicationFrameWindow") {
          IntPtr childCore = FindWindowEx(hWnd, IntPtr.Zero, "Windows.UI.Core.CoreWindow", null);
          if (childCore == IntPtr.Zero && !IsIconic(hWnd)) return false;
        } else {
          return false;
        }
      }

      // 6. Check window rectangle size (only for non-minimized windows, since minimized windows reside at -32000, -32000)
      if (!IsIconic(hWnd)) {
        RECT r;
        if (GetWindowRect(hWnd, out r)) {
          int w = r.R - r.L;
          int h = r.B - r.T;
          if (w <= 0 || h <= 0) return false;
        }
      }

      return true;
    }
    [DllImport("kernel32.dll")] public static extern IntPtr GetCurrentProcess();
    [DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern bool QueryFullProcessImageName(IntPtr h, uint flags, System.Text.StringBuilder s, ref int size);
    [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);

    [StructLayout(LayoutKind.Sequential)]
    private struct PROCESS_POWER_THROTTLING_STATE {
      public uint Version, ControlMask, StateMask;
    }
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetProcessInformation(IntPtr process, int infoClass, ref PROCESS_POWER_THROTTLING_STATE state, uint size);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetPriorityClass(IntPtr process, uint priority);

    public static void SetEfficiencyMode(uint pid, bool enable) {
      IntPtr h = IntPtr.Zero;
      try {
        h = (pid == 0) ? GetCurrentProcess() : OpenProcess(0x0200, false, pid);
        if (h != IntPtr.Zero) {
          SetPriorityClass(h, enable ? 0x40u : 0x8000u);
          PROCESS_POWER_THROTTLING_STATE state = new PROCESS_POWER_THROTTLING_STATE();
          state.Version = 1;
          state.ControlMask = 5;
          state.StateMask = enable ? 5u : 0u;
          SetProcessInformation(h, 4, ref state, (uint)Marshal.SizeOf(state));
        }
      } catch {} finally {
        if (pid != 0 && h != IntPtr.Zero) CloseHandle(h);
      }
    }

    private static readonly Dictionary<uint, string> _procPathCache = new Dictionary<uint, string>();
    public static string GetProcessPath(uint pid) {
      if (pid == 0) return string.Empty;
      lock (_procPathCache) {
        string cachedPath;
        if (_procPathCache.TryGetValue(pid, out cachedPath)) return cachedPath;
      }
      IntPtr h = OpenProcess(0x1000, false, pid);
      if (h == IntPtr.Zero) return string.Empty;
      try {
        var sb = new System.Text.StringBuilder(1024);
        int size = sb.Capacity;
        if (QueryFullProcessImageName(h, 0, sb, ref size)) {
          string p = sb.ToString();
          lock (_procPathCache) {
            if (_procPathCache.Count > 240) _procPathCache.Clear();
            _procPathCache[pid] = p;
          }
          return p;
        }
        return string.Empty;
      } catch { return string.Empty; }
      finally { CloseHandle(h); }
    }

    public static string GetScreenCoords(IntPtr h) {
      try {
        IntPtr hMon = IntPtr.Zero;
        if (IsIconic(h)) {
          WINDOWPLACEMENT wp = new WINDOWPLACEMENT();
          wp.length = Marshal.SizeOf(typeof(WINDOWPLACEMENT));
          if (GetWindowPlacement(h, ref wp)) {
            RECT nr = wp.rcNormalPosition;
            if ((nr.R - nr.L) > 0 && (nr.B - nr.T) > 0 && nr.L > -30000 && nr.T > -30000) {
              hMon = MonitorFromRect(ref nr, 2);
            }
          }
        }
        if (hMon == IntPtr.Zero) hMon = MonitorFromWindow(h, 2);
        INFO i = new INFO(); i.Size = Marshal.SizeOf(typeof(INFO));
        if (!GetMonitorInfo(hMon, ref i)) return "";
        return i.Monitor.L + "," + i.Monitor.T + "," + (i.Monitor.R - i.Monitor.L) + "," + (i.Monitor.B - i.Monitor.T);
      } catch { return ""; }
    }

    public static List<IntPtr> GetAllTaskbarWindows() {
      List<IntPtr> list = new List<IntPtr>();
      try {
        IntPtr hPrimary = FindWindow("Shell_TrayWnd", null);
        if (hPrimary == IntPtr.Zero) {
          IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
          if (hDef != IntPtr.Zero) {
            Thread t = new Thread(() => {
              if (SetThreadDesktop(hDef)) {
                IntPtr hp = FindWindow("Shell_TrayWnd", null);
                if (hp != IntPtr.Zero) list.Add(hp);
                IntPtr hs = IntPtr.Zero;
                while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
                  list.Add(hs);
                }
              }
            });
            t.Start();
            t.Join(400);
            return list;
          }
        } else {
          list.Add(hPrimary);
          IntPtr hs = IntPtr.Zero;
          while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
            list.Add(hs);
          }
        }
      } catch {}
      return list;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct APPBARDATA {
      public uint cbSize;
      public IntPtr hWnd;
      public uint uCallbackMessage;
      public uint uEdge;
      public RECT rc;
      public IntPtr lParam;
    }

    [DllImport("shell32.dll", CallingConvention = CallingConvention.StdCall)]
    public static extern UIntPtr SHAppBarMessage(uint dwMessage, ref APPBARDATA pData);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, ref RECT pvParam, uint fWinIni);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    private static bool RunOnDefaultDesktop(Action action, int joinMs = 800) {
      if (action == null) return false;
      Thread t = new Thread(() => {
        IntPtr oldDpi = IntPtr.Zero;
        IntPtr hDef = IntPtr.Zero;
        try {
          try { oldDpi = SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
          hDef = OpenDesktop("Default", 0, false, 0x01FF);
          if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);
          action();
        } catch {}
        finally {
          if (oldDpi != IntPtr.Zero) { try { SetThreadDpiAwarenessContext(oldDpi); } catch {} }
          if (hDef != IntPtr.Zero) { try { CloseDesktop(hDef); } catch {} }
        }
      });
      t.IsBackground = true;
      t.Start();
      return t.Join(joinMs);
    }

    private static void CaptureOrigAppBarStateOnce(IntPtr hPrimary) {
      if (_hasOrigAppBarState || hPrimary == IntPtr.Zero) return;
      try {
        APPBARDATA abd = new APPBARDATA();
        abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
        abd.hWnd = hPrimary;
        _origAppBarState = (int)(uint)SHAppBarMessage(4, ref abd); // ABM_GETSTATE
        _hasOrigAppBarState = true;
      } catch {}
    }

    public static bool GetOriginalAutoHideState() {
      if (!_hasOrigAppBarState) {
        RunOnDefaultDesktop(() => {
          IntPtr hp = FindWindow("Shell_TrayWnd", null);
          if (hp != IntPtr.Zero) CaptureOrigAppBarStateOnce(hp);
        }, 400);
      }
      return (_origAppBarState & 1) != 0;
    }

    public static void SetTaskbarAppBarState(IntPtr hWnd, bool autoHide) {
      if (hWnd == IntPtr.Zero) return;
      try {
        CaptureOrigAppBarStateOnce(hWnd);
        _alteredAppBarState = true;
        APPBARDATA abd = new APPBARDATA();
        abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
        abd.hWnd = hWnd;
        int curState = (int)(uint)SHAppBarMessage(4, ref abd); // ABM_GETSTATE
        int nextState = autoHide ? (curState | 1) : (curState & ~1);
        abd.lParam = (IntPtr)nextState;
        SHAppBarMessage(10, ref abd); // 10 = ABM_SETSTATE
      } catch {}
    }

    public static void SetAllTaskbarsAutoHide(bool autoHide) {
      RunOnDefaultDesktop(() => {
        IntPtr hp = FindWindow("Shell_TrayWnd", null);
        if (hp != IntPtr.Zero) {
          SetTaskbarAppBarState(hp, autoHide);
        }
      }, 1500);
    }

    private static void ApplyWindowShowState(IntPtr hWnd, bool visible) {
      if (hWnd == IntPtr.Zero) return;
      try {
        if (!visible) {
          if (!IsWindowVisible(hWnd)) return;
          // Explorer can ignore a purely asynchronous SW_HIDE while its
          // multi-monitor work area is being recalculated. This is one bounded
          // hide attempt, never a WinEvent-driven hide loop.
          ShowWindow(hWnd, 0); // SW_HIDE
          SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0097); // NOSIZE|NOMOVE|NOZORDER|NOACTIVATE|HIDEWINDOW
          if (!IsWindowVisible(hWnd)) return;
          ShowWindowAsync(hWnd, 0);
          Thread.Sleep(35);
          if (IsWindowVisible(hWnd)) {
            SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0097);
          }
          return;
        }
        ShowWindowAsync(hWnd, 5); // SW_SHOW (5) without mutating Explorer registry state
        if (!IsWindowVisible(hWnd)) {
          SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0057); // SWP_NOSIZE|SWP_NOMOVE|SWP_NOZORDER|SWP_NOACTIVATE|SWP_SHOWWINDOW
        }
      } catch {}
    }

    public static void SetNativeTaskbarSuppression(bool suppressPrimary, bool suppressSecondary) {
      SetNativeTaskbarSuppressionWithEdge(suppressPrimary, suppressSecondary, false);
    }

    public static void SetNativeTaskbarSuppressionWithEdge(bool suppressPrimary, bool suppressSecondary, bool releaseEdgeAutoHide) {
      if (_shutdownRestored && (suppressPrimary || suppressSecondary)) return;
      Interlocked.Increment(ref _suppressSweepGen);
      _releaseEdgeAutoHide = releaseEdgeAutoHide;
      SetNativeTaskbarSuppressionInternal(suppressPrimary, suppressSecondary, true);
    }

    // Returns [total, visible, primaryTotal, primaryVisible, secondaryTotal,
    // secondaryVisible]. A stubborn secondary must not force the primary bar
    // back on-screen after a successful replacement-mode hide.
    public static void AlignMenu(long handle, int left, int top, int right, int bottom) {
      IntPtr h = new IntPtr(handle);
      uint owner;
      GetWindowThreadProcessId(h, out owner);
      if (ParentPid <= 0 || owner != (uint)ParentPid || right <= left || bottom <= top || bottom-top > 240) return;
      IntPtr old = IntPtr.Zero;
      try {
        old = SetThreadDpiAwarenessContext(new IntPtr(-4));
        RECT r;
        if (GetWindowRect(h, out r) && (r.L != left || r.T != top || r.R != right || r.B != bottom))
          SetWindowPos(h, IntPtr.Zero, left, top, right-left, bottom-top, 0x4014);
      } finally {
        if (old != IntPtr.Zero) SetThreadDpiAwarenessContext(old);
      }
    }

    private static bool TrayOnScreen(IntPtr h) {
      return h != IntPtr.Zero && IsWindowVisible(h);
    }

    private static int[] CollectNativeTaskbarVisibilityDetailedUnlocked(bool includeSecondary) {
      int total = 0;
      int visible = 0;
      int primaryTotal = 0;
      int primaryVisible = 0;
      int secondaryTotal = 0;
      int secondaryVisible = 0;
      IntPtr hp = FindWindow("Shell_TrayWnd", null);
      if (hp != IntPtr.Zero) {
        total++;
        primaryTotal++;
        if (TrayOnScreen(hp)) { visible++; primaryVisible++; }
      }
      if (includeSecondary) {
        IntPtr hs = IntPtr.Zero;
        while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
          total++;
          secondaryTotal++;
          if (TrayOnScreen(hs)) { visible++; secondaryVisible++; }
        }
      }
      return new int[] { total, visible, primaryTotal, primaryVisible, secondaryTotal, secondaryVisible };
    }

    public static int[] GetNativeTaskbarVisibilityDetailed(bool includeSecondary) {
      int[] state = null;
      RunOnDefaultDesktop(() => {
        state = CollectNativeTaskbarVisibilityDetailedUnlocked(includeSecondary);
      }, 1000);
      return state ?? new int[] { 0, 0, 0, 0, 0, 0 };
    }

    public static int[] GetNativeTaskbarVisibility(bool includeSecondary) {
      int[] state = GetNativeTaskbarVisibilityDetailed(includeSecondary);
      return new int[] { state[0], state[1] };
    }

    private static void ApplyNativeTaskbarSuppressionUnlocked(bool suppressPrimary, bool suppressSecondary) {
      IntPtr hp = FindWindow("Shell_TrayWnd", null);
      if (hp != IntPtr.Zero) {
        CaptureOrigAppBarStateOnce(hp);
        if (suppressPrimary && !_releaseEdgeAutoHide && _alteredAppBarState) {
          SetTaskbarAppBarState(hp, (_origAppBarState & 1) != 0);
          _alteredAppBarState = false;
        }
        ApplyWindowShowState(hp, !suppressPrimary);
      }
      IntPtr hs = IntPtr.Zero;
      while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
        ApplyWindowShowState(hs, !suppressSecondary);
      }
      if (suppressSecondary) {
        // Windows 11 Explorer may keep a secondary tray visible on the first sweep; do one bounded retry.
        IntPtr hsRetry = IntPtr.Zero;
        while ((hsRetry = FindWindowEx(IntPtr.Zero, hsRetry, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
          if (IsWindowVisible(hsRetry)) {
            ShowWindow(hsRetry, 0);
            SetWindowPos(hsRetry, IntPtr.Zero, 0, 0, 0, 0, 0x0097);
          }
        }
      }
      if (!suppressPrimary && _alteredAppBarState) {
        _releaseEdgeAutoHide = false;
        if (hp != IntPtr.Zero) {
          APPBARDATA abd = new APPBARDATA();
          abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
          abd.hWnd = hp;
          abd.lParam = (IntPtr)_origAppBarState;
          SHAppBarMessage(10, ref abd);
          _alteredAppBarState = false;
        }
      }
      if (!suppressPrimary && hp != IntPtr.Zero) {
        IntPtr res = IntPtr.Zero;
        SendMessageTimeout(hp, 0, IntPtr.Zero, IntPtr.Zero, 2, 180, out res);
      }
    }

    private static void SetNativeTaskbarSuppressionInternal(bool suppressPrimary, bool suppressSecondary, bool triggerConfirm = false) {
      _suppressNativePrimary = suppressPrimary;
      _suppressNativeSecondary = suppressSecondary;
      Interlocked.Exchange(ref _nativeShownCooldownPrimaryTicks, NowMs() + 1200L);
      Interlocked.Exchange(ref _nativeShownCooldownSecondaryTicks, NowMs() + 1200L);
      Interlocked.Exchange(ref _nativeShownCooldownTicks, NowMs() + 1200L);
      RunOnDefaultDesktop(() => {
        ApplyNativeTaskbarSuppressionUnlocked(suppressPrimary, suppressSecondary);
      }, 1800);
    }

    public static int[] HideNativeTaskbarsWithEdge(bool includeSecondary, bool releaseEdgeAutoHide) {
      if (_shutdownRestored) return new int[] { 0, 0, 0, 0, 0, 0 };
      Interlocked.Increment(ref _suppressSweepGen);
      _releaseEdgeAutoHide = releaseEdgeAutoHide;
      _suppressNativePrimary = true;
      _suppressNativeSecondary = includeSecondary;
      Interlocked.Exchange(ref _nativeShownCooldownTicks, NowMs() + 1600L);
      int[] state = null;
      RunOnDefaultDesktop(() => {
        bool toggledAutoHide = false;
        IntPtr hp = FindWindow("Shell_TrayWnd", null);
        if (hp != IntPtr.Zero) {
          CaptureOrigAppBarStateOnce(hp);
          if (releaseEdgeAutoHide && (_origAppBarState & 1) == 0) {
            SetTaskbarAppBarState(hp, true);
            toggledAutoHide = true;
            Thread.Sleep(180);
          }
        }
        ApplyNativeTaskbarSuppressionUnlocked(true, includeSecondary);
        var sw = System.Diagnostics.Stopwatch.StartNew();
        state = CollectNativeTaskbarVisibilityDetailedUnlocked(includeSecondary);
        while (sw.ElapsedMilliseconds < 320 && (state[1] > 0 && (state[3] > 0 || includeSecondary))) {
          Thread.Sleep(18);
          state = CollectNativeTaskbarVisibilityDetailedUnlocked(includeSecondary);
        }
        if (state[1] > 0 && (state[3] > 0 || (toggledAutoHide && includeSecondary))) {
          ApplyNativeTaskbarSuppressionUnlocked(true, includeSecondary);
          sw.Restart();
          int retryMs = toggledAutoHide ? 340 : 220;
          state = CollectNativeTaskbarVisibilityDetailedUnlocked(includeSecondary);
          while (sw.ElapsedMilliseconds < retryMs && (state[1] > 0 && (state[3] > 0 || includeSecondary))) {
            Thread.Sleep(20);
            state = CollectNativeTaskbarVisibilityDetailedUnlocked(includeSecondary);
          }
        }
        if (state[0] == 0 || state[2] == 0 || state[3] > 0) {
          _suppressNativePrimary = false;
          _suppressNativeSecondary = false;
          ApplyNativeTaskbarSuppressionUnlocked(false, false);
          Thread.Sleep(60);
        }
      }, 2600);
      return state ?? new int[] { 0, 0, 0, 0, 0, 0 };
    }

    public static void SetTaskbarsVisible(bool visible) {
      if (visible) {
        SetNativeTaskbarSuppression(false, false);
      } else {
        SetNativeTaskbarSuppression(true, true);
      }
    }

    public static bool RegisterAppBar(IntPtr hWnd, int left, int top, int right, int bottom, uint uEdge) {
      bool ok = false;
      try {
        if (hWnd == IntPtr.Zero) return false;
        RunOnDefaultDesktop(() => {
          APPBARDATA abd = new APPBARDATA();
          abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
          abd.hWnd = hWnd;
          abd.uCallbackMessage = 0x0400 + 100;
          SHAppBarMessage(0, ref abd); // ABM_NEW

          abd.uEdge = uEdge;
          abd.rc = new RECT { L = left, T = top, R = right, B = bottom };
          SHAppBarMessage(2, ref abd); // ABM_QUERYPOS
          SHAppBarMessage(3, ref abd); // ABM_SETPOS
          ok = true;
        }, 700);
      } catch (Exception ex) {
        Console.Error.WriteLine("[MeNotch PS] RegisterAppBar failed: " + ex.Message);
        ok = false;
      }
      return ok;
    }

    public static bool UnregisterAppBar(IntPtr hWnd) {
      bool ok = false;
      try {
        if (hWnd == IntPtr.Zero) return false;
        RunOnDefaultDesktop(() => {
          APPBARDATA abd = new APPBARDATA();
          abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
          abd.hWnd = hWnd;
          SHAppBarMessage(1, ref abd); // ABM_REMOVE
          ok = true;
        }, 700);
      } catch (Exception ex) {
        Console.Error.WriteLine("[MeNotch PS] UnregisterAppBar failed: " + ex.Message);
        ok = false;
      }
      return ok;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    public struct MONITORINFOEX {
      public int cbSize;
      public RECT rcMonitor;
      public RECT rcWork;
      public uint dwFlags;
      [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
      public string szDevice;
    }

    public delegate bool MonitorEnumProc(IntPtr hMonitor, IntPtr hdcMonitor, ref RECT lprcMonitor, IntPtr dwData);
    [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr lprcClip, MonitorEnumProc lpfnEnum, IntPtr dwData);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFOEX lpmi);

    public sealed class OrigMonitorInfo {
      public string Device;
      public RECT Monitor;
      public RECT Work;
    }

    public static List<OrigMonitorInfo> originalMonitorInfos = new List<OrigMonitorInfo>();
    public static List<RECT> originalWorkAreas = new List<RECT>();
    public static bool hasStoredOriginalWorkAreas = false;

    public static bool RectSame(RECT a, RECT b, int tol = 1) {
      return Math.Abs(a.L - b.L) <= tol && Math.Abs(a.T - b.T) <= tol &&
             Math.Abs(a.R - b.R) <= tol && Math.Abs(a.B - b.B) <= tol;
    }

    public static void StoreOriginalWorkArea() {
      RunOnDefaultDesktop(() => {
        var current = new List<OrigMonitorInfo>();
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr hMon, IntPtr hdc, ref RECT rc, IntPtr data) => {
          MONITORINFOEX mi = new MONITORINFOEX();
          mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
          if (GetMonitorInfo(hMon, ref mi)) {
            current.Add(new OrigMonitorInfo { Device = mi.szDevice ?? "", Monitor = mi.rcMonitor, Work = mi.rcWork });
          }
          return true;
        }, IntPtr.Zero);

        if (current.Count == 0) return;

        bool topologyChanged = !hasStoredOriginalWorkAreas || originalMonitorInfos.Count != current.Count;
        if (!topologyChanged) {
          for (int i = 0; i < current.Count; i++) {
            if (originalMonitorInfos[i].Device != current[i].Device ||
                !RectSame(originalMonitorInfos[i].Monitor, current[i].Monitor, 0)) {
              topologyChanged = true;
              break;
            }
          }
        }

        if (!hasStoredOriginalWorkAreas || !_hasModifiedWorkArea) {
          originalMonitorInfos = current;
          originalWorkAreas.Clear();
          foreach (var c in current) originalWorkAreas.Add(c.Work);
          hasStoredOriginalWorkAreas = true;
        } else if (topologyChanged) {
          var merged = new List<OrigMonitorInfo>();
          foreach (var c in current) {
            OrigMonitorInfo existing = null;
            foreach (var o in originalMonitorInfos) {
              if (o.Device == c.Device && RectSame(o.Monitor, c.Monitor, 2)) {
                existing = o;
                break;
              }
            }
            merged.Add(existing != null ? existing : c);
          }
          originalMonitorInfos = merged;
          originalWorkAreas.Clear();
          foreach (var m in merged) originalWorkAreas.Add(m.Work);
        }
      }, 500);
    }

    public static void RefreshMaximizedWindows() {
      RunOnDefaultDesktop(() => {
        EnumWindows((hWnd, lParam) => {
          if (!IsWindowVisible(hWnd) || !IsZoomed(hWnd)) return true;
          uint ownPid = 0;
          GetWindowThreadProcessId(hWnd, out ownPid);
          if (ParentPid > 0 && ownPid == (uint)ParentPid) return true;
          int cloaked = 0;
          try { if (DwmGetWindowAttribute(hWnd, 14, out cloaked, 4) == 0 && cloaked != 0) return true; } catch {}
          var clsSb = new System.Text.StringBuilder(64);
          if (GetClassName(hWnd, clsSb, 64) > 0) {
            string cls = clsSb.ToString();
            if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd") return true;
          }
          var sb = new System.Text.StringBuilder(256);
          GetWindowText(hWnd, sb, 256);
          string title = sb.ToString();
          if (string.IsNullOrWhiteSpace(title) || title == "Program Manager" || title == "Windows Input Experience" || title == "MeNotch") return true;

          // Only nudge maximized windows whose current rect actually intrudes past monitor work area bounds (avoids shifting already-placed windows).
          IntPtr hMon = MonitorFromWindow(hWnd, 2);
          if (hMon != IntPtr.Zero) {
            INFO mi = new INFO();
            mi.Size = Marshal.SizeOf(typeof(INFO));
            RECT rc;
            if (GetMonitorInfo(hMon, ref mi) && GetWindowRect(hWnd, out rc)) {
              if (rc.T >= (mi.Work.T - 14) && rc.B <= (mi.Work.B + 14) &&
                  rc.L >= (mi.Work.L - 14) && rc.R <= (mi.Work.R + 14)) {
                return true;
              }
            }
          }
          SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0037);
          return true;
        }, IntPtr.Zero);
      }, 400);
    }

    private sealed class CachedIconEntry {
      public string DataUrl;
      public long CachedTicks;
    }
    private sealed class IconMissEntry {
      public int FailCount;
      public long NextRetryTicks;
    }
    private static readonly Dictionary<string, CachedIconEntry> iconCache = new Dictionary<string, CachedIconEntry>(StringComparer.OrdinalIgnoreCase);
    private static readonly LinkedList<string> iconCacheLru = new LinkedList<string>();
    private static readonly Dictionary<string, IconMissEntry> iconMissCache = new Dictionary<string, IconMissEntry>(StringComparer.OrdinalIgnoreCase);
    private static readonly Dictionary<string, long> _fileStampCache = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);

    public static void ClearIconCache() {
      ClearIconCache(null);
    }

    public static void ClearIconCache(string matchSubstring) {
      lock (iconCache) {
        if (string.IsNullOrWhiteSpace(matchSubstring)) {
          iconCache.Clear();
          iconCacheLru.Clear();
          iconMissCache.Clear();
          _fileStampCache.Clear();
        } else {
          string needle = matchSubstring.Trim();
          var rmKeys = new List<string>();
          foreach (var k in iconCache.Keys) {
            if (k.IndexOf(needle, StringComparison.OrdinalIgnoreCase) >= 0) rmKeys.Add(k);
          }
          foreach (var k in rmKeys) {
            iconCache.Remove(k);
            iconCacheLru.Remove(k);
          }
          var rmMiss = new List<string>();
          foreach (var k in iconMissCache.Keys) {
            if (k.IndexOf(needle, StringComparison.OrdinalIgnoreCase) >= 0) rmMiss.Add(k);
          }
          foreach (var k in rmMiss) iconMissCache.Remove(k);
          _fileStampCache.Clear();
        }
      }
    }

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);

    [StructLayout(LayoutKind.Sequential)]
    public struct ACCENT_POLICY {
      public int AccentState;
      public uint AccentFlags;
      public uint GradientColor;
      public int AnimationId;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct WINCOMPATTRDATA {
      public int Attribute;
      public IntPtr Data;
      public int SizeOfData;
    }

    [DllImport("user32.dll")]
    public static extern int SetWindowCompositionAttribute(IntPtr hwnd, ref WINCOMPATTRDATA data);

    [DllImport("gdi32.dll")]
    public static extern IntPtr CreateRoundRectRgn(int nLeftRect, int nTopRect, int nRightRect, int nBottomRect, int nWidthEllipse, int nHeightEllipse);

    [DllImport("gdi32.dll")]
    public static extern IntPtr CreateRectRgn(int nLeftRect, int nTopRect, int nRightRect, int nBottomRect);

    [DllImport("gdi32.dll")]
    public static extern int CombineRgn(IntPtr hrgnDest, IntPtr hrgnSrc1, IntPtr hrgnSrc2, int fnCombineMode);

    [DllImport("gdi32.dll")]
    public static extern bool DeleteObject(IntPtr hObject);

    [DllImport("gdi32.dll")]
    public static extern int GetObject(IntPtr hObject, int nCount, out BITMAP lpObject);

    [StructLayout(LayoutKind.Sequential)]
    public struct BITMAP {
      public int bmType;
      public int bmWidth;
      public int bmHeight;
      public int bmWidthBytes;
      public short bmPlanes;
      public short bmBitsPixel;
      public IntPtr bmBits;
    }

    [DllImport("user32.dll")]
    public static extern int SetWindowRgn(IntPtr hWnd, IntPtr hRgn, bool bRedraw);

    [DllImport("powrprof.dll", SetLastError = true)]
    public static extern uint PowerSetActiveOverlayScheme(ref Guid OverlaySchemeGuid);

    [DllImport("powrprof.dll", SetLastError = true)]
    public static extern uint PowerGetActualOverlayScheme(out Guid ActualOverlaySchemeGuid);

    private static Dictionary<IntPtr, string> _glassStateCache = new Dictionary<IntPtr, string>();

    public static void SetWindowGlass(IntPtr hWnd, bool enable, int[] rects, int radius, bool topFlush, uint gradientColor) {
      if (hWnd == IntPtr.Zero) return;
      try {
        bool allowNativeAcrylic = Environment.GetEnvironmentVariable("MENOTCH_NATIVE_ACRYLIC") == "1";
        if (!allowNativeAcrylic || !enable || rects == null || rects.Length < 4) {
          string prev;
          if (!allowNativeAcrylic && !_glassStateCache.ContainsKey(hWnd)) {
            _glassStateCache[hWnd] = "off";
            return;
          }
          if (_glassStateCache.TryGetValue(hWnd, out prev) && prev == "off") {
            return;
          }
          _glassStateCache[hWnd] = "off";
          // bRedraw = false: update clip region without forcing synchronous GDI non-client repaint over Chromium DirectComposition
          SetWindowRgn(hWnd, IntPtr.Zero, false);
          int cornerOff = 0; // DWMWCP_DEFAULT
          try { DwmSetWindowAttribute(hWnd, 33, ref cornerOff, 4); } catch {}
          ACCENT_POLICY offPolicy = new ACCENT_POLICY { AccentState = 0, AccentFlags = 0, GradientColor = 0, AnimationId = 0 };
          int offSz = Marshal.SizeOf(offPolicy);
          IntPtr offPtr = Marshal.AllocHGlobal(offSz);
          try {
            Marshal.StructureToPtr(offPolicy, offPtr, false);
            WINCOMPATTRDATA offData = new WINCOMPATTRDATA { Attribute = 19, Data = offPtr, SizeOfData = offSz };
            SetWindowCompositionAttribute(hWnd, ref offData);
          } finally {
            Marshal.FreeHGlobal(offPtr);
          }
          return;
        }

        string sig = radius + "|" + (topFlush ? "1" : "0") + "|" + gradientColor + "|" + string.Join(",", rects);
        string prevSig;
        if (_glassStateCache.TryGetValue(hWnd, out prevSig) && prevSig == sig) {
          return;
        }
        _glassStateCache[hWnd] = sig;

        IntPtr finalRgn = IntPtr.Zero;
        int dia = Math.Max(0, radius * 2);
        for (int i = 0; i + 3 < rects.Length; i += 4) {
          int rx = rects[i];
          int ry = rects[i + 1];
          int rw = rects[i + 2];
          int rh = rects[i + 3];
          if (rw <= 2 || rh <= 2) continue;

          IntPtr subRgn;
          if (topFlush && i == 0 && ry <= 2) {
            IntPtr pill = CreateRoundRectRgn(rx, ry - radius, rx + rw + 1, ry + rh + 1, dia, dia);
            IntPtr clip = CreateRectRgn(rx, 0, rx + rw + 1, ry + rh + 1);
            subRgn = CreateRectRgn(0, 0, 1, 1);
            CombineRgn(subRgn, pill, clip, 1); // RGN_AND
            DeleteObject(pill);
            DeleteObject(clip);
          } else {
            subRgn = CreateRoundRectRgn(rx, ry, rx + rw + 1, ry + rh + 1, dia, dia);
          }

          if (finalRgn == IntPtr.Zero) {
            finalRgn = subRgn;
          } else {
            CombineRgn(finalRgn, finalRgn, subRgn, 2); // RGN_OR
            DeleteObject(subRgn);
          }
        }

        if (finalRgn == IntPtr.Zero) {
          SetWindowRgn(hWnd, IntPtr.Zero, false);
          return;
        }

        // System owns finalRgn after SetWindowRgn succeeds; delete only on failure
        // bRedraw = false and NO SWP_FRAMECHANGED: prevents Windows 11 DWM desktop-wide frame flicker over hybrid GPUs
        if (SetWindowRgn(hWnd, finalRgn, false) == 0) {
          DeleteObject(finalRgn);
        }

        // Disable ACCENT_ENABLE_ACRYLICBLURBEHIND (4) by default unless MENOTCH_NATIVE_ACRYLIC=1:
        // Undocumented AccentState=4 on Electron DirectComposition (WS_EX_NOREDIRECTIONBITMAP) HWNDs causes
        // desktop-wide DWM flicker on Windows 11 Build 26300 hybrid GPUs. Use safe Chromium optical glass by default.
        ACCENT_POLICY policy = new ACCENT_POLICY {
          AccentState = allowNativeAcrylic ? 4 : 0,
          AccentFlags = allowNativeAcrylic ? 2u : 0u,
          GradientColor = allowNativeAcrylic ? gradientColor : 0u,
          AnimationId = 0
        };
        int sz = Marshal.SizeOf(policy);
        IntPtr ptr = Marshal.AllocHGlobal(sz);
        try {
          Marshal.StructureToPtr(policy, ptr, false);
          WINCOMPATTRDATA data = new WINCOMPATTRDATA { Attribute = 19, Data = ptr, SizeOfData = sz };
          SetWindowCompositionAttribute(hWnd, ref data);
        } finally {
          Marshal.FreeHGlobal(ptr);
        }
      } catch {}
    }

    private static Dictionary<IntPtr, string> _nativeAcrylicCache = new Dictionary<IntPtr, string>();
    private static Dictionary<IntPtr, string> _clipRgnCache = new Dictionary<IntPtr, string>();

    public static void InvalidateNativeAcrylicCache(IntPtr hWnd) {
      if (hWnd == IntPtr.Zero) { _nativeAcrylicCache.Clear(); _clipRgnCache.Clear(); return; }
      _nativeAcrylicCache.Remove(hWnd);
      _clipRgnCache.Remove(hWnd);
    }

    public static string ClipWindowRgn(IntPtr hWnd, int widthPx, int heightPx, int radiusPx) {
      if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return "ERR|invalid_hwnd";
      try {
        string sig = widthPx + "|" + heightPx + "|" + radiusPx;
        string prev;
        if (_clipRgnCache.TryGetValue(hWnd, out prev) && prev == sig) return "OK|cached";
        if (widthPx <= 0 || heightPx <= 0) {
          SetWindowRgn(hWnd, IntPtr.Zero, false);
          _clipRgnCache[hWnd] = sig;
          return "OK|cleared";
        }
        int dia = Math.Max(0, radiusPx * 2);
        IntPtr rgn = dia > 0
          ? CreateRoundRectRgn(0, 0, widthPx + 1, heightPx + 1, dia, dia)
          : CreateRectRgn(0, 0, widthPx, heightPx);
        if (rgn == IntPtr.Zero) return "ERR|create_rgn_failed";
        if (SetWindowRgn(hWnd, rgn, false) == 0) {
          DeleteObject(rgn);
          return "ERR|set_rgn_failed";
        }
        _clipRgnCache[hWnd] = sig;
        return "OK|clipped";
      } catch (Exception ex) {
        return "ERR|" + ex.Message.Replace('|', '_');
      }
    }

    public static void SetNativeAcrylic(IntPtr hWnd, bool enable, int cornerPref, uint gradientColor) {
      SetNativeAcrylicEx(hWnd, enable, cornerPref, gradientColor, 0L);
    }

    public static string SetNativeAcrylicEx(IntPtr hWnd, bool enable, int cornerPref, uint gradientColor, long generation) {
      if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) {
        return "ERR|invalid_hwnd|0|none";
      }
      int cp = enable ? Math.Max(0, Math.Min(3, cornerPref)) : 0;
      string matName = enable ? "ACCENT_ENABLE_ACRYLICBLURBEHIND" : "DISABLED";
      try {
        string sig = (enable ? "1" : "0") + "|" + cp + "|" + gradientColor;
        string prev;
        if (_nativeAcrylicCache.TryGetValue(hWnd, out prev) && prev == sig) {
          return "OK|" + cp + "|" + matName + "|cached";
        }

        // Do not wipe SetWindowRgn here: popup region clipping matching CSS border-radius is managed explicitly.
        try { DwmSetWindowAttribute(hWnd, 33, ref cp, 4); } catch {}
        // Suppress Windows 11 native 1px window border accent/stroke (DWMWA_BORDER_COLOR = 34, DWMWA_COLOR_NONE = 0xFFFFFFFE)
        if (Environment.OSVersion.Version.Build >= 22000) {
          int borderNone = unchecked((int)0xFFFFFFFE);
          try { DwmSetWindowAttribute(hWnd, 34, ref borderNone, 4); } catch {}
        }

        ACCENT_POLICY policy = new ACCENT_POLICY {
          AccentState = enable ? 4 : 0, // ACCENT_ENABLE_ACRYLICBLURBEHIND
          AccentFlags = enable ? 2u : 0u,
          GradientColor = enable ? gradientColor : 0u,
          AnimationId = 0
        };
        int sz = Marshal.SizeOf(policy);
        IntPtr ptr = Marshal.AllocHGlobal(sz);
        int swcaRes = 0;
        try {
          Marshal.StructureToPtr(policy, ptr, false);
          WINCOMPATTRDATA data = new WINCOMPATTRDATA { Attribute = 19, Data = ptr, SizeOfData = sz };
          swcaRes = SetWindowCompositionAttribute(hWnd, ref data);
        } finally {
          Marshal.FreeHGlobal(ptr);
        }
        if (swcaRes == 0) {
          return "ERR|swca_returned_zero|" + cp + "|css-fallback";
        }
        _nativeAcrylicCache[hWnd] = sig;
        return "OK|" + cp + "|" + matName + "|applied";
      } catch (Exception ex) {
        return "ERR|" + ex.Message.Replace('|', '_') + "|" + cp + "|css-fallback";
      }
    }

    [DllImport("user32.dll", EntryPoint = "GetClassLongPtr")]
    public static extern IntPtr GetClassLongPtr64(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll", EntryPoint = "GetClassLong")]
    public static extern IntPtr GetClassLong32(IntPtr hWnd, int nIndex);

    public static IntPtr GetClassLongPtr(IntPtr hWnd, int nIndex) {
      return (IntPtr.Size == 8) ? GetClassLongPtr64(hWnd, nIndex) : GetClassLong32(hWnd, nIndex);
    }

    private sealed class StaWorkItem {
      public Func<string> Work;
      public string Result = "";
      public readonly ManualResetEventSlim Done = new ManualResetEventSlim(false);
    }
    private static readonly object _staQueueLock = new object();
    private static readonly Queue<StaWorkItem> _staQueue = new Queue<StaWorkItem>();
    private static readonly AutoResetEvent _staSignal = new AutoResetEvent(false);
    private static Thread _staShellThread = null;

    private static string RunOnShellSta(Func<string> work, int timeoutMs = 550) {
      if (work == null) return "";
      if (Thread.CurrentThread.GetApartmentState() == ApartmentState.STA) {
        try { return work() ?? ""; } catch { return ""; }
      }
      lock (_staQueueLock) {
        if (_staShellThread == null || !_staShellThread.IsAlive) {
          _staShellThread = new Thread(() => {
            while (true) {
              StaWorkItem item = null;
              lock (_staQueueLock) {
                if (_staQueue.Count > 0) item = _staQueue.Dequeue();
              }
              if (item == null) {
                _staSignal.WaitOne(2000);
                continue;
              }
              try {
                item.Result = item.Work() ?? "";
              } catch {
                item.Result = "";
              } finally {
                try { item.Done.Set(); } catch {}
              }
            }
          });
          _staShellThread.SetApartmentState(ApartmentState.STA);
          _staShellThread.IsBackground = true;
          _staShellThread.Start();
        }
        if (_staQueue.Count >= 24) return "";
      }
      var req = new StaWorkItem { Work = work };
      lock (_staQueueLock) {
        _staQueue.Enqueue(req);
        _staSignal.Set();
      }
      if (!req.Done.Wait(Math.Max(150, timeoutMs))) return "";
      return req.Result ?? "";
    }

    private static bool IsMeaningfulBitmap(Bitmap bmp) {
      if (bmp == null || bmp.Width < 8 || bmp.Height < 8) return false;
      int w = bmp.Width;
      int h = bmp.Height;
      int stepX = Math.Max(1, w / 16);
      int stepY = Math.Max(1, h / 16);
      int visible = 0;
      int minA = 255, maxA = 0;
      int minLum = 255, maxLum = 0;
      int maxChroma = 0;
      for (int y = 0; y < h; y += stepY) {
        for (int x = 0; x < w; x += stepX) {
          Color c = bmp.GetPixel(x, y);
          if (c.A < minA) minA = c.A;
          if (c.A > maxA) maxA = c.A;
          if (c.A > 10) {
            visible++;
            int lum = (c.R * 299 + c.G * 587 + c.B * 114) / 1000;
            if (lum < minLum) minLum = lum;
            if (lum > maxLum) maxLum = lum;
            int chroma = Math.Max(c.R, Math.Max(c.G, c.B)) - Math.Min(c.R, Math.Min(c.G, c.B));
            if (chroma > maxChroma) maxChroma = chroma;
          }
        }
      }
      if (visible == 0) return false;
      bool hasAlphaShape = (maxA - minA) >= 24;
      bool hasColorVariance = (maxLum - minLum) >= 8 || maxChroma >= 12;
      return hasAlphaShape || hasColorVariance;
    }

    private static string EncodeScaledBitmapToPngBase64(Bitmap srcBmp, int targetSize) {
      if (srcBmp == null || srcBmp.Width < 4 || srcBmp.Height < 4) return "";
      int clamped = Math.Max(32, Math.Min(128, targetSize));
      using (Bitmap outBmp = new Bitmap(clamped, clamped, PixelFormat.Format32bppArgb)) {
        using (Graphics g = Graphics.FromImage(outBmp)) {
          g.Clear(Color.Transparent);
          g.CompositingMode = System.Drawing.Drawing2D.CompositingMode.SourceOver;
          g.CompositingQuality = System.Drawing.Drawing2D.CompositingQuality.HighQuality;
          g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
          g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.HighQuality;
          g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
          float scale = Math.Min((float)clamped / srcBmp.Width, (float)clamped / srcBmp.Height);
          float dw = Math.Max(1f, srcBmp.Width * scale);
          float dh = Math.Max(1f, srcBmp.Height * scale);
          float dx = (clamped - dw) * 0.5f;
          float dy = (clamped - dh) * 0.5f;
          g.DrawImage(srcBmp, new RectangleF(dx, dy, dw, dh));
        }
        if (!IsMeaningfulBitmap(outBmp)) return "";
        using (MemoryStream ms = new MemoryStream()) {
          outBmp.Save(ms, ImageFormat.Png);
          byte[] bytes = ms.ToArray();
          if (bytes == null || bytes.Length < 48) return "";
          return "data:image/png;base64," + Convert.ToBase64String(bytes);
        }
      }
    }

    private static Bitmap HBitmapToManagedBitmap(IntPtr hBitmap, bool premultiplied) {
      if (hBitmap == IntPtr.Zero) return null;
      BITMAP bm = new BITMAP();
      if (GetObject(hBitmap, Marshal.SizeOf(typeof(BITMAP)), out bm) <= 0 || bm.bmWidth <= 0 || bm.bmHeight <= 0) {
        return null;
      }
      int w = bm.bmWidth;
      int h = bm.bmHeight;
      IntPtr hdc = CreateCompatibleDC(IntPtr.Zero);
      if (hdc == IntPtr.Zero) return null;
      try {
        BITMAPINFOHEADER bi = new BITMAPINFOHEADER();
        bi.biSize = (uint)Marshal.SizeOf(typeof(BITMAPINFOHEADER));
        bi.biWidth = w;
        bi.biHeight = -h; // Top-down DIB guarantees upright orientation
        bi.biPlanes = 1;
        bi.biBitCount = 32;
        bi.biCompression = 0; // BI_RGB
        byte[] pixels = new byte[w * h * 4];
        int scanLines = GetDIBits(hdc, hBitmap, 0, (uint)h, pixels, ref bi, 0);
        if (scanLines <= 0) {
          return Image.FromHbitmap(hBitmap);
        }
        bool anyAlpha = false;
        bool anyRgb = false;
        for (int i = 0; i + 3 < pixels.Length; i += 4) {
          if (pixels[i + 3] > 0) anyAlpha = true;
          if ((pixels[i] | pixels[i + 1] | pixels[i + 2]) != 0) anyRgb = true;
          if (anyAlpha && anyRgb) break;
        }
        if (!anyAlpha && anyRgb && bm.bmBitsPixel == 32) {
          for (int i = 0; i + 3 < pixels.Length; i += 4) pixels[i + 3] = 255;
        } else if (!anyAlpha && !anyRgb) {
          return null;
        }
        PixelFormat fmt = (anyAlpha && premultiplied) ? PixelFormat.Format32bppPArgb : PixelFormat.Format32bppArgb;
        Bitmap dst = new Bitmap(w, h, fmt);
        var bd = dst.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, fmt);
        try {
          int copyStride = w * 4;
          if (bd.Stride == copyStride) {
            Marshal.Copy(pixels, 0, bd.Scan0, pixels.Length);
          } else {
            for (int y = 0; y < h; y++) {
              Marshal.Copy(pixels, y * copyStride, new IntPtr(bd.Scan0.ToInt64() + (long)y * bd.Stride), copyStride);
            }
          }
        } finally {
          dst.UnlockBits(bd);
        }
        return dst;
      } catch {
        try { return Image.FromHbitmap(hBitmap); } catch { return null; }
      } finally {
        DeleteDC(hdc);
      }
    }

    private static string HIconToPngBase64(IntPtr hIcon, int targetSize) {
      if (hIcon == IntPtr.Zero) return "";
      int clamped = Math.Max(32, Math.Min(128, targetSize));
      ICONINFO ii;
      bool gotInfo = false;
      try {
        gotInfo = GetIconInfo(hIcon, out ii);
        if (gotInfo) {
          try {
            if (ii.hbmColor != IntPtr.Zero) {
              BITMAP cbm = new BITMAP();
              if (GetObject(ii.hbmColor, Marshal.SizeOf(typeof(BITMAP)), out cbm) > 0 && cbm.bmBitsPixel == 32) {
                using (Bitmap alphaBmp = HBitmapToManagedBitmap(ii.hbmColor, false)) {
                  if (alphaBmp != null) {
                    bool hasRealAlpha = false;
                    int stepX = Math.Max(1, alphaBmp.Width / 8);
                    int stepY = Math.Max(1, alphaBmp.Height / 8);
                    for (int y = 0; y < alphaBmp.Height && !hasRealAlpha; y += stepY) {
                      for (int x = 0; x < alphaBmp.Width; x += stepX) {
                        byte a = alphaBmp.GetPixel(x, y).A;
                        if (a > 0 && a < 255) { hasRealAlpha = true; break; }
                      }
                    }
                    if (hasRealAlpha) {
                      string encoded = EncodeScaledBitmapToPngBase64(alphaBmp, clamped);
                      if (!string.IsNullOrEmpty(encoded)) return encoded;
                    }
                  }
                }
              }
            }
          } finally {
            if (ii.hbmColor != IntPtr.Zero) { try { DeleteObject(ii.hbmColor); } catch {} }
            if (ii.hbmMask != IntPtr.Zero) { try { DeleteObject(ii.hbmMask); } catch {} }
          }
        }
        using (Bitmap bmp = new Bitmap(clamped, clamped, PixelFormat.Format32bppArgb)) {
          using (Graphics g = Graphics.FromImage(bmp)) {
            g.Clear(Color.Transparent);
            IntPtr hdc = g.GetHdc();
            try {
              DrawIconEx(hdc, 0, 0, hIcon, clamped, clamped, 0, IntPtr.Zero, 0x0003);
            } finally {
              g.ReleaseHdc(hdc);
            }
          }
          if (!IsMeaningfulBitmap(bmp)) return "";
          using (MemoryStream ms = new MemoryStream()) {
            bmp.Save(ms, ImageFormat.Png);
            byte[] arr = ms.ToArray();
            if (arr == null || arr.Length < 48) return "";
            return "data:image/png;base64," + Convert.ToBase64String(arr);
          }
        }
      } catch {}
      return "";
    }

    private static string ExtractIconFromFileIndex(string filePath, int iconIndex, int sizePx) {
      if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath)) return "";
      int clamped = Math.Max(32, Math.Min(128, sizePx));
      IntPtr owned = IntPtr.Zero;
      try {
        IntPtr[] hIcons = new IntPtr[1];
        uint[] ids = new uint[1];
        uint extracted = PrivateExtractIcons(filePath, iconIndex, clamped, clamped, hIcons, ids, 1, 0);
        if (extracted > 0 && hIcons[0] != IntPtr.Zero) {
          owned = hIcons[0];
          string res = HIconToPngBase64(owned, clamped);
          if (!string.IsNullOrEmpty(res)) return res;
        }
      } catch {}
      finally {
        if (owned != IntPtr.Zero) { try { DestroyIcon(owned); } catch {} }
      }
      IntPtr[] largeArr = new IntPtr[1];
      IntPtr[] smallArr = new IntPtr[1];
      try {
        uint cnt = ExtractIconExW(filePath, iconIndex, largeArr, smallArr, 1);
        if (cnt > 0) {
          IntPtr pick = largeArr[0] != IntPtr.Zero ? largeArr[0] : smallArr[0];
          if (pick != IntPtr.Zero) {
            string res = HIconToPngBase64(pick, clamped);
            if (!string.IsNullOrEmpty(res)) return res;
          }
        }
      } catch {}
      finally {
        if (largeArr[0] != IntPtr.Zero) { try { DestroyIcon(largeArr[0]); } catch {} }
        if (smallArr[0] != IntPtr.Zero) { try { DestroyIcon(smallArr[0]); } catch {} }
      }
      return "";
    }

    public static string ExtractIconFromResourceSpec(string resourceSpec, int sizePx = 96) {
      if (string.IsNullOrWhiteSpace(resourceSpec)) return "";
      int clamped = Math.Max(32, Math.Min(128, sizePx));
      try {
        string raw = resourceSpec.Trim();
        if (raw.StartsWith("@")) {
          if (raw.EndsWith(".ico", StringComparison.OrdinalIgnoreCase) || raw.EndsWith(".png", StringComparison.OrdinalIgnoreCase)) {
            raw = raw.Substring(1).Trim();
          } else {
            string maybeComma = raw.Substring(1).Trim();
            raw = maybeComma;
          }
        }
        int iconIndex = 0;
        string filePart = raw;
        int lastComma = raw.LastIndexOf(',');
        if (lastComma > 1) {
          int parsedIdx;
          if (int.TryParse(raw.Substring(lastComma + 1).Trim(), out parsedIdx)) {
            iconIndex = parsedIdx;
            filePart = raw.Substring(0, lastComma).Trim();
          }
        }
        filePart = filePart.Trim().Trim('"');
        filePart = Environment.ExpandEnvironmentVariables(filePart);
        if (!File.Exists(filePart)) return "";
        string ext = Path.GetExtension(filePart).ToLowerInvariant();
        if (ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".bmp") {
          using (Bitmap bmp = new Bitmap(filePart)) {
            return EncodeScaledBitmapToPngBase64(bmp, clamped);
          }
        }
        if (ext == ".ico") {
          string byExtract = ExtractIconFromFileIndex(filePart, iconIndex, clamped);
          if (!string.IsNullOrEmpty(byExtract)) return byExtract;
          try {
            using (Icon ico = new Icon(filePart, new Size(clamped, clamped))) {
              string fromIco = HIconToPngBase64(ico.Handle, clamped);
              if (!string.IsNullOrEmpty(fromIco)) return fromIco;
            }
          } catch {}
        }
        string pe = ExtractIconFromFileIndex(filePart, iconIndex, clamped);
        if (!string.IsNullOrEmpty(pe)) return pe;
        return GetShellItemIconBase64(filePart, clamped);
      } catch {}
      return "";
    }

    public static string GetShellItemIconBase64(string parsingName, int sizePx = 96) {
      if (string.IsNullOrWhiteSpace(parsingName)) return "";
      int clamped = Math.Max(32, Math.Min(128, sizePx));
      string trimmed = parsingName.Trim();
      if (trimmed.StartsWith("@") || (trimmed.LastIndexOf(',') > 1 && !File.Exists(trimmed) && !trimmed.StartsWith("shell:", StringComparison.OrdinalIgnoreCase))) {
        string resIcon = ExtractIconFromResourceSpec(trimmed, clamped);
        if (!string.IsNullOrEmpty(resIcon)) return resIcon;
      }
      if (!trimmed.StartsWith("shell:", StringComparison.OrdinalIgnoreCase) && trimmed.EndsWith(".url", StringComparison.OrdinalIgnoreCase) && File.Exists(trimmed)) {
        try {
          string iconFile = "";
          string iconIdx = "0";
          foreach (string line in File.ReadAllLines(trimmed)) {
            string l = line.Trim();
            if (l.StartsWith("IconFile=", StringComparison.OrdinalIgnoreCase)) iconFile = l.Substring(9).Trim();
            else if (l.StartsWith("IconIndex=", StringComparison.OrdinalIgnoreCase)) iconIdx = l.Substring(10).Trim();
          }
          if (!string.IsNullOrEmpty(iconFile)) {
            string resSpec = iconIdx != "0" ? (iconFile + "," + iconIdx) : iconFile;
            string urlIcon = ExtractIconFromResourceSpec(resSpec, clamped);
            if (!string.IsNullOrEmpty(urlIcon)) return urlIcon;
          }
        } catch {}
      }
      if (!trimmed.StartsWith("shell:", StringComparison.OrdinalIgnoreCase) && trimmed.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) && !trimmed.ToLowerInvariant().Contains("\\windowsapps\\") && File.Exists(trimmed)) {
        string directExe = ExtractIconFromFileIndex(trimmed, 0, clamped);
        if (!string.IsNullOrEmpty(directExe)) return directExe;
      }
      return RunOnShellSta(() => {
        IntPtr hBitmap = IntPtr.Zero;
        IShellItemImageFactory factory = null;
        try {
          Guid iid = new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b");
          int hr = SHCreateItemFromParsingName(trimmed, IntPtr.Zero, ref iid, out factory);
          if (hr == 0 && factory != null) {
            SIZE sz = new SIZE { cx = clamped, cy = clamped };
            // SIIGBF_ICONONLY (0x04) | SIIGBF_BIGGERSIZEOK (0x01)
            hr = factory.GetImage(sz, 0x05, out hBitmap);
            if (hr != 0 || hBitmap == IntPtr.Zero) {
              hr = factory.GetImage(sz, 0x04, out hBitmap);
            }
            if (hr != 0 || hBitmap == IntPtr.Zero) {
              hr = factory.GetImage(sz, 0x01, out hBitmap);
            }
            if (hr == 0 && hBitmap != IntPtr.Zero) {
              using (Bitmap srcBmp = HBitmapToManagedBitmap(hBitmap, true)) {
                if (srcBmp != null) {
                  return EncodeScaledBitmapToPngBase64(srcBmp, clamped);
                }
              }
            }
          }
        } catch {}
        finally {
          if (hBitmap != IntPtr.Zero) { try { DeleteObject(hBitmap); } catch {} }
          if (factory != null) { try { Marshal.ReleaseComObject(factory); } catch {} }
        }
        return "";
      }, 650);
    }

    public static string GetWindowIconBase64(IntPtr hWnd, string exePath, string aumid = "", string relaunchIcon = "", int sizePx = 96) {
      int clamped = Math.Max(32, Math.Min(128, sizePx));
      string exeLow = (exePath ?? "").ToLowerInvariant();
      bool isFrameOrBroker = exeLow.EndsWith("\\applicationframehost.exe") || exeLow.EndsWith("\\runtimebroker.exe");
      bool isSharedHost = exeLow.EndsWith("\\electron.exe") || exeLow.EndsWith("\\python.exe") || exeLow.EndsWith("\\pythonw.exe") ||
                          exeLow.EndsWith("\\py.exe") || exeLow.EndsWith("\\javaw.exe") || exeLow.EndsWith("\\java.exe") ||
                          exeLow.EndsWith("\\node.exe") || exeLow.EndsWith("\\cmd.exe") || exeLow.EndsWith("\\powershell.exe") ||
                          exeLow.EndsWith("\\pwsh.exe") || exeLow.EndsWith("\\wscript.exe") || exeLow.EndsWith("\\cscript.exe");
      bool isBrowserHost = exeLow.EndsWith("\\chrome.exe") || exeLow.EndsWith("\\msedge.exe") || exeLow.EndsWith("\\brave.exe") ||
                           exeLow.EndsWith("\\opera.exe") || exeLow.EndsWith("\\vivaldi.exe") || exeLow.EndsWith("\\firefox.exe");
      bool hasSpecificPwaIdentity = !string.IsNullOrEmpty(relaunchIcon) ||
                                    (isBrowserHost && !string.IsNullOrEmpty(aumid) && (aumid.Contains("!") || aumid.IndexOf("_crx_", StringComparison.OrdinalIgnoreCase) >= 0 || aumid.IndexOf("App", StringComparison.OrdinalIgnoreCase) >= 0));
      try {
        // 0. Explicit PWA / multi-profile relaunch icon resource (PKEY_AppUserModel_RelaunchIconResource)
        if (!string.IsNullOrEmpty(relaunchIcon)) {
          string ri = ExtractIconFromResourceSpec(relaunchIcon, clamped);
          if (!string.IsNullOrEmpty(ri)) return ri;
        }

        // 1. Packaged Store/UWP or Shell AppsFolder AUMID via IShellItemImageFactory
        if (!string.IsNullOrEmpty(aumid) && (aumid.Contains("!") || exeLow.Contains("\\windowsapps\\") || isFrameOrBroker || hasSpecificPwaIdentity)) {
          string aumidName = aumid.StartsWith("shell:", StringComparison.OrdinalIgnoreCase) ? aumid : ("shell:AppsFolder\\" + aumid);
          string shellB64 = GetShellItemIconBase64(aumidName, clamped);
          if (!string.IsNullOrEmpty(shellB64)) return shellB64;
        }

        // 2. For Win32 executables (excluding generic host frames/stubs unless no window icon exists): crisp PE icon resource first
        if (!isFrameOrBroker && !isSharedHost && !hasSpecificPwaIdentity && !string.IsNullOrEmpty(exePath) && File.Exists(exePath) && !exeLow.Contains("\\windowsapps\\")) {
          string pe = ExtractIconFromFileIndex(exePath, 0, clamped);
          if (!string.IsNullOrEmpty(pe)) return pe;
        }

        // 3. Window's own live HICON (WM_GETICON -> GetClassLongPtr)
        if (hWnd != IntPtr.Zero && IsWindow(hWnd)) {
          IntPtr hIcon = IntPtr.Zero;
          IntPtr res = IntPtr.Zero;
          SendMessageTimeout(hWnd, 0x007F, (IntPtr)1, IntPtr.Zero, 2, 25, out res); // ICON_BIG
          if (res != IntPtr.Zero) hIcon = res;
          if (hIcon == IntPtr.Zero) {
            SendMessageTimeout(hWnd, 0x007F, (IntPtr)2, IntPtr.Zero, 2, 25, out res); // ICON_SMALL2
            if (res != IntPtr.Zero) hIcon = res;
          }
          if (hIcon == IntPtr.Zero) {
            SendMessageTimeout(hWnd, 0x007F, IntPtr.Zero, IntPtr.Zero, 2, 25, out res); // ICON_SMALL
            if (res != IntPtr.Zero) hIcon = res;
          }
          if (hIcon == IntPtr.Zero) hIcon = GetClassLongPtr(hWnd, -14); // GCLP_HICON
          if (hIcon == IntPtr.Zero) hIcon = GetClassLongPtr(hWnd, -34); // GCLP_HICONSM
          if (hIcon != IntPtr.Zero) {
            string hIcoStr = HIconToPngBase64(hIcon, clamped);
            if (!string.IsNullOrEmpty(hIcoStr)) return hIcoStr;
          }
        }

        // 4. Shell / associated icon for files, portable exes, Steam shortcuts, custom-drive apps
        if (!isFrameOrBroker && !string.IsNullOrEmpty(exePath) && File.Exists(exePath)) {
          if (isSharedHost && !isBrowserHost) {
            // Only fall back to shared runtime binary icon when window exposed no HICON
            string peHost = ExtractIconFromFileIndex(exePath, 0, clamped);
            if (!string.IsNullOrEmpty(peHost)) return peHost;
          }
          string shellFileB64 = GetShellItemIconBase64(exePath, clamped);
          if (!string.IsNullOrEmpty(shellFileB64)) return shellFileB64;
          using (Icon ico = Icon.ExtractAssociatedIcon(exePath)) {
            if (ico != null) {
              string assocStr = HIconToPngBase64(ico.Handle, clamped);
              if (!string.IsNullOrEmpty(assocStr)) return assocStr;
            }
          }
        }

        // 5. Final shell:AppsFolder attempt for any registered AUMID
        if (!string.IsNullOrEmpty(aumid)) {
          string aumidName = aumid.StartsWith("shell:", StringComparison.OrdinalIgnoreCase) ? aumid : ("shell:AppsFolder\\" + aumid);
          string lastShell = GetShellItemIconBase64(aumidName, clamped);
          if (!string.IsNullOrEmpty(lastShell)) return lastShell;
        }
      } catch {}
      return "";
    }

    public class TaskbarWinItem {
      public long Hwnd;
      public string Title;
      public string Proc;
      public string ProcessName;
      public string Path;
      public string Aumid;
      public string RelaunchIcon;
      public string RelaunchCmd;
      public string RelaunchName;
      public string ClassName;
      public uint Pid;
      public bool OnCurrentDesktop;
      public bool IsMax;
      public bool IsMin;
      public bool IsActive;
      public string Screen;
      public long HMonitor;
      // Physical desktop rectangle.  Keeping this with the monitor identity
      // lets the Electron side prove that a maximized app was actually moved
      // below a reserved AppBar edge before showing a top overlay.
      public int Left;
      public int Top;
      public int Right;
      public int Bottom;
      public string IconData;
      public bool IsHung;
    }

    private sealed class RawWinSnap {
      public IntPtr HwndPtr;
      public string Title;
      public string ClassName;
      public string Aumid;
      public string RelaunchIcon;
      public string RelaunchCmd;
      public string RelaunchName;
      public string HostedPath;
      public uint EffectivePid;
      public bool OnCurrentDesktop;
      public uint Pid;
      public bool IsMin;
      public bool IsMax;
      public bool IsActive;
      public string Screen;
      public long HMonitor;
      public int Left;
      public int Top;
      public int Right;
      public int Bottom;
    }

    private static long GetFileStampCached(string filePath) {
      if (string.IsNullOrEmpty(filePath)) return 0;
      lock (iconCache) {
        long cached;
        if (_fileStampCache.TryGetValue(filePath, out cached)) return cached;
      }
      long stamp = 0;
      try {
        if (File.Exists(filePath)) stamp = File.GetLastWriteTimeUtc(filePath).Ticks;
      } catch {}
      lock (iconCache) {
        if (_fileStampCache.Count > 300) _fileStampCache.Clear();
        _fileStampCache[filePath] = stamp;
      }
      return stamp;
    }

    public static List<TaskbarWinItem> GetTaskbarWindows() {
      var snaps = new List<RawWinSnap>();
      var seenHwnds = new HashSet<long>();
      IntPtr hDefault = OpenDesktop("Default", 0, false, 0x01FF);
      Thread th = new Thread(() => {
        try {
          if (hDefault != IntPtr.Zero) SetThreadDesktop(hDefault);
          try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
          EnumWindows((hWnd, lParam) => {
            try {
              if (!IsTaskbarWindow(hWnd)) return true;
              long hNum = hWnd.ToInt64();
              if (!seenHwnds.Add(hNum)) return true;

              var sbT = new System.Text.StringBuilder(512);
              GetWindowText(hWnd, sbT, 512);
              string winTitle = sbT.ToString().Trim();
              if (string.IsNullOrEmpty(winTitle)) return true;

              var sbC = new System.Text.StringBuilder(128);
              GetClassName(hWnd, sbC, 128);
              string clsName = sbC.ToString();
              uint pid = 0;
              GetWindowThreadProcessId(hWnd, out pid);
              WindowIdentityInfo wid = GetWindowIdentity(hWnd, pid, clsName);
              bool isMinNow = IsIconic(hWnd);
              RECT windowRect = new RECT();
              bool hasWindowRect = false;
              IntPtr hMonSnap = IntPtr.Zero;
              if (isMinNow) {
                WINDOWPLACEMENT wp = new WINDOWPLACEMENT();
                wp.length = Marshal.SizeOf(typeof(WINDOWPLACEMENT));
                if (GetWindowPlacement(hWnd, ref wp) && (wp.rcNormalPosition.R - wp.rcNormalPosition.L) > 0 && wp.rcNormalPosition.L > -30000) {
                  windowRect = wp.rcNormalPosition;
                  hasWindowRect = true;
                  hMonSnap = MonitorFromRect(ref windowRect, 2);
                }
              }
              if (hMonSnap == IntPtr.Zero) hMonSnap = MonitorFromWindow(hWnd, 2);
              if (!hasWindowRect) {
                hasWindowRect = GetVisibleFrame(hWnd, 9, out windowRect, Marshal.SizeOf(typeof(RECT))) == 0;
                if (!hasWindowRect) hasWindowRect = GetWindowRect(hWnd, out windowRect);
              }
              lock (snaps) {
                snaps.Add(new RawWinSnap {
                  HwndPtr = hWnd,
                  Title = winTitle,
                  ClassName = clsName,
                  Aumid = wid.Aumid ?? "",
                  RelaunchIcon = wid.RelaunchIcon ?? "",
                  RelaunchCmd = wid.RelaunchCmd ?? "",
                  RelaunchName = wid.RelaunchName ?? "",
                  HostedPath = wid.EffectivePath ?? "",
                  EffectivePid = wid.EffectivePid != 0 ? wid.EffectivePid : pid,
                  OnCurrentDesktop = IsWindowOnCurrentDesktop(hWnd),
                  Pid = pid,
                  IsMin = isMinNow,
                  IsMax = IsZoomed(hWnd),
                  IsActive = IsTargetForeground(hWnd),
                  Screen = GetScreenCoords(hWnd),
                  HMonitor = hMonSnap.ToInt64(),
                  Left = hasWindowRect ? windowRect.L : 0,
                  Top = hasWindowRect ? windowRect.T : 0,
                  Right = hasWindowRect ? windowRect.R : 0,
                  Bottom = hasWindowRect ? windowRect.B : 0
                });
              }
            } catch {}
            return true;
          }, IntPtr.Zero);
        } finally {
          if (hDefault != IntPtr.Zero) { try { CloseDesktop(hDefault); } catch {} }
        }
      });
      th.IsBackground = true;
      bool joined = false;
      try {
        th.Start();
        joined = th.Join(480);
      } catch {
        if (!joined && hDefault != IntPtr.Zero) { try { CloseDesktop(hDefault); } catch {} }
      }

      List<RawWinSnap> snapCopy;
      lock (snaps) {
        snapCopy = new List<RawWinSnap>(snaps);
      }

      var budgetSw = System.Diagnostics.Stopwatch.StartNew();
      var list = new List<TaskbarWinItem>(snapCopy.Count);
      foreach (var s in snapCopy) {
        string path = !string.IsNullOrEmpty(s.HostedPath) ? s.HostedPath : "";
        string proc = "";
        uint idPid = s.EffectivePid != 0 ? s.EffectivePid : s.Pid;
        if (string.IsNullOrEmpty(path) && idPid != 0) {
          try { path = GetProcessPath(idPid); } catch {}
        }
        if (!string.IsNullOrEmpty(path)) {
          try { proc = System.IO.Path.GetFileNameWithoutExtension(path); } catch {}
        }
        if (string.IsNullOrEmpty(proc) && idPid != 0) {
          try { proc = System.Diagnostics.Process.GetProcessById((int)idPid).ProcessName; } catch {}
        }

        string stamp = (!string.IsNullOrEmpty(path) && !path.ToLowerInvariant().Contains("\\windowsapps\\"))
          ? GetFileStampCached(path).ToString() : "0";
        string iconKey = !string.IsNullOrEmpty(s.RelaunchIcon)
          ? ("rel|" + (s.Aumid ?? "") + "|" + s.RelaunchIcon)
          : (!string.IsNullOrEmpty(s.Aumid)
              ? ("aumid|" + s.Aumid + "|" + stamp)
              : (!string.IsNullOrEmpty(path)
                  ? ("path|" + path + "|" + stamp)
                  : (!string.IsNullOrEmpty(proc) ? ("proc|" + proc + "|h:" + s.HwndPtr.ToInt64()) : ("title|" + s.Title))));
        string iconData = "";
        try {
          CachedIconEntry cachedEntry = null;
          bool found = false;
          bool inMissCooldown = false;
          long nowTicks = DateTime.UtcNow.Ticks;
          long ttlTicks = TimeSpan.FromMinutes(15).Ticks;
          if (!string.IsNullOrEmpty(iconKey)) {
            lock (iconCache) {
              if (iconCache.TryGetValue(iconKey, out cachedEntry) && !string.IsNullOrEmpty(cachedEntry.DataUrl) && (nowTicks - cachedEntry.CachedTicks) < ttlTicks) {
                found = true;
                iconCacheLru.Remove(iconKey);
                iconCacheLru.AddLast(iconKey);
              } else {
                if (cachedEntry != null) {
                  iconCache.Remove(iconKey);
                  iconCacheLru.Remove(iconKey);
                }
                IconMissEntry miss;
                if (iconMissCache.TryGetValue(iconKey, out miss) && nowTicks < miss.NextRetryTicks) {
                  inMissCooldown = true;
                }
              }
            }
          }
          if (found) {
            iconData = cachedEntry.DataUrl;
          } else if (!inMissCooldown && budgetSw.ElapsedMilliseconds < 220) {
            iconData = GetWindowIconBase64(s.HwndPtr, path, s.Aumid, s.RelaunchIcon, 96);
            if (!string.IsNullOrEmpty(iconKey)) {
              lock (iconCache) {
                if (!string.IsNullOrEmpty(iconData)) {
                  iconMissCache.Remove(iconKey);
                  if (iconCache.ContainsKey(iconKey)) iconCacheLru.Remove(iconKey);
                  iconCache[iconKey] = new CachedIconEntry { DataUrl = iconData, CachedTicks = nowTicks };
                  iconCacheLru.AddLast(iconKey);
                  while (iconCache.Count > 180 && iconCacheLru.First != null) {
                    string evictKey = iconCacheLru.First.Value;
                    iconCacheLru.RemoveFirst();
                    iconCache.Remove(evictKey);
                  }
                } else {
                  IconMissEntry prevMiss;
                  int fails = iconMissCache.TryGetValue(iconKey, out prevMiss) ? (prevMiss.FailCount + 1) : 1;
                  int backoffSec = fails == 1 ? 2 : (fails == 2 ? 5 : (fails == 3 ? 15 : 45));
                  if (iconMissCache.Count > 128) iconMissCache.Clear();
                  iconMissCache[iconKey] = new IconMissEntry { FailCount = fails, NextRetryTicks = nowTicks + TimeSpan.FromSeconds(backoffSec).Ticks };
                }
              }
            }
          }
        } catch {}

        list.Add(new TaskbarWinItem {
          Hwnd = s.HwndPtr.ToInt64(),
          Title = s.Title,
          Proc = proc ?? "",
          ProcessName = proc ?? "",
          Path = path ?? "",
          Aumid = s.Aumid ?? "",
          RelaunchIcon = s.RelaunchIcon ?? "",
          RelaunchCmd = s.RelaunchCmd ?? "",
          RelaunchName = s.RelaunchName ?? "",
          ClassName = s.ClassName ?? "",
          Pid = idPid,
          OnCurrentDesktop = s.OnCurrentDesktop,
          IsMin = s.IsMin,
          IsMax = s.IsMax,
          IsActive = s.IsActive,
          Screen = s.Screen ?? "",
          HMonitor = s.HMonitor,
          Left = s.Left,
          Top = s.Top,
          Right = s.Right,
          Bottom = s.Bottom,
          IconData = iconData ?? "",
          IsHung = IsHungAppWindow(s.HwndPtr)
        });
      }
      return list;
    }

    public static string ResolveKnownFolderPath(string guidStr) {
      try {
        if (string.IsNullOrEmpty(guidStr)) return "";
        Guid g = new Guid(guidStr);
        IntPtr pPath;
        if (SHGetKnownFolderPath(g, 0, IntPtr.Zero, out pPath) == 0 && pPath != IntPtr.Zero) {
          string res = Marshal.PtrToStringUni(pPath);
          Marshal.FreeCoTaskMem(pPath);
          return res ?? "";
        }
      } catch {}
      return "";
    }

    private static bool IsTargetForeground(IntPtr target) {
      if (target == IntPtr.Zero) return false;
      IntPtr fg = GetForegroundWindow();
      if (fg == target) return true;
      if (fg == IntPtr.Zero) return false;
      if (GetAncestor(fg, 2) == target || GetAncestor(fg, 3) == target) return true;
      IntPtr childCore = FindWindowEx(target, IntPtr.Zero, "Windows.UI.Core.CoreWindow", null);
      return childCore != IntPtr.Zero && childCore == fg;
    }

    private static bool WaitUntil(Func<bool> pred, int maxMs) {
      if (pred()) return true;
      var sw = System.Diagnostics.Stopwatch.StartNew();
      while (sw.ElapsedMilliseconds < maxMs) {
        Thread.Sleep(2);
        if (pred()) return true;
      }
      return pred();
    }

    public static bool ForceForeground(IntPtr hWnd) {
      if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return false;
      try {
        IntPtr root = GetAncestor(hWnd, 2); // GA_ROOT
        if (root != IntPtr.Zero && IsWindow(root)) hWnd = root;
        if (IsTargetForeground(hWnd)) return true;

        // Fast path: documented Win32 foreground grant without thread queue attachment or blocking sleep
        AllowSetForegroundWindow(-1);
        SetForegroundWindow(hWnd);
        BringWindowToTop(hWnd);
        if (IsTargetForeground(hWnd)) return true;

        // Guarded thread-input attach only if neither foreground nor target window thread is hung
        IntPtr fg = GetForegroundWindow();
        bool targetHung = IsHungAppWindow(hWnd);
        bool fgHung = (fg != IntPtr.Zero) && IsHungAppWindow(fg);
        uint pid;
        uint fgTid = (fg != IntPtr.Zero && !fgHung) ? GetWindowThreadProcessId(fg, out pid) : 0;
        uint curTid = GetCurrentThreadId();
        uint targetTid = (!targetHung) ? GetWindowThreadProcessId(hWnd, out pid) : 0;
        bool a1 = false, a2 = false;
        try {
          if (fgTid != 0 && fgTid != curTid) a1 = AttachThreadInput(curTid, fgTid, true);
          if (targetTid != 0 && targetTid != curTid && targetTid != fgTid) a2 = AttachThreadInput(curTid, targetTid, true);
          SetForegroundWindow(hWnd);
          BringWindowToTop(hWnd);
        } finally {
          if (a2) AttachThreadInput(curTid, targetTid, false);
          if (a1) AttachThreadInput(curTid, fgTid, false);
        }
        if (WaitUntil(() => IsTargetForeground(hWnd), 14)) return true;

        // Non-topmost Z-raise fallback (avoids HWND_TOPMOST flicker and deprecated SwitchToThisWindow)
        if (!targetHung) {
          SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0043); // HWND_TOP | SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW
          SetForegroundWindow(hWnd);
          BringWindowToTop(hWnd);
          return WaitUntil(() => IsTargetForeground(hWnd), 12);
        }
        return IsTargetForeground(hWnd);
      } catch {
        return false;
      }
    }

    public static bool IsProtectedSystemOrOwnWindow(IntPtr hWnd, out string reason) {
      reason = "";
      if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) {
        reason = "invalid_hwnd";
        return true;
      }
      uint pid = 0;
      GetWindowThreadProcessId(hWnd, out pid);
      if (ParentPid > 0 && pid == (uint)ParentPid) {
        reason = "own_process_window";
        return true;
      }
      var sbC = new System.Text.StringBuilder(128);
      if (GetClassName(hWnd, sbC, 128) > 0) {
        string cls = sbC.ToString();
        if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd" ||
            cls == "EdgeUiInputTopWndClass" || cls == "Windows.UI.Core.CoreWindow" || cls == "TopLevelWindowForOverflowXamlIsland") {
          reason = "protected_system_window";
          return true;
        }
      }
      var sbT = new System.Text.StringBuilder(256);
      GetWindowText(hWnd, sbT, 256);
      string t = sbT.ToString().Trim();
      if (t == "Program Manager" || t == "Windows Input Experience" || t == "MeNotch Custom Taskbar Dock" || t == "MeNotch") {
        reason = "protected_system_title";
        return true;
      }
      return false;
    }

    private static bool ResolveSafeTargetWindow(IntPtr hWnd, out IntPtr targetHwnd, out string reason) {
      targetHwnd = IntPtr.Zero;
      reason = "";
      if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) {
        reason = "invalid_hwnd";
        return false;
      }
      IntPtr root = GetAncestor(hWnd, 2);
      IntPtr candidate = (root != IntPtr.Zero && IsWindow(root)) ? root : hWnd;
      if (IsProtectedSystemOrOwnWindow(candidate, out reason)) {
        return false;
      }
      targetHwnd = candidate;
      return true;
    }

    public static bool FocusWindow(IntPtr hWnd) {
      string reason = "";
      return ExecuteWindowAction("focus", hWnd, out reason);
    }

    public static bool MinimizeWindow(IntPtr hWnd) {
      string reason = "";
      return ExecuteWindowAction("min", hWnd, out reason);
    }

    public static bool MaximizeWindow(IntPtr hWnd) {
      string reason = "";
      return ExecuteWindowAction("max", hWnd, out reason);
    }

    public static bool RestoreWindow(IntPtr hWnd) {
      string reason = "";
      return ExecuteWindowAction("restore", hWnd, out reason);
    }

    public static string ExecuteWindowActionDetailed(string action, IntPtr hWnd) {
      bool ok = false;
      bool fgOk = false;
      string localReason = "";
      string confirmedState = "";
      try {
        int expiredFlag = 0;
        bool joined = RunOnDefaultDesktop(() => {
          if (System.Threading.Interlocked.CompareExchange(ref expiredFlag, 0, 0) != 0) { ok = false; localReason = "expired_before_dispatch"; return; }
          IntPtr target;
          if (!ResolveSafeTargetWindow(hWnd, out target, out localReason)) {
            ok = false;
            return;
          }
          if (action == "close") {
            bool sent = PostMessage(target, 0x0010, IntPtr.Zero, IntPtr.Zero);
            if (!sent) {
              int err = Marshal.GetLastWin32Error();
              sent = PostMessage(target, 0x0112, new IntPtr(0xF060), IntPtr.Zero);
              if (!sent && err == 5) localReason = "elevated_target_uipi_blocked";
            }
            ok = sent;
            if (ok) confirmedState = WaitUntil(() => !IsWindow(target), 120) ? "closed" : "closing";
            else if (string.IsNullOrEmpty(localReason)) localReason = "close_post_failed";
            return;
          }
          bool targetHung = IsHungAppWindow(target);
          int primaryWaitMs = targetHung ? 15 : 140;
          int fallbackWaitMs = targetHung ? 10 : 100;
          if (action == "toggle") {
            if (IsIconic(target)) {
              ShowWindowAsync(target, 9);
              if (!WaitUntil(() => !IsIconic(target), primaryWaitMs) && !targetHung) {
                PostMessage(target, 0x0112, new IntPtr(0xF120), IntPtr.Zero);
                WaitUntil(() => !IsIconic(target), fallbackWaitMs);
              }
              if (IsIconic(target)) {
                ok = false;
                localReason = targetHung ? "target_not_responding" : "restore_not_confirmed";
                return;
              }
              fgOk = ForceForeground(target);
              ok = true;
              confirmedState = IsZoomed(target) ? "maximized" : (fgOk ? "focused" : "restored");
              if (!fgOk) localReason = "restored_focus_restricted";
              return;
            }
            if (IsTargetForeground(target)) {
              bool swOk = ShowWindowAsync(target, 6);
              if (!WaitUntil(() => IsIconic(target), primaryWaitMs) && !targetHung) {
                bool pmOk = PostMessage(target, 0x0112, new IntPtr(0xF020), IntPtr.Zero);
                int err = Marshal.GetLastWin32Error();
                WaitUntil(() => IsIconic(target), fallbackWaitMs);
                if (!IsIconic(target) && !pmOk && !swOk && err == 5) localReason = "elevated_target_uipi_blocked";
              }
              ok = IsIconic(target);
              if (ok) confirmedState = "minimized";
              else if (string.IsNullOrEmpty(localReason)) localReason = targetHung ? "target_not_responding" : "minimize_not_confirmed";
              return;
            }
            fgOk = !IsIconic(target) && ForceForeground(target);
            ok = fgOk;
            if (ok) confirmedState = IsZoomed(target) ? "maximized" : "focused";
            else localReason = targetHung ? "target_not_responding" : "focus_blocked_by_os";
            return;
          }
          if (action == "focus") {
            bool wasMin = IsIconic(target);
            if (wasMin) {
              ShowWindowAsync(target, 9);
              if (!WaitUntil(() => !IsIconic(target), primaryWaitMs) && !targetHung) {
                PostMessage(target, 0x0112, new IntPtr(0xF120), IntPtr.Zero);
                WaitUntil(() => !IsIconic(target), fallbackWaitMs);
              }
              if (IsIconic(target)) {
                ok = false;
                localReason = targetHung ? "target_not_responding" : "restore_not_confirmed";
                return;
              }
            }
            fgOk = ForceForeground(target);
            ok = wasMin ? true : fgOk;
            if (ok) confirmedState = IsZoomed(target) ? "maximized" : (fgOk ? "focused" : "restored");
            if (!fgOk) localReason = targetHung ? "target_not_responding" : (wasMin ? "restored_focus_restricted" : "focus_blocked_by_os");
            return;
          }
          if (action == "min") {
            if (!IsIconic(target)) {
              bool swOk = ShowWindowAsync(target, 6);
              if (!WaitUntil(() => IsIconic(target), primaryWaitMs) && !targetHung) {
                bool pmOk = PostMessage(target, 0x0112, new IntPtr(0xF020), IntPtr.Zero);
                int err = Marshal.GetLastWin32Error();
                WaitUntil(() => IsIconic(target), fallbackWaitMs);
                if (!IsIconic(target) && !pmOk && !swOk && err == 5) localReason = "elevated_target_uipi_blocked";
              }
            }
            ok = IsIconic(target);
            if (ok) confirmedState = "minimized";
            else if (string.IsNullOrEmpty(localReason)) localReason = targetHung ? "target_not_responding" : "minimize_not_confirmed";
            return;
          }
          if (action == "max") {
            if (IsIconic(target)) {
              ShowWindowAsync(target, 9);
              if (!WaitUntil(() => !IsIconic(target), primaryWaitMs) && !targetHung) {
                PostMessage(target, 0x0112, new IntPtr(0xF120), IntPtr.Zero);
                WaitUntil(() => !IsIconic(target), fallbackWaitMs);
              }
            }
            if (!IsZoomed(target)) {
              bool swOk = ShowWindowAsync(target, 3);
              if (!WaitUntil(() => IsZoomed(target), targetHung ? 15 : 150) && !targetHung) {
                bool pmOk = PostMessage(target, 0x0112, new IntPtr(0xF030), IntPtr.Zero);
                int err = Marshal.GetLastWin32Error();
                WaitUntil(() => IsZoomed(target), 110);
                if (!IsZoomed(target) && !pmOk && !swOk && err == 5) localReason = "elevated_target_uipi_blocked";
              }
            }
            fgOk = ForceForeground(target);
            ok = IsZoomed(target);
            if (ok) confirmedState = "maximized";
            else if (string.IsNullOrEmpty(localReason)) localReason = targetHung ? "target_not_responding" : "maximize_not_supported";
            return;
          }
          if (action == "restore") {
            bool wasIconic = IsIconic(target);
            bool wasZoomed = IsZoomed(target);
            ShowWindowAsync(target, wasIconic ? 9 : 1);
            Func<bool> restoredCheck = () => (wasIconic && !IsIconic(target)) || (!wasIconic && (!wasZoomed || !IsZoomed(target)));
            if (!WaitUntil(restoredCheck, primaryWaitMs) && !targetHung) {
              PostMessage(target, 0x0112, new IntPtr(0xF120), IntPtr.Zero);
              WaitUntil(() => !IsIconic(target) && (wasIconic || !wasZoomed || !IsZoomed(target)), fallbackWaitMs);
            }
            ok = !IsIconic(target) && (wasIconic || !wasZoomed || !IsZoomed(target));
            fgOk = ok ? ForceForeground(target) : false;
            if (ok) confirmedState = IsZoomed(target) ? "maximized" : "restored";
            else localReason = targetHung ? "target_not_responding" : "restore_not_confirmed";
            return;
          }
          localReason = "unknown_action";
        }, 1100);
        if (!joined && !ok) { System.Threading.Interlocked.Exchange(ref expiredFlag, 1); if (string.IsNullOrEmpty(localReason)) localReason = "window_worker_timeout"; }
      } catch (Exception ex) {
        localReason = ex.Message;
      }
      return ok ? ("ok|" + confirmedState + "|" + localReason + "|" + (fgOk ? "true" : "false")) : ("err|" + (string.IsNullOrEmpty(localReason) ? "action_failed" : localReason));
    }
    public static bool ExecuteWindowAction(string action, IntPtr hWnd, out string reason) {
      string res = ExecuteWindowActionDetailed(action, hWnd);
      if (res.StartsWith("ok|")) {
        reason = "";
        return true;
      }
      reason = res.Length > 4 ? res.Substring(4) : "action_failed";
      return false;
    }

    public static bool ActivateTrayProcess(string targetName) {
      if (string.IsNullOrWhiteSpace(targetName)) return false;
      bool activated = false;
      try {
        string needle = targetName.Replace(".exe", "").Trim();
        IntPtr hDefault = OpenDesktop("Default", 0, false, 0x01FF);
        IntPtr fallbackHwnd = IntPtr.Zero;
        Thread th = new Thread(() => {
          if (hDefault != IntPtr.Zero) SetThreadDesktop(hDefault);
          IntPtr bestHwnd = IntPtr.Zero;
          EnumWindows((hWnd, lParam) => {
            try {
              uint pid = 0;
              GetWindowThreadProcessId(hWnd, out pid);
              if (pid == 0) return true;
              string path = GetProcessPath(pid);
              if (string.IsNullOrEmpty(path)) return true;
              string pname = Path.GetFileNameWithoutExtension(path);
              if (!pname.Equals(needle, StringComparison.OrdinalIgnoreCase)) return true;

              var sbT = new System.Text.StringBuilder(256);
              GetWindowText(hWnd, sbT, 256);
              string t = sbT.ToString().Trim();
              var sbC = new System.Text.StringBuilder(128);
              GetClassName(hWnd, sbC, 128);
              string cls = sbC.ToString();
              if (cls == "IME" || cls == "MSCTFIME UI" || cls == "GDI+ Hook Window Class" || cls.StartsWith("HwndWrapper[DefaultDomain")) return true;
              if (IsWindowVisible(hWnd) && !string.IsNullOrEmpty(t)) {
                bestHwnd = hWnd;
                return false;
              }
              if (fallbackHwnd == IntPtr.Zero && !string.IsNullOrEmpty(t)) {
                fallbackHwnd = hWnd;
              }
            } catch {}
            return true;
          }, IntPtr.Zero);
          IntPtr targetHwnd = (bestHwnd != IntPtr.Zero) ? bestHwnd : fallbackHwnd;
          if (targetHwnd != IntPtr.Zero) {
            if (IsIconic(targetHwnd)) ShowWindowAsync(targetHwnd, 9);
            else if (!IsWindowVisible(targetHwnd)) ShowWindowAsync(targetHwnd, 5);
            ForceForeground(targetHwnd);
            activated = true;
          }
        });
        th.IsBackground = true;
        th.Start();
        th.Join(700);
        if (hDefault != IntPtr.Zero && !th.IsAlive) { try { CloseDesktop(hDefault); } catch {} }
      } catch {}
      return activated;
    }

    public static bool TryCloseTrayProcess(string targetName, out string reason) {
      reason = "tray_quit_unsupported";
      if (string.IsNullOrWhiteSpace(targetName)) {
        reason = "missing_process_name";
        return false;
      }
      bool sentClose = false;
      try {
        string needle = targetName.Replace(".exe", "").Trim();
        IntPtr hDefault = OpenDesktop("Default", 0, false, 0x01FF);
        Thread th = new Thread(() => {
          if (hDefault != IntPtr.Zero) SetThreadDesktop(hDefault);
          var targets = new System.Collections.Generic.List<IntPtr>();
          EnumWindows((hWnd, lParam) => {
            try {
              uint pid = 0;
              GetWindowThreadProcessId(hWnd, out pid);
              if (pid == 0 || (ParentPid > 0 && pid == (uint)ParentPid)) return true;
              string path = GetProcessPath(pid);
              if (string.IsNullOrEmpty(path)) return true;
              string pname = Path.GetFileNameWithoutExtension(path);
              if (!pname.Equals(needle, StringComparison.OrdinalIgnoreCase)) return true;
              var sbC = new System.Text.StringBuilder(128);
              GetClassName(hWnd, sbC, 128);
              string cls = sbC.ToString();
              if (cls == "IME" || cls == "MSCTFIME UI" || cls == "GDI+ Hook Window Class" || cls.StartsWith("HwndWrapper[DefaultDomain")) return true;
              var sbT = new System.Text.StringBuilder(256);
              GetWindowText(hWnd, sbT, 256);
              if (IsWindowVisible(hWnd) || !string.IsNullOrWhiteSpace(sbT.ToString())) {
                targets.Add(hWnd);
              }
            } catch {}
            return true;
          }, IntPtr.Zero);
          foreach (var hwndTarget in targets) {
            if (PostMessage(hwndTarget, 0x0010, IntPtr.Zero, IntPtr.Zero)) {
              sentClose = true;
            }
          }
        });
        th.IsBackground = true;
        th.Start();
        th.Join(700);
        if (hDefault != IntPtr.Zero && !th.IsAlive) { try { CloseDesktop(hDefault); } catch {} }
        if (sentClose) reason = "";
      } catch (Exception ex) {
        reason = ex.Message;
      }
      return sentClose;
    }

    public static string CaptureWindowThumbnail(IntPtr hWnd) {
      try {
        if (hWnd == IntPtr.Zero || !IsWindowVisible(hWnd) || IsIconic(hWnd)) return "";
        IntPtr root = GetAncestor(hWnd, 2);
        if (root != IntPtr.Zero) hWnd = root;
        RECT r;
        if (!GetWindowRect(hWnd, out r)) return "";
        int w = r.R - r.L;
        int h = r.B - r.T;
        if (w < 60 || h < 60 || w > 5000 || h > 5000) return "";
        using (Bitmap src = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
          using (Graphics g = Graphics.FromImage(src)) {
            IntPtr hdc = g.GetHdc();
            bool ok = false;
            try {
              ok = PrintWindow(hWnd, hdc, 2);
              if (!ok) ok = PrintWindow(hWnd, hdc, 0);
            } finally { g.ReleaseHdc(hdc); }
            if (!ok) return "";
          }
          int tw = 220;
          int th = Math.Max(70, Math.Min(150, (int)Math.Round((double)h / w * tw)));
          using (Bitmap dst = new Bitmap(tw, th, PixelFormat.Format24bppRgb)) {
            using (Graphics dg = Graphics.FromImage(dst)) {
              dg.CompositingQuality = System.Drawing.Drawing2D.CompositingQuality.HighQuality;
              dg.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
              dg.DrawImage(src, new Rectangle(0, 0, tw, th));
            }
            if (IsUniformOrBlankBitmap(dst)) return "";
            using (MemoryStream ms = new MemoryStream()) {
              dst.Save(ms, ImageFormat.Jpeg);
              byte[] arr = ms.ToArray();
              if (arr.Length < 400) return "";
              return "data:image/jpeg;base64," + Convert.ToBase64String(arr);
            }
          }
        }
      } catch {
        return "";
      }
    }

    private static bool IsUniformOrBlankBitmap(Bitmap bmp) {
      if (bmp == null || bmp.Width < 4 || bmp.Height < 4) return true;
      int minL = 255, maxL = 0;
      long sumL = 0;
      int count = 0;
      int stepX = Math.Max(1, bmp.Width / 12);
      int stepY = Math.Max(1, bmp.Height / 8);
      for (int y = stepY / 2; y < bmp.Height; y += stepY) {
        for (int x = stepX / 2; x < bmp.Width; x += stepX) {
          Color c = bmp.GetPixel(x, y);
          int luma = (c.R * 299 + c.G * 587 + c.B * 114) / 1000;
          if (luma < minL) minL = luma;
          if (luma > maxL) maxL = luma;
          sumL += luma;
          count++;
        }
      }
      if (count == 0) return true;
      double mean = (double)sumL / count;
      int range = maxL - minL;
      // Reject uniform blank white (>= 242) or uniform blank black (<= 14) captures
      if (range <= 8 && (mean >= 242 || mean <= 14)) return true;
      return false;
    }

    public static bool CloseWindow(IntPtr hWnd) {
      string reason = "";
      return ExecuteWindowAction("close", hWnd, out reason);
    }

    public static bool SetDesktopWorkAreas(int[] flatRects) {
      // Deprecated: per-monitor work area reservation uses real SHAppBarMessage (SyncAppBars), not SPI_SETWORKAREA loops.
      Console.Error.WriteLine("[MeNotch PS] SetDesktopWorkAreas ignored; use SyncAppBars instead.");
      return false;
    }

    public static bool SetDesktopWorkArea(int left, int top, int right, int bottom) {
      return false;
    }

    public static void RestoreOriginalWorkArea() {
      try { ClearAppBars(); } catch (Exception ex) {
        Console.Error.WriteLine("[MeNotch PS] RestoreOriginalWorkArea ClearAppBars failed: " + ex.Message);
      }
      _hasModifiedWorkArea = false;
    }

    private static readonly object _shutdownLock = new object();
    private static volatile bool _shutdownRestored = false;

    public static void ShutdownRestoreOnce(bool fromCrashOrEof) {
      lock (_shutdownLock) {
        if (_shutdownRestored) return;
        _shutdownRestored = true;
        bool wasHiddenInMem = _suppressNativePrimary || _suppressNativeSecondary || _alteredAppBarState;
        bool modWorkInMem = _hasModifiedWorkArea || _appBarSlots.Count > 0;
        _suppressNativePrimary = false;
        _suppressNativeSecondary = false;
        _releaseEdgeAutoHide = false;

        string recPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "menotch", "native-taskbar-recovery.json");
        bool fileSaysHidden = false;
        bool wasAhFromFile = false;
        try {
          if (File.Exists(recPath)) {
            string json = File.ReadAllText(recPath);
            fileSaysHidden = System.Text.RegularExpressions.Regex.IsMatch(json, "\"nativeHidden\"\\s*:\\s*true", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            wasAhFromFile = System.Text.RegularExpressions.Regex.IsMatch(json, "\"wasAutoHide\"\\s*:\\s*true", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
          }
        } catch (Exception ex) {
          Console.Error.WriteLine("[MeNotch PS] ShutdownRestoreOnce read recovery failed: " + ex.Message);
        }

        try { ClearDwmPreviews(); } catch {}
        try { SetRawMouseWatch(false, 0, 0); } catch {}
        try { ClearAppBars(); } catch {}
        try {
          if (_abRegistered && _pumpHwnd != IntPtr.Zero) {
            _abRegistered = false;
            APPBARDATA abdRm = new APPBARDATA();
            abdRm.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
            abdRm.hWnd = _pumpHwnd;
            SHAppBarMessage(1, ref abdRm); // ABM_REMOVE
          }
        } catch {}
        if (wasHiddenInMem || modWorkInMem || fileSaysHidden) {
          try { SetNativeTaskbarSuppression(false, false); } catch (Exception ex) {
            Console.Error.WriteLine("[MeNotch PS] ShutdownRestoreOnce SetNativeTaskbarSuppression failed: " + ex.Message);
          }
          if (fileSaysHidden && _hasOrigAppBarState) {
            try { SetAllTaskbarsAutoHide((_origAppBarState & 1) != 0); } catch {}
          } else if (fileSaysHidden) {
            try { SetAllTaskbarsAutoHide(wasAhFromFile); } catch {}
          }
          // Ping Shell_TrayWnd and all Shell_SecondaryTrayWnd taskbars to verify visible on exit/crash
          RunOnDefaultDesktop(() => {
            IntPtr hp = FindWindow("Shell_TrayWnd", null);
            if (hp != IntPtr.Zero) {
              ShowWindowAsync(hp, 5);
              if (!IsWindowVisible(hp)) SetWindowPos(hp, IntPtr.Zero, 0, 0, 0, 0, 0x0057);
              IntPtr res = IntPtr.Zero;
              SendMessageTimeout(hp, 0, IntPtr.Zero, IntPtr.Zero, 2, 250, out res);
            }
            IntPtr hs = IntPtr.Zero;
            while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
              ShowWindowAsync(hs, 5);
              if (!IsWindowVisible(hs)) SetWindowPos(hs, IntPtr.Zero, 0, 0, 0, 0, 0x0057);
            }
          }, 450);
          try {
            string recDir = Path.GetDirectoryName(recPath);
            if (!string.IsNullOrEmpty(recDir)) Directory.CreateDirectory(recDir);
            File.WriteAllText(recPath, "{\"nativeHidden\":false,\"wasAutoHide\":false,\"restoredBy\":\"" + (fromCrashOrEof ? "sentinel" : "quit") + "\"}");
          } catch (Exception ex) {
            Console.Error.WriteLine("[MeNotch PS] ShutdownRestoreOnce write recovery failed: " + ex.Message);
          }
        }
      }
    }

    public static void StartSentinel(int parentPid) {
      ParentPid = parentPid;
      if (parentPid <= 0) return;
      Thread t = new Thread(() => {
        try {
          var p = System.Diagnostics.Process.GetProcessById(parentPid);
          while (!p.HasExited) {
            if (p.WaitForExit(250)) break;
            try { p.Refresh(); } catch { break; }
          }
        } catch {}
        try { ClearDwmPreviews(); } catch {}
        ShutdownRestoreOnce(true);
        try { System.Environment.Exit(0); } catch {}
      });
      t.IsBackground = false;
      t.Start();
    }
  }
}

namespace TwoCodeMon {
  public static class Front {
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] public struct INFO { public int Size; public RECT Monitor; public RECT Work; public uint Flags; }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref INFO i);
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
    public static string Screen() {
      IntPtr old = IntPtr.Zero;
      try { old = SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
      try {
        INFO i = new INFO(); i.Size = Marshal.SizeOf(typeof(INFO));
        if (!GetMonitorInfo(MonitorFromWindow(GetForegroundWindow(), 2), ref i)) return "";
        return i.Monitor.L + "," + i.Monitor.T + "," + (i.Monitor.R - i.Monitor.L) + "," + (i.Monitor.B - i.Monitor.T);
      } finally { if (old != IntPtr.Zero) { try { SetThreadDpiAwarenessContext(old); } catch {} } }
    }
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref POINT pt);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr hWnd);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);
    [DllImport("gdi32.dll")] static extern uint GetPixel(IntPtr hdc, int nXPos, int nYPos);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);
    delegate bool MonEnumProc(IntPtr hMon, IntPtr hdcMon, ref RECT lprcMon, IntPtr dwData);
    [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr lprcClip, MonEnumProc lpfnEnum, IntPtr dwData);
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X; public int Y; }

    static string SampleMonitorInfo(IntPtr hdc, INFO mi, int offsetPx, bool isTop) {
      int mw = Math.Max(100, mi.Monitor.R - mi.Monitor.L);
      int y = isTop ? (mi.Monitor.T + Math.Max(4, offsetPx)) : (mi.Monitor.B - Math.Max(4, offsetPx));
      y = Math.Max(mi.Monitor.T + 2, Math.Min(mi.Monitor.B - 2, y));
      double sum = 0.0;
      double sumSq = 0.0;
      int count = 0;
      for (int i = 1; i <= 8; i++) {
        int x = mi.Monitor.L + (mw * i) / 9;
        uint px = GetPixel(hdc, x, y);
        if (px == 0xFFFFFFFFu) continue;
        double r = (px & 0xFF) / 255.0;
        double g = ((px >> 8) & 0xFF) / 255.0;
        double b = ((px >> 16) & 0xFF) / 255.0;
        double luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sum += luma;
        sumSq += luma * luma;
        count++;
      }
      if (count == 0) return "";
      double mean = sum / count;
      double lumaVar = Math.Max(0.0, (sumSq / count) - (mean * mean));
      double sd = Math.Sqrt(lumaVar);
      string tone = mean >= 0.56 ? "light" : (sd >= 0.14 ? "busy" : "dark");
      return string.Format(System.Globalization.CultureInfo.InvariantCulture, "{0:F3}|{1:F3}|{2}", mean, sd, tone);
    }

    public static string SampleAllBackdrops(int offsetPx, bool isTop) {
      IntPtr old = IntPtr.Zero;
      try { old = SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
      IntPtr hdc = IntPtr.Zero;
      IntPtr hDef = IntPtr.Zero;
      try {
        hDef = TwoCode.Front.OpenDesktop("Default", 0, false, 0x01FF);
        if (hDef != IntPtr.Zero) { try { TwoCode.Front.SetThreadDesktop(hDef); } catch {} }
        hdc = GetDC(IntPtr.Zero);
        if (hdc == IntPtr.Zero) return "";
        var sb = new System.Text.StringBuilder();
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr hMon, IntPtr hdcM, ref RECT rc, IntPtr data) => {
          INFO mi = new INFO(); mi.Size = Marshal.SizeOf(typeof(INFO));
          if (GetMonitorInfo(hMon, ref mi)) {
            string res = SampleMonitorInfo(hdc, mi, offsetPx, isTop);
            if (!string.IsNullOrEmpty(res)) {
              if (sb.Length > 0) sb.Append(";");
              sb.Append(mi.Monitor.L).Append(",").Append(mi.Monitor.T).Append("=").Append(res);
            }
          }
          return true;
        }, IntPtr.Zero);
        return sb.ToString();
      } catch {
        return "";
      } finally {
        if (hdc != IntPtr.Zero) { try { ReleaseDC(IntPtr.Zero, hdc); } catch {} }
        if (hDef != IntPtr.Zero) { try { TwoCode.Front.CloseDesktop(hDef); } catch {} }
        if (old != IntPtr.Zero) { try { SetThreadDpiAwarenessContext(old); } catch {} }
      }
    }

    public static string SampleBackdrop(int offsetPx, bool isTop) {
      IntPtr old = IntPtr.Zero;
      try { old = SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
      IntPtr hdc = IntPtr.Zero;
      IntPtr hDef = IntPtr.Zero;
      try {
        hDef = TwoCode.Front.OpenDesktop("Default", 0, false, 0x01FF);
        if (hDef != IntPtr.Zero) { try { TwoCode.Front.SetThreadDesktop(hDef); } catch {} }
        IntPtr hMon = MonitorFromWindow(GetForegroundWindow(), 2);
        INFO mi = new INFO(); mi.Size = Marshal.SizeOf(typeof(INFO));
        if (!GetMonitorInfo(hMon, ref mi)) return "";
        int mw = Math.Max(100, mi.Monitor.R - mi.Monitor.L);
        int y = isTop ? (mi.Monitor.T + Math.Max(4, offsetPx)) : (mi.Monitor.B - Math.Max(4, offsetPx));
        y = Math.Max(mi.Monitor.T + 2, Math.Min(mi.Monitor.B - 2, y));
        hdc = GetDC(IntPtr.Zero);
        if (hdc == IntPtr.Zero) return "";
        double sum = 0.0;
        double sumSq = 0.0;
        int count = 0;
        for (int i = 1; i <= 8; i++) {
          int x = mi.Monitor.L + (mw * i) / 9;
          uint px = GetPixel(hdc, x, y);
          if (px == 0xFFFFFFFFu) continue;
          double r = (px & 0xFF) / 255.0;
          double g = ((px >> 8) & 0xFF) / 255.0;
          double b = ((px >> 16) & 0xFF) / 255.0;
          double luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          sum += luma;
          sumSq += luma * luma;
          count++;
        }
        if (count == 0) return "";
        double mean = sum / count;
        double lumaVar = Math.Max(0.0, (sumSq / count) - (mean * mean));
        double sd = Math.Sqrt(lumaVar);
        string tone = mean >= 0.56 ? "light" : (sd >= 0.14 ? "busy" : "dark");
        return string.Format(System.Globalization.CultureInfo.InvariantCulture, "{0:F3}|{1:F3}|{2}", mean, sd, tone);
      } catch {
        return "";
      } finally {
        if (hdc != IntPtr.Zero) { try { ReleaseDC(IntPtr.Zero, hdc); } catch {} }
        if (hDef != IntPtr.Zero) { try { TwoCode.Front.CloseDesktop(hDef); } catch {} }
        if (old != IntPtr.Zero) { try { SetThreadDpiAwarenessContext(old); } catch {} }
      }
    }
    public static bool Covers() {
      if (TwoCode.Front.IsInteractiveMoveActive()) return false;
      IntPtr old = IntPtr.Zero;
      try { old = SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
      try {
        IntPtr h = GetForegroundWindow(); if (h == IntPtr.Zero) return false;
        if (!TwoCode.Front.IsWindowVisible(h)) return false;
        int cloaked = 0;
        try { TwoCode.Front.DwmGetWindowAttribute(h, 14, out cloaked, 4); } catch {}
        if (cloaked != 0) return false;
        uint pid = 0;
        TwoCode.Front.GetWindowThreadProcessId(h, out pid);
        if (TwoCode.Front.ParentPid > 0 && pid == (uint)TwoCode.Front.ParentPid) return false;
        var sb = new System.Text.StringBuilder(64); GetClassName(h, sb, 64); string c = sb.ToString();
        if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" ||
            c == "EdgeUiInputTopWndClass" || c == "TopLevelWindowForOverflowXamlIsland" ||
            c == "MultitaskingViewFrame" || c == "XamlExplorerHostWindow" || c == "SnapAssist") return false;
        int exStyle = TwoCode.Front.GetWindowLong(h, -20);
        if ((exStyle & 0x00000080) != 0 && (exStyle & 0x00040000) == 0) return false;
        INFO i = new INFO(); i.Size = Marshal.SizeOf(typeof(INFO));
        if (!GetMonitorInfo(MonitorFromWindow(h, 2), ref i)) return false;
        RECT r; if (!GetWindowRect(h, out r)) return false;
        bool rectCovers = r.L <= i.Monitor.L + 2 && r.T <= i.Monitor.T + 2 && r.R >= i.Monitor.R - 2 && r.B >= i.Monitor.B - 2;
        if (!rectCovers) return false;
        // Chromium can maximize into a monitor with a two-pixel auto-hide
        // inset. F11 removes WS_CAPTION and fills the actual monitor.
        int style = TwoCode.Front.GetWindowLong(h, -16);
        bool hasFrameStyle = (style & 0x00C40000) != 0; // WS_CAPTION | WS_THICKFRAME
        if ((style & 0x00C00000) == 0x00C00000 && (IsZoomed(h) || c.StartsWith("Chrome_WidgetWin_"))) return false;
        if (IsZoomed(h)) {
          // Custom-chrome maximized Chromium/Electron apps (ChatGPT, Codex, VS Code, etc.)
          // omit WS_CAPTION while keeping WS_THICKFRAME (0x00040000). When native taskbars
          // are hidden (rcWork == rcMonitor), they must not be misclassified as F11 fullscreen.
          bool workDiffers = i.Work.L > i.Monitor.L || i.Work.T > i.Monitor.T || i.Work.R < i.Monitor.R || i.Work.B < i.Monitor.B;
          if (hasFrameStyle && !workDiffers && !TwoCode.Front.IsAppBarFullscreenActive()) return false;
          // Distinguish normal maximized window (has caption/border inset) from Chrome/YouTube fullscreen inside a zoomed window
          RECT cr;
          if (!GetClientRect(h, out cr)) return false;
          POINT tl = new POINT { X = cr.L, Y = cr.T };
          POINT br = new POINT { X = cr.R, Y = cr.B };
          if (!ClientToScreen(h, ref tl) || !ClientToScreen(h, ref br)) return false;
          bool coversMon = tl.X <= i.Monitor.L && tl.Y <= i.Monitor.T &&
            br.X >= i.Monitor.R && br.Y >= i.Monitor.B;
          if (!coversMon) return false;
          if (hasFrameStyle && workDiffers && !TwoCode.Front.IsAppBarFullscreenActive()) {
            // Maximized custom-chrome window constrained to rcWork never covers the AppBar inset.
            return (tl.Y < i.Work.T - 2 || br.Y > i.Work.B + 2 || tl.X < i.Work.L - 2 || br.X > i.Work.R + 2);
          }
          return true;
        }
        if ((style & 0x00C00000) != 0) return false;
        return true;
      } finally { if (old != IntPtr.Zero) { try { SetThreadDpiAwarenessContext(old); } catch {} } }
    }
  }
}

namespace TwoCodeVolume {
  [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioEndpointVolume {
    int f(); int g(); int h(); int i();
    int SetMasterVolumeLevelScalar(float level, Guid context);
    int j();
    int GetMasterVolumeLevelScalar(out float level);
    int k(); int l(); int m(); int n();
    int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, Guid context);
    int GetMute(out bool mute);
  }
  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice {
    int Activate(ref Guid id, int context, int parameters, out IAudioEndpointVolume volume);
    int OpenPropertyStore(int stgmAccess, out IntPtr properties);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
    int GetState(out int state);
  }
  [Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceCollection {
    int GetCount(out uint count);
    int Item(uint index, out IMMDevice device);
  }
  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int flow, int stateMask, out IMMDeviceCollection devices);
    int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device);
    int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string pwstrId, out IMMDevice device);
  }
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator { }
  [ComImport, Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9")] class PolicyConfigClient { }
  [Guid("f8679f50-850a-41cf-9c72-430f290290c8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IPolicyConfig {
    int GetMixFormat(string pszDeviceName, IntPtr ppFormat);
    int GetDeviceFormat(string pszDeviceName, int bDefault, IntPtr ppFormat);
    int ResetDeviceFormat(string pszDeviceName);
    int SetDeviceFormat(string pszDeviceName, IntPtr pEndpointFormat, IntPtr mixFormat);
    int GetProcessingPeriod(string pszDeviceName, int bDefault, IntPtr pmftDefaultPeriod, IntPtr pmftMinimumPeriod);
    int SetProcessingPeriod(string pszDeviceName, IntPtr pmftPeriod);
    int GetShareMode(string pszDeviceName, IntPtr pMode);
    int SetShareMode(string pszDeviceName, IntPtr mode);
    int GetPropertyValue(string pszDeviceName, IntPtr pKey, IntPtr pv);
    int SetPropertyValue(string pszDeviceName, IntPtr pKey, IntPtr pv);
    int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string wszDeviceId, int eRole);
    int SetEndpointVisibility(string pszDeviceName, int bVisible);
  }
  public static class Audio {
    public static string[] GetEndpointIds(out string defaultId) {
      defaultId = "";
      var list = new System.Collections.Generic.List<string>();
      var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      try {
        IMMDevice def = null;
        if (enumerator.GetDefaultAudioEndpoint(0, 1, out def) == 0 && def != null) {
          def.GetId(out defaultId);
          Marshal.ReleaseComObject(def);
        }
      } catch {}
      try {
        IMMDeviceCollection col = null;
        if (enumerator.EnumAudioEndpoints(0, 1, out col) == 0 && col != null) {
          uint count;
          col.GetCount(out count);
          for (uint i = 0; i < count; i++) {
            IMMDevice d = null;
            if (col.Item(i, out d) == 0 && d != null) {
              string id;
              d.GetId(out id);
              if (!string.IsNullOrEmpty(id)) list.Add(id);
              Marshal.ReleaseComObject(d);
            }
          }
          Marshal.ReleaseComObject(col);
        }
      } catch {}
      if (enumerator != null) try { Marshal.ReleaseComObject(enumerator); } catch {}
      return list.ToArray();
    }
    public static string[] GetCaptureEndpointIds(out string defaultId) {
      defaultId = "";
      var list = new System.Collections.Generic.List<string>();
      var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      try {
        IMMDevice def = null;
        if (enumerator.GetDefaultAudioEndpoint(1, 1, out def) == 0 && def != null) {
          def.GetId(out defaultId);
          Marshal.ReleaseComObject(def);
        }
      } catch {}
      try {
        IMMDeviceCollection col = null;
        if (enumerator.EnumAudioEndpoints(1, 1, out col) == 0 && col != null) {
          uint count;
          col.GetCount(out count);
          for (uint i = 0; i < count; i++) {
            IMMDevice d = null;
            if (col.Item(i, out d) == 0 && d != null) {
              string id;
              d.GetId(out id);
              if (!string.IsNullOrEmpty(id)) list.Add(id);
              Marshal.ReleaseComObject(d);
            }
          }
          Marshal.ReleaseComObject(col);
        }
      } catch {}
      if (enumerator != null) try { Marshal.ReleaseComObject(enumerator); } catch {}
      return list.ToArray();
    }
    public static int GetDeviceVolume(string id, int flow, out bool mute) {
      mute = false;
      var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDevice device = null;
      IAudioEndpointVolume volume = null;
      try {
        if (string.IsNullOrEmpty(id)) {
          Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(flow, 1, out device));
        } else {
          Marshal.ThrowExceptionForHR(enumerator.GetDevice(id, out device));
        }
        var iid = typeof(IAudioEndpointVolume).GUID;
        Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, 0, out volume));
        float level;
        Marshal.ThrowExceptionForHR(volume.GetMasterVolumeLevelScalar(out level));
        Marshal.ThrowExceptionForHR(volume.GetMute(out mute));
        return (int)Math.Round(level * 100);
      } catch {
        return -1;
      } finally {
        if (volume != null) try { Marshal.ReleaseComObject(volume); } catch {}
        if (device != null) try { Marshal.ReleaseComObject(device); } catch {}
        if (enumerator != null) try { Marshal.ReleaseComObject(enumerator); } catch {}
      }
    }
    public static int SetDeviceVolume(string id, int flow, int percent) {
      var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDevice device = null;
      IAudioEndpointVolume volume = null;
      try {
        if (string.IsNullOrEmpty(id)) {
          Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(flow, 1, out device));
        } else {
          Marshal.ThrowExceptionForHR(enumerator.GetDevice(id, out device));
        }
        var iid = typeof(IAudioEndpointVolume).GUID;
        Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, 0, out volume));
        percent = Math.Max(0, Math.Min(100, percent));
        Marshal.ThrowExceptionForHR(volume.SetMasterVolumeLevelScalar(percent / 100f, Guid.Empty));
        if (percent > 0) volume.SetMute(false, Guid.Empty);
        return 0;
      } catch {
        return -1;
      } finally {
        if (volume != null) try { Marshal.ReleaseComObject(volume); } catch {}
        if (device != null) try { Marshal.ReleaseComObject(device); } catch {}
        if (enumerator != null) try { Marshal.ReleaseComObject(enumerator); } catch {}
      }
    }
    public static int SetDeviceMute(string id, int flow, bool on) {
      var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDevice device = null;
      IAudioEndpointVolume volume = null;
      try {
        if (string.IsNullOrEmpty(id)) {
          Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(flow, 1, out device));
        } else {
          Marshal.ThrowExceptionForHR(enumerator.GetDevice(id, out device));
        }
        var iid = typeof(IAudioEndpointVolume).GUID;
        Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, 0, out volume));
        Marshal.ThrowExceptionForHR(volume.SetMute(on, Guid.Empty));
        return 0;
      } catch {
        return -1;
      } finally {
        if (volume != null) try { Marshal.ReleaseComObject(volume); } catch {}
        if (device != null) try { Marshal.ReleaseComObject(device); } catch {}
        if (enumerator != null) try { Marshal.ReleaseComObject(enumerator); } catch {}
      }
    }
    public static int SetDefaultEndpoint(string id) {
      try {
        var client = (IPolicyConfig)new PolicyConfigClient();
        client.SetDefaultEndpoint(id, 0);
        client.SetDefaultEndpoint(id, 1);
        client.SetDefaultEndpoint(id, 2);
        Marshal.ReleaseComObject(client);
        return 0;
      } catch {
        return -1;
      }
    }
    public static string Read() {
      var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDevice device = null;
      IAudioEndpointVolume volume = null;
      try {
        Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out device));
        var id = typeof(IAudioEndpointVolume).GUID;
        Marshal.ThrowExceptionForHR(device.Activate(ref id, 23, 0, out volume));
        float level; bool mute;
        Marshal.ThrowExceptionForHR(volume.GetMasterVolumeLevelScalar(out level));
        Marshal.ThrowExceptionForHR(volume.GetMute(out mute));
        return ((int)Math.Round(level * 100)).ToString() + " " + (mute ? "1" : "0");
      } finally {
        if (volume != null) try { Marshal.ReleaseComObject(volume); } catch {}
        if (device != null) try { Marshal.ReleaseComObject(device); } catch {}
        if (enumerator != null) try { Marshal.ReleaseComObject(enumerator); } catch {}
      }
    }
    public static void Set(int percent) {
      var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDevice device = null;
      IAudioEndpointVolume volume = null;
      try {
        Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out device));
        var id = typeof(IAudioEndpointVolume).GUID;
        Marshal.ThrowExceptionForHR(device.Activate(ref id, 23, 0, out volume));
        percent = Math.Max(0, Math.Min(100, percent));
        Marshal.ThrowExceptionForHR(volume.SetMasterVolumeLevelScalar(percent / 100f, Guid.Empty));
        if (percent > 0) volume.SetMute(false, Guid.Empty);
      } finally {
        if (volume != null) try { Marshal.ReleaseComObject(volume); } catch {}
        if (device != null) try { Marshal.ReleaseComObject(device); } catch {}
        if (enumerator != null) try { Marshal.ReleaseComObject(enumerator); } catch {}
      }
    }
    public static void Mute(bool on) {
      var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDevice device = null;
      IAudioEndpointVolume volume = null;
      try {
        Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out device));
        var id = typeof(IAudioEndpointVolume).GUID;
        Marshal.ThrowExceptionForHR(device.Activate(ref id, 23, 0, out volume));
        volume.SetMute(on, Guid.Empty);
      } finally {
        if (volume != null) try { Marshal.ReleaseComObject(volume); } catch {}
        if (device != null) try { Marshal.ReleaseComObject(device); } catch {}
        if (enumerator != null) try { Marshal.ReleaseComObject(enumerator); } catch {}
      }
    }
    [DllImport("user32.dll")] static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
    public static void SendMediaKey(byte key) {
      keybd_event(key, 0, 0, UIntPtr.Zero);
      keybd_event(key, 0, 2, UIntPtr.Zero);
    }
  }
}

namespace TwoCodeBt {
  [StructLayout(LayoutKind.Sequential)]
  public struct BLUETOOTH_FIND_RADIO_PARAMS { public uint dwSize; }
  public static class BtApi {
    [DllImport("Bthprops.cpl", SetLastError = true)]
    public static extern IntPtr BluetoothFindFirstRadio(ref BLUETOOTH_FIND_RADIO_PARAMS pbtfrp, out IntPtr phRadio);
    [DllImport("Bthprops.cpl", SetLastError = true)]
    public static extern bool BluetoothFindRadioClose(IntPtr hFind);
    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool CloseHandle(IntPtr hObject);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct BLUETOOTH_DEVICE_INFO {
      public uint dwSize;
      public ulong Address;
      public uint ulClassofDevice;
      [MarshalAs(UnmanagedType.Bool)] public bool fConnected;
      [MarshalAs(UnmanagedType.Bool)] public bool fRemembered;
      [MarshalAs(UnmanagedType.Bool)] public bool fAuthenticated;
      public ushort stLastSeen0, stLastSeen1, stLastSeen2, stLastSeen3, stLastSeen4, stLastSeen5, stLastSeen6, stLastSeen7;
      public ushort stLastUsed0, stLastUsed1, stLastUsed2, stLastUsed3, stLastUsed4, stLastUsed5, stLastUsed6, stLastUsed7;
      [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 248)] public string szName;
    }
    [DllImport("Bthprops.cpl", SetLastError = true, CharSet = CharSet.Unicode)]
    public static extern uint BluetoothSetServiceState(IntPtr hRadio, ref BLUETOOTH_DEVICE_INFO pbtdi, ref Guid pGuidService, uint dwServiceFlags);
    [DllImport("Bthprops.cpl", SetLastError = true, CharSet = CharSet.Unicode)]
    public static extern uint BluetoothGetDeviceInfo(IntPtr hRadio, ref BLUETOOTH_DEVICE_INFO pbtdi);

    public static bool ToggleAudioServices(ulong btAddr, bool connect) {
      if (btAddr == 0) return false;
      var frp = new BLUETOOTH_FIND_RADIO_PARAMS { dwSize = (uint)Marshal.SizeOf(typeof(BLUETOOTH_FIND_RADIO_PARAMS)) };
      IntPtr hRadio = IntPtr.Zero;
      IntPtr hFind = BluetoothFindFirstRadio(ref frp, out hRadio);
      if (hFind == IntPtr.Zero) return false;
      bool anyOk = false;
      try {
        var info = new BLUETOOTH_DEVICE_INFO();
        info.dwSize = (uint)Marshal.SizeOf(typeof(BLUETOOTH_DEVICE_INFO));
        info.Address = btAddr;
        Guid[] svcGuids = new Guid[] {
          new Guid("0000110b-0000-1000-8000-00805f9b34fb"),
          new Guid("0000111e-0000-1000-8000-00805f9b34fb"),
          new Guid("00001108-0000-1000-8000-00805f9b34fb")
        };
        uint flag = connect ? 1u : 0u;
        foreach (var g in svcGuids) {
          Guid svc = g;
          uint rc = BluetoothSetServiceState(hRadio, ref info, ref svc, flag);
          if (rc == 0) anyOk = true;
        }
      } finally {
        BluetoothFindRadioClose(hFind);
        if (hRadio != IntPtr.Zero) CloseHandle(hRadio);
      }
      return anyOk;
    }

    public static int QueryClassicConnected(ulong btAddr) {
      if (btAddr == 0) return -1;
      var frp = new BLUETOOTH_FIND_RADIO_PARAMS { dwSize = (uint)Marshal.SizeOf(typeof(BLUETOOTH_FIND_RADIO_PARAMS)) };
      IntPtr hRadio = IntPtr.Zero;
      IntPtr hFind = BluetoothFindFirstRadio(ref frp, out hRadio);
      if (hFind == IntPtr.Zero) return -1;
      try {
        var info = new BLUETOOTH_DEVICE_INFO();
        info.dwSize = (uint)Marshal.SizeOf(typeof(BLUETOOTH_DEVICE_INFO));
        info.Address = btAddr;
        uint rc = BluetoothGetDeviceInfo(hRadio, ref info);
        if (rc == 0) return info.fConnected ? 1 : 0;
        return -1;
      } finally {
        BluetoothFindRadioClose(hFind);
        if (hRadio != IntPtr.Zero) CloseHandle(hRadio);
      }
    }
  }
}

namespace TwoCodeWifi {
  public static class WlanApi {
    private const uint WLAN_NOTIFICATION_SOURCE_NONE = 0x00000000u;
    private const uint WLAN_NOTIFICATION_SOURCE_ACM  = 0x00000008u;
    private const uint WLAN_NOTIFICATION_SOURCE_MSM  = 0x00000010u;
    private const uint ERROR_SUCCESS = 0u;
    private const uint ERROR_ACCESS_DENIED = 5u;
    private const uint ERROR_SERVICE_NOT_ACTIVE = 1062u;

    [StructLayout(LayoutKind.Sequential)]
    public struct WLAN_NOTIFICATION_DATA {
      public uint NotificationSource;
      public uint NotificationCode;
      public Guid InterfaceGuid;
      public uint dwDataSize;
      public IntPtr pData;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct WLAN_INTERFACE_INFO {
      public Guid InterfaceGuid;
      [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
      public string strInterfaceDescription;
      public uint isState;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct DOT11_SSID {
      public uint uSSIDLength;
      [MarshalAs(UnmanagedType.ByValArray, SizeConst = 32)]
      public byte[] ucSSID;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct WLAN_AVAILABLE_NETWORK {
      [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
      public string strProfileName;
      public DOT11_SSID dot11Ssid;
      public int dot11BssType;
      public uint uNumberOfBssids;
      [MarshalAs(UnmanagedType.Bool)]
      public bool bNetworkConnectable;
      public uint wlanNotConnectableReason;
      public uint uNumberOfPhyTypes;
      [MarshalAs(UnmanagedType.ByValArray, SizeConst = 8)]
      public uint[] dot11PhyTypes;
      [MarshalAs(UnmanagedType.Bool)]
      public bool bMorePhyTypes;
      public uint wlanSignalQuality;
      [MarshalAs(UnmanagedType.Bool)]
      public bool bSecurityEnabled;
      public uint dot11DefaultAuthAlgorithm;
      public uint dot11DefaultCipherAlgorithm;
      public uint dwFlags;
      public uint dwReserved;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct WLAN_PROFILE_INFO {
      [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
      public string strProfileName;
      public uint dwFlags;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct WLAN_PHY_RADIO_STATE {
      public uint dwPhyIndex;
      public uint dot11SoftwareRadioState;
      public uint dot11HardwareRadioState;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct WLAN_CONNECTION_PARAMETERS {
      public uint wlanConnectionMode;
      [MarshalAs(UnmanagedType.LPWStr)]
      public string strProfile;
      public IntPtr pDot11Ssid;
      public IntPtr pDesiredBssidList;
      public int dot11BssType;
      public uint dwFlags;
    }

    public delegate void WlanNotificationCallback(ref WLAN_NOTIFICATION_DATA data, IntPtr context);

    [DllImport("wlanapi.dll")]
    private static extern uint WlanOpenHandle(uint dwClientVersion, IntPtr pReserved, out uint pdwNegotiatedVersion, out IntPtr phClientHandle);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanCloseHandle(IntPtr hClientHandle, IntPtr pReserved);
    [DllImport("wlanapi.dll")]
    private static extern void WlanFreeMemory(IntPtr pMemory);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanEnumInterfaces(IntPtr hClientHandle, IntPtr pReserved, out IntPtr ppInterfaceList);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanScan(IntPtr hClientHandle, ref Guid pInterfaceGuid, IntPtr pDot11Ssid, IntPtr pIeData, IntPtr pReserved);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanGetAvailableNetworkList(IntPtr hClientHandle, ref Guid pInterfaceGuid, uint dwFlags, IntPtr pReserved, out IntPtr ppAvailableNetworkList);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanGetProfileList(IntPtr hClientHandle, ref Guid pInterfaceGuid, IntPtr pReserved, out IntPtr ppProfileList);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanQueryInterface(IntPtr hClientHandle, ref Guid pInterfaceGuid, uint OpCode, IntPtr pReserved, out uint pdwDataSize, out IntPtr ppData, out uint pWlanOpcodeValueType);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanRegisterNotification(IntPtr hClientHandle, uint dwNotifSource, [MarshalAs(UnmanagedType.Bool)] bool bIgnoreDuplicate, WlanNotificationCallback funcCallback, IntPtr pCallbackContext, IntPtr pReserved, out uint pdwPrevNotifSource);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanConnect(IntPtr hClientHandle, ref Guid pInterfaceGuid, ref WLAN_CONNECTION_PARAMETERS pConnectionParameters, IntPtr pReserved);
    [DllImport("wlanapi.dll")]
    private static extern uint WlanDisconnect(IntPtr hClientHandle, ref Guid pInterfaceGuid, IntPtr pReserved);
    [DllImport("wlanapi.dll", CharSet = CharSet.Unicode)]
    private static extern uint WlanSetProfile(IntPtr hClientHandle, ref Guid pInterfaceGuid, uint dwFlags, [MarshalAs(UnmanagedType.LPWStr)] string strProfileXml, [MarshalAs(UnmanagedType.LPWStr)] string strAllUserProfileSecurity, [MarshalAs(UnmanagedType.Bool)] bool bOverwrite, IntPtr pReserved, out uint pdwReasonCode);
    [DllImport("wlanapi.dll", CharSet = CharSet.Unicode)]
    private static extern uint WlanDeleteProfile(IntPtr hClientHandle, ref Guid pInterfaceGuid, [MarshalAs(UnmanagedType.LPWStr)] string strProfileName, IntPtr pReserved);
    [DllImport("wlanapi.dll", CharSet = CharSet.Unicode)]
    private static extern uint WlanReasonCodeToString(uint dwReasonCode, uint dwBufferSize, StringBuilder pStringBuffer, IntPtr pReserved);

    private static readonly object _scanGate = new object();
    private static readonly object _watchLock = new object();
    private static IntPtr _watchClient = IntPtr.Zero;
    private static WlanNotificationCallback _watchCb = null;

    public static void EnsureWlanWatcher() {
      lock (_watchLock) {
        if (_watchClient != IntPtr.Zero) return;
        try {
          uint ver;
          IntPtr h;
          if (WlanOpenHandle(2u, IntPtr.Zero, out ver, out h) != ERROR_SUCCESS || h == IntPtr.Zero) return;
          _watchClient = h;
          _watchCb = (ref WLAN_NOTIFICATION_DATA data, IntPtr ctx) => {
            try {
              bool relevant = false;
              if (data.NotificationSource == WLAN_NOTIFICATION_SOURCE_ACM) {
                uint c = data.NotificationCode;
                if (c == 10u || c == 11u || c == 13u || c == 14u || c == 21u) relevant = true;
              } else if (data.NotificationSource == WLAN_NOTIFICATION_SOURCE_MSM) {
                if (data.NotificationCode == 10u) relevant = true;
              }
              if (relevant) {
                var js = new JavaScriptSerializer();
                var ev = new Dictionary<string, object>();
                ev["source"] = data.NotificationSource;
                ev["code"] = data.NotificationCode;
                ev["iface"] = data.InterfaceGuid.ToString();
                var wrap = new Dictionary<string, object>();
                wrap["wlan_event"] = ev;
                TwoCode.Front.EnqueueAsyncJson(js.Serialize(wrap));
              }
            } catch {}
          };
          uint prev;
          WlanRegisterNotification(_watchClient, WLAN_NOTIFICATION_SOURCE_ACM | WLAN_NOTIFICATION_SOURCE_MSM, true, _watchCb, IntPtr.Zero, IntPtr.Zero, out prev);
        } catch {}
      }
    }

    public static void StopWlanWatcher() {
      lock (_watchLock) {
        if (_watchClient != IntPtr.Zero) {
          try {
            uint prev;
            WlanRegisterNotification(_watchClient, WLAN_NOTIFICATION_SOURCE_NONE, true, null, IntPtr.Zero, IntPtr.Zero, out prev);
          } catch {}
          try { WlanCloseHandle(_watchClient, IntPtr.Zero); } catch {}
          _watchClient = IntPtr.Zero;
          GC.KeepAlive(_watchCb);
          _watchCb = null;
        }
      }
    }

    private static string ReasonText(uint reasonCode) {
      if (reasonCode == 0) return "";
      try {
        var sb = new StringBuilder(512);
        if (WlanReasonCodeToString(reasonCode, (uint)sb.Capacity, sb, IntPtr.Zero) == ERROR_SUCCESS) {
          string msg = sb.ToString().Trim();
          if (!string.IsNullOrEmpty(msg)) return msg;
        }
      } catch {}
      return "Windows WLAN reason 0x" + reasonCode.ToString("X");
    }

    private static string DecodeSsid(DOT11_SSID s) {
      if (s.ucSSID == null || s.uSSIDLength == 0) return "";
      int len = (int)Math.Min(s.uSSIDLength, (uint)s.ucSSID.Length);
      if (len <= 0) return "";
      try { return Encoding.UTF8.GetString(s.ucSSID, 0, len).Trim('\0'); }
      catch { return Encoding.ASCII.GetString(s.ucSSID, 0, len).Trim('\0'); }
    }

    private static string AuthLabel(uint auth) {
      switch (auth) {
        case 1u: return "Open";
        case 2u: return "WEP (Shared)";
        case 3u: return "WPA-Enterprise";
        case 4u: return "WPA-Personal";
        case 5u: return "WPA-None";
        case 6u: return "WPA2-Enterprise";
        case 7u: return "WPA2-Personal";
        case 8u: return "WPA3-Enterprise";
        case 9u: return "WPA3-Personal";
        case 10u: return "Enhanced Open";
        default: return "Secured";
      }
    }

    private static string CipherLabel(uint cipher) {
      switch (cipher) {
        case 0u: return "None";
        case 1u: return "WEP40";
        case 2u: return "TKIP";
        case 4u: return "AES (CCMP)";
        case 5u: return "WEP104";
        case 8u: return "GCMP";
        case 9u: return "GCMP-256";
        default: return "";
      }
    }

    private sealed class IfaceSnapshot {
      public Guid Guid;
      public string Description;
      public uint IsState;
      public bool Connected;
      public bool RadioHwOff;
      public bool RadioSwOff;
      public string ConnectedSsid = "";
      public uint Signal = 0;
    }

    private static List<IfaceSnapshot> EnumerateInterfaces(IntPtr hClient, out uint enumErr) {
      var list = new List<IfaceSnapshot>();
      enumErr = 0u;
      IntPtr pList = IntPtr.Zero;
      try {
        enumErr = WlanEnumInterfaces(hClient, IntPtr.Zero, out pList);
        if (enumErr != ERROR_SUCCESS || pList == IntPtr.Zero) return list;
        int count = Marshal.ReadInt32(pList, 0);
        int itemSize = Marshal.SizeOf(typeof(WLAN_INTERFACE_INFO));
        for (int i = 0; i < count; i++) {
          IntPtr pItem = new IntPtr(pList.ToInt64() + 8L + (long)i * itemSize);
          var ii = (WLAN_INTERFACE_INFO)Marshal.PtrToStructure(pItem, typeof(WLAN_INTERFACE_INFO));
          var snap = new IfaceSnapshot();
          snap.Guid = ii.InterfaceGuid;
          snap.Description = (ii.strInterfaceDescription ?? "").Trim();
          snap.IsState = ii.isState;
          snap.Connected = (ii.isState == 1u);

          uint dataSz = 0u;
          IntPtr pData = IntPtr.Zero;
          uint valType = 0u;
          // wlan_intf_opcode_radio_state = 4 (returns WLAN_RADIO_STATE: dwNumberOfPhys + WLAN_PHY_RADIO_STATE[64])
          if (WlanQueryInterface(hClient, ref snap.Guid, 4u, IntPtr.Zero, out dataSz, out pData, out valType) == ERROR_SUCCESS && pData != IntPtr.Zero) {
            try {
              int phyCount = Math.Max(0, Marshal.ReadInt32(pData, 0));
              if (phyCount > 0) {
                int phySz = Marshal.SizeOf(typeof(WLAN_PHY_RADIO_STATE));
                bool anyHwOff = false;
                bool anySwOff = false;
                bool anyOn = false;
                for (int p = 0; p < phyCount && (4 + (p + 1) * phySz) <= (int)dataSz; p++) {
                  IntPtr pPhy = new IntPtr(pData.ToInt64() + 4L + (long)p * phySz);
                  var phy = (WLAN_PHY_RADIO_STATE)Marshal.PtrToStructure(pPhy, typeof(WLAN_PHY_RADIO_STATE));
                  if (phy.dot11HardwareRadioState == 2u) anyHwOff = true;
                  if (phy.dot11SoftwareRadioState == 2u) anySwOff = true;
                  if (phy.dot11HardwareRadioState == 1u && phy.dot11SoftwareRadioState == 1u) anyOn = true;
                }
                if (!anyOn) {
                  snap.RadioHwOff = anyHwOff;
                  snap.RadioSwOff = anySwOff;
                }
              }
            } finally { WlanFreeMemory(pData); }
          }

          if (snap.Connected) {
            uint connSz = 0u;
            IntPtr pConn = IntPtr.Zero;
            uint connVal = 0u;
            if (WlanQueryInterface(hClient, ref snap.Guid, 7u, IntPtr.Zero, out connSz, out pConn, out connVal) == ERROR_SUCCESS && pConn != IntPtr.Zero) {
              try {
                if (connSz >= 560u) {
                  uint ssidLen = (uint)Marshal.ReadInt32(pConn, 520);
                  if (ssidLen > 0 && ssidLen <= 32) {
                    byte[] bytes = new byte[ssidLen];
                    Marshal.Copy(new IntPtr(pConn.ToInt64() + 524L), bytes, 0, (int)ssidLen);
                    snap.ConnectedSsid = Encoding.UTF8.GetString(bytes, 0, (int)ssidLen).Trim('\0');
                  }
                  if (connSz >= 584u) {
                    snap.Signal = (uint)Marshal.ReadInt32(pConn, 580);
                  }
                }
              } finally { WlanFreeMemory(pConn); }
            }
          }
          list.Add(snap);
        }
      } finally {
        if (pList != IntPtr.Zero) WlanFreeMemory(pList);
      }
      return list;
    }

    private static IfaceSnapshot PickPrimaryInterface(List<IfaceSnapshot> ifaces) {
      if (ifaces == null || ifaces.Count == 0) return null;
      foreach (var f in ifaces) { if (f.Connected) return f; }
      foreach (var f in ifaces) { if (!f.RadioHwOff && !f.RadioSwOff) return f; }
      return ifaces[0];
    }

    private static HashSet<string> ReadSavedProfiles(IntPtr hClient, Guid ifGuid, out Dictionary<string, string> ssidToProfile) {
      var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
      ssidToProfile = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
      IntPtr pList = IntPtr.Zero;
      try {
        if (WlanGetProfileList(hClient, ref ifGuid, IntPtr.Zero, out pList) == ERROR_SUCCESS && pList != IntPtr.Zero) {
          int count = Marshal.ReadInt32(pList, 0);
          int sz = Marshal.SizeOf(typeof(WLAN_PROFILE_INFO));
          for (int i = 0; i < count; i++) {
            IntPtr pItem = new IntPtr(pList.ToInt64() + 8L + (long)i * sz);
            var pi = (WLAN_PROFILE_INFO)Marshal.PtrToStructure(pItem, typeof(WLAN_PROFILE_INFO));
            if (!string.IsNullOrEmpty(pi.strProfileName)) {
              string pName = pi.strProfileName.Trim();
              set.Add(pName);
              if (!ssidToProfile.ContainsKey(pName)) ssidToProfile[pName] = pName;
            }
          }
        }
      } finally {
        if (pList != IntPtr.Zero) WlanFreeMemory(pList);
      }
      return set;
    }

    public static Dictionary<string, object> GetQuickWifiState() {
      var res = new Dictionary<string, object>();
      res["hasAdapter"] = false;
      res["on"] = false;
      res["hardwareOff"] = false;
      res["connected"] = false;
      res["ssid"] = "";
      res["signal"] = 0;
      res["bars"] = 0;
      res["adapterName"] = "";
      res["adapterCount"] = 0;
      IntPtr hClient = IntPtr.Zero;
      try {
        uint ver;
        uint openRc = WlanOpenHandle(2u, IntPtr.Zero, out ver, out hClient);
        if (openRc != ERROR_SUCCESS || hClient == IntPtr.Zero) {
          res["serviceInactive"] = (openRc == ERROR_SERVICE_NOT_ACTIVE);
          return res;
        }
        uint enumErr;
        var ifaces = EnumerateInterfaces(hClient, out enumErr);
        res["adapterCount"] = ifaces.Count;
        var primary = PickPrimaryInterface(ifaces);
        if (primary == null) return res;
        res["hasAdapter"] = true;
        res["adapterName"] = primary.Description;
        res["hardwareOff"] = primary.RadioHwOff;
        res["on"] = (!primary.RadioHwOff && !primary.RadioSwOff);
        res["connected"] = primary.Connected;
        res["ssid"] = primary.ConnectedSsid ?? "";
        res["signal"] = (int)primary.Signal;
        if (primary.Connected && primary.Signal > 0) {
          res["bars"] = Math.Max(1, Math.Min(4, (int)Math.Ceiling(primary.Signal / 25.0)));
        }
      } catch {}
      finally {
        if (hClient != IntPtr.Zero) { try { WlanCloseHandle(hClient, IntPtr.Zero); } catch {} }
      }
      return res;
    }

    public static Dictionary<string, object> ScanWifi(bool activeScan) {
      var outDict = new Dictionary<string, object>();
      outDict["ok"] = false;
      outDict["on"] = false;
      outDict["hasAdapter"] = false;
      outDict["hardwareOff"] = false;
      outDict["locationPermissionDenied"] = false;
      outDict["serviceInactive"] = false;
      outDict["connectedSsid"] = "";
      outDict["adapterName"] = "";
      outDict["scanStatus"] = "idle";
      outDict["why"] = "";
      outDict["networks"] = new List<Dictionary<string, object>>();

      lock (_scanGate) {
        IntPtr hClient = IntPtr.Zero;
        try {
          uint ver;
          uint openRc = WlanOpenHandle(2u, IntPtr.Zero, out ver, out hClient);
          if (openRc != ERROR_SUCCESS || hClient == IntPtr.Zero) {
            outDict["serviceInactive"] = (openRc == ERROR_SERVICE_NOT_ACTIVE);
            outDict["scanStatus"] = (openRc == ERROR_SERVICE_NOT_ACTIVE) ? "service_inactive" : "open_failed";
            outDict["why"] = (openRc == ERROR_SERVICE_NOT_ACTIVE)
              ? "Windows WLAN AutoConfig service (WlanSvc) is not running."
              : "Unable to open Windows Wi-Fi handle (error " + openRc + ").";
            return outDict;
          }

          uint enumErr;
          var ifaces = EnumerateInterfaces(hClient, out enumErr);
          if (ifaces.Count == 0) {
            outDict["ok"] = true;
            outDict["hasAdapter"] = false;
            outDict["scanStatus"] = "no_adapter";
            outDict["why"] = "No Wi-Fi adapter detected.";
            return outDict;
          }

          var primary = PickPrimaryInterface(ifaces);
          outDict["hasAdapter"] = true;
          outDict["adapterName"] = primary.Description;
          outDict["connectedSsid"] = primary.ConnectedSsid ?? "";

          var adapterList = new List<Dictionary<string, object>>();
          foreach (var f in ifaces) {
            adapterList.Add(new Dictionary<string, object> {
              { "name", f.Description },
              { "connected", f.Connected },
              { "ssid", f.ConnectedSsid ?? "" },
              { "radioOff", f.RadioHwOff || f.RadioSwOff },
              { "hardwareOff", f.RadioHwOff }
            });
          }
          outDict["adapters"] = adapterList;

          if (primary.RadioHwOff) {
            outDict["ok"] = true;
            outDict["on"] = false;
            outDict["hardwareOff"] = true;
            outDict["scanStatus"] = "hardware_off";
            outDict["why"] = "Wi-Fi hardware switch is turned off.";
            return outDict;
          }
          if (primary.RadioSwOff) {
            outDict["ok"] = true;
            outDict["on"] = false;
            outDict["scanStatus"] = "radio_off";
            outDict["why"] = "Wi-Fi is turned off.";
            return outDict;
          }

          outDict["on"] = true;
          Guid targetGuid = primary.Guid;

          if (activeScan) {
            var scanDone = new ManualResetEventSlim(false);
            object cbLock = new object();
            bool cbDisposed = false;
            bool scanFailed = false;
            uint prevSource = 0u;
            WlanNotificationCallback cb = (ref WLAN_NOTIFICATION_DATA data, IntPtr ctx) => {
              if (data.NotificationSource != WLAN_NOTIFICATION_SOURCE_ACM) return;
              if (data.InterfaceGuid != targetGuid) return;
              uint code = data.NotificationCode;
              if (code == 7u || code == 8u || code == 26u) {
                lock (cbLock) {
                  if (!cbDisposed) {
                    if (code == 8u) scanFailed = true;
                    try { scanDone.Set(); } catch {}
                  }
                }
              }
            };
            try {
              WlanRegisterNotification(hClient, WLAN_NOTIFICATION_SOURCE_ACM, false, cb, IntPtr.Zero, IntPtr.Zero, out prevSource);
              uint scanRc = WlanScan(hClient, ref targetGuid, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero);
              if (scanRc == ERROR_ACCESS_DENIED) {
                outDict["locationPermissionDenied"] = true;
                outDict["errorCode"] = 5;
                outDict["scanStatus"] = "access_denied";
                outDict["why"] = "Windows Location Services access is required to scan nearby Wi-Fi networks.";
                return outDict;
              }
              if (scanRc == ERROR_SUCCESS) {
                bool signaled = scanDone.Wait(4200);
                outDict["scanStatus"] = scanFailed ? "scan_failed" : (signaled ? "completed" : "timeout_cached");
              } else {
                outDict["scanStatus"] = "scan_err_" + scanRc;
              }
            } finally {
              lock (cbLock) { cbDisposed = true; }
              try {
                uint p2;
                WlanRegisterNotification(hClient, WLAN_NOTIFICATION_SOURCE_NONE, false, null, IntPtr.Zero, IntPtr.Zero, out p2);
              } catch {}
              GC.KeepAlive(cb);
              try { scanDone.Dispose(); } catch {}
            }
          }

          Dictionary<string, string> profileMap;
          HashSet<string> savedSet = ReadSavedProfiles(hClient, targetGuid, out profileMap);

          IntPtr pNetList = IntPtr.Zero;
          uint listRc = WlanGetAvailableNetworkList(hClient, ref targetGuid, 3u, IntPtr.Zero, out pNetList);
          if (listRc == ERROR_ACCESS_DENIED) {
            outDict["locationPermissionDenied"] = true;
            outDict["errorCode"] = 5;
            outDict["scanStatus"] = "access_denied";
            outDict["why"] = "Windows Location Services permission is disabled for Wi-Fi network scanning.";
            return outDict;
          }

          var bySsid = new Dictionary<string, Dictionary<string, object>>(StringComparer.OrdinalIgnoreCase);
          if (listRc == ERROR_SUCCESS && pNetList != IntPtr.Zero) {
            try {
              int netCount = Marshal.ReadInt32(pNetList, 0);
              int netSz = Marshal.SizeOf(typeof(WLAN_AVAILABLE_NETWORK));
              for (int i = 0; i < netCount; i++) {
                IntPtr pNet = new IntPtr(pNetList.ToInt64() + 8L + (long)i * netSz);
                var net = (WLAN_AVAILABLE_NETWORK)Marshal.PtrToStructure(pNet, typeof(WLAN_AVAILABLE_NETWORK));
                string ssid = DecodeSsid(net.dot11Ssid);
                if (string.IsNullOrEmpty(ssid)) continue;

                bool isConnected = ((net.dwFlags & 1u) != 0) || (!string.IsNullOrEmpty(primary.ConnectedSsid) && string.Equals(ssid, primary.ConnectedSsid, StringComparison.OrdinalIgnoreCase));
                string profName = (net.strProfileName ?? "").Trim();
                bool hasProf = ((net.dwFlags & 2u) != 0) || !string.IsNullOrEmpty(profName) || savedSet.Contains(ssid);
                uint auth = net.dot11DefaultAuthAlgorithm;
                uint cipher = net.dot11DefaultCipherAlgorithm;
                bool secured = net.bSecurityEnabled && auth != 1u && auth != 10u;
                bool enterprise = (auth == 3u || auth == 6u || auth == 8u);
                int sig = (int)Math.Min(100u, net.wlanSignalQuality);
                int bars = Math.Max(1, Math.Min(4, (int)Math.Ceiling(Math.Max(1, sig) / 25.0)));

                Dictionary<string, object> existing;
                if (bySsid.TryGetValue(ssid, out existing)) {
                  bool prevConn = (bool)existing["connected"];
                  int prevSig = (int)existing["signal"];
                  if (prevConn && !isConnected) continue;
                  if (prevConn == isConnected && sig <= prevSig) continue;
                }

                bySsid[ssid] = new Dictionary<string, object> {
                  { "ssid", ssid },
                  { "profileName", !string.IsNullOrEmpty(profName) ? profName : (savedSet.Contains(ssid) ? ssid : "") },
                  { "signal", sig },
                  { "bars", bars },
                  { "secured", secured },
                  { "auth", AuthLabel(auth) },
                  { "cipher", CipherLabel(cipher) },
                  { "enterprise", enterprise },
                  { "saved", hasProf },
                  { "connected", isConnected },
                  { "connectable", net.bNetworkConnectable },
                  { "notConnectableReason", net.bNetworkConnectable ? "" : ReasonText(net.wlanNotConnectableReason) },
                  { "bssids", (int)net.uNumberOfBssids }
                };
              }
            } finally {
              WlanFreeMemory(pNetList);
            }
          }

          var sorted = new List<Dictionary<string, object>>(bySsid.Values);
          sorted.Sort((a, b) => {
            int ac = (bool)a["connected"] ? 0 : ((bool)a["saved"] ? 1 : 2);
            int bc = (bool)b["connected"] ? 0 : ((bool)b["saved"] ? 1 : 2);
            if (ac != bc) return ac.CompareTo(bc);
            int sigCmp = ((int)b["signal"]).CompareTo((int)a["signal"]);
            if (sigCmp != 0) return sigCmp;
            return string.Compare((string)a["ssid"], (string)b["ssid"], StringComparison.OrdinalIgnoreCase);
          });
          if (sorted.Count > 24) sorted.RemoveRange(24, sorted.Count - 24);
          outDict["ok"] = true;
          outDict["networks"] = sorted;
          return outDict;
        } catch (Exception ex) {
          outDict["scanStatus"] = "exception";
          outDict["why"] = ex.Message;
          return outDict;
        } finally {
          if (hClient != IntPtr.Zero) { try { WlanCloseHandle(hClient, IntPtr.Zero); } catch {} }
        }
      }
    }

    public static Dictionary<string, object> ConnectWifi(string ssid, string password, string auth, string cipher, bool autoConnect) {
      var res = new Dictionary<string, object>();
      res["ok"] = false;
      res["ssid"] = ssid ?? "";
      res["needsCredentials"] = false;
      res["enterprise"] = false;
      res["why"] = "";

      if (string.IsNullOrEmpty(ssid)) {
        res["why"] = "Network name (SSID) is required.";
        return res;
      }

      IntPtr hClient = IntPtr.Zero;
      try {
        uint ver;
        uint openRc = WlanOpenHandle(2u, IntPtr.Zero, out ver, out hClient);
        if (openRc != ERROR_SUCCESS || hClient == IntPtr.Zero) {
          res["why"] = "Windows WLAN service is unavailable.";
          return res;
        }
        uint enumErr;
        var ifaces = EnumerateInterfaces(hClient, out enumErr);
        var primary = PickPrimaryInterface(ifaces);
        if (primary == null) {
          res["why"] = "No Wi-Fi adapter detected.";
          return res;
        }
        if (primary.RadioHwOff || primary.RadioSwOff) {
          res["why"] = primary.RadioHwOff ? "Wi-Fi hardware switch is off." : "Wi-Fi is turned off.";
          return res;
        }

        Guid targetGuid = primary.Guid;
        Dictionary<string, string> profMap;
        HashSet<string> savedSet = ReadSavedProfiles(hClient, targetGuid, out profMap);
        bool hasPassword = !string.IsNullOrEmpty(password);
        bool hasProfile = savedSet.Contains(ssid);
        string authStr = auth ?? "";
        string cipherStr = cipher ?? "";
        bool isEnterprise = authStr.IndexOf("Enterprise", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            authStr.IndexOf("802.1X", StringComparison.OrdinalIgnoreCase) >= 0;

        if (isEnterprise && !hasProfile) {
          res["enterprise"] = true;
          res["why"] = "Enterprise 802.1X networks require signing in through Windows Wi-Fi settings.";
          return res;
        }

        bool isOpen = authStr.Equals("Open", StringComparison.OrdinalIgnoreCase) ||
                      authStr.Equals("Enhanced Open", StringComparison.OrdinalIgnoreCase);

        if (!hasProfile && !hasPassword && !isOpen) {
          res["needsCredentials"] = true;
          res["why"] = "This network requires a security key.";
          return res;
        }

        if (hasPassword && !isOpen && password.Length < 8 &&
            authStr.IndexOf("WEP", StringComparison.OrdinalIgnoreCase) < 0) {
          res["needsCredentials"] = true;
          res["why"] = "Wi-Fi security key must be at least 8 characters.";
          return res;
        }

        bool addedTemporaryOrNew = false;
        string targetProfile = ssid;
        if (hasPassword || (!hasProfile && isOpen)) {
          string escSsid = SecurityElement.Escape(ssid);
          string modeStr = autoConnect ? "auto" : "manual";
          string xml;
          if (isOpen) {
            string authTag = authStr.IndexOf("Enhanced", StringComparison.OrdinalIgnoreCase) >= 0 ? "OWE" : "open";
            string encTag = authTag == "OWE" ? "AES" : "none";
            xml = "<?xml version=\"1.0\"?><WLANProfile xmlns=\"http://www.microsoft.com/networking/WLAN/profile/v1\">" +
                  "<name>" + escSsid + "</name><SSIDConfig><SSID><name>" + escSsid + "</name></SSID></SSIDConfig>" +
                  "<connectionType>ESS</connectionType><connectionMode>" + modeStr + "</connectionMode>" +
                  "<MSM><security><authEncryption><authentication>" + authTag + "</authentication><encryption>" + encTag + "</encryption><useOneX>false</useOneX></authEncryption></security></MSM>" +
                  "</WLANProfile>";
          } else {
            string escKey = SecurityElement.Escape(password);
            string xmlAuth = "WPA2PSK";
            if (authStr.IndexOf("WPA3", StringComparison.OrdinalIgnoreCase) >= 0) xmlAuth = "WPA3SAE";
            else if (authStr.IndexOf("WPA-Personal", StringComparison.OrdinalIgnoreCase) >= 0 &&
                     authStr.IndexOf("WPA2", StringComparison.OrdinalIgnoreCase) < 0) xmlAuth = "WPAPSK";
            string xmlEnc = (cipherStr.IndexOf("TKIP", StringComparison.OrdinalIgnoreCase) >= 0 && xmlAuth != "WPA3SAE") ? "TKIP" : "AES";
            xml = "<?xml version=\"1.0\"?><WLANProfile xmlns=\"http://www.microsoft.com/networking/WLAN/profile/v1\">" +
                  "<name>" + escSsid + "</name><SSIDConfig><SSID><name>" + escSsid + "</name></SSID></SSIDConfig>" +
                  "<connectionType>ESS</connectionType><connectionMode>" + modeStr + "</connectionMode>" +
                  "<MSM><security><authEncryption><authentication>" + xmlAuth + "</authentication><encryption>" + xmlEnc + "</encryption><useOneX>false</useOneX></authEncryption>" +
                  "<sharedKey><keyType>passPhrase</keyType><protected>false</protected><keyMaterial>" + escKey + "</keyMaterial></sharedKey>" +
                  "</security></MSM></WLANProfile>";
          }
          uint setReason = 0u;
          uint setRc = WlanSetProfile(hClient, ref targetGuid, 0u, xml, null, true, IntPtr.Zero, out setReason);
          if (setRc != ERROR_SUCCESS) {
            res["needsCredentials"] = !isOpen;
            res["why"] = setReason != 0 ? ReasonText(setReason) : ("Unable to save Wi-Fi profile (error " + setRc + ").");
            return res;
          }
          addedTemporaryOrNew = !hasProfile;
        }

        var connDone = new ManualResetEventSlim(false);
        object cbLock = new object();
        bool cbDisposed = false;
        bool connSucceeded = false;
        uint connReasonCode = 0u;
        uint prevSource = 0u;
        WlanNotificationCallback cb = (ref WLAN_NOTIFICATION_DATA data, IntPtr ctx) => {
          if (data.NotificationSource != WLAN_NOTIFICATION_SOURCE_ACM) return;
          if (data.InterfaceGuid != targetGuid) return;
          uint code = data.NotificationCode;
          if (code == 10u || code == 11u) {
            uint rCode = 0u;
            if (data.pData != IntPtr.Zero && data.dwDataSize >= 560u) {
              try { rCode = (uint)Marshal.ReadInt32(data.pData, 556); } catch {}
            }
            lock (cbLock) {
              if (!cbDisposed) {
                connReasonCode = rCode;
                connSucceeded = (code == 10u && rCode == 0u);
                try { connDone.Set(); } catch {}
              }
            }
          }
        };

        try {
          WlanRegisterNotification(hClient, WLAN_NOTIFICATION_SOURCE_ACM, false, cb, IntPtr.Zero, IntPtr.Zero, out prevSource);
          var cp = new WLAN_CONNECTION_PARAMETERS();
          cp.wlanConnectionMode = 0u;
          cp.strProfile = targetProfile;
          cp.pDot11Ssid = IntPtr.Zero;
          cp.pDesiredBssidList = IntPtr.Zero;
          cp.dot11BssType = 1;
          cp.dwFlags = 0u;
          uint connRc = WlanConnect(hClient, ref targetGuid, ref cp, IntPtr.Zero);
          if (connRc != ERROR_SUCCESS) {
            if (addedTemporaryOrNew) { try { WlanDeleteProfile(hClient, ref targetGuid, ssid, IntPtr.Zero); } catch {} }
            res["needsCredentials"] = (!isOpen && !hasProfile);
            res["why"] = "Connection request rejected (error " + connRc + ").";
            return res;
          }

          bool signaled = connDone.Wait(7200);
          if (connSucceeded) {
            res["ok"] = true;
            return res;
          }

          uint e2;
          var postIf = PickPrimaryInterface(EnumerateInterfaces(hClient, out e2));
          if (postIf != null && postIf.Connected && string.Equals(postIf.ConnectedSsid, ssid, StringComparison.OrdinalIgnoreCase)) {
            res["ok"] = true;
            return res;
          }

          if (addedTemporaryOrNew) {
            try { WlanDeleteProfile(hClient, ref targetGuid, ssid, IntPtr.Zero); } catch {}
          }
          res["needsCredentials"] = (!isOpen && hasPassword);
          res["why"] = !signaled
            ? "Connection attempt timed out. Verify signal and security key."
            : (connReasonCode != 0 ? ReasonText(connReasonCode) : "Could not connect to Wi-Fi network.");
          return res;
        } finally {
          lock (cbLock) { cbDisposed = true; }
          try {
            uint p2;
            WlanRegisterNotification(hClient, WLAN_NOTIFICATION_SOURCE_NONE, false, null, IntPtr.Zero, IntPtr.Zero, out p2);
          } catch {}
          GC.KeepAlive(cb);
          try { connDone.Dispose(); } catch {}
        }
      } catch (Exception ex) {
        res["why"] = ex.Message;
        return res;
      } finally {
        if (hClient != IntPtr.Zero) { try { WlanCloseHandle(hClient, IntPtr.Zero); } catch {} }
      }
    }

    public static Dictionary<string, object> DisconnectWifi() {
      var res = new Dictionary<string, object> { { "ok", false }, { "disconnected", false }, { "why", "" } };
      IntPtr hClient = IntPtr.Zero;
      try {
        uint ver;
        if (WlanOpenHandle(2u, IntPtr.Zero, out ver, out hClient) != ERROR_SUCCESS || hClient == IntPtr.Zero) {
          res["why"] = "Windows WLAN service is unavailable.";
          return res;
        }
        uint enumErr;
        var ifaces = EnumerateInterfaces(hClient, out enumErr);
        bool anyDisconnected = false;
        foreach (var f in ifaces) {
          Guid g = f.Guid;
          if (f.Connected) {
            if (WlanDisconnect(hClient, ref g, IntPtr.Zero) == ERROR_SUCCESS) anyDisconnected = true;
          }
        }
        if (anyDisconnected) Thread.Sleep(160);
        res["ok"] = true;
        res["disconnected"] = anyDisconnected;
        return res;
      } catch (Exception ex) {
        res["why"] = ex.Message;
        return res;
      } finally {
        if (hClient != IntPtr.Zero) { try { WlanCloseHandle(hClient, IntPtr.Zero); } catch {} }
      }
    }

    public static Dictionary<string, object> ForgetWifi(string ssid) {
      var res = new Dictionary<string, object> { { "ok", false }, { "ssid", ssid ?? "" }, { "why", "" } };
      if (string.IsNullOrEmpty(ssid)) {
        res["why"] = "Network name is required.";
        return res;
      }
      IntPtr hClient = IntPtr.Zero;
      try {
        uint ver;
        if (WlanOpenHandle(2u, IntPtr.Zero, out ver, out hClient) != ERROR_SUCCESS || hClient == IntPtr.Zero) {
          res["why"] = "Windows WLAN service is unavailable.";
          return res;
        }
        uint enumErr;
        var ifaces = EnumerateInterfaces(hClient, out enumErr);
        bool deleted = false;
        foreach (var f in ifaces) {
          Guid g = f.Guid;
          Dictionary<string, string> pMap;
          HashSet<string> pSet = ReadSavedProfiles(hClient, g, out pMap);
          if (pSet.Contains(ssid) && WlanDeleteProfile(hClient, ref g, ssid, IntPtr.Zero) == ERROR_SUCCESS) {
            deleted = true;
          }
        }
        res["ok"] = deleted;
        if (!deleted) res["why"] = "Saved profile not found.";
        return res;
      } catch (Exception ex) {
        res["why"] = ex.Message;
        return res;
      } finally {
        if (hClient != IntPtr.Zero) { try { WlanCloseHandle(hClient, IntPtr.Zero); } catch {} }
      }
    }

    private static void EnqueueReplyAndEvent(string reqId, string eventKey, Dictionary<string, object> payload, bool ok, string reason) {
      try {
        var js = new JavaScriptSerializer();
        js.MaxJsonLength = 4194304;
        if (!string.IsNullOrEmpty(eventKey) && payload != null) {
          var evWrap = new Dictionary<string, object>();
          evWrap[eventKey] = payload;
          TwoCode.Front.EnqueueAsyncJson(js.Serialize(evWrap));
        }
        if (!string.IsNullOrEmpty(reqId)) {
          var rep = new Dictionary<string, object>();
          rep["reqId"] = reqId;
          rep["ok"] = ok;
          rep["reason"] = reason ?? "";
          rep["data"] = payload;
          var repWrap = new Dictionary<string, object>();
          repWrap["reply"] = rep;
          TwoCode.Front.EnqueueAsyncJson(js.Serialize(repWrap));
        }
      } catch {}
    }

    public static void ScanWifiAsyncToQueue(string reqId, bool activeScan) {
      Task.Run(() => {
        Dictionary<string, object> wl;
        try {
          wl = ScanWifi(activeScan);
        } catch (Exception ex) {
          wl = new Dictionary<string, object> {
            { "ok", false }, { "on", false }, { "hasAdapter", true },
            { "networks", new List<Dictionary<string, object>>() }, { "why", ex.Message }
          };
        }
        bool ok = wl.ContainsKey("ok") && (bool)wl["ok"];
        string why = wl.ContainsKey("why") ? (string)wl["why"] : "";
        EnqueueReplyAndEvent(reqId, "wifi_list", wl, ok, why);
      });
    }

    public static void ConnectWifiAsyncToQueue(string reqId, string ssid, string password, string auth, string cipher, bool autoConnect) {
      Task.Run(() => {
        Dictionary<string, object> wc;
        try {
          wc = ConnectWifi(ssid, password, auth, cipher, autoConnect);
        } catch (Exception ex) {
          wc = new Dictionary<string, object> {
            { "ok", false }, { "ssid", ssid ?? "" }, { "why", ex.Message }
          };
        }
        bool ok = wc.ContainsKey("ok") && (bool)wc["ok"];
        string why = wc.ContainsKey("why") ? (string)wc["why"] : "";
        EnqueueReplyAndEvent(reqId, "wifi_connect", wc, ok, why);
      });
    }

    public static void DisconnectWifiAsyncToQueue(string reqId) {
      Task.Run(() => {
        Dictionary<string, object> wd;
        try {
          wd = DisconnectWifi();
        } catch (Exception ex) {
          wd = new Dictionary<string, object> { { "ok", false }, { "disconnected", false }, { "why", ex.Message } };
        }
        bool ok = wd.ContainsKey("ok") && (bool)wd["ok"];
        string why = wd.ContainsKey("why") ? (string)wd["why"] : "";
        EnqueueReplyAndEvent(reqId, "wifi_connect", wd, ok, why);
      });
    }

    public static void ForgetWifiAsyncToQueue(string reqId, string ssid) {
      Task.Run(() => {
        Dictionary<string, object> wf;
        try {
          wf = ForgetWifi(ssid);
        } catch (Exception ex) {
          wf = new Dictionary<string, object> { { "ok", false }, { "ssid", ssid ?? "" }, { "why", ex.Message } };
        }
        bool ok = wf.ContainsKey("ok") && (bool)wf["ok"];
        string why = wf.ContainsKey("why") ? (string)wf["why"] : "";
        EnqueueReplyAndEvent(reqId, "wifi_forget", wf, ok, why);
      });
    }
  }
}
'@
}
catch {
  [Console]::Error.WriteLine("TwoCode C# compile error: " + $_.Exception.Message)
}

# Failsafe Native Sentinel: If parent Electron process terminates or crashes, immediately restore native Windows taskbar!
if ($ParentPid -and $ParentPid -gt 0) {
  try {
    [TwoCode.Front]::StartSentinel($ParentPid)
  }
  catch {}
}

$volAt = [DateTime]::MinValue; $lastVol = ''; $lastDefEndpoint = ''
function GetAudioEndpoints {
  $def = ""
  $capDef = ""
  try {
    # 1. Playback (Render) endpoints
    $ids = [TwoCodeVolume.Audio]::GetEndpointIds([ref]$def)
    $playbackArr = @()
    foreach ($id in $ids) {
      if (-not $id) { continue }
      $guid = $id.Substring($id.IndexOf('{', 1))
      $props = Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Render\$guid\Properties" -ErrorAction SilentlyContinue
      $name = $props.'{a45c254e-df1c-4efd-8020-67d146a850e0},2'
      $sub = $props.'{b3f8fa53-0004-438e-9003-51a46e139bfc},26'
      if (-not $sub) { $sub = $props.'{b3f8fa53-0004-438e-9003-51a46e139bfc},6' }
      if (-not $name) { $name = "Audio Device" }
      $mute = $false
      $vol = [TwoCodeVolume.Audio]::GetDeviceVolume($id, 0, [ref]$mute)
      if ($vol -lt 0) { $vol = 80 }
      $playbackArr += @{
        id        = $id
        name      = $name
        sub       = $sub
        isDefault = ($id -eq $def)
        volume    = $vol
        muted     = $mute
      }
    }

    # 2. Capture (Recording / Microphone) endpoints
    $capIds = [TwoCodeVolume.Audio]::GetCaptureEndpointIds([ref]$capDef)
    $captureArr = @()
    foreach ($cid in $capIds) {
      if (-not $cid) { continue }
      $cguid = $cid.Substring($cid.IndexOf('{', 1))
      $cprops = Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\MMDevices\Audio\Capture\$cguid\Properties" -ErrorAction SilentlyContinue
      $cname = $cprops.'{a45c254e-df1c-4efd-8020-67d146a850e0},2'
      $csub = $cprops.'{b3f8fa53-0004-438e-9003-51a46e139bfc},26'
      if (-not $csub) { $csub = $cprops.'{b3f8fa53-0004-438e-9003-51a46e139bfc},6' }
      if (-not $cname) { $cname = "Microphone" }
      $cmute = $false
      $cvol = [TwoCodeVolume.Audio]::GetDeviceVolume($cid, 1, [ref]$cmute)
      if ($cvol -lt 0) { $cvol = 100 }
      $captureArr += @{
        id        = $cid
        name      = $cname
        sub       = $csub
        isDefault = ($cid -eq $capDef)
        volume    = $cvol
        muted     = $cmute
      }
    }

    return @{
      defaultId         = $def
      devices           = $playbackArr
      defaultPlaybackId = $def
      playback          = $playbackArr
      defaultCaptureId  = $capDef
      capture           = $captureArr
    }
  }
  catch {
    return @{ defaultId = ""; devices = @(); playback = @(); capture = @() }
  }
}

function SendEndpoints {
  try {
    $info = GetAudioEndpoints
    $script:lastDefEndpoint = $info.defaultId
    Say @{ audioDevices = $info }
  }
  catch {}
}

function SetEndpoint($id) {
  try {
    [void][TwoCodeVolume.Audio]::SetDefaultEndpoint($id)
    SendEndpoints
  }
  catch {}
}

function CheckVolume {
  try { $v = [TwoCodeVolume.Audio]::Read() } catch { return }
  if ($v -ne $script:lastVol) { $script:lastVol = $v; $p = $v.Split(' '); Say @{ volume = [int]$p[0]; muted = ($p[1] -eq '1') } }
}
$script:lastBackdropLuma = -1.0
$script:lastBackdropTone = ""
$script:lastBackdropAllSig = ""
$script:lastNotchBackdropLuma = -1.0
$script:lastNotchBackdropTone = ""
$backdropAt = [DateTime]::UtcNow.AddMilliseconds(900)
function CheckBackdrop {
  try {
    $raw = [TwoCodeMon.Front]::SampleBackdrop(72, $false)
    $rawAll = [TwoCodeMon.Front]::SampleAllBackdrops(72, $false)
    $dispMap = @{}
    $allSigParts = @()
    if (-not [string]::IsNullOrEmpty($rawAll)) {
      foreach ($entry in ($rawAll -split ';')) {
        $kv = $entry -split '=', 2
        if ($kv.Count -eq 2) {
          $dp = $kv[1].Split('|')
          if ($dp.Length -ge 3) {
            $dl = [double]$dp[0]; $ds = [double]$dp[1]; $dt = $dp[2]
            $dispMap[$kv[0]] = @{ luma = $dl; variance = $ds; tone = $dt }
            $allSigParts += "$($kv[0]):$dt`:$([Math]::Round($dl * 14))"
          }
        }
      }
    }
    $allSig = ($allSigParts -join '|')
    if (-not [string]::IsNullOrEmpty($raw)) {
      $parts = $raw.Split('|')
      if ($parts.Length -ge 3) {
        $luma = [double]$parts[0]
        $sd = [double]$parts[1]
        $tone = $parts[2]
        if ($tone -ne $script:lastBackdropTone -or [Math]::Abs($luma - $script:lastBackdropLuma) -ge 0.07 -or $allSig -ne $script:lastBackdropAllSig) {
          $script:lastBackdropLuma = $luma
          $script:lastBackdropTone = $tone
          $script:lastBackdropAllSig = $allSig
          Say @{ backdrop_tone = @{ luma = $luma; variance = $sd; tone = $tone; displays = $dispMap } }
        }
      }
    }
    $rawTop = [TwoCodeMon.Front]::SampleBackdrop(48, $true)
    if (-not [string]::IsNullOrEmpty($rawTop)) {
      $partsTop = $rawTop.Split('|')
      if ($partsTop.Length -ge 3) {
        $lumaTop = [double]$partsTop[0]
        $sdTop = [double]$partsTop[1]
        $toneTop = $partsTop[2]
        if ($toneTop -ne $script:lastNotchBackdropTone -or [Math]::Abs($lumaTop - $script:lastNotchBackdropLuma) -ge 0.07) {
          $script:lastNotchBackdropLuma = $lumaTop
          $script:lastNotchBackdropTone = $toneTop
          Say @{ notch_backdrop_tone = @{ luma = $lumaTop; variance = $sdTop; tone = $toneTop } }
        }
      }
    }
  } catch {}
}

function CheckFull {
  # 7 ("a Store app is running") also comes for ordinary windowed Store apps (the ChatGPT app): a user's island stayed
  # hidden as long as it ran, even on the desktop. It only counts when the window in front really fills the screen.
  try {
    $q = 0; [void][TwoCode.Quns]::SHQueryUserNotificationState([ref]$q);
    # Explorer notifications are global and may outlive a monitor switch.
    $appBarFullscreen = [TwoCode.Front]::IsAppBarFullscreenActive()
    $f = ($q -eq 3) -or [TwoCodeMon.Front]::Covers()
    $isD3D = ($q -eq 3)
  }
  catch { return }
  $s = ''; if ($f) { try { $s = [TwoCodeMon.Front]::Screen() } catch {} }
  if ("$f $s $isD3D" -ne $script:wasFull) {
    $script:wasFull = "$f $s $isD3D";
    Say @{ fullscreen = $f; isD3DGame = $isD3D; appBarFullscreen = $appBarFullscreen; quns = $q; screen = $s }
  }
}

function CleanNotifText([string]$val) {
  if ([string]::IsNullOrEmpty($val)) { return "" }
  $cleaned = [regex]::Replace($val, "[\u200B-\u200F\u202A-\u202E\u2066-\u2069\r\n]+", " ")
  $cleaned = [regex]::Replace($cleaned, "\s{2,}", " ").Trim()
  return $cleaned
}

$script:notifLogoCache = @{}
$script:notifLogoMissUntil = @{}

function GetNotifAppLogoDataUrl($n) {
  $aumidRaw = ""
  try { $aumidRaw = ([string]$n.AppInfo.AppUserModelId).Trim() } catch {}
  $cacheKey = $aumidRaw.ToLowerInvariant()
  if ([string]::IsNullOrEmpty($cacheKey)) {
    try { $cacheKey = ([string]$n.AppInfo.Id).Trim().ToLowerInvariant() } catch {}
  }
  if (-not [string]::IsNullOrEmpty($cacheKey)) {
    if ($script:notifLogoCache.ContainsKey($cacheKey)) {
      return [string]$script:notifLogoCache[$cacheKey]
    }
    if ($script:notifLogoMissUntil.ContainsKey($cacheKey) -and [DateTime]::UtcNow -lt $script:notifLogoMissUntil[$cacheKey]) {
      return ""
    }
  }
  $dataUrl = ""
  $ras = $null
  $stream = $null
  $ms = $null
  try {
    if ($n.AppInfo -and $n.AppInfo.DisplayInfo) {
      $sz = New-Object Windows.Foundation.Size(32, 32)
      $logoRef = $n.AppInfo.DisplayInfo.GetLogo($sz)
      if ($logoRef) {
        $ras = Await ($logoRef.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
        if ($ras -and $ras.Size -gt 0 -and $ras.Size -le 131072) {
          $stream = $asStream.Invoke($null, @($ras))
          $ms = New-Object System.IO.MemoryStream
          $stream.CopyTo($ms)
          $bytes = $ms.ToArray()
          if ($bytes -and $bytes.Length -ge 16) {
            $mime = "image/png"
            if ($bytes[0] -eq 0xFF -and $bytes[1] -eq 0xD8) { $mime = "image/jpeg" }
            elseif ($bytes[0] -eq 0x52 -and $bytes[1] -eq 0x49) { $mime = "image/webp" }
            $dataUrl = "data:${mime};base64," + [Convert]::ToBase64String($bytes)
          }
        }
      }
    }
  } catch {
    $dataUrl = ""
  } finally {
    if ($ms) { try { $ms.Dispose() } catch {} }
    if ($stream) { try { $stream.Dispose() } catch {} }
    if ($ras) { try { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($ras) | Out-Null } catch {} }
  }
  if ([string]::IsNullOrEmpty($dataUrl) -and -not [string]::IsNullOrEmpty($aumidRaw)) {
    try {
      $shellB64 = [TwoCode.Front]::GetShellItemIconBase64("shell:AppsFolder\" + $aumidRaw, 48)
      if (-not [string]::IsNullOrEmpty($shellB64)) {
        $dataUrl = if ($shellB64.StartsWith("data:image")) { $shellB64 } else { "data:image/png;base64," + $shellB64 }
      }
    } catch {}
  }
  if (-not [string]::IsNullOrEmpty($cacheKey)) {
    if (-not [string]::IsNullOrEmpty($dataUrl)) {
      if ($script:notifLogoCache.Count -ge 80) { $script:notifLogoCache.Clear() }
      $script:notifLogoCache[$cacheKey] = $dataUrl
      $script:notifLogoMissUntil.Remove($cacheKey)
    } else {
      if ($script:notifLogoMissUntil.Count -ge 80) { $script:notifLogoMissUntil.Clear() }
      $script:notifLogoMissUntil[$cacheKey] = [DateTime]::UtcNow.AddSeconds(60)
    }
  }
  return $dataUrl
}

function FormatNotif($n) {
  $app = ""
  try { $app = $n.AppInfo.DisplayInfo.DisplayName } catch {}
  if ([string]::IsNullOrEmpty($app)) { try { $app = $n.AppInfo.Id } catch {} }
  $app = CleanNotifText $app
  $title = ""
  $body = ""
  try {
    $binding = $n.Notification.Visual.GetBinding([Windows.UI.Notifications.KnownNotificationBindings]::ToastGeneric)
    if ($binding) {
      $texts = @($binding.GetTextElements())
      if ($texts.Count -gt 0) { $title = CleanNotifText $texts[0].Text }
      if ($texts.Count -gt 1) {
        $bodyList = @()
        for ($i = 1; $i -lt $texts.Count; $i++) {
          $seg = CleanNotifText $texts[$i].Text
          if ($seg) { $bodyList += $seg }
        }
        $body = ($bodyList -join ' ').Trim()
      }
    }
  }
  catch {}
  $appId = ""
  try { $appId = CleanNotifText $n.AppInfo.Id } catch {}
  $aumid = ""
  try { $aumid = CleanNotifText $n.AppInfo.AppUserModelId } catch {}
  $isComm = ($app -match '(?i)whatsapp|telegram|discord|slack|teams|signal|messenger|messages|outlook|mail|thunderbird|phone link|skype')
  $logoData = GetNotifAppLogoDataUrl $n
  return @{
    id       = $n.Id
    app      = if ($app) { $app } else { "System" }
    appId    = $appId
    aumid    = $aumid
    title    = $title
    body     = $body
    category = if ($isComm) { "communication" } else { "system" }
    time     = $n.CreationTime.ToString("o")
    iconData = $logoData
  }
}

function GetActiveNotifs {
  if (-not $script:notifListener) {
    $script:lastNotifCount = 0
    return @{ ok = $false; reason = 'listener_unavailable'; count = 0 }
  }
  $toasts = $null
  try {
    $toasts = Await ($script:notifListener.GetNotificationsAsync([Windows.UI.Notifications.NotificationKinds]::Toast)) $script:notifListType
    if ($null -eq $toasts) {
      return @{ ok = $false; reason = 'notifications_timeout'; count = $script:lastNotifCount }
    }
    $list = @()
    # Filter for recent notifications (last 24h) and exclude stale backlog
    $cutoff = [DateTime]::UtcNow.AddHours(-24)
    $filtered = @($toasts | Where-Object {
        try {
          $_.CreationTime.UtcDateTime -ge $cutoff
        }
        catch { $false }
      })

    # Sort newest first (descending by CreationTime)
    $sorted = @($filtered | Sort-Object { try { $_.CreationTime.UtcDateTime } catch { [DateTime]::MinValue } } -Descending)

    foreach ($n in $sorted) {
      $item = FormatNotif $n
      # Noise filter: skip hardware preset switching, silent telemetry, and empty system spam
      if ($item.app -match '(?i)alienware|awcc|dell optimizer|supportassist|hp support|lenovo vantage|armoury crate' -or
        $item.title -match '(?i)switching to .* preset|thermal profile|balanced preset|performance preset' -or
        $item.body -match '(?i)alienware command center' -or
        ([string]::IsNullOrWhiteSpace($item.title) -and [string]::IsNullOrWhiteSpace($item.body))) {
        continue
      }
      if ($item.app -or $item.title -or $item.body) {
        $list += $item
      }
      if ($list.Count -ge 15) { break }
    }
    $script:lastNotifCount = $list.Count
    Say @{ notifications_list = $list }
    return @{ ok = $true; reason = ''; count = $list.Count }
  }
  catch {
    return @{ ok = $false; reason = $_.Exception.Message; count = $script:lastNotifCount }
  }
  finally {
    if ($toasts) {
      try { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($toasts) | Out-Null } catch {}
    }
  }
}

function ClearAllNotifs {
  if ($script:notifListener) {
    try {
      $script:notifListener.ClearNotifications()
      $script:notifSeen.Clear()
    }
    catch {}
  }
  Say @{ notifications_cleared = $true }
}

function RemoveNotif($id) {
  if ($script:notifListener -and $id) {
    try {
      $script:notifListener.RemoveNotification([uint32]$id)
      $script:notifSeen.Remove([uint32]$id)
    }
    catch {}
  }
  Say @{ notification_removed = $id }
}

function CheckNotif {
  if (-not $script:notifListener) { return }
  $toasts = $null
  try {
    $toasts = Await ($script:notifListener.GetNotificationsAsync([Windows.UI.Notifications.NotificationKinds]::Toast)) $script:notifListType
    if ($toasts) {
      foreach ($n in $toasts) {
        if ($script:notifSeen.ContainsKey($n.Id)) { continue }

        # Skip backlog toasts created before MeNotch started without suppressing live post-launch toasts
        $createdBeforeLaunch = $false
        try {
          if ($n.CreationTime -and $n.CreationTime.UtcDateTime -le $script:startupTime) {
            $createdBeforeLaunch = $true
          }
        }
        catch {
          $createdBeforeLaunch = $false
        }
        if ($createdBeforeLaunch) {
          $script:notifSeen[$n.Id] = $true
          continue
        }

        $script:notifSeen[$n.Id] = $true
        $item = FormatNotif $n
        # Noise filter: skip hardware preset switching, silent telemetry, and empty system spam
        if ($item.app -match '(?i)Alienware|AWCC|Dell Optimizer|SupportAssist|HP Support|Lenovo Vantage|Armoury Crate' -or 
          $item.title -match '(?i)Switching to .* Preset|Thermal profile|Balanced Preset|Performance Preset' -or
          $item.body -match '(?i)Alienware Command Center' -or
          ([string]::IsNullOrWhiteSpace($item.title) -and [string]::IsNullOrWhiteSpace($item.body))) {
          continue
        }
        $key = "$($n.Id):$($item.title.GetHashCode()):$($item.body.GetHashCode())"
        if (-not $script:notifSeen.ContainsKey($key)) {
          $script:notifSeen[$n.Id] = $true
          $script:notifSeen[$key] = $true
          if ($item.app -or $item.title -or $item.body) {
            Say @{
              notification = $item
            }
          }
        }
      }
    }
    if ($script:notifSeen.Count -gt 300) {
      $keys = @($script:notifSeen.Keys)
      for ($k = 0; $k -lt ($keys.Count - 150); $k++) {
        $script:notifSeen.Remove($keys[$k])
      }
    }
  }
  catch {
    if (-not $script:notifErrLogged) {
      $script:notifErrLogged = $true
      Say @{ notif_error = $_.Exception.Message }
    }
  }
  finally {
    if ($toasts) {
      try { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($toasts) | Out-Null } catch {}
    }
  }
}

# Robo's voice (chat-ui.js): Windows' own voices, the newer ones that come with every language you installed. A voice of
# your language, a man's voice first (Robo is a he), a little higher and quicker, like a small robot. Written to a temp
# file that TwoCode reads and deletes.
$voiceOk = $true
try { [void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime] } catch { $voiceOk = $false }
function SayAloud($id, $lang, $b64) {
  try {
    if (-not $voiceOk) { Say @{ spoke = $id; error = 'novoice' }; return }
    $text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b64))
    $v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -like "$lang*" } |
    Sort-Object { if ([string]$_.Gender -eq 'Male') { 0 } else { 1 } } | Select-Object -First 1
    if (-not $v) { Say @{ spoke = $id; error = 'novoice' }; return }
    $syn = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer; $syn.Voice = $v
    try { $syn.Options.AudioPitch = 1.2; $syn.Options.SpeakingRate = 1.05 } catch {}
    $stream = Await ($syn.SynthesizeTextToStreamAsync($text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    if (-not $stream) { Say @{ spoke = $id; error = 'slow' }; return }
    $file = Join-Path ([IO.Path]::GetTempPath()) ("twocode-robo-" + $id + ".wav")
    $net = $asStream.Invoke($null, @($stream)); $fs = [IO.File]::Create($file); $net.CopyTo($fs); $fs.Close()
    Say @{ spoke = $id; file = $file; voice = [string]$v.DisplayName }
  }
  catch { Say @{ spoke = $id; error = $_.Exception.Message } }
}
# Talking to Robo: Windows' voice typing (Win+H) writes what you say into Robo's chat, which has the keyboard. First wait
# until Ctrl, Alt, Shift and Windows are let go (after the shortcut), else Windows sees a different key combination.
# (TwoCode.Keys compiled in unified block above)
function VoiceTyping {
  try {
    for ($i = 0; $i -lt 30; $i++) { if (-not (@(0x11, 0x12, 0x10, 0x5B, 0x5C) | Where-Object { [TwoCode.Keys]::GetAsyncKeyState($_) -band 0x8000 })) { break }; Start-Sleep -Milliseconds 50 }
    [TwoCode.Keys]::keybd_event(0x5B, 0, 0, [UIntPtr]::Zero); [TwoCode.Keys]::keybd_event(0x48, 0, 0, [UIntPtr]::Zero)
    [TwoCode.Keys]::keybd_event(0x48, 0, 2, [UIntPtr]::Zero); [TwoCode.Keys]::keybd_event(0x5B, 0, 2, [UIntPtr]::Zero)
  }
  catch {}
}

# Focus guard (focus-guard-main.cjs): which window is in front, only while the guard is on ("guard 1"). One line
# { front } when it changes: the window's title and its program. Nothing is stored; TwoCode only compares it with the apps
# and sites you picked. "min <hwnd>" minimizes a window (Robo's "Go back").
# (TwoCode.Front compiled in unified block above)
$frontAt = [DateTime]::MinValue; $lastFront = ''; $procNames = @{}; $procPaths = @{}
$script:lastHwnd = [IntPtr]::Zero; $script:lastTitle = ''; $script:lastIsMax = $false
$script:sbQuick = New-Object System.Text.StringBuilder 256
$script:sbTitle = New-Object System.Text.StringBuilder 512
$script:sbCls = New-Object System.Text.StringBuilder 64

function CheckFront {
  try {
    $h = [TwoCode.Front]::GetForegroundWindow(); if ($h -eq [IntPtr]::Zero) { return }
    $isMax = [TwoCode.Front]::IsZoomed($h)

    # Ultra-fast check: if foreground window handle and zoom haven't changed, test title quickly
    if ($h -eq $script:lastHwnd -and $isMax -eq $script:lastIsMax) {
      [void]$script:sbQuick.Clear()
      [void][TwoCode.Front]::GetWindowText($h, $script:sbQuick, 256)
      $tQuick = $script:sbQuick.ToString()
      if ($tQuick -eq $script:lastTitle) { return }
    }

    [void]$script:sbTitle.Clear()
    [void][TwoCode.Front]::GetWindowText($h, $script:sbTitle, 512)
    $title = $script:sbTitle.ToString()
    if ($title -and ($title.StartsWith('MeNotch Taskbar') -or $title.StartsWith('MeNotch Popup') -or $title.StartsWith('MeNotch macOS Dock') -or $title -eq 'MeNotch')) { return }
    $fpid = [uint32]0; [void][TwoCode.Front]::GetWindowThreadProcessId($h, [ref]$fpid)

    if (-not $script:procNames.ContainsKey($fpid)) {
      $path = [TwoCode.Front]::GetProcessPath($fpid)
      $pname = if ($path) { [System.IO.Path]::GetFileNameWithoutExtension($path) } else { "" }
      $script:procNames[$fpid] = $pname
      $script:procPaths[$fpid] = $path
    }
    
    [void]$script:sbCls.Clear()
    [void][TwoCode.Front]::GetClassName($h, $script:sbCls, 64)
    $cls = $script:sbCls.ToString()
    $isDesktop = ($cls -eq 'Progman' -or $cls -eq 'WorkerW' -or $cls -eq 'Shell_TrayWnd' -or $cls -eq 'Shell_SecondaryTrayWnd')
    if ($isDesktop) { $isMax = $false }
    $screenStr = [TwoCode.Front]::GetScreenCoords($h)

    $key = "$h|$title|$fpid|$isMax|$isDesktop|$screenStr"
    if ($key -ne $script:lastFront) {
      $script:lastFront = $key
      $script:lastHwnd = $h
      $script:lastTitle = $title
      $script:lastIsMax = $isMax
      Say @{ front = @{ hwnd = [int64]$h; title = $title; proc = $script:procNames[$fpid]; path = $script:procPaths[$fpid]; isMaximized = [bool]$isMax; isDesktop = [bool]$isDesktop; screen = $screenStr } }
    }
    if ($script:procNames.Count -gt 200) {
      $pkeys = @($script:procNames.Keys)
      for ($k = 0; $k -lt ($pkeys.Count - 100); $k++) {
        $script:procNames.Remove($pkeys[$k])
        $script:procPaths.Remove($pkeys[$k])
      }
    }
  }
  catch {}
}

function GetRunningWindows {
  try {
    $rawList = [TwoCode.Front]::GetTaskbarWindows()
    $list = New-Object System.Collections.Generic.List[hashtable]
    foreach ($w in $rawList) {
      $list.Add(@{
          hwnd             = $w.Hwnd
          title            = $w.Title
          proc             = $w.Proc
          processName      = $w.ProcessName
          path             = $w.Path
          aumid            = $w.Aumid
          relaunchIcon     = $w.RelaunchIcon
          relaunchCmd      = $w.RelaunchCmd
          relaunchName     = $w.RelaunchName
          className        = $w.ClassName
          pid              = $w.Pid
          onCurrentDesktop = [bool]$w.OnCurrentDesktop
          isMax            = [bool]$w.IsMax
          isMin            = [bool]$w.IsMin
          isActive         = [bool]$w.IsActive
          screen           = $w.Screen
          hMonitor         = [string]$w.HMonitor
          bounds           = @{ left = [int]$w.Left; top = [int]$w.Top; right = [int]$w.Right; bottom = [int]$w.Bottom }
          iconDataUrl      = $w.IconData
          isHung           = [bool]$w.IsHung
        })
    }
    Say @{ windows = $list }
  }
  catch {}
}

function GetAppJumpList([string]$exeName, [string]$titleHint) {
  $items = New-Object System.Collections.Generic.List[hashtable]
  try {
    $adv = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced' -Name 'Start_TrackDocs' -ErrorAction SilentlyContinue
    if ($null -ne $adv -and $null -ne $adv.Start_TrackDocs -and ([int]$adv.Start_TrackDocs -eq 0)) {
      return @()
    }
    $recentDir = Join-Path $env:APPDATA 'Microsoft\Windows\Recent'
    if (-not (Test-Path -LiteralPath $recentDir)) { return @() }
    $needle = ($exeName -replace '\.exe$', '').ToLower().Trim()
    $extMap = @{
      'notepad'  = @('.txt', '.log', '.md', '.json', '.ini', '.cfg', '.xml', '.csv', '.ps1', '.js', '.ts', '.css', '.html')
      'code'     = @('.js', '.ts', '.tsx', '.jsx', '.py', '.json', '.md', '.css', '.html', '.cpp', '.c', '.cs', '.rs', '.go', '.ps1')
      'winword'  = @('.doc', '.docx', '.rtf', '.odt', '.pdf')
      'excel'    = @('.xls', '.xlsx', '.csv', '.ods')
      'powerpnt' = @('.ppt', '.pptx')
      'mspaint'  = @('.png', '.jpg', '.jpeg', '.bmp', '.webp')
      'photos'   = @('.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp4')
      'explorer' = @('')
    }
    $allowedExts = $null
    if ($extMap.ContainsKey($needle)) { $allowedExts = $extMap[$needle] }
    $shellObj = New-Object -ComObject WScript.Shell
    $lnks = Get-ChildItem -LiteralPath $recentDir -Filter '*.lnk' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 45
    $seen = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($lnk in $lnks) {
      if ($items.Count -ge 6) { break }
      try {
        $sc = $shellObj.CreateShortcut($lnk.FullName)
        $tgt = [string]$sc.TargetPath
        if ([string]::IsNullOrWhiteSpace($tgt)) { continue }
        if (-not (Test-Path -LiteralPath $tgt)) { continue }
        $isDir = Test-Path -LiteralPath $tgt -PathType Container
        $ext = [System.IO.Path]::GetExtension($tgt).ToLower()
        $matched = $false
        if ($needle -eq 'explorer' -and $isDir) {
          $matched = $true
        }
        elseif ($allowedExts -and ($allowedExts -contains $ext) -and (-not $isDir)) {
          $matched = $true
        }
        elseif ($needle -and $tgt.ToLower().Contains($needle)) {
          $matched = $true
        }
        elseif ($titleHint -and $lnk.BaseName.ToLower().Contains($titleHint.ToLower())) {
          $matched = $true
        }
        if ($matched -and $seen.Add($tgt)) {
          $items.Add(@{
              name = [System.IO.Path]::GetFileName($tgt)
              path = $tgt
            })
        }
      }
      catch {}
    }
  }
  catch {}
  return @($items)
}

function GetSystemTrayApps {
  try {
    $regItems = Get-ChildItem "HKCU:\Control Panel\NotifyIconSettings" -ErrorAction SilentlyContinue
    $allProcs = Get-Process -ErrorAction SilentlyContinue
    $procSet = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)
    $procPathMap = @{}
    foreach ($p in $allProcs) {
      $pn = $p.ProcessName
      if (-not $pn) { continue }
      [void]$procSet.Add($pn)
      if (-not $procPathMap.ContainsKey($pn)) {
        try {
          if ($p.Path) { $procPathMap[$pn] = $p.Path }
        }
        catch {}
      }
    }

    $noiseSkip = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($n in @('nvcontainer', 'officeclicktorun', 'explorer', 'svchost', 'sihost', 'shellexperiencehost', 'startmenuexperiencehost', 'searchhost', 'runtimebroker', 'textinputhost', 'monotificationux', 'chrome', 'msedge', 'firefox', 'code', 'cursor', 'electron', 'menotch', 'notchpixel', 'taskmgr', 'python', 'conhost')) {
      [void]$noiseSkip.Add($n)
    }

    $trayList = New-Object System.Collections.Generic.List[hashtable]
    $seen = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)

    if ($regItems) {
      foreach ($item in $regItems) {
        $prop = Get-ItemProperty $item.PSPath -ErrorAction SilentlyContinue
        if (-not $prop -or -not $prop.ExecutablePath) { continue }
        $rawPath = [string]$prop.ExecutablePath
        $cleanPath = $rawPath

        # Resolve KnownFolder {GUID}\relative\path via SHGetKnownFolderPath
        if ($rawPath -match '^\{([0-9A-Fa-f\-]+)\}(.*)$') {
          $guidStr = $matches[1]
          $subRel = $matches[2]
          $baseDir = [TwoCode.Front]::ResolveKnownFolderPath($guidStr)
          if ($baseDir) {
            $cleanPath = $baseDir.TrimEnd('\') + $subRel
          }
        }

        $pName = [System.IO.Path]::GetFileNameWithoutExtension($cleanPath)
        if ([string]::IsNullOrEmpty($pName) -or $noiseSkip.Contains($pName)) { continue }

        # Fallback to actual running process executable path if stale versioned WindowsApps path no longer exists
        if ((-not (Test-Path -LiteralPath $cleanPath -ErrorAction SilentlyContinue)) -and $procPathMap.ContainsKey($pName)) {
          $cleanPath = $procPathMap[$pName]
        }

        if ($procSet.Contains($pName) -and (Test-Path -LiteralPath $cleanPath -ErrorAction SilentlyContinue)) {
          # Prefer latest registry snapshot (with IconSnapshot & InitialTooltip) if seen multiple times
          $rawTip = if ($prop.Tooltip) { ([string]$prop.Tooltip).Trim() } else { '' }
          $initTip = if ($prop.InitialTooltip) { ([string]$prop.InitialTooltip).Trim() } else { '' }
          $tip = ''
          if ($rawTip -and $rawTip -notmatch '^@') { $tip = ($rawTip -split "`r?`n")[0].Trim() }
          elseif ($initTip -and $initTip -notmatch '^@') { $tip = ($initTip -split "`r?`n")[0].Trim() }

          if (-not $tip -or $tip -ieq $pName) {
            try {
              $fdesc = (Get-Item -LiteralPath $cleanPath -ErrorAction SilentlyContinue).VersionInfo.FileDescription
              if ($fdesc -and $fdesc.Trim()) { $tip = $fdesc.Trim() }
            }
            catch {}
          }
          if (-not $tip) { $tip = $pName }

          $snapDataUrl = ''
          try {
            if ($prop.IconSnapshot -is [byte[]] -and $prop.IconSnapshot.Length -gt 120) {
              $bytes = [byte[]]$prop.IconSnapshot
              # Verify authentic PNG magic header (89 50 4E 47) so malformed snapshots fall back to 48px extraction
              if ($bytes[0] -eq 0x89 -and $bytes[1] -eq 0x50 -and $bytes[2] -eq 0x4E -and $bytes[3] -eq 0x47) {
                $snapDataUrl = 'data:image/png;base64,' + [Convert]::ToBase64String($bytes)
              }
            }
          }
          catch {}

          $existingIdx = -1
          for ($ei = 0; $ei -lt $trayList.Count; $ei++) {
            if ($trayList[$ei].name -ieq $pName) { $existingIdx = $ei; break }
          }

          if ($existingIdx -eq -1) {
            [void]$seen.Add($pName)
            $trayList.Add(@{
                name         = $pName
                title        = $tip
                path         = $rawPath
                cleanPath    = $cleanPath
                iconSnapshot = $snapDataUrl
                isPromoted   = [bool]$prop.IsPromoted
              })
          }
          elseif ($snapDataUrl -and -not $trayList[$existingIdx].iconSnapshot) {
            $trayList[$existingIdx].iconSnapshot = $snapDataUrl
            if ($tip -ne $pName) { $trayList[$existingIdx].title = $tip }
          }
        }
      }
    }

    $commonTray = @('steam', 'discord', 'spotify', 'whatsapp', 'whatsapp.root', 'slack', 'telegram', 'epicgameslauncher', 'riotclientux', 'riotclientservices', 'vgtray', 'copilotapp', 'mspcmanager', 'phoneexperiencehost', 'securityhealthsystray', 'dropbox', 'onedrive', 'powertoys', 'powertoys.awake', 'fdm', 'ollama app')
    foreach ($ct in $commonTray) {
      if ($procSet.Contains($ct) -and $seen.Add($ct)) {
        $cPath = if ($procPathMap.ContainsKey($ct)) { $procPathMap[$ct] } else { '' }
        $cTip = $ct
        if ($cPath -and (Test-Path -LiteralPath $cPath -ErrorAction SilentlyContinue)) {
          try {
            $fd = (Get-Item -LiteralPath $cPath -ErrorAction SilentlyContinue).VersionInfo.FileDescription
            if ($fd -and $fd.Trim()) { $cTip = $fd.Trim() }
          }
          catch {}
        }
        $trayList.Add(@{
            name         = $ct
            title        = $cTip
            path         = $cPath
            cleanPath    = $cPath
            iconSnapshot = ''
            isPromoted   = $true
          })
      }
    }

    Say @{ tray_apps = $trayList }
  }
  catch {}
}

# Wi-Fi and Bluetooth for the island (net-ui.js), like the iPhone's control center: "net" answers one line
# { net: { wifi: { on, ssid, bars }, bt: { on, devices }, wired } } from Windows' radios, the network you are on and the
# Bluetooth devices that are connected (WinRT, the same in every Windows language; about 15 ms). "radio <wifi|bt> <0|1>"
# switches one and answers { radio: { kind, ok } } and a fresh { net }. Nothing runs until the island asks.
$netOk = $false
try {
  [void][Windows.Networking.Connectivity.NetworkInformation, Windows.Networking.Connectivity, ContentType = WindowsRuntime]
  [void][Windows.Devices.Radios.Radio, Windows.System.Devices, ContentType = WindowsRuntime]
  [void][Windows.Devices.Bluetooth.BluetoothDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime]
  [void][Windows.Devices.Bluetooth.BluetoothLEDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime]
  [void][Windows.Devices.Enumeration.DeviceInformation, Windows.Devices.Enumeration, ContentType = WindowsRuntime]
  $netOk = $true
}
catch {}
function Radio($kind) {
  $all = Await ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
  $all | Where-Object { [string]$_.Kind -eq $kind } | Select-Object -First 1
}
# MTA background RunspacePool for non-blocking WinRT Bluetooth / Radio / Network / Tray operations
$script:asyncPool = [runspacefactory]::CreateRunspacePool(1, 6)
$script:asyncPool.ApartmentState = [System.Threading.ApartmentState]::MTA
$script:asyncPool.Open()

function Invoke-AsyncPsTask([string]$reqId, [scriptblock]$work, [string]$eventKey = '', $fallbackData = $null, [hashtable]$taskArgs = $null) {
  $ps = [powershell]::Create()
  $ps.RunspacePool = $script:asyncPool
  $workText = $work.ToString()
  $wrapperScript = {
    param($innerReqId, $innerText, $innerEventKey, $innerFallback, $innerArgs)
    if (-not $global:_btWorkerWinRtInit) {
      $global:_btWorkerWinRtInit = $true
      try {
        [void][Windows.Networking.Connectivity.NetworkInformation, Windows.Networking.Connectivity, ContentType = WindowsRuntime]
        [void][Windows.Devices.Radios.Radio, Windows.System.Devices, ContentType = WindowsRuntime]
        [void][Windows.Devices.Bluetooth.BluetoothDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime]
        [void][Windows.Devices.Bluetooth.BluetoothLEDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime]
        [void][Windows.Devices.Enumeration.DeviceInformation, Windows.Devices.Enumeration, ContentType = WindowsRuntime]
      } catch {}
      $global:_asTaskM = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
      $global:_asTaskAct = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' })[0]
      $global:_awaitCache = @{}
      function global:WorkerAwait($op, [Type]$type, [int]$timeoutMs = 1800) {
        $m = $global:_awaitCache[$type.FullName]
        if (-not $m) { $m = $global:_asTaskM.MakeGenericMethod(@($type)); $global:_awaitCache[$type.FullName] = $m }
        $t = $m.Invoke($null, @($op))
        if ($t.Wait($timeoutMs)) { return $t.Result }
        throw [System.TimeoutException]::new("winrt_timeout")
      }
      function global:WorkerAwaitAction($act, [int]$timeoutMs = 2000) {
        $t = $global:_asTaskAct.Invoke($null, @($act))
        if (-not $t.Wait($timeoutMs)) { throw [System.TimeoutException]::new("winrt_action_timeout") }
      }
      function global:BuildNetStateInWorker {
        $wifiQuick = [TwoCodeWifi.WlanApi]::GetQuickWifiState()
        $o = @{ wifi = $wifiQuick; bt = $null; wired = $false; airplaneOn = $false; internetLevel = 'None' }
        try {
          $airReg = Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\RadioManagement\SystemRadioState' -ErrorAction SilentlyContinue
          if ($null -ne $airReg.'(default)') { $o.airplaneOn = ([int]$airReg.'(default)' -eq 1) }
        } catch {}
        try {
          $allRadios = WorkerAwait ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]]) 1400
          $w = $allRadios | Where-Object { [string]$_.Kind -eq 'WiFi' } | Select-Object -First 1
          if ($w -and $o.wifi -is [System.Collections.IDictionary] -and -not $o.wifi['hasAdapter']) {
            $o.wifi['hasAdapter'] = $true
            $o.wifi['on'] = ([string]$w.State -eq 'On')
          }
          $b = $allRadios | Where-Object { [string]$_.Kind -eq 'Bluetooth' } | Select-Object -First 1
          if ($b) { $o.bt = @{ hasAdapter = $true; on = ([string]$b.State -eq 'On'); devices = @() } }
          else { $o.bt = @{ hasAdapter = $false; on = $false; devices = @() } }
          $p = [Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile()
          if ($p) {
            try { $o.internetLevel = [string]$p.GetNetworkConnectivityLevel() } catch {}
            if ($p.IsWlanConnectionProfile) { $o.wifi['hasAdapter'] = $true; $o.wifi['on'] = $true }
            else { $o.wired = $true }
          }
          if ($o.bt -and $o.bt.on) {
            $names = New-Object System.Collections.Generic.List[string]
            $seenK = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)
            foreach ($cls in @([Windows.Devices.Bluetooth.BluetoothDevice], [Windows.Devices.Bluetooth.BluetoothLEDevice])) {
              try {
                $sel = $cls::GetDeviceSelectorFromConnectionStatus([Windows.Devices.Bluetooth.BluetoothConnectionStatus]::Connected)
                $list = WorkerAwait ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($sel, @('System.Devices.Aep.DeviceAddress'))) ([Windows.Devices.Enumeration.DeviceInformationCollection]) 900
                foreach ($d in $list) {
                  $addr = ''
                  try { if ($d.Properties.ContainsKey('System.Devices.Aep.DeviceAddress')) { $addr = ([string]$d.Properties['System.Devices.Aep.DeviceAddress'] -replace '[:\-]', '').ToUpperInvariant() } } catch {}
                  $k = if ($addr) { $addr } else { [string]$d.Id }
                  if ($d.Name -and $seenK.Add($k)) { $names.Add([string]$d.Name) }
                }
              } catch {}
            }
            $o.bt.devices = @($names | Select-Object -First 6)
          }
        } catch {}
        return $o
      }
    }
    try {
      # Compile script text inside this worker runspace so global helpers resolve without cross-runspace closures
      $taskSb = [scriptblock]::Create($innerText)
      $outRes = & $taskSb $innerArgs
      $ok = $true
      $why = ''
      $data = $outRes
      if ($outRes -is [System.Collections.IDictionary]) {
        if ($outRes.Contains('ok')) { $ok = [bool]$outRes['ok'] }
        if ($outRes.Contains('why') -and $null -ne $outRes['why']) { $why = [string]$outRes['why'] }
      }
      if ($innerEventKey) {
        [TwoCode.Front]::EnqueueAsyncJson((@{ $innerEventKey = $data } | ConvertTo-Json -Compress -Depth 8))
      }
      if (-not [string]::IsNullOrWhiteSpace($innerReqId)) {
        $repObj = @{ reply = @{ reqId = $innerReqId; ok = $ok; reason = $why; data = $data } }
        [TwoCode.Front]::EnqueueAsyncJson(($repObj | ConvertTo-Json -Compress -Depth 8))
      }
    } catch {
      $errMsg = $_.Exception.Message
      if ($innerEventKey -and $null -ne $innerFallback) {
        try {
          [TwoCode.Front]::EnqueueAsyncJson((@{ $innerEventKey = $innerFallback } | ConvertTo-Json -Compress -Depth 8))
        } catch {}
      }
      if (-not [string]::IsNullOrWhiteSpace($innerReqId)) {
        try {
          $repErr = @{ reply = @{ reqId = $innerReqId; ok = $false; reason = $errMsg; data = $innerFallback } }
          [TwoCode.Front]::EnqueueAsyncJson(($repErr | ConvertTo-Json -Compress -Depth 8))
        } catch {}
      }
    }
  }
  [void]$ps.AddScript($wrapperScript).AddArgument($reqId).AddArgument($workText).AddArgument($eventKey).AddArgument($fallbackData).AddArgument($taskArgs)
  $iar = $ps.BeginInvoke()
  $null = [System.Threading.Tasks.Task]::Run([Action]{
    try { [void]$ps.EndInvoke($iar) } catch {}
    try { $ps.Dispose() } catch {}
  })
}

function NetState {
  $wifiQuick = [TwoCodeWifi.WlanApi]::GetQuickWifiState()
  $o = @{ wifi = $wifiQuick; bt = $null; wired = $false; airplaneOn = $false; internetLevel = 'None' }
  try {
    $airReg = Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\RadioManagement\SystemRadioState' -ErrorAction SilentlyContinue
    if ($null -ne $airReg.'(default)') { $o.airplaneOn = ([int]$airReg.'(default)' -eq 1) }
  }
  catch {}
  try {
    if ($netOk) {
      $b = Radio 'Bluetooth'
      if ($b) { $o.bt = @{ on = ([string]$b.State -eq 'On'); devices = @() } }
      else {
        $w = Radio 'WiFi'
        if ($w -and -not $o.wifi.hasAdapter) {
          $o.wifi.hasAdapter = $true
          $o.wifi.on = ([string]$w.State -eq 'On')
        }
      }
    }
  }
  catch {}
  try {
    if ($netOk) {
      $p = [Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile()
      if ($p) {
        try { $o.internetLevel = [string]$p.GetNetworkConnectivityLevel() } catch {}
        if ($p.IsWlanConnectionProfile) {
          $o.wifi.hasAdapter = $true
          $o.wifi.on = $true
          try {
            $ssidWinRt = [string]$p.WlanConnectionProfileDetails.GetConnectedSsid()
            if ($ssidWinRt -and -not $o.wifi.ssid) {
              $o.wifi.connected = $true
              $o.wifi.ssid = $ssidWinRt
            }
          } catch {}
          $bars = $p.GetSignalBars(); if ($null -ne $bars -and -not $o.wifi.bars) { $o.wifi.bars = [int]$bars }
        }
        else { $o.wired = $true }
      }
    }
  }
  catch {}
  if ($o.bt -and $o.bt.on) {
    $names = New-Object System.Collections.Generic.List[string]
    $seenBtKey = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($cls in @([Windows.Devices.Bluetooth.BluetoothDevice], [Windows.Devices.Bluetooth.BluetoothLEDevice])) {
      try {
        $sel = $cls::GetDeviceSelectorFromConnectionStatus([Windows.Devices.Bluetooth.BluetoothConnectionStatus]::Connected)
        $list = Await ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($sel, @('System.Devices.Aep.DeviceAddress'))) ([Windows.Devices.Enumeration.DeviceInformationCollection]) 900
        foreach ($d in $list) {
          $addr = ''
          try { if ($d.Properties.ContainsKey('System.Devices.Aep.DeviceAddress')) { $addr = ([string]$d.Properties['System.Devices.Aep.DeviceAddress'] -replace '[:\-]', '').ToUpperInvariant() } } catch {}
          $k = if ($addr) { $addr } else { [string]$d.Id }
          if ($d.Name -and $seenBtKey.Add($k)) { $names.Add([string]$d.Name) }
        }
      }
      catch {}
    }
    $o.bt.devices = @($names | Select-Object -First 6)
  }
  $o
}

function SetRadioAsync([string]$reqId, [string]$kind, [bool]$on) {
  Invoke-AsyncPsTask $reqId {
    param($a)
    $kind = [string]$a.kind; $on = [bool]$a.on
    $ok = $false; $why = ''; $accessStr = 'Unspecified'; $hardwareOff = $false
    try {
      $targetKind = if ($kind -match 'wifi') { 'WiFi' } elseif ($kind -match 'bt|bluetooth') { 'Bluetooth' } else { '' }
      if (-not $targetKind) {
        $why = "Unsupported radio kind: $kind"
      } else {
        $access = WorkerAwait ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus]) 1800
        $accessStr = [string]$access
        $allRadios = WorkerAwait ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]]) 1800
        $r = $allRadios | Where-Object { [string]$_.Kind -eq $targetKind } | Select-Object -First 1
        if (-not $r) {
          $why = if ($targetKind -eq 'WiFi') { 'No Wi-Fi radio found on this device.' } else { 'No Bluetooth radio found on this device.' }
        } elseif ($accessStr -ne 'Allowed') {
          $why = "Windows radio access denied ($accessStr)."
        } else {
          $wq = if ($targetKind -eq 'WiFi') { [TwoCodeWifi.WlanApi]::GetQuickWifiState() } else { $null }
          if ($wq -and $wq['hardwareOff'] -eq $true) {
            $hardwareOff = $true
            $why = 'Wi-Fi hardware radio switch is locked off.'
          } else {
            $state = if ($on) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }
            $res = WorkerAwait ($r.SetStateAsync($state)) ([Windows.Devices.Radios.RadioAccessStatus]) 4000
            $resStr = [string]$res
            if ($resStr -ne 'Allowed') {
              $why = "Windows rejected radio change ($resStr)."
            } else {
              for ($waitIdx = 0; $waitIdx -lt 8; $waitIdx++) {
                if ($r.State -eq $state) { break }
                Start-Sleep -Milliseconds 50
              }
              $ok = ($r.State -eq $state)
              if (-not $ok) {
                $why = "Radio state did not confirm ($($r.State))."
              }
            }
          }
        }
      }
    } catch {
      $why = $_.Exception.Message
    }
    $netPost = BuildNetStateInWorker
    [TwoCode.Front]::EnqueueAsyncJson((@{ net = $netPost } | ConvertTo-Json -Compress -Depth 8))
    @{ kind = $kind; on = $on; ok = $ok; why = $why; accessStatus = $accessStr; hardwareOff = $hardwareOff; net = $netPost }
  } 'radio' @{ kind = $kind; on = $on; ok = $false; why = 'radio_failed' } @{ kind = $kind; on = $on }
}

function StartWifiScanAsync([string]$reqId, [bool]$activeScan = $true) {
  [TwoCodeWifi.WlanApi]::ScanWifiAsyncToQueue($reqId, $activeScan)
}

function StartWifiConnectAsync([string]$reqId, [string]$rawPayload) {
  $ssid = ''; $password = ''; $auth = ''; $cipher = ''; $autoConnect = $true
  try {
    $trimmed = if ($rawPayload) { $rawPayload.Trim() } else { '' }
    if ($trimmed.StartsWith('{')) {
      $obj = $trimmed | ConvertFrom-Json
      $ssid = [string]$obj.ssid
      if ($null -ne $obj.password) { $password = [string]$obj.password }
      if ($obj.auth) { $auth = [string]$obj.auth }
      if ($obj.cipher) { $cipher = [string]$obj.cipher }
      if ($null -ne $obj.autoConnect) { $autoConnect = [bool]$obj.autoConnect }
    } else {
      $ssid = $trimmed
    }
  } catch {}
  [TwoCodeWifi.WlanApi]::ConnectWifiAsyncToQueue($reqId, $ssid, $password, $auth, $cipher, $autoConnect)
  Invoke-AsyncPsTask '' { BuildNetStateInWorker } 'net' $null
}

function StartWifiDisconnectAsync([string]$reqId) {
  [TwoCodeWifi.WlanApi]::DisconnectWifiAsyncToQueue($reqId)
  Invoke-AsyncPsTask '' { Start-Sleep -Milliseconds 220; BuildNetStateInWorker } 'net' $null
}

function StartWifiForgetAsync([string]$reqId, [string]$ssid) {
  [TwoCodeWifi.WlanApi]::ForgetWifiAsyncToQueue($reqId, $ssid)
}

function GetBatteryStatus {
  $st = New-Object TwoCode.Front+SYSTEM_POWER_STATUS
  $hasRead = $false
  try { $hasRead = [TwoCode.Front]::GetSystemPowerStatus([ref]$st) } catch {}
  if ($hasRead) {
    $hasBatt = (($st.BatteryFlag -band 128) -eq 0 -and $st.BatteryLifePercent -le 100)
    $bObj = @{
      available = $hasBatt
      percent   = if ($st.BatteryLifePercent -le 100) { [int]$st.BatteryLifePercent } else { 100 }
      charging  = ($st.ACLineStatus -eq 1)
      saver     = ($st.SystemStatusFlag -eq 1)
      lifeSec   = [int]$st.BatteryLifeTime
    }
    Say @{ battery = $bObj }
    return $bObj
  }
  else {
    $bObj = @{ available = $false; percent = 100; charging = $true }
    Say @{ battery = $bObj }
    return $bObj
  }
}

function StartBtListAsync([string]$reqId, [bool]$includeDiscoverable = $false) {
  Invoke-AsyncPsTask $reqId {
    param($a)
    $includeDiscoverable = [bool]$a.includeDiscoverable
    $access = 'Unspecified'
    try { $access = [string](WorkerAwait ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus]) 1400) } catch {}
    $allRadios = WorkerAwait ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]]) 1400
    $b = $allRadios | Where-Object { [string]$_.Kind -eq 'Bluetooth' } | Select-Object -First 1
    $hasBtAdapter = ($null -ne $b)
    $isOn = if ($b) { [string]$b.State -eq 'On' } else { $false }
    $pairedList = New-Object 'System.Collections.Generic.List[hashtable]'
    $availList = New-Object 'System.Collections.Generic.List[hashtable]'
    if ($isOn) {
      $reqProps = @('System.Devices.Aep.DeviceAddress', 'System.Devices.Aep.IsConnected', 'System.Devices.Aep.IsPaired', 'System.Devices.Aep.CanPair', 'System.Devices.Aep.Category', 'System.Devices.Aep.IsPresent', '{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2')
      $connIds = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)
      $connAddrs = New-Object System.Collections.Generic.HashSet[string]([System.StringComparer]::OrdinalIgnoreCase)
      foreach ($cls in @([Windows.Devices.Bluetooth.BluetoothDevice], [Windows.Devices.Bluetooth.BluetoothLEDevice])) {
        try {
          $cSel = $cls::GetDeviceSelectorFromConnectionStatus([Windows.Devices.Bluetooth.BluetoothConnectionStatus]::Connected)
          $cList = WorkerAwait ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($cSel, $reqProps)) ([Windows.Devices.Enumeration.DeviceInformationCollection]) 1200
          foreach ($d in $cList) {
            if ($d.Id) { [void]$connIds.Add($d.Id) }
            try {
              if ($d.Properties.ContainsKey('System.Devices.Aep.DeviceAddress')) {
                $na = ([string]$d.Properties['System.Devices.Aep.DeviceAddress'] -replace '[:\-]', '').ToUpperInvariant()
                if ($na) { [void]$connAddrs.Add($na) }
              }
            } catch {}
          }
        } catch {}
      }

      $byKey = @{}
      function ExtractBtDev($di, [bool]$isBle, [bool]$defaultPaired) {
        if (-not $di -or -not $di.Name) { return }
        $addrRaw = ''
        $isConnProp = $false
        $isPairedProp = $defaultPaired
        $canPairProp = $false
        $catRaw = ''
        $batt = $null
        try {
          $psMap = $di.Properties
          if ($psMap.ContainsKey('System.Devices.Aep.DeviceAddress') -and $null -ne $psMap['System.Devices.Aep.DeviceAddress']) {
            $addrRaw = [string]$psMap['System.Devices.Aep.DeviceAddress']
          }
          if ($psMap.ContainsKey('System.Devices.Aep.IsConnected') -and $null -ne $psMap['System.Devices.Aep.IsConnected']) {
            $isConnProp = [bool]$psMap['System.Devices.Aep.IsConnected']
          }
          if ($psMap.ContainsKey('System.Devices.Aep.IsPaired') -and $null -ne $psMap['System.Devices.Aep.IsPaired']) {
            $isPairedProp = [bool]$psMap['System.Devices.Aep.IsPaired']
          }
          if ($psMap.ContainsKey('System.Devices.Aep.CanPair') -and $null -ne $psMap['System.Devices.Aep.CanPair']) {
            $canPairProp = [bool]$psMap['System.Devices.Aep.CanPair']
          }
          if ($psMap.ContainsKey('System.Devices.Aep.Category') -and $null -ne $psMap['System.Devices.Aep.Category']) {
            $catRaw = [string]$psMap['System.Devices.Aep.Category']
          }
          if ($psMap.ContainsKey('{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2') -and $null -ne $psMap['{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2']) {
            $batt = [int]$psMap['{104EA319-6EE2-4701-BD47-8DDBF425BBE5} 2']
          }
        } catch {}
        if (-not $addrRaw -and $di.Id -match '([0-9a-fA-F]{2}(?:[:\-][0-9a-fA-F]{2}){5}|[0-9a-fA-F]{12})') {
          $addrRaw = $matches[1]
        }
        $normAddr = ($addrRaw -replace '[:\-]', '').ToUpperInvariant()
        $dedupKey = if ($normAddr) { $normAddr } else { [string]$di.Id }
        $isConn = $isConnProp -or $connIds.Contains($di.Id) -or ($normAddr -and $connAddrs.Contains($normAddr))
        $isAudio = ($catRaw -match 'Audio|Headphone|Speaker|Microphone') -or ($di.Name -match 'AirPods|Buds|Pod|Headphone|Speaker|Sony|JBL|Bose|Beats|Sennheiser|Audio|TWS|ANC|Sound|Neckband')
        $entry = @{
          id        = [string]$di.Id
          name      = [string]$di.Name
          address   = $normAddr
          connected = [bool]$isConn
          paired    = [bool]$isPairedProp
          canPair   = [bool]$canPairProp
          battery   = $batt
          category  = $catRaw
          kind      = if ($isAudio) { 'audio' } elseif ($isBle) { 'ble' } else { 'classic' }
        }
        if ($byKey.ContainsKey($dedupKey)) {
          $prev = $byKey[$dedupKey]
          # Prefer paired/connected or Classic over BLE shadow for same MAC address
          if (($entry.connected -and -not $prev.connected) -or ($entry.paired -and -not $prev.paired) -or ($entry.kind -eq 'audio' -and $prev.kind -eq 'ble')) {
            if ($null -eq $entry.battery -and $null -ne $prev.battery) { $entry.battery = $prev.battery }
            $byKey[$dedupKey] = $entry
          } elseif ($null -eq $prev.battery -and $null -ne $entry.battery) {
            $prev.battery = $entry.battery
          }
        } else {
          $byKey[$dedupKey] = $entry
        }
      }

      foreach ($cls in @([Windows.Devices.Bluetooth.BluetoothDevice], [Windows.Devices.Bluetooth.BluetoothLEDevice])) {
        try {
          $isBle = ($cls -eq [Windows.Devices.Bluetooth.BluetoothLEDevice])
          $pSel = $cls::GetDeviceSelectorFromPairingState($true)
          $pList = WorkerAwait ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($pSel, $reqProps)) ([Windows.Devices.Enumeration.DeviceInformationCollection]) 1400
          foreach ($d in $pList) { ExtractBtDev $d $isBle $true }
        } catch {}
      }

      if ($includeDiscoverable) {
        try {
          $discSnap = [System.Collections.Concurrent.ConcurrentDictionary[string, object]]::new([System.StringComparer]::OrdinalIgnoreCase)
          $watchers = New-Object System.Collections.Generic.List[object]
          foreach ($cls in @([Windows.Devices.Bluetooth.BluetoothDevice], [Windows.Devices.Bluetooth.BluetoothLEDevice])) {
            try {
              $isBle = ($cls -eq [Windows.Devices.Bluetooth.BluetoothLEDevice])
              $uSel = $cls::GetDeviceSelectorFromPairingState($false)
              $w = [Windows.Devices.Enumeration.DeviceInformation]::CreateWatcher($uSel, $reqProps)
              $w.add_Added([Windows.Foundation.TypedEventHandler[Windows.Devices.Enumeration.DeviceWatcher, Windows.Devices.Enumeration.DeviceInformation]]{
                param($sender, $args)
                if ($args -and $args.Name) { $null = $discSnap.TryAdd($args.Id, @{ di = $args; ble = $isBle }) }
              }.GetNewClosure())
              $w.Start()
              $watchers.Add($w)
            } catch {}
          }
          if ($watchers.Count -gt 0) {
            Start-Sleep -Milliseconds 1700
            foreach ($w in $watchers) { try { $w.Stop() } catch {} }
            foreach ($kv in $discSnap.GetEnumerator()) {
              ExtractBtDev $kv.Value.di ([bool]$kv.Value.ble) $false
            }
          }
        } catch {}
      }

      foreach ($v in $byKey.Values) {
        if ($v.paired) { $pairedList.Add($v) }
        else { $availList.Add($v) }
      }
    }
    $pairedSorted = @($pairedList | Sort-Object @{Expression = { if ($_.connected) { 0 } else { 1 } } }, @{Expression = { $_.name } } | Select-Object -First 20)
    $availSorted = @($availList | Sort-Object @{Expression = { $_.name } } | Select-Object -First 16)
    $allMerged = @($pairedSorted + $availSorted)
    @{
      ok = $true
      on = $isOn
      hasAdapter = $hasBtAdapter
      accessStatus = $access
      paired = @($pairedSorted)
      available = @($availSorted)
      devices = @($allMerged)
      why = $(if (-not $hasBtAdapter) { 'No Bluetooth adapter detected.' } elseif (-not $isOn) { 'Bluetooth is turned off.' } else { '' })
    }
  } 'bt_list' @{ ok = $false; on = $false; hasAdapter = $true; paired = @(); available = @(); devices = @(); why = 'bt_scan_failed' } @{ includeDiscoverable = $includeDiscoverable }
}

function StartBtToggleAsync([string]$reqId, [string]$devId, [bool]$connect) {
  Invoke-AsyncPsTask $reqId {
    param($a)
    $devId = [string]$a.devId; $connect = [bool]$a.connect
    $ok = $false; $why = ''; $verifiedConnected = $false; $unsupportedAction = $false
    try {
      $allRadios = WorkerAwait ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]]) 1200
      $b = $allRadios | Where-Object { [string]$_.Kind -eq 'Bluetooth' } | Select-Object -First 1
      if (-not $b -or [string]$b.State -ne 'On') {
        $why = 'Turn on Bluetooth before managing devices.'
      } elseif (-not $devId) {
        $why = 'missing_device_id'
      } else {
        $di = WorkerAwait ([Windows.Devices.Enumeration.DeviceInformation]::CreateFromIdAsync($devId, @('System.Devices.Aep.DeviceAddress', 'System.Devices.Aep.IsConnected'))) ([Windows.Devices.Enumeration.DeviceInformation]) 1400
        $btAddr = [uint64]0
        $addrRaw = ''
        if ($di -and $di.Properties.ContainsKey('System.Devices.Aep.DeviceAddress') -and $null -ne $di.Properties['System.Devices.Aep.DeviceAddress']) {
          $addrRaw = [string]$di.Properties['System.Devices.Aep.DeviceAddress']
        } elseif ($devId -match '([0-9a-fA-F]{2}(?:[:\-][0-9a-fA-F]{2}){5}|[0-9a-fA-F]{12})') {
          $addrRaw = $matches[1]
        }
        $hexClean = ($addrRaw -replace '[:\-]', '')
        if ($hexClean.Length -eq 12) {
          try { $btAddr = [Convert]::ToUInt64($hexClean, 16) } catch {}
        }
        $audioToggled = $false
        if ($btAddr -gt 0) {
          $audioToggled = [TwoCodeBt.BtApi]::ToggleAudioServices($btAddr, $connect)
        }
        if (-not $audioToggled -and $devId -match 'BluetoothLE') {
          try {
            $bleDev = WorkerAwait ([Windows.Devices.Bluetooth.BluetoothLEDevice]::FromIdAsync($devId)) ([Windows.Devices.Bluetooth.BluetoothLEDevice]) 1500
            if ($bleDev) {
              if ($connect) {
                $null = WorkerAwait ($bleDev.GetGattServicesAsync([Windows.Devices.Bluetooth.BluetoothCacheMode]::Uncached)) ([Windows.Devices.Bluetooth.GenericAttributeProfile.GattDeviceServicesResult]) 1800
              }
              $bleDev.Dispose()
            }
          } catch {}
        }
        Start-Sleep -Milliseconds 350
        # Always verify live connection state from Windows rather than assuming success
        $diAfter = WorkerAwait ([Windows.Devices.Enumeration.DeviceInformation]::CreateFromIdAsync($devId, @('System.Devices.Aep.IsConnected'))) ([Windows.Devices.Enumeration.DeviceInformation]) 1200
        if ($diAfter -and $diAfter.Properties.ContainsKey('System.Devices.Aep.IsConnected') -and $null -ne $diAfter.Properties['System.Devices.Aep.IsConnected']) {
          $verifiedConnected = [bool]$diAfter.Properties['System.Devices.Aep.IsConnected']
        }
        if (-not $verifiedConnected -and $btAddr -gt 0) {
          $classicConn = [TwoCodeBt.BtApi]::QueryClassicConnected($btAddr)
          if ($classicConn -eq 1) { $verifiedConnected = $true }
          elseif ($classicConn -eq 0) { $verifiedConnected = $false }
        }
        $ok = ($verifiedConnected -eq $connect)
        if (-not $ok) {
          $unsupportedAction = $true
          $why = if ($connect) {
            'Could not establish a connection via Control Center. Ensure device is awake/in range or use More Bluetooth settings.'
          } else {
            'Windows keeps this device profile managed by the system; disconnect it from More Bluetooth settings.'
          }
        }
      }
    } catch {
      $why = $_.Exception.Message
      $unsupportedAction = $true
    }
    if ($ok) {
      try {
        [TwoCode.Front]::EnqueueAsyncJson((@{ net = (BuildNetStateInWorker) } | ConvertTo-Json -Compress -Depth 8))
      } catch {}
    }
    @{ id = $devId; connected = $verifiedConnected; ok = $ok; unsupportedAction = $unsupportedAction; why = $why }
  } 'bt_toggle_dev' @{ id = $devId; connected = $false; ok = $false; unsupportedAction = $true; why = 'bt_toggle_failed' } @{ devId = $devId; connect = $connect }
}

function StartBtPairAsync([string]$reqId, [string]$devId, [bool]$unpair = $false) {
  Invoke-AsyncPsTask $reqId {
    param($a)
    $devId = [string]$a.devId; $unpair = [bool]$a.unpair
    $ok = $false; $why = ''; $pairedNow = $false; $requiresSettings = $false
    try {
      $di = WorkerAwait ([Windows.Devices.Enumeration.DeviceInformation]::CreateFromIdAsync($devId)) ([Windows.Devices.Enumeration.DeviceInformation]) 1500
      if (-not $di) {
        $why = 'Device is no longer available.'
      } elseif ($unpair) {
        $uRes = WorkerAwait ($di.Pairing.UnpairAsync()) ([Windows.Devices.Enumeration.DeviceUnpairingResult]) 3000
        $pairedNow = $false
        $ok = ([string]$uRes.Status -eq 'Paired' -or [string]$uRes.Status -eq 'Unpaired' -or [string]$uRes.Status -eq 'AlreadyUnpaired')
        if ([string]$uRes.Status -ne 'Unpaired' -and [string]$uRes.Status -ne 'AlreadyUnpaired') {
          $ok = $false
          $why = "Unpair failed ($([string]$uRes.Status))."
        }
      } else {
        $custom = $di.Pairing.Custom
        $pinRef = @{ needed = $false }
        $custom.add_PairingRequested([Windows.Foundation.TypedEventHandler[Windows.Devices.Enumeration.DeviceInformationCustomPairing, Windows.Devices.Enumeration.DevicePairingRequestedEventArgs]]{
          param($sender, $args)
          if ($args.PairingKind -eq [Windows.Devices.Enumeration.DevicePairingKinds]::ConfirmOnly) {
            $args.Accept()
          } else {
            $pinRef.needed = $true
          }
        }.GetNewClosure())
        $pRes = WorkerAwait ($custom.PairAsync([Windows.Devices.Enumeration.DevicePairingKinds]::ConfirmOnly)) ([Windows.Devices.Enumeration.DevicePairingResult]) 4500
        $stStr = [string]$pRes.Status
        $ok = ($stStr -eq 'Paired' -or $stStr -eq 'AlreadyPaired')
        $pairedNow = $ok
        if (-not $ok) {
          if ($pinRef.needed -or $stStr -match 'Required|Authentication|AccessDenied|ProtectionLevel') {
            $requiresSettings = $true
            $why = 'PIN or interactive consent is required to pair this device. Use More Bluetooth settings.'
          } else {
            $why = "Pairing failed ($stStr)."
          }
        }
      }
    } catch {
      $why = $_.Exception.Message
    }
    @{ id = $devId; ok = $ok; paired = $pairedNow; unpair = $unpair; pairingRequiresSettings = $requiresSettings; why = $why }
  } 'bt_pair' @{ id = $devId; ok = $false; paired = $false; why = 'bt_pair_failed' } @{ devId = $devId; unpair = $unpair }
}

function GetBrightnessInfo {
  try {
    $inst = Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightness -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($inst -and $null -ne $inst.CurrentBrightness) {
      return @{ supported = $true; level = [int]$inst.CurrentBrightness }
    }
  }
  catch {}
  return @{ supported = $false; level = 100 }
}

$script:cachedBrightnessMethodsInst = $null
function SetBrightness($val) {
  try {
    $b = [Math]::Max(0, [Math]::Min(100, [int]$val))
    if ($null -eq $script:cachedBrightnessMethodsInst) {
      $script:cachedBrightnessMethodsInst = Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightnessMethods -ErrorAction SilentlyContinue | Select-Object -First 1
    }
    if ($script:cachedBrightnessMethodsInst) {
      try {
        [void](Invoke-CimMethod -InputObject $script:cachedBrightnessMethodsInst -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]$b })
        return @{ supported = $true; level = $b }
      } catch {
        $script:cachedBrightnessMethodsInst = Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightnessMethods -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($script:cachedBrightnessMethodsInst) {
          [void](Invoke-CimMethod -InputObject $script:cachedBrightnessMethodsInst -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]$b })
          return @{ supported = $true; level = $b }
        }
      }
    }
  }
  catch { $script:cachedBrightnessMethodsInst = $null }
  return @{ supported = $false; level = 100 }
}

$reader = New-Object System.IO.StreamReader([Console]::OpenStandardInput())
$pending = $reader.ReadLineAsync()
$last = ''; $lastArt = ''; $nextLook = [DateTime]::UtcNow.AddMilliseconds(650); $lastPos = 0; $lastAt = [DateTime]::UtcNow; $lastPlaying = $false; $notifAt = [DateTime]::UtcNow.AddSeconds(4)
$fullAt = [DateTime]::UtcNow.AddMilliseconds(450)
$frontAt = [DateTime]::UtcNow.AddMilliseconds(550)
$volAt = [DateTime]::UtcNow.AddMilliseconds(800)
$backdropAt = [DateTime]::UtcNow.AddMilliseconds(1050)
$gcAt = [DateTime]::UtcNow.AddSeconds(15)
function FlushRawMouseClicks {
  $rawClicks = [TwoCode.Front]::ConsumeRawMouseClicks()
  foreach ($rcEvt in $rawClicks) {
    Say @{
      raw_mouse_down = @{
        x            = [int]$rcEvt.X
        y            = [int]$rcEvt.Y
        button       = [string]$rcEvt.Button
        tsMs         = [int64]$rcEvt.TsMs
        hitHwnd      = [string]$rcEvt.HitHwnd
        hitPid       = [uint32]$rcEvt.HitPid
        ownedByNotch = [bool]$rcEvt.OwnedByNotch
        epoch        = [int]$rcEvt.Epoch
      }
    }
  }
}
try {
  $transReg = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' -Name 'EnableTransparency' -ErrorAction SilentlyContinue
  $transEnabled = if ($null -ne $transReg -and $null -ne $transReg.EnableTransparency) { ([int]$transReg.EnableTransparency -ne 0) } else { $true }
  Say @{ os_transparency = $transEnabled }
}
catch { Say @{ os_transparency = $true } }
try { [TwoCode.Front]::StartEventPump() } catch {}
$script:lastWinEventPush = [DateTime]::MinValue
$script:initScanDone = $false
Say @{ helper_ready = $true; inputDiag = ([TwoCode.Front]::GetInputStructDiag()) }
# Notifications are strictly queried on-demand via notifs_get (zero startup lag or DB locks)
function FlushAsyncLines {
  $lines = [TwoCode.Front]::DrainAsyncJson()
  if ($null -ne $lines -and $lines.Length -gt 0) {
    foreach ($ln in $lines) {
      [Console]::Out.WriteLine($ln)
    }
    [Console]::Out.Flush()
  }
}
while ($true) {
  FlushAsyncLines
  FlushRawMouseClicks
  if ($pending.IsCompleted) {
    $cmd = $pending.Result
    if ($null -eq $cmd) {
      try { [TwoCodeWifi.WlanApi]::StopWlanWatcher() } catch {}
      try { $script:asyncPool.Close() } catch {}
      try { [TwoCode.Front]::ShutdownRestoreOnce($true) } catch {}
      break
    } # TwoCode is gone
    $trimmedCmd = $cmd.Trim()
    $script:curReqId = ''
    if ($trimmedCmd -match '^r\s+([^\s]+)\s+(.+)$') {
      $script:curReqId = $matches[1]
      $trimmedCmd = $matches[2].Trim()
    }
    $parts = $trimmedCmd.Split(' ')
    if ($parts[0] -eq 'quit') {
      try { [TwoCodeWifi.WlanApi]::StopWlanWatcher() } catch {}
      try { $script:asyncPool.Close() } catch {}
      try { [TwoCode.Front]::ShutdownRestoreOnce($false) } catch {}
      break
    }
    if ($parts[0] -eq 'endpoints') {
      try {
        $epInfo = GetAudioEndpoints
        $script:lastDefEndpoint = $epInfo.defaultId
        Say @{ audioDevices = $epInfo }
        Reply $script:curReqId $true $epInfo ''
      } catch {
        [Console]::Error.WriteLine("[MeNotch PS] endpoints failed: $($_.Exception.Message)")
        Reply $script:curReqId $false $null $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'notifs_get') {
      $nr = GetActiveNotifs
      Reply $script:curReqId ([bool]$nr.ok) @{ count = $nr.count } ([string]$nr.reason)
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'notifs_clear') {
      ClearAllNotifs
      Reply $script:curReqId $true @{ cleared = $true } ''
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'notifs_remove' -and $parts.Count -ge 2) {
      RemoveNotif $parts[1]
      Reply $script:curReqId $true @{ id = $parts[1] } ''
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'set_endpoint' -and $parts.Count -ge 2) {
      $epRc = -1
      try {
        $epRc = [TwoCodeVolume.Audio]::SetDefaultEndpoint($parts[1])
        SendEndpoints
      } catch {
        [Console]::Error.WriteLine("[MeNotch PS] set_endpoint failed: $($_.Exception.Message)")
      }
      Reply $script:curReqId ($epRc -eq 0) @{ id = $parts[1] } $(if ($epRc -eq 0) { '' } else { 'set_default_endpoint_failed' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'dev_vol' -and $parts.Count -ge 4) {
      $flow = if ($parts[1] -eq 'capture') { 1 } else { 0 }
      $devId = $parts[2]
      $pct = [int]$parts[3]
      $dvRc = -1
      try { $dvRc = [TwoCodeVolume.Audio]::SetDeviceVolume($devId, $flow, $pct) } catch {}
      $volAt = [DateTime]::MinValue
      Reply $script:curReqId ($dvRc -eq 0) @{ id = $devId; volume = $pct } $(if ($dvRc -eq 0) { '' } else { 'set_dev_vol_failed' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'dev_mute' -and $parts.Count -ge 4) {
      $flow = if ($parts[1] -eq 'capture') { 1 } else { 0 }
      $devId = $parts[2]
      $mOn = ($parts[3] -eq '1')
      $dmRc = -1
      try { $dmRc = [TwoCodeVolume.Audio]::SetDeviceMute($devId, $flow, $mOn) } catch {}
      $volAt = [DateTime]::MinValue
      Reply $script:curReqId ($dmRc -eq 0) @{ id = $devId; muted = $mOn } $(if ($dmRc -eq 0) { '' } else { 'set_dev_mute_failed' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'vol') {
      $vOk = $false; $vWhy = ''
      try { [TwoCodeVolume.Audio]::Set([int]$parts[1]); $vOk = $true } catch { $vWhy = $_.Exception.Message }
      $volAt = [DateTime]::MinValue
      Reply $script:curReqId $vOk @{ level = [int]$parts[1] } $vWhy
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'guard') { $lastFront = ''; $pending = $reader.ReadLineAsync(); continue }
    if ($parts[0] -eq 'min') { try { [void][TwoCode.Front]::ShowWindow([IntPtr][int64]$parts[1], 6) } catch {}; $pending = $reader.ReadLineAsync(); continue }
    if ($parts[0] -eq 'say' -and $parts.Count -ge 4) { SayAloud $parts[1] $parts[2] $parts[3]; $pending = $reader.ReadLineAsync(); continue }
    if ($parts[0] -eq 'listen') { VoiceTyping; $pending = $reader.ReadLineAsync(); continue }
    if ($parts[0] -eq 'net') {
      $localNetReq = $script:curReqId
      Invoke-AsyncPsTask $localNetReq { BuildNetStateInWorker } 'net' @{ none = $true }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'radio' -and $parts.Count -ge 3) {
      SetRadioAsync $script:curReqId $parts[1] ($parts[2] -eq '1')
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'wifi_scan') {
      $wantActive = ($parts.Count -lt 2 -or $parts[1] -ne '0')
      StartWifiScanAsync $script:curReqId $wantActive
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'wifi_connect' -and $parts.Count -ge 2) {
      $payload = ''
      try { $payload = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1])) } catch {}
      StartWifiConnectAsync $script:curReqId $payload
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'battery_get') {
      try {
        $batRes = GetBatteryStatus
        Reply $script:curReqId $true $batRes ''
      } catch {
        [Console]::Error.WriteLine("[MeNotch PS] battery_get failed: $($_.Exception.Message)")
        Reply $script:curReqId $false @{ available = $false; percent = 100; charging = $true } $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'task_view') {
      $tvWhy = ''
      $tvOk = [TwoCode.Front]::SendWinChord([byte[]]@(0x5B, 0x09), [ref]$tvWhy)
      Reply $script:curReqId $tvOk @{ target = 'task-view' } $tvWhy
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'run_dialog') {
      $rdOk = $false; $rdWhy = ''
      try {
        $sh = New-Object -ComObject Shell.Application
        $sh.FileRun()
        $rdOk = $true
      } catch {
        $rdWhy = $_.Exception.Message
        [Console]::Error.WriteLine("[MeNotch PS] run_dialog failed: $rdWhy")
      }
      Reply $script:curReqId $rdOk @{ target = 'run-dialog' } $rdWhy
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'wifi_disconnect') {
      StartWifiDisconnectAsync $script:curReqId
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'wifi_forget' -and $parts.Count -ge 2) {
      $fSsid = ''
      try { $fSsid = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1])) } catch {}
      StartWifiForgetAsync $script:curReqId $fSsid
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'bt_list') {
      $incDisc = ($parts.Count -lt 2 -or $parts[1] -ne '0')
      StartBtListAsync $script:curReqId $incDisc
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'bt_toggle_dev' -and $parts.Count -ge 3) {
      $devId = ''
      try { $devId = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1])) } catch {}
      StartBtToggleAsync $script:curReqId $devId ($parts[2] -eq '1')
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'bt_pair' -and $parts.Count -ge 2) {
      $devId = ''
      try { $devId = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1])) } catch {}
      $isUnpair = ($parts.Count -ge 3 -and $parts[2] -eq '1')
      StartBtPairAsync $script:curReqId $devId $isUnpair
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'bright') {
      if ($parts.Count -ge 2) {
        $b = SetBrightness $parts[1]
        Say @{ brightnessInfo = $b }
        Reply $script:curReqId ([bool]$b.supported) $b $(if ($b.supported) { '' } else { 'brightness_unsupported' })
      }
      else {
        $b = GetBrightnessInfo
        Say @{ brightnessInfo = $b }
        Reply $script:curReqId $true $b ''
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'hotspot_get') {
      $localHsReq = $script:curReqId
      Invoke-AsyncPsTask $localHsReq {
        $res = @{ available = $false; on = $false; clients = 0; why = '' }
        try {
          [void][Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager, Windows.Networking.NetworkOperators, ContentType = WindowsRuntime]
          [void][Windows.Networking.NetworkOperators.NetworkOperatorTetheringOperationResult, Windows.Networking.NetworkOperators, ContentType = WindowsRuntime]
          $prof = [Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile()
          if (-not $prof) {
            $res.why = 'no_internet_profile'
            return $res
          }
          $cap = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::GetTetheringCapabilityFromConnectionProfile($prof)
          $mgr = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile($prof)
          if ($mgr) {
            $st = [string]$mgr.TetheringOperationalState
            $res.available = ([string]$cap -eq 'Enabled' -or $st -eq 'On' -or $st -eq 'Off')
            $res.on = ($st -eq 'On')
            $res.clients = [int]$mgr.ClientCount
            if (-not $res.available) { $res.why = [string]$cap }
          }
        } catch { $res.why = 'unsupported' }
        return $res
      } 'hotspot' @{ available = $false; on = $false }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'hotspot_set' -and $parts.Count -ge 2) {
      $localHssReq = $script:curReqId
      $wantHsOn = ($parts[1] -eq '1')
      Invoke-AsyncPsTask $localHssReq {
        param($a)
        $turnOn = [bool]$a.turnOn
        $res = @{ ok = $false; available = $false; on = $false; fallbackSettings = $false; why = '' }
        try {
          [void][Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager, Windows.Networking.NetworkOperators, ContentType = WindowsRuntime]
          [void][Windows.Networking.NetworkOperators.NetworkOperatorTetheringOperationResult, Windows.Networking.NetworkOperators, ContentType = WindowsRuntime]
          $prof = [Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile()
          if (-not $prof) {
            $res.why = 'No active internet connection to share.'
            return $res
          }
          $cap = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::GetTetheringCapabilityFromConnectionProfile($prof)
          $mgr = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile($prof)
          if (-not $mgr -or ([string]$cap -ne 'Enabled' -and [string]$mgr.TetheringOperationalState -notin @('On', 'Off'))) {
            $res.why = "Mobile hotspot unavailable ($cap)."
            return $res
          }
          $res.available = $true
          $op = if ($turnOn) { $mgr.StartTetheringAsync() } else { $mgr.StopTetheringAsync() }
          $opRes = WorkerAwait $op ([Windows.Networking.NetworkOperators.NetworkOperatorTetheringOperationResult]) 4500
          $res.on = ([string]$mgr.TetheringOperationalState -eq 'On')
          if ($opRes -and [string]$opRes.Status -eq 'Success') {
            $res.ok = $true
          } else {
            $res.why = if ($opRes) { "Hotspot change rejected ($($opRes.Status))." } else { 'Hotspot request timed out.' }
          }
        } catch {
          $res.why = $_.Exception.Message
        }
        return $res
      } 'hotspot_set' @{ ok = $false; why = 'hotspot_failed' } @{ turnOn = $wantHsOn }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'vpn_list') {
      $localVpnReq = $script:curReqId
      Invoke-AsyncPsTask $localVpnReq {
        $items = @()
        try {
          $vpns = Get-VpnConnection -ErrorAction SilentlyContinue
          foreach ($v in $vpns) {
            if (-not $v.Name) { continue }
            $st = [string]$v.ConnectionStatus
            $items += @{
              name      = [string]$v.Name
              connected = ($st -eq 'Connected')
              status    = $st
              server    = [string]$v.ServerAddress
            }
          }
        } catch {}
        return @{ connections = @($items) }
      } 'vpn_list' @{ connections = @() }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'vpn_toggle' -and $parts.Count -ge 3) {
      $vName = ''
      try { $vName = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1])) } catch {}
      $localVpntReq = $script:curReqId
      $wantVpnConn = ($parts[2] -eq '1')
      Invoke-AsyncPsTask $localVpntReq {
        param($a)
        $name = [string]$a.name
        $connect = [bool]$a.connect
        $ok = $false; $why = ''
        try {
          if ($name) {
            if ($connect) {
              $out = rasdial "$name" 2>&1
              $ok = ($LASTEXITCODE -eq 0)
              if (-not $ok) { $why = ($out | Out-String).Trim() }
            } else {
              $out = rasdial "$name" /disconnect 2>&1
              $ok = ($LASTEXITCODE -eq 0)
              if (-not $ok) { $why = ($out | Out-String).Trim() }
            }
          }
        } catch { $why = $_.Exception.Message }
        $items = @()
        try {
          $vpns = Get-VpnConnection -ErrorAction SilentlyContinue
          foreach ($v in $vpns) {
            if (-not $v.Name) { continue }
            $st = [string]$v.ConnectionStatus
            $items += @{ name = [string]$v.Name; connected = ($st -eq 'Connected'); status = $st; server = [string]$v.ServerAddress }
          }
        } catch {}
        return @{ ok = $ok; name = $name; connected = ($connect -and $ok); why = $why; connections = @($items) }
      } 'vpn_toggle' @{ ok = $false; name = $vName; why = 'vpn_failed'; connections = @() } @{ name = $vName; connect = $wantVpnConn }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'win_chord' -and $parts.Count -ge 2) {
      $wcWhy = ''
      $wcOk = $false
      try {
        $vk = [byte]([int]$parts[1])
        $wcOk = [TwoCode.Front]::SendWinChord([byte[]]@(0x5B, $vk), [ref]$wcWhy)
      }
      catch { $wcWhy = $_.Exception.Message }
      Reply $script:curReqId $wcOk @{ vk = $parts[1] } $wcWhy
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'search_index' -and $parts.Count -ge 2) {
      $b64Arg = if ($parts.Count -ge 3) { $parts[2] } else { $parts[1] }
      $localSearchReqId = $script:curReqId
      $qRaw = ""
      try { $qRaw = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b64Arg)) } catch {}
      $safeQ = ($qRaw -replace "[^\p{L}\p{N}\s\.\-_]", " ").Trim()
      if ($safeQ.Length -lt 2) {
        Reply $localSearchReqId $true @{ items = @() } ''
      } else {
        Invoke-AsyncPsTask $localSearchReqId {
          param($a)
          $safeQ = [string]$a.safeQ
          $items = New-Object 'System.Collections.Generic.List[object]'
          try {
            $conn = New-Object System.Data.OleDb.OleDbConnection("Provider=Search.CollatorDSO;Extended Properties='Application=Windows';")
            $conn.Open()
            try {
              $cmd = $conn.CreateCommand()
              $cmd.CommandTimeout = 2
              $esc = $safeQ -replace "'", "''"
              $cmd.CommandText = "SELECT TOP 48 System.ItemName, System.ItemPathDisplay, System.Kind FROM SystemIndex WHERE System.ItemName LIKE '%$esc%' AND System.ItemPathDisplay NOT LIKE '%\node_modules\%' AND System.ItemPathDisplay NOT LIKE '%\.git\%' ORDER BY System.DateModified DESC"
              $rdr = $cmd.ExecuteReader()
              while ($rdr.Read()) {
                $name = if ($rdr.IsDBNull(0)) { "" } else { [string]$rdr.GetValue(0) }
                $p = if ($rdr.IsDBNull(1)) { "" } else { [string]$rdr.GetValue(1) }
                $kRaw = if ($rdr.IsDBNull(2)) { $null } else { $rdr.GetValue(2) }
                $kind = if ($kRaw -is [Array]) { ($kRaw -join ',') } elseif ($null -eq $kRaw) { "" } else { [string]$kRaw }
                if (-not $p -or -not $name) { continue }
                if ($p.StartsWith("\\{") -or $p -match '\\(WinSxS|Package Cache|\.git|node_modules)\\' -or $p -match '\\AppData\\Local\\(Temp|Packages)\\') { continue }
                if ($name -match '^\{[0-9a-fA-F\-]{8,}\}$') { continue }
                $items.Add(@{ name = $name; path = $p; kind = $kind })
                if ($items.Count -ge 12) { break }
              }
            } finally { try { $conn.Close(); $conn.Dispose() } catch {} }
          } catch {}
          @{ items = $items.ToArray() }
        } '' @{ items = @() } @{ safeQ = $safeQ }
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'get_start_apps') {
      $appItems = @()
      $seenAppIds = @{}
      $seenNameMap = @{}
      try {
        $sh = New-Object -ComObject Shell.Application
        $folder = $sh.NameSpace("shell:AppsFolder")
        if ($folder) {
          foreach ($it in $folder.Items()) {
            $nm = [string]$it.Name
            $aid = [string]$it.Path
            if (-not $nm -or -not $aid) { continue }
            $nmTrim = $nm.Trim()
            if (-not $nmTrim -or $nmTrim -match '^(ms-resource:|@\{)' -or $nmTrim -match '^\{[0-9a-fA-F\-]{8,}\}$') { continue }
            $idKey = $aid.ToLowerInvariant()
            if ($seenAppIds.ContainsKey($idKey)) { continue }
            $seenAppIds[$idKey] = $true
            $seenNameMap[$nmTrim.ToLowerInvariant()] = $true
            $appItems += @{ name = $nmTrim; appId = $aid }
          }
        }
      } catch {}
      try {
        if (Get-Command Get-StartApps -ErrorAction SilentlyContinue) {
          foreach ($sa in (Get-StartApps)) {
            $nm = [string]$sa.Name
            $aid = [string]$sa.AppID
            if (-not $nm -or -not $aid) { continue }
            $nmTrim = $nm.Trim()
            if (-not $nmTrim) { continue }
            if ($nmTrim -match '^(ms-resource:|@\{)' -or $nmTrim -match '^\{[0-9a-fA-F\-]{8,}\}$' -or $nmTrim -match 'uninstall') { continue }
            $idKey = $aid.ToLowerInvariant()
            if ($seenAppIds.ContainsKey($idKey)) { continue }
            $seenAppIds[$idKey] = $true
            $appItems += @{ name = $nmTrim; appId = $aid }
          }
        }
      } catch {}
      Reply $script:curReqId ($appItems.Count -gt 0) @{ items = $appItems } $(if ($appItems.Count -gt 0) { '' } else { 'start_apps_empty' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'mute') { try { [TwoCodeVolume.Audio]::Mute($parts[1] -eq '1') } catch {}; $volAt = [DateTime]::MinValue; Reply $script:curReqId $true @{ muted = ($parts[1] -eq '1') } ''; $pending = $reader.ReadLineAsync(); continue }
    if ($parts[0] -eq 'start_menu') {
      $smRes = [TwoCode.Front]::OpenStartMenu()
      $smOk = $smRes.StartsWith('ok|')
      $smWhy = if ($smRes.Length -gt 4 -and -not $smOk) { $smRes.Substring(4) } elseif ($smOk -and $smRes.Length -gt 3) { $smRes.Substring(3) } else { '' }
      Reply $script:curReqId $smOk @{ target = 'start-menu'; via = $smWhy } $(if ($smOk) { '' } else { $smWhy })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'action_center') {
      $acWhy = ''
      $acOk = [TwoCode.Front]::SendWinChord([byte[]]@(0x5B, 0x41), [ref]$acWhy)
      Reply $script:curReqId $acOk @{ target = 'action-center' } $acWhy
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'align_menu' -and $parts.Count -eq 6) {
      try { [TwoCode.Front]::AlignMenu([long]$parts[1], [int]$parts[2], [int]$parts[3], [int]$parts[4], [int]$parts[5]) }
      catch { [Console]::Error.WriteLine($_.Exception.Message) }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'taskbar_hide') {
      try {
        $incSec = $true
        if ($parts.Count -ge 2 -and $parts[1] -eq '0') { $incSec = $false }
        $releaseEdge = $false
        if ($parts.Count -ge 3 -and $parts[2] -eq '1') { $releaseEdge = $true }
        $state = [TwoCode.Front]::HideNativeTaskbarsWithEdge($incSec, $releaseEdge)
        $total = [int]$state[0]
        $visibleCount = [int]$state[1]
        $primaryTotal = [int]$state[2]
        $primaryVisible = [int]$state[3]
        $secondaryTotal = [int]$state[4]
        $secondaryVisible = [int]$state[5]
        $hOk = ($total -gt 0 -and $primaryTotal -gt 0 -and $primaryVisible -eq 0)
        $partial = ($hOk -and $secondaryVisible -gt 0)
        $tvData = @{ ok = $hOk; visible = ($visibleCount -gt 0); total = $total; visibleCount = $visibleCount; primaryTotal = $primaryTotal; primaryVisible = ($primaryVisible -gt 0); secondaryTotal = $secondaryTotal; secondaryVisible = $secondaryVisible; partial = $partial; releaseEdge = $releaseEdge; reason = $(if (-not $hOk -and $total -eq 0) { 'no_native_taskbar_found' } elseif (-not $hOk) { 'primary_taskbar_remained_visible' } elseif ($partial) { 'secondary_taskbar_remained_visible' } else { '' }) }
        Say @{ taskbar_visibility = $tvData }
        Reply $script:curReqId $hOk $tvData $tvData.reason
      }
      catch {
        [Console]::Error.WriteLine("[MeNotch PS] taskbar_hide failed: $($_.Exception.Message)")
        [TwoCode.Front]::SetNativeTaskbarSuppressionWithEdge($false, $false, $false)
        $tvErr = @{ ok = $false; visible = $true; reason = 'hide-failed' }
        Say @{ taskbar_visibility = $tvErr }
        Reply $script:curReqId $false $tvErr $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'native_cooldown' -and $parts.Count -ge 2) {
      [int64]$cdMs = 0
      if ([int64]::TryParse($parts[1], [ref]$cdMs) -and $cdMs -gt 0) {
        [TwoCode.Front]::ExtendNativeShownCooldown($cdMs)
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'taskbar_visibility_get') {
      try {
        $incSec = $true
        if ($parts.Count -ge 2 -and $parts[1] -eq '0') { $incSec = $false }
        $state = [TwoCode.Front]::GetNativeTaskbarVisibilityDetailed($incSec)
        $shellOpen = [TwoCode.Front]::IsShellOverlayOpen()
        $total = [int]$state[0]
        $visibleCount = [int]$state[1]
        $primaryTotal = [int]$state[2]
        $primaryVisible = [int]$state[3]
        $secondaryTotal = [int]$state[4]
        $secondaryVisible = [int]$state[5]
        Reply $script:curReqId ($total -gt 0) @{ ok = ($total -gt 0); total = $total; visibleCount = $visibleCount; visible = ($visibleCount -gt 0); primaryTotal = $primaryTotal; primaryVisible = ($primaryVisible -gt 0); secondaryTotal = $secondaryTotal; secondaryVisible = $secondaryVisible; partial = (($primaryVisible -eq 0) -and ($secondaryVisible -gt 0)); shellOverlayOpen = $shellOpen } $(if ($total -gt 0) { '' } else { 'no_native_taskbar_found' })
      }
      catch {
        Reply $script:curReqId $false @{ total = 0; visibleCount = 0; visible = $true } $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'taskbar_show') {
      try {
        [TwoCode.Front]::SetNativeTaskbarSuppressionWithEdge($false, $false, $false)
        Start-Sleep -Milliseconds 250
        $state = [TwoCode.Front]::GetNativeTaskbarVisibility($true)
        $total = [int]$state[0]
        $visibleCount = [int]$state[1]
        $sOk = ($total -gt 0 -and $visibleCount -eq $total)
        $tvData = @{ ok = $sOk; visible = $true; total = $total; visibleCount = $visibleCount; reason = $(if ($sOk) { '' } else { 'show-unconfirmed' }) }
        Say @{ taskbar_visibility = $tvData }
        Reply $script:curReqId $sOk $tvData $tvData.reason
      }
      catch {
        [Console]::Error.WriteLine("[MeNotch PS] taskbar_show failed: $($_.Exception.Message)")
        $tvErr = @{ ok = $false; visible = $true; reason = 'show-failed' }
        Say @{ taskbar_visibility = $tvErr }
        Reply $script:curReqId $false $tvErr $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'taskbar_autohide' -and $parts.Count -ge 2) {
      $ahOk = $false; $ahWhy = ''
      $ah = ($parts[1] -eq '1')
      try {
        if ($ah) {
          [TwoCode.Front]::SetNativeTaskbarSuppressionWithEdge($false, $false, $false)
          [TwoCode.Front]::SetAllTaskbarsAutoHide($true)
        } else {
          $origAh = [TwoCode.Front]::GetOriginalAutoHideState()
          [TwoCode.Front]::SetAllTaskbarsAutoHide($origAh)
        }
        $ahOk = $true
      }
      catch {
        $ahWhy = $_.Exception.Message
        [Console]::Error.WriteLine("[MeNotch PS] taskbar_autohide failed: $ahWhy")
      }
      Reply $script:curReqId $ahOk @{ autoHide = $ah } $ahWhy
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'appbar_sync' -and $parts.Count -ge 2) {
      try {
        $rawAbJson = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1]))
        $specsParsed = $rawAbJson | ConvertFrom-Json
        $specList = New-Object 'System.Collections.Generic.List[TwoCode.Front+AppBarSpec]'
        foreach ($sp in @($specsParsed)) {
          if ($null -eq $sp) { continue }
          $obj = New-Object TwoCode.Front+AppBarSpec
          $obj.Device = if ($sp.device) { [string]$sp.device } else { '' }
          $obj.Left = [int]$sp.left
          $obj.Top = [int]$sp.top
          $obj.Right = [int]$sp.right
          $obj.Bottom = [int]$sp.bottom
          $obj.Edge = if ($sp.edge -eq 1) { [uint32]1 } else { [uint32]3 }
          $obj.BarHwnd = if ($sp.hwnd) { [long]$sp.hwnd } else { [long]0 }
          $specList.Add($obj)
        }
        $abResArr = [TwoCode.Front]::SyncAppBars($specList.ToArray())
        $monOut = @()
        $allConfirmed = ($specList.Count -gt 0)
        foreach ($ar in @($abResArr)) {
          if (-not $ar.ReservedConfirmed) { $allConfirmed = $false }
          $monOut += @{
            device            = [string]$ar.Device
            monitor           = @([int]$ar.MonL, [int]$ar.MonT, [int]$ar.MonR, [int]$ar.MonB)
            requestedWork     = @([int]$ar.ReqL, [int]$ar.ReqT, [int]$ar.ReqR, [int]$ar.ReqB)
            actualWork        = @([int]$ar.ActL, [int]$ar.ActT, [int]$ar.ActR, [int]$ar.ActB)
            reservedConfirmed = [bool]$ar.ReservedConfirmed
            appBarHwnd        = [string]$ar.Hwnd
            reason            = [string]$ar.Reason
          }
        }
        if ($monOut.Count -ne $specList.Count) { $allConfirmed = $false }
        Reply $script:curReqId $allConfirmed @{ monitors = @($monOut) } $(if ($allConfirmed) { '' } else { 'appbar_partial_or_unconfirmed' })
      }
      catch {
        [Console]::Error.WriteLine("[MeNotch PS] appbar_sync failed: $($_.Exception.Message)")
        Reply $script:curReqId $false @{ monitors = @() } $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'appbar_clear') {
      try {
        $rmCnt = [TwoCode.Front]::ClearAppBars()
        Reply $script:curReqId $true @{ removed = $rmCnt } ''
      }
      catch {
        [Console]::Error.WriteLine("[MeNotch PS] appbar_clear failed: $($_.Exception.Message)")
        Reply $script:curReqId $false @{ removed = 0 } $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'workarea_restore') {
      try {
        $rmCnt = [TwoCode.Front]::ClearAppBars()
        Reply $script:curReqId $true @{ removed = $rmCnt } ''
      }
      catch {
        [Console]::Error.WriteLine("[MeNotch PS] workarea_restore failed: $($_.Exception.Message)")
        Reply $script:curReqId $false $null $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'prune_resources') {
      try {
        [TwoCode.Front]::ClearIconCache()
      } catch {}
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'recycle_bin_query') {
      try {
        [long]$cnt = 0; [long]$bytes = 0; [int]$hr = 0
        $ok = [TwoCode.Front]::QueryRecycleBin([ref]$cnt, [ref]$bytes, [ref]$hr)
        Reply $script:curReqId $ok @{ itemCount = $cnt; totalBytes = $bytes; empty = ($cnt -le 0); hr = $hr } $(if ($ok) { '' } else { "shqueryrecyclebin_hr_$hr" })
      } catch {
        Reply $script:curReqId $false @{ itemCount = 0; totalBytes = 0; empty = $true } $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'recycle_bin_empty') {
      try {
        [long]$cntBefore = 0; [long]$bytesBefore = 0; [int]$hrQ = 0
        [void][TwoCode.Front]::QueryRecycleBin([ref]$cntBefore, [ref]$bytesBefore, [ref]$hrQ)
        if ($cntBefore -le 0) {
          Reply $script:curReqId $true @{ itemCount = 0; totalBytes = 0; empty = $true; alreadyEmpty = $true } ''
        } else {
          $hrE = [TwoCode.Front]::EmptyRecycleBin($true)
          [long]$cntAfter = 0; [long]$bytesAfter = 0; [int]$hrQ2 = 0
          [void][TwoCode.Front]::QueryRecycleBin([ref]$cntAfter, [ref]$bytesAfter, [ref]$hrQ2)
          $ok = ($hrE -eq 0 -or $cntAfter -eq 0)
          Reply $script:curReqId $ok @{ itemCount = $cntAfter; totalBytes = $bytesAfter; empty = ($cntAfter -le 0); hr = $hrE } $(if ($ok) { '' } else { "shemptyrecyclebin_hr_$hrE" })
        }
      } catch {
        Reply $script:curReqId $false @{ itemCount = 0; totalBytes = 0; empty = $true } $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'idle_pause' -and $parts.Count -ge 2) {
      $script:idlePaused = ($parts[1] -eq '1')
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'workarea_baseline_get') {
      try {
        [TwoCode.Front]::StoreOriginalWorkArea()
        $origAh = [TwoCode.Front]::GetOriginalAutoHideState()
        $mons = @()
        foreach ($m in [TwoCode.Front]::originalMonitorInfos) {
          $mons += @{
            device = $m.Device
            mon    = @($m.Monitor.L, $m.Monitor.T, $m.Monitor.R, $m.Monitor.B)
            work   = @($m.Work.L, $m.Work.T, $m.Work.R, $m.Work.B)
          }
        }
        $wbData = @{ wasAutoHide = $origAh; monitors = $mons }
        Say @{ workarea_baseline = $wbData }
        Reply $script:curReqId ($mons.Count -gt 0) $wbData $(if ($mons.Count -gt 0) { '' } else { 'no_monitors_found' })
      }
      catch {
        [Console]::Error.WriteLine("[MeNotch PS] workarea_baseline_get failed: $($_.Exception.Message)")
        Reply $script:curReqId $false $null $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'appbar_register' -and $parts.Count -ge 7) {
      $abOk = $false
      try {
        $abOk = [TwoCode.Front]::RegisterAppBar([IntPtr][int64]$parts[1], [int]$parts[2], [int]$parts[3], [int]$parts[4], [int]$parts[5], [uint32]$parts[6])
      }
      catch {
        [Console]::Error.WriteLine("[MeNotch PS] appbar_register failed: $($_.Exception.Message)")
      }
      Reply $script:curReqId $abOk $null $(if ($abOk) { '' } else { 'appbar_register_failed' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'appbar_unregister' -and $parts.Count -ge 2) {
      $auOk = $false
      try {
        $auOk = [TwoCode.Front]::UnregisterAppBar([IntPtr][int64]$parts[1])
      }
      catch {
        [Console]::Error.WriteLine("[MeNotch PS] appbar_unregister failed: $($_.Exception.Message)")
      }
      Reply $script:curReqId $auOk $null $(if ($auOk) { '' } else { 'appbar_unregister_failed' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'workarea_refresh_windows') {
      try {
        [TwoCode.Front]::RefreshMaximizedWindows()
        [Console]::WriteLine("REFRESH_WINDOWS_RESULT: ok")
      }
      catch {
        [Console]::WriteLine("REFRESH_WINDOWS_RESULT: error $_")
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'windows_get') {
      GetRunningWindows
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'tray_get') {
      GetSystemTrayApps
      if ($script:curReqId) {
        Reply $script:curReqId $true @{ refreshed = $true } ''
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'tray_activate' -and $parts.Count -ge 2) {
      $tName = $trimmedCmd.Substring(13).Trim()
      $actOk = $false
      try { $actOk = [TwoCode.Front]::ActivateTrayProcess($tName) } catch {}
      Reply $script:curReqId $actOk @{ proc = $tName; activated = $actOk } $(if ($actOk) { '' } else { 'tray_no_window' })
      $pending = $reader.ReadLineAsync()
      if (-not $pending.IsCompleted) { GetRunningWindows }
      continue
    }
    if ($parts[0] -eq 'tray_quit' -and $parts.Count -ge 2) {
      $qName = $trimmedCmd.Substring(9).Trim()
      $qWhy = ''
      $qOk = $false
      try { $qOk = [TwoCode.Front]::TryCloseTrayProcess($qName, [ref]$qWhy) } catch { $qWhy = $_.Exception.Message }
      Reply $script:curReqId $qOk @{ proc = $qName; closed = $qOk } $qWhy
      $pending = $reader.ReadLineAsync()
      if (-not $pending.IsCompleted -and $qOk) { GetRunningWindows; GetSystemTrayApps }
      continue
    }
    if ($parts[0] -eq 'win_thumb' -and $parts.Count -ge 2) {
      $hwndStr = $parts[1]
      $dataUrl = ''
      try { $dataUrl = [TwoCode.Front]::CaptureWindowThumbnail([IntPtr][int64]$hwndStr) } catch {}
      $wtData = @{ hwnd = $hwndStr; dataUrl = $dataUrl }
      Say @{ win_thumb = $wtData }
      Reply $script:curReqId ([bool]$dataUrl) $wtData $(if ($dataUrl) { '' } else { 'thumb_unavailable' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'dwm_preview_sync' -and $parts.Count -ge 2) {
      try {
        $rawJson = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1]))
        $parsed = $rawJson | ConvertFrom-Json
        $slots = if ($parsed -is [System.Array] -or $null -eq $parsed.slots) { $parsed } else { $parsed.slots }
        [long]$dwmGen = if ($null -ne $parsed.gen) { [long]$parsed.gen } else { 0 }
        [int64]$ownerHwndVal = 0
        if ($null -ne $parsed.ownerHwnd) { [void][int64]::TryParse([string]$parsed.ownerHwnd, [ref]$ownerHwndVal) }
        $ownerHwndPtr = if ($ownerHwndVal -gt 0) { [IntPtr]$ownerHwndVal } else { [IntPtr]::Zero }
        $reqArr = New-Object 'System.Collections.Generic.List[TwoCode.Front+DwmSlotRequest]'
        foreach ($sl in @($slots)) {
          if ($null -eq $sl) { continue }
          $r = New-Object TwoCode.Front+DwmSlotRequest
          $r.Hwnd = [int64]$sl.hwnd
          $r.X = [int]$sl.x
          $r.Y = [int]$sl.y
          $r.W = [int]$sl.w
          $r.H = [int]$sl.h
          $r.Radius = if ($null -ne $sl.radius) { [int]$sl.radius } else { 8 }
          $reqArr.Add($r)
        }
        $resArr = [TwoCode.Front]::SyncDwmPreviews($reqArr.ToArray(), $dwmGen, $ownerHwndPtr)
        $outList = New-Object System.Collections.Generic.List[hashtable]
        foreach ($resItem in @($resArr)) {
          $outList.Add(@{
              hwnd      = $resItem.Hwnd
              available = [bool]$resItem.Available
              reason    = [string]$resItem.Reason
              srcW      = [int]$resItem.SrcW
              srcH      = [int]$resItem.SrcH
            })
        }
        Say @{ dwm_preview_status = $outList }
        Reply $script:curReqId $true $outList ''
      }
      catch {
        [Console]::Error.WriteLine("[MeNotch PS] dwm_preview_sync failed: $($_.Exception.Message)")
        Say @{ dwm_preview_status = @() }
        Reply $script:curReqId $false @() $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'raw_mouse_watch' -and $parts.Count -ge 2) {
      $rmEn = ($parts[1] -eq '1')
      [int]$rmEp = 0
      [int64]$rmHw = 0
      if ($parts.Count -ge 3) { [void][int]::TryParse($parts[2], [ref]$rmEp) }
      if ($parts.Count -ge 4) { [void][int64]::TryParse($parts[3], [ref]$rmHw) }
      try { [TwoCode.Front]::SetRawMouseWatch($rmEn, $rmEp, $rmHw) } catch {}
      Reply $script:curReqId $true @{ enabled = $rmEn; epoch = $rmEp } ''
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'dwm_preview_clear') {
      [long]$clrGen = 0
      if ($parts.Count -ge 2) { [void][long]::TryParse($parts[1], [ref]$clrGen) }
      try { [TwoCode.Front]::ClearDwmPreviews($clrGen) } catch {}
      Reply $script:curReqId $true @{ cleared = $true; gen = $clrGen } ''
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'jump_list' -and $parts.Count -ge 3) {
      $reqId = $parts[1]
      try {
        $jp = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[2])) | ConvertFrom-Json
        $jItems = GetAppJumpList ([string]$jp.exe) ([string]$jp.title)
        Say @{ jump_list = @{ reqId = $reqId; items = @($jItems) } }
        Reply $script:curReqId $true @{ items = @($jItems) } ''
      }
      catch {
        Say @{ jump_list = @{ reqId = $reqId; items = @() } }
        Reply $script:curReqId $false @{ items = @() } $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'power_menu') {
      $pmWhy = ''
      $pmOk = [TwoCode.Front]::SendWinChord([byte[]]@(0x5B, 0x58), [ref]$pmWhy)
      Reply $script:curReqId $pmOk @{ target = 'power-menu' } $pmWhy
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'open_widgets') {
      $owWhy = ''
      $owOk = [TwoCode.Front]::SendWinChord([byte[]]@(0x5B, 0x57), [ref]$owWhy)
      Reply $script:curReqId $owOk @{ target = 'widgets' } $owWhy
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'show_desktop') {
      $sdOk = $false; $sdWhy = ''
      try {
        $sh = New-Object -ComObject Shell.Application
        $sh.ToggleDesktop()
        $sdOk = $true
      }
      catch {
        $sdWhy = $_.Exception.Message
        [Console]::Error.WriteLine("[MeNotch PS] show_desktop failed: $sdWhy")
      }
      Reply $script:curReqId $sdOk @{ target = 'show-desktop' } $sdWhy
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -in @('window_focus', 'window_min', 'window_max', 'window_restore', 'window_close', 'window_toggle') -and $parts.Count -ge 2) {
      $actMap = @{ window_focus = 'focus'; window_min = 'min'; window_max = 'max'; window_restore = 'restore'; window_close = 'close'; window_toggle = 'toggle' }
      $act = $actMap[$parts[0]]
      $reqId = if ($parts.Count -ge 3) { $parts[2] } else { '' }
      $wOk = $false; $wReason = ''; $wState = ''; $wFg = $false
      try {
        [int64]$hwndInt = 0
        if ([int64]::TryParse($parts[1], [ref]$hwndInt) -and $hwndInt -gt 0) {
          $detailed = [TwoCode.Front]::ExecuteWindowActionDetailed($act, [IntPtr]$hwndInt)
          if ($detailed -and $detailed.StartsWith('ok|')) {
            $seg = $detailed.Substring(3).Split('|', 3)
            $wOk = $true
            $wState = $seg[0]
            $wReason = if ($seg.Length -gt 1) { $seg[1] } else { '' }
            $wFg = ($seg.Length -gt 2 -and $seg[2] -eq 'true')
          } else {
            $wOk = $false
            $wReason = if ($detailed -and $detailed.Length -gt 4) { $detailed.Substring(4) } else { 'action_failed' }
          }
        } else {
          $wReason = 'invalid_hwnd'
        }
      } catch {
        $wReason = $_.Exception.Message
        [Console]::Error.WriteLine("[MeNotch PS] $($parts[0]) failed: $wReason")
      }
      if ($reqId) {
        Say @{ window_action_result = @{ reqId = $reqId; action = $act; hwnd = $parts[1]; ok = $wOk; state = $wState; isForeground = $wFg; reason = $wReason } }
      }
      Reply $script:curReqId $wOk @{ action = $act; hwnd = $parts[1]; ok = $wOk; state = $wState; isForeground = $wFg; reason = $wReason } $wReason
      $pending = $reader.ReadLineAsync()
      if (-not $pending.IsCompleted) { GetRunningWindows }
      continue
    }
    if ($parts[0] -eq 'eco' -and $parts.Count -ge 3) { try { [TwoCode.Front]::SetEfficiencyMode([uint32]$parts[1], $parts[2] -eq '1') } catch {}; $pending = $reader.ReadLineAsync(); continue }
    if ($parts[0] -eq 'window_glass' -and $parts.Count -ge 3) {
      try {
        $hwndVal = [IntPtr][int64]$parts[1]
        $enableVal = ($parts[2] -eq '1')
        if (-not $enableVal) {
          [TwoCode.Front]::SetWindowGlass($hwndVal, $false, $null, 0, $false, [uint32]0)
        }
        elseif ($parts.Count -ge 10) {
          $rad = [int]$parts[3]
          $topFlush = ($parts[4] -eq '1')
          $colVal = [uint32][Convert]::ToUInt32($parts[5], 16)
          $rectInts = New-Object 'System.Collections.Generic.List[int]'
          for ($ri = 6; $ri -lt $parts.Count; $ri++) {
            $rectInts.Add([int]$parts[$ri])
          }
          [TwoCode.Front]::SetWindowGlass($hwndVal, $true, $rectInts.ToArray(), $rad, $topFlush, $colVal)
        }
      }
      catch {}
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'native_acrylic' -and $parts.Count -ge 3) {
      $hwndNum = [int64]0
      $genVal = [int64]0
      $cpVal = 0
      $ok = $false
      $errStr = ''
      $matApplied = 'none'
      try {
        $hwndNum = [int64]$parts[1]
        $hwndVal = [IntPtr]$hwndNum
        $enableVal = ($parts[2] -eq '1')
        $cpVal = if ($parts.Count -ge 4) { [int]$parts[3] } else { 0 }
        $colVal = if ($parts.Count -ge 5) { [uint32][Convert]::ToUInt32($parts[4], 16) } else { [uint32]0x38201814 }
        $genVal = if ($parts.Count -ge 6) { [int64]$parts[5] } else { [int64]0 }
        $resStr = [TwoCode.Front]::SetNativeAcrylicEx($hwndVal, $enableVal, $cpVal, $colVal, $genVal)
        $seg = $resStr.Split('|')
        $ok = ($seg.Length -ge 1 -and $seg[0] -eq 'OK')
        if (-not $ok) { $errStr = if ($seg.Length -ge 2) { $seg[1] } else { 'native_acrylic_failed' } }
        $cpVal = if ($seg.Length -ge 2 -and $ok) { [int]$seg[1] } elseif ($seg.Length -ge 3) { [int]$seg[2] } else { $cpVal }
        $matApplied = if ($ok -and $seg.Length -ge 3) { $seg[2] } elseif ($seg.Length -ge 4) { $seg[3] } else { 'none' }
      } catch {
        $ok = $false
        $errStr = $_.Exception.Message
      }
      Reply $script:curReqId $ok @{
        requestId = $script:curReqId
        windowHandle = $hwndNum
        generation = $genVal
        success = $ok
        backend = $(if ($ok) { 'native-swca-hybrid' } else { 'css-fallback' })
        nativeError = $errStr
        appliedCornerPreference = $cpVal
        appliedMaterial = $matApplied
      } $errStr
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'clip_rgn' -and $parts.Count -ge 5) {
      $clipOk = $false
      $clipMsg = ''
      try {
        $hwndVal = [IntPtr][int64]$parts[1]
        $cw = [int]$parts[2]
        $ch = [int]$parts[3]
        $cr = [int]$parts[4]
        $cRes = [TwoCode.Front]::ClipWindowRgn($hwndVal, $cw, $ch, $cr)
        $clipOk = $cRes.StartsWith('OK')
        if (-not $clipOk) { $clipMsg = $cRes }
      } catch {
        $clipOk = $false
        $clipMsg = $_.Exception.Message
      }
      Reply $script:curReqId $clipOk @{ ok = $clipOk } $clipMsg
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'nl_get') {
      try {
        $nlKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default`$windows.data.bluelightreduction.bluelightreductionstate\windows.data.bluelightreduction.bluelightreductionstate"
        $nlActive = $false
        if (Test-Path -LiteralPath $nlKey) {
          $nlData = (Get-ItemProperty -LiteralPath $nlKey -Name "Data" -ErrorAction SilentlyContinue).Data
          if ($nlData -and $nlData.Length -ge 19) { $nlActive = ($nlData[18] -eq 0x15) }
        }
        $nlRes = @{ success = $true; active = $nlActive }
        Say @{ nl_state = $nlRes }
        Reply $script:curReqId $true $nlRes ''
      }
      catch {
        $nlErr = @{ success = $false; active = $false }
        Say @{ nl_state = $nlErr }
        Reply $script:curReqId $false $nlErr $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'nl_set' -and $parts.Count -ge 2) {
      try {
        $nlKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default`$windows.data.bluelightreduction.bluelightreductionstate\windows.data.bluelightreduction.bluelightreductionstate"
        $nlOk = $false
        $nlActive = $false
        if (Test-Path -LiteralPath $nlKey) {
          $data = (Get-ItemProperty -LiteralPath $nlKey -Name "Data" -ErrorAction Stop).Data
          if ($data -and $data.Length -ge 19) {
            $isEn = ($data[18] -eq 0x15)
            $req = $parts[1].ToLower().Trim()
            $target = if ($req -in @('on', 'true', '1')) { $true } elseif ($req -in @('off', 'false', '0')) { $false } else { -not $isEn }
            if ($target -eq $isEn) {
              $nlActive = $isEn; $nlOk = $true
            }
            else {
              if ($target) {
                $tailLen = [Math]::Max(0, $data.Length - 23)
                $newData = New-Object byte[] (25 + $tailLen)
                [Array]::Copy($data, 0, $newData, 0, [Math]::Min(22, $data.Length))
                if ($tailLen -gt 0) { [Array]::Copy($data, 23, $newData, 25, $tailLen) }
                $newData[18] = 0x15; $newData[23] = 0x10; $newData[24] = 0x00
              }
              else {
                $tailLen = [Math]::Max(0, $data.Length - 25)
                $newData = New-Object byte[] (23 + $tailLen)
                [Array]::Copy($data, 0, $newData, 0, [Math]::Min(22, $data.Length))
                if ($tailLen -gt 0) { [Array]::Copy($data, 25, $newData, 23, $tailLen) }
                $newData[18] = 0x13
              }
              for ($ni = 10; $ni -lt 15; $ni++) { if ($newData[$ni] -ne 0xff) { $newData[$ni]++; break } }
              Set-ItemProperty -LiteralPath $nlKey -Name "Data" -Value $newData -Type Binary -ErrorAction Stop
              $nlActive = $target; $nlOk = $true
            }
          }
        }
        $nlRes = @{ success = $nlOk; active = $nlActive }
        Say @{ nl_state = $nlRes }
        Reply $script:curReqId $nlOk $nlRes $(if ($nlOk) { '' } else { 'nightlight_unavailable' })
      }
      catch {
        $nlErr = @{ success = $false; active = $false }
        Say @{ nl_state = $nlErr }
        Reply $script:curReqId $false $nlErr $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'dark_mode_get' -or ($parts[0] -eq 'dark_mode_set' -and $parts.Count -ge 2)) {
      try {
        $persKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"
        $curApps = 1; $curSys = 1
        if (Test-Path -LiteralPath $persKey) {
          $props = Get-ItemProperty -LiteralPath $persKey -ErrorAction SilentlyContinue
          if ($null -ne $props.AppsUseLightTheme) { $curApps = [int]$props.AppsUseLightTheme }
          if ($null -ne $props.SystemUsesLightTheme) { $curSys = [int]$props.SystemUsesLightTheme }
        }
        $isDark = ($curApps -eq 0)
        $isSysDark = ($curSys -eq 0)
        $dmOk = $true
        if ($parts[0] -eq 'dark_mode_set') {
          $req = $parts[1].ToLower().Trim()
          $wantDark = if ($req -in @('1', 'true', 'dark', 'on')) { $true } elseif ($req -in @('0', 'false', 'light', 'off')) { $false } else { -not $isDark }
          $lightVal = if ($wantDark) { 0 } else { 1 }
          if (-not (Test-Path -LiteralPath $persKey)) { New-Item -Path $persKey -Force | Out-Null }
          Set-ItemProperty -LiteralPath $persKey -Name "AppsUseLightTheme" -Value $lightVal -Type DWord -ErrorAction Stop
          Set-ItemProperty -LiteralPath $persKey -Name "SystemUsesLightTheme" -Value $lightVal -Type DWord -ErrorAction Stop
          $isDark = $wantDark
          $isSysDark = $wantDark
          $msgPtr = [IntPtr]::Zero
          try {
            $tmp = [IntPtr]::Zero
            $msgPtr = [System.Runtime.InteropServices.Marshal]::StringToHGlobalUni("ImmersiveColorSet")
            [void][TwoCode.Front]::SendMessageTimeout([IntPtr]0xFFFF, 0x001A, [IntPtr]::Zero, $msgPtr, 2, 120, [ref]$tmp)
          } catch {} finally {
            if ($msgPtr -ne [IntPtr]::Zero) { [System.Runtime.InteropServices.Marshal]::FreeHGlobal($msgPtr) }
          }
        }
        $dmRes = @{ ok = $dmOk; dark = $isDark; systemDark = $isSysDark }
        Say @{ dark_mode = $dmRes }
        Reply $script:curReqId $dmOk $dmRes ''
      } catch {
        $dmErr = @{ ok = $false; dark = $true }
        Reply $script:curReqId $false $dmErr $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'window_bottom' -and $parts.Count -ge 2) {
      $wbOk = $false
      try {
        [int64]$wbHwnd = 0
        if ([int64]::TryParse($parts[1], [ref]$wbHwnd) -and $wbHwnd -gt 0) {
          # HWND_BOTTOM = 1; SWP_NOSIZE|SWP_NOMOVE|SWP_NOACTIVATE (0x0013)
          $wbOk = [TwoCode.Front]::SetWindowPos([IntPtr]$wbHwnd, [IntPtr]1, 0, 0, 0, 0, 0x0013)
        }
      } catch {}
      Reply $script:curReqId $wbOk @{ hwnd = $parts[1]; bottom = $wbOk } $(if ($wbOk) { '' } else { 'window_bottom_failed' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'shell_icon' -and $parts.Count -ge 2) {
      $siUrl = ""
      try {
        $targetStr = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1]))
        $sz = if ($parts.Count -ge 3) { [int]$parts[2] } else { 96 }
        $siUrl = [TwoCode.Front]::GetShellItemIconBase64($targetStr, $sz)
      } catch {}
      Reply $script:curReqId (-not [string]::IsNullOrEmpty($siUrl)) @{ iconData = $siUrl } $(if ([string]::IsNullOrEmpty($siUrl)) { 'icon_not_found' } else { '' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'window_icon' -and $parts.Count -ge 3) {
      $wiUrl = ""
      try {
        [int64]$wiHwnd = 0
        [void][int64]::TryParse($parts[1], [ref]$wiHwnd)
        $wiSz = [int]$parts[2]
        $meta = if ($parts.Count -ge 4) { [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[3])) | ConvertFrom-Json } else { $null }
        $wiPath = if ($meta -and $meta.path) { [string]$meta.path } else { "" }
        $wiAumid = if ($meta -and $meta.aumid) { [string]$meta.aumid } else { "" }
        $wiRel = if ($meta -and $meta.relaunchIcon) { [string]$meta.relaunchIcon } else { "" }
        $wiUrl = [TwoCode.Front]::GetWindowIconBase64([IntPtr]$wiHwnd, $wiPath, $wiAumid, $wiRel, $wiSz)
      } catch {}
      Reply $script:curReqId (-not [string]::IsNullOrEmpty($wiUrl)) @{ iconData = $wiUrl } $(if ([string]::IsNullOrEmpty($wiUrl)) { 'window_icon_not_found' } else { '' })
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'clear_icon_cache') {
      try {
        $needle = if ($parts.Count -ge 2) { [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1])) } else { $null }
        [TwoCode.Front]::ClearIconCache($needle)
      } catch { try { [TwoCode.Front]::ClearIconCache($null) } catch {} }
      Reply $script:curReqId $true @{ cleared = $true } ''
      $pending = $reader.ReadLineAsync(); continue
    }
    if ($parts[0] -eq 'power_get' -or ($parts[0] -eq 'power_set' -and $parts.Count -ge 2)) {
      try {
        $bGuid = "961cc777-2547-4f9d-8174-7d86181b8a7a"
        $balGuid = "00000000-0000-0000-0000-000000000000"
        $pGuid = "ded574b5-45a0-4f42-8737-46345c09c238"
        if ($parts[0] -eq 'power_set') {
          $pm = $parts[1].ToLower().Trim()
          $tg = if ($pm -in @('battery', 'saver')) { $bGuid } elseif ($pm -in @('performance', 'high')) { $pGuid } else { $balGuid }
          $lg = if ($pm -in @('battery', 'saver')) { "a1841308-3541-4fab-bc81-f71556f20b4a" } elseif ($pm -in @('performance', 'high')) { "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c" } else { "381b4222-f694-41f0-9685-ff5bb260df2e" }
          $ovRc = 1
          try { $g = [Guid]::Parse($tg); $ovRc = [TwoCode.Front]::PowerSetActiveOverlayScheme([ref]$g) } catch {}
          if ($ovRc -ne 0) {
            try { & powercfg /setactive $lg 2>$null | Out-Null } catch {}
          }
        }
        $curG = [Guid]::Empty
        try { [void][TwoCode.Front]::PowerGetActualOverlayScheme([ref]$curG) } catch {}
        $sG = $curG.ToString().ToLower()
        $am = if ($sG -eq $bGuid) { "battery" } elseif ($sG -eq $pGuid) { "performance" } else { "balanced" }
        $pmData = @{ success = $true; mode = $am }
        Say @{ power_mode = $pmData }
        Reply $script:curReqId $true $pmData ''
      }
      catch {
        $pmErr = @{ success = $false; mode = "balanced" }
        Say @{ power_mode = $pmErr }
        Reply $script:curReqId $false $pmErr $_.Exception.Message
      }
      $pending = $reader.ReadLineAsync(); continue
    }
    try {
      $s = Pick
      $handled = $false
      if ($s) {
        switch ($parts[0]) {
          'play' {
            try { $handled = [bool](Await ($s.TryPlayAsync()) ([bool])) } catch {}
            if (-not $handled) { try { $handled = [bool](Await ($s.TryTogglePlayPauseAsync()) ([bool])) } catch {} }
          }
          'pause' {
            try { $handled = [bool](Await ($s.TryPauseAsync()) ([bool])) } catch {}
            if (-not $handled) { try { $handled = [bool](Await ($s.TryTogglePlayPauseAsync()) ([bool])) } catch {} }
          }
          'toggle' {
            try {
              $pb = $s.GetPlaybackInfo().PlaybackStatus
              if ($pb -eq 4) {
                $handled = [bool](Await ($s.TryPauseAsync()) ([bool]))
              }
              else {
                $handled = [bool](Await ($s.TryPlayAsync()) ([bool]))
              }
            }
            catch {}
            if (-not $handled) {
              try { $handled = [bool](Await ($s.TryTogglePlayPauseAsync()) ([bool])) } catch {}
            }
          }
          'next' {
            try { $handled = [bool](Await ($s.TrySkipNextAsync()) ([bool])) } catch {}
          }
          'previous' {
            try { $handled = [bool](Await ($s.TrySkipPreviousAsync()) ([bool])) } catch {}
          }
          'seek' {
            try {
              [long]$targetMs = [long]$parts[1]
              [long]$ticks = $targetMs * 10000
              $handled = [bool](Await ($s.TryChangePlaybackPositionAsync($ticks)) ([bool]))
              $lastPos = $targetMs
            }
            catch {}
          }
        }
      }
      if (-not $handled) {
        switch ($parts[0]) {
          'play' { [TwoCodeVolume.Audio]::SendMediaKey(0xB3) }
          'pause' { [TwoCodeVolume.Audio]::SendMediaKey(0xB3) }
          'toggle' { [TwoCodeVolume.Audio]::SendMediaKey(0xB3) }
          'next' { [TwoCodeVolume.Audio]::SendMediaKey(0xB0) }
          'previous' { [TwoCodeVolume.Audio]::SendMediaKey(0xB1) }
        }
      }
    }
    catch {}
    $pending = $reader.ReadLineAsync(); $nextLook = [DateTime]::MinValue; $last = '' # answer right away, also after a seek
  }
  if ([DateTime]::UtcNow -ge $nextLook) {
    $mediaDelay = if ($lastPlaying) { 800 } else { 2000 }
    $nextLook = [DateTime]::UtcNow.AddMilliseconds($mediaDelay)
    try {
      $s = Pick
      if (-not $s) { $out = @{ active = $false } }
      else {
        $p = Await ($s.TryGetMediaPropertiesAsync()) $Props
        $tl = $s.GetTimelineProperties()
        $playing = [int]$s.GetPlaybackInfo().PlaybackStatus -eq 4
        $pos = $tl.Position.TotalMilliseconds
        if ($playing -and $tl.LastUpdatedTime.Year -gt 2000) { $pos += ([DateTimeOffset]::Now - $tl.LastUpdatedTime).TotalMilliseconds }
        $dur = ($tl.EndTime - $tl.StartTime).TotalMilliseconds
        $key = "$($p.Title)|$($p.Artist)|$($p.AlbumTitle)"
        $out = @{ active = [bool]$p.Title; app = [string]$s.SourceAppUserModelId; playing = $playing; title = [string]$p.Title; artist = [string]$p.Artist
          album = [string]$p.AlbumTitle; duration = [long][Math]::Max(0, $dur); position = [long][Math]::Max(0, [Math]::Min($pos, [Math]::Max($dur, $pos))); key = $key 
        }
        if ($key -ne $lastArt -and $p.Thumbnail) {
          # the cover, once per song
          try {
            $ras = Await ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
            if ($ras) {
              $net = $asStream.Invoke($null, @($ras))
              $ms = New-Object System.IO.MemoryStream
              try {
                $net.CopyTo($ms)
                if ($ms.Length -gt 0 -and $ms.Length -lt 3MB) { $out.art = [Convert]::ToBase64String($ms.ToArray()) } # media-main.cjs sees if it is a PNG or JPEG
              }
              finally {
                if ($ms) { $ms.Dispose() }
                if ($net) { $net.Dispose() }
                if ($ras) { try { $ras.Dispose() } catch {} }
              }
            }
            $lastArt = $key
          }
          catch { $lastArt = $key }
        }
      }
      # one line when something changed; the position moves by itself while playing, so it only counts when it jumps
      # (a seek, here or in the music app itself)
      $same = ($out.Clone()); $same.Remove('position'); $same.Remove('art')
      $now = ($same | ConvertTo-Json -Compress)
      $expected = $lastPos + $(if ($lastPlaying) { ([DateTime]::UtcNow - $lastAt).TotalMilliseconds } else { 0 })
      $jumped = $out.active -and [Math]::Abs([double]$out.position - $expected) -gt 1500
      if ($now -ne $last -or $out.art -or $jumped) {
        Say $out; $last = $now
        if ($out.active) { $lastPos = [double]$out.position; $lastAt = [DateTime]::UtcNow; $lastPlaying = [bool]$out.playing }
      }
    }
    catch { Say @{ active = $false; error = $_.Exception.Message } }
  }
  $isD3DGameNow = ($script:wasFull -match 'True$')
  $skipPoll = ($script:idlePaused -eq $true)
  if (-not $skipPoll -and [DateTime]::UtcNow -ge $fullAt) { $fullAt = [DateTime]::UtcNow.AddMilliseconds(3000); CheckFull }
  if (-not $skipPoll -and -not $isD3DGameNow -and [DateTime]::UtcNow -ge $backdropAt) { $backdropAt = [DateTime]::UtcNow.AddMilliseconds(5000); CheckBackdrop }
  if (-not $skipPoll -and -not $isD3DGameNow -and [DateTime]::UtcNow -ge $frontAt) {
    $frontStep = if ($lastPlaying) { 500 } else { 1500 }
    $frontAt = [DateTime]::UtcNow.AddMilliseconds($frontStep)
    CheckFront
  }
  if (-not $skipPoll -and -not $isD3DGameNow -and [DateTime]::UtcNow -ge $volAt) { $volAt = [DateTime]::UtcNow.AddMilliseconds(2500); CheckVolume }
  if (-not $skipPoll -and -not $isD3DGameNow -and [DateTime]::UtcNow -ge $notifAt) { $notifAt = [DateTime]::UtcNow.AddMilliseconds(1500); CheckNotif }
  if ([TwoCode.Front]::ConsumePkgCatalogDirty()) {
    [TwoCode.Front]::ClearIconCache()
    Say @{ apps_catalog_changed = @{ reason = 'appmodel_registry_changed' } }
  }
  if ([DateTime]::UtcNow -ge $gcAt) {
    $gcAt = [DateTime]::UtcNow.AddSeconds(300)
    [TwoCode.Front]::ClearIconCache()
    if ($script:notifLogoCache.Count -gt 60) { $script:notifLogoCache.Clear() }
    if ($script:notifLogoMissUntil.Count -gt 0) {
      $nowUtc = [DateTime]::UtcNow
      @($script:notifLogoMissUntil.Keys | Where-Object { $nowUtc -ge $script:notifLogoMissUntil[$_] }) | ForEach-Object { $script:notifLogoMissUntil.Remove($_) }
    }
  }
  if ([TwoCode.Front]::ConsumeShellTaskbarRecreated()) {
    Say @{ shell_taskbar_recreated = $true }
  }
  [bool]$shownPrimary = $true
  if ([TwoCode.Front]::ConsumeNativeTaskbarShown([ref]$shownPrimary)) {
    Say @{ native_taskbar_shown = $true; primary = $shownPrimary }
  }
  [bool]$mvActive = $false
  [string]$mvHwnd = ''
  [string]$mvScreen = ''
  if ([TwoCode.Front]::ConsumeInteractiveMoveDirty([ref]$mvActive, [ref]$mvHwnd, [ref]$mvScreen)) {
    Say @{ interactive_move = @{ active = $mvActive; hwnd = $mvHwnd; screen = $mvScreen } }
  }
  FlushRawMouseClicks
  $movingNow = [TwoCode.Front]::IsInteractiveMoveActive()
  if ([TwoCode.Front]::ConsumeAppBarDirty()) {
    Say @{ appbar_pos_changed = $true }
  }
  if (-not $movingNow -and [TwoCode.Front]::ConsumeWinEventDirty()) {
    $nowWe = [DateTime]::UtcNow
    if (($nowWe - $script:lastWinEventPush).TotalMilliseconds -ge 140) {
      $script:lastWinEventPush = $nowWe
      CheckFull
      CheckFront
      GetRunningWindows
      $frontAt = $nowWe.AddMilliseconds(1400)
    }
  }
  if (-not $script:initScanDone -and -not $pending.IsCompleted) {
    $script:initScanDone = $true
    try { SendEndpoints } catch {}
    try { GetRunningWindows } catch {}
  }
  # Event-driven Wait on stdin task or SetWinEventHook wakeup (0ms wakeup latency, <0.1% idle CPU)
  $nowUtc = [DateTime]::UtcNow
  $nextWakeMs = if ($lastPlaying) { 300 } else { 1200 }
  $untilNotif = [int]($notifAt - $nowUtc).TotalMilliseconds
  if ($untilNotif -gt 0 -and $untilNotif -lt $nextWakeMs) { $nextWakeMs = $untilNotif }
  $untilFront = [int]($frontAt - $nowUtc).TotalMilliseconds
  if ($untilFront -gt 0 -and $untilFront -lt $nextWakeMs) { $nextWakeMs = $untilFront }
  $nextWakeMs = [Math]::Max(30, $nextWakeMs)
  FlushAsyncLines
  if (-not $pending.IsCompleted) {
    try {
      $weTask = [TwoCode.Front]::WaitForWinEventAsync($nextWakeMs)
      [void][System.Threading.Tasks.Task]::WaitAny(@([System.Threading.Tasks.Task]$pending, [System.Threading.Tasks.Task]$weTask), $nextWakeMs)
    }
    catch {}
  }
  FlushAsyncLines
}
