use crate::input::force_foreground;
use crate::protocol::say_json;
use crate::taskbar::{
    enforce_suppression_sweep, in_startup_hide_window, is_shutdown_restored,
    is_suppressing_primary, is_suppressing_secondary, request_rehide_sweep,
    should_report_taskbar_shown, take_rehide_dirty,
};
use serde::Serialize;
use std::ffi::OsStr;
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::thread;
use std::time::{Duration, Instant};
use windows::core::PWSTR;
use windows::Win32::Foundation::{BOOL, CloseHandle, HWND, LPARAM, RECT, WPARAM};
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED};
use windows::Win32::Graphics::Gdi::{GetMonitorInfoW, MonitorFromRect, MonitorFromWindow, MONITORINFOEXW, MONITOR_DEFAULTTONEAREST};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::Accessibility::{SetWinEventHook, UnhookWinEvent, HWINEVENTHOOK};
use windows::Win32::UI::WindowsAndMessaging::{
    DispatchMessageW, EnumWindows, GetAncestor, GetClassNameW, GetForegroundWindow, GetMessageW,
    GetWindowLongW, GetWindowPlacement, GetWindowRect, GetWindowTextW, GetWindowThreadProcessId,
    IsHungAppWindow, IsIconic, IsWindow, IsWindowVisible, IsZoomed, PostMessageW, ShowWindowAsync,
    TranslateMessage, EVENT_OBJECT_CREATE, EVENT_OBJECT_DESTROY, EVENT_OBJECT_NAMECHANGE,
    EVENT_OBJECT_SHOW, EVENT_SYSTEM_FOREGROUND, EVENT_SYSTEM_MINIMIZEEND, EVENT_SYSTEM_MINIMIZESTART,
    GA_ROOT, GWL_EXSTYLE, MSG, SC_CLOSE, SC_MAXIMIZE, SC_MINIMIZE, SC_RESTORE, SW_MAXIMIZE,
    SW_MINIMIZE, SW_RESTORE, WINEVENT_OUTOFCONTEXT, WINEVENT_SKIPOWNPROCESS, WINDOWPLACEMENT,
    WM_CLOSE, WM_SYSCOMMAND, WS_EX_TOOLWINDOW,
};

static PARENT_PID: AtomicU32 = AtomicU32::new(0);
static EVENTS_DIRTY: AtomicBool = AtomicBool::new(false);

pub fn set_parent_pid(pid: u32) {
    PARENT_PID.store(pid, Ordering::Relaxed);
}

#[derive(Debug, Clone, Serialize)]
pub struct WindowBounds {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

#[derive(Debug, Clone, Serialize)]
pub struct WindowInfo {
    pub hwnd: String,
    pub title: String,
    pub proc: String,
    #[serde(rename = "processName")]
    pub process_name: String,
    pub path: String,
    #[serde(rename = "className")]
    pub class_name: String,
    pub pid: u32,
    #[serde(rename = "onCurrentDesktop")]
    pub on_current_desktop: bool,
    #[serde(rename = "isMax")]
    pub is_max: bool,
    #[serde(rename = "isMin")]
    pub is_min: bool,
    #[serde(rename = "isActive")]
    pub is_active: bool,
    pub screen: String,
    #[serde(rename = "hMonitor")]
    pub h_monitor: String,
    pub bounds: WindowBounds,
    #[serde(rename = "isHung")]
    pub is_hung: bool,
}

unsafe fn get_class_name(hwnd: HWND) -> String {
    let mut buf = [0u16; 128];
    let n = GetClassNameW(hwnd, &mut buf);
    String::from_utf16_lossy(&buf[..n.max(0) as usize])
}

unsafe fn get_window_text(hwnd: HWND) -> String {
    let mut buf = [0u16; 512];
    let n = GetWindowTextW(hwnd, &mut buf);
    String::from_utf16_lossy(&buf[..n.max(0) as usize]).trim().to_string()
}

unsafe fn get_process_path(pid: u32) -> (String, String) {
    if pid == 0 {
        return (String::new(), String::new());
    }
    let Ok(hproc) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
        return (String::new(), String::new());
    };
    let mut buf = [0u16; 512];
    let mut len = buf.len() as u32;
    let ok = QueryFullProcessImageNameW(hproc, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut len).is_ok();
    let _ = CloseHandle(hproc);
    if !ok {
        return (String::new(), String::new());
    }
    let full = String::from_utf16_lossy(&buf[..len as usize]);
    let stem = Path::new(&full)
        .file_stem()
        .and_then(OsStr::to_str)
        .unwrap_or("")
        .to_lowercase();
    (full, stem)
}

unsafe fn is_cloaked(hwnd: HWND) -> bool {
    let mut cloaked: i32 = 0;
    let hr = DwmGetWindowAttribute(
        hwnd,
        DWMWA_CLOAKED,
        &mut cloaked as *mut _ as *mut _,
        std::mem::size_of::<i32>() as u32,
    );
    hr.is_ok() && cloaked != 0
}

unsafe fn is_protected_window(hwnd: HWND) -> bool {
    if hwnd.0.is_null() || !IsWindow(hwnd).as_bool() {
        return true;
    }
    let mut pid = 0u32;
    GetWindowThreadProcessId(hwnd, Some(&mut pid));
    let ppid = PARENT_PID.load(Ordering::Relaxed);
    if ppid > 0 && pid == ppid {
        return true;
    }
    let cls = get_class_name(hwnd);
    if matches!(
        cls.as_str(),
        "Progman"
            | "WorkerW"
            | "Shell_TrayWnd"
            | "Shell_SecondaryTrayWnd"
            | "EdgeUiInputTopWndClass"
            | "TopLevelWindowForOverflowXamlIsland"
    ) {
        return true;
    }
    false
}

unsafe fn resolve_monitor_info(hwnd: HWND, is_min: bool) -> (String, String) {
    let mut hmon = if is_min {
        let mut wp = WINDOWPLACEMENT {
            length: std::mem::size_of::<WINDOWPLACEMENT>() as u32,
            ..Default::default()
        };
        if GetWindowPlacement(hwnd, &mut wp).is_ok() {
            let nr = wp.rcNormalPosition;
            if (nr.right - nr.left) > 0 && (nr.bottom - nr.top) > 0 && nr.left > -30000 && nr.top > -30000 {
                MonitorFromRect(&nr, MONITOR_DEFAULTTONEAREST)
            } else {
                MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST)
            }
        } else {
            MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST)
        }
    } else {
        MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST)
    };
    if hmon.0.is_null() {
        hmon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
    }
    let mut info = MONITORINFOEXW::default();
    info.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
    let screen = if GetMonitorInfoW(hmon, &mut info.monitorInfo as *mut _).as_bool() {
        let m = info.monitorInfo.rcMonitor;
        format!("{},{},{},{}", m.left, m.top, m.right - m.left, m.bottom - m.top)
    } else {
        String::new()
    };
    (screen, (hmon.0 as isize).to_string())
}

pub fn get_taskbar_windows() -> Vec<WindowInfo> {
    struct Ctx {
        fg_root: HWND,
        items: Vec<WindowInfo>,
    }

    unsafe extern "system" fn enum_cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let ctx = &mut *(lparam.0 as *mut Ctx);
        if !IsWindowVisible(hwnd).as_bool() {
            return BOOL(1);
        }
        let ex_style = GetWindowLongW(hwnd, GWL_EXSTYLE) as u32;
        if (ex_style & WS_EX_TOOLWINDOW.0) != 0 {
            return BOOL(1);
        }
        if is_protected_window(hwnd) || is_cloaked(hwnd) {
            return BOOL(1);
        }
        let title = get_window_text(hwnd);
        if title.is_empty() || matches!(title.as_str(), "Program Manager" | "Windows Input Experience" | "MeNotch" | "MeNotch Custom Taskbar Dock") {
            return BOOL(1);
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        let (path, proc_name) = get_process_path(pid);
        if matches!(proc_name.as_str(), "menotch" | "electron") {
            return BOOL(1);
        }
        let cls = get_class_name(hwnd);
        let is_min = IsIconic(hwnd).as_bool();
        let is_max = IsZoomed(hwnd).as_bool();
        let is_hung = IsHungAppWindow(hwnd).as_bool();
        let is_active = !ctx.fg_root.0.is_null() && hwnd == ctx.fg_root;
        let (screen, h_monitor) = resolve_monitor_info(hwnd, is_min);
        let mut rc = RECT::default();
        let _ = GetWindowRect(hwnd, &mut rc);
        ctx.items.push(WindowInfo {
            hwnd: (hwnd.0 as isize).to_string(),
            title,
            proc: proc_name.clone(),
            process_name: proc_name,
            path,
            class_name: cls,
            pid,
            on_current_desktop: true,
            is_max,
            is_min,
            is_active,
            screen,
            h_monitor,
            bounds: WindowBounds {
                left: rc.left,
                top: rc.top,
                right: rc.right,
                bottom: rc.bottom,
            },
            is_hung,
        });
        BOOL(1)
    }

    unsafe {
        let fg = GetForegroundWindow();
        let fg_root = if !fg.0.is_null() {
            let r = GetAncestor(fg, GA_ROOT);
            if !r.0.is_null() { r } else { fg }
        } else {
            HWND::default()
        };
        let mut ctx = Ctx {
            fg_root,
            items: Vec::with_capacity(32),
        };
        let _ = EnumWindows(Some(enum_cb), LPARAM(&mut ctx as *mut _ as isize));
        ctx.items
    }
}

pub fn get_front_window() -> serde_json::Value {
    unsafe {
        let fg = GetForegroundWindow();
        if fg.0.is_null() || !IsWindow(fg).as_bool() {
            return serde_json::json!({ "hwnd": "", "title": "", "proc": "" });
        }
        let root = GetAncestor(fg, GA_ROOT);
        let target = if !root.0.is_null() { root } else { fg };
        let mut pid = 0u32;
        GetWindowThreadProcessId(target, Some(&mut pid));
        let (path, proc_name) = get_process_path(pid);
        let title = get_window_text(target);
        let cls = get_class_name(target);
        serde_json::json!({
            "hwnd": (target.0 as isize).to_string(),
            "title": title,
            "proc": proc_name,
            "path": path,
            "className": cls,
            "pid": pid
        })
    }
}

pub fn execute_window_action(action: &str, hwnd_val: isize) -> serde_json::Value {
    unsafe {
        let raw = HWND(hwnd_val as *mut _);
        if raw.0.is_null() || !IsWindow(raw).as_bool() {
            return serde_json::json!({
                "ok": false,
                "status": "rejected",
                "reason": "invalid_hwnd",
                "state": "",
                "isForeground": false
            });
        }
        let root = GetAncestor(raw, GA_ROOT);
        let target = if !root.0.is_null() { root } else { raw };
        if is_protected_window(target) {
            return serde_json::json!({
                "ok": false,
                "status": "rejected",
                "reason": "protected_window",
                "state": "",
                "isForeground": false
            });
        }
        let hung = IsHungAppWindow(target).as_bool();
        let wait_ms = if hung { 20 } else { 150 };

        match action {
            "close" => {
                let sent = PostMessageW(target, WM_CLOSE, WPARAM(0), LPARAM(0)).is_ok()
                    || PostMessageW(target, WM_SYSCOMMAND, WPARAM(SC_CLOSE as usize), LPARAM(0)).is_ok();
                if !sent {
                    return serde_json::json!({ "ok": false, "status": "rejected", "reason": "close_post_failed", "state": "", "isForeground": false });
                }
                serde_json::json!({ "ok": true, "status": "completed", "reason": "", "state": "closing", "isForeground": false })
            }
            "min" => {
                if !IsIconic(target).as_bool() {
                    let _ = ShowWindowAsync(target, SW_MINIMIZE);
                    let dl = Instant::now() + Duration::from_millis(wait_ms);
                    while Instant::now() < dl && !IsIconic(target).as_bool() {
                        thread::sleep(Duration::from_millis(5));
                    }
                    if !IsIconic(target).as_bool() && !hung {
                        let _ = PostMessageW(target, WM_SYSCOMMAND, WPARAM(SC_MINIMIZE as usize), LPARAM(0));
                        thread::sleep(Duration::from_millis(40));
                    }
                }
                let ok = IsIconic(target).as_bool();
                serde_json::json!({
                    "ok": ok,
                    "status": if ok { "completed" } else { "confirmation_timed_out" },
                    "reason": if ok { "" } else { "minimize_not_confirmed" },
                    "state": if ok { "minimized" } else { "visible" },
                    "isForeground": false
                })
            }
            "max" => {
                if IsIconic(target).as_bool() {
                    let _ = ShowWindowAsync(target, SW_RESTORE);
                    thread::sleep(Duration::from_millis(40));
                }
                let _ = ShowWindowAsync(target, SW_MAXIMIZE);
                let dl = Instant::now() + Duration::from_millis(wait_ms);
                while Instant::now() < dl && !IsZoomed(target).as_bool() {
                    thread::sleep(Duration::from_millis(5));
                }
                if !IsZoomed(target).as_bool() && !hung {
                    let _ = PostMessageW(target, WM_SYSCOMMAND, WPARAM(SC_MAXIMIZE as usize), LPARAM(0));
                    thread::sleep(Duration::from_millis(40));
                }
                let fg = force_foreground(target, 160);
                let ok = IsZoomed(target).as_bool();
                serde_json::json!({
                    "ok": ok,
                    "status": if ok { "completed" } else { "confirmation_timed_out" },
                    "reason": if ok { "" } else { "maximize_not_confirmed" },
                    "state": if ok { "maximized" } else { "visible" },
                    "isForeground": fg
                })
            }
            "restore" => {
                let _ = ShowWindowAsync(target, SW_RESTORE);
                let dl = Instant::now() + Duration::from_millis(wait_ms);
                while Instant::now() < dl && (IsIconic(target).as_bool() || IsZoomed(target).as_bool()) {
                    thread::sleep(Duration::from_millis(5));
                }
                if IsIconic(target).as_bool() && !hung {
                    let _ = PostMessageW(target, WM_SYSCOMMAND, WPARAM(SC_RESTORE as usize), LPARAM(0));
                    thread::sleep(Duration::from_millis(40));
                }
                let fg = force_foreground(target, 160);
                let ok = !IsIconic(target).as_bool();
                serde_json::json!({
                    "ok": ok,
                    "status": if ok { "completed" } else { "confirmation_timed_out" },
                    "reason": if ok { "" } else { "restore_not_confirmed" },
                    "state": if ok { "restored" } else { "minimized" },
                    "isForeground": fg
                })
            }
            "focus" => {
                let was_min = IsIconic(target).as_bool();
                if was_min {
                    let _ = ShowWindowAsync(target, SW_RESTORE);
                    let dl = Instant::now() + Duration::from_millis(wait_ms);
                    while Instant::now() < dl && IsIconic(target).as_bool() {
                        thread::sleep(Duration::from_millis(5));
                    }
                    if IsIconic(target).as_bool() {
                        let _ = PostMessageW(target, WM_SYSCOMMAND, WPARAM(SC_RESTORE as usize), LPARAM(0));
                        thread::sleep(Duration::from_millis(40));
                    }
                    if IsIconic(target).as_bool() {
                        return serde_json::json!({ "ok": false, "status": "confirmation_timed_out", "reason": "restore_not_confirmed", "state": "minimized", "isForeground": false });
                    }
                }
                let fg = force_foreground(target, 180);
                let ok = was_min || fg;
                let state = if IsZoomed(target).as_bool() {
                    "maximized"
                } else if fg {
                    "focused"
                } else {
                    "restored"
                };
                serde_json::json!({
                    "ok": ok,
                    "status": if ok { "completed" } else { "rejected" },
                    "reason": if fg { "" } else if was_min { "restored_focus_restricted" } else { "focus_blocked_by_os" },
                    "state": state,
                    "isForeground": fg
                })
            }
            "toggle" => {
                if IsIconic(target).as_bool() {
                    execute_window_action("focus", hwnd_val)
                } else if GetForegroundWindow() == target || GetAncestor(GetForegroundWindow(), GA_ROOT) == target {
                    execute_window_action("min", hwnd_val)
                } else {
                    execute_window_action("focus", hwnd_val)
                }
            }
            _ => serde_json::json!({ "ok": false, "status": "rejected", "reason": "unknown_action", "state": "", "isForeground": false }),
        }
    }
}

pub fn send_window_to_bottom(hwnd_val: isize) -> serde_json::Value {
    use windows::Win32::UI::WindowsAndMessaging::{SetWindowPos, HWND_BOTTOM, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE};
    unsafe {
        let raw = HWND(hwnd_val as *mut _);
        if raw.0.is_null() || !IsWindow(raw).as_bool() {
            return serde_json::json!({ "ok": false, "reason": "invalid_hwnd" });
        }
        let root = GetAncestor(raw, GA_ROOT);
        let target = if !root.0.is_null() { root } else { raw };
        if is_protected_window(target) {
            return serde_json::json!({ "ok": false, "reason": "protected_window" });
        }
        let ok = SetWindowPos(target, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE).is_ok();
        serde_json::json!({ "ok": ok })
    }
}

pub fn launch_with_monitor(spec: &serde_json::Value) -> serde_json::Value {
    use windows::core::{HSTRING, PCWSTR};
    use windows::Win32::Foundation::POINT;
    use windows::Win32::Graphics::Gdi::MonitorFromPoint;
    use windows::Win32::System::Threading::GetProcessId;
    use windows::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_FLAG_NO_UI, SEE_MASK_HMONITOR, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};
    use windows::Win32::UI::WindowsAndMessaging::AllowSetForegroundWindow;

    let file = spec.get("file").and_then(|v| v.as_str()).unwrap_or("").trim();
    if file.is_empty() {
        return serde_json::json!({ "ok": false, "status": "rejected", "reason": "missing_file" });
    }
    let parameters = spec.get("parameters").and_then(|v| v.as_str()).unwrap_or("");
    let directory = spec.get("directory").and_then(|v| v.as_str()).unwrap_or("");
    let verb = spec.get("verb").and_then(|v| v.as_str()).unwrap_or("");
    let tx = spec.get("x").and_then(|v| v.as_i64()).unwrap_or(0) as i32;
    let ty = spec.get("y").and_then(|v| v.as_i64()).unwrap_or(0) as i32;
    let show_cmd = spec.get("showCmd").and_then(|v| v.as_i64()).unwrap_or(1).max(1) as i32;

    let pre_hwnds: Vec<String> = get_taskbar_windows().into_iter().map(|w| w.hwnd).collect();
    let h_file = HSTRING::from(file);
    let h_params = HSTRING::from(parameters);
    let h_dir = HSTRING::from(directory);
    let h_verb = HSTRING::from(verb);

    unsafe {
        let _ = AllowSetForegroundWindow(u32::MAX);
        let hmon = MonitorFromPoint(POINT { x: tx, y: ty }, MONITOR_DEFAULTTONEAREST);
        let mut sei = SHELLEXECUTEINFOW {
            cbSize: std::mem::size_of::<SHELLEXECUTEINFOW>() as u32,
            fMask: SEE_MASK_HMONITOR | SEE_MASK_FLAG_NO_UI | SEE_MASK_NOASYNC | SEE_MASK_NOCLOSEPROCESS,
            lpVerb: if verb.is_empty() { PCWSTR::null() } else { PCWSTR(h_verb.as_ptr()) },
            lpFile: PCWSTR(h_file.as_ptr()),
            lpParameters: if parameters.is_empty() { PCWSTR::null() } else { PCWSTR(h_params.as_ptr()) },
            lpDirectory: if directory.is_empty() { PCWSTR::null() } else { PCWSTR(h_dir.as_ptr()) },
            nShow: show_cmd,
            Anonymous: windows::Win32::UI::Shell::SHELLEXECUTEINFOW_0 {
                hMonitor: windows::Win32::Foundation::HANDLE(hmon.0),
            },
            ..Default::default()
        };
        let ok = ShellExecuteExW(&mut sei).is_ok();
        let mut pid = 0u32;
        if !sei.hProcess.0.is_null() {
            pid = GetProcessId(sei.hProcess);
            let _ = CloseHandle(sei.hProcess);
        }
        serde_json::json!({
            "ok": ok,
            "target": file,
            "via": if !hmon.0.is_null() { "shellexecute_hmonitor" } else { "shellexecute_ok" },
            "pid": pid,
            "hMonitor": (hmon.0 as isize).to_string(),
            "preHwnds": pre_hwnds,
            "status": if ok { "completed" } else { "rejected" },
            "reason": if ok { "" } else { "shellexecute_failed" }
        })
    }
}

pub fn move_new_window_to_monitor(hwnd_val: isize, work_l: i32, work_t: i32, work_w: i32, work_h: i32) -> serde_json::Value {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::Graphics::Gdi::MonitorFromPoint;
    use windows::Win32::UI::WindowsAndMessaging::{GetWindow, SetWindowPos, GW_OWNER, SWP_NOACTIVATE, SWP_NOZORDER, SW_MAXIMIZE};

    unsafe {
        let raw = HWND(hwnd_val as *mut _);
        if raw.0.is_null() || !IsWindow(raw).as_bool() {
            return serde_json::json!({ "ok": false, "hwnd": hwnd_val.to_string(), "moved": false, "reason": "invalid_hwnd", "status": "rejected" });
        }
        let root = GetAncestor(raw, GA_ROOT);
        let target = if !root.0.is_null() { root } else { raw };
        if is_protected_window(target) {
            return serde_json::json!({ "ok": false, "hwnd": hwnd_val.to_string(), "moved": false, "reason": "protected_window", "status": "rejected" });
        }
        if IsIconic(target).as_bool() {
            return serde_json::json!({ "ok": false, "hwnd": hwnd_val.to_string(), "moved": false, "reason": "minimized", "status": "rejected" });
        }
        if is_cloaked(target) {
            return serde_json::json!({ "ok": false, "hwnd": hwnd_val.to_string(), "moved": false, "reason": "cloaked", "status": "rejected" });
        }
        if GetWindow(target, GW_OWNER).map(|h| !h.0.is_null()).unwrap_or(false) {
            return serde_json::json!({ "ok": false, "hwnd": hwnd_val.to_string(), "moved": false, "reason": "owned_window", "status": "rejected" });
        }
        let cur_mon = MonitorFromWindow(target, MONITOR_DEFAULTTONEAREST);
        let dst_mon = MonitorFromPoint(POINT { x: work_l + (work_w / 2).max(1), y: work_t + (work_h / 2).max(1) }, MONITOR_DEFAULTTONEAREST);
        if !cur_mon.0.is_null() && !dst_mon.0.is_null() && cur_mon == dst_mon {
            return serde_json::json!({ "ok": true, "hwnd": hwnd_val.to_string(), "moved": true, "reason": "already_on_target_monitor", "status": "completed" });
        }
        let was_max = IsZoomed(target).as_bool();
        let mut src_mi = MONITORINFOEXW::default();
        src_mi.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
        let has_src = !cur_mon.0.is_null() && GetMonitorInfoW(cur_mon, &mut src_mi.monitorInfo as *mut _).as_bool();
        let mut rc = RECT::default();
        if GetWindowRect(target, &mut rc).is_err() {
            return serde_json::json!({ "ok": false, "hwnd": hwnd_val.to_string(), "moved": false, "reason": "getrect_failed", "status": "rejected" });
        }
        let mut cur_w = (rc.right - rc.left).max(320);
        let mut cur_h = (rc.bottom - rc.top).max(220);
        let mut rel_x = if has_src { rc.left - src_mi.monitorInfo.rcWork.left } else { 48 };
        let mut rel_y = if has_src { rc.top - src_mi.monitorInfo.rcWork.top } else { 48 };
        if was_max {
            let mut wp = WINDOWPLACEMENT { length: std::mem::size_of::<WINDOWPLACEMENT>() as u32, ..Default::default() };
            if GetWindowPlacement(target, &mut wp).is_ok() {
                let nr = wp.rcNormalPosition;
                if nr.right > nr.left && nr.bottom > nr.top {
                    cur_w = (nr.right - nr.left).max(320);
                    cur_h = (nr.bottom - nr.top).max(220);
                }
            }
            let _ = ShowWindowAsync(target, SW_RESTORE);
            let dl = Instant::now() + Duration::from_millis(120);
            while Instant::now() < dl && IsZoomed(target).as_bool() {
                thread::sleep(Duration::from_millis(5));
            }
            if GetWindowRect(target, &mut rc).is_ok() {
                cur_w = (rc.right - rc.left).max(320);
                cur_h = (rc.bottom - rc.top).max(220);
                if has_src {
                    rel_x = rc.left - src_mi.monitorInfo.rcWork.left;
                    rel_y = rc.top - src_mi.monitorInfo.rcWork.top;
                }
            }
        }
        let dst_w = if cur_w > work_w { work_w.max(320) } else { cur_w };
        let dst_h = if cur_h > work_h { work_h.max(220) } else { cur_h };
        let max_ox = (work_w - dst_w).max(0);
        let max_oy = (work_h - dst_h).max(0);
        let off_x = if has_src { rel_x.clamp(0, max_ox) } else { max_ox / 2 };
        let off_y = if has_src { rel_y.clamp(0, max_oy) } else { max_oy / 2 };
        let ok = SetWindowPos(target, HWND::default(), work_l + off_x, work_t + off_y, dst_w, dst_h, SWP_NOZORDER | SWP_NOACTIVATE).is_ok();
        if ok && was_max {
            let _ = ShowWindowAsync(target, SW_MAXIMIZE);
        }
        serde_json::json!({
            "ok": ok,
            "hwnd": hwnd_val.to_string(),
            "moved": ok,
            "reason": if ok { if was_max { "moved_and_remaximized" } else { "moved_to_target_monitor" } } else { "setwindowpos_failed" },
            "status": if ok { "completed" } else { "rejected" }
        })
    }
}

unsafe extern "system" fn win_event_cb(
    _hook: HWINEVENTHOOK,
    event: u32,
    hwnd: HWND,
    id_obj: i32,
    id_child: i32,
    _tid: u32,
    _ms: u32,
) {
    if hwnd.0.is_null() || id_obj != 0 || id_child != 0 {
        return;
    }
    if (event == EVENT_OBJECT_SHOW || event == EVENT_OBJECT_CREATE)
        && !is_shutdown_restored()
        && (is_suppressing_primary() || is_suppressing_secondary())
    {
        let cls = get_class_name(hwnd);
        if cls == "Shell_TrayWnd" && is_suppressing_primary() {
            if event == EVENT_OBJECT_CREATE {
                request_rehide_sweep();
                say_json(serde_json::json!({ "shell_taskbar_recreated": true }));
            } else if IsWindowVisible(hwnd).as_bool() {
                request_rehide_sweep();
                if should_report_taskbar_shown(true) {
                    say_json(serde_json::json!({ "native_taskbar_shown": true, "primary": true }));
                }
            }
            return;
        }
        if cls == "Shell_SecondaryTrayWnd" && is_suppressing_secondary() {
            if event == EVENT_OBJECT_CREATE {
                request_rehide_sweep();
                say_json(serde_json::json!({ "shell_taskbar_recreated": true }));
            } else if IsWindowVisible(hwnd).as_bool() {
                request_rehide_sweep();
                if should_report_taskbar_shown(false) {
                    say_json(serde_json::json!({ "native_taskbar_shown": true, "primary": false }));
                }
            }
            return;
        }
    }
    if matches!(
        event,
        EVENT_SYSTEM_FOREGROUND
            | EVENT_SYSTEM_MINIMIZESTART
            | EVENT_SYSTEM_MINIMIZEEND
            | EVENT_OBJECT_CREATE
            | EVENT_OBJECT_DESTROY
            | EVENT_OBJECT_NAMECHANGE
    ) {
        EVENTS_DIRTY.store(true, Ordering::Relaxed);
    }
}

pub fn start_event_pump() {
    thread::Builder::new()
        .name("menotch-winevent".to_string())
        .spawn(|| unsafe {
            let flags = WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS;
            let h1 = SetWinEventHook(EVENT_SYSTEM_FOREGROUND, EVENT_SYSTEM_MINIMIZEEND, None, Some(win_event_cb), 0, 0, flags);
            let h2 = SetWinEventHook(EVENT_OBJECT_CREATE, EVENT_OBJECT_NAMECHANGE, None, Some(win_event_cb), 0, 0, flags);
            let mut msg = MSG::default();
            while GetMessageW(&mut msg, HWND::default(), 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
            if !h1.is_invalid() {
                let _ = UnhookWinEvent(h1);
            }
            if !h2.is_invalid() {
                let _ = UnhookWinEvent(h2);
            }
        })
        .ok();

    thread::Builder::new()
        .name("menotch-win-coalesce".to_string())
        .spawn(|| {
            let mut sweep_tick: u32 = 0;
            loop {
                thread::sleep(Duration::from_millis(85));
                sweep_tick = sweep_tick.wrapping_add(1);
                let interval = if in_startup_hide_window() { 3 } else { 12 };
                if take_rehide_dirty() || (sweep_tick % interval == 0) {
                    // Fast ~255ms sweep during the first 12s after hide_native_taskbars
                    // to eliminate the secondary taskbar startup gap, then ~1s steady-state.
                    enforce_suppression_sweep();
                }
                if EVENTS_DIRTY.swap(false, Ordering::Relaxed) {
                    say_json(serde_json::json!({ "windows": get_taskbar_windows() }));
                    say_json(serde_json::json!({ "front": get_front_window() }));
                }
            }
        })
        .ok();
}
