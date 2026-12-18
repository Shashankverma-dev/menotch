const fs = require('fs');
const path = require('path');

const SCHEMA_VERSION = 2;

function clamp(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function createDefaultSettings() {
  return {
    schemaVersion: SCHEMA_VERSION,
    visibility: 'always',
    style: 'notch',
    shape: 'compact',
    size: 100,
    restingContent: 'both',
    restingLayout: 'corners',
    opensOn: 'hover',
    hoverDelayMs: 120,
    leaveDelayMs: 180,
    motionStyle: 'smooth',
    expandDurationMs: 210,
    collapseDurationMs: 175,
    display: 'primary',
    surface: {
      outline: true,
      outlineWidth: '1px',
      shadow: 'medium'
    },
    edgeLight: {
      enabled: true,
      style: 'shimmer',
      color: '#38bdf8',
      width: 1.15,
      speed: 5.4
    },
    theme: 'liquid-glass',
    notchLiquidGlass: {
      enabled: true,
      preset: 'apple-liquid-glass',
      finish: 'adaptive',
      autoDimming: true,
      displacementScale: 0,
      blurAmount: 0.22,
      saturation: 155,
      brightness: 1.04,
      aberrationIntensity: 0,
      elasticity: 0,
      cornerRadius: 24,
      padding: '0px',
      overLight: false,
      mode: 'standard',
      tintOpacity: 0.24,
      tintColor: '',
      borderOpacity: 0.50,
      shadowIntensity: 0.34,
      refractionIntensity: 0.62,
      fresnelIntensity: 0.60,
      glareIntensity: 0.78,
      dispersionIntensity: 0.24,
      shapeSmoothing: 92,
      performanceMode: false,
      compactWidth: 216,
      compactHeight: 28,
      expandedWidth: 420,
      expandedHeight: 224,
      hoverExpansion: true,
      autoExpansion: true,
      blur: 22,
      rimIntensity: 50,
      opacity: 24
    },
    dockModules: {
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
      clock: true,
      calendar: false,
      nowPlaying: true,
      quickLinks: true,
      unitConverter: true,
      phoneDrop: true,
      fileConverter: true,
      message: true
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
    customTaskbar: {
      enabled: true,
      theme: 'liquid-glass',
      position: 'bottom',
      alignment: 'center',
      nativeTaskbar: 'hide',
      style: 'dock',
      macDockPreviousStyle: 'dock',
      macDockEnabled: false,
      macDockPosition: 'top',
      macDockAlignment: 'center',
      macDockIconSize: 38,
      macDockIconSpacing: 8,
      macDockVisibilityMode: 'always',
      macDockWorkArea: 'overlay',
      macDockMagnificationEnabled: false,
      macDockMagnificationScale: 1,
      macDockMagnificationRadius: 0,
      macDockSpringStrength: 0.65,
      macDockAnimationSpeed: 160,
      macDockRunningIndicatorEnabled: true,
      macDockRecentAppsEnabled: true,
      macDockTrashEnabled: true,
      macDockGlassMode: 'adaptive',
      macDockTintColor: '',
      macDockOpacity: 68,
      macDockPerformanceMode: false,
      desktopWidgets: {
        enabled: false,
        showClock: true,
        showWeather: true,
        showCalendar: true,
        monitor: 'primary',
        positions: {
          clock: null,
          weather: null,
          calendar: null
        }
      },
      autoHide: false,
      allDisplays: true,
      workAreaMode: 'reserved',
      multiDisplayFilter: 'all',
      searchMode: 'integrated',
      revealSensitivity: 4,
      hideDelay: 400,
      hoverPreviewDelayMs: 250,
      showHoverPreviews: true,
      fullscreenEdgeReveal: true,
      promotedTrayLimit: 0,
      clockFormat: '12h',
      showDate: true,
      barHeight: 48,
      barWidth: 0,
      iconSize: 24,
      iconSizePx: 24,
      iconGap: 6,
      cornerRadiusPx: 18,
      liquidGlass: {
        enabled: true,
        preset: 'apple-liquid-glass',
        finish: 'adaptive',
        displacementScale: 0,
        blurAmount: 0.22,
        saturation: 155,
        brightness: 1.04,
        aberrationIntensity: 0,
        elasticity: 0,
        cornerRadius: 18,
        padding: '0px',
        overLight: false,
        mode: 'standard',
        tintOpacity: 0.24,
        tintColor: '',
        borderOpacity: 0.50,
        shadowIntensity: 0.34,
        refractionIntensity: 0.62,
        fresnelIntensity: 0.60,
        glareIntensity: 0.78,
        dispersionIntensity: 0.24,
        shapeSmoothing: 92,
        performanceMode: false,
        blur: 22,
        rimIntensity: 50,
        opacity: 24
      },
      widgets: {
        media: true,
        stopwatch: true,
        clock: true,
        battery: true,
        wifi: true,
        volume: true,
        notifications: true,
        nightlight: false,
        terminal: false,
        search: true,
        taskview: false,
        weather: false
      },
      pinnedApps: [
        { id: 'explorer', title: 'File Explorer', icon: 'folder', action: 'explorer.exe' },
        { id: 'browser', title: 'Google Chrome', icon: 'chrome', action: 'chrome.exe' },
        { id: 'code', title: 'Visual Studio Code', icon: 'code', action: 'code' },
        { id: 'notepad', title: 'Notepad', icon: 'notepad', action: 'notepad.exe' },
        { id: 'calc', title: 'Calculator', icon: 'calc', action: 'calc:' },
        { id: 'terminal', title: 'Terminal', icon: 'terminal', action: 'wt.exe' }
      ]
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
      browserDownloads: true,
      systemNotifications: true,
      privateNotifications: false,
      notifDurationMs: 5000
    },
    general: {
      autostart: false,
      openShortcut: 'Not set',
      timeFormat: 'system',
      tempUnit: 'celsius',
      windUnit: 'kmh',
      language: 'English'
    },
    privacy: {
      includeClipboardImages: false,
      includeShelfFiles: false,
      restorePolicy: 'merge'
    },
    petAppearance: {
      companionType: 'vayli',
      outfit: 'none',
      texture: 'none',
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
    },
    userName: process.env.USERNAME || 'Alex',
    hydration: {
      enabled: true,
      intervalMinutes: 60,
      sound: true,
      desktopNotification: true,
      glassesGoal: 8,
      glassesLogged: 0,
      lastLogDate: '',
      lastReminderTimestamp: 0
    },
    customMessage: {
      part1: 'Back in 10',
      part2: 'grabbing chai',
      icon: '☕',
      color1: '#34d399',
      color2: '#c084fc',
      active: true
    },
    greetings: {
      enabled: true,
      threeTimesDaily: true,
      onLaunch: true,
      onHoverVisor: true,
      dailyLog: { date: '', morning: false, afternoon: false, evening: false }
    }
  };
}

function normalizeLiquidGlassSurface(raw, fallback, isNotch = false) {
  const base = { ...(fallback || {}) };
  const s = (raw && typeof raw === 'object') ? raw : {};
  const merged = { ...base, ...s };

  // Migrate legacy percentage values (0..100) only when normalized values weren't provided
  const blurAmount = (typeof s.blurAmount === 'number' && Number.isFinite(s.blurAmount))
    ? clamp(s.blurAmount, 0, 0.55)
    : (typeof merged.blur === 'number' && s.blur !== undefined ? clamp(merged.blur / 100, 0, 0.55) : clamp(base.blurAmount ?? 0.22, 0, 0.55));
  const tintOpacity = (typeof s.tintOpacity === 'number' && Number.isFinite(s.tintOpacity))
    ? clamp(s.tintOpacity, 0.08, 0.92)
    : (typeof merged.opacity === 'number' && s.opacity !== undefined ? clamp(merged.opacity / 100, 0.08, 0.92) : clamp(base.tintOpacity ?? 0.24, 0.08, 0.92));
  const borderOpacity = (typeof s.borderOpacity === 'number' && Number.isFinite(s.borderOpacity))
    ? clamp(s.borderOpacity, 0, 1)
    : (typeof merged.rimIntensity === 'number' && s.rimIntensity !== undefined ? clamp(merged.rimIntensity / 100, 0, 1) : clamp(base.borderOpacity ?? 0.42, 0, 1));

  const perfMode = Boolean(merged.performanceMode);

  const out = {
    ...merged,
    enabled: merged.enabled !== false,
    preset: String(merged.preset || 'apple-liquid-glass'),
    finish: ['adaptive', 'clear', 'tinted', 'pearl'].includes(merged.finish) ? merged.finish : (base.finish || 'adaptive'),
    displacementScale: 0,
    aberrationIntensity: 0,
    elasticity: 0,
    mode: 'standard',
    blurAmount,
    saturation: clamp(merged.saturation ?? 145, 80, 220),
    brightness: clamp(merged.brightness ?? 1.04, 0.75, 1.35),
    cornerRadius: clamp(merged.cornerRadius ?? (isNotch ? 24 : 22), 0, 64),
    padding: typeof merged.padding === 'string' && merged.padding.trim() ? merged.padding : '0px',
    overLight: Boolean(merged.overLight),
    tintOpacity,
    tintColor: typeof merged.tintColor === 'string' ? merged.tintColor.trim() : '',
    borderOpacity,
    shadowIntensity: clamp(merged.shadowIntensity ?? 0.36, 0, 1),
    refractionIntensity: clamp(merged.refractionIntensity ?? 0.46, 0, 1),
    fresnelIntensity: clamp(merged.fresnelIntensity ?? 0.52, 0, 1),
    glareIntensity: clamp(merged.glareIntensity ?? 0.42, 0, 1),
    dispersionIntensity: perfMode ? 0 : clamp(merged.dispersionIntensity ?? 0.18, 0, 1),
    shapeSmoothing: clamp(merged.shapeSmoothing ?? 85, 0, 100),
    performanceMode: perfMode,
    blur: Math.round(blurAmount * 100),
    opacity: Math.round(tintOpacity * 100),
    rimIntensity: Math.round(borderOpacity * 100)
  };

  if (isNotch) {
    out.compactWidth = clamp(merged.compactWidth ?? 216, 160, 320);
    out.compactHeight = clamp(merged.compactHeight ?? 28, 20, 44);
    out.expandedWidth = clamp(merged.expandedWidth ?? 420, 340, 560);
    out.expandedHeight = clamp(merged.expandedHeight ?? 224, 180, 340);
    out.hoverExpansion = merged.hoverExpansion !== false;
    out.autoExpansion = merged.autoExpansion !== false;
    out.autoDimming = merged.autoDimming !== false;
  }
  return out;
}

function normalizeSettings(raw, currentBase = null) {
  const defs = currentBase ? { ...createDefaultSettings(), ...currentBase } : createDefaultSettings();
  const src = (raw && typeof raw === 'object') ? { ...raw } : {};

  if (src.petAppearance?.companionType === 'cat') {
    src.petAppearance = { ...src.petAppearance, companionType: 'vayli' };
  }

  const rawTb = (src.customTaskbar && typeof src.customTaskbar === 'object') ? src.customTaskbar : {};
  const baseTb = defs.customTaskbar || {};
  const iconSz = clamp(
    rawTb.iconSize !== undefined ? rawTb.iconSize : (rawTb.iconSizePx !== undefined ? rawTb.iconSizePx : (baseTb.iconSize ?? 24)),
    16,
    30
  );
  const normalizedTbGlass = normalizeLiquidGlassSurface(rawTb.liquidGlass, baseTb.liquidGlass, false);
  const cornerPx = clamp(
    rawTb.cornerRadiusPx !== undefined ? rawTb.cornerRadiusPx : normalizedTbGlass.cornerRadius,
    0,
    48
  );
  normalizedTbGlass.cornerRadius = cornerPx;

  const normalizedNotchGlass = normalizeLiquidGlassSurface(src.notchLiquidGlass, defs.notchLiquidGlass, true);

  let opensOn = ['hover', 'click'].includes(src.opensOn) ? src.opensOn : (defs.opensOn || 'hover');
  if (raw?.notchLiquidGlass?.hoverExpansion !== undefined) {
    opensOn = raw.notchLiquidGlass.hoverExpansion ? 'hover' : 'click';
  }

  const merged = {
    ...defs,
    ...src,
    schemaVersion: SCHEMA_VERSION,
    visibility: ['always', 'smart', 'minimal', 'hidden'].includes(src.visibility) ? src.visibility : defs.visibility,
    style: ['line', 'notch', 'island'].includes(src.style) ? src.style : defs.style,
    shape: ['compact', 'default', 'wide'].includes(src.shape) ? src.shape : defs.shape,
    opensOn,
    hoverDelayMs: clamp(src.hoverDelayMs ?? defs.hoverDelayMs ?? 120, 60, 600),
    leaveDelayMs: clamp(src.leaveDelayMs ?? defs.leaveDelayMs ?? 180, 80, 600),
    motionStyle: ['smooth', 'snappy', 'reduced'].includes(src.motionStyle) ? src.motionStyle : (defs.motionStyle || 'smooth'),
    expandDurationMs: clamp(src.expandDurationMs ?? defs.expandDurationMs ?? 210, 120, 400),
    collapseDurationMs: clamp(src.collapseDurationMs ?? defs.collapseDurationMs ?? 175, 100, 400),
    surface: { ...defs.surface, ...(src.surface || {}) },
    edgeLight: (() => {
      const rawEdge = { ...defs.edgeLight, ...(src.edgeLight || {}) };
      if (rawEdge.style === 'runner') rawEdge.style = 'shimmer';
      if (!['shimmer', 'pulse', 'solid', 'off'].includes(rawEdge.style)) rawEdge.style = 'shimmer';
      return rawEdge;
    })(),
    notchLiquidGlass: normalizedNotchGlass,
    dockModules: { ...defs.dockModules, ...(src.dockModules || {}) },
    homeWidgets: { ...defs.homeWidgets, ...(src.homeWidgets || {}) },
    modules: { ...defs.modules, ...(src.modules || {}) },
    petAppearance: {
      ...defs.petAppearance,
      ...(src.petAppearance || {}),
      animationIntensity: clamp(src.petAppearance?.animationIntensity ?? defs.petAppearance.animationIntensity ?? 70, 0, 100)
    },
    customMessage: { ...defs.customMessage, ...(src.customMessage || {}) },
    hydration: { ...defs.hydration, ...(src.hydration || {}) },
    greetings: {
      ...defs.greetings,
      ...(src.greetings || {}),
      dailyLog: { ...(defs.greetings?.dailyLog || {}), ...(src.greetings?.dailyLog || {}) }
    },
    liveActivities: { ...defs.liveActivities, ...(src.liveActivities || {}) },
    privacy: { ...defs.privacy, ...(src.privacy || {}) },
    general: {
      ...defs.general,
      ...(src.general || {}),
      openShortcut: typeof (src.general?.openShortcut ?? defs.general?.openShortcut) === 'string'
        ? (src.general?.openShortcut ?? defs.general?.openShortcut)
        : 'Not set',
      timeFormat: ['system', '12h', '24h'].includes(src.general?.timeFormat) ? src.general.timeFormat : (defs.general?.timeFormat || 'system'),
      tempUnit: ['celsius', 'fahrenheit'].includes(src.general?.tempUnit) ? src.general.tempUnit : (defs.general?.tempUnit || 'celsius'),
      windUnit: ['kmh', 'mph'].includes(src.general?.windUnit) ? src.general.windUnit : (defs.general?.windUnit || 'kmh'),
      autostart: (Number(src.schemaVersion || 0) >= SCHEMA_VERSION && src.general?.autostart !== undefined)
        ? (src.general.autostart === true)
        : false
    },
    customTaskbar: (() => {
      const tbStyleRaw = String(rawTb.style ?? baseTb.style ?? 'dock').toLowerCase();
      const validStyles = ['islands', 'dock', 'full', 'floating', 'connected', 'edge-to-edge', 'macos-tahoe-dock'];
      let resolvedTbStyle = validStyles.includes(tbStyleRaw) ? tbStyleRaw : 'dock';
      let macEnabled = rawTb.macDockEnabled !== undefined ? Boolean(rawTb.macDockEnabled) : (resolvedTbStyle === 'macos-tahoe-dock');
      if (rawTb.style !== undefined) {
        macEnabled = resolvedTbStyle === 'macos-tahoe-dock';
      } else if (rawTb.macDockEnabled !== undefined) {
        resolvedTbStyle = macEnabled ? 'macos-tahoe-dock' : (rawTb.macDockPreviousStyle || 'dock');
      }
      const prevStyle = ['islands', 'dock', 'full'].includes(rawTb.macDockPreviousStyle)
        ? rawTb.macDockPreviousStyle
        : (resolvedTbStyle !== 'macos-tahoe-dock' && ['islands', 'dock', 'full'].includes(resolvedTbStyle) ? resolvedTbStyle : (baseTb.macDockPreviousStyle || 'dock'));
      // Tahoe desktop mode owns a reserved top menu bar plus an overlay Dock. Keeping this normalized avoids a
      // stale saved "bottom" value placing a macOS-looking bar above Windows'
      // taskbar after an upgrade.
      const macPos = 'top';
      const macAlign = rawTb.macDockAlignment === 'left' ? 'left' : 'center';
      // Mac owns the top edge. Keep Windows layout preferences across restarts
      // and restore them when leaving Mac from any settings entry point.
      const isMac = resolvedTbStyle === 'macos-tahoe-dock';
      const previous = currentBase?.customTaskbar;
      const wasMac = previous?.style === 'macos-tahoe-dock';
      const saved = rawTb.windowsLayout || (wasMac ? previous.windowsLayout : previous);
      const source = ((isMac || wasMac) && saved) || { ...baseTb, ...rawTb };
      const windowsLayout = {
        autoHide: source.autoHide === true,
        nativeTaskbar: ['hide','keep','auto-hide'].includes(source.nativeTaskbar) ? source.nativeTaskbar : 'hide',
        workAreaMode: ['reserved','overlay','full-screen'].includes(source.workAreaMode) ? source.workAreaMode : 'reserved'
      };
      const macGlassMode = ['clear', 'tinted', 'adaptive', 'pearl'].includes(rawTb.macDockGlassMode) ? rawTb.macDockGlassMode : 'adaptive';
      return {
        ...baseTb,
        ...rawTb,
        enabled: rawTb.enabled !== undefined ? Boolean(rawTb.enabled) : (baseTb.enabled !== false),
        style: resolvedTbStyle,
        macDockEnabled: macEnabled,
        macDockPreviousStyle: prevStyle,
        macDockPosition: macPos,
        macDockAlignment: macAlign,
        macDockIconSize: clamp(rawTb.macDockIconSize ?? baseTb.macDockIconSize ?? 38, 28, 64),
        macDockIconSpacing: clamp(rawTb.macDockIconSpacing ?? baseTb.macDockIconSpacing ?? 8, 2, 18),
        macDockVisibilityMode: ['always', 'smart', 'auto-hide'].includes(rawTb.macDockVisibilityMode)
          ? rawTb.macDockVisibilityMode
          : (baseTb.macDockVisibilityMode || 'always'),
        macDockWorkArea: isMac ? 'overlay' : (rawTb.macDockWorkArea === 'reserved' ? 'reserved' : 'overlay'),
        // Static hover policy: always migrate legacy magnification settings to disabled / 1.0x
        macDockMagnificationEnabled: false,
        macDockMagnificationScale: 1,
        macDockMagnificationRadius: 0,
        macDockSpringStrength: clamp(rawTb.macDockSpringStrength ?? baseTb.macDockSpringStrength ?? 0.65, 0.2, 1.0),
        macDockAnimationSpeed: clamp(rawTb.macDockAnimationSpeed ?? baseTb.macDockAnimationSpeed ?? 160, 80, 360),
        macDockRunningIndicatorEnabled: rawTb.macDockRunningIndicatorEnabled !== undefined ? Boolean(rawTb.macDockRunningIndicatorEnabled) : (baseTb.macDockRunningIndicatorEnabled !== false),
        macDockRecentAppsEnabled: rawTb.macDockRecentAppsEnabled !== undefined ? Boolean(rawTb.macDockRecentAppsEnabled) : (baseTb.macDockRecentAppsEnabled !== false),
        macDockTrashEnabled: rawTb.macDockTrashEnabled !== undefined ? Boolean(rawTb.macDockTrashEnabled) : (baseTb.macDockTrashEnabled !== false),
        macDockGlassMode: macGlassMode,
        macDockTintColor: typeof rawTb.macDockTintColor === 'string' ? rawTb.macDockTintColor.trim() : (baseTb.macDockTintColor || ''),
        macDockOpacity: clamp(rawTb.macDockOpacity ?? baseTb.macDockOpacity ?? 68, 35, 95),
        macDockPerformanceMode: Boolean(rawTb.macDockPerformanceMode),
        desktopWidgets: (() => {
          const baseDw = baseTb.desktopWidgets || {};
          const rawDw = (rawTb.desktopWidgets && typeof rawTb.desktopWidgets === 'object') ? rawTb.desktopWidgets : {};
          const basePos = baseDw.positions || {};
          const rawPos = (rawDw.positions && typeof rawDw.positions === 'object') ? rawDw.positions : {};
          const normPos = (p) => (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
            ? { x: Math.round(Number(p.x)), y: Math.round(Number(p.y)) }
            : null;
          return {
            enabled: rawDw.enabled !== undefined ? Boolean(rawDw.enabled) : Boolean(baseDw.enabled),
            showClock: rawDw.showClock !== undefined ? Boolean(rawDw.showClock) : (baseDw.showClock !== false),
            showWeather: rawDw.showWeather !== undefined ? Boolean(rawDw.showWeather) : (baseDw.showWeather !== false),
            showCalendar: rawDw.showCalendar !== undefined ? Boolean(rawDw.showCalendar) : (baseDw.showCalendar !== false),
            monitor: typeof rawDw.monitor === 'string' && rawDw.monitor.trim() ? rawDw.monitor.trim() : (baseDw.monitor || 'primary'),
            positions: {
              clock: normPos(rawPos.clock ?? basePos.clock),
              weather: normPos(rawPos.weather ?? basePos.weather),
              calendar: normPos(rawPos.calendar ?? basePos.calendar)
            }
          };
        })(),
        windowsLayout,
        searchMode: (rawTb.searchMode ?? baseTb.searchMode) === 'native' ? 'native' : 'integrated',
        autoHide: isMac ? false : windowsLayout.autoHide,
        nativeTaskbar: isMac ? 'hide' : windowsLayout.nativeTaskbar,
        workAreaMode: isMac ? 'reserved' : windowsLayout.workAreaMode,
        barHeight: clamp(rawTb.barHeight ?? baseTb.barHeight ?? 48, 38, 64),
        barWidth: rawTb.barWidth > 0 ? clamp(rawTb.barWidth, 520, 1800) : 0,
        iconSize: iconSz,
        iconSizePx: iconSz,
        iconGap: clamp(rawTb.iconGap ?? baseTb.iconGap ?? 6, 2, 16),
        cornerRadiusPx: cornerPx,
        liquidGlass: normalizedTbGlass,
        widgets: { ...(baseTb.widgets || {}), ...(rawTb.widgets || {}) },
        pinnedApps: Array.isArray(rawTb.pinnedApps) ? rawTb.pinnedApps : (baseTb.pinnedApps || [])
      };
    })()
  };

  if (merged.surface) {
    delete merged.surface.tintWallpaper;
    delete merged.surface.softEdge;
  }
  if (merged.privacy) {
    delete merged.privacy.autoWeeklyBackup;
    delete merged.privacy.showWebsiteIcons;
  }
  if (merged.petAppearance) delete merged.petAppearance.appAwareReactions;
  delete merged.updates;

  return merged;
}

function loadSettingsFileSafely(settingsFilePath) {
  const defaults = createDefaultSettings();
  if (!settingsFilePath || !fs.existsSync(settingsFilePath)) {
    return { settings: defaults, recoveredFromCorrupt: false };
  }
  try {
    const rawText = fs.readFileSync(settingsFilePath, 'utf8');
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Root JSON value is not a settings object');
    }
    return { settings: normalizeSettings(parsed, defaults), recoveredFromCorrupt: false };
  } catch (err) {
    try {
      const backupPath = `${settingsFilePath}.corrupt.${Date.now()}.bak`;
      fs.copyFileSync(settingsFilePath, backupPath);
      fs.writeFileSync(settingsFilePath, JSON.stringify(defaults, null, 2), 'utf8');
      console.warn(`[MeNotch] Corrupted settings backed up to ${backupPath}:`, err.message);
    } catch {
      // Ignore disk write failure on backup
    }
    return { settings: defaults, recoveredFromCorrupt: true, error: err.message };
  }
}

module.exports = {
  SCHEMA_VERSION,
  createDefaultSettings,
  normalizeLiquidGlassSurface,
  normalizeSettings,
  loadSettingsFileSafely
};
