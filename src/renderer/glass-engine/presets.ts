export type LiquidGlassMode = 'standard';

export type LiquidGlassPresetId =
  | 'apple-liquid-glass'
  | 'crystal-clear'
  | 'frosted-glass'
  | 'minimal-glass'
  | 'dark-glass'
  | 'light-glass'
  | 'custom';

export type LiquidGlassFinish = 'adaptive' | 'clear' | 'tinted' | 'pearl';

export interface LiquidGlassSurfaceConfig {
  enabled: boolean;
  preset: LiquidGlassPresetId;
  // Static demand-driven optical & shader properties (zero idle loops, zero cursor-tracking distortion)
  displacementScale: number;
  blurAmount: number;
  saturation: number;
  brightness: number;
  aberrationIntensity: number;
  elasticity: number;
  cornerRadius: number;
  padding: string;
  overLight: boolean;
  mode: LiquidGlassMode;
  tintOpacity: number;
  tintColor: string;
  borderOpacity: number;
  shadowIntensity: number;
  finish?: LiquidGlassFinish;
  // Liquid Glass Studio GLSL material controls
  refractionIntensity: number; // 0..1
  fresnelIntensity: number;    // 0..1
  glareIntensity: number;      // 0..1
  dispersionIntensity: number; // 0..1 (disabled automatically in performanceMode)
  shapeSmoothing: number;      // 0..100 continuous superellipse smoothing
  performanceMode: boolean;    // disables chromatic dispersion & WebGL multi-pass when true
  // Top-bezel concave ear geometry context (set by runtime for style-notch / style-line)
  topFlush?: boolean;
  earX?: number;
  earY?: number;
  // Apple HIG Regular vs Clear legibility scrim (role === 'notch')
  autoDimming?: boolean;
  surfaceDensity?: 'resting' | 'banner' | 'expanded';
  // Real-time backdrop luminance & busyness adaptation (role === 'taskbar' | 'popup')
  backdropTone?: 'dark' | 'light' | 'busy';
  backdropLuma?: number;
  backdropVariance?: number;
  backdropSrc?: string;
  backdropKey?: string;
  paused?: boolean;
}

export interface LiquidGlassPresetDef {
  id: LiquidGlassPresetId;
  label: string;
  description: string;
  config: Omit<LiquidGlassSurfaceConfig, 'enabled' | 'preset'>;
}

const ZERO_MOTION_OPTICAL = {
  displacementScale: 0,
  aberrationIntensity: 0,
  elasticity: 0,
  mode: 'standard' as const,
};

export const LIQUID_GLASS_PRESETS: Record<LiquidGlassPresetId, LiquidGlassPresetDef> = {
  'apple-liquid-glass': {
    id: 'apple-liquid-glass',
    label: 'Apple Liquid Glass',
    description: 'Continuous superellipse crystal glass with Snell edge refraction, LCH Fresnel rim, and dual specular glare.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.22,
      saturation: 155,
      brightness: 1.04,
      cornerRadius: 22,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.24,
      tintColor: '',
      borderOpacity: 0.50,
      shadowIntensity: 0.34,
      finish: 'adaptive',
      refractionIntensity: 0.62,
      fresnelIntensity: 0.60,
      glareIntensity: 0.78,
      dispersionIntensity: 0.24,
      shapeSmoothing: 92,
      performanceMode: false,
    },
  },
  'crystal-clear': {
    id: 'crystal-clear',
    label: 'Crystal Clear',
    description: 'Ultra-transparent optical lens with pronounced edge refraction, micro-dispersion, and crisp specular highlights.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.12,
      saturation: 155,
      brightness: 1.05,
      cornerRadius: 24,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.14,
      tintColor: '',
      borderOpacity: 0.54,
      shadowIntensity: 0.30,
      finish: 'clear',
      refractionIntensity: 0.74,
      fresnelIntensity: 0.66,
      glareIntensity: 0.86,
      dispersionIntensity: 0.30,
      shapeSmoothing: 95,
      performanceMode: false,
    },
  },
  'frosted-glass': {
    id: 'frosted-glass',
    label: 'Frosted Glass',
    description: 'Soft diffused optical acrylic frost with gentle edge refraction and calm specular sheen.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.38,
      saturation: 145,
      brightness: 1.04,
      cornerRadius: 20,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.30,
      tintColor: '',
      borderOpacity: 0.42,
      shadowIntensity: 0.36,
      finish: 'tinted',
      refractionIntensity: 0.44,
      fresnelIntensity: 0.56,
      glareIntensity: 0.66,
      dispersionIntensity: 0.16,
      shapeSmoothing: 88,
      performanceMode: false,
    },
  },
  'minimal-glass': {
    id: 'minimal-glass',
    label: 'Minimal Glass',
    description: 'Featherweight low-haze glass tuned for minimal GPU cost and clean typography.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.14,
      saturation: 120,
      brightness: 1.0,
      cornerRadius: 18,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.20,
      tintColor: '',
      borderOpacity: 0.34,
      shadowIntensity: 0.24,
      finish: 'adaptive',
      refractionIntensity: 0.32,
      fresnelIntensity: 0.38,
      glareIntensity: 0.42,
      dispersionIntensity: 0,
      shapeSmoothing: 80,
      performanceMode: false,
    },
  },
  'dark-glass': {
    id: 'dark-glass',
    label: 'Dark Glass',
    description: 'Smoked obsidian glass with crisp Fresnel contour and high legibility over bright wallpapers.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.24,
      saturation: 140,
      brightness: 0.96,
      cornerRadius: 22,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.48,
      tintColor: '',
      borderOpacity: 0.42,
      shadowIntensity: 0.48,
      finish: 'adaptive',
      refractionIntensity: 0.48,
      fresnelIntensity: 0.56,
      glareIntensity: 0.62,
      dispersionIntensity: 0.18,
      shapeSmoothing: 90,
      performanceMode: false,
    },
  },
  'light-glass': {
    id: 'light-glass',
    label: 'Light Glass',
    description: 'Bright pearl Apple optical glass for light desktops with clean dark ink legibility.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.22,
      saturation: 132,
      brightness: 1.06,
      cornerRadius: 22,
      padding: '0px',
      overLight: true,
      tintOpacity: 0.36,
      tintColor: '',
      borderOpacity: 0.58,
      shadowIntensity: 0.22,
      finish: 'pearl',
      refractionIntensity: 0.54,
      fresnelIntensity: 0.64,
      glareIntensity: 0.72,
      dispersionIntensity: 0.20,
      shapeSmoothing: 92,
      performanceMode: false,
    },
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    description: 'User-calibrated WebGL2 optical refraction, Fresnel, specular glare, dispersion, blur, and tint.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.22,
      saturation: 155,
      brightness: 1.04,
      cornerRadius: 22,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.24,
      tintColor: '',
      borderOpacity: 0.50,
      shadowIntensity: 0.34,
      finish: 'adaptive',
      refractionIntensity: 0.62,
      fresnelIntensity: 0.60,
      glareIntensity: 0.78,
      dispersionIntensity: 0.24,
      shapeSmoothing: 92,
      performanceMode: false,
    },
  },
};

export function getPresetConfig(
  presetId?: string,
  role: 'taskbar' | 'notch' | 'popup' = 'taskbar'
): LiquidGlassSurfaceConfig {
  const key = (presetId && presetId in LIQUID_GLASS_PRESETS
    ? presetId
    : 'apple-liquid-glass') as LiquidGlassPresetId;
  const base = LIQUID_GLASS_PRESETS[key].config;
  const cornerOverride = role === 'popup' ? 16 : role === 'notch' ? 24 : base.cornerRadius;
  return {
    enabled: true,
    preset: key,
    ...base,
    cornerRadius: cornerOverride,
    ...ZERO_MOTION_OPTICAL,
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function resolveLiquidGlassConfig(
  raw?: Partial<LiquidGlassSurfaceConfig> & {
    blur?: number;
    rimIntensity?: number;
    opacity?: number;
  },
  role: 'taskbar' | 'notch' | 'popup' = 'taskbar'
): LiquidGlassSurfaceConfig {
  const presetKey = (raw?.preset && raw.preset in LIQUID_GLASS_PRESETS
    ? raw.preset
    : raw?.finish === 'clear'
      ? 'crystal-clear'
      : raw?.finish === 'pearl'
        ? 'light-glass'
        : raw?.finish === 'tinted'
          ? 'frosted-glass'
          : 'apple-liquid-glass') as LiquidGlassPresetId;

  const base = getPresetConfig(presetKey, role);

  let resolvedBlur = base.blurAmount;
  if (typeof raw?.blurAmount === 'number' && Number.isFinite(raw.blurAmount)) {
    resolvedBlur = clamp(raw.blurAmount, 0, 0.55);
  } else if (typeof raw?.blur === 'number' && Number.isFinite(raw.blur)) {
    resolvedBlur = clamp(raw.blur / 100, 0.04, 0.55);
  }

  let resolvedTint = base.tintOpacity;
  if (typeof raw?.tintOpacity === 'number' && Number.isFinite(raw.tintOpacity)) {
    resolvedTint = clamp(raw.tintOpacity, 0.08, 0.92);
  } else if (typeof raw?.opacity === 'number' && Number.isFinite(raw.opacity)) {
    resolvedTint = clamp(raw.opacity / 100, 0.08, 0.92);
  }

  let resolvedBorder = base.borderOpacity;
  if (typeof raw?.borderOpacity === 'number' && Number.isFinite(raw.borderOpacity)) {
    resolvedBorder = clamp(raw.borderOpacity, 0, 1);
  } else if (typeof raw?.rimIntensity === 'number' && Number.isFinite(raw.rimIntensity)) {
    resolvedBorder = clamp(raw.rimIntensity / 100, 0, 1);
  }

  const perfMode = Boolean(raw?.performanceMode);

  return {
    enabled: raw?.enabled !== false,
    preset: (raw?.preset && raw.preset in LIQUID_GLASS_PRESETS ? raw.preset : presetKey) as LiquidGlassPresetId,
    displacementScale: 0,
    aberrationIntensity: 0,
    elasticity: 0,
    mode: 'standard',
    blurAmount: resolvedBlur,
    saturation: typeof raw?.saturation === 'number' && Number.isFinite(raw.saturation)
      ? clamp(raw.saturation, 80, 220) : base.saturation,
    brightness: typeof raw?.brightness === 'number' && Number.isFinite(raw.brightness)
      ? clamp(raw.brightness, 0.75, 1.35) : base.brightness,
    cornerRadius: typeof raw?.cornerRadius === 'number' && Number.isFinite(raw.cornerRadius)
      ? clamp(raw.cornerRadius, 0, 64) : base.cornerRadius,
    padding: typeof raw?.padding === 'string' && raw.padding.trim() ? raw.padding : base.padding,
    overLight: typeof raw?.overLight === 'boolean' ? raw.overLight : base.overLight,
    tintOpacity: resolvedTint,
    tintColor: typeof raw?.tintColor === 'string' ? raw.tintColor.trim() : base.tintColor,
    borderOpacity: resolvedBorder,
    shadowIntensity: typeof raw?.shadowIntensity === 'number' && Number.isFinite(raw.shadowIntensity)
      ? clamp(raw.shadowIntensity, 0, 1) : base.shadowIntensity,
    finish: raw?.finish || base.finish,
    refractionIntensity: typeof raw?.refractionIntensity === 'number' && Number.isFinite(raw.refractionIntensity)
      ? clamp(raw.refractionIntensity, 0, 1) : base.refractionIntensity,
    fresnelIntensity: typeof raw?.fresnelIntensity === 'number' && Number.isFinite(raw.fresnelIntensity)
      ? clamp(raw.fresnelIntensity, 0, 1) : base.fresnelIntensity,
    glareIntensity: typeof raw?.glareIntensity === 'number' && Number.isFinite(raw.glareIntensity)
      ? clamp(raw.glareIntensity, 0, 1) : base.glareIntensity,
    dispersionIntensity: perfMode ? 0 : (
      typeof raw?.dispersionIntensity === 'number' && Number.isFinite(raw.dispersionIntensity)
        ? clamp(raw.dispersionIntensity, 0, 1) : base.dispersionIntensity
    ),
    shapeSmoothing: typeof raw?.shapeSmoothing === 'number' && Number.isFinite(raw.shapeSmoothing)
      ? clamp(raw.shapeSmoothing, 0, 100) : base.shapeSmoothing,
    performanceMode: perfMode,
    topFlush: Boolean(raw?.topFlush),
    earX: typeof raw?.earX === 'number' && Number.isFinite(raw.earX) ? clamp(raw.earX, 0, 48) : 0,
    earY: typeof raw?.earY === 'number' && Number.isFinite(raw.earY) ? clamp(raw.earY, 0, 48) : 0,
    autoDimming: raw?.autoDimming !== false,
    surfaceDensity: raw?.surfaceDensity === 'expanded' || raw?.surfaceDensity === 'banner' ? raw.surfaceDensity : 'resting',
    backdropTone: raw?.backdropTone === 'light' || raw?.backdropTone === 'busy' ? raw.backdropTone : 'dark',
    backdropLuma: typeof raw?.backdropLuma === 'number' && Number.isFinite(raw.backdropLuma) ? clamp(raw.backdropLuma, 0, 1) : 0.25,
    backdropVariance: typeof raw?.backdropVariance === 'number' && Number.isFinite(raw.backdropVariance) ? clamp(raw.backdropVariance, 0, 1) : 0,
    backdropSrc: typeof raw?.backdropSrc === 'string' && raw.backdropSrc.trim() ? raw.backdropSrc.trim() : undefined,
    backdropKey: typeof raw?.backdropKey === 'string' && raw.backdropKey.trim() ? raw.backdropKey.trim() : undefined,
    paused: Boolean(raw?.paused),
  };
}
