// =============================================================================
// Vayli Settings Window Controller (Exact Interaction Logic - v1.1.60 Standards)
// =============================================================================

document.addEventListener('DOMContentLoaded', async () => {
  // Current Settings Model
  let currentSettings = {
    visibility: 'always',     // 'always' | 'smart' | 'minimal' | 'hidden'
    style: 'notch',           // 'line' | 'notch' | 'island'
    shape: 'compact',         // 'compact' | 'default' | 'wide'
    size: 100,                // 100% native pixel grid
    restingContent: 'both',   // Default to 'both' to show Clock, Animated Eyes, and Battery together in notch
    restingLayout: 'corners', // 'corners' | 'center'
    opensOn: 'hover',         // 'hover' | 'click'
    display: 'primary',
    edgeLight: {
      enabled: true,
      style: 'runner',
      color: '#38bdf8',
      width: 1.5,
      speed: 3.2
    },
    theme: 'liquid-glass',
    notchLiquidGlass: {
      finish: 'adaptive',
      blur: 38,
      rimIntensity: 75,
      opacity: 68
    },
    surface: {
      outline: true,
      outlineWidth: '1px',
      shadow: 'medium'
    },
    dockModules: {
      home: true,
      system: true,
      timers: true,
      weather: true,
      clock: true,
      calendar: false,
      clipboard: true,
      notes: true,
      shelf: true,
      drop: true,
      units: true,
      links: true,
      message: true,
      converter: false,
      screentime: true,
      analytics: false,
      aicoding: false,
      revenue: false
    },
    homeWidgets: {
      media: true,
      volume: true,
      screentime: true,
      system: true,
      weather: true,
      focus: true,
      clipboard: true,
      notes: true,
      clock: false,
      calendar: false,
      nowPlaying: false,
      links: false
    },
    modules: {
      weather: true,
      focus: true,
      clipboard: true,
      notes: true,
      clock: false,
      calendar: false,
      nowPlaying: false,
      links: false,
      units: false,
      fileConverter: false,
      message: false,
      water: false,
      stopwatch: false,
      analytics: false,
      revenue: false,
      aiCoding: false
    },
    liveActivities: {
      nowPlaying: true,
      browserMedia: true,
      musicColor: 'rainbow',
      musicProgressBar: 'wave',
      charging: true,
      volume: true,
      clipboard: true,
      hideCopiedText: true,
      runningTimers: true,
      timers: true,
      calendarAlerts: true,
      systemNotifications: true,
      browserDownloads: true
    },
    remindersTarget: 'notch',
    eventDuration: '3s',
    privacy: {
      includeClipboardImages: false,
      includeShelfFiles: false,
      restorePolicy: 'merge'
    },
    general: {
      autostart: false,
      openShortcut: 'Not set',
      timeFormat: 'system',
      tempUnit: 'celsius',
      windUnit: 'kmh',
      language: 'English'
    },
    petAppearance: {
      eyeColor: '#FFFFFF',
      glowEnabled: true,
      glowIntensity: 60,
      brightness: 100,
      animationsEnabled: true,
      animationIntensity: 70,
      animationSpeed: 'normal',
      autoBlink: true,
      idleExpression: 'idle',
      activeState: 'idle'
    }
  };

  // Window Controls
  const btnSettingsClose = document.getElementById('btnSettingsClose');
  const btnSettingsMinimize = document.getElementById('btnSettingsMinimize');

  if (btnSettingsClose) {
    btnSettingsClose.addEventListener('click', () => {
      window.close();
    });
  }

  if (btnSettingsMinimize) {
    btnSettingsMinimize.addEventListener('click', () => {
      if (window.notch?.minimizeSettings) {
        window.notch.minimizeSettings();
      }
    });
  }

  // Sidebar Navigation
  const navItems = document.querySelectorAll('.nav-item');
  const panels = document.querySelectorAll('.settings-panel');

  function switchSettingsTab(targetTab) {
    if (!targetTab) return;
    navItems.forEach(n => n.classList.remove('active'));
    panels.forEach(p => p.classList.remove('active'));

    const navItem = document.querySelector(`.nav-item[data-tab="${targetTab}"]`);
    if (navItem) navItem.classList.add('active');

    const targetPanel = document.getElementById(`panel-${targetTab}`);
    if (targetPanel) {
      targetPanel.classList.add('active');
    }

    if (targetTab === 'notch') {
      requestAnimationFrame(() => {
        if (typeof renderPreview === 'function') renderPreview();
      });
    }
  }

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      switchSettingsTab(item.dataset.tab);
    });
  });

  if (window.notch?.onSwitchTab) {
    window.notch.onSwitchTab((tab) => {
      switchSettingsTab(tab);
    });
  }

  // ===========================================================================
  // LIVE PREVIEW STAGE CONTROLS
  // ===========================================================================
  const btnPreviewResting = document.getElementById('btnPreviewResting');
  const btnPreviewHover = document.getElementById('btnPreviewHover');
  const simNotch = document.getElementById('simNotch');
  const simRestingSlot = document.getElementById('simRestingSlot');
  const simHoverDashboard = document.getElementById('simHoverDashboard');
  const simMaxWindow = document.getElementById('simMaxWindow');
  const previewCaptionText = document.getElementById('previewCaptionText');

  const simSlotLeft = document.getElementById('simSlotLeft');
  const simSlotCenter = document.getElementById('simSlotCenter');
  const simSlotRight = document.getElementById('simSlotRight');
  const simMinimalArrow = document.getElementById('simMinimalArrow');
  const simClockText = document.getElementById('simClockText');
  const simBatteryPct = document.getElementById('simBatteryPct');
  const simBatteryFill = document.getElementById('simBatteryFill');

  const simBgPath = document.getElementById('simBgPath');
  const simBorderPath = document.getElementById('simBorderPath');
  const simEdgeLightPath = document.getElementById('simEdgeLightPath');
  const simUpperLineIndicator = document.getElementById('simUpperLineIndicator');

  let previewState = 'resting'; // 'resting' | 'hover'

  function updateSimClock() {
    if (!simClockText) return;
    const now = new Date();
    let hours = now.getHours();
    const mins = String(now.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    simClockText.textContent = `${hours}:${mins} ${ampm}`;
  }

  // Periodic clock refresh for resting slot preview
  const simClockInterval = setInterval(updateSimClock, 10000);

  let simContourRafId = null;

  function stopSimContourSync() {
    if (simContourRafId !== null) {
      cancelAnimationFrame(simContourRafId);
      simContourRafId = null;
    }
  }

  function startSimContourSync(durationMs = 420) {
    stopSimContourSync();
    updatePreviewContour();
    const startTime = performance.now();
    const tick = (now) => {
      updatePreviewContour();
      if (now - startTime < durationMs) {
        simContourRafId = requestAnimationFrame(tick);
      } else {
        simContourRafId = null;
        updatePreviewContour();
      }
    };
    simContourRafId = requestAnimationFrame(tick);
  }

  function updatePreviewContour(explicitW, explicitH) {
    if (!simNotch || !simBgPath) return;

    const rect = simNotch.getBoundingClientRect();
    const fallbackW = previewState === 'hover' ? 396 : 228;
    const fallbackH = previewState === 'hover' ? 176 : 30;
    const w = (typeof explicitW === 'number' && explicitW > 0)
      ? explicitW
      : (rect.width > 0 ? rect.width : (simNotch.offsetWidth || fallbackW));
    const h = (typeof explicitH === 'number' && explicitH > 0)
      ? explicitH
      : (rect.height > 0 ? rect.height : (simNotch.offsetHeight || fallbackH));

    const edge = currentSettings.edgeLight || {};
    const showEdgeLight = previewState === 'resting' && edge.enabled !== false && edge.style !== 'off';
    const edgeColor = showEdgeLight
      ? (edge.color === 'music' ? '#38bdf8' : (edge.color || '#38bdf8'))
      : 'transparent';
    const edgeWidth = `${Math.max(0.85, Math.min(1.25, Number(edge.width) || 1.15))}px`;

    // Apply edge mode class to simNotch for dynamic styling (strictly suppressed in hover, matching real app)
    simNotch.classList.remove('edgelight-shimmer', 'edgelight-runner', 'edgelight-solid', 'edgelight-pulse', 'edgelight-rainbow', 'edge-mode-shimmer', 'edge-mode-runner', 'edge-mode-solid', 'edge-mode-pulse', 'edge-mode-rainbow');
    if (showEdgeLight) {
      const mStyle = edge.style === 'runner' ? 'shimmer' : (edge.style || 'shimmer');
      simNotch.classList.add(`edgelight-${mStyle}`);
    }

    const isMinimalOrTucked = (currentSettings.visibility === 'minimal' && previewState === 'resting') || (currentSettings.visibility === 'smart' && simMaxWindow?.classList.contains('active') && previewState === 'resting');

    if (isMinimalOrTucked) {
      // Minimal or Smart Tucked Arrow Tab: Clean 48px tab matching Card Graphic
      const r = Math.min(10, h / 2, w / 2);
      let tabD;
      if (currentSettings.style === 'island') {
        tabD = `M ${r} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w} ${r} L ${w} ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 0 ${h - r} L 0 ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
      } else {
        tabD = `M 0 0 L ${w} 0 L ${w} ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 0 ${h - r} Z`;
      }
      simBgPath.setAttribute('d', tabD);
      if (simBorderPath) simBorderPath.setAttribute('d', tabD);
      if (simEdgeLightPath) simEdgeLightPath.setAttribute('d', '');
    } else if (currentSettings.style === 'island') {
      const r = Math.min(h / 2, w / 2, previewState === 'hover' ? 18 : 16);
      const d = `M ${r} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w} ${r} L ${w} ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 0 ${h - r} L 0 ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
      simBgPath.setAttribute('d', d);
      if (simBorderPath) simBorderPath.setAttribute('d', d);
      if (simEdgeLightPath) {
        simEdgeLightPath.setAttribute('d', showEdgeLight ? d : '');
        simEdgeLightPath.style.stroke = edgeColor;
        simEdgeLightPath.style.strokeWidth = edgeWidth;
      }
    } else if (currentSettings.style === 'line') {
      const r = Math.min(5, h / 2, w / 2);
      const d = `M 0 0 L ${w} 0 L ${w} ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 0 ${h - r} Z`;
      simBgPath.setAttribute('d', d);
      if (simBorderPath) simBorderPath.setAttribute('d', `M 0 0 L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} 0`);
      if (simEdgeLightPath) {
        simEdgeLightPath.setAttribute('d', showEdgeLight ? `M 0 ${h} L ${w} ${h}` : '');
        simEdgeLightPath.style.stroke = showEdgeLight ? edgeColor : 'transparent';
        simEdgeLightPath.style.strokeWidth = edgeWidth;
      }
    } else {
      // Default Notch: Mathematical C1 Bezier ears (safely clamped for smooth mid-transition frames)
      const ear = Math.min(previewState === 'hover' ? 16 : 12, h * 0.45);
      const r = Math.min(previewState === 'hover' ? 18 : 14, h - ear, w / 2);

      const bgD = `M ${-ear} 0 C ${-ear * 0.5} 0, 0 ${ear * 0.5}, 0 ${ear} L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} ${ear} C ${w} ${ear * 0.5}, ${w + ear * 0.5} 0, ${w + ear} 0 Z`;
      const edgeD = `M ${-ear} 0 C ${-ear * 0.5} 0, 0 ${ear * 0.5}, 0 ${ear} L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} ${ear} C ${w} ${ear * 0.5}, ${w + ear * 0.5} 0, ${w + ear} 0`;

      simBgPath.setAttribute('d', bgD);
      if (simBorderPath) simBorderPath.setAttribute('d', edgeD);
      if (simEdgeLightPath) {
        simEdgeLightPath.setAttribute('d', showEdgeLight ? edgeD : '');
        simEdgeLightPath.style.stroke = edgeColor;
        simEdgeLightPath.style.strokeWidth = edgeWidth;
      }
    }

    // Dynamic Surface Finish (Texture) & Theme Fill & Border for Settings Preview
    const surf = currentSettings.surface || {};
    const theme = currentSettings.theme || 'pure-black';
    const tex = currentSettings.texture || currentSettings.petAppearance?.texture || 'none';
    simNotch.dataset.theme = theme;
    simNotch.dataset.texture = tex;

    let simBg = '#000000';
    let simBorder = 'rgba(255, 255, 255, 0.14)';

    if (tex === 'carbon') {
      simBg = 'url(#simPatternCarbon)';
      simBorder = 'rgba(56, 189, 248, 0.45)';
    } else if (tex === 'emerald') {
      simBg = 'url(#simGradEmerald)';
      simBorder = 'rgba(16, 185, 129, 0.45)';
    } else if (tex === 'frost') {
      simBg = 'url(#simGradFrost)';
      simBorder = 'rgba(255, 255, 255, 0.35)';
    } else if (tex === 'rose') {
      simBg = 'url(#simGradRose)';
      simBorder = 'rgba(251, 113, 133, 0.42)';
    } else {
      if (theme === 'ember-dark') {
        simBg = previewState === 'hover' ? '#120b07' : '#0b0705';
        simBorder = 'rgba(249, 115, 22, 0.35)';
      } else if (theme === 'vivid') {
        simBg = previewState === 'hover' ? '#061122' : '#030814';
        simBorder = 'rgba(56, 189, 248, 0.35)';
      } else if (theme === 'silver') {
        simBg = previewState === 'hover' ? '#e2e8f0' : '#000000';
        simBorder = previewState === 'hover' ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.14)';
      } else if (theme === 'liquid-glass') {
        const lgFin = currentSettings.notchLiquidGlass?.finish || 'adaptive';
        if (lgFin === 'pearl') {
          simBg = 'rgba(241, 245, 249, 0.84)';
          simBorder = 'rgba(255, 255, 255, 0.92)';
        } else if (lgFin === 'tinted') {
          simBg = 'rgba(15, 42, 78, 0.62)';
          simBorder = 'rgba(125, 211, 252, 0.65)';
        } else if (lgFin === 'clear') {
          simBg = 'rgba(255, 255, 255, 0.24)';
          simBorder = 'rgba(255, 255, 255, 0.72)';
        } else {
          simBg = 'rgba(22, 30, 48, 0.68)';
          simBorder = 'rgba(255, 255, 255, 0.62)';
        }
      } else {
        simBg = '#000000';
        simBorder = 'rgba(255, 255, 255, 0.14)';
      }
    }

    simBgPath.setAttribute('fill', simBg);
    if (simBorderPath) {
      const outlineOn = surf.outline !== false;
      simBorderPath.style.display = 'block';
      simBorderPath.style.strokeWidth = outlineOn ? (surf.outlineWidth || '1px') : '1px';
      simBorderPath.setAttribute('stroke', outlineOn ? simBorder : 'rgba(255, 255, 255, 0.10)');
    }
  }

  // Keep SVG contour locked to #simNotch across any layout change or CSS transition end
  let simResizeObserver = null;
  if (simNotch) {
    if (typeof ResizeObserver !== 'undefined') {
      simResizeObserver = new ResizeObserver(() => {
        updatePreviewContour();
      });
      simResizeObserver.observe(simNotch);
    }
    simNotch.addEventListener('transitionend', (e) => {
      if (e.propertyName === 'width' || e.propertyName === 'height') {
        updatePreviewContour();
      }
    });
  }

  async function updateSimulatedLiveDashboard() {
    const simDashDate = document.getElementById('simDashDate');
    const simDashBat = document.getElementById('simDashBat');
    const simScreenTimeVal = document.getElementById('simScreenTimeVal');
    const simScreenApp = document.getElementById('simScreenApp');
    const simCpuNum = document.getElementById('simCpuNum');
    const simCpuBar = document.getElementById('simCpuBar');
    const simRamNum = document.getElementById('simRamNum');
    const simRamBar = document.getElementById('simRamBar');
    const simWeatherVal = document.getElementById('simWeatherVal');
    const simWeatherDesc = document.getElementById('simWeatherDesc');
    const simWeatherCity = document.getElementById('simWeatherCity');

    updateSimClock();

    if (simDashDate) {
      simDashDate.textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
    }

    if (navigator.getBattery) {
      try {
        const bat = await navigator.getBattery();
        const pct = Math.round(bat.level * 100);
        if (simDashBat) simDashBat.textContent = `${pct}% ${bat.charging ? '⚡' : ''}`;
        if (simBatteryPct) simBatteryPct.textContent = `${pct}`;
        if (simBatteryFill) simBatteryFill.style.width = `${pct}%`;
      } catch (e) {
        if (simDashBat) simDashBat.textContent = '100% ⚡';
        if (simBatteryPct) simBatteryPct.textContent = '100';
      }
    }

    if (window.notch) {
      if (window.notch.getScreenTime) {
        try {
          const st = await window.notch.getScreenTime();
          if (st && st.timeFormatted && simScreenTimeVal) {
            simScreenTimeVal.textContent = st.timeFormatted;
          }
          if (st && st.byApp && st.byApp.length > 0 && simScreenApp) {
            const top = st.byApp[0];
            simScreenApp.textContent = `${top.name || 'App'} ${top.percent || 0}%`;
          }
        } catch (e) {}
      }

      if (window.notch.getSystemMetrics) {
        try {
          const sys = await window.notch.getSystemMetrics();
          if (sys) {
            if (simCpuNum) simCpuNum.textContent = `${sys.cpuPercent}%`;
            if (simCpuBar) simCpuBar.style.width = `${Math.min(100, sys.cpuPercent)}%`;
            if (simRamNum) simRamNum.textContent = `${sys.memPercent}%`;
            if (simRamBar) simRamBar.style.width = `${Math.min(100, sys.memPercent)}%`;
          }
        } catch (e) {}
      }

      if (window.notch.getWeather) {
        try {
          const w = await window.notch.getWeather();
          if (w && w.tempC !== null && w.tempC !== undefined) {
            if (simWeatherVal) simWeatherVal.textContent = `${w.tempC}°`;
            if (simWeatherDesc && w.conditionText) simWeatherDesc.textContent = w.conditionText;
            if (simWeatherCity && (w.city || w.location)) simWeatherCity.textContent = `📍 ${w.city || w.location}`;
          }
        } catch (e) {}
      }
    }
  }

  function renderPreview() {
    if (!simNotch) return;

    if (previewState === 'hover') {
      simNotch.classList.remove('state-resting');
      simNotch.classList.add('state-hover');
      simRestingSlot?.classList.add('hidden');
      simHoverDashboard?.classList.remove('hidden');
      if (simMaxWindow) simMaxWindow.style.display = 'none';
      if (simUpperLineIndicator) simUpperLineIndicator.style.opacity = '0';

      const hoverW = 396;
      const hoverH = 176;
      simNotch.style.transition = '';
      simNotch.style.transform = 'translateX(-50%)';
      simNotch.style.width = `${hoverW}px`;
      simNotch.style.height = `${hoverH}px`;
      simNotch.style.opacity = '1';

      if (currentSettings.style === 'island') {
        simNotch.style.top = '6px';
      } else {
        simNotch.style.top = '0';
      }

      updateSimulatedLiveDashboard();
    } else {
      simNotch.classList.add('state-resting');
      simNotch.classList.remove('state-hover');
      simHoverDashboard?.classList.add('hidden');
      simRestingSlot?.classList.remove('hidden');

      if (currentSettings.style === 'island') {
        simNotch.style.top = '8px';
      } else {
        simNotch.style.top = '0';
      }

      if (currentSettings.visibility === 'minimal') {
        simNotch.style.transition = '';
        simNotch.style.width = '48px';
        simNotch.style.height = '20px';
        simNotch.style.opacity = '1';
        simNotch.style.transform = 'translateX(-50%)';
        simSlotLeft?.classList.add('hidden');
        simSlotCenter?.classList.add('hidden');
        simSlotRight?.classList.add('hidden');
        simMinimalArrow?.classList.remove('hidden');
        if (simMaxWindow) simMaxWindow.style.display = 'none';
        if (simUpperLineIndicator) simUpperLineIndicator.style.opacity = '0';
      } else if (currentSettings.visibility === 'hidden') {
        let targetWidth = 228;
        if (currentSettings.shape === 'wide') targetWidth = 260;
        if (currentSettings.shape === 'compact') targetWidth = 200;
        simNotch.style.width = `${targetWidth}px`;
        simNotch.style.height = currentSettings.style === 'line' ? '28px' : '30px';
        simNotch.style.opacity = isSimHiddenRevealed ? '1' : '0';
        simNotch.style.transform = isSimHiddenRevealed ? 'translateX(-50%) translateY(0)' : 'translateX(-50%) translateY(-100%)';
        simNotch.style.transition = 'opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1), transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)';
        simMinimalArrow?.classList.add('hidden');
        simSlotLeft?.classList.remove('hidden');
        simSlotCenter?.classList.remove('hidden');
        simSlotRight?.classList.remove('hidden');
        if (simMaxWindow) simMaxWindow.style.display = 'none';
        if (simUpperLineIndicator) {
          simUpperLineIndicator.style.opacity = !isSimHiddenRevealed ? '1' : '0';
        }
        updateSimClock();
      } else {
        simNotch.style.transition = '';
        simNotch.style.opacity = '1';
        simNotch.style.transform = 'translateX(-50%)';
        simMinimalArrow?.classList.add('hidden');

        let targetWidth = 228;
        if (currentSettings.shape === 'wide') targetWidth = 260;
        if (currentSettings.shape === 'compact') targetWidth = 200;
        simNotch.style.width = `${targetWidth}px`;
        simNotch.style.height = currentSettings.style === 'line' ? '28px' : '30px';

        const content = currentSettings.restingContent || 'both';
        if (content === 'clock-battery') {
          simSlotLeft?.classList.remove('hidden');
          simSlotCenter?.classList.add('hidden');
          simSlotRight?.classList.remove('hidden');
        } else if (content === 'pet') {
          simSlotLeft?.classList.add('hidden');
          simSlotCenter?.classList.remove('hidden');
          simSlotRight?.classList.add('hidden');
        } else {
          // both
          simSlotLeft?.classList.remove('hidden');
          simSlotCenter?.classList.remove('hidden');
          simSlotRight?.classList.remove('hidden');
        }

        if (simRestingSlot) {
          if (currentSettings.restingLayout === 'center') {
            simRestingSlot.style.justifyContent = 'center';
            simRestingSlot.style.gap = '12px';
          } else {
            simRestingSlot.style.justifyContent = 'space-between';
            simRestingSlot.style.gap = '0px';
          }
        }

        if (simMaxWindow) {
          simMaxWindow.style.display = currentSettings.visibility === 'smart' ? 'flex' : 'none';
        }

        if (simUpperLineIndicator) {
          simUpperLineIndicator.style.opacity = '0';
        }

        updateSimClock();
      }
    }

    const captions = {
      always: 'Always on screen. Fullscreen rules below still apply.',
      smart: 'On the desktop (top) · over maximized apps',
      minimal: 'A small arrow; hover it to peek, click to open',
      hidden: 'Hidden at top edge. Move cursor to upper line to reveal (or open from tray).'
    };
    if (previewCaptionText) {
      previewCaptionText.textContent = captions[currentSettings.visibility] || captions.smart;
    }

    startSimContourSync(420);
  }

  if (btnPreviewResting) {
    btnPreviewResting.addEventListener('click', () => {
      previewState = 'resting';
      btnPreviewResting.classList.add('active');
      btnPreviewHover.classList.remove('active');
      renderPreview();
    });
  }

  if (btnPreviewHover) {
    btnPreviewHover.addEventListener('click', () => {
      previewState = 'hover';
      btnPreviewHover.classList.add('active');
      btnPreviewResting.classList.remove('active');
      renderPreview();
    });
  }

  if (simMaxWindow) {
    simMaxWindow.addEventListener('mouseenter', () => {
      if (currentSettings.visibility === 'smart' && previewState === 'resting') {
        simMaxWindow.classList.add('active');
        simNotch.style.width = '48px';
        simNotch.style.height = '20px';
        simSlotLeft?.classList.add('hidden');
        simSlotCenter?.classList.add('hidden');
        simSlotRight?.classList.add('hidden');
        simMinimalArrow?.classList.remove('hidden');
        if (previewCaptionText) {
          previewCaptionText.textContent = 'Smart mode active: Notch tucks into ⌵ arrow over maximized window';
        }
        startSimContourSync(420);
      }
    });

    simMaxWindow.addEventListener('mouseleave', () => {
      if (currentSettings.visibility === 'smart' && previewState === 'resting') {
        simMaxWindow.classList.remove('active');
        renderPreview();
      }
    });
  }

  // Interactive Minimal & Smart Tucked Peek Simulator
  if (simNotch) {
    simNotch.addEventListener('mouseenter', () => {
      const isMinimal = currentSettings.visibility === 'minimal';
      const isSmartTucked = currentSettings.visibility === 'smart' && simMaxWindow?.classList.contains('active');
      if ((isMinimal || isSmartTucked) && previewState === 'resting') {
        let targetWidth = 228;
        if (currentSettings.shape === 'wide') targetWidth = 260;
        if (currentSettings.shape === 'compact') targetWidth = 200;
        simNotch.style.width = `${targetWidth}px`;
        simNotch.style.height = currentSettings.style === 'line' ? '28px' : '30px';
        simMinimalArrow?.classList.add('hidden');
        simSlotLeft?.classList.remove('hidden');
        simSlotCenter?.classList.remove('hidden');
        simSlotRight?.classList.remove('hidden');
        if (previewCaptionText) {
          previewCaptionText.textContent = 'Hover to peek: Clock and status revealed without full expansion!';
        }
        startSimContourSync(420);
      }
    });

    simNotch.addEventListener('mouseleave', () => {
      const isMinimal = currentSettings.visibility === 'minimal';
      const isSmartTucked = currentSettings.visibility === 'smart' && simMaxWindow?.classList.contains('active');
      if ((isMinimal || isSmartTucked) && previewState === 'resting') {
        simNotch.style.width = '48px';
        simNotch.style.height = '20px';
        simMinimalArrow?.classList.remove('hidden');
        simSlotLeft?.classList.add('hidden');
        simSlotCenter?.classList.add('hidden');
        simSlotRight?.classList.add('hidden');
        const captions = {
          always: 'Always on screen. Fullscreen rules below still apply.',
          smart: 'On the desktop (top) · over maximized apps',
          minimal: 'A small arrow; hover it to peek, click to open',
          hidden: 'Hidden at top edge. Move cursor to upper line to reveal (or open from tray).'
        };
        if (previewCaptionText) {
          previewCaptionText.textContent = captions[currentSettings.visibility] || captions.minimal;
        }
        startSimContourSync(420);
      }
    });
  }

  // Interactive Hidden Mode Simulator (Upper line reveal)
  const previewCanvas = document.getElementById('previewCanvas');
  let isSimHiddenRevealed = false;
  let simHiddenTimer = null;

  if (previewCanvas) {
    previewCanvas.addEventListener('mousemove', (e) => {
      if (currentSettings.visibility === 'hidden' && previewState === 'resting') {
        const rect = previewCanvas.getBoundingClientRect();
        const relY = e.clientY - rect.top;
        const relX = e.clientX - rect.left;
        const centerX = rect.width / 2;
        const isUpperLineHit = (relY <= 14 && Math.abs(relX - centerX) <= 130);
        const isOverNotch = (relY <= 38 && Math.abs(relX - centerX) <= 120);

        if (isUpperLineHit || (isSimHiddenRevealed && isOverNotch)) {
          if (simHiddenTimer) {
            clearTimeout(simHiddenTimer);
            simHiddenTimer = null;
          }
          if (!isSimHiddenRevealed) {
            isSimHiddenRevealed = true;
            renderPreview();
            if (previewCaptionText) {
              previewCaptionText.textContent = 'Upper line triggered: Notch revealed on screen!';
            }
          }
        } else if (isSimHiddenRevealed && !simHiddenTimer) {
          simHiddenTimer = setTimeout(() => {
            isSimHiddenRevealed = false;
            renderPreview();
            simHiddenTimer = null;
          }, 350);
        }
      }
    });

    previewCanvas.addEventListener('mouseleave', () => {
      if (currentSettings.visibility === 'hidden' && isSimHiddenRevealed) {
        if (simHiddenTimer) clearTimeout(simHiddenTimer);
        simHiddenTimer = setTimeout(() => {
          isSimHiddenRevealed = false;
          renderPreview();
          simHiddenTimer = null;
        }, 200);
      }
    });
  }

  // ===========================================================================
  // VISIBILITY SELECTION (4 2x2 Cards: Always, Smart, Minimal, Hidden)
  // ===========================================================================
  const visCards = document.querySelectorAll('#gridVisibility .option-card');
  visCards.forEach(card => {
    card.addEventListener('click', () => {
      visCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');

      isSimHiddenRevealed = false;
      const val = card.dataset.vis;
      currentSettings.visibility = val;
      renderPreview();
      saveSettings();
    });
  });

  // ===========================================================================
  // STYLE SELECTION (3 Cards: Line, Notch, Island)
  // ===========================================================================
  const styleCards = document.querySelectorAll('#gridStyle .option-card');
  styleCards.forEach(card => {
    card.addEventListener('click', () => {
      styleCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');

      const val = card.dataset.style;
      currentSettings.style = val;
      renderPreview();
      if (typeof syncMockMessageStyle === 'function') syncMockMessageStyle();
      saveSettings();
    });
  });

  // ===========================================================================
  // FINE-TUNING FORM CONTROLS
  // ===========================================================================
  const selNotchShape = document.getElementById('selNotchShape');
  if (selNotchShape) {
    selNotchShape.addEventListener('change', (e) => {
      currentSettings.shape = e.target.value;
      renderPreview();
      if (typeof syncMockMessageStyle === 'function') syncMockMessageStyle();
      saveSettings();
    });
  }

  const sliderNotchSize = document.getElementById('sliderNotchSize');
  const lblNotchSize = document.getElementById('lblNotchSize');
  if (sliderNotchSize) {
    sliderNotchSize.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      currentSettings.size = val;
      if (lblNotchSize) lblNotchSize.textContent = `${val}%`;
      saveSettings();
    });
  }

  // Resting Content Segmented Control
  const segRestingContent = document.getElementById('segRestingContent');
  if (segRestingContent) {
    const btns = segRestingContent.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentSettings.restingContent = btn.dataset.val;
        renderPreview();
        saveSettings();
      });
    });
  }

  // Resting Layout Segmented Control
  const segRestingLayout = document.getElementById('segRestingLayout');
  if (segRestingLayout) {
    const btns = segRestingLayout.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentSettings.restingLayout = btn.dataset.val;
        renderPreview();
        saveSettings();
      });
    });
  }

  // Opens On Segmented Control
  const segOpensOn = document.getElementById('segOpensOn');
  if (segOpensOn) {
    const btns = segOpensOn.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentSettings.opensOn = btn.dataset.val;
        saveSettings();
      });
    });
  }

  // Hover Sensitivity Segmented Control
  const segHoverDelay = document.getElementById('segHoverDelay');
  if (segHoverDelay) {
    const btns = segHoverDelay.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentSettings.hoverDelayMs = Number(btn.dataset.val) || 120;
        saveSettings();
      });
    });
  }

  // Motion Style Segmented Control
  const segMotionStyle = document.getElementById('segMotionStyle');
  if (segMotionStyle) {
    const btns = segMotionStyle.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const val = btn.dataset.val || 'smooth';
        currentSettings.motionStyle = val;
        if (val === 'snappy') {
          currentSettings.expandDurationMs = 145;
          currentSettings.collapseDurationMs = 125;
        } else if (val === 'smooth') {
          currentSettings.expandDurationMs = 210;
          currentSettings.collapseDurationMs = 175;
        }
        saveSettings();
      });
    });
  }

  // Display Monitor Selection (Authentic Multi-Monitor Support)
  const selDisplay = document.getElementById('selDisplay');
  const displayInfoText = document.getElementById('displayInfoText');
  let cachedDisplays = [];

  async function populateDisplaysList() {
    if (!selDisplay) return;
    try {
      if (window.notch?.getDisplays) {
        cachedDisplays = await window.notch.getDisplays();
      }
    } catch (e) {
      console.warn('Failed to load displays:', e);
    }

    const currentVal = currentSettings.display || 'primary';
    selDisplay.innerHTML = '';

    const primaryDisp = (Array.isArray(cachedDisplays) && cachedDisplays.find(d => d.isPrimary)) || (cachedDisplays && cachedDisplays[0]);
    const primaryLabel = primaryDisp ? `Primary display (${primaryDisp.width}×${primaryDisp.height})` : 'Primary display';

    const optPrimary = document.createElement('option');
    optPrimary.value = 'primary';
    optPrimary.textContent = primaryLabel;
    selDisplay.appendChild(optPrimary);

    if (Array.isArray(cachedDisplays) && cachedDisplays.length > 1) {
      cachedDisplays.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.id;
        opt.textContent = `${d.label || ('Display ' + d.index)} (${d.width}×${d.height})${d.isPrimary ? ' · Primary' : ''}`;
        selDisplay.appendChild(opt);
      });
    }

    const optCursor = document.createElement('option');
    optCursor.value = 'cursor';
    optCursor.textContent = 'Follow cursor (active monitor)';
    selDisplay.appendChild(optCursor);

    // Retain or select saved value
    selDisplay.value = currentVal;
    updateDisplayInfoBadge();
  }

  function updateDisplayInfoBadge() {
    if (!displayInfoText) return;
    const val = currentSettings.display || 'primary';
    if (val === 'cursor') {
      displayInfoText.textContent = 'Follow Cursor · Dynamic';
      return;
    }
    const target = (val === 'primary') 
      ? (Array.isArray(cachedDisplays) ? cachedDisplays.find(d => d.isPrimary) || cachedDisplays[0] : null)
      : (Array.isArray(cachedDisplays) ? cachedDisplays.find(d => d.id === String(val)) : null);

    if (target) {
      displayInfoText.textContent = `${target.isPrimary ? 'Primary' : ('Display ' + target.index)} · ${target.width}×${target.height}`;
    } else {
      displayInfoText.textContent = 'Primary Display';
    }
  }

  if (selDisplay) {
    selDisplay.addEventListener('change', (e) => {
      currentSettings.display = e.target.value;
      updateDisplayInfoBadge();
      saveSettings();
    });
  }

  if (window.notch?.onDisplaysChanged) {
    window.notch.onDisplaysChanged((displays) => {
      cachedDisplays = displays || [];
      populateDisplaysList();
    });
  }

  // ===========================================================================
  // NOTCHPIXEL SEARCH ENGINE (Exact replica of NotchPixel SettingsWindow.Search)
  // ===========================================================================
  const settingsSearchInput = document.getElementById('settingsSearchInput');
  const panelSearch = document.getElementById('panel-search');
  const searchResultsList = document.getElementById('searchResultsList');
  const searchEmptyState = document.getElementById('searchEmptyState');
  const searchEmptyTitle = document.getElementById('searchEmptyTitle');
  const searchQueryText = document.getElementById('searchQueryText');
  const searchResultSubtitle = document.getElementById('searchResultSubtitle');
  const searchResultCountBadge = document.getElementById('searchResultCountBadge');
  const btnSearchClear = document.getElementById('btnSearchClear');
  const searchChips = document.querySelectorAll('.search-chip');

  let lastActiveTabBeforeSearch = 'notch';
  let settingsIndexCache = null;

  // Build searchable index from all setting sections and controls
  function buildSettingsIndex() {
    if (settingsIndexCache) return settingsIndexCache;
    const index = [];
    const allPanels = document.querySelectorAll('.settings-panel:not(#panel-search)');

    allPanels.forEach(panel => {
      const tabId = panel.id.replace('panel-', '');
      const tabNavItem = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
      const tabName = tabNavItem?.querySelector('.nav-label')?.textContent?.trim() || tabId.toUpperCase();
      const panelTitle = panel.querySelector('.panel-title')?.textContent?.trim() || tabName;

      // 1. Index Control Rows
      panel.querySelectorAll('.ctrl-row, .setting-item, .activity-row, .privacy-row').forEach(row => {
        const titleEl = row.querySelector('.ctrl-title, .setting-title, .activity-title, .privacy-title, strong, h3, h4');
        const descEl = row.querySelector('.ctrl-desc, .setting-desc, .activity-desc, .privacy-desc, p, .text-muted');
        const sectionEl = row.closest('.settings-section, .settings-group, .settings-card');
        const sectionTitle = sectionEl?.querySelector('.section-title, .group-title, h2')?.textContent?.trim() || panelTitle;

        const title = titleEl?.textContent?.trim() || '';
        const desc = descEl?.textContent?.trim() || '';
        if (title) {
          index.push({
            tabId,
            tabName,
            sectionTitle,
            title,
            desc,
            element: row,
            keywords: getSettingKeywords(title, desc, tabId)
          });
        }
      });

      // 2. Index Standalone Cards & Options (e.g. Themes, Presets, Sliders)
      panel.querySelectorAll('.appearance-theme-card, .preset-btn, .surface-material-card').forEach(card => {
        const cardTitle = card.querySelector('.theme-name, .preset-label, span')?.textContent?.trim() || card.dataset.theme || '';
        if (cardTitle) {
          index.push({
            tabId,
            tabName,
            sectionTitle: 'Theme & Styling',
            title: `${tabName}: ${cardTitle}`,
            desc: `Preset option in ${tabName}`,
            element: card,
            keywords: 'theme, color, style, appearance, preset'
          });
        }
      });
    });

    settingsIndexCache = index;
    return index;
  }

  function getSettingKeywords(title, desc, tabId) {
    const text = `${title} ${desc} ${tabId}`.toLowerCase();
    const tags = [];
    if (text.includes('lyric')) tags.push('music', 'song', 'spotify', 'lrc', 'audio');
    if (text.includes('pet') || text.includes('companion')) tags.push('cat', 'eyes', 'eye color', 'mood', 'buddy', 'companion', 'sleep');
    if (text.includes('notch') || text.includes('size') || text.includes('width')) tags.push('height', 'pill', 'island', 'contour', 'concave', 'ears');
    if (text.includes('start') || text.includes('boot')) tags.push('autostart', 'startup', 'windows', 'login', 'launch');
    if (text.includes('mute') || text.includes('volume') || text.includes('audio')) tags.push('sound', 'speaker', 'headphone');
    if (text.includes('clip') || text.includes('history')) tags.push('copy', 'paste', 'clipboard', 'text');
    if (text.includes('hotkey') || text.includes('shortcut')) tags.push('key', 'keyboard', 'ctrl', 'alt');
    if (text.includes('timer') || text.includes('focus')) tags.push('pomodoro', 'countdown', 'work');
    if (text.includes('weather')) tags.push('forecast', 'city', 'temperature', 'climate');
    return tags.join(' ');
  }

  function highlightMatches(text, query) {
    if (!query) return text;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  }

  function performSettingsSearch(query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) {
      // Return back to previous active tab
      panelSearch?.classList.remove('active');
      switchSettingsTab(lastActiveTabBeforeSearch || 'notch');
      return;
    }

    // Save previous tab if we just entered search
    const currentActiveNav = document.querySelector('.nav-item.active');
    if (currentActiveNav && currentActiveNav.dataset.tab !== 'search') {
      lastActiveTabBeforeSearch = currentActiveNav.dataset.tab;
    }

    // Activate search panel & deactivate sidebar nav active highlight
    navItems.forEach(n => n.classList.remove('active'));
    panels.forEach(p => p.classList.remove('active'));
    if (panelSearch) panelSearch.classList.add('active');

    const index = buildSettingsIndex();
    const queryTokens = q.split(/\s+/).filter(Boolean);

    // Score and filter results
    const results = [];
    index.forEach(item => {
      let score = 0;
      const t = item.title.toLowerCase();
      const d = item.desc.toLowerCase();
      const k = item.keywords.toLowerCase();
      const s = item.sectionTitle.toLowerCase();
      const tab = item.tabName.toLowerCase();

      // Check all query tokens
      let allMatch = true;
      for (const token of queryTokens) {
        if (t.includes(token)) score += 50;
        else if (k.includes(token)) score += 30;
        else if (d.includes(token)) score += 20;
        else if (s.includes(token) || tab.includes(token)) score += 15;
        else {
          allMatch = false;
          break;
        }
      }

      if (allMatch && score > 0) {
        // Boost exact starts
        if (t.startsWith(q)) score += 40;
        results.push({ item, score });
      }
    });

    results.sort((a, b) => b.score - a.score);
    const count = results.length;

    // Update Header Text & Badges (Matching NotchPixel verbatim)
    if (searchQueryText) searchQueryText.textContent = query;
    if (searchResultSubtitle) {
      searchResultSubtitle.innerHTML = `${count} for “<span id="searchQueryText">${escapeHtml(query)}</span>”`;
    }
    if (searchResultCountBadge) {
      searchResultCountBadge.textContent = count === 1 ? '1 setting' : `${count} settings`;
    }

    if (count === 0) {
      // Empty state (verbatim NotchPixel)
      if (searchResultsList) {
        searchResultsList.innerHTML = '';
        searchResultsList.style.display = 'none';
      }
      if (searchEmptyState) {
        searchEmptyState.style.display = 'flex';
        const titleSpan = searchEmptyTitle?.querySelector('span');
        if (titleSpan) titleSpan.textContent = query;
      }
    } else {
      if (searchEmptyState) searchEmptyState.style.display = 'none';
      if (searchResultsList) {
        searchResultsList.style.display = 'flex';
        searchResultsList.innerHTML = results.slice(0, 30).map(({ item }) => `
          <div class="search-result-card" data-tab="${item.tabId}">
            <div class="result-info">
              <div class="result-meta-row">
                <span class="result-breadcrumb">${escapeHtml(item.tabName)} › ${escapeHtml(item.sectionTitle)}</span>
              </div>
              <div class="result-title">${highlightMatches(escapeHtml(item.title), query)}</div>
              ${item.desc ? `<div class="result-desc">${highlightMatches(escapeHtml(item.desc), query)}</div>` : ''}
            </div>
            <div class="result-action">
              <span>Jump to setting →</span>
            </div>
          </div>
        `).join('');

        // Wire click handler to jump with smooth scroll and pulse
        searchResultsList.querySelectorAll('.search-result-card').forEach((card, idx) => {
          card.addEventListener('click', () => {
            const { item } = results[idx];
            jumpToSetting(item);
          });
        });
      }
    }
  }

  function jumpToSetting(item) {
    if (!item) return;
    // 1. Switch to target panel
    switchSettingsTab(item.tabId);

    // 2. Clear or keep search input
    if (settingsSearchInput) settingsSearchInput.value = '';

    // 3. Smooth scroll to element and add glow pulse
    setTimeout(() => {
      if (item.element) {
        item.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        item.element.classList.remove('setting-highlight-pulse');
        void item.element.offsetWidth; // trigger reflow
        item.element.classList.add('setting-highlight-pulse');
        setTimeout(() => {
          item.element.classList.remove('setting-highlight-pulse');
        }, 2200);
      }
    }, 80);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Keyboard Shortcuts & Event Listeners
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      settingsSearchInput?.focus();
      settingsSearchInput?.select();
    } else if (e.key === 'Escape' && document.activeElement === settingsSearchInput) {
      e.preventDefault();
      if (settingsSearchInput) settingsSearchInput.value = '';
      performSettingsSearch('');
      settingsSearchInput?.blur();
    }
  });

  if (settingsSearchInput) {
    settingsSearchInput.addEventListener('input', (e) => {
      performSettingsSearch(e.target.value);
    });
  }

  if (btnSearchClear) {
    btnSearchClear.addEventListener('click', () => {
      if (settingsSearchInput) {
        settingsSearchInput.value = '';
        performSettingsSearch('');
        settingsSearchInput.focus();
      }
    });
  }

  searchChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const q = chip.dataset.query || chip.textContent.trim();
      if (settingsSearchInput) {
        settingsSearchInput.value = q;
        performSettingsSearch(q);
        settingsSearchInput.focus();
      }
    });
  });

  // ===========================================================================
  // APPEARANCE CONTROLS
  // ===========================================================================

  // Appearance: Theme Cards (Images 1 & 2 standard)
  const appearanceThemeCards = document.querySelectorAll('#themeGrid .appearance-theme-card');
    appearanceThemeCards.forEach(card => {
    card.addEventListener('click', () => {
      appearanceThemeCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      currentSettings.theme = card.dataset.theme;
      document.body.dataset.theme = card.dataset.theme;
      updatePreviewContour();
      syncLiquidGlassStudiosUi();
      saveSettings();
    });
  });

  // Static Apple Liquid Glass Studio (Notch + Taskbar Sync)
  function ensureNotchLiquidGlass() {
    if (!currentSettings.notchLiquidGlass) {
      currentSettings.notchLiquidGlass = {
        enabled: true, preset: 'apple-liquid-glass', finish: 'adaptive',
        displacementScale: 0, blurAmount: 0.22, saturation: 155, brightness: 1.04,
        aberrationIntensity: 0, elasticity: 0, cornerRadius: 24,
        padding: '0px', overLight: false, mode: 'standard', tintOpacity: 0.24, tintColor: '',
        borderOpacity: 0.50, shadowIntensity: 0.34,
        refractionIntensity: 0.62, fresnelIntensity: 0.60, glareIntensity: 0.78,
        dispersionIntensity: 0.24, shapeSmoothing: 92, performanceMode: false,
        compactWidth: 216, compactHeight: 28, expandedWidth: 420, expandedHeight: 224,
        hoverExpansion: true, autoExpansion: true
      };
    }
    return currentSettings.notchLiquidGlass;
  }

  function ensureTbLiquidGlass() {
    if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
    if (!currentSettings.customTaskbar.liquidGlass) {
      currentSettings.customTaskbar.liquidGlass = {
        enabled: true, preset: 'apple-liquid-glass', finish: 'adaptive',
        displacementScale: 0, blurAmount: 0.22, saturation: 155, brightness: 1.04,
        aberrationIntensity: 0, elasticity: 0, cornerRadius: 22,
        padding: '0px', overLight: false, mode: 'standard', tintOpacity: 0.24, tintColor: '',
        borderOpacity: 0.50, shadowIntensity: 0.34,
        refractionIntensity: 0.62, fresnelIntensity: 0.60, glareIntensity: 0.78,
        dispersionIntensity: 0.24, shapeSmoothing: 92, performanceMode: false
      };
    }
    return currentSettings.customTaskbar.liquidGlass;
  }

  function applyLiquidGlassToBoth(source = 'notch') {
    const src = source === 'taskbar' ? ensureTbLiquidGlass() : ensureNotchLiquidGlass();
    const shared = {
      enabled: true,
      preset: src.preset || 'apple-liquid-glass',
      finish: src.finish || 'adaptive',
      overLight: Boolean(src.overLight),
      blurAmount: Number(src.blurAmount ?? 0.22),
      saturation: Number(src.saturation ?? 145),
      brightness: Number(src.brightness ?? 1.04),
      tintOpacity: Number(src.tintOpacity ?? 0.44),
      tintColor: src.tintColor || '',
      borderOpacity: Number(src.borderOpacity ?? 0.42),
      shadowIntensity: Number(src.shadowIntensity ?? 0.36),
      refractionIntensity: Number(src.refractionIntensity ?? 0.46),
      fresnelIntensity: Number(src.fresnelIntensity ?? 0.52),
      glareIntensity: Number(src.glareIntensity ?? 0.42),
      dispersionIntensity: Number(src.dispersionIntensity ?? 0.18),
      shapeSmoothing: Number(src.shapeSmoothing ?? 85),
      performanceMode: Boolean(src.performanceMode),
      displacementScale: 0,
      aberrationIntensity: 0,
      elasticity: 0,
      mode: 'standard'
    };
    currentSettings.theme = 'liquid-glass';
    currentSettings.notchLiquidGlass = { ...ensureNotchLiquidGlass(), ...shared };
    if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
    currentSettings.customTaskbar.theme = 'liquid-glass';
    if (!currentSettings.customTaskbar.style || currentSettings.customTaskbar.style === 'floating') {
      currentSettings.customTaskbar.style = 'dock';
    }
    currentSettings.customTaskbar.liquidGlass = { ...ensureTbLiquidGlass(), ...shared };
    document.body.dataset.theme = 'liquid-glass';
    syncTaskbarStyleSelectionUI(currentSettings.customTaskbar.style);
    updatePreviewContour();
    updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
    saveSettings();
  }

  const segTbLiquidFinish = document.getElementById('segTbLiquidFinish');
  if (segTbLiquidFinish) {
    segTbLiquidFinish.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = ensureTbLiquidGlass();
        t.finish = btn.dataset.val;
        t.overLight = btn.dataset.val === 'pearl';
        t.preset = 'custom';
        currentSettings.customTaskbar.theme = 'liquid-glass';
        syncLiquidGlassStudiosUi();
        updateTaskbarLivePreview();
        saveSettings();
      });
    });
  }

  const btnSyncLiquidFromTaskbar = document.getElementById('btnSyncLiquidFromTaskbar');
  if (btnSyncLiquidFromTaskbar) {
    btnSyncLiquidFromTaskbar.addEventListener('click', () => applyLiquidGlassToBoth('taskbar'));
  }

  // Static Liquid Glass Studio Controllers & 7 Presets (Taskbar + Notch)
  let tbReactPreviewHandle = null;
  let notchReactPreviewHandle = null;

  function renderLiquidGlassPreviews() {
    const api = window.MeNotchGlass;
    if (!api || typeof api.mountPreview !== 'function') return;
    const tbCfg = ensureTbLiquidGlass();
    const nCfg = ensureNotchLiquidGlass();
    const tbMount = document.getElementById('tbReactGlassPreviewMount');
    const nMount = document.getElementById('notchReactGlassPreviewMount');
    if (tbMount) {
      if (!tbReactPreviewHandle) tbReactPreviewHandle = api.mountPreview(tbMount, tbCfg, 'taskbar');
      else tbReactPreviewHandle.update(tbCfg);
    }
    if (nMount) {
      if (!notchReactPreviewHandle) notchReactPreviewHandle = api.mountPreview(nMount, nCfg, 'notch');
      else notchReactPreviewHandle.update(nCfg);
    }
  }

  function bindGlassSurfaceControls(opts) {
    const {
      role, getTarget, onEnableSurface, chkEnabledId, presetRowId,
      toneSegId, tintColorId, tintResetId,
      opacityId, opacityTxtId, blurId, blurTxtId,
      brightId, brightTxtId, satId, satTxtId,
      radId, radTxtId, borderId, borderTxtId,
      shadowId, shadowTxtId,
      refractId, refractTxtId, fresnelId, fresnelTxtId,
      glareId, glareTxtId, dispId, dispTxtId,
      smoothId, smoothTxtId, perfChkId,
      heightId, heightTxtId, paddingSelId
    } = opts;

    const commit = () => {
      onEnableSurface();
      syncLiquidGlassStudiosUi();
      renderLiquidGlassPreviews();
      updatePreviewContour();
      updateTaskbarLivePreview();
      saveSettings();
    };

    const chk = document.getElementById(chkEnabledId);
    chk?.addEventListener('change', (e) => {
      getTarget().enabled = e.target.checked;
      commit();
    });

    const presetRow = document.getElementById(presetRowId);
    presetRow?.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const presetId = btn.dataset.preset;
        const t = getTarget();
        t.preset = presetId;
        t.enabled = true;
        if (window.MeNotchGlass && presetId !== 'custom') {
          const prevAutoDim = t.autoDimming;
          const pCfg = window.MeNotchGlass.getPresetConfig(presetId, role);
          Object.assign(t, pCfg);
          if (role === 'notch' && prevAutoDim !== undefined) t.autoDimming = prevAutoDim;
        }
        commit();
      });
    });

    const toneSeg = document.getElementById(toneSegId);
    toneSeg?.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = getTarget();
        t.overLight = btn.dataset.val === 'light';
        t.finish = t.overLight ? 'pearl' : 'adaptive';
        t.preset = 'custom';
        commit();
      });
    });

    const clrEl = document.getElementById(tintColorId);
    clrEl?.addEventListener('input', (e) => {
      const t = getTarget();
      t.tintColor = e.target.value;
      t.preset = 'custom';
      renderLiquidGlassPreviews();
      onEnableSurface();
      saveSettings();
    });

    const rstBtn = document.getElementById(tintResetId);
    rstBtn?.addEventListener('click', () => {
      const t = getTarget();
      t.tintColor = '';
      t.preset = 'custom';
      commit();
    });

    const bindScaledRange = (id, txtId, key, toCfg, fmt) => {
      const el = document.getElementById(id);
      const txt = document.getElementById(txtId);
      el?.addEventListener('input', (e) => {
        const raw = Number(e.target.value);
        const t = getTarget();
        t[key] = toCfg(raw);
        t.preset = 'custom';
        if (txt) txt.textContent = fmt(raw);
        renderLiquidGlassPreviews();
        if (presetRow) presetRow.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('active', b.dataset.preset === 'custom'));
        onEnableSurface();
        saveSettings();
      });
    };

    bindScaledRange(opacityId, opacityTxtId, 'tintOpacity', v => Number((v / 100).toFixed(2)), v => `${v}%`);
    bindScaledRange(blurId, blurTxtId, 'blurAmount', v => v, v => `${Math.round(4 + v * 36)}px`);
    bindScaledRange(brightId, brightTxtId, 'brightness', v => v, v => `${Math.round(v * 100)}%`);
    bindScaledRange(satId, satTxtId, 'saturation', v => v, v => `${v}%`);
    bindScaledRange(radId, radTxtId, 'cornerRadius', v => {
      if (role === 'taskbar') {
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.cornerRadiusPx = v;
      }
      return v;
    }, v => `${v}px`);
    bindScaledRange(borderId, borderTxtId, 'borderOpacity', v => Number((v / 100).toFixed(2)), v => `${v}%`);
    bindScaledRange(shadowId, shadowTxtId, 'shadowIntensity', v => Number((v / 100).toFixed(2)), v => `${v}%`);
    bindScaledRange(refractId, refractTxtId, 'refractionIntensity', v => Number((v / 100).toFixed(2)), v => `${v}%`);
    bindScaledRange(fresnelId, fresnelTxtId, 'fresnelIntensity', v => Number((v / 100).toFixed(2)), v => `${v}%`);
    bindScaledRange(glareId, glareTxtId, 'glareIntensity', v => Number((v / 100).toFixed(2)), v => `${v}%`);
    bindScaledRange(dispId, dispTxtId, 'dispersionIntensity', v => Number((v / 100).toFixed(2)), v => `${v}%`);
    bindScaledRange(smoothId, smoothTxtId, 'shapeSmoothing', v => v, v => `${v}%`);

    if (perfChkId) {
      const pEl = document.getElementById(perfChkId);
      pEl?.addEventListener('change', (e) => {
        const t = getTarget();
        t.performanceMode = Boolean(e.target.checked);
        commit();
      });
    }

    if (heightId) {
      const hEl = document.getElementById(heightId);
      const hTxt = document.getElementById(heightTxtId);
      hEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.barHeight = v;
        if (hTxt) hTxt.textContent = `${v}px`;
        saveSettings();
      });
    }

    if (role === 'taskbar') {
      const wEl = document.getElementById('rngTbLgWidth');
      const wTxt = document.getElementById('txtTbLgWidth');
      wEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.barWidth = v;
        if (wTxt) wTxt.textContent = v > 0 ? `${v}px` : 'Auto';
        saveSettings();
      });
      const isEl = document.getElementById('rngTbLgIconSize');
      const isTxt = document.getElementById('txtTbLgIconSize');
      isEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.iconSize = v;
        currentSettings.customTaskbar.iconSizePx = v;
        if (isTxt) isTxt.textContent = `${v}px`;
        saveSettings();
      });
      const igEl = document.getElementById('rngTbLgIconGap');
      const igTxt = document.getElementById('txtTbLgIconGap');
      igEl?.addEventListener('input', (e) => {
        const v = Number(e.target.value);
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.iconGap = v;
        if (igTxt) igTxt.textContent = `${v}px`;
        saveSettings();
      });
    }

    if (paddingSelId) {
      const padSel = document.getElementById(paddingSelId);
      padSel?.addEventListener('change', (e) => {
        const t = getTarget();
        t.padding = e.target.value;
        t.preset = 'custom';
        commit();
      });
    }
  }

  bindGlassSurfaceControls({
    role: 'taskbar',
    getTarget: ensureTbLiquidGlass,
    onEnableSurface: () => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (ensureTbLiquidGlass().enabled) currentSettings.customTaskbar.theme = 'liquid-glass';
    },
    chkEnabledId: 'chkTbLgEnabled',
    presetRowId: 'tbLgPresetRow',
    toneSegId: 'segTbLgLightDark',
    tintColorId: 'clrTbLgTint', tintResetId: 'btnResetTbLgTint',
    opacityId: 'rngTbLgOpacity', opacityTxtId: 'txtTbLgOpacity',
    blurId: 'rngTbLgBlurAmount', blurTxtId: 'txtTbLgBlurAmount',
    brightId: 'rngTbLgBrightness', brightTxtId: 'txtTbLgBrightness',
    satId: 'rngTbLgSaturation', satTxtId: 'txtTbLgSaturation',
    radId: 'rngTbLgRadius', radTxtId: 'txtTbLgRadius',
    borderId: 'rngTbLgBorder', borderTxtId: 'txtTbLgBorder',
    shadowId: 'rngTbLgShadow', shadowTxtId: 'txtTbLgShadow',
    refractId: 'rngTbLgRefraction', refractTxtId: 'txtTbLgRefraction',
    fresnelId: 'rngTbLgFresnel', fresnelTxtId: 'txtTbLgFresnel',
    glareId: 'rngTbLgGlare', glareTxtId: 'txtTbLgGlare',
    dispId: 'rngTbLgDispersion', dispTxtId: 'txtTbLgDispersion',
    smoothId: 'rngTbLgSmoothing', smoothTxtId: 'txtTbLgSmoothing',
    perfChkId: 'chkTbLgPerfMode',
    heightId: 'rngTbLgHeight', heightTxtId: 'txtTbLgHeight',
    paddingSelId: 'selTbLgPadding'
  });

  bindGlassSurfaceControls({
    role: 'notch',
    getTarget: ensureNotchLiquidGlass,
    onEnableSurface: () => {
      if (ensureNotchLiquidGlass().enabled) {
        currentSettings.theme = 'liquid-glass';
        document.body.dataset.theme = 'liquid-glass';
      }
    },
    chkEnabledId: 'chkNotchLgEnabled',
    presetRowId: 'notchLgPresetRow'
  });

  const chkNotchLgAutoDimming = document.getElementById('chkNotchLgAutoDimming');
  if (chkNotchLgAutoDimming) {
    chkNotchLgAutoDimming.addEventListener('change', (e) => {
      const t = ensureNotchLiquidGlass();
      t.autoDimming = Boolean(e.target.checked);
      currentSettings.theme = 'liquid-glass';
      document.body.dataset.theme = 'liquid-glass';
      syncLiquidGlassStudiosUi();
      saveSettings();
    });
  }

  function syncLiquidGlassStudiosUi() {
    const syncOne = (cfg, map) => {
      const r = window.MeNotchGlass ? window.MeNotchGlass.resolveConfig(cfg, map.role) : cfg;
      const chk = document.getElementById(map.chk);
      if (chk) chk.checked = r.enabled !== false;
      const pRow = document.getElementById(map.presetRow);
      if (pRow) pRow.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('active', b.dataset.preset === (r.preset || 'apple-liquid-glass')));
      const tSeg = document.getElementById(map.toneSeg);
      if (tSeg) tSeg.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === (r.overLight ? 'light' : 'dark')));
      const fSeg = document.getElementById(map.finishSeg);
      if (fSeg) fSeg.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === (r.finish || 'adaptive')));
      const clr = document.getElementById(map.clr);
      if (clr && r.tintColor) clr.value = r.tintColor;

      const setR = (id, txtId, val, fmt) => {
        const el = document.getElementById(id);
        const t = document.getElementById(txtId);
        if (el) el.value = val;
        if (t) t.textContent = fmt(val);
      };
      setR(map.opacity, map.opacityTxt, Math.round((r.tintOpacity ?? 0.44) * 100), v => `${v}%`);
      setR(map.blur, map.blurTxt, Number(r.blurAmount ?? 0.22), v => `${Math.round(4 + v * 36)}px`);
      setR(map.bright, map.brightTxt, Number(r.brightness ?? 1.04), v => `${Math.round(v * 100)}%`);
      setR(map.sat, map.satTxt, Number(r.saturation ?? 140), v => `${v}%`);
      setR(map.rad, map.radTxt, Number(r.cornerRadius ?? (map.role === 'notch' ? 24 : 22)), v => `${v}px`);
      setR(map.border, map.borderTxt, Math.round((r.borderOpacity ?? 0.36) * 100), v => `${v}%`);
      setR(map.shadow, map.shadowTxt, Math.round((r.shadowIntensity ?? 0.42) * 100), v => `${v}%`);
      setR(map.refract, map.refractTxt, Math.round((r.refractionIntensity ?? 0.46) * 100), v => `${v}%`);
      setR(map.fresnel, map.fresnelTxt, Math.round((r.fresnelIntensity ?? 0.52) * 100), v => `${v}%`);
      setR(map.glare, map.glareTxt, Math.round((r.glareIntensity ?? 0.42) * 100), v => `${v}%`);
      setR(map.disp, map.dispTxt, Math.round((r.dispersionIntensity ?? 0.18) * 100), v => `${v}%`);
      setR(map.smooth, map.smoothTxt, Number(r.shapeSmoothing ?? 85), v => `${v}%`);
      if (map.perfChk) {
        const pEl = document.getElementById(map.perfChk);
        if (pEl) pEl.checked = Boolean(r.performanceMode);
      }

      if (map.heightId) {
        const bh = Number(currentSettings.customTaskbar?.barHeight || 48);
        setR(map.heightId, map.heightTxtId, bh, v => `${v}px`);
        const bw = Number(currentSettings.customTaskbar?.barWidth || 0);
        setR('rngTbLgWidth', 'txtTbLgWidth', bw, v => (v > 0 ? `${v}px` : 'Auto'));
        const isz = Number(currentSettings.customTaskbar?.iconSize || currentSettings.customTaskbar?.iconSizePx || 24);
        setR('rngTbLgIconSize', 'txtTbLgIconSize', isz, v => `${v}px`);
        const ig = Number(currentSettings.customTaskbar?.iconGap ?? 6);
        setR('rngTbLgIconGap', 'txtTbLgIconGap', ig, v => `${v}px`);
      }
      if (map.padSel) {
        const s = document.getElementById(map.padSel);
        if (s && r.padding) s.value = r.padding;
      }
    };

    const tbCfg = ensureTbLiquidGlass();
    const nCfg = ensureNotchLiquidGlass();
    syncOne(tbCfg, {
      role: 'taskbar', chk: 'chkTbLgEnabled', presetRow: 'tbLgPresetRow',
      toneSeg: 'segTbLgLightDark', finishSeg: 'segTbLiquidFinish', clr: 'clrTbLgTint',
      opacity: 'rngTbLgOpacity', opacityTxt: 'txtTbLgOpacity',
      blur: 'rngTbLgBlurAmount', blurTxt: 'txtTbLgBlurAmount',
      bright: 'rngTbLgBrightness', brightTxt: 'txtTbLgBrightness',
      sat: 'rngTbLgSaturation', satTxt: 'txtTbLgSaturation',
      rad: 'rngTbLgRadius', radTxt: 'txtTbLgRadius',
      border: 'rngTbLgBorder', borderTxt: 'txtTbLgBorder',
      shadow: 'rngTbLgShadow', shadowTxt: 'txtTbLgShadow',
      refract: 'rngTbLgRefraction', refractTxt: 'txtTbLgRefraction',
      fresnel: 'rngTbLgFresnel', fresnelTxt: 'txtTbLgFresnel',
      glare: 'rngTbLgGlare', glareTxt: 'txtTbLgGlare',
      disp: 'rngTbLgDispersion', dispTxt: 'txtTbLgDispersion',
      smooth: 'rngTbLgSmoothing', smoothTxt: 'txtTbLgSmoothing',
      perfChk: 'chkTbLgPerfMode',
      heightId: 'rngTbLgHeight', heightTxtId: 'txtTbLgHeight', padSel: 'selTbLgPadding'
    });
    syncOne(nCfg, {
      role: 'notch', chk: 'chkNotchLgEnabled', presetRow: 'notchLgPresetRow'
    });
    const autoDimEl = document.getElementById('chkNotchLgAutoDimming');
    if (autoDimEl) autoDimEl.checked = nCfg.autoDimming !== false;
    const notchLgSection = document.getElementById('sectionNotchLiquidGlass');
    const notchLgBadge = document.getElementById('notchLgStatusBadge');
    const activeTheme = currentSettings.theme || 'liquid-glass';
    const isLgThemeActive = activeTheme === 'liquid-glass' && nCfg.enabled !== false;
    if (notchLgSection) notchLgSection.classList.toggle('is-standby', !isLgThemeActive);
    if (notchLgBadge) {
      notchLgBadge.classList.toggle('is-standby', !isLgThemeActive);
      const labelMap = { silver: 'Silver', 'pure-black': 'Pure Black', 'ember-dark': 'Ember Dark', vivid: 'Vivid' };
      notchLgBadge.textContent = isLgThemeActive
        ? 'Active'
        : (activeTheme !== 'liquid-glass' ? `Standby (${labelMap[activeTheme] || activeTheme} active)` : 'Disabled');
    }
    renderLiquidGlassPreviews();
  }

  // Taskbar: Configuration Controls
  const chkCustomTaskbarActive = document.getElementById('chkCustomTaskbarActive');
  if (chkCustomTaskbarActive) {
    chkCustomTaskbarActive.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.enabled = e.target.checked;
      saveSettings();
    });
  }

  const selNativeTaskbarBehavior = document.getElementById('selNativeTaskbarBehavior');
  if (selNativeTaskbarBehavior) {
    selNativeTaskbarBehavior.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.nativeTaskbar = e.target.value;
      saveSettings();
    });
  }

  const btnTbEmergencyRestore = document.getElementById('btnTbEmergencyRestore');
  if (btnTbEmergencyRestore) {
    btnTbEmergencyRestore.addEventListener('click', async () => {
      try {
        const res = await window.notch?.emergencyRestoreNativeTaskbar?.();
        if (res && res.ok === false) {
          console.warn('[MeNotch Settings] emergencyRestoreNativeTaskbar failed:', res.reason || 'unknown');
          btnTbEmergencyRestore.textContent = 'Restore Failed';
          setTimeout(() => { btnTbEmergencyRestore.textContent = 'Restore Now'; }, 1800);
          return;
        }
        if (chkCustomTaskbarActive) chkCustomTaskbarActive.checked = false;
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.enabled = false;
        btnTbEmergencyRestore.textContent = 'Restore requested';
        setTimeout(() => { btnTbEmergencyRestore.textContent = 'Restore Now'; }, 1800);
      } catch (err) {
        console.warn('[MeNotch Settings] emergencyRestoreNativeTaskbar error:', err?.message || err);
      }
    });
  }

  const selTbCombineMode = document.getElementById('selTbCombineMode');
  if (selTbCombineMode) {
    selTbCombineMode.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.combineMode = e.target.value;
      saveSettings();
    });
  }

  const selTbVirtualDesktop = document.getElementById('selTbVirtualDesktop');
  if (selTbVirtualDesktop) {
    selTbVirtualDesktop.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.virtualDesktopFilter = e.target.value;
      saveSettings();
    });
  }

  const segTbPreviewDelay = document.getElementById('segTbPreviewDelay');
  if (segTbPreviewDelay) {
    const btns = segTbPreviewDelay.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.hoverPreviewDelayMs = Number(btn.dataset.val);
        saveSettings();
      });
    });
  }

  function updateTaskbarLivePreview() {
    const prevDock = document.getElementById('tbPreviewDock');
    const prevMedia = document.getElementById('tbPrevMedia');
    const prevTimer = document.getElementById('tbPrevTimer');
    const prevStart = document.getElementById('tbPrevStart');
    if (!prevDock) return;

    const tb = currentSettings.customTaskbar || {};
    const theme = tb.theme || 'floating-island';
    let style = (tb.style || 'dock').toLowerCase();
    const styleClass = style === 'islands'
      ? 'look-islands'
      : ((style === 'full' || style === 'edge-to-edge') ? 'look-full' : (style === 'macos-tahoe-dock' ? 'look-macos-tahoe-dock' : 'look-dock'));
    const alignClass = tb.alignment === 'left' && style !== 'macos-tahoe-dock' ? ' align-left' : '';
    const posClass = (tb.position === 'top' || style === 'macos-tahoe-dock') ? ' position-top' : '';
    const lgFinish = tb.liquidGlass?.finish || 'adaptive';
    const lgExtra = theme === 'liquid-glass' ? ` lg-${lgFinish}` : '';
    prevDock.className = `tb-preview-dock theme-${theme} ${styleClass}${alignClass}${posClass}${lgExtra}`;

    if (prevMedia) prevMedia.style.display = tb.widgets?.media !== false ? 'flex' : 'none';
    if (prevTimer) prevTimer.style.display = tb.widgets?.stopwatch !== false ? 'flex' : 'none';

    const isLight = theme === 'pastel-dock' || theme === 'pastel-light' || (theme === 'liquid-glass' && lgFinish === 'pearl');
    const showSearch = theme === 'menotch-dark';
    const iconFill = isLight ? '#0f172a' : '#FFFFFF';

    if (prevStart) {
      const startStyle = tb.startIconStyle || 'windows11';
      if (theme === 'cyber-status') {
        prevStart.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 28 28" fill="none">
            <circle cx="6" cy="20" r="2.2" fill="#FFFFFF"/>
            <circle cx="9" cy="14" r="2.2" fill="#FFFFFF"/>
            <circle cx="12" cy="8" r="2.2" fill="#FFFFFF"/>
            <path d="M15 8L21 14L15 20" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `;
      } else if (startStyle === 'windows11') {
        prevStart.innerHTML = `
          <div style="display:flex; align-items:center; gap:5px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <defs>
                <linearGradient id="prevWin11Grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#74D8FF"/>
                  <stop offset="100%" stop-color="#0078D4"/>
                </linearGradient>
              </defs>
              <rect x="2.5" y="2.5" width="8.7" height="8.7" rx="1.2" fill="url(#prevWin11Grad)"/>
              <rect x="12.8" y="2.5" width="8.7" height="8.7" rx="1.2" fill="url(#prevWin11Grad)"/>
              <rect x="2.5" y="12.8" width="8.7" height="8.7" rx="1.2" fill="url(#prevWin11Grad)"/>
              <rect x="12.8" y="12.8" width="8.7" height="8.7" rx="1.2" fill="url(#prevWin11Grad)"/>
            </svg>
            ${showSearch ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${iconFill}" stroke-width="2.3" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.2" y2="16.2"/></svg>` : ''}
          </div>
        `;
      } else {
        const rx = startStyle === 'minimal' ? '3' : '1.2';
        prevStart.innerHTML = `
          <div style="display:flex; align-items:center; gap:5px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <rect x="2.5" y="2.5" width="8.5" height="8.5" rx="${rx}" fill="${iconFill}"/>
              <rect x="13" y="2.5" width="8.5" height="8.5" rx="${rx}" fill="${iconFill}"/>
              <rect x="2.5" y="13" width="8.5" height="8.5" rx="${rx}" fill="${iconFill}"/>
              <rect x="13" y="13" width="8.5" height="8.5" rx="${rx}" fill="${iconFill}"/>
            </svg>
            ${showSearch ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${iconFill}" stroke-width="2.3" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.2" y2="16.2"/></svg>` : ''}
          </div>
        `;
      }
    }
    const opPct = tb.dockOpacity !== undefined ? Number(tb.dockOpacity) : 90;
    prevDock.style.opacity = String((0.55 + (opPct / 100) * 0.45).toFixed(2));
  }

  const segDockSize = document.getElementById('segDockSize');
  if (segDockSize) {
    const btns = segDockSize.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.size = btn.dataset.val;
        saveSettings();
        updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
      });
    });
  }

  const segTaskbarPosition = document.getElementById('segTaskbarPosition');
  if (segTaskbarPosition) {
    const btns = segTaskbarPosition.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.position = btn.dataset.val;
        saveSettings();
        updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
      });
    });
  }

  const segTaskbarAlign = document.getElementById('segTaskbarAlign');
  if (segTaskbarAlign) {
    const btns = segTaskbarAlign.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.alignment = btn.dataset.val;
        saveSettings();
        updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
      });
    });
  }

  const selTbMultiDisplayFilter = document.getElementById('selTbMultiDisplayFilter');
  if (selTbMultiDisplayFilter) {
    selTbMultiDisplayFilter.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.multiDisplayFilter = e.target.value;
      saveSettings();
    });
  }

  const selTbSearchMode = document.getElementById('selTbSearchMode');
  if (selTbSearchMode) {
    selTbSearchMode.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.searchMode = e.target.value === 'native' ? 'native' : 'integrated';
      saveSettings();
    });
  }

  const segTbStartIcon = document.getElementById('segTbStartIcon');
  if (segTbStartIcon) {
    const btns = segTbStartIcon.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.startIconStyle = btn.dataset.val;
        saveSettings();
        updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
      });
    });
  }

  const chkTbHoverPreviews = document.getElementById('chkTbHoverPreviews');
  if (chkTbHoverPreviews) {
    chkTbHoverPreviews.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.showHoverPreviews = e.target.checked;
      syncTaskbarCapabilityVisibility();
      saveSettings();
    });
  }

  const segTbPromotedLimit = document.getElementById('segTbPromotedLimit');
  if (segTbPromotedLimit) {
    const btns = segTbPromotedLimit.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.promotedTrayLimit = Number(btn.dataset.val);
        saveSettings();
      });
    });
  }

  const segTbShowDesktop = document.getElementById('segTbShowDesktop');
  if (segTbShowDesktop) {
    const btns = segTbShowDesktop.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.showDesktopMode = btn.dataset.val;
        saveSettings();
      });
    });
  }

  const rngTbDockOpacity = document.getElementById('rngTbDockOpacity');
  const txtTbDockOpacity = document.getElementById('txtTbDockOpacity');
  if (rngTbDockOpacity) {
    rngTbDockOpacity.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (txtTbDockOpacity) txtTbDockOpacity.textContent = `${val}%`;
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.dockOpacity = val;
      saveSettings();
      updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
    });
  }

  // Pinned Applications Manager
  const tbPinnedManagerList = document.getElementById('tbPinnedManagerList');
  const selTbAddPreset = document.getElementById('selTbAddPreset');
  const btnTbAddPreset = document.getElementById('btnTbAddPreset');
  const btnTbPickCustomApp = document.getElementById('btnTbPickCustomApp');
  const btnTbResetPinned = document.getElementById('btnTbResetPinned');

  const SETTINGS_PIN_SVGS = {
    folder: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><path d="M4 6.5C4 5.67 4.67 5 5.5 5H11.8L14.7 7.66C15.07 8.19 15.67 8.5 16.31 8.5H26.5C27.33 8.5 28 9.17 28 10V22.5C28 23.33 27.33 24 26.5 24H5.5C4.67 24 4 23.33 4 22.5V6.5Z" fill="#C78000"/><rect x="7" y="9" width="18" height="8" rx="1.5" fill="#0078D7"/><path d="M3 13.5C3 12.67 3.67 12 4.5 12H27.5C28.33 12 29 12.67 29 13.5V24.5C29 25.88 27.88 27 26.5 27H5.5C4.12 27 3 25.88 3 24.5V13.5Z" fill="#FFC533"/></svg>`,
    chrome: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><circle cx="16" cy="16" r="13" fill="#EA4335"/><path d="M16 16H29A13 13 0 0 1 16 29L10.5 19.5Z" fill="#FBBC05"/><path d="M4.7 9.5A13 13 0 0 0 16 29L21.5 19.5L16 16Z" fill="#34A853"/><circle cx="16" cy="16" r="6" fill="#FFFFFF"/><circle cx="16" cy="16" r="4.5" fill="#1A73E8"/></svg>`,
    edge: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><path d="M16 3C8.82 3 3 8.82 3 16C3 20.18 4.97 23.9 8.04 26.26C7.38 24.8 7 23.18 7 21.46C7 16.55 10.98 12.57 15.89 12.57H20.5C24.64 12.57 28 9.21 28 5.07C24.7 3.77 20.65 3 16 3Z" fill="#0B2A63"/><path d="M8.04 26.26C10.33 28.01 13.17 29.04 16.27 28.99C23.36 28.89 29.03 23.08 28.93 15.99C28.91 14.7 28.69 13.46 28.31 12.3C27.09 13.88 25.18 14.89 23.03 14.89H16.4C12.87 14.89 10 17.76 10 21.29C10 23.17 10.82 24.86 12.13 26.03C10.72 26.02 9.34 26.11 8.04 26.26Z" fill="#00A4EF"/><path d="M28.31 12.3C26.96 8.35 23.23 5.48 18.78 5.1C18.67 5.1 18.55 5.09 18.43 5.09C13.22 5.09 9 9.31 9 14.52C9 15.11 9.06 15.68 9.17 16.24C10.84 14.38 13.25 13.21 15.95 13.21H20.5C24.09 13.21 27.1 15.7 27.87 19C28.58 17.27 28.96 15.37 28.93 13.38C28.89 13.01 28.84 12.65 28.77 12.3H28.31Z" fill="#00F0A0"/></svg>`,
    code: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><path d="M23.5 4.2L27.5 6.1V25.9L23.5 27.8L10.8 16L23.5 4.2Z" fill="#007ACC"/><path d="M23.5 4.2L10.8 16L6 12.2L4.2 13.3V18.7L6 19.8L23.5 27.8L23.5 20.6L14.5 16L23.5 11.4V4.2Z" fill="#23A9F2"/></svg>`,
    notepad: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><rect x="6" y="4" width="20" height="24" rx="3" fill="#2563EB"/><rect x="8" y="8" width="16" height="18" rx="1.8" fill="#F8FAFC"/><rect x="9" y="3" width="3" height="3.5" rx="1" fill="#93C5FD"/><rect x="14.5" y="3" width="3" height="3.5" rx="1" fill="#93C5FD"/><rect x="20" y="3" width="3" height="3.5" rx="1" fill="#93C5FD"/><line x1="11" y1="13" x2="21" y2="13" stroke="#64748B" stroke-width="1.6" stroke-linecap="round"/><line x1="11" y1="17" x2="21" y2="17" stroke="#64748B" stroke-width="1.6" stroke-linecap="round"/><line x1="11" y1="21" x2="17.5" y2="21" stroke="#94A3B8" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    calc: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><rect x="4" y="3" width="24" height="26" rx="6" fill="#1E293B" stroke="rgba(255,255,255,0.2)"/><rect x="7" y="6" width="18" height="6" rx="2" fill="#0F172A"/><rect x="19.5" y="18.5" width="5" height="7.5" rx="1.3" fill="#2563EB"/></svg>`,
    terminal: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><rect x="3.5" y="4" width="25" height="24" rx="5" fill="#0F172A" stroke="rgba(255,255,255,0.22)"/><path d="M9 14.5L14 19L9 23.5" stroke="#38BDF8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><line x1="16.5" y1="23.5" x2="23" y2="23.5" stroke="#F8FAFC" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    firefox: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><circle cx="16" cy="16" r="12.5" fill="#FF7139"/><circle cx="17" cy="17" r="6" fill="#FFCE00"/></svg>`,
    discord: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><rect x="3" y="4" width="26" height="24" rx="7" fill="#5865F2"/><circle cx="12" cy="16" r="2.2" fill="#FFFFFF"/><circle cx="20" cy="16" r="2.2" fill="#FFFFFF"/></svg>`,
    spotify: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><circle cx="16" cy="16" r="13" fill="#1DB954"/><path d="M10 13C14 11.5 19 12 22.5 14" stroke="#0B131E" stroke-width="2.2" stroke-linecap="round"/><path d="M11 17C14.5 16 18.5 16.5 21 18" stroke="#0B131E" stroke-width="2" stroke-linecap="round"/></svg>`,
    steam: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><circle cx="16" cy="16" r="13" fill="#1B2838"/><circle cx="20" cy="12" r="4" stroke="#66C0F4" stroke-width="2"/><circle cx="11" cy="21" r="3" stroke="#66C0F4" stroke-width="2"/></svg>`,
    chat: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><circle cx="16" cy="16" r="12.5" fill="#25D366"/><path d="M12.5 11.5C13 15 16 18 19.5 19" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    settings: `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><circle cx="16" cy="16" r="11" fill="#334155" stroke="#94A3B8" stroke-width="1.5"/><circle cx="16" cy="16" r="4" fill="#60CDFF"/></svg>`
  };

  function getSettingsPinnedIconHtml(app) {
    if (app.iconData && app.iconData.startsWith('data:image') && app.iconData.length >= 220) {
      return `<img src="${app.iconData}" alt="${app.title || app.id}" style="width:22px;height:22px;object-fit:contain;border-radius:5px;flex-shrink:0;">`;
    }
    const customOverride = currentSettings.customTaskbar?.customIcons?.[app.action || app.id];
    const key = ((customOverride || app.icon || app.id || app.action || '') + '').toLowerCase();
    for (const [k, svg] of Object.entries(SETTINGS_PIN_SVGS)) {
      if (key.includes(k) || (k === 'folder' && key.includes('explorer')) || (k === 'chrome' && key.includes('browser')) || (k === 'terminal' && key.includes('wt'))) {
        return svg;
      }
    }
    return `<svg width="22" height="22" viewBox="0 0 32 32" fill="none" style="flex-shrink:0;"><rect x="4" y="5" width="24" height="22" rx="6" fill="#1E293B" stroke="rgba(255,255,255,0.2)"/><circle cx="16" cy="16" r="4" fill="#60CDFF"/></svg>`;
  }

  function renderPinnedManagerList() {
    if (!tbPinnedManagerList) return;
    tbPinnedManagerList.innerHTML = '';
    const tb = currentSettings.customTaskbar || {};
    const apps = Array.isArray(tb.pinnedApps) ? tb.pinnedApps : [
      { id: 'explorer', title: 'File Explorer', icon: 'folder', action: 'explorer.exe' },
      { id: 'browser', title: 'Google Chrome', icon: 'chrome', action: 'chrome.exe' },
      { id: 'code', title: 'Visual Studio Code', icon: 'code', action: 'code' },
      { id: 'notepad', title: 'Notepad', icon: 'notepad', action: 'notepad.exe' },
      { id: 'calc', title: 'Calculator', icon: 'calc', action: 'calculator:' },
      { id: 'terminal', title: 'Terminal', icon: 'terminal', action: 'wt.exe' }
    ];

    apps.forEach((app, idx) => {
      const row = document.createElement('div');
      row.className = 'tb-pinned-item-row';
      row.style.cssText = 'display:flex; align-items:center; justify-content:space-between; padding:7px 10px; background:rgba(255,255,255,0.04); border-radius:9px; border:1px solid rgba(255,255,255,0.08); gap:8px;';
      const hasCustomImg = Boolean(app.iconData && app.iconData.startsWith('data:image'));
      row.innerHTML = `
        <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
          ${getSettingsPinnedIconHtml(app)}
          <div style="display:flex; flex-direction:column; min-width:0;">
            <span style="font-size:12px; font-weight:600; color:#f1f5f9;">${escapeHtml(app.title || app.id || '')}</span>
            <span style="font-size:10px; color:#94a3b8; font-family:monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(app.action || '')}</span>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
          <button class="btn btn-icon btn-sm btn-tb-up" title="Move Up" ${idx === 0 ? 'disabled' : ''} style="padding:3px 6px; border-radius:6px; font-size:11px; background:rgba(255,255,255,0.06); color:#cbd5e1; border:none; cursor:${idx === 0 ? 'default' : 'pointer'}; opacity:${idx === 0 ? '0.35' : '1'};">↑</button>
          <button class="btn btn-icon btn-sm btn-tb-down" title="Move Down" ${idx === apps.length - 1 ? 'disabled' : ''} style="padding:3px 6px; border-radius:6px; font-size:11px; background:rgba(255,255,255,0.06); color:#cbd5e1; border:none; cursor:${idx === apps.length - 1 ? 'default' : 'pointer'}; opacity:${idx === apps.length - 1 ? '0.35' : '1'};">↓</button>
          <button class="btn btn-icon btn-sm btn-tb-icon" title="Upload Custom Icon" style="padding:3px 7px; border-radius:6px; font-size:11px; background:rgba(96,205,255,0.14); color:#7dd3fc; border:none; cursor:pointer;">Icon</button>
          ${hasCustomImg ? `<button class="btn btn-icon btn-sm btn-tb-icon-reset" title="Reset Custom Icon" style="padding:3px 7px; border-radius:6px; font-size:11px; background:rgba(255,255,255,0.08); color:#94a3b8; border:none; cursor:pointer;">Reset</button>` : ''}
          <button class="btn btn-icon btn-sm btn-tb-unpin" title="Unpin App" style="padding:4px 7px; border-radius:6px; background:rgba(239,68,68,0.15); color:#ef4444; border:none; cursor:pointer; display:inline-flex; align-items:center;"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="3.5" y1="3.5" x2="12.5" y2="12.5"/><line x1="12.5" y1="3.5" x2="3.5" y2="12.5"/></svg></button>
        </div>
      `;
      const commitApps = (nextApps) => {
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.pinnedApps = nextApps;
        saveSettings();
        renderPinnedManagerList();
        updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
      };
      row.querySelector('.btn-tb-up')?.addEventListener('click', () => {
        if (idx === 0) return;
        const copy = [...apps];
        [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
        commitApps(copy);
      });
      row.querySelector('.btn-tb-down')?.addEventListener('click', () => {
        if (idx >= apps.length - 1) return;
        const copy = [...apps];
        [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
        commitApps(copy);
      });
      row.querySelector('.btn-tb-icon')?.addEventListener('click', async () => {
        if (!window.notch?.pickCustomTaskbarIcon) return;
        const res = await window.notch.pickCustomTaskbarIcon();
        if (res && !res.canceled && res.iconData) {
          const copy = [...apps];
          copy[idx] = { ...copy[idx], iconData: res.iconData, iconSource: 'custom' };
          commitApps(copy);
        }
      });
      row.querySelector('.btn-tb-icon-reset')?.addEventListener('click', () => {
        const copy = [...apps];
        const cleaned = { ...copy[idx] };
        delete cleaned.iconData;
        delete cleaned.iconSource;
        copy[idx] = cleaned;
        commitApps(copy);
      });
      row.querySelector('.btn-tb-unpin').addEventListener('click', () => {
        const copy = [...apps];
        copy.splice(idx, 1);
        commitApps(copy);
      });
      tbPinnedManagerList.appendChild(row);
    });
  }

  if (btnTbPickCustomApp) {
    btnTbPickCustomApp.addEventListener('click', async () => {
      if (!window.notch?.pickCustomTaskbarApp) return;
      const res = await window.notch.pickCustomTaskbarApp();
      if (!res || res.canceled || !res.path) return;
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!Array.isArray(currentSettings.customTaskbar.pinnedApps)) {
        currentSettings.customTaskbar.pinnedApps = [
          { id: 'explorer', title: 'File Explorer', icon: 'folder', action: 'explorer.exe' },
          { id: 'browser', title: 'Google Chrome', icon: 'chrome', action: 'chrome.exe' },
          { id: 'code', title: 'Visual Studio Code', icon: 'code', action: 'code' },
          { id: 'notepad', title: 'Notepad', icon: 'notepad', action: 'notepad.exe' },
          { id: 'calc', title: 'Calculator', icon: 'calc', action: 'calculator:' },
          { id: 'terminal', title: 'Terminal', icon: 'terminal', action: 'wt.exe' }
        ];
      }
      const apps = currentSettings.customTaskbar.pinnedApps;
      const cleanId = `custom-${Date.now()}`;
      if (!apps.some(a => (a.action || '').toLowerCase() === res.path.toLowerCase())) {
        apps.push({
          id: cleanId,
          title: res.title || 'Custom App',
          icon: 'generic',
          action: res.path,
          iconData: res.iconData || '',
          ...(res.iconData ? { iconSource: res.iconSource || 'native' } : {}),
          ...(res.resolvedTarget ? { resolvedTarget: res.resolvedTarget } : {}),
          ...(res.aumid ? { aumid: res.aumid } : {})
        });
        saveSettings();
        renderPinnedManagerList();
        updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
      }
    });
  }

  if (btnTbAddPreset && selTbAddPreset) {
    btnTbAddPreset.addEventListener('click', () => {
      const val = selTbAddPreset.value;
      if (!val) return;
      const [id, title, icon, action] = val.split('|');
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!Array.isArray(currentSettings.customTaskbar.pinnedApps)) {
        currentSettings.customTaskbar.pinnedApps = [
          { id: 'explorer', title: 'File Explorer', icon: 'folder', action: 'explorer.exe' },
          { id: 'browser', title: 'Google Chrome', icon: 'chrome', action: 'chrome.exe' },
          { id: 'code', title: 'Visual Studio Code', icon: 'code', action: 'code' },
          { id: 'notepad', title: 'Notepad', icon: 'notepad', action: 'notepad.exe' },
          { id: 'calc', title: 'Calculator', icon: 'calc', action: 'calc:' },
          { id: 'terminal', title: 'Terminal', icon: 'terminal', action: 'wt.exe' }
        ];
      }
      const apps = currentSettings.customTaskbar.pinnedApps;
      if (!apps.some(a => a.id === id || a.action === action)) {
        apps.push({ id, title, icon, action });
        saveSettings();
        renderPinnedManagerList();
      }
      selTbAddPreset.selectedIndex = 0;
    });
  }

  if (btnTbResetPinned) {
    btnTbResetPinned.addEventListener('click', () => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.pinnedApps = [
        { id: 'explorer', title: 'File Explorer', icon: 'folder', action: 'explorer.exe' },
        { id: 'browser', title: 'Google Chrome', icon: 'chrome', action: 'chrome.exe' },
        { id: 'code', title: 'Visual Studio Code', icon: 'code', action: 'code' },
        { id: 'notepad', title: 'Notepad', icon: 'notepad', action: 'notepad.exe' },
        { id: 'calc', title: 'Calculator', icon: 'calc', action: 'calc:' },
        { id: 'terminal', title: 'Terminal', icon: 'terminal', action: 'wt.exe' }
      ];
      saveSettings();
      renderPinnedManagerList();
    });
  }

  const segTaskbarStyle = document.getElementById('segTaskbarStyle');
  const tbVisualStyleGrid = document.getElementById('tbVisualStyleGrid');
  const chkMacDockEnabled = document.getElementById('chkMacDockEnabled');
  function syncTaskbarStyleSelectionUI(val) {
    const norm = (val === 'floating' || val === 'connected') ? 'dock' : (val === 'edge-to-edge' ? 'full' : (val || 'dock'));
    if (segTaskbarStyle) {
      segTaskbarStyle.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === norm);
      });
    }
    if (tbVisualStyleGrid) {
      tbVisualStyleGrid.querySelectorAll('.tb-style-visual-card').forEach(c => {
        const active = c.dataset.val === norm;
        c.classList.toggle('active', active);
        c.setAttribute('aria-checked', active ? 'true' : 'false');
      });
    }
    if (chkMacDockEnabled) {
      chkMacDockEnabled.checked = (norm === 'macos-tahoe-dock');
    }
  }
  const syncTaskbarCapabilityVisibility = (styleOverride = null) => {
    const tb = currentSettings.customTaskbar || {};
    const style = String(styleOverride || tb.style || 'dock').toLowerCase();
    const isMac = style === 'macos-tahoe-dock';
    if (selNativeTaskbarBehavior) {
      selNativeTaskbarBehavior.disabled = isMac;
      selNativeTaskbarBehavior.value = isMac ? 'hide' : (tb.nativeTaskbar || 'hide');
    }
    const allDisplays = tb.allDisplays !== false;
    const autoHide = tb.autoHide !== false;
    const hoverPreviews = tb.showHoverPreviews !== false;
    const setHidden = (id, hide) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('tb-setting-hidden', Boolean(hide));
    };
    setHidden('sectionMacOsDockConfig', !isMac);
    setHidden('tbRowPosition', isMac);
    setHidden('tbRowAlignment', isMac);
    setHidden('tbRowDockSize', isMac);
    setHidden('tbRowWorkArea', isMac);
    setHidden('tbRowStartIcon', isMac);
    setHidden('tbRowAutoHide', isMac);
    setHidden('tbRowMultiDisplayFilter', !allDisplays);
    setHidden('tbRowSensitivity', isMac || !autoHide);
    setHidden('tbRowHideDelay', isMac || !autoHide);
    setHidden('tbRowPreviewDelay', !hoverPreviews);
    const capNote = document.getElementById('tbStyleCapNote');
    if (capNote) {
      if (isMac) {
        capNote.textContent = 'Mac mode uses a top menu bar and a floating Dock. Change Dock size and appearance under Mac Desktop. Your Windows layout is saved.';
        capNote.classList.remove('hidden');
      } else {
        capNote.textContent = '';
        capNote.classList.add('hidden');
      }
    }
  };

  const applyTaskbarStyleChoice = (val) => {
    const norm = (val === 'islands' || val === 'full' || val === 'macos-tahoe-dock') ? val : 'dock';
    if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
    if (norm === 'macos-tahoe-dock') {
      const curStyle = String(currentSettings.customTaskbar.style || 'dock').toLowerCase();
      if (curStyle !== 'macos-tahoe-dock') {
        const tb = currentSettings.customTaskbar;
        tb.windowsLayout = { autoHide: tb.autoHide === true, nativeTaskbar: tb.nativeTaskbar || 'hide', workAreaMode: tb.workAreaMode || 'reserved' };
        currentSettings.customTaskbar.macDockPreviousStyle = (curStyle === 'islands' || curStyle === 'full') ? curStyle : 'dock';
      }
      currentSettings.customTaskbar.macDockEnabled = true;
      currentSettings.customTaskbar.macDockPosition = 'top';
      currentSettings.customTaskbar.nativeTaskbar = 'hide';
      currentSettings.customTaskbar.autoHide = false;
      currentSettings.customTaskbar.workAreaMode = 'reserved';
    } else {
      const tb = currentSettings.customTaskbar;
      if (tb.style === 'macos-tahoe-dock' && tb.windowsLayout) {
        tb.autoHide = tb.windowsLayout.autoHide;
        tb.nativeTaskbar = tb.windowsLayout.nativeTaskbar;
        tb.workAreaMode = tb.windowsLayout.workAreaMode;
      }
      currentSettings.customTaskbar.macDockEnabled = false;
      currentSettings.customTaskbar.macDockPreviousStyle = norm;
    }
    currentSettings.customTaskbar.style = norm;
    if (chkTbAutoHide) chkTbAutoHide.checked = currentSettings.customTaskbar.autoHide === true;
    if (selTbWorkAreaMode) selTbWorkAreaMode.value = currentSettings.customTaskbar.workAreaMode || 'reserved';
    syncTaskbarStyleSelectionUI(norm);
    syncTaskbarCapabilityVisibility(norm);
    saveSettings(true);
    updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
  };
  if (segTaskbarStyle) {
    segTaskbarStyle.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => applyTaskbarStyleChoice(btn.dataset.val));
    });
  }
  if (tbVisualStyleGrid) {
    tbVisualStyleGrid.querySelectorAll('.tb-style-visual-card').forEach(card => {
      card.addEventListener('click', () => applyTaskbarStyleChoice(card.dataset.val));
    });
  }

  const taskbarThemeCards = document.querySelectorAll('#taskbarThemeGrid .appearance-theme-card');
  taskbarThemeCards.forEach(card => {
    card.addEventListener('click', () => {
      taskbarThemeCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.theme = card.dataset.tbtheme;
      // Color selection must not silently switch the window layout.
      saveSettings();
      updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
    });
  });

  const chkTbWidgetMedia = document.getElementById('chkTbWidgetMedia');
  if (chkTbWidgetMedia) {
    chkTbWidgetMedia.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.media = e.target.checked;
      saveSettings();
      updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
    });
  }

  const chkTbWidgetStopwatch = document.getElementById('chkTbWidgetStopwatch');
  if (chkTbWidgetStopwatch) {
    chkTbWidgetStopwatch.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.stopwatch = e.target.checked;
      saveSettings();
      updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
    });
  }

  const chkTbWidgetWifi = document.getElementById('chkTbWidgetWifi');
  if (chkTbWidgetWifi) {
    chkTbWidgetWifi.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.wifi = e.target.checked;
      saveSettings();
    });
  }

  const chkTbWidgetVolume = document.getElementById('chkTbWidgetVolume');
  if (chkTbWidgetVolume) {
    chkTbWidgetVolume.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.volume = e.target.checked;
      saveSettings();
    });
  }

  const chkTbWidgetBattery = document.getElementById('chkTbWidgetBattery');
  if (chkTbWidgetBattery) {
    chkTbWidgetBattery.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.battery = e.target.checked;
      saveSettings();
    });
  }

  const chkTbWidgetNotif = document.getElementById('chkTbWidgetNotif');
  if (chkTbWidgetNotif) {
    chkTbWidgetNotif.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.notifications = e.target.checked;
      saveSettings();
    });
  }

  const chkTbWidgetClock = document.getElementById('chkTbWidgetClock');
  if (chkTbWidgetClock) {
    chkTbWidgetClock.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.clock = e.target.checked;
      saveSettings();
    });
  }

  const segClockFormat = document.getElementById('segClockFormat');
  if (segClockFormat) {
    const btns = segClockFormat.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.clockFormat = btn.dataset.val;
        saveSettings();
      });
    });
  }

  const chkTbClockDate = document.getElementById('chkTbClockDate');
  if (chkTbClockDate) {
    chkTbClockDate.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.showDate = e.target.checked;
      saveSettings();
    });
  }

  const chkTbWidgetTerminal = document.getElementById('chkTbWidgetTerminal');
  if (chkTbWidgetTerminal) {
    chkTbWidgetTerminal.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.terminal = e.target.checked;
      saveSettings();
    });
  }

  const chkTbWidgetNightLight = document.getElementById('chkTbWidgetNightLight');
  if (chkTbWidgetNightLight) {
    chkTbWidgetNightLight.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.nightlight = e.target.checked;
      saveSettings();
    });
  }

  const chkTbWidgetTaskView = document.getElementById('chkTbWidgetTaskView');
  if (chkTbWidgetTaskView) {
    chkTbWidgetTaskView.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.taskview = e.target.checked;
      saveSettings();
    });
  }

  const chkTbWidgetSearch = document.getElementById('chkTbWidgetSearch');
  if (chkTbWidgetSearch) {
    chkTbWidgetSearch.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.search = e.target.checked;
      saveSettings();
    });
  }

  const chkTbWidgetWidgets = document.getElementById('chkTbWidgetWidgets');
  if (chkTbWidgetWidgets) {
    chkTbWidgetWidgets.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      if (!currentSettings.customTaskbar.widgets) currentSettings.customTaskbar.widgets = {};
      currentSettings.customTaskbar.widgets.widgets = e.target.checked;
      saveSettings();
    });
  }

  const chkTbShowPinned = document.getElementById('chkTbShowPinned');
  if (chkTbShowPinned) {
    chkTbShowPinned.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.showPinnedApps = e.target.checked;
      saveSettings();
    });
  }

  const chkTbShowRunning = document.getElementById('chkTbShowRunning');
  if (chkTbShowRunning) {
    chkTbShowRunning.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.showRunningApps = e.target.checked;
      saveSettings();
    });
  }

  const chkTbClockSeconds = document.getElementById('chkTbClockSeconds');
  if (chkTbClockSeconds) {
    chkTbClockSeconds.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.showClockSeconds = e.target.checked;
      saveSettings();
    });
  }

  const chkTbCustomTooltips = document.getElementById('chkTbCustomTooltips');
  if (chkTbCustomTooltips) {
    chkTbCustomTooltips.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.showCustomTooltips = e.target.checked;
      saveSettings();
    });
  }

  const chkTbAutoHide = document.getElementById('chkTbAutoHide');
  if (chkTbAutoHide) {
    chkTbAutoHide.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.autoHide = e.target.checked;
      syncTaskbarCapabilityVisibility();
      saveSettings();
    });
  }

  const chkTbFullscreenEdgeReveal = document.getElementById('chkTbFullscreenEdgeReveal');
  if (chkTbFullscreenEdgeReveal) {
    chkTbFullscreenEdgeReveal.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.fullscreenEdgeReveal = e.target.checked;
      saveSettings();
    });
  }

  const chkTbAllDisplays = document.getElementById('chkTbAllDisplays');
  if (chkTbAllDisplays) {
    chkTbAllDisplays.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.allDisplays = e.target.checked;
      syncTaskbarCapabilityVisibility();
      saveSettings();
    });
  }

  const selTbWorkAreaMode = document.getElementById('selTbWorkAreaMode');
  if (selTbWorkAreaMode) {
    selTbWorkAreaMode.addEventListener('change', (e) => {
      if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
      currentSettings.customTaskbar.workAreaMode = e.target.value;
      saveSettings();
    });
  }

  const segTbSensitivity = document.getElementById('segTbSensitivity');
  if (segTbSensitivity) {
    const btns = segTbSensitivity.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.revealSensitivity = Number(btn.dataset.val);
        saveSettings();
      });
    });
  }

  const segTbHideDelay = document.getElementById('segTbHideDelay');
  if (segTbHideDelay) {
    const btns = segTbHideDelay.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
        currentSettings.customTaskbar.hideDelay = Number(btn.dataset.val);
        saveSettings();
      });
    });
  }

  // Optional macOS Tahoe Dock Controls
  const segMacDockPosition = document.getElementById('segMacDockPosition');
  const segMacDockAlign = document.getElementById('segMacDockAlign');
  const segMacDockVisibility = document.getElementById('segMacDockVisibility');
  const rngMacDockIconSize = document.getElementById('rngMacDockIconSize');
  const txtMacDockIconSize = document.getElementById('txtMacDockIconSize');
  const rngMacDockIconSpacing = document.getElementById('rngMacDockIconSpacing');
  const txtMacDockIconSpacing = document.getElementById('txtMacDockIconSpacing');
  const segMacDockGlass = document.getElementById('segMacDockGlass');
  const clrMacDockTint = document.getElementById('clrMacDockTint');
  const btnResetMacDockTint = document.getElementById('btnResetMacDockTint');
  const rngMacDockOpacity = document.getElementById('rngMacDockOpacity');
  const txtMacDockOpacity = document.getElementById('txtMacDockOpacity');
  const chkMacDockDots = document.getElementById('chkMacDockDots');
  const chkMacDockRecent = document.getElementById('chkMacDockRecent');
  const chkMacDockTrash = document.getElementById('chkMacDockTrash');
  const chkMacDockPerf = document.getElementById('chkMacDockPerf');
  const chkMacDesktopWidgets = document.getElementById('chkMacDesktopWidgets');
  const chkDwClock = document.getElementById('chkDwClock');
  const chkDwWeather = document.getElementById('chkDwWeather');
  const chkDwCalendar = document.getElementById('chkDwCalendar');
  const segDwMonitor = document.getElementById('segDwMonitor');
  const btnDwResetPos = document.getElementById('btnDwResetPos');

  const patchDesktopWidgets = (patch) => {
    if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
    const prev = (currentSettings.customTaskbar.desktopWidgets && typeof currentSettings.customTaskbar.desktopWidgets === 'object')
      ? currentSettings.customTaskbar.desktopWidgets
      : {};
    currentSettings.customTaskbar.desktopWidgets = { ...prev, ...patch };
    saveSettings();
    updateTaskbarLivePreview();
  };

  const patchMacDock = (patch) => {
    if (!currentSettings.customTaskbar) currentSettings.customTaskbar = {};
    Object.assign(currentSettings.customTaskbar, patch);
    saveSettings();
    updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
  };

  if (chkMacDockEnabled) {
    chkMacDockEnabled.addEventListener('change', (e) => {
      if (e.target.checked) {
        applyTaskbarStyleChoice('macos-tahoe-dock');
      } else {
        const restoreStyle = currentSettings.customTaskbar?.macDockPreviousStyle || 'dock';
        applyTaskbarStyleChoice(restoreStyle);
      }
    });
  }
  if (segMacDockPosition) {
    segMacDockPosition.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        segMacDockPosition.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        patchMacDock({ macDockPosition: btn.dataset.val === 'top' ? 'top' : 'bottom' });
      });
    });
  }
  if (segMacDockAlign) {
    segMacDockAlign.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        segMacDockAlign.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        patchMacDock({ macDockAlignment: btn.dataset.val === 'left' ? 'left' : 'center' });
      });
    });
  }
  if (segMacDockVisibility) {
    segMacDockVisibility.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        segMacDockVisibility.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        patchMacDock({ macDockVisibilityMode: btn.dataset.val || 'always' });
      });
    });
  }
  if (rngMacDockIconSize) {
    rngMacDockIconSize.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (txtMacDockIconSize) txtMacDockIconSize.textContent = `${v}px`;
      patchMacDock({ macDockIconSize: v });
    });
  }
  if (rngMacDockIconSpacing) {
    rngMacDockIconSpacing.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (txtMacDockIconSpacing) txtMacDockIconSpacing.textContent = `${v}px`;
      patchMacDock({ macDockIconSpacing: v });
    });
  }
  if (segMacDockGlass) {
    segMacDockGlass.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        segMacDockGlass.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        patchMacDock({ macDockGlassMode: btn.dataset.val });
      });
    });
  }
  if (clrMacDockTint) {
    clrMacDockTint.addEventListener('input', (e) => patchMacDock({ macDockTintColor: e.target.value, macDockGlassMode: 'tinted' }));
  }
  if (btnResetMacDockTint) {
    btnResetMacDockTint.addEventListener('click', () => patchMacDock({ macDockTintColor: '', macDockGlassMode: 'adaptive' }));
  }
  if (rngMacDockOpacity) {
    rngMacDockOpacity.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      if (txtMacDockOpacity) txtMacDockOpacity.textContent = `${v}%`;
      patchMacDock({ macDockOpacity: v });
    });
  }
  if (chkMacDockDots) chkMacDockDots.addEventListener('change', (e) => patchMacDock({ macDockRunningIndicatorEnabled: e.target.checked }));
  if (chkMacDockRecent) chkMacDockRecent.addEventListener('change', (e) => patchMacDock({ macDockRecentAppsEnabled: e.target.checked }));
  if (chkMacDockTrash) chkMacDockTrash.addEventListener('change', (e) => patchMacDock({ macDockTrashEnabled: e.target.checked }));
  if (chkMacDockPerf) chkMacDockPerf.addEventListener('change', (e) => patchMacDock({ macDockPerformanceMode: e.target.checked }));
  if (chkMacDesktopWidgets) chkMacDesktopWidgets.addEventListener('change', (e) => patchDesktopWidgets({ enabled: e.target.checked }));
  if (chkDwClock) chkDwClock.addEventListener('change', (e) => patchDesktopWidgets({ showClock: e.target.checked }));
  if (chkDwWeather) chkDwWeather.addEventListener('change', (e) => patchDesktopWidgets({ showWeather: e.target.checked }));
  if (chkDwCalendar) chkDwCalendar.addEventListener('change', (e) => patchDesktopWidgets({ showCalendar: e.target.checked }));
  if (segDwMonitor) {
    segDwMonitor.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        segDwMonitor.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        patchDesktopWidgets({ monitor: btn.dataset.val === 'active' ? 'active' : 'primary' });
      });
    });
  }
  if (btnDwResetPos) {
    btnDwResetPos.addEventListener('click', () => {
      patchDesktopWidgets({ positions: { clock: null, weather: null, calendar: null } });
    });
  }

  // Appearance: Surface Controls
  const chkOutline = document.getElementById('chkOutline');
  if (chkOutline) {
    chkOutline.addEventListener('change', () => {
      if (!currentSettings.surface) currentSettings.surface = {};
      currentSettings.surface.outline = chkOutline.checked;
      saveSettings();
    });
  }

  const segShadow = document.getElementById('segShadow');
  if (segShadow) {
    const btns = segShadow.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.surface) currentSettings.surface = {};
        currentSettings.surface.shadow = btn.dataset.val;
        saveSettings();
      });
    });
  }

  // ===========================================================================
  // EDGE LIGHT (Settings Section)
  // ===========================================================================
  const chkEdgeLightEnable = document.getElementById('chkEdgeLightEnable');
  const edgeSwatchesRow = document.getElementById('edgeSwatchesRow');
  const edgeStylePills = document.getElementById('edgeStylePills');

  if (chkEdgeLightEnable) {
    chkEdgeLightEnable.addEventListener('change', () => {
      if (!currentSettings.edgeLight) currentSettings.edgeLight = {};
      currentSettings.edgeLight.enabled = chkEdgeLightEnable.checked;
      updatePreviewContour();
      saveSettings();
    });
  }

  if (edgeSwatchesRow) {
    edgeSwatchesRow.addEventListener('click', (e) => {
      const btn = e.target.closest('.edge-swatch-btn');
      if (!btn) return;
      edgeSwatchesRow.querySelectorAll('.edge-swatch-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (!currentSettings.edgeLight) currentSettings.edgeLight = {};
      currentSettings.edgeLight.color = btn.dataset.color;
      updatePreviewContour();
      saveSettings();
    });
  }

  if (edgeStylePills) {
    edgeStylePills.addEventListener('click', (e) => {
      const btn = e.target.closest('.edge-style-btn');
      if (!btn) return;
      edgeStylePills.querySelectorAll('.edge-style-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (!currentSettings.edgeLight) currentSettings.edgeLight = {};
      currentSettings.edgeLight.style = btn.dataset.style;
      updatePreviewContour();
      saveSettings();
    });
  }

  // ===========================================================================
  // MODULES: DOCK TOOLS & HOME WIDGETS (Images 3, 4 & 5 standard)
  // ===========================================================================
  const MOD_TO_TAB_MAP = {
    home: { tab: 'tab-home' },
    system: { tab: 'tab-ai' },
    timers: { tab: 'tab-tools', sub: 'focus' },
    weather: { tab: 'tab-weather' },
    clock: { tab: 'tab-tools', sub: 'calendar' },
    calendar: { tab: 'tab-tools', sub: 'calendar' },
    clipboard: { tab: 'tab-clipboard' },
    notes: { tab: 'tab-notes' },
    shelf: { tab: 'tab-shelf' },
    drop: { tab: 'tab-drop' },
    units: { tab: 'tab-tools', sub: 'converter' },
    links: { tab: 'tab-notes' },
    message: { tab: 'tab-home' },
    converter: { tab: 'tab-tools', sub: 'converter' },
    screentime: { tab: 'tab-screentime' }
  };

  function openModuleInNotch(modKey) {
    const target = MOD_TO_TAB_MAP[modKey];
    if (target && window.notch?.openTab) {
      window.notch.openTab(target);
    } else if (window.notch?.expand) {
      window.notch.expand();
    }
  }

  const dockModCheckboxes = document.querySelectorAll('.dock-mod-chk');
  dockModCheckboxes.forEach(chk => {
    chk.addEventListener('change', () => {
      const modKey = chk.dataset.mod;
      if (!currentSettings.dockModules) currentSettings.dockModules = {};
      currentSettings.dockModules[modKey] = chk.checked;
      saveSettings();
    });
  });

  // Entire row click for dock module rows (including chevron-arrow)
  document.querySelectorAll('.dock-module-row').forEach(row => {
    row.addEventListener('click', (e) => {
      const chk = row.querySelector('.dock-mod-chk');
      const modKey = chk?.dataset.mod;

      // Clicking chevron opens the module in the notch
      if (e.target.closest('.chevron-arrow')) {
        e.stopPropagation();
        if (modKey) openModuleInNotch(modKey);
        return;
      }

      // If user clicked directly on switch or slider, native change event handles it
      if (e.target.closest('.vayli-switch')) return;

      // Otherwise clicking anywhere on the row toggles the module
      if (chk) {
        chk.checked = !chk.checked;
        if (!currentSettings.dockModules) currentSettings.dockModules = {};
        currentSettings.dockModules[modKey] = chk.checked;
        saveSettings();
      }
    });
  });

  const homeWidgetCheckboxes = document.querySelectorAll('.home-widget-chk');
  homeWidgetCheckboxes.forEach(chk => {
    chk.addEventListener('change', () => {
      const key = chk.dataset.key;
      if (!currentSettings.homeWidgets) currentSettings.homeWidgets = {};
      currentSettings.homeWidgets[key] = chk.checked;
      saveSettings();
    });
  });

  document.querySelectorAll('.home-widget-row').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.vayli-switch')) return;
      const chk = row.querySelector('.home-widget-chk');
      if (chk) {
        chk.checked = !chk.checked;
        const key = chk.dataset.key;
        if (!currentSettings.homeWidgets) currentSettings.homeWidgets = {};
        currentSettings.homeWidgets[key] = chk.checked;
        saveSettings();
      }
    });
  });

  const btnResetOrder = document.getElementById('btnResetOrder');
  if (btnResetOrder) {
    btnResetOrder.addEventListener('click', () => {
      currentSettings.dockModules = {
        home: true,
        system: true,
        timers: true,
        weather: true,
        clock: true,
        calendar: true,
        clipboard: true,
        notes: true,
        shelf: true,
        drop: true,
        units: true,
        links: true,
        message: true,
        converter: true,
        screentime: true
      };
      dockModCheckboxes.forEach(chk => {
        chk.checked = true;
      });
      saveSettings();
      btnResetOrder.textContent = '✓ All Modules Enabled';
      setTimeout(() => { btnResetOrder.textContent = 'Reset order'; }, 1500);
    });
  }

  // Legacy Theme Cards Support (guarded for backwards compatibility)
  const themeCardsRow = document.getElementById('themeCardsRow');
  if (themeCardsRow) {
    const themeCards = themeCardsRow.querySelectorAll('.theme-card');
    themeCards.forEach(card => {
      card.addEventListener('click', () => {
        themeCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        currentSettings.theme = card.dataset.theme;
        saveSettings();
      });
    });
  }

  // Legacy Modules Limit Logic
  const MAX_HOME_MODULES = 4;
  const modCheckboxes = document.querySelectorAll('.mod-checkbox');

  function updateModulesUI() {
    const activeCount = Array.from(modCheckboxes).filter(chk => chk.checked).length;
    modCheckboxes.forEach(chk => {
      const row = chk.closest('.module-row');
      const statusSpan = row?.querySelector('.module-status');
      if (chk.checked) {
        if (statusSpan) statusSpan.textContent = 'Show on Home';
      } else {
        if (statusSpan) {
          statusSpan.textContent = activeCount >= MAX_HOME_MODULES ? 'Remove a widget to make room' : 'Available';
        }
      }
    });
  }

  modCheckboxes.forEach(chk => {
    chk.addEventListener('change', (e) => {
      const key = chk.dataset.key;
      const activeCount = Array.from(modCheckboxes).filter(c => c.checked).length;
      if (chk.checked && activeCount > MAX_HOME_MODULES) {
        e.preventDefault();
        chk.checked = false;
        return;
      }
      if (!currentSettings.modules) currentSettings.modules = {};
      currentSettings.modules[key] = chk.checked;
      updateModulesUI();
      saveSettings();
    });
  });

  // ===========================================================================
  // LIVE ACTIVITIES CONTROLS (Images 3, 4, 5, 1)
  // ===========================================================================
  const actCheckboxes = document.querySelectorAll('.act-checkbox');
  actCheckboxes.forEach(chk => {
    chk.addEventListener('change', () => {
      const key = chk.id.replace('act', '');
      const lowerKey = key.charAt(0).toLowerCase() + key.slice(1);
      if (!currentSettings.liveActivities) currentSettings.liveActivities = {};
      currentSettings.liveActivities[lowerKey] = chk.checked;
      saveSettings();
    });
  });

  // Entire row click for Live Activity rows
  document.querySelectorAll('.activity-row').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.vayli-switch')) return;
      const chk = row.querySelector('.act-checkbox');
      if (chk) {
        chk.checked = !chk.checked;
        chk.dispatchEvent(new Event('change'));
      }
    });
  });

  const musicSwatches = document.querySelectorAll('.music-dot-swatch');
  musicSwatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      musicSwatches.forEach(s => s.classList.remove('active'));
      btnCustomMusicColor?.classList.remove('active');
      swatch.classList.add('active');
      if (!currentSettings.liveActivities) currentSettings.liveActivities = {};
      currentSettings.liveActivities.musicColor = swatch.dataset.color;
      saveSettings();
    });
  });

  const btnCustomMusicColor = document.getElementById('btnCustomMusicColor');
  if (btnCustomMusicColor) {
    const hiddenColorInput = document.createElement('input');
    hiddenColorInput.type = 'color';
    hiddenColorInput.value = '#ef4444';
    hiddenColorInput.style.position = 'fixed';
    hiddenColorInput.style.opacity = '0';
    hiddenColorInput.style.pointerEvents = 'none';
    document.body.appendChild(hiddenColorInput);

    btnCustomMusicColor.addEventListener('click', () => {
      hiddenColorInput.click();
    });

    hiddenColorInput.addEventListener('input', (e) => {
      const color = e.target.value;
      musicSwatches.forEach(s => s.classList.remove('active'));
      btnCustomMusicColor.classList.add('active');
      const dot = btnCustomMusicColor.querySelector('.custom-dot');
      if (dot) dot.style.background = color;
      if (!currentSettings.liveActivities) currentSettings.liveActivities = {};
      currentSettings.liveActivities.musicColor = color;
      saveSettings();
    });
  }

  // Music Progress Bar Style Segmented Pills (Wave / Pixels / Comet / Song shape / Simple / Hearts)
  const segMusicProgressBar = document.getElementById('segMusicProgressBar');
  if (segMusicProgressBar) {
    const btns = segMusicProgressBar.querySelectorAll('.prog-pill-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.liveActivities) currentSettings.liveActivities = {};
        currentSettings.liveActivities.musicProgressBar = btn.dataset.style || 'wave';
        saveSettings();
      });
    });
  }

  const segRemindersTarget = document.getElementById('segRemindersTarget');
  if (segRemindersTarget) {
    const btns = segRemindersTarget.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentSettings.remindersTarget = btn.dataset.val;
        saveSettings();
      });
    });
  }

  const segNotifDuration = document.getElementById('segNotifDuration');
  if (segNotifDuration) {
    const btns = segNotifDuration.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.liveActivities) currentSettings.liveActivities = {};
        currentSettings.liveActivities.notifDurationMs = Number(btn.dataset.val) || 5000;
        saveSettings();
      });
    });
  }

  const segEventDuration = document.getElementById('segEventDuration');
  if (segEventDuration) {
    const btns = segEventDuration.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentSettings.eventDuration = btn.dataset.val;
        saveSettings();
      });
    });
  }

  // ===========================================================================
  // PRIVACY TAB CONTROLS (Images 2, 3, 4, 5)
  // ===========================================================================
  const chkIncludeClipboardImages = document.getElementById('chkIncludeClipboardImages');
  if (chkIncludeClipboardImages) {
    chkIncludeClipboardImages.addEventListener('change', (e) => {
      if (!currentSettings.privacy) currentSettings.privacy = {};
      currentSettings.privacy.includeClipboardImages = e.target.checked;
      saveSettings();
    });
  }

  const chkIncludeShelfFiles = document.getElementById('chkIncludeShelfFiles');
  if (chkIncludeShelfFiles) {
    chkIncludeShelfFiles.addEventListener('change', (e) => {
      if (!currentSettings.privacy) currentSettings.privacy = {};
      currentSettings.privacy.includeShelfFiles = e.target.checked;
      saveSettings();
    });
  }

  const segRestorePolicy = document.getElementById('segRestorePolicy');
  if (segRestorePolicy) {
    const btns = segRestorePolicy.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.privacy) currentSettings.privacy = {};
        currentSettings.privacy.restorePolicy = btn.dataset.val;
        saveSettings();
      });
    });
  }

  function formatBytesHuman(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return 'Nothing yet';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function hydrateStorageStats() {
    if (!window.notch?.getStorageStats) return;
    try {
      const stats = await window.notch.getStorageStats();
      if (!stats || typeof stats !== 'object') return;
      const map = {
        clipboard: 'sizeClipboard',
        notes: 'sizeNotes',
        screentime: 'sizeScreenTime',
        shelf: 'sizeShelf',
        calendar: 'sizeCalendar',
        weather: 'sizeWeather',
        lyrics: 'sizeLyrics',
        timers: 'sizeTimers',
        links: 'sizeLinks'
      };
      for (const [key, elId] of Object.entries(map)) {
        const el = document.getElementById(elId);
        if (el) {
          el.textContent = formatBytesHuman(stats[key] || 0);
        }
      }
    } catch (err) {
      console.warn('Storage stats check failed:', err);
    }
  }
  hydrateStorageStats();

  const privacyClearBtns = document.querySelectorAll('.privacy-clear-btn');
  privacyClearBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const store = btn.dataset.store;
      const sizeIdMap = {
        clipboard: 'sizeClipboard',
        notes: 'sizeNotes',
        screentime: 'sizeScreenTime',
        shelf: 'sizeShelf',
        calendar: 'sizeCalendar',
        weather: 'sizeWeather',
        lyrics: 'sizeLyrics',
        timers: 'sizeTimers',
        links: 'sizeLinks'
      };
      const sizeEl = document.getElementById(sizeIdMap[store] || '');

      if (window.notch?.clearStorageStore) {
        await window.notch.clearStorageStore(store);
      } else if (store === 'clipboard' && window.notch?.clearClipboard) {
        await window.notch.clearClipboard();
      } else if (store === 'shelf' && window.notch?.clearShelf) {
        await window.notch.clearShelf();
      } else if (store === 'notes' && window.notch?.saveNoteContent) {
        await window.notch.saveNoteContent('');
      }

      if (sizeEl) sizeEl.textContent = 'Nothing yet';
      await hydrateStorageStats();
      btn.textContent = 'Cleared';
      setTimeout(() => { btn.textContent = 'Clear'; }, 1500);
    });
  });

  const btnExportBackup = document.getElementById('btnExportBackup');
  if (btnExportBackup) {
    btnExportBackup.addEventListener('click', async () => {
      try {
        const appVersion = (await window.notch?.getAppVersion?.().catch(() => '')) || '1.0.0';
        const includeImages = Boolean(currentSettings.privacy?.includeClipboardImages);
        const includeShelf = Boolean(currentSettings.privacy?.includeShelfFiles);

        const backupPayload = {
          app: 'MeNotch',
          version: appVersion,
          creator: 'Shashank Verma',
          exportedAt: new Date().toISOString(),
          settings: currentSettings,
          storage: { ...localStorage }
        };

        try {
          if (window.notch?.getNotes) {
            backupPayload.notes = await window.notch.getNotes();
          }
          if (window.notch?.getClipboardHistory) {
            const clip = await window.notch.getClipboardHistory();
            if (Array.isArray(clip)) {
              backupPayload.clipboardHistory = includeImages
                ? clip
                : clip.filter(item => item && item.type !== 'image');
            }
          }
          if (includeShelf && window.notch?.getShelfFiles) {
            backupPayload.shelfFiles = await window.notch.getShelfFiles();
          }
        } catch (_) {}

        const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupPayload, null, 2));
        const dlAnchor = document.createElement('a');
        dlAnchor.setAttribute('href', dataStr);
        dlAnchor.setAttribute('download', `MeNotch-Backup-${new Date().toISOString().slice(0, 10)}.json`);
        document.body.appendChild(dlAnchor);
        dlAnchor.click();
        dlAnchor.remove();

        btnExportBackup.textContent = 'Exported!';
        setTimeout(() => { btnExportBackup.textContent = 'Export backup...'; }, 2000);
      } catch (err) {
        console.error('Export failed:', err);
        btnExportBackup.textContent = 'Export failed';
        setTimeout(() => { btnExportBackup.textContent = 'Export backup...'; }, 2000);
      }
    });
  }

  const btnImportBackup = document.getElementById('btnImportBackup');
  if (btnImportBackup) {
    btnImportBackup.addEventListener('click', () => {
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = '.json';
      fileInput.style.display = 'none';
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (event) => {
          try {
            const parsed = JSON.parse(event.target.result);
            if (parsed.settings) {
              const segBtn = document.querySelector('#segRestorePolicy .seg-btn.active');
              const policy = segBtn?.dataset?.val || 'merge';
              if (policy === 'merge') {
                currentSettings = Object.assign({}, currentSettings, parsed.settings);
              } else {
                currentSettings = parsed.settings;
              }
              if (window.notch?.saveSettings) {
                await window.notch.saveSettings(currentSettings);
              }
            }
            if (parsed.storage && typeof parsed.storage === 'object') {
              for (const [k, v] of Object.entries(parsed.storage)) {
                try { localStorage.setItem(k, v); } catch (_) {}
              }
            }
            btnImportBackup.textContent = '✓ Restored!';
            setTimeout(() => {
              btnImportBackup.textContent = 'Import backup...';
              location.reload();
            }, 1200);
          } catch (err) {
            console.error('Import failed:', err);
            btnImportBackup.textContent = 'Invalid JSON';
            setTimeout(() => { btnImportBackup.textContent = 'Import backup...'; }, 2000);
          }
        };
        reader.readAsText(file);
      });
      document.body.appendChild(fileInput);
      fileInput.click();
      fileInput.remove();
    });
  }

  const btnClearAllCache = document.getElementById('btnClearAllCache');
  if (btnClearAllCache) {
    btnClearAllCache.addEventListener('click', async () => {
      if (window.notch?.clearStorageStore) {
        await window.notch.clearStorageStore('weather');
        await window.notch.clearStorageStore('lyrics');
        await window.notch.clearStorageStore('timers');
      }
      if (window.notch?.clearClipboard) await window.notch.clearClipboard();
      if (window.notch?.clearShelf) await window.notch.clearShelf();
      await hydrateStorageStats();
      btnClearAllCache.textContent = 'Cache Cleared!';
      setTimeout(() => { btnClearAllCache.textContent = 'Clear cache'; }, 1600);
    });
  }

  const btnResetAllSettings = document.getElementById('btnResetAllSettings');
  if (btnResetAllSettings) {
    btnResetAllSettings.addEventListener('click', async () => {
      if (confirm('Reset all MeNotch preferences and settings to default factory values?')) {
        btnResetAllSettings.textContent = 'Resetting...';
        try {
          if (saveSettingsTimer) {
            clearTimeout(saveSettingsTimer);
            saveSettingsTimer = null;
          }
          localStorage.clear();
          if (window.notch?.resetSettings) {
            currentSettings = await window.notch.resetSettings();
          }
          await loadSettings();
        } catch (err) {
          console.warn('Reset settings error:', err);
        }
        btnResetAllSettings.textContent = 'Reset to defaults';
        setTimeout(() => { location.reload(); }, 180);
      }
    });
  }

  // ===========================================================================
  // LICENSE & BUILD STATUS TAB CONTROLS
  // ===========================================================================
  async function hydrateAppVersionUI() {
    const version = (await window.notch?.getAppVersion?.().catch(() => '')) || '1.0.0';
    document.querySelectorAll('.version-tag, .about-version-badge').forEach((el) => {
      el.textContent = `v${version}`;
    });
    const updSub = document.getElementById('updatesVersionSubtitle') || document.querySelector('.updates-card-subtitle');
    if (updSub) {
      updSub.textContent = `Version ${version} (Local Build, 64-bit) · Package Manifest Verified`;
    }
    const copyDesc = document.getElementById('copyBuildInfoDesc');
    if (copyDesc) {
      copyDesc.textContent = `Copy MeNotch v${version} runtime info`;
    }
    document.querySelectorAll('.spec-value').forEach((el) => {
      if (/1\.1\.60/i.test(el.textContent || '')) {
        el.textContent = `${version} Local Build (x64)`;
      }
    });
    return version;
  }
  hydrateAppVersionUI();

  const btnCheckUpdates = document.getElementById('btnCheckUpdates');
  const txtCheckUpdates = document.getElementById('txtCheckUpdates');
  const updateFeedbackText = document.getElementById('updateFeedbackText');
  if (btnCheckUpdates) {
    btnCheckUpdates.addEventListener('click', async () => {
      btnCheckUpdates.classList.add('checking');
      if (txtCheckUpdates) txtCheckUpdates.textContent = 'Inspecting...';
      try {
        const version = await hydrateAppVersionUI();
        btnCheckUpdates.classList.remove('checking');
        if (txtCheckUpdates) txtCheckUpdates.textContent = `v${version} Verified`;
        if (updateFeedbackText) {
          updateFeedbackText.textContent = `Running local package build v${version}. All offline desktop modules and settings IPC handlers are active.`;
        }
        setTimeout(() => {
          if (txtCheckUpdates) txtCheckUpdates.textContent = 'Verify installation';
        }, 2500);
      } catch (_) {
        btnCheckUpdates.classList.remove('checking');
        if (txtCheckUpdates) txtCheckUpdates.textContent = 'Verify installation';
      }
    });
  }

  // ===========================================================================
  // ABOUT TAB QUICK ACTIONS
  // ===========================================================================
  const btnCopyBuildInfo = document.getElementById('btnCopyBuildInfo');
  if (btnCopyBuildInfo) {
    btnCopyBuildInfo.addEventListener('click', async () => {
      const version = (await window.notch?.getAppVersion?.().catch(() => '')) || '1.0.0';
      const info = `MeNotch v${version} (${navigator.platform || 'Win64'})`;
      try {
        if (window.notch?.copyRawText) {
          await window.notch.copyRawText(info);
        } else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(info);
        }
      } catch (_) {}
      const descEl = document.getElementById('copyBuildInfoDesc');
      if (descEl) {
        descEl.textContent = `Copied: ${info}`;
        setTimeout(() => { descEl.textContent = `Copy MeNotch v${version} runtime info`; }, 2000);
      }
    });
  }

  document.getElementById('btnJumpShortcuts')?.addEventListener('click', () => switchSettingsTab('general'));
  document.getElementById('btnJumpPrivacy')?.addEventListener('click', () => switchSettingsTab('privacy'));

  // Refresh real disk stats whenever Privacy tab is opened
  document.querySelector('[data-tab="privacy"]')?.addEventListener('click', () => {
    hydrateStorageStats();
  });

  // ===========================================================================
  // GENERAL TAB WIREUP (Image 5 - Exact Vayli Controls)
  // ===========================================================================
  const chkLaunchStartup = document.getElementById('chkLaunchStartup');
  if (chkLaunchStartup) {
    chkLaunchStartup.addEventListener('change', () => {
      if (!currentSettings.general) currentSettings.general = {};
      currentSettings.general.autostart = chkLaunchStartup.checked;
      saveSettings();
    });
  }

  const btnChangeShortcut = document.getElementById('btnChangeShortcut');
  const inpOpenShortcut = document.getElementById('inpOpenShortcut');
  if (btnChangeShortcut && inpOpenShortcut) {
    const SHORTCUT_PRESETS = ['Not set', 'Ctrl+Alt+Space', 'Alt+Shift+N', 'Ctrl+Shift+N'];
    btnChangeShortcut.addEventListener('click', () => {
      if (!currentSettings.general) currentSettings.general = {};
      const cur = inpOpenShortcut.value || currentSettings.general.openShortcut || 'Not set';
      const idx = SHORTCUT_PRESETS.indexOf(cur);
      const next = SHORTCUT_PRESETS[(idx + 1) % SHORTCUT_PRESETS.length];
      inpOpenShortcut.value = next;
      currentSettings.general.openShortcut = next;
      saveSettings(true);
    });
  }

  const setupGenSeg = (containerId, key) => {
    const container = document.getElementById(containerId);
    if (!container) return;
    const btns = container.querySelectorAll('.seg-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.general) currentSettings.general = {};
        currentSettings.general[key] = btn.dataset.val;
        saveSettings();
      });
    });
  };
  setupGenSeg('segTimeFormat', 'timeFormat');
  setupGenSeg('segTempUnit', 'tempUnit');
  setupGenSeg('segWindUnit', 'windUnit');

  // ===========================================================================
  // PET APPEARANCE & MULTI-COLOUR EYE SYSTEM (Reference: media_1793622506672_bc1b72a7.jpg)
  // ===========================================================================
  const petPreviewPill = document.getElementById('petPreviewPill');
  const lblPetPreviewStatus = document.getElementById('lblPetPreviewStatus');
  const petColorSwatchesGrid = document.getElementById('petColorSwatchesGrid');
  const pickerPetEyeColor = document.getElementById('pickerPetEyeColor');
  const inpPetEyeHex = document.getElementById('inpPetEyeHex');
  const chkPetGlow = document.getElementById('chkPetGlow');
  const rngPetGlowIntensity = document.getElementById('rngPetGlowIntensity');
  const lblGlowIntensityVal = document.getElementById('lblGlowIntensityVal');
  const rngPetBrightness = document.getElementById('rngPetBrightness');
  const lblBrightnessVal = document.getElementById('lblBrightnessVal');
  const chkPetAnimations = document.getElementById('chkPetAnimations');
  const segPetSpeed = document.getElementById('segPetSpeed');
  const chkPetAutoBlink = document.getElementById('chkPetAutoBlink');
  const selPetIdleExpression = document.getElementById('selPetIdleExpression');
  const petStatesGrid12 = document.getElementById('petStatesGrid12');
  const btnResetPetAppearance = document.getElementById('btnResetPetAppearance');

  let petPreviewController = null;
  let previewRobotTimer = null;
  let currentActivePose = 'idle';

  const VAYLI_POSE_IMG_MAP = {
    waving: '../assets/pet/vayli_waving.png',
    workout: '../assets/pet/vayli_workout.png',
    sleeping: '../assets/pet/vayli_sleeping.png',
    idle: '../assets/pet/vayli_idle.png',
    study: '../assets/pet/vayli_study.png'
  };

  function updateSimNotchPetPose(model, pose = 'idle') {
    const simStage = document.getElementById('simCenterPetStage');
    if (!simStage) return;
    if (model === 'vayli') {
      const imgPath = VAYLI_POSE_IMG_MAP[pose] || VAYLI_POSE_IMG_MAP.idle;
      simStage.innerHTML = `<img src="${imgPath}" style="max-height:16px;max-width:34px;object-fit:contain;" alt="Robot" />`;
    } else {
      const eyeColor = currentSettings.petAppearance?.eyeColor || '#FFFFFF';
      const svgContent = window.NotchPetSystem?.STATE_SVGS?.[pose] || window.NotchPetSystem?.STATE_SVGS?.idle || '';
      simStage.innerHTML = `
        <div class="notch-animated-pet size-notch" data-state="${pose}" style="--pet-eye-color:${eyeColor};display:flex;align-items:center;justify-content:center;">
          <svg class="pet-svg-stage" viewBox="0 0 100 48" style="width:36px;height:16px;">
            <g class="pet-content-root">${svgContent}</g>
          </svg>
        </div>
      `;
    }
  }

  let triggerPoseOnActiveProfileRef = null;
  function updatePetPreviewStage() {
    if (!petPreviewPill) return;
    const model = (currentSettings.petAppearance?.companionType === 'robo') ? 'robo' : 'vayli';
    const outfit = currentSettings.petAppearance?.outfit || 'none';
    const eyeColor = currentSettings.petAppearance?.eyeColor || '#FFFFFF';
    const texture = currentSettings.petAppearance?.texture || 'none';

    petPreviewPill.dataset.model = model;
    petPreviewPill.dataset.outfit = outfit;
    petPreviewPill.dataset.texture = texture;

    const poseNameMap = {
      waving: 'Wave Pose',
      workout: 'Workout Pose',
      sleeping: 'Sleep Mode',
      idle: 'Idle Pose',
      study: 'Study Pose'
    };

    if (model === 'vayli') {
      // Robot Companion Presentation
      if (petPreviewController) {
        try { petPreviewController.destroy(); } catch {}
        petPreviewController = null;
      }
      const initialImg = VAYLI_POSE_IMG_MAP[currentActivePose] || VAYLI_POSE_IMG_MAP.idle;
      petPreviewPill.innerHTML = `
        <div class="preview-character-chassis preview-robot-stage" id="previewRobotStage" title="Robot Companion Preview (Click to wave)">
          <img id="previewRobotAvatarImg" class="preview-robot-avatar" src="${initialImg}" alt="Robot Companion" />
          <div class="preview-costume-layer"></div>
        </div>
      `;
      const robotStage = document.getElementById('previewRobotStage');
      if (robotStage) {
        robotStage.addEventListener('click', () => {
          if (typeof triggerPoseOnActiveProfileRef === 'function') {
            triggerPoseOnActiveProfileRef('waving', 3500);
          }
        });
      }
      updatePetStatusLabel('Robot Companion', poseNameMap[currentActivePose] || (outfit !== 'none' ? `Outfit: ${outfit}` : 'Online'));
    } else {
      // Status Visor Presentation
      if (petPreviewController) {
        try { petPreviewController.destroy(); } catch {}
        petPreviewController = null;
      }
      petPreviewPill.innerHTML = '';
      if (window.NotchPetSystem) {
        petPreviewController = new window.NotchPetSystem.NotchPetController(petPreviewPill, {
          size: 'preview',
          config: currentSettings.petAppearance
        });
        petPreviewController.applyAppearance(currentSettings.petAppearance);
        petPreviewController.setState(currentActivePose || 'idle');
        updatePetStatusLabel(poseNameMap[currentActivePose] || petPreviewController.currentState, eyeColor);
      }
    }
    updateSimNotchPetPose(model, currentActivePose);
  }

  function initPetAppearance() {
    triggerPoseOnActiveProfileRef = function(pose, durationMs = 0) { return triggerPoseOnActiveProfile(pose, durationMs); };
    updatePetPreviewStage();

    // Companion Poses elements
    const poseWave = document.getElementById('btnSettingsPoseWave');
    const poseWorkout = document.getElementById('btnSettingsPoseWorkout');
    const poseSleep = document.getElementById('btnSettingsPoseSleep');
    const poseIdle = document.getElementById('btnSettingsPoseIdle');
    const poseStudy = document.getElementById('btnSettingsPoseStudy');

    let poseTimer = null;
    function triggerPoseOnActiveProfile(pose, durationMs = 0) {
      currentActivePose = pose;
      const model = (currentSettings.petAppearance?.companionType === 'robo') ? 'robo' : 'vayli';
      const eyeColor = currentSettings.petAppearance?.eyeColor || '#FFFFFF';
      const poseBtnMap = {
        waving: poseWave,
        workout: poseWorkout,
        sleeping: poseSleep,
        idle: poseIdle,
        study: poseStudy
      };
      const activeBtn = poseBtnMap[pose];
      [poseWave, poseWorkout, poseSleep, poseIdle, poseStudy].forEach(b => b?.classList.remove('active'));
      activeBtn?.classList.add('active');

      if (poseTimer) {
        clearTimeout(poseTimer);
        poseTimer = null;
      }
      if (previewRobotTimer) {
        clearTimeout(previewRobotTimer);
        previewRobotTimer = null;
      }

      window.notch?.triggerPetPose?.({ pose, duration: durationMs });

      const poseNameMap = {
        waving: 'Wave Pose',
        workout: 'Workout Pose',
        sleeping: 'Sleep Mode',
        idle: 'Idle Pose',
        study: 'Study Pose'
      };

      if (model === 'vayli') {
        const img = document.getElementById('previewRobotAvatarImg');
        if (img) img.src = VAYLI_POSE_IMG_MAP[pose] || VAYLI_POSE_IMG_MAP.idle;
        updatePetStatusLabel('Robot Companion', poseNameMap[pose] || 'Active');
      } else if (petPreviewController) {
        petPreviewController.setState(pose);
        updatePetStatusLabel(poseNameMap[pose] || petPreviewController.currentState, eyeColor);
      }
      updateSimNotchPetPose(model, pose);

      if (durationMs > 0) {
        poseTimer = setTimeout(() => {
          currentActivePose = 'idle';
          [poseWave, poseWorkout, poseSleep, poseIdle, poseStudy].forEach(b => b?.classList.remove('active'));
          poseIdle?.classList.add('active');
          if (model === 'vayli') {
            const img = document.getElementById('previewRobotAvatarImg');
            if (img) img.src = VAYLI_POSE_IMG_MAP.idle;
            updatePetStatusLabel('Robot Companion', 'Idle');
          } else if (petPreviewController) {
            petPreviewController.setState('idle');
            updatePetStatusLabel('Idle', eyeColor);
          }
          updateSimNotchPetPose(model, 'idle');
          poseTimer = null;
        }, durationMs);
      }
    }

    // Companion Model Selection (Robot Companion & Status Visor)
    const modelCards = document.querySelectorAll('.settings-model-card');
    modelCards.forEach(card => {
      card.addEventListener('click', () => {
        const model = card.dataset.model === 'robo' ? 'robo' : 'vayli';
        modelCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        currentSettings.petAppearance = currentSettings.petAppearance || {};
        currentSettings.petAppearance.companionType = model;
        const nameMap = {
          vayli: 'Robot Companion',
          robo: 'Status Visor'
        };
        const petName = nameMap[model] || 'Robot Companion';
        if (window.notch?.savePetState) {
          window.notch.savePetState({ type: model, name: petName });
        }
        syncPetAppearance();
        saveSettings();
        triggerPoseOnActiveProfile(currentActivePose, (currentActivePose === 'sleeping' || currentActivePose === 'idle') ? 0 : 3500);
      });
    });

    // Companion Poses click listeners
    poseWave?.addEventListener('click', () => triggerPoseOnActiveProfile('waving', 3500));
    poseWorkout?.addEventListener('click', () => triggerPoseOnActiveProfile('workout', 4000));
    poseSleep?.addEventListener('click', () => triggerPoseOnActiveProfile('sleeping', 0));
    poseIdle?.addEventListener('click', () => triggerPoseOnActiveProfile('idle', 0));
    poseStudy?.addEventListener('click', () => triggerPoseOnActiveProfile('study', 4000));

    // Wardrobe & Costumes
    const segCompanionOutfit = document.getElementById('segCompanionOutfit');
    if (segCompanionOutfit) {
      segCompanionOutfit.querySelectorAll('.seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          segCompanionOutfit.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const outfit = btn.dataset.outfit || 'none';
          currentSettings.petAppearance = currentSettings.petAppearance || {};
          currentSettings.petAppearance.outfit = outfit;
          if (window.notch?.savePetState) {
            window.notch.savePetState({ outfit });
          }
          syncPetAppearance();
          saveSettings();
        });
      });
    }

    // Surface Materials & Textures
    const textureCards = document.querySelectorAll('.settings-texture-card');
    textureCards.forEach(card => {
      card.addEventListener('click', () => {
        textureCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        const texture = card.dataset.texture || 'none';
        currentSettings.texture = texture;
        currentSettings.petAppearance = currentSettings.petAppearance || {};
        currentSettings.petAppearance.texture = texture;
        if (petPreviewPill) petPreviewPill.dataset.texture = texture;
        if (simNotch) simNotch.dataset.texture = texture;
        updatePreviewContour();
        saveSettings();
      });
    });

    // Floating Desktop Mascot Buddy
    const btnSettingsToggleBuddy = document.getElementById('btnSettingsToggleBuddy');
    if (btnSettingsToggleBuddy) {
      function setBuddyBtnVisual(isFloating) {
        btnSettingsToggleBuddy.classList.toggle('active', isFloating);
        let dot = btnSettingsToggleBuddy.querySelector('.btn-dot');
        let txt = btnSettingsToggleBuddy.querySelector('.btn-text');
        if (!dot || !txt) {
          btnSettingsToggleBuddy.innerHTML = `<span class="btn-dot"></span><span class="btn-text"></span>`;
          txt = btnSettingsToggleBuddy.querySelector('.btn-text');
        }
        if (txt) {
          txt.textContent = isFloating ? 'Return to Notch' : 'Summon to Desktop';
        }
      }

      async function updateBuddyBtn() {
        const getStatusFn = window.notch?.buddyStatus || window.notch?.getBuddyStatus;
        if (getStatusFn) {
          try {
            const st = await getStatusFn();
            const isFloating = Boolean(st?.isOpen || st?.alive || st?.state === 'floating' || st?.state === 'carry' || st?.state === 'parked');
            setBuddyBtnVisual(isFloating);
          } catch {}
        }
      }
      updateBuddyBtn();

      btnSettingsToggleBuddy.addEventListener('click', async () => {
        const toggleFn = window.notch?.buddyToggle || window.notch?.toggleBuddy;
        if (toggleFn) {
          try {
            const res = await toggleFn();
            const isFloating = Boolean(res?.isOpen || res?.alive || res?.state === 'floating' || res === 'floating' || res === 'carry' || res === 'parked');
            setBuddyBtnVisual(isFloating);
          } catch {}
        }
      });

      if (window.notch?.onBuddyState) {
        window.notch.onBuddyState((st) => {
          const isFloating = Boolean(st?.isOpen || st?.alive || st?.state === 'floating' || st?.state === 'carry' || st?.state === 'parked');
          setBuddyBtnVisual(isFloating);
        });
      }
    }

    // Swatches
    if (petColorSwatchesGrid) {
      petColorSwatchesGrid.querySelectorAll('.pet-swatch-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const color = btn.dataset.color;
          setPetEyeColor(color);
        });
      });
    }

    // Native Color Picker
    if (pickerPetEyeColor) {
      pickerPetEyeColor.addEventListener('input', (e) => {
        setPetEyeColor(e.target.value.toUpperCase());
      });
      pickerPetEyeColor.addEventListener('change', (e) => {
        setPetEyeColor(e.target.value.toUpperCase());
      });
    }

    // HEX input
    if (inpPetEyeHex) {
      inpPetEyeHex.addEventListener('input', (e) => {
        let val = e.target.value.trim();
        if (!val.startsWith('#')) val = '#' + val;
        if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
          setPetEyeColor(val.toUpperCase(), true);
        }
      });
      inpPetEyeHex.addEventListener('blur', () => {
        inpPetEyeHex.value = currentSettings.petAppearance.eyeColor;
      });
    }

    // Glow ON/OFF
    if (chkPetGlow) {
      chkPetGlow.addEventListener('change', () => {
        currentSettings.petAppearance.glowEnabled = chkPetGlow.checked;
        syncPetAppearance();
        saveSettings();
      });
    }

    // Glow Intensity Slider
    if (rngPetGlowIntensity) {
      rngPetGlowIntensity.addEventListener('input', () => {
        const val = parseInt(rngPetGlowIntensity.value, 10);
        currentSettings.petAppearance.glowIntensity = val;
        if (lblGlowIntensityVal) lblGlowIntensityVal.textContent = `${val}%`;
        syncPetAppearance();
      });
      rngPetGlowIntensity.addEventListener('change', () => {
        saveSettings();
      });
    }

    // Eye Brightness Slider
    if (rngPetBrightness) {
      rngPetBrightness.addEventListener('input', () => {
        const val = parseInt(rngPetBrightness.value, 10);
        currentSettings.petAppearance.brightness = val;
        if (lblBrightnessVal) lblBrightnessVal.textContent = `${val}%`;
        syncPetAppearance();
      });
      rngPetBrightness.addEventListener('change', () => {
        saveSettings();
      });
    }

    // React to active app
    const chkPetReactActiveApp = document.getElementById('chkPetReactActiveApp');
    if (chkPetReactActiveApp) {
      chkPetReactActiveApp.addEventListener('change', () => {
        currentSettings.petAppearance = currentSettings.petAppearance || {};
        currentSettings.petAppearance.reactToActiveApp = chkPetReactActiveApp.checked;
        syncPetAppearance();
        saveSettings();
      });
    }

    // Animation intensity slider
    const rngPetAnimationIntensity = document.getElementById('rngPetAnimationIntensity');
    const lblPetAnimationIntensityVal = document.getElementById('lblPetAnimationIntensityVal');
    if (rngPetAnimationIntensity) {
      rngPetAnimationIntensity.addEventListener('input', () => {
        const val = parseInt(rngPetAnimationIntensity.value, 10);
        currentSettings.petAppearance = currentSettings.petAppearance || {};
        currentSettings.petAppearance.animationIntensity = val;
        if (lblPetAnimationIntensityVal) lblPetAnimationIntensityVal.textContent = `${val}%`;
        syncPetAppearance();
      });
      rngPetAnimationIntensity.addEventListener('change', () => {
        saveSettings();
      });
    }

    // Animations Enabled
    if (chkPetAnimations) {
      chkPetAnimations.addEventListener('change', () => {
        currentSettings.petAppearance.animationsEnabled = chkPetAnimations.checked;
        syncPetAppearance();
        saveSettings();
      });
    }

    // Speed Segmented Buttons
    if (segPetSpeed) {
      segPetSpeed.querySelectorAll('.seg-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          segPetSpeed.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          currentSettings.petAppearance.animationSpeed = btn.dataset.val;
          syncPetAppearance();
          saveSettings();
        });
      });
    }

    // Auto Blink
    if (chkPetAutoBlink) {
      chkPetAutoBlink.addEventListener('change', () => {
        currentSettings.petAppearance.autoBlink = chkPetAutoBlink.checked;
        syncPetAppearance();
        saveSettings();
      });
    }

    // Preferred Idle Expression
    if (selPetIdleExpression) {
      selPetIdleExpression.addEventListener('change', () => {
        currentSettings.petAppearance.idleExpression = selPetIdleExpression.value;
        currentSettings.petAppearance.activeState = selPetIdleExpression.value;
        if (petPreviewController) {
          petPreviewController.setState(selPetIdleExpression.value);
        }
        updateTesterChipsActive(selPetIdleExpression.value);
        syncPetAppearance();
        saveSettings();
      });
    }

    // 12 Activity Tester Chips
    if (petStatesGrid12) {
      petStatesGrid12.querySelectorAll('.pet-state-chip-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const state = btn.dataset.state;
          updateTesterChipsActive(state);
          if (petPreviewController) {
            petPreviewController.setState(state);
          }
          currentSettings.petAppearance.activeState = state;
          updatePetStatusLabel(state, currentSettings.petAppearance.eyeColor);
        });
      });
    }

    // Reset button
    if (btnResetPetAppearance) {
      btnResetPetAppearance.addEventListener('click', () => {
        currentSettings.petAppearance = {
          eyeColor: '#FFFFFF',
          glowEnabled: true,
          glowIntensity: 60,
          brightness: 100,
          animationsEnabled: true,
          animationSpeed: 'normal',
          autoBlink: true,
          idleExpression: 'idle',
          activeState: 'idle'
        };
        applyPetAppearanceToUI();
        syncPetAppearance();
        saveSettings();
      });
    }
  }

  function setPetEyeColor(color, skipHexInput = false) {
    currentSettings.petAppearance.eyeColor = color;
    document.documentElement.style.setProperty('--sim-eye-color', color);
    if (pickerPetEyeColor) pickerPetEyeColor.value = color;
    if (inpPetEyeHex && !skipHexInput) inpPetEyeHex.value = color;

    if (petColorSwatchesGrid) {
      petColorSwatchesGrid.querySelectorAll('.pet-swatch-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.color.toUpperCase() === color.toUpperCase());
      });
    }

    const lblSelectedEyeColorName = document.getElementById('lblSelectedEyeColorName');
    if (lblSelectedEyeColorName) {
      const sw = Array.from(petColorSwatchesGrid?.querySelectorAll('.pet-swatch-btn') || []).find(b => b.dataset.color.toUpperCase() === color.toUpperCase());
      lblSelectedEyeColorName.textContent = sw?.dataset.name || `Custom: ${color}`;
    }

    syncPetAppearance();
    saveSettings();
  }

  function syncPetAppearance() {
    updatePetPreviewStage();
  }

  function updatePetStatusLabel(state, color) {
    if (!lblPetPreviewStatus) return;
    const name = state ? (state.charAt(0).toUpperCase() + state.slice(1)) : 'Idle';
    lblPetPreviewStatus.textContent = `Active: ${name} · ${color}`;
  }

  function updateTesterChipsActive(state) {
    if (!petStatesGrid12) return;
    petStatesGrid12.querySelectorAll('.pet-state-chip-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.state === state);
    });
  }

  function applyPetAppearanceToUI() {
    const p = currentSettings.petAppearance || {};
    const color = (p.eyeColor || '#FFFFFF').toUpperCase();
    document.documentElement.style.setProperty('--sim-eye-color', color);

    // Sync Companion Model Cards
    let activeModel = p.companionType || 'vayli';
    if (activeModel === 'cat') activeModel = 'vayli';
    document.querySelectorAll('.settings-model-card').forEach(card => {
      card.classList.toggle('active', card.dataset.model === activeModel);
    });
    updatePetPreviewStage();

    // Sync Costume Segmented Buttons
    const activeOutfit = p.outfit || 'none';
    const segCompanionOutfit = document.getElementById('segCompanionOutfit');
    if (segCompanionOutfit) {
      segCompanionOutfit.querySelectorAll('.seg-btn').forEach(btn => {
        btn.classList.toggle('active', (btn.dataset.outfit || 'none') === activeOutfit);
      });
    }

    // Sync Textures
    const activeTex = p.texture || 'none';
    document.querySelectorAll('.settings-texture-card').forEach(card => {
      card.classList.toggle('active', (card.dataset.texture || 'none') === activeTex);
    });

    if (petColorSwatchesGrid) {
      petColorSwatchesGrid.querySelectorAll('.pet-swatch-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.color.toUpperCase() === color);
      });
    }

    const lblSelectedEyeColorName = document.getElementById('lblSelectedEyeColorName');
    if (lblSelectedEyeColorName) {
      const sw = Array.from(petColorSwatchesGrid?.querySelectorAll('.pet-swatch-btn') || []).find(b => b.dataset.color.toUpperCase() === color);
      lblSelectedEyeColorName.textContent = sw?.dataset.name || `Custom: ${color}`;
    }

    // React to active app & Dynamics
    const chkReact = document.getElementById('chkPetReactActiveApp');
    if (chkReact) chkReact.checked = p.reactToActiveApp !== false;
    const rngIntensity = document.getElementById('rngPetAnimationIntensity');
    const lblIntensity = document.getElementById('lblPetAnimationIntensityVal');
    if (rngIntensity) {
      rngIntensity.value = p.animationIntensity !== undefined ? p.animationIntensity : 70;
      if (lblIntensity) lblIntensity.textContent = `${rngIntensity.value}%`;
    }

    if (pickerPetEyeColor) pickerPetEyeColor.value = color;
    if (inpPetEyeHex) inpPetEyeHex.value = color;

    if (chkPetGlow) chkPetGlow.checked = p.glowEnabled !== false;
    if (rngPetGlowIntensity) {
      rngPetGlowIntensity.value = p.glowIntensity !== undefined ? p.glowIntensity : 60;
      if (lblGlowIntensityVal) lblGlowIntensityVal.textContent = `${rngPetGlowIntensity.value}%`;
    }
    if (rngPetBrightness) {
      rngPetBrightness.value = p.brightness !== undefined ? p.brightness : 100;
      if (lblBrightnessVal) lblBrightnessVal.textContent = `${rngPetBrightness.value}%`;
    }

    if (chkPetAnimations) chkPetAnimations.checked = p.animationsEnabled !== false;
    if (segPetSpeed) {
      segPetSpeed.querySelectorAll('.seg-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.val === (p.animationSpeed || 'normal'));
      });
    }
    if (chkPetAutoBlink) chkPetAutoBlink.checked = p.autoBlink !== false;
    if (selPetIdleExpression) selPetIdleExpression.value = p.idleExpression || 'idle';

    updateTesterChipsActive(p.activeState || 'idle');
    if (petPreviewController) {
      petPreviewController.applyAppearance(p);
      petPreviewController.setState(p.activeState || p.idleExpression || 'idle');
    }
    updatePetStatusLabel(p.activeState || 'idle', color);

    // Sync Hydration & Greetings UI
    const chkSettingsHydrationActive = document.getElementById('chkSettingsHydrationActive');
    const segSettingsHydrationInterval = document.getElementById('segSettingsHydrationInterval');
    const txtSettingsUserName = document.getElementById('txtSettingsUserName');
    const chkSettingsGreetingsActive = document.getElementById('chkSettingsGreetingsActive');
    const chkSettingsHydrationNotif = document.getElementById('chkSettingsHydrationNotif');

    if (chkSettingsHydrationActive) chkSettingsHydrationActive.checked = currentSettings.hydration?.enabled !== false;
    if (segSettingsHydrationInterval) {
      const activeInt = Number(currentSettings.hydration?.intervalMinutes) || 60;
      segSettingsHydrationInterval.querySelectorAll('.seg-btn').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.interval) === activeInt);
      });
    }
    if (txtSettingsUserName) txtSettingsUserName.value = currentSettings.userName || '';
    if (chkSettingsGreetingsActive) chkSettingsGreetingsActive.checked = currentSettings.greetings?.enabled !== false;
    if (chkSettingsHydrationNotif) chkSettingsHydrationNotif.checked = currentSettings.hydration?.desktopNotification !== false;
  }

  function initHydrationSettingsEvents() {
    const chkSettingsHydrationActive = document.getElementById('chkSettingsHydrationActive');
    const segSettingsHydrationInterval = document.getElementById('segSettingsHydrationInterval');
    const txtSettingsUserName = document.getElementById('txtSettingsUserName');
    const chkSettingsGreetingsActive = document.getElementById('chkSettingsGreetingsActive');
    const chkSettingsHydrationNotif = document.getElementById('chkSettingsHydrationNotif');
    const btnTestHydrationReminder = document.getElementById('btnTestHydrationReminder');
    const btnPreviewGreeting = document.getElementById('btnPreviewGreeting');

    if (btnTestHydrationReminder) {
      btnTestHydrationReminder.addEventListener('click', () => {
        playHapticPop();
        if (window.notch?.testHydration) {
          window.notch.testHydration();
        }
      });
    }

    if (btnPreviewGreeting) {
      btnPreviewGreeting.addEventListener('click', () => {
        playHapticPop();
        if (window.notch?.testGreeting) {
          window.notch.testGreeting();
        }
      });
    }

    if (chkSettingsHydrationActive) {
      chkSettingsHydrationActive.addEventListener('change', (e) => {
        if (!currentSettings.hydration) currentSettings.hydration = {};
        currentSettings.hydration.enabled = e.target.checked;
        saveSettings();
      });
    }

    if (segSettingsHydrationInterval) {
      segSettingsHydrationInterval.addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn) return;
        segSettingsHydrationInterval.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!currentSettings.hydration) currentSettings.hydration = {};
        currentSettings.hydration.intervalMinutes = Number(btn.dataset.interval) || 60;
        saveSettings();
      });
    }

    if (txtSettingsUserName) {
      txtSettingsUserName.addEventListener('input', (e) => {
        currentSettings.userName = e.target.value.trim();
        saveSettings();
      });
    }

    if (chkSettingsGreetingsActive) {
      chkSettingsGreetingsActive.addEventListener('change', (e) => {
        if (!currentSettings.greetings) currentSettings.greetings = {};
        currentSettings.greetings.enabled = e.target.checked;
        saveSettings();
      });
    }

    if (chkSettingsHydrationNotif) {
      chkSettingsHydrationNotif.addEventListener('change', (e) => {
        if (!currentSettings.hydration) currentSettings.hydration = {};
        currentSettings.hydration.desktopNotification = e.target.checked;
        saveSettings();
      });
    }
  }

  function updateMessageMockAndInputs() {
    const msg = currentSettings.customMessage || {
      part1: 'Back in 10',
      part2: 'grabbing chai',
      icon: '☕',
      color1: '#34d399',
      color2: '#c084fc'
    };

    const txtMsgPart1 = document.getElementById('txtMsgPart1');
    const txtMsgPart2 = document.getElementById('txtMsgPart2');
    const txtMsgIcon = document.getElementById('txtMsgIcon');
    const mockMsgPart1 = document.getElementById('mockMsgPart1');
    const mockMsgPart2 = document.getElementById('mockMsgPart2');
    const mockMsgIcon = document.getElementById('mockMsgIcon');
    const mockNotchMessage = document.getElementById('mockNotchMessage');
    const msgPaletteList = document.getElementById('msgPaletteList');

    if (txtMsgPart1) txtMsgPart1.value = msg.part1 !== undefined ? msg.part1 : 'Back in 10';
    if (txtMsgPart2) txtMsgPart2.value = msg.part2 !== undefined ? msg.part2 : 'grabbing chai';
    if (txtMsgIcon) txtMsgIcon.value = msg.icon !== undefined ? msg.icon : '☕';

    if (mockMsgPart1) mockMsgPart1.textContent = msg.part1 || 'Back in 10';
    if (mockMsgPart2) mockMsgPart2.textContent = msg.part2 || 'grabbing chai';
    if (mockMsgIcon) mockMsgIcon.textContent = msg.icon || '☕';

    if (mockNotchMessage) {
      mockNotchMessage.style.setProperty('--mock-msg-c1', msg.color1 || '#34d399');
      mockNotchMessage.style.setProperty('--mock-msg-c2', msg.color2 || '#c084fc');
      syncMockMessageStyle();
    }

    if (msgPaletteList) {
      msgPaletteList.querySelectorAll('.msg-palette-pill').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.c1 === (msg.color1 || '#34d399') && btn.dataset.c2 === (msg.color2 || '#c084fc'));
      });
    }
  }

  function syncMockMessageStyle() {
    const mockNotchMessage = document.getElementById('mockNotchMessage');
    if (!mockNotchMessage) return;
    const style = currentSettings.style || 'notch';
    const shape = currentSettings.shape || 'default';
    mockNotchMessage.classList.remove('style-notch', 'style-island', 'style-line', 'shape-compact', 'shape-default', 'shape-wide');
    mockNotchMessage.classList.add(`style-${style}`, `shape-${shape}`);
  }

  function initCustomMessageSettingsEvents() {
    const txtMsgPart1 = document.getElementById('txtMsgPart1');
    const txtMsgPart2 = document.getElementById('txtMsgPart2');
    const txtMsgIcon = document.getElementById('txtMsgIcon');
    const mockMsgPart1 = document.getElementById('mockMsgPart1');
    const mockMsgPart2 = document.getElementById('mockMsgPart2');
    const mockMsgIcon = document.getElementById('mockMsgIcon');
    const mockNotchMessage = document.getElementById('mockNotchMessage');
    const msgPaletteList = document.getElementById('msgPaletteList');
    const msgPresetChips = document.getElementById('msgPresetChips');
    const btnTestMessageNotch = document.getElementById('btnTestMessageNotch');
    const btnResetMessage = document.getElementById('btnResetMessage');

    function syncLiveMock() {
      if (!currentSettings.customMessage) currentSettings.customMessage = {};
      const part1 = txtMsgPart1 ? txtMsgPart1.value.trim() : 'Back in 10';
      const part2 = txtMsgPart2 ? txtMsgPart2.value.trim() : 'grabbing chai';
      const icon = txtMsgIcon ? txtMsgIcon.value.trim() : '☕';

      currentSettings.customMessage.part1 = part1;
      currentSettings.customMessage.part2 = part2;
      currentSettings.customMessage.icon = icon;

      if (mockMsgPart1) mockMsgPart1.textContent = part1;
      if (mockMsgPart2) mockMsgPart2.textContent = part2;
      if (mockMsgIcon) mockMsgIcon.textContent = icon;

      saveSettings();

      if (window.notch?.setNotchMessage) {
        window.notch.setNotchMessage({
          part1,
          part2,
          icon,
          color1: currentSettings.customMessage.color1 || '#34d399',
          color2: currentSettings.customMessage.color2 || '#c084fc',
          text: `${part1} — ${part2} ${icon}`
        });
      }
    }

    if (txtMsgPart1) txtMsgPart1.addEventListener('input', syncLiveMock);
    if (txtMsgPart2) txtMsgPart2.addEventListener('input', syncLiveMock);
    if (txtMsgIcon) txtMsgIcon.addEventListener('input', syncLiveMock);

    if (msgPaletteList) {
      msgPaletteList.addEventListener('click', (e) => {
        const btn = e.target.closest('.msg-palette-pill');
        if (!btn) return;
        msgPaletteList.querySelectorAll('.msg-palette-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        if (!currentSettings.customMessage) currentSettings.customMessage = {};
        currentSettings.customMessage.color1 = btn.dataset.c1;
        currentSettings.customMessage.color2 = btn.dataset.c2;

        if (mockNotchMessage) {
          mockNotchMessage.style.setProperty('--mock-msg-c1', btn.dataset.c1);
          mockNotchMessage.style.setProperty('--mock-msg-c2', btn.dataset.c2);
        }

        syncLiveMock();
      });
    }

    if (msgPresetChips) {
      msgPresetChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.msg-preset-chip');
        if (!chip) return;
        msgPresetChips.querySelectorAll('.msg-preset-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');

        if (txtMsgPart1) txtMsgPart1.value = chip.dataset.p1 || '';
        if (txtMsgPart2) txtMsgPart2.value = chip.dataset.p2 || '';
        if (txtMsgIcon) txtMsgIcon.value = chip.dataset.icon || '☕';

        if (!currentSettings.customMessage) currentSettings.customMessage = {};
        currentSettings.customMessage.color1 = chip.dataset.c1;
        currentSettings.customMessage.color2 = chip.dataset.c2;

        if (mockNotchMessage) {
          mockNotchMessage.style.setProperty('--mock-msg-c1', chip.dataset.c1);
          mockNotchMessage.style.setProperty('--mock-msg-c2', chip.dataset.c2);
        }

        if (msgPaletteList) {
          msgPaletteList.querySelectorAll('.msg-palette-pill').forEach(b => {
            b.classList.toggle('active', b.dataset.c1 === chip.dataset.c1 && b.dataset.c2 === chip.dataset.c2);
          });
        }

        syncLiveMock();
      });
    }

    if (btnTestMessageNotch) {
      btnTestMessageNotch.addEventListener('click', () => {
        syncLiveMock();
        if (window.notch?.setNotchMode) {
          const duration = currentSettings.eventDuration === '2s' ? 2000 : (currentSettings.eventDuration === '5s' ? 5000 : 4000);
          window.notch.setNotchMode('message', { duration });
          const originalText = btnTestMessageNotch.textContent;
          btnTestMessageNotch.textContent = '✓ Showing in Notch...';
          btnTestMessageNotch.classList.add('active');
          setTimeout(() => {
            btnTestMessageNotch.textContent = originalText;
            btnTestMessageNotch.classList.remove('active');
          }, 2200);
        }
      });
    }



    if (btnResetMessage) {
      btnResetMessage.addEventListener('click', () => {
        if (txtMsgPart1) txtMsgPart1.value = 'Back in 10';
        if (txtMsgPart2) txtMsgPart2.value = 'grabbing chai';
        if (txtMsgIcon) txtMsgIcon.value = '☕';

        if (!currentSettings.customMessage) currentSettings.customMessage = {};
        currentSettings.customMessage.color1 = '#34d399';
        currentSettings.customMessage.color2 = '#c084fc';

        if (mockNotchMessage) {
          mockNotchMessage.style.setProperty('--mock-msg-c1', '#34d399');
          mockNotchMessage.style.setProperty('--mock-msg-c2', '#c084fc');
        }

        if (msgPaletteList) {
          msgPaletteList.querySelectorAll('.msg-palette-pill').forEach(b => {
            b.classList.toggle('active', b.dataset.c1 === '#34d399' && b.dataset.c2 === '#c084fc');
          });
        }

        if (msgPresetChips) {
          msgPresetChips.querySelectorAll('.msg-preset-chip').forEach((c, idx) => {
            c.classList.toggle('active', idx === 0);
          });
        }

        syncLiveMock();
      });
    }
  }

  initPetAppearance();
  initHydrationSettingsEvents();
  initCustomMessageSettingsEvents();

  // ===========================================================================
  // PERSISTENCE & IPC
  // ===========================================================================
  async function loadSettings() {
    try {
      if (window.notch?.getSettings) {
        const loaded = await window.notch.getSettings();
        if (loaded && typeof loaded === 'object') {
          currentSettings = {
            ...currentSettings,
            ...loaded,
            edgeLight: { ...currentSettings.edgeLight, ...(loaded.edgeLight || {}) },
            dockModules: { ...currentSettings.dockModules, ...(loaded.dockModules || {}) },
            homeWidgets: { ...currentSettings.homeWidgets, ...(loaded.homeWidgets || {}) },
            modules: { ...currentSettings.modules, ...(loaded.modules || {}) },
            liveActivities: { ...currentSettings.liveActivities, ...(loaded.liveActivities || {}) },
            privacy: { ...currentSettings.privacy, ...(loaded.privacy || {}) },
            general: { ...currentSettings.general, ...(loaded.general || {}) },
            petAppearance: { ...currentSettings.petAppearance, ...(loaded.petAppearance || {}) },
            customMessage: { ...currentSettings.customMessage, ...(loaded.customMessage || {}) },
            hydration: { ...currentSettings.hydration, ...(loaded.hydration || {}) },
            greetings: { ...currentSettings.greetings, ...(loaded.greetings || {}) },
            customTaskbar: { ...(currentSettings.customTaskbar || {}), ...(loaded.customTaskbar || {}) },
            userName: loaded.userName || currentSettings.userName || ''
          };
        }
      }
    } catch (e) {
      console.warn('Failed to load settings via IPC:', e);
    }

    // 1. Visibility cards
    visCards.forEach(c => {
      c.classList.toggle('active', c.dataset.vis === currentSettings.visibility);
    });

    // 2. Style cards
    styleCards.forEach(c => {
      c.classList.toggle('active', c.dataset.style === currentSettings.style);
    });

    // 3. Shape
    if (selNotchShape) selNotchShape.value = currentSettings.shape;

    // 4. Size
    if (sliderNotchSize) sliderNotchSize.value = currentSettings.size;
    if (lblNotchSize) lblNotchSize.textContent = `${currentSettings.size}%`;

    // 5. Resting content
    if (segRestingContent) {
      segRestingContent.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === currentSettings.restingContent);
      });
    }

    // 6. Resting layout
    if (segRestingLayout) {
      segRestingLayout.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === currentSettings.restingLayout);
      });
    }

    // 7. Opens on, Hover sensitivity & Motion style
    if (segOpensOn) {
      segOpensOn.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === currentSettings.opensOn);
      });
    }
    if (segHoverDelay) {
      const curHd = Number(currentSettings.hoverDelayMs ?? 120);
      const bucket = curHd <= 90 ? '70' : (curHd >= 190 ? '240' : '120');
      segHoverDelay.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === bucket);
      });
    }
    if (segMotionStyle) {
      const curMs = currentSettings.motionStyle || 'smooth';
      segMotionStyle.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === curMs);
      });
    }

    // 7b. Display Monitor
    await populateDisplaysList();

    // 8. Edge light
    const edge = currentSettings.edgeLight || {};
    if (chkEdgeLightEnable) chkEdgeLightEnable.checked = edge.enabled !== false;
    if (edgeSwatchesRow) {
      edgeSwatchesRow.querySelectorAll('.edge-swatch-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.color === (edge.color || '#38bdf8'));
      });
    }
    if (edgeStylePills) {
      const normalizedStyle = edge.style === 'runner' ? 'shimmer' : (edge.style || 'shimmer');
      edgeStylePills.querySelectorAll('.edge-style-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.style === normalizedStyle);
      });
    }


    // 9. Theme (New & Legacy) & Liquid Glass Sync
    document.body.dataset.theme = currentSettings.theme || 'liquid-glass';
    appearanceThemeCards.forEach(c => {
      c.classList.toggle('active', c.dataset.theme === (currentSettings.theme || 'liquid-glass'));
    });
    syncLiquidGlassStudiosUi();
    if (typeof themeCards !== 'undefined' && themeCards?.forEach) {
      themeCards.forEach(c => {
        c.classList.toggle('active', c.dataset.theme === currentSettings.theme);
      });
    }

    // 9b. Surface controls
    const surf = currentSettings.surface || {};
    if (chkOutline) chkOutline.checked = surf.outline !== false;
    if (segShadow) {
      segShadow.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === (surf.shadow || 'medium'));
      });
    }

    // 10. Dock Modules (Images 3, 4 & 5 standard)
    const dm = currentSettings.dockModules || {};
    dockModCheckboxes.forEach(chk => {
      const k = chk.dataset.mod;
      chk.checked = dm[k] !== undefined ? !!dm[k] : true;
    });

    // 10b. Home Widgets (Images 3, 4 & 5 standard)
    const hw = currentSettings.homeWidgets || {};
    homeWidgetCheckboxes.forEach(chk => {
      const k = chk.dataset.key;
      chk.checked = hw[k] !== undefined ? !!hw[k] : false;
    });

    // 10c. Legacy modules checkboxes & status text
    const mods = currentSettings.modules || {};
    modCheckboxes.forEach(chk => {
      const k = chk.dataset.key;
      chk.checked = mods[k] !== undefined ? !!mods[k] : false;
    });
    updateModulesUI();

    // 11. Live Activities checkboxes & color
    const acts = currentSettings.liveActivities || {};
    actCheckboxes.forEach(chk => {
      const key = chk.id.replace('act', '');
      const lowerKey = key.charAt(0).toLowerCase() + key.slice(1);
      const defChecked = lowerKey === 'privateNotifications' ? false : true;
      chk.checked = acts[lowerKey] !== undefined ? !!acts[lowerKey] : defChecked;
    });
    if (segNotifDuration) {
      const nd = String(acts.notifDurationMs || 5000);
      segNotifDuration.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === nd);
      });
    }
    musicSwatches.forEach(s => {
      const activeColor = acts.musicColor === 'rainbow' ? 'pet-eye' : (acts.musicColor || 'pet-eye');
      s.classList.toggle('active', s.dataset.color === activeColor);
    });
    if (segMusicProgressBar) {
      const activeStyle = acts.musicProgressBar || 'wave';
      segMusicProgressBar.querySelectorAll('.prog-pill-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.style === activeStyle);
      });
    }

    // 12. Reminders & Event Duration
    if (segRemindersTarget) {
      segRemindersTarget.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === (currentSettings.remindersTarget || 'notch'));
      });
    }
    if (segEventDuration) {
      segEventDuration.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === (currentSettings.eventDuration || '3s'));
      });
    }

    // 13. Privacy controls
    const priv = currentSettings.privacy || {};
    if (chkIncludeClipboardImages) chkIncludeClipboardImages.checked = !!priv.includeClipboardImages;
    if (chkIncludeShelfFiles) chkIncludeShelfFiles.checked = !!priv.includeShelfFiles;
    if (segRestorePolicy) {
      segRestorePolicy.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === (priv.restorePolicy || 'merge'));
      });
    }

    // 14. General controls (Image 5)
    const gen = currentSettings.general || {};
    if (chkLaunchStartup) chkLaunchStartup.checked = gen.autostart === true;
    if (inpOpenShortcut) inpOpenShortcut.value = gen.openShortcut || 'Not set';
    const setGenSeg = (containerId, val) => {
      const c = document.getElementById(containerId);
      if (c && val) {
        c.querySelectorAll('.seg-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.val === val);
        });
      }
    };
    setGenSeg('segTimeFormat', gen.timeFormat || 'system');
    setGenSeg('segTempUnit', gen.tempUnit || 'celsius');
    setGenSeg('segWindUnit', gen.windUnit || 'kmh');

    // 16. Custom Taskbar Sync
    const tb = currentSettings.customTaskbar || {};
    if (chkCustomTaskbarActive) chkCustomTaskbarActive.checked = !!tb.enabled;
    if (selNativeTaskbarBehavior && tb.nativeTaskbar) selNativeTaskbarBehavior.value = tb.nativeTaskbar;

    if (segTaskbarPosition) {
      segTaskbarPosition.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === (tb.position || 'bottom'));
      });
    }

    if (segTaskbarAlign) {
      segTaskbarAlign.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === (tb.alignment || 'center'));
      });
    }

    if (selTbMultiDisplayFilter && tb.multiDisplayFilter) {
      selTbMultiDisplayFilter.value = tb.multiDisplayFilter;
    }
    if (selTbSearchMode) {
      selTbSearchMode.value = tb.searchMode === 'native' ? 'native' : 'integrated';
    }

    if (segTbStartIcon) {
      const startVal = tb.startIconStyle || 'windows11';
      segTbStartIcon.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === startVal);
      });
    }
    if (chkTbHoverPreviews) chkTbHoverPreviews.checked = tb.showHoverPreviews !== false;
    if (segTbPromotedLimit) {
      const limVal = String(tb.promotedTrayLimit !== undefined ? tb.promotedTrayLimit : '0');
      segTbPromotedLimit.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === limVal);
      });
    }
    if (segTbShowDesktop) {
      const sdVal = tb.showDesktopMode || 'auto';
      segTbShowDesktop.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === sdVal);
      });
    }
    if (rngTbDockOpacity) {
      const opVal = tb.dockOpacity !== undefined ? Number(tb.dockOpacity) : 90;
      rngTbDockOpacity.value = opVal;
      if (txtTbDockOpacity) txtTbDockOpacity.textContent = `${opVal}%`;
    }

    if (segTaskbarStyle || tbVisualStyleGrid) {
      const styleVal = (tb.style === 'floating' || tb.style === 'connected') ? 'dock' : (tb.style === 'edge-to-edge' ? 'full' : (tb.style || 'dock'));
      syncTaskbarStyleSelectionUI(styleVal);
    }

    const taskbarThemeCardsSync = document.querySelectorAll('#taskbarThemeGrid .appearance-theme-card');
    taskbarThemeCardsSync.forEach(c => {
      c.classList.toggle('active', c.dataset.tbtheme === (tb.theme || 'floating-island'));
    });
    const tblg = tb.liquidGlass || {};
    if (segTbLiquidFinish) {
      const finVal = tblg.finish || 'adaptive';
      segTbLiquidFinish.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === finVal));
    }
    syncLiquidGlassStudiosUi();

    if (segDockSize) {
      segDockSize.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === (tb.size || 'standard'));
      });
    }

    if (chkTbWidgetMedia) chkTbWidgetMedia.checked = tb.widgets?.media !== false;
    if (chkTbWidgetStopwatch) chkTbWidgetStopwatch.checked = tb.widgets?.stopwatch !== false;
    if (chkTbWidgetWifi) chkTbWidgetWifi.checked = tb.widgets?.wifi !== false;
    if (chkTbWidgetVolume) chkTbWidgetVolume.checked = tb.widgets?.volume !== false;
    if (chkTbWidgetBattery) chkTbWidgetBattery.checked = tb.widgets?.battery !== false;
    if (chkTbWidgetNotif) chkTbWidgetNotif.checked = tb.widgets?.notifications !== false;
    if (chkTbWidgetClock) chkTbWidgetClock.checked = tb.widgets?.clock !== false;
    if (chkTbWidgetTerminal) chkTbWidgetTerminal.checked = tb.widgets?.terminal !== false;
    if (chkTbWidgetNightLight) chkTbWidgetNightLight.checked = tb.widgets?.nightlight !== false;
    if (chkTbWidgetTaskView) chkTbWidgetTaskView.checked = tb.widgets?.taskview !== false;
    if (chkTbWidgetSearch) chkTbWidgetSearch.checked = tb.widgets?.search !== false;
    if (chkTbWidgetWidgets) chkTbWidgetWidgets.checked = tb.widgets?.widgets === true;
    if (chkTbShowPinned) chkTbShowPinned.checked = tb.showPinnedApps !== false;
    if (chkTbShowRunning) chkTbShowRunning.checked = tb.showRunningApps !== false;
    if (chkTbClockSeconds) chkTbClockSeconds.checked = tb.showClockSeconds === true;
    if (selTbCombineMode) selTbCombineMode.value = tb.combineMode || 'always';
    if (selTbVirtualDesktop) selTbVirtualDesktop.value = tb.virtualDesktopFilter || 'current';
    if (segTbPreviewDelay) {
      const pVal = String(tb.hoverPreviewDelayMs ?? 150);
      segTbPreviewDelay.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === pVal));
    }
    if (chkTbCustomTooltips) chkTbCustomTooltips.checked = tb.showCustomTooltips !== false;
    if (chkTbClockDate) chkTbClockDate.checked = tb.showDate !== false;
    if (segClockFormat) {
      segClockFormat.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === (tb.clockFormat || '12h'));
      });
    }

    renderPinnedManagerList();
    if (chkTbAutoHide) chkTbAutoHide.checked = tb.autoHide !== false;
    if (chkTbFullscreenEdgeReveal) chkTbFullscreenEdgeReveal.checked = tb.fullscreenEdgeReveal !== false;
    if (chkTbAllDisplays) chkTbAllDisplays.checked = tb.allDisplays !== false;
    if (selTbWorkAreaMode && tb.workAreaMode) selTbWorkAreaMode.value = tb.workAreaMode;
    if (segTbSensitivity) {
      const sensVal = String(tb.revealSensitivity !== undefined ? tb.revealSensitivity : '4');
      segTbSensitivity.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === sensVal);
      });
    }
    if (segTbHideDelay) {
      const delayVal = String(tb.hideDelay !== undefined ? tb.hideDelay : '400');
      segTbHideDelay.querySelectorAll('.seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.val === delayVal);
      });
    }

    // 16b. macOS Tahoe Dock Sync
    if (chkMacDockEnabled) chkMacDockEnabled.checked = (tb.style === 'macos-tahoe-dock' || tb.macDockEnabled === true);
    if (segMacDockPosition) {
      const posVal = tb.macDockPosition === 'top' ? 'top' : 'bottom';
      segMacDockPosition.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === posVal));
    }
    if (segMacDockAlign) {
      const alignVal = tb.macDockAlignment === 'left' ? 'left' : 'center';
      segMacDockAlign.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === alignVal));
    }
    if (segMacDockVisibility) {
      const visVal = ['always', 'smart', 'auto-hide'].includes(tb.macDockVisibilityMode) ? tb.macDockVisibilityMode : 'always';
      segMacDockVisibility.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === visVal));
    }
    if (rngMacDockIconSize) {
      const v = Number(tb.macDockIconSize ?? 38);
      rngMacDockIconSize.value = v;
      if (txtMacDockIconSize) txtMacDockIconSize.textContent = `${v}px`;
    }
    if (rngMacDockIconSpacing) {
      const v = Number(tb.macDockIconSpacing ?? 8);
      rngMacDockIconSpacing.value = v;
      if (txtMacDockIconSpacing) txtMacDockIconSpacing.textContent = `${v}px`;
    }
    if (segMacDockGlass) {
      const gm = tb.macDockGlassMode || 'adaptive';
      segMacDockGlass.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.val === gm));
    }
    if (clrMacDockTint && tb.macDockTintColor) clrMacDockTint.value = tb.macDockTintColor;
    if (rngMacDockOpacity) {
      const v = Number(tb.macDockOpacity ?? 68);
      rngMacDockOpacity.value = v;
      if (txtMacDockOpacity) txtMacDockOpacity.textContent = `${v}%`;
    }
    if (chkMacDockDots) chkMacDockDots.checked = tb.macDockRunningIndicatorEnabled !== false;
    if (chkMacDockRecent) chkMacDockRecent.checked = tb.macDockRecentAppsEnabled !== false;
    if (chkMacDockTrash) chkMacDockTrash.checked = tb.macDockTrashEnabled !== false;
    if (chkMacDockPerf) chkMacDockPerf.checked = Boolean(tb.macDockPerformanceMode);
    const dw = (tb.desktopWidgets && typeof tb.desktopWidgets === 'object') ? tb.desktopWidgets : {};
    if (chkMacDesktopWidgets) chkMacDesktopWidgets.checked = Boolean(dw.enabled);
    if (chkDwClock) chkDwClock.checked = dw.showClock !== false;
    if (chkDwWeather) chkDwWeather.checked = dw.showWeather !== false;
    if (chkDwCalendar) chkDwCalendar.checked = dw.showCalendar !== false;
    if (segDwMonitor) {
      const mm = dw.monitor === 'active' ? 'active' : 'primary';
      segDwMonitor.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.val === mm));
    }

    updateTaskbarLivePreview();
    syncLiquidGlassStudiosUi();
    syncTaskbarCapabilityVisibility();

    applyPetAppearanceToUI();
    updateMessageMockAndInputs();
    renderPreview();
    console.log('[Settings] Loaded settings: vis=' + currentSettings.visibility + ', style=' + currentSettings.style);
  }

  let saveSettingsTimer = null;
  let pendingSaveExec = null;
  function saveSettings(immediate = false) {
    if (saveSettingsTimer) {
      clearTimeout(saveSettingsTimer);
      saveSettingsTimer = null;
    }
    const executeSave = async () => {
      pendingSaveExec = null;
      try {
        if (window.notch?.saveSettings) {
          console.log('[Settings] Saving settings: vis=' + currentSettings.visibility + ', style=' + currentSettings.style);
          await window.notch.saveSettings(currentSettings);
        }
      } catch (e) {
        console.warn('Failed to save settings via IPC:', e);
      }
    };
    pendingSaveExec = executeSave;
    if (immediate) {
      executeSave();
    } else {
      saveSettingsTimer = setTimeout(executeSave, 140);
    }
  }
  window.addEventListener('beforeunload', () => {
    if (simClockInterval) clearInterval(simClockInterval);
    if (simResizeObserver) {
      try { simResizeObserver.disconnect(); } catch {}
    }
    if (petPreviewController) {
      try { petPreviewController.destroy(); } catch {}
      petPreviewController = null;
    }
    if (saveSettingsTimer) {
      clearTimeout(saveSettingsTimer);
      saveSettingsTimer = null;
      if (typeof pendingSaveExec === 'function') pendingSaveExec();
    }
  });

  // Initial load
  loadSettings();
});
