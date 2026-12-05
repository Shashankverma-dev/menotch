'use strict';
// Song lyrics in the island (a user's idea, lyrics-main.cjs fetches them from LRCLIB). The small island shows the line
// that is sung right now, between the cover and the sound wave (Robo's eyes come back between lines); the music page
// shows the line before, this one and the next. Only songs with timed lyrics; Settings → Algemeen → Songteksten.
(function lyrics() {
  const api = window.twocode;
  if (!api?.lyricsGet) return;
  const LEAD = 250;              // show a line a little before it is sung (it slides in)
  const SWAP = 420;              // how long a new line takes to roll in (the old one rolls out at the same time)
  const FONT = '600 13px Inter, "Segoe UI", sans-serif'; // the small island's line (ai-monitor-ui.js draws it)
  let song = '', lines = [], index = -1, gap = false, changedAt = 0, previous = null, widest = 0;
  // Skipping to another song: the old line rolls away and the island keeps its size while the new song's lyrics are
  // asked for (up to HOLD ms), then it grows or shrinks once. Before, it went narrow and wide again (a user: "it glitches").
  const HOLD = 2500;
  let holdUntil = 0, loading = false;
  const measure = document.createElement('canvas').getContext('2d');
  // a soft roll: quick at the start, gently settling (like iOS)
  const ease = k => 1 - Math.pow(1 - k, 4);
  const on = () => window.__twocodePrefs?.().lyrics !== false;
  const position = () => Math.min(spotifyState.duration_ms || Infinity,
    (spotifyState.progress_ms || 0) + (spotifyState.is_playing ? performance.now() - spotifySyncAt : 0));

  // What Windows says plays is often a video title: "Artist - Song (Official Video)" from a channel. Clean it up a bit.
  function query(track) {
    let title = String(track.name || ''), artist = String(track.artist || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').trim();
    title = title.replace(/\s*[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|hd|4k|mv|remaster(ed)?)\b[^)\]]*[)\]]/gi, '').trim();
    const dash = /^(.+?)\s+[-–—]\s+(.+)$/.exec(title);
    if (dash) {
      if (artist && dash[1].toLowerCase() === artist.toLowerCase()) title = dash[2];
      else if (!artist || !title.toLowerCase().includes(artist.toLowerCase())) { artist = dash[1]; title = dash[2]; }
    }
    return { title, artist, duration: (spotifyState.duration_ms || 0) / 1000 };
  }

  async function load(track, key) {
    loading = true;
    const q = query(track);
    if (!q.title || !q.artist) { loading = false; return; }
    const r = await api.lyricsGet(q).catch(() => null);
    if (song !== key) return; // the song changed while we asked
    loading = false;
    lines = (r?.lines || []).filter(l => typeof l.t === 'number');
    // how wide the small island must be for this song: room for its longest line (so no line shrinks or is cut)
    measure.font = FONT; widest = lines.reduce((m, l) => Math.max(m, l.text ? measure.measureText(l.text).width : 0), 0);
    if (lines.length) window.__twocodeSettleSize?.();
  }

  // every frame: which song, which line
  function tick() {
    const track = spotifyState.track, key = track ? `${track.name}|${track.artist}` : '';
    if (key !== song) {
      const had = lines.length > 0 && on();
      if (had) { previous = current(); changedAt = performance.now(); holdUntil = performance.now() + HOLD; } // the old line rolls out
      song = key; lines = []; index = -1; gap = false; loading = false;
      if (!had) widest = 0;
      if (key && on()) load(track, key);
    }
    if (!lines.length) return;
    const pos = position() + LEAD;
    let i = -1;
    for (let k = 0; k < lines.length; k++) { if (lines[k].t <= pos) i = k; else break; }
    // a long instrumental part after a line: let the line go (Robo's eyes come back)
    let g = false;
    if (i >= 0) { const since = pos - lines[i].t, next = lines[i + 1]; g = next ? next.t - lines[i].t > 14000 && since > 9000 : since > 8000; }
    if (i !== index || g !== gap) { previous = current(); index = i; gap = g; changedAt = performance.now(); }
  }
  function current() { const l = !gap && lines[index]; return l && l.text ? l.text : null; }

  window.__twocodeLyrics = Object.freeze({
    tick,
    /** This song has timed lyrics (and lyrics are on). */
    has: () => on() && Boolean(spotifyState.track) && (lines.length > 0 || (loading && performance.now() < holdUntil)),
    /** For the small island: the line now and the one sliding away, k = 0 → 1 during the slide. */
    now: () => {
      if (!on()) return null;
      const k = Math.min(1, (performance.now() - changedAt) / SWAP);
      if (!lines.length) return loading && performance.now() < holdUntil ? { text: null, previous: k < 1 ? previous : null, k: ease(k), font: FONT } : null;
      return { text: current(), previous: k < 1 ? previous : null, k: ease(k), font: FONT };
    },
    /** How wide the small island should be for this song (its longest line, between 340 and 500). */
    width: () => Math.round(Math.max(280, Math.min(380, widest + 106))), // shorter than before (a user: "the music pill is too long"); a longer line gets a smaller font
    /** For the music page: the line before, this one and the next (text may be empty between parts). */
    around: () => {
      if (!on()) return null;
      if (!lines.length) return loading && performance.now() < holdUntil ? { before: '', now: '', next: '', k: 1 } : null;
      const k = Math.min(1, (performance.now() - changedAt) / SWAP), textAt = i => (lines[i] && lines[i].text) || '';
      if (index < 0) return { before: '', now: '', next: lines.find(l => l.text)?.text || '', k: 1 };
      return { before: textAt(index - 1), now: current() || '', next: textAt(index + 1), k: ease(k) };
    },
  });

  // Windows says another song plays (media-main.cjs): ask right away instead of waiting for the next 4 s check
  let asking = false;
  window.twocode?.onMusicChanged?.(async () => { if (asking) return; asking = true; try { await refreshSpotify(); } catch {} finally { asking = false; } tick(); });

  // The music page gets taller for the three lines (and back when the song has none)
  const baseHeight = targetHeight;
  targetHeight = function () { const h = baseHeight(); return currentView === 'spotify' && window.__twocodeLyrics.has() ? h + 74 : h; };
  let tall = false;
  setInterval(() => {
    tick(); // also while another page is open, so the next song's lyrics are ready
    const want = window.__twocodeLyrics.has();
    if (want === tall) return; tall = want;
    if (mode === 'expanded' && currentView === 'spotify') setMode('expanded', false);
  }, 400);
})();
