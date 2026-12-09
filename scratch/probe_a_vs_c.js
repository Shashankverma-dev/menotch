const { execFileSync } = require('child_process');

const ps = `
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;

public static class ProbeAC {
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
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool DestroyWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, ref RECT pvParam, uint fWinIni);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr CreateWindowExW(uint exStyle, string cls, string name, uint style, int x, int y, int w, int h, IntPtr p, IntPtr m, IntPtr i, IntPtr l);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr GetModuleHandle(string m);
  [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr h, IntPtr c, EnumProc p, IntPtr d);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFOEX mi);

  static string DumpAll() {
    var s = new List<string>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr m, IntPtr hdc, ref RECT r, IntPtr d) => {
      MONITORINFOEX mi = new MONITORINFOEX(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
      if (GetMonitorInfo(m, ref mi)) s.Add(mi.szDevice + "=" + mi.rcWork.L + "," + mi.rcWork.T + "," + mi.rcWork.R + "," + mi.rcWork.B);
      return true;
    }, IntPtr.Zero);
    return string.Join(" | ", s);
  }

  public static void Run() {
    var t = new Thread(() => {
      SetThreadDpiAwarenessContext(new IntPtr(-4));
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);

      IntPtr hp = FindWindow("Shell_TrayWnd", null);
      var secs = new List<IntPtr>();
      IntPtr hs = IntPtr.Zero;
      while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) secs.Add(hs);

      RECT o1 = new RECT { L = -1920, T = 0, R = 0, B = 1020 };
      RECT o2 = new RECT { L = 1920, T = -534, R = 3000, B = 1338 };
      RECT o5 = new RECT { L = 0, T = 0, R = 1920, B = 1032 };
      IntPtr w = CreateWindowExW(0x08000080u, "Static", "MeNotchProbeAC", 0x00CF0000u, 80, 80, 500, 350, IntPtr.Zero, IntPtr.Zero, GetModuleHandle(null), IntPtr.Zero);
      try {
        ShowWindow(w, 3); // Maximize BEFORE SPI change
        Thread.Sleep(50);
        RECT mr0; GetWindowRect(w, out mr0);
        Console.WriteLine("0_INIT maxRect=" + mr0.L + "," + mr0.T + "," + mr0.R + "," + mr0.B + " mons=" + DumpAll());

        // Test A: Hide taskbars WITHOUT ABM_SETSTATE, SPI(0) on all 3 monitors, SetWindowPos 0x0037 (NO broadcast!)
        ShowWindowAsync(hp, 0);
        foreach (var s in secs) ShowWindowAsync(s, 0);
        Thread.Sleep(60);
        RECT t5 = new RECT { L = 0, T = 0, R = 1920, B = 1016 };
        RECT t2 = new RECT { L = 1920, T = -534, R = 3000, B = 1322 };
        RECT t1 = new RECT { L = -1920, T = 0, R = 0, B = 1000 };
        SystemParametersInfo(0x002F, 0, ref t5, 0);
        SystemParametersInfo(0x002F, 0, ref t2, 0);
        SystemParametersInfo(0x002F, 0, ref t1, 0);
        SetWindowPos(w, IntPtr.Zero, 0, 0, 0, 0, 0x0037);
        Thread.Sleep(500);
        RECT mr1; GetWindowRect(w, out mr1);
        Console.WriteLine("1_AFTER_500MS maxRect=" + mr1.L + "," + mr1.T + "," + mr1.R + "," + mr1.B + " mons=" + DumpAll());
      } finally {
        DestroyWindow(w);
        ShowWindowAsync(hp, 5);
        foreach (var s in secs) ShowWindowAsync(s, 5);
        SystemParametersInfo(0x002F, 0, ref o1, 0);
        SystemParametersInfo(0x002F, 0, ref o2, 0);
        SystemParametersInfo(0x002F, 0, ref o5, 0);
        Thread.Sleep(60);
        Console.WriteLine("2_RESTORED mons=" + DumpAll());
      }
    });
    t.Start();
    t.Join(4000);
  }
}
'@
[ProbeAC]::Run()
`;

const b64 = Buffer.from(ps, 'utf16le').toString('base64');
console.log(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64], { encoding: 'utf8' }));
