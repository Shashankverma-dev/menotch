param(
  [int]$ParentPid = 0
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Say($o) {
  [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 6))
  [Console]::Out.Flush()
}

function Reply([string]$reqId, [bool]$ok, $data = $null, [string]$reason = '', [string]$status = '') {
  if ([string]::IsNullOrWhiteSpace($reqId)) { return }
  $st = if (-not [string]::IsNullOrEmpty($status)) { $status } elseif ($ok) { 'completed' } else { 'rejected' }
  Say @{ reply = @{ reqId = $reqId; ok = $ok; status = $st; reason = $reason; data = $data } }
}

$fastCode = @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

namespace TwoCodeFast {
  public static class ShellOps {
    public static int ParentPid = 0;

    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] public struct INFO { public int Size; public RECT Monitor; public RECT Work; public uint Flags; }
    [StructLayout(LayoutKind.Sequential)] public struct WINDOWPLACEMENT {
      public int length;
      public int flags;
      public int showCmd;
      public POINT ptMinPosition;
      public POINT ptMaxPosition;
      public RECT rcNormalPosition;
    }

    // Official Microsoft Win32 INPUT layout (winuser.h):
    // 40 bytes on x64 (4B type + 4B pad + 32B union), 28 bytes on x86 (4B type + 24B union)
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

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct SHELLEXECUTEINFO {
      public int cbSize;
      public uint fMask;
      public IntPtr hwnd;
      public string lpVerb;
      public string lpFile;
      public string lpParameters;
      public string lpDirectory;
      public int nShow;
      public IntPtr hInstApp;
      public IntPtr lpIDList;
      public string lpClass;
      public IntPtr hkeyClass;
      public uint dwHotKey;
      public IntPtr hMonitor;
      public IntPtr hProcess;
    }

    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsHungAppWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hWnd, uint gaFlags);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int dwProcessId);
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
    [DllImport("user32.dll")] public static extern bool GetWindowPlacement(IntPtr hWnd, ref WINDOWPLACEMENT lpwndpl);
    [DllImport("user32.dll", SetLastError = true)] public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string win);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr childAfter, string cls, string win);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] public static extern IntPtr MonitorFromPoint(POINT pt, uint dwFlags);
    [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr hWnd, uint dwFlags);
    [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr hMonitor, ref INFO lpmi);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);
    [DllImport("user32.dll")] public static extern uint MapVirtualKeyW(uint uCode, uint uMapType);
    [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vKey);
    [DllImport("user32.dll", SetLastError = true)] public static extern IntPtr OpenDesktop(string lpszDesktop, uint dwFlags, bool fInherit, uint dwDesiredAccess);
    [DllImport("user32.dll", SetLastError = true)] public static extern bool SetThreadDesktop(IntPtr hDesktop);
    [DllImport("user32.dll")] public static extern bool CloseDesktop(IntPtr hDesktop);
    [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
    [DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern bool QueryFullProcessImageName(IntPtr h, uint flags, StringBuilder s, ref int size);
    [DllImport("kernel32.dll")] public static extern uint GetProcessId(IntPtr hProcess);
    [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern bool ShellExecuteExW(ref SHELLEXECUTEINFO lpExecInfo);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] public static extern IntPtr GetMenu(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern IntPtr GetSubMenu(IntPtr hMenu, int nPos);
    [DllImport("user32.dll")] public static extern int GetMenuItemCount(IntPtr hMenu);
    [DllImport("user32.dll")] public static extern uint GetMenuItemID(IntPtr hMenu, int nPos);
    [DllImport("user32.dll")] public static extern uint GetMenuState(IntPtr hMenu, uint uId, uint uFlags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetMenuString(IntPtr hMenu, uint uIDItem, StringBuilder lpString, int cchMax, uint flags);
    [DllImport("user32.dll")] public static extern IntPtr GetSystemMenu(IntPtr hWnd, bool bRevert);
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);
    [DllImport("powrprof.dll")] public static extern uint PowerSetActiveOverlayScheme(ref Guid OverlaySchemeGuid);
    [DllImport("powrprof.dll")] public static extern uint PowerGetActualOverlayScheme(out Guid ActualOverlayGuid);

    // Persistent STA worker attached to the Default interactive desktop (eliminates per-command thread/desktop churn)
    private sealed class WorkItem {
      public long DeadlineMs;
      public Func<long, object> Exec;
      public object Result;
      public Exception Error;
      public string Status = "not_dispatched";
      public readonly ManualResetEventSlim Done = new ManualResetEventSlim(false);
    }

    private static readonly object _qLock = new object();
    private static readonly Queue<WorkItem> _queue = new Queue<WorkItem>();
    private static readonly AutoResetEvent _wake = new AutoResetEvent(false);
    private static readonly Stopwatch _mono = Stopwatch.StartNew();
    private static volatile bool _stopping = false;
    private static Thread _workerThread = null;

    public static long MonoMs() { return _mono.ElapsedMilliseconds; }

    public static string GetStructDiagnosticsJson() {
      int szInput = Marshal.SizeOf(typeof(INPUT));
      int szMouse = Marshal.SizeOf(typeof(MOUSEINPUT));
      int szKeybd = Marshal.SizeOf(typeof(KEYBDINPUT));
      int szHw = Marshal.SizeOf(typeof(HARDWAREINPUT));
      int expected = (IntPtr.Size == 8) ? 40 : 28;
      bool valid = (szInput == expected);
      return "{\"is64Bit\":" + (Environment.Is64BitProcess ? "true" : "false") +
             ",\"ptrSize\":" + IntPtr.Size +
             ",\"sizeofInput\":" + szInput +
             ",\"expectedInput\":" + expected +
             ",\"sizeofMouseInput\":" + szMouse +
             ",\"sizeofKeybdInput\":" + szKeybd +
             ",\"sizeofHardwareInput\":" + szHw +
             ",\"valid\":" + (valid ? "true" : "false") + "}";
    }

    public static void StartDesktopWorker() {
      if (_workerThread != null) return;
      _stopping = false;
      _workerThread = new Thread(() => {
        IntPtr hDef = IntPtr.Zero;
        try {
          hDef = OpenDesktop("Default", 0, false, 0x01FF);
          if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);
        } catch {}
        try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
        try {
          while (!_stopping) {
            WorkItem item = null;
            lock (_qLock) {
              if (_queue.Count > 0) item = _queue.Dequeue();
            }
            if (item == null) {
              _wake.WaitOne(250);
              continue;
            }
            if (MonoMs() > item.DeadlineMs) {
              item.Status = "rejected_expired_before_dispatch";
              item.Done.Set();
              continue;
            }
            item.Status = "pending";
            try {
              item.Result = item.Exec(item.DeadlineMs);
              if (item.Status == "pending") item.Status = "completed";
            } catch (Exception ex) {
              item.Error = ex;
              item.Status = "rejected";
            } finally {
              item.Done.Set();
            }
          }
        } finally {
          if (hDef != IntPtr.Zero) {
            try { CloseDesktop(hDef); } catch {}
          }
        }
      });
      _workerThread.IsBackground = true;
      _workerThread.SetApartmentState(ApartmentState.STA);
      _workerThread.Start();
    }

    public static void StopDesktopWorker() {
      _stopping = true;
      try { _wake.Set(); } catch {}
      try { if (_workerThread != null) _workerThread.Join(350); } catch {}
      _workerThread = null;
    }

    private static string RunQueued(int budgetMs, Func<long, string> work, string fallbackStatus = "outcome_unknown") {
      StartDesktopWorker();
      var item = new WorkItem {
        DeadlineMs = MonoMs() + Math.Max(150, budgetMs),
        Exec = (dl) => work(dl)
      };
      lock (_qLock) {
        if (_queue.Count > 32) {
          return "err|rejected|worker_queue_saturated";
        }
        _queue.Enqueue(item);
      }
      _wake.Set();
      if (!item.Done.Wait(Math.Max(200, budgetMs + 150))) {
        return "err|" + fallbackStatus + "|worker_wait_timeout";
      }
      if (item.Error != null) return "err|rejected|" + item.Error.Message.Replace('|', '_');
      if (item.Status == "rejected_expired_before_dispatch") return "err|rejected|expired_before_dispatch";
      return (item.Result as string) ?? "err|outcome_unknown|null_result";
    }

    // Run blocking ShellExecuteExW off the foreground window-action queue so dock/Start clicks never stall behind app launch.
    private static string RunDedicatedSta(int budgetMs, Func<string> work, string fallbackStatus = "outcome_unknown") {
      string outRes = null;
      Exception outErr = null;
      var done = new ManualResetEventSlim(false);
      var t = new Thread(() => {
        IntPtr oldDpi = IntPtr.Zero;
        IntPtr hDef = IntPtr.Zero;
        try {
          try { oldDpi = SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
          hDef = OpenDesktop("Default", 0, false, 0x01FF);
          if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);
          outRes = work();
        } catch (Exception ex) {
          outErr = ex;
        } finally {
          if (oldDpi != IntPtr.Zero) { try { SetThreadDpiAwarenessContext(oldDpi); } catch {} }
          if (hDef != IntPtr.Zero) { try { CloseDesktop(hDef); } catch {} }
          try { done.Set(); } catch {}
        }
      });
      t.IsBackground = true;
      t.SetApartmentState(ApartmentState.STA);
      t.Start();
      if (!done.Wait(Math.Max(250, budgetMs))) {
        return "err|" + fallbackStatus + "|launch_wait_timeout";
      }
      if (outErr != null) return "err|rejected|" + outErr.Message.Replace('|', '_');
      return outRes ?? ("err|" + fallbackStatus + "|null_result");
    }

    private static bool IsCloakedWindow(IntPtr hWnd) {
      int cloaked = 0;
      try {
        if (DwmGetWindowAttribute(hWnd, 14, out cloaked, sizeof(int)) == 0 && cloaked != 0) return true;
      } catch {}
      return false;
    }

    private static string SnapshotTopLevelHwnds() {
      var list = new List<string>(64);
      try {
        EnumWindows((w, lp) => {
          if (w == IntPtr.Zero || !IsWindowVisible(w)) return true;
          if (GetWindow(w, 4) != IntPtr.Zero) return true; // skip owned tool/dialog windows
          uint pid = 0;
          GetWindowThreadProcessId(w, out pid);
          if (ParentPid > 0 && pid == (uint)ParentPid) return true;
          list.Add(w.ToInt64().ToString());
          return true;
        }, IntPtr.Zero);
      } catch {}
      return string.Join(",", list);
    }

    private static bool WaitUntil(Func<bool> pred, int maxMs, long deadlineMs) {
      if (pred()) return true;
      int budget = Math.Min(maxMs, (int)Math.Max(0, deadlineMs - MonoMs()));
      if (budget <= 0) return pred();
      var sw = Stopwatch.StartNew();
      while (sw.ElapsedMilliseconds < budget && MonoMs() < deadlineMs) {
        Thread.Sleep(2);
        if (pred()) return true;
      }
      return pred();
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

    private static bool IsProtectedSystemOrOwnWindow(IntPtr hWnd, out string reason) {
      reason = "";
      if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) { reason = "invalid_hwnd"; return true; }
      uint pid = 0;
      GetWindowThreadProcessId(hWnd, out pid);
      if (ParentPid > 0 && pid == (uint)ParentPid) { reason = "own_process_window"; return true; }
      var sbC = new StringBuilder(128);
      if (GetClassName(hWnd, sbC, 128) > 0) {
        string cls = sbC.ToString();
        if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd" ||
            cls == "EdgeUiInputTopWndClass" || cls == "Windows.UI.Core.CoreWindow" || cls == "TopLevelWindowForOverflowXamlIsland") {
          reason = "protected_system_window";
          return true;
        }
      }
      var sbT = new StringBuilder(256);
      GetWindowText(hWnd, sbT, 256);
      string title = sbT.ToString().Trim();
      if (title == "Program Manager" || title == "Windows Input Experience" || title == "MeNotch Custom Taskbar Dock" || title == "MeNotch") {
        reason = "protected_system_title";
        return true;
      }
      return false;
    }

    private static bool ResolveSafeTargetWindow(IntPtr hWnd, out IntPtr targetHwnd, out string reason) {
      targetHwnd = IntPtr.Zero;
      reason = "";
      if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) { reason = "invalid_hwnd"; return false; }
      IntPtr root = GetAncestor(hWnd, 2);
      IntPtr candidate = (root != IntPtr.Zero && IsWindow(root)) ? root : hWnd;
      if (IsProtectedSystemOrOwnWindow(candidate, out reason)) return false;
      targetHwnd = candidate;
      return true;
    }

    private static bool ForceForeground(IntPtr hWnd, long deadlineMs) {
      if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return false;
      try {
        IntPtr root = GetAncestor(hWnd, 2);
        if (root != IntPtr.Zero && IsWindow(root)) hWnd = root;
        if (IsTargetForeground(hWnd)) return true;

        AllowSetForegroundWindow(-1);
        SetForegroundWindow(hWnd);
        BringWindowToTop(hWnd);
        if (IsTargetForeground(hWnd)) return true;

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
        if (WaitUntil(() => IsTargetForeground(hWnd), 24, deadlineMs)) return true;

        if (!targetHung && MonoMs() < deadlineMs) {
          SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0043); // HWND_TOP | SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW
          SetForegroundWindow(hWnd);
          BringWindowToTop(hWnd);
          return WaitUntil(() => IsTargetForeground(hWnd), 24, deadlineMs);
        }
        return IsTargetForeground(hWnd);
      } catch {
        return false;
      }
    }

    public static string ExecuteWindowActionDetailed(string action, IntPtr hWnd) {
      return RunQueued(1200, (deadlineMs) => {
        IntPtr target;
        string localReason = "";
        if (!ResolveSafeTargetWindow(hWnd, out target, out localReason)) {
          return "err|rejected|" + localReason + "||false";
        }
        if (action == "close") {
          bool sent = PostMessage(target, 0x0010, IntPtr.Zero, IntPtr.Zero);
          if (!sent) {
            int err = Marshal.GetLastWin32Error();
            sent = PostMessage(target, 0x0112, new IntPtr(0xF060), IntPtr.Zero);
            int err2 = sent ? 0 : Marshal.GetLastWin32Error();
            if (!sent && (err == 5 || err2 == 5)) localReason = "elevated_target_uipi_blocked";
          }
          if (!sent) return "err|rejected|" + (string.IsNullOrEmpty(localReason) ? "close_post_failed" : localReason) + "||false";
          bool gone = WaitUntil(() => !IsWindow(target), 120, deadlineMs);
          if (gone) return "ok|completed||closed|false";
          return "ok|completed||closing|false";
        }

        bool targetHung = IsHungAppWindow(target);
        int primaryWaitMs = targetHung ? 15 : 140;
        int fallbackWaitMs = targetHung ? 10 : 100;

        if (action == "toggle") {
          if (IsIconic(target)) {
            ShowWindowAsync(target, 9);
            if (!WaitUntil(() => !IsIconic(target), primaryWaitMs, deadlineMs) && !targetHung && MonoMs() < deadlineMs) {
              PostMessage(target, 0x0112, new IntPtr(0xF120), IntPtr.Zero);
              WaitUntil(() => !IsIconic(target), fallbackWaitMs, deadlineMs);
            }
            if (!IsWindow(target)) {
              return "err|rejected|window_closed_during_restore||false";
            }
            if (IsIconic(target)) {
              return "err|confirmation_timed_out|" + (targetHung ? "target_not_responding" : "restore_not_confirmed") + "|minimized|false";
            }
            bool fgOk = ForceForeground(target, deadlineMs);
            string st = IsZoomed(target) ? "maximized" : (fgOk ? "focused" : "restored");
            return "ok|completed|" + (fgOk ? "" : "restored_focus_restricted") + "|" + st + "|" + (fgOk ? "true" : "false");
          }
          if (IsTargetForeground(target)) {
            ShowWindowAsync(target, 6);
            if (!WaitUntil(() => IsIconic(target), primaryWaitMs, deadlineMs) && !targetHung && MonoMs() < deadlineMs) {
              bool pmOk = PostMessage(target, 0x0112, new IntPtr(0xF020), IntPtr.Zero);
              int err = Marshal.GetLastWin32Error();
              WaitUntil(() => IsIconic(target), fallbackWaitMs, deadlineMs);
              if (!IsIconic(target) && !pmOk && err == 5) localReason = "elevated_target_uipi_blocked";
            }
            if (IsIconic(target)) return "ok|completed||minimized|false";
            return "err|" + (string.IsNullOrEmpty(localReason) ? "confirmation_timed_out" : "rejected") + "|" +
                   (string.IsNullOrEmpty(localReason) ? (targetHung ? "target_not_responding" : "minimize_not_confirmed") : localReason) + "|visible|false";
          }
          bool focused = !IsIconic(target) && ForceForeground(target, deadlineMs);
          if (focused) {
            string st = IsZoomed(target) ? "maximized" : "focused";
            return "ok|completed||" + st + "|true";
          }
          return "err|rejected|" + (targetHung ? "target_not_responding" : "focus_blocked_by_os") + "|" + (IsZoomed(target) ? "maximized" : "visible") + "|false";
        }

        if (action == "focus") {
          bool wasMin = IsIconic(target);
          if (wasMin) {
            ShowWindowAsync(target, 9);
            if (!WaitUntil(() => !IsIconic(target), primaryWaitMs, deadlineMs) && !targetHung && MonoMs() < deadlineMs) {
              PostMessage(target, 0x0112, new IntPtr(0xF120), IntPtr.Zero);
              WaitUntil(() => !IsIconic(target), fallbackWaitMs, deadlineMs);
            }
            if (IsIconic(target)) {
              return "err|confirmation_timed_out|" + (targetHung ? "target_not_responding" : "restore_not_confirmed") + "|minimized|false";
            }
          }
          bool fgOk = ForceForeground(target, deadlineMs);
          if (!wasMin && !fgOk) {
            return "err|rejected|" + (targetHung ? "target_not_responding" : "focus_blocked_by_os") + "|" + (IsZoomed(target) ? "maximized" : "visible") + "|false";
          }
          string st = IsZoomed(target) ? "maximized" : (fgOk ? "focused" : "restored");
          return "ok|completed|" + (fgOk ? "" : "restored_focus_restricted") + "|" + st + "|" + (fgOk ? "true" : "false");
        }

        if (action == "min") {
          if (!IsIconic(target)) {
            bool swOk = ShowWindowAsync(target, 6);
            if (!WaitUntil(() => IsIconic(target), primaryWaitMs, deadlineMs) && !targetHung && MonoMs() < deadlineMs) {
              bool pmOk = PostMessage(target, 0x0112, new IntPtr(0xF020), IntPtr.Zero);
              int err = Marshal.GetLastWin32Error();
              WaitUntil(() => IsIconic(target), fallbackWaitMs, deadlineMs);
              if (!IsIconic(target) && !pmOk && !swOk && err == 5) localReason = "elevated_target_uipi_blocked";
            }
          }
          if (IsIconic(target)) return "ok|completed||minimized|false";
          return "err|" + (string.IsNullOrEmpty(localReason) ? "confirmation_timed_out" : "rejected") + "|" +
                 (string.IsNullOrEmpty(localReason) ? (targetHung ? "target_not_responding" : "minimize_not_confirmed") : localReason) + "|visible|false";
        }

        if (action == "max") {
          if (IsIconic(target)) {
            ShowWindowAsync(target, 9);
            if (!WaitUntil(() => !IsIconic(target), primaryWaitMs, deadlineMs) && !targetHung && MonoMs() < deadlineMs) {
              PostMessage(target, 0x0112, new IntPtr(0xF120), IntPtr.Zero);
              WaitUntil(() => !IsIconic(target), fallbackWaitMs, deadlineMs);
            }
          }
          if (!IsZoomed(target)) {
            bool swOk = ShowWindowAsync(target, 3);
            if (!WaitUntil(() => IsZoomed(target), targetHung ? 15 : 150, deadlineMs) && !targetHung && MonoMs() < deadlineMs) {
              bool pmOk = PostMessage(target, 0x0112, new IntPtr(0xF030), IntPtr.Zero);
              int err = Marshal.GetLastWin32Error();
              WaitUntil(() => IsZoomed(target), 110, deadlineMs);
              if (!IsZoomed(target) && !pmOk && !swOk && err == 5) localReason = "elevated_target_uipi_blocked";
            }
          }
          bool fgOk = ForceForeground(target, deadlineMs);
          if (IsZoomed(target)) {
            return "ok|completed|" + (fgOk ? "" : "maximized_focus_restricted") + "|maximized|" + (fgOk ? "true" : "false");
          }
          return "err|" + (string.IsNullOrEmpty(localReason) ? "confirmation_timed_out" : "rejected") + "|" +
                 (string.IsNullOrEmpty(localReason) ? (targetHung ? "target_not_responding" : "maximize_not_supported") : localReason) + "|visible|" + (fgOk ? "true" : "false");
        }

        if (action == "restore") {
          bool wasIconic = IsIconic(target);
          bool wasZoomed = IsZoomed(target);
          // Un-minimizing uses SW_RESTORE (9) to preserve WPF_RESTORETOMAXIMIZED; un-maximizing uses SW_SHOWNORMAL (1).
          ShowWindowAsync(target, wasIconic ? 9 : 1);
          Func<bool> restoredCheck = () => wasIconic ? !IsIconic(target) : (!wasZoomed || !IsZoomed(target));
          if (!WaitUntil(restoredCheck, primaryWaitMs, deadlineMs) && !targetHung && MonoMs() < deadlineMs) {
            PostMessage(target, 0x0112, new IntPtr(0xF120), IntPtr.Zero);
            WaitUntil(restoredCheck, fallbackWaitMs, deadlineMs);
          }
          if (IsIconic(target) || (!wasIconic && wasZoomed && IsZoomed(target))) {
            return "err|confirmation_timed_out|" + (targetHung ? "target_not_responding" : "restore_not_confirmed") + "|" + (IsIconic(target) ? "minimized" : "maximized") + "|false";
          }
          bool fgOk = ForceForeground(target, deadlineMs);
          string st = IsZoomed(target) ? "maximized" : "restored";
          return "ok|completed|" + (fgOk ? "" : "restored_focus_restricted") + "|" + st + "|" + (fgOk ? "true" : "false");
        }
        return "err|rejected|unknown_action||false";
      });
    }

    private static uint KeyFlags(byte vk, bool isUp) {
      uint f = isUp ? 2u : 0u;
      if (vk == 0x5B || vk == 0x5C || vk == 0x5D || vk == 0x2E || vk == 0x2D ||
          vk == 0x21 || vk == 0x22 || vk == 0x23 || vk == 0x24 ||
          (vk >= 0x25 && vk <= 0x28)) {
        f |= 0x0001u; // KEYEVENTF_EXTENDEDKEY
      }
      return f;
    }

    private static string DispatchWinChordRaw(byte[] vks, out uint sentCount) {
      sentCount = 0;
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
      if (sent == (uint)seq.Count) return "ok|";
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
      return "err|sendinput_err_" + err + "_sent_" + sent + "_of_" + seq.Count + "_cb_" + cbSize;
    }

    public static string SendWinChord(byte[] vks) {
      if (vks == null || vks.Length == 0) return "err|rejected|empty_keys";
      return RunQueued(900, (deadlineMs) => {
        uint sentCount;
        string d = DispatchWinChordRaw(vks, out sentCount);
        if (d.StartsWith("ok|")) return "ok|completed|sendinput";
        return "err|rejected|" + d.Substring(4);
      }, "rejected");
    }

    private static string GetProcessNameSafe(IntPtr hWnd) {
      if (hWnd == IntPtr.Zero) return "";
      uint pid = 0;
      GetWindowThreadProcessId(hWnd, out pid);
      if (pid == 0) return "";
      IntPtr h = OpenProcess(0x1000, false, pid);
      if (h == IntPtr.Zero) return "";
      try {
        var sb = new StringBuilder(512);
        int sz = sb.Capacity;
        if (QueryFullProcessImageName(h, 0, sb, ref sz)) {
          return System.IO.Path.GetFileNameWithoutExtension(sb.ToString()).ToLowerInvariant();
        }
      } catch {} finally { CloseHandle(h); }
      return "";
    }

    // Strictly detect StartMenuExperienceHost ONLY (do not conflate SearchHost / ShellExperienceHost)
    private static bool IsStartMenuForeground() {
      IntPtr fg = GetForegroundWindow();
      if (fg == IntPtr.Zero) return false;
      return GetProcessNameSafe(fg) == "startmenuexperiencehost";
    }

    private static bool IsStartMenuVisibleUncloaked() {
      bool found = false;
      try {
        EnumWindows((w, lp) => {
          if (w == IntPtr.Zero || !IsWindowVisible(w)) return true;
          if (IsCloakedWindow(w)) return true;
          if (GetProcessNameSafe(w) == "startmenuexperiencehost") {
            var sbC = new StringBuilder(64);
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
      return RunQueued(1500, (deadlineMs) => {
        bool wasStartOpen = IsStartMenuActive();
        // Dispatch ONE authoritative input toggle so we never double-toggle Start open then shut.
        uint sentCount = 0;
        string chordRes = DispatchWinChordRaw(new byte[] { 0x5B }, out sentCount);
        if (chordRes.StartsWith("ok|")) {
          if (WaitUntil(() => IsStartMenuActive() != wasStartOpen, 520, deadlineMs)) {
            return "ok|completed|" + (wasStartOpen ? "closed_winkey" : "opened_winkey");
          }
          return "err|confirmation_timed_out|start_winkey_dispatched_unconfirmed";
        }
        if (sentCount > 0) {
          return "err|rejected|" + chordRes.Substring(4);
        }
        // SendInput returned 0 / failed before queuing OS input; safe to attempt WM_SYSCOMMAND SC_TASKLIST once
        IntPtr shellWnd = FindWindow("Shell_TrayWnd", null);
        if (shellWnd != IntPtr.Zero && MonoMs() < deadlineMs) {
          uint expPid = 0;
          GetWindowThreadProcessId(shellWnd, out expPid);
          if (expPid != 0) AllowSetForegroundWindow((int)expPid);
          AllowSetForegroundWindow(-1);
          bool pmSent = PostMessage(shellWnd, 0x0112, new IntPtr(0xF130), IntPtr.Zero);
          if (pmSent) {
            if (WaitUntil(() => IsStartMenuActive() != wasStartOpen, 420, deadlineMs)) {
              return "ok|completed|" + (wasStartOpen ? "closed_syscommand" : "opened_syscommand");
            }
            return "err|confirmation_timed_out|start_syscommand_dispatched_unconfirmed";
          }
          int pmErr = Marshal.GetLastWin32Error();
          return "err|rejected|" + chordRes.Substring(4) + "_pm_" + pmErr;
        }
        return "err|rejected|" + chordRes.Substring(4);
      }, "confirmation_timed_out");
    }

    public static string LaunchWithMonitor(string file, string parameters, string directory, string verb, int targetX, int targetY, int showCmd) {
      return RunDedicatedSta(2400, () => {
        try {
          AllowSetForegroundWindow(-1);
          string preHwnds = SnapshotTopLevelHwnds();
          IntPtr hMon = MonitorFromPoint(new POINT { X = targetX, Y = targetY }, 2);
          SHELLEXECUTEINFO sei = new SHELLEXECUTEINFO();
          sei.cbSize = Marshal.SizeOf(typeof(SHELLEXECUTEINFO));
          // SEE_MASK_HMONITOR (0x00200000) | SEE_MASK_FLAG_NO_UI (0x00000400) | SEE_MASK_NOASYNC (0x00000100) | SEE_MASK_NOCLOSEPROCESS (0x00000040)
          sei.fMask = 0x00200000u | 0x00000400u | 0x00000100u | 0x00000040u;
          sei.lpVerb = string.IsNullOrEmpty(verb) ? null : verb;
          sei.lpFile = file;
          sei.lpParameters = string.IsNullOrEmpty(parameters) ? null : parameters;
          sei.lpDirectory = string.IsNullOrEmpty(directory) ? null : directory;
          sei.nShow = showCmd > 0 ? showCmd : 1;
          sei.hMonitor = hMon;
          bool ok = ShellExecuteExW(ref sei);
          uint pid = 0;
          if (sei.hProcess != IntPtr.Zero) {
            try { pid = GetProcessId(sei.hProcess); } catch {}
            try { CloseHandle(sei.hProcess); } catch {}
          }
          if (!ok) return "err|rejected|shellexecute_err_" + Marshal.GetLastWin32Error() + "|0|" + hMon.ToInt64() + "|" + preHwnds;
          return "ok|completed|" + ((hMon != IntPtr.Zero) ? "shellexecute_hmonitor" : "shellexecute_ok") + "|" + pid + "|" + hMon.ToInt64() + "|" + preHwnds;
        } catch (Exception ex) {
          return "err|rejected|" + ex.Message.Replace('|', '_') + "|0|0|";
        }
      }, "outcome_unknown");
    }

    public static string MoveNewWindowToMonitor(IntPtr hWnd, int workL, int workT, int workW, int workH) {
      return RunQueued(950, (deadlineMs) => {
        IntPtr target;
        string why = "";
        if (!ResolveSafeTargetWindow(hWnd, out target, out why)) return "err|rejected|" + why;
        if (IsIconic(target)) return "err|rejected|minimized";
        if (IsCloakedWindow(target)) return "err|rejected|cloaked";
        if (GetWindow(target, 4) != IntPtr.Zero) return "err|rejected|owned_window";
        IntPtr hCurMon = MonitorFromWindow(target, 2);
        IntPtr hDstMon = MonitorFromPoint(new POINT { X = workL + Math.Max(1, workW / 2), Y = workT + Math.Max(1, workH / 2) }, 2);
        if (hCurMon != IntPtr.Zero && hDstMon != IntPtr.Zero && hCurMon == hDstMon) {
          return "ok|completed|already_on_target_monitor";
        }
        bool wasMax = IsZoomed(target);
        INFO srcMi = new INFO();
        srcMi.Size = Marshal.SizeOf(typeof(INFO));
        bool hasSrcMi = (hCurMon != IntPtr.Zero && GetMonitorInfo(hCurMon, ref srcMi));
        RECT rc;
        if (!GetWindowRect(target, out rc)) return "err|rejected|getrect_failed";
        int curW = Math.Max(320, rc.R - rc.L);
        int curH = Math.Max(220, rc.B - rc.T);
        int relX = hasSrcMi ? (rc.L - srcMi.Work.L) : 48;
        int relY = hasSrcMi ? (rc.T - srcMi.Work.T) : 48;
        if (wasMax) {
          WINDOWPLACEMENT wp = new WINDOWPLACEMENT();
          wp.length = Marshal.SizeOf(typeof(WINDOWPLACEMENT));
          if (GetWindowPlacement(target, ref wp) && wp.rcNormalPosition.R > wp.rcNormalPosition.L && wp.rcNormalPosition.B > wp.rcNormalPosition.T) {
            curW = Math.Max(320, wp.rcNormalPosition.R - wp.rcNormalPosition.L);
            curH = Math.Max(220, wp.rcNormalPosition.B - wp.rcNormalPosition.T);
          }
          ShowWindowAsync(target, 9);
          WaitUntil(() => !IsZoomed(target), 120, deadlineMs);
          if (GetWindowRect(target, out rc)) {
            curW = Math.Max(320, rc.R - rc.L);
            curH = Math.Max(220, rc.B - rc.T);
            if (hasSrcMi) {
              relX = rc.L - srcMi.Work.L;
              relY = rc.T - srcMi.Work.T;
            }
          }
        }
        int dstW = curW > workW ? Math.Max(320, workW) : curW;
        int dstH = curH > workH ? Math.Max(220, workH) : curH;
        int maxOffX = Math.Max(0, workW - dstW);
        int maxOffY = Math.Max(0, workH - dstH);
        int offX = hasSrcMi ? Math.Max(0, Math.Min(maxOffX, relX)) : Math.Max(0, maxOffX / 2);
        int offY = hasSrcMi ? Math.Max(0, Math.Min(maxOffY, relY)) : Math.Max(0, maxOffY / 2);
        int dstX = workL + offX;
        int dstY = workT + offY;
        bool ok = SetWindowPos(target, IntPtr.Zero, dstX, dstY, dstW, dstH, 0x0014); // SWP_NOZORDER | SWP_NOACTIVATE
        if (ok && wasMax) ShowWindowAsync(target, 3);
        if (!ok) return "err|rejected|setwindowpos_failed";
        return "ok|completed|" + (wasMax ? "moved_and_remaximized" : "moved_to_target_monitor");
      }, "outcome_unknown");
    }

    private static string GetProcessPathSafe(IntPtr hWnd) {
      if (hWnd == IntPtr.Zero) return "";
      uint pid = 0;
      GetWindowThreadProcessId(hWnd, out pid);
      if (pid == 0) return "";
      IntPtr h = OpenProcess(0x1000, false, pid);
      if (h == IntPtr.Zero) return "";
      try {
        var sb = new StringBuilder(512);
        int sz = sb.Capacity;
        if (QueryFullProcessImageName(h, 0, sb, ref sz)) {
          return sb.ToString();
        }
      } catch {} finally { CloseHandle(h); }
      return "";
    }

    private static string StripMenuMnemonic(string raw) {
      if (string.IsNullOrEmpty(raw)) return "";
      var sb = new StringBuilder(raw.Length);
      for (int i = 0; i < raw.Length; i++) {
        if (raw[i] == '&') {
          if (i + 1 < raw.Length && raw[i + 1] == '&') { sb.Append('&'); i++; }
          continue;
        }
        sb.Append(raw[i]);
      }
      return sb.ToString().Trim();
    }

    public static string InspectFrontMenuJson(IntPtr requestedHwnd) {
      var resDict = new Dictionary<string, object>();
      var js = new JavaScriptSerializer();
      string outcome = RunQueued(650, (deadlineMs) => {
        IntPtr candidate = requestedHwnd;
        if (candidate == IntPtr.Zero || !IsWindow(candidate)) {
          candidate = GetForegroundWindow();
        }
        IntPtr target = IntPtr.Zero;
        string why = "";
        if (!ResolveSafeTargetWindow(candidate, out target, out why)) {
          resDict["hasTarget"] = false;
          resDict["reason"] = why;
          resDict["capabilities"] = new Dictionary<string, object>();
          resDict["nativeMenus"] = new Dictionary<string, object>();
          return "ok|completed|no_external_target";
        }
        var sbTitle = new StringBuilder(256);
        GetWindowText(target, sbTitle, 256);
        string title = sbTitle.ToString().Trim();
        string procName = GetProcessNameSafe(target);
        string exePath = GetProcessPathSafe(target);
        bool isMin = IsIconic(target);
        bool isMax = IsZoomed(target);
        bool isHung = IsHungAppWindow(target);
        int style = GetWindowLong(target, -16);
        bool canMin = (style & 0x00020000) != 0;
        bool canMax = (style & 0x00010000) != 0;
        bool canSize = (style & 0x00040000) != 0;
        bool canClose = true;
        try {
          IntPtr sysMenu = GetSystemMenu(target, false);
          if (sysMenu != IntPtr.Zero) {
            uint closeState = GetMenuState(sysMenu, 0xF060u, 0u); // SC_CLOSE, MF_BYCOMMAND
            if (closeState != 0xFFFFFFFFu && (closeState & 0x00000003u) != 0) canClose = false;
          }
        } catch {}

        var nativeMenus = new Dictionary<string, object>();
        bool hasNativeMenu = false;
        if (!isHung) {
          try {
            IntPtr hMenu = GetMenu(target);
            if (hMenu != IntPtr.Zero) {
              int topCount = GetMenuItemCount(hMenu);
              if (topCount > 0 && topCount <= 24) {
                for (int i = 0; i < topCount; i++) {
                  var sbTop = new StringBuilder(128);
                  if (GetMenuString(hMenu, (uint)i, sbTop, 128, 0x0400u) <= 0) continue; // MF_BYPOSITION
                  string topName = StripMenuMnemonic(sbTop.ToString()).TrimEnd(':');
                  string topKey = topName.ToLowerInvariant();
                  string mappedSlot = null;
                  if (topKey == "file") mappedSlot = "file";
                  else if (topKey == "edit") mappedSlot = "edit";
                  else if (topKey == "view") mappedSlot = "view";
                  else if (topKey == "window" || topKey == "windows") mappedSlot = "window";
                  else if (topKey == "help") mappedSlot = "help";
                  if (mappedSlot == null) continue;
                  IntPtr hSub = GetSubMenu(hMenu, i);
                  if (hSub == IntPtr.Zero) continue;
                  int subCount = GetMenuItemCount(hSub);
                  if (subCount <= 0) continue;
                  var items = new List<Dictionary<string, object>>();
                  for (int j = 0; j < subCount && items.Count < 18; j++) {
                    uint st = GetMenuState(hSub, (uint)j, 0x0400u);
                    if ((st & 0x00000800u) != 0) { // MF_SEPARATOR
                      if (items.Count > 0 && !items[items.Count - 1].ContainsKey("separator")) {
                        items.Add(new Dictionary<string, object> { { "separator", true } });
                      }
                      continue;
                    }
                    uint cmdId = GetMenuItemID(hSub, j);
                    var sbSub = new StringBuilder(160);
                    if (GetMenuString(hSub, (uint)j, sbSub, 160, 0x0400u) <= 0) continue;
                    string rawSub = sbSub.ToString();
                    string[] splitTab = rawSub.Split(new char[] { '\t' }, 2);
                    string lbl = StripMenuMnemonic(splitTab[0]);
                    if (string.IsNullOrEmpty(lbl)) continue;
                    string accel = (splitTab.Length > 1) ? splitTab[1].Trim() : "";
                    bool disabled = (st & 0x00000003u) != 0 || cmdId == 0xFFFFFFFFu || cmdId == 0u;
                    bool hasPopup = (st & 0x00000010u) != 0;
                    if (hasPopup && cmdId == 0xFFFFFFFFu) continue;
                    items.Add(new Dictionary<string, object> {
                      { "label", lbl },
                      { "shortcut", accel },
                      { "cmdId", (long)cmdId },
                      { "disabled", disabled },
                      { "checked", (st & 0x00000008u) != 0 }
                    });
                  }
                  while (items.Count > 0 && items[items.Count - 1].ContainsKey("separator")) {
                    items.RemoveAt(items.Count - 1);
                  }
                  if (items.Count > 0) {
                    nativeMenus[mappedSlot] = items;
                    hasNativeMenu = true;
                  }
                }
              }
            }
          } catch {}
        }

        resDict["hasTarget"] = true;
        resDict["hwnd"] = target.ToInt64().ToString();
        resDict["title"] = title;
        resDict["processName"] = procName;
        resDict["exePath"] = exePath;
        resDict["hasNativeMenu"] = hasNativeMenu;
        resDict["capabilities"] = new Dictionary<string, object> {
          { "isMinimized", isMin },
          { "isMaximized", isMax },
          { "isHung", isHung },
          { "canMinimize", canMin },
          { "canMaximize", canMax },
          { "canResize", canSize },
          { "canClose", canClose },
          { "canReceiveShortcuts", !isHung && !isMin && IsWindowVisible(target) }
        };
        resDict["nativeMenus"] = nativeMenus;
        return "ok|completed|inspected";
      }, "rejected");
      if (!resDict.ContainsKey("hasTarget")) {
        resDict["hasTarget"] = false;
        resDict["reason"] = outcome;
        resDict["capabilities"] = new Dictionary<string, object>();
        resDict["nativeMenus"] = new Dictionary<string, object>();
      }
      return js.Serialize(resDict);
    }

    public static string InvokeFrontMenuCommand(IntPtr hWnd, uint cmdId) {
      return RunQueued(900, (deadlineMs) => {
        IntPtr target;
        string why = "";
        if (!ResolveSafeTargetWindow(hWnd, out target, out why)) return "err|rejected|" + why;
        if (IsHungAppWindow(target)) return "err|rejected|target_not_responding";
        if (IsIconic(target)) {
          ShowWindowAsync(target, 9);
          WaitUntil(() => !IsIconic(target), 120, deadlineMs);
        }
        ForceForeground(target, deadlineMs);
        bool sent = PostMessage(target, 0x0111, new IntPtr((long)cmdId), IntPtr.Zero); // WM_COMMAND
        if (!sent) {
          int err = Marshal.GetLastWin32Error();
          return "err|rejected|" + (err == 5 ? "elevated_target_uipi_blocked" : "wm_command_failed_" + err);
        }
        return "ok|completed|wm_command_sent";
      }, "rejected");
    }

    public static string SendTargetKeyChord(IntPtr hWnd, byte[] vks) {
      if (vks == null || vks.Length == 0) return "err|rejected|empty_keys";
      return RunQueued(1000, (deadlineMs) => {
        IntPtr target;
        string why = "";
        if (!ResolveSafeTargetWindow(hWnd, out target, out why)) return "err|rejected|" + why;
        if (IsHungAppWindow(target)) return "err|rejected|target_not_responding";
        if (IsIconic(target)) {
          ShowWindowAsync(target, 9);
          WaitUntil(() => !IsIconic(target), 140, deadlineMs);
        }
        bool fgOk = ForceForeground(target, deadlineMs);
        if (!fgOk) return "err|rejected|focus_blocked_by_os";
        uint sentCount;
        string d = DispatchWinChordRaw(vks, out sentCount);
        if (d.StartsWith("ok|")) return "ok|completed|sendinput_target";
        return "err|rejected|" + d.Substring(4);
      }, "rejected");
    }
  }
}
"@

Add-Type -AssemblyName System.Web.Extensions -ErrorAction SilentlyContinue
Add-Type -ReferencedAssemblies 'System.Web.Extensions' -TypeDefinition $fastCode -Language CSharp
[TwoCodeFast.ShellOps]::ParentPid = $ParentPid
[TwoCodeFast.ShellOps]::StartDesktopWorker()

if ($ParentPid -gt 0) {
  $sentinel = New-Object System.Threading.Thread([System.Threading.ThreadStart]{
    try {
      $p = [System.Diagnostics.Process]::GetProcessById($ParentPid)
      while (-not $p.HasExited) {
        if ($p.WaitForExit(300)) { break }
        try { $p.Refresh() } catch { break }
      }
    } catch {}
    try { [TwoCodeFast.ShellOps]::StopDesktopWorker() } catch {}
    try { [System.Environment]::Exit(0) } catch {}
  })
  $sentinel.IsBackground = $false
  $sentinel.Start()
}

$script:shellApp = $null
function Get-ShellCom {
  if ($null -eq $script:shellApp) {
    $script:shellApp = New-Object -ComObject Shell.Application
  }
  return $script:shellApp
}

$diagObj = ([TwoCodeFast.ShellOps]::GetStructDiagnosticsJson() | ConvertFrom-Json)
$reader = New-Object System.IO.StreamReader([Console]::OpenStandardInput())
Say @{ fast_worker_ready = $true; structDiag = $diagObj }

while ($true) {
  $line = $reader.ReadLine()
  if ($null -eq $line) { break }
  $trimmed = $line.Trim()
  if ([string]::IsNullOrEmpty($trimmed)) { continue }
  $reqId = ''
  if ($trimmed -match '^r\s+([^\s]+)\s+(.+)$') {
    $reqId = $matches[1]
    $trimmed = $matches[2].Trim()
  }
  $parts = $trimmed.Split(' ')
  $cmd = $parts[0]
  if ($cmd -eq 'quit') { break }

  if ($cmd -eq 'start_menu') {
    $seg = ([TwoCodeFast.ShellOps]::OpenStartMenu()).Split('|', 3)
    $ok = ($seg.Length -ge 1 -and $seg[0] -eq 'ok')
    $st = if ($seg.Length -ge 2) { $seg[1] } else { 'outcome_unknown' }
    $why = if ($seg.Length -ge 3) { $seg[2] } else { '' }
    Reply $reqId $ok @{ target = 'start-menu'; via = $why; status = $st } $(if ($ok) { '' } else { $why }) $st
    continue
  }

  if ($cmd -eq 'win_chord' -and $parts.Count -ge 2) {
    $vkList = New-Object System.Collections.Generic.List[byte]
    $vkList.Add([byte]0x5B)
    for ($i = 1; $i -lt $parts.Count; $i++) {
      $vkInt = 0
      if ([int]::TryParse($parts[$i], [ref]$vkInt) -and $vkInt -gt 0 -and $vkInt -lt 256) {
        $vkList.Add([byte]$vkInt)
      }
    }
    $seg = ([TwoCodeFast.ShellOps]::SendWinChord($vkList.ToArray())).Split('|', 3)
    $ok = ($seg.Length -ge 1 -and $seg[0] -eq 'ok')
    $st = if ($seg.Length -ge 2) { $seg[1] } else { 'rejected' }
    $why = if ($seg.Length -ge 3) { $seg[2] } else { '' }
    Reply $reqId $ok @{ target = 'win-chord'; status = $st } $(if ($ok) { '' } else { $why }) $st
    continue
  }

  if ($cmd -in @('task_view', 'power_menu', 'open_widgets', 'action_center')) {
    $vkMap = @{
      task_view     = @{ vk = [byte[]]@(0x5B, 0x09); target = 'task-view' }
      power_menu    = @{ vk = [byte[]]@(0x5B, 0x58); target = 'power-menu' }
      open_widgets  = @{ vk = [byte[]]@(0x5B, 0x57); target = 'widgets' }
      action_center = @{ vk = [byte[]]@(0x5B, 0x41); target = 'action-center' }
    }
    $entry = $vkMap[$cmd]
    $seg = ([TwoCodeFast.ShellOps]::SendWinChord($entry.vk)).Split('|', 3)
    $ok = ($seg.Length -ge 1 -and $seg[0] -eq 'ok')
    $st = if ($seg.Length -ge 2) { $seg[1] } else { 'rejected' }
    $why = if ($seg.Length -ge 3) { $seg[2] } else { '' }
    Reply $reqId $ok @{ target = $entry.target; status = $st } $(if ($ok) { '' } else { $why }) $st
    continue
  }

  if ($cmd -eq 'show_desktop') {
    $ok = $false; $why = ''
    try {
      (Get-ShellCom).ToggleDesktop()
      $ok = $true
    } catch {
      $why = $_.Exception.Message
    }
    Reply $reqId $ok @{ target = 'show-desktop' } $why $(if ($ok) { 'completed' } else { 'rejected' })
    continue
  }

  if ($cmd -in @('window_focus', 'window_min', 'window_max', 'window_restore', 'window_close', 'window_toggle') -and $parts.Count -ge 2) {
    $actMap = @{ window_focus = 'focus'; window_min = 'min'; window_max = 'max'; window_restore = 'restore'; window_close = 'close'; window_toggle = 'toggle' }
    $act = $actMap[$cmd]
    $waReqId = if ($parts.Count -ge 3) { $parts[2] } else { '' }
    $wOk = $false; $wStatus = 'rejected'; $wReason = ''; $wState = ''; $wFg = $false
    [int64]$hwndInt = 0
    if ([int64]::TryParse($parts[1], [ref]$hwndInt) -and $hwndInt -gt 0) {
      $seg = ([TwoCodeFast.ShellOps]::ExecuteWindowActionDetailed($act, [IntPtr]$hwndInt)).Split('|', 5)
      $wOk = ($seg.Length -ge 1 -and $seg[0] -eq 'ok')
      $wStatus = if ($seg.Length -ge 2 -and $seg[1]) { $seg[1] } elseif ($wOk) { 'completed' } else { 'rejected' }
      $wReason = if ($seg.Length -ge 3) { $seg[2] } else { '' }
      $wState = if ($seg.Length -ge 4) { $seg[3] } else { '' }
      $wFg = ($seg.Length -ge 5 -and $seg[4] -eq 'true')
    } else {
      $wReason = 'invalid_hwnd'
    }
    if ($waReqId) {
      Say @{ window_action_result = @{ reqId = $waReqId; action = $act; hwnd = $parts[1]; ok = $wOk; status = $wStatus; state = $wState; isForeground = $wFg; reason = $wReason } }
    }
    Reply $reqId $wOk @{ action = $act; hwnd = $parts[1]; ok = $wOk; status = $wStatus; state = $wState; isForeground = $wFg; reason = $wReason } $(if ($wOk) { '' } else { $wReason }) $wStatus
    continue
  }

  if ($cmd -eq 'launch_mon' -and $parts.Count -ge 2) {
    try {
      $json = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1]))
      $spec = $json | ConvertFrom-Json
      $seg = ([TwoCodeFast.ShellOps]::LaunchWithMonitor(
        [string]$spec.file,
        $(if ($spec.parameters) { [string]$spec.parameters } else { '' }),
        $(if ($spec.directory) { [string]$spec.directory } else { '' }),
        $(if ($spec.verb) { [string]$spec.verb } else { '' }),
        [int]$spec.x,
        [int]$spec.y,
        $(if ($spec.showCmd) { [int]$spec.showCmd } else { 1 })
      )).Split('|', 6)
      $ok = ($seg.Length -ge 1 -and $seg[0] -eq 'ok')
      $st = if ($seg.Length -ge 2) { $seg[1] } else { 'rejected' }
      $why = if ($seg.Length -ge 3) { $seg[2] } else { '' }
      $pidOut = if ($seg.Length -ge 4) { [uint32]$seg[3] } else { 0 }
      $hMonOut = if ($seg.Length -ge 5) { $seg[4] } else { '0' }
      $preHwndsRaw = if ($seg.Length -ge 6) { [string]$seg[5] } else { '' }
      $preHwndsOut = if ($preHwndsRaw) { @($preHwndsRaw.Split(',') | Where-Object { $_ }) } else { @() }
      Reply $reqId $ok @{ target = [string]$spec.file; via = $why; pid = $pidOut; hMonitor = $hMonOut; preHwnds = $preHwndsOut; status = $st } $(if ($ok) { '' } else { $why }) $st
    } catch {
      Reply $reqId $false $null $_.Exception.Message 'rejected'
    }
    continue
  }

  if ($cmd -eq 'move_new_window' -and $parts.Count -ge 6) {
    [int64]$hwndInt = 0
    if ([int64]::TryParse($parts[1], [ref]$hwndInt) -and $hwndInt -gt 0) {
      $seg = ([TwoCodeFast.ShellOps]::MoveNewWindowToMonitor([IntPtr]$hwndInt, [int]$parts[2], [int]$parts[3], [int]$parts[4], [int]$parts[5])).Split('|', 3)
      $ok = ($seg.Length -ge 1 -and $seg[0] -eq 'ok')
      $st = if ($seg.Length -ge 2) { $seg[1] } else { 'rejected' }
      $why = if ($seg.Length -ge 3) { $seg[2] } else { '' }
      Reply $reqId $ok @{ hwnd = $parts[1]; moved = $ok; reason = $why; status = $st } $(if ($ok) { '' } else { $why }) $st
    } else {
      Reply $reqId $false $null 'invalid_hwnd' 'rejected'
    }
    continue
  }

  if ($cmd -eq 'front_menu_inspect') {
    [int64]$hwndInt = 0
    if ($parts.Count -ge 2) { [void][int64]::TryParse($parts[1], [ref]$hwndInt) }
    try {
      $jsonOut = [TwoCodeFast.ShellOps]::InspectFrontMenuJson([IntPtr]$hwndInt)
      $parsedOut = $jsonOut | ConvertFrom-Json
      Reply $reqId $true $parsedOut '' 'completed'
    } catch {
      Reply $reqId $false $null $_.Exception.Message 'rejected'
    }
    continue
  }

  if ($cmd -eq 'front_menu_cmd' -and $parts.Count -ge 3) {
    [int64]$hwndInt = 0; [uint32]$cmdIdVal = 0
    if ([int64]::TryParse($parts[1], [ref]$hwndInt) -and $hwndInt -gt 0 -and [uint32]::TryParse($parts[2], [ref]$cmdIdVal) -and $cmdIdVal -gt 0) {
      $seg = ([TwoCodeFast.ShellOps]::InvokeFrontMenuCommand([IntPtr]$hwndInt, $cmdIdVal)).Split('|', 3)
      $ok = ($seg.Length -ge 1 -and $seg[0] -eq 'ok')
      $st = if ($seg.Length -ge 2) { $seg[1] } else { 'rejected' }
      $why = if ($seg.Length -ge 3) { $seg[2] } else { '' }
      Reply $reqId $ok @{ hwnd = $parts[1]; cmdId = $cmdIdVal; status = $st } $(if ($ok) { '' } else { $why }) $st
    } else {
      Reply $reqId $false $null 'invalid_front_menu_cmd' 'rejected'
    }
    continue
  }

  if ($cmd -eq 'target_keys' -and $parts.Count -ge 3) {
    [int64]$hwndInt = 0
    if ([int64]::TryParse($parts[1], [ref]$hwndInt) -and $hwndInt -gt 0) {
      $vkList = New-Object System.Collections.Generic.List[byte]
      for ($i = 2; $i -lt $parts.Count; $i++) {
        $vkInt = 0
        if ([int]::TryParse($parts[$i], [ref]$vkInt) -and $vkInt -gt 0 -and $vkInt -lt 256) {
          $vkList.Add([byte]$vkInt)
        }
      }
      $seg = ([TwoCodeFast.ShellOps]::SendTargetKeyChord([IntPtr]$hwndInt, $vkList.ToArray())).Split('|', 3)
      $ok = ($seg.Length -ge 1 -and $seg[0] -eq 'ok')
      $st = if ($seg.Length -ge 2) { $seg[1] } else { 'rejected' }
      $why = if ($seg.Length -ge 3) { $seg[2] } else { '' }
      Reply $reqId $ok @{ hwnd = $parts[1]; status = $st } $(if ($ok) { '' } else { $why }) $st
    } else {
      Reply $reqId $false $null 'invalid_hwnd' 'rejected'
    }
    continue
  }

  if ($cmd -eq 'nl_get' -or ($cmd -eq 'nl_set' -and $parts.Count -ge 2)) {
    try {
      $nlKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default`$windows.data.bluelightreduction.bluelightreductionstate\windows.data.bluelightreduction.bluelightreductionstate"
      $nlOk = $false
      $nlActive = $false
      if ($cmd -eq 'nl_get') {
        if (Test-Path -LiteralPath $nlKey) {
          $nlData = (Get-ItemProperty -LiteralPath $nlKey -Name "Data" -ErrorAction SilentlyContinue).Data
          if ($nlData -and $nlData.Length -ge 19) { $nlActive = ($nlData[18] -eq 0x15) }
          $nlOk = $true
        }
        Reply $reqId $nlOk @{ success = $nlOk; active = $nlActive } $(if ($nlOk) { '' } else { 'nightlight_unavailable' }) $(if ($nlOk) { 'completed' } else { 'rejected' })
      } else {
        if (Test-Path -LiteralPath $nlKey) {
          $data = (Get-ItemProperty -LiteralPath $nlKey -Name "Data" -ErrorAction Stop).Data
          if ($data -and $data.Length -ge 19) {
            $isEn = ($data[18] -eq 0x15)
            $req = $parts[1].ToLower().Trim()
            $target = if ($req -in @('on', 'true', '1')) { $true } elseif ($req -in @('off', 'false', '0')) { $false } else { -not $isEn }
            if ($target -eq $isEn) {
              $nlActive = $isEn; $nlOk = $true
            } else {
              if ($target) {
                $tailLen = [Math]::Max(0, $data.Length - 23)
                $newData = New-Object byte[] (25 + $tailLen)
                [Array]::Copy($data, 0, $newData, 0, [Math]::Min(22, $data.Length))
                if ($tailLen -gt 0) { [Array]::Copy($data, 23, $newData, 25, $tailLen) }
                $newData[18] = 0x15; $newData[23] = 0x10; $newData[24] = 0x00
              } else {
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
        Reply $reqId $nlOk @{ success = $nlOk; active = $nlActive } $(if ($nlOk) { '' } else { 'nightlight_unavailable' }) $(if ($nlOk) { 'completed' } else { 'rejected' })
      }
    } catch {
      Reply $reqId $false @{ success = $false; active = $false } $_.Exception.Message 'rejected'
    }
    continue
  }

  if ($cmd -eq 'dark_mode_get' -or ($cmd -eq 'dark_mode_set' -and $parts.Count -ge 2)) {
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
      if ($cmd -eq 'dark_mode_set') {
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
          [void][TwoCodeFast.ShellOps]::SendMessageTimeout([IntPtr]0xFFFF, 0x001A, [IntPtr]::Zero, $msgPtr, 2, 120, [ref]$tmp)
        } catch {} finally {
          if ($msgPtr -ne [IntPtr]::Zero) { [System.Runtime.InteropServices.Marshal]::FreeHGlobal($msgPtr) }
        }
      }
      Reply $reqId $true @{ ok = $true; dark = $isDark; systemDark = $isSysDark } '' 'completed'
    } catch {
      Reply $reqId $false @{ ok = $false; dark = $true } $_.Exception.Message 'rejected'
    }
    continue
  }

  if ($cmd -eq 'power_get' -or ($cmd -eq 'power_set' -and $parts.Count -ge 2)) {
    try {
      $bGuid = "961cc777-2547-4f9d-8174-7d86181b8a7a"
      $balGuid = "00000000-0000-0000-0000-000000000000"
      $pGuid = "ded574b5-45a0-4f42-8737-46345c09c238"
      $pmOk = $true
      $pmWhy = ''
      if ($cmd -eq 'power_set') {
        $pm = $parts[1].ToLower().Trim()
        $tg = if ($pm -in @('battery', 'saver')) { $bGuid } elseif ($pm -in @('performance', 'high')) { $pGuid } else { $balGuid }
        $g = [Guid]::Parse($tg)
        $rc = [TwoCodeFast.ShellOps]::PowerSetActiveOverlayScheme([ref]$g)
        if ($rc -ne 0) {
          $pmOk = $false
          $pmWhy = "power_overlay_rc_$rc"
        }
      }
      $curG = [Guid]::Empty
      try { [void][TwoCodeFast.ShellOps]::PowerGetActualOverlayScheme([ref]$curG) } catch {}
      $sG = $curG.ToString().ToLower()
      $am = if ($sG -eq $bGuid) { "battery" } elseif ($sG -eq $pGuid) { "performance" } else { "balanced" }
      Reply $reqId $pmOk @{ success = $pmOk; ok = $pmOk; mode = $am } $pmWhy $(if ($pmOk) { 'completed' } else { 'rejected' })
    } catch {
      Reply $reqId $false @{ success = $false; ok = $false; mode = "balanced" } $_.Exception.Message 'rejected'
    }
    continue
  }

  Reply $reqId $false $null ("unknown_fast_cmd:" + $cmd) 'rejected'
}

[TwoCodeFast.ShellOps]::StopDesktopWorker()
