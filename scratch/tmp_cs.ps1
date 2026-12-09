
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies 'System.Drawing' -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Threading;
using System.Runtime.InteropServices;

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
    [DllImport("user32.dll", SetLastError = true)] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hWnd, uint gaFlags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern uint PrivateExtractIcons(string szFileName, int nIconIndex, int cxIcon, int cyIcon, IntPtr[] phicon, uint[] piconid, uint nIcons, uint flags);
    [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr hIcon);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr FindWindow(string cls, string win);
    [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr childAfter, string cls, string win);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", SetLastError = true)] public static extern IntPtr OpenDesktop(string name, uint flags, bool inherit, uint desiredAccess);
    [DllImport("user32.dll", SetLastError = true)] public static extern bool SetThreadDesktop(IntPtr hDesktop);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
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
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hWnd, IntPtr hdcBlt, uint nFlags);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool GetLayeredWindowAttributes(IntPtr hwnd, out uint crKey, out byte bAlpha, out uint dwFlags);
    [DllImport("psapi.dll")] public static extern bool EmptyWorkingSet(IntPtr hProcess);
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

    public static string GetWindowAumid(IntPtr hWnd, uint pid) {
      try {
        Guid iid = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");
        IPropertyStore store = null;
        if (SHGetPropertyStoreForWindow(hWnd, ref iid, out store) == 0 && store != null) {
          try {
            PROPERTYKEY pk = new PROPERTYKEY();
            pk.fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
            pk.pid = 5;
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
          } finally {
            Marshal.ReleaseComObject(store);
          }
        }
      } catch {}
      if (pid != 0) {
        IntPtr hProc = OpenProcess(0x1000, false, pid);
        if (hProc != IntPtr.Zero) {
          try {
            uint len = 260;
            var sb = new System.Text.StringBuilder((int)len);
            if (GetApplicationUserModelId(hProc, ref len, sb) == 0) {
              string val = sb.ToString().Trim();
              if (!string.IsNullOrEmpty(val)) return val;
            }
          } catch {}
          finally { CloseHandle(hProc); }
        }
      }
      return "";
    }

    [DllImport("user32.dll")] public static extern bool CloseDesktop(IntPtr hDesktop);
    [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SendNotifyMessage(IntPtr hWnd, uint Msg, UIntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern uint RegisterWindowMessageW(string lpString);
    [DllImport("user32.dll")] public static extern IntPtr MonitorFromRect(ref RECT lprc, uint dwFlags);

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
    [DllImport("user32.dll")] static extern IntPtr DefWindowProcW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
    [StructLayout(LayoutKind.Sequential)] public struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int ptX; public int ptY; }
    [DllImport("user32.dll")] static extern int GetMessageW(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);
    [DllImport("user32.dll")] static extern bool TranslateMessage(ref MSG lpMsg);
    [DllImport("user32.dll")] static extern IntPtr DispatchMessageW(ref MSG lpMsg);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string lpModuleName);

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
    private static volatile bool _shellTaskbarRecreated = false;
    private static volatile bool _suppressNativePrimary = false;
    private static volatile bool _suppressNativeSecondary = false;
    private static volatile bool _hasOrigAppBarState = false;
    private static int _origAppBarState = 0;
    private static volatile bool _alteredAppBarState = false;
    private static volatile bool _hasModifiedWorkArea = false;
    private static uint _wmTaskbarCreated = 0;
    private static readonly object _wakeLock = new object();
    private static System.Threading.Tasks.TaskCompletionSource<bool> _wakeTcs = null;
    private static System.Threading.Timer _coalesceTimer = null;
    private static Thread _pumpThread = null;
    private static IntPtr _pumpHwnd = IntPtr.Zero;
    private static WinEventDelegate _winEventProcRef = null;
    private static WndProcDelegate _wndProcRef = null;
    private static readonly IntPtr[] _slotHwnds = new IntPtr[4];
    private static readonly IntPtr[] _slotThumbs = new IntPtr[4];
    private static DwmSlotRequest[] _pendingDwmReqs = new DwmSlotRequest[0];
    private static DwmSlotResult[] _lastDwmResults = new DwmSlotResult[0];
    private static readonly ManualResetEventSlim _dwmSyncDone = new ManualResetEventSlim(true);
    private static readonly object _dwmLock = new object();
    private static IntPtr _fgHook = IntPtr.Zero;
    private static IntPtr _minHook = IntPtr.Zero;
    private static IntPtr _objHook = IntPtr.Zero;
    private static IntPtr _cloakHook = IntPtr.Zero;

    private static IntPtr SlotWndProc(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam) {
      if (_wmTaskbarCreated != 0 && msg == _wmTaskbarCreated) {
        if (_suppressNativePrimary || _suppressNativeSecondary) {
          ThreadPool.QueueUserWorkItem(_ => {
            try { SetNativeTaskbarSuppression(_suppressNativePrimary, _suppressNativeSecondary); } catch {}
          });
        }
        _shellTaskbarRecreated = true;
        _winEventDirty = true;
        lock (_wakeLock) {
          if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) {
            _wakeTcs.TrySetResult(true);
          }
        }
        return IntPtr.Zero;
      }
      if (msg == 0x8001) { // WM_APP_SYNC_DWM
        ApplyDwmSyncOnPumpThread();
        return IntPtr.Zero;
      }
      if (msg == 0x8002) { // WM_APP_CLEAR_DWM
        ClearDwmOnPumpThread();
        return IntPtr.Zero;
      }
      return DefWindowProcW(hWnd, msg, wParam, lParam);
    }

    private static void WinEventCallback(IntPtr hHook, uint ev, IntPtr hwnd, int idObj, int idChild, uint tid, uint ms) {
      if (hwnd == IntPtr.Zero || idObj != 0 || idChild != 0) return;

      // Immediately re-hide native Windows taskbars if Explorer attempts to show or recreate them (Win+D, tray, Explorer restart)
      if ((_suppressNativePrimary || _suppressNativeSecondary) && (ev == 0x8002 || ev == 0x8000)) {
        try {
          var clsSb = new System.Text.StringBuilder(64);
          if (GetClassName(hwnd, clsSb, 64) > 0) {
            string cls = clsSb.ToString();
            if ((cls == "Shell_TrayWnd" && _suppressNativePrimary) ||
                (cls == "Shell_SecondaryTrayWnd" && _suppressNativeSecondary)) {
              if (IsWindowVisible(hwnd)) {
                ShowWindowAsync(hwnd, 0); // SW_HIDE
              }
              if (ev == 0x8000) {
                _shellTaskbarRecreated = true;
                _winEventDirty = true;
                lock (_wakeLock) {
                  if (_wakeTcs != null && !_wakeTcs.Task.IsCompleted) _wakeTcs.TrySetResult(true);
                }
              }
              return;
            }
          }
        } catch {}
      }

      // Ignore child widgets inside apps (only wake on root top-level HWNDs)
      if (GetAncestor(hwnd, 2) != hwnd) return;
      uint pid = 0;
      GetWindowThreadProcessId(hwnd, out pid);
      if (ParentPid > 0 && pid == (uint)ParentPid) return;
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

    private static void ApplyDwmSyncOnPumpThread() {
      DwmSlotRequest[] reqs;
      lock (_dwmLock) { reqs = _pendingDwmReqs ?? new DwmSlotRequest[0]; }
      var results = new List<DwmSlotResult>(reqs.Length);
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) { try { SetThreadDesktop(hDef); } catch {} }

      for (int i = 0; i < 4; i++) {
        if (_slotThumbs[i] != IntPtr.Zero) {
          try { DwmUnregisterThumbnail(_slotThumbs[i]); } catch {}
          _slotThumbs[i] = IntPtr.Zero;
        }
        if (i >= reqs.Length || reqs[i] == null || _slotHwnds[i] == IntPtr.Zero) {
          if (_slotHwnds[i] != IntPtr.Zero) ShowWindow(_slotHwnds[i], 0);
          continue;
        }
        DwmSlotRequest req = reqs[i];
        IntPtr src = new IntPtr(req.Hwnd);
        if (src == IntPtr.Zero || !IsWindow(src)) {
          ShowWindow(_slotHwnds[i], 0);
          results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = false, Reason = "invalid" });
          continue;
        }
        if (IsIconic(src)) {
          ShowWindow(_slotHwnds[i], 0);
          results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = false, Reason = "minimized" });
          continue;
        }
        IntPtr thumbId = IntPtr.Zero;
        int hr = DwmRegisterThumbnail(_slotHwnds[i], src, out thumbId);
        if (hr != 0 || thumbId == IntPtr.Zero) {
          ShowWindow(_slotHwnds[i], 0);
          results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = false, Reason = "protected" });
          continue;
        }
        PSIZE srcSz = new PSIZE();
        int hrSz = DwmQueryThumbnailSourceSize(thumbId, out srcSz);
        if (hrSz != 0 || srcSz.cx <= 0 || srcSz.cy <= 0) {
          try { DwmUnregisterThumbnail(thumbId); } catch {}
          ShowWindow(_slotHwnds[i], 0);
          results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = false, Reason = "unavailable" });
          continue;
        }
        _slotThumbs[i] = thumbId;
        int sw = Math.Max(4, req.W);
        int sh = Math.Max(4, req.H);
        SetWindowPos(_slotHwnds[i], new IntPtr(-1), req.X, req.Y, sw, sh, 0x0010 | 0x0004); // SWP_NOACTIVATE | SWP_NOZORDER (keep hidden until thumbnail bound)
        int rad = Math.Max(0, req.Radius);
        if (rad > 0) {
          IntPtr rgn = CreateRoundRectRgn(0, 0, sw + 1, sh + 1, rad * 2, rad * 2);
          if (rgn != IntPtr.Zero) {
            if (SetWindowRgn(_slotHwnds[i], rgn, false) == 0) DeleteObject(rgn);
          }
        } else {
          SetWindowRgn(_slotHwnds[i], IntPtr.Zero, false);
        }
        double scale = Math.Min((double)sw / srcSz.cx, (double)sh / srcSz.cy);
        int dw = Math.Max(1, (int)Math.Round(srcSz.cx * scale));
        int dh = Math.Max(1, (int)Math.Round(srcSz.cy * scale));
        int dx = (sw - dw) / 2;
        int dy = (sh - dh) / 2;
        DWM_THUMBNAIL_PROPERTIES props = new DWM_THUMBNAIL_PROPERTIES();
        props.dwFlags = 0x1 | 0x4 | 0x8 | 0x10;
        props.rcDestination = new RECT { L = dx, T = dy, R = dx + dw, B = dy + dh };
        props.opacity = 255;
        props.fVisible = true;
        props.fSourceClientAreaOnly = false;
        DwmUpdateThumbnailProperties(thumbId, ref props);
        SetWindowPos(_slotHwnds[i], new IntPtr(-1), req.X, req.Y, sw, sh, 0x0001 | 0x0002 | 0x0010 | 0x0040); // SWP_NOSIZE | SWP_NOMOVE | SWP_NOACTIVATE | SWP_SHOWWINDOW
        results.Add(new DwmSlotResult { Hwnd = req.Hwnd, Available = true, Reason = "ok", SrcW = srcSz.cx, SrcH = srcSz.cy });
      }
      lock (_dwmLock) { _lastDwmResults = results.ToArray(); }
      _dwmSyncDone.Set();
    }

    private static void ClearDwmOnPumpThread() {
      for (int i = 0; i < 4; i++) {
        if (_slotThumbs[i] != IntPtr.Zero) {
          try { DwmUnregisterThumbnail(_slotThumbs[i]); } catch {}
          _slotThumbs[i] = IntPtr.Zero;
        }
        if (_slotHwnds[i] != IntPtr.Zero) {
          try { ShowWindow(_slotHwnds[i], 0); } catch {}
        }
      }
      lock (_dwmLock) { _lastDwmResults = new DwmSlotResult[0]; }
      _dwmSyncDone.Set();
    }

    public static void StartEventPump() {
      if (_pumpThread != null) return;
      _pumpThread = new Thread(() => {
        try {
          IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
          if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);
          _wndProcRef = new WndProcDelegate(SlotWndProc);
          IntPtr hInst = GetModuleHandle(null);
          WNDCLASSEXW wc = new WNDCLASSEXW();
          wc.cbSize = (uint)Marshal.SizeOf(typeof(WNDCLASSEXW));
          wc.lpfnWndProc = _wndProcRef;
          wc.hInstance = hInst;
          wc.lpszClassName = "MeNotchDwmSlotCls";
          RegisterClassExW(ref wc);

          // WS_EX_TOPMOST (0x8) | WS_EX_TRANSPARENT (0x20) | WS_EX_TOOLWINDOW (0x80) | WS_EX_NOACTIVATE (0x08000000)
          uint ex = 0x080000A8u;
          uint st = 0x80000000u; // WS_POPUP
          _wmTaskbarCreated = RegisterWindowMessageW("TaskbarCreated");
          _pumpHwnd = CreateWindowExW(ex, "MeNotchDwmSlotCls", "MeNotchPump", st, -32000, -32000, 1, 1, IntPtr.Zero, IntPtr.Zero, hInst, IntPtr.Zero);
          for (int i = 0; i < 4; i++) {
            _slotHwnds[i] = CreateWindowExW(ex, "MeNotchDwmSlotCls", "MeNotchDwmSlot", st, -32000, -32000, 10, 10, IntPtr.Zero, IntPtr.Zero, hInst, IntPtr.Zero);
          }
          _winEventProcRef = new WinEventDelegate(WinEventCallback);
          _fgHook = SetWinEventHook(0x0003, 0x0003, IntPtr.Zero, _winEventProcRef, 0, 0, 0x0002); // EVENT_SYSTEM_FOREGROUND
          _minHook = SetWinEventHook(0x0016, 0x0017, IntPtr.Zero, _winEventProcRef, 0, 0, 0x0002); // MINIMIZESTART..END
          _objHook = SetWinEventHook(0x8000, 0x8003, IntPtr.Zero, _winEventProcRef, 0, 0, 0x0002); // CREATE..HIDE only (excludes LOCATION/NAME/VALUE spam)
          _cloakHook = SetWinEventHook(0x8017, 0x8018, IntPtr.Zero, _winEventProcRef, 0, 0, 0x0002); // CLOAKED..UNCLOAKED
          MSG m;
          while (GetMessageW(out m, IntPtr.Zero, 0, 0) > 0) {
            TranslateMessage(ref m);
            DispatchMessageW(ref m);
          }
        } catch {}
      });
      _pumpThread.SetApartmentState(ApartmentState.STA);
      _pumpThread.IsBackground = true;
      _pumpThread.Start();
    }

    public static System.Threading.Tasks.Task<bool> WaitForWinEventAsync(int timeoutMs) {
      lock (_wakeLock) {
        if (_winEventDirty) return System.Threading.Tasks.Task.FromResult(true);
        _wakeTcs = new System.Threading.Tasks.TaskCompletionSource<bool>();
        var tcs = _wakeTcs;
        var t = new System.Threading.Timer(_ => { try { tcs.TrySetResult(false); } catch {} }, null, Math.Max(10, timeoutMs), Timeout.Infinite);
        tcs.Task.ContinueWith(_ => { try { t.Dispose(); } catch {} });
        return tcs.Task;
      }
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

    public static DwmSlotResult[] SyncDwmPreviews(DwmSlotRequest[] reqs) {
      if (_pumpHwnd == IntPtr.Zero) return new DwmSlotResult[0];
      lock (_dwmLock) { _pendingDwmReqs = reqs ?? new DwmSlotRequest[0]; }
      _dwmSyncDone.Reset();
      PostMessage(_pumpHwnd, 0x8001, IntPtr.Zero, IntPtr.Zero);
      _dwmSyncDone.Wait(220);
      lock (_dwmLock) { return _lastDwmResults ?? new DwmSlotResult[0]; }
    }

    public static void ClearDwmPreviews() {
      if (_pumpHwnd == IntPtr.Zero) return;
      _dwmSyncDone.Reset();
      PostMessage(_pumpHwnd, 0x8002, IntPtr.Zero, IntPtr.Zero);
      _dwmSyncDone.Wait(150);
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

    public static void TrimWorkingSet() {
      try {
        System.GC.Collect(1, System.GCCollectionMode.Optimized);
      } catch {}
    }

    public static void TrimPid(uint pid) {
      // Intentionally no-op to avoid hard page faults and desktop stuttering
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct PROCESS_POWER_THROTTLING_STATE {
      public uint Version;
      public uint ControlMask;
      public uint StateMask;
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool SetProcessInformation(IntPtr hProcess, int ProcessInformationClass, ref PROCESS_POWER_THROTTLING_STATE ProcessInformation, uint ProcessInformationSize);

    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool SetPriorityClass(IntPtr hProcess, uint dwPriorityClass);

    public static void SetEfficiencyMode(uint pid, bool enable) {
      try {
        IntPtr h = (pid == 0) ? GetCurrentProcess() : OpenProcess(0x1F0FFF, false, pid);
        if (h != IntPtr.Zero) {
          SetPriorityClass(h, enable ? 0x40u : 0x8000u);
          PROCESS_POWER_THROTTLING_STATE state = new PROCESS_POWER_THROTTLING_STATE();
          state.Version = 1;
          state.ControlMask = 5;
          state.StateMask = enable ? 5u : 0u;
          SetProcessInformation(h, 4, ref state, (uint)Marshal.SizeOf(state));
          if (pid != 0) CloseHandle(h);
        }
      } catch {}
    }

    public static string GetProcessPath(uint pid) {
      if (pid == 0) return string.Empty;
      IntPtr h = OpenProcess(0x1000, false, pid);
      if (h == IntPtr.Zero) return string.Empty;
      try {
        var sb = new System.Text.StringBuilder(1024);
        int size = sb.Capacity;
        if (QueryFullProcessImageName(h, 0, sb, ref size)) return sb.ToString();
        return string.Empty;
      } catch { return string.Empty; }
      finally { CloseHandle(h); }
    }

    public static string GetScreenCoords(IntPtr h) {
      try {
        INFO i = new INFO(); i.Size = Marshal.SizeOf(typeof(INFO));
        if (!GetMonitorInfo(MonitorFromWindow(h, 2), ref i)) return "";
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

    [DllImport("user32.dll")]
    public static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    private static void RunOnDefaultDesktop(Action action, int joinMs = 800) {
      if (action == null) return;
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
      t.Join(joinMs);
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
        abd.lParam = (IntPtr)(autoHide ? 1 : 0); // 1 = ABS_AUTOHIDE, 0 = ABS_ALWAYSONTOP
        SHAppBarMessage(10, ref abd); // 10 = ABM_SETSTATE
      } catch {}
    }

    public static void SetAllTaskbarsAutoHide(bool autoHide) {
      RunOnDefaultDesktop(() => {
        IntPtr hp = FindWindow("Shell_TrayWnd", null);
        if (hp != IntPtr.Zero) {
          SetTaskbarAppBarState(hp, autoHide);
        }
      }, 600);
    }

    private static void ApplyWindowShowState(IntPtr hWnd, bool visible) {
      if (hWnd == IntPtr.Zero) return;
      try {
        if (IsWindowVisible(hWnd) == visible) return;
        ShowWindowAsync(hWnd, visible ? 5 : 0); // SW_SHOW (5) / SW_HIDE (0) without mutating Explorer registry state
      } catch {}
    }

    public static void SetNativeTaskbarSuppression(bool suppressPrimary, bool suppressSecondary) {
      _suppressNativePrimary = suppressPrimary;
      _suppressNativeSecondary = suppressSecondary;
      RunOnDefaultDesktop(() => {
        IntPtr hp = FindWindow("Shell_TrayWnd", null);
        if (hp != IntPtr.Zero) {
          CaptureOrigAppBarStateOnce(hp);
          ApplyWindowShowState(hp, !suppressPrimary);
        }
        IntPtr hs = IntPtr.Zero;
        while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
          ApplyWindowShowState(hs, !suppressSecondary);
        }
        if (!suppressPrimary && _alteredAppBarState) {
          bool wasAh = (_origAppBarState & 1) != 0;
          if (hp != IntPtr.Zero) {
            APPBARDATA abd = new APPBARDATA();
            abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
            abd.hWnd = hp;
            abd.lParam = (IntPtr)(wasAh ? 1 : 0);
            SHAppBarMessage(10, ref abd);
          }
          _alteredAppBarState = false;
        }
      }, 700);
    }

    public static void SetTaskbarsVisible(bool visible) {
      if (visible) {
        SetNativeTaskbarSuppression(false, false);
      } else {
        SetNativeTaskbarSuppression(true, true);
      }
    }

    public static bool RegisterAppBar(IntPtr hWnd, int left, int top, int right, int bottom, uint uEdge) {
      try {
        if (hWnd == IntPtr.Zero) return false;
        APPBARDATA abd = new APPBARDATA();
        abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
        abd.hWnd = hWnd;
        abd.uCallbackMessage = 0x0400 + 100;
        SHAppBarMessage(0, ref abd); // ABM_NEW

        abd.uEdge = uEdge;
        abd.rc = new RECT { L = left, T = top, R = right, B = bottom };
        SHAppBarMessage(2, ref abd); // ABM_QUERYPOS
        SHAppBarMessage(3, ref abd); // ABM_SETPOS
        return true;
      } catch { return false; }
    }

    public static bool UnregisterAppBar(IntPtr hWnd) {
      try {
        if (hWnd == IntPtr.Zero) return false;
        APPBARDATA abd = new APPBARDATA();
        abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
        abd.hWnd = hWnd;
        SHAppBarMessage(1, ref abd); // ABM_REMOVE
        return true;
      } catch { return false; }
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

        if (!hasStoredOriginalWorkAreas || (topologyChanged && !_hasModifiedWorkArea)) {
          originalMonitorInfos = current;
          originalWorkAreas.Clear();
          foreach (var c in current) originalWorkAreas.Add(c.Work);
          hasStoredOriginalWorkAreas = true;
        }
      }, 500);
    }

    public static void RefreshMaximizedWindows() {
      RunOnDefaultDesktop(() => {
        EnumWindows((hWnd, lParam) => {
          if (!IsWindowVisible(hWnd) || !IsZoomed(hWnd)) return true;
          var clsSb = new System.Text.StringBuilder(64);
          if (GetClassName(hWnd, clsSb, 64) > 0) {
            string cls = clsSb.ToString();
            if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd") return true;
          }
          var sb = new System.Text.StringBuilder(256);
          GetWindowText(hWnd, sb, 256);
          string title = sb.ToString();
          if (string.IsNullOrWhiteSpace(title) || title == "Program Manager" || title == "Windows Input Experience" || title == "MeNotch") return true;

          // Gentle non-client frame recalculation without stealing focus or restoring/minimizing
          SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0037);
          return true;
        }, IntPtr.Zero);
      }, 400);
    }

    private static Dictionary<string, string> iconCache = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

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

    [DllImport("user32.dll", EntryPoint = "GetClassLongPtr")]
    public static extern IntPtr GetClassLongPtr64(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll", EntryPoint = "GetClassLong")]
    public static extern IntPtr GetClassLong32(IntPtr hWnd, int nIndex);

    public static IntPtr GetClassLongPtr(IntPtr hWnd, int nIndex) {
      return (IntPtr.Size == 8) ? GetClassLongPtr64(hWnd, nIndex) : GetClassLong32(hWnd, nIndex);
    }

    public static string GetWindowIconBase64(IntPtr hWnd, string exePath) {
      if (hWnd == IntPtr.Zero) return "";
      IntPtr hIcon = IntPtr.Zero;
      IntPtr ownedIcon = IntPtr.Zero;
      try {
        // 1. Prefer crisp 48x48 private icon resource extraction for desktop Win32 executables (non-WindowsApps stubs)
        if (!string.IsNullOrEmpty(exePath) && File.Exists(exePath) && !exePath.ToLowerInvariant().Contains("\\windowsapps\\")) {
          try {
            IntPtr[] hIcons = new IntPtr[1];
            uint[] ids = new uint[1];
            uint extracted = PrivateExtractIcons(exePath, 0, 48, 48, hIcons, ids, 1, 0);
            if (extracted > 0 && hIcons[0] != IntPtr.Zero) {
              ownedIcon = hIcons[0];
              hIcon = hIcons[0];
            }
          } catch {}
        }

        // 2. WM_GETICON (BIG = 1, SMALL2 = 2, SMALL = 0)
        if (hIcon == IntPtr.Zero) {
          IntPtr res = IntPtr.Zero;
          SendMessageTimeout(hWnd, 0x007F, (IntPtr)1, IntPtr.Zero, 2, 60, out res);
          if (res != IntPtr.Zero) hIcon = res;

          if (hIcon == IntPtr.Zero) {
            SendMessageTimeout(hWnd, 0x007F, (IntPtr)2, IntPtr.Zero, 2, 60, out res);
            if (res != IntPtr.Zero) hIcon = res;
          }
          if (hIcon == IntPtr.Zero) {
            SendMessageTimeout(hWnd, 0x007F, IntPtr.Zero, IntPtr.Zero, 2, 60, out res);
            if (res != IntPtr.Zero) hIcon = res;
          }
        }

        // 3. Class Long Icon (GCLP_HICON = -14, GCLP_HICONSM = -34)
        if (hIcon == IntPtr.Zero) {
          hIcon = GetClassLongPtr(hWnd, -14);
        }
        if (hIcon == IntPtr.Zero) {
          hIcon = GetClassLongPtr(hWnd, -34);
        }

        // 4. If HICON found, convert to high-DPI 48x48 PNG
        if (hIcon != IntPtr.Zero) {
          using (Icon ico = Icon.FromHandle(hIcon)) {
            using (Bitmap bmp = new Bitmap(48, 48, PixelFormat.Format32bppArgb)) {
              using (Graphics g = Graphics.FromImage(bmp)) {
                g.CompositingQuality = System.Drawing.Drawing2D.CompositingQuality.HighQuality;
                g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.HighQuality;
                g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
                g.DrawIcon(ico, new Rectangle(0, 0, 48, 48));
              }
              using (MemoryStream ms = new MemoryStream()) {
                bmp.Save(ms, ImageFormat.Png);
                string b64 = Convert.ToBase64String(ms.ToArray());
                if (b64.Length >= 420) {
                  return "data:image/png;base64," + b64;
                }
              }
            }
          }
        }

        // 5. Fallback to ExtractAssociatedIcon
        if (!string.IsNullOrEmpty(exePath) && File.Exists(exePath)) {
          using (Icon ico = Icon.ExtractAssociatedIcon(exePath)) {
            if (ico != null) {
              using (Bitmap bmp = ico.ToBitmap()) {
                using (MemoryStream ms = new MemoryStream()) {
                  bmp.Save(ms, ImageFormat.Png);
                  string b64 = Convert.ToBase64String(ms.ToArray());
                  if (b64.Length >= 420) {
                    return "data:image/png;base64," + b64;
                  }
                }
              }
            }
          }
        }
      } catch {}
      finally {
        if (ownedIcon != IntPtr.Zero) {
          try { DestroyIcon(ownedIcon); } catch {}
        }
      }
      return "";
    }

    public class TaskbarWinItem {
      public long Hwnd;
      public string Title;
      public string Proc;
      public string ProcessName;
      public string Path;
      public string Aumid;
      public string ClassName;
      public uint Pid;
      public bool OnCurrentDesktop;
      public bool IsMax;
      public bool IsMin;
      public bool IsActive;
      public string Screen;
      public string IconData;
      public bool IsHung;
    }

    private sealed class RawWinSnap {
      public IntPtr HwndPtr;
      public string Title;
      public string ClassName;
      public string Aumid;
      public bool OnCurrentDesktop;
      public uint Pid;
      public bool IsMin;
      public bool IsMax;
      public bool IsActive;
      public string Screen;
    }

    public static List<TaskbarWinItem> GetTaskbarWindows() {
      var snaps = new List<RawWinSnap>();
      var seenHwnds = new HashSet<long>();
      IntPtr hDefault = OpenDesktop("Default", 0, false, 0x01FF);
      Thread th = new Thread(() => {
        if (hDefault != IntPtr.Zero) SetThreadDesktop(hDefault);
        IntPtr fg = GetForegroundWindow();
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
            uint pid = 0;
            GetWindowThreadProcessId(hWnd, out pid);
            snaps.Add(new RawWinSnap {
              HwndPtr = hWnd,
              Title = winTitle,
              ClassName = sbC.ToString(),
              Aumid = GetWindowAumid(hWnd, pid),
              OnCurrentDesktop = IsWindowOnCurrentDesktop(hWnd),
              Pid = pid,
              IsMin = IsIconic(hWnd),
              IsMax = IsZoomed(hWnd),
              IsActive = (hWnd == fg),
              Screen = GetScreenCoords(hWnd)
            });
          } catch {}
          return true;
        }, IntPtr.Zero);
      });
      th.Start();
      th.Join(1200);

      List<RawWinSnap> snapCopy;
      lock (snaps) {
        snapCopy = new List<RawWinSnap>(snaps);
      }

      var list = new List<TaskbarWinItem>(snapCopy.Count);
      foreach (var s in snapCopy) {
        string path = "";
        string proc = "";
        if (s.Pid != 0) {
          try {
            path = GetProcessPath(s.Pid);
            if (!string.IsNullOrEmpty(path)) {
              proc = System.IO.Path.GetFileNameWithoutExtension(path);
            }
          } catch {}
          if (string.IsNullOrEmpty(proc)) {
            try {
              proc = System.Diagnostics.Process.GetProcessById((int)s.Pid).ProcessName;
            } catch {}
          }
        }

        string iconKey = !string.IsNullOrEmpty(s.Aumid) ? s.Aumid : (!string.IsNullOrEmpty(path) ? path : (!string.IsNullOrEmpty(proc) ? proc : s.Title));
        string iconData = "";
        try {
          string cachedIcon = "";
          bool found = false;
          if (!string.IsNullOrEmpty(iconKey)) {
            lock (iconCache) {
              found = iconCache.TryGetValue(iconKey, out cachedIcon);
            }
          }
          if (found) {
            iconData = cachedIcon;
          } else {
            iconData = GetWindowIconBase64(s.HwndPtr, path);
            if (!string.IsNullOrEmpty(iconData) && !string.IsNullOrEmpty(iconKey)) {
              lock (iconCache) {
                if (iconCache.Count > 240) iconCache.Clear();
                iconCache[iconKey] = iconData;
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
          ClassName = s.ClassName ?? "",
          Pid = s.Pid,
          OnCurrentDesktop = s.OnCurrentDesktop,
          IsMin = s.IsMin,
          IsMax = s.IsMax,
          IsActive = s.IsActive,
          Screen = s.Screen ?? "",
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

    public static void ForceForeground(IntPtr hWnd) {
      if (hWnd == IntPtr.Zero) return;
      try {
        IntPtr root = GetAncestor(hWnd, 2); // GA_ROOT
        if (root != IntPtr.Zero) hWnd = root;
        AllowSetForegroundWindow(-1);
        IntPtr fg = GetForegroundWindow();
        if (fg == hWnd) return;
        uint pid;
        uint fgTid = (fg != IntPtr.Zero) ? GetWindowThreadProcessId(fg, out pid) : 0;
        uint curTid = GetCurrentThreadId();
        uint targetTid = GetWindowThreadProcessId(hWnd, out pid);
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
        if (GetForegroundWindow() != hWnd) {
          SwitchToThisWindow(hWnd, true);
          Thread.Sleep(25);
        }
        if (GetForegroundWindow() != hWnd) {
          // Z-order topmost pulse fallback for UWP / Chromium when foreground lock blocks background hosts
          SetWindowPos(hWnd, new IntPtr(-1), 0, 0, 0, 0, 0x0043);
          SetWindowPos(hWnd, new IntPtr(-2), 0, 0, 0, 0, 0x0043);
          SetForegroundWindow(hWnd);
          BringWindowToTop(hWnd);
        }
      } catch {}
    }

    public static void FocusWindow(IntPtr hWnd) {
      try {
        if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return;
        IntPtr root = GetAncestor(hWnd, 2);
        if (root != IntPtr.Zero && IsWindow(root)) hWnd = root;
        if (IsIconic(hWnd)) {
          ShowWindow(hWnd, 9); // SW_RESTORE
          for (int i = 0; i < 6 && IsIconic(hWnd); i++) Thread.Sleep(30);
          if (IsIconic(hWnd)) PostMessage(hWnd, 0x0112, new IntPtr(0xF120), IntPtr.Zero); // SC_RESTORE
        }
        ForceForeground(hWnd);
        Thread.Sleep(35);
      } catch {}
    }

    public static void MinimizeWindow(IntPtr hWnd) {
      try {
        if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return;
        IntPtr root = GetAncestor(hWnd, 2);
        if (root != IntPtr.Zero && IsWindow(root)) hWnd = root;
        if (!IsIconic(hWnd)) {
          ShowWindowAsync(hWnd, 6); // SW_MINIMIZE
          for (int i = 0; i < 5 && !IsIconic(hWnd); i++) Thread.Sleep(25);
          if (!IsIconic(hWnd)) {
            ShowWindow(hWnd, 6);
            Thread.Sleep(25);
            if (!IsIconic(hWnd)) {
              PostMessage(hWnd, 0x0112, new IntPtr(0xF020), IntPtr.Zero); // SC_MINIMIZE
            }
          }
        }
        Thread.Sleep(35);
      } catch {}
    }

    public static void MaximizeWindow(IntPtr hWnd) {
      try {
        if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return;
        IntPtr root = GetAncestor(hWnd, 2);
        if (root != IntPtr.Zero && IsWindow(root)) hWnd = root;
        if (IsIconic(hWnd)) {
          ShowWindow(hWnd, 9); // SW_RESTORE
          for (int i = 0; i < 6 && IsIconic(hWnd); i++) Thread.Sleep(30);
        }
        if (!IsZoomed(hWnd)) {
          ShowWindowAsync(hWnd, 3); // SW_MAXIMIZE
          for (int i = 0; i < 5 && !IsZoomed(hWnd); i++) Thread.Sleep(30);
          if (!IsZoomed(hWnd)) {
            ShowWindow(hWnd, 3); // SW_MAXIMIZE
            Thread.Sleep(25);
            if (!IsZoomed(hWnd)) {
              PostMessage(hWnd, 0x0112, new IntPtr(0xF030), IntPtr.Zero); // SC_MAXIMIZE
            }
          }
        }
        ForceForeground(hWnd);
        Thread.Sleep(35);
      } catch {}
    }

    public static void RestoreWindow(IntPtr hWnd) {
      try {
        if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return;
        IntPtr root = GetAncestor(hWnd, 2);
        if (root != IntPtr.Zero && IsWindow(root)) hWnd = root;
        bool wasIconic = IsIconic(hWnd);
        bool wasZoomed = IsZoomed(hWnd);
        ShowWindowAsync(hWnd, 9); // SW_RESTORE
        for (int i = 0; i < 5; i++) {
          if ((wasIconic && !IsIconic(hWnd)) || (!wasIconic && wasZoomed && !IsZoomed(hWnd))) break;
          Thread.Sleep(28);
        }
        if ((wasIconic && IsIconic(hWnd)) || (!wasIconic && wasZoomed && IsZoomed(hWnd))) {
          ShowWindow(hWnd, 9); // SW_RESTORE
          Thread.Sleep(25);
          if ((wasIconic && IsIconic(hWnd)) || (!wasIconic && wasZoomed && IsZoomed(hWnd))) {
            PostMessage(hWnd, 0x0112, new IntPtr(0xF120), IntPtr.Zero); // SC_RESTORE
          }
        }
        ForceForeground(hWnd);
        Thread.Sleep(35);
      } catch {}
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
            ShowWindow(targetHwnd, 5); // SW_SHOW
            ShowWindow(targetHwnd, 9); // SW_RESTORE
            ForceForeground(targetHwnd);
            activated = true;
          }
        });
        th.Start();
        th.Join(700);
      } catch {}
      return activated;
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
            try { ok = PrintWindow(hWnd, hdc, 2); } finally { g.ReleaseHdc(hdc); }
            if (!ok) {
              try { ok = PrintWindow(hWnd, hdc, 0); } catch {}
              if (!ok) return "";
            }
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

    public static void CloseWindow(IntPtr hWnd) {
      try {
        if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return;
        IntPtr root = GetAncestor(hWnd, 2);
        if (root != IntPtr.Zero && IsWindow(root)) hWnd = root;
        PostMessage(hWnd, 0x0010, IntPtr.Zero, IntPtr.Zero); // WM_CLOSE
        PostMessage(hWnd, 0x0112, new IntPtr(0xF060), IntPtr.Zero); // SC_CLOSE
        Thread.Sleep(40);
      } catch {}
    }

    public static bool SetDesktopWorkAreas(int[] flatRects) {
      if (flatRects == null || flatRects.Length < 4) return false;
      StoreOriginalWorkArea();
      bool changedAny = false;
      RunOnDefaultDesktop(() => {
        var current = new List<MONITORINFOEX>();
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr hMon, IntPtr hdc, ref RECT rc, IntPtr data) => {
          MONITORINFOEX mi = new MONITORINFOEX();
          mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
          if (GetMonitorInfo(hMon, ref mi)) current.Add(mi);
          return true;
        }, IntPtr.Zero);

        for (int i = 0; i + 3 < flatRects.Length; i += 4) {
          RECT target = new RECT { L = flatRects[i], T = flatRects[i + 1], R = flatRects[i + 2], B = flatRects[i + 3] };
          bool alreadyMatches = false;
          foreach (var mi in current) {
            bool sameMonitor = target.L < mi.rcMonitor.R && target.R > mi.rcMonitor.L && target.T < mi.rcMonitor.B && target.B > mi.rcMonitor.T;
            if (sameMonitor && RectSame(mi.rcWork, target, 1)) {
              alreadyMatches = true;
              break;
            }
          }
          if (!alreadyMatches) {
            bool spiOk = SystemParametersInfo(0x002F, 0, ref target, 0); MONITORINFOEX mChk = new MONITORINFOEX(); mChk.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX)); GetMonitorInfo(MonitorFromRect(ref target, 2), ref mChk); Console.WriteLine("SPI_CALL=" + spiOk + " err=" + Marshal.GetLastWin32Error() + " workB_imm=" + mChk.rcWork.B); if (spiOk) changedAny = true;
          }
        }
        _hasModifiedWorkArea = true;
        if (changedAny) {
          SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, IntPtr.Zero);
        }
      }, 900);
      if (changedAny) {
        RefreshMaximizedWindows();
      }
      return true;
    }

    public static bool SetDesktopWorkArea(int left, int top, int right, int bottom) {
      return SetDesktopWorkAreas(new int[] { left, top, right, bottom });
    }

    public static void RestoreOriginalWorkArea() {
      bool changedAny = false;
      RunOnDefaultDesktop(() => {
        var current = new List<MONITORINFOEX>();
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr hMon, IntPtr hdc, ref RECT rc, IntPtr data) => {
          MONITORINFOEX mi = new MONITORINFOEX();
          mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
          if (GetMonitorInfo(hMon, ref mi)) current.Add(mi);
          return true;
        }, IntPtr.Zero);

        if (hasStoredOriginalWorkAreas && originalMonitorInfos.Count > 0) {
          foreach (var cur in current) {
            OrigMonitorInfo match = null;
            foreach (var orig in originalMonitorInfos) {
              if (orig.Device == cur.szDevice && RectSame(orig.Monitor, cur.rcMonitor, 2)) {
                match = orig;
                break;
              }
            }
            if (match != null && !RectSame(cur.rcWork, match.Work, 1)) {
              RECT r = match.Work;
              if (SystemParametersInfo(0x002F, 0, ref r, 0)) {
                changedAny = true;
              }
            }
          }
        }
        if (changedAny) {
          SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, IntPtr.Zero);
        }
        _hasModifiedWorkArea = false;
      }, 900);
      if (changedAny) {
        RefreshMaximizedWindows();
      }
    }

    public static void StartSentinel(int parentPid) {
      ParentPid = parentPid;
      if (parentPid <= 0) return;
      Thread t = new Thread(() => {
        try {
          var p = System.Diagnostics.Process.GetProcessById(parentPid);
          p.WaitForExit();
        } catch {}
        try { ClearDwmPreviews(); } catch {}
        bool wasHiddenInMem = _suppressNativePrimary || _suppressNativeSecondary || _alteredAppBarState;
        bool modWorkInMem = _hasModifiedWorkArea;
        _suppressNativePrimary = false;
        _suppressNativeSecondary = false;
        bool fileSaysHidden = false;
        bool wasAhFromFile = false;
        string recPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "menotch", "native-taskbar-recovery.json");
        try {
          if (File.Exists(recPath)) {
            string json = File.ReadAllText(recPath);
            fileSaysHidden = json.IndexOf("\"nativeHidden\":true", StringComparison.OrdinalIgnoreCase) >= 0;
            wasAhFromFile = json.IndexOf("\"wasAutoHide\":true", StringComparison.OrdinalIgnoreCase) >= 0;
          }
        } catch {}
        if (wasHiddenInMem || modWorkInMem || fileSaysHidden) {
          try { RestoreOriginalWorkArea(); } catch {}
          try { SetNativeTaskbarSuppression(false, false); } catch {}
          if (fileSaysHidden && _hasOrigAppBarState) {
            try { SetAllTaskbarsAutoHide((_origAppBarState & 1) != 0); } catch {}
          } else if (fileSaysHidden && wasAhFromFile) {
            try { SetAllTaskbarsAutoHide(true); } catch {}
          }
          try {
            File.WriteAllText(recPath, "{\"nativeHidden\":false,\"wasAutoHide\":false,\"restoredBy\":\"sentinel\"}");
          } catch {}
        }
        try { System.Environment.Exit(0); } catch {}
      });
      t.IsBackground = true;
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
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);
    public static bool Covers() {
      IntPtr old = IntPtr.Zero;
      try { old = SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
      try {
        IntPtr h = GetForegroundWindow(); if (h == IntPtr.Zero) return false;
        var sb = new System.Text.StringBuilder(64); GetClassName(h, sb, 64); string c = sb.ToString();
        if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd") return false;
        INFO i = new INFO(); i.Size = Marshal.SizeOf(typeof(INFO));
        if (!GetMonitorInfo(MonitorFromWindow(h, 2), ref i)) return false;
        RECT r; if (!GetWindowRect(h, out r)) return false;
        return r.L <= i.Monitor.L + 2 && r.T <= i.Monitor.T + 2 && r.R >= i.Monitor.R - 2 && r.B >= i.Monitor.B - 2;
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
'@
[TwoCode.Front]::SetNativeTaskbarSuppression($true, $true)
Start-Sleep -Milliseconds 100
[TwoCode.Front]::StoreOriginalWorkArea()
[int[]]$arr = @(0,0,1920,1016)
Write-Output ('RES=' + [TwoCode.Front]::SetDesktopWorkAreas($arr))
Start-Sleep -Milliseconds 150
