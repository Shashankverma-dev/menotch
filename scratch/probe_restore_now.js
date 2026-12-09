const { execFileSync } = require('child_process');

const ps = `
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Threading;

public static class FixTest {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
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
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, ref RECT pvParam, uint fWinIni);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SendNotifyMessage(IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam);
  [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr h, IntPtr c, EnumProc p, IntPtr d);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFOEX mi);

  public static void Run() {
    var sw = System.Diagnostics.Stopwatch.StartNew();
    var t = new Thread(() => {
      SetThreadDpiAwarenessContext(new IntPtr(-4));
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);

      IntPtr hp = FindWindow("Shell_TrayWnd", null);
      if (hp != IntPtr.Zero) ShowWindowAsync(hp, 5);
      IntPtr hs = IntPtr.Zero;
      while ((hs = FindWindowEx(IntPtr.Zero, hs, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero) {
        ShowWindowAsync(hs, 5);
      }

      RECT r1 = new RECT { L = -1920, T = 0, R = 0, B = 1020 };
      RECT r2 = new RECT { L = 1920, T = -534, R = 3000, B = 1338 };
      RECT r5 = new RECT { L = 0, T = 0, R = 1920, B = 1032 };
      SystemParametersInfo(0x002F, 0, ref r1, 0);
      SystemParametersInfo(0x002F, 0, ref r2, 0);
      SystemParametersInfo(0x002F, 0, ref r5, 0);
      SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, "Environment");

      EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr m, IntPtr hdc, ref RECT r, IntPtr d) => {
        MONITORINFOEX mi = new MONITORINFOEX(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFOEX));
        if (GetMonitorInfo(m, ref mi)) {
          Console.WriteLine("RESTORED " + mi.szDevice + " work=" + mi.rcWork.L + "," + mi.rcWork.T + "," + mi.rcWork.R + "," + mi.rcWork.B);
        }
        return true;
      }, IntPtr.Zero);
      Console.WriteLine("ElapsedMs=" + sw.ElapsedMilliseconds + " hpVis=" + IsWindowVisible(hp));
    });
    t.Start();
    t.Join(4000);
  }
}
'@
[FixTest]::Run()
`;

const b64 = Buffer.from(ps, 'utf16le').toString('base64');
console.log(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64], { encoding: 'utf8' }));
