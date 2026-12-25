use windows::Foundation::TimeSpan;
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSessionManager,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus,
};

fn get_current_session() -> Option<windows::Media::Control::GlobalSystemMediaTransportControlsSession> {
    let mgr = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
        .ok()?
        .get()
        .ok()?;
    mgr.GetCurrentSession().ok()
}

pub fn get_media_state() -> serde_json::Value {
    let Some(session) = get_current_session() else {
        return serde_json::json!({
            "active": false,
            "title": "",
            "artist": "",
            "album": "",
            "playing": false,
            "duration": 0,
            "position": 0
        });
    };

    let playing = session
        .GetPlaybackInfo()
        .and_then(|pi| pi.PlaybackStatus())
        .map(|st| st == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
        .unwrap_or(false);

    let (title, artist, album) = session
        .TryGetMediaPropertiesAsync()
        .and_then(|op| op.get())
        .map(|p| {
            (
                p.Title().map(|s| s.to_string()).unwrap_or_default(),
                p.Artist().map(|s| s.to_string()).unwrap_or_default(),
                p.AlbumTitle().map(|s| s.to_string()).unwrap_or_default(),
            )
        })
        .unwrap_or_default();

    let (duration_ms, position_ms) = session
        .GetTimelineProperties()
        .map(|tl| {
            let start = tl.StartTime().map(|t| t.Duration / 10_000).unwrap_or(0);
            let end = tl.EndTime().map(|t| t.Duration / 10_000).unwrap_or(0);
            let pos = tl.Position().map(|t| t.Duration / 10_000).unwrap_or(0);
            ((end - start).max(0), (pos - start).max(0))
        })
        .unwrap_or((0, 0));

    let active = !title.is_empty() || !artist.is_empty() || playing;
    serde_json::json!({
        "active": active,
        "title": title,
        "artist": artist,
        "album": album,
        "playing": playing,
        "duration": duration_ms,
        "position": position_ms
    })
}

pub fn control_media(action: &str, seek_ms: i64) -> serde_json::Value {
    let Some(session) = get_current_session() else {
        return serde_json::json!({ "ok": false, "action": action, "reason": "no_active_media_session" });
    };
    let ok = match action {
        "play" => session.TryPlayAsync().and_then(|op| op.get()).unwrap_or(false),
        "pause" => session.TryPauseAsync().and_then(|op| op.get()).unwrap_or(false),
        "toggle" => session.TryTogglePlayPauseAsync().and_then(|op| op.get()).unwrap_or(false),
        "next" => session.TrySkipNextAsync().and_then(|op| op.get()).unwrap_or(false),
        "previous" => session.TrySkipPreviousAsync().and_then(|op| op.get()).unwrap_or(false),
        "seek" => {
            let ticks = seek_ms.max(0) * 10_000;
            let _ = TimeSpan { Duration: ticks };
            session
                .TryChangePlaybackPositionAsync(ticks)
                .and_then(|op| op.get())
                .unwrap_or(false)
        }
        _ => false,
    };
    serde_json::json!({
        "ok": ok,
        "action": action,
        "reason": if ok { "" } else { "smtc_command_rejected" }
    })
}
