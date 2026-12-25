use windows::core::{w, HSTRING};
use windows::Devices::Radios::{Radio, RadioAccessStatus, RadioKind, RadioState};
use windows::Win32::Foundation::{LPARAM, WPARAM};
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

type FnGetOverlay = unsafe extern "system" fn(*mut windows::core::GUID) -> u32;
type FnSetOverlay = unsafe extern "system" fn(*const windows::core::GUID) -> u32;

unsafe fn resolve_overlay_fns() -> (Option<FnGetOverlay>, Option<FnSetOverlay>) {
    let hmod = match LoadLibraryW(w!("powrprof.dll")) {
        Ok(h) => h,
        Err(_) => return (None, None),
    };
    let get_fn = GetProcAddress(hmod, windows::core::s!("PowerGetActualOverlayScheme"))
        .map(|p| std::mem::transmute::<_, FnGetOverlay>(p));
    let set_fn = GetProcAddress(hmod, windows::core::s!("PowerSetActiveOverlayScheme"))
        .map(|p| std::mem::transmute::<_, FnSetOverlay>(p));
    (get_fn, set_fn)
}
use windows::Win32::System::Registry::{
    RegCloseKey, RegCreateKeyExW, RegOpenKeyExW, RegQueryValueExW, RegSetValueExW, HKEY,
    HKEY_CURRENT_USER, KEY_READ, KEY_WRITE, REG_BINARY, REG_DWORD, REG_OPTION_NON_VOLATILE,
    REG_VALUE_TYPE,
};
use windows::Win32::UI::WindowsAndMessaging::{
    SendMessageTimeoutW, HWND_BROADCAST, SMTO_ABORTIFHUNG, WM_SETTINGCHANGE,
};

const NIGHT_LIGHT_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default$windows.data.bluelightreduction.bluelightreductionstate\windows.data.bluelightreduction.bluelightreductionstate";
const PERSONALIZE_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";

pub fn get_battery_status() -> serde_json::Value {
    unsafe {
        let mut sps = SYSTEM_POWER_STATUS::default();
        if GetSystemPowerStatus(&mut sps).is_ok() {
            let has_battery = sps.BatteryFlag != 128 && sps.BatteryFlag != 255;
            let pct = if sps.BatteryLifePercent <= 100 {
                sps.BatteryLifePercent as i32
            } else {
                100
            };
            let charging = sps.ACLineStatus == 1 || (sps.BatteryFlag & 8) != 0;
            serde_json::json!({
                "available": has_battery,
                "percent": pct,
                "charging": charging
            })
        } else {
            serde_json::json!({ "available": false, "percent": 100, "charging": true })
        }
    }
}

pub fn get_night_light() -> serde_json::Value {
    unsafe {
        let sub = HSTRING::from(NIGHT_LIGHT_KEY);
        let mut hkey = HKEY::default();
        if RegOpenKeyExW(HKEY_CURRENT_USER, &sub, 0, KEY_READ, &mut hkey).is_err() {
            return serde_json::json!({ "success": false, "active": false });
        }
        let mut buf = [0u8; 256];
        let mut len = buf.len() as u32;
        let mut ty = REG_VALUE_TYPE::default();
        let rc = RegQueryValueExW(hkey, w!("Data"), None, Some(&mut ty), Some(buf.as_mut_ptr()), Some(&mut len));
        let _ = RegCloseKey(hkey);
        if rc.is_err() || len < 19 {
            return serde_json::json!({ "success": false, "active": false });
        }
        serde_json::json!({ "success": true, "active": buf[18] == 0x15 })
    }
}

pub fn set_night_light(mode: &str) -> serde_json::Value {
    unsafe {
        let sub = HSTRING::from(NIGHT_LIGHT_KEY);
        let mut hkey = HKEY::default();
        if RegOpenKeyExW(HKEY_CURRENT_USER, &sub, 0, KEY_READ | KEY_WRITE, &mut hkey).is_err() {
            return serde_json::json!({ "success": false, "active": false });
        }
        let mut len = 0u32;
        let mut ty = REG_VALUE_TYPE::default();
        if RegQueryValueExW(hkey, w!("Data"), None, Some(&mut ty), None, Some(&mut len)).is_err() || len < 19 {
            let _ = RegCloseKey(hkey);
            return serde_json::json!({ "success": false, "active": false });
        }
        let mut data = vec![0u8; len as usize];
        if RegQueryValueExW(hkey, w!("Data"), None, Some(&mut ty), Some(data.as_mut_ptr()), Some(&mut len)).is_err() {
            let _ = RegCloseKey(hkey);
            return serde_json::json!({ "success": false, "active": false });
        }
        let is_on = data[18] == 0x15;
        let target = match mode.trim().to_lowercase().as_str() {
            "on" | "true" | "1" => true,
            "off" | "false" | "0" => false,
            _ => !is_on,
        };
        if target == is_on {
            let _ = RegCloseKey(hkey);
            return serde_json::json!({ "success": true, "active": is_on });
        }
        let mut next = if target {
            let tail_len = data.len().saturating_sub(23);
            let mut v = vec![0u8; 25 + tail_len];
            let head = data.len().min(22);
            v[..head].copy_from_slice(&data[..head]);
            if tail_len > 0 {
                v[25..25 + tail_len].copy_from_slice(&data[23..23 + tail_len]);
            }
            v[18] = 0x15;
            v[23] = 0x10;
            v[24] = 0x00;
            v
        } else {
            let tail_len = data.len().saturating_sub(25);
            let mut v = vec![0u8; 23 + tail_len];
            let head = data.len().min(22);
            v[..head].copy_from_slice(&data[..head]);
            if tail_len > 0 {
                v[23..23 + tail_len].copy_from_slice(&data[25..25 + tail_len]);
            }
            v[18] = 0x13;
            v
        };
        for i in 10..15.min(next.len()) {
            if next[i] != 0xFF {
                next[i] += 1;
                break;
            }
        }
        let ok = RegSetValueExW(hkey, w!("Data"), 0, REG_BINARY, Some(&next)).is_ok();
        let _ = RegCloseKey(hkey);
        serde_json::json!({ "success": ok, "active": if ok { target } else { is_on } })
    }
}

pub fn get_dark_mode() -> serde_json::Value {
    unsafe {
        let sub = HSTRING::from(PERSONALIZE_KEY);
        let mut hkey = HKEY::default();
        if RegOpenKeyExW(HKEY_CURRENT_USER, &sub, 0, KEY_READ, &mut hkey).is_err() {
            return serde_json::json!({ "ok": false, "dark": true });
        }
        let read_dword = |name: windows::core::PCWSTR| -> u32 {
            let mut val: u32 = 1;
            let mut len = std::mem::size_of::<u32>() as u32;
            let mut ty = REG_VALUE_TYPE::default();
            let _ = RegQueryValueExW(hkey, name, None, Some(&mut ty), Some(&mut val as *mut _ as *mut u8), Some(&mut len));
            val
        };
        let apps = read_dword(w!("AppsUseLightTheme"));
        let sys = read_dword(w!("SystemUsesLightTheme"));
        let _ = RegCloseKey(hkey);
        serde_json::json!({ "ok": true, "dark": apps == 0, "systemDark": sys == 0 })
    }
}

pub fn set_dark_mode(mode: &str) -> serde_json::Value {
    let cur = get_dark_mode().get("dark").and_then(|v| v.as_bool()).unwrap_or(true);
    let want_dark = match mode.trim().to_lowercase().as_str() {
        "1" | "true" | "dark" | "on" => true,
        "0" | "false" | "light" | "off" => false,
        _ => !cur,
    };
    let light_val: u32 = if want_dark { 0 } else { 1 };
    unsafe {
        let sub = HSTRING::from(PERSONALIZE_KEY);
        let mut hkey = HKEY::default();
        if RegCreateKeyExW(HKEY_CURRENT_USER, &sub, 0, None, REG_OPTION_NON_VOLATILE, KEY_WRITE, None, &mut hkey, None).is_err() {
            return serde_json::json!({ "ok": false, "dark": cur });
        }
        let bytes = light_val.to_le_bytes();
        let ok1 = RegSetValueExW(hkey, w!("AppsUseLightTheme"), 0, REG_DWORD, Some(&bytes)).is_ok();
        let ok2 = RegSetValueExW(hkey, w!("SystemUsesLightTheme"), 0, REG_DWORD, Some(&bytes)).is_ok();
        let _ = RegCloseKey(hkey);
        let msg = HSTRING::from("ImmersiveColorSet");
        let mut res: usize = 0;
        let _ = SendMessageTimeoutW(
            HWND_BROADCAST,
            WM_SETTINGCHANGE,
            WPARAM(0),
            LPARAM(msg.as_ptr() as isize),
            SMTO_ABORTIFHUNG,
            120,
            Some(&mut res),
        );
        serde_json::json!({ "ok": ok1 && ok2, "dark": want_dark, "systemDark": want_dark })
    }
}

const GUID_BATTERY_SAVER: windows::core::GUID = windows::core::GUID::from_u128(0x961cc777_2547_4f9d_8174_7d86181b8a7a);
const GUID_BALANCED: windows::core::GUID = windows::core::GUID::from_u128(0x00000000_0000_0000_0000_000000000000);
const GUID_PERFORMANCE: windows::core::GUID = windows::core::GUID::from_u128(0xded574b5_45a0_4f42_8737_46345c09c238);

pub fn get_power_mode() -> serde_json::Value {
    unsafe {
        let mut cur = windows::core::GUID::zeroed();
        let (get_fn, _) = resolve_overlay_fns();
        let Some(f) = get_fn else {
            return serde_json::json!({ "success": false, "ok": false, "mode": "balanced", "reason": "overlay_api_unavailable" });
        };
        let _ = f(&mut cur);
        let mode = if cur == GUID_BATTERY_SAVER {
            "battery"
        } else if cur == GUID_PERFORMANCE {
            "performance"
        } else {
            "balanced"
        };
        serde_json::json!({ "success": true, "ok": true, "mode": mode })
    }
}

pub fn set_power_mode(mode: &str) -> serde_json::Value {
    let target = match mode.trim().to_lowercase().as_str() {
        "battery" | "saver" => GUID_BATTERY_SAVER,
        "performance" | "high" => GUID_PERFORMANCE,
        _ => GUID_BALANCED,
    };
    unsafe {
        let (get_fn, set_fn) = resolve_overlay_fns();
        let Some(sf) = set_fn else {
            return serde_json::json!({ "success": false, "ok": false, "mode": "balanced", "reason": "overlay_api_unavailable" });
        };
        let rc = sf(&target);
        let ok = rc == 0;
        let mut cur = windows::core::GUID::zeroed();
        if let Some(gf) = get_fn {
            let _ = gf(&mut cur);
        }
        let actual = if cur == GUID_BATTERY_SAVER {
            "battery"
        } else if cur == GUID_PERFORMANCE {
            "performance"
        } else {
            "balanced"
        };
        serde_json::json!({ "success": ok, "ok": ok, "mode": actual, "rc": rc })
    }
}

pub fn get_radio_states() -> serde_json::Value {
    let result = (|| -> windows::core::Result<serde_json::Value> {
        let radios = Radio::GetRadiosAsync()?.get()?;
        let mut wifi_has = false;
        let mut wifi_on = false;
        let mut bt_has = false;
        let mut bt_on = false;
        for r in radios {
            match r.Kind()? {
                RadioKind::WiFi => {
                    wifi_has = true;
                    wifi_on = r.State()? == RadioState::On;
                }
                RadioKind::Bluetooth => {
                    bt_has = true;
                    bt_on = r.State()? == RadioState::On;
                }
                _ => {}
            }
        }
        Ok(serde_json::json!({
            "wifi": { "hasAdapter": wifi_has, "on": wifi_on },
            "bt": { "hasAdapter": bt_has, "on": bt_on, "devices": [] }
        }))
    })();
    result.unwrap_or_else(|_| serde_json::json!({ "none": true }))
}

pub fn set_radio_state(kind: &str, on: bool) -> serde_json::Value {
    let target_kind = if kind.to_lowercase().contains("wifi") {
        RadioKind::WiFi
    } else if kind.to_lowercase().contains("bt") || kind.to_lowercase().contains("bluetooth") {
        RadioKind::Bluetooth
    } else {
        return serde_json::json!({ "kind": kind, "on": on, "ok": false, "why": "unsupported_radio_kind" });
    };

    let res = (|| -> windows::core::Result<(bool, String)> {
        let access = Radio::RequestAccessAsync()?.get()?;
        if access != RadioAccessStatus::Allowed {
            return Ok((false, format!("Windows radio access denied ({access:?}).")));
        }
        let radios = Radio::GetRadiosAsync()?.get()?;
        for r in radios {
            if r.Kind()? == target_kind {
                let desired = if on { RadioState::On } else { RadioState::Off };
                let st = r.SetStateAsync(desired)?.get()?;
                if st != RadioAccessStatus::Allowed {
                    return Ok((false, format!("Windows rejected radio change ({st:?}).")));
                }
                let confirmed = r.State()? == desired;
                return Ok((confirmed, if confirmed { String::new() } else { "radio_state_unconfirmed".to_string() }));
            }
        }
        Ok((false, format!("No {kind} radio found on this device.")))
    })();

    let (ok, why) = res.unwrap_or_else(|e| (false, e.to_string()));
    let net = get_radio_states();
    serde_json::json!({
        "kind": kind,
        "on": on,
        "ok": ok,
        "why": why,
        "net": net
    })
}

pub fn get_master_volume() -> serde_json::Value {
    use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
    use windows::Win32::Media::Audio::{eConsole, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

    let res = unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        (|| -> windows::core::Result<(i32, bool)> {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eConsole)?;
            let vol: IAudioEndpointVolume = device.Activate(CLSCTX_ALL, None)?;
            let scalar = vol.GetMasterVolumeLevelScalar()?;
            let muted = vol.GetMute()?.as_bool();
            Ok(((scalar * 100.0).round().clamp(0.0, 100.0) as i32, muted))
        })()
    };
    match res {
        Ok((level, muted)) => serde_json::json!({ "ok": true, "level": level, "muted": muted }),
        Err(e) => serde_json::json!({ "ok": false, "level": 50, "muted": false, "reason": e.to_string() }),
    }
}

pub fn set_master_volume(pct: i32) -> serde_json::Value {
    use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
    use windows::Win32::Media::Audio::{eConsole, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

    let clamped = pct.clamp(0, 100);
    let scalar = (clamped as f32) / 100.0;
    let res = unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        (|| -> windows::core::Result<(i32, bool)> {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eConsole)?;
            let vol: IAudioEndpointVolume = device.Activate(CLSCTX_ALL, None)?;
            vol.SetMasterVolumeLevelScalar(scalar, std::ptr::null())?;
            let actual = (vol.GetMasterVolumeLevelScalar()? * 100.0).round().clamp(0.0, 100.0) as i32;
            let muted = vol.GetMute()?.as_bool();
            Ok((actual, muted))
        })()
    };
    match res {
        Ok((level, muted)) => serde_json::json!({ "ok": true, "level": level, "muted": muted }),
        Err(e) => serde_json::json!({ "ok": false, "level": clamped, "muted": false, "reason": e.to_string() }),
    }
}

pub fn set_master_mute(muted: bool) -> serde_json::Value {
    use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
    use windows::Win32::Media::Audio::{eConsole, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

    let res = unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        (|| -> windows::core::Result<(i32, bool)> {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eConsole)?;
            let vol: IAudioEndpointVolume = device.Activate(CLSCTX_ALL, None)?;
            vol.SetMute(muted, std::ptr::null())?;
            let actual_level = (vol.GetMasterVolumeLevelScalar()? * 100.0).round().clamp(0.0, 100.0) as i32;
            let actual_muted = vol.GetMute()?.as_bool();
            Ok((actual_level, actual_muted))
        })()
    };
    match res {
        Ok((level, m)) => serde_json::json!({ "ok": true, "level": level, "muted": m }),
        Err(e) => serde_json::json!({ "ok": false, "level": 50, "muted": muted, "reason": e.to_string() }),
    }
}

pub fn get_monitor_brightness() -> serde_json::Value {
    use windows::Win32::Devices::Display::{
        DestroyPhysicalMonitors, GetMonitorBrightness, GetNumberOfPhysicalMonitorsFromHMONITOR,
        GetPhysicalMonitorsFromHMONITOR, PHYSICAL_MONITOR,
    };
    use windows::Win32::Foundation::{BOOL, LPARAM, RECT};
    use windows::Win32::Graphics::Gdi::{EnumDisplayMonitors, GetMonitorInfoW, HDC, HMONITOR, MONITORINFOEXW};

    unsafe extern "system" fn cb(hmon: HMONITOR, _hdc: HDC, _rc: *mut RECT, data: LPARAM) -> BOOL {
        let out = &mut *(data.0 as *mut Vec<serde_json::Value>);
        let mut mi = MONITORINFOEXW::default();
        mi.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
        let (device, primary) = if GetMonitorInfoW(hmon, &mut mi.monitorInfo as *mut _).as_bool() {
            let end = mi.szDevice.iter().position(|&c| c == 0).unwrap_or(mi.szDevice.len());
            (String::from_utf16_lossy(&mi.szDevice[..end]), (mi.monitorInfo.dwFlags & 1) != 0)
        } else {
            (String::new(), false)
        };
        let mut count: u32 = 0;
        let mut supported = false;
        let mut level: i32 = 100;
        if GetNumberOfPhysicalMonitorsFromHMONITOR(hmon, &mut count).is_ok() && count > 0 {
            let mut mons = vec![PHYSICAL_MONITOR::default(); count as usize];
            if GetPhysicalMonitorsFromHMONITOR(hmon, &mut mons).is_ok() {
                let mut min_b: u32 = 0;
                let mut cur_b: u32 = 0;
                let mut max_b: u32 = 0;
                if GetMonitorBrightness(mons[0].hPhysicalMonitor, &mut min_b, &mut cur_b, &mut max_b) != 0
                    && max_b > min_b
                {
                    supported = true;
                    level = (((cur_b - min_b) as f64 / (max_b - min_b) as f64) * 100.0)
                        .round()
                        .clamp(0.0, 100.0) as i32;
                }
                let _ = DestroyPhysicalMonitors(&mons);
            }
        }
        out.push(serde_json::json!({
            "device": device,
            "primary": primary,
            "supported": supported,
            "level": level,
            "via": if supported { "dxva2" } else { "unsupported" }
        }));
        BOOL(1)
    }

    let mut monitors: Vec<serde_json::Value> = Vec::new();
    unsafe {
        let _ = EnumDisplayMonitors(HDC::default(), None, Some(cb), LPARAM(&mut monitors as *mut _ as isize));
    }
    let chosen = monitors
        .iter()
        .find(|m| m.get("primary").and_then(|v| v.as_bool()).unwrap_or(false) && m.get("supported").and_then(|v| v.as_bool()).unwrap_or(false))
        .or_else(|| monitors.iter().find(|m| m.get("supported").and_then(|v| v.as_bool()).unwrap_or(false)));
    let supported = chosen.is_some();
    let level = chosen.and_then(|m| m.get("level")).and_then(|v| v.as_i64()).unwrap_or(100) as i32;
    serde_json::json!({
        "supported": supported,
        "level": level,
        "via": if supported { "dxva2" } else { "unsupported" },
        "monitors": monitors,
        "reason": if supported { "" } else { "dxva2_unsupported" }
    })
}

pub fn set_monitor_brightness(pct: i32) -> serde_json::Value {
    use windows::Win32::Devices::Display::{
        DestroyPhysicalMonitors, GetMonitorBrightness, GetNumberOfPhysicalMonitorsFromHMONITOR,
        GetPhysicalMonitorsFromHMONITOR, SetMonitorBrightness, PHYSICAL_MONITOR,
    };
    use windows::Win32::Foundation::POINT;
    use windows::Win32::Graphics::Gdi::{MonitorFromPoint, MONITOR_DEFAULTTOPRIMARY};

    let clamped = pct.clamp(0, 100);
    unsafe {
        let hmon = MonitorFromPoint(POINT { x: 0, y: 0 }, MONITOR_DEFAULTTOPRIMARY);
        if hmon.0.is_null() {
            return serde_json::json!({ "supported": false, "level": clamped, "ok": false, "reason": "no_primary_monitor" });
        }
        let mut count: u32 = 0;
        if GetNumberOfPhysicalMonitorsFromHMONITOR(hmon, &mut count).is_err() || count == 0 {
            return serde_json::json!({ "supported": false, "level": clamped, "ok": false, "reason": "dxva2_no_physical_monitor" });
        }
        let mut mons = vec![PHYSICAL_MONITOR::default(); count as usize];
        if GetPhysicalMonitorsFromHMONITOR(hmon, &mut mons).is_err() {
            return serde_json::json!({ "supported": false, "level": clamped, "ok": false, "reason": "dxva2_enum_failed" });
        }
        let mut min_b: u32 = 0;
        let mut cur_b: u32 = 0;
        let mut max_b: u32 = 0;
        let can_get = GetMonitorBrightness(mons[0].hPhysicalMonitor, &mut min_b, &mut cur_b, &mut max_b) != 0;
        let ok = if can_get && max_b > min_b {
            let raw = min_b + (((clamped as f64) / 100.0) * ((max_b - min_b) as f64)).round() as u32;
            SetMonitorBrightness(mons[0].hPhysicalMonitor, raw.clamp(min_b, max_b)) != 0
        } else {
            false
        };
        let _ = DestroyPhysicalMonitors(&mons);
        serde_json::json!({
            "supported": can_get && max_b > min_b,
            "ok": ok,
            "level": clamped,
            "via": "dxva2",
            "reason": if ok { "" } else { "dxva2_unsupported" }
        })
    }
}
