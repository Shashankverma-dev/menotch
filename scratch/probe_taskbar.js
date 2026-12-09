const { execFileSync } = require('child_process');

const ps = `
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class Probe {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA {
    public uint cbSize;
    public IntPtr hWnd;
    public uint uCallbackMessage;
    public uint uEdge;
    public RECT rc;
    public IntPtr lParam;
  }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)] public struct MONITORINFOEX {
    public int cbSize;
    public RECT rcMonitor;
    public RECT rcWork;
    public uint dwFlags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
    public string szDevice;
  }
  public delegate bool EnumProc(IntPtr m, IntPtr h, ref RECT r, IntPtr d);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string w);
  [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string w);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("shell32.dll")] public static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr h, IntPtr c, EnumProc p, IntPtr d);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFOEX mi);
  [DllImport("user32.dll")] public static extern IntPtr OpenDesktop(string lpszDesktop, uint dwFlags, bool fInherit, uint dwDesiredAccess);
  [DllImport("user32.dll")] public static extern bool SetThreadDesktop(IntPtr hDesktop);
  [DllImport("user32.dll")] public static extern bool CloseDesktop(IntPtr hDesktop);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);

  public static void Dump() {
    var t = new System.Threading.Thread(() => {
      try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {}
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      bool deskOk = hDef != IntPtr.Zero && SetThreadDesktop(hDef);
      Console.WriteLine("deskOk=" + deskOk + " hDef=" + hDef);
      APPBARDATA abd = new APPBARDATA();
      abd.cbSize = (uint)Marshal.SizeOf(typeof(APPBARDATA));
      UIntPtr st = SHAppBarMessage(4, ref abd); // ABM_GETSTATE
      IntPtr hp = FindWindow("Shell_TrayWnd", null);
      RECT rp = new RECT();
      GetWindowRect(hp, out rp);
      Console.WriteLine("Primary Shell_TrayWnd=0x" + hp.ToString("X") + " vis=" + IsWindowVisible(hp) + " rect=" + rp.L + "," + rp.T + "," + rp.R + "," + rp.B + " ABM_GETSTATE=" + st);
      IntPtr hs = IntPtr.Zero;
      while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
        RECT rs = new RECT(); GetWindowRect(hs, out rs);
        Console.WriteLine("Secondary Shell_SecondaryTrayWnd=0x" + hs.ToString("X") + " vis=" + IsWindowVisible(hs) + " rect=" + rs.L + "," + rs.T + "," + rs.R + "," + rs.B);
      }
      EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr m, IntPtr hdc, ref RECT r, IntPtr d) => {
        MONITORINFOEX mi = new MONITORINFOEX();
        mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
        if (GetMonitorInfo(m, ref mi)) {
          Console.WriteLine("MON " + mi.szDevice + " primary=" + (mi.dwFlags == 1) + " mon=" + mi.rcMonitor.L + "," + mi.rcMonitor.T + "," + mi.rcMonitor.R + "," + mi.rcMonitor.B + " work=" + mi.rcWork.L + "," + mi.rcWork.T + "," + mi.rcWork.R + "," + mi.rcWork.B);
        }
        return true;
      }, IntPtr.Zero);
    });
    t.Start();
    t.Join(2000);
  }
}
'@
[Probe]::Dump()
`;

const b64 = Buffer.from(ps, 'utf16le').toString('base64');
console.log(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64], { encoding: 'utf8' }));
