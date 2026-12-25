use serde::Serialize;
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{BOOL, HWND, LPARAM, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::{EnumDisplayMonitors, GetMonitorInfoW, HDC, HMONITOR, MONITORINFOEXW};
use windows::Win32::UI::Shell::{SHAppBarMessage, ABM_GETSTATE, ABM_SETSTATE, APPBARDATA};
use windows::Win32::UI::WindowsAndMessaging::{
    FindWindowExW, FindWindowW, IsWindowVisible, SendMessageTimeoutW, SetWindowPos, ShowWindow,
    ShowWindowAsync, SMTO_ABORTIFHUNG, SWP_HIDEWINDOW, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    SWP_NOZORDER, SWP_SHOWWINDOW, SW_HIDE, SW_SHOW,
};

static SUPPRESS_PRIMARY: AtomicBool = AtomicBool::new(false);
static SUPPRESS_SECONDARY: AtomicBool = AtomicBool::new(false);
static SHUTDOWN_RESTORED: AtomicBool = AtomicBool::new(false);
static REHIDE_DIRTY: AtomicBool = AtomicBool::new(false);
static LAST_HIDE_AT_MS: AtomicI64 = AtomicI64::new(0);
static REHIDE_WINDOW_START_MS: AtomicI64 = AtomicI64::new(0);
static REHIDE_COUNT_IN_WINDOW: AtomicI64 = AtomicI64::new(0);
static COOLDOWN_PRIMARY_MS: AtomicI64 = AtomicI64::new(0);
static COOLDOWN_SECONDARY_MS: AtomicI64 = AtomicI64::new(0);
static ORIG_APPBAR_STATE: AtomicI64 = AtomicI64::new(-1);
static ALTERED_APPBAR_STATE: AtomicBool = AtomicBool::new(false);

pub fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub fn is_suppressing_primary() -> bool {
    !SHUTDOWN_RESTORED.load(Ordering::Relaxed) && SUPPRESS_PRIMARY.load(Ordering::Relaxed)
}

pub fn is_suppressing_secondary() -> bool {
    !SHUTDOWN_RESTORED.load(Ordering::Relaxed) && SUPPRESS_SECONDARY.load(Ordering::Relaxed)
}

pub fn is_shutdown_restored() -> bool {
    SHUTDOWN_RESTORED.load(Ordering::Relaxed)
}

pub fn request_rehide_sweep() {
    if !SHUTDOWN_RESTORED.load(Ordering::Relaxed)
        && (SUPPRESS_PRIMARY.load(Ordering::Relaxed) || SUPPRESS_SECONDARY.load(Ordering::Relaxed))
    {
        REHIDE_DIRTY.store(true, Ordering::Relaxed);
    }
}

pub fn take_rehide_dirty() -> bool {
    REHIDE_DIRTY.swap(false, Ordering::Relaxed)
}

pub fn in_startup_hide_window() -> bool {
    let last = LAST_HIDE_AT_MS.load(Ordering::Relaxed);
    last > 0 && (now_ms() - last) < 12_000
}

/// Serialized, rate-limited native re-hide sweep called from the coalescer thread.
/// Never runs during shutdown restoration and caps consecutive re-hides per 2s window
/// to avoid show/hide storms or flickering.
pub fn enforce_suppression_sweep() {
    if SHUTDOWN_RESTORED.load(Ordering::Relaxed) {
        return;
    }
    let sup_p = SUPPRESS_PRIMARY.load(Ordering::Relaxed);
    let sup_s = SUPPRESS_SECONDARY.load(Ordering::Relaxed);
    if !sup_p && !sup_s {
        return;
    }
    let now = now_ms();
    let win_start = REHIDE_WINDOW_START_MS.load(Ordering::Relaxed);
    if now - win_start > 2000 {
        REHIDE_WINDOW_START_MS.store(now, Ordering::Relaxed);
        REHIDE_COUNT_IN_WINDOW.store(0, Ordering::Relaxed);
    }
    let prev_count = REHIDE_COUNT_IN_WINDOW.load(Ordering::Relaxed);
    if prev_count >= 12 {
        // Bounded recovery: stop thrashing if OS/another tool fights us repeatedly.
        return;
    }
    let mut hid_any = false;
    unsafe {
        if sup_p {
            let hp = find_primary_taskbar();
            if !hp.0.is_null() && IsWindowVisible(hp).as_bool() {
                apply_show_state(hp, false);
                hid_any = true;
            }
        }
        if sup_s {
            for hs in find_secondary_taskbars() {
                if IsWindowVisible(hs).as_bool() {
                    apply_show_state(hs, false);
                    hid_any = true;
                }
            }
        }
    }
    if hid_any {
        REHIDE_COUNT_IN_WINDOW.fetch_add(1, Ordering::Relaxed);
    }
}

pub fn extend_cooldown(extra_ms: i64) {
    let target = now_ms() + extra_ms.max(0);
    COOLDOWN_PRIMARY_MS.fetch_max(target, Ordering::Relaxed);
    COOLDOWN_SECONDARY_MS.fetch_max(target, Ordering::Relaxed);
}

pub fn should_report_taskbar_shown(is_primary: bool) -> bool {
    let now = now_ms();
    let cd = if is_primary {
        &COOLDOWN_PRIMARY_MS
    } else {
        &COOLDOWN_SECONDARY_MS
    };
    let prev = cd.load(Ordering::Relaxed);
    if now < prev {
        return false;
    }
    cd.store(now + 700, Ordering::Relaxed);
    true
}

#[derive(Debug, Clone, Serialize)]
pub struct TaskbarVisibility {
    pub ok: bool,
    pub visible: bool,
    pub total: i32,
    #[serde(rename = "visibleCount")]
    pub visible_count: i32,
    #[serde(rename = "primaryTotal")]
    pub primary_total: i32,
    #[serde(rename = "primaryVisible")]
    pub primary_visible: bool,
    #[serde(rename = "secondaryTotal")]
    pub secondary_total: i32,
    #[serde(rename = "secondaryVisible")]
    pub secondary_visible: i32,
    pub partial: bool,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct MonitorBaseline {
    pub device: String,
    pub primary: bool,
    pub mon: [i32; 4],
    pub work: [i32; 4],
}

unsafe fn find_primary_taskbar() -> HWND {
    FindWindowW(w!("Shell_TrayWnd"), PCWSTR::null()).unwrap_or(HWND::default())
}

unsafe fn find_secondary_taskbars() -> Vec<HWND> {
    let mut out = Vec::new();
    let mut prev = HWND::default();
    loop {
        let next = FindWindowExW(HWND::default(), prev, w!("Shell_SecondaryTrayWnd"), PCWSTR::null())
            .unwrap_or(HWND::default());
        if next.0.is_null() {
            break;
        }
        out.push(next);
        prev = next;
    }
    out
}

unsafe fn apply_show_state(hwnd: HWND, visible: bool) {
    if hwnd.0.is_null() {
        return;
    }
    if !visible {
        if !IsWindowVisible(hwnd).as_bool() {
            return;
        }
        let _ = ShowWindow(hwnd, SW_HIDE);
        let _ = SetWindowPos(
            hwnd,
            HWND::default(),
            0,
            0,
            0,
            0,
            SWP_NOSIZE | SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_HIDEWINDOW,
        );
        if !IsWindowVisible(hwnd).as_bool() {
            return;
        }
        let _ = ShowWindowAsync(hwnd, SW_HIDE);
        thread::sleep(Duration::from_millis(30));
        if IsWindowVisible(hwnd).as_bool() {
            let _ = SetWindowPos(
                hwnd,
                HWND::default(),
                0,
                0,
                0,
                0,
                SWP_NOSIZE | SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_HIDEWINDOW,
            );
        }
    } else {
        let _ = ShowWindow(hwnd, SW_SHOW);
        let _ = SetWindowPos(
            hwnd,
            HWND::default(),
            0,
            0,
            0,
            0,
            SWP_NOSIZE | SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW,
        );
        if !IsWindowVisible(hwnd).as_bool() {
            let _ = ShowWindowAsync(hwnd, SW_SHOW);
        }
    }
}

unsafe fn capture_orig_appbar_state(hp: HWND) {
    if hp.0.is_null() || ORIG_APPBAR_STATE.load(Ordering::Relaxed) >= 0 {
        return;
    }
    let mut abd = APPBARDATA {
        cbSize: std::mem::size_of::<APPBARDATA>() as u32,
        hWnd: hp,
        ..Default::default()
    };
    let st = SHAppBarMessage(ABM_GETSTATE, &mut abd) as i64;
    ORIG_APPBAR_STATE.store(st, Ordering::Relaxed);
}

unsafe fn set_appbar_autohide(hp: HWND, auto_hide: bool) {
    if hp.0.is_null() {
        return;
    }
    capture_orig_appbar_state(hp);
    let orig = ORIG_APPBAR_STATE.load(Ordering::Relaxed).max(0) as usize;
    let next = if auto_hide { orig | 1 } else { orig & !1 };
    let mut abd = APPBARDATA {
        cbSize: std::mem::size_of::<APPBARDATA>() as u32,
        hWnd: hp,
        lParam: LPARAM(next as isize),
        ..Default::default()
    };
    SHAppBarMessage(ABM_SETSTATE, &mut abd);
}

pub fn get_visibility(include_secondary: bool) -> TaskbarVisibility {
    unsafe {
        let mut total = 0;
        let mut visible = 0;
        let mut primary_total = 0;
        let mut primary_visible = false;
        let mut secondary_total = 0;
        let mut secondary_visible = 0;

        let hp = find_primary_taskbar();
        if !hp.0.is_null() {
            total += 1;
            primary_total += 1;
            if IsWindowVisible(hp).as_bool() {
                visible += 1;
                primary_visible = true;
            }
        }
        if include_secondary {
            for hs in find_secondary_taskbars() {
                total += 1;
                secondary_total += 1;
                if IsWindowVisible(hs).as_bool() {
                    visible += 1;
                    secondary_visible += 1;
                }
            }
        }
        let partial = !primary_visible && secondary_visible > 0;
        let reason = if total == 0 {
            "no_native_taskbar_found"
        } else if primary_visible {
            "primary_taskbar_remained_visible"
        } else if partial {
            "secondary_taskbar_remained_visible"
        } else {
            ""
        };
        TaskbarVisibility {
            ok: total > 0,
            visible: visible > 0,
            total,
            visible_count: visible,
            primary_total,
            primary_visible,
            secondary_total,
            secondary_visible,
            partial,
            reason: reason.to_string(),
        }
    }
}

pub fn hide_native_taskbars(include_secondary: bool, release_edge_autohide: bool) -> TaskbarVisibility {
    if SHUTDOWN_RESTORED.load(Ordering::Relaxed) {
        return get_visibility(include_secondary);
    }
    SUPPRESS_PRIMARY.store(true, Ordering::Relaxed);
    SUPPRESS_SECONDARY.store(include_secondary, Ordering::Relaxed);
    LAST_HIDE_AT_MS.store(now_ms(), Ordering::Relaxed);
    extend_cooldown(1600);

    unsafe {
        let hp = find_primary_taskbar();
        if !hp.0.is_null() {
            capture_orig_appbar_state(hp);
            let orig = ORIG_APPBAR_STATE.load(Ordering::Relaxed);
            if release_edge_autohide && orig >= 0 && (orig & 1) == 0 {
                set_appbar_autohide(hp, true);
                ALTERED_APPBAR_STATE.store(true, Ordering::Relaxed);
                thread::sleep(Duration::from_millis(160));
            }
            apply_show_state(hp, false);
        }
        if include_secondary {
            for hs in find_secondary_taskbars() {
                apply_show_state(hs, false);
            }
        }

        let start = Instant::now();
        let mut st = get_visibility(include_secondary);
        while start.elapsed() < Duration::from_millis(320)
            && (st.primary_visible || (include_secondary && st.secondary_visible > 0))
        {
            thread::sleep(Duration::from_millis(20));
            st = get_visibility(include_secondary);
        }

        // One bounded retry sweep for any stubborn secondary or primary tray window
        if st.primary_visible || (include_secondary && st.secondary_visible > 0) {
            if !hp.0.is_null() && st.primary_visible {
                apply_show_state(hp, false);
            }
            if include_secondary {
                for hs in find_secondary_taskbars() {
                    if IsWindowVisible(hs).as_bool() {
                        let _ = ShowWindow(hs, SW_HIDE);
                        let _ = SetWindowPos(
                            hs,
                            HWND::default(),
                            0,
                            0,
                            0,
                            0,
                            SWP_NOSIZE | SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_HIDEWINDOW,
                        );
                    }
                }
            }
            thread::sleep(Duration::from_millis(60));
            st = get_visibility(include_secondary);
        }

        if st.total == 0 || st.primary_total == 0 || st.primary_visible {
            SUPPRESS_PRIMARY.store(false, Ordering::Relaxed);
            SUPPRESS_SECONDARY.store(false, Ordering::Relaxed);
            restore_native_taskbars_internal(false);
        } else {
            st.ok = true;
        }
        st
    }
}

pub fn restore_native_taskbars_internal(is_shutdown: bool) -> TaskbarVisibility {
    if is_shutdown {
        SHUTDOWN_RESTORED.store(true, Ordering::Relaxed);
    }
    SUPPRESS_PRIMARY.store(false, Ordering::Relaxed);
    SUPPRESS_SECONDARY.store(false, Ordering::Relaxed);
    REHIDE_DIRTY.store(false, Ordering::Relaxed);

    if is_shutdown {
        let _ = clear_appbars();
    }

    unsafe {
        let hp = find_primary_taskbar();
        if !hp.0.is_null() {
            if ALTERED_APPBAR_STATE.swap(false, Ordering::Relaxed) {
                let orig = ORIG_APPBAR_STATE.load(Ordering::Relaxed);
                if orig >= 0 {
                    let mut abd = APPBARDATA {
                        cbSize: std::mem::size_of::<APPBARDATA>() as u32,
                        hWnd: hp,
                        lParam: LPARAM(orig as isize),
                        ..Default::default()
                    };
                    SHAppBarMessage(ABM_SETSTATE, &mut abd);
                }
            }
            apply_show_state(hp, true);
            let mut res: usize = 0;
            let _ = SendMessageTimeoutW(hp, 0, WPARAM(0), LPARAM(0), SMTO_ABORTIFHUNG, 180, Some(&mut res));
        }
        for hs in find_secondary_taskbars() {
            apply_show_state(hs, true);
        }

        // Bounded verification & retry sweep so all monitors are confirmed visible before returning.
        let start = Instant::now();
        let mut st = get_visibility(true);
        while start.elapsed() < Duration::from_millis(500) && st.total > 0 && st.visible_count < st.total {
            if !hp.0.is_null() && !IsWindowVisible(hp).as_bool() {
                apply_show_state(hp, true);
            }
            for hs in find_secondary_taskbars() {
                if !IsWindowVisible(hs).as_bool() {
                    apply_show_state(hs, true);
                }
            }
            thread::sleep(Duration::from_millis(25));
            st = get_visibility(true);
        }
        st
    }
}

pub fn set_all_taskbars_autohide(enable: bool) {
    unsafe {
        let hp = find_primary_taskbar();
        if !hp.0.is_null() {
            set_appbar_autohide(hp, enable);
        }
    }
}

pub fn get_workarea_baseline() -> (bool, Vec<MonitorBaseline>) {
    unsafe extern "system" fn mon_cb(hmon: HMONITOR, _hdc: HDC, _rc: *mut RECT, data: LPARAM) -> BOOL {
        let list = &mut *(data.0 as *mut Vec<MonitorBaseline>);
        let mut info = MONITORINFOEXW::default();
        info.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
        if GetMonitorInfoW(hmon, &mut info.monitorInfo as *mut _).as_bool() {
            let end = info.szDevice.iter().position(|&c| c == 0).unwrap_or(info.szDevice.len());
            let device = String::from_utf16_lossy(&info.szDevice[..end]);
            let m = info.monitorInfo.rcMonitor;
            let w = info.monitorInfo.rcWork;
            list.push(MonitorBaseline {
                device,
                primary: (info.monitorInfo.dwFlags & 1) != 0,
                mon: [m.left, m.top, m.right, m.bottom],
                work: [w.left, w.top, w.right, w.bottom],
            });
        }
        BOOL(1)
    }

    let mut monitors: Vec<MonitorBaseline> = Vec::new();
    let mut was_auto_hide = false;
    unsafe {
        let hp = find_primary_taskbar();
        if !hp.0.is_null() {
            capture_orig_appbar_state(hp);
            let orig = ORIG_APPBAR_STATE.load(Ordering::Relaxed);
            was_auto_hide = orig >= 0 && (orig & 1) != 0;
        }
        let _ = EnumDisplayMonitors(
            HDC::default(),
            None,
            Some(mon_cb),
            LPARAM(&mut monitors as *mut _ as isize),
        );
    }
    (was_auto_hide, monitors)
}

#[derive(Debug, Clone, serde::Deserialize)]
pub struct AppBarSpec {
    #[serde(default)]
    pub device: String,
    #[serde(default = "default_bottom_edge")]
    pub edge: u32,
    #[serde(default)]
    pub left: i32,
    #[serde(default)]
    pub top: i32,
    #[serde(default)]
    pub right: i32,
    #[serde(default)]
    pub bottom: i32,
    #[serde(default)]
    pub hwnd: String,
}

fn default_bottom_edge() -> u32 {
    3
}

fn registered_appbars() -> &'static std::sync::Mutex<Vec<isize>> {
    static LIST: std::sync::OnceLock<std::sync::Mutex<Vec<isize>>> = std::sync::OnceLock::new();
    LIST.get_or_init(|| std::sync::Mutex::new(Vec::new()))
}

pub fn clear_appbars() -> usize {
    use windows::Win32::UI::Shell::ABM_REMOVE;
    let hwnds: Vec<isize> = {
        let mut g = registered_appbars().lock().unwrap_or_else(|e| e.into_inner());
        std::mem::take(&mut *g)
    };
    let mut removed = 0usize;
    unsafe {
        for raw in hwnds {
            let hwnd = HWND(raw as *mut _);
            if !hwnd.0.is_null() {
                let mut abd = APPBARDATA {
                    cbSize: std::mem::size_of::<APPBARDATA>() as u32,
                    hWnd: hwnd,
                    ..Default::default()
                };
                SHAppBarMessage(ABM_REMOVE, &mut abd);
                removed += 1;
            }
        }
    }
    removed
}

pub fn sync_appbars(specs: &[AppBarSpec]) -> serde_json::Value {
    use windows::Win32::UI::Shell::{ABM_NEW, ABM_QUERYPOS, ABM_SETPOS};
    let _ = clear_appbars();
    let mut applied = Vec::new();
    let mut next_list = Vec::new();
    unsafe {
        for spec in specs {
            let hwnd_val = spec.hwnd.trim().parse::<isize>().unwrap_or(0);
            let hwnd = HWND(hwnd_val as *mut _);
            if hwnd.0.is_null() || spec.right <= spec.left || spec.bottom <= spec.top {
                continue;
            }
            let mut abd = APPBARDATA {
                cbSize: std::mem::size_of::<APPBARDATA>() as u32,
                hWnd: hwnd,
                uEdge: spec.edge,
                rc: RECT {
                    left: spec.left,
                    top: spec.top,
                    right: spec.right,
                    bottom: spec.bottom,
                },
                ..Default::default()
            };
            let reg = SHAppBarMessage(ABM_NEW, &mut abd);
            if reg == 0 {
                continue;
            }
            let _ = SHAppBarMessage(ABM_QUERYPOS, &mut abd);
            let _ = SHAppBarMessage(ABM_SETPOS, &mut abd);
            next_list.push(hwnd_val);
            applied.push(serde_json::json!({
                "device": spec.device,
                "hwnd": hwnd_val.to_string(),
                "edge": spec.edge,
                "rc": [abd.rc.left, abd.rc.top, abd.rc.right, abd.rc.bottom]
            }));
        }
    }
    {
        let mut g = registered_appbars().lock().unwrap_or_else(|e| e.into_inner());
        *g = next_list;
    }
    serde_json::json!({ "monitors": applied, "count": applied.len() })
}

pub fn query_recycle_bin() -> serde_json::Value {
    use windows::Win32::UI::Shell::{SHQueryRecycleBinW, SHQUERYRBINFO};
    unsafe {
        let mut info = SHQUERYRBINFO {
            cbSize: std::mem::size_of::<SHQUERYRBINFO>() as u32,
            i64Size: 0,
            i64NumItems: 0,
        };
        if SHQueryRecycleBinW(PCWSTR::null(), &mut info).is_ok() {
            serde_json::json!({
                "itemCount": info.i64NumItems.max(0),
                "totalBytes": info.i64Size.max(0),
                "empty": info.i64NumItems <= 0
            })
        } else {
            serde_json::json!({ "itemCount": 0, "totalBytes": 0, "empty": true })
        }
    }
}

pub fn empty_recycle_bin() -> serde_json::Value {
    use windows::Win32::UI::Shell::{SHEmptyRecycleBinW, SHERB_NOCONFIRMATION, SHERB_NOPROGRESSUI, SHERB_NOSOUND};
    unsafe {
        let _ = SHEmptyRecycleBinW(
            HWND::default(),
            PCWSTR::null(),
            SHERB_NOCONFIRMATION | SHERB_NOPROGRESSUI | SHERB_NOSOUND,
        );
    }
    query_recycle_bin()
}
