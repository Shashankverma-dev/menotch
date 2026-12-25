use serde::Serialize;
use serde_json::Value;
use std::io::{self, Write};
use std::sync::{Mutex, OnceLock};

fn out_lock() -> &'static Mutex<()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(()))
}

pub fn say<T: Serialize>(value: &T) {
    if let Ok(line) = serde_json::to_string(value) {
        let _g = out_lock().lock().unwrap_or_else(|e| e.into_inner());
        let stdout = io::stdout();
        let mut handle = stdout.lock();
        let _ = handle.write_all(line.as_bytes());
        let _ = handle.write_all(b"\n");
        let _ = handle.flush();
    }
}

pub fn say_json(value: Value) {
    say(&value);
}

pub fn reply(req_id: &str, ok: bool, data: Value, reason: &str) {
    if req_id.is_empty() {
        return;
    }
    let status = if ok { "completed" } else { "rejected" };
    say_json(serde_json::json!({
        "reply": {
            "reqId": req_id,
            "ok": ok,
            "status": status,
            "reason": reason,
            "data": data
        }
    }));
}

pub fn parse_command(raw: &str) -> (String, String) {
    let trimmed = raw.trim().trim_start_matches('\u{feff}');
    if let Some(rest) = trimmed.strip_prefix("r ") {
        if let Some(idx) = rest.find(char::is_whitespace) {
            let req_id = rest[..idx].trim().to_string();
            let cmd = rest[idx..].trim().to_string();
            return (req_id, cmd);
        }
    }
    (String::new(), trimmed.to_string())
}
