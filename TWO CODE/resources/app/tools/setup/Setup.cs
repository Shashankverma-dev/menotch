// TwoCode-Setup.exe: one file you double-click. It puts TwoCode in %LOCALAPPDATA%\Programs\TwoCode (no admin rights
// needed), starts it and explains in three lines how it works. The app itself (TwoCode-Windows.zip) is inside this exe
// as a resource. Built by tools/make-setup.cjs with the C# compiler that comes with Windows (C# 5, .NET Framework 4).
//
// Test flags: --dir <folder> (install somewhere else), --no-start (don't start TwoCode), --quiet (no window, exit when
// done), --shot <png> (draw the "ready" screen into a picture and stop; installs nothing).
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("TwoCode Setup")]
[assembly: AssemblyProduct("TwoCode")]
[assembly: AssemblyCompany("TwoCode")]
[assembly: AssemblyVersion("{{ASMVERSION}}")]
[assembly: AssemblyFileVersion("{{ASMVERSION}}")]

static class Setup {
    public const string VERSION = "{{VERSION}}";
    public static string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "TwoCode");
    public static bool NoStart, Quiet;
    public static string Shot;

    [STAThread]
    static int Main(string[] args) {
        for (int i = 0; i < args.Length; i++) {
            if (args[i] == "--dir" && i + 1 < args.Length) Home = Path.GetFullPath(args[++i]);
            else if (args[i] == "--no-start") NoStart = true;
            else if (args[i] == "--quiet") Quiet = true;
            else if (args[i] == "--shot" && i + 1 < args.Length) Shot = args[++i];
        }
        if (Quiet) {
            try { Installer.Run(Home, null); if (!NoStart) Installer.Start(Home); return 0; }
            catch (Exception e) { Console.Error.WriteLine(e.Message); return 1; }
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        var form = new SetupForm();
        if (Shot != null) { // off screen: the window opens far away, draws itself into the picture and closes
            form.StartPosition = FormStartPosition.Manual; form.Location = new Point(-4000, -4000); form.ShowInTaskbar = false;
            form.Show(); form.ShowReady(); Application.DoEvents();
            using (var bmp = new Bitmap(form.Width, form.Height)) { form.DrawToBitmap(bmp, new Rectangle(0, 0, form.Width, form.Height)); bmp.Save(Shot); }
            form.Close(); return 0;
        }
        Application.Run(form);
        return 0;
    }
}

static class Installer {
    /** Closes a running TwoCode from that folder, unpacks the app next to it and swaps it in. progress: 0..1 */
    public static void Run(string home, Action<double> progress) {
        // A newer TwoCode is already there (it updated itself after an older setup): keep it, never go back. Before this,
        // running an older setup put everyone back on that old version (a user got stuck on beta 6 that way).
        if (Newer(InstalledVersion(home), "{{VERSION}}")) { if (progress != null) progress(1); return; }
        CloseRunning(home);
        string fresh = home + ".new", old = home + ".old";
        if (Directory.Exists(fresh)) Directory.Delete(fresh, true);
        Directory.CreateDirectory(fresh);
        string root = Path.GetFullPath(fresh) + Path.DirectorySeparatorChar;
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("TwoCode.zip"))
        using (var zip = new ZipArchive(s, ZipArchiveMode.Read)) {
            int n = zip.Entries.Count, done = 0;
            foreach (ZipArchiveEntry e in zip.Entries) {
                string name = e.FullName.Replace('\\', '/');
                if (name.StartsWith("TwoCode/")) name = name.Substring(8);
                done++;
                if (name.Length == 0) continue;
                string dest = Path.GetFullPath(Path.Combine(fresh, name.Replace('/', Path.DirectorySeparatorChar)));
                if (!dest.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new Exception("Unsafe path in the package: " + name);
                if (name.EndsWith("/")) { Directory.CreateDirectory(dest); continue; }
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                e.ExtractToFile(dest, true);
                if (progress != null && (done % 8 == 0 || done == n)) progress(0.95 * done / n);
            }
        }
        if (!File.Exists(Path.Combine(fresh, "TwoCode.exe"))) throw new Exception("The package has no TwoCode.exe.");
        if (Directory.Exists(old)) TryDelete(old);
        if (Directory.Exists(home)) {
            if (!Retry(() => Directory.Move(home, old), () => CloseRunning(home)))
                throw new Exception("TwoCode is still running. Quit it (Robo next to the clock → Quit TwoCode) and try again.");
        }
        // a virus scanner often holds the new files for a moment: try again, and if it never works, put the old TwoCode back
        if (!Retry(() => Directory.Move(fresh, home), null)) {
            if (Directory.Exists(old)) Retry(() => Directory.Move(old, home), null);
            TryDelete(fresh);
            throw new Exception("Windows kept the new files busy. Wait a moment and run the setup again.");
        }
        TryDelete(old);
        if (progress != null) progress(1);
    }

    /** The version of the TwoCode in that folder ("1.2.0-beta.34"), or null. */
    static string InstalledVersion(string home) {
        try {
            string json = File.ReadAllText(Path.Combine(home, "resources", "app", "package.json"));
            var m = System.Text.RegularExpressions.Regex.Match(json, "\"version\"\\s*:\\s*\"([^\"]+)\"");
            return m.Success ? m.Groups[1].Value : null;
        } catch { return null; }
    }
    /** True when a is a newer version than b (1.2.0-beta.34 > 1.2.0-beta.6; a release is newer than its betas). */
    static bool Newer(string a, string b) {
        if (a == null || b == null) return false;
        Func<string, long[]> parts = v => {
            string[] main = v.Split('-')[0].Split('.');
            var m = System.Text.RegularExpressions.Regex.Match(v, "-[a-z]+\\.?(\\d+)$");
            return new long[] { Num(main, 0), Num(main, 1), Num(main, 2), v.Contains("-") ? (m.Success ? long.Parse(m.Groups[1].Value) : 0) : long.MaxValue };
        };
        long[] x = parts(a), y = parts(b);
        for (int i = 0; i < 4; i++) if (x[i] != y[i]) return x[i] > y[i];
        return false;
    }
    static long Num(string[] p, int i) { long n; return i < p.Length && long.TryParse(p[i], out n) ? n : 0; }

    static bool Retry(Action act, Action between) {
        for (int i = 0; i < 40; i++) {
            try { act(); return true; } catch { if (between != null) between(); Thread.Sleep(250); }
        }
        return false;
    }

    public static void Start(string home) {
        var p = new ProcessStartInfo(Path.Combine(home, "TwoCode.exe"), "--fresh-install") { WorkingDirectory = home, UseShellExecute = true }; // TwoCode fetches the newest version right away
        Process.Start(p);
    }

    static void CloseRunning(string home) {
        string dir = Path.GetFullPath(home) + Path.DirectorySeparatorChar;
        foreach (Process p in Process.GetProcessesByName("TwoCode")) {
            try { if (p.MainModule.FileName.StartsWith(dir, StringComparison.OrdinalIgnoreCase)) { p.Kill(); p.WaitForExit(5000); } } catch { }
        }
    }

    static void TryDelete(string dir) { try { Directory.Delete(dir, true); } catch { } }
}

class SetupForm : Form {
    readonly Label title = new Label(), text = new Label();
    readonly ProgressBar bar = new ProgressBar();
    readonly Button button = new Button();
    readonly PictureBox robo = new PictureBox();
    readonly Color ink = Color.FromArgb(20, 20, 22), muted = Color.FromArgb(110, 110, 118);

    public SetupForm() {
        Text = "TwoCode " + Setup.VERSION;
        FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(540, 360); BackColor = Color.White;
        Font = new Font("Segoe UI", 10.5f);
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("robo.png")) { if (s != null) robo.Image = Image.FromStream(s); }
        robo.SizeMode = PictureBoxSizeMode.Zoom; robo.SetBounds(36, 36, 72, 72);
        title.SetBounds(128, 38, 380, 34); title.Font = new Font("Segoe UI Semibold", 17f); title.ForeColor = ink; title.Text = "Installing TwoCode";
        text.SetBounds(130, 76, 376, 40); text.ForeColor = muted; text.Text = "This takes a few seconds.";
        bar.SetBounds(36, 140, 468, 8); bar.Maximum = 1000; bar.Style = ProgressBarStyle.Continuous;
        button.SetBounds(384, 300, 120, 36); button.Text = "Got it"; button.Visible = false;
        button.FlatStyle = FlatStyle.Flat; button.FlatAppearance.BorderSize = 0; button.BackColor = ink; button.ForeColor = Color.White;
        button.Font = new Font("Segoe UI Semibold", 10.5f); button.Cursor = Cursors.Hand;
        button.Click += delegate { Close(); };
        Controls.AddRange(new Control[] { robo, title, text, bar, button });
        AcceptButton = button;
        Shown += delegate { if (Setup.Shot == null) new Thread(Work) { IsBackground = true }.Start(); };
    }

    void Work() {
        try {
            Installer.Run(Setup.Home, p => BeginInvoke((Action)(() => bar.Value = (int)(p * 1000))));
            if (!Setup.NoStart) Installer.Start(Setup.Home);
            BeginInvoke((Action)ShowReady);
        } catch (Exception e) {
            BeginInvoke((Action)(() => {
                title.Text = "Something went wrong"; text.Height = 120; text.Text = e.Message + "\n\nTry again, or email info@twocode.nl.";
                bar.Visible = false; button.Text = "Close"; button.Visible = true;
            }));
        }
    }

    public void ShowReady() {
        title.Text = "TwoCode is ready";
        text.Text = "Robo now lives at the top of your screen. TwoCode is on your desktop and in the Start menu.";
        bar.Visible = false;
        var steps = new Label();
        steps.SetBounds(36, 140, 470, 150); steps.ForeColor = ink; steps.Font = new Font("Segoe UI", 11f);
        steps.Text = "1.   Press Ctrl + Alt + T to open the island.\n\n"
                   + "2.   Connect Claude Code or Codex: ⋯ → Settings → Connections.\n\n"
                   + "3.   Updates come by themselves: Robo tells you when there is one.";
        Controls.Add(steps);
        button.Visible = true; button.Focus();
    }
}
