param(
  [int]$ParentPid = 0
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Say($o) {
  [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 6))
  [Console]::Out.Flush()
}

function Reply([string]$reqId, [bool]$ok, $data = $null, [string]$reason = '') {
  if ([string]::IsNullOrWhiteSpace($reqId)) { return }
  Say @{ reply = @{ reqId = $reqId; ok = $ok; reason = $reason; data = $data } }
}

$fastCode = @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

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

    [StructLayout(LayoutKind.Sequential)] public struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Explicit)] public struct INPUTUNION { [FieldOffset(0)] public KEYBDINPUT ki; }
    [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public INPUTUNION U; }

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
    [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern bool ShellExecuteExW(ref SHELLEXECUTEINFO lpExecInfo);

    private static void RunOnDefaultDesktop(Action action, int timeoutMs = 950) {
      IntPtr hDef = IntPtr.Zero;
      try { hDef = OpenDesktop("Default", 0, false, 0x01FF); } catch {}
      Thread t = new Thread(() => {
        if (hDef != IntPtr.Zero) { try { SetThreadDesktop(hDef); } catch {} }
        try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
        action();
      });
      t.IsBackground = true;
      t.SetApartmentState(ApartmentState.STA);
      t.Start();
      t.Join(timeoutMs);
      if (hDef != IntPtr.Zero) { try { CloseDesktop(hDef); } catch {} }
    }

    private static bool WaitUntil(Func<bool> pred, int maxMs) {
      if (pred()) return true;
      var sw = Stopwatch.StartNew();
      while (sw.ElapsedMilliseconds < maxMs) {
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

    private static bool ForceForeground(IntPtr hWnd) {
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
        if (WaitUntil(() => IsTargetForeground(hWnd), 20)) return true;

        if (!targetHung) {
          SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0043); // HWND_TOP | SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW
          SetForegroundWindow(hWnd);
          BringWindowToTop(hWnd);
          return WaitUntil(() => IsTargetForeground(hWnd), 20);
        }
        return IsTargetForeground(hWnd);
      } catch {
        return false;
      }
    }

    public static string ExecuteWindowActionDetailed(string action, IntPtr hWnd) {
      bool ok = false;
      string localReason = "";
      string confirmedState = "";
      RunOnDefaultDesktop(() => {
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
          if (ok) confirmedState = "closing";
          else if (string.IsNullOrEmpty(localReason)) localReason = "close_post_failed";
          return;
        }

        bool targetHung = IsHungAppWindow(target);
        int primaryWaitMs = targetHung ? 15 : 140;
        int fallbackWaitMs = targetHung ? 10 : 100;

        if (action == "toggle") {
          if (IsIconic(target)) {
            ShowWindowAsync(target, 9); // SW_RESTORE preserves WPF_RESTORETOMAXIMIZED
            if (!WaitUntil(() => !IsIconic(target), primaryWaitMs) && !targetHung) {
              PostMessage(target, 0x0112, new IntPtr(0xF120), IntPtr.Zero);
              WaitUntil(() => !IsIconic(target), fallbackWaitMs);
            }
            if (IsIconic(target)) {
              ok = false;
              localReason = targetHung ? "target_not_responding" : "restore_not_confirmed";
              return;
            }
            bool fgOk = ForceForeground(target);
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
          bool focused = !IsIconic(target) && ForceForeground(target);
          ok = focused;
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
          bool fgOk = ForceForeground(target);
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
          ForceForeground(target);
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
          ForceForeground(target);
          ok = !IsIconic(target) && (wasIconic || !wasZoomed || !IsZoomed(target));
          if (ok) confirmedState = IsZoomed(target) ? "maximized" : "restored";
          else localReason = targetHung ? "target_not_responding" : "restore_not_confirmed";
          return;
        }
        localReason = "unknown_action";
      }, 1100);
      return ok ? ("ok|" + confirmedState + "|" + localReason) : ("err|" + (string.IsNullOrEmpty(localReason) ? "action_failed" : localReason));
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

    public static bool SendWinChord(byte[] vks, out string reason) {
      reason = "";
      if (vks == null || vks.Length == 0) { reason = "empty_keys"; return false; }
      bool ok = false;
      string localReason = "";
      RunOnDefaultDesktop(() => {
        try {
          AllowSetForegroundWindow(-1);
          var seq = new List<INPUT>();
          byte[] checkMods = new byte[] { 0x10, 0x11, 0x12, 0x5B, 0x5C };
          foreach (byte mv in checkMods) {
            bool inChord = false;
            foreach (byte cv in vks) { if (cv == mv) { inChord = true; break; } }
            if (!inChord && (GetAsyncKeyState(mv) & 0x8000) != 0) {
              seq.Add(new INPUT { type = 1, U = new INPUTUNION { ki = new KEYBDINPUT { wVk = mv, wScan = (ushort)MapVirtualKeyW(mv, 0), dwFlags = KeyFlags(mv, true) } } });
            }
          }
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
          ok = (sent == (uint)seq.Count);
          if (!ok) localReason = "sendinput_blocked:" + Marshal.GetLastWin32Error();
        } catch (Exception ex) {
          localReason = ex.Message;
        }
      }, 650);
      reason = localReason;
      return ok;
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

    private static bool IsStartOrSearchSurfaceForeground() {
      IntPtr fg = GetForegroundWindow();
      if (fg == IntPtr.Zero) return false;
      string p = GetProcessNameSafe(fg);
      if (p == "startmenuexperiencehost" || p == "searchhost" || p == "shellexperiencehost") return true;
      var sb = new StringBuilder(128);
      if (GetClassName(fg, sb, 128) > 0) {
        string c = sb.ToString();
        if (c == "Windows.UI.Core.CoreWindow" && p == "searchapp") return true;
      }
      return false;
    }

    public static string OpenStartMenu() {
      bool ok = false;
      string method = "";
      RunOnDefaultDesktop(() => {
        bool wasOpenBefore = IsStartOrSearchSurfaceForeground();
        IntPtr shellWnd = FindWindow("Shell_TrayWnd", null);
        if (shellWnd != IntPtr.Zero) {
          uint expPid = 0;
          GetWindowThreadProcessId(shellWnd, out expPid);
          if (expPid != 0) AllowSetForegroundWindow((int)expPid);
          AllowSetForegroundWindow(-1);
          bool pmSent = PostMessage(shellWnd, 0x0112, new IntPtr(0xF130), IntPtr.Zero); // WM_SYSCOMMAND, SC_TASKLIST
          if (pmSent && WaitUntil(() => IsStartOrSearchSurfaceForeground() != wasOpenBefore, 170)) {
            ok = true;
            method = wasOpenBefore ? "closed_syscommand" : "opened_syscommand";
            return;
          }
        }
        string chordWhy = "";
        if (SendWinChord(new byte[] { 0x5B }, out chordWhy)) {
          if (WaitUntil(() => IsStartOrSearchSurfaceForeground() != wasOpenBefore, 200)) {
            ok = true;
            method = wasOpenBefore ? "closed_winkey" : "opened_winkey";
            return;
          }
        }
        string ceWhy = "";
        if (!wasOpenBefore && SendWinChord(new byte[] { 0x11, 0x1B }, out ceWhy)) {
          if (WaitUntil(() => IsStartOrSearchSurfaceForeground(), 180)) {
            ok = true;
            method = "opened_ctrl_esc";
            return;
          }
        }
        ok = false;
        method = (shellWnd == IntPtr.Zero) ? "shell_tray_unavailable" : ("start_menu_did_not_activate:" + chordWhy);
      }, 950);
      return (ok ? "ok|" : "err|") + method;
    }

    public static string LaunchWithMonitor(string file, string parameters, string directory, string verb, int targetX, int targetY, int showCmd) {
      bool ok = false;
      string why = "";
      RunOnDefaultDesktop(() => {
        try {
          AllowSetForegroundWindow(-1);
          IntPtr hMon = MonitorFromPoint(new POINT { X = targetX, Y = targetY }, 2);
          SHELLEXECUTEINFO sei = new SHELLEXECUTEINFO();
          sei.cbSize = Marshal.SizeOf(typeof(SHELLEXECUTEINFO));
          sei.fMask = 0x00200000u | 0x00000400u | 0x00000100u; // SEE_MASK_HMONITOR | SEE_MASK_FLAG_NO_UI | SEE_MASK_NOASYNC
          sei.lpVerb = string.IsNullOrEmpty(verb) ? null : verb;
          sei.lpFile = file;
          sei.lpParameters = string.IsNullOrEmpty(parameters) ? null : parameters;
          sei.lpDirectory = string.IsNullOrEmpty(directory) ? null : directory;
          sei.nShow = showCmd > 0 ? showCmd : 1;
          sei.hMonitor = hMon;
          ok = ShellExecuteExW(ref sei);
          if (!ok) why = "shellexecute_err_" + Marshal.GetLastWin32Error();
          else why = (hMon != IntPtr.Zero) ? "shellexecute_hmonitor" : "shellexecute_ok";
        } catch (Exception ex) {
          ok = false;
          why = ex.Message;
        }
      }, 1500);
      return (ok ? "ok|" : "err|") + why;
    }

    public static string MoveNewWindowToMonitor(IntPtr hWnd, int workL, int workT, int workW, int workH) {
      bool ok = false;
      string why = "";
      RunOnDefaultDesktop(() => {
        IntPtr target;
        if (!ResolveSafeTargetWindow(hWnd, out target, out why)) { ok = false; return; }
        if (IsIconic(target)) { why = "minimized"; return; }
        bool wasMax = IsZoomed(target);
        RECT rc;
        if (!GetWindowRect(target, out rc)) { why = "getrect_failed"; return; }
        int curW = Math.Max(320, rc.R - rc.L);
        int curH = Math.Max(220, rc.B - rc.T);
        if (wasMax) {
          ShowWindowAsync(target, 9);
          WaitUntil(() => !IsZoomed(target), 120);
          if (GetWindowRect(target, out rc)) {
            curW = Math.Max(320, rc.R - rc.L);
            curH = Math.Max(220, rc.B - rc.T);
          }
        }
        int dstW = Math.Min(curW, Math.Max(320, workW - 32));
        int dstH = Math.Min(curH, Math.Max(220, workH - 32));
        int dstX = workL + Math.Max(0, (workW - dstW) / 2);
        int dstY = workT + Math.Max(0, (workH - dstH) / 2);
        ok = SetWindowPos(target, IntPtr.Zero, dstX, dstY, dstW, dstH, 0x0014); // SWP_NOZORDER | SWP_NOACTIVATE
        if (ok && wasMax) {
          ShowWindowAsync(target, 3);
        }
        why = ok ? (wasMax ? "moved_and_remaximized" : "moved_to_target_monitor") : "setwindowpos_failed";
      }, 950);
      return (ok ? "ok|" : "err|") + why;
    }
  }
}
"@

Add-Type -TypeDefinition $fastCode -Language CSharp
[TwoCodeFast.ShellOps]::ParentPid = $ParentPid

$script:shellApp = $null
function Get-ShellCom {
  if ($null -eq $script:shellApp) {
    $script:shellApp = New-Object -ComObject Shell.Application
  }
  return $script:shellApp
}

$reader = New-Object System.IO.StreamReader([Console]::OpenStandardInput())
Say @{ fast_worker_ready = $true }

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
    $res = [TwoCodeFast.ShellOps]::OpenStartMenu()
    $ok = $res.StartsWith('ok|')
    $why = if ($res.Length -gt 4) { $res.Substring(4) } elseif ($ok -and $res.Length -gt 3) { $res.Substring(3) } else { '' }
    Reply $reqId $ok @{ target = 'start-menu'; via = $why } $(if ($ok) { '' } else { $why })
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
    $why = ''
    $ok = [TwoCodeFast.ShellOps]::SendWinChord($vkList.ToArray(), [ref]$why)
    Reply $reqId $ok @{ target = 'win-chord' } $why
    continue
  }

  if ($cmd -eq 'task_view') {
    $why = ''
    $ok = [TwoCodeFast.ShellOps]::SendWinChord([byte[]]@(0x5B, 0x09), [ref]$why)
    Reply $reqId $ok @{ target = 'task-view' } $why
    continue
  }

  if ($cmd -eq 'power_menu') {
    $why = ''
    $ok = [TwoCodeFast.ShellOps]::SendWinChord([byte[]]@(0x5B, 0x58), [ref]$why)
    Reply $reqId $ok @{ target = 'power-menu' } $why
    continue
  }

  if ($cmd -eq 'open_widgets') {
    $why = ''
    $ok = [TwoCodeFast.ShellOps]::SendWinChord([byte[]]@(0x5B, 0x57), [ref]$why)
    Reply $reqId $ok @{ target = 'widgets' } $why
    continue
  }

  if ($cmd -eq 'action_center') {
    $why = ''
    $ok = [TwoCodeFast.ShellOps]::SendWinChord([byte[]]@(0x5B, 0x41), [ref]$why)
    Reply $reqId $ok @{ target = 'action-center' } $why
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
    Reply $reqId $ok @{ target = 'show-desktop' } $why
    continue
  }

  if ($cmd -in @('window_focus', 'window_min', 'window_max', 'window_restore', 'window_close', 'window_toggle') -and $parts.Count -ge 2) {
    $actMap = @{ window_focus = 'focus'; window_min = 'min'; window_max = 'max'; window_restore = 'restore'; window_close = 'close'; window_toggle = 'toggle' }
    $act = $actMap[$cmd]
    $waReqId = if ($parts.Count -ge 3) { $parts[2] } else { '' }
    $wOk = $false; $wReason = ''; $wState = ''
    [int64]$hwndInt = 0
    if ([int64]::TryParse($parts[1], [ref]$hwndInt) -and $hwndInt -gt 0) {
      $detailed = [TwoCodeFast.ShellOps]::ExecuteWindowActionDetailed($act, [IntPtr]$hwndInt)
      if ($detailed -and $detailed.StartsWith('ok|')) {
        $seg = $detailed.Substring(3).Split('|', 2)
        $wOk = $true
        $wState = $seg[0]
        $wReason = if ($seg.Length -gt 1) { $seg[1] } else { '' }
      } else {
        $wOk = $false
        $wReason = if ($detailed -and $detailed.Length -gt 4) { $detailed.Substring(4) } else { 'action_failed' }
      }
    } else {
      $wReason = 'invalid_hwnd'
    }
    if ($waReqId) {
      Say @{ window_action_result = @{ reqId = $waReqId; action = $act; hwnd = $parts[1]; ok = $wOk; state = $wState; reason = $wReason } }
    }
    Reply $reqId $wOk @{ action = $act; hwnd = $parts[1]; ok = $wOk; state = $wState; reason = $wReason } $(if ($wOk) { '' } else { $wReason })
    continue
  }

  if ($cmd -eq 'launch_mon' -and $parts.Count -ge 2) {
    try {
      $json = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1]))
      $spec = $json | ConvertFrom-Json
      $res = [TwoCodeFast.ShellOps]::LaunchWithMonitor(
        [string]$spec.file,
        $(if ($spec.parameters) { [string]$spec.parameters } else { '' }),
        $(if ($spec.directory) { [string]$spec.directory } else { '' }),
        $(if ($spec.verb) { [string]$spec.verb } else { '' }),
        [int]$spec.x,
        [int]$spec.y,
        $(if ($spec.showCmd) { [int]$spec.showCmd } else { 1 })
      )
      $ok = $res.StartsWith('ok|')
      $why = if ($res.Length -gt 3) { $res.Substring(3) } else { '' }
      if ($ok) { Reply $reqId $true @{ target = [string]$spec.file; via = ($why -replace '^\|', '') } '' }
      else { Reply $reqId $false @{ target = [string]$spec.file } ($why -replace '^\|', '') }
    } catch {
      Reply $reqId $false $null $_.Exception.Message
    }
    continue
  }

  if ($cmd -eq 'move_new_window' -and $parts.Count -ge 6) {
    [int64]$hwndInt = 0
    if ([int64]::TryParse($parts[1], [ref]$hwndInt) -and $hwndInt -gt 0) {
      $res = [TwoCodeFast.ShellOps]::MoveNewWindowToMonitor([IntPtr]$hwndInt, [int]$parts[2], [int]$parts[3], [int]$parts[4], [int]$parts[5])
      $ok = $res.StartsWith('ok|')
      $why = if ($res.Length -gt 3) { $res.Substring(3).TrimStart('|') } else { '' }
      Reply $reqId $ok @{ hwnd = $parts[1]; moved = $ok; reason = $why } $(if ($ok) { '' } else { $why })
    } else {
      Reply $reqId $false $null 'invalid_hwnd'
    }
    continue
  }

  Reply $reqId $false $null ("unknown_fast_cmd:" + $cmd)
}
