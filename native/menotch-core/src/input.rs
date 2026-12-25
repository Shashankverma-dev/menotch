use serde::Serialize;
use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
use windows::Win32::System::Threading::{
    AttachThreadInput, GetCurrentThreadId, OpenProcess, QueryFullProcessImageNameW,
    PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::Foundation::CloseHandle;
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, MapVirtualKeyW, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT,
    KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, MAPVK_VK_TO_VSC, VIRTUAL_KEY,
};
use windows::Win32::UI::WindowsAndMessaging::{
    AllowSetForegroundWindow, BringWindowToTop, GetAncestor, GetForegroundWindow,
    GetMenu, GetMenuItemCount, GetMenuItemID, GetMenuState, GetMenuStringW, GetSystemMenu,
    GetWindowLongW, GetWindowTextW, GetWindowThreadProcessId, IsHungAppWindow, IsIconic, IsWindow,
    IsWindowVisible, IsZoomed, PostMessageW, SetForegroundWindow, SetWindowPos, ShowWindowAsync,
    GA_ROOT, GWL_STYLE, MF_BYCOMMAND, MF_BYPOSITION, MF_DISABLED, MF_GRAYED, MF_CHECKED,
    MF_POPUP, MF_SEPARATOR, SC_CLOSE, SWP_NOMOVE, SWP_NOSIZE, SWP_SHOWWINDOW, SW_RESTORE,
    WM_COMMAND,
};
use std::collections::HashMap;
use std::thread;
use std::time::{Duration, Instant};

fn key_flags(vk: u16, up: bool) -> windows::Win32::UI::Input::KeyboardAndMouse::KEYBD_EVENT_FLAGS {
    let mut flags = windows::Win32::UI::Input::KeyboardAndMouse::KEYBD_EVENT_FLAGS(0);
    if matches!(vk, 0x21..=0x28 | 0x2D | 0x2E | 0x5B | 0x5C | 0xA3 | 0xA5) {
        flags |= KEYEVENTF_EXTENDEDKEY;
    }
    if up {
        flags |= KEYEVENTF_KEYUP;
    }
    flags
}

pub fn send_key_chord(vks: &[u8]) -> Result<(), String> {
    if vks.is_empty() {
        return Err("empty_keys".to_string());
    }
    unsafe {
        let _ = AllowSetForegroundWindow(u32::MAX);
        let mut seq: Vec<INPUT> = Vec::with_capacity(vks.len() * 2 + 8);
        let mods = [0xA0u8, 0xA1, 0xA2, 0xA3, 0xA4, 0xA5, 0x5B, 0x5C];
        for mv in mods {
            if !vks.contains(&mv) && (GetAsyncKeyState(mv as i32) as u16 & 0x8000) != 0 {
                let scan = MapVirtualKeyW(mv as u32, MAPVK_VK_TO_VSC) as u16;
                seq.push(INPUT {
                    r#type: INPUT_KEYBOARD,
                    Anonymous: INPUT_0 {
                        ki: KEYBDINPUT {
                            wVk: VIRTUAL_KEY(mv as u16),
                            wScan: scan,
                            dwFlags: key_flags(mv as u16, true),
                            time: 0,
                            dwExtraInfo: 0,
                        },
                    },
                });
            }
        }
        for &vk in vks {
            let scan = MapVirtualKeyW(vk as u32, MAPVK_VK_TO_VSC) as u16;
            seq.push(INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VIRTUAL_KEY(vk as u16),
                        wScan: scan,
                        dwFlags: key_flags(vk as u16, false),
                        time: 0,
                        dwExtraInfo: 0,
                    },
                },
            });
        }
        for &vk in vks.iter().rev() {
            let scan = MapVirtualKeyW(vk as u32, MAPVK_VK_TO_VSC) as u16;
            seq.push(INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: VIRTUAL_KEY(vk as u16),
                        wScan: scan,
                        dwFlags: key_flags(vk as u16, true),
                        time: 0,
                        dwExtraInfo: 0,
                    },
                },
            });
        }
        let sent = SendInput(&seq, std::mem::size_of::<INPUT>() as i32);
        if sent == seq.len() as u32 {
            Ok(())
        } else {
            Err(format!("sendinput_partial_{}_of_{}", sent, seq.len()))
        }
    }
}

pub fn show_desktop() -> Result<(), String> {
    // Win + D toggle desktop
    send_key_chord(&[0x5B, 0x44])
}

pub fn send_target_keys(hwnd_val: isize, vks: &[u8]) -> Result<(), String> {
    let hwnd = HWND(hwnd_val as *mut _);
    unsafe {
        if hwnd.0.is_null() || !IsWindow(hwnd).as_bool() {
            return Err("invalid_hwnd".to_string());
        }
        let root = GetAncestor(hwnd, GA_ROOT);
        let target = if !root.0.is_null() { root } else { hwnd };
        if IsHungAppWindow(target).as_bool() {
            return Err("target_not_responding".to_string());
        }
        if IsIconic(target).as_bool() {
            let _ = ShowWindowAsync(target, SW_RESTORE);
            let deadline = Instant::now() + Duration::from_millis(140);
            while Instant::now() < deadline && IsIconic(target).as_bool() {
                thread::sleep(Duration::from_millis(5));
            }
        }
        if !force_foreground(target, 200) {
            return Err("focus_blocked_by_os".to_string());
        }
    }
    send_key_chord(vks)
}

pub unsafe fn force_foreground(target: HWND, budget_ms: u64) -> bool {
    if target.0.is_null() || !IsWindow(target).as_bool() {
        return false;
    }
    let root = GetAncestor(target, GA_ROOT);
    let h = if !root.0.is_null() { root } else { target };
    if GetForegroundWindow() == h {
        return true;
    }
    let _ = AllowSetForegroundWindow(u32::MAX);
    let _ = SetForegroundWindow(h);
    let _ = BringWindowToTop(h);
    if GetForegroundWindow() == h {
        return true;
    }
    let fg = GetForegroundWindow();
    let mut dummy = 0u32;
    let cur_tid = GetCurrentThreadId();
    let fg_tid = if !fg.0.is_null() && !IsHungAppWindow(fg).as_bool() {
        GetWindowThreadProcessId(fg, Some(&mut dummy))
    } else {
        0
    };
    let target_tid = if !IsHungAppWindow(h).as_bool() {
        GetWindowThreadProcessId(h, Some(&mut dummy))
    } else {
        0
    };
    let a1 = fg_tid != 0 && fg_tid != cur_tid && AttachThreadInput(cur_tid, fg_tid, true).as_bool();
    let a2 = target_tid != 0
        && target_tid != cur_tid
        && target_tid != fg_tid
        && AttachThreadInput(cur_tid, target_tid, true).as_bool();
    let _ = SetForegroundWindow(h);
    let _ = BringWindowToTop(h);
    if a2 {
        let _ = AttachThreadInput(cur_tid, target_tid, false);
    }
    if a1 {
        let _ = AttachThreadInput(cur_tid, fg_tid, false);
    }
    let deadline = Instant::now() + Duration::from_millis(budget_ms.min(180));
    while Instant::now() < deadline {
        if GetForegroundWindow() == h || GetAncestor(GetForegroundWindow(), GA_ROOT) == h {
            return true;
        }
        thread::sleep(Duration::from_millis(4));
    }
    let _ = SetWindowPos(h, HWND::default(), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW);
    let _ = SetForegroundWindow(h);
    let fg_now = GetForegroundWindow();
    fg_now == h || (!fg_now.0.is_null() && GetAncestor(fg_now, GA_ROOT) == h)
}

fn strip_mnemonic(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut chars = raw.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '&' {
            if chars.peek() == Some(&'&') {
                out.push('&');
                let _ = chars.next();
            }
            continue;
        }
        out.push(c);
    }
    out.trim().to_string()
}

unsafe fn proc_path_and_name(hwnd: HWND) -> (String, String) {
    let mut pid = 0u32;
    GetWindowThreadProcessId(hwnd, Some(&mut pid));
    if pid == 0 {
        return (String::new(), String::new());
    }
    let Ok(hproc) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
        return (String::new(), String::new());
    };
    let mut buf = [0u16; 512];
    let mut len = buf.len() as u32;
    let ok = QueryFullProcessImageNameW(hproc, PROCESS_NAME_WIN32, windows::core::PWSTR(buf.as_mut_ptr()), &mut len).is_ok();
    let _ = CloseHandle(hproc);
    if !ok {
        return (String::new(), String::new());
    }
    let full = String::from_utf16_lossy(&buf[..len as usize]);
    let name = std::path::Path::new(&full)
        .file_stem()
        .map(|s| s.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    (full, name)
}

#[derive(Serialize)]
pub struct NativeMenuItem {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub separator: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shortcut: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none", rename = "cmdId")]
    pub cmd_id: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub disabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub checked: Option<bool>,
}

pub fn inspect_front_menu(requested_hwnd: isize, parent_pid: u32) -> serde_json::Value {
    unsafe {
        let mut target = HWND(requested_hwnd as *mut _);
        if target.0.is_null() || !IsWindow(target).as_bool() {
            target = GetForegroundWindow();
        }
        let root = GetAncestor(target, GA_ROOT);
        if !root.0.is_null() {
            target = root;
        }
        if target.0.is_null() || !IsWindow(target).as_bool() {
            return serde_json::json!({ "hasTarget": false, "capabilities": {}, "nativeMenus": {} });
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(target, Some(&mut pid));
        if parent_pid > 0 && pid == parent_pid {
            return serde_json::json!({ "hasTarget": false, "reason": "own_process_window", "capabilities": {}, "nativeMenus": {} });
        }
        let mut title_buf = [0u16; 256];
        let tlen = GetWindowTextW(target, &mut title_buf);
        let title = String::from_utf16_lossy(&title_buf[..tlen.max(0) as usize]).trim().to_string();
        let (exe_path, proc_name) = proc_path_and_name(target);
        let is_min = IsIconic(target).as_bool();
        let is_max = IsZoomed(target).as_bool();
        let is_hung = IsHungAppWindow(target).as_bool();
        let style = GetWindowLongW(target, GWL_STYLE) as u32;
        let can_min = (style & 0x0002_0000) != 0;
        let can_max = (style & 0x0001_0000) != 0;
        let can_size = (style & 0x0004_0000) != 0;
        let mut can_close = true;
        let sys_menu = GetSystemMenu(target, false);
        if !sys_menu.0.is_null() {
            let cs = GetMenuState(sys_menu, SC_CLOSE, MF_BYCOMMAND);
            if cs != u32::MAX && (cs & (MF_DISABLED.0 | MF_GRAYED.0)) != 0 {
                can_close = false;
            }
        }

        let mut native_menus: HashMap<String, Vec<NativeMenuItem>> = HashMap::new();
        let mut has_native = false;
        if !is_hung {
            let hmenu = GetMenu(target);
            if !hmenu.0.is_null() {
                let top_count = GetMenuItemCount(hmenu);
                if (1..=24).contains(&top_count) {
                    for i in 0..top_count {
                        let mut top_buf = [0u16; 128];
                        let n = GetMenuStringW(hmenu, i as u32, Some(&mut top_buf), MF_BYPOSITION);
                        if n <= 0 {
                            continue;
                        }
                        let top_name = strip_mnemonic(&String::from_utf16_lossy(&top_buf[..n as usize]));
                        let slot = match top_name.trim_end_matches(':').to_lowercase().as_str() {
                            "file" => "file",
                            "edit" => "edit",
                            "view" => "view",
                            "window" | "windows" => "window",
                            "help" => "help",
                            _ => continue,
                        };
                        let hsub = windows::Win32::UI::WindowsAndMessaging::GetSubMenu(hmenu, i);
                        if hsub.0.is_null() {
                            continue;
                        }
                        let sub_count = GetMenuItemCount(hsub);
                        let mut items = Vec::new();
                        for j in 0..sub_count {
                            if items.len() >= 18 {
                                break;
                            }
                            let st = GetMenuState(hsub, j as u32, MF_BYPOSITION);
                            if (st & MF_SEPARATOR.0) != 0 {
                                if items.last().map(|x: &NativeMenuItem| x.separator.is_none()).unwrap_or(false) {
                                    items.push(NativeMenuItem {
                                        separator: Some(true),
                                        label: None,
                                        shortcut: None,
                                        cmd_id: None,
                                        disabled: None,
                                        checked: None,
                                    });
                                }
                                continue;
                            }
                            let cmd_id = GetMenuItemID(hsub, j);
                            if (st & MF_POPUP.0) != 0 && cmd_id == u32::MAX {
                                continue;
                            }
                            let mut sub_buf = [0u16; 160];
                            let sn = GetMenuStringW(hsub, j as u32, Some(&mut sub_buf), MF_BYPOSITION);
                            if sn <= 0 {
                                continue;
                            }
                            let raw = String::from_utf16_lossy(&sub_buf[..sn as usize]);
                            let mut parts = raw.splitn(2, '\t');
                            let label = strip_mnemonic(parts.next().unwrap_or(""));
                            if label.is_empty() {
                                continue;
                            }
                            let shortcut = parts.next().unwrap_or("").trim().to_string();
                            let disabled = (st & (MF_DISABLED.0 | MF_GRAYED.0)) != 0 || cmd_id == u32::MAX || cmd_id == 0;
                            let checked = (st & MF_CHECKED.0) != 0;
                            items.push(NativeMenuItem {
                                separator: None,
                                label: Some(label),
                                shortcut: Some(shortcut),
                                cmd_id: Some(cmd_id),
                                disabled: Some(disabled),
                                checked: Some(checked),
                            });
                        }
                        while items.last().and_then(|x| x.separator).unwrap_or(false) {
                            items.pop();
                        }
                        if !items.is_empty() {
                            native_menus.insert(slot.to_string(), items);
                            has_native = true;
                        }
                    }
                }
            }
        }

        serde_json::json!({
            "hasTarget": true,
            "hwnd": (target.0 as isize).to_string(),
            "title": title,
            "processName": proc_name,
            "exePath": exe_path,
            "hasNativeMenu": has_native,
            "capabilities": {
                "isMinimized": is_min,
                "isMaximized": is_max,
                "isHung": is_hung,
                "canMinimize": can_min,
                "canMaximize": can_max,
                "canResize": can_size,
                "canClose": can_close,
                "canReceiveShortcuts": !is_hung && !is_min && IsWindowVisible(target).as_bool()
            },
            "nativeMenus": native_menus
        })
    }
}

pub fn invoke_front_menu_cmd(hwnd_val: isize, cmd_id: u32) -> Result<(), String> {
    let hwnd = HWND(hwnd_val as *mut _);
    unsafe {
        if hwnd.0.is_null() || !IsWindow(hwnd).as_bool() {
            return Err("invalid_hwnd".to_string());
        }
        let root = GetAncestor(hwnd, GA_ROOT);
        let target = if !root.0.is_null() { root } else { hwnd };
        if IsHungAppWindow(target).as_bool() {
            return Err("target_not_responding".to_string());
        }
        if IsIconic(target).as_bool() {
            let _ = ShowWindowAsync(target, SW_RESTORE);
            thread::sleep(Duration::from_millis(80));
        }
        let _ = force_foreground(target, 180);
        PostMessageW(target, WM_COMMAND, WPARAM(cmd_id as usize), LPARAM(0))
            .map_err(|e| e.to_string())
    }
}
