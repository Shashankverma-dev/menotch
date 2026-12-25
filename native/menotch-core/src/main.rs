mod bluetooth;
mod icons;
mod input;
mod media;
mod notifications;
mod protocol;
mod sys_controls;
mod taskbar;
mod wifi;
mod windows_mgmt;

use protocol::{parse_command, reply, say_json};
use std::env;
use std::io::{self, BufRead};
use std::thread;
use windows::Win32::Foundation::CloseHandle;
use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};
use windows::Win32::System::Threading::{OpenProcess, WaitForSingleObject, INFINITE, PROCESS_SYNCHRONIZE};

fn parse_parent_pid() -> u32 {
    let args: Vec<String> = env::args().collect();
    for i in 0..args.len() {
        if (args[i] == "--parent-pid" || args[i] == "-ParentPid") && i + 1 < args.len() {
            if let Ok(pid) = args[i + 1].parse::<u32>() {
                return pid;
            }
        }
    }
    0
}

fn start_parent_watchdog(parent_pid: u32) {
    if parent_pid == 0 {
        return;
    }
    thread::Builder::new()
        .name("menotch-watchdog".to_string())
        .spawn(move || unsafe {
            if let Ok(hproc) = OpenProcess(PROCESS_SYNCHRONIZE, false, parent_pid) {
                WaitForSingleObject(hproc, INFINITE);
                let _ = CloseHandle(hproc);
            }
            let _ = taskbar::restore_native_taskbars_internal(true);
            std::process::exit(0);
        })
        .ok();
}

fn dispatch_command(req_id: String, cmd: String, parent_pid: u32) {
    let parts: Vec<&str> = cmd.split_whitespace().collect();
    let Some(&op) = parts.first() else { return };

    match op {
        "quit" => {
            let _ = taskbar::restore_native_taskbars_internal(true);
            std::process::exit(0);
        }
        "ping" => {
            reply(&req_id, true, serde_json::json!({ "pong": true, "engine": "rust" }), "");
        }
        "windows_get" => {
            let wins = windows_mgmt::get_taskbar_windows();
            say_json(serde_json::json!({ "windows": wins }));
            reply(&req_id, true, serde_json::json!({ "count": wins.len() }), "");
        }
        "front_get" => {
            let front = windows_mgmt::get_front_window();
            say_json(serde_json::json!({ "front": front }));
            reply(&req_id, true, front, "");
        }
        "window_focus" | "window_min" | "window_max" | "window_restore" | "window_close" | "window_toggle" => {
            let act = match op {
                "window_focus" => "focus",
                "window_min" => "min",
                "window_max" => "max",
                "window_restore" => "restore",
                "window_close" => "close",
                _ => "toggle",
            };
            let hwnd_val = parts.get(1).and_then(|s| s.parse::<isize>().ok()).unwrap_or(0);
            let wa_req_id = parts.get(2).copied().unwrap_or("").to_string();
            let res = windows_mgmt::execute_window_action(act, hwnd_val);
            if !wa_req_id.is_empty() {
                let mut evt = res.clone();
                if let Some(obj) = evt.as_object_mut() {
                    obj.insert("reqId".to_string(), serde_json::json!(wa_req_id));
                    obj.insert("action".to_string(), serde_json::json!(act));
                    obj.insert("hwnd".to_string(), serde_json::json!(hwnd_val.to_string()));
                }
                say_json(serde_json::json!({ "window_action_result": evt }));
            }
            let ok = res.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = res.get("reason").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, res, &why);
        }
        "taskbar_hide" => {
            let inc_sec = parts.get(1).map(|&v| v != "0").unwrap_or(true);
            let release_edge = parts.get(2).map(|&v| v == "1").unwrap_or(false);
            let st = taskbar::hide_native_taskbars(inc_sec, release_edge);
            let ok = st.total > 0 && st.primary_total > 0 && !st.primary_visible;
            let data = serde_json::to_value(&st).unwrap_or_default();
            say_json(serde_json::json!({ "taskbar_visibility": data }));
            reply(&req_id, ok, data, &st.reason);
        }
        "taskbar_show" => {
            let st = taskbar::restore_native_taskbars_internal(false);
            let ok = st.total > 0 && st.visible_count == st.total;
            let data = serde_json::to_value(&st).unwrap_or_default();
            say_json(serde_json::json!({ "taskbar_visibility": data }));
            reply(&req_id, ok, data, &st.reason);
        }
        "taskbar_visibility_get" => {
            let inc_sec = parts.get(1).map(|&v| v != "0").unwrap_or(true);
            let st = taskbar::get_visibility(inc_sec);
            let data = serde_json::to_value(&st).unwrap_or_default();
            reply(&req_id, st.ok, data, &st.reason);
        }
        "taskbar_autohide" => {
            let enable = parts.get(1).map(|&v| v == "1").unwrap_or(false);
            if enable {
                let _ = taskbar::restore_native_taskbars_internal(false);
            }
            taskbar::set_all_taskbars_autohide(enable);
            reply(&req_id, true, serde_json::json!({ "autoHide": enable }), "");
        }
        "workarea_baseline_get" => {
            let (was_auto_hide, monitors) = taskbar::get_workarea_baseline();
            let data = serde_json::json!({ "wasAutoHide": was_auto_hide, "monitors": monitors });
            say_json(serde_json::json!({ "workarea_baseline": data }));
            reply(&req_id, true, data, "");
        }
        "native_cooldown" => {
            if let Some(ms) = parts.get(1).and_then(|s| s.parse::<i64>().ok()) {
                taskbar::extend_cooldown(ms);
            }
        }
        "start_menu" => {
            let res = input::send_key_chord(&[0x5B]);
            reply(&req_id, res.is_ok(), serde_json::json!({ "target": "start-menu" }), res.err().unwrap_or_default().as_str());
        }
        "task_view" => {
            let res = input::send_key_chord(&[0x5B, 0x09]);
            reply(&req_id, res.is_ok(), serde_json::json!({ "target": "task-view" }), res.err().unwrap_or_default().as_str());
        }
        "power_menu" => {
            let res = input::send_key_chord(&[0x5B, 0x58]);
            reply(&req_id, res.is_ok(), serde_json::json!({ "target": "power-menu" }), res.err().unwrap_or_default().as_str());
        }
        "open_widgets" => {
            let res = input::send_key_chord(&[0x5B, 0x57]);
            reply(&req_id, res.is_ok(), serde_json::json!({ "target": "widgets" }), res.err().unwrap_or_default().as_str());
        }
        "action_center" => {
            let res = input::send_key_chord(&[0x5B, 0x41]);
            reply(&req_id, res.is_ok(), serde_json::json!({ "target": "action-center" }), res.err().unwrap_or_default().as_str());
        }
        "show_desktop" => {
            let res = input::show_desktop();
            reply(&req_id, res.is_ok(), serde_json::json!({ "target": "show-desktop" }), res.err().unwrap_or_default().as_str());
        }
        "window_bottom" => {
            let hwnd_val = parts.get(1).and_then(|s| s.parse::<isize>().ok()).unwrap_or(0);
            let data = windows_mgmt::send_window_to_bottom(hwnd_val);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("reason").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, data, &why);
        }
        "launch_mon" => {
            use base64::Engine;
            let b64 = parts.get(1).copied().unwrap_or("");
            match base64::engine::general_purpose::STANDARD.decode(b64) {
                Ok(bytes) => match serde_json::from_slice::<serde_json::Value>(&bytes) {
                    Ok(spec) => {
                        let data = windows_mgmt::launch_with_monitor(&spec);
                        let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
                        let why = data.get("reason").and_then(|v| v.as_str()).unwrap_or("").to_string();
                        reply(&req_id, ok, data, &why);
                    }
                    Err(e) => reply(&req_id, false, serde_json::Value::Null, &format!("launch_mon_json:{e}")),
                },
                Err(e) => reply(&req_id, false, serde_json::Value::Null, &format!("launch_mon_b64:{e}")),
            }
        }
        "move_new_window" => {
            let hwnd_val = parts.get(1).and_then(|s| s.parse::<isize>().ok()).unwrap_or(0);
            let wl = parts.get(2).and_then(|s| s.parse::<i32>().ok()).unwrap_or(0);
            let wt = parts.get(3).and_then(|s| s.parse::<i32>().ok()).unwrap_or(0);
            let ww = parts.get(4).and_then(|s| s.parse::<i32>().ok()).unwrap_or(800);
            let wh = parts.get(5).and_then(|s| s.parse::<i32>().ok()).unwrap_or(600);
            let data = windows_mgmt::move_new_window_to_monitor(hwnd_val, wl, wt, ww, wh);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("reason").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, data, &why);
        }
        "appbar_clear" => {
            let removed = taskbar::clear_appbars();
            reply(&req_id, true, serde_json::json!({ "removed": removed }), "");
        }
        "appbar_sync" => {
            use base64::Engine;
            let b64 = parts.get(1).copied().unwrap_or("");
            match base64::engine::general_purpose::STANDARD.decode(b64) {
                Ok(bytes) => match serde_json::from_slice::<Vec<taskbar::AppBarSpec>>(&bytes) {
                    Ok(specs) => {
                        let data = taskbar::sync_appbars(&specs);
                        reply(&req_id, true, data, "");
                    }
                    Err(e) => reply(&req_id, false, serde_json::json!({ "monitors": [] }), &format!("appbar_json:{e}")),
                },
                Err(e) => reply(&req_id, false, serde_json::json!({ "monitors": [] }), &format!("appbar_b64:{e}")),
            }
        }
        "recycle_bin_query" => {
            let data = taskbar::query_recycle_bin();
            reply(&req_id, true, data, "");
        }
        "recycle_bin_empty" => {
            let data = taskbar::empty_recycle_bin();
            reply(&req_id, true, data, "");
        }
        "win_chord" => {
            let mut vks = vec![0x5Bu8];
            for s in parts.iter().skip(1) {
                if let Ok(v) = s.parse::<u8>() {
                    if v > 0 {
                        vks.push(v);
                    }
                }
            }
            let res = input::send_key_chord(&vks);
            reply(&req_id, res.is_ok(), serde_json::json!({ "target": "win-chord" }), res.err().unwrap_or_default().as_str());
        }
        "target_keys" => {
            let hwnd_val = parts.get(1).and_then(|s| s.parse::<isize>().ok()).unwrap_or(0);
            let vks: Vec<u8> = parts.iter().skip(2).filter_map(|s| s.parse::<u8>().ok()).filter(|&v| v > 0).collect();
            let res = input::send_target_keys(hwnd_val, &vks);
            reply(&req_id, res.is_ok(), serde_json::json!({ "hwnd": hwnd_val.to_string() }), res.err().unwrap_or_default().as_str());
        }
        "front_menu_inspect" => {
            let hwnd_val = parts.get(1).and_then(|s| s.parse::<isize>().ok()).unwrap_or(0);
            let data = input::inspect_front_menu(hwnd_val, parent_pid);
            reply(&req_id, true, data, "");
        }
        "front_menu_cmd" => {
            let hwnd_val = parts.get(1).and_then(|s| s.parse::<isize>().ok()).unwrap_or(0);
            let cmd_id = parts.get(2).and_then(|s| s.parse::<u32>().ok()).unwrap_or(0);
            let res = input::invoke_front_menu_cmd(hwnd_val, cmd_id);
            reply(&req_id, res.is_ok(), serde_json::json!({ "hwnd": hwnd_val.to_string(), "cmdId": cmd_id }), res.err().unwrap_or_default().as_str());
        }
        "battery_get" => {
            let data = sys_controls::get_battery_status();
            reply(&req_id, true, data, "");
        }
        "volume_get" => {
            let data = sys_controls::get_master_volume();
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            say_json(serde_json::json!({ "volume": { "level": data.get("level"), "muted": data.get("muted") } }));
            reply(&req_id, ok, data, "");
        }
        "vol" => {
            let pct = parts.get(1).and_then(|s| s.parse::<i32>().ok()).unwrap_or(50);
            let data = sys_controls::set_master_volume(pct);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            say_json(serde_json::json!({ "volume": { "level": data.get("level"), "muted": data.get("muted") } }));
            reply(&req_id, ok, data, "");
        }
        "mute" => {
            let m = parts.get(1).map(|&v| v == "1" || v.eq_ignore_ascii_case("true")).unwrap_or(false);
            let data = sys_controls::set_master_mute(m);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            say_json(serde_json::json!({ "volume": { "level": data.get("level"), "muted": data.get("muted") } }));
            reply(&req_id, ok, data, "");
        }
        "nl_get" => {
            let data = sys_controls::get_night_light();
            let ok = data.get("success").and_then(|v| v.as_bool()).unwrap_or(false);
            reply(&req_id, ok, data, if ok { "" } else { "nightlight_unavailable" });
        }
        "nl_set" => {
            let mode = parts.get(1).copied().unwrap_or("toggle");
            let data = sys_controls::set_night_light(mode);
            let ok = data.get("success").and_then(|v| v.as_bool()).unwrap_or(false);
            reply(&req_id, ok, data, if ok { "" } else { "nightlight_unavailable" });
        }
        "dark_mode_get" => {
            let data = sys_controls::get_dark_mode();
            reply(&req_id, true, data, "");
        }
        "dark_mode_set" => {
            let mode = parts.get(1).copied().unwrap_or("toggle");
            let data = sys_controls::set_dark_mode(mode);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            reply(&req_id, ok, data, "");
        }
        "power_get" => {
            let data = sys_controls::get_power_mode();
            reply(&req_id, true, data, "");
        }
        "power_set" => {
            let mode = parts.get(1).copied().unwrap_or("balanced");
            let data = sys_controls::set_power_mode(mode);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            reply(&req_id, ok, data, "");
        }
        "net" => {
            let data = sys_controls::get_radio_states();
            say_json(serde_json::json!({ "net": data }));
            reply(&req_id, data.get("none").is_none(), data, "");
        }
        "radio" => {
            let kind = parts.get(1).copied().unwrap_or("").to_string();
            let on = parts.get(2).map(|&v| v == "1").unwrap_or(false);
            let data = sys_controls::set_radio_state(&kind, on);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("why").and_then(|v| v.as_str()).unwrap_or("").to_string();
            if let Some(net) = data.get("net") {
                say_json(serde_json::json!({ "net": net }));
            }
            say_json(serde_json::json!({ "radio": data }));
            reply(&req_id, ok, data, &why);
        }
        "wifi_scan" => {
            let active = parts.get(1).map(|&v| v != "0").unwrap_or(true);
            let data = wifi::scan_wifi_networks(active);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("why").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, data, &why);
        }
        "wifi_disconnect" => {
            let data = wifi::disconnect_wifi();
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            reply(&req_id, ok, data, "");
        }
        "wifi_forget" => {
            use base64::Engine;
            let b64 = parts.get(1).copied().unwrap_or("");
            let ssid = base64::engine::general_purpose::STANDARD
                .decode(b64)
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .unwrap_or_default();
            let data = wifi::forget_wifi(&ssid);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            reply(&req_id, ok, data, "");
        }
        "wifi_connect" => {
            use base64::Engine;
            let b64 = parts.get(1).copied().unwrap_or("");
            let raw = base64::engine::general_purpose::STANDARD
                .decode(b64)
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .unwrap_or_default();
            let data = wifi::connect_wifi_profile(&raw);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("why").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, data, &why);
        }
        "bt_list" => {
            let inc_disc = parts.get(1).map(|&v| v != "0").unwrap_or(false);
            let data = bluetooth::list_bluetooth_devices(inc_disc);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            reply(&req_id, ok, data, "");
        }
        "bt_unpair" => {
            use base64::Engine;
            let b64 = parts.get(1).copied().unwrap_or("");
            let id = base64::engine::general_purpose::STANDARD
                .decode(b64)
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .unwrap_or_default();
            let data = bluetooth::unpair_bluetooth_device(&id);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("why").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, data, &why);
        }
        "bt_pair" => {
            use base64::Engine;
            let b64 = parts.get(1).copied().unwrap_or("");
            let unpair = parts.get(2).map(|&v| v == "1").unwrap_or(false);
            let id = base64::engine::general_purpose::STANDARD
                .decode(b64)
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .unwrap_or_default();
            let data = bluetooth::pair_or_unpair_winrt(&id, unpair);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("why").and_then(|v| v.as_str()).unwrap_or("").to_string();
            say_json(serde_json::json!({ "bt_pair": data }));
            reply(&req_id, ok, data, &why);
        }
        "bt_toggle_dev" => {
            use base64::Engine;
            let b64 = parts.get(1).copied().unwrap_or("");
            let connect = parts.get(2).map(|&v| v == "1").unwrap_or(true);
            let id = base64::engine::general_purpose::STANDARD
                .decode(b64)
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .unwrap_or_default();
            let data = bluetooth::toggle_bluetooth_device_connection(&id, connect);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("why").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, data, &why);
        }
        "shell_icon" => {
            use base64::Engine;
            let b64 = parts.get(1).copied().unwrap_or("");
            let size_px = parts.get(2).and_then(|s| s.parse::<i32>().ok()).unwrap_or(64);
            let target = base64::engine::general_purpose::STANDARD
                .decode(b64)
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .unwrap_or_default();
            let data = icons::extract_shell_icon(&target, size_px);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            reply(&req_id, ok, data, "");
        }
        "win_thumb" => {
            let hwnd_val = parts.get(1).and_then(|s| s.parse::<isize>().ok()).unwrap_or(0);
            let data = icons::capture_window_thumbnail(hwnd_val);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            reply(&req_id, ok, data, "");
        }
        "notif_get" => {
            let data = notifications::get_windows_notifications();
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("reason").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, data, &why);
        }
        "media_get" => {
            let data = media::get_media_state();
            reply(&req_id, true, data, "");
        }
        "play" | "pause" | "toggle" | "next" | "previous" => {
            let data = media::control_media(op, 0);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("reason").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, data, &why);
        }
        "seek" => {
            let pos_ms = parts.get(1).and_then(|s| s.parse::<i64>().ok()).unwrap_or(0);
            let data = media::control_media("seek", pos_ms);
            let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
            let why = data.get("reason").and_then(|v| v.as_str()).unwrap_or("").to_string();
            reply(&req_id, ok, data, &why);
        }
        "bright" => {
            if let Some(pct_s) = parts.get(1) {
                let pct = pct_s.parse::<i32>().unwrap_or(100);
                let data = sys_controls::set_monitor_brightness(pct);
                let ok = data.get("ok").and_then(|v| v.as_bool()).unwrap_or(false);
                let why = data.get("reason").and_then(|v| v.as_str()).unwrap_or("").to_string();
                reply(&req_id, ok, data, &why);
            } else {
                let data = sys_controls::get_monitor_brightness();
                let ok = data.get("supported").and_then(|v| v.as_bool()).unwrap_or(false);
                let why = data.get("reason").and_then(|v| v.as_str()).unwrap_or("").to_string();
                reply(&req_id, ok, data, &why);
            }
        }
        _ => {
            reply(&req_id, false, serde_json::Value::Null, &format!("unknown_rust_cmd:{op}"));
        }
    }
}

fn main() {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }
    let parent_pid = parse_parent_pid();
    windows_mgmt::set_parent_pid(parent_pid);
    start_parent_watchdog(parent_pid);
    windows_mgmt::start_event_pump();

    say_json(serde_json::json!({
        "rust_worker_ready": true,
        "engine": "menotch-core-rust",
        "version": env!("CARGO_PKG_VERSION"),
        "protocolVersion": 1,
        "capabilities": [
            "ping", "windows_get", "front_get",
            "window_focus", "window_min", "window_max", "window_restore", "window_close", "window_toggle", "window_bottom",
            "taskbar_hide", "taskbar_show", "taskbar_visibility_get", "taskbar_autohide", "workarea_baseline_get", "native_cooldown",
            "appbar_sync", "appbar_clear", "recycle_bin_query", "recycle_bin_empty",
            "launch_mon", "move_new_window", "show_desktop",
            "start_menu", "task_view", "power_menu", "open_widgets", "action_center", "win_chord", "target_keys",
            "front_menu_inspect", "front_menu_cmd",
            "battery_get", "volume_get", "vol", "mute",
            "nl_get", "nl_set", "dark_mode_get", "dark_mode_set", "power_get", "power_set",
            "net", "radio", "wifi_scan", "wifi_connect", "wifi_disconnect", "wifi_forget",
            "bt_list", "bt_pair", "bt_unpair", "bt_toggle_dev", "bright",
            "media_get", "play", "pause", "toggle", "next", "previous", "seek",
            "notif_get", "shell_icon", "win_thumb"
        ]
    }));

    let stdin = io::stdin();
    let (fast_tx, fast_rx) = std::sync::mpsc::channel::<(String, String)>();
    let fast_rx = std::sync::Arc::new(std::sync::Mutex::new(fast_rx));
    for i in 0..4 {
        let rx = std::sync::Arc::clone(&fast_rx);
        thread::Builder::new()
            .name(format!("menotch-fast-{i}"))
            .spawn(move || unsafe {
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
                loop {
                    let item = {
                        let guard = rx.lock().unwrap_or_else(|e| e.into_inner());
                        guard.recv()
                    };
                    let Ok((rid, c)) = item else { break };
                    dispatch_command(rid, c, parent_pid);
                }
            })
            .ok();
    }

    let (bg_tx, bg_rx) = std::sync::mpsc::channel::<(String, String)>();
    let bg_rx = std::sync::Arc::new(std::sync::Mutex::new(bg_rx));
    for i in 0..4 {
        let rx = std::sync::Arc::clone(&bg_rx);
        thread::Builder::new()
            .name(format!("menotch-bg-{i}"))
            .spawn(move || unsafe {
                let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
                loop {
                    let item = {
                        let guard = rx.lock().unwrap_or_else(|e| e.into_inner());
                        guard.recv()
                    };
                    let Ok((rid, c)) = item else { break };
                    dispatch_command(rid, c, parent_pid);
                }
            })
            .ok();
    }

    for line in stdin.lock().lines() {
        let Ok(raw) = line else { break };
        let (req_id, cmd) = parse_command(&raw);
        if cmd.is_empty() {
            continue;
        }
        let cmd_op = cmd.split_whitespace().next().unwrap_or("");
        if matches!(cmd_op, "quit" | "ping" | "native_cooldown") {
            dispatch_command(req_id, cmd, parent_pid);
        } else if matches!(
            cmd_op,
            "net"
                | "radio"
                | "wifi_scan"
                | "wifi_connect"
                | "wifi_disconnect"
                | "wifi_forget"
                | "bt_list"
                | "bt_pair"
                | "bt_unpair"
                | "bt_toggle_dev"
                | "bright"
                | "media_get"
                | "notif_get"
                | "shell_icon"
                | "win_thumb"
                | "recycle_bin_empty"
                | "appbar_sync"
                | "launch_mon"
        ) {
            let _ = bg_tx.send((req_id, cmd));
        } else {
            let _ = fast_tx.send((req_id, cmd));
        }
    }
    let _ = taskbar::restore_native_taskbars_internal(true);
}
