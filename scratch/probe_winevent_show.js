const { execFileSync, execSync } = require('child_process');
const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_NO_ASAR;
const fs = require('fs');

// 1. Test WinEventCallback directly on Shell_TrayWnd ShowWindowAsync(SW_SHOW)
const ps = `
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class HookTest {
  public delegate void WinEventDelegate(IntPtr hHook, uint ev, IntPtr hwnd, int idObj, int idChild, uint tid, uint ms);
  [DllImport("user32.dll")] public static extern IntPtr OpenDesktop(string d, uint f, bool i, uint a);
  [DllImport("user32.dll")] public static extern bool SetThreadDesktop(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr SetWinEventHook(uint min, uint max, IntPtr m, WinEventDelegate cb, uint pid, uint tid, uint flags);
  [DllImport("user32.dll")] public static extern bool UnhookWinEvent(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string w);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] public struct MSG { public IntPtr h; public uint m; public IntPtr w, l; public uint t; public int x, y; }
  [DllImport("user32.dll")] public static extern int GetMessageW(out MSG m, IntPtr h, uint a, uint b);
  [DllImport("user32.dll")] public static extern bool TranslateMessage(ref MSG m);
  [DllImport("user32.dll")] public static extern IntPtr DispatchMessageW(ref MSG m);
  [DllImport("user32.dll")] public static extern bool PostThreadMessage(uint tid, uint msg, IntPtr w, IntPtr l);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();

  static WinEventDelegate _cb;
  static uint _pumpTid;
  public static void Run() {
    var t = new Thread(() => {
      _pumpTid = GetCurrentThreadId();
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);
      _cb = (hh, ev, hwnd, idObj, idChild, tid, ms) => {
        var sb = new StringBuilder(64);
        GetClassName(hwnd, sb, 64);
        string cls = sb.ToString();
        if (cls.Contains("TrayWnd")) {
          Console.WriteLine("WINEVENT ev=0x" + ev.ToString("X") + " obj=" + idObj + " child=" + idChild + " cls=" + cls + " vis=" + IsWindowVisible(hwnd));
          if (ev == 0x8002 && idObj == 0 && idChild == 0) {
            ShowWindowAsync(hwnd, 0);
          }
        }
      };
      IntPtr hook = SetWinEventHook(0x8000, 0x8003, IntPtr.Zero, _cb, 0, 0, 0x0002);
      Console.WriteLine("hook=" + hook);
      MSG m;
      while (GetMessageW(out m, IntPtr.Zero, 0, 0) > 0) {
        TranslateMessage(ref m); DispatchMessageW(ref m);
      }
      UnhookWinEvent(hook);
    });
    t.SetApartmentState(ApartmentState.STA);
    t.Start();
    Thread.Sleep(250);

    var poke = new Thread(() => {
      IntPtr hDef = OpenDesktop("Default", 0, false, 0x01FF);
      if (hDef != IntPtr.Zero) SetThreadDesktop(hDef);
      IntPtr hp = FindWindow("Shell_TrayWnd", null);
      Console.WriteLine("HIDING hp=" + hp);
      ShowWindowAsync(hp, 0);
      Thread.Sleep(200);
      Console.WriteLine("POKING SHOW hp visBefore=" + IsWindowVisible(hp));
      ShowWindowAsync(hp, 5);
      Thread.Sleep(300);
      Console.WriteLine("AFTER_POKE visAfter=" + IsWindowVisible(hp));
      ShowWindowAsync(hp, 5);
    });
    poke.Start();
    poke.Join(2000);
    PostThreadMessage(_pumpTid, 0x0012, IntPtr.Zero, IntPtr.Zero);
    t.Join(1000);
  }
}
'@
[HookTest]::Run()
`;
const b64 = Buffer.from(ps, 'utf16le').toString('base64');
console.log(execFileSync('powershell', ['-NoProfile', '-EncodedCommand', b64], { encoding: 'utf8' }));
