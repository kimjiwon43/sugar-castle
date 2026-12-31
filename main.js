// sugar-castle/main.js
// 《녹아내리는 설탕성》 — 이전 버전의 케이크 발판·우산 봉인 UI/액션 + 점성 설탕 녹아내림 + 1→2→3단계 하강 설탕 계단!
import { endingFilm, playStory, storyTitle, showDemo, memory } from "./story.js?v=66";
import { collect, loadJourney, surface, pulse } from "./journey.js?v=66";
import { rewardAvailable, requestReward } from "./reward.js?v=66";
import { buildTower, buildBunnyKnight, buildCarrot, STAGE_INFO, mulberry32, FLOOR_H } from "./stages.js?v=66";
import { STRINGS, pickLang, format } from "./strings.js?v=66";
import { GameAudio } from "./audio.js?v=66";
import { STEPS, createTutorial, currentStep, feed } from "./tutorial.js?v=66";
import { findGoal, waypoint } from "./nav.js?v=66";
import { FRAGILE, resetMelt, stepMelt, meltWaits } from "./melt.js?v=66";
import { starCount, starText, floorBits, floorRecord, mergeFloor, totalStars } from "./stars.js?v=66";
import { makeCpuRenderer } from "./cpu-renderer.js?v=66";
import "./metrics.js?v=66";

const $ = (s) => document.querySelector(s);
let canvas = $("#c");
// WebGL2 가 없거나 셰이더 준비에 실패하면 gl 은 null 이 되고 cpu-renderer.js 가 대신 그립니다. (?cpu=1 로 강제)
let gl = null, HDR = false;

const M4 = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  },
  ortho(l, r, b, t, n, f) {
    return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
  },
  look(e, c, up) {
    const f = norm([c[0] - e[0], c[1] - e[1], c[2] - e[2]]);
    const r = norm(cross(f, up));
    const u = cross(r, f);
    return {
      m: new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1]),
      f, r, u,
    };
  },
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

function sh(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function prog(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    u[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}
function tex(w, h, hdr = true, filter = gl.LINEAR) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if (hdr && HDR) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function depthTex(w, h) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return t;
}
function fbo(color, depth) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
  if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  return f;
}

// ------------------------------------------------------------------ 셰이더
// 48개 블록 각각의 실시간 점성 설탕 녹아내림(uMelt) + 계단 생성 팝인(uVis) 지원!
const SPLAT_VS = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec2 aQ;
layout(location=1) in vec3 aP;
layout(location=2) in vec3 aN;
layout(location=3) in vec3 aC;
layout(location=4) in vec4 aM; // r, blockId(0..47), emissive, seed

uniform mat4 uVP;
uniform vec3 uCamR, uCamU;
uniform float uTime;
uniform vec4 uBlock[128];
uniform int uIsActor, uMint;
uniform vec3 uActorPos;
uniform float uActorYaw, uActorSquash, uDashGlow;

out vec2 vQ;
out vec3 vP, vN, vC;
out float vE, vDroop, vFrozen;

void main() {
  vec3 p = aP;
  vec3 n = aN;
  float droop = 0.0;
  float froz = 0.0;
  float stretchY = 1.0;

  // uIsActor: 0 = 세계, 1 = 토끼, 2 = 당근(소품)
  if (uIsActor != 0) {
    p.y *= uActorSquash;
    float xz = 1.0 / sqrt(max(uActorSquash, 0.5));
    p.x *= xz; p.z *= xz;
    float cs = cos(uActorYaw), sn = sin(uActorYaw);
    p = vec3(p.x * cs + p.z * sn, p.y, -p.x * sn + p.z * cs) + uActorPos;
    n = vec3(n.x * cs + n.z * sn, n.y, -n.x * sn + n.z * cs);
  } else {
    int bid = int(aM.y + 0.5);
    float melt = 0.0;
    float vis = 1.0;
    if (bid >= 0 && bid < 512) {
      vec4 state = uBlock[bid % 128];
      melt = state.x;
      froz = state.y;
      vis = state.z;
      p.y += state.w;
    }
    // 아직 생성되지 않은 하강 계단은 숨김 -> 짠! 하고 위에서 내려오며 팝인!
    if (vis < 0.02 || melt > 0.96) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    if (vis < 0.99) {
      p.y += (1.0 - vis) * 0.95;
    }
    // 실제 점성 있는 설탕/아이싱 흘러내림! (가장자리·옆면부터 끈적하게 흘러내리는 시럽 물줄기)
    if (melt > 0.02) {
      float riv = 0.5 + 0.5 * sin(p.x * 7.5 + p.z * 6.8 + sin(p.x * 3.1 - p.z * 2.9) * 1.8);
      float side = 1.0 - abs(n.y) * 0.5;
      droop = melt * side * (0.28 + riv * 0.95);
      float flowWave = 0.88 + 0.12 * sin(uTime * 3.2 - p.y * 4.5 + p.x * 4.0);
      p.y -= droop * droop * 1.85 * flowWave;
      stretchY = 1.0 + droop * 1.8;
    }
  }

  float rad = aM.x * (uIsActor == 1 ? 1.55 : 1.52);
  vec3 wp = p + uCamR * aQ.x * rad * (1.0 / sqrt(stretchY)) + uCamU * aQ.y * rad * stretchY;
  gl_Position = uVP * vec4(wp, 1.0);
  vQ = aQ; vP = p; vN = normalize(n); vC = aC;
  if (uMint==1 && uIsActor==1 && aP.y<0.43 && aM.z<0.1) vC = vec3(0.26,0.83,0.76);
  vE = aM.z + (uIsActor == 2 ? 0.12 : (uIsActor == 1 ? uDashGlow * 1.4 : 0.0));
  vDroop = droop;
  vFrozen = froz;
}`;

const SPLAT_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vQ;
in vec3 vP, vN, vC;
in float vE, vDroop, vFrozen;
out vec4 o;

uniform vec3 uCamPos, uPlayerPos;
uniform float uTime, uSunrise, uFlash;

void main() {
  float d2 = dot(vQ, vQ);
  if (d2 > 1.0) discard;

  vec3 alb = pow(max(vC, 0.0), vec3(2.2));
  if (vDroop > 0.10) {
    float wet = clamp(vDroop * 1.15, 0.0, 1.0);
    alb = mix(alb, alb * vec3(0.84, 0.62, 0.85), wet * 0.5);
  }
  if (vFrozen > 0.1) {
    alb = mix(alb, vec3(1.0, 0.90, 0.65), min(vFrozen, 1.0) * 0.22);
  }

  vec3 N = normalize(vN);
  vec3 V = normalize(uCamPos - vP);
  vec3 keyDir = normalize(vec3(0.55, 0.82, 0.35));

  vec3 keyCol = mix(vec3(0.62, 0.72, 1.05), vec3(1.22, 0.96, 0.76), uSunrise) + vec3(uFlash * 0.9);
  vec3 ambTop = mix(vec3(0.14, 0.16, 0.28), vec3(0.36, 0.28, 0.28), uSunrise);
  vec3 ambBot = mix(vec3(0.05, 0.05, 0.11), vec3(0.14, 0.10, 0.12), uSunrise);

  float ndl = max(dot(N, keyDir), 0.0);
  vec3 lit = alb * (mix(ambBot, ambTop, N.y * 0.5 + 0.5) + keyCol * (ndl * 0.75 + 0.18));

  // 젖은 시럽 번들거림 하이라이트!
  vec3 H = normalize(keyDir + V);
  float spec = pow(max(dot(N, H), 0.0), mix(24.0, 56.0, clamp(vDroop, 0.0, 1.0)));
  lit += keyCol * spec * (0.14 + clamp(vDroop, 0.0, 1.0) * 0.75);

  vec3 ld = (uPlayerPos + vec3(0.0, 0.55, 0.0)) - vP;
  lit += alb * vec3(1.2, 0.86, 0.44) * (0.95 / (dot(ld, ld) + 0.55));
  lit += alb * vE * (1.1 + 0.15 * sin(uTime * 8.0));
  o = vec4(lit, 1.0);
}`;

const RING_VS = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec2 aQ;
uniform mat4 uVP;
uniform vec3 uPos;
uniform float uRad;
out vec2 vQ;
void main() {
  vec3 wp = uPos + vec3(aQ.x * uRad, 0.15, aQ.y * uRad); // 발판 점 위로 올립니다.
  gl_Position = uVP * vec4(wp, 1.0);
  vQ = aQ;
}`;

const RING_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vQ; out vec4 o;
uniform vec4 uColor;
uniform float uMode, uProg;
void main() {
  float r = length(vQ);
  if (r > 1.0) discard;
  float a = 0.0;
  if (uMode < 0.5) a = smoothstep(1.0, 0.35, r) * uColor.a;
  else if (uMode < 1.5) a = smoothstep(0.68, 0.84, r) * smoothstep(1.0, 0.88, r) * uColor.a;
  else a = max(smoothstep(0.82, 0.92, r), step(r, uProg) * 0.45) * uColor.a;
  o = vec4(uColor.rgb, a);
}`;

const RAIN_VS = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 aSeed;
uniform mat4 uVP;
uniform vec3 uCamR, uCamU, uCenter;
uniform float uTime, uRainAmt, uSnowAmt, uStormAmt, uSunrise;
out vec2 vQ; out vec3 vCol; out float vAlpha;

void main() {
  if (aSeed.w < 0.5) {
    if (uSunrise > 0.92) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    if (uSnowAmt > 0.5) {
      // ❄ 함박눈 모드: 둥글고 포근하게 팔랑이며 내리는 3D 눈송이!
      float t = fract(aSeed.y + uTime * (0.24 + fract(aSeed.x * 7.3) * 0.14));
      float swayX = sin(uTime * 1.9 + aSeed.x * 13.0) * 0.85;
      float swayZ = cos(uTime * 1.5 + aSeed.z * 11.0) * 0.75;
      vec3 p = uCenter + vec3((aSeed.x - 0.5) * 16.0 + swayX, mix(6.0, -4.0, t), (aSeed.z - 0.5) * 16.0 + swayZ);
      float sz = mix(0.055, 0.105, fract(aSeed.x * 19.1));
      vec3 wp = p + (uCamR * aQ.x + uCamU * aQ.y) * sz;
      gl_Position = uVP * vec4(wp, 1.0);
      vCol = vec3(0.96, 0.98, 1.05);
      vAlpha = 0.88 * (1.0 - uSunrise);
    } else {
      // 🌧 밤비 / ⛈ 폭풍우 모드: 폭풍일수록 더 빠르고 거세게 빗발침!
      float spd = 1.2 + uRainAmt * 0.4 + uStormAmt * 1.1;
      float t = fract(aSeed.y + uTime * spd);
      float slant = 1.4 + uStormAmt * 2.4;
      vec3 p = uCenter + vec3((aSeed.x - 0.5) * 16.0 - t * slant, mix(6.0, -4.0, t), (aSeed.z - 0.5) * 16.0);
      vec3 wp = p + uCamR * aQ.x * (0.018 + uStormAmt * 0.012) + uCamU * aQ.y * (0.36 + uStormAmt * 0.28);
      gl_Position = uVP * vec4(wp, 1.0);
      vCol = mix(vec3(0.72, 0.82, 1.15), vec3(0.85, 0.72, 1.25), uStormAmt);
      vAlpha = (0.48 + uStormAmt * 0.34) * (1.0 - uSunrise);
    }
  } else {
    float t = fract(aSeed.y + uTime * 0.14);
    vec3 p = uCenter + vec3((aSeed.x - 0.5) * 14.0 + sin(uTime * 1.5 + aSeed.x * 9.0) * 0.5, mix(5.0, -3.0, t), (aSeed.z - 0.5) * 14.0);
    vec3 wp = p + (uCamR * aQ.x + uCamU * aQ.y) * (0.05 + uSunrise * 0.05);
    gl_Position = uVP * vec4(wp, 1.0);
    vCol = mix(vec3(1.0, 0.84, 0.55), vec3(1.0, 0.82, 0.88), fract(aSeed.x * 7.1));
    vAlpha = sin(t * 3.14159) * (0.28 + uSunrise * 0.72);
  }
  vQ = aQ;
}`;

const RAIN_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vQ; in vec3 vCol; in float vAlpha; out vec4 o;
void main() {
  float d = dot(vQ, vQ);
  if (d > 1.0) discard;
  o = vec4(vCol, vAlpha * (1.0 - d));
}`;

const QUAD_VS = /* glsl */ `#version 300 es
out vec2 vUV;
void main() {
  vec2 p = vec2((gl_VertexID & 1) * 4 - 1, (gl_VertexID & 2) * 2 - 1);
  vUV = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FINAL_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUV; out vec4 o;
uniform sampler2D uScene;
uniform float uTime, uSunrise, uFlash, uAspect;
uniform vec3 uPalStorm[16], uPalSun[16];

vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

void main() {
  vec3 col = texture(uScene, vUV).rgb;
  if (uSunrise > 0.02) {
    float beam = pow(max(0.0, 1.0 - abs((vUV.x * 0.85 - vUV.y * 0.55) - 0.12) * 2.2), 2.2);
    col += vec3(1.0, 0.82, 0.55) * beam * uSunrise * 0.22;
  }
  col += vec3(0.45, 0.55, 0.95) * uFlash * 0.35;
  float vig = smoothstep(1.42, 0.30, length((vUV - 0.5) * vec2(uAspect, 1.0)));
  col *= mix(0.45, 1.0, vig);
  col = aces(col * 0.94);
  col = pow(col, vec3(1.0 / 2.2));

  ivec2 ip = ivec2(gl_FragCoord.xy) & 3;
  const float BY[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  float b = (BY[ip.y * 4 + ip.x] + 0.5) / 16.0 - 0.5;
  vec3 dithered = clamp(col + b * 0.08, 0.0, 1.0);

  vec3 best = vec3(0.0);
  float bestD = 999.0;
  for (int i = 0; i < 16; i++) {
    vec3 palC = mix(uPalStorm[i], uPalSun[i], uSunrise);
    vec3 diff = dithered - palC;
    float d = dot(diff * vec3(1.15, 1.3, 0.95), diff);
    if (d < bestD) { bestD = d; best = palC; }
  }
  o = vec4(best, 1.0);
}`;

const PAL_STORM = [
  [0.05, 0.05, 0.11], [0.11, 0.10, 0.20], [0.19, 0.16, 0.31], [0.30, 0.24, 0.42],
  [0.44, 0.33, 0.50], [0.64, 0.44, 0.56], [0.82, 0.60, 0.68], [0.94, 0.78, 0.82],
  [0.34, 0.46, 0.64], [0.58, 0.70, 0.86], [0.80, 0.86, 0.94], [0.97, 0.95, 0.93],
  [0.42, 0.54, 0.46], [0.76, 0.56, 0.32], [0.96, 0.80, 0.44], [1.00, 0.94, 0.72],
];
const PAL_SUN = [
  [0.10, 0.07, 0.10], [0.20, 0.13, 0.17], [0.34, 0.22, 0.26], [0.50, 0.33, 0.36],
  [0.68, 0.47, 0.50], [0.85, 0.64, 0.68], [0.95, 0.80, 0.82], [1.00, 0.94, 0.90],
  [0.40, 0.52, 0.44], [0.60, 0.72, 0.58], [0.74, 0.56, 0.34], [0.92, 0.76, 0.44],
  [0.99, 0.88, 0.62], [0.84, 0.78, 0.74], [0.96, 0.92, 0.86], [1.00, 0.99, 0.96],
];

// ------------------------------------------------------------------ GPU 리소스
let pSplat, pRing, pRain, pFinal, quadBuf, ringVao, rainVao, worldGPU, bunnyGPU, carrotGPU, cpu = null;

function makeMeshVAO(mesh) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const bufs = [];
  const attr = (loc, data, size) => {
    const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(loc, 1);
  };
  attr(1, mesh.pos, 3); attr(2, mesh.nor, 3); attr(3, mesh.col, 3); attr(4, mesh.meta, 4);
  gl.bindVertexArray(null);
  return { vao, count: mesh.count, bufs };
}

const rRnd = mulberry32(4242);
const R_COUNT = 240;
const rSeeds = new Float32Array(R_COUNT * 4);
for (let i = 0; i < R_COUNT; i++) {
  rSeeds[i * 4] = rRnd(); rSeeds[i * 4 + 1] = rRnd(); rSeeds[i * 4 + 2] = rRnd();
  rSeeds[i * 4 + 3] = i < 180 ? 0 : 1;
}

function initGPU() {
  pSplat = prog(SPLAT_VS, SPLAT_FS);
  pRing = prog(RING_VS, RING_FS);
  pRain = prog(RAIN_VS, RAIN_FS);
  pFinal = prog(QUAD_VS, FINAL_FS);

  quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  ringVao = gl.createVertexArray();
  gl.bindVertexArray(ringVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  rainVao = gl.createVertexArray();
  gl.bindVertexArray(rainVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const rb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, rb);
  gl.bufferData(gl.ARRAY_BUFFER, rSeeds, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.bindVertexArray(null);
  worldGPU = makeMeshVAO(world.mesh);
  bunnyGPU = makeMeshVAO(bunnyMesh);
  carrotGPU = makeMeshVAO(carrotMesh);
}

const world = buildTower();
for (const p of world.platforms) p.baseSafe = p.safe; // 봉인이 바꾼 값을 되돌릴 때 씁니다.
const bunnyMesh = buildBunnyKnight(), carrotMesh = buildCarrot();
// 그래픽카드 없이 WebGL 을 흉내만 내는 기기는 CPU 로 그리는 편이 빠릅니다. 이 창에서 그래픽 장치가 멈춘 적이 있어도 같습니다. (?gl=1 로 끔)
function preferCpu() {
  if (/[?&]gl=1/.test(location.search)) return false;
  if (/[?&]cpu=1/.test(location.search)) return true;
  try { if (sessionStorage.getItem("sugarCastleGpuLost")) return true; } catch (e) {}
  const probe = document.createElement("canvas").getContext("webgl2");
  if (!probe) return true;
  const ex = probe.getExtension("WEBGL_debug_renderer_info");
  const name = String(probe.getParameter(ex ? ex.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
  probe.getExtension("WEBGL_lose_context")?.loseContext();
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}
if (!preferCpu()) {
  try {
    gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false });
    if (gl) canvas.addEventListener("webglcontextlost", () => {
      try { sessionStorage.setItem("sugarCastleGpuLost", "1"); } catch (e) { return; }
      setTimeout(() => location.reload(), 300);
    });
    if (gl) { HDR = !!gl.getExtension("EXT_color_buffer_float"); initGPU(); }
  } catch (e) {
    console.warn("WebGL2 준비 실패, CPU 로 그립니다.", e);
    gl = null;
    const fresh = canvas.cloneNode(false); // 한 번 WebGL 로 연 캔버스에는 2D 로 그릴 수 없습니다.
    canvas.replaceWith(fresh); canvas = fresh;
  }
}
if (!gl) document.documentElement.classList.add("cpu");
if (!gl) cpu = makeCpuRenderer(canvas, { world: world.mesh, bunny: bunnyMesh, carrot: carrotMesh }, rSeeds, PAL_STORM, PAL_SUN);

// GPU buffers and CPU groups own their data after initialization.
world.mesh = { count:world.mesh.count };
// ------------------------------------------------------------------ 언어
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
const query = new URLSearchParams(location.search);
let lang = pickLang(query.get("lang"), store.get("sugarCastleLang"), navigator.language);
let S = STRINGS[lang];
const tx = (key, vars) => format(S[key], vars);

// ------------------------------------------------------------------ 익명 플레이 지표 (key 가 비면 보내지 않음)
// 층 하나가 한 판입니다. 내려가면 win, 목숨을 다 잃으면 lose, 그만두면 quit.
const metrics = createMetrics({ game: "sugar-castle", key: "G-YJ2WB3Q6NX", version: "66", lang: () => lang, muted: () => query.get("debug") === "1" });
let entry;
const startFloorRun = () => {
  entry = { hearts:G.hearts, carrots:G.carrots };
  G.floorTime = 0;
  G.floorClean = true;
  metrics.start(G.floor + 1, { mode: curMode.id, guide: !!tutorial });
};

// ------------------------------------------------------------------ 소리
const sfx = new GameAudio();
sfx.setMuted(store.get("sugarCastleMuted") === "1");
// 음악 설정이 없던 사람이 소리를 꺼 두었다면 음악도 끈 채 시작합니다.
sfx.setMusicMuted((store.get("sugarCastleMusic") ?? (sfx.muted ? "0" : "1")) === "0");
for (const ev of ["pointerdown", "keydown", "touchend"]) addEventListener(ev, () => sfx.unlock(), true);

// 날씨 시스템: 0 = 함박눈 (0.25x), 1 = 밤비 (1.0x), 2 = 폭풍우 (2.6x)
const WEATHERS = [
  { id: 0, cls: "snow",  meltMul: 0.25, dur: 11.0 },
  { id: 1, cls: "",      meltMul: 1.00, dur: 10.0 },
  { id: 2, cls: "storm", meltMul: 2.60, dur: 7.5 },
];

// 목숨은 1층부터 30층까지 합쳐 5개! (층을 내려가도 리셋되지 않습니다)
const MAX_HEARTS = 5, LAST = STAGE_INFO.length-1;

// ------------------------------------------------------------------ 진행 저장 · 모드 · 순위표
const PROGRESS_KEY = "sugarCastleProgress30";
const BOARD_KEY = "sugarCastleBoard30";
const progress = loadJourney(store,PROGRESS_KEY);
function saveProgress() { store.set(PROGRESS_KEY, JSON.stringify(progress)); }

const MODES = [
  { id: "normal",   hearts: 5, melt: 1.0, lifeUp: true },
  { id: "oneheart", hearts: 1, melt: 1.0, lifeUp: false },
  { id: "storm",    hearts: 3, melt: 2.0, lifeUp: true },
];
// 완주 1회 뒤 열리는 비밀 층 (29층부터 시작)
const SECRET_MODE = { id: "secret", hearts: 1, melt: 1.8, lifeUp: false };
let modeIdx = 0;
let curMode = MODES[0];
// 이번 판에서 내려간 가장 깊은 층 (다시 도전할 때 여기서 시작)
let runMax = 0;
let adViews = 0, deathId = 0;
let runFrom = 0; // 이번 판을 시작한 층. 1층부터 내려온 판만 완주 시간 기록에 올립니다.
let tutorial = null; // 1층 안내 중이면 상태 객체

const modeText = (id) => S.modes[id] || { label: id, tip: "" };
function maxHearts() { return Math.max(1, curMode.hearts || MAX_HEARTS); }
function fmtTime(t) {
  const mm = String(Math.floor(t / 60)).padStart(2, "0");
  const ss = String(Math.floor(t % 60)).padStart(2, "0");
  return `${mm}:${ss}`;
}

// ---- 순위표 (이 브라우저 기록 + 친구 기록 코드)
// 예전 버전이 저장한 기본 이름은 현재 언어의 기본 이름으로 보여 줍니다.
const displayName = (n) => (!n || n === "🐇 토끼" ? `🐇 ${S.defaultName}` : n);
function loadBoard() {
  try {
    const a = JSON.parse(store.get(BOARD_KEY) || "[]");
    return Array.isArray(a) ? a : [];
  } catch (e) { return []; }
}
function saveBoard(list) { store.set(BOARD_KEY, JSON.stringify(list.slice(0, 50))); }
function addRecord(t, rank, modeId) {
  const list = loadBoard();
  list.push({ name: progress.name || "", t: Math.round(t * 10) / 10, rank, mode: modeId, date: Date.now() });
  list.sort((a, b) => a.t - b.t);
  saveBoard(list);
  return list;
}
// 친구에게 보낼 기록 코드 (이름·시간·등급·모드 5개)
function makeCode() {
  const top = [...loadBoard()].sort((a, b) => a.t - b.t).slice(0, 5)
    .map((r) => [r.name, Math.round(r.t * 10) / 10, r.rank, r.mode]);
  try { return "SC30-" + btoa(unescape(encodeURIComponent(JSON.stringify(top)))); } catch (e) { return ""; }
}
function readCode(str) {
  try {
    const code=String(str).trim();
    if (!code.startsWith("SC30-")) return [];
    const a = JSON.parse(decodeURIComponent(escape(atob(code.slice(5)))));
    return Array.isArray(a) ? a : [];
  } catch (e) { return []; }
}
function copyText(t) {
  try { navigator.clipboard.writeText(t).catch(() => {}); return; } catch (e) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
  } catch (e) {}
}

// ------------------------------------------------------------------ 게임 상태
const G = {
  screen: "title", // title | play | pause | over | end
  floor: 0,
  weatherIdx: 1,
  weatherTimer: 9.0,
  stairsOpen: new Array(STAGE_INFO.length).fill(false),
  stairAnim: new Array(STAGE_INFO.length).fill(0),
  playing: false,
  wonAll: false,
  sunrise: 0,
  flash: 0,
  camYaw: 0.58,
  camTarget: [0, 0, 0],
  camHalfH: 4.65,
  camHalfHT: 4.65,
  camDist: 15.0,
  camDistT: 15.0,
  camLift: 0.35,
  totalTime: 0,
  hearts: 5,
  carrots: 0,
  px: 0, py: 7, pz: 0,
  vx: 0, vy: 0, vz: 0,
  yaw: 0,
  grounded: false,
  coyote: 0, jumpBuf: 0,
  dashCD: 0, dashT: 0, hurtInv: 0,
  lastPlatformId: -1,
  lastSafe: [0, 0, 0],
  stairRide: null,
  sealGrace: 0,
  waves: [],
  lightnings: [],
  bossTimer: 2.4,
  enterT: 0,
  gateToast: false,
  gateCharge: false,
  moved: false,     // 첫 조작 전에는 시간도 날씨도 흐르지 않습니다.
  floorTime: 0,
  floorClean: true, // 이 층에서 한 번도 떨어지거나 맞지 않았는지
  crackHint: false,
  land: 0,
};

function setScreen(name) {
  G.screen = name;
  G.playing = name === "play";
  document.body.dataset.screen = name;
  if (name !== "play") { keys.clear(); resetStick(); resetWalk(); $("#toast").classList.remove("show"); }
}

function showToast(msg, stars = "") {
  const el = $("#toast");
  // 층을 깬 직후의 별은 다른 알림이 바로 지우지 못하게 잠시 지킵니다.
  if (!stars && performance.now() < (el._keep || 0)) return;
  el._keep = stars ? performance.now() + 1600 : 0;
  el.textContent = msg;
  if (stars) {
    const b = document.createElement("b");
    b.className = "stars"; b.textContent = stars;
    el.prepend(b);
  }
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), stars ? 3600 : 2200);
}

// ------------------------------------------------------------------ 카드(메뉴·결과)
let cardFocus = 0;
let cardBack = null; // Esc 를 누르면 실행
function hideCard() { clearTimeout(cardFocus); $("#overlay").classList.add("hidden"); cardBack = null; }
function showCard(kicker, title, body, buttons, opts = {}) {
  $("#card-kicker").textContent = kicker;
  $("#card-title").textContent = title;
  $("#card-body").textContent = body;
  const btns = $("#card-btns");
  $("#card").scrollTop=0;
  btns.innerHTML = "";
  btns.className = opts.grid ? "btns grid" : "btns";
  for (const b of buttons) {
    const el = document.createElement("button");
    el.className = [b.gold ? "gold" : "", b.wide ? "wide" : ""].join(" ").trim();
    el.textContent = b.label;
    el.onclick = () => { sfx.click(); hideCard(); b.onClick(); };
    btns.appendChild(el);
  }
  cardBack = opts.back || null;
  $("#overlay").classList.remove("hidden");
  // 결과 카드에서는 Enter·Space 한 번으로 이어 갑니다. (누르고 있던 점프 키가 바로 먹지 않게 잠깐 기다림)
  clearTimeout(cardFocus);
  if (opts.focus) cardFocus = setTimeout(() => btns.querySelector(".gold")?.focus({ preventScroll: true }), 450);
}

// ------------------------------------------------------------------ 제목 화면
function showTitle() {
  clearTimeout(endTimer);
  metrics.end("quit");
  tutorial = null;
  curMode = MODES[modeIdx];
  resetWorld();
  // 제목 화면의 성은 황금 계단까지 보이게 둡니다.
  for (const p of world.platforms) p.visible = 1;
  G.weatherIdx = 1;
  G.weatherTimer = WEATHERS[1].dur;
  hideCard();
  setScreen("title");
  renderTitle();
}
function renderTitle() {
  $("#logo-top").textContent = S.logoTop;
  $("#logo-main").textContent = S.logoMain;
  $("#tagline").textContent = S.tagline;
  $("#t-controls").textContent = controlLabel();
  $("#t-start").textContent = S.start;
  const cont = $("#t-continue");
  cont.style.display = progress.maxFloor > 0 ? "" : "none";
  cont.textContent = tx("cont", { n: Math.min(LAST, progress.maxFloor) + 1 });
  const fl = $("#t-floors");
  fl.style.display = progress.maxFloor > 0 ? "" : "none";
  fl.textContent = tx("floorsBtn", { stars: totalStars(progress) });
  $("#t-mode").textContent = tx("mode", { mode: modeText(MODES[modeIdx].id).label });
  $("#t-board").textContent = S.board;
  $("#t-lang").textContent = S.langBtn;
  $("#t-record").textContent = progress.bestTime > 0
    ? tx("record", { time: fmtTime(progress.bestTime), rank: progress.bestRank, clears: progress.clears })
    : "";
  const record = $("#t-record");
  if (progress.harvest) record.textContent += "  🥕 "+progress.harvest;
  if (progress.legacy?.clears) record.textContent += (lang==="ko"?" · 옛 성 완주 ":" · Classic ×")+progress.legacy.clears;
  storyTitle(lang, () => startGame(0, MODES[modeIdx], true));
}

function showModes() {
  const btns = MODES.map((m, i) => ({
    label: `${modeText(m.id).label} — ${modeText(m.id).tip}`, gold: i === modeIdx, wide: true,
    onClick: () => { modeIdx = i; showTitle(); },
  }));
  if (totalStars(progress) >= 15) btns.push({
    label: (lang==="ko"?"망토 · ":"Cloak · ")+(progress.mint ? (lang==="ko"?"민트":"Mint") : (lang==="ko"?"장미":"Rose")),
    wide:true, onClick:()=>{ progress.mint=!progress.mint; saveProgress(); showModes(); }
  });
  if (progress.clears > 0) {
    btns.push({ label: `${modeText("secret").label} — ${modeText("secret").tip}`, wide: true, onClick: () => startGame(LAST-1, SECRET_MODE) });
  }
  if (progress.maxFloor > 0) btns.push({ label: S.floorSelect, onClick: () => showFloorSelect(showModes) });
  btns.push({ label: S.replayTutorial, onClick: () => startGame(0, MODES[modeIdx], true) });
  btns.push({ label: S.back, wide: true, onClick: showTitle });
  showCard("MODE", S.modesTitle, S.modesBody, btns, { grid: true, back: showTitle });
}

function showFloorSelect(back = showTitle) {
  const top = Math.min(LAST, progress.maxFloor);
  const btns = [];
  for (let i = 0; i <= top; i++) btns.push({ label: floorLabel(i), onClick: () => startGame(i, MODES[modeIdx]) });
  btns.push({ label: S.back, wide: true, onClick: back });
  showCard(`★ ${totalStars(progress)} / 90`, S.floorSelect, S.floorSelectBody, btns, { grid: true, back });
}
function floorLabel(i) {
  const r = floorRecord(progress, i);
  const medal = r.t && r.t<=STAGE_INFO[i].par ? "⏱✓" : "";
  return `${i+1} · ${S.floors[i].name}\n${starText(r.s)} ${medal || ""}${r.t ? fmtTime(r.t) : "⏱ "+STAGE_INFO[i].par+"s"}`;
}

function showBoard(msg = "") {
  const rows = [...loadBoard()].sort((a, b) => a.t - b.t).slice(0, 10);
  const list = rows.length
    ? rows.map((r, i) => `${i + 1}. ${displayName(r.name)} · ${fmtTime(r.t)} · ${r.rank} · ${modeText(r.mode).label}`).join("\n")
    : S.boardEmpty;
  const head = msg ? `${msg}\n\n` : "";
  showCard("SUGAR CASTLE RANKING", S.boardTitle, `${head}${list}\n\n${tx("myName", { name: displayName(progress.name) })}`, [
    { label: S.rename, onClick: () => {
      const n = prompt(S.renamePrompt, displayName(progress.name));
      if (n && n.trim()) { progress.name = n.trim().slice(0, 12); saveProgress(); }
      showBoard();
    } },
    { label: S.copyCode, onClick: () => {
      const c = makeCode();
      copyText(c);
      showBoard(tx("codeCopied", { code: c }));
    } },
    { label: S.friendCode, onClick: () => {
      const c = prompt(S.friendPrompt);
      if (!c) { showBoard(); return; }
      const arr = readCode(c);
      if (!arr.length) { showBoard(S.codeBad); return; }
      const list2 = loadBoard();
      for (const r of arr) {
        list2.push({
          name: String(r[0] || S.friend).slice(0, 12), t: Number(r[1]) || 9999,
          rank: String(r[2] || "-").slice(0, 2), mode: String(r[3] || "normal").slice(0, 10), date: Date.now(),
        });
      }
      list2.sort((a, b) => a.t - b.t);
      saveBoard(list2);
      showBoard(tx("codeAdded", { n: arr.length }));
    } },
    { label: S.back, gold: true, onClick: showTitle },
  ], { back: showTitle });
}

// ------------------------------------------------------------------ 일시정지
function pauseGame() {
  if (G.screen !== "play") return;
  setScreen("pause");
  showPauseMenu();
}
function resumeGame() {
  if (G.screen !== "pause") return;
  hideCard();
  setScreen("play");
  updateHud();
}
const stickSizes = ["small","medium","large"];
const sizeKey = "sugarCastleStickSize";
function setStickSize(size) {
  document.body.dataset.stickSize = stickSizes.includes(size) ? size : "medium";
}
setStickSize(store.get(sizeKey));
const speedKey = "sugarCastleStickSpeed";
const speeds = [2.8, 3.55, 4.45];
let speedIndex = ["0","1","2"].includes(store.get(speedKey)) ? Number(store.get(speedKey)) : 1;
function controlLabel() {
  return lang === "ko" ? "조작 설정 · 속도와 크기" : "Controls · Speed & size";
}
function controlMenu(back) {
  const ko = lang === "ko", refresh = () => controlMenu(back);
  const choices = (labels, current, choose) => labels.map((label,i) => ({
    label, gold: current===i, onClick: () => { choose(i); refresh(); }
  }));
  showCard(ko ? "조이스틱" : "Joystick", controlLabel(),
    ko ? "살짝 밀면 천천히, 끝까지 밀면 선택한 속도로 걸어요.\n일시정지에서 언제든 바꿀 수 있어요." :
         "Push gently to creep or fully to reach your chosen speed. Change it anytime in Pause.",
    [...choices(ko ? ["느림","보통","빠름"] : ["Slow","Normal","Fast"], speedIndex, i => {
      speedIndex=i; store.set(speedKey,String(i));
    }), ...choices(ko ? ["소","중","대"] : ["Small","Medium","Large"], stickSizes.indexOf(document.body.dataset.stickSize), i => {
      setStickSize(stickSizes[i]); store.set(sizeKey,stickSizes[i]);
    }), { label:ko ? "완료" : "Done", wide:true, onClick:back }], {grid:true,back});
  const group = $("#card-btns");
  group.classList.add("controls-grid");
  for(const [index,text] of [[3,ko?"크기":"Size"],[0,ko?"이동 속도":"Walking speed"]]){
    const heading=document.createElement("strong");
    heading.textContent=text; group.children[index].before(heading);
  }
  group.querySelectorAll("button:not(.wide)").forEach(b=>b.setAttribute("aria-pressed",String(b.classList.contains("gold"))));
}
$("#t-controls").onclick=()=>controlMenu(hideCard);
$("#practice-controls").onclick=()=>{
  setScreen("pause"); controlMenu(resumeGame);
};
function showPauseMenu() {
  const touch = document.body.classList.contains("touch");
  const f = S.floors[G.floor];
  const again = (fn) => () => { fn(); showPauseMenu(); };
  showCard(
    tx("stageBadge", { n: G.floor + 1, name: f.name }),
    S.pauseTitle,
    `⏱ ${STAGE_INFO[G.floor].par}s · ${f.story}\n${touch ? S.touchHelp : S.keysHelp}`,
    [
      { label: S.resume, gold: true, wide: true, onClick: resumeGame },
      ...(touch ? [{label:controlLabel(),wide:true,onClick:()=>controlMenu(showPauseMenu)}] : []),
      { label: S.retryFloor, onClick: () => { metrics.end("quit", { why: "retry" }); setScreen("play"); resetStageOnly(); startFloorRun(); } },
      { label: S.restart, onClick: () => startGame(0, curMode.id === "secret" ? MODES[modeIdx] : curMode) },
      { label: sfx.muted ? S.soundOff : S.soundOn, onClick: again(toggleSound) },
      { label: sfx.musicMuted ? S.musicOff : S.musicOn, onClick: again(toggleMusic) },
      { label: S.langBtn, onClick: again(toggleLang) },
      { label: touch ? S.ctrlTouch : S.ctrlKeys, onClick: again(() => setTouchMode(!touch, true)) },
      ...(metrics.ready ? [{ label: metrics.on ? S.statsOn : S.statsOff, wide: true, onClick: metrics.on ? again(() => metrics.choose(false)) : confirmStats }, { label: S.privacy, wide: true, onClick: () => { showPauseMenu(); window.open("privacy.html", "_blank", "noopener"); } }] : []),
      { label: S.tutorialBtn, onClick: confirmTutorial },
      { label: S.toTitle, onClick: showTitle },
    ],
    { grid: true, back: resumeGame }
  );
}
function confirmStats() {
  const ko = lang === "ko";
  const info = ko
    ? "난이도와 오류 개선을 위해 임의 ID, 진행·실패 기록, 시간, 버전·언어와 기기 정보를 Google Analytics로 보낼까요? 선택 사항이며 일시정지에서 끌 수 있어요."
    : "Share a random ID, progress, failures, time, version, language and device information with Google Analytics to improve difficulty and fix errors? Optional. Turn off in Pause.";
  const blocked = ko ? "브라우저의 추적 거부 설정에 따라 전송하지 않아요." : "Your browser’s privacy signal blocks statistics.";
  const answer = yes => () => { metrics.choose(yes); showPauseMenu(); };
  showCard("PRIVACY", S.privacy, metrics.blocked ? blocked : info, [
    { label: S.privacy, onClick: () => { confirmStats(); window.open("privacy.html", "_blank", "noopener"); } },
    ...(!metrics.blocked ? [
      { label: ko ? "동의하지 않기" : "Decline", onClick: answer(false) },
      { label: ko ? "동의하고 켜기" : "Allow statistics", onClick: answer(true) }
    ] : []),
    { label: S.back, onClick: showPauseMenu }
  ], { back: showPauseMenu });
}
function confirmTutorial() {
  showCard("TUTORIAL", S.tutorialBtn, S.tutReplayBody, [
    { label: S.tutReplayGo, gold: true, onClick: () => startGame(0, MODES[modeIdx], true) },
    { label: S.back, onClick: showPauseMenu },
  ], { back: showPauseMenu });
}
function toggleSound() {
  sfx.setMuted(!sfx.muted);
  store.set("sugarCastleMuted", sfx.muted ? "1" : "0");
}
function toggleMusic() {
  sfx.setMusicMuted(!sfx.musicMuted);
  store.set("sugarCastleMusic", sfx.musicMuted ? "0" : "1");
}
function setLang(next, persist = true) {
  lang = next;
  S = STRINGS[lang];
  if (persist) store.set("sugarCastleLang", lang);
  applyStaticText();
  renderTitle();
  updateHud();
  renderTutorial();
}
function toggleLang() { setLang(lang === "ko" ? "en" : "ko"); }
function applyStaticText() {
  document.documentElement.lang = lang;
  document.title = S.docTitle;
  $("#dash-label").textContent = S.dashLabel;
  $("#melt-label").textContent = S.meltLabel;
  $("#btn-stairs").textContent = S.stairsBtn;
  $("#btn-pause").setAttribute("aria-label", S.pauseAria);
  $("#btn-jump-touch").setAttribute("aria-label", S.jumpAria);
  $("#btn-dash-touch").setAttribute("aria-label", S.dashAria);
}

// ------------------------------------------------------------------ 튜토리얼 (1층 플레이 속 안내)
function tutorialEvent(event, amount) {
  if (!tutorial) return;
  const from = STEPS.indexOf(currentStep(tutorial));
  if (!feed(tutorial, event, amount)) return;
  const next = currentStep(tutorial);
  for (const step of STEPS.slice(from, next ? STEPS.indexOf(next) : STEPS.length)) metrics.log("tutorial", { step, result: "done" });
  if (!next) { metrics.log("tutorial",{result:"complete"}); endTutorial(); return; }
  sfx.gate();
  renderTutorial();
}
function endTutorial() {
  tutorial = null;
  store.set("sugarCastleTutorial", "1");
  renderTutorial();
}
function renderTutorial() {
  const box = $("#tut");
  const step = tutorial && currentStep(tutorial);
  const touch = document.body.classList.contains("touch");
  $("#btn-jump-touch").classList.toggle("pulse", touch && step === "jump");
  $("#btn-dash-touch").classList.toggle("pulse", touch && step === "dash");
  $("#stick").classList.toggle("pulse", touch && step === "walk");
  box.classList.toggle("show", !!step);
  showDemo(step);
  if (!step) return;
  $("#tut-step").textContent = tx("tutStep", { i: STEPS.indexOf(step) + 1, n: STEPS.length });
  $("#hide-practice").checked = store.get("sugarCastleHidePractice") === "1";
  $("#practice-pref").textContent = lang === "ko" ? "다음부터 보지 않기" : "Don’t show again";
  $("#tut-skip").textContent = S.skip;
  $("#tut-text").textContent = step==="carrot" && !curMode.lifeUp ? S.carrotLifeless : S.tutorial[step][touch ? "touch" : "keys"];
  $("#practice-controls").hidden = !touch || step !== "walk";
  $("#practice-controls").textContent = controlLabel();
  if(touch && step==="walk") $("#tut-text").textContent = lang==="ko" ?
    "살짝 밀어 걷고, 끝까지 밀어 전진해요. Ⅱ에서 속도와 크기를 바꿔요." :
    "Push gently, then fully to move ahead. Change speed and size in Pause.";
  $("#tut-safe").textContent = S.tutSafe;
}

// ------------------------------------------------------------------ 판 시작 · 층 초기화
// 선택한 층 · 모드로 게임을 시작합니다. 첫 실행이면 1층에서 안내가 켜집니다.
function startGame(floorIdx, modeDef, withTutorial = false) {
  sfx.unlock();
  sfx.start();
  clearTimeout(endTimer);
  metrics.end("quit");
  curMode = modeDef || MODES[0];
  adViews = 0; deathId++;
  runMax = runFrom = floorIdx;
  hideCard();
  resetWorld();
  if (floorIdx > 0) resetFloor(floorIdx);
  G.hearts = maxHearts();
  tutorial = floorIdx === 0 && withTutorial ? createTutorial() : null;
  if (tutorial) metrics.log("tutorial",{result:"start"});
  startFloorRun();
  setScreen("play");
  updateHud();
  renderTutorial();
  if (floorIdx > 0) showToast(memory(floorIdx,lang) || S.floors[floorIdx].story);
  else if (!tutorial) showToast(tx("modeStart", { mode: modeText(curMode.id).label, tip: modeText(curMode.id).tip }));
}

function camConfigForFloor(i) {
  if(i===LAST && G.screen==="play") endingFilm().catch(()=>{});
  G.camHalfHT = i === LAST ? 7.9 : 4.65;
  G.camDistT = i === LAST ? 22.0 : 15.0;
  G.camYaw = i === LAST ? 0.42 : 0.58;
  G.camLift = i === LAST ? 1.9 : 0.35;
}

function resetFloor(i, initializing=false) {
  const f = world.floors[i];
  for (const p of f.platforms) {
    if (p.kind === "key") p.y=p.baseY;
    resetMelt(p);
    p.visible = 1;
    p.safe = p.baseSafe;
    p.frozenTimer = p.safe ? 999 : 0;
    if (p.isStair) p.visible = 0;
  }
  for (const s of f.seals) s.lit = false;
  G.stairsOpen[i] = false;
  G.stairAnim[i] = 0;
  G.floor = i;
  G.lightnings = [];
  G.sealGrace = 0;
  G.waves = [];
  G.lastPlatformId = -1;
  G.dashCD = 0; G.dashT = 0; G.hurtInv = 0;
  G.jumpBuf = 0; G.coyote = 0; G.grounded = false;
  G.enterT = 0;
  G.moved = false;
  G.floorTime = 0;
  G.floorClean = true;
  G.gateToast = false;
  G.gateCharge = false;
  G.stairRide = null;
  G.bossTimer = 2.4;
  stairOn = false;

  const sp = f.spawn;
  G.px = sp[0]; G.py = sp[1] + 0.2; G.pz = sp[2];
  G.vx = G.vy = G.vz = 0;
  G.lastSafe = [...sp];
  camConfigForFloor(i);
  G.camHalfH = G.camHalfHT;
  G.camDist = G.camDistT;
  G.camTarget = [sp[0], sp[1] + G.camLift, sp[2]];
  G.weatherIdx = STAGE_INFO[i].startWeather ?? 1;
  G.weatherTimer = WEATHERS[G.weatherIdx].dur;
  if (!initializing) updateHud();
}

function resetStageOnly() {
  // Restore the inventory from the floor entrance, including incomplete groups.
  Object.assign(G,entry);
  for (const c of world.floors[G.floor].carrots) c.taken=false;
  resetFloor(G.floor);
  if (tutorial) { tutorial=createTutorial(); renderTutorial(); }
  updateHud();
}

function resetWorld() {
  for (let i = world.floors.length - 1; i >= 0; i--) resetFloor(i,true);
  for (const p of world.platforms) p.visible = p.isStair ? 0 : 1;
  G.hearts = MAX_HEARTS;
  G.carrots = 0;
  for (const c of world.carrots) c.taken = false;
  G.totalTime = 0;
  G.wonAll = false;
  G.sunrise = 0;
  G.flash = 0;
}

// 층 하나를 끝낸 기록: 별과 시간을 저장하고, 알림에 쓸 글을 돌려줍니다.
function finishFloor(extra = {}) {
  const left = world.carrots.filter((c) => c.floor === G.floor && !c.taken).length;
  const bits = floorBits(G.floorClean, left);
  metrics.end("win", { hearts: G.hearts, stars: starCount(bits), ...extra });
  const priorStars = totalStars(progress);
  const { newStars, best } = mergeFloor(progress, G.floor, bits, G.floorTime);
  saveProgress();
  const unlocked = priorStars < 15 && totalStars(progress)>=15;
  if (unlocked) { progress.mint=true; saveProgress(); }
  const note = unlocked ? (lang==="ko"?" · 민트 망토 획득!":" · Mint cloak!") : best ? S.floorBest : newStars > 0 ? tx("newStars", { n: newStars }) : "";
  const medal = G.floorTime <= STAGE_INFO[G.floor].par ? "⏱ ✓ " : "";
  return { stars: starText(bits), text: medal + tx("floorDone", { n: G.floor + 1, time: fmtTime(G.floorTime) }) + note };
}

let endTimer = 0;
function winGame() {
  if (G.wonAll) return;
  G.wonAll = true;
  metrics.log("ending",{level:G.floor+1});
  const floorEnd = finishFloor({ total: Math.round(G.totalTime) });
  const full = runFrom === 0;
  G.playing = false;
  G.lightnings = [];
  sfx.win();
  const hp = G.hearts / maxHearts();
  const rank = full && hp >= 0.8 && G.totalTime < STAGE_INFO.reduce((s,f)=>s+f.par,0) ? "S" : hp >= 0.4 ? "A" : "B";
  // 완주 기록 저장: 완주 횟수 · 최고 기록 · 순위표
  progress.clears += 1;
  if (progress.maxFloor < LAST) progress.maxFloor = LAST;
  // 중간 층에서 시작한 판은 시간이 짧아 기록을 망가뜨립니다. (비밀 층은 순위표에 따로 표시)
  if (full || curMode.id === "secret") addRecord(G.totalTime, rank, curMode.id);
  const isBest = full && (!progress.bestTime || G.totalTime < progress.bestTime);
  if (isBest) { progress.bestTime = G.totalTime; progress.bestRank = rank; }
  saveProgress();
  showToast(S.homeAgain, floorEnd.stars);
  updateHud();
  const info = { time: fmtTime(G.totalTime), hearts: "♥".repeat(G.hearts), rank };
  endTimer = setTimeout(() => {
    setScreen("end");
    const replay=()=>playStory("ending",lang,()=>showCard(
      tx("endKicker", info),
      S.endTitle,
      tx("endBody", { ...info, mode: modeText(curMode.id).label, best: isBest ? S.best : "" }) + `\n★ ${totalStars(progress)} / 90${full ? "" : `\n${tx("partRun", { n: runFrom + 1 })}`}`,
      [
        { label: lang==="ko" ? "엔딩 다시 보기" : "Replay ending", onClick: replay },
        { label: S.again, gold: true, onClick: () => startGame(0, curMode.id === "secret" ? MODES[modeIdx] : curMode) },
        { label: tx("floorsBtn", { stars: totalStars(progress) }), onClick: () => showFloorSelect() },
        { label: S.board, onClick: () => showBoard() },
        { label: S.toTitle, onClick: showTitle },
      ],
      { focus: true }
    ));
    replay();
  }, 2600);
}

function updateHud() {
  const info = STAGE_INFO[G.floor];
  $("#stage-badge").textContent = tx("stageBadge", { n: G.floor + 1, name: S.floors[G.floor].name });
  const wb = $("#weather-badge");
  const w = WEATHERS[G.weatherIdx];
  if (G.wonAll) { wb.textContent = S.weatherSun; wb.className = ""; }
  else if (info.isBurrow) { wb.textContent = S.weatherHome; wb.className = "snow"; }
  else { wb.textContent = S.weather[w.id].label; wb.className = w.cls; }
  const maxH = maxHearts();
  $("#hearts").textContent = "♥".repeat(G.hearts) + "♡".repeat(Math.max(0, maxH - G.hearts));
  const next = G.carrots % 3;
  const cv = { next, left: 3 - next, total: progress.harvest };
  $("#carrot-hud").textContent = !curMode.lifeUp ? tx("carrotNoLife", cv) : G.hearts >= maxH ? tx("carrotFull", cv) : tx("carrotHud", cv);
  const mh = $("#mode-hud");
  mh.style.display = curMode.id === "normal" ? "none" : "block";
  mh.textContent = tx("modeHud", { mode: modeText(curMode.id).label });

  const sealEl = $("#seals-hud");
  const floorSeals = world.floors[G.floor].seals;
  if (G.wonAll) sealEl.textContent = S.wonHud;
  else if (G.stairsOpen[G.floor]) sealEl.textContent = S.stairsHud;
  else if (!floorSeals.length) sealEl.textContent = S.gateHud;
  else sealEl.textContent = tx("sealsHud", { lit: floorSeals.filter((s) => s.lit).length, total: floorSeals.length });

  $("#timer-txt").textContent = fmtTime(G.totalTime);
  const dashPct = Math.round(Math.max(0, 1 - G.dashCD / 0.85) * 100);
  $("#dash-fill").style.width = `${dashPct}%`;
  $("#dash-txt").textContent = dashPct >= 100 ? S.ready : `${dashPct}%`;

  const nonSafe = world.floors[G.floor].platforms.filter((p) => !p.safe && !p.isStair);
  const avgMelt = nonSafe.reduce((a, p) => a + p.melt, 0) / Math.max(1, nonSafe.length);
  const mPct = Math.round(avgMelt * 100);
  $("#melt-fill").style.width = `${mPct}%`;
  $("#melt-txt").textContent = `${mPct}%`;

  $("#btn-stairs").style.display = G.stairsOpen[G.floor] && !G.stairRide && !G.wonAll && nearStairTop() ? "block" : "none";
}

// ------------------------------------------------------------------ 입력
const keys = new Set();
// 한글 입력 상태에서도 WASD 가 먹도록 글자(e.key)가 아니라 자판 위치(e.code)를 봅니다.
function keyName(e) {
  const c = e.code || "";
  if (c.startsWith("Key")) return c.slice(3).toLowerCase();
  if (c === "Space") return " ";
  if (c.startsWith("Shift")) return "shift";
  if (c.startsWith("Arrow")) return c.toLowerCase();
  return String(e.key).toLowerCase();
}
addEventListener("keydown", (e) => {
  const k = keyName(e);
  if (k === "escape" || k === "p") {
    if (e.repeat) return;
    if (G.screen === "play") pauseGame();
    else if (cardBack) { const back = cardBack; hideCard(); back(); }
    return;
  }
  if (G.screen !== "play") return; // 메뉴에서는 브라우저 기본 키 동작(버튼 선택)을 그대로 둡니다.
  if (k === " " || k.startsWith("arrow")) e.preventDefault();
  if (!keys.has(k)) {
    if (k === " " && G.playing) G.jumpBuf = 0.16;
    if ((k === "shift" || k === "j") && G.playing) tryDash();
  }
  keys.add(k);
});
addEventListener("keyup", (e) => keys.delete(keyName(e)));
function clearControls() {
  keys.clear(); drag = null; resetWalk(); resetStick(); G.jumpBuf = 0;
}
addEventListener("blur", clearControls);
addEventListener("pagehide", clearControls);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { clearControls(); pauseGame(); sfx.suspend(); }
  else sfx.ensure();
});

$("#btn-pause").addEventListener("click", (e) => { e.currentTarget.blur(); sfx.click(); pauseGame(); });
$("#btn-stairs").addEventListener("click", (e) => { e.currentTarget.blur(); startStairRide(); });
$("#tut-skip").addEventListener("click", (e) => { e.currentTarget.blur(); sfx.click(); metrics.log("tutorial", { step: currentStep(tutorial), result: "skip" }); endTutorial(); });
$("#t-start").addEventListener("click", (e) => {
  e.currentTarget.blur();
  sfx.unlock();
  playStory("intro", lang, () => startGame(0, MODES[modeIdx], store.get("sugarCastleHidePractice") !== "1"));
});
$("#hide-practice").addEventListener("change", e => store.set("sugarCastleHidePractice", e.target.checked ? "1" : "0"));
$("#t-continue").addEventListener("click", (e) => { e.currentTarget.blur(); startGame(Math.min(LAST, progress.maxFloor), MODES[modeIdx]); });
$("#t-mode").addEventListener("click", (e) => { e.currentTarget.blur(); sfx.click(); showModes(); });
$("#t-floors").addEventListener("click", (e) => { e.currentTarget.blur(); sfx.click(); showFloorSelect(); });
$("#t-board").addEventListener("click", (e) => { e.currentTarget.blur(); sfx.click(); showBoard(); });
$("#t-lang").addEventListener("click", (e) => { e.currentTarget.blur(); sfx.click(); toggleLang(); });

let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  if (G.screen !== "play") return;
  if (e.pointerType !== "mouse" && !walk && stickId === null) {
    walk = { id: e.pointerId, x0: e.clientX, x: e.clientX, y0: e.clientY, y: e.clientY, at: performance.now() };
    walkTail = null;
  } else if (!drag) drag = { id: e.pointerId, x: e.clientX, yaw: G.camYaw };
});
canvas.addEventListener("pointermove", (e) => {
  if (walk && walk.id === e.pointerId) {
    walk.x = e.clientX; walk.y = e.clientY;
    // 누르자마자 빠르게 밀면 걷기가 아니라 시점 회전입니다.
    if (performance.now() - walk.at < WALK_HOLD && Math.hypot(walk.x - walk.x0, walk.y - walk.y0) > WALK_SLOP) {
      if (!drag) drag = { id: walk.id, x: walk.x0, yaw: G.camYaw };
      walk = null;
    }
  }
  if (drag && drag.id === e.pointerId) G.camYaw = drag.yaw - (e.clientX - drag.x) * 0.006;
});
const dragEnd = (e) => {
  if (drag && drag.id === e.pointerId) drag = null;
  if (walk && walk.id === e.pointerId) {
    // 톡 눌렀다 떼도 그쪽으로 한 걸음은 갑니다.
    if (e.type === "pointerup" && performance.now() - walk.at < WALK_TAP) walkTail = { x: walk.x, y: walk.y, until: performance.now() + WALK_TAP };
    walk = null;
  }
};
canvas.addEventListener("pointerup", dragEnd);
canvas.addEventListener("pointercancel", dragEnd);
canvas.addEventListener("lostpointercapture", dragEnd);
addEventListener("contextmenu", (e) => e.preventDefault());

// ------------------------------------------------------------------ 터치 조작 (폰)
const touchInput = { x: 0, z: 0, active: false };
const stickEl = $("#stick");
const knobEl = $("#stick-knob");
const coarsePointer = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
let stickId = null, capturedStick = false;

// 화면을 누르고 있으면 캐릭터에서 손가락 쪽으로 걷습니다. (조이스틱을 쓰는 동안은 조이스틱이 우선)
const WALK_HOLD = 110, WALK_TAP = 220, WALK_SLOP = 14, WALK_DEAD = 22; // ms, ms, px, px
const CAM_PITCH = 0.56;
let walk = null, walkTail = null, walking = false;
let playerScreen = null; // 캐릭터의 화면 위치. 그릴 때마다 갱신합니다.
function resetWalk() {
  walk = null; walkTail = null;
  if (walking) { walking = false; touchInput.active = false; touchInput.x = 0; touchInput.z = 0; }
}
function updateWalk() {
  const now = performance.now();
  if (walkTail && now > walkTail.until) walkTail = null;
  const p = walk ? (now - walk.at >= WALK_HOLD ? walk : null) : walkTail;
  if (stickId !== null) { walking = false; return; }
  let x = 0, z = 0;
  if (p && playerScreen) {
    x = p.x - playerScreen[0];
    z = p.y - playerScreen[1];
    if (Math.hypot(x, z) < WALK_DEAD) x = z = 0;
    z /= Math.sin(CAM_PITCH); // 비스듬히 내려다보는 만큼 세로가 눌려 보입니다.
  }
  const len = Math.hypot(x, z);
  if (!len && !walking) return;
  walking = len > 0;
  touchInput.active = walking;
  touchInput.x = walking ? x / len : 0;
  touchInput.z = walking ? z / len : 0;
}

function resetStick() {
  stickId = null; capturedStick = false; touchInput.strength = null;
  touchInput.active = false;
  touchInput.x = 0;
  touchInput.z = 0;
  knobEl.style.transform = "translate(0px, 0px)";
}
function stickUpdate(e) {
  const r = stickEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  const max = Math.max(1, r.width / 2 - 12);
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
  knobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  const nx = dx / max, ny = dy / max;
  const mag = Math.hypot(nx, ny);
  if (len < (touchInput.active ? 4 : 6)) { touchInput.active = false; touchInput.x = 0; touchInput.z = 0; return; }
  touchInput.active = true;
  // Keep the unit direction for stairs and dash, and the radial travel for walking.
  const travel = Math.max(0, (Math.min(len,max)-4)/(max-4));
  touchInput.strength = travel * (.8 + .2 * travel);
  touchInput.x = nx / mag;
  touchInput.z = ny / mag;
}
stickEl.addEventListener("pointerdown", (e) => {
  e.preventDefault(); e.stopPropagation();
  if (stickId !== null || G.screen !== "play") return;
  resetWalk();
  stickId = e.pointerId;
  try { stickEl.setPointerCapture(e.pointerId); capturedStick = stickEl.hasPointerCapture(e.pointerId); } catch (err) {}
  stickUpdate(e);
});
window.addEventListener("pointermove", (e) => {
  if (stickId !== e.pointerId) return;
  if (capturedStick && !stickEl.hasPointerCapture(e.pointerId)) { resetStick(); return; }
  e.preventDefault();
  stickUpdate(e);
});
const stickEnd = (e) => { if (stickId === e.pointerId) resetStick(); };
window.addEventListener("pointerup", stickEnd, true);
window.addEventListener("pointercancel", stickEnd, true);
stickEl.addEventListener("lostpointercapture", stickEnd);

$("#btn-jump-touch").addEventListener("pointerdown", (e) => {
  e.preventDefault(); e.stopPropagation();
  if (G.playing) G.jumpBuf = 0.16;
});
$("#btn-dash-touch").addEventListener("pointerdown", (e) => {
  e.preventDefault(); e.stopPropagation();
  if (G.playing) tryDash();
});

function setTouchMode(on, persist = false) {
  document.body.classList.toggle("touch", !!on);
  if (persist) store.set("sugarCastleTouch", on ? "1" : "0");
  if (!on) resetStick();
  renderTutorial();
}
const touchPref = store.get("sugarCastleTouch");
document.body.classList.toggle("touch", touchPref === null ? coarsePointer : touchPref === "1");

function freezeNearby(cx, cz, radius, bonus = 0.55) {
  for (const p of world.floors[G.floor].platforms) {
    if (p.safe || p.visible < 0.5 || p.gone > 0) continue;
    const mx = (p.x0 + p.x1) * 0.5, mz = (p.z0 + p.z1) * 0.5;
    if (Math.hypot(mx - cx, mz - cz) < radius) {
      p.melt = Math.max(0, p.melt - bonus);
      p.frozenTimer = Math.max(p.frozenTimer, 4.5);
    }
  }
  G.waves.push({ x: cx, y: G.py, z: cz, rad: 0.3, alpha: 0.95 });
}

function tryDash() {
  if (G.stairRide) return;
  if (G.dashCD > 0) { sfx.dashDeny(); return; }
  G.dashCD = 0.85;
  G.dashT = 0.16;
  firstMove("dash");
  // 대시는 위로 튀지 않습니다. (예전에는 점프처럼 떠올라 발판 밖으로 떨어졌습니다)
  sfx.dash();
  freezeNearby(G.px, G.pz, 2.8, 0.45);
  tutorialEvent("dash");
}

// 첫 조작. 읽고 있는 동안 시간과 날씨가 먼저 흐르지 않게 하고, 어디까지 해 봤는지 남깁니다.
function firstMove(kind) {
  if (G.moved) return;
  G.moved = true;
  if (G.totalTime === 0) metrics.log("first_input", { level: G.floor + 1, kind });
}

function returnToSafe() {
  stairOn=false; G.dashT=G.jumpBuf=G.coyote=0; G.grounded=false;
  G.px = G.lastSafe[0]; G.py = G.lastSafe[1] + 0.6; G.pz = G.lastSafe[2];
  G.vx = G.vy = G.vz = 0;
}

function damagePlayer(reason) {
  if (G.wonAll || (G.hurtInv > 0 && reason !== S.fell)) return;
  metrics.log("damage",{level:G.floor+1,why:reason===S.zapped?"lightning":"fall"});
  G.hearts--;
  G.floorClean = false;
  G.hurtInv = 1.4;
  // 치명타면 피격음 대신 게임오버 음악만 냅니다. (두 소리가 겹치지 않게)
  if (G.hearts > 0) {
    sfx.hurt();
    showToast(reason);
    returnToSafe();
  } else {
    G.hearts = 0;
    metrics.end("lose", { why: reason === S.zapped ? "lightning" : "fall", lit: world.floors[G.floor].seals.filter((s) => s.lit).length });
    sfx.gameOver();
    setScreen("over");
    const n = Math.min(LAST, runMax);
    const seals = world.floors[G.floor].seals;
    const lit = seals.filter((s) => s.lit).length;
    const near = reason + "\n" + tx("overNear", { n: G.floor + 1, lit, total: seals.length, left: LAST - G.floor });
    const mode = curMode;
    const offer = mode.lifeUp && adViews < 2 && rewardAvailable();
    if (offer) metrics.log("reward_ad",{level:G.floor+1,result:"offer"});
    const retry = { label: tx("retryFrom", { n: n + 1 }), gold: true, onClick: () => startGame(n, mode) };
    const revive = async () => {
      adViews++;
      metrics.log("reward_ad",{level:G.floor+1,result:"select"});
      showCard("TEST",lang==="ko"?"광고 준비 중…":"Loading…","",[retry]);
      const earned = await requestReward();
      if (G.screen !== "over" || G.hearts !== 0 || retryId !== deathId) return;
      metrics.log("reward_ad",{level:G.floor+1,result:earned?"complete":"closed"});
      if (!earned) {
        showCard(S.overKicker,S.overTitle,lang==="ko"?"시청이 완료되지 않았어요. 무료로 다시 도전하세요.":"Ad unavailable or skipped. Retry for free.",[retry,{label:S.toTitle,onClick:showTitle}]);
        return;
      }
      hideCard(); G.hearts=1; G.hurtInv=2; G.lightnings=[];
      returnToSafe(); setScreen("play"); updateHud();
      metrics.start(G.floor+1,{mode:mode.id,revive:true});
    };
    const retryId = ++deathId;
    showCard(S.overKicker, S.overTitle, `${near}\n\n${mode.lifeUp ? S.overBody : S.overBodyNoLife}`, [
      retry,
      ...(offer ? [{label:lang==="ko"?"테스트 광고 보고 ♥ 1로 이어하기":"Watch test ad · Continue with 1 ♥",onClick:revive}] : []),
      { label: S.fromFirst, onClick: () => startGame(0, mode.id === "secret" ? MODES[modeIdx] : mode) },
      { label: S.toTitle, onClick: showTitle },
    ], { focus: true });
  }
  updateHud();
}

// 낙사. 1층 안내 중에는 목숨 없이 안전한 자리로 돌아옵니다.
function fallOff() {
  if (tutorial && G.floor === 0) {
    sfx.hurt();
    showToast(S.safeFall);
    returnToSafe();
    return;
  }
  damagePlayer(S.fell);
}

// 계단 하강은 플레이어가 직접 합니다. "계단 내려가기" 버튼은
// 계단 입구에 서 있을 때만 보이고, 그때도 플레이어가 눌러야만 내려갑니다.
function easeSmooth(t) { return t * t * (3 - 2 * t); }

function nearStairTop() {
  const f = world.floors[G.floor];
  if (!f || !f.stairPath) return false;
  const p0 = f.stairPath.pts[0];
  return Math.hypot(G.px - p0[0], G.pz - p0[2]) < 3.4 && Math.abs(G.py - p0[1]) < 2.4;
}

function startStairRide() {
  if (G.stairRide) return;
  const f = world.floors[G.floor];
  if (!f.stairPath || !G.stairsOpen[G.floor]) return;
  if (!nearStairTop()) { showToast(S.stairsFar); return; }
  G.stairRide = { t: 0, dur: 3.0, path: f.stairPath, stepT: 0 };
  $("#btn-stairs").style.display = "none";
  const p0 = f.stairPath.pts[0];
  G.px = p0[0]; G.py = p0[1]; G.pz = p0[2];
  G.camTarget = [p0[0], p0[1] + G.camLift, p0[2]];
  G.vx = G.vy = G.vz = 0;
  G.grounded = true;
  sfx.stairStart();
  showToast(S.stairsRide);
}

function updateStairRide(dt) {
  const r = G.stairRide;
  if (!r) return;
  r.t = Math.min(1, r.t + dt / r.dur);
  // 계단을 타고 내려가는 동안 발소리를 냅니다. (거의 다 내려왔을 때는 도착음과 겹치지 않게 멈춤)
  if (r.t < 0.9 && r.t - r.stepT > 0.12) { r.stepT = r.t; sfx.step(); }
  const pts = r.path.pts;
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]);
    seg.push(d); total += d;
  }
  let d = easeSmooth(r.t) * total;
  let i = 0;
  while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; }
  const u = seg[i] > 0 ? Math.min(1, d / seg[i]) : 1;
  const a = pts[i], b = pts[i + 1];
  const k = easeSmooth(u);
  const nx = a[0] + (b[0] - a[0]) * k;
  const ny = a[1] + (b[1] - a[1]) * k;
  const nz = a[2] + (b[2] - a[2]) * k;
  const ty = Math.atan2(b[0] - a[0], b[2] - a[2]);
  G.yaw += Math.atan2(Math.sin(ty - G.yaw), Math.cos(ty - G.yaw)) * Math.min(1, dt * 9);
  G.px = nx; G.py = ny; G.pz = nz;
  G.vx = G.vy = G.vz = 0;
  G.grounded = true;
  if (r.t >= 1) {
    G.stairRide = null;
    G.px = pts[3][0]; G.py = pts[3][1]; G.pz = pts[3][2];
    descendFloor();
  }
}

// 황금 계단을 걷는 처리입니다.
// 1) 지금 밟고 있는 칸 위에 정확히 섭니다. (한 칸씩 딛고 내려감)
// 2) 옆으로 벗어나도 바닥으로 떨어지지 않고 가장 가까운 칸으로 돌아옵니다.
// 3) 맨 아래 칸을 밟으면 다음 층으로 내려갑니다.
let stairOn = false; // 지금 계단 경로 위에 있는지
let stairS = 0;      // 계단 경로를 따라 내려온 거리
let stairStepS = 0;  // 마지막 발소리를 낸 위치
let meltWarnCD = 0;  // 발판 균열 경고음 간격

// 계단 경로(XZ)에서 가장 가까운 지점과 그 높이를 구합니다.
function stairClosest(f) {
  const pts = f.stairPath.pts;
  let best = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const abx = b[0] - a[0], abz = b[2] - a[2];
    const l2 = abx * abx + abz * abz;
    let t = l2 > 1e-6 ? ((G.px - a[0]) * abx + (G.pz - a[2]) * abz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = a[0] + abx * t, cz = a[2] + abz * t;
    const d = Math.hypot(G.px - cx, G.pz - cz);
    if (!best || d < best.d) {
      best = { d, cx, cz, y: a[1] + (b[1] - a[1]) * t, i, t };
    }
  }
  return best;
}

// 계단 경로를 거리로 나눠 두고, 거리 s 지점의 좌표를 돌려줍니다.
function stairSegs(f) {
  const sp = f.stairPath;
  if (!sp.segs) {
    sp.segs = [];
    let total = 0;
    for (let i = 0; i < sp.pts.length - 1; i++) {
      const a = sp.pts[i], b = sp.pts[i + 1];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-6;
      sp.segs.push({ a, b, l, at: total });
      total += l;
    }
    sp.total = total;
  }
  return sp;
}
function stairAt(sp, s) {
  let g = sp.segs[sp.segs.length - 1];
  for (let i = 0; i < sp.segs.length; i++) {
    if (s <= sp.segs[i].at + sp.segs[i].l) { g = sp.segs[i]; break; }
  }
  const t = Math.max(0, Math.min(1, (s - g.at) / g.l));
  return {
    x: g.a[0] + (g.b[0] - g.a[0]) * t,
    y: g.a[1] + (g.b[1] - g.a[1]) * t,
    z: g.a[2] + (g.b[2] - g.a[2]) * t,
    tx: g.b[0] - g.a[0],
    tz: g.b[2] - g.a[2],
  };
}

// 황금 계단은 경로를 따라 걷는 길로 처리합니다.
// 1) 입구에서만 계단에 올라섭니다. (다른 높이에서 난입하지 않습니다)
// 2) 계단 위에서는 방향키를 누르면 경로를 따라 자동으로 내려갑니다.
//    그래서 U자 회전에서 방향을 다시 맞출 필요가 없습니다.
// 3) 계단 밖으로 떨어지지 않고, 맨 아래에 닿으면 다음 층으로 내려갑니다.
const STAIR_HALF_W = 1.05;
const STAIR_WALK = 4.4;
function walkOnStairs(dt, wx, wz) {
  const f = world.floors[G.floor];
  if (!G.stairsOpen[G.floor] || !f || !f.stairPath) { stairOn = false; return false; }
  if (G.vy > 0.8) return false; // 점프해서 올라오는 중에는 그대로 둡니다.
  const sp = stairSegs(f);
  if (!stairOn) {
    const pr = stairClosest(f);
    if (pr.i !== 0 || pr.t < 0.015 || pr.t > 0.3 || pr.d > STAIR_HALF_W) return false;
    // 입구 참은 첫 칸 높이(덱보다 0.28 낮음)에 있고, 계단 경로의 시작점은 덱 높이입니다.
    // 두 높이 모두에서 계단에 오를 수 있어야 하므로 1.15 여유를 둡니다.
    // (0.12로 좁히면 참에 내려선 플레이어가 계단에 오르지 못합니다)
    if (Math.abs(G.py - pr.y) > 1.15) return false;
    stairOn = true;
    stairS = sp.segs[0].at + pr.t * sp.segs[0].l;
    stairStepS = stairS;
  }
  // 계단에서는 이동 키를 누르면 경로를 따라 내려갑니다.
  // S만 누르면 경로를 따라 위로 돌아가고, 맨 위에서 덱으로 내려섭니다.
  // 어느 지점에서든 길을 벗어나지 않으므로 떨어지지 않습니다.
  const backKey = keys.has("s") || keys.has("arrowdown") || (touchInput.active && touchInput.z > 0.45);
  const fwdKey = keys.has("w") || keys.has("a") || keys.has("d") || keys.has("arrowup") || keys.has("arrowleft") || keys.has("arrowright") || (touchInput.active && touchInput.z < -0.45);
  // 화면 방향으로 계단이 아래쪽에 보일 때는 S 도 "앞"입니다. 길을 거스르는 방향일 때만 되돌아갑니다.
  const here = stairAt(sp, stairS);
  const against = wx * here.tx + wz * here.tz < -0.3 * Math.hypot(here.tx, here.tz);
  const onlyBack = backKey && !fwdKey && against;
  if (onlyBack) {
    stairS = Math.max(0, stairS - STAIR_WALK * dt);
    if (stairS <= 0.01) {
      stairOn = false;
      const p0 = f.stairPath.pts[0];
      G.px = p0[0] - 0.45;
      G.py = p0[1] + 0.02;
      G.pz = p0[2];
      G.vx = G.vz = G.vy = 0;
      G.grounded = true;
      return false;
    }
  } else if (wx !== 0 || wz !== 0) {
    stairS = Math.min(sp.total, stairS + STAIR_WALK * dt);
  }
  const pt = stairAt(sp, stairS);
  const stairDone = stairS >= sp.total - 0.06;
  if (!stairDone && Math.abs(stairS - stairStepS) > 0.55) { stairStepS = stairS; sfx.step(); }
  const k = Math.min(1, dt * 14);
  G.px += (pt.x - G.px) * k;
  G.pz += (pt.z - G.pz) * k;
  G.py = pt.y;
  G.vx = G.vz = G.vy = 0;
  G.grounded = true;
  const ty = Math.atan2(pt.tx, pt.tz);
  G.yaw += Math.atan2(Math.sin(ty - G.yaw), Math.cos(ty - G.yaw)) * Math.min(1, dt * 8);
  if (stairDone) return true; // 맨 아래 -> 다음 층
  return false;
}

// 계단 아래에 닿으면 다음 층의 가장 가까운 발판 위에 안전하게 섭니다.
function descendFloor() {
  const floorEnd = finishFloor();
  G.floor += 1;
  runMax = Math.max(runMax, G.floor);
  if (G.floor > progress.maxFloor) { progress.maxFloor = Math.min(LAST, G.floor); saveProgress(); }
  stairOn = false;
  G.sealGrace = 0.6; // 도착 직후에는 봉인이 저절로 켜지지 않습니다.
  G.stairRide = null;
  // 목숨은 1층~30층을 합쳐 5개입니다. 층을 내려가도 회복하지 않습니다.
  G.hurtInv = 0;
  G.dashCD = 0;
  G.dashT = 0;
  G.moved = true;
  let best = null, bd = 1e9;
  for (const p of world.platforms) {
    if (p.floor !== G.floor || p.isStair || p.visible < 0.6 || p.melt >= 0.9) continue;
    const dx = Math.max(0, p.x0 - G.px, G.px - p.x1);
    const dz = Math.max(0, p.z0 - G.pz, G.pz - p.z1);
    const d = Math.hypot(dx, dz);
    if (d < bd) { bd = d; best = p; }
  }
  if (best) {
    const mx = Math.min(0.3, (best.x1 - best.x0) * 0.3);
    const mz = Math.min(0.3, (best.z1 - best.z0) * 0.3);
    G.px = Math.max(best.x0 + mx, Math.min(best.x1 - mx, G.px));
    G.pz = Math.max(best.z0 + mz, Math.min(best.z1 - mz, G.pz));
    G.py = best.y; G.vy = 0; G.grounded = true;
    G.lastSafe = [G.px, G.py, G.pz];
  }
  camConfigForFloor(G.floor);
  G.lightnings = [];
  // 새 층은 그 층의 시작 날씨로 리셋합니다. (이전 층 날씨가 남지 않도록)
  G.weatherIdx = STAGE_INFO[G.floor].startWeather ?? 1;
  G.weatherTimer = WEATHERS[G.weatherIdx].dur;
  G.bossTimer = 2.4;
  G.enterT = 0;
  sfx.descend();
  const learned = !!tutorial;
  tutorialEvent("stairs");
  startFloorRun();
  showToast(`${floorEnd.text}\n${learned ? S.tutDone : (memory(G.floor,lang) || S.floors[G.floor].story)}`, floorEnd.stars);
  updateHud();
}

// ------------------------------------------------------------------ 게임 업데이트
function updateGame(dt) {
  if (!G.playing) return;
  if (G.moved) { G.totalTime += dt; G.floorTime += dt; }
  G.land = Math.max(0, G.land - dt);
  G.flash = Math.max(0, G.flash - dt * 2.5);
  G.dashCD = Math.max(0, G.dashCD - dt);
  G.dashT = Math.max(0, G.dashT - dt);
  G.hurtInv = Math.max(0, G.hurtInv - dt);
  G.jumpBuf = Math.max(0, G.jumpBuf - dt);
  const fromX = G.px, fromZ = G.pz, fromY = G.py;
  G.sealGrace = Math.max(0, G.sealGrace - dt);
  meltWarnCD = Math.max(0, meltWarnCD - dt);

  updateWalk();
  if (keys.has("q")) G.camYaw -= dt * 1.6;
  if (keys.has("e")) G.camYaw += dt * 1.6;

  // 열린 황금 계단이 짠! 하고 한 번에 나타나는 애니메이션
  for (let f = 0; f < world.floors.length; f++) {
    if (!G.stairsOpen[f]) continue;
    G.stairAnim[f] = Math.min(1, G.stairAnim[f] + dt * 2.8);
    for (const p of world.floors[f].platforms) {
      if (p.isStair) p.visible = G.stairAnim[f];
    }
  }

  // 계단을 타는 동안에는 입력·충돌·낙사를 잠시 멈추고 부드러운 하강만 합니다.
  if (G.stairRide) { updateStairRide(dt); return; }

  const ground = stairOn ? "plain" : surface(G,world.floors[G.floor],STAGE_INFO[G.floor],dt);
  let ix = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  let iz = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  // 터치 조이스틱이 움직이면 키 입력보다 우선합니다.
  if (touchInput.active) { ix = touchInput.x; iz = touchInput.z; }
  const il = Math.hypot(ix, iz);
  const fX = -Math.sin(G.camYaw), fZ = -Math.cos(G.camYaw);
  const rX = Math.cos(G.camYaw), rZ = -Math.sin(G.camYaw);

  // 계단 위에서는 천천히 걸어야 한 칸씩 안전하게 내려갈 수 있습니다.
  const speed = G.dashT > 0 ? 9.2 : 4.45;
  // 지상에서는 4.45, 공중에서는 4.2로 제한해 점프 거리를 짧고 정확하게 만듭니다.
  const analog = touchInput.active && touchInput.strength != null && !stairOn;
  const stride = analog ? touchInput.strength : 1;
  const moveSp = G.grounded ? (analog ? speeds[speedIndex] * stride : speed) : 4.2 * stride;
  let tvx = 0, tvz = 0, wx = 0, wz = 0;
  if (il > 0) {
    firstMove("move");
    ix /= il; iz /= il;
    wx = rX * ix - fX * iz; wz = rZ * ix - fZ * iz;
    tvx = wx * moveSp; tvz = wz * moveSp;
    const ty = Math.atan2(wx, wz);
    G.yaw += Math.atan2(Math.sin(ty - G.yaw), Math.cos(ty - G.yaw)) * Math.min(1, dt * 16);
  }
  if (G.dashT > 0) {
    // 대시는 지금 누른 방향으로 나갑니다. (방향이 어긋나 옆으로 튀지 않도록)
    if (il > 0) { G.vx = wx * speed; G.vz = wz * speed; }
    else { G.vx = G.vz = 0; } // 방향을 누르지 않았으면 제자리에서 발판만 굳힙니다. (발판 밖으로 튀어 나가지 않게)
  } else {
    const dvx = tvx - G.vx, dvz = tvz - G.vz;
    const dv = Math.hypot(dvx, dvz);
    const maxDv = (G.grounded ? (ground === "ice" ? 14 : il > 0 ? 30 : 34) : 18) * dt;
    if (dv > maxDv && dv > 0.0001) {
      G.vx += (dvx / dv) * maxDv;
      G.vz += (dvz / dv) * maxDv;
    } else {
      G.vx = tvx; G.vz = tvz;
    }
  }

  if (G.grounded) G.coyote = 0.15; else G.coyote = Math.max(0, G.coyote - dt);
  if (G.jumpBuf > 0 && G.coyote > 0 && !stairOn) { // 계단 위에서는 점프하지 않습니다. (낙사 방지)
    // A deliberate full throw preserves takeoff reach even at the slow walk preset.
    if (analog && stride >= .9 && G.dashT <= 0 && Math.hypot(G.vx,G.vz) < 4.2 * stride) {
      G.vx = wx * 4.2 * stride; G.vz = wz * 4.2 * stride;
    }
    G.vy = ground === "jelly" ? 6.55 : 5.0; G.grounded = false; G.coyote = 0; G.jumpBuf = 0;
    firstMove("jump");
    sfx.jump();
    tutorialEvent("jump");
  }

  G.vy -= 19.5 * dt;
  const prevY = G.py;
  G.px += G.vx * dt;
  G.pz += G.vz * dt;
  G.py += G.vy * dt;

  // 플랫폼 충돌 검사: 지금 층의 발판만 밟을 수 있습니다.
  // (다른 층 발판은 통과하므로, 떨어지면 다음 층에 낙하 도착하지 않고 낙사합니다!)
  const wasGrounded = G.grounded;
  const fallVy = G.vy;
  G.grounded = false;
  let standingPlat = null;
  let ledge = 0;
  for (const p of world.platforms) {
    if (p.visible < 0.6 || p.melt >= 0.92) continue;
    if (p.floor !== G.floor) continue;
    if (G.px >= p.x0 - 0.34 && G.px <= p.x1 + 0.34 && G.pz >= p.z0 - 0.34 && G.pz <= p.z1 + 0.34) {
      if (G.vy <= 0 && prevY >= p.y - 0.60 && G.py <= p.y + 0.10) {
        G.py = p.y; G.vy = 0; G.grounded = true;
        standingPlat = p;
        if (p.safe && !p.isStair) G.lastSafe = [Math.min(p.x1 - 0.35, Math.max(p.x0 + 0.35, G.px)), p.y, Math.min(p.z1 - 0.35, Math.max(p.z0 + 0.35, G.pz))];
        break;
      }
      // 턱 잡기: 발판 옆면에 살짝 못 미쳤으면 케이크 속으로 빠지지 않고 폴짝 올라섭니다.
      const up = p.y - prevY;
      if (G.vy <= 0 && !p.isStair && up > 0.6 && up <= 1.05) ledge = up;
    }
  }
  if (ledge && !G.grounded) G.vy = Math.sqrt(2 * 19.5 * (ledge + 0.15));


  // 계단은 플레이어가 직접 걷습니다. 칸을 딛게 하고, 벗어나도 떨어지지 않게 잡아 줍니다.
  if (walkOnStairs(dt, wx, wz)) {
    descendFloor();
    return;
  }
  // 착지 소리 (떨어지던 속도에 따라 크기가 달라집니다)
  if (!wasGrounded && G.grounded && fallVy < -3.2 && !stairOn) {
    sfx.land(Math.min(1, -fallVy / 9));
    G.land = 0.14;
    G.waves.push({ x: G.px, y: G.py, z: G.pz, rad: 0.2, alpha: 0.42 });
  }

  // 2단계 피아노 건반 밟기!
  if (standingPlat && standingPlat.id !== G.lastPlatformId) {
    G.lastPlatformId = standingPlat.id;
    if (standingPlat.pianoFreq > 0) {
      sfx.piano(standingPlat.pianoFreq);
      freezeNearby(G.px, G.pz, 2.5, 0.40);
    }
  }

  // 계단/발판에서 떨어져 바닥 아래로 내려가면 낙사! (다음 층 발판은 잡아주지 않음)
  const floorBase = -G.floor * FLOOR_H;
  if (il > 0) tutorialEvent("walk", Math.min(0.5, Math.hypot(G.px - fromX, G.pz - fromZ)));
  // 안내 중에는 오래 떨어지지 않고 바로 돌아옵니다. (계단은 아래층까지 이어지므로 제외)
  // 계단이 닫혀 있으면 아래에 디딜 곳이 없으니 역시 바로 처리합니다.
  if (!stairOn && G.py < floorBase - (G.stairsOpen[G.floor] ? 9.6 : 3.5)) { fallOff(); return; }
  if (G.screen !== "play") return;

  // 실시간 날씨 순환 (밤비 -> 함박눈 -> 폭풍우)
  const waits = !G.moved || (tutorial && meltWaits(currentStep(tutorial)));
  if (!waits && !tutorial) G.weatherTimer -= dt; // 안내 중에는 폭풍우가 오지 않습니다.
  if (G.weatherTimer <= 0) {
    G.weatherIdx = (G.weatherIdx + 1) % WEATHERS.length;
    const w = WEATHERS[G.weatherIdx];
    G.weatherTimer = w.dur;
    if (w.id === 2) G.flash = 0.9;
    sfx.weather(w.id);
    if (!tutorial && !STAGE_INFO[G.floor].isBurrow) showToast(S.weather[w.id].toast);
  }

  // 현재 층의 발판만 날씨(눈=0.25x, 비=1x, 폭풍=2.6x)에 따라 용해! (규칙은 melt.js)
  const meltSpd = waits ? 0 : STAGE_INFO[G.floor].meltSpeed * WEATHERS[G.weatherIdx].meltMul * (curMode.melt || 1);
  for (const p of world.floors[G.floor].platforms) {
    if (p.isStair) continue;
    p.visible = Math.min(1, p.visible + dt * 3);
    if (p.safe) continue;
    const ev = stepMelt(p, dt, meltSpd * p.meltRate * (p.kind === "bridge" ? 3 : 1), standingPlat === p);
    if (ev === "back") p.visible = 0.1;
    else if (ev === "fall") {
      sfx.crack();
      G.waves.push({ x: (p.x0 + p.x1) / 2, y: p.y, z: (p.z0 + p.z1) / 2, rad: 0.4, alpha: 0.8 });
    }
  }
  // 서 있는 발판에 금이 가면 경고음을 냅니다. 처음 한 번은 글로도 알려 줍니다.
  if (standingPlat && standingPlat.crack > 0) {
    if (meltWarnCD <= 0) { meltWarnCD = 0.7; sfx.crack(); }
    if (!G.crackHint) { G.crackHint = true; showToast(S.crackHint); }
  }

  // 우산 봉인 점화 체크 (지금 층의 봉인만!)
  for (const s of world.floors[G.floor].seals) {
    if (s.lit) continue;
    if (tutorial && currentStep(tutorial) !== "umbrella") continue;
    if (G.sealGrace > 0) continue;
    if (Math.hypot(G.px - s.x, G.pz - s.z) < 0.98 && Math.abs(G.py - s.y) < 1.15) {
      s.lit = true;
      const plat = world.platforms.find((p) => p.id === s.blockId);
      if (plat) { resetMelt(plat); plat.safe = true; plat.visible = 1; plat.frozenTimer = 999; }
      freezeNearby(s.x, s.z, 2.6, 0.4);
      G.lastSafe = [s.x, s.y, s.z];

      const seals = world.floors[G.floor].seals;
      const litCnt = seals.filter((x) => x.lit).length;
      tutorialEvent("umbrella");
      if (litCnt === seals.length) {
        // 이 층의 봉인을 모두 켜면 황금 계단이 실제로 나타납니다!
        // (마지막 봉인에서는 점화음 대신 계단 등장음만 냅니다. 두 음이 겹치지 않게)
        G.stairsOpen[G.floor] = true;
        G.stairAnim[G.floor] = 1;
        for (const p of world.floors[G.floor].platforms) if (p.isStair) p.visible = 1;
        sfx.stairs();
        for (const p of world.floors[G.floor].platforms) {
          if (p.isStair) continue;
          resetMelt(p); p.safe = true; p.visible = 1; p.frozenTimer = 999;
        }
        showToast(S.stairsOpened);
      } else {
        sfx.seal();
        showToast(tx("sealLit", { lit: litCnt, total: seals.length }));
      }
    }
  }

  // 🥕 당근 먹기: 당근 3개마다 목숨 +1 (모든 층 공통)
  for (const c of world.carrots) {
    if (!collect(c,G,fromX,fromY,fromZ)) continue;
    tutorialEvent("carrot");
    progress.harvest++;
    saveProgress();
    metrics.log("carrot",{level:G.floor+1,number:G.carrots});
    G.waves.push({ x: c.x, y: c.y - 0.12, z: c.z, rad: 0.15, alpha: 0.9 });
    sfx.carrot();
    if (G.carrots % 3 === 0) {
      if (!curMode.lifeUp) {
        showToast(S.carrotLifeless);
      } else if (G.hearts < maxHearts()) {
        G.hearts++;
        sfx.lifeUp();
        showToast(S.carrotLife);
      } else {
        showToast(S.carrotHearts);
      }
    }
    updateHud();
  }

  // 보스 층: 먹구름 번개의 보라색 장판을 피하세요!
  if (STAGE_INFO[G.floor].isBoss) {
    G.bossTimer -= dt;
    if (G.bossTimer <= 0) {
      G.bossTimer = 2.35;
      G.lightnings.push({ x: G.px, y: Math.max(floorBase + 0.7, G.py), z: G.pz, rad: 1.35, timer: 0, dur: 1.25, struck: false });
      sfx.warn();
    }
    for (const l of G.lightnings) {
      l.timer += dt;
      if (!l.struck && l.timer >= l.dur) {
        l.struck = true; G.flash = 1.0; sfx.thunder();
        // 계단 위에서는 피할 수 없으므로 번개 피해를 받지 않습니다.
        if (Math.hypot(G.px - l.x, G.pz - l.z) < l.rad && G.dashT <= 0 && !stairOn) damagePlayer(S.zapped);
        for (const p of world.floors[G.floor].platforms) {
          if (p.safe || p.isStair || p.gone > 0) continue;
          const mx = (p.x0 + p.x1) * 0.5, mz = (p.z0 + p.z1) * 0.5;
          if (Math.hypot(mx - l.x, mz - l.z) < 2.1) p.melt = Math.min(FRAGILE, p.melt + 0.40);
        }
      }
    }
    G.lightnings = G.lightnings.filter((l) => l.timer < l.dur + 0.35);
    if (G.screen !== "play") return;
  }

  // 마지막 층: 지상 로코코 토끼굴 문으로 들어가면 대단원!
  if (G.floor === LAST && world.floors[LAST].burrowGate && !G.wonAll) {
    const g = world.floors[LAST].burrowGate;
    const d = Math.hypot(G.px - g.x, G.pz - g.z);
    if (d < 3.2 && !G.gateToast) {
      G.gateToast = true;
      showToast(S.burrowNear);
    }
    if (d < 1.35 && G.grounded && Math.abs(G.py-g.y)<1.2) {
      if (!G.gateCharge) { G.gateCharge = true; sfx.gate(); }
      G.enterT += dt;
      if (G.enterT > 0.55) winGame();
    } else {
      G.gateCharge = false;
      G.enterT = Math.max(0, G.enterT - dt * 2);
    }
  }

  for (const w of G.waves) { w.rad += dt * 7.5; w.alpha -= dt * 1.8; }
  G.waves = G.waves.filter((w) => w.alpha > 0.02);
  updateHud();
}

// ------------------------------------------------------------------ 렌더 루프
let W = 0, H = 0, sw = 0, sh_ = 0, sceneTex, sceneDepth, sceneFbo;
// 원본은 2배로 크게 그려 줄입니다(superSample 2). 느린 기기에서만 1.5배, 1배로 낮춥니다.
let superSample = 2, slowSum = 0, slowN = 0, slowFrom = 0;
function watchSpeed(gap, now) {
  if (cpu || superSample <= 1) return;
  if (document.hidden || gap > 1) { slowSum = slowN = 0; slowFrom = now; return; }
  if (now - slowFrom < 3000 && !slowN) return; // 첫 3초는 준비 시간이라 재지 않습니다.
  slowSum += gap; slowN++;
  if (slowSum < 2) return;
  if (slowN / slowSum < 27) { superSample -= 0.5; W = 0; resize(); }
  slowSum = slowN = 0;
}
function resize() {
  const aspect = innerWidth / Math.max(innerHeight, 1);
  // 세로 화면은 더 넓게 비추므로(viewHalfH) 그만큼 촘촘히 그려 토끼와 우산이 뭉개지지 않게 합니다.
  const outH = Math.round(290 * Math.max(1, Math.min(1.75, 0.95 / aspect))), outW = Math.round(outH * aspect);
  if (outW === W && outH === H) return;
  if (cpu) { W = outW; H = outH; cpu.resize(W, H); return; }
  if (sceneFbo) { gl.deleteFramebuffer(sceneFbo); gl.deleteTexture(sceneTex); gl.deleteTexture(sceneDepth); }
  W = outW; H = outH;
  canvas.width = W; canvas.height = H;
  sw = Math.round(W * superSample); sh_ = Math.round(H * superSample);
  sceneTex = tex(sw, sh_, true, gl.LINEAR);
  sceneDepth = depthTex(sw, sh_);
  sceneFbo = fbo(sceneTex, sceneDepth);
}

applyStaticText();
showTitle();

const meltArr = new Float32Array(512);
const frozArr = new Float32Array(512);
const visArr = new Float32Array(512);
const lifts = new Float32Array(512);
// A contiguous window of at most five floors fits in 128 vertex uniforms.
const blockWindow = new Float32Array(128 * 4);
let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  watchSpeed((now - last) / 1000, now);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  const t = now * 0.001;
  resize();

  updateGame(dt);
  draw(dt, t);
}

// 바닥 링 목록 (그림자 + 우산 봉인 링 + 계단 입구 비콘 + 충격파 + 번개 장판). GPU·CPU 그리기가 같이 씁니다.
function floorRings(t) {
  const list = [];
  let over = false;
  const drawRing = (x, y, z, rad, c, mode, prog = 0) => list.push({ x, y, z, rad, c, mode, prog, over });
  let shadowY = -Infinity;
  for (const p of world.platforms) {
    if (p.visible >= 0.6 && p.melt < 0.92 && G.px >= p.x0 - 0.2 && G.px <= p.x1 + 0.2 && G.pz >= p.z0 - 0.2 && G.pz <= p.z1 + 0.2 && p.y <= G.py + 0.2) {
      shadowY = Math.max(shadowY, p.y);
    }
  }
  if (Number.isFinite(shadowY)) {
    const hDiff = Math.max(0, G.py - shadowY);
    drawRing(G.px, shadowY, G.pz, Math.max(0.18, 0.38 - hDiff * 0.08), [0.05, 0.03, 0.12, 0.65], 0);
  }
  for (const s of world.seals) {
    if (s.floor !== G.floor) continue;
    if (!s.lit) drawRing(s.x, s.y, s.z, 0.8 + Math.sin(t * 5) * 0.12, [1.2, 0.95, 0.45, 0.85], 1);
    else drawRing(s.x, s.y, s.z, 1.1, [1.0, 0.92, 0.65, 0.32], 1);
  }
  for (const c of world.carrots) {
    if (c.taken || c.floor !== G.floor) continue;
    drawRing(c.x, c.y - 0.5, c.z, 0.26 + Math.sin(t * 4 + c.x) * 0.04, [1.15, 0.78, 0.28, 0.38], 1);
  }
  const curFloor = world.floors[G.floor];
  for (const p of curFloor.platforms) {
    if (p.kind !== "press" || p.visible < .6 || p.gone>0) continue;
    const amount=pulse(G.floorTime,p.phase);
    const x=(p.x0+p.x1)/2,z=(p.z0+p.z1)/2;
    drawRing(x,p.y+.05,z,.78,[1,.39,.28,.64],1);
    drawRing(x,p.y+.12+(1-amount)*2,z,.78,[1,.47,.28,.8],0);
  }
  if (G.stairsOpen[G.floor] && curFloor.stairExit) {
    const g = curFloor.stairExit;
    drawRing(g.x, g.y, g.z, 0.95 + Math.sin(t * 6) * 0.15, [1.5, 1.18, 0.42, 0.92], 1);
  }
  if (G.floor === LAST && curFloor.burrowGate && !G.wonAll) {
    const g = curFloor.burrowGate;
    const near = Math.hypot(G.px - g.x, G.pz - g.z) < 3.0;
    drawRing(g.x, g.y, g.z, (near ? 1.3 : 1.0) + Math.sin(t * 4.5) * 0.12, [1.6, 1.2, 0.5, 0.85], 1);
  }
  for (const w of G.waves) drawRing(w.x, w.y, w.z, w.rad, [1.2, 0.95, 0.55, w.alpha], 1);
  over = true; // 번개 예고는 무엇에도 가려지면 안 됩니다.
  // 금이 간 발판: 가운데부터 어두운 원이 차오르고, 다 차면 무너집니다.
  for (const p of curFloor.platforms) {
    if (!(p.crack > 0)) continue;
    const r = Math.max(0.55, Math.min(p.x1 - p.x0, p.z1 - p.z0) * 0.55);
    drawRing((p.x0 + p.x1) / 2, p.y + 0.02, (p.z0 + p.z1) / 2, r, [0.05, 0.05, 0.11, 1], 2, p.crack);
  }
  for (const l of G.lightnings) {
    const pr = Math.min(1, l.timer / l.dur);
    drawRing(l.x, l.y, l.z, l.rad, l.struck ? [1.6, 1.8, 2.2, 0.95] : [0.22, 0.02, 0.42, 0.95], 2, pr);
  }
  return list;
}

const NARROW_HALF_W = 4.1;
const upper = new Array(STAGE_INFO.length).fill(1);
const lead = [0, 0]; // 카메라가 목표 쪽으로 앞서 보는 거리 (x, z)
function draw(dt, t) {
  const onTitle = G.screen === "title";
  const tint = onTitle ? 0 : [.045,.12,.20,.33,.01,.42][STAGE_INFO[G.floor].theme]+(G.floor%5)*.012;
  const light = tint + (1-tint)*G.sunrise;
  if (G.wonAll) G.sunrise = Math.min(1.0, G.sunrise + dt * 0.65);
  sfx.setMood(G.floor, G.weatherIdx, G.screen === "play" ? 1 : 0.6);

  // 부드러운 카메라 추적 (계단을 타고 내려갈 때 자연스럽게 따라 내려감!)
  const lerpK = Math.min(1, dt * 5.0);
  G.camHalfH += (G.camHalfHT - G.camHalfH) * Math.min(1, dt * 2.5);
  G.camDist += (G.camDistT - G.camDist) * Math.min(1, dt * 2.5);
  // 다음 목표 쪽을 조금 앞서 비춥니다.
  const aim = G.screen === "play" && !G.stairRide && !stairOn && !G.wonAll ? floorGoal() : null;
  const ax = aim ? aim.x - G.px : 0, az = aim ? aim.z - G.pz : 0;
  const al = Math.hypot(ax, az), ak = al > 0.01 ? Math.min(1.5, al * 0.35) / al : 0;
  lead[0] += (ax * ak - lead[0]) * Math.min(1, dt * 2);
  lead[1] += (az * ak - lead[1]) * Math.min(1, dt * 2);
  G.camTarget[0] += (G.px + lead[0] - G.camTarget[0]) * lerpK;
  G.camTarget[1] += (G.py + G.camLift - G.camTarget[1]) * lerpK;
  G.camTarget[2] += (G.pz + lead[1] - G.camTarget[2]) * lerpK;

  const aspect = W / H;
  // 제목 화면: 1·2층 성 전체를 천천히 둘러봅니다.
  if (onTitle) {
    G.camTarget = [0, -2.6, 0];
    G.camYaw = 0.58 + Math.sin(t * 0.13) * 0.45;
    G.camHalfH = Math.max(7.2, Math.min(12.5, 6.4 / aspect));
    G.camDist = 24;
  }
  const dist = G.camDist, pitch = CAM_PITCH;
  const eye = [
    G.camTarget[0] + Math.cos(pitch) * Math.sin(G.camYaw) * dist,
    G.camTarget[1] + Math.sin(pitch) * dist,
    G.camTarget[2] + Math.cos(pitch) * Math.cos(G.camYaw) * dist,
  ];
  const cam = M4.look(eye, G.camTarget, [0, 1, 0]);
  // 폰 세로 화면처럼 가로가 좁으면 시야를 넓혀, 다음 발판 두세 개가 한눈에 보이게 합니다.
  const halfH = onTitle ? G.camHalfH : Math.max(G.camHalfH, Math.min(9.6, NARROW_HALF_W / aspect));
  const proj = M4.ortho(-halfH * aspect, halfH * aspect, -halfH, halfH, 1.0, 46.0);
  const vp = M4.mul(proj, cam.m);
  playerScreen = project(vp, G.px, G.py, G.pz);

  // 지나온 위층은 사라지게 해서, 켜 둔 우산과 지금 층이 섞여 보이지 않게 합니다.
  for (let i = 0; i < upper.length; i++) {
    const show = i >= G.floor && i <= G.floor+3 ? 1 : 0;
    upper[i] = show ? 1 : Math.max(0, upper[i] - dt * 1.6);
  }
  meltArr.fill(0); frozArr.fill(0); visArr.fill(1);
  for (const p of world.platforms) {
    if (p.id < 512) {
      meltArr[p.id] = p.crack > 0 ? 0.86 + Math.sin(t * 55) * 0.09 : p.melt; // 금이 가면 부르르 떱니다.
      frozArr[p.id] = p.frozenTimer > 0 ? Math.min(1, p.frozenTimer * 0.5) : 0;
      visArr[p.id] = p.visible * upper[p.floor];
      if (p.kind==="key") lifts[p.id]=p.y-p.baseY;
    }
  }

  const hop = G.stairRide ? Math.abs(Math.sin(t * 17)) * 0.11 : (G.grounded && Math.hypot(G.vx, G.vz) > 0.3 ? Math.abs(Math.sin(t * 14)) * 0.12 : 0);
  const squash = G.stairRide ? 1.0 - hop * 0.5 : (G.grounded ? 1.0 - hop * 0.6 - G.land * 1.6 : 1.0 + Math.min(0.28, Math.abs(G.vy) * 0.035));
  const rings = floorRings(t);
  if (cpu) {
    const actors = [{ kind: 1, mint:progress.mint, x: G.px, y: G.py + hop, z: G.pz, yaw: G.yaw, squash, glow: G.dashT > 0 ? 1 : 0 }];
    for (const c of world.carrots) {
      if (c.taken || c.floor !== G.floor) continue;
      actors.push({ kind: 2, x: c.x, y: c.y + Math.sin(t * 2.2 + c.x * 2.6 + c.z) * 0.07, z: c.z, yaw: t * 1.3 + c.x + c.z, squash: 1, glow: 0 });
    }
    cpu.render({
      vp, cam, halfH, time: t, sunrise: light, flash: Math.max(0, G.flash), player: [G.px, G.py, G.pz], center: G.camTarget,
      melt: meltArr, frozen: frozArr, vis: visArr, lifts, actors, rings,
      rain: STAGE_INFO[G.floor].rainRate * (1 - G.sunrise), snow: G.weatherIdx === 0, storm: G.weatherIdx === 2 ? 1 : 0,
    });
    drawGuide(vp);
    return;
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
  gl.viewport(0, 0, sw, sh_);
  gl.clearColor(0.05 + light * 0.24, 0.05 + light * 0.14, 0.12 + light * 0.08, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);

  gl.useProgram(pSplat.p);
  gl.uniformMatrix4fv(pSplat.u.uVP, false, vp);
  gl.uniform3fv(pSplat.u.uCamR, cam.r);
  gl.uniform3fv(pSplat.u.uCamU, cam.u);
  gl.uniform3fv(pSplat.u.uCamPos, eye);
  gl.uniform3f(pSplat.u.uPlayerPos, G.px, G.py, G.pz);
  gl.uniform1f(pSplat.u.uTime, t);
  gl.uniform1f(pSplat.u.uSunrise, light);
  gl.uniform1f(pSplat.u.uFlash, G.flash);
  for (let i=Math.max(0,G.floor-1); i<Math.min(G.floor+4,world.floors.length); i++) {
    for (const {id} of world.floors[i].platforms) {
      const k=(id%128)*4;
      blockWindow[k]=meltArr[id];
      blockWindow[k+1]=frozArr[id];
      blockWindow[k+2]=visArr[id];
      blockWindow[k+3]=lifts[id];
    }
  }
  gl.uniform4fv(pSplat.u.uBlock,blockWindow);

  gl.uniform1i(pSplat.u.uIsActor, 0);
  gl.bindVertexArray(worldGPU.vao);
  // Draw only the current slice of the tower, keeping the preceding floor while it fades.
  const first = world.floors[Math.max(0,G.floor-1)].first ?? 0;
  const end = world.floors[G.floor+4]?.first ?? worldGPU.count;
  if (worldGPU.offset !== first) {
    worldGPU.bufs.forEach((buffer,i)=>{
      const size=i===3?4:3;
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.vertexAttribPointer(i+1,size,gl.FLOAT,false,0,first*size*4);
    });
    worldGPU.offset=first;
  }
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, end-first);

  gl.uniform1i(pSplat.u.uMint,progress.mint ? 1 : 0);
  gl.uniform1i(pSplat.u.uIsActor, 1);
  gl.uniform3f(pSplat.u.uActorPos, G.px, G.py + hop, G.pz);
  gl.uniform1f(pSplat.u.uActorYaw, G.yaw);
  gl.uniform1f(pSplat.u.uActorSquash, squash);
  gl.uniform1f(pSplat.u.uDashGlow, G.dashT > 0 ? 1.0 : 0.0);
  gl.bindVertexArray(bunnyGPU.vao);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, bunnyGPU.count);

  // 🥕 지금 층에 남아 있는 당근을 살랑살랑 돌며 그립니다.
  gl.uniform1i(pSplat.u.uIsActor, 2);
  gl.uniform1f(pSplat.u.uActorSquash, 1.0);
  gl.uniform1f(pSplat.u.uDashGlow, 0.0);
  gl.bindVertexArray(carrotGPU.vao);
  for (const c of world.carrots) {
    if (c.taken || c.floor !== G.floor) continue;
    const bob = Math.sin(t * 2.2 + c.x * 2.6 + c.z) * 0.07;
    gl.uniform3f(pSplat.u.uActorPos, c.x, c.y + bob, c.z);
    gl.uniform1f(pSplat.u.uActorYaw, t * 1.3 + c.x + c.z);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, carrotGPU.count);
  }

  // 바닥 링 패스 (그림자 + 우산 봉인 링 + 해금된 계단 입구 비콘 + 충격파 + 번개 장판)
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  gl.useProgram(pRing.p);
  gl.uniformMatrix4fv(pRing.u.uVP, false, vp);
  gl.bindVertexArray(ringVao);

  const drawRing = (x, y, z, rad, rgba, mode, progVal = 0) => {
    gl.uniform3f(pRing.u.uPos, x, y, z);
    gl.uniform1f(pRing.u.uRad, rad);
    gl.uniform4fv(pRing.u.uColor, rgba);
    gl.uniform1f(pRing.u.uMode, mode);
    gl.uniform1f(pRing.u.uProg, progVal);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  for (const g of rings) {
    if (g.over) gl.disable(gl.DEPTH_TEST);
    drawRing(g.x, g.y, g.z, g.rad, g.c, g.mode, g.prog);
  }
  gl.enable(gl.DEPTH_TEST);

  gl.useProgram(pRain.p);
  gl.uniformMatrix4fv(pRain.u.uVP, false, vp);
  gl.uniform3fv(pRain.u.uCamR, cam.r);
  gl.uniform3fv(pRain.u.uCamU, cam.u);
  gl.uniform3fv(pRain.u.uCenter, G.camTarget);
  gl.uniform1f(pRain.u.uTime, t);
  gl.uniform1f(pRain.u.uRainAmt, STAGE_INFO[G.floor].rainRate * (1.0 - G.sunrise));
  gl.uniform1f(pRain.u.uSnowAmt, G.weatherIdx === 0 ? 1.0 : 0.0);
  gl.uniform1f(pRain.u.uStormAmt, G.weatherIdx === 2 ? 1.0 : 0.0);
  gl.uniform1f(pRain.u.uSunrise, light);
  gl.bindVertexArray(rainVao);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, R_COUNT);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(null);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, H);
  gl.useProgram(pFinal.p);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneTex);
  gl.uniform1i(pFinal.u.uScene, 0);
  gl.uniform1f(pFinal.u.uTime, t);
  gl.uniform1f(pFinal.u.uSunrise, light);
  gl.uniform1f(pFinal.u.uFlash, G.flash);
  gl.uniform1f(pFinal.u.uAspect, aspect);
  gl.uniform3fv(pFinal.u.uPalStorm, new Float32Array(PAL_STORM.flat()));
  gl.uniform3fv(pFinal.u.uPalSun, new Float32Array(PAL_SUN.flat()));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  drawGuide(vp);
}

// ------------------------------------------------------------------ 다음 목표 방향 표시
const markEl = $("#guide-mark");
const arrowEl = $("#guide-arrow");
function project(vp, x, y, z) {
  return [
    ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) * 0.5 + 0.5) * innerWidth,
    (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) * 0.5) * innerHeight,
  ];
}
// 길 찾기는 한 장면에 한 번만 합니다. (카메라와 화살표가 같이 씁니다)
let goalAt = -1, goalNow = null;
function floorGoal() {
  if (tutorial && currentStep(tutorial)==="carrot") {
    const carrot = world.floors[0].carrots.find(c=>!c.taken);
    if (carrot) return {...carrot,kind:"carrot",path:[]};
  }
  if (goalAt !== last) { goalAt = last; goalNow = findGoal(world.floors[G.floor], { x: G.px, y: G.py, z: G.pz }, G.stairsOpen[G.floor]); }
  return goalNow;
}
function drawGuide(vp) {
  const goal = G.screen === "play" && !G.stairRide && !G.wonAll && !stairOn
    ? floorGoal()
    : null;
  if (!goal) { markEl.style.display = arrowEl.style.display = "none"; return; }
  const [tx0, ty0] = project(vp, goal.x, goal.y + 1.5, goal.z);
  const pad = 30, top = 150, bottom = document.body.classList.contains("touch") ? 170 : 40;
  const inside = tx0 > pad && tx0 < innerWidth - pad && ty0 > pad && ty0 < innerHeight - pad;
  const cx = innerWidth / 2, cy = innerHeight / 2;
  const x = Math.max(pad, Math.min(innerWidth - pad, tx0));
  const y = inside ? ty0 : Math.max(Math.min(top, cy - 40), Math.min(innerHeight - Math.min(bottom, cy - 40), ty0));
  markEl.style.display = "block";
  markEl.classList.toggle("on-target", inside);
  markEl.style.transform = `translate(${x}px, ${y}px)`;
  markEl.firstElementChild.style.rotate = inside ? "0deg" : `${Math.atan2(ty0 - cy, tx0 - cx)}rad`;
  // 토끼 발밑 화살표: 걸어갈 다음 발판 쪽
  const { x: wx, y: wy, z: wz } = waypoint(goal, { x: G.px, z: G.pz });
  const far = Math.hypot(wx - G.px, wz - G.pz);
  const [bx, by] = project(vp, G.px, G.py + 0.15, G.pz);
  const [nx, ny] = project(vp, wx, wy + 0.15, wz);
  const a = Math.atan2(ny - by, nx - bx), r = innerHeight * 0.085;
  arrowEl.style.display = far > 0.7 ? "block" : "none";
  arrowEl.style.transform = `translate(${bx + Math.cos(a) * r}px, ${by + Math.sin(a) * r}px) rotate(${a}rad)`;
}

// 자동 플레이·촬영용 (?debug=1 일 때만)
if (query.get("debug") === "1") {
  window.__sugar = {
    G, world, keys, touchInput, startGame, resetFloor, showTitle, setLang, pauseGame, resumeGame, winGame, damagePlayer, sfx,
    startStairRide, tryDash, findGoal, waypoint,
    jump() { G.jumpBuf = 0.16; },
    get tutorial() { return tutorial; },
    get renderer() { return cpu ? "cpu" : "webgl2"; },
    get superSample() { return superSample; },
    bench(n = 30) { const s = performance.now(); for (let i = 0; i < n; i++) draw(1 / 60, last * 0.001 + i / 60); return (performance.now() - s) / n; },
    step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) updateGame(dt); },
    setWeather(i) { G.weatherIdx = i; G.weatherTimer = WEATHERS[i].dur; updateHud(); },
  };
}
requestAnimationFrame(frame);
