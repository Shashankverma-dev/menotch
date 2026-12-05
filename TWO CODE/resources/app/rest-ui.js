'use strict';
// Ideas from users, in the island:
//  - the resting island: Robo's eyes in the middle (like the camera in the Dynamic Island), and on the left and the right
//    whatever you pick: the time (12 or 24 hours), the battery, the processor (CPU) or the memory. Eyes off: only what you
//    picked. Settings → Island → Resting island (system-main.cjs measures the PC); since beta 55 also Wi-Fi and
//    Bluetooth, as their signs only (net-ui.js; never the network's name: people film their island);
//  - your own links (Settings → Apps → Your links, links-main.cjs) as small squares on Home, next to Claude and Music.
(function rest() {
  const api = window.twocode;
  // (while you try things in Settings the island already shows your draft)
  const view = () => window.__twocodeViewPrefs?.() || window.__twocodePrefs?.() || {};
  const ITEMS = ['time', 'battery', 'cpu', 'ram', 'wifi', 'bluetooth'];
  const SIGN = item => item === 'wifi' || item === 'bluetooth'; // drawn by net-ui.js
  const pick = key => (ITEMS.includes(view()[key]) ? view()[key] : null);
  // an earlier beta had one choice (restFace): that one in the middle, without the eyes
  // an example (texture-ui.js) may show RAM and CPU here for a moment, whatever you picked
  let example = null;
  const showing = () => example && performance.now() < example.until;
  const left = () => showing() ? example.left : pick('restLeft'), right = () => showing() ? example.right : pick('restRight');
  const eyes = () => view().restEyes !== false || (!left() && !right());
  const FONT = '600 13px Inter, "Segoe UI", sans-serif', PAD = 14, EYES_HALF = 19, GAP = 12, REST = 116;

  // ---------- the resting island ----------
  let stats = null, asking = false, battery = null;
  setInterval(async () => { // (also for the Texture pack's Fire & ice, texture-ui.js)
    if (!([left(), right()].some(k => k === 'cpu' || k === 'ram') || window.__twocodeTexture?.wantsStats()) || asking || !api?.systemStats) return;
    asking = true; try { stats = await api.systemStats(); } catch {} finally { asking = false; }
  }, 2000);
  const values = () => showing() && example.stats ? example.stats : stats;
  window.__twocodeSystemStats = () => stats;
  navigator.getBattery?.().then(b => { battery = b; }).catch(() => {});
  const text = item => item === 'time' ? (window.__twocodeTime?.(new Date(), true) || new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }))
    : item === 'battery' ? `${battery ? Math.round(battery.level * 100) : '–'}%`
    : item === 'cpu' ? `CPU ${values() ? values().cpu : '–'}%` : `RAM ${values() ? values().ram : '–'}%`;
  const GLYPH = 17, glyphGap = 5;
  function measure(item) {
    if (!item) return 0;
    if (SIGN(item)) return window.__twocodeNet?.width(item === 'wifi' ? 'wifi' : 'bt') || 14;
    ctx.save(); ctx.font = FONT; const w = ctx.measureText(text(item)).width; ctx.restore();
    return w + (item === 'battery' ? GLYPH + 2 + glyphGap : 0);
  }
  // a small battery, filled as far as it is charged: green while charging, red when nearly empty
  function glyph(x, cy) {
    const level = battery ? Math.max(0, Math.min(1, battery.level)) : 1, h = 8, y = cy - h / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, GLYPH - 1, h - 1, 2.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x + GLYPH + 0.5, cy - 1.5, 1.6, 3);
    ctx.fillStyle = battery?.charging ? '#34c759' : level <= 0.2 ? '#ff453a' : '#ffffff';
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(1.5, (GLYPH - 4) * level), h - 4, 1.2); ctx.fill();
    ctx.restore();
  }
  function item(kind, x, cy, align) { // align: where x is (left edge, right edge or the middle)
    const w = measure(kind), x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    let tx = x0;
    if (SIGN(kind)) { window.__twocodeNet?.glyph(kind === 'wifi' ? 'wifi' : 'bt', x0, cy); return; }
    if (kind === 'battery') { glyph(x0, cy); tx += GLYPH + 2 + glyphGap; }
    ctx.save(); ctx.font = FONT; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text(kind), tx, cy + 0.5); ctx.restore();
  }
  // how wide the resting island is for what it shows. Both sides: Robo's eyes in the middle, both sides as wide as the
  // widest. One side: just that and the eyes, side by side, the pair in the middle (a user: with only the time on the
  // left, the eyes stayed in the middle and the right half was empty, "it is not centered").
  function width() {
    const L = left(), R = right();
    if (!L && !R) return REST;
    if (eyes() && L && R) return Math.max(REST, Math.ceil(2 * (PAD + Math.max(measure(L), measure(R)) + GAP + EYES_HALF)));
    if (eyes()) return Math.max(REST, Math.ceil(2 * PAD + measure(L || R) + GAP + 2 * EYES_HALF));
    if (L && R) return Math.ceil(measure(L) + measure(R) + 2 * PAD + 24);
    return Math.max(96, Math.ceil(measure(L || R) + 2 * PAD + 10));
  }
  window.__twocodeRestFace = {
    on: () => Boolean(left() || right()),
    eyes,                                   // true: Robo's own eyes are drawn too (ai-monitor-ui.js drawSmall)
    sides: () => ({ left: left(), right: right(), values: values() }), // texture-ui.js: every side its own heat
    demo(cfg) { example = cfg ? { left: cfg.left, right: cfg.right, stats: cfg.stats, until: performance.now() + (cfg.ms || 8000) } : null; },
    eyesX() { // where the eyes go: the middle, or next to the one thing that is shown (it is on the other side)
      const L = left(), R = right(), x0 = islandBounds.x, x1 = islandBounds.x + islandBounds.width;
      if (!(L || R) || (L && R)) return x0 + islandBounds.width / 2;
      return L ? x1 - PAD - EYES_HALF : x0 + PAD + EYES_HALF;
    },
    size() { // every frame while resting: the island grows or shrinks to fit (a smooth change, like the other sizes)
      const w = width();
      if (Math.abs(UI.REST_W - w) >= 0.5) UI.REST_W = w;
      // (also after a fold that was still on its way to the old width)
      if (mode === 'rest' && !transition && Math.abs(visual.width - w) > 1) setMode('rest', false);
    },
    draw() {
      const L = left(), R = right(), cy = visual.height / 2, x0 = islandBounds.x, x1 = islandBounds.x + islandBounds.width;
      if (eyes() || (L && R)) { if (L) item(L, x0 + PAD, cy, 'left'); if (R) item(R, x1 - PAD, cy, 'right'); }
      else item(L || R, innerWidth / 2, cy, 'middle');
      if (!eyes()) hit.ghost = { x: innerWidth / 2 - 30, y: 0, width: 60, height: visual.height }; // Robo can still be grabbed there
    },
  };

  // ---------- your links on Home ----------
  let links = [];
  api?.linksGet?.().then(v => { links = Array.isArray(v) ? v : []; }).catch(() => {});
  api?.onLinks?.(v => { links = Array.isArray(v) ? v : []; });
  const tint = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${h % 360} 62% 52%)`; };
  window.__twocodeLinks = () => links;
  /** The block of small squares at x, y: w wide (a column of 2 when narrow, else 2 by 2), s high. */
  window.__twocodeLinksBlock = (x, y, w, s) => {
    const cols = w < s * 0.75 ? 1 : 2, rows = 2, gap = 8, cw = (w - gap * (cols - 1)) / cols, ch = (s - gap) / rows;
    links.slice(0, cols * rows).forEach((l, i) => {
      const bx = x + (i % cols) * (cw + gap), by = y + Math.floor(i / cols) * (ch + gap), b = { x: bx, y: by, width: cw, height: ch };
      const over = inside(pointer.x, pointer.y, b), colour = tint(l.url);
      ctx.save(); ctx.beginPath(); ctx.roundRect(bx, by, cw, ch, 14); ctx.fillStyle = over ? '#2c2c2e' : '#1c1c1e'; ctx.fill(); ctx.restore();
      const r = Math.min(15, ch * 0.24), ix = bx + cw / 2, iy = by + ch * 0.42;
      ctx.save(); ctx.beginPath(); ctx.arc(ix, iy, r, 0, Math.PI * 2); ctx.fillStyle = colour; ctx.fill();
      ctx.font = `700 ${Math.round(r * 1.05)}px Inter, "Segoe UI", sans-serif`; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText((l.name[0] || '?').toUpperCase(), ix, iy + 1); ctx.restore();
      ctx.save(); ctx.font = '600 11px Inter, "Segoe UI", sans-serif'; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
      let t = l.name; while (t.length > 1 && ctx.measureText(t).width > cw - 10) t = t.slice(0, -2) + '…';
      ctx.fillText(t, ix, by + ch - 10); ctx.restore();
      hit['link_' + i] = b;
    });
  };
  canvas.addEventListener('click', e => { // a link square: open it in your browser
    if (currentView !== 'home' || mode !== 'expanded') return;
    const i = links.findIndex((_, k) => inside(e.clientX, e.clientY, hit['link_' + k]));
    if (i < 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    window.__twocodeChime?.('pop'); api?.linksOpen?.(links[i].url);
  }, true);
})();
