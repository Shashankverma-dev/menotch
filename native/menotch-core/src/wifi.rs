use std::collections::HashMap;
use std::ffi::c_void;
use std::thread;
use std::time::Duration;
use windows::core::{HSTRING, PCWSTR};
use windows::Win32::NetworkManagement::WiFi::{
    wlan_interface_state_connected, wlan_interface_state_disconnected, WlanCloseHandle,
    WlanDeleteProfile, WlanDisconnect, WlanEnumInterfaces, WlanFreeMemory,
    WlanGetAvailableNetworkList, WlanOpenHandle, WlanScan, WLAN_AVAILABLE_NETWORK_LIST,
    WLAN_INTERFACE_INFO_LIST, WLAN_AVAILABLE_NETWORK_CONNECTED,
    WLAN_AVAILABLE_NETWORK_HAS_PROFILE,
};

fn ssid_to_string(len: u32, raw: &[u8; 32]) -> String {
    let n = (len as usize).min(raw.len());
    String::from_utf8_lossy(&raw[..n]).trim().to_string()
}

fn signal_to_bars(signal: u32) -> u32 {
    match signal {
        0 => 0,
        1..=25 => 1,
        26..=50 => 2,
        51..=75 => 3,
        _ => 4,
    }
}

pub fn scan_wifi_networks(active_scan: bool) -> serde_json::Value {
    unsafe {
        let mut neg_ver: u32 = 0;
        let mut handle = windows::Win32::Foundation::HANDLE::default();
        if WlanOpenHandle(2, None, &mut neg_ver, &mut handle) != 0 {
            return serde_json::json!({
                "ok": false,
                "on": false,
                "hasAdapter": false,
                "networks": [],
                "why": "wlan_service_unavailable"
            });
        }

        let mut list_ptr: *mut WLAN_INTERFACE_INFO_LIST = std::ptr::null_mut();
        if WlanEnumInterfaces(handle, None, &mut list_ptr) != 0 || list_ptr.is_null() {
            let _ = WlanCloseHandle(handle, None);
            return serde_json::json!({
                "ok": false,
                "on": false,
                "hasAdapter": false,
                "networks": [],
                "why": "no_wifi_adapter"
            });
        }

        let count = (*list_ptr).dwNumberOfItems as usize;
        if count == 0 {
            WlanFreeMemory(list_ptr as *const c_void);
            let _ = WlanCloseHandle(handle, None);
            return serde_json::json!({
                "ok": false,
                "on": false,
                "hasAdapter": false,
                "networks": [],
                "why": "no_wifi_adapter"
            });
        }

        let iface = &(*list_ptr).InterfaceInfo[0];
        let guid = iface.InterfaceGuid;
        let iface_connected = iface.isState == wlan_interface_state_connected;
        let iface_on = iface.isState != wlan_interface_state_disconnected || iface_connected;

        if active_scan {
            let _ = WlanScan(handle, &guid, None, None, None);
            // Short bounded wait so driver updates beacon list without freezing UI
            thread::sleep(Duration::from_millis(450));
        }

        let mut net_list_ptr: *mut WLAN_AVAILABLE_NETWORK_LIST = std::ptr::null_mut();
        let rc = WlanGetAvailableNetworkList(handle, &guid, 0, None, &mut net_list_ptr);
        let mut by_ssid: HashMap<String, serde_json::Value> = HashMap::new();
        let mut active_ssid = String::new();
        let mut active_bars: u32 = 0;

        if rc == 0 && !net_list_ptr.is_null() {
            let ncount = (*net_list_ptr).dwNumberOfItems as usize;
            let slice = std::slice::from_raw_parts((*net_list_ptr).Network.as_ptr(), ncount);
            for net in slice {
                let ssid = ssid_to_string(net.dot11Ssid.uSSIDLength, &net.dot11Ssid.ucSSID);
                if ssid.is_empty() {
                    continue;
                }
                let signal = net.wlanSignalQuality;
                let bars = signal_to_bars(signal);
                let secure = net.bSecurityEnabled.as_bool();
                let connected = (net.dwFlags & WLAN_AVAILABLE_NETWORK_CONNECTED) != 0;
                let saved = (net.dwFlags & WLAN_AVAILABLE_NETWORK_HAS_PROFILE) != 0;
                if connected {
                    active_ssid = ssid.clone();
                    active_bars = bars;
                }
                let entry = serde_json::json!({
                    "ssid": ssid,
                    "signal": signal,
                    "bars": bars,
                    "secure": secure,
                    "connected": connected,
                    "saved": saved
                });
                match by_ssid.get(&ssid) {
                    None => {
                        by_ssid.insert(ssid, entry);
                    }
                    Some(prev) => {
                        let prev_conn = prev.get("connected").and_then(|v| v.as_bool()).unwrap_or(false);
                        let prev_sig = prev.get("signal").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
                        if (connected && !prev_conn) || (!prev_conn && signal > prev_sig) {
                            by_ssid.insert(ssid, entry);
                        }
                    }
                }
            }
            WlanFreeMemory(net_list_ptr as *const c_void);
        }

        WlanFreeMemory(list_ptr as *const c_void);
        let _ = WlanCloseHandle(handle, None);

        let mut networks: Vec<serde_json::Value> = by_ssid.into_values().collect();
        networks.sort_by(|a, b| {
            let ac = a.get("connected").and_then(|v| v.as_bool()).unwrap_or(false);
            let bc = b.get("connected").and_then(|v| v.as_bool()).unwrap_or(false);
            bc.cmp(&ac).then_with(|| {
                let asig = a.get("signal").and_then(|v| v.as_u64()).unwrap_or(0);
                let bsig = b.get("signal").and_then(|v| v.as_u64()).unwrap_or(0);
                bsig.cmp(&asig)
            })
        });

        serde_json::json!({
            "ok": true,
            "on": iface_on || !networks.is_empty(),
            "hasAdapter": true,
            "ssid": active_ssid,
            "bars": active_bars,
            "networks": networks,
            "why": ""
        })
    }
}

pub fn disconnect_wifi() -> serde_json::Value {
    unsafe {
        let mut neg_ver: u32 = 0;
        let mut handle = windows::Win32::Foundation::HANDLE::default();
        if WlanOpenHandle(2, None, &mut neg_ver, &mut handle) != 0 {
            return serde_json::json!({ "ok": false, "disconnected": false, "why": "wlan_service_unavailable" });
        }
        let mut list_ptr: *mut WLAN_INTERFACE_INFO_LIST = std::ptr::null_mut();
        if WlanEnumInterfaces(handle, None, &mut list_ptr) != 0 || list_ptr.is_null() {
            let _ = WlanCloseHandle(handle, None);
            return serde_json::json!({ "ok": false, "disconnected": false, "why": "no_wifi_adapter" });
        }
        let ok = if (*list_ptr).dwNumberOfItems > 0 {
            let guid = (*list_ptr).InterfaceInfo[0].InterfaceGuid;
            WlanDisconnect(handle, &guid, None) == 0
        } else {
            false
        };
        WlanFreeMemory(list_ptr as *const c_void);
        let _ = WlanCloseHandle(handle, None);
        serde_json::json!({ "ok": ok, "disconnected": ok })
    }
}

pub fn forget_wifi(ssid: &str) -> serde_json::Value {
    let profile = ssid.trim();
    if profile.is_empty() {
        return serde_json::json!({ "ok": false, "ssid": profile, "why": "empty_ssid" });
    }
    unsafe {
        let mut neg_ver: u32 = 0;
        let mut handle = windows::Win32::Foundation::HANDLE::default();
        if WlanOpenHandle(2, None, &mut neg_ver, &mut handle) != 0 {
            return serde_json::json!({ "ok": false, "ssid": profile, "why": "wlan_service_unavailable" });
        }
        let mut list_ptr: *mut WLAN_INTERFACE_INFO_LIST = std::ptr::null_mut();
        if WlanEnumInterfaces(handle, None, &mut list_ptr) != 0 || list_ptr.is_null() {
            let _ = WlanCloseHandle(handle, None);
            return serde_json::json!({ "ok": false, "ssid": profile, "why": "no_wifi_adapter" });
        }
        let h_prof = HSTRING::from(profile);
        let ok = if (*list_ptr).dwNumberOfItems > 0 {
            let guid = (*list_ptr).InterfaceInfo[0].InterfaceGuid;
            WlanDeleteProfile(handle, &guid, PCWSTR(h_prof.as_ptr()), None) == 0
        } else {
            false
        };
        WlanFreeMemory(list_ptr as *const c_void);
        let _ = WlanCloseHandle(handle, None);
        serde_json::json!({ "ok": ok, "ssid": profile })
    }
}

fn xml_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for ch in s.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&apos;"),
            _ => out.push(ch),
        }
    }
    out
}

unsafe fn query_connected_ssid(
    handle: windows::Win32::Foundation::HANDLE,
    guid: &windows::core::GUID,
) -> Option<String> {
    use windows::Win32::NetworkManagement::WiFi::{
        wlan_intf_opcode_current_connection, WlanQueryInterface, WLAN_CONNECTION_ATTRIBUTES,
    };
    let mut data_size: u32 = 0;
    let mut data_ptr: *mut c_void = std::ptr::null_mut();
    let rc = WlanQueryInterface(
        handle,
        guid,
        wlan_intf_opcode_current_connection,
        None,
        &mut data_size,
        &mut data_ptr,
        None,
    );
    if rc != 0 || data_ptr.is_null() {
        return None;
    }
    let attrs = &*(data_ptr as *const WLAN_CONNECTION_ATTRIBUTES);
    let connected = attrs.isState == wlan_interface_state_connected;
    let ssid = if connected {
        let s = &attrs.wlanAssociationAttributes.dot11Ssid;
        let len = (s.uSSIDLength as usize).min(s.ucSSID.len());
        Some(String::from_utf8_lossy(&s.ucSSID[..len]).trim().to_string())
    } else {
        None
    };
    WlanFreeMemory(data_ptr as *const c_void);
    ssid
}

pub fn connect_wifi_profile(raw_payload: &str) -> serde_json::Value {
    use windows::Win32::NetworkManagement::WiFi::{
        wlan_connection_mode_profile, WlanConnect, WlanSetProfile, WLAN_CONNECTION_PARAMETERS,
    };
    let (ssid, password, hidden) = if let Ok(v) = serde_json::from_str::<serde_json::Value>(raw_payload) {
        (
            v.get("ssid").and_then(|s| s.as_str()).unwrap_or("").trim().to_string(),
            v.get("password").and_then(|s| s.as_str()).unwrap_or("").to_string(),
            v.get("hidden").and_then(|b| b.as_bool()).unwrap_or(false),
        )
    } else {
        (raw_payload.trim().to_string(), String::new(), false)
    };
    if ssid.is_empty() {
        return serde_json::json!({ "ok": false, "ssid": ssid, "why": "empty_ssid" });
    }
    unsafe {
        let mut neg_ver: u32 = 0;
        let mut handle = windows::Win32::Foundation::HANDLE::default();
        if WlanOpenHandle(2, None, &mut neg_ver, &mut handle) != 0 {
            return serde_json::json!({ "ok": false, "ssid": ssid, "why": "wlan_service_unavailable" });
        }
        let mut list_ptr: *mut WLAN_INTERFACE_INFO_LIST = std::ptr::null_mut();
        if WlanEnumInterfaces(handle, None, &mut list_ptr) != 0 || list_ptr.is_null() {
            let _ = WlanCloseHandle(handle, None);
            return serde_json::json!({ "ok": false, "ssid": ssid, "why": "no_wifi_adapter" });
        }
        if (*list_ptr).dwNumberOfItems == 0 {
            WlanFreeMemory(list_ptr as *const c_void);
            let _ = WlanCloseHandle(handle, None);
            return serde_json::json!({ "ok": false, "ssid": ssid, "why": "no_wifi_adapter" });
        }
        let guid = (*list_ptr).InterfaceInfo[0].InterfaceGuid;

        // If a password is provided, create/overwrite the profile securely in-memory via WlanSetProfile.
        // Password is never logged or passed via process arguments.
        if !password.is_empty() {
            let esc_ssid = xml_escape(&ssid);
            let esc_pwd = xml_escape(&password);
            let non_bcast = if hidden { "true" } else { "false" };
            let profile_xml = format!(
                r#"<?xml version="1.0"?>
<WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1">
  <name>{esc_ssid}</name>
  <SSIDConfig><SSID><name>{esc_ssid}</name></SSID><nonBroadcast>{non_bcast}</nonBroadcast></SSIDConfig>
  <connectionType>ESS</connectionType>
  <connectionMode>auto</connectionMode>
  <MSM><security>
    <authEncryption><authentication>WPA2PSK</authentication><encryption>AES</encryption><useOneX>false</useOneX></authEncryption>
    <sharedKey><keyType>passPhrase</keyType><protected>false</protected><keyMaterial>{esc_pwd}</keyMaterial></sharedKey>
  </security></MSM>
</WLANProfile>"#
            );
            let h_xml = HSTRING::from(profile_xml.as_str());
            let mut reason_code: u32 = 0;
            let set_rc = WlanSetProfile(
                handle,
                &guid,
                0,
                PCWSTR(h_xml.as_ptr()),
                PCWSTR::null(),
                true,
                None,
                &mut reason_code,
            );
            if set_rc != 0 {
                WlanFreeMemory(list_ptr as *const c_void);
                let _ = WlanCloseHandle(handle, None);
                return serde_json::json!({
                    "ok": false,
                    "ssid": ssid,
                    "why": format!("wlan_set_profile_failed_{set_rc}_reason_{reason_code}")
                });
            }
        }

        let h_prof = HSTRING::from(ssid.as_str());
        let params = WLAN_CONNECTION_PARAMETERS {
            wlanConnectionMode: wlan_connection_mode_profile,
            strProfile: PCWSTR(h_prof.as_ptr()),
            pDot11Ssid: std::ptr::null_mut(),
            pDesiredBssidList: std::ptr::null_mut(),
            dot11BssType: windows::Win32::NetworkManagement::WiFi::dot11_BSS_type_infrastructure,
            dwFlags: 0,
        };
        let conn_rc = WlanConnect(handle, &guid, &params, None);
        if conn_rc != 0 {
            WlanFreeMemory(list_ptr as *const c_void);
            let _ = WlanCloseHandle(handle, None);
            return serde_json::json!({
                "ok": false,
                "ssid": ssid,
                "why": format!("profile_connect_failed_{conn_rc}")
            });
        }

        // Confirm genuine OS connection state (bounded 4.5s poll; never fake success from request acceptance).
        let mut confirmed = false;
        let deadline = std::time::Instant::now() + Duration::from_millis(4500);
        while std::time::Instant::now() < deadline {
            if let Some(cur_ssid) = query_connected_ssid(handle, &guid) {
                if cur_ssid.eq_ignore_ascii_case(&ssid) {
                    confirmed = true;
                    break;
                }
            }
            thread::sleep(Duration::from_millis(200));
        }

        WlanFreeMemory(list_ptr as *const c_void);
        let _ = WlanCloseHandle(handle, None);
        serde_json::json!({
            "ok": confirmed,
            "connected": confirmed,
            "ssid": ssid,
            "why": if confirmed { "" } else { "connect_not_confirmed" }
        })
    }
}
