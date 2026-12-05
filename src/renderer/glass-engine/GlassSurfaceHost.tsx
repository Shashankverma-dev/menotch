import React, { Component, type ErrorInfo, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  LiquidGlassWebGLRenderer,
  probeWebGL2Capability,
  type LiquidGlassShaderParams,
} from './LiquidGlassWebGLRenderer';
import { type LiquidGlassSurfaceConfig, resolveLiquidGlassConfig } from './presets';

interface BoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}
interface BoundaryState {
  hasError: boolean;
}

class GlassErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };
  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Graceful CSS fallback keeps UI operational without crashing overlay windows
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function parseHexToTuple(hex: string): [number, number, number] | null {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!m) return null;
  return [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255];
}

function resolveTintTuple(resolved: LiquidGlassSurfaceConfig, role: 'taskbar' | 'notch' | 'popup'): [number, number, number, number] {
  const isLight = resolved.overLight || resolved.finish === 'pearl';
  const darkFloor = role === 'popup' ? 0.44 : role === 'taskbar' ? 0.36 : 0.36;
  const rgb = resolved.tintColor ? parseHexToTuple(resolved.tintColor) : null;
  if (rgb) {
    return [rgb[0], rgb[1], rgb[2], Math.min(0.86, Math.max(darkFloor, resolved.tintOpacity))];
  }
  if (isLight) {
    return [0.95, 0.97, 0.99, Math.min(0.86, Math.max(0.56, resolved.tintOpacity))];
  }
  if (resolved.finish === 'tinted') {
    return [0.05, 0.12, 0.24, Math.min(0.82, Math.max(darkFloor, resolved.tintOpacity))];
  }
  if (resolved.finish === 'clear') {
    return [0.04, 0.06, 0.10, Math.min(0.72, Math.max(darkFloor * 0.85, resolved.tintOpacity))];
  }
  return [0.05, 0.07, 0.11, Math.min(0.82, Math.max(darkFloor, resolved.tintOpacity))];
}

function tupleToRgba(t: [number, number, number, number], alphaScale = 1): string {
  const r = Math.round(t[0] * 255);
  const g = Math.round(t[1] * 255);
  const b = Math.round(t[2] * 255);
  const a = Math.max(0.08, Math.min(0.94, t[3] * alphaScale));
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

function buildStaticBackingStyle(
  resolved: LiquidGlassSurfaceConfig,
  role: 'taskbar' | 'notch' | 'popup' = 'taskbar'
) {
  const isLight = resolved.overLight || resolved.finish === 'pearl';
  const tint = resolveTintTuple(resolved, role);
  const sheen = isLight ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.06)';
  const background = `linear-gradient(180deg, ${sheen} 0%, transparent 32%), linear-gradient(180deg, ${tupleToRgba(tint, 0.90)} 0%, ${tupleToRgba(tint, 1.06)} 100%)`;

  const borderAlpha = resolved.borderOpacity;
  const borderColor = isLight
    ? `rgba(15, 23, 42, ${Math.min(0.22, Math.max(0.11, borderAlpha * 0.24)).toFixed(2)})`
    : `rgba(255, 255, 255, ${Math.min(0.34, Math.max(0.18, borderAlpha * 0.48)).toFixed(2)})`;
  const innerRim = isLight
    ? `rgba(255, 255, 255, ${Math.min(0.95, Math.max(0.72, borderAlpha)).toFixed(2)})`
    : `rgba(255, 255, 255, ${Math.min(0.36, Math.max(0.18, borderAlpha * 0.46)).toFixed(2)})`;
  const shadowAlpha = (resolved.shadowIntensity * (isLight ? 0.12 : 0.24)).toFixed(2);
  const shadowBlur = Math.round(8 + resolved.shadowIntensity * 12);
  const blurPx = Math.round(10 + resolved.blurAmount * 34);

  return {
    tint,
    isLight,
    blurPx,
    background,
    border: `1px solid ${borderColor}`,
    boxShadow: `inset 0 1px 0 ${innerRim}, 0 ${Math.round(3 + resolved.shadowIntensity * 4)}px ${shadowBlur}px rgba(0, 0, 0, ${shadowAlpha})`,
    backdropFilter: `blur(${blurPx}px) saturate(${resolved.saturation}%) brightness(${resolved.brightness.toFixed(2)})`,
  };
}

interface WebGLSurfaceLayerProps {
  shaderParams: LiquidGlassShaderParams;
  shapeWidth?: number;
  shapeHeight?: number;
  onBackendChange?: (backend: 'webgl2' | 'fallback') => void;
}

const WebGLSurfaceLayer: React.FC<WebGLSurfaceLayerProps> = ({
  shaderParams,
  shapeWidth,
  shapeHeight,
  onBackendChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<LiquidGlassWebGLRenderer | null>(null);
  const paramsRef = useRef<LiquidGlassShaderParams>(shaderParams);
  paramsRef.current = shaderParams;

  const drawNow = () => {
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer || !renderer.isReady()) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    const ok = renderer.render(
      rect.width,
      rect.height,
      window.devicePixelRatio || 1,
      paramsRef.current,
      shapeWidth,
      shapeHeight
    );
    onBackendChange?.(ok ? 'webgl2' : 'fallback');
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || shaderParams.performanceMode) {
      onBackendChange?.('fallback');
      return;
    }
    const cap = probeWebGL2Capability();
    if (!cap.webgl2Supported) {
      onBackendChange?.('fallback');
      return;
    }

    const renderer = new LiquidGlassWebGLRenderer(canvas, () => {
      onBackendChange?.('fallback');
    });
    rendererRef.current = renderer;

    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => drawNow())
      : null;
    if (ro) ro.observe(canvas);
    drawNow();
    const rafOnce = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => drawNow())
      : null;

    return () => {
      if (rafOnce !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafOnce);
      if (ro) ro.disconnect();
      renderer.dispose();
      if (rendererRef.current === renderer) rendererRef.current = null;
    };
  }, [shaderParams.performanceMode, shaderParams.hasBackdrop]);

  useEffect(() => {
    drawNow();
  }, [
    shaderParams.isLight,
    shaderParams.cornerRadius,
    shaderParams.shapeSmoothing,
    shaderParams.blurRadiusPx,
    shaderParams.refractionIntensity,
    shaderParams.fresnelIntensity,
    shaderParams.glareIntensity,
    shaderParams.dispersionIntensity,
    shaderParams.borderOpacity,
    shaderParams.performanceMode,
    shaderParams.topFlush,
    shaderParams.earX,
    shaderParams.earY,
    shaderParams.tintRgba[0],
    shaderParams.tintRgba[1],
    shaderParams.tintRgba[2],
    shaderParams.tintRgba[3],
    shapeWidth,
    shapeHeight,
  ]);

  if (shaderParams.performanceMode) return null;
  return <canvas ref={canvasRef} className="mn-lg-webgl-canvas" aria-hidden="true" />;
};

export interface GlassSurfaceHostProps {
  config: Partial<LiquidGlassSurfaceConfig>;
  role?: 'taskbar' | 'notch' | 'popup';
  interactive?: boolean;
  className?: string;
}

const GlassSurfaceHostInner: React.FC<GlassSurfaceHostProps> = ({
  config,
  role = 'taskbar',
  interactive = false,
  className = '',
}) => {
  const resolved = useMemo(() => resolveLiquidGlassConfig(config, role), [config, role]);
  const [backend, setBackend] = useState<'webgl2' | 'fallback'>('fallback');

  if (!resolved.enabled) {
    return null;
  }

  const optical = buildStaticBackingStyle(resolved, role);
  const shaderParams: LiquidGlassShaderParams = useMemo(() => ({
    hasBackdrop: false,
    isLight: optical.isLight,
    cornerRadius: resolved.cornerRadius,
    shapeSmoothing: resolved.shapeSmoothing,
    tintRgba: optical.tint,
    blurRadiusPx: optical.blurPx,
    refractionIntensity: resolved.refractionIntensity,
    fresnelIntensity: resolved.fresnelIntensity,
    glareIntensity: resolved.glareIntensity,
    dispersionIntensity: resolved.dispersionIntensity,
    borderOpacity: resolved.borderOpacity,
    performanceMode: resolved.performanceMode,
    topFlush: Boolean(resolved.topFlush),
    earX: resolved.earX || 0,
    earY: resolved.earY || 0,
  }), [
    optical.isLight,
    optical.blurPx,
    optical.tint[0],
    optical.tint[1],
    optical.tint[2],
    optical.tint[3],
    resolved.cornerRadius,
    resolved.shapeSmoothing,
    resolved.refractionIntensity,
    resolved.fresnelIntensity,
    resolved.glareIntensity,
    resolved.dispersionIntensity,
    resolved.borderOpacity,
    resolved.performanceMode,
    resolved.topFlush,
    resolved.earX,
    resolved.earY,
  ]);

  const appliedRadius = resolved.topFlush ? '0px' : `${resolved.cornerRadius}px`;
  const backingEl = (
    <div
      className={`mn-lg-optical-backing ${backend === 'webgl2' ? 'is-webgl-active' : ''}`}
      style={{
        background: backend === 'webgl2' ? 'transparent' : optical.background,
        border: backend === 'webgl2' ? 'none' : optical.border,
        boxShadow: resolved.topFlush ? 'none' : optical.boxShadow,
        borderRadius: appliedRadius,
        backdropFilter: optical.backdropFilter,
        WebkitBackdropFilter: optical.backdropFilter,
      }}
    />
  );

  return (
    <div
      data-lg-preset={resolved.preset}
      data-lg-mode={resolved.performanceMode ? 'performance' : 'webgl2-studio'}
      data-lg-backend={backend}
      data-lg-finish={resolved.finish || 'adaptive'}
      className={`mn-lg-host mn-lg-static-surface ${resolved.topFlush ? 'is-top-flush' : ''} ${interactive ? 'is-interactive' : ''} ${className}`}
      style={{
        borderRadius: appliedRadius,
        '--mn-lg-backdrop': optical.backdropFilter,
      } as React.CSSProperties}
    >
      <div className="mn-lg-stage">
        <GlassErrorBoundary fallback={backingEl}>
          {backingEl}
          <WebGLSurfaceLayer shaderParams={shaderParams} onBackendChange={setBackend} />
        </GlassErrorBoundary>
      </div>
    </div>
  );
};

export const GlassSurfaceHost = React.memo(GlassSurfaceHostInner);

export interface LiquidGlassPreviewProps {
  config: Partial<LiquidGlassSurfaceConfig>;
  role: 'taskbar' | 'notch';
}

const LiquidGlassPreviewInner: React.FC<LiquidGlassPreviewProps> = ({ config, role }) => {
  const resolved = useMemo(() => resolveLiquidGlassConfig(config, role), [config, role]);
  const optical = buildStaticBackingStyle(resolved, role);
  const [backend, setBackend] = useState<'webgl2' | 'fallback'>('fallback');
  const shapeW = role === 'notch' ? 248 : 300;
  const shapeH = role === 'notch' ? 44 : 50;

  const shaderParams: LiquidGlassShaderParams = useMemo(() => ({
    hasBackdrop: true,
    isLight: optical.isLight,
    cornerRadius: Math.min(22, resolved.cornerRadius),
    shapeSmoothing: resolved.shapeSmoothing,
    tintRgba: [optical.tint[0], optical.tint[1], optical.tint[2], Math.min(0.68, resolved.tintOpacity)],
    blurRadiusPx: optical.blurPx,
    refractionIntensity: resolved.refractionIntensity,
    fresnelIntensity: resolved.fresnelIntensity,
    glareIntensity: resolved.glareIntensity,
    dispersionIntensity: resolved.dispersionIntensity,
    borderOpacity: resolved.borderOpacity,
    performanceMode: resolved.performanceMode,
  }), [
    optical.isLight,
    optical.blurPx,
    optical.tint[0],
    optical.tint[1],
    optical.tint[2],
    resolved.tintOpacity,
    resolved.cornerRadius,
    resolved.shapeSmoothing,
    resolved.refractionIntensity,
    resolved.fresnelIntensity,
    resolved.glareIntensity,
    resolved.dispersionIntensity,
    resolved.borderOpacity,
    resolved.performanceMode,
  ]);

  return (
    <div
      data-lg-backend={backend}
      className={`mn-lg-preview-stage ${optical.isLight ? 'is-bright-bg' : 'is-dark-bg'}`}
      style={{
        '--mn-lg-backdrop': optical.backdropFilter,
        '--mn-lg-bg': optical.background,
        '--mn-lg-border': optical.border,
        '--mn-lg-shadow': optical.boxShadow,
      } as React.CSSProperties}
    >
      {resolved.enabled ? (
        <>
          <div className="mn-lg-preview-backdrop" aria-hidden="true">
            <span className="mn-lg-orb mn-lg-orb-a" />
            <span className="mn-lg-orb mn-lg-orb-b" />
            <span className="mn-lg-grid-lines" />
          </div>
          <GlassErrorBoundary fallback={null}>
            <WebGLSurfaceLayer
              shaderParams={shaderParams}
              shapeWidth={shapeW}
              shapeHeight={shapeH}
              onBackendChange={setBackend}
            />
          </GlassErrorBoundary>
          <div
            className={`mn-lg-preview-pill-wrap ${backend === 'webgl2' ? 'is-webgl' : 'is-css-fallback'}`}
            style={{
              width: `${shapeW}px`,
              height: `${shapeH}px`,
              borderRadius: `${Math.min(22, resolved.cornerRadius)}px`,
              background: backend === 'webgl2' ? 'transparent' : optical.background,
              border: backend === 'webgl2' ? 'none' : optical.border,
              backdropFilter: backend === 'webgl2' ? 'none' : optical.backdropFilter,
              color: optical.isLight ? '#0f172a' : '#f8fafc',
            }}
          >
            {role === 'notch' ? (
              <div className="mn-lg-prev-notch-content">
                <span className="mn-lg-prev-eye" style={{ background: optical.isLight ? '#0f172a' : '#ffffff' }} />
                <span className="mn-lg-prev-label">Liquid Glass ({backend === 'webgl2' ? 'WebGL2' : 'Fallback'})</span>
                <span className="mn-lg-prev-eye" style={{ background: optical.isLight ? '#0f172a' : '#ffffff' }} />
              </div>
            ) : (
              <div className="mn-lg-prev-tb-content">
                <span className="mn-lg-prev-dot" />
                <span className="mn-lg-prev-pill" />
                <span className="mn-lg-prev-pill is-accent" />
                <span className="mn-lg-prev-pill" />
                <span className="mn-lg-prev-clock">1:30 PM</span>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="mn-lg-preview-disabled">Liquid Glass Disabled (Standard Theme Active)</div>
      )}
    </div>
  );
};

export const LiquidGlassPreview = React.memo(LiquidGlassPreviewInner);
