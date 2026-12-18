/**
 * Demand-driven WebGL2 Liquid Glass Renderer (MIT)
 * Adapted from iyinchao/liquid-glass-studio (commit 36e8ef2e512886605c488ad760f1899b909b64ee).
 *
 * Key Desktop Stability Guarantees:
 * - PowerPreference: 'low-power' (keeps discrete GPU asleep on hybrid laptops)
 * - ZERO continuous requestAnimationFrame loop (draws strictly on resize / config / preset change)
 * - Clean GPU resource disposal and automatic fallback on WebGL2 context loss
 */
import { buildRectangleContour, MAX_CONTOUR_POINTS } from './contourUtils';
import {
  HBLUR_FRAGMENT_SHADER,
  MAIN_GLASS_FRAGMENT_SHADER,
  PREVIEW_BG_FRAGMENT_SHADER,
  VBLUR_FRAGMENT_SHADER,
  VERTEX_SHADER,
} from './glShaderSources';
import { buildSmoothCorners } from './smoothShapeUtils';

export interface GlassCapabilityReport {
  webgl2Supported: boolean;
  reason?: string;
}

let cachedCap: GlassCapabilityReport | null = null;

export function probeWebGL2Capability(): GlassCapabilityReport {
  if (cachedCap) return cachedCap;
  try {
    if (typeof document === 'undefined') {
      cachedCap = { webgl2Supported: false, reason: 'No DOM available' };
      return cachedCap;
    }
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
    if (!gl) {
      return { webgl2Supported: false, reason: 'WebGL2 context unavailable' };
    }
    cachedCap = { webgl2Supported: true };
    try {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // Ignore cleanup failures
    }
    return cachedCap;
  } catch (e) {
    return { webgl2Supported: false, reason: e instanceof Error ? e.message : 'Probe error' };
  }
}

export interface LiquidGlassShaderParams {
  hasBackdrop: boolean;
  backdropSource?: TexImageSource | null;
  backdropKey?: string;
  isLight: boolean;
  cornerRadius: number;
  shapeSmoothing: number; // 0..100
  tintRgba: [number, number, number, number];
  blurRadiusPx: number;
  refractionIntensity: number; // 0..1
  fresnelIntensity: number; // 0..1
  glareIntensity: number; // 0..1
  dispersionIntensity: number; // 0..1
  borderOpacity: number; // 0..1
  performanceMode: boolean;
  topFlush?: boolean;
  earX?: number;
  earY?: number;
  scrimBoost?: number;
}

interface CompiledProgram {
  program: WebGLProgram;
  uniforms: Map<string, WebGLUniformLocation>;
}

interface FboTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('Failed to create WebGL2 shader');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const msg = gl.getShaderInfoLog(s) || 'Unknown compile error';
    gl.deleteShader(s);
    throw new Error(msg);
  }
  return s;
}

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): CompiledProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Failed to create WebGL2 program');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const msg = gl.getProgramInfoLog(prog) || 'Unknown link error';
    gl.deleteProgram(prog);
    throw new Error(msg);
  }
  const uniforms = new Map<string, WebGLUniformLocation>();
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (!info) continue;
    const baseName = info.name.replace(/\[\d+\]$/, '');
    const loc = gl.getUniformLocation(prog, info.name);
    if (loc) uniforms.set(baseName, loc);
  }
  return { program: prog, uniforms };
}

function computeGaussianWeights(radius: number): Float32Array {
  const weights = new Float32Array(49);
  const r = Math.max(0, Math.min(48, Math.round(radius)));
  if (r <= 0) {
    weights[0] = 1;
    return weights;
  }
  const sigma = Math.max(0.5, r / 2.2);
  const twoSigmaSq = 2 * sigma * sigma;
  let sum = 0;
  for (let i = 0; i <= r; i++) {
    const w = Math.exp(-(i * i) / twoSigmaSq);
    weights[i] = w;
    sum += i === 0 ? w : 2 * w;
  }
  for (let i = 0; i <= r; i++) weights[i] /= sum;
  return weights;
}

export class LiquidGlassWebGLRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private quadBuf: WebGLBuffer | null = null;
  private mainProg: CompiledProgram | null = null;
  private bgProg: CompiledProgram | null = null;
  private hBlurProg: CompiledProgram | null = null;
  private vBlurProg: CompiledProgram | null = null;
  private bgFbo: FboTarget | null = null;
  private hFbo: FboTarget | null = null;
  private vFbo: FboTarget | null = null;
  private externalBgTex: WebGLTexture | null = null;
  private fallbackTex: WebGLTexture | null = null;
  private lastBgKey = '';
  private disposed = false;
  private onContextLost?: () => void;

  constructor(canvas: HTMLCanvasElement, onContextLost?: () => void) {
    this.canvas = canvas;
    this.onContextLost = onContextLost;
    this.initContext();
  }

  private handleLost = (e: Event) => {
    e.preventDefault();
    this.onContextLost?.();
  };

  private initContext(): boolean {
    if (this.disposed) return false;
    try {
      this.canvas.addEventListener('webglcontextlost', this.handleLost, false);
      const gl = this.canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false,
      });
      if (!gl) return false;
      this.gl = gl;

      const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      this.quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

      this.mainProg = createProgram(gl, VERTEX_SHADER, MAIN_GLASS_FRAGMENT_SHADER);
      const aPos = gl.getAttribLocation(this.mainProg.program, 'a_position');
      if (aPos >= 0) {
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      }

      // 1x1 dummy transparent texture when u_hasBackdrop == 0
      this.fallbackTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.fallbackTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      return true;
    } catch {
      this.dispose();
      return false;
    }
  }

  private lastBgSource: TexImageSource | null = null;

  private ensureBackdropPrograms(): boolean {
    if (!this.gl) return false;
    if (!this.hBlurProg || !this.vBlurProg) {
      try {
        if (!this.hBlurProg) this.hBlurProg = createProgram(this.gl, VERTEX_SHADER, HBLUR_FRAGMENT_SHADER);
        if (!this.vBlurProg) this.vBlurProg = createProgram(this.gl, VERTEX_SHADER, VBLUR_FRAGMENT_SHADER);
      } catch {
        return false;
      }
    }
    if (!this.bgProg) {
      try {
        this.bgProg = createProgram(this.gl, VERTEX_SHADER, PREVIEW_BG_FRAGMENT_SHADER);
      } catch {
        this.bgProg = null;
      }
    }
    return Boolean(this.hBlurProg && this.vBlurProg);
  }

  private ensureFbo(cur: FboTarget | null, w: number, h: number): FboTarget | null {
    const gl = this.gl;
    if (!gl) return null;
    if (cur && cur.w === w && cur.h === h) return cur;
    if (cur) {
      gl.deleteFramebuffer(cur.fbo);
      gl.deleteTexture(cur.tex);
    }
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!tex || !fbo) {
      if (tex) gl.deleteTexture(tex);
      if (fbo) gl.deleteFramebuffer(fbo);
      return null;
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  }

  public isReady(): boolean {
    return Boolean(!this.disposed && this.gl && !this.gl.isContextLost() && this.mainProg);
  }

  public render(cssW: number, cssH: number, dpr: number, params: LiquidGlassShaderParams, shapeW?: number, shapeH?: number): boolean {
    if (!this.isReady() || !this.gl || !this.mainProg) return false;
    const gl = this.gl;
    const safeDpr = Math.max(1, Math.min(3, dpr || 1));
    const pxW = Math.max(2, Math.round(cssW * safeDpr));
    const pxH = Math.max(2, Math.round(cssH * safeDpr));
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }

    const glassW = Math.max(8, shapeW ?? cssW);
    const glassH = Math.max(8, shapeH ?? cssH);
    const maxCr = Math.min(glassW / 2, glassH / 2);
    const cr = Math.max(0, Math.min(maxCr, params.cornerRadius));
    const smoothing = Math.max(0, Math.min(1, params.shapeSmoothing / 100));
    const corners = buildSmoothCorners({ width: glassW, height: glassH, radius: cr, smoothing });
    const contour = buildRectangleContour({ width: glassW, height: glassH, radius: cr, smoothing });

    gl.bindVertexArray(this.vao);

    let bgTex = this.fallbackTex!;
    let blurredTex = this.fallbackTex!;
    let useBackdrop = false;

    if (params.hasBackdrop && this.ensureBackdropPrograms() && this.hBlurProg && this.vBlurProg) {
      const hasExternal = Boolean(params.backdropSource);
      if (hasExternal || this.bgProg) {
        useBackdrop = true;
        const blurR = params.performanceMode
          ? Math.min(6, Math.round(params.blurRadiusPx * 0.25))
          : Math.max(1, Math.min(18, Math.round(params.blurRadiusPx)));
        const bgKey = `${pxW}x${pxH}|${params.isLight ? 1 : 0}|${blurR}|${params.backdropKey || (hasExternal ? 'ext' : 'prev')}`;
        this.hFbo = this.ensureFbo(this.hFbo, pxW, pxH);
        this.vFbo = this.ensureFbo(this.vFbo, pxW, pxH);
        if (!hasExternal) this.bgFbo = this.ensureFbo(this.bgFbo, pxW, pxH);

        let srcTex: WebGLTexture | null = hasExternal ? this.externalBgTex : (this.bgFbo?.tex ?? null);
        if (this.hFbo && this.vFbo && (hasExternal || this.bgFbo)) {
          const srcChanged = hasExternal && this.lastBgSource !== params.backdropSource;
          if (bgKey !== this.lastBgKey || srcChanged) {
            let uploadedOk = false;
            gl.disable(gl.BLEND);
            gl.viewport(0, 0, pxW, pxH);

            if (hasExternal && params.backdropSource) {
              if (!this.externalBgTex) {
                this.externalBgTex = gl.createTexture();
              }
              srcTex = this.externalBgTex;
              if (srcTex) {
                gl.bindTexture(gl.TEXTURE_2D, srcTex);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, params.backdropSource);
                gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                uploadedOk = true;
              }
            } else if (this.bgFbo && this.bgProg) {
              uploadedOk = true;
              // Pass 1: Studio optical preview backdrop (Settings preview card only)
              gl.bindFramebuffer(gl.FRAMEBUFFER, this.bgFbo.fbo);
              gl.useProgram(this.bgProg.program);
              gl.uniform2f(this.bgProg.uniforms.get('u_resolution') ?? null, pxW, pxH);
              gl.uniform1i(this.bgProg.uniforms.get('u_isLightBg') ?? null, params.isLight ? 1 : 0);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
              srcTex = this.bgFbo.tex;
            }

            if (srcTex) {
              // Pass 2 & 3: Reference VBlur -> HBlur separable Gaussian pipeline
              const weights = computeGaussianWeights(blurR);
              gl.bindFramebuffer(gl.FRAMEBUFFER, this.vFbo.fbo);
              gl.useProgram(this.vBlurProg.program);
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, srcTex);
              gl.uniform1i(this.vBlurProg.uniforms.get('u_prevPassTexture') ?? null, 0);
              gl.uniform2f(this.vBlurProg.uniforms.get('u_resolution') ?? null, pxW, pxH);
              gl.uniform1i(this.vBlurProg.uniforms.get('u_blurRadius') ?? null, blurR);
              gl.uniform1fv(this.vBlurProg.uniforms.get('u_blurWeights') ?? null, weights);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

              gl.bindFramebuffer(gl.FRAMEBUFFER, this.hFbo.fbo);
              gl.useProgram(this.hBlurProg.program);
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, this.vFbo.tex);
              gl.uniform1i(this.hBlurProg.uniforms.get('u_prevPassTexture') ?? null, 0);
              gl.uniform2f(this.hBlurProg.uniforms.get('u_resolution') ?? null, pxW, pxH);
              gl.uniform1i(this.hBlurProg.uniforms.get('u_blurRadius') ?? null, blurR);
              gl.uniform1fv(this.hBlurProg.uniforms.get('u_blurWeights') ?? null, weights);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
              if (uploadedOk) {
                this.lastBgKey = bgKey;
                this.lastBgSource = hasExternal ? (params.backdropSource ?? null) : null;
              }
            }
          }
          if (srcTex) {
            bgTex = srcTex;
            blurredTex = this.hFbo.tex;
          }
        }
      }
    }

    // Final Pass: Render SDF Refraction + Fresnel + LCH Specular Glare
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pxW, pxH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);

    const u = this.mainProg.uniforms;
    gl.useProgram(this.mainProg.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, blurredTex);
    gl.uniform1i(u.get('u_blurredBg') ?? null, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bgTex);
    gl.uniform1i(u.get('u_bg') ?? null, 1);

    gl.uniform1i(u.get('u_hasBackdrop') ?? null, useBackdrop ? 1 : 0);
    gl.uniform1i(u.get('u_topFlush') ?? null, params.topFlush ? 1 : 0);
    gl.uniform1f(u.get('u_earX') ?? null, Math.max(0, params.earX || 0));
    gl.uniform1f(u.get('u_earY') ?? null, Math.max(0, params.earY || 0));
    gl.uniform1f(u.get('u_scrimBoost') ?? null, Math.max(0, Math.min(1, params.scrimBoost || 0)));
    gl.uniform1i(u.get('u_isLight') ?? null, params.isLight ? 1 : 0);
    gl.uniform2f(u.get('u_resolution') ?? null, pxW, pxH);
    gl.uniform1f(u.get('u_dpr') ?? null, safeDpr);
    gl.uniform1f(u.get('u_shapeWidth') ?? null, glassW);
    gl.uniform1f(u.get('u_shapeHeight') ?? null, glassH);
    gl.uniform1f(u.get('u_shapeRadius') ?? null, cr);
    gl.uniform4fv(u.get('u_cornerHorizontal') ?? null, corners.horizontal);
    gl.uniform4fv(u.get('u_cornerVertical') ?? null, corners.vertical);
    gl.uniform4fv(u.get('u_tint') ?? null, params.tintRgba);

    // Optical refraction & dispersion parameters (calibrated to iyinchao/liquid-glass-studio)
    // Scale rim thickness & Fresnel/Glare falloff on compact bars (e.g. 28px notch) so specular rim hugs the bevel without washing out center text
    const minHalfDim = Math.min(glassW, glassH) * 0.5;
    const rimScale = (!useBackdrop && minHalfDim < 28) ? Math.max(0.24, minHalfDim / 28) : 1.0;
    const refK = Math.max(0, Math.min(1, params.refractionIntensity));
    gl.uniform1i(u.get('u_blurEdge') ?? null, 1);
    gl.uniform1f(u.get('u_refThickness') ?? null, (12 + refK * 18) * rimScale);
    gl.uniform1f(u.get('u_refDistance') ?? null, 0.03 + refK * 0.08);
    gl.uniform1f(u.get('u_refFactor') ?? null, 1.24 + refK * 0.34);
    gl.uniform1f(u.get('u_refDispersion') ?? null, params.performanceMode ? 0 : params.dispersionIntensity * 10.0);

    // Fresnel edge reflection (matches reference 20% hardness + 30 range, scaled on thin capsules)
    const fresnelK = Math.max(0, Math.min(1, params.fresnelIntensity));
    gl.uniform1f(u.get('u_refFresnelRange') ?? null, 32 * rimScale);
    gl.uniform1f(u.get('u_refFresnelFactor') ?? null, fresnelK * (rimScale < 1 ? 0.52 : 0.65));
    gl.uniform1f(u.get('u_refFresnelHardness') ?? null, rimScale < 1 ? 0.08 : 0.20);

    // Dual-sided diagonal solar specular glare (matches reference 20% hardness + 80% opposite factor)
    const glareK = Math.max(0, Math.min(1, params.glareIntensity));
    gl.uniform1f(u.get('u_glareRange') ?? null, 30 * rimScale);
    gl.uniform1f(u.get('u_glareConvergence') ?? null, 0.50);
    gl.uniform1f(u.get('u_glareOppositeFactor') ?? null, 0.80);
    gl.uniform1f(u.get('u_glareFactor') ?? null, glareK * (rimScale < 1 ? 0.62 : 0.90));
    gl.uniform1f(u.get('u_glareHardness') ?? null, rimScale < 1 ? 0.08 : 0.20);
    gl.uniform1f(u.get('u_glareAngle') ?? null, -0.58);

    // Subtle 1px dark outer refractive bevel (provides crisp edge legibility over white backgrounds)
    gl.uniform1f(u.get('u_darkEdgeWidth') ?? null, 1.0);
    gl.uniform1f(u.get('u_darkEdgeFactor') ?? null, Math.max(0.16, Math.min(0.60, params.borderOpacity * 0.56)));
    gl.uniform1f(u.get('u_darkEdgeSoftness') ?? null, 0.35);
    gl.uniform1f(u.get('u_darkEdgeFade') ?? null, 0.67);
    gl.uniform1f(u.get('u_darkEdgeRange') ?? null, 0.75);
    gl.uniform1f(u.get('u_darkEdgeLighting') ?? null, 0.25);

    gl.uniform1i(u.get('u_contourCount') ?? null, Math.min(MAX_CONTOUR_POINTS, contour.count));
    gl.uniform4fv(u.get('u_contourPoints') ?? null, contour.points);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    return true;
  }

  public releaseBackdropBuffers(): void {
    const gl = this.gl;
    if (!gl) return;
    [this.bgFbo, this.hFbo, this.vFbo].forEach((f) => {
      if (f) {
        try { gl.deleteFramebuffer(f.fbo); } catch {}
        try { gl.deleteTexture(f.tex); } catch {}
      }
    });
    this.bgFbo = null;
    this.hFbo = null;
    this.vFbo = null;
    if (this.externalBgTex) {
      try { gl.deleteTexture(this.externalBgTex); } catch {}
      this.externalBgTex = null;
    }
    this.lastBgKey = '';
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.canvas.removeEventListener('webglcontextlost', this.handleLost, false);
    } catch {
      // Ignore
    }
    const gl = this.gl;
    if (gl) {
      this.releaseBackdropBuffers();
      if (this.fallbackTex) try { gl.deleteTexture(this.fallbackTex); } catch {}
      [this.mainProg, this.bgProg, this.hBlurProg, this.vBlurProg].forEach((p) => {
        if (p) try { gl.deleteProgram(p.program); } catch {}
      });
      if (this.quadBuf) try { gl.deleteBuffer(this.quadBuf); } catch {}
      if (this.vao) try { gl.deleteVertexArray(this.vao); } catch {}
      try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
    }
    this.gl = null;
    this.mainProg = null;
    this.bgProg = null;
    this.hBlurProg = null;
    this.vBlurProg = null;
  }
}
