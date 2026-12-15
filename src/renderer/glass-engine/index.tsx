import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { GlassSurfaceHost, LiquidGlassPreview } from './GlassSurfaceHost';
import { probeWebGL2Capability } from './LiquidGlassWebGLRenderer';
import {
  LIQUID_GLASS_PRESETS,
  type LiquidGlassPresetId,
  type LiquidGlassSurfaceConfig,
  getPresetConfig,
  resolveLiquidGlassConfig,
} from './presets';

export interface MountedSurfaceHandle {
  update: (nextConfig: Partial<LiquidGlassSurfaceConfig>) => void;
  unmount: () => void;
}

const surfaceRoots = new WeakMap<HTMLElement, Root>();
const previewRoots = new WeakMap<HTMLElement, Root>();
const lastSigMap = new WeakMap<HTMLElement, string>();

function configSignature(cfg: Partial<LiquidGlassSurfaceConfig>, role: string): string {
  const r = resolveLiquidGlassConfig(cfg, role as 'taskbar' | 'notch' | 'popup');
  return [
    r.enabled,
    r.preset,
    r.blurAmount,
    r.saturation,
    r.brightness,
    r.cornerRadius,
    r.padding,
    r.overLight,
    r.tintOpacity,
    r.tintColor,
    r.borderOpacity,
    r.shadowIntensity,
    r.finish,
    r.refractionIntensity,
    r.fresnelIntensity,
    r.glareIntensity,
    r.dispersionIntensity,
    r.shapeSmoothing,
    r.performanceMode,
    r.topFlush ? 1 : 0,
    r.earX || 0,
    r.earY || 0,
    r.autoDimming ? 1 : 0,
    r.surfaceDensity || 'resting',
    r.backdropTone || 'dark',
    r.backdropKey || '',
    r.backdropSrc ? 1 : 0,
    r.paused ? 1 : 0,
  ].join('|');
}

export function mountSurface(
  mountEl: HTMLElement | null,
  initialConfig: Partial<LiquidGlassSurfaceConfig>,
  options: {
    role?: 'taskbar' | 'notch' | 'popup';
    className?: string;
  } = {}
): MountedSurfaceHandle | null {
  if (!mountEl) return null;
  const role = options.role || 'taskbar';
  let root = surfaceRoots.get(mountEl);
  if (!root) {
    root = createRoot(mountEl);
    surfaceRoots.set(mountEl, root);
  }

  const renderIfChanged = (cfg: Partial<LiquidGlassSurfaceConfig>, force = false) => {
    const sig = configSignature(cfg, role);
    if (!force && lastSigMap.get(mountEl) === sig) return;
    lastSigMap.set(mountEl, sig);
    root!.render(
      <GlassSurfaceHost
        config={{ ...cfg }}
        role={role}
        className={options.className || ''}
      />
    );
  };

  renderIfChanged(initialConfig, true);

  return {
    update(nextConfig) {
      renderIfChanged(nextConfig);
    },
    unmount() {
      const r = surfaceRoots.get(mountEl);
      if (r) {
        r.unmount();
        surfaceRoots.delete(mountEl);
        lastSigMap.delete(mountEl);
      }
    },
  };
}

export function mountPreview(
  mountEl: HTMLElement | null,
  config: Partial<LiquidGlassSurfaceConfig>,
  role: 'taskbar' | 'notch'
) {
  if (!mountEl) return null;
  let root = previewRoots.get(mountEl);
  if (!root) {
    root = createRoot(mountEl);
    previewRoots.set(mountEl, root);
  }
  const renderIfChanged = (nextCfg: Partial<LiquidGlassSurfaceConfig>, force = false) => {
    const sig = configSignature(nextCfg, role);
    if (!force && lastSigMap.get(mountEl) === sig) return;
    lastSigMap.set(mountEl, sig);
    root!.render(<LiquidGlassPreview config={{ ...nextCfg }} role={role} />);
  };
  renderIfChanged(config, true);
  return {
    update(nextCfg: Partial<LiquidGlassSurfaceConfig>) {
      renderIfChanged(nextCfg);
    },
  };
}

const MeNotchGlassApi = {
  PRESETS: LIQUID_GLASS_PRESETS,
  getPresetConfig: (id: LiquidGlassPresetId, role: 'taskbar' | 'notch' | 'popup' = 'taskbar') =>
    getPresetConfig(id, role),
  resolveConfig: resolveLiquidGlassConfig,
  probeCapability: probeWebGL2Capability,
  mountSurface,
  mountPreview,
};

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).MeNotchGlass = MeNotchGlassApi;
}

export default MeNotchGlassApi;
