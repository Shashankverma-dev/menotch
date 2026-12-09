const { execFileSync } = require('child_process');

const ps = `
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;

public static class ExpTest {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA {
    public uint cbSize; public IntPtr hWnd; public uint uCallbackMessage;
    public uint uEdge; public RECT rc; public IntPtr lParam;
  }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)] public struct MONITORINFOEX {
    public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szDevice;
  }
  public delegate bool EnumProc(IntPtr m, IntPtr h, ref RECT r, IntPtr d);
  [DllImport("user32.dll")] public static extern IntPtr OpenDesktop(string d, uint f, bool i, uint a);
  [DllImport("user32.dll")] public static extern bool SetThreadDesktop(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string w);
  [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string w);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("shell32.dll")] public static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, ref RECT pvParam, uint fWinIni);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SendNotifyMessage(IntPtr hWnd, uint Msg, UIntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr h, IntPtr c, EnumProc p, IntPtr d);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFOEX mi);

  static int PrimWorkB() {
    int b = -1;
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr m, IntPtr hdc, ref RECT r, IntPtr d) => {
      MONITORINFOEX mi = new MONITORINFOEX(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
      if (GetMonitorInfo(m, ref mi) && mi.dwFlags == 1) b = mi.rcWork.B;
      return true;
    }, IntPtr.Zero);
    return b;
  }

  public static void Run() {
    var t = new Thread(() => {
      SetThreadDpiAwarenessContext(new IntPtr(-4));
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);

      IntPtr hp = FindWindow("Shell_TrayWnd", null);
      RECT orig5 = new RECT { L = 0, T = 0, R = 1920, B = 1032 };
      try {
        // Test A: Hide hp ONLY + SPI(fWinIni=0) WITHOUT WM_SETTINGCHANGE broadcast, wait 400ms
        ShowWindowAsync(hp, 0);
        Thread.Sleep(80);
        RECT tA = new RECT { L = 0, T = 0, R = 1920, B = 1016 };
        SystemParametersInfo(0x002F, 0, ref tA, 0);
        Thread.Sleep(400);
        Console.WriteLine("TEST_A (NO broadcast, NO ABM_SETSTATE) workB_after_400ms=" + PrimWorkB());

        // Test B: With WM_SETTINGCHANGE broadcast + NO ABM_SETSTATE, wait 400ms
        SystemParametersInfo(0x002F, 0, ref tA, 0);
        SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, IntPtr.Zero);
        Thread.Sleep(400);
        Console.WriteLine("TEST_B (WITH broadcast, NO ABM_SETSTATE) workB_after_400ms=" + PrimWorkB());

        // Test C: Temporary ABM_SETSTATE=1 (AutoHide) + Hide + SPI(0) + WM_SETTINGCHANGE, wait 400ms
        APPBARDATA abd = new APPBARDATA();
        abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
        abd.hWnd = hp;
        abd.lParam = (IntPtr)1;
        SHAppBarMessage(10, ref abd);
        ShowWindowAsync(hp, 0);
        Thread.Sleep(150);
        Console.WriteLine("TEST_C0 (after ABM_SETSTATE=1, before SPI) workB=" + PrimWorkB());
        SystemParametersInfo(0x002F, 0, ref tA, 0);
        SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, IntPtr.Zero);
        Thread.Sleep(400);
        Console.WriteLine("TEST_C (ABM_SETSTATE=1 + SPI + broadcast) workB_after_400ms=" + PrimWorkB() + " hpVis=" + IsWindowVisible(hp));
      } finally {
        APPBARDATA abd = new APPBARDATA();
        abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
        abd.hWnd = hp;
        abd.lParam = (IntPtr)0;
        SHAppBarMessage(10, ref abd);
        ShowWindowAsync(hp, 5);
        SystemParametersInfo(0x002F, 0, ref orig5, 0);
        SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, IntPtr.Zero);
        Thread.Sleep(100);
        Console.WriteLine("FINAL_RESTORED workB=" + PrimWorkB() + " hpVis=" + IsWindowVisible(hp));
      }
    });
    t.Start();
    t.Join(5000);
  }
}
'@
[ExpTest]::Run()
`;

const b64 = Buffer.from(ps, 'utf16le').toString('base64');
console.log(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64], { encoding: 'utf8' }));
