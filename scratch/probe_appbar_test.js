const { execFileSync } = require('child_process');

const ps = `
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;

public static class AppBarEval {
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
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr CreateWindowExW(uint exStyle, string cls, string name, uint style, int x, int y, int w, int h, IntPtr p, IntPtr m, IntPtr i, IntPtr l);
  [DllImport("user32.dll")] public static extern bool DestroyWindow(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr GetModuleHandle(string m);

  static void DumpWork(string tag) {
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr m, IntPtr hdc, ref RECT r, IntPtr d) => {
      MONITORINFOEX mi = new MONITORINFOEX(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
      if (GetMonitorInfo(m, ref mi)) {
        Console.WriteLine(tag + " MON " + mi.szDevice + " p=" + (mi.dwFlags==1) + " work=" + mi.rcWork.L + "," + mi.rcWork.T + "," + mi.rcWork.R + "," + mi.rcWork.B);
      }
      return true;
    }, IntPtr.Zero);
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

      // Ensure baseline clean first
      ShowWindowAsync(hp, 5);
      foreach (var s in secs) ShowWindowAsync(s, 5);
      RECT o1 = new RECT { L = -1920, T = 0, R = 0, B = 1020 };
      RECT o2 = new RECT { L = 1920, T = -534, R = 3000, B = 1338 };
      RECT o5 = new RECT { L = 0, T = 0, R = 1920, B = 1032 };
      SystemParametersInfo(0x002F, 0, ref o1, 0);
      SystemParametersInfo(0x002F, 0, ref o2, 0);
      SystemParametersInfo(0x002F, 0, ref o5, 0);
      Thread.Sleep(50);

      IntPtr dummy = CreateWindowExW(0x08000088u, "Static", "MeNotchBarProbe", 0x80000000u, 0, 1016, 1920, 64, IntPtr.Zero, IntPtr.Zero, GetModuleHandle(null), IntPtr.Zero);
      try {
        ShowWindowAsync(hp, 0);
        foreach (var s in secs) ShowWindowAsync(s, 0);
        Thread.Sleep(60);

        APPBARDATA abd = new APPBARDATA();
        abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
        abd.hWnd = dummy;
        abd.uCallbackMessage = 0x0400 + 101;
        UIntPtr rNew = SHAppBarMessage(0, ref abd); // ABM_NEW
        abd.uEdge = 3; // ABE_BOTTOM
        abd.rc = new RECT { L = 0, T = 1016, R = 1920, B = 1080 };
        SHAppBarMessage(2, ref abd); // ABM_QUERYPOS
        Console.WriteLine("AppBar NO-ABM_SETSTATE new=" + rNew + " queryRect=" + abd.rc.L + "," + abd.rc.T + "," + abd.rc.R + "," + abd.rc.B);
        SHAppBarMessage(1, ref abd); // ABM_REMOVE

        // SPI_SETWORKAREA (fWinIni=0) + async SendNotifyMessage on all 3 monitors
        RECT rp = new RECT { L = 0, T = 0, R = 1920, B = 1016 };
        RECT r2 = new RECT { L = 1920, T = -534, R = 3000, B = 1322 };
        RECT r1 = new RECT { L = -1920, T = 0, R = 0, B = 1000 };
        SystemParametersInfo(0x002F, 0, ref rp, 0);
        SystemParametersInfo(0x002F, 0, ref r2, 0);
        SystemParametersInfo(0x002F, 0, ref r1, 0);
        SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, IntPtr.Zero);
        DumpWork("AFTER_SPI_ASYNC");
      } finally {
        DestroyWindow(dummy);
        ShowWindowAsync(hp, 5);
        foreach (var s in secs) ShowWindowAsync(s, 5);
        SystemParametersInfo(0x002F, 0, ref o1, 0);
        SystemParametersInfo(0x002F, 0, ref o2, 0);
        SystemParametersInfo(0x002F, 0, ref o5, 0);
        SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, IntPtr.Zero);
        Thread.Sleep(60);
        DumpWork("RESTORED");
      }
    });
    t.Start();
    t.Join(4000);
  }
}
'@
[AppBarEval]::Run()
`;

const b64 = Buffer.from(ps, 'utf16le').toString('base64');
console.log(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64], { encoding: 'utf8' }));
