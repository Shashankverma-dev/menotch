use windows::Win32::Devices::Bluetooth::{
    BluetoothFindDeviceClose, BluetoothFindFirstDevice, BluetoothFindNextDevice,
    BLUETOOTH_DEVICE_INFO, BLUETOOTH_DEVICE_SEARCH_PARAMS,
};
use windows::Win32::Foundation::HANDLE;

fn utf16_z(buf: &[u16]) -> String {
    let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..end]).trim().to_string()
}

pub fn list_bluetooth_devices(include_discoverable: bool) -> serde_json::Value {
    let mut paired: Vec<serde_json::Value> = Vec::new();
    let mut available: Vec<serde_json::Value> = Vec::new();
    let mut all_devices: Vec<serde_json::Value> = Vec::new();

    unsafe {
        let params = BLUETOOTH_DEVICE_SEARCH_PARAMS {
            dwSize: std::mem::size_of::<BLUETOOTH_DEVICE_SEARCH_PARAMS>() as u32,
            fReturnAuthenticated: true.into(),
            fReturnRemembered: true.into(),
            fReturnUnknown: include_discoverable.into(),
            fReturnConnected: true.into(),
            fIssueInquiry: include_discoverable.into(),
            cTimeoutMultiplier: if include_discoverable { 2 } else { 0 },
            hRadio: HANDLE::default(),
        };

        let mut info = BLUETOOTH_DEVICE_INFO {
            dwSize: std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32,
            ..Default::default()
        };

        let Ok(hfind) = BluetoothFindFirstDevice(&params, &mut info) else {
            return serde_json::json!({
                "ok": true,
                "on": true,
                "paired": [],
                "available": [],
                "devices": [],
                "why": ""
            });
        };

        loop {
            let name = utf16_z(&info.szName);
            let addr = info.Address.Anonymous.ullLong;
            let addr_hex = format!("{addr:012X}");
            let is_connected = info.fConnected.as_bool();
            let is_paired = info.fAuthenticated.as_bool() || info.fRemembered.as_bool();
            let display_name = if name.is_empty() { addr_hex.clone() } else { name };
            let entry = serde_json::json!({
                "id": addr_hex,
                "name": display_name,
                "address": addr_hex,
                "connected": is_connected,
                "paired": is_paired,
                "classOfDevice": info.ulClassofDevice
            });
            all_devices.push(entry.clone());
            if is_paired {
                paired.push(entry);
            } else {
                available.push(entry);
            }
            if BluetoothFindNextDevice(hfind, &mut info).is_err() {
                break;
            }
        }
        let _ = BluetoothFindDeviceClose(hfind);
    }

    if include_discoverable {
        let mut seen_ids: std::collections::HashSet<String> = all_devices
            .iter()
            .filter_map(|d| d.get("id").and_then(|v| v.as_str()).map(|s| s.to_lowercase()))
            .collect();
        for ble in discover_ble_devices() {
            let id_key = ble
                .get("id")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_lowercase();
            if id_key.is_empty() || seen_ids.contains(&id_key) {
                continue;
            }
            seen_ids.insert(id_key);
            let is_paired = ble.get("paired").and_then(|v| v.as_bool()).unwrap_or(false);
            all_devices.push(ble.clone());
            if is_paired {
                paired.push(ble);
            } else {
                available.push(ble);
            }
        }
    }

    // Sort connected devices first, then alphabetically by name.
    let sort_fn = |a: &serde_json::Value, b: &serde_json::Value| {
        let ac = a.get("connected").and_then(|v| v.as_bool()).unwrap_or(false);
        let bc = b.get("connected").and_then(|v| v.as_bool()).unwrap_or(false);
        bc.cmp(&ac).then_with(|| {
            let an = a.get("name").and_then(|v| v.as_str()).unwrap_or("").to_lowercase();
            let bn = b.get("name").and_then(|v| v.as_str()).unwrap_or("").to_lowercase();
            an.cmp(&bn)
        })
    };
    paired.sort_by(sort_fn);
    available.sort_by(sort_fn);
    all_devices.sort_by(sort_fn);

    serde_json::json!({
        "ok": true,
        "on": true,
        "paired": paired,
        "available": available,
        "devices": all_devices,
        "why": ""
    })
}

pub fn unpair_bluetooth_device(id_or_addr: &str) -> serde_json::Value {
    use windows::Win32::Devices::Bluetooth::{BluetoothRemoveDevice, BLUETOOTH_ADDRESS};
    let hex: String = id_or_addr
        .chars()
        .filter(|c| c.is_ascii_hexdigit())
        .collect();
    let Ok(addr) = u64::from_str_radix(&hex, 16) else {
        return serde_json::json!({
            "id": id_or_addr,
            "ok": false,
            "paired": true,
            "unpair": true,
            "why": "invalid_bluetooth_address"
        });
    };
    let mut bt_addr = BLUETOOTH_ADDRESS::default();
    bt_addr.Anonymous.ullLong = addr;
    let rc = unsafe { BluetoothRemoveDevice(&bt_addr) };
    let ok = rc == 0;
    serde_json::json!({
        "id": id_or_addr,
        "ok": ok,
        "paired": !ok,
        "unpair": true,
        "why": if ok { String::new() } else { format!("bluetooth_remove_failed_{rc}") }
    })
}

pub fn discover_ble_devices() -> Vec<serde_json::Value> {
    use windows::core::HSTRING;
    use windows::Devices::Enumeration::DeviceInformation;
    // Standard Windows Bluetooth LE protocol AQS selector
    let aqs = HSTRING::from(
        "System.Devices.Aep.ProtocolId:=\"{bb7bb05e-5972-42b5-94fc-76eaa7084d49}\"",
    );
    let mut out = Vec::new();
    if let Ok(op) = DeviceInformation::FindAllAsyncAqsFilter(&aqs) {
        if let Ok(list) = op.get() {
            for info in list {
                let id = info.Id().map(|s| s.to_string()).unwrap_or_default();
                let name = info.Name().map(|s| s.to_string()).unwrap_or_default();
                if name.trim().is_empty() {
                    continue;
                }
                let is_paired = info
                    .Pairing()
                    .and_then(|p| p.IsPaired())
                    .unwrap_or(false);
                out.push(serde_json::json!({
                    "id": id,
                    "name": name,
                    "address": id,
                    "connected": false,
                    "paired": is_paired,
                    "ble": true
                }));
                if out.len() >= 32 {
                    break;
                }
            }
        }
    }
    out
}

pub fn pair_or_unpair_winrt(id: &str, unpair: bool) -> serde_json::Value {
    use windows::core::HSTRING;
    use windows::Devices::Enumeration::{
        DeviceInformation, DevicePairingResultStatus, DeviceUnpairingResultStatus,
    };
    let trimmed = id.trim();
    if trimmed.is_empty() {
        return serde_json::json!({ "id": id, "ok": false, "why": "missing_device_id" });
    }
    // Classic 12-hex MAC unpair uses fast Win32 BluetoothRemoveDevice.
    let is_mac = trimmed.len() == 12 && trimmed.chars().all(|c| c.is_ascii_hexdigit());
    if unpair && is_mac {
        return unpair_bluetooth_device(trimmed);
    }
    let res = (|| -> windows::core::Result<serde_json::Value> {
        let info = DeviceInformation::CreateFromIdAsync(&HSTRING::from(trimmed))?.get()?;
        let pairing = info.Pairing()?;
        if unpair {
            let r = pairing.UnpairAsync()?.get()?;
            let st = r.Status()?;
            let ok = st == DeviceUnpairingResultStatus::Unpaired
                || st == DeviceUnpairingResultStatus::AlreadyUnpaired;
            Ok(serde_json::json!({
                "id": trimmed,
                "ok": ok,
                "paired": !ok,
                "unpair": true,
                "why": if ok { String::new() } else { format!("unpair_status_{st:?}") }
            }))
        } else {
            let r = pairing.PairAsync()?.get()?;
            let st = r.Status()?;
            let ok = st == DevicePairingResultStatus::Paired
                || st == DevicePairingResultStatus::AlreadyPaired;
            Ok(serde_json::json!({
                "id": trimmed,
                "ok": ok,
                "paired": ok,
                "unpair": false,
                "why": if ok { String::new() } else { format!("pair_status_{st:?}") }
            }))
        }
    })();
    res.unwrap_or_else(|e| {
        serde_json::json!({
            "id": trimmed,
            "ok": false,
            "paired": unpair,
            "unpair": unpair,
            "why": e.to_string()
        })
    })
}

/// Attempts Classic Bluetooth audio service enable/disable (HFP/A2DP) WITHOUT unpairing.
/// Returns `unsupportedAction: true` when Windows provides no user-mode toggle API.
pub fn toggle_bluetooth_device_connection(id_or_addr: &str, connect: bool) -> serde_json::Value {
    use windows::Win32::Devices::Bluetooth::{
        BluetoothSetServiceState, BLUETOOTH_ADDRESS, BLUETOOTH_DEVICE_INFO, BLUETOOTH_SERVICE_DISABLE,
        BLUETOOTH_SERVICE_ENABLE,
    };
    let hex: String = id_or_addr
        .chars()
        .filter(|c| c.is_ascii_hexdigit())
        .collect();
    if hex.len() != 12 {
        return serde_json::json!({
            "id": id_or_addr,
            "ok": false,
            "unsupportedAction": true,
            "why": "windows_no_user_mode_ble_connect_toggle"
        });
    }
    let Ok(addr) = u64::from_str_radix(&hex, 16) else {
        return serde_json::json!({
            "id": id_or_addr,
            "ok": false,
            "unsupportedAction": true,
            "why": "invalid_bluetooth_address"
        });
    };
    // Hands-Free (0x111E) and A2DP Audio Sink (0x110B) standard Bluetooth service UUIDs.
    const HFP_UUID: windows::core::GUID = windows::core::GUID::from_u128(0x0000111e_0000_1000_8000_00805f9b34fb);
    const A2DP_SINK_UUID: windows::core::GUID = windows::core::GUID::from_u128(0x0000110b_0000_1000_8000_00805f9b34fb);
    let mut info = BLUETOOTH_DEVICE_INFO {
        dwSize: std::mem::size_of::<BLUETOOTH_DEVICE_INFO>() as u32,
        Address: BLUETOOTH_ADDRESS::default(),
        ..Default::default()
    };
    info.Address.Anonymous.ullLong = addr;
    let flag = if connect { BLUETOOTH_SERVICE_ENABLE } else { BLUETOOTH_SERVICE_DISABLE };
    let r1 = unsafe { BluetoothSetServiceState(HANDLE::default(), &info, &A2DP_SINK_UUID, flag) };
    let r2 = unsafe { BluetoothSetServiceState(HANDLE::default(), &info, &HFP_UUID, flag) };
    let ok = r1 == 0 || r2 == 0;
    serde_json::json!({
        "id": id_or_addr,
        "ok": ok,
        "connected": if ok { connect } else { !connect },
        "unsupportedAction": !ok,
        "why": if ok { String::new() } else { format!("bt_service_toggle_failed_{r1}_{r2}") }
    })
}
