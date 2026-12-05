/**
 * WebGL2 Liquid Glass GLSL Shaders adapted from iyinchao/liquid-glass-studio
 * Reference commit: 36e8ef2e512886605c488ad760f1899b909b64ee
 *
 * MIT License — Copyright (c) 2024 Charles Yin
 * Preserved LCH color conversions (sRGB <-> XYZ <-> Lab <-> LCH), continuous
 * corner rounded-rect SDF, Snell's-law boundary refraction, Fresnel reflections,
 * LCH specular glare, rim contour shading, and separable Gaussian blur.
 */

export const VERTEX_SHADER = `#version 300 es
in vec4 a_position;
out vec2 v_uv;

void main() {
  v_uv = (a_position.xy + 1.0) * 0.5;
  gl_Position = a_position;
}
`;

export const PREVIEW_BG_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform vec2 u_resolution;
uniform int u_isLightBg;
out vec4 fragColor;

void main() {
  vec2 uv = v_uv;
  vec3 c1 = u_isLightBg == 1 ? vec3(0.88, 0.95, 0.99) : vec3(0.035, 0.051, 0.102);
  vec3 c2 = u_isLightBg == 1 ? vec3(0.73, 0.90, 0.99) : vec3(0.090, 0.145, 0.329);
  vec3 col = mix(c1, c2, clamp(uv.x * 0.65 + uv.y * 0.45, 0.0, 1.0));

  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

  // Studio optical orbs to reveal genuine edge refraction & dispersion
  float dOrb1 = length(p - vec2(-0.55 * aspect * 0.5, 0.12));
  float orb1 = 1.0 - smoothstep(0.18, 0.38, dOrb1);
  vec3 orb1Col = mix(vec3(0.22, 0.74, 0.97), vec3(0.51, 0.55, 0.97), clamp(uv.x, 0.0, 1.0));
  col = mix(col, orb1Col, orb1 * 0.78);

  float dOrb2 = length(p - vec2(0.58 * aspect * 0.5, -0.16));
  float orb2 = 1.0 - smoothstep(0.20, 0.42, dOrb2);
  vec3 orb2Col = mix(vec3(0.96, 0.45, 0.71), vec3(0.98, 0.57, 0.24), clamp(uv.y, 0.0, 1.0));
  col = mix(col, orb2Col, orb2 * 0.72);

  // Subtle architectural grid lines
  vec2 px = uv * u_resolution;
  float gx = 1.0 - smoothstep(0.0, 1.25, abs(mod(px.x, 22.0) - 11.0));
  float gy = 1.0 - smoothstep(0.0, 1.25, abs(mod(px.y, 22.0) - 11.0));
  float grid = max(gx, gy) * (u_isLightBg == 1 ? 0.14 : 0.12);
  col = mix(col, u_isLightBg == 1 ? vec3(0.06, 0.09, 0.16) : vec3(1.0), grid);

  fragColor = vec4(col, 1.0);
}
`;

export const HBLUR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
#define MAX_BLUR_RADIUS 48
in vec2 v_uv;
uniform sampler2D u_prevPassTexture;
uniform vec2 u_resolution;
uniform int u_blurRadius;
uniform float u_blurWeights[MAX_BLUR_RADIUS + 1];
out vec4 fragColor;

void main() {
  vec2 texelSize = 1.0 / max(u_resolution, vec2(1.0));
  vec4 color = texture(u_prevPassTexture, v_uv) * u_blurWeights[0];
  for (int i = 1; i <= MAX_BLUR_RADIUS; ++i) {
    if (i > u_blurRadius) break;
    float w = u_blurWeights[i];
    vec2 off = vec2(float(i) * texelSize.x, 0.0);
    color += texture(u_prevPassTexture, clamp(v_uv + off, vec2(0.001), vec2(0.999))) * w;
    color += texture(u_prevPassTexture, clamp(v_uv - off, vec2(0.001), vec2(0.999))) * w;
  }
  fragColor = color;
}
`;

export const VBLUR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
#define MAX_BLUR_RADIUS 48
in vec2 v_uv;
uniform sampler2D u_prevPassTexture;
uniform vec2 u_resolution;
uniform int u_blurRadius;
uniform float u_blurWeights[MAX_BLUR_RADIUS + 1];
out vec4 fragColor;

void main() {
  vec2 texelSize = 1.0 / max(u_resolution, vec2(1.0));
  vec4 color = texture(u_prevPassTexture, v_uv) * u_blurWeights[0];
  for (int i = 1; i <= MAX_BLUR_RADIUS; ++i) {
    if (i > u_blurRadius) break;
    float w = u_blurWeights[i];
    vec2 off = vec2(0.0, float(i) * texelSize.y);
    color += texture(u_prevPassTexture, clamp(v_uv + off, vec2(0.001), vec2(0.999))) * w;
    color += texture(u_prevPassTexture, clamp(v_uv - off, vec2(0.001), vec2(0.999))) * w;
  }
  fragColor = color;
}
`;

const GLSL_MATH = `
float safeAsin(float x) {
  return asin(clamp(x, -1.0, 1.0));
}
`;

const GLSL_COLOR = `
const vec3 D65_WHITE = vec3(0.95045592705, 1.0, 1.08905775076);
vec3 WHITE = D65_WHITE;
const mat3 RGB_TO_XYZ_M = mat3(
  0.4124, 0.3576, 0.1805,
  0.2126, 0.7152, 0.0722,
  0.0193, 0.1192, 0.9505
);
const mat3 XYZ_TO_RGB_M = mat3(
   3.2406255, -1.537208 , -0.4986286,
  -0.9689307,  1.8757561,  0.0415175,
   0.0557101, -0.2040211,  1.0569959
);
float UNCOMPAND_SRGB(float a) {
  return a > 0.04045 ? pow((a + 0.055) / 1.055, 2.4) : a / 12.92;
}
float COMPAND_RGB(float a) {
  return a <= 0.0031308 ? 12.92 * a : 1.055 * pow(max(a, 0.0), 0.41666666666) - 0.055;
}
vec3 RGB_TO_XYZ(vec3 rgb) { return rgb * RGB_TO_XYZ_M; }
vec3 SRGB_TO_RGB(vec3 srgb) { return vec3(UNCOMPAND_SRGB(srgb.x), UNCOMPAND_SRGB(srgb.y), UNCOMPAND_SRGB(srgb.z)); }
vec3 RGB_TO_SRGB(vec3 rgb) { return vec3(COMPAND_RGB(rgb.x), COMPAND_RGB(rgb.y), COMPAND_RGB(rgb.z)); }
vec3 SRGB_TO_XYZ(vec3 srgb) { return RGB_TO_XYZ(SRGB_TO_RGB(srgb)); }
float XYZ_TO_LAB_F(float x) {
  return x > 0.00885645167 ? pow(x, 0.333333333) : 7.78703703704 * x + 0.13793103448;
}
vec3 XYZ_TO_LAB(vec3 xyz) {
  vec3 xyz_scaled = xyz / WHITE;
  xyz_scaled = vec3(XYZ_TO_LAB_F(xyz_scaled.x), XYZ_TO_LAB_F(xyz_scaled.y), XYZ_TO_LAB_F(xyz_scaled.z));
  return vec3(116.0 * xyz_scaled.y - 16.0, 500.0 * (xyz_scaled.x - xyz_scaled.y), 200.0 * (xyz_scaled.y - xyz_scaled.z));
}
vec3 SRGB_TO_LAB(vec3 srgb) { return XYZ_TO_LAB(SRGB_TO_XYZ(srgb)); }
vec3 LAB_TO_LCH(vec3 Lab) { return vec3(Lab.x, sqrt(dot(Lab.yz, Lab.yz)), atan(Lab.z, Lab.y) * 57.2957795131); }
vec3 SRGB_TO_LCH(vec3 srgb) { return LAB_TO_LCH(SRGB_TO_LAB(srgb)); }
vec3 XYZ_TO_RGB(vec3 xyz) { return xyz * XYZ_TO_RGB_M; }
vec3 XYZ_TO_SRGB(vec3 xyz) { return RGB_TO_SRGB(XYZ_TO_RGB(xyz)); }
float LAB_TO_XYZ_F(float x) { return x > 0.206897 ? x * x * x : 0.12841854934 * (x - 0.137931034); }
vec3 LAB_TO_XYZ(vec3 Lab) {
  float w = (Lab.x + 16.0) / 116.0;
  return WHITE * vec3(LAB_TO_XYZ_F(w + Lab.y / 500.0), LAB_TO_XYZ_F(w), LAB_TO_XYZ_F(w - Lab.z / 200.0));
}
vec3 LAB_TO_SRGB(vec3 lab) { return XYZ_TO_SRGB(LAB_TO_XYZ(lab)); }
vec3 LCH_TO_LAB(vec3 LCh) { return vec3(LCh.x, LCh.y * cos(LCh.z * 0.01745329251), LCh.y * sin(LCh.z * 0.01745329251)); }
vec3 LCH_TO_SRGB(vec3 lch) { return LAB_TO_SRGB(LCH_TO_LAB(lch)); }
`;

const GLSL_SDF = `
vec2 transitionPosition(float t, vec4 k) {
  return vec2(k.x * (6.0 * t - 3.0 * t * t) + k.y * t * t * t, k.z * t * t * t);
}

vec2 transitionTangent(float t, vec4 k) {
  return vec2(6.0 * k.x * (1.0 - t) + 3.0 * k.y * t * t, 3.0 * k.z * t * t);
}

vec2 transitionDistance(vec2 p, vec4 k) {
  vec2 end = vec2(3.0 * k.x + k.y, k.z);
  float low = 0.0;
  float high = 1.0;
  float t = 0.0;
  float best = 1e30;
  vec2 previous = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    float from = float(i) / 8.0;
    vec2 nextPoint = transitionPosition(from + 0.125, k);
    vec2 edge = nextPoint - previous;
    float along = clamp(dot(p - previous, edge) / max(dot(edge, edge), 1e-12), 0.0, 1.0);
    vec2 delta = p - mix(previous, nextPoint, along);
    float distance = dot(delta, delta);
    if (distance < best) {
      best = distance;
      t = from + along / 8.0;
      low = max(0.0, from - 0.125);
      high = min(1.0, from + 0.25);
    }
    previous = nextPoint;
  }
  for (int i = 0; i < 10; i++) {
    vec2 offset = transitionPosition(t, k) - p;
    vec2 tangent = transitionTangent(t, k);
    float f = dot(offset, tangent);
    if (f > 0.0) high = t;
    else low = t;
    vec2 second = vec2(-6.0 * k.x + 6.0 * k.y * t, 6.0 * k.z * t);
    float derivative = dot(tangent, tangent) + dot(offset, second);
    float next = t - f / max(derivative, 0.00000001);
    if (abs(next - t) < 0.0000005) break;
    if (next <= low || next >= high || derivative <= 0.0) next = 0.5 * (low + high);
    t = next;
  }
  vec2 offset = p - transitionPosition(t, k);
  vec2 tangent = transitionTangent(t, k);
  vec2 result = vec2(dot(offset, offset), dot(offset, vec2(tangent.y, -tangent.x)));
  if (dot(p, p) < result.x) result = vec2(dot(p, p), -p.y);
  vec2 endOffset = p - end;
  if (dot(endOffset, endOffset) < result.x) {
    result = vec2(dot(endOffset, endOffset), dot(endOffset, vec2(k.z, -k.y)));
  }
  return result;
}

float continuousRoundedRectSDF(vec2 p, vec2 halfSize, float radius) {
  p = abs(p);
  if (radius < 0.0000001) {
    vec2 d = p - halfSize;
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
  }
  p /= radius;
  halfSize /= radius;
  vec4 top = u_cornerHorizontal;
  vec4 side = u_cornerVertical;
  vec2 start = max(halfSize - vec2(1.0) - vec2(top.w, side.w), vec2(0.0));
  vec2 topOffset = p - vec2(clamp(p.x, 0.0, start.x), halfSize.y);
  vec2 nearest = vec2(dot(topOffset, topOffset), topOffset.y);
  vec2 sideOffset = p - vec2(halfSize.x, clamp(p.y, 0.0, start.y));
  if (dot(sideOffset, sideOffset) < nearest.x) nearest = vec2(dot(sideOffset, sideOffset), sideOffset.x);

  vec2 radial = p - (halfSize - vec2(1.0));
  vec2 sideNormal = vec2(1.0, 0.0);
  vec2 topNormal = vec2(0.0, 1.0);
  if (side.z > 0.0) sideNormal = normalize(vec2(side.y, side.z));
  if (top.z > 0.0) topNormal = normalize(vec2(top.z, top.y));
  vec2 circlePoint = radial / max(length(radial), 0.0000001);
  if (sideNormal.x * radial.y - sideNormal.y * radial.x < 0.0) circlePoint = sideNormal;
  else if (radial.x * topNormal.y - radial.y * topNormal.x < 0.0) circlePoint = topNormal;
  else if (dot(radial, radial) < 0.000000000001) circlePoint = sideNormal;
  vec2 circleOffset = radial - circlePoint;
  vec2 circleCandidate = vec2(dot(circleOffset, circleOffset), dot(circleOffset, circlePoint));
  if (circleCandidate.x < nearest.x) nearest = circleCandidate;

  if (top.z > 0.0) {
    vec2 query = vec2(p.x - start.x, halfSize.y - p.y);
    vec2 extent = vec2(3.0 * top.x + top.y, top.z);
    vec2 boxOffset = max(max(-query, query - extent), vec2(0.0));
    if (dot(boxOffset, boxOffset) < nearest.x) {
      vec2 candidate = transitionDistance(query, top);
      if (candidate.x < nearest.x) nearest = candidate;
    }
  }
  if (side.z > 0.0) {
    vec2 query = vec2(p.y - start.y, halfSize.x - p.x);
    vec2 extent = vec2(3.0 * side.x + side.y, side.z);
    vec2 boxOffset = max(max(-query, query - extent), vec2(0.0));
    if (dot(boxOffset, boxOffset) < nearest.x) {
      vec2 candidate = transitionDistance(query, side);
      if (candidate.x < nearest.x) nearest = candidate;
    }
  }
  return sqrt(max(nearest.x, 0.0)) * (nearest.y < 0.0 ? -1.0 : 1.0) * radius;
}

float mainSDF(vec2 centerPx, vec2 fragPx) {
  vec2 p2n = (fragPx - centerPx) / u_resolution.y;
  vec2 halfSize = vec2(u_shapeWidth, u_shapeHeight) * (0.5 * u_dpr / u_resolution.y);
  float rad = u_shapeRadius * u_dpr / u_resolution.y;
  if (u_topFlush == 1) {
    float earXN = u_earX * u_dpr / u_resolution.y;
    float earYN = u_earY * u_dpr / u_resolution.y;
    float coreHalfW = max(0.001, halfSize.x - earXN);
    if (p2n.y >= 0.0) {
      float distFromTop = max(halfSize.y - p2n.y, 0.0);
      float s = 1.0 - clamp(distFromTop / max(earYN, 0.0001), 0.0, 1.0);
      float earCurve = earXN * (s * s * (3.0 - 2.0 * s));
      float edgeX = coreHalfW + earCurve;
      return abs(p2n.x) - edgeX;
    }
    return continuousRoundedRectSDF(p2n, vec2(coreHalfW, halfSize.y), rad);
  }
  return continuousRoundedRectSDF(
    p2n,
    halfSize,
    rad
  );
}
`;

export const MAIN_GLASS_FRAGMENT_SHADER = `#version 300 es
precision highp float;

#define PI (3.14159265359)
const float N_R = 1.0 - 0.02;
const float N_G = 1.0;
const float N_B = 1.0 + 0.02;

in vec2 v_uv;
uniform sampler2D u_blurredBg;
uniform sampler2D u_bg;
uniform int u_hasBackdrop;
uniform int u_topFlush;
uniform float u_earX;
uniform float u_earY;
uniform vec2 u_resolution;
uniform float u_dpr;
uniform float u_shapeWidth;
uniform float u_shapeHeight;
uniform float u_shapeRadius;
uniform vec4 u_cornerHorizontal;
uniform vec4 u_cornerVertical;
uniform vec4 u_tint;
uniform float u_refThickness;
uniform float u_refDistance;
uniform float u_refFactor;
uniform float u_refDispersion;
uniform float u_refFresnelRange;
uniform float u_refFresnelFactor;
uniform float u_refFresnelHardness;
uniform float u_darkEdgeWidth;
uniform float u_darkEdgeFactor;
uniform float u_darkEdgeSoftness;
uniform float u_darkEdgeFade;
uniform float u_darkEdgeRange;
uniform float u_darkEdgeLighting;
uniform int u_contourCount;
uniform vec4 u_contourPoints[128];
uniform float u_glareRange;
uniform float u_glareConvergence;
uniform float u_glareOppositeFactor;
uniform float u_glareFactor;
uniform float u_glareHardness;
uniform float u_glareAngle;
uniform int u_isLight;

out vec4 fragColor;

${GLSL_MATH}
${GLSL_SDF}
${GLSL_COLOR}

vec2 getNormal(vec2 centerPx, vec2 p) {
  vec2 h = vec2(max(abs(dFdx(p.x)), 0.0001), max(abs(dFdy(p.y)), 0.0001));
  vec2 grad = vec2(
    mainSDF(centerPx, p + vec2(h.x, 0.0)) - mainSDF(centerPx, p - vec2(h.x, 0.0)),
    mainSDF(centerPx, p + vec2(0.0, h.y)) - mainSDF(centerPx, p - vec2(0.0, h.y))
  ) / (2.0 * h);
  return grad * 1.414213562 * 1000.0;
}

float vec2ToAngle(vec2 v) {
  if (dot(v, v) < 0.000000000001) return 0.0;
  float angle = atan(v.y, v.x);
  if (angle < 0.0) angle += 2.0 * PI;
  return angle;
}

vec4 getTextureDispersion(sampler2D tex1, sampler2D tex2, float mixRate, vec2 offset, float factor) {
  vec4 pixel = vec4(1.0);
  vec2 uvR = clamp(v_uv + offset * (1.0 - (N_R - 1.0) * factor), vec2(0.001), vec2(0.999));
  vec2 uvG = clamp(v_uv + offset * (1.0 - (N_G - 1.0) * factor), vec2(0.001), vec2(0.999));
  vec2 uvB = clamp(v_uv + offset * (1.0 - (N_B - 1.0) * factor), vec2(0.001), vec2(0.999));

  float bgR = texture(tex1, uvR).r;
  float bgG = texture(tex1, uvG).g;
  float bgB = texture(tex1, uvB).b;
  float blurR = texture(tex2, uvR).r;
  float blurG = texture(tex2, uvG).g;
  float blurB = texture(tex2, uvB).b;

  pixel.r = mix(bgR, blurR, mixRate);
  pixel.g = mix(bgG, blurG, mixRate);
  pixel.b = mix(bgB, blurB, mixRate);
  return pixel;
}

vec2 rectangleContourPhase(vec2 pixel) {
  float bestDistance = 1e30;
  float fraction = 0.0;
  for (int i = 0; i < 128; i++) {
    if (i >= u_contourCount) break;
    vec4 a = u_contourPoints[i];
    int next = (i + 1) % u_contourCount;
    vec4 b = u_contourPoints[next];
    vec2 edge = b.xy - a.xy;
    float t = clamp(dot(pixel - a.xy, edge) / max(dot(edge, edge), 0.000001), 0.0, 1.0);
    vec2 offset = pixel - mix(a.xy, b.xy, t);
    float distance = dot(offset, offset);
    if (distance < bestDistance) {
      bestDistance = distance;
      fraction = mix(a.z, b.z + (next == 0 ? 1.0 : 0.0), t);
    }
  }
  float phase = 4.0 * PI * fraction;
  return vec2(cos(phase), sin(phase));
}

vec2 doublePhase(vec2 v, float denominator) {
  return vec2(v.x * v.x - v.y * v.y, 2.0 * v.x * v.y) / max(denominator, 1e-12);
}

void main() {
  vec2 u_resolution1x = u_resolution.xy / max(u_dpr, 1.0);
  vec2 centerPx = u_resolution.xy * 0.5;
  float merged = mainSDF(centerPx, gl_FragCoord.xy);

  vec2 sdfGradientVector = vec2(dFdx(merged), dFdy(merged));
  float sdfGradient = max(length(sdfGradientVector), 0.000001);
  float insideDistance = max(-merged / (sdfGradient * u_dpr), 0.0);
  float edgeSoftness = max(u_darkEdgeSoftness, 0.5 / u_dpr);

  float rimShade = 0.0;
  if (u_contourCount > 1 && u_darkEdgeWidth > 0.0 && u_darkEdgeFactor > 0.0 &&
      abs(merged) / (sdfGradient * u_dpr) < u_darkEdgeWidth + edgeSoftness + 2.0 / u_dpr) {
    vec2 rectPhase = rectangleContourPhase((gl_FragCoord.xy - centerPx) / u_dpr);
    float dxm = 0.5 * (mainSDF(centerPx, gl_FragCoord.xy + vec2(1.0, 0.0)) - mainSDF(centerPx, gl_FragCoord.xy - vec2(1.0, 0.0)));
    float dym = 0.5 * (mainSDF(centerPx, gl_FragCoord.xy + vec2(0.0, 1.0)) - mainSDF(centerPx, gl_FragCoord.xy - vec2(0.0, 1.0)));
    vec2 grad = vec2(dxm, dym);
    float refLen = length(grad);
    vec2 physPhase = doublePhase(grad, refLen * refLen);
    vec2 phase = mix(rectPhase, physPhase, clamp(u_darkEdgeLighting, 0.0, 1.0));
    float signal = dot(phase, vec2(cos(2.0 * u_glareAngle), -sin(2.0 * u_glareAngle)));
    float progress = acos(clamp(signal, -1.0, 1.0)) / PI;
    float arcRate = max(u_contourPoints[0].w, 2.0 / (PI * 100.0));
    float coverage = clamp(u_darkEdgeRange, 0.0, 1.0);
    float fade = coverage * clamp(u_darkEdgeFade, 0.0, 1.0);
    float antialias = max(arcRate / u_dpr, 0.00001);
    rimShade = (1.0 - smoothstep(
      max(coverage - max(fade, antialias), 0.0),
      max(coverage, 0.00001),
      progress
    )) * step(0.00001, coverage);
  }

  float darkEdgeOpacity = u_darkEdgeFactor * rimShade *
    step(0.0001, u_darkEdgeWidth) *
    (1.0 - smoothstep(max(u_darkEdgeWidth - edgeSoftness, 0.0), u_darkEdgeWidth + edgeSoftness, insideDistance));

  float shapeCov = 1.0 - smoothstep(-0.001, 0.001, merged);
  if (shapeCov <= 0.001 && u_hasBackdrop == 0) {
    fragColor = vec4(0.0);
    return;
  }

  float nmerged = max(0.0, -1.0 * (merged * u_resolution1x.y));
  float refThick = max(u_refThickness, 0.001);
  float x_R_ratio = clamp(1.0 - nmerged / refThick, 0.0, 1.0);
  float thetaI = safeAsin(pow(x_R_ratio, 2.0));
  float thetaT = safeAsin(1.0 / max(u_refFactor, 1.001) * sin(thetaI));
  float edgeFactor = (nmerged < refThick) ? (-1.0 * tan(thetaT - thetaI)) : 0.0;

  vec2 normal = getNormal(centerPx, gl_FragCoord.xy);
  float normLen = clamp(length(normal), 0.0, 1.0);

  float fresnelFactor = clamp(
    pow(max(0.0, 1.0 + merged * u_resolution1x.y / 1500.0 * pow(500.0 / max(u_refFresnelRange, 1.0), 2.0) + u_refFresnelHardness), 5.0),
    0.0, 1.0
  );

  float glareGeoFactor = clamp(
    pow(max(0.0, 1.0 + merged * u_resolution1x.y / 1500.0 * pow(500.0 / max(u_glareRange, 1.0), 2.0) + u_glareHardness), 5.0),
    0.0, 1.0
  );

  float glareAng = (vec2ToAngle(normalize(normal + vec2(1e-6))) - PI / 4.0 + u_glareAngle) * 2.0;
  int glareFarside = ((glareAng > PI * 1.5 && glareAng < PI * 3.5) || (glareAng < -PI * 0.5)) ? 1 : 0;
  float glareAngleFactor = (0.5 + sin(glareAng) * 0.5) * (glareFarside == 1 ? 1.2 * u_glareOppositeFactor : 1.2) * u_glareFactor;
  glareAngleFactor = clamp(pow(max(glareAngleFactor, 0.0), 0.1 + u_glareConvergence * 2.0), 0.0, 1.0);

  if (u_hasBackdrop == 1) {
    vec4 bgTex = texture(u_bg, v_uv);
    vec4 baseColor;
    if (edgeFactor <= 0.0) {
      baseColor = mix(texture(u_blurredBg, v_uv), vec4(u_tint.rgb, 1.0), u_tint.a * 0.8);
    } else {
      float edgeH = clamp(nmerged / refThick, 0.0, 1.0);
      vec2 refOffset = -normal * edgeFactor * u_refDistance * u_dpr * vec2(u_resolution.y / max(u_resolution.x, 1.0), 1.0);
      vec4 refracted = getTextureDispersion(u_bg, u_blurredBg, edgeH, refOffset, u_refDispersion);
      baseColor = mix(refracted, vec4(u_tint.rgb, 1.0), u_tint.a * 0.8);
    }
    vec3 fresnelLCH = SRGB_TO_LCH(mix(vec3(1.0), u_tint.rgb, u_tint.a * 0.5));
    fresnelLCH.x = clamp(fresnelLCH.x + 20.0 * fresnelFactor * u_refFresnelFactor, 0.0, 100.0);
    baseColor = mix(baseColor, vec4(LCH_TO_SRGB(fresnelLCH), 1.0), clamp(fresnelFactor * u_refFresnelFactor * 0.7 * normLen, 0.0, 1.0));

    vec3 glareLCH = SRGB_TO_LCH(mix(baseColor.rgb, u_tint.rgb, u_tint.a * 0.5));
    glareLCH.x = clamp(glareLCH.x + 150.0 * glareAngleFactor * glareGeoFactor, 0.0, 120.0);
    glareLCH.y += 30.0 * glareAngleFactor * glareGeoFactor;
    float glareWeight = clamp(glareAngleFactor * glareGeoFactor * normLen, 0.0, 1.0);
    baseColor = mix(baseColor, vec4(LCH_TO_SRGB(glareLCH), 1.0), glareWeight);

    baseColor.rgb *= 1.0 - darkEdgeOpacity;
    fragColor = mix(bgTex, baseColor, shapeCov);
  } else {
    // Transparent desktop overlay mode: real Chromium backdrop-filter supplies behind-window blur,
    // while WebGL2 renders SDF superellipse/ear optical tint + Snell boundary refraction caustic +
    // LCH Fresnel reflection + restrained specular glare strictly along the optical rim.
    vec3 opticalCol = u_tint.rgb;
    float baseAlpha = clamp(u_tint.a * 0.84, 0.22, 0.84);
    float distFromTopPx = max((u_resolution.y - gl_FragCoord.y) / max(u_dpr, 1.0), 0.0);
    float topMask = u_topFlush == 1 ? smoothstep(0.5, 6.0, distFromTopPx) : 1.0;

    // Convex optical lens overhead skylight gradient (depth without muddy grey haze)
    float lensSheen = pow(clamp(gl_FragCoord.y / max(u_resolution.y, 1.0), 0.0, 1.0), 2.4) * (u_isLight == 1 ? 0.05 : 0.075);

    float rimBand = (1.0 - smoothstep(0.5, max(u_refThickness * 0.82, 11.0), nmerged)) * topMask;
    float causticEdge = clamp(edgeFactor * 8.0 * u_refDistance, 0.0, 1.0) * rimBand;
    vec3 refrTint = u_isLight == 1 ? vec3(0.98, 0.99, 1.0) : vec3(0.74, 0.91, 1.0);
    if (u_refDispersion > 0.05 && causticEdge > 0.02) {
      float dispShift = clamp(sin(glareAng * 0.5), -1.0, 1.0) * 0.06 * (u_refDispersion / 8.0);
      refrTint += vec3(dispShift, 0.0, -dispShift);
    }

    float fresnelWeight = clamp(fresnelFactor * u_refFresnelFactor * 0.36 * normLen * rimBand, 0.0, 0.44);
    vec3 fresnelHighlight = u_isLight == 1 ? vec3(1.0) : LCH_TO_SRGB(vec3(95.0, 7.0, 228.0));

    float glareWeight = clamp(glareAngleFactor * glareGeoFactor * 0.38 * normLen * rimBand, 0.0, 0.48);
    vec3 col = mix(opticalCol, refrTint, causticEdge * 0.26) + vec3(lensSheen);
    col = mix(col, fresnelHighlight, fresnelWeight);
    col = mix(col, vec3(1.0), glareWeight);
    col *= (1.0 - darkEdgeOpacity * 0.45 * topMask);

    float outAlpha = clamp(baseAlpha + fresnelWeight * 0.28 + glareWeight * 0.24 + causticEdge * 0.12 + darkEdgeOpacity * 0.16 * topMask, 0.0, 0.92);
    float finalAlpha = outAlpha * shapeCov;
    fragColor = vec4(col * finalAlpha, finalAlpha);
  }
}
`;
