use crate::protocol::say_json;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};
use windows::UI::Notifications::Management::{
    UserNotificationListener, UserNotificationListenerAccessStatus,
};
use windows::UI::Notifications::{KnownNotificationBindings, NotificationKinds};

struct NotifCache {
    snapshot: serde_json::Value,
    updated_ms: i64,
}

static REFRESHING: AtomicBool = AtomicBool::new(false);
static ACCESS_EPOCH: AtomicU64 = AtomicU64::new(0);

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn cache() -> &'static Mutex<NotifCache> {
    static CACHE: OnceLock<Mutex<NotifCache>> = OnceLock::new();
    CACHE.get_or_init(|| {
        Mutex::new(NotifCache {
            snapshot: serde_json::json!({
                "ok": true,
                "access": "pending",
                "cached": true,
                "items": [],
                "reason": ""
            }),
            updated_ms: 0,
        })
    })
}

fn fetch_notifications_blocking() -> serde_json::Value {
    let res = (|| -> windows::core::Result<serde_json::Value> {
        let listener = UserNotificationListener::Current()?;
        let access = listener.GetAccessStatus()?;
        if access != UserNotificationListenerAccessStatus::Allowed {
            let status_str = match access {
                UserNotificationListenerAccessStatus::Denied => "denied",
                UserNotificationListenerAccessStatus::Unspecified => "unspecified",
                _ => "unknown",
            };
            return Ok(serde_json::json!({
                "ok": false,
                "access": status_str,
                "cached": false,
                "items": [],
                "reason": format!("notification_access_{status_str}")
            }));
        }

        let notifs = listener.GetNotificationsAsync(NotificationKinds::Toast)?.get()?;
        let mut items: Vec<serde_json::Value> = Vec::new();
        for n in notifs {
            if items.len() >= 24 {
                break;
            }
            let id = n.Id().unwrap_or(0);
            let app_name = n
                .AppInfo()
                .and_then(|ai| ai.DisplayInfo())
                .and_then(|di| di.DisplayName())
                .map(|s| s.to_string())
                .unwrap_or_default();
            let mut title = String::new();
            let mut body_parts: Vec<String> = Vec::new();
            if let Ok(visual) = n.Notification().and_then(|nn| nn.Visual()) {
                if let Ok(binding) = visual.GetBinding(&KnownNotificationBindings::ToastGeneric()?) {
                    if let Ok(texts) = binding.GetTextElements() {
                        for (idx, t) in texts.into_iter().enumerate() {
                            let s = t.Text().map(|x| x.to_string()).unwrap_or_default();
                            if s.is_empty() {
                                continue;
                            }
                            if idx == 0 {
                                title = s;
                            } else {
                                body_parts.push(s);
                            }
                        }
                    }
                }
            }
            let creation_ms = n
                .CreationTime()
                .map(|dt| (dt.UniversalTime / 10_000).saturating_sub(11_644_473_600_000))
                .unwrap_or(0);
            items.push(serde_json::json!({
                "id": id,
                "app": app_name,
                "title": title,
                "body": body_parts.join(" "),
                "timestamp": creation_ms
            }));
        }

        Ok(serde_json::json!({
            "ok": true,
            "access": "allowed",
            "cached": false,
            "items": items,
            "reason": ""
        }))
    })();

    res.unwrap_or_else(|e| {
        serde_json::json!({
            "ok": false,
            "access": "error",
            "cached": false,
            "items": [],
            "reason": e.to_string()
        })
    })
}

fn trigger_async_refresh() {
    if REFRESHING
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return;
    }
    let start_epoch = ACCESS_EPOCH.load(Ordering::SeqCst);
    let _ = std::thread::Builder::new()
        .name("menotch-notif-refresh".to_string())
        .spawn(move || {
            let fresh = fetch_notifications_blocking();
            let access = fresh
                .get("access")
                .and_then(|v| v.as_str())
                .unwrap_or("unknown");
            let revoked = matches!(access, "denied" | "unspecified");
            let should_emit = {
                let mut g = cache().lock().unwrap_or_else(|e| e.into_inner());
                if revoked {
                    ACCESS_EPOCH.fetch_add(1, Ordering::SeqCst);
                    g.snapshot = fresh.clone();
                    g.updated_ms = now_ms();
                    true
                } else if start_epoch == ACCESS_EPOCH.load(Ordering::SeqCst) {
                    // Only overwrite cache if no revocation invalidated this epoch.
                    let is_transient_err = access == "error";
                    if !is_transient_err {
                        g.snapshot = fresh.clone();
                    }
                    g.updated_ms = now_ms();
                    !is_transient_err
                } else {
                    false
                }
            };
            REFRESHING.store(false, Ordering::SeqCst);
            if should_emit {
                say_json(serde_json::json!({ "notifications_updated": fresh }));
            }
        });
}

/// Non-blocking cached read: returns immediately (<1ms) and refreshes asynchronously
/// when stale (>8s) or empty, pushing `notifications_updated` when complete.
pub fn get_windows_notifications() -> serde_json::Value {
    let (snap, age_ms) = {
        let g = cache().lock().unwrap_or_else(|e| e.into_inner());
        (g.snapshot.clone(), now_ms().saturating_sub(g.updated_ms))
    };
    if age_ms > 8_000 {
        trigger_async_refresh();
    }
    snap
}
