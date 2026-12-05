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
    description: 'Continuous superellipse optical glass with restrained boundary refraction, Fresnel rim, and balanced tint.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.30,
      saturation: 165,
      brightness: 1.05,
      cornerRadius: 22,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.44,
      tintColor: '',
      borderOpacity: 0.44,
      shadowIntensity: 0.38,
      finish: 'adaptive',
      refractionIntensity: 0.46,
      fresnelIntensity: 0.44,
      glareIntensity: 0.36,
      dispersionIntensity: 0.18,
      shapeSmoothing: 85,
      performanceMode: false,
    },
  },
  'crystal-clear': {
    id: 'crystal-clear',
    label: 'Crystal Clear',
    description: 'High-clarity lens with pronounced boundary refraction, crisp Fresnel edge, and low haze.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.14,
      saturation: 160,
      brightness: 1.06,
      cornerRadius: 24,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.32,
      tintColor: '',
      borderOpacity: 0.48,
      shadowIntensity: 0.34,
      finish: 'clear',
      refractionIntensity: 0.56,
      fresnelIntensity: 0.48,
      glareIntensity: 0.40,
      dispersionIntensity: 0.22,
      shapeSmoothing: 92,
      performanceMode: false,
    },
  },
  'frosted-glass': {
    id: 'frosted-glass',
    label: 'Frosted Glass',
    description: 'Diffused sapphire acrylic frost with soft boundary refraction and calm specular sheen.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.40,
      saturation: 145,
      brightness: 1.04,
      cornerRadius: 20,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.44,
      tintColor: '',
      borderOpacity: 0.36,
      shadowIntensity: 0.40,
      finish: 'tinted',
      refractionIntensity: 0.36,
      fresnelIntensity: 0.44,
      glareIntensity: 0.36,
      dispersionIntensity: 0.12,
      shapeSmoothing: 80,
      performanceMode: false,
    },
  },
  'minimal-glass': {
    id: 'minimal-glass',
    label: 'Minimal Glass',
    description: 'Low-haze featherweight glass tuned for minimal GPU cost and clean typography.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.14,
      saturation: 120,
      brightness: 1.0,
      cornerRadius: 18,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.34,
      tintColor: '',
      borderOpacity: 0.24,
      shadowIntensity: 0.25,
      finish: 'adaptive',
      refractionIntensity: 0.20,
      fresnelIntensity: 0.28,
      glareIntensity: 0.22,
      dispersionIntensity: 0,
      shapeSmoothing: 75,
      performanceMode: false,
    },
  },
  'dark-glass': {
    id: 'dark-glass',
    label: 'Dark Glass',
    description: 'Smoked obsidian glass with subtle Fresnel contour and high legibility over bright wallpapers.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.26,
      saturation: 135,
      brightness: 0.94,
      cornerRadius: 22,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.68,
      tintColor: '',
      borderOpacity: 0.30,
      shadowIntensity: 0.56,
      finish: 'adaptive',
      refractionIntensity: 0.36,
      fresnelIntensity: 0.45,
      glareIntensity: 0.34,
      dispersionIntensity: 0.12,
      shapeSmoothing: 85,
      performanceMode: false,
    },
  },
  'light-glass': {
    id: 'light-glass',
    label: 'Light Glass',
    description: 'Bright pearl Apple optical glass for light desktops with clean dark ink legibility.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.24,
      saturation: 130,
      brightness: 1.06,
      cornerRadius: 22,
      padding: '0px',
      overLight: true,
      tintOpacity: 0.62,
      tintColor: '',
      borderOpacity: 0.72,
      shadowIntensity: 0.24,
      finish: 'pearl',
      refractionIntensity: 0.42,
      fresnelIntensity: 0.56,
      glareIntensity: 0.44,
      dispersionIntensity: 0.14,
      shapeSmoothing: 85,
      performanceMode: false,
    },
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    description: 'User-calibrated WebGL2 optical refraction, Fresnel, specular glare, dispersion, blur, and tint.',
    config: {
      ...ZERO_MOTION_OPTICAL,
      blurAmount: 0.28,
      saturation: 165,
      brightness: 1.06,
      cornerRadius: 22,
      padding: '0px',
      overLight: false,
      tintOpacity: 0.42,
      tintColor: '',
      borderOpacity: 0.44,
      shadowIntensity: 0.42,
      finish: 'adaptive',
      refractionIntensity: 0.46,
      fresnelIntensity: 0.52,
      glareIntensity: 0.42,
      dispersionIntensity: 0.18,
      shapeSmoothing: 85,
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
    resolvedTint = clamp(raw.tintOpacity, 0.12, 0.92);
  } else if (typeof raw?.opacity === 'number' && Number.isFinite(raw.opacity)) {
    resolvedTint = clamp(raw.opacity / 100, 0.15, 0.92);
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
  };
}
