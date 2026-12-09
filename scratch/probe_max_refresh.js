const { execFileSync } = require('child_process');

const ps = `
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Threading;

public static class MaxRefreshTest {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern IntPtr OpenDesktop(string d, uint f, bool i, uint a);
  [DllImport("user32.dll")] public static extern bool SetThreadDesktop(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, ref RECT pvParam, uint fWinIni);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SendNotifyMessage(IntPtr hWnd, uint Msg, UIntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr CreateWindowExW(uint exStyle, string cls, string name, uint style, int x, int y, int w, int h, IntPtr p, IntPtr m, IntPtr i, IntPtr l);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool DestroyWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr GetModuleHandle(string m);

  public static void Run() {
    var t = new Thread(() => {
      SetThreadDpiAwarenessContext(new IntPtr(-4));
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);

      RECT orig5 = new RECT { L = 0, T = 0, R = 1920, B = 1032 };
      IntPtr fgBefore = GetForegroundWindow();
      // WS_OVERLAPPEDWINDOW (0x00CF0000) | WS_MAXIMIZE (0x01000000)
      IntPtr w = CreateWindowExW(0x00000008u | 0x08000000u, "Static", "MeNotchMaxTest", 0x00CF0000u, 100, 100, 600, 400, IntPtr.Zero, IntPtr.Zero, GetModuleHandle(null), IntPtr.Zero);
      try {
        ShowWindow(w, 3); // SW_MAXIMIZE (no activate issue with WS_EX_NOACTIVATE test)
        Thread.Sleep(40);
        RECT rInit; GetWindowRect(w, out rInit);
        Console.WriteLine("INIT maxRect=" + rInit.L + "," + rInit.T + "," + rInit.R + "," + rInit.B);

        // Shrink workarea bottom from 1032 -> 1016 (like Dock 64px)
        RECT shrunk = new RECT { L = 0, T = 0, R = 1920, B = 1016 };
        SystemParametersInfo(0x002F, 0, ref shrunk, 0);
        SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, IntPtr.Zero);
        Thread.Sleep(50);
        RECT rAfterSpi; GetWindowRect(w, out rAfterSpi);
        Console.WriteLine("AFTER_SPI maxRect=" + rAfterSpi.L + "," + rAfterSpi.T + "," + rAfterSpi.R + "," + rAfterSpi.B);

        // Method 1: SetWindowPos 0x0037 (NOMOVE|NOSIZE|NOZORDER|NOACTIVATE|FRAMECHANGED)
        SetWindowPos(w, IntPtr.Zero, 0, 0, 0, 0, 0x0037);
        Thread.Sleep(40);
        RECT rSwp0037; GetWindowRect(w, out rSwp0037);
        Console.WriteLine("AFTER_SWP_0037 maxRect=" + rSwp0037.L + "," + rSwp0037.T + "," + rSwp0037.R + "," + rSwp0037.B);

        // Method 2: SetWindowPos explicit work rect (SWP_NOZORDER|SWP_NOACTIVATE = 0x0014)
        SetWindowPos(w, IntPtr.Zero, shrunk.L, shrunk.T, shrunk.R - shrunk.L, shrunk.B - shrunk.T, 0x0014);
        Thread.Sleep(40);
        RECT rSwpExplicit; GetWindowRect(w, out rSwpExplicit);
        Console.WriteLine("AFTER_SWP_EXPLICIT maxRect=" + rSwpExplicit.L + "," + rSwpExplicit.T + "," + rSwpExplicit.R + "," + rSwpExplicit.B + " fgPreserved=" + (GetForegroundWindow() == fgBefore));
      } finally {
        DestroyWindow(w);
        SystemParametersInfo(0x002F, 0, ref orig5, 0);
        SendNotifyMessage((IntPtr)0xFFFF, 0x001A, (UIntPtr)0x002F, IntPtr.Zero);
      }
    });
    t.Start();
    t.Join(3000);
  }
}
'@
[MaxRefreshTest]::Run()
`;

const b64 = Buffer.from(ps, 'utf16le').toString('base64');
console.log(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', b64], { encoding: 'utf8' }));
