// =============================================================================
// MeNotch: Complete Vayli 18-Tool & TwoCode Suite Controller
// Professional Executive Edition (Zero Emojis, Zero Badges, Zero Floating Text)
// =============================================================================

document.addEventListener('DOMContentLoaded', async () => {
  // ---------------------------------------------------------------------------
  // 1. Elements & DOM References
  // ---------------------------------------------------------------------------
  const notchContainer = document.getElementById('notchContainer');
  const collapsedPill = document.getElementById('collapsedPill');
  const expandBtn = document.getElementById('expandBtn');
  const collapseBtn = document.getElementById('collapseBtn');
  const btnSoundToggle = document.getElementById('btnSoundToggle');

  // SVG Vector Contour Elements (Mathematical Bezier Ears & Satin Obsidian Black)
  const notchFrameSvg = document.getElementById('notchFrameSvg');
  const notchBgPath = document.getElementById('notchBgPath');
  const notchBaseBorderPath = document.getElementById('notchBaseBorderPath');
  const notchEdgeLightPath = document.getElementById('notchEdgeLightPath');
  const notchDownloadEdgePath = document.getElementById('notchDownloadEdgePath');

  const notchGlassHostEl = document.getElementById('notchGlassHost');
  let notchGlassHandle = null;
  let activeSettings = null;
  let isExpanded = false;
  let isPeeking = false;
  let isHiddenRevealed = false;
  let isForegroundMaximized = false;
  let currentNotchMode = 'resting';
  let previousNotchMode = 'resting';
  let liveMediaState = null;
  let activeDownloadPercent = 0;
  let lastDownloadLen = 0;
  let cachedDownloadPathW = 0;
  let cachedDownloadPathH = 0;
  function applyDownloadEdgeProgress(percent) {
    if (typeof percent === 'number') activeDownloadPercent = Math.max(0, Math.min(100, percent));
    // Apple Matte Live Activity design: perimeter glow beam strictly suppressed
    if (notchDownloadEdgePath) {
      notchDownloadEdgePath.style.display = 'none';
      notchDownloadEdgePath.style.opacity = '0';
    }
  }

  let lastMeasuredW = 224;
  let lastMeasuredH = 26;
  let lastMeasuredEarX = 16;
  let lastMeasuredEarY = 10;
  let lastMeasuredCornerR = 14;
  let lastMeasuredTopFlush = true;

  function updateNotchContour(updateDashMeasurements = true, overrideW = null, overrideH = null) {
    if (!notchContainer || !notchBgPath) return;
    const w = (overrideW !== null) ? overrideW : notchContainer.offsetWidth;
    const h = (overrideH !== null) ? overrideH : notchContainer.offsetHeight;
    if (!w || !h) return;
    lastMeasuredW = w;
    lastMeasuredH = h;

    const isSmall = h <= 36;
    const isMacAttachedMode = Boolean(
      activeSettings?.customTaskbar?.enabled &&
      String(activeSettings?.customTaskbar?.style || activeSettings?.customTaskbar?.look || '').toLowerCase() === 'macos-tahoe-dock'
    );
    const rawStyle = notchContainer.dataset.style || 'notch';
    const currentStyle = (isMacAttachedMode && isExpanded) ? 'island' : rawStyle;
    const isModeActive = Boolean(currentNotchMode && currentNotchMode !== 'resting' && currentNotchMode !== 'pet');
    const isMinimalOrTuckedArrow = currentNotchMode !== 'gaming' && !isExpanded && ((activeSettings?.visibility === 'minimal' && !isPeeking) || (notchContainer.classList.contains('state-tucked') && !isPeeking));
    const isHiddenNotRevealed = !isExpanded && (activeSettings?.visibility === 'hidden' && !isHiddenRevealed);
    const suppressEdgeLight = isExpanded || isTransitionActive || isModeActive || isMinimalOrTuckedArrow || isHiddenNotRevealed;

    let contourEarX = 0;
    let contourEarY = 0;
    let contourCp1X = 0;
    let contourCp2Y = 0;
    let contourR = Math.min(18, Math.floor(h / 2));
    let isTopFlush = (currentStyle !== 'island') && !isMinimalOrTuckedArrow && !isMacAttachedMode;

    // 0. STYLE: MINIMAL OR SMART TUCKED ARROW TAB (Clean 48px tab matching Card Graphic)
    if (isMinimalOrTuckedArrow && !isModeActive) {
      const r = Math.min(10, Math.floor(h / 2));
      contourR = r;
      contourEarX = 0;
      contourEarY = 0;
      isTopFlush = false;
      let tabD;
      if (currentStyle === 'island') {
        tabD = `M ${r} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w} ${r} L ${w} ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 0 ${h - r} L 0 ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
      } else {
        tabD = `M 0 0 L ${w} 0 L ${w} ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 0 ${h - r} Z`;
      }
      notchBgPath.setAttribute('d', tabD);
      if (notchBaseBorderPath) {
        notchBaseBorderPath.setAttribute('d', tabD);
      }
      if (notchEdgeLightPath) {
        notchEdgeLightPath.setAttribute('d', '');
      }
      if (notchDownloadEdgePath) {
        notchDownloadEdgePath.setAttribute('d', '');
      }
      lastMeasuredEarX = 0;
      lastMeasuredEarY = 0;
      lastMeasuredCornerR = r;
      lastMeasuredTopFlush = false;
      if (notchGlassHostEl) {
        notchGlassHostEl.style.left = '0px';
        notchGlassHostEl.style.width = `${w}px`;
        notchGlassHostEl.style.height = `${h}px`;
        notchGlassHostEl.style.borderRadius = `${r}px`;
        notchGlassHostEl.style.clipPath = '';
      }
      return;
    }

    // 1. STYLE: ISLAND (Floating Stadium Pill)
    if (currentStyle === 'island') {
      const r = Math.min(22, Math.round(h / 2));
      contourR = r;
      contourEarX = 0;
      contourEarY = 0;
      isTopFlush = false;
      const islandD = `M ${r} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w} ${r} L ${w} ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 0 ${h - r} L 0 ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
      notchBgPath.setAttribute('d', islandD);
      if (notchBaseBorderPath) notchBaseBorderPath.setAttribute('d', islandD);
      if (notchEdgeLightPath) {
        if (suppressEdgeLight) {
          notchEdgeLightPath.setAttribute('d', '');
          notchEdgeLightPath.style.display = 'none';
        } else {
          notchEdgeLightPath.style.display = '';
          notchEdgeLightPath.setAttribute('d', islandD);
          if (updateDashMeasurements) updateEdgeLightDash(notchEdgeLightPath);
        }
      }
      const bottomD = `M 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r}`;
      if (notchDownloadEdgePath) {
        notchDownloadEdgePath.setAttribute('d', bottomD);
        if (updateDashMeasurements) applyDownloadEdgeProgress();
      }
    } else if (currentStyle === 'line' && !isExpanded && h <= 44) {
      // 2. STYLE: LINE (Sleek Slim Bar with Organic Concave Flare & Seamless Bezel Flow)
      const earX = isModeActive ? 16 : 14;
      const earY = isModeActive ? 10 : 8;
      const r = isModeActive ? Math.min(19, Math.floor(h / 2)) : Math.min(8, Math.floor(h / 2));
      const cp1X = Math.round(earX * 0.45);
      const cp2Y = Math.round(earY * 0.55);
      contourEarX = earX;
      contourEarY = earY;
      contourCp1X = cp1X;
      contourCp2Y = cp2Y;
      contourR = r;
      const lineD = `M ${-earX} 0 C ${-cp1X} 0, 0 ${cp2Y}, 0 ${earY} L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} ${earY} C ${w} ${cp2Y}, ${w + cp1X} 0, ${w + earX} 0 Z`;
      notchBgPath.setAttribute('d', lineD);
      const borderD = `M ${-earX} 0 C ${-cp1X} 0, 0 ${cp2Y}, 0 ${earY} L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} ${earY} C ${w} ${cp2Y}, ${w + cp1X} 0, ${w + earX} 0`;
      if (notchBaseBorderPath) notchBaseBorderPath.setAttribute('d', borderD);
      const bottomD = `M 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r}`;
      if (notchEdgeLightPath) {
        if (suppressEdgeLight) {
          notchEdgeLightPath.setAttribute('d', '');
          notchEdgeLightPath.style.display = 'none';
        } else {
          notchEdgeLightPath.style.display = '';
          notchEdgeLightPath.setAttribute('d', bottomD);
          if (updateDashMeasurements) updateEdgeLightDash(notchEdgeLightPath);
        }
      }
      if (notchDownloadEdgePath) {
        notchDownloadEdgePath.setAttribute('d', bottomD);
        if (updateDashMeasurements) applyDownloadEdgeProgress();
      }
    } else if (isMinimalOrTuckedArrow) {
      // 0. VISIBILITY: MINIMAL & SMART TUCKED ARROW TAB
      const r = Math.min(10, Math.floor(h / 2));
      contourR = r;
      contourEarX = 0;
      contourEarY = 0;
      isTopFlush = false;
      const tabD = `M 0 0 L ${w} 0 L ${w} ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 0 ${h - r} Z`;
      notchBgPath.setAttribute('d', tabD);
      if (notchBaseBorderPath) {
        notchBaseBorderPath.setAttribute('d', `M 0 0 L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} 0`);
      }
      if (notchEdgeLightPath) {
        notchEdgeLightPath.setAttribute('d', '');
      }
      if (notchDownloadEdgePath) {
        notchDownloadEdgePath.setAttribute('d', '');
      }
    } else {
      // 3. STYLE: NOTCH & EXPANDED LINE (Continuous G1/G2 Concave Shoulders & Precision Convex Bottom Corners)
      let earX, earY, r;
      if (currentStyle === 'line') {
        const progress = Math.min(1, Math.max(0, (h - 24) / (420 - 24)));
        earX = Math.round(14 + progress * (22 - 14));
        earY = Math.round(8 + progress * (14 - 8));
        r = Math.round(10 + progress * (24 - 10));
      } else if (currentNotchMode === 'notification' || (isModeActive && h <= 44)) {
        // Dynamic Island Notification & Utility Contour (Flared Ears + Stadium Bottom)
        earX = 18;
        earY = 12;
        r = Math.min(20, Math.floor(h / 2));
      } else if (isSmall) {
        earX = isModeActive ? 18 : 16;
        earY = isModeActive ? 12 : 10;
        r = Math.min(19, Math.floor(h / 2));
      } else {
        const progress = Math.min(1, Math.max(0, (h - 28) / (420 - 28)));
        earX = Math.round(18 + progress * (28 - 18));
        earY = Math.round(12 + progress * (20 - 12));
        r = Math.round(14 + progress * (26 - 14));
      }
      r = Math.min(r, Math.floor(h / 2));
      earY = Math.min(earY, Math.max(0, h - r));

      // Precision G2 continuous control points:
      // Flat tangent at the top bezel (dy=0), vertical tangent at island side (dx=0)
      const cp1X = Math.round(earX * 0.45);
      const cp2Y = Math.round(earY * 0.55);
      contourEarX = earX;
      contourEarY = earY;
      contourCp1X = cp1X;
      contourCp2Y = cp2Y;
      contourR = r;

      // Background Fill Path (Seamless with top display edge)
      const bgD = `M ${-earX} 0 C ${-cp1X} 0, 0 ${cp2Y}, 0 ${earY} L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} ${earY} C ${w} ${cp2Y}, ${w + cp1X} 0, ${w + earX} 0 Z`;
      notchBgPath.setAttribute('d', bgD);

      // Perimeter Path for Specular Micro-Border (Outlines ears and bottom curve only, flush at top edge y=0)
      const perimeterD = `M ${-earX} 0 C ${-cp1X} 0, 0 ${cp2Y}, 0 ${earY} L 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r} L ${w} ${earY} C ${w} ${cp2Y}, ${w + cp1X} 0, ${w + earX} 0`;

      if (notchBaseBorderPath) {
        notchBaseBorderPath.setAttribute('d', perimeterD);
      }

      if (notchEdgeLightPath) {
        if (suppressEdgeLight) {
          notchEdgeLightPath.setAttribute('d', '');
          notchEdgeLightPath.style.display = 'none';
        } else {
          notchEdgeLightPath.style.display = '';
          notchEdgeLightPath.setAttribute('d', perimeterD);
          if (updateDashMeasurements) updateEdgeLightDash(notchEdgeLightPath);
        }
      }

      // Bottom Contour Path for Download Edge Light Progress (Reference: media_1793853071476_a8635ae4.jpg)
      const bottomD = `M 0 ${h - r} A ${r} ${r} 0 0 0 ${r} ${h} L ${w - r} ${h} A ${r} ${r} 0 0 0 ${w} ${h - r}`;
      if (notchDownloadEdgePath) {
        notchDownloadEdgePath.setAttribute('d', bottomD);
        if (updateDashMeasurements) applyDownloadEdgeProgress();
      }
    }

    // Dynamic Surface Finish (Shader Material) & Theme Color Application
    const activeTexture = notchContainer.dataset.texture || activeSettings?.petAppearance?.texture || 'none';
    const activeTheme = notchContainer.dataset.theme || document.body.dataset.theme || activeSettings?.theme || 'pure-black';
    let targetBg = '#000000';
    let targetBorder = 'rgba(255, 255, 255, 0.12)';

    if (activeTexture === 'carbon') {
      targetBg = 'url(#notchPatternCarbon)';
      targetBorder = 'rgba(56, 189, 248, 0.4)';
    } else if (activeTexture === 'emerald') {
      targetBg = 'url(#notchGradEmerald)';
      targetBorder = 'rgba(16, 185, 129, 0.45)';
    } else if (activeTexture === 'frost') {
      targetBg = 'url(#notchGradFrost)';
      targetBorder = 'rgba(255, 255, 255, 0.35)';
    } else if (activeTexture === 'rose') {
      targetBg = 'url(#notchGradRose)';
      targetBorder = 'rgba(251, 113, 133, 0.42)';
    } else {
      // Pure Obsidian (none) — respects Appearance Theme Engine
      if (activeTheme === 'ember-dark') {
        targetBg = isExpanded ? '#120b07' : '#0b0705';
        targetBorder = isExpanded ? 'rgba(249, 115, 22, 0.35)' : 'rgba(249, 115, 22, 0.22)';
      } else if (activeTheme === 'vivid') {
        targetBg = isExpanded ? '#061122' : '#030814';
        targetBorder = isExpanded ? 'rgba(56, 189, 248, 0.35)' : 'rgba(56, 189, 248, 0.22)';
      } else if (activeTheme === 'silver') {
        targetBg = isExpanded ? 'url(#notchGradSilverExpanded)' : '#000000';
        targetBorder = isExpanded ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)';
      } else if (activeTheme === 'liquid-glass') {
        const lgCfg = activeSettings?.notchLiquidGlass || activeSettings?.liquidGlass || {};
        const fin = notchContainer.dataset.liquidFinish || lgCfg.finish || 'adaptive';
        if (fin === 'clear') {
          targetBg = 'url(#notchGradLiquidClear)';
        } else if (fin === 'tinted') {
          targetBg = 'url(#notchGradLiquidTint)';
        } else if (fin === 'pearl') {
          targetBg = 'url(#notchGradLiquidPearl)';
        } else {
          targetBg = 'url(#notchGradLiquidGlass)';
        }
        targetBorder = 'url(#notchLiquidRimGrad)';
      } else {
        // Pure Black
        targetBg = '#000000';
        targetBorder = isExpanded ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.12)';
      }
    }

    const prevEarX = lastMeasuredEarX;
    const prevEarY = lastMeasuredEarY;
    const prevTopFlush = lastMeasuredTopFlush;
    const prevR = lastMeasuredCornerR;
    lastMeasuredEarX = contourEarX;
    lastMeasuredEarY = contourEarY;
    lastMeasuredCornerR = contourR;
    lastMeasuredTopFlush = isTopFlush;

    // Render curved-ear SVG contour and 1px optical rim cleanly; in Liquid Glass mode keep
    // #notchBgPath transparent so #notchGlassHost (WebGL2 + backdrop-filter) is never obscured.
    const isLgActive = notchContainer.classList.contains('has-rdev-glass') && activeTheme === 'liquid-glass';
    if (isLgActive) {
      notchBgPath.setAttribute('fill', 'transparent');
      notchBgPath.setAttribute('fill-opacity', '0');
    } else {
      notchBgPath.setAttribute('fill', targetBg);
      notchBgPath.setAttribute('fill-opacity', '1');
    }
    if (notchBaseBorderPath) {
      notchBaseBorderPath.setAttribute('stroke', targetBorder);
    }
    if (notchGlassHostEl && w > 0 && h > 0) {
      if (isLgActive) {
        if (isTopFlush && contourEarX > 0) {
          const ex = contourEarX;
          const ey = contourEarY;
          const r = contourR;
          const cp1 = contourCp1X;
          const cp2 = contourCp2Y;
          const clippedBgD = `M 0 0 C ${ex - cp1} 0, ${ex} ${cp2}, ${ex} ${ey} L ${ex} ${h - r} A ${r} ${r} 0 0 0 ${ex + r} ${h} L ${ex + w - r} ${h} A ${r} ${r} 0 0 0 ${ex + w} ${h - r} L ${ex + w} ${ey} C ${ex + w} ${cp2}, ${ex + w + cp1} 0, ${ex + w + ex} 0 Z`;
          notchGlassHostEl.style.left = `-${ex}px`;
          notchGlassHostEl.style.width = `${w + ex * 2}px`;
          notchGlassHostEl.style.height = `${h}px`;
          notchGlassHostEl.style.borderRadius = '0px';
          notchGlassHostEl.style.clipPath = `path('${clippedBgD}')`;
        } else {
          const cr = (currentStyle === 'island')
            ? Math.min(22, Math.floor(h / 2))
            : Math.min(contourR, Math.floor(h / 2));
          const clipD = (currentStyle === 'island')
            ? `M ${cr} 0 L ${w - cr} 0 A ${cr} ${cr} 0 0 1 ${w} ${cr} L ${w} ${h - cr} A ${cr} ${cr} 0 0 1 ${w - cr} ${h} L ${cr} ${h} A ${cr} ${cr} 0 0 1 0 ${h - cr} L 0 ${cr} A ${cr} ${cr} 0 0 1 ${cr} 0 Z`
            : `M 0 0 L ${w} 0 L ${w} ${h - cr} A ${cr} ${cr} 0 0 1 ${w - cr} ${h} L ${cr} ${h} A ${cr} ${cr} 0 0 1 0 ${h - cr} Z`;
          notchGlassHostEl.style.left = '0px';
          notchGlassHostEl.style.width = `${w}px`;
          notchGlassHostEl.style.height = `${h}px`;
          notchGlassHostEl.style.borderRadius = `${cr}px`;
          notchGlassHostEl.style.clipPath = `path('${clipD}')`;
        }
        if (notchGlassHandle && (prevEarX !== contourEarX || prevEarY !== contourEarY || prevTopFlush !== isTopFlush || prevR !== contourR)) {
          syncNotchGlassEngine(activeSettings);
        }
      } else {
        notchGlassHostEl.style.left = '0px';
        notchGlassHostEl.style.width = '100%';
        notchGlassHostEl.style.height = '100%';
        notchGlassHostEl.style.clipPath = '';
      }
    }
  }

  let lastEdgeDashLen = 0;
  let cachedDashPathW = 0;
  let cachedDashPathH = 0;
  function updateEdgeLightDash(pathEl) {
    if (!pathEl || !notchContainer) return;
    if (isExpanded) return;
    const isModeActive = Boolean(currentNotchMode && currentNotchMode !== 'resting' && currentNotchMode !== 'pet');
    if (isModeActive) return;
    const isMinimalOrTuckedArrow = (activeSettings?.visibility === 'minimal' && !isPeeking) || (notchContainer.classList.contains('state-tucked') && !isPeeking);
    if (isMinimalOrTuckedArrow) return;
    try {
      let totalLen = lastEdgeDashLen;
      if (lastMeasuredW !== cachedDashPathW || lastMeasuredH !== cachedDashPathH || totalLen <= 0) {
        totalLen = Math.round(pathEl.getTotalLength());
        cachedDashPathW = lastMeasuredW;
        cachedDashPathH = lastMeasuredH;
      }
      if (totalLen <= 0) return;
      if (Math.abs(totalLen - lastEdgeDashLen) < 3 && lastEdgeDashLen > 0) return;
      lastEdgeDashLen = totalLen;

      const isSmall = totalLen < 150;
      const isMedium = totalLen <= 600;
      const dashRatio = isSmall ? 0.35 : (isMedium ? 0.25 : 0.15);
      const minDash = isSmall ? 20 : (isMedium ? 45 : 80);
      const maxDash = isSmall ? 40 : (isMedium ? 90 : 160);
      const dashLen = Math.max(minDash, Math.min(maxDash, Math.round(totalLen * dashRatio)));
      const gapLen = Math.max(10, totalLen - dashLen);

      notchContainer.style.setProperty('--path-len', `${totalLen}px`);
      notchContainer.style.setProperty('--dash-len', `${dashLen}px`);
      notchContainer.style.setProperty('--gap-len', `${gapLen}px`);
    } catch { }
  }

  let currentNotifTargetWidth = 240;
  let isTransitionActive = false;
  let animFrameId = null;

  function getNotchTargetBounds() {
    const isModeActive = Boolean(currentNotchMode && currentNotchMode !== 'resting' && currentNotchMode !== 'pet');
    const isMinimalOrTuckedArrow = currentNotchMode !== 'gaming' && ((activeSettings?.visibility === 'minimal' && !isPeeking) || (notchContainer.classList.contains('state-tucked') && !isPeeking));
    const shape = activeSettings?.shape || 'compact';
    const style = activeSettings?.style || 'notch';

    if (isExpanded) {
      const nlg = activeSettings?.notchLiquidGlass || {};
      const customExpW = Number(nlg.expandedWidth);
      const customExpH = Number(nlg.expandedHeight);
      const standardW = (Number.isFinite(customExpW) && customExpW >= 320) ? Math.min(600, customExpW) : 420;
      const standardH = (Number.isFinite(customExpH) && customExpH >= 160) ? Math.min(380, customExpH) : 215;

      if (currentActiveTabId === 'tab-gaming') {
        return { w: standardW, h: 42 };
      }
      if (currentActiveTabId === 'tab-system' || currentActiveTabId === 'tab-weather') {
        return { w: standardW, h: Math.max(standardH, 254) };
      }
      if (currentActiveTabId === 'tab-home') {
        const wrap = document.querySelector('#tab-home .home-2x2-wrapper');
        const vc = Number(wrap?.dataset?.visibleCount || 3);
        const targetHomeH = vc <= 2 ? 140 : 210;
        return { w: standardW, h: Math.min(380, Math.max(132, targetHomeH)) };
      }
      return { w: standardW, h: standardH };
    }
    if (isModeActive) {
      if (currentNotchMode === 'gaming') {
        return { w: 560, h: 28 };
      }
      if (currentNotchMode === 'music') {
        const mw = shape === 'wide' ? 360 : (shape === 'compact' ? 310 : 340);
        const mh = 38;
        return { w: mw, h: mh };
      }
      if (currentNotchMode === 'notification') {
        return { w: currentNotifTargetWidth || 360, h: 44 };
      }
      if (currentNotchMode === 'download') {
        const dw = shape === 'wide' ? 400 : (shape === 'compact' ? 320 : 360);
        return { w: dw, h: 46 };
      }
      if (currentNotchMode === 'message') {
        const mw = shape === 'wide' ? 274 : (shape === 'compact' ? 236 : 254);
        return { w: mw, h: 32 };
      }
      if (currentNotchMode === 'volume') {
        const vw = shape === 'wide' ? 240 : (shape === 'compact' ? 200 : 220);
        const vh = 28;
        return { w: vw, h: vh };
      }
      if (currentNotchMode === 'copied') {
        const cw = shape === 'wide' ? 250 : (shape === 'compact' ? 220 : 236);
        const ch = 28;
        return { w: cw, h: ch };
      }
      if (currentNotchMode === 'screenshot') {
        return { w: 360, h: 42 };
      }
      if (currentNotchMode === 'device') {
        const dw = shape === 'wide' ? 280 : (shape === 'compact' ? 240 : 260);
        const dh = 28;
        return { w: dw, h: dh };
      }
      if (currentNotchMode === 'chai') {
        return { w: 320, h: 32 };
      }
      if (currentNotchMode === 'timer') {
        if (style === 'line') return { w: 200, h: 28 };
        const tw = shape === 'wide' ? 216 : (shape === 'compact' ? 188 : 196);
        return { w: tw, h: 28 };
      }
    }
    const isMacAttachedMode = Boolean(
      activeSettings?.customTaskbar?.enabled &&
      String(activeSettings?.customTaskbar?.style || activeSettings?.customTaskbar?.look || '').toLowerCase() === 'macos-tahoe-dock'
    );
    if (isMacAttachedMode && !isExpanded && !isModeActive) {
      return { w: 180, h: 36 };
    }
    if (isMinimalOrTuckedArrow) {
      return { w: 48, h: 20 };
    }
    // Resting
    const nlg = activeSettings?.notchLiquidGlass || {};
    const customCW = Number(nlg.compactWidth);
    const customCH = Number(nlg.compactHeight);
    const hasCustomCW = Number.isFinite(customCW) && customCW >= 160 && customCW !== 216;
    const hasCustomCH = Number.isFinite(customCH) && customCH >= 20 && customCH !== 28;
    const sizeScale = Math.max(0.7, Math.min(1.25, Number(activeSettings?.size || 100) / 100));
    let rw = 224;
    let rh = 26;
    if (style === 'line') {
      rw = shape === 'wide' ? 272 : (shape === 'compact' ? 216 : 238);
      rh = 24;
    } else {
      rw = hasCustomCW ? Math.min(340, customCW) : (shape === 'wide' ? 272 : (shape === 'compact' ? 216 : 238));
      rh = hasCustomCH ? Math.min(48, customCH) : (style === 'island' ? 32 : 28);
    }
    rw = Math.round(rw * sizeScale);
    rh = Math.round(rh * Math.max(0.85, Math.min(1.18, 1 + (sizeScale - 1) * 0.5)));
    return { w: rw, h: rh };
  }

  // =============================================================================
  // NOTCHPIXEL APPLE SPRING ENGINE (NotchPixel.Core.Motion.Spring & SpringSpec)
  // Replaces CSS dimensional transitions with true 60/120/144Hz physics integration
  // =============================================================================
  class AppleSpring {
    constructor(response = 0.40, dampingRatio = 0.82, mass = 1.0) {
      this.mass = mass;
      this.response = response;
      this.dampingRatio = dampingRatio;
      this.recompute();

      this.position = 0;
      this.target = 0;
      this.velocity = 0;
    }

    setSpec(response, dampingRatio, mass = 1.0) {
      this.response = response;
      this.dampingRatio = dampingRatio;
      this.mass = mass;
      this.recompute();
    }

    recompute() {
      // k = mass * (2*PI / response)^2
      // c = 2 * dampingRatio * sqrt(k * mass) = 4*PI * dampingRatio * mass / response
      const omega = (2 * Math.PI) / Math.max(0.01, this.response);
      this.k = this.mass * omega * omega;
      this.c = 2 * this.dampingRatio * Math.sqrt(this.k * this.mass);
    }

    snap(value) {
      this.position = value;
      this.target = value;
      this.velocity = 0;
    }

    setTarget(target) {
      this.target = target;
    }

    update(dtSeconds) {
      const clampedDt = Math.min(0.10, Math.max(0.001, dtSeconds));
      // Sub-step physics at <= 4ms so critically-damped Euler never overshoots or oscillates
      const steps = Math.max(1, Math.ceil(clampedDt / 0.004));
      const dt = clampedDt / steps;
      const wasLessOrEq = this.position <= this.target;

      for (let i = 0; i < steps; i++) {
        const displacement = this.position - this.target;
        const springForce = -this.k * displacement;
        const dampingForce = -this.c * this.velocity;
        const acceleration = (springForce + dampingForce) / this.mass;

        this.velocity += acceleration * dt;
        this.position += this.velocity * dt;

        // Critically damped clamp: never overshoot target when dampingRatio >= 1.0
        if (this.dampingRatio >= 0.99) {
          if ((wasLessOrEq && this.position >= this.target) || (!wasLessOrEq && this.position <= this.target)) {
            this.position = this.target;
            this.velocity = 0;
            return true;
          }
        }
      }

      if (Math.abs(this.position - this.target) < 0.85 && Math.abs(this.velocity) < 35.0) {
        this.position = this.target;
        this.velocity = 0;
        return true;
      }
      return false;
    }
  }

  const springW = new AppleSpring(0.38, 0.82);
  const springH = new AppleSpring(0.38, 0.82);
  let lastSpringTimestamp = 0;
  let activeContourTarget = null;

  const prefersReducedMotion = () => {
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) {
      return false;
    }
  };
  let transitionWatchdogTimer = null;
  let notchFsmState = 'COLLAPSED';
  let animEpoch = 0;
  let lastAnimStartTs = 0;
  let lastAnimFrames = 0;

  function setNotchFsmState(nextState) {
    notchFsmState = nextState;
    if (notchContainer) {
      notchContainer.dataset.fsmState = nextState;
    }
    window.__notchAnimDiag = {
      fsmState: notchFsmState,
      epoch: animEpoch,
      lastAnimFrames,
      w: lastMeasuredW || notchContainer?.offsetWidth || 0,
      h: lastMeasuredH || notchContainer?.offsetHeight || 0
    };
  }

  function syncSettledGlassGeometry(settled, customW = null, customH = null) {
    if (!window.notch?.setGlassGeometry) return;
    if (!settled) {
      window.notch.setGlassGeometry({ settled: false });
      return;
    }
    const cfg = activeSettings || {};
    const nlg = cfg.notchLiquidGlass || cfg.liquidGlass || {};
    const activeTheme = cfg.theme || document.body.dataset.theme || 'liquid-glass';
    const glassActive = Boolean(activeTheme === 'liquid-glass' && nlg.enabled !== false);
    if (!glassActive || notchContainer?.classList.contains('vis-hidden') && !isHiddenRevealed && !isExpanded && currentNotchMode !== 'notification') {
      window.notch.setGlassGeometry({ settled: false });
      return;
    }
    const curTarget = activeContourTarget || getNotchTargetBounds();
    const w = Math.round(customW || curTarget.w || lastMeasuredW || notchContainer?.offsetWidth || 224);
    const h = Math.round(customH || curTarget.h || lastMeasuredH || notchContainer?.offsetHeight || 28);
    const isMacAttachedMode = Boolean(
      cfg?.customTaskbar?.enabled &&
      String(cfg?.customTaskbar?.style || cfg?.customTaskbar?.look || '').toLowerCase() === 'macos-tahoe-dock'
    );
    const isIslandStyle = (cfg.style === 'island') || (isMacAttachedMode && isExpanded);
    const isLineCollapsed = (cfg.style === 'line' && !isExpanded && currentNotchMode === 'resting');
    if (isLineCollapsed || w <= 2 || h <= 2) {
      window.notch.setGlassGeometry({ settled: false });
      return;
    }
    const expandedCr = Number(nlg.cornerRadius !== undefined ? nlg.cornerRadius : 24);
    const effectiveCr = isExpanded ? expandedCr : Math.min(18, Math.round(h / 2));
    const winW = window.innerWidth || (isExpanded ? 440 : 400);
    const x = Math.max(0, Math.round((winW - w) / 2));
    const y = isIslandStyle ? 6 : 0;
    window.notch.setGlassGeometry({
      settled: true,
      x,
      y,
      w,
      h,
      cornerRadius: effectiveCr,
      topFlush: (!isExpanded && !isIslandStyle),
      finish: nlg.finish || 'adaptive'
    });
  }

  function reportInteractiveBounds() {
    if (!window.notch?.setInteractiveBounds) return;
    if (!isExpanded) {
      window.notch.setInteractiveBounds({ rects: [] });
      return;
    }
    const rects = [];
    const pushEl = (el) => {
      if (!el || el.classList?.contains('hidden')) return;
      const r = el.getBoundingClientRect();
      if (r && r.width > 8 && r.height > 8) {
        rects.push({
          left: Math.round(r.left),
          top: Math.round(r.top),
          width: Math.round(r.width),
          height: Math.round(r.height)
        });
      }
    };
    pushEl(notchContainer);
    const spotlightDlg = notchSpotlightModal && !notchSpotlightModal.classList.contains('hidden')
      ? (notchSpotlightModal.querySelector('.spotlight-dialog') || notchSpotlightModal)
      : null;
    if (spotlightDlg) pushEl(spotlightDlg);
    const noteModal = document.getElementById('notchNoteModal');
    if (noteModal && !noteModal.classList.contains('hidden')) {
      pushEl(noteModal.querySelector('.note-modal-sheet') || noteModal);
    }
    const qsModal = document.getElementById('quickSiteAddModal');
    if (qsModal && !qsModal.classList.contains('hidden')) {
      pushEl(qsModal.querySelector('.quick-site-modal-content') || qsModal);
    }
    const camModal = document.getElementById('audioCameraModal');
    if (camModal && !camModal.classList.contains('hidden')) {
      pushEl(camModal);
    }
    window.notch.setInteractiveBounds({ rects });
  }

  function finishContourTransition() {
    isTransitionActive = false;
    animFrameId = null;
    if (transitionWatchdogTimer) {
      clearTimeout(transitionWatchdogTimer);
      transitionWatchdogTimer = null;
    }
    if (notchContainer) {
      notchContainer.classList.remove('transition-active', 'is-opening', 'is-closing');
      notchContainer.dataset.uiState = isExpanded ? 'expanded' : (currentNotchMode === 'notification' ? 'notification' : (notchContainer.classList.contains('state-hovered') ? 'hovered' : 'idle'));
    }
    const curTarget = activeContourTarget || getNotchTargetBounds();
    if (notchContainer) {
      notchContainer.style.setProperty('width', curTarget.w + 'px', 'important');
      notchContainer.style.setProperty('height', curTarget.h + 'px', 'important');
      lastMeasuredW = curTarget.w;
      lastMeasuredH = curTarget.h;
    }
    setNotchFsmState(isExpanded ? 'EXPANDED' : 'COLLAPSED');
    updateNotchContour(true, curTarget.w, curTarget.h);
    syncNotchGlassEngine(activeSettings);
    syncSettledGlassGeometry(true, curTarget.w, curTarget.h);
    reportInteractiveBounds();
    if (isExpanded) {
      const activeBtn = document.querySelector('.nav-btn.active');
      if (activeBtn && typeof updateSliderPosition === 'function') updateSliderPosition(activeBtn);
      if (typeof updateNotchPixelWaveScrubber === 'function') {
        updateNotchPixelWaveScrubber(lastScrubberProgressPct, waveMotionPhase);
      }
    }
  }

  function resolveMotionTimings(settings) {
    const cfg = settings || activeSettings || {};
    const mStyle = cfg.motionStyle || 'smooth';
    if (mStyle === 'reduced' || cfg.petAppearance?.animationsEnabled === false || prefersReducedMotion()) {
      return { reduced: true, expandMs: 0, collapseMs: 0, notifMs: 0 };
    }
    if (mStyle === 'snappy') {
      return { reduced: false, expandMs: 145, collapseMs: 125, notifMs: 140 };
    }
    const exp = Math.max(120, Math.min(320, Number(cfg.expandDurationMs || 210)));
    const col = Math.max(110, Math.min(280, Number(cfg.collapseDurationMs || 175)));
    return { reduced: false, expandMs: exp, collapseMs: col, notifMs: 185 };
  }

  let transitionState = null;
  function startContourTransition() {
    activeContourTarget = getNotchTargetBounds();
    const target = activeContourTarget;
    if (isExpanded && window.notch?.setExpandedDimensions) {
      window.notch.setExpandedDimensions(target.w, target.h);
    }

    const motion = resolveMotionTimings(activeSettings);
    // Respect Windows Reduced Motion or 'reduced' motion style
    if (motion.reduced) {
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      transitionState = null;
      finishContourTransition();
      return;
    }

    const isMacAttachedMode = Boolean(
      activeSettings?.customTaskbar?.enabled &&
      String(activeSettings?.customTaskbar?.style || activeSettings?.customTaskbar?.look || '').toLowerCase() === 'macos-tahoe-dock'
    );
    let currentW = lastMeasuredW || notchContainer.offsetWidth || 224;
    let currentH = lastMeasuredH || notchContainer.offsetHeight || 26;
    if (isMacAttachedMode && isExpanded && !isTransitionActive && currentH < 80) {
      currentW = Math.min(target.w, 200);
      currentH = 44;
    }
    if (!isTransitionActive && Math.abs(currentW - target.w) <= 1 && Math.abs(currentH - target.h) <= 1) {
      notchContainer.style.setProperty('width', target.w + 'px', 'important');
      notchContainer.style.setProperty('height', target.h + 'px', 'important');
      setNotchFsmState(isExpanded ? 'EXPANDED' : 'COLLAPSED');
      updateNotchContour(false, target.w, target.h);
      syncNotchGlassEngine(activeSettings);
      syncSettledGlassGeometry(true, target.w, target.h);
      reportInteractiveBounds();
      return;
    }

    const isInternalTabSwitch = Boolean(isExpanded && (notchFsmState === 'EXPANDED' || (currentH > 80 && !notchContainer?.classList.contains('transition-active'))));
    if (isInternalTabSwitch) {
      notchContainer.style.setProperty('width', target.w + 'px', 'important');
      notchContainer.style.setProperty('height', target.h + 'px', 'important');
      lastMeasuredW = target.w;
      lastMeasuredH = target.h;
      setNotchFsmState('EXPANDED');
      notchContainer.classList.remove('transition-active', 'is-opening', 'is-closing');
      notchContainer.dataset.uiState = 'expanded';
      updateNotchContour(false, target.w, target.h);
      syncSettledGlassGeometry(true, target.w, target.h);
      reportInteractiveBounds();
      return;
    }

    const fromExpanded = (currentH > 80 || notchContainer?.classList.contains('is-opening') || notchFsmState === 'EXPANDED' || notchFsmState === 'EXPANDING');
    const durationMs = isExpanded
      ? motion.expandMs
      : (currentNotchMode === 'notification' || currentNotchMode === 'download')
        ? motion.notifMs
        : motion.collapseMs;

    if (notchContainer) {
      const dashEnterSec = ((durationMs * 0.85) / 1000).toFixed(3) + 's';
      const dashExitSec = ((motion.collapseMs * 0.55) / 1000).toFixed(3) + 's';
      const pillEnterSec = ((motion.collapseMs * 0.78) / 1000).toFixed(3) + 's';
      const pillExitSec = ((durationMs * 0.42) / 1000).toFixed(3) + 's';
      notchContainer.style.setProperty('--anim-dash-enter', dashEnterSec);
      notchContainer.style.setProperty('--anim-dash-exit', dashExitSec);
      notchContainer.style.setProperty('--anim-pill-enter', pillEnterSec);
      notchContainer.style.setProperty('--anim-pill-exit', pillExitSec);
    }

    setNotchFsmState(
      isExpanded || currentNotchMode === 'notification' || currentNotchMode === 'download'
        ? 'EXPANDING'
        : (fromExpanded ? 'COLLAPSING' : 'COLLAPSED')
    );

    if (!isTransitionActive) {
      animEpoch++;
      lastAnimStartTs = performance.now();
      lastAnimFrames = 0;
      syncSettledGlassGeometry(false);
    }

    transitionState = {
      fromW: currentW,
      fromH: currentH,
      toW: target.w,
      toH: target.h,
      startTs: performance.now(),
      durationMs
    };

    if (notchContainer) {
      // Clamp dimensions synchronously at frame 0 to prevent 1-frame CSS layout jump before rAF fires
      notchContainer.style.setProperty('width', currentW + 'px', 'important');
      notchContainer.style.setProperty('height', currentH + 'px', 'important');
      notchContainer.classList.add('transition-active');
      if (isExpanded) {
        notchContainer.classList.add('is-opening');
        notchContainer.classList.remove('is-closing');
        notchContainer.dataset.uiState = 'expanding';
      } else {
        const closingFromOpen = (currentH > 80 || notchContainer.classList.contains('is-opening') || notchFsmState === 'COLLAPSING');
        notchContainer.classList.toggle('is-closing', closingFromOpen);
        notchContainer.classList.remove('is-opening');
        notchContainer.dataset.uiState = currentNotchMode === 'notification' ? 'notification' : (closingFromOpen ? 'closing' : 'idle');
      }
      updateNotchContour(false, currentW, currentH);
      syncNotchGlassEngine(activeSettings);
    }

    // Watchdog guarantees transition classes settle even if rAF is throttled
    if (transitionWatchdogTimer) clearTimeout(transitionWatchdogTimer);
    transitionWatchdogTimer = setTimeout(() => {
      if (isTransitionActive) {
        if (animFrameId) {
          cancelAnimationFrame(animFrameId);
          animFrameId = null;
        }
        transitionState = null;
        finishContourTransition();
      }
    }, Math.max(420, durationMs + 180));

    if (isTransitionActive) {
      // Redirect seamlessly from current interpolated position without restarting loop
      return;
    }

    isTransitionActive = true;
    let prevStepW = -1;
    let prevStepH = -1;

    function step(now) {
      try {
        if (!transitionState) {
          finishContourTransition();
          return;
        }
        lastAnimFrames++;
        if (lastAnimFrames === 1 && (now - transitionState.startTs) > 35) {
          transitionState.startTs = now;
        }
        const rawT = Math.min(1, Math.max(0, (now - transitionState.startTs) / transitionState.durationMs));
        // Smooth, controlled cubic ease-out (zero overshoot bounce)
        const eased = 1 - Math.pow(1 - rawT, 3);
        const w = Math.round(transitionState.fromW + (transitionState.toW - transitionState.fromW) * eased);
        const h = Math.round(transitionState.fromH + (transitionState.toH - transitionState.fromH) * eased);

        if (w > 0 && h > 0 && (w !== prevStepW || h !== prevStepH)) {
          prevStepW = w;
          prevStepH = h;
          notchContainer.style.setProperty('width', w + 'px', 'important');
          notchContainer.style.setProperty('height', h + 'px', 'important');
          lastMeasuredW = w;
          lastMeasuredH = h;
          updateNotchContour(false, w, h);
        }

        if (rawT < 1) {
          animFrameId = requestAnimationFrame(step);
        } else {
          transitionState = null;
          finishContourTransition();
        }
      } catch (err) {
        console.warn('[ContourTransition] Easing step error:', err);
        transitionState = null;
        finishContourTransition();
      }
    }
    animFrameId = requestAnimationFrame(step);
  }
  window.startContourTransition = startContourTransition;

  if (typeof ResizeObserver !== 'undefined' && notchContainer) {
    const notchResizeObserver = new ResizeObserver((entries) => {
      if (!isTransitionActive) {
        for (const entry of entries) {
          const cr = entry.contentRect;
          if (cr.width > 0 && cr.height > 0) {
            updateNotchContour(true, Math.round(cr.width), Math.round(cr.height));
          }
        }
      }
    });
    notchResizeObserver.observe(notchContainer);
  }
  setTimeout(() => updateNotchContour(), 20);

  // Companion Stage Elements
  const desktopPetStage = document.getElementById('desktopPetStage');
  const petActor = document.getElementById('petActor');
  const petEffectsLayer = document.getElementById('petEffectsLayer');
  const antennaBulb = document.getElementById('antennaBulb');
  const catPupils = document.querySelectorAll('.cat-pupil');
  const roboPupilLeft = document.getElementById('roboPupilLeft');
  const roboPupilRight = document.getElementById('roboPupilRight');
  const roboEyes = document.querySelectorAll('.robo-eye');
  const vayliPetBodyImg = document.getElementById('vayliPetBodyImg');
  const vayliPetPropImg = document.getElementById('vayliPetPropImg');
  const vayliPupilL = document.getElementById('vayliPupilL');
  const vayliPupilR = document.getElementById('vayliPupilR');

  // Collapsed Pill Elements
  const pillPetIconImg = document.getElementById('pillPetIconImg');
  const islandEyesBox = document.getElementById('islandEyesBox');
  const islandPupilL = document.getElementById('islandPupilL');
  const islandPupilR = document.getElementById('islandPupilR');
  const pillPetName = document.getElementById('pillPetName');
  const pillStatusDot = document.getElementById('pillStatusDot');
  const pillStatusText = document.getElementById('pillStatusText');
  const pillMiniTimer = document.getElementById('pillMiniTimer');

  // Header Elements
  const petHeaderAvatarImg = document.getElementById('petHeaderAvatarImg');
  const headerPetName = document.getElementById('headerPetName');
  const headerPetMood = document.getElementById('headerPetMood');
  const happinessFill = document.getElementById('happinessFill');
  const petAvatarBtn = document.getElementById('petAvatarBtn');

  // Segmented Navigation
  const navSlider = document.getElementById('navSlider');
  const navBtns = document.querySelectorAll('.nav-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');

  // Home Panel Elements
  const homeCitySelect = document.getElementById('homeCitySelect');
  const weatherTemp = document.getElementById('weatherTemp');
  const weatherCondition = document.getElementById('weatherCondition');
  const weatherHigh = document.getElementById('weatherHigh');
  const weatherLow = document.getElementById('weatherLow');
  const weatherUV = document.getElementById('weatherUV');
  const weatherWind = document.getElementById('weatherWind');
  const systemUptime = document.getElementById('systemUptime');
  const homeCpuVal = document.getElementById('homeCpuVal');
  const homeMemVal = document.getElementById('homeMemVal');
  const homeMemDetail = document.getElementById('homeMemDetail');
  const cpuSparkline = document.getElementById('cpuSparkline');
  const memSparkline = document.getElementById('memSparkline');
  const homeFocusTime = document.getElementById('homeFocusTime');
  const btnHomeFocusToggle = document.getElementById('btnHomeFocusToggle');
  const btnHomeFocusReset = document.getElementById('btnHomeFocusReset');
  const hudMessageInput = document.getElementById('hudMessageInput');
  const btnSetHudMessage = document.getElementById('btnSetHudMessage');
  const homeLastCopied = document.getElementById('homeLastCopied');
  const btnHomeCopyLast = document.getElementById('btnHomeCopyLast');

  // Companion Playground Elements
  const btnSelectVayli = document.getElementById('btnSelectVayli');
  const btnSelectCat = document.getElementById('btnSelectCat');
  const btnSelectRobo = document.getElementById('btnSelectRobo');
  const vitalHappiness = document.getElementById('vitalHappiness');
  const vitalEnergy = document.getElementById('vitalEnergy');
  const vitalReadinessNum = document.getElementById('vitalReadinessNum');
  const vitalActivityNum = document.getElementById('vitalActivityNum');
  const petStatusFeedback = document.getElementById('petStatusFeedback');
  const btnPetHead = document.getElementById('btnPetHead');
  const btnFeedTreat = document.getElementById('btnFeedTreat');
  const treatLabel = document.getElementById('treatLabel');
  const btnSleepToggle = document.getElementById('btnSleepToggle');

  // AI Monitor Elements
  const aiStateBadge = document.getElementById('aiStateBadge');
  const aiLiveLamp = document.getElementById('aiLiveLamp');
  const aiActiveName = document.getElementById('aiActiveName');
  const stepActionTitle = document.getElementById('stepActionTitle');
  const stepActionSub = document.getElementById('stepActionSub');
  const activeStepItem = document.getElementById('activeStepItem');
  const rateLimitPercent = document.getElementById('rateLimitPercent');
  const rateLimitBar = document.getElementById('rateLimitBar');
  const aiPromptText = document.getElementById('aiPromptText');
  const aiToolText = document.getElementById('aiToolText');
  const aiHistoryCount = document.getElementById('aiHistoryCount');
  const aiHistoryList = document.getElementById('aiHistoryList');
  const aiPermissionBanner = document.getElementById('aiPermissionBanner');
  const bannerCommand = document.getElementById('bannerCommand');
  const btnAllowTool = document.getElementById('btnAllowTool');
  const btnDenyTool = document.getElementById('btnDenyTool');
  const aiReplyInput = document.getElementById('aiReplyInput');
  const btnSendAIReply = document.getElementById('btnSendAIReply');

  // Clipboard & Shelf Controls
  const btnClearClipboard = document.getElementById('btnClearClipboard');

  // Notes & Links Elements
  const quickNoteTextarea = document.getElementById('quickNoteTextarea');
  const notesSaveStatus = document.getElementById('notesSaveStatus');
  const newChkInput = document.getElementById('newChkInput');
  const btnAddChk = document.getElementById('btnAddChk');
  const checklistItemsContainer = document.getElementById('checklistItemsContainer');
  const searchEngineSelect = document.getElementById('searchEngineSelect');
  const webSearchQuery = document.getElementById('webSearchQuery');
  const btnExecuteSearch = document.getElementById('btnExecuteSearch');
  const pinnedLinksGrid = document.getElementById('pinnedLinksGrid');

  // Timers & Converter Elements
  const focusDisplay = document.getElementById('focusDisplay');
  const btnFocusStart = document.getElementById('btnFocusStart');
  const btnFocusReset = document.getElementById('btnFocusReset');
  const presetBtns = document.querySelectorAll('.preset-btn');
  const convertAmount = document.getElementById('convertAmount');
  const convFromSelect = document.getElementById('convFromSelect');
  const convToSelect = document.getElementById('convToSelect');
  const btnDoConvert = document.getElementById('btnDoConvert');
  const convertResultText = document.getElementById('convertResultText');
  const recentConversionsItems = document.getElementById('recentConversionsItems');

  // ---------------------------------------------------------------------------
  // 2. Global State & Models
  // ---------------------------------------------------------------------------
  let activeFocusPreset = 25;
  let fullClipboardItems = [];
  let currentPermissionId = null;
  let idleTimer = null;
  let noteDebounceTimer = null;
  let soundEnabled = true;
  let currentCity = 'auto';
  let currentDisplayLocation = '';

  let pet = {
    type: 'vayli',
    name: 'Robot Companion',
    happiness: 100,
    energy: 90,
    isSleeping: false
  };

  try {
    const saved = await window.notch.getPetState();
    if (saved) {
      pet = { ...pet, ...saved };
      if (pet.type === 'vayli' || pet.type === 'cosmo') {
        pet.type = 'vayli';
        if (saved.name === 'Mochi' || saved.name === 'Vayli' || saved.name === 'Cosmo' || !saved.name) {
          pet.name = 'Robot Companion';
        }
      } else if (pet.type === 'robo') {
        if (saved.name === 'TwoCode Visor' || saved.name === 'Mochi' || !saved.name) {
          pet.name = 'Status Visor';
        }
      } else {
        // Normalize any legacy cat or unknown profile cleanly to Robot Companion
        pet.type = 'vayli';
        pet.name = 'Robot Companion';
      }
      soundEnabled = saved.soundEnabled !== false;
    }
  } catch { }

  if (window.notch?.onPetUpdated) {
    window.notch.onPetUpdated((updatedPet) => {
      pet = { ...pet, ...updatedPet };
      renderPetUI();
    });
  }

  if (window.notch?.onPetPoseTriggered) {
    window.notch.onPetPoseTriggered((poseData) => {
      const pose = typeof poseData === 'string' ? poseData : poseData?.pose;
      const dur = typeof poseData === 'object' && poseData?.duration ? poseData.duration : 3500;
      setVayliPetPose(pose, dur);
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Apple Synthesized Micro-Sound Engine (Web Audio API)
  // ---------------------------------------------------------------------------
  let audioCtx = null;
  let audioCtxSuspendTimer = null;

  function scheduleAudioCtxSuspend() {
    if (audioCtxSuspendTimer) clearTimeout(audioCtxSuspendTimer);
    audioCtxSuspendTimer = setTimeout(() => {
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => { });
      }
      audioCtxSuspendTimer = null;
    }, 2500);
  }

  function getAudioContext() {
    if (!audioCtx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
      } catch (_) { }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => { });
    }
    if (audioCtx) scheduleAudioCtxSuspend();
    return audioCtx;
  }

  // Pre-warm audio pipeline on initial user interaction to eliminate first-click WASAPI freeze
  window.addEventListener('pointerdown', () => getAudioContext(), { once: true, passive: true });

  function playHapticPop() {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.04);
    } catch { }
  }

  function playPurrSound() {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(95, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(115, ctx.currentTime + 0.15);
      osc.frequency.linearRampToValueAtTime(80, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch { }
  }

  function playCrunchSound() {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    } catch { }
  }

  function playAlertChime() {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioContext();
      [660, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12);
        gain.gain.setValueAtTime(0.07, ctx.currentTime + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.12);
        osc.stop(ctx.currentTime + idx * 0.12 + 0.25);
      });
    } catch { }
  }

  if (btnSoundToggle) {
    btnSoundToggle.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      btnSoundToggle.innerHTML = soundEnabled
        ? `<svg class="action-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`
        : `<svg class="action-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
      playHapticPop();
      window.notch.savePetState({ ...pet, soundEnabled });
    });
  }

  // ---------------------------------------------------------------------------
  // 4. Window State & Click-Through Handling
  // ---------------------------------------------------------------------------
  function updateSliderPosition(activeBtn) {
    if (!activeBtn || !navSlider) return;
    navSlider.style.width = `${activeBtn.offsetWidth}px`;
    navSlider.style.transform = `translateX(${activeBtn.offsetLeft - 2}px)`;
  }

  setTimeout(() => {
    const activeBtn = document.querySelector('.nav-btn.active');
    updateSliderPosition(activeBtn);
  }, 100);

  let requestedTabFromIPC = null;

  if (window.notch.onExpandedState) {
    let lastHandledMainEpoch = 0;
    const handleExpandedStateChange = (expanded, mainEpoch, initialTab = '') => {
      if (typeof mainEpoch === 'number') {
        if (mainEpoch < lastHandledMainEpoch) return;
        lastHandledMainEpoch = mainEpoch;
      }
      const nextExpanded = Boolean(expanded);
      const wasExpandedState = Boolean(isExpanded);
      isExpanded = nextExpanded;
      if (nextExpanded) {
        if (typeof initialTab === 'string' && initialTab.trim()) {
          requestedTabFromIPC = initialTab.trim();
        }
        // Yield any active transient notification cleanly when user expands the Notch
        if (currentNotchMode === 'notification') {
          if (toastTimer) {
            clearTimeout(toastTimer);
            toastTimer = null;
          }
          clearAllNotifTimers();
          notchContainer.classList.remove('notif-seq-alert', 'notif-seq-reaction', 'notif-seq-transition', 'notif-seq-active', 'notif-seq-return', 'notif-stage-appear', 'notif-stage-expanded', 'mode-notification');
          currentNotchMode = getPersistentNotchMode();
          window.notch?.setNotificationState?.(false);
        }
        document.body.classList.remove('app-idle');
        notchContainer.classList.remove('collapsed', 'is-closing');
        notchContainer.classList.add('expanded');
        if (!wasExpandedState) {
          const initTargetTab = requestedTabFromIPC
            || currentActiveTabId
            || ((liveMediaState && (liveMediaState.playing || liveMediaState.title)) ? 'tab-music' : 'tab-home');
          requestedTabFromIPC = null;
          switchTab(initTargetTab, null, true, true);
          playHapticPop();
          applyVisibilityState(true);
          startContourTransition();
          setTimeout(() => {
            if (!isExpanded) return;
            updateScreenTime();
            renderWorldClocks();
            if (typeof updateDeckArrows === 'function') updateDeckArrows();
            if (typeof updateShelfArrows === 'function') updateShelfArrows();
          }, 60);
        }
      } else {
        requestedTabFromIPC = null;
        notchContainer.classList.remove('expanded', 'is-opening');
        notchContainer.classList.add('collapsed');
        if (notchBgPath) notchBgPath.style.filter = 'none';
        if (notchSpotlightModal && !notchSpotlightModal.classList.contains('hidden')) {
          closeSpotlight();
        }
        const noteModal = document.getElementById('notchNoteModal');
        if (noteModal && !noteModal.classList.contains('hidden')) noteModal.classList.add('hidden');
        const qsModal = document.getElementById('quickSiteAddModal');
        if (qsModal && !qsModal.classList.contains('hidden')) qsModal.classList.add('hidden');
        setNotchTextInputFocusable(false);
        reportInteractiveBounds();
        if (typeof window.stopCallAudioAndCameraPreview === 'function') {
          window.stopCallAudioAndCameraPreview();
        }
        playHapticPop();
        if (liveMediaState?.playing && activeSettings?.liveActivities?.nowPlaying !== false && !isTransientMode(currentNotchMode)) {
          setNotchMode('music', true);
        } else {
          applyVisibilityState(true);
        }
        startContourTransition();
        if (notifQueue.length > 0) {
          setTimeout(() => {
            if (!isExpanded && currentNotchMode !== 'notification' && notifQueue.length > 0) {
              const queued = notifQueue.shift();
              displayIncomingNotification(queued, true);
            }
          }, 360);
        }
      }
    };
    window.notch.onExpandedState(handleExpandedStateChange);
    if (window.notch.getExpandedState) {
      window.notch.getExpandedState().then((st) => {
        if (st && st.isExpanded && !isExpanded) {
          handleExpandedStateChange(true, st.epoch);
        }
      }).catch(() => { });
    }
  }

  if (window.notch?.onPeekState) {
    window.notch.onPeekState((peeking) => {
      isPeeking = Boolean(peeking);
      notchContainer.classList.toggle('state-peeking', isPeeking);
      applyVisibilityState();
    });
  }

  if (window.notch?.onHiddenRevealed) {
    window.notch.onHiddenRevealed((revealed) => {
      isHiddenRevealed = Boolean(revealed);
      if (activeSettings?.visibility === 'hidden') {
        notchContainer.classList.toggle('state-revealed', isHiddenRevealed);
        document.body.classList.toggle('state-revealed', isHiddenRevealed);
        applyVisibilityState();
      }
    });
  }

  if (window.notch?.onHoverState) {
    window.notch.onHoverState((hovered) => {
      const h = Boolean(hovered);
      if (h) document.body.classList.remove('app-idle');
      notchContainer.classList.toggle('state-hovered', h);
      if (!isExpanded && currentNotchMode !== 'notification') {
        notchContainer.dataset.uiState = h ? 'hovered' : 'idle';
        if (!isTransitionActive) {
          setNotchFsmState(h ? 'HOVER_PENDING' : 'COLLAPSED');
        }
      }
    });
  }

  function applyVisibilityState(skipTransition = false) {
    const vis = activeSettings?.visibility || 'smart';
    notchContainer.classList.remove('vis-always', 'vis-smart', 'vis-minimal', 'vis-hidden');
    notchContainer.classList.add(`vis-${vis}`);
    notchContainer.dataset.visibility = vis;

    const minimalArrow = document.getElementById('pillSlotMinimalArrow');
    const upperLineIndicator = document.getElementById('notchUpperLineIndicator');
    const lineBezelBeam = document.getElementById('notchLineBezelBeam');
    const isToastOrModeActive = Boolean(currentNotchMode && currentNotchMode !== 'resting' && currentNotchMode !== 'pet');

    // Reset transient classes so mode switches are clean and never leave stuck states
    notchContainer.classList.remove('state-tucked', 'state-revealed');
    notchContainer.classList.toggle('state-peeking', Boolean(isPeeking));

    // Sync body classes for upper line indicator and line style bezel beam
    const isHiddenMode = (vis === 'hidden');
    const isLineStyle = (activeSettings?.style === 'line');
    document.body.classList.toggle('vis-hidden-active', isHiddenMode && !isHiddenRevealed && !isExpanded && !isToastOrModeActive);
    document.body.classList.toggle('style-line-active', isLineStyle && !isExpanded);
    document.body.classList.toggle('state-revealed', Boolean(isHiddenRevealed));
    document.body.classList.toggle('is-expanded', Boolean(isExpanded));

    if (upperLineIndicator) {
      upperLineIndicator.style.opacity = (isHiddenMode && !isHiddenRevealed && !isExpanded && !isToastOrModeActive) ? '1' : '0';
    }
    if (lineBezelBeam) {
      lineBezelBeam.style.opacity = (isLineStyle && !isExpanded && !isHiddenMode) ? '1' : '0';
    }

    if (vis === 'hidden') {
      notchContainer.style.display = 'block';
      notchContainer.classList.toggle('state-revealed', Boolean(isHiddenRevealed || isToastOrModeActive || isExpanded));
      if (minimalArrow) minimalArrow.classList.add('hidden');
      if (isHiddenRevealed || isToastOrModeActive || isExpanded) {
        if (!isToastOrModeActive) pillSlotResting?.classList.remove('hidden');
      } else {
        pillSlotResting?.classList.add('hidden');
      }
    } else if (vis === 'minimal') {
      const showArrow = !isExpanded && !isToastOrModeActive && !isPeeking;
      if (minimalArrow) minimalArrow.classList.toggle('hidden', !showArrow);
      if (showArrow) {
        pillSlotResting?.classList.add('hidden');
        pillSlotPet?.classList.add('hidden');
        pillSlotMusic?.classList.add('hidden');
      } else {
        if (!isToastOrModeActive) pillSlotResting?.classList.remove('hidden');
      }
    } else if (vis === 'smart') {
      const shouldTuck = isForegroundMaximized && !isExpanded && !isToastOrModeActive;
      notchContainer.classList.toggle('state-tucked', shouldTuck);
      const showArrow = shouldTuck && !isPeeking;
      if (minimalArrow) minimalArrow.classList.toggle('hidden', !showArrow);
      if (showArrow) {
        pillSlotResting?.classList.add('hidden');
        pillSlotPet?.classList.add('hidden');
        pillSlotMusic?.classList.add('hidden');
      } else {
        if (!isToastOrModeActive) pillSlotResting?.classList.remove('hidden');
      }
    } else {
      // 'always'
      if (minimalArrow) minimalArrow.classList.add('hidden');
      if (!isToastOrModeActive) pillSlotResting?.classList.remove('hidden');
    }

    // Normal Resting Content or Active Mode
    if (!isExpanded) {
      if (currentNotchMode === 'timer' && !userActivityState?.isFocusing) {
        setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
      } else if (!isToastOrModeActive && currentNotchMode !== 'resting' && currentNotchMode !== 'pet') {
        setNotchMode('resting');
      }
    }

    if (!skipTransition) {
      startContourTransition();
    }
  }

  if (window.notch?.onMaximizedState) {
    window.notch.onMaximizedState((isMaximized) => {
      isForegroundMaximized = Boolean(isMaximized);
      applyVisibilityState();
    });
  }

  if (window.notch?.isForegroundMaximized) {
    window.notch.isForegroundMaximized().then(isMax => {
      isForegroundMaximized = Boolean(isMax);
      applyVisibilityState();
    }).catch(() => { });
  }

  notchContainer.addEventListener('click', (e) => {
    if (currentNotchMode === 'notification') return;
    if (e.target && e.target.closest && e.target.closest('button, a, input, [role="button"]')) return;
    if (!isExpanded) {
      window.notch.expand();
    }
  });

  function expandNotch() {
    if (!isExpanded && window.notch?.expand) {
      window.notch.expand();
    }
  }

  let liveNotchBackdropTone = { tone: 'dark', luma: 0.25, variance: 0 };
  if (window.notch?.onBackdropToneUpdated) {
    window.notch.onBackdropToneUpdated((bt) => {
      if (!bt || typeof bt.tone !== 'string') return;
      const next = {
        tone: bt.tone === 'light' || bt.tone === 'busy' ? bt.tone : 'dark',
        luma: Number.isFinite(Number(bt.luma)) ? Number(bt.luma) : 0.25,
        variance: Number.isFinite(Number(bt.variance)) ? Number(bt.variance) : 0
      };
      if (next.tone === liveNotchBackdropTone.tone && Math.abs(next.luma - liveNotchBackdropTone.luma) < 0.05) return;
      liveNotchBackdropTone = next;
      if (document.body) document.body.dataset.backdropTone = next.tone;
      if (activeSettings) syncNotchGlassEngine(activeSettings);
    });
  }

  let lastNotchGlassSig = '';
  function syncNotchGlassEngine(settings) {
    const api = window.MeNotchGlass;
    if (!api || !notchGlassHostEl) return;
    const cfg = settings || activeSettings || {};
    const nlg = cfg.notchLiquidGlass || cfg.liquidGlass || {};
    const activeTheme = cfg.theme || document.body.dataset.theme || 'liquid-glass';
    const glassActive = Boolean(activeTheme === 'liquid-glass' && nlg.enabled !== false);
    const isMacAttachedMode = Boolean(
      cfg?.customTaskbar?.enabled &&
      String(cfg?.customTaskbar?.style || cfg?.customTaskbar?.look || '').toLowerCase() === 'macos-tahoe-dock'
    );
    const isIslandStyle = (cfg.style === 'island') || (isMacAttachedMode && isExpanded);
    const isTopFlush = Boolean(!isIslandStyle && lastMeasuredTopFlush);
    const effectiveCr = isExpanded
      ? Math.min(Number(nlg.cornerRadius !== undefined ? nlg.cornerRadius : 24), Math.floor((lastMeasuredH || 215) / 2))
      : Math.min(lastMeasuredCornerR || 18, Math.round((lastMeasuredH || 28) / 2));
    const earX = isTopFlush ? (lastMeasuredEarX || 0) : 0;
    const earY = isTopFlush ? (lastMeasuredEarY || 0) : 0;
    const isBannerActive = Boolean(!isExpanded && currentNotchMode && currentNotchMode !== 'resting' && currentNotchMode !== 'pet');
    const surfaceDensity = isExpanded ? 'expanded' : (isBannerActive ? 'banner' : 'resting');
    const autoDimming = nlg.autoDimming !== false;
    const sig = JSON.stringify({
      glassActive, effectiveCr, isIslandStyle, isTopFlush, earX, earY, isExpanded,
      surfaceDensity, autoDimming, nlg,
      backdropTone: liveNotchBackdropTone.tone,
      backdropLuma: Math.round(liveNotchBackdropTone.luma * 20) / 20
    });
    if (sig === lastNotchGlassSig) return;
    lastNotchGlassSig = sig;

    // Normalize legacy motion props to static zero values
    const effectiveCfg = {
      ...nlg,
      displacementScale: 0,
      aberrationIntensity: 0,
      elasticity: 0,
      mode: 'standard',
      enabled: glassActive,
      cornerRadius: effectiveCr,
      topFlush: isTopFlush,
      earX,
      earY,
      autoDimming,
      surfaceDensity,
      backdropTone: liveNotchBackdropTone.tone,
      backdropLuma: liveNotchBackdropTone.luma,
      backdropVariance: liveNotchBackdropTone.variance
    };
    if (!notchGlassHandle && glassActive) {
      notchGlassHandle = api.mountSurface(notchGlassHostEl, effectiveCfg, { role: 'notch' });
    } else if (notchGlassHandle) {
      if (!glassActive) {
        notchGlassHandle.unmount();
        notchGlassHandle = null;
      } else {
        notchGlassHandle.update(effectiveCfg);
      }
    }
    if (notchContainer) {
      notchContainer.classList.toggle('has-rdev-glass', glassActive);
      notchContainer.classList.toggle('style-island', Boolean(isIslandStyle));
      if (glassActive) {
        notchContainer.style.borderRadius = isIslandStyle
          ? `${effectiveCr}px`
          : '0px';
      } else {
        notchContainer.style.borderRadius = '';
      }
      // Re-run contour fill update so notchBgPath.setAttribute('fill', …) uses the new glass state.
      if (typeof updateNotchContour === 'function') {
        updateNotchContour(false);
      }
    }
  }

  function cycleTheme() {
    const themes = ['pure-black', 'ember-dark', 'vivid', 'silver', 'liquid-glass'];
    const current = activeSettings?.theme || document.body.dataset.theme || 'pure-black';
    const nextIdx = (themes.indexOf(current) + 1) % themes.length;
    const nextTheme = themes[nextIdx];
    if (!activeSettings) activeSettings = {};
    activeSettings.theme = nextTheme;
    document.body.dataset.theme = nextTheme;
    notchContainer.dataset.theme = nextTheme;
    if (typeof updateNotchContour === 'function') {
      updateNotchContour(false);
    }
    if (window.notch?.saveSettings) {
      window.notch.saveSettings(activeSettings);
    }
    syncNotchGlassEngine(activeSettings);
    playHapticPop();
    const formattedName = nextTheme.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    triggerNotchToast('message', 2500, `Theme: ${formattedName}`);
  }

  // Settings Synchronization & Dynamic Appearance
  function applyAppSettings(settings) {
    if (!settings) return;
    activeSettings = settings;
    const isMacAttachedMode = Boolean(
      settings?.customTaskbar?.enabled &&
      String(settings?.customTaskbar?.style || settings?.customTaskbar?.look || '').toLowerCase() === 'macos-tahoe-dock'
    );
    document.body.classList.toggle('mac-desktop-attached', isMacAttachedMode);
    console.log('[Renderer] App settings applied: vis=' + settings.visibility + ', style=' + settings.style + ', shape=' + settings.shape);

    // 1. Style: 'notch' | 'island' | 'line'
    notchContainer.classList.remove('style-notch', 'style-island', 'style-line');
    notchContainer.classList.add(`style-${settings.style || 'notch'}`);
    notchContainer.dataset.style = settings.style || 'notch';
    document.body.classList.toggle('style-line-active', (settings.style || 'notch') === 'line');

    // 2. Shape: 'compact' | 'default' | 'wide'
    notchContainer.classList.remove('shape-compact', 'shape-default', 'shape-wide');
    notchContainer.classList.add(`shape-${settings.shape || 'compact'}`);
    notchContainer.dataset.shape = settings.shape || 'compact';

    // 3. Visibility & Resting Content State
    applyVisibilityState(isExpanded ? true : false);

    // 4. Resting Content Weather visibility
    const rc = settings.restingContent || 'both';
    const showWeatherInResting = (rc === 'weather' || rc === 'both' || rc === 'all') && (settings.dockModules?.weather !== false);
    const restingWeatherEl = document.getElementById('restingWeatherGroup');
    if (restingWeatherEl) {
      restingWeatherEl.style.display = showWeatherInResting ? 'flex' : 'none';
    }

    // 5. Resting Layout: 'corners' vs 'center'
    if (pillSlotResting) {
      pillSlotResting.classList.toggle('layout-center', settings.restingLayout === 'center');
    }
    if (pillSlotPet) {
      pillSlotPet.classList.toggle('layout-center', settings.restingLayout === 'center');
    }

    // 6. Size scale (Apply real layout dimensions in getTargetPillDimensions; preserve crisp 1.0 DPR without transform blur)
    notchContainer.style.setProperty('--notch-scale', 1);
    notchContainer.dataset.size = String(settings.size || 100);
    if (!isExpanded && typeof setAnimatingDimensions === 'function') {
      const tp = getTargetPillDimensions();
      setAnimatingDimensions(tp.w, tp.h);
    }
    updateLiveClock();
    if (lastWeatherPayload) {
      renderWeatherPayload(lastWeatherPayload);
    }

    // 7. Edge Light
    syncEdgeLightFromSettings(settings.edgeLight);

    // 7b. Surface Hairline Outline & Soft Edge / Shadow (Matches Settings Appearance Surface)
    const surf = settings.surface || {};
    const outlineEnabled = surf.outline !== false;
    if (notchBaseBorderPath) {
      notchBaseBorderPath.style.display = outlineEnabled ? 'block' : 'none';
      if (surf.outlineWidth) {
        notchBaseBorderPath.style.strokeWidth = surf.outlineWidth;
      }
    }
    if (surf.shadow) {
      const shadowMap = {
        none: 'none',
        subtle: 'drop-shadow(0 8px 20px rgba(0, 0, 0, 0.45))',
        medium: 'drop-shadow(0 16px 40px rgba(0, 0, 0, 0.85))',
        deep: 'drop-shadow(0 24px 60px rgba(0, 0, 0, 0.95))'
      };
      const shadowVal = shadowMap[surf.shadow] || shadowMap.medium;
      document.documentElement.style.setProperty('--theme-expanded-shadow', shadowVal);
    }
    document.documentElement.style.setProperty('--theme-soft-edge', 'none');
    if (notchBgPath) notchBgPath.style.filter = 'none';

    // 8. Theme & Liquid Glass Optical Calibration
    const themeName = settings.theme || 'pure-black';
    const lg = settings.notchLiquidGlass || settings.liquidGlass || {};
    const lgFinish = lg.finish || 'adaptive';
    const lgBlur = Number(lg.blur !== undefined ? lg.blur : 38);
    const lgRim = Math.max(0, Math.min(1, Number(lg.rimIntensity !== undefined ? lg.rimIntensity : 75) / 100));
    const lgOp = Math.max(0.25, Math.min(0.95, Number(lg.opacity !== undefined ? lg.opacity : 68) / 100));
    document.body.dataset.theme = themeName;
    notchContainer.dataset.theme = themeName;
    document.body.dataset.liquidFinish = lgFinish;
    notchContainer.dataset.liquidFinish = lgFinish;
    document.documentElement.style.setProperty('--lg-blur', `${lgBlur}px`);
    document.documentElement.style.setProperty('--lg-rim', lgRim.toFixed(2));
    document.documentElement.style.setProperty('--lg-alpha', lgOp.toFixed(2));
    document.documentElement.style.setProperty('--lg-svg-top', Math.min(0.95, lgOp + 0.04).toFixed(2));
    document.documentElement.style.setProperty('--lg-svg-mid', Math.max(0.2, lgOp - 0.05).toFixed(2));
    document.documentElement.style.setProperty('--lg-svg-bot', Math.min(0.95, lgOp + 0.06).toFixed(2));

    syncNotchGlassEngine(settings);

    // 9. Animated Notch Pet System Appearance (Reference: media_1793622506672_bc1b72a7.jpg)
    initNotchPetControllers();
    if (settings.petAppearance) {
      const eyeColor = settings.petAppearance.eyeColor || '#38bdf8';
      document.documentElement.style.setProperty('--pet-eye-color', eyeColor);
      const animIntensity = Number.isFinite(Number(settings.petAppearance.animationIntensity))
        ? Math.max(0, Math.min(100, Number(settings.petAppearance.animationIntensity)))
        : 70;
      document.documentElement.style.setProperty('--pet-anim-scale', (animIntensity / 100).toFixed(2));
      const pillMusicProgressFill = document.getElementById('pillMusicProgressFill');
      if (pillMusicProgressFill) {
        pillMusicProgressFill.style.backgroundImage = 'none';
        pillMusicProgressFill.style.backgroundColor = eyeColor;
        pillMusicProgressFill.style.filter = 'none';
      }
      if (notchPetController) {
        notchPetController.applyAppearance(settings.petAppearance);
      }
      if (restingPetCenterController) {
        restingPetCenterController.applyAppearance(settings.petAppearance);
      }
      if (settings.petAppearance.companionType) {
        let newType = settings.petAppearance.companionType;
        if (newType === 'robot' || newType === 'cat') newType = 'vayli';
        if (newType === 'visor') newType = 'robo';
        if (pet.type !== newType) {
          pet.type = newType;
          pet.name = newType === 'robo' ? 'Status Visor' : 'Robot Companion';
          renderPetUI();
        }
      }
      notchContainer.dataset.companion = pet.type;
    }

    const effectiveOutfit = settings.outfit || settings.petAppearance?.outfit || 'none';
    notchContainer.dataset.outfit = effectiveOutfit;
    const effectiveTexture = settings.texture || settings.petAppearance?.texture || 'none';
    notchContainer.dataset.texture = effectiveTexture;

    // 10. Dock Modules & Home Widgets Dynamic Visibility
    if (settings.dockModules) {
      applyDockModulesVisibility(settings.dockModules);
    }
    if (settings.homeWidgets) {
      applyHomeWidgetsVisibility(settings.homeWidgets);
    }

    // Redraw contour
    updateNotchContour();

    if (typeof updateHydrationUI === 'function') updateHydrationUI();
    if (typeof startHydrationScheduler === 'function') startHydrationScheduler();

    // 11. Music Progress Bar Style & Color Tint
    if (settings.liveActivities?.musicColor) {
      const petEyeColor = settings.petAppearance?.eyeColor || '#38bdf8';
      const mc = settings.liveActivities.musicColor;
      const resolvedMc = mc === 'pet-eye' ? petEyeColor : ((mc === 'artwork' || mc === 'rainbow') ? (window.__currentMusicColor || '#38bdf8') : mc);
      document.documentElement.style.setProperty('--theme-accent', resolvedMc);
      if (notchContainer) notchContainer.style.setProperty('--music-tint', resolvedMc);
    }
    if (settings.liveActivities?.musicProgressBar) {
      currentProgressBarMode = settings.liveActivities.musicProgressBar;
      if (typeof updateNotchPixelWaveScrubber === 'function') {
        updateNotchPixelWaveScrubber(lastScrubberProgressPct, waveMotionPhase);
      }
    }
    if (typeof updateMusicUI === 'function') {
      updateMusicUI();
    }
  }
  window.applyAppSettings = applyAppSettings;

  // Hook into Settings & OS Transparency IPC
  if (window.notch?.onOsTransparencyChanged) {
    window.notch.onOsTransparencyChanged((enabled) => {
      document.body.dataset.osTransparency = enabled === false ? 'off' : 'on';
    });
  }
  if (window.notch?.getSettings) {
    window.notch.getSettings().then(applyAppSettings).catch(() => { });
  }
  if (window.notch?.onSettingsUpdated) {
    window.notch.onSettingsUpdated(applyAppSettings);
  }

  // Single authoritative hover owner: main.js cursorTick drives notch:hover-state (.state-hovered & HOVER_PENDING)

  collapsedPill.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    window.notch.expand();
  });
  const upperLineIndicatorEl = document.getElementById('notchUpperLineIndicator');
  if (upperLineIndicatorEl) {
    upperLineIndicatorEl.addEventListener('click', () => {
      if (!isExpanded) window.notch.expand();
    });
  }
  const lineBezelBeamEl = document.getElementById('notchLineBezelBeam');
  if (lineBezelBeamEl) {
    lineBezelBeamEl.addEventListener('click', () => {
      if (!isExpanded) window.notch.expand();
    });
  }
  if (expandBtn) expandBtn.addEventListener('click', (e) => { e.stopPropagation(); window.notch.expand(); });
  if (collapseBtn) collapseBtn.addEventListener('click', (e) => { e.stopPropagation(); window.notch.collapse(); });

  // Live Clock & Date Tracking (Image 8 & 10 standard: 9:33 PM & Sunday, 1 Nov)
  const restingClockText = document.getElementById('restingClockText');
  let currentActiveTabId = 'tab-music';
  const headerLiveDate = document.getElementById('headerLiveDate');

  const CLOCK_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const CLOCK_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let lastClockStr = '';
  let lastDateStr = '';
  let liveClockTimer = null;

  function formatClockTime(date = new Date()) {
    const fmt = activeSettings?.general?.timeFormat || 'system';
    const rawHours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    if (fmt === '24h') {
      return `${String(rawHours).padStart(2, '0')}:${minutes}`;
    }
    if (fmt === '12h') {
      const ampm = rawHours >= 12 ? 'PM' : 'AM';
      const h12 = (rawHours % 12) || 12;
      return `${h12}:${minutes} ${ampm}`;
    }
    try {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      const ampm = rawHours >= 12 ? 'PM' : 'AM';
      const h12 = (rawHours % 12) || 12;
      return `${h12}:${minutes} ${ampm}`;
    }
  }

  function updateLiveClock() {
    const now = new Date();
    const timeStr = formatClockTime(now);
    if (restingClockText && timeStr !== lastClockStr) {
      lastClockStr = timeStr;
      restingClockText.textContent = timeStr;
    }

    const dateStr = `${CLOCK_DAYS[now.getDay()]}, ${now.getDate()} ${CLOCK_MONTHS[now.getMonth()]}`;
    if (headerLiveDate && (!currentActiveTabId || currentActiveTabId === 'tab-home') && dateStr !== lastDateStr) {
      lastDateStr = dateStr;
      headerLiveDate.textContent = dateStr;
    }

    // Minute-aligned scheduling: fires right on the next minute boundary (60x fewer wakeups than 1s setInterval)
    if (liveClockTimer) clearTimeout(liveClockTimer);
    const msUntilNextMinute = Math.max(1000, (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50);
    liveClockTimer = setTimeout(updateLiveClock, msUntilNextMinute);
  }
  updateLiveClock();
  window.notch?.onPowerResumed?.(() => {
    updateLiveClock();
    if (navigator.getBattery) {
      navigator.getBattery().then(battery => {
        setBatteryUI(battery.level * 100, battery.charging);
      }).catch(() => {});
    }
    window.notch?.getMediaInfo?.().catch(() => {});
  });

  // ---------------------------------------------------------------------------
  // Animated Notch Pet System (Reference: media_1793622506672_bc1b72a7.jpg)
  // ---------------------------------------------------------------------------
  let notchPetController = null;
  let restingPetCenterController = null;

  function initNotchPetControllers() {
    if (!window.NotchPetSystem) return;
    const stage = document.getElementById('notchAnimatedPetStage');
    if (stage && !notchPetController) {
      notchPetController = new window.NotchPetSystem.NotchPetController(stage, {
        size: 'notch',
        enableGaze: false,
        config: activeSettings?.petAppearance
      });
    }
    const centerStage = document.getElementById('restingCenterPetStage');
    if (centerStage && !restingPetCenterController && pet?.type === 'robo') {
      restingPetCenterController = new window.NotchPetSystem.NotchPetController(centerStage, {
        size: 'notch',
        enableGaze: false,
        config: activeSettings?.petAppearance
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Contextual User Activity & Eye State Engine ("according like user use")
  // ---------------------------------------------------------------------------
  // Contextual User Activity & App-Aware State Engine ("Notch Pet" - Reference)
  // ---------------------------------------------------------------------------
  const userActivityState = {
    isCharging: false,
    isPlayingMusic: false,
    isFocusing: false,
    isTyping: false,
    isReading: false,
    currentApp: null,
    currentAppActivity: null,
    idleSeconds: 0,
    reactionState: null,
    reactionTimer: null,
    typingTimer: null,
    readingTimer: null
  };

  function detectAppActivity(front) {
    if (!front) return null;
    const title = String(front.title || '').toLowerCase();
    const proc = String(front.proc || '').toLowerCase();

    // 1. YouTube: Browser or app with YouTube
    if (title.includes('youtube') || title.includes('youtu.be') || proc.includes('youtube')) {
      return 'youtube';
    }

    // 2. Spotify / Music
    if (proc.includes('spotify') || title.includes('spotify')) {
      return 'spotify';
    }

    // 3. Instagram
    if (title.includes('instagram') || proc.includes('instagram')) {
      return 'instagram';
    }

    // 4. WhatsApp
    if (proc.includes('whatsapp') || title.includes('whatsapp')) {
      return 'whatsapp';
    }

    // 5. Discord
    if (proc.includes('discord') || title.includes('discord')) {
      return 'discord';
    }

    // 6. Netflix
    if (title.includes('netflix') || proc.includes('netflix')) {
      return 'netflix';
    }

    // 7. Gmail / Email
    if (title.includes('gmail') || title.includes('mail.google.com') || proc.includes('outlook') || proc.includes('thunderbird') || proc === 'hxmail') {
      return 'gmail';
    }

    // 8. Zoom / Teams / Google Meet (Video Conference)
    if (proc.includes('zoom') || proc.includes('teams') || proc.includes('webex') || proc.includes('slack') || proc.includes('skype') || title.includes('meet.google.com') || title.includes('zoom meeting') || title.includes('microsoft teams')) {
      return 'zoom';
    }

    // 9. Document / Reading / Study Apps
    if (proc.includes('acrobat') || proc.includes('foxit') || proc.includes('winword') || proc.includes('onenote') || proc.includes('notion') || proc.includes('obsidian') || proc.includes('kindle') || title.includes('.pdf') || title.includes('documentation') || title.includes('wikipedia') || title.includes('arxiv')) {
      return 'study';
    }

    // 10. VS Code / Development / IDE
    if (proc.includes('code') || proc.includes('devenv') || proc.includes('idea') || proc.includes('pycharm') || proc.includes('webstorm') || proc.includes('sublime') || proc.includes('notepad++') || proc.includes('cursor') || proc.includes('windsurf') || proc.includes('zed') || title.includes('visual studio code')) {
      return 'vscode';
    }

    // 11. Steam / Gaming
    if (proc.includes('steam') || proc.includes('epicgames') || proc.includes('riot') || proc.includes('valorant') || proc.includes('cs2') || proc.includes('minecraft') || proc.includes('roblox') || proc.includes('fortnite') || proc.includes('overwatch') || proc.includes('game')) {
      return 'gaming';
    }

    // 12. File Explorer
    if (proc === 'explorer' && title && !front.isDesktop) {
      return 'explorer';
    }

    // 13. Chrome / Edge / Web Browsers
    if (proc.includes('chrome') || proc.includes('msedge') || proc.includes('firefox') || proc.includes('brave') || proc.includes('opera') || proc.includes('vivaldi')) {
      return 'web';
    }

    return null;
  }

  let _lastFrontSig = '';
  if (window.notch?.onFrontWindow) {
    window.notch.onFrontWindow((front) => {
      const nextSig = `${front?.hwnd || ''}|${front?.proc || ''}|${front?.title || ''}`;
      if (nextSig !== _lastFrontSig) {
        _lastFrontSig = nextSig;
        userActivityState.idleSeconds = 0;
      }
      userActivityState.currentApp = front;
      userActivityState.currentAppActivity = detectAppActivity(front);
      applyPetActivityState();
    });
  }

  function triggerPetReaction(reactionState, durationMs = 2800) {
    if (userActivityState.reactionTimer) {
      clearTimeout(userActivityState.reactionTimer);
      userActivityState.reactionTimer = null;
    }
    userActivityState.reactionState = reactionState;
    applyPetActivityState();

    userActivityState.reactionTimer = setTimeout(() => {
      userActivityState.reactionState = null;
      userActivityState.reactionTimer = null;
      applyPetActivityState();
    }, durationMs);
  }
  window.triggerPetReaction = triggerPetReaction;

  function resolveCurrentActivityState() {
    // 1. Temporary high-priority reaction (happy on copy/screenshot/click)
    if (userActivityState.reactionState) {
      return userActivityState.reactionState;
    }
    // 2. Inactivity progression (only if deeply idle)
    if (userActivityState.idleSeconds >= 300) {
      return 'sleeping'; // 5+ min: deep sleep with zzz
    }
    if (userActivityState.idleSeconds >= 180) {
      return 'coffee'; // 3-5 min: coffee break
    }

    // 3. App-Aware Live Reactions (Priority 1 for user context detection)
    const reactToApp = activeSettings?.petAppearance?.reactToActiveApp !== false;
    if (reactToApp && userActivityState.currentAppActivity) {
      return userActivityState.currentAppActivity;
    }

    // 4. Music Playback (Spotify / Headphones)
    if (userActivityState.isPlayingMusic) {
      return 'spotify';
    }
    // 5. Focus Session / Deep Work
    if (userActivityState.isFocusing) {
      return 'focused';
    }
    // 6. Active typing / coding
    if (userActivityState.isTyping) {
      return 'vscode';
    }
    // 7. Active reading / document scrolling
    if (userActivityState.isReading) {
      return 'web';
    }
    // 8. Normal active state
    return activeSettings?.petAppearance?.idleExpression || 'idle';
  }

  function applyPetActivityState() {
    initNotchPetControllers();
    const state = resolveCurrentActivityState();
    if (notchPetController) {
      notchPetController.setState(state);
    }
    if (restingPetCenterController) {
      restingPetCenterController.setState(state);
    }
  }

  function recordUserInteraction() {
    const wasSleepingOrAway = userActivityState.idleSeconds >= 60;
    userActivityState.idleSeconds = 0;
    if (wasSleepingOrAway) {
      if (restingPetCenterController) restingPetCenterController.triggerBlink();
      if (notchPetController) notchPetController.triggerBlink();
      applyPetActivityState();
    }
  }

  window.addEventListener('mousemove', () => recordUserInteraction(), { passive: true });
  window.addEventListener('mousedown', () => recordUserInteraction(), { passive: true });
  window.addEventListener('keydown', () => {
    recordUserInteraction();
    userActivityState.isTyping = true;
    if (userActivityState.typingTimer) clearTimeout(userActivityState.typingTimer);
    userActivityState.typingTimer = setTimeout(() => {
      userActivityState.isTyping = false;
      userActivityState.typingTimer = null;
      applyPetActivityState();
    }, 12000);
    applyPetActivityState();
  }, { passive: true });

  window.addEventListener('wheel', () => {
    recordUserInteraction();
    if (!userActivityState.isTyping) {
      userActivityState.isReading = true;
      if (userActivityState.readingTimer) clearTimeout(userActivityState.readingTimer);
      userActivityState.readingTimer = setTimeout(() => {
        userActivityState.isReading = false;
        userActivityState.readingTimer = null;
        applyPetActivityState();
      }, 10000);
      applyPetActivityState();
    }
  }, { passive: true });

  // Idle tick: use a chained setTimeout so it auto-pauses when page is hidden,
  // rather than a setInterval that fires even when the renderer is backgrounded.
  (function scheduleIdleTick() {
    setTimeout(() => {
      userActivityState.idleSeconds++;
      if (userActivityState.idleSeconds === 60 || userActivityState.idleSeconds === 180 || userActivityState.idleSeconds === 300) {
        applyPetActivityState();
      }
      scheduleIdleTick();
    }, 1000);
  })();

  let currentVayliPose = 'idle';
  let vayliPoseRevertTimer = null;
  let isBatteryCharging = false;

  function setVayliPetPose(pose, durationMs = 0) {
    if (vayliPoseRevertTimer) {
      clearTimeout(vayliPoseRevertTimer);
      vayliPoseRevertTimer = null;
    }
    currentVayliPose = pose;

    initNotchPetControllers();

    const poseKey = (pose === 'wave') ? 'waving' :
      (pose === 'sleep') ? 'sleeping' :
        (pose === 'exercise') ? 'workout' :
          (pose === 'reading') ? 'study' : pose;

    const stateMap = {
      idle: activeSettings?.petAppearance?.idleExpression || 'idle',
      sleeping: 'sleeping',
      sleepy: 'sleepy',
      waving: 'waving',
      happy: 'happy',
      workout: 'workout',
      charging: 'workout',
      study: 'study',
      reading: 'study',
      coding: 'vscode',
      working: 'vscode',
      music: 'spotify',
      spotify: 'spotify',
      thinking: 'thinking',
      focused: 'focused',
      yoga: 'workout',
      coffee: 'coffee',
      peek: 'peek',
      'low-battery': 'low-battery',
      blink: 'blink'
    };
    const targetState = stateMap[poseKey] || poseKey || 'idle';

    if (notchPetController) {
      notchPetController.setState(targetState);
    }

    const centerStage = document.getElementById('restingCenterPetStage');
    if (pet.type === 'vayli' || pet.type === 'cosmo') {
      if (centerStage) {
        let restingRobotImg = document.getElementById('restingRobotImg');
        if (!restingRobotImg) {
          centerStage.innerHTML = `
            <div class="resting-robot-wrapper" id="restingRobotWrapper" title="Robot Companion (Click to wave)">
              <img id="restingRobotImg" class="resting-robot-img" src="../assets/pet/${pet.isSleeping ? 'vayli_sleeping.png' : 'vayli_idle.png'}" alt="Robot Companion" />
            </div>
          `;
          const wrap = document.getElementById('restingRobotWrapper');
          if (wrap) {
            wrap.onclick = (e) => {
              e.stopPropagation();
              petThePet();
            };
          }
          restingRobotImg = document.getElementById('restingRobotImg');
        }
        const poseImgMap = {
          waving: '../assets/pet/vayli_waving.png',
          workout: '../assets/pet/vayli_workout.png',
          sleeping: '../assets/pet/vayli_sleeping.png',
          sleepy: '../assets/pet/vayli_sleeping.png',
          study: '../assets/pet/vayli_study.png',
          vscode: '../assets/pet/vayli_study.png',
          thinking: '../assets/pet/vayli_study.png',
          focused: '../assets/pet/vayli_study.png',
          idle: '../assets/pet/vayli_idle.png'
        };
        if (restingRobotImg) {
          restingRobotImg.src = poseImgMap[poseKey] || poseImgMap[targetState] || '../assets/pet/vayli_idle.png';
        }
      }
      if (vayliPetBodyImg) {
        const spriteMap = {
          sleeping: { b: '../assets/pet/body.sleeping.png', p: '../assets/pet/props.sleeping.png' },
          sleepy: { b: '../assets/pet/body.sleepy.png', p: '../assets/pet/props.sleepy.png' },
          workout: { b: '../assets/pet/body.charging.png', p: '../assets/pet/props.charging.png' },
          waving: { b: '../assets/pet/body.wave-01.png', p: '../assets/pet/props.wave-01.png' },
          coffee: { b: '../assets/pet/body.coffee-break.png', p: '../assets/pet/props.coffee-break.png' },
          happy: { b: '../assets/pet/body.happy.png', p: '../assets/pet/props.happy.png' },
          music: { b: '../assets/pet/body.music-01.png', p: '../assets/pet/props.music-01.png' },
          spotify: { b: '../assets/pet/body.music-01.png', p: '../assets/pet/props.music-01.png' },
          peek: { b: '../assets/pet/body.peek.png', p: '../assets/pet/props.peek.png' },
          'low-battery': { b: '../assets/pet/body.low-battery.png', p: '../assets/pet/props.low-battery.png' }
        };
        const chosen = spriteMap[poseKey] || spriteMap[targetState];
        if (chosen) {
          vayliPetBodyImg.src = chosen.b;
          if (vayliPetPropImg) vayliPetPropImg.src = chosen.p;
        } else {
          vayliPetBodyImg.src = '../assets/new_avatar/blank_visor_256.png';
          if (vayliPetPropImg) vayliPetPropImg.src = '../assets/pet/props.idle.png';
        }
      }
    } else {
      // robo (Status Visor)
      if (centerStage) {
        if (!restingPetCenterController) {
          centerStage.innerHTML = '';
          restingPetCenterController = new window.NotchPetSystem.NotchPetController(centerStage, {
            size: 'notch',
            enableGaze: false,
            config: activeSettings?.petAppearance
          });
          restingPetCenterController.applyAppearance(activeSettings?.petAppearance);
        }
        restingPetCenterController.setState(targetState);
      }
    }

    if (durationMs > 0) {
      vayliPoseRevertTimer = setTimeout(() => {
        if (pet.type === 'vayli' || pet.type === 'cosmo') {
          const restingRobotImg = document.getElementById('restingRobotImg');
          if (restingRobotImg && !pet.isSleeping) {
            restingRobotImg.src = '../assets/pet/vayli_idle.png';
          }
          if (vayliPetBodyImg && !pet.isSleeping) {
            vayliPetBodyImg.src = '../assets/new_avatar/blank_visor_256.png';
            if (vayliPetPropImg) vayliPetPropImg.src = '../assets/pet/props.idle.png';
          }
        } else if (restingPetCenterController && !pet.isSleeping) {
          restingPetCenterController.setState(activeSettings?.petAppearance?.idleExpression || 'idle');
        }
        applyPetActivityState();
        if (typeof setActivePoseBtn === 'function' && !pet?.isSleeping && typeof btnPetIdle !== 'undefined') {
          setActivePoseBtn(btnPetIdle);
        }
        if (petStatusFeedback && !pet?.isSleeping) {
          petStatusFeedback.textContent = "Online and calibrated";
        }
        vayliPoseRevertTimer = null;
      }, durationMs);
    }
  }
  window.setVayliPetPose = setVayliPetPose;

  // Live Battery Tracker (Reference Images 2 & 3: ⚡ [====] 54)
  const restingBatteryNum = document.getElementById('restingBatteryNum');
  const restingBatteryFill = document.getElementById('restingBatteryFill');
  const restingChargingBolt = document.getElementById('restingChargingBolt');
  const headerBatteryPct = document.getElementById('headerBatteryPct');
  const headerBatteryFill = document.getElementById('headerBatteryFill');

  let lastChargingState = null;
  function setBatteryUI(pct, isCharging = true) {
    const clamped = Math.max(5, Math.min(100, Math.round(pct)));
    userActivityState.batteryPct = clamped;
    const wasCharging = lastChargingState;
    lastChargingState = !!isCharging;
    isBatteryCharging = !!isCharging;
    userActivityState.isCharging = isBatteryCharging;

    // Trigger brief delightful charging acknowledgment when newly connected or unplugged
    if (wasCharging !== null && activeSettings?.liveActivities?.charging !== false) {
      if (wasCharging === false && isBatteryCharging) {
        triggerPetReaction('charging', 4500);
        triggerNotchToast('message', getEventDurationMs(), `Battery Charging · ${clamped}%`);
      } else if (wasCharging === true && !isBatteryCharging) {
        triggerNotchToast('message', getEventDurationMs(), `Power Unplugged · ${clamped}%`);
      }
    } else if (wasCharging === false && isBatteryCharging) {
      triggerPetReaction('charging', 4500);
    }
    applyPetActivityState();

    if (restingBatteryNum) restingBatteryNum.textContent = `${clamped}`;
    if (restingBatteryFill) {
      const maxW = 16.0;
      const fillW = Math.max(1.8, Math.min(maxW, (clamped / 100) * maxW));
      restingBatteryFill.setAttribute('width', fillW.toFixed(1));
      let fillCol = '#22c55e';
      if (clamped <= 15) fillCol = '#ef4444';
      else if (clamped <= 25) fillCol = '#f59e0b';
      restingBatteryFill.setAttribute('fill', fillCol);
      restingBatteryFill.style.fill = fillCol;
    }
    if (restingChargingBolt) {
      restingChargingBolt.style.display = isCharging ? 'inline-block' : 'none';
    }
    if (headerBatteryPct) headerBatteryPct.textContent = `${clamped}%`;
    if (headerBatteryFill) headerBatteryFill.style.width = `${clamped}%`;
  }

  if (navigator.getBattery) {
    navigator.getBattery().then(battery => {
      setBatteryUI(battery.level * 100, battery.charging);
      battery.addEventListener('levelchange', () => setBatteryUI(battery.level * 100, battery.charging));
      battery.addEventListener('chargingchange', () => setBatteryUI(battery.level * 100, battery.charging));
    }).catch(() => setBatteryUI(100, true));
  } else {
    setBatteryUI(100, true);
  }

  // Circular Gauges for System Tile (Image 10: CPU, RAM, DISK)
  const gaugeCpuPath = document.getElementById('gaugeCpuPath');
  const gaugeCpuText = document.getElementById('gaugeCpuText');
  const gaugeRamPath = document.getElementById('gaugeRamPath');
  const gaugeRamText = document.getElementById('gaugeRamText');
  const cpuMetricBar = document.getElementById('cpuMetricBar');
  const cpuMetricDot = document.getElementById('cpuMetricDot');
  const cpuMetricVal = document.getElementById('cpuMetricVal');
  const gpuMetricBar = document.getElementById('gpuMetricBar');
  const gpuMetricDot = document.getElementById('gpuMetricDot');
  const gpuMetricVal = document.getElementById('gpuMetricVal');
  const ramMetricBar = document.getElementById('ramMetricBar');
  const ramMetricDot = document.getElementById('ramMetricDot');
  const ramMetricVal = document.getElementById('ramMetricVal');
  const netSpeedDown = document.getElementById('netSpeedDown');
  const netSpeedUp = document.getElementById('netSpeedUp');

  function updateSystemGauges(metrics) {
    if (!metrics) return;
    const cpu = Math.max(1, Math.min(100, Math.round(metrics.cpuPercent ?? metrics.cpu?.percent ?? 0)));
    const mem = Math.max(1, Math.min(100, Math.round(metrics.memPercent ?? metrics.memory?.percent ?? 0)));
    const gpu = Math.max(1, Math.min(100, Math.round(metrics.gpuPercent ?? 15)));
    const gpuTemp = Math.round(metrics.gpuTemp ?? 54);

    // 2x2 System Metrics Card (Reference Image 10 Standard)
    if (cpuMetricBar) cpuMetricBar.style.width = `${cpu}%`;
    if (cpuMetricDot) cpuMetricDot.style.left = `${cpu}%`;
    if (cpuMetricVal) cpuMetricVal.textContent = `${cpu}%`;

    if (gpuMetricBar) gpuMetricBar.style.width = `${gpu}%`;
    if (gpuMetricDot) gpuMetricDot.style.left = `${gpu}%`;
    if (gpuMetricVal) {
      gpuMetricVal.innerHTML = `${gpu}% <span class="metric-temp" id="gpuTempMetricVal">${gpuTemp}°</span>`;
    }

    if (ramMetricBar) ramMetricBar.style.width = `${mem}%`;
    if (ramMetricDot) ramMetricDot.style.left = `${mem}%`;
    if (ramMetricVal) ramMetricVal.textContent = `${mem}%`;

    if (netSpeedDown) netSpeedDown.textContent = metrics.downSpeedStr || '7 KB/s';
    if (netSpeedUp) netSpeedUp.textContent = metrics.upSpeedStr || '277 KB/s';
  }

  // 2x2 Calendar Card Engine (Top-Left Home Card)
  function renderCalendarCard() {
    const now = new Date();
    const dayNum = now.getDate();
    const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

    const calBigDay = document.getElementById('calBigDay');
    const calDayName = document.getElementById('calDayName');
    const calMonthName = document.getElementById('calMonthName');
    const calWeekBadge = document.getElementById('calWeekBadge');
    const calWeekStrip = document.getElementById('calWeekStrip');

    if (calBigDay) calBigDay.textContent = String(dayNum);
    if (calDayName) calDayName.textContent = dayNames[now.getDay()];
    if (calMonthName) calMonthName.textContent = monthNames[now.getMonth()];

    // Calculate Week number
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const pastDaysOfYear = (now - startOfYear) / 86400000;
    const weekNum = Math.ceil((pastDaysOfYear + startOfYear.getDay() + 1) / 7);
    if (calWeekBadge) calWeekBadge.textContent = `Week ${weekNum}`;

    if (calWeekStrip) {
      const currentDayOfWeek = now.getDay();
      const sundayDate = new Date(now);
      sundayDate.setDate(now.getDate() - currentDayOfWeek);

      let stripHtml = '';
      for (let i = 0; i < 7; i++) {
        const d = new Date(sundayDate);
        d.setDate(sundayDate.getDate() + i);
        const isToday = (d.getDate() === now.getDate() && d.getMonth() === now.getMonth());
        stripHtml += `
          <div class="cal-day-col ${isToday ? 'is-today' : ''}">
            <span class="cal-d-letter">${dayLetters[i]}</span>
            <span class="cal-d-num">${d.getDate()}</span>
          </div>
        `;
      }
      calWeekStrip.innerHTML = stripHtml;
    }
  }
  renderCalendarCard();

  // 2x2 Focus Timer Controls (Top-Right Home Card)
  activeFocusPreset = 25;
  const focusHomeDigits = document.getElementById('focusHomeDigits');
  const focusHomeRingFill = document.getElementById('focusHomeRingFill');
  const focusHomePresetSub = document.getElementById('focusHomePresetSub');
  const btnFocusHomePlay = document.getElementById('btnFocusHomePlay');
  const focusHomePlaySvg = document.getElementById('focusHomePlaySvg');
  const btnFocusMinus = document.getElementById('btnFocusMinus');
  const btnFocusPlus = document.getElementById('btnFocusPlus');
  const btnHomeCenterBell = document.getElementById('btnHomeCenterBell');

  if (btnHomeCenterBell) {
    btnHomeCenterBell.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      switchTab('tab-reminders');
    });
  }

  if (btnFocusMinus) {
    btnFocusMinus.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      activeFocusPreset = Math.max(5, activeFocusPreset - 5);
      if (focusHomePresetSub) focusHomePresetSub.textContent = `${activeFocusPreset} + 5 min`;
      if (focusHomeDigits) focusHomeDigits.textContent = `${String(activeFocusPreset).padStart(2, '0')}:00`;
    });
  }

  if (btnFocusPlus) {
    btnFocusPlus.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      activeFocusPreset = Math.min(90, activeFocusPreset + 5);
      if (focusHomePresetSub) focusHomePresetSub.textContent = `${activeFocusPreset} + 5 min`;
      if (focusHomeDigits) focusHomeDigits.textContent = `${String(activeFocusPreset).padStart(2, '0')}:00`;
    });
  }

  if (btnFocusHomePlay) {
    btnFocusHomePlay.addEventListener('click', async (e) => {
      e.stopPropagation();
      playHapticPop();
      const s = await window.notch?.getTimerState?.();
      const isRunning = Boolean(s?.focus?.running);
      if (!isRunning) {
        if (focusHomePlaySvg) focusHomePlaySvg.innerHTML = '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
        await window.notch?.startFocus?.(activeFocusPreset || 25);
      } else {
        if (focusHomePlaySvg) focusHomePlaySvg.innerHTML = '<polygon points="6 4 20 12 6 20 6 4"/>';
        await window.notch?.pauseFocus?.();
      }
    });
  }

  // 2x2 Weather Glance Card
  const homeCardWeather = document.getElementById('homeCardWeather');
  const weatherHomeTemp = document.getElementById('weatherHomeTemp');
  const weatherHomeCondition = document.getElementById('weatherHomeCondition');
  const weatherHomeHighLow = document.getElementById('weatherHomeHighLow');
  const weatherHomeIcon = document.getElementById('weatherHomeIcon');

  if (homeCardWeather) {
    homeCardWeather.addEventListener('click', () => {
      playHapticPop();
      switchTab('tab-weather');
    });
  }

  const restingWeatherGroup = document.getElementById('restingWeatherGroup');
  if (restingWeatherGroup) {
    restingWeatherGroup.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (window.notch?.expand) {
        requestedTabFromIPC = 'tab-weather';
        window.notch.expand();
        switchTab('tab-weather');
        setTimeout(() => { requestedTabFromIPC = null; }, 600);
      }
    });
  }

  // ===========================================================================
  // NOTCHPIXEL NOTE UI & SCRATCHPAD (Verbatim NotchPixel BuildNote & DrawNoteTile)
  // ===========================================================================
  const notchNoteModal = document.getElementById('notchNoteModal');
  const noteModalBackdrop = document.getElementById('noteModalBackdrop');
  const notchNoteEditor = document.getElementById('notchNoteEditor');
  const btnNoteClear = document.getElementById('btnNoteClear');
  const btnNoteDone = document.getElementById('btnNoteDone');
  const notchNoteStatusDot = document.getElementById('notchNoteStatusDot');
  const notchNoteSaveStatus = document.getElementById('notchNoteSaveStatus');
  const homeNotesCard = document.getElementById('homeNotesCard');
  const notesLeadText = document.getElementById('notesLeadText');
  const pillSlotNote = document.getElementById('pillSlotNote');
  const pillNotePreview = document.getElementById('pillNotePreview');

  let currentNoteText = '';

  async function syncNoteUI(text) {
    currentNoteText = text || '';
    if (notchNoteEditor && notchNoteEditor.value !== currentNoteText) {
      notchNoteEditor.value = currentNoteText;
    }
    if (typeof quickNoteTextarea !== 'undefined' && quickNoteTextarea && quickNoteTextarea.value !== currentNoteText) {
      quickNoteTextarea.value = currentNoteText;
    }
    // Update NotchPixel Note Tile Preview (WrapNote verbatim)
    if (notesLeadText) {
      const trimmed = currentNoteText.trim();
      if (!trimmed) {
        notesLeadText.textContent = 'Click to write a note';
        notesLeadText.classList.add('is-empty');
        notesLeadText.title = 'A sticky note. Click it to write.';
      } else {
        notesLeadText.textContent = trimmed;
        notesLeadText.classList.remove('is-empty');
        notesLeadText.title = trimmed;
      }
    }
    // Update Collapsed Pill Glance
    if (pillNotePreview) {
      const firstLine = currentNoteText.trim().split('\n')[0];
      pillNotePreview.textContent = firstLine || 'Click to write a note';
    }
  }

  function openNoteModal() {
    if (!notchNoteModal) return;
    switchTab('tab-notes');
    if (!isExpanded) {
      expandNotch();
    }
    notchNoteModal.classList.remove('hidden');
    if (notchNoteEditor) {
      setTimeout(() => {
        notchNoteEditor.focus();
        notchNoteEditor.selectionStart = notchNoteEditor.selectionEnd = notchNoteEditor.value.length;
      }, 50);
    }
    playHapticPop();
    setVayliPetPose('study', 8000);
    reportInteractiveBounds();
  }

  function closeNoteModal() {
    if (!notchNoteModal) return;
    notchNoteModal.classList.add('hidden');
    if (notchNoteEditor) notchNoteEditor.blur();
    if (currentActiveTabId === 'tab-notes') {
      switchTab('tab-home');
    }
    reportInteractiveBounds();
  }

  if (homeNotesCard) {
    homeNotesCard.addEventListener('click', (e) => {
      e.stopPropagation();
      openNoteModal();
    });
  }

  if (pillSlotNote) {
    pillSlotNote.addEventListener('click', (e) => {
      e.stopPropagation();
      openNoteModal();
    });
  }

  if (noteModalBackdrop) {
    noteModalBackdrop.addEventListener('click', closeNoteModal);
  }

  if (btnNoteDone) {
    btnNoteDone.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      closeNoteModal();
    });
  }

  if (btnNoteClear) {
    btnNoteClear.addEventListener('click', async (e) => {
      e.stopPropagation();
      playHapticPop();
      if (notchNoteEditor) notchNoteEditor.value = '';
      await syncNoteUI('');
      if (window.notch?.saveNoteContent) {
        await window.notch.saveNoteContent('');
      } else if (window.notch?.saveNotes) {
        await window.notch.saveNotes('');
      }
      if (notchNoteSaveStatus) notchNoteSaveStatus.textContent = 'Cleared';
      setTimeout(() => {
        if (notchNoteSaveStatus) notchNoteSaveStatus.textContent = 'Autosaved';
      }, 1200);
    });
  }

  if (notchNoteEditor) {
    notchNoteEditor.addEventListener('input', () => {
      const val = notchNoteEditor.value;
      if (notchNoteStatusDot) notchNoteStatusDot.classList.add('saving');
      if (notchNoteSaveStatus) notchNoteSaveStatus.textContent = 'Saving...';
      clearTimeout(noteDebounceTimer);
      noteDebounceTimer = setTimeout(async () => {
        if (window.notch?.saveNoteContent) {
          await window.notch.saveNoteContent(val);
        } else if (window.notch?.saveNotes) {
          await window.notch.saveNotes(val);
        }
        await syncNoteUI(val);
        if (notchNoteStatusDot) notchNoteStatusDot.classList.remove('saving');
        if (notchNoteSaveStatus) notchNoteSaveStatus.textContent = 'Autosaved';
      }, 400);
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (e.defaultPrevented) return;
    if (typeof notchSpotlightModal !== 'undefined' && notchSpotlightModal && !notchSpotlightModal.classList.contains('hidden')) {
      e.preventDefault();
      e.stopPropagation();
      closeSpotlight();
      return;
    }
    if (!notchNoteModal?.classList.contains('hidden')) {
      e.preventDefault();
      e.stopPropagation();
      closeNoteModal();
      return;
    }
    if (typeof isShelfSelectMode !== 'undefined' && isShelfSelectMode) {
      const activeTab = document.querySelector('.tab-panel.active');
      if (activeTab && activeTab.id === 'tab-shelf') {
        e.preventDefault();
        e.stopPropagation();
        isShelfSelectMode = false;
        selectedShelfFileIds.clear();
        renderShelf();
        return;
      }
    }
    if (typeof currentNotchMode !== 'undefined' && currentNotchMode === 'notification') {
      e.preventDefault();
      e.stopPropagation();
      dismissNotificationNow();
      return;
    }
    if (notchContainer?.classList.contains('expanded') || document.body?.classList.contains('is-expanded') || isExpanded) {
      e.preventDefault();
      e.stopPropagation();
      window.notch?.collapse?.();
    }
  });

  // Header Theme & Liquid Glass Finish Cycle (Reference Image 2 Right Palette Control)
  const btnHeaderTheme = document.getElementById('btnHeaderTheme');
  const themeColors = ['#38bdf8', '#10b981', '#f59e0b', '#0a84ff', '#f43f5e', '#ffffff'];
  const glassFinishes = ['adaptive', 'clear', 'tinted', 'pearl'];
  let currentThemeIdx = 0;

  if (btnHeaderTheme) {
    btnHeaderTheme.addEventListener('click', () => {
      currentThemeIdx = (currentThemeIdx + 1) % themeColors.length;
      const nextColor = themeColors[currentThemeIdx];
      notchContainer.style.setProperty('--edge-color', nextColor);
      notchContainer.style.setProperty('--edge-glow-color', nextColor);
      if (activeSettings?.theme === 'liquid-glass' && window.notch?.saveSettings) {
        const curFin = activeSettings?.notchLiquidGlass?.finish || 'adaptive';
        const nextFin = glassFinishes[(glassFinishes.indexOf(curFin) + 1) % glassFinishes.length];
        window.notch.saveSettings({
          notchLiquidGlass: {
            ...(activeSettings?.notchLiquidGlass || {}),
            finish: nextFin,
            overLight: nextFin === 'pearl'
          }
        }).catch(() => {});
      }
      playHapticPop();
    });
  }

  // Header Robot Face Pill Click (Opens Companion Settings)
  const headerRobotPill = document.getElementById('headerRobotPill');
  if (headerRobotPill) {
    headerRobotPill.addEventListener('click', () => {
      if (typeof triggerChaiBreak === 'function') triggerChaiBreak(4500);
      if (window.notch?.openSettings) {
        window.notch.openSettings('pet-appearance');
      }
    });
  }

  // Header Settings Button Click (Opens dedicated Vayli Settings Window)
  const btnHeaderSettings = document.getElementById('btnHeaderSettings');
  if (btnHeaderSettings) {
    btnHeaderSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (window.notch?.openSettings) {
        window.notch.openSettings();
      } else {
        switchTab('tab-tools');
      }
    });
  }

  // Header Elements for dynamic title and date
  const headerTitle = document.querySelector('.vayli-header-title');
  const headerDivider = document.querySelector('.vayli-header-divider');
  const headerDate = document.getElementById('headerLiveDate');

  function updateHeaderForTab(tabId) {
    if (!headerTitle) return;
    const now = new Date();
    const dayStr = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
    const shortDayStr = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

    if (tabId === 'tab-home') {
      headerTitle.textContent = 'Home';
      if (headerDivider) headerDivider.style.display = 'inline';
      if (headerDate) {
        headerDate.style.display = 'inline';
        headerDate.textContent = dayStr;
      }
    } else if (tabId === 'tab-clipboard') {
      headerTitle.textContent = 'Clipboard';
      if (headerDivider) headerDivider.style.display = 'inline';
      if (headerDate) {
        headerDate.style.display = 'inline';
        headerDate.textContent = `${fullClipboardItems ? fullClipboardItems.length : 6} items`;
      }
    } else if (tabId === 'tab-shelf') {
      headerTitle.textContent = 'File Shelf';
      if (headerDivider) headerDivider.style.display = 'inline';
      if (headerDate) {
        headerDate.style.display = 'inline';
        headerDate.textContent = 'Parked files';
      }
    } else if (tabId === 'tab-drop') {
      headerTitle.textContent = 'Phone Drop';
      if (headerDivider) headerDivider.style.display = 'none';
      if (headerDate) headerDate.style.display = 'none';
    } else if (tabId === 'tab-screentime') {
      headerTitle.textContent = 'Screen Time';
      if (headerDivider) headerDivider.style.display = 'inline';
      if (headerDate) {
        headerDate.style.display = 'inline';
        headerDate.textContent = shortDayStr;
      }
    } else if (tabId === 'tab-notes') {
      headerTitle.textContent = 'Notes';
      if (headerDivider) headerDivider.style.display = 'inline';
      if (headerDate) {
        headerDate.style.display = 'inline';
        headerDate.textContent = 'Scratchpad';
      }
    } else if (tabId === 'tab-tools') {
      headerTitle.textContent = 'Tools & Focus';
      if (headerDivider) headerDivider.style.display = 'inline';
      if (headerDate) {
        headerDate.style.display = 'inline';
        headerDate.textContent = 'Timers';
      }
    } else if (tabId === 'tab-ai') {
      headerTitle.textContent = 'System';
      if (headerDivider) headerDivider.style.display = 'inline';
      if (headerDate) {
        headerDate.style.display = 'inline';
        headerDate.textContent = 'Diagnostics';
      }
    } else if (tabId === 'tab-weather') {
      headerTitle.textContent = 'Weather';
      if (headerDivider) headerDivider.style.display = 'inline';
      if (headerDate) {
        headerDate.style.display = 'inline';
        headerDate.textContent = currentDisplayLocation || (currentCity === 'auto' ? 'Current Location' : currentCity);
      }
    }
  }

  // Floating Bottom Dock Wireup (Single-Active Routing & Zero-Overlap)
  const DOCK_TAB_MAP = {
    'tab-home': 'dockBtnHome',
    'tab-ai': 'dockBtnAI',
    'tab-clipboard': 'dockBtnClipboard',
    'tab-shelf': 'dockBtnShelf',
    'tab-drop': 'dockBtnDrop',
    'tab-weather': 'dockBtnWeather',
    'tab-screentime': 'dockBtnScreenTime',
    'tab-notes': 'dockBtnNotes',
    'tab-tools': 'dockBtnTools'
  };

  const dockBtns = document.querySelectorAll('.dock-btn');
  dockBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      playHapticPop();
      const tabId = btn.dataset.tab;

      if (tabId) {
        switchTab(tabId, btn.id);
      } else if (btn.id === 'dockBtnSettings' || btn.id === 'dockBtnPlus') {
        if (window.notch?.openSettings) {
          window.notch.openSettings();
        } else {
          switchTab('tab-tools');
        }
      }
    });
  });

  // Home Dashboard Quick-Links to Full Feature Tabs
  const homeCardScreenTime = document.querySelector('.vcard-screentime');
  if (homeCardScreenTime) {
    homeCardScreenTime.style.cursor = 'pointer';
    homeCardScreenTime.title = 'Open Screen Time Dashboard';
    homeCardScreenTime.addEventListener('click', () => {
      playHapticPop();
      switchTab('tab-screentime');
    });
  }

  const homeCardSystem = document.querySelector('.vcard-system');
  if (homeCardSystem) {
    homeCardSystem.style.cursor = 'pointer';
    homeCardSystem.title = 'Open System Hardware';
    homeCardSystem.addEventListener('click', () => {
      playHapticPop();
      switchTab('tab-ai');
    });
  }

  const homeCardFocus = document.querySelector('.vcard-focus');
  if (homeCardFocus) {
    homeCardFocus.style.cursor = 'pointer';
    homeCardFocus.title = 'Open Focus & Productivity Tools';
    homeCardFocus.addEventListener('click', (e) => {
      if (e.target.closest('#btnFocusPlay')) return;
      playHapticPop();
      switchTab('tab-tools');
    });
  }

  const homeCardClipboard = document.querySelector('.vcard-clipboard');
  if (homeCardClipboard) {
    homeCardClipboard.style.cursor = 'pointer';
    homeCardClipboard.title = 'Open Clipboard History';
    homeCardClipboard.addEventListener('click', (e) => {
      if (e.target.closest('.clip-vrow-copy')) return;
      playHapticPop();
      switchTab('tab-clipboard');
    });
  }

  const homeCardNotes = document.querySelector('.vcard-notes');
  if (homeCardNotes) {
    homeCardNotes.style.cursor = 'pointer';
    homeCardNotes.title = 'Open Notes & Tasks';
    homeCardNotes.addEventListener('click', (e) => {
      if (e.target.closest('.notes-input-row')) return;
      playHapticPop();
      switchTab('tab-notes');
    });
  }

  const pillTagWrapper = document.getElementById('pillTagWrapper');
  if (pillTagWrapper) {
    pillTagWrapper.addEventListener('click', (e) => {
      e.stopPropagation();
      petThePet();
      window.notch.expand();
    });
  }

  window.switchTab = switchTab;
  function switchTab(tabId, customDockBtnId = null, skipTransition = false, forceSync = false) {
    if (tabId === 'tab-pet') tabId = 'tab-home';

    const noteModal = document.getElementById('notchNoteModal');
    if (tabId === 'tab-message') {
      tabId = 'tab-notes';
      if (noteModal) noteModal.classList.remove('hidden');
    } else if (tabId === 'tab-notes') {
      // Notes panel displays notes & checklist; keep noteModal if opened via note card
    } else {
      if (noteModal) noteModal.classList.add('hidden');
    }
    const prevTabId = currentActiveTabId;
    if (!forceSync && prevTabId === tabId && isExpanded) {
      if (tabId !== 'tab-notes' && noteModal) noteModal.classList.add('hidden');
      return;
    }
    currentActiveTabId = tabId;

    if (tabId !== 'tab-audio') {
      if (typeof window.stopCallAudioAndCameraPreview === 'function') {
        window.stopCallAudioAndCameraPreview();
      }
    } else {
      setTimeout(() => {
        if (typeof window.refreshCallAudioEndpoints === 'function') {
          window.refreshCallAudioEndpoints();
        }
      }, 40);
      setTimeout(() => {
        if (currentActiveTabId === 'tab-audio' && isExpanded && typeof window.startCallAudioLiveVu === 'function') {
          window.startCallAudioLiveVu();
        }
      }, 200);
    }

    notchContainer.classList.remove(
      'tab-music-active', 'tab-reminders-active', 'tab-home-active',
      'tab-clipboard-active', 'tab-shelf-active', 'tab-notes-active',
      'tab-links-active', 'tab-gaming-active', 'tab-ai-active', 'tab-tools-active',
      'tab-weather-active', 'tab-screentime-active', 'tab-drop-active',
      'tab-message-active', 'tab-system-active', 'tab-audio-active'
    );
    const tabSuffix = tabId.replace('tab-', '');
    notchContainer.classList.add(`tab-${tabSuffix}-active`);

    const npDockBtns = document.querySelectorAll('#notchpixelTopDock .np-dock-btn');
    let matchedBtn = false;
    npDockBtns.forEach(btn => {
      let isMatch = false;
      if (customDockBtnId) {
        isMatch = (btn.id === customDockBtnId);
      } else {
        isMatch = (btn.dataset.tab === tabId);
      }
      if (isMatch) matchedBtn = true;
      btn.classList.toggle('active', isMatch);
    });
    if (!matchedBtn) {
      npDockBtns.forEach(btn => {
        const isMatch = (btn.dataset.tab === tabId) ||
          (tabId === 'tab-notes' && (btn.dataset.tab === 'tab-links' || btn.dataset.tab === 'tab-notes'));
        if (!matchedBtn && isMatch) {
          btn.classList.add('active');
          matchedBtn = true;
        } else if (!isMatch) {
          btn.classList.remove('active');
        }
      });
    }

    navBtns.forEach(btn => {
      const match = btn.dataset.tab === tabId;
      btn.classList.toggle('active', match);
      if (match) updateSliderPosition(btn);
    });
    tabPanels.forEach(panel => {
      panel.classList.toggle('active', panel.id === tabId);
    });

    // Update bottom dock active icon: ensure strictly ONE active button at all times
    const targetDockId = customDockBtnId || DOCK_TAB_MAP[tabId] || null;
    dockBtns.forEach(btn => {
      const isTarget = targetDockId ? (btn.id === targetDockId) : (btn.dataset.tab === tabId);
      btn.classList.toggle('active', !!isTarget);
    });

    updateHeaderForTab(tabId);
    playHapticPop();
    if (window.notch?.notifyTabSwitched) {
      window.notch.notifyTabSwitched(tabId);
    }

    if (isExpanded && !skipTransition) {
      const curW = lastMeasuredW || (notchContainer ? notchContainer.offsetWidth : 0);
      const curH = lastMeasuredH || (notchContainer ? notchContainer.offsetHeight : 0);
      const targetBounds = typeof getNotchTargetBounds === 'function' ? getNotchTargetBounds() : null;
      if (targetBounds && (Math.abs(curW - targetBounds.w) > 2 || Math.abs(curH - targetBounds.h) > 2)) {
        if (animFrameId) {
          cancelAnimationFrame(animFrameId);
          animFrameId = null;
        }
        isTransitionActive = false;
        notchContainer.classList.remove('transition-active', 'is-opening', 'is-closing');
        setNotchFsmState('EXPANDED');
        notchContainer.style.setProperty('width', targetBounds.w + 'px', 'important');
        notchContainer.style.setProperty('height', targetBounds.h + 'px', 'important');
        lastMeasuredW = targetBounds.w;
        lastMeasuredH = targetBounds.h;
        updateNotchContour(false, targetBounds.w, targetBounds.h);
        if (window.notch?.setExpandedDimensions) {
          window.notch.setExpandedDimensions(targetBounds.w, targetBounds.h);
        }
        syncSettledGlassGeometry(true, targetBounds.w, targetBounds.h);
      }
      reportInteractiveBounds();
    }

    // Defer heavy data fetches so tab panel repainting renders at 60 FPS without frame drops
    setTimeout(() => {
      if (tabId === 'tab-home' || tabId === 'tab-screentime') {
        updateScreenTime();
      } else if (tabId === 'tab-weather') {
        loadWeather(currentCity);
      } else if (tabId === 'tab-tools') {
        if (typeof updateToolsGridCardCount === 'function') updateToolsGridCardCount();
        renderCalendar();
        renderWorldClocks();
      } else if (tabId === 'tab-drop') {
        loadDropServerInfo();
        updateDropStagedBadge();
      } else if (tabId === 'tab-ai') {
        loadSpecialistMetrics();
      } else if (tabId === 'tab-system') {
        if (typeof refreshSystemControlCenter === 'function') refreshSystemControlCenter();
        if (typeof updateWellnessControlBar === 'function') updateWellnessControlBar();
      } else if (tabId === 'tab-reminders') {
        if (typeof loadNotifications === 'function') loadNotifications();
      }
    }, 40);
  }
  window.__switchTab = switchTab;

  const DOCK_MOD_SELECTORS = {
    home: '#npDockBtnHome, #dockBtnHome',
    weather: '#npDockBtnWeather, #dockBtnWeather',
    system: '#npDockBtnSystem, #dockBtnAI',
    clipboard: '#npDockBtnClipboard, #dockBtnClipboard',
    shelf: '#npDockBtnShelf, #dockBtnShelf',
    drop: '#npDockBtnDrop, #dockBtnDrop',
    screentime: '#npDockBtnScreenTime, #dockBtnScreenTime',
    notes: '#npDockBtnLinks, #dockBtnNotes',
    links: '#npDockBtnLinks',
    timers: '#dockBtnTools',
    music: '#npDockBtnMusic',
    reminders: '#npDockBtnNotifs',
    analytics: '#npDockBtnMetrics',
    aicoding: '#npDockBtnMetrics',
    audio: '#btnAudioOutputToggleTop'
  };

  function applyDockModulesVisibility(dockMods) {
    if (!dockMods || typeof dockMods !== 'object') return;
    Object.entries(DOCK_MOD_SELECTORS).forEach(([key, sel]) => {
      const btns = document.querySelectorAll(sel);
      btns.forEach(btn => {
        const isVisible = dockMods[key] !== false;
        btn.style.display = isVisible ? '' : 'none';
      });
    });

    const currentBtn = document.querySelector(`.np-dock-btn[data-tab="${currentActiveTabId}"], .dock-btn[data-tab="${currentActiveTabId}"]`);
    if (currentBtn && currentBtn.style.display === 'none') {
      switchTab('tab-home');
    }
  }

  function applyHomeWidgetsVisibility(homeWidgets) {
    if (!homeWidgets || typeof homeWidgets !== 'object') return;
    const HOME_CARD_SELECTORS = {
      media: '.vcard-media, #homeCardMedia',
      volume: '.vcard-volume, #homeCardVolume',
      screentime: '.vcard-screentime, #homeCardScreenTime',
      system: '#homeCardMetrics, .card-system-metrics, .vcard-system',
      weather: '#homeCardWeather, .card-weather-glance, .vcard-weather',
      focus: '#homeCardFocus, .card-focus-timer, .vcard-focus',
      calendar: '#homeCardCalendar, .card-calendar',
      clipboard: '.vcard-clipboard, #homeCardClipboard',
      notes: '.vcard-notes, #homeCardNotes'
    };

    Object.entries(HOME_CARD_SELECTORS).forEach(([key, sel]) => {
      const card = document.querySelector(sel);
      if (card) {
        const isVisible = homeWidgets[key] !== false;
        card.style.display = isVisible ? '' : 'none';
        card.classList.remove('is-span-2');
      }
    });

    const wrapper = document.querySelector('#tab-home .home-2x2-wrapper');
    if (wrapper) {
      const visibleCards = Array.from(wrapper.querySelectorAll('.home-card-2x2'))
        .filter((el) => el.style.display !== 'none');
      const count = visibleCards.length;
      wrapper.dataset.visibleCount = String(count);
      if (count === 1 && visibleCards[0]) {
        visibleCards[0].classList.add('is-span-2');
      } else if (count === 3 && visibleCards[2]) {
        visibleCards[2].classList.add('is-span-2');
      }
    }
    if (isExpanded && currentActiveTabId === 'tab-home' && typeof reportInteractiveBounds === 'function') {
      requestAnimationFrame(() => reportInteractiveBounds());
    }
  }

  if (window.notch?.onOpenTab) {
    window.notch.onOpenTab((target) => {
      const tabId = typeof target === 'string' ? target : target?.tab;
      const sub = target?.sub;
      if (tabId) {
        requestedTabFromIPC = tabId;
        switchTab(tabId, null, false);
        requestedTabFromIPC = null;
        if (sub && tabId === 'tab-tools') {
          const subBtn = document.querySelector(`.tools-subnav .subnav-btn[data-sub="${sub}"]`);
          if (subBtn) subBtn.click();
        }
      }
    });
  }

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ---------------------------------------------------------------------------
  // 5. Vayli Signature Home Panel (Weather, Sparklines, HUD)
  // ---------------------------------------------------------------------------
  // Canvas Sparkline Renderer
  function drawSparkline(canvas, dataPoints, strokeColor = '#0a84ff', fillColor = 'rgba(10, 132, 255, 0.15)') {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!dataPoints || dataPoints.length < 2) return;

    ctx.beginPath();
    const step = w / (dataPoints.length - 1);
    dataPoints.forEach((val, idx) => {
      const x = idx * step;
      const y = h - (val / 100) * (h - 4) - 2;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Fill under curve
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
  }

  // ===========================================================================
  // NOTCHPIXEL GAMING TELEMETRY & LIVE FPS ENGINE (media_1794068015364_28b3010e.jpg)
  // ===========================================================================
  let fpsFrameCount = 0;
  let fpsLastTimestamp = performance.now();
  let currentLiveFps = 120;
  let fpsRafId = null;

  function startFpsTracking() {
    if (fpsRafId) return;
    fpsLastTimestamp = performance.now();
    fpsFrameCount = 0;
    function measureFps(now) {
      fpsFrameCount++;
      const elapsed = now - fpsLastTimestamp;
      if (elapsed >= 500) {
        const rawFps = Math.round((fpsFrameCount * 1000) / elapsed);
        if (rawFps > 0) currentLiveFps = rawFps;
        const gameFpsVal = document.getElementById('gameFpsVal');
        if (gameFpsVal) {
          gameFpsVal.textContent = currentLiveFps > 0 ? String(currentLiveFps) : '-';
        }
        fpsFrameCount = 0;
        fpsLastTimestamp = now;
      }
      fpsRafId = requestAnimationFrame(measureFps);
    }
    fpsRafId = requestAnimationFrame(measureFps);
  }

  function stopFpsTracking() {
    if (fpsRafId) {
      cancelAnimationFrame(fpsRafId);
      fpsRafId = null;
    }
    const gameFpsVal = document.getElementById('gameFpsVal');
    if (gameFpsVal) {
      gameFpsVal.textContent = '-';
    }
  }

  function updateGamingStripUI(metrics) {
    if (!metrics) return;
    const cpuVal = metrics.cpuPercent ?? metrics.cpu?.percent ?? 0;
    const gpuVal = metrics.gpuPercent ?? 0;
    const gpuTemp = metrics.gpuTemp ?? 0;
    const memVal = metrics.memPercent ?? metrics.memory?.percent ?? 0;

    const gameFpsVal = document.getElementById('gameFpsVal');
    if (gameFpsVal && !fpsRafId) {
      gameFpsVal.textContent = currentLiveFps > 0 ? String(currentLiveFps) : '-';
    }

    const gameCpuVal = document.getElementById('gameCpuVal');
    if (gameCpuVal) gameCpuVal.textContent = `${cpuVal}%`;

    const gameGpuVal = document.getElementById('gameGpuVal');
    const gameGpuTemp = document.getElementById('gameGpuTemp');
    if (gameGpuVal) gameGpuVal.textContent = `${gpuVal}%`;
    if (gameGpuTemp) gameGpuTemp.textContent = gpuTemp > 0 ? `${gpuTemp}°` : (gpuVal > 0 ? '55°' : '-');

    const gameRamVal = document.getElementById('gameRamVal');
    if (gameRamVal) gameRamVal.textContent = `${memVal}%`;

    // Download speed: e.g. "0 KB/s" or "12 KB/s"
    const downStr = metrics.downSpeedStr || (metrics.downloadSpeedKbps ? `${metrics.downloadSpeedKbps} KB/s` : '0 KB/s');
    const downParts = String(downStr).trim().split(/\s+/);
    const gameNetDownVal = document.getElementById('gameNetDownVal');
    const gameNetDownUnit = document.getElementById('gameNetDownUnit');
    if (gameNetDownVal) gameNetDownVal.textContent = downParts[0] || '0';
    if (gameNetDownUnit) gameNetDownUnit.textContent = downParts[1] || 'KB/s';

    // Upload speed: e.g. "0 KB/s" or "45 KB/s"
    const upStr = metrics.upSpeedStr || '0 KB/s';
    const upParts = String(upStr).trim().split(/\s+/);
    const gameNetUpVal = document.getElementById('gameNetUpVal');
    const gameNetUpUnit = document.getElementById('gameNetUpUnit');
    if (gameNetUpVal) gameNetUpVal.textContent = upParts[0] || '0';
    if (gameNetUpUnit) gameNetUpUnit.textContent = upParts[1] || 'KB/s';

    // 12-Hour formatted time with AM/PM e.g. "05:54 PM"
    const gameTimeVal = document.getElementById('gameTimeVal');
    if (gameTimeVal) {
      const now = new Date();
      let hrs = now.getHours();
      const period = hrs >= 12 ? 'PM' : 'AM';
      hrs = hrs % 12;
      if (hrs === 0) hrs = 12;
      const hrsStr = String(hrs).padStart(2, '0');
      const minsStr = String(now.getMinutes()).padStart(2, '0');
      gameTimeVal.innerHTML = `${hrsStr}:${minsStr} <span class="np-time-period">${period}</span>`;
    }
  }

  let isGameModeActive = false;

  // Gaming HUD Slot Click & Game Mode IPC
  const pillSlotGaming = document.getElementById('pillSlotGaming');
  if (pillSlotGaming) {
    pillSlotGaming.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (window.notch?.toggleGameMode) {
        window.notch.toggleGameMode().then(isGame => {
          isGameModeActive = Boolean(isGame);
          if (!isGame && currentNotchMode === 'gaming') {
            stopFpsTracking();
            setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
            startContourTransition();
          } else if (isGame) {
            setNotchMode('gaming');
            startFpsTracking();
            startContourTransition();
          }
        }).catch(() => { });
      }
    });
  }

  if (window.notch?.onGameModeChanged) {
    window.notch.onGameModeChanged((isGame) => {
      isGameModeActive = Boolean(isGame);
      if (isGameModeActive) {
        setNotchMode('gaming');
        startFpsTracking();
        startContourTransition();
      } else if (currentNotchMode === 'gaming') {
        stopFpsTracking();
        setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
        startContourTransition();
      }
    });
  }

  if (window.notch?.getGameMode) {
    window.notch.getGameMode().then(isGame => {
      isGameModeActive = Boolean(isGame);
      if (isGameModeActive) {
        setNotchMode('gaming');
        startFpsTracking();
        startContourTransition();
      } else if (currentNotchMode === 'gaming') {
        stopFpsTracking();
        setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
        startContourTransition();
      }
    }).catch(() => { });
  }

  // Live System Metrics Listener (100% Genuine Windows Hardware Telemetry)
  window.notch.onSystemMetrics((metrics) => {
    if (!metrics) return;
    updateGamingStripUI(metrics);

    if (!isExpanded) return;
    if (homeCpuVal) homeCpuVal.textContent = `${metrics.cpuPercent ?? metrics.cpu?.percent ?? 0}%`;
    if (homeMemVal) homeMemVal.textContent = `${metrics.memPercent ?? metrics.memory?.percent ?? 0}%`;
    if (homeMemDetail && metrics.memory) homeMemDetail.textContent = `Committed: ${metrics.memory.usedGB} GB / ${metrics.memory.totalGB} GB`;
    if (systemUptime && metrics.os) systemUptime.textContent = `Uptime ${metrics.os.uptimeFormatted}`;

    if (cpuSparkline && metrics.cpu?.history) {
      drawSparkline(cpuSparkline, metrics.cpu.history, '#0a84ff', 'rgba(10, 132, 255, 0.12)');
    }
    if (memSparkline && metrics.memory?.history) {
      drawSparkline(memSparkline, metrics.memory.history, '#10b981', 'rgba(16, 185, 129, 0.12)');
    }

    // Update Home Circular Gauges & Dedicated Hardware Dashboard
    updateSystemGauges(metrics);
    updateHardwareTelemetryUI(metrics);
  });

  window.notch.getSystemMetrics().then((metrics) => {
    if (!metrics) return;
    updateGamingStripUI(metrics);
    if (homeCpuVal) homeCpuVal.textContent = `${metrics.cpuPercent ?? metrics.cpu?.percent ?? 0}%`;
    if (homeMemVal) homeMemVal.textContent = `${metrics.memPercent ?? metrics.memory?.percent ?? 0}%`;
    if (homeMemDetail && metrics.memory) homeMemDetail.textContent = `Committed: ${metrics.memory.usedGB} GB / ${metrics.memory.totalGB} GB`;
    if (systemUptime && metrics.os) systemUptime.textContent = `Uptime ${metrics.os.uptimeFormatted}`;

    updateSystemGauges(metrics);
    updateHardwareTelemetryUI(metrics);
  }).catch(() => { });

  // Weather Engine (Open-Meteo) & Image 10 Card 3 & Dedicated tab-weather
  const weatherLeadText = document.getElementById('weatherLeadText');
  const btnWeatherSetCity = document.getElementById('btnWeatherSetCity');
  const homeWeatherCard = document.getElementById('homeWeatherCard');

  const weatherCityDropdown = document.getElementById('weatherCityDropdown');
  const btnWeatherRefresh = document.getElementById('btnWeatherRefresh');
  const weatherUpdatedTime = document.getElementById('weatherUpdatedTime');
  const weatherHeroCity = document.getElementById('weatherHeroCity');
  const weatherHeroDate = document.getElementById('weatherHeroDate');
  const weatherHeroIcon = document.getElementById('weatherHeroIcon');
  const weatherHeroTemp = document.getElementById('weatherHeroTemp');
  const weatherHeroCondition = document.getElementById('weatherHeroCondition');
  const weatherHeroRange = document.getElementById('weatherHeroRange');
  const weatherHeroFeels = document.getElementById('weatherHeroFeels');
  const weatherMetricHumidity = document.getElementById('weatherMetricHumidity');
  const weatherMetricWind = document.getElementById('weatherMetricWind');
  const weatherMetricUV = document.getElementById('weatherMetricUV');
  const weatherMetricAQI = document.getElementById('weatherMetricAQI');
  const weatherHourlyRow = document.getElementById('weatherHourlyRow');
  const weatherDailyList = document.getElementById('weatherDailyList');

  function getWeatherIconSvg(icon) {
    const s = 'width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-0.15em;flex-shrink:0;"';
    if (!icon || icon.includes('sun') || icon.includes('clear')) {
      return icon && icon.includes('cloud-sun')
        ? `<svg ${s}><path d="M12 2v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/><path d="M15.95 10A4 4 0 0 0 8.5 8.5"/><path d="M17.5 19H9a5 5 0 1 1 4.7-6.7h1.8a3.5 3.5 0 1 1 0 6.7Z" fill="currentColor" fill-opacity="0.14"/></svg>`
        : `<svg ${s}><circle cx="12" cy="12" r="4.5" fill="#FBBF24" stroke="#FBBF24"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" stroke="#FBBF24"/></svg>`;
    }
    if (icon.includes('lightning') || icon.includes('thunder')) {
      return `<svg ${s}><path d="M17.5 16H9a5 5 0 1 1 5-5h1.5a3.5 3.5 0 1 1 2 5Z"/><polyline points="13 13 10 18 14 18 11 22" stroke="#FACC15"/></svg>`;
    }
    if (icon.includes('rain')) {
      return `<svg ${s}><path d="M17.5 15H9a5 5 0 1 1 5-5h1.5a3.5 3.5 0 1 1 2 5Z"/><line x1="9" y1="18" x2="8" y2="21" stroke="#38BDF8"/><line x1="13" y1="18" x2="12" y2="21" stroke="#38BDF8"/><line x1="17" y1="18" x2="16" y2="21" stroke="#38BDF8"/></svg>`;
    }
    if (icon.includes('snow')) {
      return `<svg ${s}><path d="M12 3v18M5.2 7l13.6 10M18.8 7 5.2 17" stroke="#BAE6FD"/></svg>`;
    }
    if (icon.includes('fog')) {
      return `<svg ${s}><line x1="4" y1="9" x2="20" y2="9"/><line x1="3" y1="13" x2="18" y2="13"/><line x1="6" y1="17" x2="19" y2="17"/></svg>`;
    }
    return `<svg ${s}><path d="M17.5 19H9a5 5 0 1 1 4.7-6.7h1.8a3.5 3.5 0 1 1 0 6.7Z" fill="currentColor" fill-opacity="0.16"/></svg>`;
  }

  if (homeWeatherCard) {
    homeWeatherCard.addEventListener('click', () => {
      playHapticPop();
      switchTab('tab-weather');
    });
  }

  let lastWeatherPayload = null;
  function formatWeatherTemp(tempC) {
    if (tempC === null || tempC === undefined || !Number.isFinite(Number(tempC))) return '--°';
    const c = Number(tempC);
    const useF = activeSettings?.general?.tempUnit === 'fahrenheit';
    const val = useF ? Math.round((c * 9) / 5 + 32) : Math.round(c);
    return `${val}°${useF ? 'F' : ''}`;
  }
  function formatWeatherWind(windKmh) {
    if (windKmh === null || windKmh === undefined || !Number.isFinite(Number(windKmh))) return '--';
    const k = Number(windKmh);
    const useMph = activeSettings?.general?.windUnit === 'mph';
    const val = useMph ? Math.round(k * 0.621371) : Math.round(k);
    return `${val} ${useMph ? 'mph' : 'km/h'}`;
  }

  function renderWeatherPayload(w, targetQuery = 'auto') {
    if (!w) return;
    lastWeatherPayload = w;
    currentDisplayLocation = w.city || 'Current Location';
    const isAuto = w.isAuto || (typeof targetQuery === 'object') || (targetQuery === 'auto');

    // Sync header if currently on Weather tab
    if (currentActiveTabId === 'tab-weather' && headerDate) {
      headerDate.textContent = w.city;
    }

    const hasTemp = w.tempC !== null && w.tempC !== undefined;
    if (weatherTemp) weatherTemp.textContent = formatWeatherTemp(w.tempC);
    if (weatherCondition) weatherCondition.textContent = w.conditionText || '--';
    if (weatherHigh) weatherHigh.textContent = formatWeatherTemp(w.highC);
    if (weatherLow) weatherLow.textContent = formatWeatherTemp(w.lowC);
    if (weatherUV) weatherUV.textContent = w.uvIndex !== null && w.uvIndex !== undefined ? w.uvIndex : '--';
    if (weatherWind) weatherWind.textContent = formatWeatherWind(w.windKmh);
    if (homeCitySelect) homeCitySelect.textContent = w.city;

    // Home card 3 values
    if (weatherLeadText) weatherLeadText.textContent = hasTemp ? `${formatWeatherTemp(w.tempC)} ${w.conditionText || ''}` : 'Weather unavailable';
    if (btnWeatherSetCity) btnWeatherSetCity.textContent = w.city;

    // 2x2 Home Weather Glance Card
    if (weatherHomeTemp) weatherHomeTemp.textContent = formatWeatherTemp(w.tempC);
    if (weatherHomeCondition) weatherHomeCondition.textContent = w.conditionText || 'Partly cloudy';
    if (weatherHomeHighLow) {
      const h = formatWeatherTemp(w.highC);
      const l = formatWeatherTemp(w.lowC);
      weatherHomeHighLow.textContent = `H ${h} L ${l}`;
    }

    // Resting Notch Pill Weather (Always synced with live hardware metrics)
    const restingWeatherIcon = document.getElementById('restingWeatherIcon');
    const restingWeatherTemp = document.getElementById('restingWeatherTemp');
    if (restingWeatherTemp) restingWeatherTemp.textContent = formatWeatherTemp(w.tempC);
    if (restingWeatherIcon) restingWeatherIcon.innerHTML = getWeatherIconSvg(w.conditionIcon);

    // Dedicated Weather Tab values
    if (weatherCityDropdown) {
      if (isAuto) {
        weatherCityDropdown.value = 'auto';
        const autoOpt = weatherCityDropdown.querySelector('option[value="auto"]');
        if (autoOpt) autoOpt.textContent = `${w.displayName || w.city} (Auto)`;
      } else {
        weatherCityDropdown.value = w.city;
      }
    }

    if (weatherHeroCity) weatherHeroCity.textContent = w.city;
    if (weatherHeroDate) weatherHeroDate.textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    if (weatherHeroTemp) weatherHeroTemp.textContent = formatWeatherTemp(w.tempC);
    if (weatherHeroCondition) weatherHeroCondition.textContent = w.conditionText || 'Unavailable';
    if (weatherHeroRange) weatherHeroRange.textContent = (w.highC !== null && w.lowC !== null && w.highC !== undefined && w.lowC !== undefined) ? `H: ${formatWeatherTemp(w.highC)} · L: ${formatWeatherTemp(w.lowC)}` : '--';
    if (weatherHeroFeels) weatherHeroFeels.textContent = (w.feelsLikeC !== null && w.feelsLikeC !== undefined) ? `Feels like ${formatWeatherTemp(w.feelsLikeC)}` : (hasTemp ? `Feels like ${formatWeatherTemp(w.tempC)}` : '--');
    if (weatherHeroIcon) weatherHeroIcon.innerHTML = getWeatherIconSvg(w.conditionIcon);
    if (weatherMetricHumidity) weatherMetricHumidity.textContent = w.humidity !== null && w.humidity !== undefined ? `${w.humidity}%` : '--';
    if (weatherMetricWind) weatherMetricWind.textContent = formatWeatherWind(w.windKmh);
    if (weatherMetricUV) {
      if (w.uvIndex !== null && w.uvIndex !== undefined) {
        const uvDesc = w.uvIndex > 7 ? 'V. High' : (w.uvIndex > 5 ? 'High' : (w.uvIndex > 2 ? 'Mod' : 'Low'));
        weatherMetricUV.innerHTML = `<span class="val-num">${w.uvIndex}</span><span class="val-desc">${uvDesc}</span>`;
        weatherMetricUV.title = `UV Index: ${w.uvIndex} (${w.uvIndex > 2 ? (w.uvIndex > 5 ? (w.uvIndex > 7 ? 'Very High' : 'High') : 'Moderate') : 'Low'})`;
      } else {
        weatherMetricUV.textContent = '--';
      }
    }
    if (weatherMetricAQI) {
      if (w.aqi) {
        const aqiParts = String(w.aqi).trim().split(/\s+/);
        const aqiNum = aqiParts[0];
        const aqiLabel = aqiParts.slice(1).join(' ');
        const aqiShort = aqiLabel === 'Very Unhealthy' ? 'V. Unhealthy' : (aqiLabel === 'Unhealthy' ? 'Unhealthy' : (aqiLabel || 'Good'));
        weatherMetricAQI.innerHTML = `<span class="val-num">${aqiNum}</span><span class="val-desc">${aqiShort}</span>`;
        weatherMetricAQI.title = `Air Quality Index: ${w.aqi}`;
      } else {
        weatherMetricAQI.textContent = '--';
      }
    }
    if (weatherUpdatedTime) weatherUpdatedTime.textContent = `Updated ${formatClockTime(new Date())}`;

    // Populate Hourly Strip
    if (weatherHourlyRow && Array.isArray(w.hourly)) {
      weatherHourlyRow.innerHTML = w.hourly.map((h, idx) => `
        <div class="weather-hour-pill ${idx === 0 ? 'active' : ''}">
          <span class="weather-hour-time">${h.time}</span>
          <span class="weather-hour-icon">${getWeatherIconSvg(h.conditionIcon)}</span>
          <span class="weather-hour-temp">${h.tempC != null ? formatWeatherTemp(h.tempC) : '--'}</span>
        </div>
      `).join('');
    }

    // Populate 5-Day List
    if (weatherDailyList && Array.isArray(w.daily)) {
      weatherDailyList.innerHTML = w.daily.map(d => `
        <div class="weather-daily-item">
          <span class="weather-daily-day">${d.day}</span>
          <span class="weather-daily-icon">${getWeatherIconSvg(d.conditionIcon)}</span>
          <div class="weather-daily-bar">
            <div class="weather-daily-bar-fill" style="left: ${d.lowC != null ? Math.max(5, (d.lowC - 5) * 2) : 10}%; width: ${(d.highC != null && d.lowC != null) ? Math.max(25, (d.highC - d.lowC) * 8) : 50}%;"></div>
          </div>
          <span class="weather-daily-range">${d.highC != null ? formatWeatherTemp(d.highC) : '--'} / ${d.lowC != null ? formatWeatherTemp(d.lowC) : '--'}</span>
        </div>
      `).join('');
    }
  }

  async function loadWeather(query, forceRefresh = false) {
    try {
      let targetQuery = query !== undefined ? query : (currentCity || 'auto');

      if (typeof targetQuery === 'string') {
        const trimmed = targetQuery.trim();
        if (trimmed === 'auto' || trimmed === 'current') {
          targetQuery = { type: 'auto', forceRefresh };
        }
      } else if (typeof targetQuery === 'object' && forceRefresh) {
        targetQuery.forceRefresh = true;
      }

      // Proactively request browser HTML5 geolocation if available to maximize hardware accuracy
      const isAutoReq = targetQuery === 'auto' || (typeof targetQuery === 'object' && (targetQuery.type === 'auto' || targetQuery.city === 'auto'));
      if (isAutoReq && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (pos?.coords?.latitude && pos?.coords?.longitude) {
              window.notch?.setDeviceCoords?.({ lat: pos.coords.latitude, lon: pos.coords.longitude });
            }
          },
          () => { },
          { enableHighAccuracy: true, timeout: 5000, maximumAge: 300000 }
        );
      }

      const w = await window.notch.getWeather(targetQuery);
      if (w) {
        renderWeatherPayload(w, targetQuery);
      }
    } catch (e) {
      console.warn('[Renderer] Failed to load weather:', e);
    }
  }

  // Defer initial weather fetch by 2.5s so network requests do not compete with startup rendering
  setTimeout(() => {
    try { loadWeather('auto'); } catch { }
  }, 2500);

  if (weatherCityDropdown) {
    weatherCityDropdown.addEventListener('change', (e) => {
      currentCity = e.target.value;
      loadWeather(currentCity);
    });
  }

  if (btnWeatherRefresh) {
    btnWeatherRefresh.addEventListener('click', () => {
      playHapticPop();
      loadWeather(currentCity, true);
      triggerNotchToast('weather', 1500, 'Weather Refreshed');
    });
  }

  if (homeCitySelect) {
    homeCitySelect.addEventListener('click', async () => {
      playHapticPop();
      const cities = await window.notch.getWeatherCities();
      const cityNames = ['auto', ...cities.map(c => c.name)];
      const currentIdx = cityNames.indexOf(currentCity);
      const nextCity = cityNames[(currentIdx + 1) % cityNames.length];
      currentCity = nextCity;
      loadWeather(currentCity);
    });
  }

  if (btnWeatherSetCity) {
    btnWeatherSetCity.addEventListener('click', async (e) => {
      e.stopPropagation();
      playHapticPop();
      const cities = await window.notch.getWeatherCities();
      const cityNames = ['auto', ...cities.map(c => c.name)];
      const currentIdx = cityNames.indexOf(currentCity);
      const nextCity = cityNames[(currentIdx + 1) % cityNames.length];
      currentCity = nextCity;
      loadWeather(currentCity);
    });
  }

  if (weatherHourlyRow) {
    weatherHourlyRow.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        weatherHourlyRow.scrollLeft += e.deltaY;
      }
    }, { passive: false });
  }

  function selectWeatherCity(cityObj) {
    if (!cityObj) return;
    if (window.notch?.setDeviceCoords && cityObj.lat && cityObj.lon) {
      window.notch.setDeviceCoords({ lat: cityObj.lat, lon: cityObj.lon });
    }
    currentCity = cityObj.name || cityObj.displayName || 'auto';
    loadWeather({
      lat: cityObj.lat,
      lon: cityObj.lon,
      city: cityObj.name,
      displayName: cityObj.displayName,
      forceRefresh: true
    }, true);
  }

  // HUD Notch Banner Message
  async function loadHudMessage() {
    try {
      const msg = await window.notch.getNotchMessage();
      if (msg) {
        if (typeof applyCustomMessageData === 'function') applyCustomMessageData(msg);
        if (hudMessageInput && (msg.part1 || msg.text)) {
          hudMessageInput.value = msg.part1 ? `${msg.part1} — ${msg.part2} ${msg.icon}` : msg.text;
        }
      }
    } catch { }
  }

  if (btnSetHudMessage) {
    btnSetHudMessage.addEventListener('click', async () => {
      const text = hudMessageInput ? hudMessageInput.value.trim() : '';
      playHapticPop();
      await window.notch.setNotchMessage({ text, active: !!text });
      if (typeof triggerNotchToast === 'function') triggerNotchToast('message', 3000, text);
    });
  }

  loadHudMessage();

  // ---------------------------------------------------------------------------
  // 6. Vayli Companion & TwoCode Visor Controller
  // ---------------------------------------------------------------------------
  let waveAnimationTimer = null;
  function triggerPetWave() {
    if (pet.type !== 'vayli' || pet.isSleeping) return;
    clearTimeout(waveAnimationTimer);
    const frames = [
      { b: '../assets/pet/body.wave-01.png', p: '../assets/pet/props.wave-01.png', d: 180 },
      { b: '../assets/pet/body.wave-02.png', p: '../assets/pet/props.wave-02.png', d: 180 },
      { b: '../assets/pet/body.wave-03.png', p: '../assets/pet/props.wave-03.png', d: 260 },
      { b: '../assets/pet/body.wave-02.png', p: '../assets/pet/props.wave-02.png', d: 180 },
      { b: '../assets/pet/body.wave-01.png', p: '../assets/pet/props.wave-01.png', d: 180 },
      { b: '../assets/pet/body.idle.png', p: '../assets/pet/props.idle.png', d: 0 }
    ];
    let idx = 0;
    function next() {
      if (idx >= frames.length) return;
      const f = frames[idx++];
      if (vayliPetBodyImg) vayliPetBodyImg.src = f.b;
      if (vayliPetPropImg) vayliPetPropImg.src = f.p;
      if (f.d > 0) waveAnimationTimer = setTimeout(next, f.d);
    }
    next();
  }

  function renderPetUI() {
    if (petActor) {
      petActor.className = `pet-actor mode-${pet.type}`;
      if (pet.isSleeping) petActor.classList.add('sleeping');
    }

    notchContainer.dataset.companion = pet.type;
    const centerStage = document.getElementById('restingCenterPetStage');
    const pillCosmoAvatar = document.getElementById('pillCosmoAvatar');
    const hudVal = hudMessageInput ? hudMessageInput.value : '';

    if (pet.type === 'vayli' || pet.type === 'cosmo') {
      if (pillCosmoAvatar) pillCosmoAvatar.classList.remove('hidden');
      if (pillPetIconImg) pillPetIconImg.classList.add('hidden');
      if (islandEyesBox) islandEyesBox.classList.add('hidden');
      if (!hudVal && pillPetName) pillPetName.textContent = 'Robot Companion';
      if (petHeaderAvatarImg) petHeaderAvatarImg.src = '../assets/new_avatar/front_cosmo_256.png';
      if (headerPetName) headerPetName.textContent = 'Robot Companion';
      if (treatLabel) treatLabel.textContent = 'Replenish power cells';
      if (btnSelectVayli) btnSelectVayli.classList.add('active');
      if (btnSelectRobo) btnSelectRobo.classList.remove('active');
      if (btnSelectCat) btnSelectCat.classList.remove('active');

      if (vayliPetBodyImg) {
        vayliPetBodyImg.src = pet.isSleeping ? '../assets/pet/body.sleeping.png' : '../assets/new_avatar/front_blank_visor_256.png';
      }
      if (vayliPetPropImg) {
        vayliPetPropImg.src = pet.isSleeping ? '../assets/pet/props.sleeping.png' : '../assets/pet/props.idle.png';
      }

      // Update Resting Center Stage for Robot Companion
      if (centerStage) {
        if (restingPetCenterController) {
          try { restingPetCenterController.destroy(); } catch {}
          restingPetCenterController = null;
        }
        centerStage.innerHTML = `
          <div class="resting-robot-wrapper" id="restingRobotWrapper" title="Robot Companion (Click to wave)">
            <img id="restingRobotImg" class="resting-robot-img" src="../assets/pet/${pet.isSleeping ? 'vayli_sleeping.png' : 'vayli_idle.png'}" alt="Robot Companion" />
          </div>
        `;
        const wrap = document.getElementById('restingRobotWrapper');
        if (wrap) {
          wrap.onclick = (e) => {
            e.stopPropagation();
            petThePet();
          };
        }
      }
    } else {
      // robo: Status Visor
      pet.type = 'robo';
      if (pillCosmoAvatar) pillCosmoAvatar.classList.add('hidden');
      if (pillPetIconImg) pillPetIconImg.classList.add('hidden');
      if (islandEyesBox) islandEyesBox.classList.remove('hidden');
      if (!hudVal && pillPetName) pillPetName.textContent = 'Status Visor';
      if (petHeaderAvatarImg) petHeaderAvatarImg.src = '../assets/brand/mark-128.png';
      if (headerPetName) headerPetName.textContent = 'Status Visor';
      if (treatLabel) treatLabel.textContent = 'Recharge power battery';
      if (btnSelectRobo) btnSelectRobo.classList.add('active');
      if (btnSelectVayli) btnSelectVayli.classList.remove('active');
      if (btnSelectCat) btnSelectCat.classList.remove('active');

      // Update Resting Center Stage for Status Visor
      if (centerStage) {
        centerStage.innerHTML = '';
        centerStage.title = "Status Visor (Click to interact)";
        if (window.NotchPetSystem) {
          if (restingPetCenterController) restingPetCenterController.destroy();
          restingPetCenterController = new window.NotchPetSystem.NotchPetController(centerStage, {
            size: 'notch',
            enableGaze: false,
            config: activeSettings?.petAppearance
          });
          restingPetCenterController.applyAppearance(activeSettings?.petAppearance);
          restingPetCenterController.setState(activeSettings?.petAppearance?.idleExpression || 'idle');
        }
        centerStage.onclick = (e) => {
          e.stopPropagation();
          petThePet();
        };
      }
    }

    if (happinessFill) happinessFill.style.width = `${pet.happiness}%`;
    if (vitalHappiness) vitalHappiness.style.width = `${pet.happiness}%`;
    if (vitalEnergy) vitalEnergy.style.width = `${pet.energy}%`;
    if (vitalReadinessNum) vitalReadinessNum.textContent = `${pet.happiness}%`;
    if (vitalActivityNum) vitalActivityNum.textContent = `${pet.energy}%`;
    if (headerPetMood) headerPetMood.textContent = pet.isSleeping ? 'Standby' : 'Active';
  }

  function setActivePoseBtn(btn) {
    [btnPetHead, btnFeedTreat, btnSleepToggle, btnPetIdle, btnPetStudy].forEach(b => {
      if (b) b.classList.remove('active');
    });
    if (btn) btn.classList.add('active');
  }

  let petFeedbackTimer = null;
  function setPetFeedback(text, durationMs = 3500) {
    if (petFeedbackTimer) {
      clearTimeout(petFeedbackTimer);
      petFeedbackTimer = null;
    }
    if (petStatusFeedback) petStatusFeedback.textContent = text;
    if (durationMs > 0) {
      petFeedbackTimer = setTimeout(() => {
        if (petStatusFeedback && !pet?.isSleeping) {
          petStatusFeedback.textContent = "Online and calibrated";
        }
        petFeedbackTimer = null;
      }, durationMs);
    }
  }

  function petThePet() {
    pet.happiness = Math.min(100, pet.happiness + 15);
    pet.isSleeping = false;
    playPurrSound();
    setActivePoseBtn(btnPetHead);
    petActor.classList.add('happy', 'petted');
    setVayliPetPose('waving', 3500);
    renderPetUI();
    if (pet.type === 'vayli' || pet.type === 'cosmo') triggerPetWave();

    const pillCosmo = document.getElementById('pillCosmoAvatar');
    if (pillCosmo) {
      pillCosmo.style.transform = 'scale(1.28) translateY(-2px)';
      setTimeout(() => { if (pillCosmo) pillCosmo.style.transform = ''; }, 750);
    }

    window.notch.savePetState({ ...pet, soundEnabled });
    petActor.style.transform = 'scale(1.08) translateY(-4px)';
    setPetFeedback("Waving pose active ( ^^ )", 3500);
    setTimeout(() => {
      petActor.style.transform = '';
      petActor.classList.remove('happy', 'petted');
      setActivePoseBtn(btnPetIdle);
    }, 3500);
  }

  function feedTreat() {
    pet.happiness = Math.min(100, pet.happiness + 20);
    pet.energy = Math.min(100, pet.energy + 25);
    pet.isSleeping = false;
    playCrunchSound();
    setActivePoseBtn(btnFeedTreat);
    petActor.classList.add('state-orbit', 'happy');
    setVayliPetPose('workout', 4000);
    renderPetUI();
    window.notch.savePetState({ ...pet, soundEnabled });
    setPetFeedback("Workout session active (energy replenishment)", 4000);
    setTimeout(() => {
      petActor.classList.remove('state-orbit', 'happy');
      setActivePoseBtn(btnPetIdle);
    }, 4000);
  }

  // Smooth spring physics interpolation state for living eyes
  let targetEyeX = 0, targetEyeY = 0;
  let currentEyeX = 0, currentEyeY = 0;
  let targetPetX = 0, targetPetY = 0;
  let currentPetX = 0, currentPetY = 0;

  let cachedIslandCenterX = 520;
  let cachedIslandCenterY = 13;
  let cachedPetCenterX = 415;
  let cachedPetCenterY = 62;
  let lastGazeMeasureTime = 0;

  function updateGaze(clientX, clientY) {
    if (isTransitionActive || isExpanded || pet.isSleeping || (currentNotchMode !== 'resting' && currentNotchMode !== 'pet')) {
      targetEyeX = 0; targetEyeY = 0;
      targetPetX = 0; targetPetY = 0;
      return;
    }

    const now = performance.now();
    if (now - lastGazeMeasureTime > 1200) {
      lastGazeMeasureTime = now;
      if (islandEyesBox && !islandEyesBox.classList.contains('hidden')) {
        const islandBounds = islandEyesBox.getBoundingClientRect();
        if (islandBounds.width > 0) {
          cachedIslandCenterX = islandBounds.left + islandBounds.width / 2;
          cachedIslandCenterY = islandBounds.top + islandBounds.height / 2;
        }
      }
      if (petActor) {
        const petBounds = petActor.getBoundingClientRect();
        if (petBounds.width > 0) {
          cachedPetCenterX = petBounds.left + petBounds.width / 2;
          cachedPetCenterY = petBounds.top + petBounds.height / 2;
        }
      }
    }

    // 1. TwoCode Island Eyes gaze tracking in resting pill
    if (islandEyesBox && !islandEyesBox.classList.contains('hidden')) {
      const dx = clientX - cachedIslandCenterX;
      const dy = clientY - cachedIslandCenterY;
      const dist = Math.hypot(dx, dy);
      if (dist > 0) {
        targetEyeX = (dx / dist) * Math.min(2.0, dist / 55);
        targetEyeY = (dy / dist) * Math.min(1.8, dist / 55);
      }
    }

    // 2. Desktop Companion Stage
    if (petActor) {
      const deltaX = clientX - cachedPetCenterX;
      const deltaY = clientY - cachedPetCenterY;
      const distance = Math.hypot(deltaX, deltaY);

      if (distance > 0) {
        const maxOffset = 2.4;
        targetPetX = (deltaX / distance) * Math.min(maxOffset, distance / 85);
        targetPetY = (deltaY / distance) * Math.min(maxOffset, distance / 85);
      }
    }

    if (notchPetController) {
      notchPetController.setGaze(clientX, clientY);
    }
    if (restingPetCenterController) {
      restingPetCenterController.setGaze(clientX, clientY);
    }
    scheduleEyePhysics();
  }

  let isEyeAnimRunning = false;
  function scheduleEyePhysics() {
    if (document.body?.classList?.contains('app-idle')) {
      isEyeAnimRunning = false;
      return;
    }
    if (!isEyeAnimRunning) {
      isEyeAnimRunning = true;
      requestAnimationFrame(animateEyePhysics);
    }
  }

  // Apple-grade 60fps physics loop with spring damping and automatic idle sleep
  function animateEyePhysics() {
    if (document.body?.classList?.contains('app-idle')) {
      isEyeAnimRunning = false;
      return;
    }
    const damping = 0.22; // fluid physical damping
    const diffEyeX = targetEyeX - currentEyeX;
    const diffEyeY = targetEyeY - currentEyeY;
    const diffPetX = targetPetX - currentPetX;
    const diffPetY = targetPetY - currentPetY;

    // Check if eyes have settled (difference < 0.04px)
    if (Math.abs(diffEyeX) < 0.04 && Math.abs(diffEyeY) < 0.04 && Math.abs(diffPetX) < 0.04 && Math.abs(diffPetY) < 0.04) {
      currentEyeX = targetEyeX;
      currentEyeY = targetEyeY;
      currentPetX = targetPetX;
      currentPetY = targetPetY;
      isEyeAnimRunning = false;
      if (islandPupilL && islandPupilR) {
        islandPupilL.style.transform = `translate(${currentEyeX.toFixed(1)}px, ${currentEyeY.toFixed(1)}px)`;
        islandPupilR.style.transform = `translate(${currentEyeX.toFixed(1)}px, ${currentEyeY.toFixed(1)}px)`;
      }
      return; // Sleep! Zero CPU and GPU cycles when idle
    }

    currentEyeX += diffEyeX * damping;
    currentEyeY += diffEyeY * damping;
    currentPetX += diffPetX * damping;
    currentPetY += diffPetY * damping;

    if (islandPupilL && islandPupilR) {
      islandPupilL.style.transform = `translate(${currentEyeX.toFixed(2)}px, ${currentEyeY.toFixed(2)}px)`;
      islandPupilR.style.transform = `translate(${currentEyeX.toFixed(2)}px, ${currentEyeY.toFixed(2)}px)`;
    }

    if (petActor) {
      catPupils.forEach(p => p.style.transform = `translate(${currentPetX.toFixed(2)}px, ${currentPetY.toFixed(2)}px)`);
      if (roboPupilLeft && roboPupilRight) {
        roboPupilLeft.style.transform = `translate(${currentPetX.toFixed(2)}px, ${currentPetY.toFixed(2)}px)`;
        roboPupilRight.style.transform = `translate(${currentPetX.toFixed(2)}px, ${currentPetY.toFixed(2)}px)`;
      }
      if (vayliPupilL && vayliPupilR) {
        vayliPupilL.style.transform = `translate(${(currentPetX * 0.92).toFixed(2)}px, ${(currentPetY * 0.92).toFixed(2)}px)`;
        vayliPupilR.style.transform = `translate(${(currentPetX * 0.92).toFixed(2)}px, ${(currentPetY * 0.92).toFixed(2)}px)`;
      }
    }

    requestAnimationFrame(animateEyePhysics);
  }
  scheduleEyePhysics();

  let lastMouseMoveGazeTime = 0;
  window.addEventListener('mousemove', (e) => {
    resetIdleTimer();
    const now = performance.now();
    if (now - lastMouseMoveGazeTime > 24) {
      lastMouseMoveGazeTime = now;
      if (!isExpanded && (currentNotchMode === 'resting' || currentNotchMode === 'pet')) {
        updateGaze(e.clientX, e.clientY);
      }
    }
  }, { passive: true });

  // Global desktop-wide cursor gaze sync via Electron screen.getCursorScreenPoint()
  if (window.notch.onCursorMove) {
    let lastGlobalGazeTime = 0;
    window.notch.onCursorMove((pos) => {
      if (!isExpanded && pos && typeof pos.windowX === 'number') {
        if (activeSettings?.style === 'line' && currentNotchMode === 'resting') return;
        if (currentNotchMode === 'resting' || currentNotchMode === 'pet') {
          const now = performance.now();
          if (now - lastGlobalGazeTime > 24) {
            lastGlobalGazeTime = now;
            updateGaze(pos.windowX, pos.windowY);
          }
        }
      }
    });
  }

  // Adaptive GPU & CPU idle power saving (Unified NotchPixel PowerService listener)
  let isAppIdle = false;
  if (window.notch?.onIdleState) {
    window.notch.onIdleState((idle) => {
      isAppIdle = Boolean(idle);
      const shouldSleep = isAppIdle && !isExpanded;
      document.body.classList.toggle('app-idle', shouldSleep);
      document.body.classList.toggle('is-resting-idle', shouldSleep);
      if (shouldSleep) {
        // Sleep gaze physics & glass WebGL buffers when idle/hidden in Mac Mode
        targetEyeX = 0; targetEyeY = 0;
        targetPetX = 0; targetPetY = 0;
        if (notchGlassHandle && activeSettings?.customTaskbar?.enabled) {
          lastNotchGlassSig = '';
          notchGlassHandle.update({ enabled: false, paused: true });
        }
      } else {
        resetIdleTimer();
        if (activeSettings) syncNotchGlassEngine(activeSettings);
      }
    });
  }

  // Periodic lean working set cleanup and V8 garbage collection when idle
  if (window.notch?.onTrimMemory) {
    window.notch.onTrimMemory(() => {
      if (Array.isArray(currentNotifsList) && currentNotifsList.length > 15) {
        currentNotifsList = currentNotifsList.slice(0, 15);
      }
      if (window._notifMeasureCanvas) {
        window._notifMeasureCanvas = null;
      }
      if (audioCtx && audioCtx.state === 'running') {
        audioCtx.suspend().catch(() => { });
      }
      if (!isExpanded && typeof stopCallAudioAndCameraPreview === 'function') {
        stopCallAudioAndCameraPreview();
      }
      if (window.gc) {
        try { window.gc(); } catch (e) { }
      }
    });
  }

  if (desktopPetStage) {
    desktopPetStage.addEventListener('mouseenter', () => {
      if (pet.type === 'vayli') triggerPetWave();
    });
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    document.body.classList.remove('is-resting-idle', 'app-idle');
    if (pet.isSleeping) {
      pet.isSleeping = false;
      setVayliPetPose(isBatteryCharging ? 'workout' : 'idle');
      renderPetUI();
    }
    idleTimer = setTimeout(() => {
      if (!isExpanded) {
        pet.isSleeping = true;
        setVayliPetPose('sleeping');
        document.body.classList.add('is-resting-idle');
        renderPetUI();
      }
    }, 5000);
  }

  if (petActor) petActor.addEventListener('click', petThePet);
  if (petAvatarBtn) petAvatarBtn.addEventListener('click', petThePet);
  if (btnPetHead) btnPetHead.addEventListener('click', petThePet);
  if (btnFeedTreat) btnFeedTreat.addEventListener('click', feedTreat);

  const vayliPetNotchStage = document.getElementById('vayliPetNotchStage');
  if (vayliPetNotchStage) {
    vayliPetNotchStage.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (notchPetController) {
        notchPetController.triggerBlink();
      }
      setVayliPetPose('happy', 2500);
      petThePet();
    });
  }
  const restingCenterPetStage = document.getElementById('restingCenterPetStage');
  if (restingCenterPetStage) {
    restingCenterPetStage.addEventListener('click', (e) => {
      playHapticPop();
      if (restingPetCenterController) {
        restingPetCenterController.triggerBlink();
      }
      if (!isExpanded) {
        window.notch?.expand?.();
      }
    });
  }
  const restingPetCenterImg = document.getElementById('restingPetCenterImg');
  if (restingPetCenterImg) {
    restingPetCenterImg.addEventListener('click', (e) => {
      if (!isExpanded) {
        window.notch?.expand?.();
      }
    });
  }

  const btnPetIdle = document.getElementById('btnPetIdle');
  if (btnPetIdle) {
    btnPetIdle.addEventListener('click', () => {
      pet.isSleeping = false;
      setActivePoseBtn(btnPetIdle);
      setVayliPetPose('idle');
      renderPetUI();
      playHapticPop();
      setPetFeedback("Idle mode active (standing peacefully)", 3000);
      window.notch.savePetState({ ...pet, soundEnabled });
    });
  }

  const btnPetStudy = document.getElementById('btnPetStudy');
  if (btnPetStudy) {
    btnPetStudy.addEventListener('click', () => {
      pet.isSleeping = false;
      setActivePoseBtn(btnPetStudy);
      setVayliPetPose('study', 4000);
      renderPetUI();
      playHapticPop();
      setPetFeedback("Study mode active (spiral notebook & pencil)", 4000);
      window.notch.savePetState({ ...pet, soundEnabled });
      setTimeout(() => {
        setActivePoseBtn(btnPetIdle);
      }, 4000);
    });
  }

  if (btnSelectVayli) {
    btnSelectVayli.addEventListener('click', () => {
      pet.type = 'vayli'; pet.name = 'Robot Companion';
      renderPetUI();
      window.notch.savePetState({ ...pet, soundEnabled });
      if (activeSettings?.petAppearance) {
        activeSettings.petAppearance.companionType = 'vayli';
        window.notch.saveSettings?.(activeSettings);
      }
      playHapticPop();
      setVayliPetPose('waving', 3500);
      setPetFeedback("Robot Companion selected", 3500);
      const headerDate = document.getElementById('headerLiveDate');
      if (headerDate && activeTab === 'tab-pet') headerDate.textContent = 'Robot Companion';
    });
  }

  if (btnSelectRobo) {
    btnSelectRobo.addEventListener('click', () => {
      pet.type = 'robo'; pet.name = 'Status Visor';
      renderPetUI();
      window.notch.savePetState({ ...pet, soundEnabled });
      if (activeSettings?.petAppearance) {
        activeSettings.petAppearance.companionType = 'robo';
        window.notch.saveSettings?.(activeSettings);
      }
      playHapticPop();
      setPetFeedback("Status Visor selected", 3000);
      const headerDate = document.getElementById('headerLiveDate');
      if (headerDate && activeTab === 'tab-pet') headerDate.textContent = 'Status Visor';
    });
  }

  const btnOpenPetSettings = document.getElementById('btnOpenPetSettings');
  if (btnOpenPetSettings) {
    btnOpenPetSettings.addEventListener('click', () => {
      if (window.notch?.openSettings) {
        window.notch.openSettings('pet-appearance');
      }
    });
  }

  if (btnSleepToggle) {
    btnSleepToggle.addEventListener('click', () => {
      pet.isSleeping = !pet.isSleeping;
      if (pet.isSleeping) {
        setActivePoseBtn(btnSleepToggle);
        setVayliPetPose('sleeping');
        setPetFeedback("Standby sleep mode enabled (bed & moon 🌙)", 0);
      } else {
        setActivePoseBtn(btnPetIdle);
        setVayliPetPose(isBatteryCharging ? 'workout' : 'idle');
        setPetFeedback("Online and ready", 3000);
      }
      renderPetUI(); playHapticPop();
      window.notch.savePetState({ ...pet, soundEnabled });
    });
  }

  renderPetUI();
  resetIdleTimer();

  // ---------------------------------------------------------------------------
  // 7. TwoCode Terminal AI Coding Monitor Engine
  // ---------------------------------------------------------------------------
  function renderAI(status) {
    if (!status || !status.active) return;
    const active = status.active;
    const islandEyes = islandEyesBox ? islandEyesBox.querySelectorAll('.island-eye') : [];

    if (aiActiveName) {
      const rawAgent = String(active.agent || '').toLowerCase();
      if (rawAgent.includes('antigravity') || rawAgent.includes('agy')) {
        aiActiveName.textContent = 'Antigravity';
      } else if (rawAgent.includes('codex') || rawAgent.includes('chatgpt') || rawAgent.includes('gpt')) {
        aiActiveName.textContent = 'ChatGPT';
      } else if (rawAgent.includes('claude')) {
        aiActiveName.textContent = 'Claude Code';
      } else if (rawAgent.includes('aider')) {
        aiActiveName.textContent = 'Aider';
      } else if (rawAgent.includes('gemini')) {
        aiActiveName.textContent = 'Gemini CLI';
      } else if (rawAgent.includes('cursor')) {
        aiActiveName.textContent = 'Cursor Agent';
      } else if (active.agent) {
        aiActiveName.textContent = active.agent;
      } else {
        aiActiveName.textContent = selectedAiCli === 'claude' ? 'Claude Code' : (selectedAiCli === 'chatgpt' ? 'ChatGPT' : 'Antigravity');
      }
    }

    if (active.state === 'running') {
      aiStateBadge.className = 'tc-status-tag running';
      aiStateBadge.textContent = 'Executing';
      if (aiLiveLamp) aiLiveLamp.className = 'tc-lamp running';
      if (pillStatusText) pillStatusText.textContent = active.agent ? `${active.agent}` : 'Executing';
      if (pillStatusDot) pillStatusDot.className = 'status-dot amber';
      antennaBulb.className = 'antenna-bulb coding';
      roboEyes.forEach(eye => eye.className = 'robo-eye coding');
      islandEyes.forEach(eye => {
        eye.className = 'island-eye amber';
      });

      if (stepActionTitle) stepActionTitle.textContent = active.currentTool ? `Running ${active.currentTool}` : 'Processing operations';
      if (stepActionSub) stepActionSub.textContent = 'Live terminal hook active';
      if (activeStepItem) activeStepItem.className = 'tc-step running';
      if (rateLimitBar) rateLimitBar.style.width = '48%';
      if (rateLimitPercent) rateLimitPercent.textContent = '48%';

      if (pet.type === 'vayli' || pet.type === 'cosmo') {
        petActor.classList.add('state-coding');
        petActor.classList.remove('state-alert', 'state-happy');
        if (vayliPetBodyImg) vayliPetBodyImg.src = '../assets/pet/body.charging.png';
      }
    } else if (active.state === 'question') {
      aiStateBadge.className = 'tc-status-tag question';
      aiStateBadge.textContent = 'Approval Required';
      if (aiLiveLamp) aiLiveLamp.className = 'tc-lamp question';
      if (pillStatusText) pillStatusText.textContent = 'Confirmation Required';
      if (pillStatusDot) pillStatusDot.className = 'status-dot red';
      antennaBulb.className = 'antenna-bulb alert';
      roboEyes.forEach(eye => eye.className = 'robo-eye alert');
      islandEyes.forEach(eye => {
        eye.className = 'island-eye red';
      });

      if (stepActionTitle) stepActionTitle.textContent = 'Action Confirmation Required';
      if (stepActionSub) stepActionSub.textContent = 'User approval required to proceed';
      if (activeStepItem) activeStepItem.className = 'tc-step running';
      if (rateLimitBar) rateLimitBar.style.width = '52%';
      if (rateLimitPercent) rateLimitPercent.textContent = '52%';

      if (pet.type === 'vayli' || pet.type === 'cosmo') {
        petActor.classList.add('state-alert');
        petActor.classList.remove('state-coding', 'state-happy');
        if (vayliPetBodyImg) vayliPetBodyImg.src = '../assets/pet/body.peek.png';
      }
      playAlertChime();
      window.notch.expand();
    } else if (active.state === 'done') {
      aiStateBadge.className = 'tc-status-tag done';
      aiStateBadge.textContent = 'Complete';
      if (aiLiveLamp) aiLiveLamp.className = 'tc-lamp done';
      if (pillStatusText) pillStatusText.textContent = 'Complete';
      if (pillStatusDot) pillStatusDot.className = 'status-dot green';
      antennaBulb.className = 'antenna-bulb done';
      roboEyes.forEach(eye => eye.className = 'robo-eye done');
      islandEyes.forEach(eye => {
        eye.className = 'island-eye green';
      });

      if (stepActionTitle) stepActionTitle.textContent = 'Execution Finished Cleanly';
      if (stepActionSub) stepActionSub.textContent = 'Awaiting next instruction';
      if (activeStepItem) activeStepItem.className = 'tc-step done';
      if (rateLimitBar) rateLimitBar.style.width = '24%';
      if (rateLimitPercent) rateLimitPercent.textContent = '24%';

      if (pet.type === 'vayli' || pet.type === 'cosmo') {
        petActor.classList.add('state-happy');
        petActor.classList.remove('state-coding', 'state-alert');
        if (vayliPetBodyImg) vayliPetBodyImg.src = '../assets/pet/body.happy.png';
        setTimeout(() => {
          if (vayliPetBodyImg) vayliPetBodyImg.src = '../assets/new_avatar/blank_visor_256.png';
          petActor.classList.remove('state-happy');
        }, 4000);
      }
    } else {
      aiStateBadge.className = 'tc-status-tag ready';
      aiStateBadge.textContent = 'Ready';
      if (aiLiveLamp) aiLiveLamp.className = 'tc-lamp ready';
      if (pillStatusText) pillStatusText.textContent = 'Ready';
      if (pillStatusDot) pillStatusDot.className = 'status-dot green';
      antennaBulb.className = 'antenna-bulb';
      roboEyes.forEach(eye => eye.className = 'robo-eye');
      islandEyes.forEach(eye => {
        eye.className = 'island-eye';
      });

      if (stepActionTitle) stepActionTitle.textContent = 'Agent Ready';
      if (stepActionSub) stepActionSub.textContent = 'Listening on loopback :47823';
      if (activeStepItem) activeStepItem.className = 'tc-step';
      if (rateLimitBar) rateLimitBar.style.width = '28%';
      if (rateLimitPercent) rateLimitPercent.textContent = '28%';

      if ((pet.type === 'vayli' || pet.type === 'cosmo') && !pet.isSleeping) {
        petActor.classList.remove('state-coding', 'state-alert', 'state-happy');
        if (vayliPetBodyImg) vayliPetBodyImg.src = '../assets/new_avatar/blank_visor_256.png';
      }
    }

    aiPromptText.textContent = active.prompt || 'Waiting for terminal AI events...';
    aiToolText.textContent = active.currentTool || '-';

    if (active.permissionRequest) {
      currentPermissionId = active.permissionRequest.id;
      bannerCommand.textContent = active.permissionRequest.command || active.permissionRequest.tool || 'Action';
      aiPermissionBanner.classList.remove('hidden');
    } else {
      currentPermissionId = null;
      aiPermissionBanner.classList.add('hidden');
    }

    const history = status.history || [];
    aiHistoryCount.textContent = `${history.length} turns recorded`;
    if (history.length === 0) {
      aiHistoryList.innerHTML = '<div class="tc-empty-state">No recent terminal AI sessions recorded yet. Run Claude Code or Codex to view traces.</div>';
    } else {
      aiHistoryList.innerHTML = history.map(turn => `
        <div class="tc-history-item">
          <div class="tc-history-top">
            <span class="tc-agent-tag">${escapeHtml(turn.agent)}</span>
            <span class="tc-history-duration">${turn.durationSeconds}s</span>
            <span class="tc-history-time">${formatTimeAgo(turn.timestamp)}</span>
          </div>
          <div class="tc-history-prompt">${escapeHtml(turn.prompt)}</div>
        </div>
      `).join('');
    }
  }

  if (btnAllowTool) {
    btnAllowTool.addEventListener('click', async () => {
      if (currentPermissionId) {
        playHapticPop();
        await window.notch.respondAIPermission(currentPermissionId, 'allow');
        aiPermissionBanner.classList.add('hidden');
      }
    });
  }

  if (btnDenyTool) {
    btnDenyTool.addEventListener('click', async () => {
      if (currentPermissionId) {
        playHapticPop();
        await window.notch.respondAIPermission(currentPermissionId, 'deny');
        aiPermissionBanner.classList.add('hidden');
      }
    });
  }

  let selectedAiCli = activeSettings?.aiCli || 'antigravity';

  function setAiCliTarget(cli, shouldSave = true) {
    if (!cli) return;
    selectedAiCli = cli;
    if (shouldSave) {
      if (!activeSettings) activeSettings = {};
      activeSettings.aiCli = cli;
      saveActiveSettings();
    }

    const pills = document.getElementById('tcCliPillGroup');
    if (pills) {
      pills.querySelectorAll('.tc-cli-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.cli === cli);
      });
    }

    const aiActiveName = document.getElementById('aiActiveName');
    const lblLaunchCliTitle = document.getElementById('lblLaunchCliTitle');
    const aiCardTargetLabel = document.getElementById('aiCardTargetLabel');
    const aiReplyInput = document.getElementById('aiReplyInput');

    if (cli === 'claude') {
      if (aiActiveName) aiActiveName.textContent = 'Claude Code';
      if (lblLaunchCliTitle) lblLaunchCliTitle.textContent = 'Launch claude';
      if (aiCardTargetLabel) aiCardTargetLabel.textContent = 'Active Target: Claude Code (claude)';
      if (aiReplyInput) aiReplyInput.placeholder = 'Send instruction to Claude Code (claude)...';
    } else if (cli === 'chatgpt') {
      if (aiActiveName) aiActiveName.textContent = 'ChatGPT';
      if (lblLaunchCliTitle) lblLaunchCliTitle.textContent = 'Open ChatGPT';
      if (aiCardTargetLabel) aiCardTargetLabel.textContent = 'Active Target: ChatGPT / Codex';
      if (aiReplyInput) aiReplyInput.placeholder = 'Send instruction or prompt to ChatGPT...';
    } else {
      if (aiActiveName) aiActiveName.textContent = 'Antigravity';
      if (lblLaunchCliTitle) lblLaunchCliTitle.textContent = 'Launch agy';
      if (aiCardTargetLabel) aiCardTargetLabel.textContent = 'Active Target: Antigravity (agy)';
      if (aiReplyInput) aiReplyInput.placeholder = 'Send instruction to Antigravity (agy)...';
    }
  }

  async function handleSendAIReply() {
    if (!aiReplyInput) return;
    const text = aiReplyInput.value.trim();
    if (!text) return;
    aiReplyInput.value = '';
    playHapticPop();

    // Visual feedback in HUD
    if (aiPromptText) {
      aiPromptText.textContent = `[${selectedAiCli.toUpperCase()}] ${text}`;
    }
    if (aiToolText) {
      aiToolText.textContent = `Dispatching instruction to ${selectedAiCli}...`;
    }
    if (aiStateBadge) {
      aiStateBadge.className = 'tc-status-tag running';
      aiStateBadge.textContent = 'Dispatched';
    }

    // 1. Send via loopback webhook/reply endpoint
    try {
      await window.notch.replyToAI(null, text);
    } catch (err) {
      console.warn('AI reply error:', err);
    }

    // 2. Also launch / open the app with this prompt
    try {
      if (window.notch?.launchCLI) {
        await window.notch.launchCLI(selectedAiCli, text, true);
      }
    } catch (err) {
      console.warn('CLI launch error:', err);
    }
  }

  async function handleDirectOpenApp() {
    playHapticPop();
    const promptText = aiReplyInput ? aiReplyInput.value.trim() : '';
    if (aiReplyInput) aiReplyInput.value = '';
    try {
      if (window.notch?.launchCLI) {
        await window.notch.launchCLI(selectedAiCli, promptText, true);
      }
    } catch (err) {
      console.warn('Direct launch error:', err);
    }
  }

  // Bind Target Switcher
  const tcCliPillGroup = document.getElementById('tcCliPillGroup');
  if (tcCliPillGroup) {
    tcCliPillGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.tc-cli-btn');
      if (!btn) return;
      playHapticPop();
      setAiCliTarget(btn.dataset.cli);
    });
  }

  // Bind Launch Buttons
  const btnLaunchCliApp = document.getElementById('btnLaunchCliApp');
  if (btnLaunchCliApp) {
    btnLaunchCliApp.addEventListener('click', handleDirectOpenApp);
  }

  const btnDirectOpenApp = document.getElementById('btnDirectOpenApp');
  if (btnDirectOpenApp) {
    btnDirectOpenApp.addEventListener('click', handleDirectOpenApp);
  }

  if (btnSendAIReply) {
    btnSendAIReply.addEventListener('click', handleSendAIReply);
  }
  if (aiReplyInput) {
    aiReplyInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        handleSendAIReply();
      }
    });
  }

  // Initialize selected CLI state
  setAiCliTarget(selectedAiCli, false);

  window.notch.onAIEvent(renderAI);
  window.notch.getAIStatus().then(renderAI);

  // ---------------------------------------------------------------------------
  // 8. Vayli Clipboard History (Image 1 Two-Column Split Layout & Actions)
  // ---------------------------------------------------------------------------
  const vcardClipList = document.getElementById('vcardClipList');
  const clipboardItemsList = document.getElementById('clipboardItemsList');
  const clipActivePreviewImg = document.getElementById('clipActivePreviewImg');
  const clipActivePreviewText = document.getElementById('clipActivePreviewText');
  const clipPreviewTitle = document.getElementById('clipPreviewTitle');
  const clipPreviewDims = document.getElementById('clipPreviewDims');
  const btnClipCopyActive = document.getElementById('btnClipCopyActive');
  const btnClipSaveActive = document.getElementById('btnClipSaveActive');
  const btnClipPin = document.getElementById('btnClipPin');
  const btnClipTrash = document.getElementById('btnClipTrash');
  const clipCountAll = document.getElementById('clipCountAll');
  const clipCountText = document.getElementById('clipCountText');
  const clipCountImages = document.getElementById('clipCountImages');
  const clipCountLinks = document.getElementById('clipCountLinks');

  let activeClipFilter = 'all';
  let activeClipItem = null;

  // 100% Real Windows System Clipboard History · Zero Mock Items
  function renderClipboard(items) {
    fullClipboardItems = Array.isArray(items) ? items : [];
    applyClipboardFilter();

    if (fullClipboardItems.length > 0) {
      const top = fullClipboardItems[0];
      if (homeLastCopied) homeLastCopied.textContent = top.name || top.preview || 'Copied item';
      if (btnHomeCopyLast) {
        btnHomeCopyLast.onclick = () => {
          playHapticPop();
          if (window.notch?.copyClipboardItem && top.id) {
            window.notch.copyClipboardItem(top.id);
          }
        };
      }
    } else {
      if (homeLastCopied) homeLastCopied.textContent = 'No text staged';
      if (btnHomeCopyLast) btnHomeCopyLast.onclick = null;
    }

    // Populate Home Card 5 (Clipboard)
    if (vcardClipList) {
      if (fullClipboardItems.length > 0) {
        const recents = fullClipboardItems.slice(0, 2);
        vcardClipList.innerHTML = recents.map(item => `
          <div class="clip-vrow">
            <div class="clip-vrow-thumb">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
              </svg>
            </div>
            <span class="clip-vrow-title">${escapeHtml(item.name || item.preview || 'Item')}</span>
            <span class="clip-vrow-time">${formatTimeAgo(item.timestamp)}</span>
            <button class="clip-vrow-copy" data-id="${item.id}" title="Copy">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
              </svg>
            </button>
          </div>
        `).join('');

        vcardClipList.querySelectorAll('.clip-vrow').forEach(row => {
          row.style.cursor = 'pointer';
          row.addEventListener('click', (e) => {
            e.stopPropagation();
            const copyBtn = row.querySelector('.clip-vrow-copy');
            const id = copyBtn?.dataset?.id;
            if (id && window.notch?.copyClipboardItem) {
              playHapticPop();
              window.notch.copyClipboardItem(id);
            }
          });
        });

        vcardClipList.querySelectorAll('.clip-vrow-copy').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            playHapticPop();
            if (window.notch?.copyClipboardItem) {
              window.notch.copyClipboardItem(btn.dataset.id);
            }
          });
        });
      } else {
        vcardClipList.innerHTML = '<div style="font-size:11px;color:rgba(255,255,255,0.4);padding:8px 0;text-align:center;">No items copied yet</div>';
      }
    }
  }

  let clipboardSearchQuery = '';

  function copyClipItem(item) {
    if (!item) return;
    playHapticPop();
    const typeLabel = item.type === 'image' ? 'Image' : (item.type === 'link' ? 'Link' : (item.type === 'code' ? 'Code' : 'Text'));
    if (item.id && window.notch?.copyClipboardItem) {
      window.notch.copyClipboardItem(item.id);
    } else if (window.notch?.copyRawText) {
      const imgUrl = item.dataUrl || item.preview;
      if (item.type === 'image' && imgUrl) {
        window.notch.copyRawText(item.text || '', imgUrl);
      } else {
        window.notch.copyRawText(item.text || item.preview || '');
      }
    }
    triggerNotchToast('copied', 2000, typeLabel);
  }

  function renderNotchPixelClipboardDeck(items, allItems) {
    const npClipDeck = document.getElementById('npClipDeck');
    if (!npClipDeck) return;
    const list = items || [];
    if (list.length === 0) {
      npClipDeck.innerHTML = '<div style="font-size:12px;color:rgba(255,255,255,0.45);text-align:center;width:100%;padding:40px 0;">No items copied yet. Copy text, links, or files.</div>';
      updateDeckArrows();
      return;
    }

    const vectorIcons = {
      text: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
      code: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
      image: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`,
      link: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
      files: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg>`,
      file: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`
    };

    npClipDeck.innerHTML = list.map((item, idx) => {
      const isImg = item.type === 'image';
      const isLink = item.type === 'link';
      const isCode = item.type === 'code';
      const isFiles = item.type === 'files' || (item.name && item.name.includes('files'));
      const isFile = item.type === 'file' || (item.name && (item.name.endsWith('.pdf') || item.name.endsWith('.doc') || item.name.endsWith('.zip')));

      let badgeClass = 'text';
      let badgeLabel = 'Text';
      let badgeSvg = vectorIcons.text;

      if (isImg) { badgeClass = 'image'; badgeLabel = 'Image'; badgeSvg = vectorIcons.image; }
      else if (isCode) { badgeClass = 'code'; badgeLabel = 'Code'; badgeSvg = vectorIcons.code; }
      else if (isLink) { badgeClass = 'links'; badgeLabel = 'Link'; badgeSvg = vectorIcons.link; }
      else if (isFiles) { badgeClass = 'files'; badgeLabel = 'Files'; badgeSvg = vectorIcons.files; }
      else if (isFile) { badgeClass = 'file'; badgeLabel = 'File'; badgeSvg = vectorIcons.file; }

      let previewHtml = '';
      if (isImg) {
        const imgSrc = item.preview || item.dataUrl || '';
        if (imgSrc) {
          previewHtml = `<img class="np-card-img" src="${imgSrc}" alt="Thumbnail" loading="lazy" />`;
        } else {
          previewHtml = `<div class="np-card-img-placeholder"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect width="18" height="18" x="3" y="3" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg><span>${escapeHtml(item.dims || 'Image')}</span></div>`;
        }
      } else if (isCode) {
        const codeTxt = (item.text || item.preview || '').trim();
        previewHtml = `<div class="np-card-code-snippet">${escapeHtml(codeTxt.slice(0, 100))}</div>`;
      } else if (isLink) {
        const linkUrl = (item.text || item.preview || '').trim();
        let domain = '';
        try { domain = new URL(linkUrl).hostname.replace(/^www\./, ''); } catch (e) { domain = 'link'; }
        previewHtml = `<div class="np-card-link-snippet"><span class="np-link-domain">${escapeHtml(domain)}</span><span class="np-link-url">${escapeHtml(linkUrl.slice(0, 60))}</span></div>`;
      } else if (isFiles) {
        previewHtml = '<div class="np-card-file-icon" style="background:rgba(245, 158, 11, 0.15);color:#f59e0b;"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg></div>';
      } else if (isFile) {
        previewHtml = '<div class="np-card-file-icon" style="background:rgba(239, 68, 68, 0.15);color:#ef4444;"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div>';
      } else {
        const txt = (item.text || item.preview || '').trim();
        previewHtml = `<div class="np-card-text-snippet">${escapeHtml(txt.slice(0, 90))}</div>`;
      }

      // Title & Meaningful Subtitle
      let primaryTitle = '';
      let subDetail = '';
      if (isImg) {
        primaryTitle = (item.dims || 'Image').replace(/\s*·\s*Just now/gi, '');
        subDetail = item.size || 'Image clip';
      } else if (isCode) {
        const firstLine = (item.text || '').split('\n')[0].trim();
        primaryTitle = firstLine ? escapeHtml(firstLine.slice(0, 22)) : 'Code snippet';
        subDetail = `${item.lines || 1} lines`;
      } else if (isLink) {
        try { primaryTitle = new URL(item.text).hostname.replace(/^www\./, ''); } catch (e) { primaryTitle = 'Link'; }
        subDetail = `${(item.text || '').length} chars`;
      } else {
        const cleanTxt = (item.text || item.preview || '').trim().replace(/\s+/g, ' ');
        primaryTitle = cleanTxt ? escapeHtml(cleanTxt.slice(0, 22)) : 'Text clip';
        subDetail = `${(item.text || '').length} chars`;
      }

      const timeAgo = formatTimeAgo(item.timestamp) || 'now';
      const isPinned = Boolean(item.pinned);

      return `
        <div class="np-clip-card ${isPinned ? 'pinned' : ''}" data-id="${item.id}" data-idx="${idx}" title="Click to copy">
          <div class="np-card-header">
            <span class="np-card-badge ${badgeClass}">${badgeSvg} <span>${badgeLabel}</span></span>
            <span class="np-card-time">${timeAgo}</span>
          </div>
          <div class="np-card-preview">
            ${previewHtml}
          </div>
          <div class="np-card-info">
            <div class="np-card-title">${primaryTitle}</div>
            <div class="np-card-footer">${subDetail}</div>
          </div>
          <div class="np-card-quick-actions">
            <button class="np-card-action-btn btn-clip-pin ${isPinned ? 'active' : ''}" title="${isPinned ? 'Unpin' : 'Pin'}" data-id="${item.id}">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="${isPinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a1 1 0 0 0 0-2H8a1 1 0 0 0 0 2h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>
            </button>
            <button class="np-card-action-btn btn-clip-copy" title="Copy to clipboard" data-id="${item.id}">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
            </button>
            <button class="np-card-action-btn btn-clip-del" title="Delete clip" data-id="${item.id}">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');

    // Wire quick action buttons & card clicks
    npClipDeck.querySelectorAll('.np-clip-card').forEach(card => {
      const id = card.dataset.id;
      const target = (allItems || items).find(i => String(i.id) === String(id));

      // Pin button
      const pinBtn = card.querySelector('.btn-clip-pin');
      if (pinBtn) {
        pinBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          playHapticPop();
          if (window.notch?.togglePinClipboardItem && id) {
            await window.notch.togglePinClipboardItem(id);
            if (target) target.pinned = !target.pinned;
            card.classList.toggle('pinned', Boolean(target?.pinned));
            pinBtn.classList.toggle('active', Boolean(target?.pinned));
            pinBtn.title = target?.pinned ? 'Unpin' : 'Pin';
            const svg = pinBtn.querySelector('svg');
            if (svg) svg.setAttribute('fill', target?.pinned ? 'currentColor' : 'none');
          }
        });
      }

      // Quick copy button
      const copyBtn = card.querySelector('.btn-clip-copy');
      if (copyBtn) {
        copyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (target) {
            copyClipItem(target);
            playHapticPop();
            showToast('Copied to clipboard');
          }
        });
      }

      // Quick delete button
      const delBtn = card.querySelector('.btn-clip-del');
      if (delBtn) {
        delBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          playHapticPop();
          card.style.opacity = '0';
          card.style.transform = 'scale(0.85)';
          setTimeout(async () => {
            card.remove();
            if (window.notch?.deleteClipboardItem && id) {
              await window.notch.deleteClipboardItem(id);
            }
            if (fullClipboardItems) {
              fullClipboardItems = fullClipboardItems.filter(i => String(i.id) !== String(id));
            }
            applyClipboardFilter();
          }, 180);
        });
      }

      // Card click copies
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        if (target) {
          copyClipItem(target);
          playHapticPop();
          showToast('Copied to clipboard');
        }
      });
    });

    updateDeckArrows();
  }

  function updateDeckArrows() {
    if (!isExpanded) return;
    const npClipDeck = document.getElementById('npClipDeck');
    const prevBtn = document.getElementById('btnClipDeckPrev');
    const nextBtn = document.getElementById('btnClipDeckNext');
    if (!npClipDeck) return;
    const canScrollLeft = npClipDeck.scrollLeft > 6;
    const canScrollRight = npClipDeck.scrollLeft < (npClipDeck.scrollWidth - npClipDeck.clientWidth - 6);
    if (prevBtn) {
      prevBtn.style.opacity = canScrollLeft ? '1' : '0';
      prevBtn.style.pointerEvents = canScrollLeft ? 'auto' : 'none';
    }
    if (nextBtn) {
      nextBtn.style.opacity = canScrollRight ? '1' : '0';
      nextBtn.style.pointerEvents = canScrollRight ? 'auto' : 'none';
    }
  }

  function applyClipboardFilter() {
    const all = fullClipboardItems || [];
    const textCount = all.filter(i => i.type === 'text' || i.type === 'code').length;
    const imgCount = all.filter(i => i.type === 'image').length;
    const linkCount = all.filter(i => i.type === 'link').length;

    if (clipCountAll) clipCountAll.textContent = all.length;
    if (clipCountText) clipCountText.textContent = textCount;
    if (clipCountImages) clipCountImages.textContent = imgCount;
    if (clipCountLinks) clipCountLinks.textContent = linkCount;

    if (all.length === 0) {
      activeClipItem = null;
      if (clipboardItemsList) {
        clipboardItemsList.innerHTML = '<div class="empty-state" style="padding: 28px 12px; font-size: 11.5px; color: #8e8e93; text-align: center;">Clipboard is empty.<br><span style="font-size:10px;color:#71717a;margin-top:4px;display:inline-block;">Copy text, code, or images on Windows to stage them here.</span></div>';
      }
      renderNotchPixelClipboardDeck([], all);
      updateActiveClipPreview();
      return;
    }

    let filtered = all;
    if (activeClipFilter === 'text') filtered = all.filter(i => i.type === 'text' || i.type === 'code');
    else if (activeClipFilter === 'images') filtered = all.filter(i => i.type === 'image');
    else if (activeClipFilter === 'links') filtered = all.filter(i => i.type === 'link');
    else if (activeClipFilter === 'files') filtered = all.filter(i => i.type === 'files' || i.type === 'file' || (i.name && (i.name.includes('.') || i.name.includes('files'))));
    else if (activeClipFilter === 'snippets') filtered = all.filter(i => i.pinned || i.isSnippet || i.type === 'code');

    if (clipboardSearchQuery) {
      filtered = filtered.filter(i =>
        (i.text && i.text.toLowerCase().includes(clipboardSearchQuery)) ||
        (i.preview && i.preview.toLowerCase().includes(clipboardSearchQuery)) ||
        (i.name && i.name.toLowerCase().includes(clipboardSearchQuery))
      );
    }

    // Always render authentic NotchPixel horizontal carousel deck (Image 1)
    renderNotchPixelClipboardDeck(filtered, all);

    if (!clipboardItemsList) {
      updateActiveClipPreview();
      return;
    }

    if (filtered.length === 0) {
      activeClipItem = null;
      clipboardItemsList.innerHTML = '<div class="empty-state" style="padding: 24px 12px; font-size: 11.5px; color: #8e8e93; text-align: center;">No items match this search or filter.</div>';
      updateActiveClipPreview();
      return;
    }

    // Set first active item if current active is not in filtered list
    if (!activeClipItem || !filtered.some(i => i.id === activeClipItem.id)) {
      activeClipItem = filtered[0];
    }

    clipboardItemsList.innerHTML = filtered.map((item, idx) => {
      const isAct = activeClipItem && activeClipItem.id === item.id;
      const isImg = item.type === 'image';
      const isLink = item.type === 'link';
      const isCode = item.type === 'code';

      let thumbContent = '';
      if (isImg) {
        const src = item.dataUrl || item.preview || '';
        thumbContent = src
          ? `<img class="clip-item-thumb" src="${src}" alt="" />`
          : '<div class="clip-thumb-icon text-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/></svg></div>';
      } else if (isLink) {
        thumbContent = '<div class="clip-thumb-icon link-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20M12 2a14.5 14.5 0 0 1 0 20M2 12h20"/></svg></div>';
      } else if (isCode) {
        thumbContent = '<div class="clip-thumb-icon code-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#a855f7" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg></div>';
      } else {
        thumbContent = '<div class="clip-thumb-icon text-icon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#a1a1aa" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></div>';
      }

      let badgeHtml = '';
      if (item.pinned) {
        badgeHtml = '<span class="clip-item-badge badge-pin" title="Pinned">📌</span>';
      } else if (item.badge && item.badgeIcon && !isImg) {
        badgeHtml = `<span class="clip-item-badge ${item.badge}">${item.badgeIcon}</span>`;
      }

      const title = item.name ? escapeHtml(item.name) : (isImg ? 'Image' : (isLink ? 'Link' : escapeHtml(item.preview?.slice(0, 24) || 'Text')));
      const sub = item.dims || (formatTimeAgo(item.timestamp) || 'Just now');

      return `
        <div class="clip-item-card ${isAct ? 'active' : ''} ${item.pinned ? 'pinned' : ''}" data-id="${item.id}" data-idx="${idx}">
          <div class="clip-item-thumb-box">
            ${thumbContent}
            ${badgeHtml}
          </div>
          <div class="clip-item-info">
            <span class="clip-item-name">${title}</span>
            <span class="clip-item-sub">${sub}</span>
          </div>
          <button class="clip-item-direct-copy" data-id="${item.id}" title="Copy immediately">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
            </svg>
          </button>
        </div>
      `;
    }).join('');

    // Wire selection and copy
    clipboardItemsList.querySelectorAll('.clip-item-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.clip-item-direct-copy')) return;
        playHapticPop();
        const id = card.dataset.id;
        const found = all.find(i => i.id === id);
        if (found) {
          activeClipItem = found;
          updateActiveClipPreview();
          applyClipboardFilter();
        }
      });

      card.addEventListener('dblclick', () => {
        const id = card.dataset.id;
        const found = all.find(i => i.id === id);
        if (found) {
          copyClipItem(found);
          showToast('Copied to clipboard');
        }
      });
    });

    clipboardItemsList.querySelectorAll('.clip-item-direct-copy').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const found = all.find(i => i.id === id);
        if (found) {
          copyClipItem(found);
          btn.style.color = '#22c55e';
          setTimeout(() => { btn.style.color = ''; }, 1200);
        }
      });
    });

    updateActiveClipPreview();
  }
  window.applyClipboardFilter = applyClipboardFilter;

  function updateActiveClipPreview() {
    if (!activeClipItem) {
      if (clipActivePreviewImg) {
        clipActivePreviewImg.src = '';
        clipActivePreviewImg.classList.add('hidden');
        clipActivePreviewImg.style.display = 'none';
      }
      if (clipActivePreviewText) {
        clipActivePreviewText.textContent = '';
        clipActivePreviewText.classList.add('hidden');
        clipActivePreviewText.style.display = 'none';
      }
      if (clipPreviewTitle) clipPreviewTitle.textContent = 'Clipboard Empty';
      if (clipPreviewDims) clipPreviewDims.textContent = 'No selection';
      if (btnClipPin) btnClipPin.classList.remove('active');
      return;
    }

    const isImg = activeClipItem.type === 'image';
    const isLink = activeClipItem.type === 'link';
    const isCode = activeClipItem.type === 'code';

    if (clipPreviewTitle) {
      const typeLabel = isImg ? 'Image' : (isLink ? 'Link' : (isCode ? 'Code' : 'Text'));
      const timeStr = formatTimeAgo(activeClipItem.timestamp) || 'Just now';
      clipPreviewTitle.textContent = `${activeClipItem.name || typeLabel} · ${timeStr}`;
    }

    if (btnClipPin) {
      btnClipPin.classList.toggle('active', !!activeClipItem.pinned);
    }

    if (isImg) {
      // IMAGE: Strictly hide & clear text, strictly show image
      if (clipActivePreviewText) {
        clipActivePreviewText.textContent = '';
        clipActivePreviewText.classList.add('hidden');
        clipActivePreviewText.style.display = 'none';
      }
      if (clipActivePreviewImg) {
        clipActivePreviewImg.src = activeClipItem.dataUrl || activeClipItem.preview || '';
        clipActivePreviewImg.classList.remove('hidden');
        clipActivePreviewImg.style.display = 'block';
      }
      if (clipPreviewDims) {
        clipPreviewDims.textContent = activeClipItem.dims
          ? `${activeClipItem.dims.split('·')[0].trim()} · ${activeClipItem.size || 'Image'}`
          : `Image · ${activeClipItem.size || 'PNG'}`;
      }
      if (btnClipSaveActive) {
        btnClipSaveActive.style.display = 'flex';
      }
    } else {
      // TEXT / LINK / CODE: Strictly hide & clear image, strictly show text
      if (clipActivePreviewImg) {
        clipActivePreviewImg.src = '';
        clipActivePreviewImg.classList.add('hidden');
        clipActivePreviewImg.style.display = 'none';
      }
      if (clipActivePreviewText) {
        clipActivePreviewText.textContent = activeClipItem.text || activeClipItem.preview || '';
        clipActivePreviewText.classList.remove('hidden');
        clipActivePreviewText.style.display = 'block';
      }
      if (clipPreviewDims) {
        const textLen = (activeClipItem.text || activeClipItem.preview || '').length;
        if (isLink) {
          clipPreviewDims.textContent = `${textLen} characters · Web Link`;
        } else if (isCode) {
          const lines = (activeClipItem.text || '').split('\n').length;
          clipPreviewDims.textContent = `${lines} lines · ${textLen} chars · Code`;
        } else {
          clipPreviewDims.textContent = `${textLen} characters · Plain Text`;
        }
      }
      if (btnClipSaveActive) {
        btnClipSaveActive.style.display = 'none';
      }
    }
  }

  // Filter Pill buttons
  // Authentic NotchPixel Clipboard Filter Pills (Image: media_1794052103606_f6f3bd97.jpg)
  const npFilterPills = document.querySelectorAll('.np-filter-pill');
  npFilterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      npFilterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeClipFilter = pill.dataset.filter || 'all';
      playHapticPop();
      applyClipboardFilter();
    });
  });

  const npClipDeckScrollEl = document.getElementById('npClipDeck');
  if (npClipDeckScrollEl) {
    npClipDeckScrollEl.addEventListener('scroll', updateDeckArrows, { passive: true });
    npClipDeckScrollEl.addEventListener('wheel', (e) => {
      if (e.deltaY !== 0) {
        e.preventDefault();
        npClipDeckScrollEl.scrollLeft += (e.deltaY * 1.2);
      }
    }, { passive: false });
  }

  const btnClipDeckPrev = document.getElementById('btnClipDeckPrev');
  if (btnClipDeckPrev) {
    btnClipDeckPrev.addEventListener('click', () => {
      const npClipDeck = document.getElementById('npClipDeck');
      if (npClipDeck) {
        npClipDeck.scrollBy({ left: -140, behavior: 'smooth' });
        playHapticPop();
      }
    });
  }

  const btnClipDeckNext = document.getElementById('btnClipDeckNext');
  if (btnClipDeckNext) {
    btnClipDeckNext.addEventListener('click', () => {
      const npClipDeck = document.getElementById('npClipDeck');
      if (npClipDeck) {
        npClipDeck.scrollBy({ left: 140, behavior: 'smooth' });
        playHapticPop();
      }
    });
  }

  const btnClearClipboardTop = document.getElementById('btnClearClipboardTop');
  if (btnClearClipboardTop) {
    btnClearClipboardTop.addEventListener('click', async () => {
      playHapticPop();
      if (window.notch?.clearClipboard) {
        await window.notch.clearClipboard();
      }
      fullClipboardItems = fullClipboardItems.filter(i => i.pinned);
      activeClipItem = fullClipboardItems[0] || null;
      applyClipboardFilter();
      showToast('Clipboard cleared');
    });
  }

  const clipPills = document.querySelectorAll('.clip-pill-btn');
  clipPills.forEach(pill => {
    pill.addEventListener('click', () => {
      clipPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeClipFilter = pill.dataset.filter || 'all';
      applyClipboardFilter();
    });
  });

  // Action Buttons
  if (btnClipCopyActive) {
    btnClipCopyActive.addEventListener('click', () => {
      if (activeClipItem) {
        copyClipItem(activeClipItem);
      }
      const span = btnClipCopyActive.querySelector('span');
      if (span) {
        span.textContent = 'Copied!';
        setTimeout(() => { span.textContent = 'Copy'; }, 1200);
      }
    });
  }

  if (btnClipPin) {
    btnClipPin.addEventListener('click', async () => {
      playHapticPop();
      if (activeClipItem && activeClipItem.id) {
        if (window.notch?.togglePinClipboardItem && !activeClipItem.id.startsWith('samp-')) {
          const pinned = await window.notch.togglePinClipboardItem(activeClipItem.id);
          activeClipItem.pinned = pinned;
        } else {
          activeClipItem.pinned = !activeClipItem.pinned;
        }
        btnClipPin.classList.toggle('active', !!activeClipItem.pinned);
        applyClipboardFilter();
      }
    });
  }

  if (btnClipSaveActive) {
    btnClipSaveActive.addEventListener('click', () => {
      playHapticPop();
      const saveImgUrl = activeClipItem ? (activeClipItem.dataUrl || activeClipItem.preview) : null;
      if (activeClipItem && activeClipItem.type === 'image' && saveImgUrl) {
        try {
          const a = document.createElement('a');
          a.href = saveImgUrl;
          a.download = `notch_clip_${Date.now()}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          triggerNotchToast('copied', 2000, 'Saved Image');
        } catch (e) {
          copyClipItem(activeClipItem);
        }
      } else if (activeClipItem) {
        copyClipItem(activeClipItem);
      }
      btnClipSaveActive.style.background = 'rgba(255, 255, 255, 0.25)';
      setTimeout(() => { btnClipSaveActive.style.background = ''; }, 1000);
    });
  }

  if (btnClipTrash) {
    btnClipTrash.addEventListener('click', async () => {
      playHapticPop();
      if (activeClipItem) {
        const id = activeClipItem.id;
        if (window.notch?.deleteClipboardItem && id && !id.startsWith('samp-')) {
          await window.notch.deleteClipboardItem(id);
        }
        fullClipboardItems = fullClipboardItems.filter(i => i.id !== id);
        activeClipItem = fullClipboardItems[0] || null;
        applyClipboardFilter();
      }
    });
  }

  if (btnClearClipboard) {
    btnClearClipboard.addEventListener('click', async () => {
      playHapticPop();
      if (window.notch?.clearClipboard) {
        await window.notch.clearClipboard();
      }
      fullClipboardItems = fullClipboardItems.filter(i => i.pinned);
      activeClipItem = fullClipboardItems[0] || null;
      applyClipboardFilter();
    });
  }

  const clipSearchToggle = document.getElementById('clipSearchToggle');
  const clipSearchBox = document.getElementById('clipSearchBox');
  const clipboardSearchInput = document.getElementById('clipboardSearchInput');

  if (clipSearchToggle && clipSearchBox) {
    clipSearchToggle.addEventListener('click', () => {
      clipSearchBox.classList.toggle('hidden');
      if (!clipSearchBox.classList.contains('hidden') && clipboardSearchInput) {
        clipboardSearchInput.focus();
      }
    });
  }

  if (clipboardSearchInput) {
    clipboardSearchInput.addEventListener('input', (e) => {
      clipboardSearchQuery = e.target.value.toLowerCase().trim();
      applyClipboardFilter();
    });
  }

  if (window.notch?.onClipboardUpdate) {
    window.notch.onClipboardUpdate(renderClipboard);
  }
  if (window.notch?.getClipboardHistory) {
    window.notch.getClipboardHistory().then(renderClipboard);
  } else {
    renderClipboard([]);
  }

  // ---------------------------------------------------------------------------
  // 9. Apple Reference File Shelf (Full-Width Illustrated Carousel & Select Mode)
  // ---------------------------------------------------------------------------
  const shelfPanelContainer = document.getElementById('shelfPanelContainer');
  const shelfCanvasName = document.getElementById('shelfCanvasName');
  const shelfStatusLabel = document.getElementById('shelfStatusLabel');
  const shelfBrowseActions = document.getElementById('shelfBrowseActions');
  const shelfSelectActions = document.getElementById('shelfSelectActions');
  const btnShelfAdd = document.getElementById('btnShelfAdd');
  const btnShelfSelect = document.getElementById('btnShelfSelect');
  const btnShelfDeleteSelected = document.getElementById('btnShelfDeleteSelected');
  const btnShelfSelectAll = document.getElementById('btnShelfSelectAll');
  const btnShelfDone = document.getElementById('btnShelfDone');
  const shelfDashedStage = document.getElementById('shelfDashedStage');
  const shelfFileInput = document.getElementById('shelfFileInput');
  const btnChooseFilesLink = document.getElementById('btnChooseFilesLink');
  const shelfEmptyNotice = document.getElementById('shelfEmptyNotice');
  const shelfStagedGrid = document.getElementById('shelfStagedGrid');

  let stagedShelfFiles = [];
  const selectedShelfFileIds = new Set();
  let isShelfSelectMode = false;
  let currentShelfId = 'desk';

  function formatShelfFilename(name, maxLen = 13) {
    const clean = String(name || 'File').trim();
    if (clean.length <= maxLen) return clean;
    const dotIdx = clean.lastIndexOf('.');
    const hasExt = dotIdx > 0 && (clean.length - dotIdx) <= 5;
    if (hasExt) {
      const ext = clean.slice(dotIdx);
      const keepStart = Math.max(4, maxLen - ext.length - 1);
      return `${clean.slice(0, keepStart)}…${ext}`;
    }
    return `${clean.slice(0, maxLen - 1)}…`;
  }

  function getIllustratedShelfIconHtml(file) {
    const ext = String(file.ext || (file.name && file.name.includes('.') ? file.name.split('.').pop() : '')).toLowerCase();
    const cat = String(file.category || '').toLowerCase();
    const isFolder = Boolean(file.isDirectory) || cat === 'folder';
    const hasThumb = file.thumbnail && typeof file.thumbnail === 'string' && file.thumbnail.startsWith('data:');
    const uid = String(file.id || Math.random().toString(36).slice(2, 7)).replace(/[^a-zA-Z0-9_-]/g, '');

    // 1. Folder -> Iconic Golden-Amber macOS Folder
    if (isFolder) {
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="shFolderBack_${uid}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f3a628"/>
              <stop offset="100%" stop-color="#df8c16"/>
            </linearGradient>
            <linearGradient id="shFolderFront_${uid}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffcd59"/>
              <stop offset="100%" stop-color="#f5a623"/>
            </linearGradient>
          </defs>
          <path d="M7 16C7 12.686 9.686 10 13 10H24.2C25.8 10 27.3 10.65 28.4 11.8L31.2 14.8C31.9 15.55 32.9 16 33.9 16H51C54.314 16 57 18.686 57 22V48C57 51.314 54.314 54 51 54H13C9.686 54 7 51.314 7 48V16Z" fill="url(#shFolderBack_${uid})"/>
          <rect x="7" y="20" width="50" height="34" rx="6.5" fill="url(#shFolderFront_${uid})"/>
          <path d="M13.5 21H50.5" stroke="rgba(255,255,255,0.45)" stroke-width="1.2" stroke-linecap="round"/>
        </svg>`;
    }

    // 2. Image -> Authentic White Polaroid Frame (Live Thumbnail or Sunset Fallback)
    if (cat === 'image' || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'ico', 'heic', 'svg'].includes(ext)) {
      if (hasThumb) {
        return `
          <div class="shelf-polaroid">
            <img src="${file.thumbnail}" class="shelf-polaroid-img" alt="${escapeHtml(file.name || 'Image')}" draggable="false" />
          </div>`;
      }
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="shPolaroidSky_${uid}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#d9468f"/>
              <stop offset="55%" stop-color="#8b3ea8"/>
              <stop offset="100%" stop-color="#4e3494"/>
            </linearGradient>
          </defs>
          <rect x="8" y="6" width="48" height="52" rx="5" fill="#f3f3f1"/>
          <rect x="12" y="10" width="40" height="36" rx="2" fill="url(#shPolaroidSky_${uid})"/>
          <path d="M21 31C21 24.925 25.925 20 32 20C38.075 20 43 24.925 43 31H21Z" fill="#f4cf6a"/>
          <rect x="22" y="33.5" width="20" height="1.8" rx="0.9" fill="#f4cf6a" opacity="0.88"/>
          <rect x="24.5" y="37" width="15" height="1.5" rx="0.75" fill="#f4cf6a" opacity="0.65"/>
          <rect x="27" y="40.2" width="10" height="1.2" rx="0.6" fill="#f4cf6a" opacity="0.45"/>
        </svg>`;
    }

    // 3. PDF -> Blush-Coral Folded Document with Bold Red PDF Banner
    if (ext === 'pdf') {
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M12 10C12 7.791 13.791 6 16 6H40L52 18V54C52 56.209 50.209 58 48 58H16C13.791 58 12 56.209 12 54V10Z" fill="#f7c5be"/>
          <path d="M40 6L52 18H44C41.791 18 40 16.209 40 14V6Z" fill="#e8948b"/>
          <rect x="19" y="22" width="17" height="2.4" rx="1.2" fill="#ba8e8a" opacity="0.65"/>
          <rect x="19" y="27.5" width="24" height="2.4" rx="1.2" fill="#ba8e8a" opacity="0.55"/>
          <rect x="19" y="33" width="20" height="2.4" rx="1.2" fill="#ba8e8a" opacity="0.45"/>
          <rect x="16" y="39.5" width="32" height="12.5" rx="3" fill="#e03131"/>
          <text x="32" y="48.8" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif" font-size="9.5" font-weight="800" letter-spacing="0.4">PDF</text>
        </svg>`;
    }

    // 4. Video -> Cinema Filmstrip with Perforated Sprocket Holes & Center Play Badge
    if (cat === 'video' || ['mp4', 'mov', 'mkv', 'webm', 'avi', 'wmv'].includes(ext)) {
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="shFilmSky_${uid}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#d4428c"/>
              <stop offset="58%" stop-color="#873aa4"/>
              <stop offset="100%" stop-color="#4c3192"/>
            </linearGradient>
          </defs>
          <rect x="6" y="10" width="52" height="44" rx="7" fill="#18181b"/>
          <!-- Top sprocket holes -->
          <rect x="10" y="13.5" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="18" y="13.5" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="26" y="13.5" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="34" y="13.5" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="42" y="13.5" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="50" y="13.5" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <!-- Inner Cinema Frame -->
          <rect x="9" y="19.5" width="46" height="25" rx="2" fill="url(#shFilmSky_${uid})"/>
          <path d="M22 36C22 30.477 26.477 26 32 26C37.523 26 42 30.477 42 36H22Z" fill="#f4cf6a" opacity="0.92"/>
          <rect x="23" y="38.2" width="18" height="1.5" rx="0.75" fill="#f4cf6a" opacity="0.75"/>
          <rect x="25.5" y="41" width="13" height="1.3" rx="0.65" fill="#f4cf6a" opacity="0.5"/>
          <!-- Center Play Button -->
          <circle cx="32" cy="32" r="8.5" fill="rgba(18, 18, 22, 0.72)"/>
          <path d="M29.8 28.4L36.2 32L29.8 35.6V28.4Z" fill="#ffffff"/>
          <!-- Bottom sprocket holes -->
          <rect x="10" y="47.3" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="18" y="47.3" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="26" y="47.3" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="34" y="47.3" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="42" y="47.3" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
          <rect x="50" y="47.3" width="4.5" height="3.2" rx="1" fill="#e4e4e7" opacity="0.85"/>
        </svg>`;
    }

    // 5. Audio -> Glossy Black Vinyl Record Disc with Vibrant Crimson Center Label
    if (cat === 'audio' || ['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg', 'wma'].includes(ext)) {
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="shVinylSheen_${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#2c2c32"/>
              <stop offset="45%" stop-color="#141417"/>
              <stop offset="100%" stop-color="#0b0b0d"/>
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="25" fill="url(#shVinylSheen_${uid})" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
          <circle cx="32" cy="32" r="21" stroke="rgba(255,255,255,0.07)" stroke-width="0.9"/>
          <circle cx="32" cy="32" r="17.2" stroke="rgba(255,255,255,0.06)" stroke-width="0.9"/>
          <circle cx="32" cy="32" r="13.5" stroke="rgba(255,255,255,0.08)" stroke-width="0.9"/>
          <circle cx="32" cy="32" r="9.5" fill="#ff3b5c"/>
          <circle cx="32" cy="32" r="2.7" fill="#141417"/>
        </svg>`;
    }

    // 6. Archives (.zip, .rar, .7z, .tar, .gz)
    if (cat === 'archive' || ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'].includes(ext)) {
      const label = (ext || 'ZIP').toUpperCase().slice(0, 4);
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect x="11" y="7" width="42" height="50" rx="7" fill="#e5d5b5"/>
          <rect x="29.5" y="7" width="5" height="28" fill="#8b7355" opacity="0.28"/>
          <rect x="29.5" y="10" width="2.5" height="2.6" rx="0.5" fill="#5c4b37"/>
          <rect x="32" y="13.5" width="2.5" height="2.6" rx="0.5" fill="#5c4b37"/>
          <rect x="29.5" y="17" width="2.5" height="2.6" rx="0.5" fill="#5c4b37"/>
          <rect x="32" y="20.5" width="2.5" height="2.6" rx="0.5" fill="#5c4b37"/>
          <rect x="29.5" y="24" width="2.5" height="2.6" rx="0.5" fill="#5c4b37"/>
          <rect x="28.5" y="28.5" width="7" height="7" rx="2" fill="#5c4b37"/>
          <rect x="16" y="40.5" width="32" height="12" rx="3" fill="#4a3d2d"/>
          <text x="32" y="49.5" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif" font-size="9" font-weight="800">${escapeHtml(label)}</text>
        </svg>`;
    }

    // 7. Spreadsheets (.xls, .xlsx, .csv)
    if (['xls', 'xlsx', 'csv'].includes(ext)) {
      const label = ext.toUpperCase().slice(0, 4);
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M12 10C12 7.791 13.791 6 16 6H40L52 18V54C52 56.209 50.209 58 48 58H16C13.791 58 12 56.209 12 54V10Z" fill="#c7edd6"/>
          <path d="M40 6L52 18H44C41.791 18 40 16.209 40 14V6Z" fill="#88d4a7"/>
          <rect x="19" y="22" width="11" height="4" rx="1" fill="#5b9c76" opacity="0.5"/>
          <rect x="33" y="22" width="11" height="4" rx="1" fill="#5b9c76" opacity="0.5"/>
          <rect x="19" y="29" width="11" height="4" rx="1" fill="#5b9c76" opacity="0.4"/>
          <rect x="33" y="29" width="11" height="4" rx="1" fill="#5b9c76" opacity="0.4"/>
          <rect x="16" y="39.5" width="32" height="12.5" rx="3" fill="#1ea861"/>
          <text x="32" y="48.8" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif" font-size="9" font-weight="800">${escapeHtml(label)}</text>
        </svg>`;
    }

    // 8. Code & Config (.js, .ts, .json, .py, .html, .css, etc.)
    if (cat === 'code' || ['json', 'js', 'ts', 'jsx', 'tsx', 'py', 'dart', 'rs', 'go', 'html', 'css', 'xml', 'yaml', 'yml', 'sql', 'sh', 'ps1'].includes(ext)) {
      const label = (ext || 'CODE').toUpperCase().slice(0, 4);
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M12 10C12 7.791 13.791 6 16 6H40L52 18V54C52 56.209 50.209 58 48 58H16C13.791 58 12 56.209 12 54V10Z" fill="#272a34"/>
          <path d="M40 6L52 18H44C41.791 18 40 16.209 40 14V6Z" fill="#3e4352"/>
          <path d="M25 24L19.5 29L25 34M39 24L44.5 29L39 34M34 22.5L30 35.5" stroke="#60a5fa" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="16" y="40" width="32" height="12" rx="3" fill="#3b82f6"/>
          <text x="32" y="49" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif" font-size="8.8" font-weight="800">${escapeHtml(label)}</text>
        </svg>`;
    }

    // 9. Fonts (.ttf, .otf, .woff, .woff2)
    if (cat === 'font' || ['ttf', 'otf', 'woff', 'woff2'].includes(ext)) {
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M12 10C12 7.791 13.791 6 16 6H40L52 18V54C52 56.209 50.209 58 48 58H16C13.791 58 12 56.209 12 54V10Z" fill="#f3f1eb"/>
          <path d="M40 6L52 18H44C41.791 18 40 16.209 40 14V6Z" fill="#d4cfc4"/>
          <text x="32" y="35" text-anchor="middle" fill="#18181b" font-family="Georgia, serif" font-size="18" font-weight="700">Aa</text>
          <rect x="16" y="40" width="32" height="12" rx="3" fill="#27272a"/>
          <text x="32" y="49" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif" font-size="8.5" font-weight="800">${escapeHtml((ext || 'FONT').toUpperCase().slice(0, 4))}</text>
        </svg>`;
    }

    // 10. Documents (.doc, .docx, .txt, .md, .rtf, .ppt)
    if (cat === 'doc' || ['doc', 'docx', 'txt', 'md', 'rtf', 'ppt', 'pptx'].includes(ext)) {
      const label = (ext || 'DOC').toUpperCase().slice(0, 4);
      return `
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M12 10C12 7.791 13.791 6 16 6H40L52 18V54C52 56.209 50.209 58 48 58H16C13.791 58 12 56.209 12 54V10Z" fill="#cde1fa"/>
          <path d="M40 6L52 18H44C41.791 18 40 16.209 40 14V6Z" fill="#92b9f0"/>
          <rect x="19" y="22" width="18" height="2.4" rx="1.2" fill="#6b8db8" opacity="0.65"/>
          <rect x="19" y="27.5" width="24" height="2.4" rx="1.2" fill="#6b8db8" opacity="0.55"/>
          <rect x="19" y="33" width="20" height="2.4" rx="1.2" fill="#6b8db8" opacity="0.45"/>
          <rect x="16" y="39.5" width="32" height="12.5" rx="3" fill="#2563eb"/>
          <text x="32" y="48.8" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif" font-size="9" font-weight="800">${escapeHtml(label)}</text>
        </svg>`;
    }

    // 11. Generic Fallback Document
    const fallbackLabel = (ext || 'FILE').toUpperCase().slice(0, 4);
    return `
      <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M12 10C12 7.791 13.791 6 16 6H40L52 18V54C52 56.209 50.209 58 48 58H16C13.791 58 12 56.209 12 54V10Z" fill="#e4e4e7"/>
        <path d="M40 6L52 18H44C41.791 18 40 16.209 40 14V6Z" fill="#b8b8c2"/>
        <rect x="19" y="22" width="18" height="2.4" rx="1.2" fill="#71717a" opacity="0.5"/>
        <rect x="19" y="27.5" width="24" height="2.4" rx="1.2" fill="#71717a" opacity="0.4"/>
        <rect x="16" y="39.5" width="32" height="12.5" rx="3" fill="#3f3f46"/>
        <text x="32" y="48.8" text-anchor="middle" fill="#ffffff" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif" font-size="8.8" font-weight="800">${escapeHtml(fallbackLabel)}</text>
      </svg>`;
  }

  function updateShelfArrows() {
    if (!isExpanded) return;
    const grid = document.getElementById('shelfStagedGrid');
    const prevBtn = document.getElementById('btnShelfDeckPrev');
    const nextBtn = document.getElementById('btnShelfDeckNext');
    if (!grid) return;
    const canScrollLeft = grid.scrollLeft > 6;
    const canScrollRight = grid.scrollLeft < (grid.scrollWidth - grid.clientWidth - 6);
    if (prevBtn) {
      prevBtn.style.opacity = canScrollLeft ? '1' : '0';
      prevBtn.style.pointerEvents = canScrollLeft ? 'auto' : 'none';
    }
    if (nextBtn) {
      nextBtn.style.opacity = canScrollRight ? '1' : '0';
      nextBtn.style.pointerEvents = canScrollRight ? 'auto' : 'none';
    }
  }

  function syncShelfHeaderState(totalCount) {
    if (shelfPanelContainer) {
      shelfPanelContainer.classList.toggle('select-mode', isShelfSelectMode);
    }
    if (shelfCanvasName) shelfCanvasName.textContent = 'Shelf';

    const selectedCount = selectedShelfFileIds.size;
    if (shelfStatusLabel) {
      if (totalCount === 0) {
        shelfStatusLabel.textContent = '· Empty';
      } else if (isShelfSelectMode) {
        shelfStatusLabel.textContent = `· ${selectedCount} selected`;
      } else {
        shelfStatusLabel.textContent = `· ${totalCount} ${totalCount === 1 ? 'item' : 'items'}`;
      }
    }

    if (shelfBrowseActions) {
      shelfBrowseActions.classList.toggle('hidden', isShelfSelectMode);
    }
    if (shelfSelectActions) {
      shelfSelectActions.classList.toggle('hidden', !isShelfSelectMode);
    }
    if (btnShelfSelect) {
      btnShelfSelect.style.display = totalCount === 0 ? 'none' : '';
    }
    if (btnShelfDeleteSelected) {
      btnShelfDeleteSelected.disabled = selectedCount === 0;
    }
    if (btnShelfSelectAll) {
      btnShelfSelectAll.textContent = (totalCount > 0 && selectedCount >= totalCount) ? 'None' : 'All';
    }
  }

  function renderShelf(files) {
    if (Array.isArray(files)) {
      stagedShelfFiles = files;
    }

    // Preserve scroll position across selection re-renders (skip layout read when collapsed/hidden)
    const prevScrollLeft = (isExpanded && shelfStagedGrid) ? shelfStagedGrid.scrollLeft : 0;

    // Sort newest first in unified shelf
    const list = [...stagedShelfFiles].sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
    const validIds = new Set(list.map(f => String(f.id)));
    for (const sid of Array.from(selectedShelfFileIds)) {
      if (!validIds.has(String(sid))) selectedShelfFileIds.delete(sid);
    }

    const count = list.length;
    if (count === 0) {
      isShelfSelectMode = false;
      selectedShelfFileIds.clear();
    }

    syncShelfHeaderState(count);

    const shelfDeckWrapper = document.getElementById('shelfDeckWrapper');
    if (count === 0) {
      if (shelfEmptyNotice) shelfEmptyNotice.classList.remove('hidden');
      if (shelfDeckWrapper) shelfDeckWrapper.classList.add('hidden');
      if (shelfStagedGrid) {
        shelfStagedGrid.classList.add('hidden');
        shelfStagedGrid.innerHTML = '';
      }
      updateShelfArrows();
      return;
    }

    if (shelfEmptyNotice) shelfEmptyNotice.classList.add('hidden');
    if (shelfDeckWrapper) shelfDeckWrapper.classList.remove('hidden');
    if (shelfStagedGrid) {
      shelfStagedGrid.classList.remove('hidden');
      shelfStagedGrid.innerHTML = list.map(file => {
        const isSelected = selectedShelfFileIds.has(String(file.id));
        const displayLabel = formatShelfFilename(file.name, 13);
        return `
          <div class="shelf-tile ${isSelected ? 'selected' : ''}" data-id="${escapeHtml(String(file.id))}" draggable="true" title="${escapeHtml(file.path || file.name)}">
            <div class="shelf-tile-frame">
              <button class="shelf-tile-check" type="button" data-id="${escapeHtml(String(file.id))}" aria-label="${isSelected ? 'Deselect' : 'Select'} ${escapeHtml(file.name || 'file')}">
                <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3.5 8.5 6.5 11.5 12.5 4.8"/>
                </svg>
              </button>
              <div class="shelf-tile-art">
                ${getIllustratedShelfIconHtml(file)}
              </div>
            </div>
            <span class="shelf-tile-label" title="${escapeHtml(file.name || 'File')}">${escapeHtml(displayLabel)}</span>
          </div>
        `;
      }).join('');

      if (isExpanded) shelfStagedGrid.scrollLeft = prevScrollLeft;

      shelfStagedGrid.querySelectorAll('.shelf-tile').forEach(tile => {
        const id = String(tile.dataset.id);

        // Top-left circular checkbox click -> enters Select Mode immediately and toggles item
        const checkBtn = tile.querySelector('.shelf-tile-check');
        if (checkBtn) {
          checkBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            playHapticPop();
            if (!isShelfSelectMode) {
              isShelfSelectMode = true;
            }
            if (selectedShelfFileIds.has(id)) {
              selectedShelfFileIds.delete(id);
            } else {
              selectedShelfFileIds.add(id);
            }
            renderShelf();
          });
        }

        // Tile click: toggles selection in Select Mode, or selects/highlights in Browse Mode
        tile.addEventListener('click', (e) => {
          if (e.target.closest('.shelf-tile-check')) return;
          playHapticPop();
          if (isShelfSelectMode || e.ctrlKey || e.metaKey || e.shiftKey) {
            isShelfSelectMode = true;
            if (selectedShelfFileIds.has(id)) {
              selectedShelfFileIds.delete(id);
            } else {
              selectedShelfFileIds.add(id);
            }
            renderShelf();
          } else {
            // In browse mode, clicking selects into select-mode toggle or opens on dblclick
            if (selectedShelfFileIds.has(id)) {
              selectedShelfFileIds.delete(id);
            } else {
              selectedShelfFileIds.clear();
              selectedShelfFileIds.add(id);
            }
            renderShelf();
          }
        });

        // Double-click opens file/folder natively
        tile.addEventListener('dblclick', async (e) => {
          if (e.target.closest('.shelf-tile-check')) return;
          playHapticPop();
          await window.notch?.openShelfFile(id);
        });

        // Right-click reveals file in Explorer
        tile.addEventListener('contextmenu', async (e) => {
          e.preventDefault();
          playHapticPop();
          await window.notch?.showShelfInFolder(id);
        });

        // Native OS Drag-Out (drags all selected items if dragged tile is selected, else single item)
        tile.addEventListener('dragstart', (e) => {
          e.preventDefault();
          const dragPaths = [];
          if (selectedShelfFileIds.has(id) && selectedShelfFileIds.size > 1) {
            list.forEach(f => {
              if (selectedShelfFileIds.has(String(f.id)) && f.path) dragPaths.push(f.path);
            });
          } else {
            const target = list.find(f => String(f.id) === id);
            if (target && target.path) dragPaths.push(target.path);
          }
          if (dragPaths.length > 0 && window.notch?.startShelfDrag) {
            window.notch.startShelfDrag(dragPaths);
          }
        });
      });

      requestAnimationFrame(updateShelfArrows);
    }
  }

  async function pickAndAddShelfFiles() {
    playHapticPop();
    if (window.notch?.pickShelfFiles) {
      const files = await window.notch.pickShelfFiles(currentShelfId);
      if (files) renderShelf(files);
    } else if (shelfFileInput) {
      shelfFileInput.click();
    }
  }

  if (btnShelfAdd) {
    btnShelfAdd.addEventListener('click', pickAndAddShelfFiles);
  }

  if (btnChooseFilesLink) {
    btnChooseFilesLink.addEventListener('click', pickAndAddShelfFiles);
  }

  if (shelfFileInput) {
    shelfFileInput.addEventListener('change', async (e) => {
      if (e.target.files && e.target.files.length) {
        const paths = Array.from(e.target.files).map(f => {
          return window.notch?.getPathForFile ? window.notch.getPathForFile(f) : f.path;
        }).filter(Boolean);
        if (paths.length > 0 && window.notch?.addShelfFiles) {
          const updated = await window.notch.addShelfFiles(paths, currentShelfId);
          if (updated) renderShelf(updated);
        }
      }
    });
  }

  // Enter Select Mode
  if (btnShelfSelect) {
    btnShelfSelect.addEventListener('click', () => {
      playHapticPop();
      isShelfSelectMode = true;
      renderShelf();
    });
  }

  // Exit Select Mode (Done button)
  if (btnShelfDone) {
    btnShelfDone.addEventListener('click', () => {
      playHapticPop();
      isShelfSelectMode = false;
      selectedShelfFileIds.clear();
      renderShelf();
    });
  }

  // Select All / Deselect All toggle ("All" / "None")
  if (btnShelfSelectAll) {
    btnShelfSelectAll.addEventListener('click', () => {
      playHapticPop();
      if (stagedShelfFiles.length === 0) return;
      if (selectedShelfFileIds.size >= stagedShelfFiles.length) {
        selectedShelfFileIds.clear();
      } else {
        stagedShelfFiles.forEach(f => selectedShelfFileIds.add(String(f.id)));
      }
      renderShelf();
    });
  }

  // Batch Delete Selected Items (Trash Icon)
  async function deleteSelectedShelfItems() {
    if (selectedShelfFileIds.size === 0) return;
    playHapticPop();
    const idsToDelete = Array.from(selectedShelfFileIds);
    selectedShelfFileIds.clear();
    if (window.notch?.removeShelfFiles) {
      const updated = await window.notch.removeShelfFiles(idsToDelete);
      if (Array.isArray(updated)) {
        renderShelf(updated);
      } else {
        stagedShelfFiles = stagedShelfFiles.filter(f => !idsToDelete.includes(String(f.id)));
        renderShelf();
      }
    } else {
      for (const delId of idsToDelete) {
        await window.notch?.removeShelfFile?.(delId);
      }
      stagedShelfFiles = stagedShelfFiles.filter(f => !idsToDelete.includes(String(f.id)));
      renderShelf();
    }
    triggerNotchToast('copied', 1600, `Removed ${idsToDelete.length} ${idsToDelete.length === 1 ? 'item' : 'items'}`);
  }

  if (btnShelfDeleteSelected) {
    btnShelfDeleteSelected.addEventListener('click', deleteSelectedShelfItems);
  }

  // Horizontal Carousel Scroll & Frosted Chevrons
  const shelfStagedScrollEl = document.getElementById('shelfStagedGrid');
  if (shelfStagedScrollEl) {
    shelfStagedScrollEl.addEventListener('scroll', updateShelfArrows, { passive: true });
    shelfStagedScrollEl.addEventListener('wheel', (e) => {
      if (e.deltaY !== 0) {
        e.preventDefault();
        shelfStagedScrollEl.scrollLeft += (e.deltaY * 1.2);
      }
    }, { passive: false });
  }

  const btnShelfDeckPrev = document.getElementById('btnShelfDeckPrev');
  if (btnShelfDeckPrev) {
    btnShelfDeckPrev.addEventListener('click', () => {
      const scrollEl = document.getElementById('shelfStagedGrid');
      if (scrollEl) {
        scrollEl.scrollBy({ left: -160, behavior: 'smooth' });
        playHapticPop();
      }
    });
  }

  const btnShelfDeckNext = document.getElementById('btnShelfDeckNext');
  if (btnShelfDeckNext) {
    btnShelfDeckNext.addEventListener('click', () => {
      const scrollEl = document.getElementById('shelfStagedGrid');
      if (scrollEl) {
        scrollEl.scrollBy({ left: 160, behavior: 'smooth' });
        playHapticPop();
      }
    });
  }

  // Drag-and-Drop IN (Files & Folders)
  if (shelfDashedStage) {
    shelfDashedStage.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
      shelfDashedStage.classList.add('drag-over');
    });
    shelfDashedStage.addEventListener('dragleave', (e) => {
      e.preventDefault();
      e.stopPropagation();
      shelfDashedStage.classList.remove('drag-over');
    });
    shelfDashedStage.addEventListener('drop', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      shelfDashedStage.classList.remove('drag-over');

      playHapticPop();
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length === 0) return;

      const paths = files.map(f => {
        return window.notch?.getPathForFile ? window.notch.getPathForFile(f) : f.path;
      }).filter(Boolean);

      if (paths.length > 0 && window.notch?.addShelfFiles) {
        const updated = await window.notch.addShelfFiles(paths, currentShelfId);
        if (updated) renderShelf(updated);
        triggerNotchToast('copied', 2000, `Staged ${paths.length} ${paths.length > 1 ? 'items' : 'item'}`);
      }
    });
  }

  // Keyboard shortcuts on File Shelf (Ctrl+V paste, Ctrl+A select all, Escape exit select, Delete remove selected)
  window.addEventListener('keydown', async (e) => {
    const activeTab = document.querySelector('.tab-panel.active');
    if (!activeTab || activeTab.id !== 'tab-shelf') return;
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
      e.preventDefault();
      playHapticPop();
      if (window.notch?.pasteShelfClipboard) {
        const updated = await window.notch.pasteShelfClipboard(currentShelfId);
        if (updated) renderShelf(updated);
        triggerNotchToast('copied', 1800, 'Pasted to Shelf');
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      if (stagedShelfFiles.length > 0) {
        e.preventDefault();
        isShelfSelectMode = true;
        stagedShelfFiles.forEach(f => selectedShelfFileIds.add(String(f.id)));
        renderShelf();
      }
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && isShelfSelectMode && selectedShelfFileIds.size > 0) {
      e.preventDefault();
      await deleteSelectedShelfItems();
    }
  });

  // Global subscriptions for shelf updates
  if (window.notch?.onShelfUpdate) {
    window.notch.onShelfUpdate(renderShelf);
  }
  if (window.notch?.getShelfFiles) {
    window.notch.getShelfFiles().then(files => {
      if (!files || files.length === 0) {
        window.notch?.loadSampleVayliFiles?.().then(seeded => {
          renderShelf(seeded || []);
        });
      } else {
        renderShelf(files);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 10. Vayli Drop (Image 3 Direct Transfer Mode & Wi-Fi AirDrop)
  // ---------------------------------------------------------------------------
  const dropDashedContainer = document.getElementById('dropDashedContainer');
  const btnDropCircleUpload = document.getElementById('btnDropCircleUpload');
  const btnDropChooseFiles = document.getElementById('btnDropChooseFiles');
  const btnDropBrowse = document.getElementById('btnDropBrowse');
  const btnDropReceivePhone = document.getElementById('btnDropReceivePhone');
  const dropStagedFeedback = document.getElementById('dropStagedFeedback');
  const dropStagedCountPill = document.getElementById('dropStagedCountPill');
  const dropPairingSheet = document.getElementById('dropPairingSheet');
  const btnCloseDropSheet = document.getElementById('btnCloseDropSheet');
  const dropQrImg = document.getElementById('dropQrImg');
  const dropServerUrlText = document.getElementById('dropServerUrlText');
  const btnCopyDropUrl = document.getElementById('btnCopyDropUrl');
  const btnDropNavBeam = document.getElementById('btnDropNavBeam');
  const btnDropNavQr = document.getElementById('btnDropNavQr');

  let cachedDropInfo = null;

  async function loadDropServerInfo(force = false) {
    try {
      if (!force && cachedDropInfo && cachedDropInfo.qrCode) {
        if (dropQrImg && cachedDropInfo.qrCode) dropQrImg.src = cachedDropInfo.qrCode;
        if (dropServerUrlText && cachedDropInfo.url) {
          dropServerUrlText.textContent = cachedDropInfo.url;
          dropServerUrlText.title = cachedDropInfo.url;
        }
        return;
      }
      if (window.notch?.getDropInfo) {
        cachedDropInfo = await window.notch.getDropInfo();
        if (cachedDropInfo) {
          if (dropQrImg && cachedDropInfo.qrCode) {
            dropQrImg.src = cachedDropInfo.qrCode;
          }
          if (dropServerUrlText && cachedDropInfo.url) {
            dropServerUrlText.textContent = cachedDropInfo.url;
            dropServerUrlText.title = cachedDropInfo.url;
          }
        }
      }
    } catch (e) {
      console.warn('[Drop] Failed to load drop info:', e);
    }
  }

  function updateDropStagedBadge() {
    const count = stagedShelfFiles ? stagedShelfFiles.length : 0;
    if (dropStagedFeedback && dropStagedCountPill) {
      if (count > 0) {
        dropStagedFeedback.classList.remove('hidden');
        const span = dropStagedCountPill.querySelector('span');
        const label = `${count} file${count > 1 ? 's' : ''} ready on desk for phone`;
        if (span) {
          span.textContent = label;
        } else {
          dropStagedCountPill.textContent = label;
        }
      } else {
        dropStagedFeedback.classList.add('hidden');
      }
    }
  }

  function showPairingSheet() {
    if (dropDashedContainer) dropDashedContainer.classList.add('hidden');
    if (dropPairingSheet) dropPairingSheet.classList.remove('hidden');
    if (btnDropNavQr) btnDropNavQr.classList.add('active');
    if (btnDropNavBeam) btnDropNavBeam.classList.remove('active');
    loadDropServerInfo();
  }

  function hidePairingSheet() {
    if (dropPairingSheet) dropPairingSheet.classList.add('hidden');
    if (dropDashedContainer) dropDashedContainer.classList.remove('hidden');
    if (btnDropNavBeam) btnDropNavBeam.classList.add('active');
    if (btnDropNavQr) btnDropNavQr.classList.remove('active');
  }

  if (btnDropNavBeam) {
    btnDropNavBeam.addEventListener('click', () => {
      playHapticPop();
      hidePairingSheet();
    });
  }

  if (btnDropNavQr) {
    btnDropNavQr.addEventListener('click', () => {
      playHapticPop();
      showPairingSheet();
    });
  }

  if (btnDropReceivePhone) {
    btnDropReceivePhone.addEventListener('click', () => {
      playHapticPop();
      showPairingSheet();
    });
  }

  if (btnCloseDropSheet) {
    btnCloseDropSheet.addEventListener('click', () => {
      playHapticPop();
      hidePairingSheet();
    });
  }

  if (btnCopyDropUrl) {
    btnCopyDropUrl.addEventListener('click', async () => {
      playHapticPop();
      if (cachedDropInfo && cachedDropInfo.url) {
        try {
          await navigator.clipboard.writeText(cachedDropInfo.url);
          triggerNotchToast('copied', 2000, 'Drop Wi-Fi Link Copied');
        } catch {
          triggerNotchToast('copied', 1800, 'Copied');
        }
      }
    });
  }

  const triggerChooseFilesForDrop = async () => {
    playHapticPop();
    if (window.notch?.pickShelfFiles) {
      const files = await window.notch.pickShelfFiles();
      if (files) {
        renderShelf(files);
        updateDropStagedBadge();
        triggerNotchToast('copied', 2000, `Staged ${files.length} file${files.length > 1 ? 's' : ''} for phone`);
      }
    } else if (shelfFileInput) {
      shelfFileInput.click();
    }
  };

  if (btnDropCircleUpload) btnDropCircleUpload.addEventListener('click', triggerChooseFilesForDrop);
  if (btnDropChooseFiles) btnDropChooseFiles.addEventListener('click', triggerChooseFilesForDrop);
  if (btnDropBrowse) btnDropBrowse.addEventListener('click', triggerChooseFilesForDrop);

  if (dropStagedCountPill) {
    dropStagedCountPill.addEventListener('click', () => {
      playHapticPop();
      if (typeof switchTab === 'function') {
        switchTab('tab-shelf');
      }
    });
  }

  if (dropDashedContainer) {
    dropDashedContainer.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropDashedContainer.classList.add('drag-over');
    });
    dropDashedContainer.addEventListener('dragleave', (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropDashedContainer.classList.remove('drag-over');
    });
    dropDashedContainer.addEventListener('drop', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropDashedContainer.classList.remove('drag-over');

      playHapticPop();
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length === 0) return;

      const paths = files.map(f => {
        return window.notch?.getPathForFile ? window.notch.getPathForFile(f) : f.path;
      }).filter(Boolean);

      if (paths.length > 0 && window.notch?.addShelfFiles) {
        const updated = await window.notch.addShelfFiles(paths);
        if (updated) {
          renderShelf(updated);
          updateDropStagedBadge();
        }
        triggerNotchToast('copied', 2000, `Staged ${paths.length} file${paths.length > 1 ? 's' : ''} for phone!`);
      }
    });
  }

  if (window.notch?.onDropReceived) {
    window.notch.onDropReceived(receivedFiles => {
      playHapticPop();
      if (dropDashedContainer) {
        dropDashedContainer.classList.add('drag-over');
        setTimeout(() => dropDashedContainer.classList.remove('drag-over'), 1400);
      }
      const count = Array.isArray(receivedFiles) ? receivedFiles.length : 1;
      const firstName = (Array.isArray(receivedFiles) && receivedFiles[0]?.name) || 'file';
      triggerNotchToast('copied', 3500, `📲 Received ${firstName} from phone!`);
      if (window.notch?.getShelfFiles) {
        window.notch.getShelfFiles().then(files => {
          if (files) {
            renderShelf(files);
            updateDropStagedBadge();
          }
        });
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 11. Screen Time Tracking (Image 4 Exact Layout)
  // ---------------------------------------------------------------------------
  const btnRefreshScreenTime = document.getElementById('btnRefreshScreenTime');
  const stTodayBigTime = document.getElementById('stTodayBigTime');
  if (btnRefreshScreenTime) {
    btnRefreshScreenTime.addEventListener('click', () => {
      playHapticPop();
      btnRefreshScreenTime.style.transform = 'rotate(180deg)';
      setTimeout(() => { btnRefreshScreenTime.style.transform = ''; }, 300);
      updateScreenTime();
    });
  }

  // ---------------------------------------------------------------------------
  // 10. Vayli Notes & Checklists & Everyday Quick Links
  // ---------------------------------------------------------------------------
  async function loadNotes() {
    const data = await window.notch.getNotes();
    if (data) {
      if (typeof syncNoteUI === 'function') {
        await syncNoteUI(data.noteContent || '');
      } else {
        if (typeof quickNoteTextarea !== 'undefined' && quickNoteTextarea) {
          quickNoteTextarea.value = data.noteContent || '';
        }
        if (notesLeadText) {
          const firstLine = (data.noteContent || '').trim().split('\n')[0];
          notesLeadText.textContent = firstLine || 'Click to write a note';
          notesLeadText.title = data.noteContent || 'A sticky note. Click it to write.';
        }
      }
      renderChecklist(data.checklist || []);
    }
  }

  function renderChecklist(items) {
    if (!items || items.length === 0) {
      checklistItemsContainer.innerHTML = '<div class="empty-state" style="padding:10px;">No checklist items yet. Add one above.</div>';
      return;
    }

    checklistItemsContainer.innerHTML = items.map(it => `
      <div class="chk-item ${it.done ? 'done' : ''}" data-id="${it.id}">
        <input type="checkbox" class="chk-box" ${it.done ? 'checked' : ''} data-id="${it.id}">
        <span class="chk-text">${escapeHtml(it.text)}</span>
        <button class="chk-del" data-id="${it.id}" title="Delete" aria-label="Delete item">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    `).join('');

    checklistItemsContainer.querySelectorAll('.chk-box').forEach(cb => {
      cb.addEventListener('change', async () => {
        playHapticPop();
        const updated = await window.notch.toggleChecklistItem(cb.dataset.id);
        renderChecklist(updated);
      });
    });

    checklistItemsContainer.querySelectorAll('.chk-del').forEach(btn => {
      btn.addEventListener('click', async () => {
        playHapticPop();
        const updated = await window.notch.deleteChecklistItem(btn.dataset.id);
        renderChecklist(updated);
      });
    });
  }

  if (quickNoteTextarea) {
    quickNoteTextarea.addEventListener('input', () => {
      if (notesSaveStatus) notesSaveStatus.textContent = 'Saving...';
      setVayliPetPose('study', 8000);
      clearTimeout(noteDebounceTimer);
      noteDebounceTimer = setTimeout(async () => {
        await window.notch?.saveNoteContent(quickNoteTextarea.value);
        if (notesSaveStatus) notesSaveStatus.textContent = 'Autosaved';
      }, 600);
    });
  }

  if (btnAddChk && newChkInput) {
    btnAddChk.addEventListener('click', async () => {
      const text = newChkInput.value.trim();
      if (text) {
        playHapticPop();
        newChkInput.value = '';
        const updated = await window.notch?.addChecklistItem(text);
        renderChecklist(updated);
      }
    });

    newChkInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') btnAddChk.click();
    });
  }

  // =============================================================================
  // QUICK SITES & APPS ENGINE (Reference: media_1794226500681_b81cb034.png)
  // =============================================================================
  function getQuickLinkBrandInfo(rawUrl, rawTitle) {
    let hostname = '';
    try {
      const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : 'https://' + rawUrl);
      hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      hostname = String(rawUrl || '').toLowerCase();
    }

    // 1. YouTube Music (Dark Wine Red)
    if (hostname.includes('music.youtube')) {
      return {
        brandClass: 'brand-ytmusic',
        defaultTitle: 'YT Music',
        displayUrl: 'music.you...',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#ef4444"/>
            <circle cx="12" cy="12" r="7" stroke="#ffffff" stroke-width="1.5" fill="none"/>
            <polygon points="10,8.5 16,12 10,15.5" fill="#ffffff"/>
          </svg>
        `
      };
    }

    // 2. YouTube (Dark Red)
    if (hostname.includes('youtube.com') || hostname === 'youtu.be') {
      return {
        brandClass: 'brand-youtube',
        defaultTitle: 'YouTube',
        displayUrl: 'youtube.c...',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <rect width="22" height="16" x="1" y="4" rx="4.5" fill="#ff0000"/>
            <polygon points="10,8.5 16,12 10,15.5" fill="#ffffff"/>
          </svg>
        `
      };
    }

    // 3. Spotify (Dark Emerald)
    if (hostname.includes('spotify.com')) {
      return {
        brandClass: 'brand-spotify',
        defaultTitle: 'Spotify',
        displayUrl: 'open.spoti...',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#1ed760"/>
            <path d="M6.5 9.5c3.5-1 7.5-.8 11 .8" stroke="#000000" stroke-width="2" stroke-linecap="round"/>
            <path d="M7.5 12.3c3-.8 6.2-.6 9.2.7" stroke="#000000" stroke-width="1.8" stroke-linecap="round"/>
            <path d="M8.5 15c2.3-.6 4.8-.5 7.1.5" stroke="#000000" stroke-width="1.6" stroke-linecap="round"/>
          </svg>
        `
      };
    }

    // 4. Discord (Dark Blurple)
    if (hostname.includes('discord')) {
      return {
        brandClass: 'brand-discord',
        defaultTitle: 'Discord',
        displayUrl: 'discord.com',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#5865f2"/>
            <path d="M8.5 10c-.8 0-1.5.7-1.5 1.5s.7 1.5 1.5 1.5 1.5-.7 1.5-1.5-.7-1.5-1.5-1.5zm7 0c-.8 0-1.5.7-1.5 1.5s.7 1.5 1.5 1.5 1.5-.7 1.5-1.5-.7-1.5-1.5-1.5z" fill="#ffffff"/>
            <path d="M17.5 7.5s-1.2-.7-2.6-.9c-.1.3-.3.8-.4 1.1-1.3-.2-2.7-.2-4 0-.1-.3-.3-.8-.4-1.1-1.4.2-2.6.9-2.6.9-1.8 2.7-2.3 5.4-2.1 8 1.2.9 2.4 1.5 3.6 1.8.3-.4.6-.9.8-1.4-.4-.2-.8-.4-1.2-.7.1-.1.2-.2.3-.3 2.4 1.1 4.9 1.1 7.3 0 .1.1.2.2.3.3-.4.3-.8.5-1.2.7.2.5.5 1 .8 1.4 1.2-.3 2.4-.9 3.6-1.8.3-3-.5-5.7-2.1-8z" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `
      };
    }

    // 5. Netflix (Dark Crimson)
    if (hostname.includes('netflix')) {
      return {
        brandClass: 'brand-netflix',
        defaultTitle: 'Netflix',
        displayUrl: 'netflix.com',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <rect width="22" height="22" x="1" y="1" rx="5" fill="#000000"/>
            <path d="M7 5v14l4-8 4 8V5" stroke="#e50914" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `
      };
    }

    // 6. Reddit (Dark Orange)
    if (hostname.includes('reddit')) {
      return {
        brandClass: 'brand-reddit',
        defaultTitle: 'Reddit',
        displayUrl: 'reddit.com',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#ff4500"/>
            <circle cx="9" cy="12" r="1.5" fill="#ffffff"/>
            <circle cx="15" cy="12" r="1.5" fill="#ffffff"/>
            <path d="M9.5 15.5c1.5 1 3.5 1 5 0" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
        `
      };
    }

    // 7. GitHub (Dark Slate)
    if (hostname.includes('github')) {
      return {
        brandClass: 'brand-github',
        defaultTitle: 'GitHub',
        displayUrl: 'github.com',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#18181b"/>
            <path d="M12 4a8 8 0 0 0-2.5 15.6c.4.1.5-.2.5-.4v-1.4c-2.2.5-2.7-1.1-2.7-1.1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.2 1.9.9 2.3.7.1-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.2 0-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.8 7.8 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.5 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.2 0 3.1-1.9 3.8-3.7 4 .3.3.6.8.6 1.6v2.4c0 .2.2.5.5.4A8 8 0 0 0 12 4z" fill="#ffffff"/>
          </svg>
        `
      };
    }

    // 8. ChatGPT / OpenAI (Dark Teal)
    if (hostname.includes('chatgpt') || hostname.includes('openai')) {
      return {
        brandClass: 'brand-chatgpt',
        defaultTitle: 'ChatGPT',
        displayUrl: 'chatgpt.com',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#10a37f"/>
            <circle cx="12" cy="12" r="4.5" stroke="#ffffff" stroke-width="1.8" fill="none"/>
            <path d="M12 4v4m0 8v4m-8-8h4m8 0h4" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        `
      };
    }

    // 9. Claude / Anthropic
    if (hostname.includes('claude.ai') || hostname.includes('anthropic')) {
      return {
        brandClass: 'brand-claude',
        defaultTitle: 'Claude',
        displayUrl: 'claude.ai',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#d97706"/>
            <path d="M12 7l1.5 3.5L17 12l-3.5 1.5L12 17l-1.5-3.5L7 12l3.5-1.5L12 7z" fill="#ffffff"/>
          </svg>
        `
      };
    }

    // 10. StackOverflow
    if (hostname.includes('stackoverflow')) {
      return {
        brandClass: 'brand-stackoverflow',
        defaultTitle: 'Stack Overflow',
        displayUrl: 'stackoverflow.com',
        iconSvg: `
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="11" fill="#f48024"/>
            <path d="M7 16h10v2H7v-2zm.4-3.2l9.7 2 .4-1.9-9.7-2-.4 1.9zm1.7-3.2l9 4.3.9-1.8-9-4.3-.9 1.8zm3.5-3.1l7.1 7.1 1.4-1.4-7.1-7.1-1.4 1.4z" fill="#ffffff"/>
          </svg>
        `
      };
    }

    // Generic Website
    const displayHost = hostname.length > 12 ? hostname.slice(0, 10) + '...' : hostname;
    return {
      brandClass: 'brand-generic',
      defaultTitle: rawTitle || (hostname.split('.')[0].charAt(0).toUpperCase() + hostname.split('.')[0].slice(1)),
      displayUrl: displayHost,
      iconSvg: `
        <img class="quick-site-favicon" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=64" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='block';">
        <svg class="quick-site-fallback-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display:none;">
          <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
        </svg>
      `
    };
  }

  async function loadQuickLinks() {
    if (!window.notch?.getQuickLinks || !pinnedLinksGrid) return;
    const links = await window.notch.getQuickLinks();
    const safeLinks = (Array.isArray(links) && links.length > 0) ? links : [
      { id: 'lnk_ytmusic', title: 'YT Music', url: 'https://music.youtube.com' },
      { id: 'lnk_youtube', title: 'YouTube', url: 'https://youtube.com' },
      { id: 'lnk_spotify', title: 'Spotify', url: 'https://open.spotify.com' }
    ];

    let html = safeLinks.map(l => {
      const brand = getQuickLinkBrandInfo(l.url, l.title);
      const title = l.title || brand.defaultTitle;
      return `
        <div class="quick-site-card ${brand.brandClass}" data-url="${escapeHtml(l.url)}" data-id="${escapeHtml(l.id)}">
          <div class="quick-site-icon-wrap">
            ${brand.iconSvg}
          </div>
          <div class="quick-site-info">
            <span class="quick-site-title">${escapeHtml(title)}</span>
            <span class="quick-site-url">${escapeHtml(brand.displayUrl)}</span>
          </div>
          <button class="quick-site-delete-btn" data-id="${escapeHtml(l.id)}" title="Remove shortcut">&times;</button>
        </div>
      `;
    }).join('');

    // Append "+ Add a site" dashed card matching reference image
    html += `
      <div class="quick-site-add-card" id="btnAddSiteCard" role="button" tabindex="0">
        <span class="add-site-plus">+</span>
        <span class="add-site-text">Add a site</span>
      </div>
    `;

    pinnedLinksGrid.innerHTML = html;

    // Card Left Click: Open External URL
    pinnedLinksGrid.querySelectorAll('.quick-site-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.quick-site-delete-btn')) return;
        playHapticPop();
        window.notch?.openExternalUrl(card.dataset.url);
      });
    });

    // Delete Button Click: Delete Link
    pinnedLinksGrid.querySelectorAll('.quick-site-delete-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        playHapticPop();
        const id = btn.dataset.id;
        if (window.notch?.deleteQuickLink) {
          await window.notch.deleteQuickLink(id);
          loadQuickLinks();
        }
      });
    });

    // Add a site card click: Open modal
    const btnAddSiteCard = document.getElementById('btnAddSiteCard');
    const quickSiteAddModal = document.getElementById('quickSiteAddModal');
    const inputSiteUrl = document.getElementById('inputSiteUrl');
    const inputSiteTitle = document.getElementById('inputSiteTitle');
    const btnCancelAddSite = document.getElementById('btnCancelAddSite');
    const btnConfirmAddSite = document.getElementById('btnConfirmAddSite');

    if (btnAddSiteCard && quickSiteAddModal) {
      btnAddSiteCard.addEventListener('click', (e) => {
        e.stopPropagation();
        playHapticPop();
        quickSiteAddModal.classList.remove('hidden');
        reportInteractiveBounds();
        if (inputSiteUrl) {
          inputSiteUrl.value = '';
          inputSiteUrl.focus();
        }
        if (inputSiteTitle) inputSiteTitle.value = '';
      });
    }

    if (btnCancelAddSite && quickSiteAddModal) {
      btnCancelAddSite.addEventListener('click', (e) => {
        e.stopPropagation();
        playHapticPop();
        quickSiteAddModal.classList.add('hidden');
        reportInteractiveBounds();
      });
    }

    // Modal Presets (1-click autofill)
    if (quickSiteAddModal) {
      quickSiteAddModal.querySelectorAll('.preset-pill').forEach(pill => {
        pill.addEventListener('click', (e) => {
          e.stopPropagation();
          playHapticPop();
          if (inputSiteUrl) inputSiteUrl.value = pill.dataset.url;
          if (inputSiteTitle) inputSiteTitle.value = pill.dataset.title;
        });
      });
    }

    // Confirm Add
    if (btnConfirmAddSite && quickSiteAddModal) {
      btnConfirmAddSite.onclick = async (e) => {
        e.stopPropagation();
        const url = (inputSiteUrl?.value || '').trim();
        const title = (inputSiteTitle?.value || '').trim();
        if (url) {
          playHapticPop();
          if (window.notch?.addQuickLink) {
            await window.notch.addQuickLink(title, url);
            quickSiteAddModal.classList.add('hidden');
            loadQuickLinks();
          }
        }
      };
    }

    if (inputSiteUrl) {
      inputSiteUrl.onkeydown = (e) => {
        if (e.key === 'Enter') btnConfirmAddSite?.click();
        if (e.key === 'Escape') quickSiteAddModal?.classList.add('hidden');
      };
    }
  }

  if (btnExecuteSearch && webSearchQuery && searchEngineSelect) {
    btnExecuteSearch.addEventListener('click', () => {
      const q = webSearchQuery.value.trim();
      if (q) {
        playHapticPop();
        window.notch?.searchWeb(searchEngineSelect.value, q);
      }
    });

    webSearchQuery.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') btnExecuteSearch.click();
    });
  }

  loadNotes();
  loadQuickLinks();

  // ---------------------------------------------------------------------------
  // 11. Vayli Focus Timers & Currency/Unit Converter
  // ---------------------------------------------------------------------------
  function renderTimers(state) {
    if (!state) return;
    if (state.focus) {
      userActivityState.isFocusing = !!state.focus.running;
      applyPetActivityState();
      const formatted = state.focus.formatted || '25:00';
      if (typeof focusDisplay !== 'undefined' && focusDisplay) focusDisplay.textContent = formatted;
      if (typeof pillMiniTimer !== 'undefined' && pillMiniTimer) pillMiniTimer.textContent = formatted;
      if (typeof homeFocusTime !== 'undefined' && homeFocusTime) homeFocusTime.textContent = formatted;

      const elFocusHomeDigits = document.getElementById('focusHomeDigits');
      if (elFocusHomeDigits) elFocusHomeDigits.textContent = formatted;

      const elFocusRingFill = document.getElementById('focusHomeRingFill');
      if (elFocusRingFill && state.focus.totalSeconds) {
        const ringCirc = 138.2;
        const progress = Math.max(0, Math.min(1, state.focus.remainingSeconds / state.focus.totalSeconds));
        elFocusRingFill.style.strokeDashoffset = ringCirc * (1 - progress);
      }

      const elHomePlaySvg = document.getElementById('focusHomePlaySvg');
      if (elHomePlaySvg) {
        elHomePlaySvg.innerHTML = state.focus.running ?
          '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>' :
          '<polygon points="6 4 20 12 6 20 6 4"/>';
      }

      const pillTimerDigits = document.getElementById('pillTimerDigits');
      if (pillTimerDigits) pillTimerDigits.textContent = formatted;

      const pillTimerToggleBtn = document.getElementById('pillTimerToggleBtn');
      if (pillTimerToggleBtn) {
        pillTimerToggleBtn.innerHTML = state.focus.running ?
          '<svg class="pill-timer-btn-icon" width="8" height="9" viewBox="0 0 8 9" fill="currentColor"><rect x="0.6" y="0.5" width="2.4" height="8" rx="1.2" fill="#ffffff"/><rect x="5.0" y="0.5" width="2.4" height="8" rx="1.2" fill="#ffffff"/></svg>' :
          '<svg class="pill-timer-btn-icon" width="8" height="9" viewBox="0 0 8 9" fill="currentColor"><polygon points="1.5 0.5 7.5 4.5 1.5 8.5" fill="#ffffff"/></svg>';
        pillTimerToggleBtn.title = state.focus.running ? 'Pause Timer' : 'Resume Timer';
      }

      // Live Activity: Automatically show Running Timers in closed notch
      const acts = activeSettings?.liveActivities || {};
      if (acts.runningTimers !== false && state.focus.running) {
        if (currentNotchMode !== 'music' && currentNotchMode !== 'volume' && currentNotchMode !== 'copied' && currentNotchMode !== 'screenshot' && currentNotchMode !== 'device' && currentNotchMode !== 'message' && currentNotchMode !== 'notification' && currentNotchMode !== 'download') {
          if (currentNotchMode !== 'timer') setNotchMode('timer');
        }
      } else if (!state.focus.running) {
        if (previousNotchMode === 'timer') previousNotchMode = 'resting';
        if (currentNotchMode === 'timer') {
          setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
        }
      }

      if (btnFocusStart) {
        btnFocusStart.textContent = state.focus.running ? 'Pause' : 'Start Focus';
        btnFocusStart.className = state.focus.running ? 'btn btn-secondary' : 'btn btn-primary';
      }
      if (btnHomeFocusToggle) btnHomeFocusToggle.textContent = state.focus.running ? 'Pause' : 'Start Focus';

      // Update progress fill
      const focusProgressFill = document.getElementById('focusProgressFill');
      if (focusProgressFill) {
        const total = state.focus.duration || ((activeFocusPreset || 25) * 60);
        const rem = state.focus.remaining != null ? state.focus.remaining : total;
        const pct = Math.min(100, Math.max(0, Math.round(((total - rem) / total) * 100)));
        focusProgressFill.style.width = `${pct}%`;
      }

      if (state.finished) {
        playPurrSound();
        addCompletedFocusSession(activeFocusPreset || 25);
        if (acts.timers !== false) {
          triggerNotchToast('message', getEventDurationMs(), { text: '🎯 Focus Session Complete!', color: 'orange' });
          triggerPetReaction('happy', 3000);
          if (activeSettings?.remindersTarget === 'both' && window.notch?.showNotification) {
            window.notch.showNotification({
              title: 'MeNotch Focus Timer',
              body: 'Great job! Your focus session is complete.'
            });
          }
        }
      }
    }

    if (state.stopwatch) {
      const stopwatchDisplay = document.getElementById('stopwatchDisplay');
      if (stopwatchDisplay) {
        stopwatchDisplay.textContent = state.stopwatch.formatted || '00:00.0';
      }
      const btnStopwatchToggle = document.getElementById('btnStopwatchToggle');
      if (btnStopwatchToggle) {
        btnStopwatchToggle.textContent = state.stopwatch.running ? 'Pause' : 'Start';
        btnStopwatchToggle.className = state.stopwatch.running ? 'btn btn-secondary' : 'btn btn-primary';
      }
    }
  }

  // Daily Focus Stats & Streak Tracker
  function loadFocusStats() {
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      let stats = JSON.parse(localStorage.getItem('twocode:focus-stats') || '{}');
      if (!stats.lastDate || stats.lastDate !== todayStr) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        const newStreak = stats.lastDate === yesterday ? (stats.streak || 1) + 1 : 1;
        stats = {
          streak: Math.max(1, newStreak),
          todayMins: stats.lastDate === todayStr ? (stats.todayMins || 0) : 25,
          sessions: stats.lastDate === todayStr ? (stats.sessions || 0) : 1,
          lastDate: todayStr
        };
        localStorage.setItem('twocode:focus-stats', JSON.stringify(stats));
      }
      renderFocusStatsUI(stats);
    } catch {
      renderFocusStatsUI({ streak: 3, todayMins: 50, sessions: 2 });
    }
  }

  function renderFocusStatsUI(stats) {
    const streakEl = document.getElementById('focusStreakCount');
    const totalEl = document.getElementById('focusTodayTotal');
    const sessionsEl = document.getElementById('focusSessionsDone');
    if (streakEl) streakEl.textContent = `${stats.streak || 1} ${(stats.streak || 1) === 1 ? 'Day' : 'Days'}`;
    if (totalEl) totalEl.textContent = `${stats.todayMins || 0}m`;
    if (sessionsEl) sessionsEl.textContent = String(stats.sessions || 0);
  }

  function addCompletedFocusSession(mins) {
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const stats = JSON.parse(localStorage.getItem('twocode:focus-stats') || '{}');
      stats.todayMins = (stats.todayMins || 0) + (mins || 25);
      stats.sessions = (stats.sessions || 0) + 1;
      stats.lastDate = todayStr;
      localStorage.setItem('twocode:focus-stats', JSON.stringify(stats));
      renderFocusStatsUI(stats);
    } catch { }
  }
  loadFocusStats();

  // Focus Ambience Audio Synthesizer (Zero-Latency Web Audio API)
  let activeAmbienceNode = null;
  let activeAmbienceGain = null;

  function startFocusAmbience(type) {
    stopFocusAmbience();
    const focusAmbienceState = document.getElementById('focusAmbienceState');
    if (focusAmbienceState) {
      if (type === 'rain') focusAmbienceState.textContent = 'Rain Playing';
      else if (type === 'brown') focusAmbienceState.textContent = 'Brown Noise';
      else if (type === 'alpha') focusAmbienceState.textContent = '432Hz Alpha';
      else focusAmbienceState.textContent = 'Off';
    }
    if (type === 'none') return;

    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') ctx.resume();

      if (type === 'alpha') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(432, ctx.currentTime);
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        activeAmbienceNode = osc;
        activeAmbienceGain = gain;
        return;
      }

      const bufferSize = 2 * ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);

      if (type === 'brown') {
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + (0.02 * white)) / 1.02;
          lastOut = output[i];
          output[i] *= 3.0;
        }
      } else { // rain
        for (let i = 0; i < bufferSize; i++) {
          output[i] = (Math.random() * 2 - 1) * 0.12;
        }
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(type === 'brown' ? 360 : 1100, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.07, ctx.currentTime);

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      whiteNoise.start(0);

      activeAmbienceNode = whiteNoise;
      activeAmbienceGain = gain;
    } catch { }
  }

  function stopFocusAmbience() {
    if (activeAmbienceNode) {
      try {
        if (typeof activeAmbienceNode.stop === 'function') activeAmbienceNode.stop();
        activeAmbienceNode.disconnect();
      } catch { }
      activeAmbienceNode = null;
    }
    if (activeAmbienceGain) {
      try { activeAmbienceGain.disconnect(); } catch { }
      activeAmbienceGain = null;
    }
  }

  const focusAmbiencePills = document.getElementById('focusAmbiencePills');
  if (focusAmbiencePills) {
    const pills = focusAmbiencePills.querySelectorAll('.ambience-pill');
    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        playHapticPop();
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        startFocusAmbience(pill.dataset.sound || 'none');
      });
    });
  }

  // Specialist Sub-Navigation for Tools & Focus Tab
  const toolsSubnav = document.getElementById('toolsSubnav');
  const toolsGrid = document.getElementById('toolsGrid');

  function updateToolsGridCardCount() {
    if (!toolsGrid) return;
    const activeSub = toolsGrid.dataset.activeSub || 'focus';
    const visibleCards = Array.from(toolsGrid.children).filter(el => {
      return el.classList.contains('apple-card') && el.dataset.subtool === activeSub;
    });
    const count = visibleCards.length;
    toolsGrid.dataset.cardCount = String(count);
    if (count <= 2) {
      toolsGrid.classList.add('no-scroll');
      toolsGrid.classList.remove('has-scroll');
    } else {
      toolsGrid.classList.remove('no-scroll');
      toolsGrid.classList.add('has-scroll');
    }
  }

  if (toolsSubnav && toolsGrid) {
    const subnavBtns = toolsSubnav.querySelectorAll('.subnav-btn');
    subnavBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        playHapticPop();
        subnavBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const sub = btn.dataset.sub || 'focus';
        toolsGrid.dataset.activeSub = sub;
        updateToolsGridCardCount();

        // Synchronize dynamic header subtitle
        if (headerTitle && headerDate) {
          headerTitle.textContent = 'Tools & Focus';
          if (headerDivider) headerDivider.style.display = 'inline';
          headerDate.style.display = 'inline';
          if (sub === 'focus') headerDate.textContent = 'Focus & Guard';
          else if (sub === 'hydration') headerDate.textContent = 'Hydration & Health';
          else if (sub === 'converter') headerDate.textContent = 'Converter';
          else if (sub === 'calendar') headerDate.textContent = 'Agenda & Clocks';
          else if (sub === 'edge') headerDate.textContent = 'Edge Light Glow';
        }

        if (sub === 'calendar') {
          renderCalendar();
          renderWorldClocks();
        }
      });
    });

    updateToolsGridCardCount();
  }

  presetBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      presetBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFocusPreset = parseInt(btn.dataset.mins, 10);
      playHapticPop();
      await window.notch.resetFocus(activeFocusPreset);
      userActivityState.isFocusing = false;
      previousNotchMode = 'resting';
      if (currentNotchMode === 'timer') setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
    });
  });

  if (btnFocusStart) {
    btnFocusStart.addEventListener('click', async () => {
      playHapticPop();
      const s = await window.notch.getTimerState();
      if (s?.focus?.running) {
        await window.notch.pauseFocus();
        userActivityState.isFocusing = false;
        previousNotchMode = 'resting';
        if (currentNotchMode === 'timer') setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
      } else {
        await window.notch.startFocus(activeFocusPreset || 25);
      }
    });
  }

  if (btnHomeFocusToggle) {
    btnHomeFocusToggle.addEventListener('click', async () => {
      playHapticPop();
      const s = await window.notch.getTimerState();
      if (s?.focus?.running) {
        await window.notch.pauseFocus();
        userActivityState.isFocusing = false;
        previousNotchMode = 'resting';
        if (currentNotchMode === 'timer') setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
      } else {
        await window.notch.startFocus(activeFocusPreset || 25);
      }
    });
  }

  if (btnFocusReset) {
    btnFocusReset.addEventListener('click', async () => {
      playHapticPop();
      await window.notch.resetFocus(activeFocusPreset);
      userActivityState.isFocusing = false;
      previousNotchMode = 'resting';
      if (currentNotchMode === 'timer') setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
    });
  }

  if (btnHomeFocusReset) {
    btnHomeFocusReset.addEventListener('click', async () => {
      playHapticPop();
      await window.notch.resetFocus(activeFocusPreset);
      userActivityState.isFocusing = false;
      previousNotchMode = 'resting';
      if (currentNotchMode === 'timer') setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
    });
  }

  const btnStopwatchToggle = document.getElementById('btnStopwatchToggle');
  const btnStopwatchReset = document.getElementById('btnStopwatchReset');

  if (btnStopwatchToggle) {
    btnStopwatchToggle.addEventListener('click', async () => {
      playHapticPop();
      const s = await window.notch?.getTimerState?.();
      if (s?.stopwatch?.running) {
        await window.notch?.pauseStopwatch?.();
      } else {
        await window.notch?.startStopwatch?.();
      }
    });
  }

  if (btnStopwatchReset) {
    btnStopwatchReset.addEventListener('click', async () => {
      playHapticPop();
      await window.notch?.resetStopwatch?.();
      const stopwatchDisplay = document.getElementById('stopwatchDisplay');
      if (stopwatchDisplay) stopwatchDisplay.textContent = '00:00.0';
      if (btnStopwatchToggle) {
        btnStopwatchToggle.textContent = 'Start';
        btnStopwatchToggle.className = 'btn btn-primary';
      }
    });
  }

  window.notch.onTimerTick(renderTimers);
  window.notch.getTimerState().then(renderTimers);

  // Unit & Currency Conversion Logic
  async function performConversion() {
    const amount = parseFloat(convertAmount.value) || 0;
    const from = convFromSelect.value;
    const to = convToSelect.value;
    playHapticPop();

    let res = null;
    if (['USD', 'INR', 'EUR', 'GBP', 'JPY'].includes(from)) {
      res = await window.notch.convertCurrency(amount, from, to);
    } else if (['ft', 'cm'].includes(from)) {
      res = await window.notch.convertLength(amount, from, to);
    } else if (['kg', 'lbs'].includes(from)) {
      res = await window.notch.convertWeight(amount, from, to);
    } else if (['C', 'F'].includes(from)) {
      res = await window.notch.convertTemp(amount, from, to);
    }

    if (res) {
      convertResultText.textContent = res.resultFormatted;
      renderRecentConversions(res.recent);
    }
  }

  function renderRecentConversions(items) {
    if (!items || items.length === 0) return;
    recentConversionsItems.innerHTML = items.slice(0, 6).map(it => `
      <span class="recent-pill">${escapeHtml(it.input)} = ${escapeHtml(it.output)}</span>
    `).join('');
  }

  if (btnDoConvert) btnDoConvert.addEventListener('click', performConversion);
  if (window.notch?.getRecentConversions) {
    window.notch.getRecentConversions().then(renderRecentConversions).catch(() => { });
  }

  // ---------------------------------------------------------------------------
  // 12. Screen Time Tracker (Real System Activity)
  // ---------------------------------------------------------------------------
  function getRealAppIconHtml(name, color = '#38bdf8', iconDataUrl = null) {
    if (iconDataUrl) {
      return `<img src="${iconDataUrl}" class="st-real-app-img" alt="${escapeHtml(name)}" />`;
    }

    const n = String(name || '').toLowerCase();

    // 1. Google Chrome
    if (n.includes('chrome')) {
      return `
        <svg viewBox="0 0 48 48" width="18" height="18">
          <circle cx="24" cy="24" r="20" fill="#EA4335"/>
          <path fill="#4CAF50" d="M24 44c8.4 0 15.6-5.2 18.5-12.7L29.6 19.4c-.9 1.4-2.1 2.6-3.6 3.4L15.3 40.5C17.9 42.7 20.8 44 24 44z"/>
          <path fill="#FFC107" d="M44 24c0-1.8-.2-3.6-.7-5.3L27.4 18.7c-1.7 0-3.3.6-4.6 1.6l10.7 18.5C39.6 35.8 44 30.4 44 24z"/>
          <path fill="#EA4335" d="M24 4C14.7 4 6.9 10.3 4.6 18.8l12.8 7.4c.5-1.6 1.6-3 3-3.8L31.1 5C28.8 4.3 26.5 4 24 4z"/>
          <circle cx="24" cy="24" r="9.5" fill="#FFFFFF"/>
          <circle cx="24" cy="24" r="7.5" fill="#1976D2"/>
        </svg>
      `;
    }

    // 2. MeNotch Companion / Desktop
    if (n.includes('notch') || n.includes('menotch')) {
      return `<img src="../assets/brand/mark-128.png" alt="MeNotch" class="st-real-app-img" />`;
    }

    // 3. Antigravity IDE (Official Antigravity Arch)
    if (n.includes('antigravity')) {
      return `
        <svg viewBox="0 0 113 113" width="18" height="18">
          <defs>
            <linearGradient id="agGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8"/>
              <stop offset="50%" stop-color="#818cf8"/>
              <stop offset="100%" stop-color="#c084fc"/>
            </linearGradient>
          </defs>
          <path fill="url(#agGrad)" d="M89.6992 93.695C94.3659 97.195 101.366 94.8617 94.9492 88.445C75.6992 69.7783 79.7825 18.445 55.8659 18.445C31.9492 18.445 36.0325 69.7783 16.7825 88.445C9.78251 95.445 17.3658 97.195 22.0325 93.695C40.1159 81.445 38.9492 59.8617 55.8659 59.8617C72.7825 59.8617 71.6159 81.445 89.6992 93.695Z"/>
        </svg>
      `;
    }

    // 4. Riot Games & Riot Client (Official Red Fist Punch)
    if (n.includes('riot')) {
      return `
        <svg viewBox="0 0 32 32" width="18" height="18">
          <rect width="32" height="32" rx="6" fill="#eb0029"/>
          <path fill="#ffffff" d="M7 19.5l1.6-7.5 11.2-3.4 2 1.6-2.8 2.7 3.1 1.1-1.3 2.3 2 .7-1.3 2.4h-2.2l-1.3 2-4.7-1.1-1.6 1.6L7 19.5zm8.2 4.1l-5.4-1.6.8-2.7 5.1 1.6-.5 2.7z"/>
        </svg>
      `;
    }

    // 5. ZCode (High-tech IDE)
    if (n === 'zcode' || n.includes('zcode')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <rect width="24" height="24" rx="5" fill="#090d16" stroke="#06b6d4" stroke-width="1.2"/>
          <path d="M6.5 7.5h11l-7.5 9h7.5" fill="none" stroke="#06b6d4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
    }

    // 6. Spotify
    if (n.includes('spotify')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <circle cx="12" cy="12" r="11" fill="#1ed760"/>
          <path d="M6.8 9.2c3.5-.9 7.6-.6 10.5 1" stroke="#000" stroke-width="2.2" stroke-linecap="round" fill="none"/>
          <path d="M7.6 12c2.8-.7 6.1-.5 8.5.8" stroke="#000" stroke-width="1.8" stroke-linecap="round" fill="none"/>
          <path d="M8.3 14.8c2.2-.6 4.8-.4 6.8.6" stroke="#000" stroke-width="1.5" stroke-linecap="round" fill="none"/>
        </svg>
      `;
    }

    // 7. Snipping Tool
    if (n.includes('snip')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#0284c7"/>
          <circle cx="8" cy="8" r="2.2" stroke="#fff" stroke-width="1.6"/>
          <circle cx="16" cy="8" r="2.2" stroke="#fff" stroke-width="1.6"/>
          <path d="M9.8 9.8 L16 16.5 M14.2 9.8 L8 16.5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
      `;
    }

    // 8. File Explorer (Fluent Windows 11)
    if (n.includes('explorer')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <path d="M3 6.5C3 5.67 3.67 5 4.5 5H9.5l2 2h7.5c.83 0 1.5.67 1.5 1.5V9H3V6.5z" fill="#0284c7"/>
          <rect x="2" y="8.5" width="20" height="11.5" rx="2.5" fill="#f59e0b"/>
          <path d="M4 11.5h16v1.2H4V11.5z" fill="#ffffff" fill-opacity="0.35"/>
        </svg>
      `;
    }

    // 9. Visual Studio Code
    if (n.includes('code') || n.includes('vscode')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
          <path d="M17.5 2 L7.5 9.5 L3.5 6.5 L2 7.5 L5 12 L2 16.5 L3.5 17.5 L7.5 14.5 L17.5 22 L22 20 V4 Z" fill="#007acc"/>
          <path d="M17.5 6.5 L10 12 L17.5 17.5 Z" fill="#fff" fill-opacity="0.35"/>
        </svg>
      `;
    }

    // 10. Windows Terminal
    if (n.includes('terminal') || n === 'wt') {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <rect x="2" y="3" width="20" height="18" rx="4" fill="#1e1e1e" stroke="#334155" stroke-width="1"/>
          <path d="M6 7l4 4-4 4" stroke="#4ade80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
          <line x1="12" y1="15" x2="18" y2="15" stroke="#4ade80" stroke-width="2" stroke-linecap="round"/>
        </svg>
      `;
    }

    // 11. PowerShell
    if (n.includes('powershell') || n.includes('pwsh')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <rect x="2" y="3" width="20" height="18" rx="4" fill="#012456" stroke="#1e40af" stroke-width="1"/>
          <path d="M6 8l5 4-5 4" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
          <line x1="13" y1="16" x2="18" y2="16" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        </svg>
      `;
    }

    // 12. Command Prompt
    if (n.includes('prompt') || n === 'cmd') {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <rect x="2" y="3" width="20" height="18" rx="4" fill="#0c0c0c" stroke="#475569" stroke-width="1"/>
          <text x="4.5" y="15" fill="#f1f5f9" font-family="monospace" font-size="9.5" font-weight="700">C:\\&gt;</text>
        </svg>
      `;
    }

    // 13. Microsoft Edge
    if (n.includes('edge')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <circle cx="12" cy="12" r="10" fill="#0078d4"/>
          <path d="M12 4a8 8 0 0 1 8 8c0 4.4-3.6 8-8 8-4.4 0-8-3.6-8-8a8 8 0 0 1 4-6.9" fill="none" stroke="#22d3ee" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="12" cy="12" r="3.5" fill="#34d399"/>
        </svg>
      `;
    }

    // 14. Mozilla Firefox
    if (n.includes('firefox')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <circle cx="12" cy="12" r="10" fill="#f97316"/>
          <circle cx="13" cy="12" r="6" fill="#6366f1"/>
          <path d="M7 6c2-2 6-2 9 0 3 2 4 6 2 9-2 3-6 4-9 2" fill="none" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
      `;
    }

    // 15. Discord
    if (n.includes('discord')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <rect width="24" height="24" rx="6" fill="#5865f2"/>
          <path d="M17.5 7.5A13 13 0 0 0 14 6.3c-.2.4-.4.8-.5 1.2a12 12 0 0 0-3.6 0c-.1-.4-.3-.8-.5-1.2A13 13 0 0 0 5.9 7.5C4 11 3.5 14.5 3.8 18a13 13 0 0 0 4 2c.3-.4.6-.9.9-1.4-.5-.2-.9-.4-1.3-.7.1-.1.2-.1.3-.2a9.3 9.3 0 0 0 8 0c.1.1.2.1.3.2-.4.3-.8.5-1.3.7.3.5.6 1 .9 1.4a13 13 0 0 0 4-2c.4-4-.7-7.5-2.2-10.4zM9 14.5c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5zm6 0c-.8 0-1.5-.7-1.5-1.5s.7-1.5 1.5-1.5 1.5.7 1.5 1.5-.7 1.5-1.5 1.5z" fill="#fff"/>
        </svg>
      `;
    }

    // 16. Slack
    if (n.includes('slack')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <rect width="24" height="24" rx="5" fill="#4a154b"/>
          <path d="M7 11a2 2 0 1 1-2-2h2v2zm1 0a2 2 0 1 1 2-2v5a2 2 0 1 1-2-2v-1z" fill="#36c5f0"/>
          <path d="M13 7a2 2 0 1 1-2-2v2h2zm0 1a2 2 0 1 1 2 2h-5a2 2 0 1 1 2-2h1z" fill="#2eb67d"/>
          <path d="M17 13a2 2 0 1 1 2 2h-2v-2zm-1 0a2 2 0 1 1-2 2v-5a2 2 0 1 1 2 2v1z" fill="#ecb22e"/>
          <path d="M11 17a2 2 0 1 1 2 2v-2h-2zm0-1a2 2 0 1 1-2-2h5a2 2 0 1 1-2 2h-1z" fill="#e01e5a"/>
        </svg>
      `;
    }

    // 17. WhatsApp
    if (n.includes('whatsapp')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <circle cx="12" cy="12" r="11" fill="#25d366"/>
          <path d="M16.5 14.2c-.2-.1-1.2-.6-1.4-.7-.2-.1-.4-.1-.5.1-.2.2-.6.7-.7.8-.1.1-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.4.1-.5.1-.1.2-.3.3-.4.1-.1.1-.2.2-.3 0-.1 0-.3 0-.4 0-.1-.5-1.2-.7-1.6-.2-.4-.4-.3-.5-.3h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9 0 1.1.8 2.2.9 2.3.1.2 1.6 2.5 3.9 3.5.5.2 1 .4 1.3.5.6.2 1.1.2 1.5.1.5-.1 1.3-.5 1.5-1.1.2-.5.2-1 .1-1.1z" fill="#fff"/>
        </svg>
      `;
    }

    // 18. Task Manager
    if (n.includes('taskmgr') || n.includes('task manager')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
          <rect x="2" y="3" width="20" height="18" rx="4" fill="#1e293b" stroke="#475569" stroke-width="1.2"/>
          <path d="M4 13h3l2-5 3 10 2.5-7 2.5 3h3" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
    }

    // 19. Notepad
    if (n.includes('notepad')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
          <rect x="4" y="3" width="16" height="18" rx="2" fill="#0284c7"/>
          <rect x="6" y="5" width="12" height="14" rx="1" fill="#ffffff"/>
          <line x1="8" y1="8" x2="14" y2="8" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round"/>
          <line x1="8" y1="11" x2="16" y2="11" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round"/>
          <line x1="8" y1="14" x2="13" y2="14" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      `;
    }

    // 20. Claude Code / AI Coding
    if (n.includes('claude') || n.includes('codex') || n.includes('aider') || n.includes('ai coding')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="#d97706"/>
          <path d="M12 5v14M5 12h14M7 7l10 10M17 7L7 17" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        </svg>
      `;
    }

    // 21. Omnirush AI
    if (n.includes('omnirush')) {
      return `
        <svg viewBox="0 0 24 24" width="18" height="18">
          <rect width="24" height="24" rx="5" fill="#0891b2"/>
          <polygon points="12,4 19,8 19,16 12,20 5,16 5,8" stroke="#fff" stroke-width="1.8" fill="rgba(255,255,255,0.2)"/>
        </svg>
      `;
    }

    // Clean initial fallback
    const initial = (name || 'A').trim().charAt(0).toUpperCase();
    return `
      <div style="background:${color}22; color:${color}; width:100%; height:100%; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:11px; border-radius:4px;">
        ${escapeHtml(initial)}
      </div>
    `;
  }

  async function updateScreenTime() {
    if (!window.notch?.getScreenTime) return;
    if (!isExpanded) return;
    if (currentActiveTabId && currentActiveTabId !== 'tab-home' && currentActiveTabId !== 'tab-screentime') return;
    try {
      const stats = await window.notch.getScreenTime();
      if (!stats) return;

      const totalMins = Number(stats.todayMinutes ?? stats.totalMinutes ?? 0);
      const formattedTotal = stats.timeFormatted || (totalMins >= 60 ? `${Math.floor(totalMins / 60)}h ${totalMins % 60}m` : `${totalMins}m`);

      // 1. Update Card 1 (Home Dashboard SCREEN TIME)
      const screentimeVal = document.getElementById('screentimeVal');
      const screentimeAppName = document.getElementById('screentimeAppName');
      const screentimeBars = document.getElementById('screentimeBars');

      if (screentimeVal) {
        screentimeVal.textContent = formattedTotal;
      }

      if (screentimeAppName) {
        const top = stats.topApp || (stats.apps && stats.apps[0]);
        if (top && (top.minutes > 0 || top.seconds > 0)) {
          const topDur = top.formatted || (top.minutes >= 60 ? `${Math.floor(top.minutes / 60)}h ${top.minutes % 60}m` : `${top.minutes}m`);
          screentimeAppName.textContent = `${top.name} · ${topDur}`;
          const screentimeAppIcon = document.querySelector('.screentime-app-icon');
          if (screentimeAppIcon) {
            screentimeAppIcon.innerHTML = getRealAppIconHtml(top.name, top.color, top.icon);
          }
        } else {
          screentimeAppName.textContent = 'Active windows appear here';
        }
      }

      if (screentimeBars && stats.weekDays && stats.weekDays.length === 7) {
        screentimeBars.innerHTML = stats.weekDays.map(d => `
          <div class="bar-pill ${d.isToday ? 'active' : ''}" style="height: ${d.isToday ? '18px' : (d.minutes > 0 ? Math.max(4, Math.round((d.heightPercent || 0) * 0.18)) : 0)}px;" title="${d.day}: ${d.minutes}m"></div>
        `).join('');
      }

      // 2. Update Home Telemetry Tile
      const screenTimeTotal = document.getElementById('screenTimeTotal');
      const screenTimeBar = document.getElementById('screenTimeBar');
      const screenTimeAppsRow = document.getElementById('screenTimeAppsRow');

      if (screenTimeTotal) screenTimeTotal.textContent = `${formattedTotal} / 6h`;
      if (screenTimeBar) screenTimeBar.style.width = `${stats.budgetPercent || 0}%`;
      if (screenTimeAppsRow && stats.apps) {
        screenTimeAppsRow.innerHTML = stats.apps.slice(0, 4).map(a => `
          <span class="app-chip" style="border-left: 2px solid ${a.color}">${escapeHtml(a.name)}: ${a.formatted || a.minutes + 'm'}</span>
        `).join('');
      }

      // 3. Update Tab 7 (Full Screen Time Dashboard)
      const stTodayBigTime = document.getElementById('stTodayBigTime');
      const stAppsUsedCount = document.getElementById('stAppsUsedCount');
      const stAppList = document.getElementById('stAppList');
      const stRingCircle = document.getElementById('stRingCircle');
      const stRingLimitText = document.getElementById('stRingLimitText');
      const stWeekBarsRow = document.getElementById('stWeekBarsRow');
      const stWeekAvgText = document.getElementById('stWeekAvgText');
      const stWeekTodayText = document.getElementById('stWeekTodayText');

      if (stTodayBigTime) stTodayBigTime.textContent = formattedTotal;
      if (stAppsUsedCount) stAppsUsedCount.textContent = `${(stats.apps && stats.apps.length) || 0} Apps used`;

      if (stRingCircle) {
        const ringOffset = Math.max(0, 88 - (88 * Math.min(100, stats.budgetPercent || 0) / 100));
        stRingCircle.setAttribute('stroke-dashoffset', ringOffset.toFixed(1));
      }

      if (stRingLimitText) {
        const leftMins = Math.max(0, (stats.dailyBudgetMinutes || 360) - totalMins);
        const leftH = Math.floor(leftMins / 60);
        const leftM = leftMins % 60;
        const budgetH = Math.floor((stats.dailyBudgetMinutes || 360) / 60);
        stRingLimitText.innerHTML = `${leftH}h ${leftM}m left of ${budgetH}h limit <span class="st-edit-pen">✎</span>`;
      }

      if (stWeekBarsRow && Array.isArray(stats.weekDays)) {
        stWeekBarsRow.innerHTML = stats.weekDays.map(d => `
          <div class="st-day-col ${d.isToday ? 'active' : ''}">
            <div class="st-vbar ${d.isToday ? 'active' : ''}" style="height: ${d.minutes > 0 ? Math.max(8, Math.min(100, d.heightPercent || 0)) : 0}%;"></div>
            <span class="st-day-lbl ${d.isToday ? 'active' : ''}">${d.day}</span>
          </div>
        `).join('');
      }

      if (stWeekAvgText && Array.isArray(stats.weekDays)) {
        const avg = Math.round(stats.weekDays.reduce((acc, d) => acc + (d.minutes || 0), 0) / stats.weekDays.length);
        const avgH = Math.floor(avg / 60);
        const avgM = avg % 60;
        stWeekAvgText.textContent = `avg ${avgH > 0 ? avgH + 'h ' : ''}${avgM}m`;
      }
      if (stWeekTodayText) {
        stWeekTodayText.textContent = formattedTotal;
      }

      if (stAppList && stats.apps) {
        if (stats.apps.length === 0) {
          stAppList.innerHTML = '<div style="padding: 24px 12px; font-size: 12px; color: #8e8e93; text-align: center;">No application activity recorded yet today. Active apps will appear here automatically.</div>';
        } else {
          stAppList.innerHTML = stats.apps.map(app => {
            const dur = app.formatted || (app.minutes >= 60 ? `${Math.floor(app.minutes / 60)}h ${app.minutes % 60}m` : `${app.minutes}m`);
            const pct = app.percentOfTotal || (totalMins > 0 ? Math.round((app.minutes / totalMins) * 100) : 0);
            return `
              <div class="st-app-row">
                <div class="st-app-icon">${getRealAppIconHtml(app.name, app.color, app.icon)}</div>
                <div class="st-app-meta">
                  <div class="st-app-title-line">
                    <span class="st-app-name">${escapeHtml(app.name)}</span>
                    <div class="st-app-stats">
                      <span class="st-app-dur">${dur}</span>
                      <span class="st-app-pct">${pct}%</span>
                    </div>
                  </div>
                  <div class="st-app-bar-track">
                    <div class="st-app-bar-fill" style="width: ${pct}%; background: ${app.color};"></div>
                  </div>
                </div>
              </div>
            `;
          }).join('');
        }
      }
    } catch (e) { }
  }
  updateScreenTime();
  setInterval(updateScreenTime, 15000);

  // ---------------------------------------------------------------------------
  // 13. System Hardware Telemetry
  // ---------------------------------------------------------------------------
  const tcMonitorGrid = document.getElementById('tcMonitorGrid');
  const hardwareTelemetryGrid = document.getElementById('hardwareTelemetryGrid');

  function loadSpecialistMetrics() {
    if (window.notch?.getSystemMetrics) {
      window.notch.getSystemMetrics().then(updateHardwareTelemetryUI);
    }
  }

  function updateHardwareTelemetryUI(metrics) {
    if (!metrics) return;

    // CPU Card Elements
    const hwCpuModelTitle = document.getElementById('hwCpuModelTitle');
    const hwCpuCoresLabel = document.getElementById('hwCpuCoresLabel');
    const hwCpuPct = document.getElementById('hwCpuPct');
    const hwCpuSpeed = document.getElementById('hwCpuSpeed');
    const hwCpuCanvas = document.getElementById('hwCpuCanvas');

    if (hwCpuModelTitle && metrics.cpu?.model) hwCpuModelTitle.textContent = metrics.cpu.model;
    if (hwCpuCoresLabel && metrics.cpu?.cores) hwCpuCoresLabel.textContent = `${metrics.cpu.cores} Cores`;
    const cpuP = Math.round(metrics.cpuPercent ?? metrics.cpu?.percent ?? 0);
    if (hwCpuPct) hwCpuPct.textContent = `${cpuP}%`;
    if (hwCpuSpeed && metrics.cpu?.speedMHz) hwCpuSpeed.textContent = `${metrics.cpu.speedMHz} MHz`;
    if (hwCpuCanvas && metrics.cpu?.history) {
      drawSparkline(hwCpuCanvas, metrics.cpu.history, '#38bdf8', 'rgba(56, 189, 248, 0.15)');
    }

    // Memory (RAM) Card Elements
    const hwMemTotalLabel = document.getElementById('hwMemTotalLabel');
    const hwMemPct = document.getElementById('hwMemPct');
    const hwMemUsed = document.getElementById('hwMemUsed');
    const hwMemCanvas = document.getElementById('hwMemCanvas');

    const memP = Math.round(metrics.memPercent ?? metrics.memory?.percent ?? 0);
    if (hwMemTotalLabel && metrics.memory?.totalGB) hwMemTotalLabel.textContent = `${metrics.memory.totalGB} GB Total`;
    if (hwMemPct) hwMemPct.textContent = `${memP}%`;
    if (hwMemUsed && metrics.memory?.usedGB) {
      hwMemUsed.textContent = `${metrics.memory.usedGB} / ${metrics.memory.totalGB} GB`;
    }
    if (hwMemCanvas && metrics.memory?.history) {
      drawSparkline(hwMemCanvas, metrics.memory.history, '#34d399', 'rgba(52, 211, 153, 0.15)');
    }

    // Storage (Drive C:) Card Elements
    const hwDiskTotalLabel = document.getElementById('hwDiskTotalLabel');
    const hwDiskPct = document.getElementById('hwDiskPct');
    const hwDiskFree = document.getElementById('hwDiskFree');
    const hwDiskUsedSub = document.getElementById('hwDiskUsedSub');
    const hwDiskBar = document.getElementById('hwDiskBar');

    const diskP = Math.round(metrics.diskPercent ?? metrics.disk?.percent ?? 0);
    if (hwDiskTotalLabel && metrics.disk?.totalGB) hwDiskTotalLabel.textContent = `${metrics.disk.totalGB} GB Total`;
    if (hwDiskPct) hwDiskPct.textContent = `${diskP}%`;
    if (hwDiskFree && metrics.disk?.freeGB) hwDiskFree.textContent = `${metrics.disk.freeGB} GB Free`;
    if (hwDiskUsedSub && metrics.disk?.usedGB) hwDiskUsedSub.textContent = `${metrics.disk.usedGB} GB Used`;
    if (hwDiskBar) hwDiskBar.style.width = `${diskP}%`;

    // Host & System Info Elements
    const hwHostTitle = document.getElementById('hwHostTitle');
    const hwUptimeLabel = document.getElementById('hwUptimeLabel');
    const hwOsRelease = document.getElementById('hwOsRelease');
    const hwNetAddress = document.getElementById('hwNetAddress');

    if (hwHostTitle && metrics.os?.hostname) hwHostTitle.textContent = `${metrics.os.hostname}`;
    if (hwUptimeLabel && metrics.os?.uptimeFormatted) hwUptimeLabel.textContent = `Uptime ${metrics.os.uptimeFormatted}`;
    if (hwOsRelease && metrics.os?.release) hwOsRelease.textContent = `Windows ${metrics.os.release} (${metrics.os.arch || 'x64'})`;
    if (hwNetAddress && metrics.network?.address) hwNetAddress.textContent = `${metrics.network.adapter || 'LAN'}: ${metrics.network.address}`;
  }

  // ---------------------------------------------------------------------------
  // 14. File Converter & Squeezer (Vayli Tool 8)
  // ---------------------------------------------------------------------------
  let selectedFormat = 'png';
  const convFormatBtns = document.querySelectorAll('.conv-fmt-btn');
  const convQualitySelect = document.getElementById('convQualitySelect');
  const btnConvertShelfImage = document.getElementById('btnConvertShelfImage');
  const convStatusFeedback = document.getElementById('convStatusFeedback');

  convFormatBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      playHapticPop();
      convFormatBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedFormat = btn.dataset.fmt;
    });
  });

  if (btnConvertShelfImage) {
    btnConvertShelfImage.addEventListener('click', async () => {
      playHapticPop();
      const files = await window.notch.getShelfFiles();
      const imageFile = files.find(f => f.category === 'image' || ['.png', '.jpg', '.jpeg', '.webp', '.ico'].some(ext => f.path.toLowerCase().endsWith(ext)));

      if (!imageFile) {
        if (convStatusFeedback) convStatusFeedback.textContent = 'Please stage an image on the shelf first to convert.';
        return;
      }

      if (convStatusFeedback) convStatusFeedback.textContent = `Converting ${imageFile.name}...`;

      try {
        const qualityVal = convQualitySelect ? convQualitySelect.value : '85';
        const options = { format: selectedFormat };
        if (qualityVal === 'max500') {
          options.maxKb = 500;
          options.format = 'jpg';
        } else if (qualityVal === 'max1000') {
          options.maxKb = 1000;
          options.format = 'jpg';
        } else {
          options.quality = parseInt(qualityVal, 10);
        }

        const result = await window.notch.convertImageFile(imageFile.path, options);
        if (result && result.success) {
          if (convStatusFeedback) {
            convStatusFeedback.innerHTML = `Converted to <b>${escapeHtml(result.fileName)}</b> (${result.originalSizeFormatted} &rarr; ${result.newSizeFormatted}, <b>-${result.reductionPercent}%</b> reduction)`;
          }
          await window.notch.addShelfFiles([result.destPath]);
          const updated = await window.notch.getShelfFiles();
          renderShelf(updated);
        }
      } catch (err) {
        if (convStatusFeedback) convStatusFeedback.textContent = `Conversion error: ${err.message}`;
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 15. Calendar & Agenda (Vayli Tool 10)
  // ---------------------------------------------------------------------------
  const calendarAgendaList = document.getElementById('calendarAgendaList');
  const nextEventCountdown = document.getElementById('nextEventCountdown');
  const newCalTitle = document.getElementById('newCalTitle');
  const newCalTime = document.getElementById('newCalTime');
  const btnAddCalEvent = document.getElementById('btnAddCalEvent');

  async function renderCalendar() {
    if (!window.notch?.getCalendarEvents || !calendarAgendaList) return;
    try {
      const events = await window.notch.getCalendarEvents();
      if (!events || events.length === 0) {
        calendarAgendaList.innerHTML = '<div class="empty-state" style="padding:10px;">No events scheduled.</div>';
        if (nextEventCountdown) nextEventCountdown.textContent = 'No upcoming events';
        return;
      }

      const next = events.find(e => e.relative && !e.relative.includes('Passed')) || events[0];
      if (next && nextEventCountdown) {
        nextEventCountdown.textContent = `Next ${next.relative}`;
      }

      calendarAgendaList.innerHTML = events.slice(0, 4).map(e => `
        <div class="agenda-item" data-id="${e.id}">
          <div class="agenda-info">
            <span class="agenda-title">${escapeHtml(e.title)}</span>
            <span class="agenda-meta">${escapeHtml(e.time)} &bull; ${escapeHtml(e.tag)}</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <span class="agenda-rel">${escapeHtml(e.relative)}</span>
            <button class="chk-del btn-del-event" data-id="${e.id}" title="Delete" aria-label="Delete event">
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>
      `).join('');

      calendarAgendaList.querySelectorAll('.btn-del-event').forEach(btn => {
        btn.addEventListener('click', async (ev) => {
          ev.stopPropagation();
          playHapticPop();
          await window.notch.deleteCalendarEvent(btn.dataset.id);
          renderCalendar();
        });
      });
    } catch (e) { }
  }

  if (btnAddCalEvent && newCalTitle) {
    btnAddCalEvent.addEventListener('click', async () => {
      const title = newCalTitle.value.trim();
      if (!title) return;
      playHapticPop();
      const timeVal = newCalTime ? newCalTime.value : '16:00';
      await window.notch.addCalendarEvent(title, null, timeVal, 'Meeting');
      newCalTitle.value = '';
      renderCalendar();
    });
  }
  renderCalendar();

  // Live Activity: Calendar Alerts & Upcoming Reminders Loop
  const alertedCalendarEvents = new Set();
  async function checkCalendarAlerts() {
    if (isAppIdle && !isExpanded) return;
    if (!window.notch?.getCalendarEvents) return;
    const acts = activeSettings?.liveActivities || {};
    if (acts.calendarAlerts === false) return;
    try {
      const events = await window.notch.getCalendarEvents();
      if (!events || !events.length) return;
      const now = Date.now();
      events.forEach(ev => {
        if (!ev.timestamp) return;
        const diffMs = ev.timestamp - now;
        // Trigger alert when event is due within 3 minutes or just started within 1 minute
        if (diffMs > -60000 && diffMs <= 180000 && !alertedCalendarEvents.has(ev.id)) {
          alertedCalendarEvents.add(ev.id);
          triggerNotchToast('message', getEventDurationMs(), { text: `📅 ${ev.title} (${ev.time || 'now'})`, color: 'rose' });
          triggerPetReaction('alert', 3000);
          if (activeSettings?.remindersTarget === 'both' && window.notch?.showNotification) {
            window.notch.showNotification({
              title: 'MeNotch Upcoming Reminder',
              body: `${ev.title} scheduled for ${ev.time || 'now'}`
            });
          }
        }
      });
      // Prune stale alerts older than 24 hours to prevent unbounded memory growth
      if (alertedCalendarEvents.size > 50) {
        const activeIds = new Set(events.filter(e => (now - (e.timestamp || 0)) < 86400000).map(e => e.id));
        for (const id of alertedCalendarEvents) {
          if (!activeIds.has(id)) alertedCalendarEvents.delete(id);
        }
      }
    } catch (e) { }
  }
  setInterval(checkCalendarAlerts, 30000);
  setTimeout(checkCalendarAlerts, 7000);

  // ---------------------------------------------------------------------------
  // 16. World Team Clocks (Vayli Tool 11)
  // ---------------------------------------------------------------------------
  const worldClocksGrid = document.getElementById('worldClocksGrid');

  async function renderWorldClocks() {
    if (!window.notch?.getWorldClocks || !worldClocksGrid) return;
    if (!isExpanded) return;
    try {
      const clocks = await window.notch.getWorldClocks();
      if (!clocks || clocks.length === 0) return;

      worldClocksGrid.innerHTML = clocks.map(c => `
        <div class="clock-tile">
          <div class="clock-city-col">
            <span class="clock-city-name">${escapeHtml(c.name)}</span>
            <span class="clock-city-diff">${escapeHtml(c.diff)} &bull; ${escapeHtml(c.label)}</span>
          </div>
          <div class="clock-time-col">
            <span class="clock-dot ${c.isDay ? 'day' : 'night'}"></span>
            <span class="clock-time-val">${escapeHtml(c.time)}</span>
          </div>
        </div>
      `).join('');
    } catch (e) { }
  }
  renderWorldClocks();
  setInterval(renderWorldClocks, 30000);

  // ---------------------------------------------------------------------------
  // 18. Edge Light Engine (Configured via Settings > Appearance > Edge Light)
  // ---------------------------------------------------------------------------
  function syncEdgeLightFromSettings(edge) {
    if (!edge) edge = activeSettings?.edgeLight || {};
    notchContainer.classList.remove(
      'edgelight-shimmer', 'edgelight-runner', 'edgelight-solid', 'edgelight-pulse', 'edgelight-rainbow',
      'edge-mode-shimmer', 'edge-mode-runner', 'edge-mode-solid', 'edge-mode-pulse', 'edge-mode-rainbow',
      'edge-light-disabled'
    );
    if (edge.enabled === false || edge.style === 'off') {
      notchContainer.classList.add('edge-light-disabled');
    } else {
      const rawStyle = edge.style || 'shimmer';
      const mode = rawStyle === 'runner' ? 'shimmer' : rawStyle;
      notchContainer.classList.add(`edgelight-${mode}`);
      const color = edge.color === 'music' ? (window.__currentMusicColor || '#38bdf8') : (edge.color || '#38bdf8');
      const glow = color === '#ffffff' ? 'rgba(255, 255, 255, 0.45)' : (color.startsWith('#') ? `${color}55` : 'rgba(56, 189, 248, 0.35)');
      const rawWidth = typeof edge.width === 'number' ? edge.width : parseFloat(edge.width || '1.15');
      const clampedW = Math.max(0.85, Math.min(1.35, Number.isFinite(rawWidth) ? rawWidth : 1.15));
      const width = `${clampedW}px`;
      const defaultSpeed = mode === 'pulse' ? '4.2s' : '5.4s';
      const speed = typeof edge.speed === 'number' ? `${Math.max(2.6, edge.speed)}s` : defaultSpeed;

      document.documentElement.style.setProperty('--edge-color', color);
      document.documentElement.style.setProperty('--edge-glow-color', glow);
      document.documentElement.style.setProperty('--edge-width', width);
      document.documentElement.style.setProperty('--edge-speed', speed);

      notchContainer.style.setProperty('--edge-color', color);
      notchContainer.style.setProperty('--edge-glow-color', glow);
      notchContainer.style.setProperty('--edge-width', width);
      notchContainer.style.setProperty('--edge-speed', speed);

      if (notchEdgeLightPath) {
        notchEdgeLightPath.style.stroke = color;
        notchEdgeLightPath.style.strokeWidth = width;
      }
    }
    updateNotchContour();
  }

  // Initialize edge light from active settings
  if (activeSettings?.edgeLight) {
    syncEdgeLightFromSettings(activeSettings.edgeLight);
  }

  // ---------------------------------------------------------------------------
  // 19. Resting Notch Modes & Everyday Mini-Tools (Image 2 & 3)
  // ---------------------------------------------------------------------------
  const pillSlots = {
    resting: document.getElementById('pillSlotResting'),
    pet: document.getElementById('pillSlotPet'),
    music: document.getElementById('pillSlotMusic'),
    timer: document.getElementById('pillSlotTimer'),
    volume: document.getElementById('pillSlotVolume'),
    copied: document.getElementById('pillSlotCopied'),
    device: document.getElementById('pillSlotDevice'),
    screenshot: document.getElementById('pillSlotScreenshot'),
    message: document.getElementById('pillSlotMessage'),
    chai: document.getElementById('pillSlotChaiBuddy'),
    notification: document.getElementById('pillSlotNotification'),
    download: document.getElementById('pillSlotDownload'),
    gaming: document.getElementById('pillSlotGaming')
  };
  const modesSwitcherRow = document.getElementById('modesSwitcherRow');
  currentNotchMode = 'resting';
  previousNotchMode = 'resting';

  function setNotchMode(mode, skipTransition = false) {
    if (mode === 'gaming' && !isGameModeActive) {
      mode = liveMediaState?.playing ? 'music' : 'resting';
    }
    if (mode === 'timer' && !userActivityState?.isFocusing) {
      mode = liveMediaState?.playing ? 'music' : 'resting';
    }
    if (!isExpanded && mode !== 'resting' && mode !== 'pet' && activeSettings?.notchLiquidGlass?.autoExpansion === false) {
      mode = 'resting';
    }
    if (!pillSlots[mode]) mode = 'resting';
    currentNotchMode = mode;
    const isUtilityMode = (mode !== 'resting' && mode !== 'pet');
    notchContainer.classList.toggle('has-utility-mode', isUtilityMode);

    const minimalArrow = document.getElementById('pillSlotMinimalArrow');
    if (mode !== 'resting' && mode !== 'pet') {
      notchContainer.style.display = 'block';
      notchContainer.classList.remove('state-tucked');
      if (minimalArrow) minimalArrow.classList.add('hidden');
    }

    const restingMode = activeSettings?.restingContent || 'both';

    Object.keys(pillSlots).forEach(m => {
      if (!pillSlots[m]) return;
      if (mode === 'resting' || mode === 'pet') {
        // Show Time on Left, Dynamic Eyes in Center, Battery on Right
        pillSlots[m].classList.toggle('hidden', m !== 'resting');
        const centerStage = document.getElementById('restingCenterPetStage');
        if (centerStage) centerStage.classList.remove('hidden');
      } else {
        pillSlots[m].classList.toggle('hidden', m !== mode);
      }
    });

    notchContainer.classList.remove('mode-music', 'mode-volume', 'mode-timer', 'mode-copied', 'mode-device', 'mode-screenshot', 'mode-pet', 'mode-message', 'mode-chai', 'mode-notification', 'mode-download', 'mode-gaming');
    if (mode === 'music') {
      notchContainer.classList.add('mode-music');
    } else if (mode === 'gaming') {
      notchContainer.classList.add('mode-gaming');
    } else if (mode === 'volume') {
      notchContainer.classList.add('mode-volume');
    } else if (mode === 'timer') {
      notchContainer.classList.add('mode-timer');
    } else if (mode === 'message') {
      notchContainer.classList.add('mode-message');
    } else if (mode === 'notification') {
      notchContainer.classList.add('mode-notification');
    } else if (mode === 'download') {
      notchContainer.classList.add('mode-download');
    } else if (mode === 'copied') {
      notchContainer.classList.add('mode-copied');
    } else if (mode === 'device') {
      notchContainer.classList.add('mode-device');
    } else if (mode === 'screenshot') {
      notchContainer.classList.add('mode-screenshot');
    } else if (mode === 'chai') {
      notchContainer.classList.add('mode-chai');
    }

    if (mode === 'notification') {
      window.notch?.setNotificationState?.(true, currentNotifTargetWidth || 360, 44);
    } else {
      window.notch?.setNotificationState?.(false);
    }

    if (mode === 'download') {
      window.notch?.setDownloadState?.(true);
    } else {
      window.notch?.setDownloadState?.(false);
    }

    if (mode === 'music') {
      window.notch?.setMusicActive?.(true);
    } else {
      window.notch?.setMusicActive?.(false);
    }

    const isToast = ['message', 'copied', 'screenshot', 'device', 'volume', 'chai'].includes(mode);
    window.notch?.setToastState?.(isToast);

    // Update visibility states (Hidden reveal, Smart tuck, Minimal arrow)
    if (mode === 'resting' || mode === 'pet') {
      applyVisibilityState();
    } else {
      const vis = activeSettings?.visibility || 'smart';
      if (vis === 'hidden') {
        notchContainer.classList.add('state-revealed');
        notchContainer.style.display = 'block';
      }
    }

    if (modesSwitcherRow) {
      modesSwitcherRow.querySelectorAll('.mode-pill-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.notchMode === mode);
      });
    }

    const edge = activeSettings?.edgeLight;
    if (mode === 'music' && edge?.color === 'music') {
      syncEdgeLightFromSettings(edge);
    }
    if (!isExpanded && !skipTransition) {
      startContourTransition();
    }
  }
  window.setNotchMode = setNotchMode;

  if (modesSwitcherRow) {
    modesSwitcherRow.addEventListener('click', (e) => {
      const btn = e.target.closest('.mode-pill-btn');
      if (!btn) return;
      setNotchMode(btn.dataset.notchMode);
      playHapticPop();
    });
  }

  // Real Windows Media Player (SMTC · Spotify · Chrome · Edge)
  function toSeconds(val) {
    if (!val || isNaN(val) || val <= 0) return 0;
    if (val > 100000000) return val / 10000000;
    if (val > 1000) return val / 1000;
    return val;
  }

  function formatTrackTime(secs) {
    if (!secs || isNaN(secs) || secs <= 0) return '0:00';
    const sInt = Math.floor(secs);
    const hrs = Math.floor(sInt / 3600);
    const mins = Math.floor((sInt % 3600) / 60);
    const s = sInt % 60;
    if (hrs > 0) {
      return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  }

  let waveMotionPhase = 0;
  function generateWavePath(ratio, width = 392, height = 14, phase = 0) {
    const midY = height / 2;
    const clampedRatio = Math.max(0, Math.min(1, Number(ratio) || 0));
    const progX = width * clampedRatio;

    if (progX <= 1) {
      return `M 0 ${midY} L 0 ${midY}`;
    }

    const wavelength = 18;
    const amplitude = 3.2;
    const points = [];
    points.push(`M 0 ${midY}`);

    for (let x = 0; x <= progX; x += 2.5) {
      const startTaper = Math.min(1, x / 8);
      const endTaper = Math.min(1, (progX - x) / 6);
      const envelope = startTaper * endTaper;
      const y = midY + Math.sin(((x / wavelength) * Math.PI * 2) - phase) * amplitude * Math.max(0.12, envelope);
      points.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    points.push(`L ${progX.toFixed(1)} ${midY}`);
    return points.join(' ');
  }

  let currentProgressBarMode = 'wave';
  let lastScrubberProgressPct = 0;

  function updateNotchPixelWaveScrubber(pct, phase = 0) {
    if (!isExpanded) return;
    const npWaveSvg = document.getElementById('npWaveSvg');
    const npWavePlayedPath = document.getElementById('npWavePlayedPath');
    const npWaveRemainingLine = document.getElementById('npWaveRemainingLine');
    const npWaveThumbBar = document.getElementById('npWaveThumbBar');
    const npScrubberCustomLayer = document.getElementById('npScrubberCustomLayer');
    if (!npWaveSvg) return;

    const totalW = npWaveSvg.clientWidth || 392;
    npWaveSvg.setAttribute('viewBox', `0 0 ${totalW} 14`);
    const clampedPct = Math.max(0, Math.min(100, Number(pct) || 0));
    lastScrubberProgressPct = clampedPct;
    const currentX = (clampedPct / 100) * totalW;
    const isPlaying = Boolean(liveMediaState?.playing);
    const mode = currentProgressBarMode || 'wave';

    if (mode === 'wave') {
      if (npScrubberCustomLayer) npScrubberCustomLayer.innerHTML = '';
      if (npWaveRemainingLine) {
        npWaveRemainingLine.style.display = '';
        npWaveRemainingLine.setAttribute('x1', currentX);
        npWaveRemainingLine.setAttribute('x2', totalW);
        npWaveRemainingLine.setAttribute('stroke', 'rgba(255, 255, 255, 0.22)');
        npWaveRemainingLine.setAttribute('stroke-width', '2.5');
      }
      if (npWavePlayedPath) {
        npWavePlayedPath.style.display = '';
        if (isPlaying) {
          npWavePlayedPath.setAttribute('d', generateWavePath(clampedPct / 100, totalW, 14, phase));
        } else {
          // Lies flat when paused
          npWavePlayedPath.setAttribute('d', `M 0 7 L ${currentX.toFixed(1)} 7`);
        }
        npWavePlayedPath.setAttribute('stroke', 'var(--theme-accent, #f472b6)');
        npWavePlayedPath.setAttribute('stroke-width', '2.5');
      }
      if (npWaveThumbBar) {
        npWaveThumbBar.style.display = '';
        npWaveThumbBar.setAttribute('x', Math.max(0, currentX - 1.75));
        npWaveThumbBar.setAttribute('width', '3.5');
        npWaveThumbBar.setAttribute('height', '12');
        npWaveThumbBar.setAttribute('rx', '1.75');
        npWaveThumbBar.setAttribute('fill', '#ffffff');
      }
    } else if (mode === 'simple') {
      if (npScrubberCustomLayer) npScrubberCustomLayer.innerHTML = '';
      if (npWaveRemainingLine) {
        npWaveRemainingLine.style.display = '';
        npWaveRemainingLine.setAttribute('x1', currentX);
        npWaveRemainingLine.setAttribute('x2', totalW);
        npWaveRemainingLine.setAttribute('stroke', 'rgba(255, 255, 255, 0.22)');
        npWaveRemainingLine.setAttribute('stroke-width', '2.5');
      }
      if (npWavePlayedPath) {
        npWavePlayedPath.style.display = '';
        // Plain straight line
        npWavePlayedPath.setAttribute('d', `M 0 7 L ${currentX.toFixed(1)} 7`);
        npWavePlayedPath.setAttribute('stroke', 'var(--theme-accent, #f472b6)');
        npWavePlayedPath.setAttribute('stroke-width', '2.5');
      }
      if (npWaveThumbBar) {
        npWaveThumbBar.style.display = '';
        npWaveThumbBar.setAttribute('x', Math.max(0, currentX - 2.5));
        npWaveThumbBar.setAttribute('width', '5');
        npWaveThumbBar.setAttribute('height', '10');
        npWaveThumbBar.setAttribute('rx', '2.5');
        npWaveThumbBar.setAttribute('fill', '#ffffff');
      }
    } else if (mode === 'pixels') {
      if (npWavePlayedPath) npWavePlayedPath.style.display = 'none';
      if (npWaveRemainingLine) npWaveRemainingLine.style.display = 'none';
      if (npWaveThumbBar) npWaveThumbBar.style.display = 'none';

      if (npScrubberCustomLayer) {
        let pixelHtml = '';
        for (let x = 2; x <= totalW - 4; x += 7) {
          const isPlayed = (x + 3.5) <= currentX;
          const op = isPlayed ? (isPlaying ? (0.42 + 0.48 * Math.sin((x / 14) - phase * 1.5)).toFixed(2) : '0.88') : '0.18';
          pixelHtml += `<rect x="${x}" y="5" width="4" height="4" rx="1" fill="${isPlayed ? 'var(--theme-accent, #f472b6)' : '#ffffff'}" opacity="${op}"/>`;
        }
        // Glowing head
        pixelHtml += `<rect x="${Math.max(0, currentX - 2.5).toFixed(1)}" y="3" width="5" height="8" rx="1.5" fill="#ffffff" filter="url(#npGlowHeadFilter)"/>`;
        npScrubberCustomLayer.innerHTML = pixelHtml;
      }
    } else if (mode === 'comet') {
      if (npWavePlayedPath) npWavePlayedPath.style.display = 'none';
      if (npWaveThumbBar) npWaveThumbBar.style.display = 'none';
      if (npWaveRemainingLine) {
        npWaveRemainingLine.style.display = '';
        npWaveRemainingLine.setAttribute('x1', currentX);
        npWaveRemainingLine.setAttribute('x2', totalW);
        npWaveRemainingLine.setAttribute('stroke', 'rgba(255, 255, 255, 0.18)');
        npWaveRemainingLine.setAttribute('stroke-width', '2.5');
      }

      if (npScrubberCustomLayer) {
        let cometHtml = '';
        // Comet tail with gradient
        if (currentX > 0) {
          cometHtml += `<line x1="0" y1="7" x2="${currentX.toFixed(1)}" y2="7" stroke="url(#npCometGrad)" stroke-width="3" stroke-linecap="round"/>`;
        }
        // Head pulsing
        const headR = isPlaying ? (4.2 + 1.2 * Math.sin(phase * 2.2)).toFixed(1) : '4.2';
        cometHtml += `<circle cx="${currentX.toFixed(1)}" cy="7" r="${headR}" fill="#ffffff" filter="url(#npGlowHeadFilter)"/>`;

        // Shed sparks behind head when playing
        if (isPlaying && currentX > 15) {
          for (let i = 1; i <= 4; i++) {
            const d = i * 14 + (Math.sin(phase + i) * 4);
            const sx = currentX - d;
            if (sx > 0) {
              const sy = (7 + Math.sin(phase * 2.5 + i * 2.2) * 2.5).toFixed(1);
              const sr = Math.max(0.6, 2.2 - i * 0.45).toFixed(1);
              const so = Math.max(0.12, 0.95 - i * 0.22).toFixed(2);
              cometHtml += `<circle cx="${sx.toFixed(1)}" cy="${sy}" r="${sr}" fill="#ffffff" opacity="${so}"/>`;
            }
          }
        }
        npScrubberCustomLayer.innerHTML = cometHtml;
      }
    } else if (mode === 'bars') {
      if (npWavePlayedPath) npWavePlayedPath.style.display = 'none';
      if (npWaveRemainingLine) npWaveRemainingLine.style.display = 'none';
      if (npWaveThumbBar) npWaveThumbBar.style.display = 'none';

      if (npScrubberCustomLayer) {
        let barsHtml = '';
        for (let x = 2, i = 0; x <= totalW - 4; x += 7, i++) {
          const isPlayed = x <= currentX;
          const baseH = 3.5 + 4.5 * Math.abs(Math.sin(i * 0.38) * Math.cos(i * 0.19)) + 2.5 * Math.sin(i * 0.85);
          const h = (isPlaying && isPlayed) ? Math.min(12, Math.max(3, baseH + Math.sin(phase * 3 + i * 0.7) * 2)) : baseH;
          const y = (7 - h / 2).toFixed(1);
          barsHtml += `<rect x="${x}" y="${y}" width="3.5" height="${h.toFixed(1)}" rx="1.75" fill="${isPlayed ? 'var(--theme-accent, #f472b6)' : 'rgba(255, 255, 255, 0.22)'}"/>`;
        }
        // Indicator
        barsHtml += `<line x1="${currentX.toFixed(1)}" y1="1" x2="${currentX.toFixed(1)}" y2="13" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>`;
        npScrubberCustomLayer.innerHTML = barsHtml;
      }
    } else if (mode === 'hearts') {
      if (npWavePlayedPath) npWavePlayedPath.style.display = 'none';
      if (npWaveRemainingLine) npWaveRemainingLine.style.display = 'none';
      if (npWaveThumbBar) npWaveThumbBar.style.display = 'none';

      if (npScrubberCustomLayer) {
        const heartPath = 'M 0 1.6 C -1.8 -0.6 -4.2 1.0 -4.2 3.0 C -4.2 5.0 -1.8 6.8 0 8.4 C 1.8 6.8 4.2 5.0 4.2 3.0 C 4.2 1.0 1.8 -0.6 0 1.6 Z';
        let heartsHtml = '';
        const count = 14;
        const step = totalW / count;
        for (let i = 0; i < count; i++) {
          const hx = (i + 0.5) * step;
          const isFilled = hx <= (currentX + step * 0.3);
          const isCurrent = Math.abs(hx - currentX) < (step * 0.7);
          const scale = (isPlaying && isCurrent) ? (1.0 + 0.22 * Math.abs(Math.sin(phase * 2.8))).toFixed(2) : '1.0';
          const fill = isFilled ? '#f43f5e' : 'none';
          const stroke = isFilled ? '#f43f5e' : 'rgba(255, 255, 255, 0.28)';
          heartsHtml += `<g transform="translate(${hx.toFixed(1)}, 2.5) scale(${scale})"><path d="${heartPath}" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/></g>`;
        }
        npScrubberCustomLayer.innerHTML = heartsHtml;
      }
    }
  }

  let musicTickerInterval = null;

  function updateMusicUI() {
    const pillMusicTitle = document.getElementById('pillMusicTitle');
    const pillMusicArtist = document.getElementById('pillMusicArtist');
    const pillMusicDot = document.getElementById('pillMusicDot');
    const pillMusicArt = document.getElementById('pillMusicArt');
    const pillMusicTime = document.getElementById('pillMusicTime');
    const pillMusicProgressFill = document.getElementById('pillMusicProgressFill');
    const homeMusicFill = document.querySelector('.home-music-fill');
    const pillPlayIcon = document.getElementById('pillPlayIcon');
    const btnHomePlayToggle = document.getElementById('btnHomePlayToggle');
    const homePlayIcon = document.getElementById('homePlayIcon');
    const homeMusicSong = document.getElementById('homeMusicSong');
    const homeMusicArtist = document.getElementById('homeMusicArtist');
    const homeMusicArt = document.getElementById('homeMusicArt');
    const homeMediaBadge = document.getElementById('homeMediaBadge');
    const homeMusicTimeElapsed = document.getElementById('homeMusicTimeElapsed');
    const homeMusicTimeDuration = document.getElementById('homeMusicTimeDuration');

    // NotchPixel Hero Music Elements
    const npMusicSong = document.getElementById('npMusicSong');
    const npMusicArtist = document.getElementById('npMusicArtist');
    const npMusicArt = document.getElementById('npMusicArt');
    const npPlayIcon = document.getElementById('npPlayIcon');
    const npMusicTimeElapsed = document.getElementById('npMusicTimeElapsed');
    const npMusicTimeRemaining = document.getElementById('npMusicTimeRemaining');
    const npWavePath = document.getElementById('npWavePath');
    const npWaveThumb = document.getElementById('npWaveThumb');

    const petEyeColor = activeSettings?.petAppearance?.eyeColor || '#38bdf8';
    const prefMusicColor = activeSettings?.liveActivities?.musicColor || 'rainbow';
    const resolvedMusicTint = prefMusicColor === 'pet-eye'
      ? petEyeColor
      : (prefMusicColor === 'artwork' || prefMusicColor === 'rainbow'
        ? (window.__currentMusicColor || liveMediaState?.color || '#38bdf8')
        : prefMusicColor);
    document.documentElement.style.setProperty('--pet-eye-color', petEyeColor);
    document.documentElement.style.setProperty('--theme-accent', resolvedMusicTint);

    if (liveMediaState && liveMediaState.active && (liveMediaState.title || liveMediaState.playing)) {
      if (pillSlotMusic) pillSlotMusic.classList.toggle('is-playing', !!liveMediaState.playing);
      if (notchContainer) {
        notchContainer.classList.toggle('is-playing', !!liveMediaState.playing);
        notchContainer.style.setProperty('--music-tint', resolvedMusicTint);
      }
      const dockMusicBtn = document.getElementById('npDockBtnMusic');
      if (dockMusicBtn) dockMusicBtn.classList.toggle('is-bg-playing', !!liveMediaState.playing);

      const trackTitle = liveMediaState.title || 'Now Playing';
      const trackArtist = liveMediaState.artist || '';

      if (pillMusicTitle) {
        pillMusicTitle.textContent = trackTitle;
        pillMusicTitle.title = trackTitle;
      }
      if (pillMusicArtist) {
        pillMusicArtist.textContent = trackArtist;
        pillMusicArtist.title = trackArtist;
      }
      if (pillMusicDot) pillMusicDot.style.display = trackArtist ? 'inline' : 'none';

      if (homeMusicSong) {
        homeMusicSong.textContent = trackTitle;
        homeMusicSong.title = trackTitle;
      }
      if (homeMusicArtist) {
        homeMusicArtist.textContent = trackArtist || 'Windows Media';
        homeMusicArtist.title = trackArtist || 'Windows Media';
      }
      if (homeMediaBadge) {
        homeMediaBadge.textContent = liveMediaState.playing ? 'LIVE' : 'PAUSED';
        homeMediaBadge.classList.toggle('playing', !!liveMediaState.playing);
      }

      // Sync Hero Card
      if (npMusicSong) npMusicSong.textContent = trackTitle || 'No media playing';
      if (npMusicArtist) npMusicArtist.textContent = trackArtist || (liveMediaState.playing ? 'Unknown Artist' : 'Ready');

      const artUrl = liveMediaState.art || liveMediaState.thumbnail || '../assets/brand/mark-128.png';
      if (pillMusicArt) pillMusicArt.src = artUrl;
      if (homeMusicArt) homeMusicArt.src = artUrl;
      if (npMusicArt) npMusicArt.src = artUrl;

      const durSec = toSeconds(liveMediaState.duration);
      const posSec = toSeconds(liveMediaState.position);
      const remSec = Math.max(0, durSec - posSec);
      const pct = durSec > 0 ? Math.min(100, Math.max(0, (posSec / durSec) * 100)) : 0;

      if (pillMusicTime) {
        if (durSec > 0) {
          pillMusicTime.textContent = `-${formatTrackTime(remSec)}`;
        } else if (posSec > 0) {
          pillMusicTime.textContent = formatTrackTime(posSec);
        } else {
          pillMusicTime.textContent = '--:--';
        }
      }
      if (homeMusicTimeElapsed) homeMusicTimeElapsed.textContent = formatTrackTime(posSec);
      if (homeMusicTimeDuration) homeMusicTimeDuration.textContent = durSec > 0 ? formatTrackTime(durSec) : '--:--';

      if (npMusicTimeElapsed) npMusicTimeElapsed.textContent = formatTrackTime(posSec);
      if (npMusicTimeRemaining) npMusicTimeRemaining.textContent = `-${formatTrackTime(remSec)}`;

      if (pillMusicProgressFill) pillMusicProgressFill.style.width = `${pct}%`;
      if (homeMusicFill) homeMusicFill.style.width = `${pct}%`;
      updateNotchPixelWaveScrubber(pct, waveMotionPhase);

      if (btnHomePlayToggle) btnHomePlayToggle.title = liveMediaState.playing ? 'Pause' : 'Play';
      if (homePlayIcon) {
        homePlayIcon.innerHTML = liveMediaState.playing ?
          '<rect x="6" y="4" width="3.5" height="16" rx="1"/><rect x="14.5" y="4" width="3.5" height="16" rx="1"/>' :
          '<polygon points="8 4 20 12 8 20 8 4"/>';
      }
      if (npPlayIcon) {
        npPlayIcon.innerHTML = liveMediaState.playing ?
          '<rect x="5" y="3" width="4.5" height="18" rx="2.25"/><rect x="14.5" y="3" width="4.5" height="18" rx="2.25"/>' :
          '<polygon points="6 3 20 12 6 21 6 3"/>';
      }
      if (pillPlayIcon) {
        pillPlayIcon.innerHTML = liveMediaState.playing ?
          '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>' :
          '<polygon points="5 3 19 12 5 21 5 3"/>';
      }

      // Smooth real-time position ticker while playing
      if (liveMediaState.playing && durSec > 0) {
        if (!musicTickerInterval) {
          musicTickerInterval = setInterval(() => {
            if (liveMediaState.playing && liveMediaState.duration > 0) {
              const dS = toSeconds(liveMediaState.duration);
              const pS = toSeconds(liveMediaState.position);
              if (pS < dS) {
                liveMediaState.position = (pS + 1) * 1000;
                const rS = Math.max(0, dS - (pS + 1));
                const pPct = Math.min(100, Math.max(0, ((pS + 1) / dS) * 100));
                waveMotionPhase += 0.35;
                if (pillMusicTime) pillMusicTime.textContent = `-${formatTrackTime(rS)}`;
                if (pillMusicProgressFill) pillMusicProgressFill.style.width = `${pPct}%`;
                if (isExpanded) {
                  if (homeMusicTimeElapsed) homeMusicTimeElapsed.textContent = formatTrackTime(pS + 1);
                  if (npMusicTimeElapsed) npMusicTimeElapsed.textContent = formatTrackTime(pS + 1);
                  if (npMusicTimeRemaining) npMusicTimeRemaining.textContent = `-${formatTrackTime(rS)}`;
                  if (homeMusicFill) homeMusicFill.style.width = `${pPct}%`;
                  updateNotchPixelWaveScrubber(pPct, waveMotionPhase);
                }
              }
            }
          }, 1000);
        }
      } else {
        if (musicTickerInterval) {
          clearInterval(musicTickerInterval);
          musicTickerInterval = null;
        }
      }
    } else {
      if (musicTickerInterval) {
        clearInterval(musicTickerInterval);
        musicTickerInterval = null;
      }
      if (pillSlotMusic) pillSlotMusic.classList.remove('is-playing');
      if (notchContainer) notchContainer.classList.remove('is-playing');
      const dockMusicBtn = document.getElementById('npDockBtnMusic');
      if (dockMusicBtn) dockMusicBtn.classList.remove('is-bg-playing');

      if (pillMusicTitle) pillMusicTitle.textContent = 'No media playing';
      if (pillMusicArtist) pillMusicArtist.textContent = '';
      if (pillMusicDot) pillMusicDot.style.display = 'none';

      if (homeMusicSong) homeMusicSong.textContent = 'No media playing';
      if (homeMusicArtist) homeMusicArtist.textContent = 'Windows Audio';
      if (homeMediaBadge) {
        homeMediaBadge.textContent = 'IDLE';
        homeMediaBadge.classList.remove('playing');
      }
      if (pillMusicArt) pillMusicArt.src = '../assets/brand/mark-128.png';
      if (homeMusicArt) homeMusicArt.src = '../assets/brand/mark-128.png';
      if (pillMusicTime) pillMusicTime.textContent = '--:--';
      if (homeMusicTimeElapsed) homeMusicTimeElapsed.textContent = '0:00';
      if (homeMusicTimeDuration) homeMusicTimeDuration.textContent = '0:00';
      if (pillMusicProgressFill) pillMusicProgressFill.style.width = '0%';
      if (homeMusicFill) homeMusicFill.style.width = '0%';
      if (btnHomePlayToggle) btnHomePlayToggle.title = 'Play';
      if (homePlayIcon) {
        homePlayIcon.innerHTML = '<polygon points="8 4 20 12 8 20 8 4"/>';
      }
      if (pillPlayIcon) {
        pillPlayIcon.innerHTML = '<polygon points="5 3 19 12 5 21 5 3"/>';
      }

      if (npMusicSong) npMusicSong.textContent = 'No media playing';
      if (npMusicArtist) npMusicArtist.textContent = 'Ready';
      if (npMusicArt) npMusicArt.src = '../assets/brand/mark-128.png';
      if (npPlayIcon) {
        npPlayIcon.innerHTML = '<polygon points="7 4 20 12 7 20 7 4"/>';
      }
      if (npMusicTimeElapsed) npMusicTimeElapsed.textContent = '0:00';
      if (npMusicTimeRemaining) npMusicTimeRemaining.textContent = '-0:00';
      if (npWaveThumb) npWaveThumb.style.left = '0%';
      if (npWavePath) npWavePath.setAttribute('d', 'M 0 12 L 0 12');
    }
  }

  function toggleMusicPlay() {
    playHapticPop();
    liveMediaState.playing = !liveMediaState.playing;
    updateMusicUI();
    if (window.notch?.mediaToggle) {
      window.notch.mediaToggle();
    }
  }

  function nextTrack() {
    playHapticPop();
    if (window.notch?.mediaNext) {
      window.notch.mediaNext();
    }
  }

  function previousTrack() {
    playHapticPop();
    if (window.notch?.mediaPrevious) {
      window.notch.mediaPrevious();
    }
  }

  const pillBtnPlayPause = document.getElementById('pillBtnPlayPause');
  const btnHomePlayToggle = document.getElementById('btnHomePlayToggle');
  if (pillBtnPlayPause) {
    pillBtnPlayPause.addEventListener('click', (e) => { e.stopPropagation(); toggleMusicPlay(); });
    pillBtnPlayPause.addEventListener('mousedown', (e) => e.stopPropagation());
  }
  if (btnHomePlayToggle) {
    btnHomePlayToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMusicPlay();
    });
  }

  const pillBtnNext = document.getElementById('pillBtnNext');
  const btnHomeNextTrack = document.getElementById('btnHomeNextTrack');
  const btnHomePrevTrack = document.getElementById('btnHomePrevTrack');
  const homeMusicScrubber = document.getElementById('homeMusicScrubber');

  if (pillBtnNext) {
    pillBtnNext.addEventListener('click', (e) => { e.stopPropagation(); nextTrack(); });
    pillBtnNext.addEventListener('mousedown', (e) => e.stopPropagation());
  }
  if (btnHomeNextTrack) {
    btnHomeNextTrack.addEventListener('click', (e) => {
      e.stopPropagation();
      nextTrack();
    });
  }
  if (btnHomePrevTrack) {
    btnHomePrevTrack.addEventListener('click', (e) => {
      e.stopPropagation();
      previousTrack();
    });
  }

  if (homeMusicScrubber) {
    homeMusicScrubber.addEventListener('click', (e) => {
      e.stopPropagation();
      const rect = homeMusicScrubber.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const pct = Math.max(0, Math.min(1, clickX / rect.width));
      const durSec = toSeconds(liveMediaState.duration);
      if (durSec > 0) {
        const targetPosMs = pct * durSec * 1000;
        liveMediaState.position = targetPosMs;
        updateMusicUI();
        if (window.notch?.mediaSeek) {
          window.notch.mediaSeek(targetPosMs);
        }
      }
    });
  }

  // Home & NotchPixel Volume Controller
  const homeVolumeSlider = document.getElementById('homeVolumeSlider');
  const homeVolumeFill = document.getElementById('homeVolumeFill');
  const homeVolumeValBadge = document.getElementById('homeVolumeValBadge');
  const btnHomeVolumeMute = document.getElementById('btnHomeVolumeMute');
  const homeVolumeMuteIcon = document.getElementById('homeVolumeMuteIcon');

  const npVolumeSlider = document.getElementById('npVolumeSlider');
  const npVolumeFill = document.getElementById('npVolumeFill');
  const npBtnVolumeMute = document.getElementById('npBtnVolumeMute');

  function updateHomeVolumeUI(level, muted) {
    const safeLevel = Math.max(0, Math.min(100, Math.round(Number(level !== undefined ? level : 50))));
    if (homeVolumeSlider) homeVolumeSlider.value = safeLevel;
    if (homeVolumeFill) homeVolumeFill.style.width = `${safeLevel}%`;
    if (homeVolumeValBadge) homeVolumeValBadge.textContent = muted ? 'Muted' : `${safeLevel}%`;
    if (homeVolumeMuteIcon) {
      if (muted || safeLevel === 0) {
        homeVolumeMuteIcon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
      } else {
        homeVolumeMuteIcon.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
      }
    }

    if (npVolumeSlider) npVolumeSlider.value = safeLevel;
    if (npVolumeFill) npVolumeFill.style.width = `${safeLevel}%`;
    if (npBtnVolumeMute) {
      npBtnVolumeMute.innerHTML = (muted || safeLevel === 0) ?
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>' :
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    }
  }

  // NotchPixel Hero Music Event Listeners
  const npMusicPlay = document.getElementById('npMusicPlay');
  const npMusicPrev = document.getElementById('npMusicPrev');
  const npMusicNext = document.getElementById('npMusicNext');
  const npMusicScrubber = document.getElementById('npMusicScrubber');

  if (npMusicPlay) {
    npMusicPlay.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMusicPlay();
    });
  }
  if (npMusicPrev) {
    npMusicPrev.addEventListener('click', (e) => {
      e.stopPropagation();
      previousTrack();
    });
  }
  if (npMusicNext) {
    npMusicNext.addEventListener('click', (e) => {
      e.stopPropagation();
      nextTrack();
    });
  }
  if (npMusicScrubber) {
    let isSeekingWave = false;
    const performSeek = (e) => {
      const rect = npMusicScrubber.getBoundingClientRect();
      if (rect.width <= 0) return;
      const clickX = e.clientX - rect.left;
      const pct = Math.max(0, Math.min(1, clickX / rect.width));
      const durSec = toSeconds(liveMediaState.duration) || 180;
      const targetPosMs = pct * durSec * 1000;
      liveMediaState.position = targetPosMs;
      updateNotchPixelWaveScrubber(pct * 100);
      const npMusicTimeElapsed = document.getElementById('npMusicTimeElapsed');
      const npMusicTimeRemaining = document.getElementById('npMusicTimeRemaining');
      if (npMusicTimeElapsed) npMusicTimeElapsed.textContent = formatTrackTime(pct * durSec);
      if (npMusicTimeRemaining) npMusicTimeRemaining.textContent = `-${formatTrackTime((1 - pct) * durSec)}`;
      if (window.notch?.mediaSeek) {
        window.notch.mediaSeek(targetPosMs);
      }
    };

    npMusicScrubber.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      isSeekingWave = true;
      try { npMusicScrubber.setPointerCapture(e.pointerId); } catch { }
      performSeek(e);
    });
    npMusicScrubber.addEventListener('pointermove', (e) => {
      if (isSeekingWave) {
        e.stopPropagation();
        performSeek(e);
      }
    });
    const endSeek = (e) => {
      if (isSeekingWave) {
        e.stopPropagation();
        isSeekingWave = false;
        try { npMusicScrubber.releasePointerCapture(e.pointerId); } catch { }
      }
    };
    npMusicScrubber.addEventListener('pointerup', endSeek);
    npMusicScrubber.addEventListener('pointercancel', endSeek);
  }

  if (npVolumeSlider) {
    npVolumeSlider.addEventListener('input', (e) => {
      e.stopPropagation();
      const val = Number(e.target.value);
      updateHomeVolumeUI(val, false);
      if (window.notch?.mediaSetVolume) {
        window.notch.mediaSetVolume(val);
      }
    });
  }
  if (npBtnVolumeMute) {
    npBtnVolumeMute.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (window.notch?.mediaMute) {
        window.notch.mediaMute();
      }
    });
  }

  // NotchPixel Top Dock Wireup
  const npTopDock = document.getElementById('notchpixelTopDock');
  if (npTopDock) {
    npTopDock.querySelectorAll('.np-dock-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        playHapticPop();
        const tab = btn.dataset.tab;
        if (tab) {
          switchTab(tab, btn.id);
        } else if (btn.id === 'btnHeaderSettingsTop') {
          if (window.notch?.openSettings) window.notch.openSettings();
        } else if (btn.id === 'btnHeaderThemeTop') {
          if (btnHeaderTheme) btnHeaderTheme.click();
        } else if (btn.id === 'collapseBtnTop') {
          if (window.notch?.collapse) window.notch.collapse();
        } else if (btn.id === 'btnAudioOutputToggleTop') {
          const btnAudio = document.getElementById('btnAudioOutputToggle');
          if (btnAudio) btnAudio.click();
        }
      });
    });
  }

  // NotchPixel Reminders Action Buttons
  const btnReminderSnooze = document.getElementById('btnReminderSnooze');
  const btnReminderDone = document.getElementById('btnReminderDone');
  if (btnReminderSnooze) {
    btnReminderSnooze.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (window.notch?.collapse) window.notch.collapse();
    });
  }
  if (btnReminderDone) {
    btnReminderDone.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (window.notch?.collapse) window.notch.collapse();
    });
  }

  // NotchPixel Notifications Stage Wiring & WinRT Sync (Ref: media_1794060503449_4a6cf548.png)
  let currentNotifsList = [];
  const readNotifIds = new Set();

  function getAppBadgeMeta(app, title) {
    const a = (app || '').toLowerCase();
    const t = (title || '').toLowerCase();

    // 1. Antigravity AI Agent (Clean Developer Terminal Glyphs - Zero AI Glow)
    if (a.includes('antigravity') || t.includes('antigravity')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect width="18" height="14" x="3" y="5" rx="3"/>
        <path d="M7 10l3 2-3 2M13 14h4"/>
      </svg>`;
      return { className: 'antigravity', iconHtml: html, iconSvg: html };
    }

    // 2. Hydration Break / Water Reminder (Clean Water Droplet)
    if (t.includes('hydration') || a.includes('hydration') || t.includes('water glass') || t.includes('drink water')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
      </svg>`;
      return { className: 'hydration', iconHtml: html, iconSvg: html };
    }

    // 3. MeNotch / Focus / Dynamic Island System (Clean System Clock Mark)
    if (a.includes('menotch') || a.includes('notch') || t.includes('menotch') || t.includes('focus') || t.includes('reminder') || t.includes('timer')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9"/>
        <path d="M12 7v5l3 3"/>
      </svg>`;
      return { className: 'menotch', iconHtml: html, iconSvg: html };
    }

    // 4. WhatsApp / WhatsApp Beta (Authentic Crisp Vector)
    if (a.includes('whatsapp') || t.includes('whatsapp')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-5.46-4.45-9.92-9.91-9.92zm0 18.15c-1.48 0-2.93-.39-4.19-1.14l-.3-.18-3.11.82.83-3.03-.2-.32a7.99 7.99 0 0 1-1.26-4.39c0-4.54 3.69-8.23 8.23-8.23 4.54 0 8.23 3.69 8.23 8.23 0 4.54-3.69 8.24-8.23 8.24z"/>
      </svg>`;
      return { className: 'whatsapp', iconHtml: html, iconSvg: html };
    }

    // 5. VS Code / Code
    if (a.includes('visual studio') || a.includes('vscode') || (a.includes('code') && !a.includes('barcode'))) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="16 18 22 12 16 6"/>
        <polyline points="8 6 2 12 8 18"/>
      </svg>`;
      return { className: 'vscode', iconHtml: html, iconSvg: html };
    }

    // 6. Chrome / Google Chrome / Browser
    if (a.includes('chrome') || a.includes('browser') || a.includes('edge')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <circle cx="12" cy="12" r="4"/>
        <line x1="21.17" y1="8" x2="12" y2="8"/>
        <line x1="3.95" y1="6.06" x2="8.54" y2="14"/>
        <line x1="10.88" y1="21.94" x2="15.46" y2="14"/>
      </svg>`;
      return { className: 'chrome', iconHtml: html, iconSvg: html };
    }

    // 7. Discord
    if (a.includes('discord')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M19.3 5.3a14.7 14.7 0 0 0-3.6-1.1c-.16.29-.34.66-.46.96a13.6 13.6 0 0 0-4.1 0c-.12-.3-.3-.67-.46-.96a14.7 14.7 0 0 0-3.6 1.1C4.6 8.7 3.9 12 4.2 15.3a14.8 14.8 0 0 0 4.5 2.3c.35-.47.65-.98.92-1.51-.52-.2-.99-.43-1.4-.67.1-.07.19-.15.28-.22 2.9 1.3 6.1 1.3 9 0 .1.08.2.15.29.23-.41.24-.88.47-1.4.67.27.53.58 1.04.92 1.51a14.8 14.8 0 0 0 4.5-2.3c.4-3.8-.7-7.1-2.4-10zM8.5 13.5c-.8 0-1.5-.7-1.5-1.6s.7-1.6 1.5-1.6 1.5.7 1.5 1.6-.7 1.6-1.5 1.6zm7 0c-.8 0-1.5-.7-1.5-1.6s.7-1.6 1.5-1.6 1.5.7 1.5 1.6-.7 1.6-1.5 1.6z"/>
      </svg>`;
      return { className: 'discord', iconHtml: html, iconSvg: html };
    }

    // 8. Telegram
    if (a.includes('telegram')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="22" y1="2" x2="11" y2="13"/>
        <polygon points="22 2 15 22 11 13 2 9 22 2"/>
      </svg>`;
      return { className: 'telegram', iconHtml: html, iconSvg: html };
    }

    // 9. Windows Defender / Security
    if (a.includes('security') || a.includes('defender') || a.includes('antivirus') || t.includes('threat')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      </svg>`;
      return { className: 'security', iconHtml: html, iconSvg: html };
    }

    // 10. Spotify / Music
    if (a.includes('spotify') || a.includes('music')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 18V5l12-2v13"/>
        <circle cx="6" cy="18" r="3"/>
        <circle cx="18" cy="16" r="3"/>
      </svg>`;
      return { className: 'spotify', iconHtml: html, iconSvg: html };
    }

    // 11. Snipping Tool / Screenshot (Clean Crop Tool Glyph)
    if (a.includes('snip') || a.includes('screen') || t.includes('screenshot') || t.includes('snip')) {
      const html = `<svg class="np-notif-app-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 2v14a2 2 0 0 0 2 2h14"/>
        <path d="M18 22V8a2 2 0 0 0-2-2H2"/>
      </svg>`;
      return { className: 'snipping', iconHtml: html, iconSvg: html };
    }

    // 12. Windows System / PowerToys / Settings
    if (a.includes('system') || a.includes('settings') || a.includes('powertoys') || a.includes('windows')) {
      const html = `<svg class="np-notif-app-svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="3" width="7" height="7"/>
        <rect x="14" y="3" width="7" height="7"/>
        <rect x="14" y="14" width="7" height="7"/>
        <rect x="3" y="14" width="7" height="7"/>
      </svg>`;
      return { className: 'system', iconHtml: html, iconSvg: html };
    }

    // Default: Refined Bell
    const defHtml = `<svg class="np-notif-app-svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>
    </svg>`;
    return { className: 'default', iconHtml: defHtml, iconSvg: defHtml };
  }

  function formatRelativeTime(dateStr) {
    if (!dateStr) return 'now';
    try {
      const d = new Date(dateStr);
      const diffMs = Date.now() - d.getTime();
      const diffSec = Math.floor(diffMs / 1000);
      if (diffSec < 60) return 'now';
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m`;
      const diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return `${diffHr}h`;
      const diffDays = Math.floor(diffHr / 24);
      return `${diffDays}d`;
    } catch {
      return 'now';
    }
  }

  function bindTestNotifBtn() {
    const btn = document.getElementById('btnSendTestNotif');
    if (btn) {
      btn.onclick = async (e) => {
        e.stopPropagation();
        playHapticPop();
        btn.textContent = 'Sending...';
        btn.disabled = true;
        try {
          if (window.notch?.sendTestNotification) {
            await window.notch.sendTestNotification();
          }
        } catch (err) {
          console.warn('[MeNotch] Failed to send test notification:', err);
        }
        setTimeout(() => {
          btn.textContent = 'Send test alert';
          btn.disabled = false;
        }, 1200);
      };
    }
  }

  function renderNotificationsList(notifs) {
    const listEl = document.getElementById('npNotifsItemsList');
    const countHint = document.getElementById('npNotifsCountHint');
    if (!listEl) return;

    let rawList = Array.isArray(notifs) ? notifs : [];

    // Filter out stale notifications older than 24 hours and hardware noise
    const cutoffMs = Date.now() - (24 * 60 * 60 * 1000);
    rawList = rawList.filter(n => {
      if (!n) return false;
      const appLower = (n.app || '').toLowerCase();
      const titleLower = (n.title || '').toLowerCase();
      const bodyLower = (n.body || '').toLowerCase();

      // Suppress hardware utility noise (Alienware, Dell Optimizer, SupportAssist)
      if (appLower.includes('alienware') || appLower.includes('awcc') || appLower.includes('dell optimizer') || appLower.includes('supportassist') || appLower.includes('armoury crate')) {
        return false;
      }
      if (titleLower.includes('switching to') && titleLower.includes('preset')) {
        return false;
      }
      if (bodyLower.includes('alienware command center')) {
        return false;
      }

      // Check recency (within last 24h)
      if (n.time) {
        const t = new Date(n.time).getTime();
        if (!isNaN(t) && t < cutoffMs) return false;
      }
      return Boolean((n.title && n.title.trim()) || (n.body && n.body.trim()) || (n.app && n.app.trim()));
    });

    // Deduplicate repeated notifications and compute group totals
    const uniqueMap = new Map();
    const countMap = new Map();

    rawList.forEach(n => {
      const key = `${(n.app || '').trim()}:${(n.title || '').trim()}:${(n.body || '').trim()}`;
      countMap.set(key, (countMap.get(key) || 0) + 1);
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, n);
      }
    });

    // Sort newest first
    currentNotifsList = Array.from(uniqueMap.values()).sort((a, b) => {
      const tA = a.time ? new Date(a.time).getTime() : 0;
      const tB = b.time ? new Date(b.time).getTime() : 0;
      return tB - tA;
    });

    if (currentNotifsList.length === 0) {
      listEl.innerHTML = `
        <div class="np-notifs-empty" id="npNotifsEmptyState">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.35;">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>
          </svg>
          <span>All caught up</span>
        </div>
      `;
      if (countHint) countHint.textContent = '0 notifications';
      bindTestNotifBtn();
      return;
    }

    let unreadCount = 0;
    const cardsHtml = currentNotifsList.map(n => {
      const isRead = readNotifIds.has(String(n.id));
      if (!isRead) unreadCount++;

      const badge = getAppBadgeMeta(n.app, n.title);
      const timeStr = formatRelativeTime(n.time);
      const key = `${(n.app || '').trim()}:${(n.title || '').trim()}:${(n.body || '').trim()}`;
      const groupTotal = countMap.get(key) || 1;
      const countBadgeHtml = groupTotal > 1 ? `<span class="np-notif-count-badge">+${groupTotal}</span>` : '';

      // Clean and sanitize titles
      let rawTitle = (n.title || n.app || 'Notification').trim();
      let rawApp = (n.app || '').trim();
      let displayBody = (n.body || '').trim();

      if (rawTitle.startsWith('💧')) {
        rawTitle = rawTitle.replace(/^💧\s*/, '');
      }
      let displayTitle = rawTitle;
      if (rawTitle.toLowerCase() === 'antigravity — antigravity' || rawTitle.toLowerCase() === 'antigravity - antigravity') {
        displayTitle = 'Antigravity';
      } else if (rawApp && rawTitle.toLowerCase().startsWith(rawApp.toLowerCase() + ' — ') && rawTitle.length > rawApp.length + 3) {
        displayTitle = rawTitle.slice(rawApp.length + 3).trim();
      } else if (rawApp && rawTitle.toLowerCase().startsWith(rawApp.toLowerCase() + ' - ') && rawTitle.length > rawApp.length + 3) {
        displayTitle = rawTitle.slice(rawApp.length + 3).trim();
      }
      const cleanApp = getCleanAppName(rawApp || displayTitle);
      const isPrivateNotif = activeSettings?.liveActivities?.privateNotifications === true;
      const isComm = n.category === 'communication' || /^(whatsapp|telegram|discord|slack|teams|signal|messenger|messages|outlook|mail|phone link|skype)$/i.test(cleanApp);
      if (isPrivateNotif) {
        displayBody = isComm ? 'New message' : 'Notification content hidden';
      } else if (!displayBody) {
        displayBody = cleanApp;
      }

      let iconContent = badge.iconHtml || badge.iconSvg;
      let iconExtraCls = badge.className;
      let avatarStyle = '';
      if (isComm && displayTitle && displayTitle.toLowerCase() !== cleanApp.toLowerCase()) {
        const meta = getNotifIdentityMeta(rawApp, displayTitle, 'communication');
        iconExtraCls += ' is-comm';
        iconContent = `<span class="np-notif-initials">${escapeHtml(meta.initials)}</span>`;
        avatarStyle = `style="background: ${meta.avatarBg} !important; border-color: rgba(255,255,255,0.22) !important;"`;
      }

      return `
        <div class="np-notif-card ${isRead ? 'read' : ''}" data-id="${n.id}">
          <span class="np-notif-unread-dot" title="Unread"></span>
          <div class="np-notif-icon-box ${iconExtraCls}" ${avatarStyle}>
            ${iconContent}
          </div>
          <div class="np-notif-content">
            <div class="np-notif-header">
              <span class="np-notif-title" title="${escapeHtml(displayTitle)}">${escapeHtml(displayTitle)}</span>
              <span class="np-notif-time">${timeStr}</span>
            </div>
            <div class="np-notif-body-row">
              <span class="np-notif-body" title="${escapeHtml(displayBody)}">${escapeHtml(displayBody)}</span>
              ${countBadgeHtml}
            </div>
          </div>
          <button class="np-notif-dismiss-btn" title="Dismiss" aria-label="Dismiss">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      `;
    }).join('');

    listEl.innerHTML = cardsHtml;

    if (countHint) {
      countHint.textContent = unreadCount > 0
        ? `${currentNotifsList.length} notices · ${unreadCount} new`
        : `${currentNotifsList.length} notices`;
    }

    // Bind card dismissal
    listEl.querySelectorAll('.np-notif-card').forEach(card => {
      const dismissCard = (e) => {
        if (e) e.stopPropagation();
        playHapticPop();
        const id = card.dataset.id;
        readNotifIds.add(String(id));
        card.style.opacity = '0';
        card.style.transform = 'translateX(20px)';
        setTimeout(() => {
          card.remove();
          currentNotifsList = currentNotifsList.filter(item => String(item.id) !== String(id));
          if (window.notch?.removeNotification) {
            window.notch.removeNotification(id);
          }
          if (currentNotifsList.length === 0) {
            listEl.innerHTML = `
              <div class="np-notifs-empty" id="npNotifsEmptyState">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.35;">
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>
                </svg>
                <span>All caught up</span>
              </div>
            `;
            if (countHint) countHint.textContent = '0 notifications';
            bindTestNotifBtn();
          } else {
            const unread = currentNotifsList.filter(item => !readNotifIds.has(String(item.id))).length;
            if (countHint) {
              countHint.textContent = unread > 0
                ? `${currentNotifsList.length} notices · ${unread} new`
                : `${currentNotifsList.length} notices`;
            }
          }
        }, 220);
      };

      const dismissBtn = card.querySelector('.np-notif-dismiss-btn');
      if (dismissBtn) {
        dismissBtn.addEventListener('click', dismissCard);
      }
      card.addEventListener('click', dismissCard);
    });
  }

  let lastNotifsLoadTime = 0;
  async function loadNotifications(force = false) {
    const now = Date.now();
    // Cache for 60 seconds unless forced or list is completely empty
    if (!force && lastNotifsLoadTime && (now - lastNotifsLoadTime < 60000) && (currentNotifsList || []).length > 0) {
      renderNotificationsList(currentNotifsList);
      return;
    }
    if (window.notch?.getNotifications) {
      try {
        lastNotifsLoadTime = now;
        const notifs = await window.notch.getNotifications();
        if (Array.isArray(notifs)) {
          // Merge with any in-session live notifications
          const map = new Map();
          notifs.forEach(n => { if (n && n.id) map.set(String(n.id), n); });
          (currentNotifsList || []).forEach(n => {
            if (n && n.id && !map.has(String(n.id))) {
              map.set(String(n.id), n);
            }
          });
          currentNotifsList = Array.from(map.values());
          renderNotificationsList(currentNotifsList);
        }
      } catch (err) {
        console.warn('[MeNotch] Failed to load notifications:', err);
      }
    }
  }
  window.loadNotifications = loadNotifications;

  function handleIncomingNotifItem(notif) {
    if (!notif) return;
    const a = (notif.app || '').toLowerCase();
    const t = (notif.title || '').toLowerCase();
    if (a.includes('alienware') || a.includes('awcc') || t.includes('preset')) return;

    if (!currentNotifsList.some(item => String(item.id) === String(notif.id))) {
      currentNotifsList.unshift(notif);
      renderNotificationsList(currentNotifsList);
    }
  }

  const btnNotifsClearAll = document.getElementById('btnNotifsClearAll');
  if (btnNotifsClearAll) {
    btnNotifsClearAll.addEventListener('click', async () => {
      playHapticPop();
      currentNotifsList = [];
      readNotifIds.clear();
      const notifsList = document.getElementById('npNotifsItemsList');
      if (notifsList) {
        notifsList.innerHTML = `
          <div class="np-notifs-empty" id="npNotifsEmptyState">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="opacity: 0.35;">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>
            </svg>
            <span>All caught up</span>
          </div>
        `;
        bindTestNotifBtn();
      }
      const countHint = document.getElementById('npNotifsCountHint');
      if (countHint) {
        countHint.textContent = '0 notifications';
      }
      if (window.notch?.clearAllNotifications) {
        try {
          await window.notch.clearAllNotifications();
        } catch (err) { }
      }
      triggerNotchToast('copied', 1500, 'Notifications cleared');
    });
  }

  bindTestNotifBtn();

  // Notifications are strictly loaded on-demand when switching to tab-reminders (zero startup lag)

  // NotchPixel Control Center (Image 5: media_1794060533711_590b98de.png)
  const npSliderBrightness = document.getElementById('npSliderBrightness');
  const npBrightnessFill = document.getElementById('npBrightnessFill');
  const npBrightnessVal = document.getElementById('npBrightnessVal');
  let currentBrightnessPct = 71;
  let brightThrottleTimer = null;
  let pendingBrightPct = null;

  function sendBrightnessIpc(pct, isFinal) {
    pendingBrightPct = Math.max(10, Math.min(100, Math.round(pct)));
    if (isFinal) {
      if (brightThrottleTimer) clearTimeout(brightThrottleTimer);
      brightThrottleTimer = null;
      if (window.notch?.systemSetBrightness) {
        window.notch.systemSetBrightness(pendingBrightPct);
      }
      return;
    }
    if (!brightThrottleTimer) {
      brightThrottleTimer = setTimeout(() => {
        brightThrottleTimer = null;
        if (pendingBrightPct !== null && window.notch?.systemSetBrightness) {
          window.notch.systemSetBrightness(pendingBrightPct);
        }
      }, 90);
    }
  }

  const npSliderVolume = document.getElementById('npSliderVolume');
  const npVolumeVertFill = document.getElementById('npVolumeVertFill');
  const npVolumeVertVal = document.getElementById('npVolumeVertVal');
  let currentVolumePct = 78;
  let volThrottleTimer = null;
  let pendingVolPct = null;

  function sendVolumeIpc(pct, isFinal) {
    pendingVolPct = Math.max(0, Math.min(100, Math.round(pct)));
    if (isFinal) {
      if (volThrottleTimer) clearTimeout(volThrottleTimer);
      volThrottleTimer = null;
      if (window.notch?.mediaSetVolume) {
        window.notch.mediaSetVolume(pendingVolPct);
      }
      return;
    }
    if (!volThrottleTimer) {
      volThrottleTimer = setTimeout(() => {
        volThrottleTimer = null;
        if (pendingVolPct !== null && window.notch?.mediaSetVolume) {
          window.notch.mediaSetVolume(pendingVolPct);
        }
      }, 35);
    }
  }

  // Modern Pointer-Captured Zero-Latency Sliders
  function setupVertSlider(sliderEl, fillEl, valEl, onValueChange) {
    if (!sliderEl) return;
    let isDragging = false;

    const computePct = (e) => {
      const rect = sliderEl.getBoundingClientRect();
      const clickY = e.clientY - rect.top;
      const raw = (1 - (clickY / rect.height)) * 100;
      return Math.max(0, Math.min(100, Math.round(raw)));
    };

    const handlePointerMove = (e) => {
      if (!isDragging) return;
      const pct = computePct(e);
      if (fillEl) fillEl.style.height = `${pct}%`;
      if (valEl) valEl.textContent = `${pct}%`;
      onValueChange(pct, false);
    };

    const handlePointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      sliderEl.classList.remove('is-dragging');
      try { sliderEl.releasePointerCapture(e.pointerId); } catch { }
      const pct = computePct(e);
      if (fillEl) fillEl.style.height = `${pct}%`;
      if (valEl) valEl.textContent = `${pct}%`;
      onValueChange(pct, true);
    };

    sliderEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      isDragging = true;
      sliderEl.classList.add('is-dragging');
      try { sliderEl.setPointerCapture(e.pointerId); } catch { }
      const pct = computePct(e);
      if (fillEl) fillEl.style.height = `${pct}%`;
      if (valEl) valEl.textContent = `${pct}%`;
      onValueChange(pct, false);
    });

    sliderEl.addEventListener('pointermove', handlePointerMove);
    sliderEl.addEventListener('pointerup', handlePointerUp);
    sliderEl.addEventListener('pointercancel', handlePointerUp);
  }

  setupVertSlider(npSliderBrightness, npBrightnessFill, npBrightnessVal, (pct, isFinal) => {
    currentBrightnessPct = Math.max(10, pct);
    sendBrightnessIpc(pct, isFinal);
  });

  setupVertSlider(npSliderVolume, npVolumeVertFill, npVolumeVertVal, (pct, isFinal) => {
    currentVolumePct = pct;
    sendVolumeIpc(pct, isFinal);
  });

  function updateMuteTileUI(muted) {
    const muteEl = document.getElementById('npTileMute');
    if (!muteEl) return;
    muteEl.classList.toggle('active', Boolean(muted));
    const sub = muteEl.querySelector('.np-tile-sub');
    const icon = muteEl.querySelector('.np-tile-icon');
    if (sub) sub.textContent = muted ? 'Muted' : 'Sound on';
    if (icon) {
      icon.className = `np-tile-icon ${muted ? 'blue' : 'gray'}`;
      icon.innerHTML = muted
        ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="1" y1="1" x2="23" y2="23"/><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/></svg>`
        : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
    }
  }

  function updateBatteryTileUI() {
    const el = document.getElementById('npTileBattery');
    if (!el) return;
    if (navigator.getBattery) {
      navigator.getBattery().then(battery => {
        const pct = Math.round(battery.level * 100);
        const charging = battery.charging;
        const title = el.querySelector('.np-tile-title');
        const sub = el.querySelector('.np-tile-sub');
        const icon = el.querySelector('.np-tile-icon');
        if (title) title.textContent = `${pct}%`;
        if (sub) sub.textContent = charging ? 'Plugged in' : 'On battery';
        if (icon) icon.className = `np-tile-icon ${charging || pct > 20 ? 'green' : 'gray'}`;
      }).catch(() => { });
    }
  }
  if (navigator.getBattery) {
    navigator.getBattery().then(b => {
      b.addEventListener('levelchange', updateBatteryTileUI);
      b.addEventListener('chargingchange', updateBatteryTileUI);
    }).catch(() => { });
  }

  function syncPowerPlanUI(activePlan) {
    const plan = String(activePlan || '').toLowerCase();
    const pills = document.querySelectorAll('#npPowerModesSegment .np-power-pill');
    pills.forEach(pill => {
      const mode = pill.dataset.mode || pill.textContent.trim().toLowerCase();
      const isActive = (mode === plan) || (plan.includes('perf') && mode === 'performance') || (plan.includes('save') && mode === 'battery') || (plan.includes('bal') && mode === 'balanced');
      pill.classList.toggle('active', Boolean(isActive));
    });
  }

  function refreshSystemControlCenter() {
    // 1. Genuine Volume & Mute
    if (window.notch?.mediaGetVolume) {
      window.notch.mediaGetVolume().then(vol => {
        if (!vol) return;
        if (typeof vol.level === 'number' && !npSliderVolume?.classList.contains('is-dragging')) {
          currentVolumePct = vol.level;
          if (npVolumeVertFill) npVolumeVertFill.style.height = `${vol.level}%`;
          if (npVolumeVertVal) npVolumeVertVal.textContent = `${vol.level}%`;
        }
        if (vol.muted !== undefined) {
          updateMuteTileUI(Boolean(vol.muted));
        }
      }).catch(() => { });
    }

    // 2. Genuine Display Brightness
    if (window.notch?.systemGetBrightness) {
      window.notch.systemGetBrightness().then(b => {
        if (typeof b === 'number' && b >= 0 && !npSliderBrightness?.classList.contains('is-dragging')) {
          currentBrightnessPct = b;
          if (npBrightnessFill) npBrightnessFill.style.height = `${b}%`;
          if (npBrightnessVal) npBrightnessVal.textContent = `${b}%`;
        }
      }).catch(() => { });
    }

    // 3. Genuine Power Plan
    if (window.notch?.systemGetPowerPlan) {
      window.notch.systemGetPowerPlan().then(syncPowerPlanUI).catch(() => { });
    }

    // 4. Live Battery
    updateBatteryTileUI();

    // 5. Network / Radio State
    if (window.notch?.systemGetNetState) {
      window.notch.systemGetNetState().then(updateNetworkTiles).catch(() => { });
    }

    // 6. Night Light State
    if (window.notch?.systemGetNightLightState) {
      window.notch.systemGetNightLightState().then(active => {
        const nlEl = document.getElementById('npTileNightLight');
        if (nlEl) {
          const isAct = Boolean(active);
          nlEl.classList.toggle('active', isAct);
          const sub = nlEl.querySelector('.np-tile-sub');
          const icon = nlEl.querySelector('.np-tile-icon');
          if (sub) sub.textContent = isAct ? 'On' : 'Off';
          if (icon) icon.className = `np-tile-icon ${isAct ? 'blue' : 'gray'}`;
        }
      }).catch(() => { });
    }

    // 7. Focus / DND State
    if (window.notch?.systemGetFocusState) {
      window.notch.systemGetFocusState().then(res => {
        const fcEl = document.getElementById('npTileFocus');
        if (fcEl && res) {
          const isAct = Boolean(res.active);
          fcEl.classList.toggle('active', isAct);
          const sub = fcEl.querySelector('.np-tile-sub');
          const icon = fcEl.querySelector('.np-tile-icon');
          if (sub) sub.textContent = isAct ? '25:00' : 'Off';
          if (icon) icon.className = `np-tile-icon ${isAct ? 'blue' : 'gray'}`;
        }
      }).catch(() => { });
    }
  }
  window.refreshSystemControlCenter = refreshSystemControlCenter;

  // Global Volume listener sync for System Utility panel
  if (window.notch?.onVolumeChanged) {
    window.notch.onVolumeChanged((volData) => {
      if (!volData) return;
      if (typeof volData.level === 'number' && !npSliderVolume?.classList.contains('is-dragging')) {
        currentVolumePct = volData.level;
        if (npVolumeVertFill) npVolumeVertFill.style.height = `${volData.level}%`;
        if (npVolumeVertVal) npVolumeVertVal.textContent = `${volData.level}%`;
      }
      if (volData.muted !== undefined) {
        updateMuteTileUI(Boolean(volData.muted));
      }
    });
  }

  // Quick Action Tiles (Direct In-Place Hardware Controls)
  const quickTiles = [
    { id: 'npTileWifi', name: 'Wi-Fi', target: 'wifi' },
    { id: 'npTileBt', name: 'Bluetooth', target: 'bluetooth' },
    { id: 'npTileNightLight', name: 'Night light', target: 'nightlight' },
    { id: 'npTileFocus', name: 'Focus', target: 'focus' },
    { id: 'npTileMute', name: 'Mute', target: 'mute' },
    { id: 'npTileBattery', name: 'Battery', target: 'battery' }
  ];

  quickTiles.forEach(tile => {
    const el = document.getElementById(tile.id);
    if (!el) return;

    // Right-click convenience: open Windows settings
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (tile.target && window.notch?.systemOpenQuickSetting) {
        window.notch.systemOpenQuickSetting(tile.target);
      }
    });

    el.addEventListener('click', () => {
      playHapticPop();
      const wasActive = el.classList.contains('active');
      const willBeActive = !wasActive;

      if (tile.id === 'npTileWifi') {
        el.classList.toggle('active', willBeActive);
        const sub = el.querySelector('.np-tile-sub');
        const icon = el.querySelector('.np-tile-icon');
        if (sub) sub.textContent = willBeActive ? 'On' : 'Off';
        if (icon) icon.className = `np-tile-icon ${willBeActive ? 'blue' : 'gray'}`;
        if (window.notch?.systemSetRadio) {
          window.notch.systemSetRadio('wifi', willBeActive);
        }
        setTimeout(() => {
          if (window.notch?.systemGetNetState) {
            window.notch.systemGetNetState().then(updateNetworkTiles).catch(() => { });
          }
        }, 800);
      } else if (tile.id === 'npTileBt') {
        el.classList.toggle('active', willBeActive);
        const sub = el.querySelector('.np-tile-sub');
        const icon = el.querySelector('.np-tile-icon');
        if (sub) sub.textContent = willBeActive ? 'On' : 'Off';
        if (icon) icon.className = `np-tile-icon ${willBeActive ? 'blue' : 'gray'}`;
        if (window.notch?.systemSetRadio) {
          window.notch.systemSetRadio('bluetooth', willBeActive);
        }
        setTimeout(() => {
          if (window.notch?.systemGetNetState) {
            window.notch.systemGetNetState().then(updateNetworkTiles).catch(() => { });
          }
        }, 800);
      } else if (tile.id === 'npTileNightLight') {
        el.classList.toggle('active', willBeActive);
        const sub = el.querySelector('.np-tile-sub');
        const icon = el.querySelector('.np-tile-icon');
        if (sub) sub.textContent = willBeActive ? 'On' : 'Off';
        if (icon) icon.className = `np-tile-icon ${willBeActive ? 'blue' : 'gray'}`;
        if (window.notch?.systemToggleNightLight) {
          window.notch.systemToggleNightLight(willBeActive).then(res => {
            if (res && typeof res.active === 'boolean') {
              el.classList.toggle('active', res.active);
              if (sub) sub.textContent = res.active ? 'On' : 'Off';
              if (icon) icon.className = `np-tile-icon ${res.active ? 'blue' : 'gray'}`;
            }
          }).catch(() => { });
        }
      } else if (tile.id === 'npTileMute') {
        const isMutedNow = willBeActive;
        updateMuteTileUI(isMutedNow);
        if (window.notch?.mediaMute) window.notch.mediaMute();
      } else if (tile.id === 'npTileFocus') {
        el.classList.toggle('active', willBeActive);
        const sub = el.querySelector('.np-tile-sub');
        const icon = el.querySelector('.np-tile-icon');
        if (sub) sub.textContent = willBeActive ? '25:00' : 'Off';
        if (icon) icon.className = `np-tile-icon ${willBeActive ? 'blue' : 'gray'}`;
        if (window.notch?.systemToggleFocus) {
          window.notch.systemToggleFocus(willBeActive).then(res => {
            if (res && typeof res.active === 'boolean') {
              el.classList.toggle('active', res.active);
              if (sub) sub.textContent = res.active ? '25:00' : 'Off';
              if (icon) icon.className = `np-tile-icon ${res.active ? 'blue' : 'gray'}`;
            }
          }).catch(() => { });
        }
      } else if (tile.id === 'npTileBattery') {
        if (window.notch?.systemOpenQuickSetting) {
          window.notch.systemOpenQuickSetting('battery');
        }
      }
    });
  });

  // Dynamic Network & Radio State Sync
  function updateNetworkTiles(net) {
    if (!net) return;
    const wifiEl = document.getElementById('npTileWifi');
    if (wifiEl && net.wifi) {
      const isWifiOn = Boolean(net.wifi.on);
      wifiEl.classList.toggle('active', isWifiOn);
      const sub = wifiEl.querySelector('.np-tile-sub');
      const icon = wifiEl.querySelector('.np-tile-icon');
      if (sub) {
        if (!isWifiOn) sub.textContent = 'Off';
        else if (net.wifi.ssid) sub.textContent = net.wifi.ssid;
        else sub.textContent = 'On';
      }
      if (icon) icon.className = `np-tile-icon ${isWifiOn ? 'blue' : 'gray'}`;
    }

    const btEl = document.getElementById('npTileBt');
    if (btEl && net.bt) {
      const isBtOn = Boolean(net.bt.on);
      btEl.classList.toggle('active', isBtOn);
      const sub = btEl.querySelector('.np-tile-sub');
      const icon = btEl.querySelector('.np-tile-icon');
      if (sub) {
        if (!isBtOn) sub.textContent = 'Off';
        else if (Array.isArray(net.bt.devices) && net.bt.devices.length > 0) sub.textContent = net.bt.devices[0];
        else sub.textContent = 'On';
      }
      if (icon) icon.className = `np-tile-icon ${isBtOn ? 'blue' : 'gray'}`;
    }
  }

  if (window.notch?.onNetChanged) {
    window.notch.onNetChanged(updateNetworkTiles);
  }

  // Live Focus countdown sync for System Utility panel
  if (window.notch?.onTimerTick) {
    window.notch.onTimerTick((tick) => {
      const fcEl = document.getElementById('npTileFocus');
      if (fcEl && tick?.focus) {
        const isAct = Boolean(tick.focus.running);
        fcEl.classList.toggle('active', isAct);
        const sub = fcEl.querySelector('.np-tile-sub');
        const icon = fcEl.querySelector('.np-tile-icon');
        if (sub) sub.textContent = isAct ? (tick.focus.formatted || '25:00') : 'Off';
        if (icon) icon.className = `np-tile-icon ${isAct ? 'blue' : 'gray'}`;
      }
    });
  }

  // Power Modes Segmented Control
  const powerPills = document.querySelectorAll('#npPowerModesSegment .np-power-pill');
  powerPills.forEach(pill => {
    pill.addEventListener('click', () => {
      playHapticPop();
      powerPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const mode = pill.dataset.mode || pill.textContent.trim().toLowerCase();
      if (window.notch?.systemSetPowerPlan) {
        window.notch.systemSetPowerPlan(mode).then(res => {
          if (res && res.mode) {
            syncPowerPlanUI(res.mode);
          }
        }).catch(() => { });
      }
    });
  });

  // Initial Control Center Hydration
  refreshSystemControlCenter();

  // ===========================================================================
  // READY FOR CALLS & AUDIO TAB (tab-audio · Apple Gravitas Individual Controls)
  // ===========================================================================
  const btnAudioMicToggle = document.getElementById('btnAudioMicToggle');
  const audioMicSvg = document.getElementById('audioMicSvg');
  const audioMicStateText = document.getElementById('audioMicStateText');
  const audioCallsStatusPill = document.getElementById('audioCallsStatusPill');
  const audioStatusPillLabel = document.getElementById('audioStatusPillLabel');
  const audioSiriWaveform = document.getElementById('audioSiriWaveform');
  const audioOutputSelect = document.getElementById('audioOutputSelect');
  const audioOutputVolumeSlider = document.getElementById('audioOutputVolumeSlider');
  const audioOutputVolumeVal = document.getElementById('audioOutputVolumeVal');
  const audioInputSelect = document.getElementById('audioInputSelect');
  const audioInputGainSlider = document.getElementById('audioInputGainSlider');
  const audioInputGainVal = document.getElementById('audioInputGainVal');
  const btnTestSpeaker = document.getElementById('btnTestSpeaker');
  const btnTestMic = document.getElementById('btnTestMic');
  const btnCheckCamera = document.getElementById('btnCheckCamera');
  const audioCameraModal = document.getElementById('audioCameraModal');
  const btnCloseCameraModal = document.getElementById('btnCloseCameraModal');
  const audioCameraVideo = document.getElementById('audioCameraVideo');
  const cameraStatusOverlay = document.getElementById('cameraStatusOverlay');
  const cameraStatusText = document.getElementById('cameraStatusText');
  const btnToggleCameraMirror = document.getElementById('btnToggleCameraMirror');
  const btnCameraLooksGood = document.getElementById('btnCameraLooksGood');

  let isMicMuted = false;
  let activeMicStream = null;
  let activeAudioCtx = null;
  let activeAnalyser = null;
  let activeGainNode = null;
  let vuAnimFrameId = null;
  let activeCameraStream = null;
  let cachedAudioEndpoints = { playback: [], capture: [] };

  // Update Apple Siri-Style Waveform and Header Privacy Pill
  function updateVuVisualizer(level) {
    const waves = audioSiriWaveform ? audioSiriWaveform.querySelectorAll('.wave-bar') : [];
    if (waves.length > 0) {
      waves.forEach((bar, idx) => {
        if (isMicMuted || level < 4) {
          bar.style.height = '3px';
          bar.classList.remove('active');
          return;
        }
        bar.classList.add('active');
        const multipliers = [0.65, 0.9, 1.3, 0.95, 0.7];
        const mult = multipliers[idx] || 1;
        const barH = Math.min(14, Math.max(3, Math.round((level / 100) * 14 * mult)));
        bar.style.height = barH + 'px';
      });
    }

    if (audioCallsStatusPill && audioStatusPillLabel) {
      if (isMicMuted) {
        audioCallsStatusPill.classList.add('muted');
        audioStatusPillLabel.textContent = 'Mic Muted';
      } else {
        audioCallsStatusPill.classList.remove('muted');
        audioStatusPillLabel.textContent = level > 12 ? 'Listening…' : 'Mic Ready';
      }
    }
  }

  function stopCallAudioLiveVu() {
    if (vuAnimFrameId) {
      cancelAnimationFrame(vuAnimFrameId);
      vuAnimFrameId = null;
    }
    if (activeMicStream) {
      activeMicStream.getTracks().forEach(t => t.stop());
      activeMicStream = null;
    }
    if (activeAudioCtx) {
      try { activeAudioCtx.close(); } catch (err) { }
      activeAudioCtx = null;
    }
    activeAnalyser = null;
    activeGainNode = null;
    updateVuVisualizer(0);
  }

  async function startCallAudioLiveVu() {
    if (currentActiveTabId !== 'tab-audio' || !isExpanded) {
      stopCallAudioLiveVu();
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      if (activeMicStream) return;

      const constraints = { audio: true };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      // Guard against async race: user collapsed notch or switched tabs while getUserMedia was resolving
      if (currentActiveTabId !== 'tab-audio' || !isExpanded) {
        try { stream.getTracks().forEach(t => t.stop()); } catch (_) { }
        return;
      }
      activeMicStream = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        stopCallAudioLiveVu();
        return;
      }
      activeAudioCtx = new AudioCtx();
      const source = activeAudioCtx.createMediaStreamSource(activeMicStream);
      activeGainNode = activeAudioCtx.createGain();
      const gainVal = audioInputGainSlider ? Number(audioInputGainSlider.value) : 85;
      activeGainNode.gain.value = gainVal / 50;

      activeAnalyser = activeAudioCtx.createAnalyser();
      activeAnalyser.fftSize = 64;
      activeAnalyser.smoothingTimeConstant = 0.6;

      source.connect(activeGainNode);
      activeGainNode.connect(activeAnalyser);

      const dataArray = new Uint8Array(activeAnalyser.frequencyBinCount);

      const renderVuLoop = () => {
        if (!activeAnalyser || currentActiveTabId !== 'tab-audio' || !isExpanded) {
          stopCallAudioLiveVu();
          return;
        }
        if (isMicMuted) {
          updateVuVisualizer(0);
        } else {
          activeAnalyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          const scaledLevel = Math.min(100, Math.round((avg / 80) * 100));
          updateVuVisualizer(scaledLevel);
        }
        vuAnimFrameId = requestAnimationFrame(renderVuLoop);
      };
      vuAnimFrameId = requestAnimationFrame(renderVuLoop);
    } catch (err) {
      console.warn('Call live VU meter unavailable:', err);
    }
  }

  function stopCallAudioAndCameraPreview() {
    stopCallAudioLiveVu();
    if (activeCameraStream) {
      activeCameraStream.getTracks().forEach(t => t.stop());
      activeCameraStream = null;
    }
    if (audioCameraVideo) {
      audioCameraVideo.srcObject = null;
    }
    if (audioCameraModal) {
      audioCameraModal.classList.add('hidden');
    }
  }
  window.stopCallAudioAndCameraPreview = stopCallAudioAndCameraPreview;
  window.startCallAudioLiveVu = startCallAudioLiveVu;

  // Toggle Microphone Mute State
  if (btnAudioMicToggle) {
    btnAudioMicToggle.addEventListener('click', () => {
      playHapticPop();
      isMicMuted = !isMicMuted;
      btnAudioMicToggle.classList.toggle('muted', isMicMuted);
      if (audioMicStateText) audioMicStateText.textContent = isMicMuted ? 'Unmute Microphone' : 'Mute Microphone';
      if (audioCallsStatusPill && audioStatusPillLabel) {
        audioCallsStatusPill.classList.toggle('muted', isMicMuted);
        audioStatusPillLabel.textContent = isMicMuted ? 'Mic Muted' : 'Mic Ready';
      }
      if (audioMicSvg) {
        if (isMicMuted) {
          audioMicSvg.innerHTML = '<line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/>';
        } else {
          audioMicSvg.innerHTML = '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>';
        }
      }
      const selectedMicId = audioInputSelect?.value;
      if (selectedMicId && window.notch?.setDeviceMute) {
        window.notch.setDeviceMute('capture', selectedMicId, isMicMuted);
      }
      if (isMicMuted) {
        updateVuVisualizer(0);
      }
    });
  }

  // Populate Real Windows CoreAudio Devices & Volume
  let lastAudioEndpointsQueryTime = 0;
  let cachedAudioEndpointsData = null;

  async function populateCallAudioDevices(incomingData = null, force = false) {
    try {
      let data = incomingData;
      const now = Date.now();
      if (!data && !force && cachedAudioEndpointsData && (now - lastAudioEndpointsQueryTime < 30000)) {
        data = cachedAudioEndpointsData;
      } else if (!data && window.notch?.getAudioDevices) {
        lastAudioEndpointsQueryTime = now;
        data = await window.notch.getAudioDevices();
        cachedAudioEndpointsData = data;
      }
      if (!data) return;

      const playbackList = data.playback || data.devices || [];
      const captureList = data.capture || [];
      cachedAudioEndpoints = { playback: playbackList, capture: captureList };

      const savedOutputId = localStorage.getItem('notch_call_output_device') || data.defaultPlaybackId || data.defaultId;
      const savedInputId = localStorage.getItem('notch_call_input_device') || data.defaultCaptureId;

      // 1. Output Playback Devices
      if (audioOutputSelect && playbackList.length > 0) {
        audioOutputSelect.innerHTML = '';
        let matchedDev = null;

        playbackList.forEach((dev) => {
          const opt = document.createElement('option');
          opt.value = dev.id;
          opt.textContent = dev.name;
          if (dev.id === savedOutputId || (!savedOutputId && dev.isDefault)) {
            opt.selected = true;
            matchedDev = dev;
          }
          audioOutputSelect.appendChild(opt);
        });

        if (!matchedDev && playbackList.length > 0) {
          matchedDev = playbackList.find(d => d.isDefault) || playbackList[0];
          audioOutputSelect.value = matchedDev.id;
        }

        // Reflect real Windows volume on the slider!
        if (matchedDev && matchedDev.volume !== undefined) {
          if (audioOutputVolumeSlider) audioOutputVolumeSlider.value = matchedDev.volume;
          if (audioOutputVolumeVal) audioOutputVolumeVal.textContent = matchedDev.volume + '%';
        }
      }

      // 2. Input Capture (Microphone) Devices
      if (audioInputSelect && captureList.length > 0) {
        audioInputSelect.innerHTML = '';
        let matchedMic = null;

        captureList.forEach((dev) => {
          const opt = document.createElement('option');
          opt.value = dev.id;
          opt.textContent = dev.name;
          if (dev.id === savedInputId || (!savedInputId && dev.isDefault)) {
            opt.selected = true;
            matchedMic = dev;
          }
          audioInputSelect.appendChild(opt);
        });

        if (!matchedMic && captureList.length > 0) {
          matchedMic = captureList.find(d => d.isDefault) || captureList[0];
          audioInputSelect.value = matchedMic.id;
        }

        // Reflect real Windows microphone gain on the slider!
        if (matchedMic && matchedMic.volume !== undefined) {
          if (audioInputGainSlider) audioInputGainSlider.value = matchedMic.volume;
          if (audioInputGainVal) audioInputGainVal.textContent = matchedMic.volume + '%';
        }
      }
    } catch (err) {
      console.warn('Could not populate call audio devices:', err);
    }
  }
  populateCallAudioDevices();
  window.refreshCallAudioEndpoints = populateCallAudioDevices;

  if (window.notch?.onAudioDevicesChanged) {
    window.notch.onAudioDevicesChanged((data) => {
      populateCallAudioDevices(data);
    });
  }

  if (window.notch?.onVolumeChanged) {
    window.notch.onVolumeChanged((volData) => {
      const selectedId = audioOutputSelect?.value;
      const dev = cachedAudioEndpoints.playback.find(d => d.id === selectedId);
      if (dev && dev.isDefault && volData?.level !== undefined) {
        dev.volume = volData.level;
        if (audioOutputVolumeSlider) audioOutputVolumeSlider.value = volData.level;
        if (audioOutputVolumeVal) audioOutputVolumeVal.textContent = volData.level + '%';
      }
    });
  }

  // Handle Output Device Switch
  if (audioOutputSelect) {
    audioOutputSelect.addEventListener('change', async () => {
      const selectedId = audioOutputSelect.value;
      localStorage.setItem('notch_call_output_device', selectedId);
      if (window.notch?.setAudioDevice) {
        await window.notch.setAudioDevice(selectedId);
      }
      const dev = cachedAudioEndpoints.playback.find(d => d.id === selectedId);
      if (dev && dev.volume !== undefined) {
        if (audioOutputVolumeSlider) audioOutputVolumeSlider.value = dev.volume;
        if (audioOutputVolumeVal) audioOutputVolumeVal.textContent = dev.volume + '%';
      }
    });
  }

  // Handle Output Device Volume Slider (Real Windows CoreAudio)
  if (audioOutputVolumeSlider) {
    audioOutputVolumeSlider.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (audioOutputVolumeVal) audioOutputVolumeVal.textContent = val + '%';
      const selectedId = audioOutputSelect?.value;
      if (selectedId && window.notch?.setDeviceVolume) {
        window.notch.setDeviceVolume('render', selectedId, val);
      }
      const dev = cachedAudioEndpoints.playback.find(d => d.id === selectedId);
      if (dev) {
        dev.volume = val;
        if (dev.isDefault && window.notch?.mediaSetVolume) {
          window.notch.mediaSetVolume(val);
          updateHomeVolumeUI(val, false);
        }
      }
    });
  }

  // Handle Input Device Switch
  if (audioInputSelect) {
    audioInputSelect.addEventListener('change', () => {
      const selectedId = audioInputSelect.value;
      localStorage.setItem('notch_call_input_device', selectedId);
      const dev = cachedAudioEndpoints.capture.find(d => d.id === selectedId);
      if (dev && dev.volume !== undefined) {
        if (audioInputGainSlider) audioInputGainSlider.value = dev.volume;
        if (audioInputGainVal) audioInputGainVal.textContent = dev.volume + '%';
      }
      stopCallAudioLiveVu();
      startCallAudioLiveVu();
    });
  }

  // Handle Input Device Gain Slider (Real Windows Microphone Volume)
  if (audioInputGainSlider) {
    audioInputGainSlider.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (audioInputGainVal) audioInputGainVal.textContent = val + '%';
      const selectedId = audioInputSelect?.value;
      if (selectedId && window.notch?.setDeviceVolume) {
        window.notch.setDeviceVolume('capture', selectedId, val);
      }
      const dev = cachedAudioEndpoints.capture.find(d => d.id === selectedId);
      if (dev) dev.volume = val;
      if (activeGainNode) {
        activeGainNode.gain.value = val / 50;
      }
    });
  }

  // Speaker Chime Test (Harmonic Dual-tone Scaled by Individual Volume Slider)
  if (btnTestSpeaker) {
    btnTestSpeaker.addEventListener('click', async (e) => {
      e.stopPropagation();
      playHapticPop();
      btnTestSpeaker.textContent = 'Playing…';
      btnTestSpeaker.classList.add('testing');

      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) throw new Error('AudioContext unsupported');
        const ctx = new AudioCtx();
        const selectedOutputId = audioOutputSelect?.value;
        if (selectedOutputId && typeof ctx.setSinkId === 'function') {
          try { await ctx.setSinkId(selectedOutputId); } catch (err) { }
        }

        const now = ctx.currentTime;
        const volumeFactor = Math.max(0.05, (audioOutputVolumeSlider ? Number(audioOutputVolumeSlider.value) : 80) / 100);

        const playTone = (freq, start, dur, peakGain) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(peakGain * volumeFactor, start + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + dur);
        };

        playTone(523.25, now, 0.32, 0.28); // C5
        playTone(659.25, now + 0.14, 0.48, 0.32); // E5

        setTimeout(() => {
          btnTestSpeaker.textContent = 'Test';
          btnTestSpeaker.classList.remove('testing');
          try { ctx.close(); } catch (e) { }
        }, 1100);
      } catch (err) {
        try { if (typeof ctx !== 'undefined' && ctx && ctx.state !== 'closed') ctx.close(); } catch (e) { }
        btnTestSpeaker.textContent = 'Test';
        btnTestSpeaker.classList.remove('testing');
      }
    });
  }

  // Live Voice Loopback Test (Speak 2.5s -> Play Back to Hear Voice Clarity)
  let isMicLoopbackTesting = false;
  if (btnTestMic) {
    btnTestMic.addEventListener('click', async (e) => {
      e.stopPropagation();
      playHapticPop();

      if (isMicLoopbackTesting) return;
      isMicLoopbackTesting = true;

      if (isMicMuted && btnAudioMicToggle) {
        btnAudioMicToggle.click();
      }

      btnTestMic.textContent = 'Listening…';
      btnTestMic.classList.add('recording');

      try {
        const selectedMicId = audioInputSelect?.value !== 'default' ? audioInputSelect?.value : undefined;
        const testStream = await navigator.mediaDevices.getUserMedia({
          audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true
        });

        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
        const mediaRecorder = mimeType ? new MediaRecorder(testStream, { mimeType }) : new MediaRecorder(testStream);
        const audioChunks = [];

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) audioChunks.push(event.data);
        };

        mediaRecorder.onstop = async () => {
          testStream.getTracks().forEach(t => t.stop());
          btnTestMic.classList.remove('recording');
          btnTestMic.classList.add('testing');
          btnTestMic.textContent = 'Playing back…';

          const audioBlob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
          const audioUrl = URL.createObjectURL(audioBlob);
          const playbackAudio = new Audio(audioUrl);
          const vol = (audioOutputVolumeSlider ? Number(audioOutputVolumeSlider.value) : 80) / 100;
          playbackAudio.volume = Math.max(0.1, Math.min(1.0, vol));

          if (audioOutputSelect?.value && typeof playbackAudio.setSinkId === 'function') {
            try { await playbackAudio.setSinkId(audioOutputSelect.value); } catch (e) { }
          }

          let urlRevoked = false;
          const revokeOnce = () => {
            if (urlRevoked) return;
            urlRevoked = true;
            try { URL.revokeObjectURL(audioUrl); } catch {}
          };

          playbackAudio.onended = () => {
            btnTestMic.textContent = 'Crystal clear ✓';
            btnTestMic.classList.remove('testing');
            revokeOnce();
            setTimeout(() => {
              btnTestMic.textContent = 'Test';
              isMicLoopbackTesting = false;
            }, 1800);
          };

          playbackAudio.onerror = () => {
            btnTestMic.textContent = 'OK ✓';
            btnTestMic.classList.remove('testing');
            revokeOnce();
            setTimeout(() => {
              btnTestMic.textContent = 'Test';
              isMicLoopbackTesting = false;
            }, 1500);
          };

          try {
            await playbackAudio.play();
          } catch (playErr) {
            btnTestMic.textContent = 'Mic OK ✓';
            btnTestMic.classList.remove('testing');
            revokeOnce();
            setTimeout(() => {
              btnTestMic.textContent = 'Test';
              isMicLoopbackTesting = false;
            }, 1500);
          }
        };

        mediaRecorder.start();
        setTimeout(() => {
          if (mediaRecorder.state === 'recording') {
            mediaRecorder.stop();
          }
        }, 2400);

      } catch (err) {
        btnTestMic.classList.remove('recording');
        btnTestMic.textContent = 'Test';
        isMicLoopbackTesting = false;
      }
    });
  }

  // Camera Live Preview Modal
  if (btnCheckCamera) {
    btnCheckCamera.addEventListener('click', async (e) => {
      e.stopPropagation();
      playHapticPop();

      if (!audioCameraModal) {
        if (window.notch?.systemOpenQuickSetting) {
          window.notch.systemOpenQuickSetting('camera');
        }
        return;
      }

      audioCameraModal.classList.remove('hidden');
      if (cameraStatusOverlay) cameraStatusOverlay.classList.remove('hidden');
      if (cameraStatusText) cameraStatusText.textContent = 'Starting camera preview…';

      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia not supported');
        activeCameraStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 360 } }
        });

        if (audioCameraVideo) {
          audioCameraVideo.srcObject = activeCameraStream;
          await audioCameraVideo.play();
          if (cameraStatusOverlay) cameraStatusOverlay.classList.add('hidden');
        }
      } catch (camErr) {
        console.warn('Camera preview error:', camErr);
        if (cameraStatusText) {
          cameraStatusText.textContent = 'Camera blocked or unavailable. Opening settings…';
        }
        if (window.notch?.systemOpenQuickSetting) {
          window.notch.systemOpenQuickSetting('camera');
        }
        setTimeout(() => {
          stopCallAudioAndCameraPreview();
        }, 2200);
      }
    });
  }

  if (btnToggleCameraMirror && audioCameraVideo) {
    btnToggleCameraMirror.addEventListener('click', () => {
      playHapticPop();
      const isUnmirrored = audioCameraVideo.classList.toggle('unmirrored');
      btnToggleCameraMirror.textContent = isUnmirrored ? 'Mirror: Off' : 'Mirror: On';
    });
  }

  if (btnCloseCameraModal) {
    btnCloseCameraModal.addEventListener('click', () => {
      playHapticPop();
      stopCallAudioAndCameraPreview();
    });
  }

  if (btnCameraLooksGood) {
    btnCameraLooksGood.addEventListener('click', () => {
      playHapticPop();
      stopCallAudioAndCameraPreview();
    });
  }

  if (homeVolumeSlider) {
    homeVolumeSlider.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      updateHomeVolumeUI(val, false);
      if (window.notch?.mediaSetVolume) {
        window.notch.mediaSetVolume(val);
      }
    });
  }

  if (btnHomeVolumeMute) {
    btnHomeVolumeMute.addEventListener('click', () => {
      playHapticPop();
      if (window.notch?.mediaMute) {
        window.notch.mediaMute();
      }
    });
  }

  // Audio Output Switcher (Headphones / Speakers Switcher)
  const btnAudioOutputToggle = document.getElementById('btnAudioOutputToggle');
  const audioOutputSvg = document.getElementById('audioOutputSvg');
  const audioOutputName = document.getElementById('audioOutputName');
  let currentAudioDevices = [];
  let currentDefaultAudioId = '';

  function renderAudioEndpointUI(info) {
    if (!info) return;
    currentAudioDevices = Array.isArray(info.devices) ? info.devices : [];
    currentDefaultAudioId = info.defaultId || '';

    const activeDev = currentAudioDevices.find(d => d.id === currentDefaultAudioId) ||
      currentAudioDevices.find(d => d.isDefault) ||
      currentAudioDevices[0];

    if (!activeDev) {
      if (audioOutputName) audioOutputName.textContent = 'Audio';
      return;
    }

    const devName = (activeDev.name || 'Audio').trim();
    const isHeadphone = /headphone|earphone|headset|airwave|buds|airpods/i.test(devName) ||
      /headphone|earphone|headset|airwave|buds|airpods/i.test(activeDev.sub || '');

    if (audioOutputName) {
      let displayName = devName;
      if (devName.length > 12) {
        displayName = devName.replace(/Intel\(R\)|High Definition Audio|Audio Device|HD Audio Driver/gi, '').trim() || devName;
      }
      audioOutputName.textContent = displayName;
    }

    if (btnAudioOutputToggle) {
      btnAudioOutputToggle.title = `Current: ${activeDev.name}${activeDev.sub ? ' (' + activeDev.sub + ')' : ''} - Click to switch output`;
    }

    if (audioOutputSvg) {
      if (isHeadphone) {
        audioOutputSvg.innerHTML = '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>';
      } else {
        audioOutputSvg.innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
      }
    }
  }

  if (window.notch?.onAudioDevicesChanged) {
    window.notch.onAudioDevicesChanged((data) => {
      renderAudioEndpointUI(data);
    });
  }

  if (window.notch?.getAudioDevices) {
    window.notch.getAudioDevices().then((res) => {
      if (res) renderAudioEndpointUI(res);
    }).catch(() => { });
  }

  if (btnAudioOutputToggle) {
    btnAudioOutputToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (!currentAudioDevices || currentAudioDevices.length <= 1) return;
      const curIdx = currentAudioDevices.findIndex(d => d.id === currentDefaultAudioId);
      const nextIdx = (curIdx + 1) % currentAudioDevices.length;
      const targetDev = currentAudioDevices[nextIdx];
      if (targetDev && window.notch?.setAudioDevice) {
        currentDefaultAudioId = targetDev.id;
        renderAudioEndpointUI({ defaultId: targetDev.id, devices: currentAudioDevices });
        window.notch.setAudioDevice(targetDev.id);
      }
    });
  }

  document.querySelectorAll('.vol-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      playHapticPop();
      const val = Number(btn.dataset.vol);
      updateHomeVolumeUI(val, false);
      if (window.notch?.mediaSetVolume) {
        window.notch.mediaSetVolume(val);
      }
    });
  });

  // Fetch initial volume on startup
  if (window.notch?.mediaGetVolume) {
    window.notch.mediaGetVolume().then(v => {
      if (v) updateHomeVolumeUI(v.level, v.muted);
    }).catch(() => { });
  }

  // Mouse wheel scroll on header volume group
  const headerVolumeGroup = document.getElementById('headerVolumeGroup');
  if (headerVolumeGroup && homeVolumeSlider) {
    headerVolumeGroup.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 3 : -3;
      const current = Number(homeVolumeSlider.value) || 50;
      const next = Math.max(0, Math.min(100, current + delta));
      updateHomeVolumeUI(next, false);
      if (window.notch?.mediaSetVolume) {
        window.notch.mediaSetVolume(next);
      }
    }, { passive: false });
  }

  // Home Card 1 View Switcher: Media / Screen Time Usage
  const btnSwitchMediaView = document.getElementById('btnSwitchMediaView');
  const btnSwitchUsageView = document.getElementById('btnSwitchUsageView');
  const cardViewMedia = document.getElementById('cardViewMedia');
  const cardViewUsage = document.getElementById('cardViewUsage');

  if (btnSwitchMediaView && btnSwitchUsageView && cardViewMedia && cardViewUsage) {
    btnSwitchMediaView.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      btnSwitchMediaView.classList.add('active');
      btnSwitchUsageView.classList.remove('active');
      cardViewMedia.classList.remove('hidden');
      cardViewUsage.classList.add('hidden');
    });

    btnSwitchUsageView.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      btnSwitchUsageView.classList.add('active');
      btnSwitchMediaView.classList.remove('active');
      cardViewUsage.classList.remove('hidden');
      cardViewMedia.classList.add('hidden');
      if (typeof updateScreenTime === 'function') updateScreenTime();
    });
  }

  const pillMusicVisualizer = document.getElementById('pillMusicVisualizer');
  if (pillMusicVisualizer) {
    pillMusicVisualizer.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMusicPlay();
    });
    pillMusicVisualizer.addEventListener('mousedown', (e) => e.stopPropagation());
  }

  // Event Duration Helper for Live Activities
  function getEventDurationMs() {
    const durStr = activeSettings?.eventDuration || '3s';
    if (durStr === '2s') return 2000;
    if (durStr === '5s') return 5000;
    return 3000;
  }

  // Timers quick toggle in resting notch
  const pillTimerToggleBtn = document.getElementById('pillTimerToggleBtn');
  if (pillTimerToggleBtn) {
    pillTimerToggleBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      playHapticPop();
      const s = await window.notch.getTimerState();
      if (s?.focus?.running) {
        await window.notch.pauseFocus();
        userActivityState.isFocusing = false;
        previousNotchMode = 'resting';
        if (currentNotchMode === 'timer') {
          setNotchMode(liveMediaState?.playing ? 'music' : 'resting');
        }
      } else {
        await window.notch.startFocus(activeFocusPreset || 25);
      }
    });
  }

  const pillSlotTimer = document.getElementById('pillSlotTimer');
  if (pillSlotTimer) {
    pillSlotTimer.addEventListener('click', (e) => {
      if (e.target.closest('#pillTimerToggleBtn') || e.target.closest('.pill-timer-circle-btn') || e.target.closest('.pill-ctrl-btn')) return;
      window.notch.expand();
      switchTab('tab-tools');
      const subBtn = document.querySelector('.tools-subnav .subnav-btn[data-sub="focus"]');
      if (subBtn) subBtn.click();
    });
  }

  const pillSlotMessage = document.getElementById('pillSlotMessage');
  if (pillSlotMessage) {
    pillSlotMessage.addEventListener('click', () => {
      playHapticPop();
      window.notch.openSettings('activities');
    });
  }

  const pillSlotMusic = document.getElementById('pillSlotMusic');
  if (pillSlotMusic) {
    pillSlotMusic.addEventListener('click', (e) => {
      if (e.target.closest('.pill-ctrl-btn')) return;
      window.notch.expand();
      switchTab('tab-home');
    });
  }

  // Helper: Apply custom message data to notch DOM & CSS vars
  function applyCustomMessageData(msg) {
    if (!msg) return;
    const p1 = document.getElementById('pillMsgPart1');
    const p2 = document.getElementById('pillMsgPart2');
    const icon = document.getElementById('pillMsgIcon');
    const sep = document.getElementById('pillMsgSep');

    if (p1) p1.textContent = msg.part1 !== undefined ? msg.part1 : (msg.text || 'Back in 10');
    if (p2) p2.textContent = msg.part2 !== undefined ? msg.part2 : 'grabbing chai';
    if (icon) icon.textContent = msg.icon !== undefined ? msg.icon : '☕';
    if (sep) sep.style.display = (msg.part1 && msg.part2) ? 'inline' : 'none';

    const c1 = msg.color1 || '#34d399';
    const c2 = msg.color2 || '#c084fc';
    document.documentElement.style.setProperty('--msg-c1', c1);
    document.documentElement.style.setProperty('--msg-c2', c2);
  }

  if (window.notch?.onNotchMessageUpdated) {
    window.notch.onNotchMessageUpdated((data) => {
      applyCustomMessageData(data);
    });
  }

  if (window.notch?.onSetNotchMode) {
    window.notch.onSetNotchMode((mode, opts) => {
      if (mode === 'message') {
        const dur = (opts && opts.duration) ? opts.duration : 4000;
        triggerNotchToast('message', dur);
      } else {
        setNotchMode(mode);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Notification Toasts (Copied · Image/Text, Screenshot saved, Device connected)
  // ---------------------------------------------------------------------------
  let toastTimer = null;

  function isTransientMode(m) {
    return ['copied', 'screenshot', 'device', 'volume', 'message', 'chai', 'notification', 'download'].includes(m);
  }

  function getPersistentNotchMode() {
    if (liveMediaState?.playing) return 'music';
    if (userActivityState?.isFocusing && activeSettings?.liveActivities?.runningTimers !== false) return 'timer';
    return 'resting';
  }

  function dismissNotchToast() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (currentNotchMode === 'notification' || currentNotchMode === 'download') {
      return;
    }
    if (previousNotchMode === 'timer' && !userActivityState?.isFocusing) {
      previousNotchMode = 'resting';
    }
    const target = (!previousNotchMode || isTransientMode(previousNotchMode)) ? getPersistentNotchMode() : previousNotchMode;
    previousNotchMode = 'resting';
    setNotchMode(target);
    const pillSlotCopied = document.getElementById('pillSlotCopied');
    if (pillSlotCopied && target !== 'copied') pillSlotCopied.classList.add('hidden');
    const pillSlotScreenshot = document.getElementById('pillSlotScreenshot');
    if (pillSlotScreenshot && target !== 'screenshot') pillSlotScreenshot.classList.add('hidden');
    const pillSlotDevice = document.getElementById('pillSlotDevice');
    if (pillSlotDevice && target !== 'device') pillSlotDevice.classList.add('hidden');
    notchContainer.classList.remove('mode-copied', 'mode-screenshot', 'mode-device');
    applyVisibilityState();
  }
  window.dismissNotchToast = dismissNotchToast;

  function triggerNotchToast(mode, duration, label = '') {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    const dur = Math.max(1600, Number(duration) || getEventDurationMs() || 3000);
    if (label) {
      if (mode === 'copied') {
        const pillCopiedType = document.getElementById('pillCopiedType');
        if (pillCopiedType) pillCopiedType.textContent = typeof label === 'string' ? label : (label.text || 'Copied');
      } else if (mode === 'message') {
        if (typeof label === 'object') {
          applyCustomMessageData(label);
        } else {
          const p1 = document.getElementById('pillMsgPart1');
          if (p1) p1.textContent = label;
        }
      }
    }
    if (!isTransientMode(currentNotchMode)) {
      previousNotchMode = currentNotchMode;
    } else if (!previousNotchMode || isTransientMode(previousNotchMode)) {
      previousNotchMode = getPersistentNotchMode();
    }
    setNotchMode(mode);
    toastTimer = setTimeout(() => {
      dismissNotchToast();
    }, dur);
  }
  window.triggerNotchToast = triggerNotchToast;

  const pillSlotCopied = document.getElementById('pillSlotCopied');
  if (pillSlotCopied) {
    pillSlotCopied.title = 'Click to dismiss';
    pillSlotCopied.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      dismissNotchToast();
    });
  }

  const pillSlotScreenshot = document.getElementById('pillSlotScreenshot');
  if (pillSlotScreenshot) {
    pillSlotScreenshot.title = 'Click to dismiss';
    pillSlotScreenshot.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      dismissNotchToast();
    });
  }

  const pillSlotDevice = document.getElementById('pillSlotDevice');
  if (pillSlotDevice) {
    pillSlotDevice.title = 'Click to dismiss';
    pillSlotDevice.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      dismissNotchToast();
    });
  }

  function showToast(msg, duration = 1500) {
    if (typeof triggerNotchToast === 'function') {
      triggerNotchToast('copied', duration, msg);
    }
  }
  window.showToast = showToast;

  // ---------------------------------------------------------------------------
  // Native Incoming Windows & App Notification Listener
  // Expands notch into Dynamic Island Notification with Authentic App Logos
  // ---------------------------------------------------------------------------
  function getAppVisuals(appName = '') {
    const norm = String(appName || '').toLowerCase();

    // 1. WhatsApp (Green squircle badge with crisp white handset matching Reference Image 1)
    if (norm.includes('whatsapp')) {
      return {
        color: '#25D366',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none">
            <path d="M6.62 10.79c1.44 2.83 3.76 5.15 6.59 6.59l2.2-2.2c.28-.28.67-.36 1.02-.25 1.12.37 2.32.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" fill="#ffffff"/>
          </svg>`
      };
    }

    // 2. Snipping Tool / Screenshot (Dark squircle badge with blue scissor/snip tool)
    if (norm.includes('snip') || norm.includes('screenshot') || norm.includes('screensketch')) {
      return {
        color: '#0078D4',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none">
            <rect x="2" y="2" width="20" height="20" rx="4.5" fill="#202023" stroke="rgba(255,255,255,0.18)" stroke-width="1.2"/>
            <rect x="5.5" y="5.5" width="9" height="9" rx="1.5" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="2 1.5"/>
            <circle cx="15.5" cy="15.5" r="1.5" fill="#38bdf8"/>
            <path d="M9 13l5 2M9 13l5-2" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
          </svg>`
      };
    }

    // 3. Google Chrome
    if (norm.includes('chrome')) {
      return {
        color: '#EA4335',
        iconHtml: `
          <svg viewBox="0 0 48 48" width="22" height="22">
            <circle cx="24" cy="24" r="20" fill="#EA4335"/>
            <path fill="#4CAF50" d="M24 44c8.4 0 15.6-5.2 18.5-12.7L29.6 19.4c-.9 1.4-2.1 2.6-3.6 3.4L15.3 40.5C17.9 42.7 20.8 44 24 44z"/>
            <path fill="#FFC107" d="M44 24c0-1.8-.2-3.6-.7-5.3L27.4 18.7c-1.7 0-3.3.6-4.6 1.6l10.7 18.5C39.6 35.8 44 30.4 44 24z"/>
            <path fill="#EA4335" d="M24 4C14.7 4 6.9 10.3 4.6 18.8l12.8 7.4c.5-1.6 1.6-3 3-3.8L31.1 5C28.8 4.3 26.5 4 24 4z"/>
            <circle cx="24" cy="24" r="9.5" fill="#FFFFFF"/>
            <circle cx="24" cy="24" r="7.5" fill="#1976D2"/>
          </svg>`
      };
    }

    // 4. Discord
    if (norm.includes('discord')) {
      return {
        color: '#5865F2',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <rect width="24" height="24" rx="5.5" fill="#5865F2" />
            <path d="M19.3 5.3a14.7 14.7 0 0 0-3.6-1.1.1.1 0 0 0-.1.05c-.16.29-.34.66-.46.96a13.6 13.6 0 0 0-4.1 0 7.8 7.8 0 0 0-.46-.96.1.1 0 0 0-.1-.05 14.7 14.7 0 0 0-3.6 1.1.1.1 0 0 0-.05.04C4.6 8.7 3.9 12 4.2 15.3a.1.1 0 0 0 .04.08 14.8 14.8 0 0 0 4.5 2.3.1.1 0 0 0 .12-.04c.35-.47.65-.98.92-1.51a.1.1 0 0 0-.06-.14 9.7 9.7 0 0 1-1.4-.67.1.1 0 0 1 0-.17c.1-.07.19-.15.28-.22a.1.1 0 0 1 .1-.01c2.9 1.3 6.1 1.3 9 0a.1.1 0 0 1 .1.01c.1.08.2.15.29.23a.1.1 0 0 1 0 .16 9.6 9.6 0 0 1-1.4.67.1.1 0 0 0-.06.14c.27.53.58 1.04.92 1.51a.1.1 0 0 0 .12.04 14.8 14.8 0 0 0 4.5-2.3.1.1 0 0 0 .04-.08c.4-3.8-.7-7.1-2.4-10a.1.1 0 0 0-.05-.05zM8.5 13.5c-.8 0-1.5-.7-1.5-1.6 0-.9.7-1.6 1.5-1.6.9 0 1.6.7 1.5 1.6 0 .9-.6 1.6-1.5 1.6zm7 0c-.8 0-1.5-.7-1.5-1.6 0-.9.7-1.6 1.5-1.6.9 0 1.6.7 1.5 1.6 0 .9-.6 1.6-1.5 1.6z" fill="#ffffff" />
          </svg>`
      };
    }

    // 5. Antigravity Agent (Dedicated Clean Developer Terminal Vector Mark)
    if (norm.includes('antigravity')) {
      return {
        color: '#38bdf8',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="3" width="20" height="18" rx="4"/>
            <path d="M7 8l4 4-4 4"/>
            <path d="M13 16h4"/>
          </svg>`
      };
    }

    // 6. Visual Studio Code
    if (norm.includes('code') || norm.includes('studio') || norm.includes('vscode')) {
      return {
        color: '#007ACC',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none">
            <path d="M17.5 2 L7.5 9.5 L3.5 6.5 L2 7.5 L5 12 L2 16.5 L3.5 17.5 L7.5 14.5 L17.5 22 L22 20 V4 Z" fill="#007ACC"/>
            <path d="M17.5 6.5 L10 12 L17.5 17.5 Z" fill="#ffffff" fill-opacity="0.9"/>
          </svg>`
      };
    }

    // 6. Slack
    if (norm.includes('slack')) {
      return {
        color: '#4A154B',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <rect width="24" height="24" rx="5.5" fill="#4A154B"/>
            <path d="M6 10a1.5 1.5 0 0 1 1.5-1.5h1.5v3H7.5A1.5 1.5 0 0 1 6 10zm3-3a1.5 1.5 0 0 1 3 0v4.5a1.5 1.5 0 0 1-3 0V7zm5-1a1.5 1.5 0 0 1 1.5 1.5v1.5h-3V7.5A1.5 1.5 0 0 1 14 6zm-1 7a1.5 1.5 0 0 1 0-3h4.5a1.5 1.5 0 0 1 0 3H13z" fill="#36C5F0"/>
            <circle cx="7.5" cy="6" r="1.5" fill="#E01E5A"/>
            <circle cx="17.5" cy="7.5" r="1.5" fill="#ECB22E"/>
            <circle cx="16" cy="17.5" r="1.5" fill="#2EB67D"/>
            <circle cx="6" cy="16" r="1.5" fill="#36C5F0"/>
          </svg>`
      };
    }

    // 7. Telegram
    if (norm.includes('telegram')) {
      return {
        color: '#2AABEE',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <circle cx="12" cy="12" r="11" fill="#2AABEE" />
            <path d="M5.4 11.6l11.4-4.4c.5-.2 1 .1.8.7l-1.9 9.1c-.1.6-.7.8-1.2.5l-3.3-2.4-1.6 1.5c-.2.2-.4.3-.7.3l.2-3.4 6.2-5.6c.3-.2-.1-.4-.4-.2l-7.7 4.9-3.3-1c-.7-.2-.7-.7.2-1z" fill="#ffffff" />
          </svg>`
      };
    }

    // 8. Spotify
    if (norm.includes('spotify')) {
      return {
        color: '#1DB954',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="22" height="22">
            <circle cx="12" cy="12" r="11" fill="#1ed760"/>
            <path d="M6.8 9.2c3.5-.9 7.6-.6 10.5 1" stroke="#000" stroke-width="2.2" stroke-linecap="round" fill="none"/>
            <path d="M7.6 12c2.8-.7 6.1-.5 8.5.8" stroke="#000" stroke-width="1.8" stroke-linecap="round" fill="none"/>
            <path d="M8.3 14.8c2.2-.6 4.8-.4 6.8.6" stroke="#000" stroke-width="1.5" stroke-linecap="round" fill="none"/>
          </svg>`
      };
    }

    // 9. Outlook / Mail
    if (norm.includes('mail') || norm.includes('outlook')) {
      return {
        color: '#0078D4',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <rect x="2" y="3.5" width="20" height="17" rx="4.5" fill="#0078D4" />
            <path d="M3 6.5l9 6.5 9-6.5" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            <rect x="2" y="3.5" width="20" height="17" rx="4.5" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
          </svg>`
      };
    }

    // 10. Microsoft Edge
    if (norm.includes('edge')) {
      return {
        color: '#0078D7',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <path d="M12 2a10 10 0 1 0 10 10c0-1.5-.3-3-.9-4.3-.8 2.2-2.7 3.8-5.1 3.8-3 0-5.5-2.5-5.5-5.5 0-1.8.9-3.4 2.3-4.4C12.5 2 12.2 2 12 2z" fill="#0078D7" />
            <path d="M18.5 7.5C17.5 4.3 14.5 2 11 2 6 2 2 6 2 11c0 2.2.8 4.2 2.1 5.8 1.4-2.8 4.3-4.8 7.7-4.8 2.5 0 4.8 1.1 6.4 2.8.2-.7.3-1.5.3-2.3z" fill="#00C7F2" />
          </svg>`
      };
    }

    // 11. Windows System / Settings / Defender / Security
    if (norm.includes('system') || norm.includes('windows') || norm.includes('defender') || norm.includes('security') || norm.includes('setting')) {
      return {
        color: '#0078D4',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <rect x="2.5" y="2.5" width="8.5" height="8.5" rx="1.5" fill="#0078D4"/>
            <rect x="13" y="2.5" width="8.5" height="8.5" rx="1.5" fill="#0078D4"/>
            <rect x="2.5" y="13" width="8.5" height="8.5" rx="1.5" fill="#0078D4"/>
            <rect x="13" y="13" width="8.5" height="8.5" rx="1.5" fill="#0078D4"/>
          </svg>`
      };
    }

    // 12. File Explorer
    if (norm.includes('explorer')) {
      return {
        color: '#0284c7',
        iconHtml: `
          <svg viewBox="0 0 24 24" width="22" height="22">
            <path d="M3 6.5C3 5.67 3.67 5 4.5 5H9.5l2 2h7.5c.83 0 1.5.67 1.5 1.5V9H3V6.5z" fill="#0284c7"/>
            <rect x="2" y="8.5" width="20" height="11.5" rx="2.5" fill="#f59e0b"/>
            <path d="M4 11.5h16v1.2H4V11.5z" fill="#ffffff" fill-opacity="0.35"/>
          </svg>`
      };
    }

    // 13. MeNotch
    if (norm.includes('menotch') || norm.includes('notch')) {
      return {
        color: '#38bdf8',
        iconHtml: `<img src="../assets/brand/mark-128.png" alt="MeNotch" style="width:22px;height:22px;border-radius:5.5px;object-fit:contain;" />`
      };
    }

    // Clean Apple-calibrated vector emblem fallback (no emojis)
    return {
      color: '#38bdf8',
      iconHtml: `
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
          <rect width="24" height="24" rx="5.5" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
          <path d="M12 5a4.5 4.5 0 0 0-4.5 4.5v3.2l-1.3 1.8h11.6l-1.3-1.8V9.5A4.5 4.5 0 0 0 12 5z" fill="#38bdf8" fill-opacity="0.9"/>
          <path d="M10.2 16.5a1.8 1.8 0 0 0 3.6 0" stroke="#38bdf8" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`
    };
  }

  let notifTimers = [];
  let notifDismissTimer = null;
  let notifReturnTimer = null;
  const notifQueue = [];
  const recentNotifFingerprints = new Map();

  function clearAllNotifTimers() {
    if (notifDismissTimer) {
      clearTimeout(notifDismissTimer);
      notifDismissTimer = null;
    }
    if (notifReturnTimer) {
      clearTimeout(notifReturnTimer);
      notifReturnTimer = null;
    }
    notifTimers.forEach(t => clearTimeout(t));
    notifTimers = [];
  }

  function queueNotifTimer(fn, ms) {
    const t = setTimeout(() => {
      notifTimers = notifTimers.filter(item => item !== t);
      fn();
    }, ms);
    notifTimers.push(t);
    return t;
  }

  function resetNotchPetToIdle() {
    // Pure Gravitas Dynamic Island Notification does not use mascot visor
  }

  function dismissNotificationNow() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    clearAllNotifTimers();
    playHapticPop();

    if (notifQueue.length > 0) {
      const nextNotif = notifQueue.shift();
      notchContainer.classList.remove('notif-seq-return');
      displayIncomingNotification(nextNotif, true);
      return;
    }

    // Stage: Dynamic Island Return transition (snappy fade + immediate spring shrink)
    notchContainer.classList.add('notif-seq-return');
    notifReturnTimer = setTimeout(() => {
      notifReturnTimer = null;
      notchContainer.classList.remove('notif-seq-alert', 'notif-seq-reaction', 'notif-seq-transition', 'notif-seq-active', 'notif-seq-return', 'notif-stage-appear', 'notif-stage-expanded');
      if (previousNotchMode === 'timer' && !userActivityState?.isFocusing) {
        previousNotchMode = 'resting';
      }
      const target = (!previousNotchMode || isTransientMode(previousNotchMode)) ? getPersistentNotchMode() : previousNotchMode;
      previousNotchMode = 'resting';
      springW.setSpec(0.19, 0.96);
      springH.setSpec(0.19, 0.96);
      setNotchMode(target);
      applyVisibilityState();
      window.notch?.setNotificationState?.(false);
      window.notch?.dismissNotification?.();
    }, 50);
  }

  function getCleanAppName(appName) {
    if (!appName) return 'SYSTEM';
    const s = String(appName).trim();
    const lower = s.toLowerCase();
    if (lower.includes('visual studio code') || lower === 'code' || lower.includes('vscode')) return 'VS Code';
    if (lower.includes('whatsapp')) return 'WhatsApp';
    if (lower.includes('telegram')) return 'Telegram';
    if (lower.includes('slack')) return 'Slack';
    if (lower.includes('discord')) return 'Discord';
    if (lower.includes('chrome')) return 'Chrome';
    if (lower.includes('edge')) return 'Edge';
    if (lower.includes('firefox')) return 'Firefox';
    if (lower.includes('spotify')) return 'Spotify';
    if (lower.includes('terminal') || lower.includes('powershell') || lower.includes('cmd')) return 'Terminal';
    if (lower.includes('explorer')) return 'Explorer';
    if (lower.includes('snipping') || lower.includes('screensketch')) return 'Snipping Tool';
    if (lower.includes('notepad')) return 'Notepad';
    if (lower.includes('calculator')) return 'Calculator';
    if (lower.includes('outlook')) return 'Outlook';
    if (lower.includes('teams')) return 'Teams';
    let clean = s.replace(/\.exe$/i, '').replace(/[\(\[].*?[\)\]]/g, '').trim();
    return clean || 'SYSTEM';
  }

  let activeNotifBurstKey = '';
  let activeNotifBurstCount = 1;
  let activeNotifBurstTs = 0;

  function getNotifIdentityMeta(app, senderOrTitle, categoryHint) {
    const clean = getCleanAppName(app || '');
    const lowerApp = clean.toLowerCase();
    const isComm = categoryHint === 'communication' || /^(whatsapp|telegram|discord|slack|teams|signal|messenger|messages|outlook|mail|phone link|skype)$/i.test(lowerApp);
    const label = String(senderOrTitle || clean || 'U').replace(/[^\p{L}\p{N}\s]/gu, '').trim();
    const parts = label.split(/\s+/).filter(Boolean);
    const initials = parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : (label.slice(0, 2) || clean.slice(0, 2) || 'N').toUpperCase();
    let hash = 0;
    const key = label || lowerApp;
    for (let i = 0; i < key.length; i++) hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;
    const hues = [205, 162, 265, 332, 26, 188, 224];
    const hue = hues[Math.abs(hash) % hues.length];
    return {
      isComm,
      initials,
      avatarBg: `linear-gradient(145deg, hsl(${hue}, 64%, 44%), hsl(${(hue + 18) % 360}, 62%, 34%))`
    };
  }

  function displayIncomingNotification(notif, fromQueue = false) {
    if (!notif) return;
    if (activeSettings?.liveActivities?.systemNotifications === false) return;

    const app = notif.app || 'Windows System';
    const visuals = getAppVisuals(app);
    const cleanApp = getCleanAppName(app);
    let title = (notif.title || '').replace(/^💧\s*/, '').trim();
    title = title.replace(/^(.+?)\s*[—–-]\s*\1$/i, '$1').trim();
    if (cleanApp && title.toLowerCase().startsWith(cleanApp.toLowerCase() + ' — ')) {
      title = title.slice(cleanApp.length + 3).trim();
    } else if (cleanApp && title.toLowerCase().startsWith(cleanApp.toLowerCase() + ' - ')) {
      title = title.slice(cleanApp.length + 3).trim();
    }
    let body = (notif.body || '').trim();

    const isTitleRedundant = (!title || title.toLowerCase() === cleanApp.toLowerCase() || title.toLowerCase() === app.toLowerCase());
    const senderText = isTitleRedundant ? '' : title;
    const burstKey = `${cleanApp.toLowerCase()}|${senderText.toLowerCase()}`;
    const fp = `${notif.id || ''}|${burstKey}|${body}`;
    const nowTs = Date.now();

    const notifDescText = document.getElementById('notifDescText');
    const notifRepeatPill = document.getElementById('notifRepeatPill');
    const idMeta = getNotifIdentityMeta(app, senderText || cleanApp, notif.category);
    const isPrivateNotif = activeSettings?.liveActivities?.privateNotifications === true;
    const displayBody = isPrivateNotif
      ? (idMeta.isComm ? 'New message' : 'Notification content hidden')
      : (body || (!senderText ? 'New notification' : cleanApp));

    const notifAutoDismissMs = Math.max(2000, Math.min(10000, Number(
      activeSettings?.liveActivities?.notifDurationMs
      || activeSettings?.eventDurationMs
      || 5000
    )));

    if (!fromQueue) {
      const lastSeenTs = recentNotifFingerprints.get(fp) || 0;
      if (nowTs - lastSeenTs < 2500) return;
      recentNotifFingerprints.set(fp, nowTs);
      if (recentNotifFingerprints.size > 40) {
        const firstKey = recentNotifFingerprints.keys().next().value;
        recentNotifFingerprints.delete(firstKey);
      }

      // Coalesce burst notifications from same app + sender in-place when active
      if (currentNotchMode === 'notification' && !isExpanded && !notchContainer.classList.contains('notif-seq-return') && activeNotifBurstKey === burstKey && (nowTs - activeNotifBurstTs) < 8000) {
        activeNotifBurstCount++;
        activeNotifBurstTs = nowTs;
        if (notifDescText) {
          notifDescText.textContent = displayBody;
          notifDescText.title = displayBody;
        }
        if (notifRepeatPill) {
          notifRepeatPill.textContent = String(activeNotifBurstCount);
          notifRepeatPill.classList.remove('hidden');
        }
        if (notifDismissTimer) clearTimeout(notifDismissTimer);
        notifDismissTimer = setTimeout(() => {
          notifDismissTimer = null;
          if (currentNotchMode === 'notification' && !notchContainer.matches(':hover')) {
            dismissNotificationNow();
          }
        }, notifAutoDismissMs);
        return;
      }

      if (isExpanded || (currentNotchMode === 'notification' && !notchContainer.classList.contains('notif-seq-return'))) {
        const existingIdx = notifQueue.findIndex(q => getCleanAppName(q.app || '').toLowerCase() === cleanApp.toLowerCase() && (q.title || '').trim().toLowerCase() === title.toLowerCase());
        if (existingIdx !== -1) {
          notifQueue[existingIdx] = { ...notif, _repeatCount: (notifQueue[existingIdx]._repeatCount || 1) + 1 };
        } else if (notifQueue.length < 5) {
          notifQueue.push(notif);
        }
        return;
      }
    }

    activeNotifBurstKey = burstKey;
    activeNotifBurstCount = notif._repeatCount || 1;
    activeNotifBurstTs = nowTs;

    const notifAppName = document.getElementById('notifAppName');
    const notifMetaDot1 = document.getElementById('notifMetaDot1');
    const notifTitleText = document.getElementById('notifTitleText');
    const notifMetaDot2 = document.getElementById('notifMetaDot2');
    const notifMetaTime = document.getElementById('notifMetaTime');
    const notifBodyRow = document.getElementById('notifBodyRow');
    const notifBadgeBox = document.getElementById('notifBadgeBox');
    const notifBadgeIcon = document.getElementById('notifBadgeIcon');
    const notifBadgeAppCorner = document.getElementById('notifBadgeAppCorner');
    const notifPetStage = document.getElementById('notifPetStage');
    const notifDismissBtn = document.getElementById('notifDismissBtn');

    if (notifDismissBtn && !notifDismissBtn._bound) {
      notifDismissBtn._bound = true;
      notifDismissBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dismissNotificationNow();
      });
    }

    const accentColor = visuals.color || '#38bdf8';
    notchContainer.style.setProperty('--notif-accent-color', accentColor);
    notchContainer.style.removeProperty('--notif-accent-glow');

    if (notifPetStage) notifPetStage.style.display = 'none';

    if (notifBadgeBox && notifBadgeIcon) {
      if (idMeta.isComm && senderText) {
        notifBadgeBox.classList.add('is-comm');
        notifBadgeBox.style.background = idMeta.avatarBg;
        notifBadgeBox.style.borderColor = 'rgba(255, 255, 255, 0.24)';
        notifBadgeIcon.innerHTML = `<span>${escapeHtml(idMeta.initials)}</span>`;
        if (notifBadgeAppCorner) {
          notifBadgeAppCorner.innerHTML = visuals.iconHtml;
          notifBadgeAppCorner.style.background = accentColor;
          notifBadgeAppCorner.classList.remove('hidden');
        }
      } else {
        notifBadgeBox.classList.remove('is-comm');
        notifBadgeBox.style.background = 'rgba(255, 255, 255, 0.10)';
        notifBadgeBox.style.borderColor = accentColor ? `${accentColor}44` : 'rgba(255, 255, 255, 0.14)';
        notifBadgeIcon.innerHTML = visuals.iconHtml;
        if (notifBadgeAppCorner) {
          notifBadgeAppCorner.classList.add('hidden');
          notifBadgeAppCorner.innerHTML = '';
        }
      }
    }

    if (notifRepeatPill) {
      if (activeNotifBurstCount > 1) {
        notifRepeatPill.textContent = String(activeNotifBurstCount);
        notifRepeatPill.classList.remove('hidden');
      } else {
        notifRepeatPill.classList.add('hidden');
      }
    }

    // Row 1 hierarchy: for communication, Sender first or clean Title-case App + Sender · now
    if (notifAppName) notifAppName.textContent = cleanApp;

    if (senderText) {
      if (notifTitleText) {
        notifTitleText.textContent = senderText;
        notifTitleText.title = senderText;
        notifTitleText.style.display = 'inline';
      }
      if (notifMetaDot1) notifMetaDot1.style.display = 'inline';
    } else {
      if (notifTitleText) notifTitleText.style.display = 'none';
      if (notifMetaDot1) notifMetaDot1.style.display = 'none';
    }

    if (notifMetaDot2) notifMetaDot2.style.display = 'inline';
    if (notifMetaTime) notifMetaTime.textContent = 'now';

    if (notifDescText) {
      notifDescText.textContent = displayBody;
      notifDescText.title = displayBody;
    }
    if (notifBodyRow) notifBodyRow.style.display = displayBody ? 'flex' : 'none';

    function measureNotifText(text, font) {
      if (!text) return 0;
      try {
        if (!window._notifMeasureCanvas) window._notifMeasureCanvas = document.createElement('canvas');
        const ctx = window._notifMeasureCanvas.getContext('2d');
        ctx.font = font;
        return ctx.measureText(text).width || 0;
      } catch (e) {
        return text.length * 7;
      }
    }

    const row1Str = `${cleanApp} · ${senderText ? senderText + ' · ' : ''}now`;
    const row1W = measureNotifText(row1Str, '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", sans-serif');
    const row2W = displayBody ? measureNotifText(displayBody, '400 12px -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", sans-serif') : 0;
    const contentTextW = Math.max(row1W, row2W);

    const targetWidth = Math.min(476, Math.max(308, Math.round(contentTextW + 114)));

    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    clearAllNotifTimers();
    notchContainer.classList.remove('notif-seq-alert', 'notif-seq-reaction', 'notif-seq-transition', 'notif-seq-return', 'notif-stage-expanded');
    notchContainer.classList.add('notif-seq-active', 'notif-stage-appear');
    notchContainer.dataset.uiState = 'notification';

    currentNotifTargetWidth = targetWidth;
    window.notch?.setNotificationState?.(true, targetWidth, 46);

    if (currentNotchMode !== 'notification') {
      previousNotchMode = isTransientMode(currentNotchMode) ? (isTransientMode(previousNotchMode) ? getPersistentNotchMode() : previousNotchMode) : currentNotchMode;
      setNotchMode('notification');
    } else {
      startContourTransition();
    }
    queueNotifTimer(() => {
      if (currentNotchMode === 'notification' && !isExpanded) {
        notchContainer.classList.remove('notif-stage-appear');
        notchContainer.classList.add('notif-stage-expanded');
      }
    }, 45);
    playHapticPop();

    const scheduleAutoDismiss = (delayMs = notifAutoDismissMs) => {
      if (notifDismissTimer) clearTimeout(notifDismissTimer);
      notifDismissTimer = setTimeout(() => {
        notifDismissTimer = null;
        if (currentNotchMode === 'notification' && !notchContainer.matches(':hover')) {
          dismissNotificationNow();
        }
      }, delayMs);
    };

    if (!notchContainer._notifHoverBound) {
      notchContainer._notifHoverBound = true;
      notchContainer.addEventListener('mouseenter', () => {
        if (currentNotchMode === 'notification' && notifDismissTimer) {
          clearTimeout(notifDismissTimer);
          notifDismissTimer = null;
        }
      });
      notchContainer.addEventListener('mouseleave', () => {
        if (currentNotchMode === 'notification' && !notifDismissTimer) {
          notifDismissTimer = setTimeout(() => {
            notifDismissTimer = null;
            if (currentNotchMode === 'notification') dismissNotificationNow();
          }, 2200);
        }
      });
    }

    scheduleAutoDismiss(notifAutoDismissMs);
  }
  window.__displayIncomingNotification = displayIncomingNotification;
  window.__dismissNotificationNow = dismissNotificationNow;
  window.__renderNotificationsList = renderNotificationsList;
  window.__setNotchMode = setNotchMode;

  if (window.notch?.onIncomingNotification) {
    window.notch.onIncomingNotification((notif) => {
      displayIncomingNotification(notif);
      if (typeof handleIncomingNotifItem === 'function') {
        handleIncomingNotifItem(notif);
      }
    });
  }

  if (window.notch?.onNotificationsList) {
    window.notch.onNotificationsList((list) => {
      if (typeof renderNotificationsList === 'function') {
        renderNotificationsList(list);
      }
    });
  }

  if (window.notch?.onNotificationsCleared) {
    window.notch.onNotificationsCleared(() => {
      if (typeof readNotifIds !== 'undefined' && readNotifIds?.clear) {
        readNotifIds.clear();
      }
      if (typeof renderNotificationsList === 'function') {
        renderNotificationsList([]);
      }
    });
  }

  // Dynamic Island click-to-dismiss & hover-pause
  const pillSlotNotification = document.getElementById('pillSlotNotification');
  if (pillSlotNotification) {
    pillSlotNotification.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentNotchMode === 'notification') {
        dismissNotificationNow();
      }
    });
    pillSlotNotification.addEventListener('mouseenter', () => {
      if (currentNotchMode === 'notification' && notifDismissTimer) {
        clearTimeout(notifDismissTimer);
        notifDismissTimer = null;
      }
    });
    pillSlotNotification.addEventListener('mouseleave', () => {
      if (currentNotchMode === 'notification' && !notifDismissTimer) {
        notifDismissTimer = setTimeout(() => {
          if (currentNotchMode === 'notification') {
            dismissNotificationNow();
          }
          notifDismissTimer = null;
        }, 3200);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Universal Browser Downloads (Apple Dynamic Island Live Activity — Matte, Zero Glow)
  // Displays real Downloaded / Total size, exact %, circular progress ring & speed
  // ---------------------------------------------------------------------------
  const pillSlotDownload = document.getElementById('pillSlotDownload');
  const downloadBadgeBox = document.getElementById('downloadBadgeBox');
  const downloadRingProgress = document.getElementById('downloadRingProgress');
  const downloadIconArrow = document.getElementById('downloadIconArrow');
  const downloadIconCheck = document.getElementById('downloadIconCheck');
  const downloadFilenameText = document.getElementById('downloadFilenameText');
  const downloadSizeText = document.getElementById('downloadSizeText');
  const downloadProgressRow = document.getElementById('downloadProgressRow');
  const downloadBarFill = document.getElementById('downloadBarFill');
  const downloadPercentText = document.getElementById('downloadPercentText');
  const downloadCompleteSub = document.getElementById('downloadCompleteSub');

  const restingDownloadIndicator = document.getElementById('restingDownloadIndicator');
  const restingDownloadSparks = document.getElementById('restingDownloadSparks');
  const restingDownloadGlyph = document.getElementById('restingDownloadGlyph');

  const DOWNLOAD_RING_CIRCUMFERENCE = 59.69;
  let downloadToastTimer = null;
  let downloadSparksTimeout = null;
  let isDownloadCompleted = false;

  function formatDownloadBytes(bytes) {
    if (!bytes || bytes <= 0) return '';
    if (bytes >= 1024 * 1024 * 1024) {
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
    }
    if (bytes >= 1024 * 1024) {
      const mb = bytes / (1024 * 1024);
      return mb >= 100 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
    }
    if (bytes >= 1024) {
      return `${Math.round(bytes / 1024)} KB`;
    }
    return `${bytes} B`;
  }

  function formatDownloadSpeed(bps) {
    if (!bps || bps < 1024) return '';
    if (bps >= 1024 * 1024) {
      return `${(bps / (1024 * 1024)).toFixed(1)} MB/s`;
    }
    return `${Math.round(bps / 1024)} KB/s`;
  }

  function formatDownloadFilename(fname, maxLen = 24) {
    if (!fname) return 'Downloading…';
    const clean = String(fname).trim();
    if (clean.length <= maxLen) return clean;
    const dotIdx = clean.lastIndexOf('.');
    const hasExt = dotIdx > 0 && (clean.length - dotIdx) <= 6;
    if (hasExt) {
      const ext = clean.slice(dotIdx);
      const keepStart = Math.max(6, maxLen - ext.length - 1);
      return `${clean.slice(0, keepStart)}…${ext}`;
    }
    return `${clean.slice(0, maxLen - 1)}…`;
  }

  function setDownloadRingPercent(percent) {
    if (!downloadRingProgress) return;
    if (percent === null || percent === undefined) {
      downloadRingProgress.style.strokeDashoffset = `${(DOWNLOAD_RING_CIRCUMFERENCE * 0.72).toFixed(2)}`;
    } else {
      const clamped = Math.max(0, Math.min(100, Number(percent)));
      const offset = DOWNLOAD_RING_CIRCUMFERENCE * (1 - clamped / 100);
      downloadRingProgress.style.strokeDashoffset = `${offset.toFixed(2)}`;
    }
  }

  function showDownloadProgress(data) {
    if (activeSettings?.liveActivities?.browserDownloads === false) return;
    isDownloadCompleted = false;

    if (downloadToastTimer) {
      clearTimeout(downloadToastTimer);
      downloadToastTimer = null;
    }

    // Switch notch into dedicated Apple Download Live Activity mode
    if (currentNotchMode !== 'notification' && currentNotchMode !== 'download') {
      if (!isTransientMode(currentNotchMode)) previousNotchMode = currentNotchMode;
      setNotchMode('download');
    }

    notchContainer.classList.add('download-active');
    notchContainer.classList.remove('download-complete');

    // Reveal if tucked or hidden so user sees active download
    if (notchContainer.classList.contains('vis-hidden') || notchContainer.classList.contains('vis-minimal')) {
      notchContainer.classList.add('state-revealed');
    }

    // Real byte telemetry & exact percentage
    const downloadedBytes = Number(data?.size) || 0;
    const totalBytes = Number(data?.totalBytes) || 0;
    const speedBps = Number(data?.speedBps) || 0;

    let percent = null;
    let isIndeterminate = true;
    if (data?.percent !== undefined && data.percent !== null && !Number.isNaN(Number(data.percent))) {
      percent = Math.min(99, Math.max(1, Math.round(Number(data.percent))));
      isIndeterminate = false;
    } else if (totalBytes > 0 && downloadedBytes > 0) {
      percent = Math.min(99, Math.max(1, Math.round((downloadedBytes / totalBytes) * 100)));
      isIndeterminate = false;
    }

    applyDownloadEdgeProgress(percent || 0);

    // Update badge & circular progress ring
    if (downloadBadgeBox) downloadBadgeBox.classList.remove('completed');
    if (downloadIconArrow) downloadIconArrow.classList.remove('hidden');
    if (downloadIconCheck) downloadIconCheck.classList.add('hidden');
    setDownloadRingPercent(isIndeterminate ? null : percent);

    // Row 1: Smart truncated filename (extension preserved) + live Downloaded / Total (or speed)
    const fname = data?.filename || '';
    const dlStr = formatDownloadBytes(downloadedBytes);
    const totalStr = formatDownloadBytes(totalBytes);
    const speedStr = formatDownloadSpeed(speedBps);

    if (downloadFilenameText) {
      downloadFilenameText.textContent = formatDownloadFilename(fname, 24);
      downloadFilenameText.title = fname || 'Downloading';
    }
    if (downloadSizeText) {
      if (totalBytes > 0 && dlStr) {
        downloadSizeText.textContent = `${dlStr} / ${totalStr}`;
      } else if (dlStr && speedStr) {
        downloadSizeText.textContent = `${dlStr} · ${speedStr}`;
      } else if (dlStr) {
        downloadSizeText.textContent = dlStr;
      } else {
        downloadSizeText.textContent = 'Starting…';
      }
    }

    // Row 2: Matte progress bar + exact percentage readout
    if (downloadProgressRow) downloadProgressRow.classList.remove('hidden');
    if (downloadCompleteSub) downloadCompleteSub.classList.add('hidden');

    if (downloadBarFill) {
      downloadBarFill.classList.remove('completed');
      if (isIndeterminate) {
        downloadBarFill.classList.add('indeterminate');
      } else {
        downloadBarFill.classList.remove('indeterminate');
        downloadBarFill.style.width = `${percent}%`;
      }
    }
    if (downloadPercentText) {
      downloadPercentText.classList.remove('completed');
      downloadPercentText.textContent = isIndeterminate ? (speedStr || 'Active') : `${percent}%`;
    }

    window.notch?.setDownloadState?.(true);
  }

  function showDownloadComplete(data) {
    if (activeSettings?.liveActivities?.browserDownloads === false) return;
    isDownloadCompleted = true;

    if (downloadToastTimer) {
      clearTimeout(downloadToastTimer);
      downloadToastTimer = null;
    }
    if (downloadSparksTimeout) {
      clearTimeout(downloadSparksTimeout);
      downloadSparksTimeout = null;
    }

    if (currentNotchMode !== 'notification' && currentNotchMode !== 'download') {
      if (!isTransientMode(currentNotchMode)) previousNotchMode = currentNotchMode;
      setNotchMode('download');
    }

    notchContainer.classList.add('download-active', 'download-complete');
    applyDownloadEdgeProgress(100);

    // Apple Matte Emerald Completion State (Zero Neon)
    if (downloadBadgeBox) downloadBadgeBox.classList.add('completed');
    if (downloadIconArrow) downloadIconArrow.classList.add('hidden');
    if (downloadIconCheck) downloadIconCheck.classList.remove('hidden');
    setDownloadRingPercent(100);

    const fname = data?.filename || '';
    const finalSizeStr = formatDownloadBytes(Number(data?.size) || Number(data?.totalBytes) || 0);
    if (downloadFilenameText) {
      downloadFilenameText.textContent = fname ? formatDownloadFilename(fname, 26) : 'Download Complete';
      downloadFilenameText.title = fname || 'Download Complete';
    }
    if (downloadSizeText) {
      downloadSizeText.textContent = finalSizeStr || 'Done';
    }
    if (downloadProgressRow) downloadProgressRow.classList.add('hidden');
    if (downloadCompleteSub) downloadCompleteSub.classList.remove('hidden');
    if (downloadBarFill) {
      downloadBarFill.classList.remove('indeterminate');
      downloadBarFill.classList.add('completed');
      downloadBarFill.style.width = '100%';
    }
    if (downloadPercentText) {
      downloadPercentText.classList.add('completed');
      downloadPercentText.textContent = '100%';
    }

    playHapticPop();
    window.notch?.setDownloadState?.(true);

    // Auto dismiss after 3.5s
    downloadToastTimer = setTimeout(() => {
      resetDownloadUI();
    }, 3500);
  }

  function resetDownloadUI() {
    if (downloadToastTimer) {
      clearTimeout(downloadToastTimer);
      downloadToastTimer = null;
    }
    if (downloadSparksTimeout) {
      clearTimeout(downloadSparksTimeout);
      downloadSparksTimeout = null;
    }
    notchContainer.classList.remove('download-active', 'download-complete');
    applyDownloadEdgeProgress(0);
    setDownloadRingPercent(0);

    if (downloadBadgeBox) downloadBadgeBox.classList.remove('completed');
    if (downloadIconArrow) downloadIconArrow.classList.remove('hidden');
    if (downloadIconCheck) downloadIconCheck.classList.add('hidden');
    if (downloadProgressRow) downloadProgressRow.classList.remove('hidden');
    if (downloadCompleteSub) downloadCompleteSub.classList.add('hidden');

    if (restingDownloadIndicator) {
      restingDownloadIndicator.classList.add('hidden');
      if (restingDownloadGlyph) restingDownloadGlyph.classList.remove('hidden');
      if (restingDownloadSparks) restingDownloadSparks.classList.remove('celebrating', 'hidden');
    }

    applyPetActivityState();
    applyVisibilityState();

    if (currentNotchMode === 'download') {
      if (previousNotchMode === 'timer' && !userActivityState?.isFocusing) {
        previousNotchMode = 'resting';
      }
      const target = (!previousNotchMode || isTransientMode(previousNotchMode)) ? getPersistentNotchMode() : previousNotchMode;
      previousNotchMode = 'resting';
      setNotchMode(target);
    }

    window.notch?.setDownloadState?.(false);
  }

  function handleDownloadCancelled() {
    resetDownloadUI();
  }

  if (window.notch?.onDownloadProgress) {
    window.notch.onDownloadProgress((data) => {
      showDownloadProgress(data);
    });
  }

  if (window.notch?.onDownloadComplete) {
    window.notch.onDownloadComplete((data) => {
      showDownloadComplete(data);
    });
  }

  if (window.notch?.onDownloadCancelled) {
    window.notch.onDownloadCancelled(() => {
      handleDownloadCancelled();
    });
  }

  // Click on resting download indicator opens Downloads folder
  if (restingDownloadIndicator) {
    restingDownloadIndicator.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      window.notch?.openDownloadsFolder?.();
      if (isDownloadCompleted) {
        resetDownloadUI();
      }
    });
  }

  // Hover-pause for download notification
  if (pillSlotDownload) {
    pillSlotDownload.addEventListener('mouseenter', () => {
      if (downloadToastTimer) {
        clearTimeout(downloadToastTimer);
        downloadToastTimer = null;
      }
    });

    pillSlotDownload.addEventListener('mouseleave', () => {
      if (isDownloadCompleted && !downloadToastTimer) {
        downloadToastTimer = setTimeout(() => {
          resetDownloadUI();
        }, 1800);
      }
    });

    // Clicking the download pill opens the Downloads folder
    pillSlotDownload.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      window.notch?.openDownloadsFolder?.();
      if (isDownloadCompleted) {
        resetDownloadUI();
      }
    });
  }

  if (window.notch?.onCopiedToast) {
    window.notch.onCopiedToast((item) => {
      if (!item) return;
      if (activeSettings?.liveActivities?.clipboard === false) return;
      const isImage = item.type === 'image';
      const pillCopiedType = document.getElementById('pillCopiedType');
      if (pillCopiedType) {
        if (activeSettings?.liveActivities?.hideCopiedText !== false) {
          pillCopiedType.textContent = isImage ? 'Image' : (item.type === 'url' ? 'Link' : 'Text');
        } else {
          const raw = String(item.text || item.content || '').trim().replace(/\s+/g, ' ');
          pillCopiedType.textContent = isImage ? 'Image' : (raw.length > 18 ? raw.slice(0, 16) + '...' : (raw || 'Text'));
        }
      }
      triggerNotchToast('copied', getEventDurationMs());
      triggerPetReaction('happy', 2600);
    });
  }

  if (window.notch?.onVolumeChanged) {
    window.notch.onVolumeChanged((vol) => {
      if (!vol) return;
      const volLevel = Math.max(0, Math.min(100, Math.round(Number(vol.level || 0))));
      const pillVolumeBar = document.getElementById('pillVolumeBar');
      const pillVolumeValue = document.getElementById('pillVolumeValue');
      const pillVolumeIconBox = document.getElementById('pillVolumeIconBox');

      if (pillVolumeBar) pillVolumeBar.style.width = `${volLevel}%`;
      if (pillVolumeValue) pillVolumeValue.textContent = vol.muted ? 'Muted' : `${volLevel}%`;

      if (pillVolumeIconBox) {
        if (vol.muted || volLevel === 0) {
          pillVolumeIconBox.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11 5L6 9H2v6h4l5 4V5z"/>
              <line x1="22" y1="9" x2="16" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <line x1="16" y1="9" x2="22" y2="15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          `;
        } else if (volLevel < 35) {
          pillVolumeIconBox.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11 5L6 9H2v6h4l5 4V5z"/>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          `;
        } else {
          pillVolumeIconBox.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11 5L6 9H2v6h4l5 4V5z"/>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          `;
        }
      }

      updateHomeVolumeUI(volLevel, vol.muted);
      if (activeSettings?.liveActivities?.volume !== false) {
        triggerNotchToast('volume', getEventDurationMs());
      }
    });
  }

  if (window.notch?.onScreenshotToast) {
    window.notch.onScreenshotToast((data) => {
      displayIncomingNotification({
        app: 'Snipping Tool',
        title: data?.title || 'Screenshot copied to clipboard',
        body: data?.body || 'Automatically saved to screenshots folder.'
      });
      triggerPetReaction('happy', 2600);
    });
  }

  if (window.notch?.onDeviceToast) {
    window.notch.onDeviceToast((device) => {
      if (device?.name) {
        const pillDeviceName = document.getElementById('pillDeviceName');
        if (pillDeviceName) pillDeviceName.textContent = device.name;
      }
      triggerNotchToast('device', getEventDurationMs());
    });
  }

  // ---------------------------------------------------------------------------
  // 17. Helpers
  // ---------------------------------------------------------------------------
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatTimeAgo(timestamp) {
    if (!timestamp) return '';
    const diff = Math.floor((Date.now() - timestamp) / 1000);
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return `${Math.floor(diff / 3600)}h ago`;
  }

  function formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  // =============================================================================
  // TWOCODE SIGNATURE INTEGRATIONS (100% Free Lifetime Founder Unlocked)
  // =============================================================================

  // 1. Synced Live Lyrics (LRCLIB + NetEase)
  let activeSongLyrics = null;
  let activeSongPositionMs = 0;
  let lyricsTimer = null;
  const pillMusicLyrics = document.getElementById('pillMusicLyrics');
  const pillMusicLyricsText = document.getElementById('pillMusicLyricsText');
  const pillMusicArtist = document.getElementById('pillMusicArtist');

  function updateLyricsLine(posMs) {
    if (!activeSongLyrics || !activeSongLyrics.lines || activeSongLyrics.lines.length === 0) {
      if (pillMusicLyrics) pillMusicLyrics.classList.add('hidden');
      if (pillMusicArtist) pillMusicArtist.classList.remove('hidden');
      return;
    }
    let currentLine = activeSongLyrics.lines[0]?.text || '';
    for (let i = 0; i < activeSongLyrics.lines.length; i++) {
      if (posMs >= activeSongLyrics.lines[i].timeMs) {
        currentLine = activeSongLyrics.lines[i].text;
      } else {
        break;
      }
    }
    if (pillMusicLyricsText && currentLine) {
      pillMusicLyricsText.textContent = currentLine;
      if (pillMusicLyrics) pillMusicLyrics.classList.remove('hidden');
      if (pillMusicArtist) pillMusicArtist.classList.add('hidden');
    } else {
      if (pillMusicLyrics) pillMusicLyrics.classList.add('hidden');
      if (pillMusicArtist) pillMusicArtist.classList.remove('hidden');
    }
  }

  function ensureLyricsTimerState() {
    const hasLyrics = Boolean(activeSongLyrics && activeSongLyrics.lines && activeSongLyrics.lines.length > 0);
    if (liveMediaState?.playing && hasLyrics) {
      if (!lyricsTimer) {
        lyricsTimer = setInterval(() => {
          activeSongPositionMs += 500;
          updateLyricsLine(activeSongPositionMs);
        }, 500);
      }
    } else if (lyricsTimer) {
      clearInterval(lyricsTimer);
      lyricsTimer = null;
    }
  }

  if (window.notch?.onLyricsUpdate) {
    window.notch.onLyricsUpdate((lyrics) => {
      activeSongLyrics = lyrics;
      if (lyrics && lyrics.lines && lyrics.lines.length > 0) {
        updateLyricsLine(activeSongPositionMs);
      } else {
        if (pillMusicLyrics) pillMusicLyrics.classList.add('hidden');
        if (pillMusicArtist) pillMusicArtist.classList.remove('hidden');
      }
      ensureLyricsTimerState();
    });
  }

  let mediaSettleTimer = null;
  if (window.notch?.onMediaChanged) {
    window.notch.onMediaChanged((media) => {
      if (!media) return;

      const acts = activeSettings?.liveActivities || {};
      if (acts.nowPlaying === false) {
        if (liveMediaState) liveMediaState.playing = false;
        if (liveMediaState) updateMusicUI();
        if (currentNotchMode === 'music') setNotchMode('resting');
        return;
      }

      // Check browser media filter
      const appName = String(media.app || '').toLowerCase();
      const isBrowser = appName.includes('chrome') || appName.includes('edge') || appName.includes('brave') ||
        appName.includes('firefox') || appName.includes('opera') || appName.includes('vivaldi') || appName.includes('arc');
      if (isBrowser && acts.browserMedia === false) {
        if (liveMediaState) liveMediaState.playing = false;
        if (liveMediaState) updateMusicUI();
        if (currentNotchMode === 'music') setNotchMode('resting');
        return;
      }

      liveMediaState = {
        active: !!media.active,
        title: media.title || '',
        artist: media.artist || '',
        album: media.album || '',
        playing: !!media.playing,
        duration: media.duration || 0,
        position: media.position || 0,
        art: media.art || media.thumbnail || null
      };

      updateMusicUI();

      if (Number.isFinite(media.positionMs)) {
        activeSongPositionMs = media.positionMs;
        updateLyricsLine(activeSongPositionMs);
      }
      if (media.playing) {
        userActivityState.isPlayingMusic = true;
        applyPetActivityState();
        ensureLyricsTimerState();

        // Live Activity: Automatically expand closed notch into Music Mode
        if (mediaSettleTimer) {
          clearTimeout(mediaSettleTimer);
          mediaSettleTimer = null;
        }
        if (!isExpanded && !isTransitionActive && currentNotchMode !== 'music' && currentNotchMode !== 'notification' && currentNotchMode !== 'download' && currentNotchMode !== 'volume' && currentNotchMode !== 'copied' && currentNotchMode !== 'screenshot' && currentNotchMode !== 'device') {
          setNotchMode('music');
        }
      } else {
        userActivityState.isPlayingMusic = false;
        applyPetActivityState();
        if (lyricsTimer) {
          clearInterval(lyricsTimer);
          lyricsTimer = null;
        }

        // Live Activity: When paused or stopped, settle back after event duration
        if (currentNotchMode === 'music' && !mediaSettleTimer) {
          mediaSettleTimer = setTimeout(() => {
            if (!liveMediaState.playing && currentNotchMode === 'music') {
              if (userActivityState.isFocusing && acts.runningTimers !== false) {
                setNotchMode('timer');
              } else {
                setNotchMode('resting');
              }
            }
            mediaSettleTimer = null;
          }, getEventDurationMs());
        }
      }

      // Music progress & visualizer styling: strictly sync with pet eye colour (not rainbow)
      const petEyeColor = activeSettings?.petAppearance?.eyeColor || '#38bdf8';
      document.documentElement.style.setProperty('--pet-eye-color', petEyeColor);
      const pillMusicProgressFill = document.getElementById('pillMusicProgressFill');
      if (pillMusicProgressFill) {
        pillMusicProgressFill.style.backgroundImage = 'none';
        pillMusicProgressFill.style.backgroundColor = petEyeColor;
        pillMusicProgressFill.style.filter = 'none';
      }

      const edge = activeSettings?.edgeLight;
      if (liveMediaState.playing && edge?.color === 'music') {
        syncEdgeLightFromSettings(edge);
      }
    });
  }

  // 2. Focus Guard (Mindful Distraction Blocker)
  const chkFocusGuardActive = document.getElementById('chkFocusGuardActive');
  const guardStatAsked = document.getElementById('guardStatAsked');
  const guardStatBack = document.getElementById('guardStatBack');
  const guardStatAnyway = document.getElementById('guardStatAnyway');
  const guardSitePills = document.getElementById('guardSitePills');
  const guardIntervalPills = document.getElementById('guardIntervalPills');
  const guardWaitPills = document.getElementById('guardWaitPills');
  async function syncGuardUI() {
    if (!window.notch?.guardGetConfig) return;
    try {
      const cfg = await window.notch.guardGetConfig();
      if (chkFocusGuardActive) chkFocusGuardActive.checked = !!cfg.on;
      if (guardSitePills) {
        guardSitePills.querySelectorAll('input[type="checkbox"]').forEach(cb => {
          const isChecked = cfg.sites ? cfg.sites.includes(cb.dataset.site) : true;
          cb.checked = isChecked;
          cb.closest('.guard-site-pill')?.classList.toggle('checked', isChecked);
        });
      }
      if (guardIntervalPills) {
        guardIntervalPills.querySelectorAll('.guard-interval-btn').forEach(btn => {
          btn.classList.toggle('active', parseInt(btn.dataset.allow, 10) === (cfg.allow || 60));
        });
      }
      if (guardWaitPills) {
        guardWaitPills.querySelectorAll('.guard-wait-btn').forEach(btn => {
          btn.classList.toggle('active', parseInt(btn.dataset.wait, 10) === (cfg.wait || 5));
        });
      }
      const stats = await window.notch.guardGetStats();
      if (stats) {
        if (guardStatAsked) guardStatAsked.textContent = stats.asked || 0;
        if (guardStatBack) guardStatBack.textContent = stats.back || 0;
        if (guardStatAnyway) guardStatAnyway.textContent = stats.anyway || 0;
      }
    } catch (e) {
      console.warn('[FocusGuard] Failed to sync config:', e);
    }
  }

  async function saveGuardConfig() {
    if (!window.notch?.guardSetConfig) return;
    const sites = [];
    if (guardSitePills) {
      guardSitePills.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        if (cb.checked) sites.push(cb.dataset.site);
      });
    }
    let wait = 5;
    const activeWaitBtn = guardWaitPills?.querySelector('.guard-wait-btn.active');
    if (activeWaitBtn) wait = parseInt(activeWaitBtn.dataset.wait, 10) || 5;

    let allow = 60;
    const activeIntervalBtn = guardIntervalPills?.querySelector('.guard-interval-btn.active');
    if (activeIntervalBtn) allow = parseInt(activeIntervalBtn.dataset.allow, 10) || 60;

    await window.notch.guardSetConfig({
      on: chkFocusGuardActive ? chkFocusGuardActive.checked : false,
      sites,
      wait,
      allow
    });
  }

  if (chkFocusGuardActive) {
    chkFocusGuardActive.addEventListener('change', () => {
      playHapticPop();
      saveGuardConfig();
    });
  }

  if (guardSitePills) {
    guardSitePills.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.addEventListener('change', () => {
        cb.closest('.guard-site-pill')?.classList.toggle('checked', cb.checked);
        playHapticPop();
        saveGuardConfig();
      });
    });
  }

  if (guardIntervalPills) {
    guardIntervalPills.querySelectorAll('.guard-interval-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        playHapticPop();
        guardIntervalPills.querySelectorAll('.guard-interval-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        saveGuardConfig();
      });
    });
  }

  if (guardWaitPills) {
    guardWaitPills.querySelectorAll('.guard-wait-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        playHapticPop();
        guardWaitPills.querySelectorAll('.guard-wait-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        saveGuardConfig();
      });
    });
  }

  if (window.notch?.onGuardEvent) {
    window.notch.onGuardEvent(async (ev) => {
      const stats = await window.notch.guardGetStats();
      if (stats) {
        if (guardStatAsked) guardStatAsked.textContent = stats.asked || 0;
        if (guardStatBack) guardStatBack.textContent = stats.back || 0;
        if (guardStatAnyway) guardStatAnyway.textContent = stats.anyway || 0;
      }
      if (ev?.kind === 'expired') {
        const durStr = ev.allow >= 60 ? (ev.allow % 60 === 0 ? `${ev.allow / 60} hr` : `${Math.floor(ev.allow / 60)}h ${ev.allow % 60}m`) : `${ev.allow} min`;
        triggerNotchToast('message', 5000, { text: `⏳ Focus pass for ${ev.name} (${durStr}) ended. Time to refocus!`, color: 'cyan' });
      }
    });
  }
  syncGuardUI();

  // 3. Floating Desktop Mascot Buddy
  const btnToggleDesktopBuddy = document.getElementById('btnToggleDesktopBuddy');
  const txtDesktopBuddyBtn = document.getElementById('txtDesktopBuddyBtn');
  const buddyStatusLabel = document.getElementById('buddyStatusLabel');

  function updateBuddyStatusUI(st) {
    const isOpen = Boolean(st === true || st?.isOpen || st?.alive || st?.state === 'floating' || st?.state === 'carry' || st?.state === 'parked' || st === 'floating' || st === 'carry' || st === 'parked');
    if (txtDesktopBuddyBtn) {
      txtDesktopBuddyBtn.textContent = isOpen ? 'Recall to Island' : 'Summon to Desktop';
    }
    if (buddyStatusLabel) {
      buddyStatusLabel.textContent = isOpen ? 'Roaming Desktop' : 'Stationed on Island';
    }
  }

  if (btnToggleDesktopBuddy) {
    btnToggleDesktopBuddy.addEventListener('click', async () => {
      playHapticPop();
      if (window.notch?.buddyToggle) {
        const res = await window.notch.buddyToggle();
        updateBuddyStatusUI(res);
      }
    });
  }

  if (window.notch?.buddyStatus) {
    window.notch.buddyStatus().then(updateBuddyStatusUI).catch(() => { });
  }
  if (window.notch?.onBuddyState) {
    window.notch.onBuddyState((ev) => {
      updateBuddyStatusUI(ev);
    });
  }

  // 4. Outfits & Costumes Selector
  const outfitChipsGrid = document.getElementById('outfitChipsGrid');
  if (outfitChipsGrid) {
    outfitChipsGrid.querySelectorAll('.outfit-chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        playHapticPop();
        outfitChipsGrid.querySelectorAll('.outfit-chip-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const outfit = btn.dataset.outfit;
        notchContainer.dataset.outfit = outfit;
        try { localStorage.setItem('twocode:outfit', outfit); } catch { }
      });
    });
    try {
      const savedOutfit = localStorage.getItem('twocode:outfit') || 'none';
      const activeOutfitBtn = outfitChipsGrid.querySelector(`[data-outfit="${savedOutfit}"]`);
      if (activeOutfitBtn) {
        outfitChipsGrid.querySelectorAll('.outfit-chip-btn').forEach(b => b.classList.remove('active'));
        activeOutfitBtn.classList.add('active');
        notchContainer.dataset.outfit = savedOutfit;
      }
    } catch { }
  }

  // 5. Dynamic Notch Shaders & Textures
  const textureChipsGrid = document.getElementById('textureChipsGrid');
  if (textureChipsGrid) {
    textureChipsGrid.querySelectorAll('.texture-chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        playHapticPop();
        textureChipsGrid.querySelectorAll('.texture-chip-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const texture = btn.dataset.texture;
        notchContainer.dataset.texture = texture;
        try { localStorage.setItem('twocode:texture', texture); } catch { }
      });
    });
    try {
      const savedTex = localStorage.getItem('twocode:texture') || 'none';
      const activeTexBtn = textureChipsGrid.querySelector(`[data-texture="${savedTex}"]`);
      if (activeTexBtn) {
        textureChipsGrid.querySelectorAll('.texture-chip-btn').forEach(b => b.classList.remove('active'));
        activeTexBtn.classList.add('active');
        notchContainer.dataset.texture = savedTex;
      }
    } catch { }
  }

  // =============================================================================
  // 6. DYNAMIC PET GREETINGS & WATER HYDRATION SYSTEM (Ponytail & Gravitas)
  // Reference: media_1793798575391_c537b7cd.png
  // "Good morning, Alex!" · "A tiny buddy that sips chai and says hello" · 1h/2h/3h
  // =============================================================================
  function saveActiveSettings() {
    if (window.notch?.saveSettings && activeSettings) {
      window.notch.saveSettings(activeSettings);
    }
  }

  function getDynamicGreeting() {
    const hour = new Date().getHours();
    const name = activeSettings?.userName || '';
    const nameSuffix = name ? `, ${name}` : '';

    if (hour >= 6 && hour < 12) {
      return `Good morning${nameSuffix}! ☀️`;
    } else if (hour >= 12 && hour < 17) {
      return `Good afternoon${nameSuffix}! ☕`;
    } else if (hour >= 17 && hour < 22) {
      return `Good evening${nameSuffix}! 🌙`;
    } else {
      return `Working late${nameSuffix}! ☕`;
    }
  }

  function triggerPetGreeting(customText = '', duration = 4500) {
    const text = customText || getDynamicGreeting();
    const greetingEl = document.getElementById('pillChaiGreeting');
    const actionsEl = document.getElementById('pillChaiActions');
    const propsEl = document.getElementById('pillChaiProps');
    const eyePet = document.getElementById('pillChaiEyePet');

    if (greetingEl) greetingEl.textContent = text;
    if (actionsEl) actionsEl.classList.add('hidden');
    if (propsEl) propsEl.classList.remove('hidden');
    if (eyePet) eyePet.classList.remove('happy');

    triggerNotchToast('chai', duration);
    triggerPetReaction('waving', duration);
  }
  window.triggerPetGreeting = triggerPetGreeting;

  // 3-Times-A-Day Dynamic Greeting Scheduler (Morning 6am-12pm, Afternoon 12pm-5pm, Evening 5pm-10pm)
  let lastGreetingCheckMinute = -1;
  function checkAndTriggerDailyGreetings() {
    if (activeSettings?.greetings?.enabled === false) return;
    if (activeSettings?.greetings?.threeTimesDaily === false) return;

    const now = new Date();
    const currentMinute = now.getMinutes();
    if (currentMinute === lastGreetingCheckMinute) return;
    lastGreetingCheckMinute = currentMinute;

    const today = now.toISOString().slice(0, 10);
    if (!activeSettings.greetings) activeSettings.greetings = {};
    if (!activeSettings.greetings.dailyLog || activeSettings.greetings.dailyLog.date !== today) {
      activeSettings.greetings.dailyLog = {
        date: today,
        morning: false,
        afternoon: false,
        evening: false
      };
      saveActiveSettings();
    }

    const hour = now.getHours();
    const name = activeSettings?.userName || '';
    const nameSuffix = name ? `, ${name}` : '';

    // 1. Morning Greeting: 6:00 AM - 11:59 AM
    if (hour >= 6 && hour < 12) {
      if (!activeSettings.greetings.dailyLog.morning) {
        activeSettings.greetings.dailyLog.morning = true;
        saveActiveSettings();
        triggerPetGreeting(`Good morning${nameSuffix}! ☀️`, 4500);
      }
    }
    // 2. Afternoon Greeting: 12:00 PM - 4:59 PM
    else if (hour >= 12 && hour < 17) {
      if (!activeSettings.greetings.dailyLog.afternoon) {
        activeSettings.greetings.dailyLog.afternoon = true;
        saveActiveSettings();
        triggerPetGreeting(`Good afternoon${nameSuffix}! ☕`, 4500);
      }
    }
    // 3. Evening Greeting: 5:00 PM - 9:59 PM
    else if (hour >= 17 && hour < 22) {
      if (!activeSettings.greetings.dailyLog.evening) {
        activeSettings.greetings.dailyLog.evening = true;
        saveActiveSettings();
        triggerPetGreeting(`Good evening${nameSuffix}! 🌙`, 4500);
      }
    }
  }
  window.checkAndTriggerDailyGreetings = checkAndTriggerDailyGreetings;

  function triggerChaiBreak(duration = 4500) {
    const greetingEl = document.getElementById('pillChaiGreeting');
    const actionsEl = document.getElementById('pillChaiActions');
    const propsEl = document.getElementById('pillChaiProps');
    const eyePet = document.getElementById('pillChaiEyePet');

    if (greetingEl) greetingEl.textContent = 'Chai Break · Sip & Smile';
    if (actionsEl) actionsEl.classList.add('hidden');
    if (propsEl) propsEl.classList.remove('hidden');
    if (eyePet) eyePet.classList.remove('happy');

    triggerNotchToast('chai', duration);
    triggerPetReaction('chai', duration);
  }
  window.triggerChaiBreak = triggerChaiBreak;

  function triggerHydrationReminder(duration = 6500) {
    const greetingEl = document.getElementById('pillChaiGreeting');
    const actionsEl = document.getElementById('pillChaiActions');
    const propsEl = document.getElementById('pillChaiProps');
    const logBtn = document.getElementById('btnPillLogWater');
    const eyePet = document.getElementById('pillChaiEyePet');

    const logged = activeSettings?.hydration?.glassesLogged || 0;
    const goal = activeSettings?.hydration?.glassesGoal || 8;

    if (greetingEl) greetingEl.textContent = 'Time to hydrate! 💧';
    if (actionsEl) actionsEl.classList.remove('hidden');
    if (propsEl) propsEl.classList.add('hidden');
    if (logBtn) logBtn.textContent = `💧 Drink (${logged}/${goal})`;
    if (eyePet) eyePet.classList.remove('happy');

    playHapticPop();
    triggerNotchToast('chai', duration);
    triggerPetReaction('hydrate', duration);

    if (activeSettings?.hydration?.desktopNotification !== false) {
      window.notch?.showNotification?.({
        title: '💧 Hydration Break · MeNotch',
        body: 'Time to drink a fresh glass of water! Stay refreshed and energized.'
      });
    }
  }
  window.triggerHydrationReminder = triggerHydrationReminder;

  function logWaterGlass() {
    playHapticPop();
    if (!activeSettings) activeSettings = {};
    if (!activeSettings.hydration) activeSettings.hydration = {};
    const today = new Date().toISOString().slice(0, 10);
    if (activeSettings.hydration.lastLogDate !== today) {
      activeSettings.hydration.glassesLogged = 0;
      activeSettings.hydration.lastLogDate = today;
    }
    activeSettings.hydration.glassesLogged = (activeSettings.hydration.glassesLogged || 0) + 1;
    saveActiveSettings();
    updateHydrationUI();

    const greetingEl = document.getElementById('pillChaiGreeting');
    const actionsEl = document.getElementById('pillChaiActions');
    const eyePet = document.getElementById('pillChaiEyePet');
    if (greetingEl) greetingEl.textContent = `Glass ${activeSettings.hydration.glassesLogged} logged! Refreshed 💧`;
    if (actionsEl) actionsEl.classList.add('hidden');
    if (eyePet) {
      eyePet.classList.add('happy');
      setTimeout(() => eyePet.classList.remove('happy'), 3000);
    }
    triggerPetReaction('happy', 3000);
  }

  function updateWellnessControlBar() {
    const hyd = activeSettings?.hydration || {};
    const today = new Date().toISOString().slice(0, 10);
    if (hyd.lastLogDate !== today) {
      hyd.glassesLogged = 0;
      hyd.lastLogDate = today;
    }
    const logged = hyd.glassesLogged || 0;
    const goal = hyd.glassesGoal || 8;
    const intervalMins = Number(hyd.intervalMinutes) || 60;
    const intervalStr = intervalMins >= 60 ? `${intervalMins / 60}h` : `${intervalMins}m`;
    const isEnabled = hyd.enabled !== false;

    const statusTxt = document.getElementById('npWellnessStatusTxt');
    if (statusTxt) {
      statusTxt.textContent = `Hydration: ${logged}/${goal} glasses · ${isEnabled ? `Every ${intervalStr}` : 'Paused'}`;
    }

    const toggleBtn = document.getElementById('btnQuickToggleWater');
    if (toggleBtn) {
      toggleBtn.classList.toggle('active', isEnabled);
      toggleBtn.textContent = isEnabled ? 'On' : 'Off';
    }
  }

  function updateHydrationUI() {
    const hyd = activeSettings?.hydration || {};
    const today = new Date().toISOString().slice(0, 10);
    if (hyd.lastLogDate !== today) {
      hyd.glassesLogged = 0;
      hyd.lastLogDate = today;
    }

    const chk = document.getElementById('chkHydrationActive');
    if (chk) chk.checked = hyd.enabled !== false;

    const pills = document.getElementById('hydrationIntervalPills');
    if (pills) {
      const activeInt = Number(hyd.intervalMinutes) || 60;
      pills.querySelectorAll('.hydration-interval-btn').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.interval) === activeInt);
      });
    }

    const txt = document.getElementById('hydrationProgressText');
    const logged = hyd.glassesLogged || 0;
    const goal = hyd.glassesGoal || 8;
    if (txt) txt.textContent = `${logged} / ${goal} glasses today`;

    const visual = document.getElementById('hydrationGlassesVisual');
    if (visual) {
      visual.innerHTML = Array.from({ length: goal }, (_, i) => `
        <div class="hydration-glass-item ${i < logged ? 'filled' : ''}" title="Glass ${i + 1}"></div>
      `).join('');
    }

    updateWellnessControlBar();
  }

  // Hydration Scheduler with persistent interval tracking & daily 3-time greeting supervisor
  let hydrationTimer = null;
  function startHydrationScheduler() {
    if (hydrationTimer) clearInterval(hydrationTimer);
    const hyd = activeSettings?.hydration;
    const now = Date.now();

    if (hyd && !hyd.lastReminderTimestamp) {
      hyd.lastReminderTimestamp = now;
      saveActiveSettings();
    }

    updateWellnessControlBar();

    // 30-second interval ticker checks both hydration reminder timing and daily 3-time greeting windows
    hydrationTimer = setInterval(() => {
      checkAndTriggerDailyGreetings();

      if (activeSettings?.hydration && activeSettings.hydration.enabled !== false) {
        const currentTime = Date.now();
        const currentIntervalMs = (Number(activeSettings.hydration.intervalMinutes) || 60) * 60 * 1000;
        const lastReminder = Number(activeSettings.hydration.lastReminderTimestamp) || 0;

        if (currentTime - lastReminder >= currentIntervalMs) {
          activeSettings.hydration.lastReminderTimestamp = currentTime;
          saveActiveSettings();
          triggerHydrationReminder();
          updateWellnessControlBar();
        }
      }
    }, 30000);
  }

  // Event handlers for Water Hydration UI
  const chkHydrationActive = document.getElementById('chkHydrationActive');
  if (chkHydrationActive) {
    chkHydrationActive.addEventListener('change', (e) => {
      playHapticPop();
      if (!activeSettings) activeSettings = {};
      if (!activeSettings.hydration) activeSettings.hydration = {};
      activeSettings.hydration.enabled = e.target.checked;
      saveActiveSettings();
      startHydrationScheduler();
    });
  }

  const hydrationIntervalPills = document.getElementById('hydrationIntervalPills');
  if (hydrationIntervalPills) {
    hydrationIntervalPills.querySelectorAll('.hydration-interval-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        playHapticPop();
        hydrationIntervalPills.querySelectorAll('.hydration-interval-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (!activeSettings) activeSettings = {};
        if (!activeSettings.hydration) activeSettings.hydration = {};
        activeSettings.hydration.intervalMinutes = Number(btn.dataset.interval) || 60;
        saveActiveSettings();
        startHydrationScheduler();
      });
    });
  }

  const btnToolsLogGlass = document.getElementById('btnToolsLogGlass');
  if (btnToolsLogGlass) {
    btnToolsLogGlass.addEventListener('click', () => {
      logWaterGlass();
    });
  }

  const btnToolsResetGlass = document.getElementById('btnToolsResetGlass');
  if (btnToolsResetGlass) {
    btnToolsResetGlass.addEventListener('click', () => {
      playHapticPop();
      if (!activeSettings) activeSettings = {};
      if (!activeSettings.hydration) activeSettings.hydration = {};
      activeSettings.hydration.glassesLogged = 0;
      saveActiveSettings();
      updateHydrationUI();
    });
  }

  const btnPillLogWater = document.getElementById('btnPillLogWater');
  if (btnPillLogWater) {
    btnPillLogWater.addEventListener('click', (e) => {
      e.stopPropagation();
      logWaterGlass();
    });
  }

  const pillChaiEyePet = document.getElementById('pillChaiEyePet');
  if (pillChaiEyePet) {
    pillChaiEyePet.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      pillChaiEyePet.classList.add('happy');
      setTimeout(() => pillChaiEyePet.classList.remove('happy'), 1600);
      triggerPetReaction('happy', 1600);
    });
  }

  // Control Center / System Utility Tab Water Quick Actions
  const btnQuickLogWater = document.getElementById('btnQuickLogWater');
  if (btnQuickLogWater) {
    btnQuickLogWater.addEventListener('click', (e) => {
      e.stopPropagation();
      logWaterGlass();
      updateWellnessControlBar();
    });
  }

  const btnQuickToggleWater = document.getElementById('btnQuickToggleWater');
  if (btnQuickToggleWater) {
    btnQuickToggleWater.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (!activeSettings) activeSettings = {};
      if (!activeSettings.hydration) activeSettings.hydration = {};
      activeSettings.hydration.enabled = activeSettings.hydration.enabled === false ? true : false;
      saveActiveSettings();
      updateHydrationUI();
      startHydrationScheduler();
      updateWellnessControlBar();
      triggerNotchToast('message', 2500, activeSettings.hydration.enabled ? '💧 Water Reminder: Active' : 'Water Reminder: Paused');
    });
  }

  // Direct Settings Window Test Previews
  if (window.notch?.onTestGreeting) {
    window.notch.onTestGreeting(() => {
      triggerPetGreeting(getDynamicGreeting(), 4500);
    });
  }
  if (window.notch?.onTestHydration) {
    window.notch.onTestHydration(() => {
      triggerHydrationReminder(6500);
    });
  }

  // Initial Startup Greeting: Subtle friendly pet gesture + daily 3-time greeting supervisor
  setTimeout(() => {
    if (activeSettings?.greetings?.enabled !== false && activeSettings?.greetings?.onLaunch !== false) {
      triggerPetReaction('waving', 2500);
    }
  }, 1600);

  setTimeout(() => {
    checkAndTriggerDailyGreetings();
  }, 2500);

  updateHydrationUI();
  startHydrationScheduler();

  // ===========================================================================
  // NOTCHPIXEL SPOTLIGHT / COMMAND PALETTE & SEARCH ENGINE
  // ===========================================================================
  const notchSpotlightModal = document.getElementById('notchSpotlightModal');
  const spotlightBackdrop = document.getElementById('spotlightBackdrop');
  const spotlightInput = document.getElementById('spotlightInput');
  const spotlightResults = document.getElementById('spotlightResults');
  const btnSpotlightClear = document.getElementById('btnSpotlightClear');
  const btnHeaderSearch = document.getElementById('btnHeaderSearch');

  let spotlightActiveIndex = 0;
  let currentSpotlightItems = [];

  function setNotchTextInputFocusable(enable) {
    try { window.notch?.setFocusable?.(Boolean(enable)); } catch (_) { }
  }

  const isTextInputEl = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName ? el.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return el.type !== 'range' && el.type !== 'checkbox' && el.type !== 'radio';
    return Boolean(el.isContentEditable || el.closest?.('[contenteditable="true"], .note-editor'));
  };

  document.addEventListener('pointerdown', (ev) => {
    const targetInput = ev.target?.closest?.('input, textarea, select, [contenteditable="true"], .note-editor') || ev.target;
    if (isTextInputEl(targetInput)) {
      const p = window.notch?.setFocusable?.(true);
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (isExpanded && targetInput && targetInput.isConnected && document.activeElement !== targetInput) {
            try { targetInput.focus({ preventScroll: true }); } catch (_) { }
          }
        }).catch(() => { });
      }
    }
  }, true);

  document.addEventListener('focusout', () => {
    setTimeout(() => {
      if (notchSpotlightModal && !notchSpotlightModal.classList.contains('hidden')) return;
      const active = document.activeElement;
      if (!isTextInputEl(active)) {
        setNotchTextInputFocusable(false);
      }
    }, 50);
  }, true);

  async function openSpotlight() {
    if (!notchSpotlightModal) return;
    if (!isExpanded) {
      expandNotch();
    }
    notchSpotlightModal.classList.remove('hidden');
    await window.notch?.setFocusable?.(true);
    if (spotlightInput) {
      spotlightInput.value = '';
      setTimeout(() => {
        spotlightInput.focus();
        spotlightInput.select();
      }, 50);
    }
    renderSpotlightResults('');
    reportInteractiveBounds();
  }

  function closeSpotlight() {
    if (!notchSpotlightModal) return;
    notchSpotlightModal.classList.add('hidden');
    if (spotlightInput) spotlightInput.blur();
    setNotchTextInputFocusable(false);
    reportInteractiveBounds();
  }

  if (btnHeaderSearch) {
    btnHeaderSearch.addEventListener('click', (e) => {
      e.stopPropagation();
      playHapticPop();
      if (notchSpotlightModal?.classList.contains('hidden')) {
        openSpotlight();
      } else {
        closeSpotlight();
      }
    });
  }

  if (spotlightBackdrop) {
    spotlightBackdrop.addEventListener('click', closeSpotlight);
  }

  if (btnSpotlightClear) {
    btnSpotlightClear.addEventListener('click', () => {
      if (spotlightInput) {
        spotlightInput.value = '';
        spotlightInput.focus();
        renderSpotlightResults('');
      }
    });
  }

  // Global Shortcut: Ctrl+K or Ctrl+Space to toggle Spotlight
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.code === 'Space')) {
      e.preventDefault();
      if (notchSpotlightModal?.classList.contains('hidden')) {
        openSpotlight();
      } else {
        closeSpotlight();
      }
    }
  });

  if (window.notch?.onOpenSpotlight) {
    window.notch.onOpenSpotlight(() => {
      openSpotlight();
    });
  }

  // Base list of features and actions
  function getStaticSearchCatalog() {
    return [
      // Navigation / Tabs
      { id: 'tab-home', title: 'Home Dashboard', subtitle: 'Now Playing, System, Weather, Notes', badge: 'tab', icon: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', action: () => switchTab('tab-home') },
      { id: 'tab-ai', title: 'System Diagnostics', subtitle: 'CPU, RAM, Network, and Process Activity', badge: 'tab', icon: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/>', action: () => switchTab('tab-ai') },
      { id: 'tab-clipboard', title: 'Clipboard History', subtitle: 'Browse and copy recent text & image clips', badge: 'tab', icon: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>', action: () => switchTab('tab-clipboard') },
      { id: 'tab-shelf', title: 'File Shelf', subtitle: 'Staging drawer for quick file drag-and-drop', badge: 'tab', icon: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>', action: () => switchTab('tab-shelf') },
      { id: 'tab-drop', title: 'Phone Drop', subtitle: 'Wireless LAN file transfer from iOS / Android', badge: 'tab', icon: '<rect width="14" height="20" x="5" y="2" rx="2"/><polyline points="9 11 12 8 15 11"/><line x1="12" y1="8" x2="12" y2="15"/>', action: () => switchTab('tab-drop') },
      { id: 'tab-weather', title: 'Weather Forecast', subtitle: 'Detailed hourly & 7-day meteorological forecast', badge: 'tab', icon: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>', action: () => switchTab('tab-weather') },
      { id: 'tab-screentime', title: 'Screen Time Tracking', subtitle: 'App usage analytics, focus time & statistics', badge: 'tab', icon: '<line x1="6" y1="20" x2="6" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="18" y1="20" x2="18" y2="14"/>', action: () => switchTab('tab-screentime') },
      { id: 'tab-notes', title: 'Note', subtitle: 'A sticky note. Kept as you type. Click to write.', badge: 'note', icon: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z"/><path d="M15 3v6h6"/>', action: () => openNoteModal() },
      { id: 'tab-tools', title: 'Focus & Productivity', subtitle: 'Pomodoro timer, Hydration tracker, Converter', badge: 'tab', icon: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', action: () => switchTab('tab-tools') },
      { id: 'settings', title: 'Settings & Preferences', subtitle: 'Themes, Notch size, Hotkeys, Audio behavior', badge: 'tab', icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>', action: () => window.notch?.openSettings?.() },

      // Quick Actions
      { id: 'act-audio', title: 'Switch Audio Output', subtitle: 'Toggle between Headphones and Speakers', badge: 'action', icon: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>', action: () => { document.getElementById('btnAudioOutputToggle')?.click(); } },
      { id: 'act-mute', title: 'Toggle Mute', subtitle: 'Mute / unmute master Windows volume', badge: 'action', icon: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>', action: () => window.notch?.mediaMute?.() },
      { id: 'act-play', title: 'Play / Pause Music', subtitle: 'Toggle media playback', badge: 'action', icon: '<polygon points="5 3 19 12 5 21 5 3"/>', action: () => toggleMusicPlay() },
      { id: 'act-next', title: 'Next Track', subtitle: 'Skip to next music track', badge: 'action', icon: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19" stroke="currentColor" stroke-width="2.5"/>', action: () => nextTrack() },
      { id: 'act-prev', title: 'Previous Track', subtitle: 'Return to previous track', badge: 'action', icon: '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5" stroke="currentColor" stroke-width="2.5"/>', action: () => previousTrack() },
      { id: 'act-theme', title: 'Cycle Appearance Theme', subtitle: 'Pure Black, Ember Dark, Vivid, Silver', badge: 'action', icon: '<circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 10 10c0 5.52-4.48 10-10 10"/>', action: () => cycleTheme() },
      { id: 'act-water', title: 'Log Glass of Water', subtitle: '+1 Hydration Tracker', badge: 'action', icon: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>', action: () => logWaterGlass() },
      { id: 'act-focus', title: 'Start 25m Focus Session', subtitle: 'Begin deep work countdown', badge: 'action', icon: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', action: () => { switchTab('tab-tools'); document.getElementById('btnFocusStart')?.click(); } },

      // Windows Native Applications
      { id: 'app-calc', title: 'Calculator', subtitle: 'Windows Calculator App', badge: 'app', icon: '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="16" y1="14" x2="16" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>', action: () => window.notch?.launchApp?.('calc:') },
      { id: 'app-notepad', title: 'Notepad', subtitle: 'Windows Text Editor', badge: 'app', icon: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/>', action: () => window.notch?.launchApp?.('notepad.exe') },
      { id: 'app-taskmgr', title: 'Task Manager', subtitle: 'Windows System Performance & Processes', badge: 'app', icon: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>', action: () => window.notch?.launchApp?.('taskmgr.exe') },
      { id: 'app-explorer', title: 'File Explorer', subtitle: 'Browse PC files and folders', badge: 'app', icon: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>', action: () => window.notch?.launchApp?.('explorer.exe') },
      { id: 'app-terminal', title: 'Terminal / PowerShell', subtitle: 'Windows Command Console', badge: 'app', icon: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>', action: () => window.notch?.launchApp?.('wt.exe') },
      { id: 'app-settings', title: 'Windows Settings', subtitle: 'System Control & Settings Panel', badge: 'app', icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>', action: () => window.notch?.launchApp?.('ms-settings:') }
    ];
  }

  function tryEvaluateMath(expr) {
    if (!expr || expr.length < 2 || expr.length > 120) return null;
    const raw = expr.trim().replace(/×/g, '*').replace(/÷/g, '/');
    const tokens = [];
    let i = 0;
    while (i < raw.length) {
      const ch = raw[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        let numStr = '';
        let dots = 0;
        while (i < raw.length && /[0-9.]/.test(raw[i])) {
          if (raw[i] === '.') dots++;
          if (dots > 1) return null;
          numStr += raw[i++];
        }
        const n = Number(numStr);
        if (!Number.isFinite(n)) return null;
        tokens.push({ t: 'num', v: n });
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        let id = '';
        while (i < raw.length && /[a-zA-Z]/.test(raw[i])) id += raw[i++];
        const fn = id.toLowerCase();
        if (!['sqrt', 'sin', 'cos', 'abs'].includes(fn)) return null;
        tokens.push({ t: 'fn', v: fn });
        continue;
      }
      if ('+-*/^%()'.includes(ch)) {
        tokens.push({ t: 'op', v: ch });
        i++;
        continue;
      }
      return null;
    }
    if (tokens.length === 0) return null;
    let pos = 0;
    const peek = () => tokens[pos] || null;
    const consume = () => tokens[pos++];
    function parseExpr() {
      let left = parseTerm();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = consume().v;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }
    function parseTerm() {
      let left = parsePower();
      while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/' || peek().v === '%')) {
        const op = consume().v;
        const right = parsePower();
        if ((op === '/' || op === '%') && right === 0) return NaN;
        left = op === '*' ? left * right : (op === '/' ? left / right : left % right);
      }
      return left;
    }
    function parsePower() {
      let base = parseUnary();
      if (peek() && peek().t === 'op' && peek().v === '^') {
        consume();
        const exp = parsePower();
        base = Math.pow(base, exp);
      }
      return base;
    }
    function parseUnary() {
      if (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = consume().v;
        const v = parseUnary();
        return op === '-' ? -v : v;
      }
      return parsePrimary();
    }
    function parsePrimary() {
      const tk = peek();
      if (!tk) return NaN;
      if (tk.t === 'num') { consume(); return tk.v; }
      if (tk.t === 'fn') {
        consume();
        const open = consume();
        if (!open || open.t !== 'op' || open.v !== '(') return NaN;
        const arg = parseExpr();
        const close = consume();
        if (!close || close.t !== 'op' || close.v !== ')') return NaN;
        if (tk.v === 'sqrt') return arg < 0 ? NaN : Math.sqrt(arg);
        if (tk.v === 'sin') return Math.sin(arg);
        if (tk.v === 'cos') return Math.cos(arg);
        if (tk.v === 'abs') return Math.abs(arg);
      }
      if (tk.t === 'op' && tk.v === '(') {
        consume();
        const val = parseExpr();
        const close = consume();
        if (!close || close.t !== 'op' || close.v !== ')') return NaN;
        return val;
      }
      return NaN;
    }
    try {
      const res = parseExpr();
      if (pos !== tokens.length || typeof res !== 'number' || !Number.isFinite(res)) return null;
      return Number.isInteger(res) ? res.toString() : res.toFixed(4).replace(/\.?0+$/, '');
    } catch {
      return null;
    }
  }

  function searchClipboardItems(q) {
    if (!q || !cachedClips || cachedClips.length === 0) return [];
    return cachedClips
      .filter(c => c.text && c.text.toLowerCase().includes(q))
      .slice(0, 3)
      .map(c => ({
        id: `clip-${c.id}`,
        title: c.text.slice(0, 50).trim(),
        subtitle: `Clipboard item (${c.timeAgo || 'recent'}) - Click to copy`,
        badge: 'clip',
        icon: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
        action: () => {
          navigator.clipboard?.writeText(c.text);
          playHapticPop();
        }
      }));
  }

  function getWebSearchItems(q) {
    if (!q) return [];
    const items = [];
    const isUrl = /^https?:\/\//i.test(q) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(q);
    if (isUrl) {
      const targetUrl = /^https?:\/\//i.test(q) ? q : `https://${q}`;
      items.push({
        id: 'web-direct-url',
        title: `Open URL: ${q}`,
        subtitle: targetUrl,
        badge: 'web',
        icon: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
        action: () => window.notch?.openExternalUrl?.(targetUrl)
      });
    }

    items.push(
      {
        id: 'web-google',
        title: `Search Google for "${q}"`,
        subtitle: 'https://www.google.com/search?q=' + encodeURIComponent(q),
        badge: 'web',
        icon: '<circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 10 10c0 5.52-4.48 10-10 10"/>',
        action: () => window.notch?.openExternalUrl?.(`https://www.google.com/search?q=${encodeURIComponent(q)}`)
      },
      {
        id: 'web-github',
        title: `Search GitHub for "${q}"`,
        subtitle: 'https://github.com/search?q=' + encodeURIComponent(q),
        badge: 'web',
        icon: '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>',
        action: () => window.notch?.openExternalUrl?.(`https://github.com/search?q=${encodeURIComponent(q)}`)
      },
      {
        id: 'web-youtube',
        title: `Search YouTube for "${q}"`,
        subtitle: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q),
        badge: 'web',
        icon: '<polygon points="5 3 19 12 5 21 5 3"/>',
        action: () => window.notch?.openExternalUrl?.(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`)
      }
    );
    return items;
  }

  async function renderSpotlightResults(query) {
    if (!spotlightResults) return;
    const raw = (query || '').trim();
    const q = raw.toLowerCase();
    let items = [];

    if (btnSpotlightClear) {
      btnSpotlightClear.classList.toggle('hidden', !q);
    }

    const mathResult = tryEvaluateMath(query);
    if (mathResult !== null) {
      items.push({
        id: 'calc-result',
        title: `= ${mathResult}`,
        subtitle: `Calculation result for "${query}" - Press Enter to copy`,
        badge: 'math',
        icon: '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/>',
        action: () => {
          navigator.clipboard?.writeText(mathResult);
          playHapticPop();
        }
      });
    }

    const catalog = getStaticSearchCatalog();

    if (!q) {
      items = items.concat(catalog.slice(0, 8));
    } else {
      // NotchPixel multi-word tokenized search algorithm: words.every(...)
      const words = q.split(/\s+/).filter(Boolean);
      const matched = catalog.filter(it =>
        words.every(w =>
          it.title.toLowerCase().includes(w) ||
          (it.subtitle && it.subtitle.toLowerCase().includes(w)) ||
          (it.badge && it.badge.toLowerCase().includes(w))
        )
      );

      // Relevance sort: Title matches prioritized
      matched.sort((a, b) => {
        const aTitle = a.title.toLowerCase().includes(q) ? 1 : 0;
        const bTitle = b.title.toLowerCase().includes(q) ? 1 : 0;
        return bTitle - aTitle;
      });

      items = items.concat(matched);
      items = items.concat(searchClipboardItems(q));

      // Open-Meteo Geocoding Search (NotchPixel WeatherService.SearchAsync)
      if (q.startsWith('weather ') || (words.length === 1 && q.length >= 3 && matched.length === 0)) {
        const cityQuery = q.startsWith('weather ') ? q.slice(8).trim() : q;
        if (cityQuery.length >= 2 && window.notch?.searchWeatherCity) {
          try {
            const cities = await window.notch.searchWeatherCity(cityQuery, 3);
            if (Array.isArray(cities) && cities.length > 0) {
              for (const c of cities) {
                items.push({
                  id: `city-${c.id}`,
                  title: `${c.name} (${c.country})`,
                  subtitle: `Weather forecast for ${c.displayName} [${c.latitude.toFixed(2)}, ${c.longitude.toFixed(2)}]`,
                  badge: 'weather',
                  icon: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
                  action: () => {
                    switchTab('tab-weather');
                    if (typeof selectWeatherCity === 'function') {
                      selectWeatherCity({ lat: c.latitude, lon: c.longitude, name: c.name, displayName: c.displayName });
                    }
                  }
                });
              }
            }
          } catch { }
        }
      }

      items = items.concat(getWebSearchItems(query.trim()));
    }

    currentSpotlightItems = items;
    spotlightActiveIndex = 0;

    if (items.length === 0) {
      spotlightResults.innerHTML = '<div class="spotlight-empty">Nothing matches “' + escapeHtml(raw) + '”</div>';
      return;
    }

    spotlightResults.innerHTML = items.map((item, idx) => `
      <div class="spotlight-item ${idx === 0 ? 'active' : ''}" data-idx="${idx}">
        <div class="spotlight-item-icon">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            ${item.icon}
          </svg>
        </div>
        <div class="spotlight-item-content">
          <span class="spotlight-item-title">${escapeHtml(item.title || '')}</span>
          <span class="spotlight-item-subtitle">${escapeHtml(item.subtitle || '')}</span>
        </div>
        <span class="spotlight-item-badge badge-${escapeHtml(item.badge || 'tab')}">${escapeHtml(item.badge || '')}</span>
      </div>
    `).join('');

    spotlightResults.querySelectorAll('.spotlight-item').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(el.getAttribute('data-idx'));
        executeSpotlightItem(idx);
      });
      el.addEventListener('mouseenter', () => {
        const idx = Number(el.getAttribute('data-idx'));
        updateSpotlightSelection(idx);
      });
    });
  }

  function updateSpotlightSelection(newIndex) {
    if (currentSpotlightItems.length === 0) return;
    spotlightActiveIndex = Math.max(0, Math.min(currentSpotlightItems.length - 1, newIndex));
    spotlightResults.querySelectorAll('.spotlight-item').forEach((el, idx) => {
      el.classList.toggle('active', idx === spotlightActiveIndex);
      if (idx === spotlightActiveIndex) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  }

  function executeSpotlightItem(index) {
    const item = currentSpotlightItems[index];
    if (!item) return;
    playHapticPop();
    closeSpotlight();
    try {
      item.action();
    } catch (err) {
      console.warn('Spotlight action error:', err);
    }
  }

  if (spotlightInput) {
    spotlightInput.addEventListener('input', (e) => {
      renderSpotlightResults(e.target.value);
    });

    spotlightInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateSpotlightSelection(spotlightActiveIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateSpotlightSelection(spotlightActiveIndex - 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        executeSpotlightItem(spotlightActiveIndex);
      }
    });
  }
});
