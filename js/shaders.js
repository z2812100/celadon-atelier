// WebGL2 GLSL ES 3.00 Shaders v4.0 — Pixel-Accurate Interactive 4-Stage Manual Kintsugi (Gold/Silver/Copper + Burnishing),
// Glowing Inspection Nodes, Local Asymmetric Sculpt/Relief 3D Cursor, Planar Reflections, Cutaway & Micro-Relief PBR
window.CA = window.CA || {};

CA.Shaders = (() => {
  const BACKDROP_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.999, 1.0);
}`;

  const BACKDROP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uBgTop;
uniform vec3 uBgCenter;
uniform vec3 uBgBottom;
uniform float uKilnHeat;
uniform float uTime;
uniform int uLightPreset;
out vec4 fragColor;

void main() {
  vec2 p = vUv - vec2(0.5, 0.52);
  float dist = length(p * vec2(1.12, 1.0));
  vec3 col = mix(uBgCenter, uBgTop, smoothstep(0.0, 0.92, dist));
  col = mix(col, uBgBottom, smoothstep(0.45, 0.0, vUv.y));

  if (uLightPreset == 2) {
    float diag = vUv.x * 0.85 + vUv.y * 0.52;
    float slat = smoothstep(0.32, 0.68, 0.5 + 0.5 * sin(diag * 15.0));
    float beamMask = smoothstep(0.95, 0.25, length((vUv - vec2(0.32, 0.68)) * vec2(1.2, 1.1)));
    col += vec3(0.055, 0.048, 0.032) * slat * beamMask;
  } else if (uLightPreset == 0) {
    float cone = exp(-pow((vUv.x - 0.5) / (0.24 + (1.0 - vUv.y) * 0.34), 2.0)) * smoothstep(0.02, 0.85, vUv.y);
    col += vec3(0.06, 0.065, 0.075) * cone;
  } else if (uLightPreset == 1) {
    float beam = exp(-pow((vUv.x * 0.75 + vUv.y * 0.45 - 0.68) / 0.28, 2.0));
    col += vec3(0.10, 0.065, 0.035) * beam;
  }

  float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  col += grain * 0.009;

  if (uKilnHeat > 0.001) {
    float flicker = 0.93 + 0.07 * sin(uTime * 11.0 + vUv.x * 4.5) * cos(uTime * 7.2);
    float glow = exp(-length((vUv - vec2(0.5, 0.36)) * vec2(1.35, 1.08)) * 2.3) * uKilnHeat * flicker;
    vec3 hearth = mix(vec3(0.42, 0.11, 0.03), vec3(0.95, 0.44, 0.13), clamp(uKilnHeat * 1.15, 0.0, 1.0));
    col = mix(col, col * 0.22 + hearth * 0.94, clamp(glow * 1.28, 0.0, 0.93));
  }

  float vig = 1.0 - smoothstep(0.52, 1.25, length((vUv - 0.5) * vec2(1.2, 1.05)));
  col *= (0.86 + 0.14 * vig);
  fragColor = vec4(col, 1.0);
}`;

  const CERAMIC_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec3 aSurf;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uTapRipple;
uniform float uWobbleAmp;
uniform float uTime;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vWorldNormal;
out vec2 vUv;
out vec3 vSurf;

void main() {
  vec3 pos = aPos;

  if (uWobbleAmp > 0.0005) {
    float hMask = pow(clamp(aUv.y, 0.0, 1.0), 1.45) * (1.0 - aSurf.z);
    float ang = uTime * 17.0 + aUv.y * 2.8;
    pos.x += cos(ang) * uWobbleAmp * hMask;
    pos.z += sin(ang) * uWobbleAmp * hMask;
  }

  if (uTapRipple > 0.001) {
    float wave = sin(pos.y * 18.0 - uTime * 48.0) * uTapRipple * 0.007 * (1.0 - aSurf.z);
    pos.xz += normalize(pos.xz + vec2(0.0001)) * wave;
  }

  vec4 wp = uModel * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  vWorldNormal = normalize(mat3(uModel) * aNormal);
  vUv = aUv;
  vSurf = aSurf;
  gl_Position = uViewProj * wp;
}`;

  const CERAMIC_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vWorldNormal;
in vec2 vUv;
in vec3 vSurf;

uniform vec3 uCamPos;
uniform float uTime;
uniform float uStage;
uniform float uFired;
uniform float uVitrification;
uniform float uAtmoShift;
uniform float uGlazeFlow;
uniform float uGlazeThick;
uniform float uKilnSeed;
uniform float uKilnHeat;
uniform int uGlazeId;
uniform float uCrackle;
uniform float uSmoothness;
uniform float uMoisture;
uniform float uHoverY;
uniform float uHoverSigma;
uniform float uTapRipple;
uniform int uLightPreset;

// v3.0 + v4.0 Feature Uniforms
uniform float uCutaway;
uniform float uReflection;
uniform float uReflOpacity;
uniform float uReflBoundsX;
uniform float uReflBoundsZ;
uniform float uCrackLevel;
uniform int uKintsugiMetal;      // 0: 24K Gold, 1: Pure Silver, 2: Ancient Copper
uniform float uKintsugiFindMode; // 1.0 when Stage 1 (寻裂) inspection is active
uniform vec3 uCrackNodes[3];     // (u, v, found)
uniform vec4 uPaintCursor;       // (u, v, radiusV, mode: 0 off, 1 paint/sym, 2 local sculpt/kintsugi)
uniform int uPaintSym;
uniform float uWallStress;
uniform vec4 uAgePatina;         // (teaStain, glossWear, crackleStain, earthPatina)
uniform float uMudLevel;         // 0..1 archaeological excavation earth coating
uniform vec4 uOverrideTint;      // optional tint/override (liquid tea / missing sherd fill / highlight)

uniform sampler2D uPaintTex;
uniform sampler2D uGoldTex;
uniform sampler2D uCrackTex;     // R: crisp crack vein, G: tolerance corridor
uniform sampler2D uKintsugiTex;  // R: urushi lacquer, G: metal powder, B: burnished polish

out vec4 fragColor;

vec3 hash3(vec3 p) {
  p = vec3(
    dot(p, vec3(127.1, 311.7, 74.7)),
    dot(p, vec3(269.5, 183.3, 246.1)),
    dot(p, vec3(113.5, 271.9, 124.6))
  );
  return fract(sin(p) * 43758.5453123);
}

float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash3(i + vec3(0,0,0)).x, n100 = hash3(i + vec3(1,0,0)).x;
  float n010 = hash3(i + vec3(0,1,0)).x, n110 = hash3(i + vec3(1,1,0)).x;
  float n001 = hash3(i + vec3(0,0,1)).x, n101 = hash3(i + vec3(1,0,1)).x;
  float n011 = hash3(i + vec3(0,1,1)).x, n111 = hash3(i + vec3(1,1,1)).x;
  return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y), mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
}

float voronoiEdge(vec3 p) {
  vec3 n = floor(p), f = fract(p);
  float md1 = 8.0, md2 = 8.0;
  for (int k = -1; k <= 1; k++)
    for (int j = -1; j <= 1; j++)
      for (int i = -1; i <= 1; i++) {
        vec3 g = vec3(float(i), float(j), float(k));
        vec3 r = g + hash3(n + g) - f;
        float d = dot(r, r);
        if (d < md1) { md2 = md1; md1 = d; }
        else if (d < md2) { md2 = d; }
      }
  return sqrt(md2) - sqrt(md1);
}

vec3 evalMuseumSoftbox(vec3 R, float rough, int preset) {
  vec3 zenith  = vec3(0.54, 0.56, 0.60);
  vec3 midDome = vec3(0.42, 0.43, 0.45);
  vec3 bounce  = vec3(0.28, 0.27, 0.26);
  vec3 keyWin  = vec3(1.38, 1.36, 1.32);
  vec3 rimWin  = vec3(1.05, 0.96, 0.86);

  if (preset == 1) {
    zenith  = vec3(0.62, 0.54, 0.46); midDome = vec3(0.48, 0.40, 0.33); bounce  = vec3(0.34, 0.26, 0.20);
    keyWin  = vec3(1.52, 1.32, 1.05); rimWin  = vec3(1.22, 0.92, 0.66);
  } else if (preset == 2) {
    zenith  = vec3(0.86, 0.86, 0.84); midDome = vec3(0.76, 0.74, 0.70); bounce  = vec3(0.58, 0.55, 0.50);
    keyWin  = vec3(1.48, 1.46, 1.42); rimWin  = vec3(1.16, 1.15, 1.12);
  } else if (preset == 3) {
    zenith  = vec3(0.38, 0.30, 0.28); midDome = vec3(0.42, 0.26, 0.19); bounce  = vec3(0.30, 0.17, 0.11);
    keyWin  = vec3(1.50, 0.98, 0.62); rimWin  = vec3(1.18, 0.68, 0.42);
  }

  float tUp = smoothstep(-0.75, 0.85, R.y);
  vec3 env = mix(mix(bounce, midDome, smoothstep(-0.75, 0.15, R.y)), zenith, smoothstep(0.05, 0.92, R.y));
  float az = atan(R.z, R.x);
  float leftBand = pow(clamp(0.5 + 0.5 * cos(az - 2.15), 0.0, 1.0), mix(9.0, 2.2, rough)) * smoothstep(-0.55, 0.15, R.y) * smoothstep(0.96, 0.35, R.y);
  float rightBand = pow(clamp(0.5 + 0.5 * cos(az + 0.72), 0.0, 1.0), mix(11.0, 2.6, rough)) * smoothstep(-0.45, 0.20, R.y) * smoothstep(0.95, 0.40, R.y);
  float overhead = pow(clamp(tUp, 0.0, 1.0), mix(5.5, 1.6, rough));
  return env + keyWin * leftBand * 0.92 + rimWin * rightBand * 0.55 + keyWin * overhead * 0.36;
}

float D_GGX(float NoH, float a) {
  float a2 = a * a;
  float d = (NoH * NoH) * (a2 - 1.0) + 1.0;
  return a2 / (3.14159265 * d * d + 1e-5);
}

vec3 blackbody(float heat) {
  vec3 c1 = vec3(0.84, 0.10, 0.02);
  vec3 c2 = vec3(1.48, 0.48, 0.07);
  vec3 c3 = vec3(2.35, 1.68, 0.78);
  if (heat < 0.55) return mix(vec3(0.0), c1, heat / 0.55);
  if (heat < 0.82) return mix(c1, c2, (heat - 0.55) / 0.27);
  return mix(c2, c3, (heat - 0.82) / 0.18);
}

vec3 acesToneMap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  float reflAlpha = 1.0;
  if (uReflection > 0.5) {
    if (vWorldPos.y > -0.002 || vWorldPos.y < -2.4) discard;
    if (uReflBoundsX > 2.0) {
      if (abs(vWorldPos.x) > uReflBoundsX || abs(vWorldPos.z) > uReflBoundsZ) discard;
      float ex = smoothstep(uReflBoundsX, uReflBoundsX - 0.24, abs(vWorldPos.x));
      float ez = smoothstep(uReflBoundsZ, uReflBoundsZ - 0.24, abs(vWorldPos.z));
      reflAlpha = exp(vWorldPos.y * 1.45) * uReflOpacity * ex * ez;
    } else {
      float rPed = length(vWorldPos.xz);
      if (rPed > 1.51) discard;
      reflAlpha = exp(vWorldPos.y * 1.55) * uReflOpacity * smoothstep(1.51, 1.28, rPed);
    }
    if (reflAlpha < 0.01) discard;
  }

  float cutEdgeHighlight = 0.0;
  if (uCutaway > 0.5 && uReflection < 0.5) {
    // Cut along local Z=0 symmetry plane so Teapot hollow spout (+X) & handle (-X) slice cleanly lengthwise!
    if (vLocalPos.z > 0.0) discard;
    cutEdgeHighlight = smoothstep(0.045, 0.0, abs(vLocalPos.z));
  }

  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  if (dot(N, V) < 0.0) N = -N;

  vec3 bodyCoord = vLocalPos * 2.4 + vec3(uKilnSeed * 3.7, 0.0, uKilnSeed * 2.3);

  float clayFactor = 1.0 - smoothstep(0.0, 0.9, uStage);
  float ribStr = (0.068 * (1.0 - uSmoothness * 0.82)) * mix(0.14, 1.0, clayFactor) * (1.0 - vSurf.z);
  float ribWave = cos(vLocalPos.y * 180.0 + noise3(bodyCoord * 1.4) * 1.1);
  N = normalize(N + vec3(0.0, 1.0, 0.0) * (ribWave * ribStr));

  float dripNoise = noise3(vec3(vLocalPos.x * 5.2, vLocalPos.y * 1.1, vLocalPos.z * 5.2));
  float dripPool = smoothstep(0.45, 0.06, vUv.y) * smoothstep(0.42, 0.78, dripNoise) * uGlazeFlow * uFired;
  if (dripPool > 0.01 && uGlazeId >= 0) {
    N = normalize(N + vec3(0.0, -0.14 * dripPool, 0.0));
  }

  vec3 wetClayCol = mix(vec3(0.68, 0.59, 0.50), vec3(0.56, 0.46, 0.38), uMoisture * 0.65)
                  * (0.95 + 0.07 * noise3(bodyCoord * 3.5));
  vec3 bisqueCol  = vec3(0.81, 0.77, 0.71) * (0.96 + 0.05 * noise3(bodyCoord * 6.5));
  vec3 footBisque = vec3(0.75, 0.69, 0.61) * (0.95 + 0.06 * noise3(bodyCoord * 7.5));

  float vit = uFired * uVitrification;
  float thickMod = clamp(uGlazeThick, 0.4, 1.35);

  vec3 glazeCol = bisqueCol;
  float glazeRough = 0.78;
  float clearcoat = 0.0;
  float jadeSSS = 0.08;

  if (uGlazeId == 0) {
    glazeCol = mix(vec3(0.93, 0.94, 0.92), vec3(0.95, 0.92, 0.86), 0.5 + 0.5 * uAtmoShift);
    glazeCol = mix(glazeCol, glazeCol * vec3(0.94, 0.97, 0.96), dripPool * 0.45);
    glazeRough = mix(0.24, 0.072, vit);
    clearcoat = mix(0.25, 0.95, vit);
    jadeSSS = 0.42 * thickMod;
  } else if (uGlazeId == 1) {
    vec3 baseCel = mix(vec3(0.59, 0.74, 0.71), vec3(0.68, 0.71, 0.59), smoothstep(-0.6, 0.85, uAtmoShift));
    glazeCol = mix(baseCel, baseCel * vec3(0.84, 0.92, 0.92), clamp((1.0 - vUv.y) * 0.22 * thickMod + dripPool * 0.4, 0.0, 0.48));
    glazeRough = mix(0.32, 0.132, vit);
    clearcoat = mix(0.22, 0.84, vit);
    jadeSSS = 0.52 * thickMod;
  } else if (uGlazeId == 2) {
    vec3 ri = mix(vec3(0.83, 0.79, 0.69), vec3(0.87, 0.78, 0.63), 0.5 + 0.5 * uAtmoShift);
    glazeCol = mix(ri, ri * vec3(0.90, 0.85, 0.78), 0.28 * (1.0 - vUv.y) + dripPool * 0.35);
    glazeRough = mix(0.34, 0.155, vit);
    clearcoat = mix(0.20, 0.76, vit);
    jadeSSS = 0.44 * thickMod;
  } else if (uGlazeId == 3) {
    glazeCol = mix(mix(vec3(0.08, 0.18, 0.44), vec3(0.11, 0.22, 0.50), 0.5 + 0.5 * uAtmoShift), vec3(0.24, 0.39, 0.68), smoothstep(0.86, 1.0, vUv.y) * 0.42) * (1.0 - dripPool * 0.22);
    glazeRough = mix(0.26, 0.072, vit);
    clearcoat = mix(0.25, 0.97, vit);
    jadeSSS = 0.24;
  } else if (uGlazeId == 4) {
    float fl = noise3(vec3(bodyCoord.x * 1.5, bodyCoord.y * 0.65, bodyCoord.z * 1.5)) * 0.38
             + noise3(vec3(bodyCoord.x * 3.8, bodyCoord.y * 1.3, bodyCoord.z * 3.8)) * 0.16;
    float b = clamp(vUv.y * 0.78 + fl - 0.14 - uGlazeFlow * 0.18, 0.0, 1.0);
    glazeCol = mix(
      mix(mix(vec3(0.64, 0.13, 0.19), vec3(0.48, 0.28, 0.24), smoothstep(-0.3, 0.8, uAtmoShift)),
          mix(vec3(0.56, 0.15, 0.36), vec3(0.44, 0.24, 0.38), smoothstep(-0.3, 0.8, uAtmoShift)),
          smoothstep(0.10, 0.52, b)),
      vec3(0.42, 0.64, 0.76), smoothstep(0.46, 0.86, b)
    );
    glazeRough = mix(0.26, 0.082, vit);
    clearcoat = mix(0.24, 0.96, vit);
    jadeSSS = 0.38 * thickMod;
  } else if (uGlazeId == 5) {
    glazeCol = vec3(0.045, 0.048, 0.062);
    float sp = voronoiEdge(bodyCoord * 3.7);
    float rg = smoothstep(0.24, 0.10, sp) * smoothstep(0.015, 0.095, sp);
    glazeCol += mix(vec3(0.18, 0.48, 0.92), vec3(0.84, 0.56, 0.22), clamp(1.0 - dot(N, V), 0.0, 1.0)) * rg * (0.28 + 0.85 * vit * (0.7 + 0.5 * uGlazeFlow));
    glazeRough = mix(0.28, 0.065, vit);
    clearcoat = mix(0.22, 0.98, vit);
    jadeSSS = 0.12;
  }

  vec3 unfiredGlaze = uGlazeId < 0 ? bisqueCol : mix(glazeCol * 0.82 + vec3(0.13), bisqueCol, 0.42);
  vec3 activeGlaze = mix(unfiredGlaze, glazeCol, uFired);

  vec4 paint = texture(uPaintTex, vUv);
  float goldMask = texture(uGoldTex, vUv).r * (1.0 - vSurf.x * 0.85) * (1.0 - vSurf.z);
  float paintAlpha = paint.a * (1.0 - vSurf.x * 0.72) * (1.0 - vSurf.z);

  if (goldMask > 0.02 && uStage > 0.5) {
    float gx = texture(uGoldTex, vUv + vec2(0.0025, 0.0)).r - texture(uGoldTex, vUv - vec2(0.0025, 0.0)).r;
    float gy = texture(uGoldTex, vUv + vec2(0.0, 0.004)).r - texture(uGoldTex, vUv - vec2(0.0, 0.004)).r;
    N = normalize(N + vec3(-gx, -gy, gx * 0.5) * 0.18 * uFired);
  }

  vec3 unfiredPigment = mix(paint.rgb * 0.58 + vec3(0.20), paint.rgb, 0.35);
  vec3 firedPigment = paint.rgb * mix(vec3(0.95, 1.0, 1.06), vec3(1.04, 0.98, 0.92), 0.5 + 0.5 * uAtmoShift);
  vec3 ceramicBase = mix(activeGlaze, mix(unfiredPigment, firedPigment, vit), clamp(paintAlpha, 0.0, 1.0));

  float crackleGroove = 0.0;
  if (uCrackle > 0.01 && uGlazeId >= 0 && uStage > 0.5 && vSurf.z < 0.5) {
    float cScale = mix(2.1, 3.3, clamp(uCrackle, 0.0, 1.2));
    float cEdge = voronoiEdge(bodyCoord * cScale);
    float fineEdge = voronoiEdge(bodyCoord * (cScale * 2.05) + vec3(3.1));
    float ironLine = smoothstep(0.034, 0.007, cEdge);
    float goldLine = smoothstep(0.026, 0.005, fineEdge) * 0.62;
    vec3 crackCol = (uGlazeId == 2) ? vec3(0.32, 0.22, 0.13) : vec3(0.34, 0.44, 0.44);
    vec3 fineCol  = (uGlazeId == 2) ? vec3(0.70, 0.50, 0.24) : vec3(0.86, 0.92, 0.91);
    // 800-Year Chronicle tea-stain darkening crackle veins into warm antique gold-brown!
    crackCol = mix(crackCol, vec3(0.34, 0.20, 0.09), uAgePatina.z * 0.85);
    fineCol  = mix(fineCol,  vec3(0.58, 0.38, 0.18), uAgePatina.z * 0.78);
    float vis = clamp(uCrackle + uAgePatina.z * 0.35, 0.0, 1.25) * mix(0.08, 1.0, uFired);
    ceramicBase = mix(ceramicBase, fineCol, goldLine * vis * 0.42);
    ceramicBase = mix(ceramicBase, crackCol, ironLine * vis * 0.56);
    crackleGroove = ironLine * vis;
    N = normalize(N + vec3(0.0, 0.08 * crackleGroove, 0.0));
  }

  float glazeBlend = smoothstep(0.15, 0.85, uStage);
  vec3 baseColor = mix(wetClayCol, ceramicBase, glazeBlend);
  baseColor = mix(baseColor, footBisque, vSurf.z * 0.88);

  float roughness = mix(mix(0.68, 0.38, uMoisture), mix(0.72, glazeRough, uFired), glazeBlend);
  roughness = mix(roughness, 0.84, vSurf.z);
  roughness = clamp(roughness + crackleGroove * 0.14, 0.05, 0.95);

  float coat = mix(0.16 * uMoisture, mix(0.04, clearcoat, uFired), glazeBlend) * (1.0 - vSurf.z) * (1.0 - crackleGroove * 0.45);
  float metallic = 0.0;

  // === v5.0 800-YEAR CHRONICLE PATINA (Tea Stain, Antique Satin Wear, Soil Burial Patina) ===
  if (uAgePatina.x + uAgePatina.y + uAgePatina.w > 0.01 && uStage > 1.2) {
    float teaMask = clamp(vSurf.x * 0.85 + (1.0 - vUv.y) * 0.35 + 0.18, 0.0, 1.0) * uAgePatina.x;
    baseColor = mix(baseColor, baseColor * vec3(0.78, 0.64, 0.46) + vec3(0.08, 0.045, 0.015), teaMask * 0.65);
    roughness = clamp(roughness + uAgePatina.y * 0.24, 0.06, 0.94);
    coat *= (1.0 - uAgePatina.y * 0.52);
    float soilNoise = noise3(bodyCoord * 4.2);
    float soilMask = smoothstep(0.55, 0.0, vUv.y) * (0.55 + 0.45 * soilNoise) * uAgePatina.w;
    baseColor = mix(baseColor, vec3(0.46, 0.39, 0.30) * (0.85 + 0.25 * soilNoise), soilMask * 0.72);
    roughness = mix(roughness, 0.90, soilMask * 0.75);
    coat *= (1.0 - soilMask * 0.82);
  }

  if (goldMask > 0.02 && glazeBlend > 0.1) {
    float gAmt = clamp(goldMask * 1.15, 0.0, 1.0) * glazeBlend;
    float goldLuster = mix(0.80, 1.02, 0.5 + 0.5 * uAtmoShift);
    vec3 goldCol = mix(vec3(0.58, 0.48, 0.24), vec3(0.96, 0.79, 0.38) * goldLuster, vit);
    baseColor = mix(baseColor, goldCol, gAmt);
    metallic = mix(metallic, mix(0.30, 0.95, vit), gAmt);
    roughness = mix(roughness, mix(0.48, 0.16, vit), gAmt);
    coat *= (1.0 - gAmt * 0.65);
  }

  // === v4.0 PIXEL-ACCURATE INTERACTIVE 4-STAGE MANUAL KINTSUGI ===
  if (uCrackLevel > 0.05 && uStage > 1.2 && vSurf.z < 0.5 && vSurf.x < 0.5) {
    vec4 crSample = texture(uCrackTex, vUv);
    vec4 kwSample = texture(uKintsugiTex, vUv);
    float rawCrack = smoothstep(0.22, 0.78, crSample.r) * uCrackLevel;
    float lacquer = smoothstep(0.12, 0.68, kwSample.r);
    float metalDust = min(lacquer, smoothstep(0.14, 0.72, kwSample.g));
    float burnish = min(metalDust, smoothstep(0.10, 0.75, kwSample.b));

    // Unsealed raw fracture fissure
    float exposedCrack = rawCrack * (1.0 - lacquer);
    if (exposedCrack > 0.01) {
      baseColor = mix(baseColor, vec3(0.06, 0.048, 0.042), exposedCrack * 0.95);
      roughness = mix(roughness, 0.94, exposedCrack);
      coat *= (1.0 - exposedCrack * 0.95);
    }

    // Hand-painted glossy dark Urushi Lacquer seam (生漆)
    if (lacquer > 0.01) {
      float lx = texture(uKintsugiTex, vUv + vec2(0.0025, 0.0)).r - texture(uKintsugiTex, vUv - vec2(0.0025, 0.0)).r;
      float ly = texture(uKintsugiTex, vUv + vec2(0.0, 0.004)).r - texture(uKintsugiTex, vUv - vec2(0.0, 0.004)).r;
      N = normalize(N + vec3(-lx, -ly, lx * 0.4) * 0.24);
      vec3 urushiCol = vec3(0.13, 0.062, 0.036);
      baseColor = mix(baseColor, urushiCol, lacquer * 0.94);
      roughness = mix(roughness, 0.24, lacquer);
      coat = mix(coat, 0.75, lacquer);
    }

    // Hand-brushed Metallic Powder (24K Gold / Pure Silver / Red Copper) + Organic Micro-Sparkle & Burnishing!
    if (metalDust > 0.01) {
      float dustGrain = 0.90 + 0.20 * noise3(bodyCoord * 28.0);
      vec3 metalCol = (uKintsugiMetal == 1) ? vec3(0.90, 0.92, 0.97)
                    : (uKintsugiMetal == 2) ? vec3(0.94, 0.50, 0.30)
                    : vec3(1.00, 0.78, 0.28);
      vec3 rawDustCol = metalCol * 0.80 * dustGrain;
      vec3 finalMetal = mix(rawDustCol, metalCol * (1.04 + 0.08 * dustGrain), burnish);
      float edgeHalo = smoothstep(0.08, 0.36, metalDust);
      baseColor = mix(baseColor, finalMetal, edgeHalo);
      metallic = mix(metallic, mix(0.76, 0.98, burnish), edgeHalo);
      roughness = mix(roughness, mix(0.46, 0.11, burnish), edgeHalo);
      coat *= (1.0 - edgeHalo * 0.78);
    }
  }

  if (cutEdgeHighlight > 0.01) {
    baseColor = mix(baseColor, vec3(0.86, 0.78, 0.68), cutEdgeHighlight * 0.85);
    roughness = mix(roughness, 0.82, cutEdgeHighlight);
    coat *= (1.0 - cutEdgeHighlight);
  }

  // === v5.0 ARCHAEOLOGICAL EXCAVATION MUD COATING (《碎玉重生》) ===
  if (uMudLevel > 0.01) {
    float mn = noise3(bodyCoord * 5.6) * 0.65 + noise3(bodyCoord * 13.0) * 0.35;
    float mudMask = clamp(uMudLevel * (0.72 + 0.55 * mn), 0.0, 0.96);
    vec3 mudCol = mix(vec3(0.38, 0.31, 0.23), vec3(0.54, 0.46, 0.36), mn);
    baseColor = mix(baseColor, mudCol, mudMask);
    roughness = mix(roughness, 0.95, mudMask);
    coat *= (1.0 - mudMask);
    metallic *= (1.0 - mudMask);
  }

  // === v5.0 SPECIAL SURFACE OVERRIDE (Amber Tea Liquid / Missing Sherd Fill / Sherd Highlight) ===
  if (uOverrideTint.a > 0.01) {
    baseColor = mix(baseColor, uOverrideTint.rgb, uOverrideTint.a);
    if (uOverrideTint.a > 0.85 && uOverrideTint.r > 0.82 && uOverrideTint.g > 0.62 && uOverrideTint.b < 0.35) {
      metallic = 0.92;
      roughness = 0.16;
    } else if (uOverrideTint.a > 0.85) {
      roughness = 0.09;
      coat = 0.92;
    }
  }

  float innerAO = mix(1.0, 0.42 + 0.58 * pow(1.0 - vSurf.y, 1.20), vSurf.x);
  float footAO = mix(0.89, 1.0, smoothstep(0.0, 0.16, vLocalPos.y));
  float ao = innerAO * footAO;

  vec3 lights[3]; vec3 lcols[3];
  lights[0] = normalize(vec3(-2.4, 3.6, 3.4));
  lights[1] = normalize(vec3(3.0, 2.4, -1.6));
  lights[2] = normalize(vec3(0.2, 4.2, 2.0));
  lcols[0] = vec3(1.05, 1.03, 1.00); lcols[1] = vec3(0.68, 0.62, 0.54); lcols[2] = vec3(0.52, 0.54, 0.56);
  if (uLightPreset == 1) { lcols[0] = vec3(1.22, 1.05, 0.84); lcols[1] = vec3(0.84, 0.58, 0.38); lcols[2] = vec3(0.48, 0.46, 0.48); }
  else if (uLightPreset == 2) { lcols[0] = vec3(1.12, 1.11, 1.08); lcols[1] = vec3(0.76, 0.76, 0.74); lcols[2] = vec3(0.64, 0.65, 0.64); }
  else if (uLightPreset == 3) { lcols[0] = vec3(1.25, 0.82, 0.50); lcols[1] = vec3(0.88, 0.44, 0.22); lcols[2] = vec3(0.36, 0.34, 0.38); }

  float NoV = max(dot(N, V), 0.001);
  vec3 F0 = mix(vec3(0.04), baseColor, metallic);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - NoV, 5.0);
  vec3 diffuse = vec3(0.0), specular = vec3(0.0);
  float wrap = jadeSSS * uFired * glazeBlend + 0.16;

  for (int i = 0; i < 3; i++) {
    vec3 L = lights[i], H = normalize(V + L);
    float NoL = max(dot(N, L), 0.0), NoH = max(dot(N, H), 0.0);
    diffuse += baseColor * (1.0 - metallic) * lcols[i] * clamp((dot(N, L) + wrap) / (1.0 + wrap), 0.0, 1.0) * 0.44;
    specular += F * D_GGX(NoH, max(roughness, 0.055)) * NoL * lcols[i] * 0.16;
    if (coat > 0.02) {
      float Fc = 0.035 + 0.965 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
      specular += vec3(Fc * D_GGX(NoH, 0.072) * NoL * coat) * lcols[i] * 0.19;
    }
  }

  vec3 R = reflect(-V, N);
  vec3 color = diffuse * ao
             + baseColor * (1.0 - metallic) * evalMuseumSoftbox(N, 0.92, uLightPreset) * 0.56 * ao
             + specular * (0.55 + 0.45 * ao)
             + evalMuseumSoftbox(R, roughness, uLightPreset) * F * mix(0.28, 1.12, metallic) * (0.5 + 0.5 * ao);

  if (coat > 0.02) {
    color += evalMuseumSoftbox(R, 0.068, uLightPreset) * (0.04 + 0.96 * pow(1.0 - NoV, 4.3)) * coat * 0.66 * (0.55 + 0.45 * ao);
  }
  if (jadeSSS > 0.16 && glazeBlend > 0.5 && uFired > 0.5) {
    // Warm translucent Song-jade subsurface scattering & thin-rim backscatter
    float rimGlow = pow(1.0 - NoV, 2.55);
    float thinRim = smoothstep(0.62, 1.0, vUv.y) * 0.38 + 0.62;
    vec3 jadeTint = mix(baseColor, baseColor * vec3(1.04, 1.07, 1.03) + vec3(0.02, 0.03, 0.025), 0.5);
    color += jadeTint * rimGlow * thinRim * (1.0 - vSurf.x * 0.45) * (1.0 - vSurf.z) * jadeSSS * 0.32;
  }

  // Stage 1 Kintsugi Inspection Fracture Node Beacons (寻裂标记光环)
  if (uKintsugiFindMode > 0.5 && vSurf.x < 0.5 && uReflection < 0.5) {
    float pulse = 0.6 + 0.4 * sin(uTime * 5.2);
    for (int i = 0; i < 3; i++) {
      vec3 nd = uCrackNodes[i];
      float du = abs(vUv.x - nd.x);
      du = min(du, 1.0 - du) * 2.0;
      float dv = abs(vUv.y - nd.y);
      float d = length(vec2(du, dv));
      float ring = smoothstep(0.012, 0.002, abs(d - (0.038 + 0.008 * pulse)));
      float core = smoothstep(0.020, 0.004, d);
      vec3 ncol = nd.z > 0.5 ? vec3(0.25, 0.78, 0.66) : vec3(0.95, 0.34, 0.22);
      color = mix(color, ncol * 1.4, clamp(ring * 0.9 + core * 0.55, 0.0, 0.92));
    }
  }

  // Sculpting touch ring (lathe band)
  if (uHoverY >= 0.0 && uStage < 0.5 && vSurf.x < 0.5 && uReflection < 0.5 && uPaintCursor.w < 0.5) {
    float d = abs(vLocalPos.y - uHoverY);
    float band = exp(-pow(d / max(0.05, uHoverSigma * 0.85), 2.0));
    float edgeLine = smoothstep(0.02, 0.0, abs(d - uHoverSigma * 0.65));
    vec3 ringCol = mix(vec3(0.26, 0.56, 0.50), vec3(0.85, 0.28, 0.20), smoothstep(0.45, 0.92, uWallStress));
    color += ringCol * (band * 0.13 + edgeLine * 0.28);
  }

  // 3D Surface-Projected Cursor (Symmetry Paint Cursor OR Local Asymmetric Sculpt / Manual Kintsugi Brush!)
  if (uPaintCursor.w > 0.5 && vSurf.x < 0.5 && uReflection < 0.5) {
    int syms = uPaintCursor.w > 1.5 ? 1 : max(1, uPaintSym);
    float symF = float(syms);
    float minD = 9.0;
    for (int s = 0; s < 8; s++) {
      if (s >= syms) break;
      float su = fract(uPaintCursor.x + float(s) / symF);
      float du = abs(vUv.x - su);
      du = min(du, 1.0 - du) * 2.0;
      float dv = abs(vUv.y - uPaintCursor.y);
      minD = min(minD, length(vec2(du, dv)));
    }
    float rad = max(0.015, uPaintCursor.z);
    float ring = smoothstep(0.008, 0.001, abs(minD - rad));
    float dotC = smoothstep(0.008, 0.002, minD) * 0.5;
    vec3 cCol = uPaintCursor.w > 2.5 ? vec3(0.95, 0.72, 0.22)
              : uPaintCursor.w > 1.5 ? vec3(0.24, 0.74, 0.65)
              : vec3(0.88, 0.68, 0.28);
    color = mix(color, cCol, clamp(ring * 0.88 + dotC, 0.0, 0.92));
  }

  if (uTapRipple > 0.001 && uReflection < 0.5) {
    float pulse = pow(0.5 + 0.5 * sin(vLocalPos.y * 14.0 - uTime * 28.0), 4.0);
    color += vec3(0.82, 0.68, 0.38) * pulse * uTapRipple * 0.28;
  }

  if (uKilnHeat > 0.001) {
    float heatGrad = clamp(uKilnHeat * (0.86 + 0.24 * (1.0 - vUv.y) + 0.08 * sin(uTime * 9.0 + vWorldPos.y * 4.0)), 0.0, 1.0);
    color = color * (1.0 - heatGrad * 0.72) + blackbody(heatGrad) * (0.85 + 0.35 * (1.0 - NoV));
  }

  color = pow(acesToneMap(color), vec3(1.0 / 2.2));
  fragColor = vec4(color, uReflection > 0.5 ? reflAlpha : 1.0);
}`;

  const STAGE_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aMeta;
uniform mat4 uModel;
uniform mat4 uViewProj;
out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vMeta;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(uModel) * aNormal);
  vMeta = aMeta;
  gl_Position = uViewProj * wp;
}`;

  const STAGE_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vMeta;
uniform vec3 uCamPos;
uniform float uGalleryBlend;
uniform float uFootRadius;
uniform float uMaxRadius;
uniform float uKilnHeat;
uniform int uLightPreset;
uniform float uShowroomMode;
out vec4 fragColor;

vec3 acesToneMap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  float r = vMeta.x, theta = vMeta.y, matId = vMeta.z;

  float rings = 0.5 + 0.5 * sin(r * 42.0 + sin(theta * 3.0) * 0.35);
  float scoreLine = smoothstep(0.014, 0.0, abs(fract(r * 2.6) - 0.5) - 0.485);
  vec3 woodCol = mix(vec3(0.30, 0.23, 0.17), vec3(0.42, 0.33, 0.24), rings);
  woodCol = mix(woodCol, vec3(0.18, 0.13, 0.09), scoreLine * 0.40);
  woodCol *= mix(1.0, 0.74, smoothstep(uFootRadius + 0.35, uFootRadius, r));

  vec3 plinthTop = (uLightPreset == 2) ? vec3(0.75, 0.72, 0.66) : vec3(0.072, 0.080, 0.092);
  vec3 rimMetal  = (uLightPreset == 2) ? vec3(0.62, 0.53, 0.38) : vec3(0.72, 0.58, 0.34);
  vec3 plinthCol = (uLightPreset == 2) ? vec3(0.65, 0.62, 0.56) : vec3(0.044, 0.048, 0.056);

  float gBlend = max(uGalleryBlend, uShowroomMode);
  vec3 base = mix(woodCol, plinthTop, gBlend);
  float metallic = 0.0;
  float rough = mix(0.58, 0.28, gBlend);

  if (matId > 0.5 && matId < 1.5) {
    base = mix(vec3(0.50, 0.50, 0.50), rimMetal, gBlend);
    metallic = 0.72; rough = 0.30;
  } else if (matId >= 1.5) {
    base = mix(vec3(0.16, 0.15, 0.14), plinthCol, gBlend);
    rough = 0.54;
  }

  float shadow = 1.0;
  if (uShowroomMode < 0.5 && matId < 0.5) {
    float contactAO = smoothstep(uFootRadius * 0.88, uFootRadius * 1.18, r);
    float bellyShadow = smoothstep(uMaxRadius * 0.48, uMaxRadius * 1.52, r);
    shadow = mix(0.32, 1.0, contactAO) * mix(0.72, 1.0, bellyShadow);
  }

  vec3 L1 = normalize(vec3(-2.4, 3.6, 3.4));
  vec3 L2 = normalize(vec3(3.0, 2.4, -1.6));
  float diff = max(dot(N, L1), 0.0) * 0.72 + max(dot(N, L2), 0.0) * 0.30 + 0.42;
  float spec1 = pow(max(dot(N, normalize(V + L1)), 0.0), mix(14.0, 56.0, 1.0 - rough));
  vec3 specTint = mix(vec3(1.0), base, metallic);

  vec3 col = base * (1.0 - metallic * 0.55) * diff * shadow + specTint * spec1 * 0.30 * shadow;
  if (uKilnHeat > 0.001) col += vec3(1.15, 0.38, 0.08) * exp(-r * 0.85) * uKilnHeat * 0.58;

  col = pow(acesToneMap(col), vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}`;

  const GHOST_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uViewProj;
out vec3 vWorldPos;
out vec3 vNormal;
void main() {
  vWorldPos = aPos;
  vNormal = normalize(aNormal);
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

  const GHOST_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uMatch;
out vec4 fragColor;
void main() {
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 N = normalize(vNormal);
  float rim = pow(1.0 - abs(dot(N, V)), 2.0);
  float scan = 0.76 + 0.24 * sin(vWorldPos.y * 24.0 - uTime * 2.2);
  vec3 col = mix(vec3(0.78, 0.55, 0.22), vec3(0.24, 0.62, 0.56), smoothstep(0.78, 0.95, uMatch));
  fragColor = vec4(col, clamp(rim * 0.74 * scan + 0.07, 0.0, 0.78));
}`;

  const PARTICLE_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in float aSize;
layout(location = 2) in vec4 aColor;
uniform mat4 uViewProj;
uniform float uDpr;
out vec4 vColor;
void main() {
  vColor = aColor;
  vec4 clip = uViewProj * vec4(aPos, 1.0);
  gl_Position = clip;
  gl_PointSize = clamp((aSize * 250.0 * uDpr) / max(1.0, clip.w), 2.0, 30.0);
}`;

  const PARTICLE_FS = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 fragColor;
void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  fragColor = vec4(vColor.rgb, vColor.a * pow(1.0 - r * 2.0, 1.7));
}`;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      console.error('Shader compile error:', log, src);
      throw new Error('Shader compile failed: ' + log);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Program link failed: ' + gl.getProgramInfoLog(prog));
    }
    return prog;
  }

  return {
    BACKDROP_VS, BACKDROP_FS,
    CERAMIC_VS, CERAMIC_FS,
    STAGE_VS, STAGE_FS,
    GHOST_VS, GHOST_FS,
    PARTICLE_VS, PARTICLE_FS,
    createProgram,
  };
})();
