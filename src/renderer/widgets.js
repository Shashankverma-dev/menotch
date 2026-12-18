(() => {
  const params = new URLSearchParams(window.location.search || '');
  const KIND = params.get('kind') || 'clock';
  const cards = {
    clock: document.getElementById('dwClockCard'),
    weather: document.getElementById('dwWeatherCard'),
    calendar: document.getElementById('dwCalendarCard')
  };
  const activeCard = cards[KIND] || cards.clock;
  if (activeCard) activeCard.classList.remove('hidden');

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function applyTone(toneData) {
    if (!toneData || !toneData.tone) return;
    document.body.dataset.backdropTone = toneData.tone === 'light' || toneData.tone === 'busy' ? toneData.tone : 'dark';
  }

  // Clock Widget
  let clockTimer = null;
  function buildClockTicks() {
    const g = document.getElementById('dwDialTicks');
    if (!g || g.childElementCount > 0) return;
    for (let i = 0; i < 12; i++) {
      const ang = (i * 30) * Math.PI / 180;
      const major = (i % 3 === 0);
      const r1 = major ? 37 : 39;
      const r2 = 43;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', (50 + r1 * Math.sin(ang)).toFixed(1));
      line.setAttribute('y1', (50 - r1 * Math.cos(ang)).toFixed(1));
      line.setAttribute('x2', (50 + r2 * Math.sin(ang)).toFixed(1));
      line.setAttribute('y2', (50 - r2 * Math.cos(ang)).toFixed(1));
      line.setAttribute('class', major ? 'dw-tick is-major' : 'dw-tick');
      g.appendChild(line);
    }
  }

  function tickClock() {
    if (KIND !== 'clock') return;
    const now = new Date();
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    document.getElementById('dwClockDay').textContent = days[now.getDay()];
    document.getElementById('dwClockNum').textContent = String(now.getDate());
    document.getElementById('dwClockMonth').textContent = months[now.getMonth()];

    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    const setHand = (id, deg) => {
      const el = document.getElementById(id);
      if (el) el.setAttribute('transform', `rotate(${deg.toFixed(1)} 50 50)`);
    };
    setHand('dwHandHour', hr * 30);
    setHand('dwHandMin', min * 6);
    setHand('dwHandSec', sec * 6);

    if (clockTimer) clearTimeout(clockTimer);
    clockTimer = setTimeout(tickClock, Math.max(250, 1000 - now.getMilliseconds() + 20));
  }

  // Weather Widget
  function getWeatherSvg(condText = '') {
    const low = String(condText || '').toLowerCase();
    if (low.includes('rain') || low.includes('drizzle') || low.includes('shower')) {
      return '<svg width="36" height="36" viewBox="0 0 24 24" fill="none"><path d="M17.5 15H8a4.5 4.5 0 1 1 1.4-8.8A5.5 5.5 0 0 1 20 8.5 3.5 3.5 0 0 1 17.5 15Z" fill="#cbd5e1"/><line x1="9" y1="18" x2="8" y2="21" stroke="#60a5fa" stroke-width="2" stroke-linecap="round"/><line x1="13" y1="18" x2="12" y2="21" stroke="#60a5fa" stroke-width="2" stroke-linecap="round"/><line x1="17" y1="18" x2="16" y2="21" stroke="#60a5fa" stroke-width="2" stroke-linecap="round"/></svg>';
    }
    if (low.includes('cloud') || low.includes('overcast')) {
      return '<svg width="36" height="36" viewBox="0 0 24 24" fill="none"><circle cx="9.5" cy="9" r="4" fill="#fbbf24"/><path d="M17 18H8.5a4.5 4.5 0 0 1-.4-9 5.5 5.5 0 0 1 10.6 1.5A3.5 3.5 0 0 1 17 18Z" fill="#f1f5f9"/></svg>';
    }
    return '<svg width="36" height="36" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="5.5" fill="#fbbf24"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" stroke="#fcd34d" stroke-width="1.8" stroke-linecap="round"/></svg>';
  }

  function renderWeather(w) {
    if (KIND !== 'weather') return;
    const locEl = document.getElementById('dwWeatherLocText');
    const tempEl = document.getElementById('dwWeatherTemp');
    const condEl = document.getElementById('dwWeatherCond');
    const hlEl = document.getElementById('dwWeatherHL');
    const icoEl = document.getElementById('dwWeatherIcon');

    if (!w || w.ok === false || (w.tempC == null && w.temp == null)) {
      if (locEl) locEl.textContent = 'Weather Unavailable';
      if (tempEl) tempEl.textContent = '--°';
      if (condEl) condEl.textContent = w?.status === 'offline' ? 'Offline' : 'Unavailable';
      if (hlEl) hlEl.textContent = '';
      if (icoEl) icoEl.innerHTML = getWeatherSvg('cloud');
      return;
    }
    const cityLabel = w.displayName || w.location || w.city || 'Local Weather';
    const temp = Math.round(Number(w.tempC ?? w.temp));
    const hi = Number.isFinite(Number(w.highC ?? w.maxC ?? w.high)) ? Math.round(Number(w.highC ?? w.maxC ?? w.high)) : null;
    const lo = Number.isFinite(Number(w.lowC ?? w.minC ?? w.low)) ? Math.round(Number(w.lowC ?? w.minC ?? w.low)) : null;
    const cond = w.conditionText || w.condition || w.desc || 'Clear';
    if (locEl) locEl.textContent = cityLabel;
    if (tempEl) tempEl.textContent = `${temp}°`;
    if (condEl) condEl.textContent = cond;
    if (hlEl) hlEl.textContent = (hi !== null && lo !== null) ? `H: ${hi}°  L: ${lo}°` : '';
    if (icoEl) icoEl.innerHTML = getWeatherSvg(cond);
  }

  // Calendar Widget
  const DOT_COLORS = ['#3b82f6', '#f59e0b', '#22c55e', '#ec4899'];
  function renderEvents(events = []) {
    if (KIND !== 'calendar') return;
    const listEl = document.getElementById('dwCalList');
    if (!listEl) return;
    if (!Array.isArray(events) || events.length === 0) {
      listEl.innerHTML = '<div class="dw-cal-empty">No upcoming events. Click + to add one.</div>';
      return;
    }
    listEl.innerHTML = '';
    events.slice(0, 6).forEach((ev, idx) => {
      const row = document.createElement('div');
      row.className = 'dw-cal-item';
      const dotColor = DOT_COLORS[idx % DOT_COLORS.length];
      row.innerHTML = `
        <span class="dw-cal-dot" style="background:${dotColor};"></span>
        <div class="dw-cal-meta">
          <div class="dw-cal-ev-title">${esc(ev.title)}</div>
          <div class="dw-cal-ev-time">${esc(ev.time || '')}${ev.relative ? ' · ' + esc(ev.relative) : ''}</div>
        </div>
        <button type="button" class="dw-cal-del" title="Remove event">×</button>
      `;
      row.querySelector('.dw-cal-del')?.addEventListener('click', (e) => {
        e.stopPropagation();
        window.meWidget?.deleteEvent?.(ev.id).then(renderEvents).catch(() => {});
      });
      listEl.appendChild(row);
    });
  }

  if (KIND === 'calendar') {
    const form = document.getElementById('dwCalForm');
    const titleInp = document.getElementById('dwCalInputTitle');
    const timeInp = document.getElementById('dwCalInputTime');
    const openForm = (show) => {
      form?.classList.toggle('hidden', !show);
      window.meWidget?.setFocusable?.(Boolean(show));
      if (show) titleInp?.focus();
    };
    document.getElementById('dwCalAddBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openForm(form?.classList.contains('hidden'));
    });
    document.getElementById('dwCalCancelBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openForm(false);
    });
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = (titleInp?.value || '').trim();
      const time = timeInp?.value || '';
      if (!title) return;
      const todayIso = new Date().toISOString().split('T')[0];
      window.meWidget?.addEvent?.({ title, date: todayIso, time }).then((next) => {
        if (titleInp) titleInp.value = '';
        openForm(false);
        renderEvents(next);
      }).catch(() => {});
    });
  }

  // Smooth Drag-to-Reposition (bounded by WidgetManager on main process)
  let dragging = false;
  let dragStartScreenX = 0;
  let dragStartScreenY = 0;
  let dragWinOffsetX = 0;
  let dragWinOffsetY = 0;
  activeCard?.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest('button, input, form')) return;
    dragging = true;
    activeCard.classList.add('is-dragging');
    dragStartScreenX = e.screenX;
    dragStartScreenY = e.screenY;
    dragWinOffsetX = e.clientX;
    dragWinOffsetY = e.clientY;
  });
  const stopDrag = () => {
    if (!dragging) return;
    dragging = false;
    activeCard?.classList.remove('is-dragging');
    window.meWidget?.dragEnd?.(KIND);
  };
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    if (e.buttons === 0) { stopDrag(); return; }
    if (Math.abs(e.screenX - dragStartScreenX) + Math.abs(e.screenY - dragStartScreenY) < 3) return;
    window.meWidget?.dragMove?.(KIND, e.screenX - dragWinOffsetX, e.screenY - dragWinOffsetY);
  });
  window.addEventListener('mouseup', stopDrag);
  window.addEventListener('blur', stopDrag);
  window.addEventListener('pointercancel', stopDrag);

  // Widget Context Menu
  const ctxMenu = document.getElementById('dwCtxMenu');
  activeCard?.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!ctxMenu) return;
    ctxMenu.style.left = `${Math.min(window.innerWidth - 154, Math.max(6, e.clientX))}px`;
    ctxMenu.style.top = `${Math.min(window.innerHeight - 108, Math.max(6, e.clientY))}px`;
    ctxMenu.classList.remove('hidden');
  });
  window.addEventListener('click', () => ctxMenu?.classList.add('hidden'));
  document.getElementById('dwCtxHide')?.addEventListener('click', () => window.meWidget?.hideSelf?.(KIND));
  document.getElementById('dwCtxReset')?.addEventListener('click', () => window.meWidget?.resetPositions?.());
  document.getElementById('dwCtxSettings')?.addEventListener('click', () => window.meWidget?.openSettings?.());

  if (KIND === 'clock') {
    buildClockTicks();
    tickClock();
  }
  window.meWidget?.onToneUpdated?.(applyTone);
  window.meWidget?.onWeatherUpdated?.(renderWeather);
  window.meWidget?.onCalendarUpdated?.(renderEvents);
  window.meWidget?.getInit?.(KIND).then((init) => {
    if (!init) return;
    if (init.tone) applyTone(init.tone);
    if (KIND === 'weather') renderWeather(init.weather);
    if (KIND === 'calendar') renderEvents(init.events);
  }).catch(() => {});
})();
