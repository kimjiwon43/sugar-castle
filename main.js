// sugar-castle/main.js
// 《녹아내리는 설탕성》 — 이전 버전의 케이크 발판·우산 봉인 UI/액션 + 점성 설탕 녹아내림 + 1→2→3단계 하강 설탕 계단!
import { buildTower, buildBunnyKnight, buildCarrot, STAGE_INFO, mulberry32, FLOOR_H } from "./stages.js?v=50";

const $ = (s) => document.querySelector(s);
const canvas = $("#c");
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false });
if (!gl) throw new Error("WebGL2 required");
const HDR = !!gl.getExtension("EXT_color_buffer_float");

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

// ------------------------------------------------------------------ Web Audio
// 모든 효과음은 여기서 만듭니다. (외부 오디오 파일 없이 브라우저가 직접 합성)
class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuf = null;
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }
  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
  }
  // 잡음 효과 (천둥·착지·대시 바람·발판 균열)
  noise(dur = 0.4, vol = 0.1, freq = 900, q = 0.8, sweepTo = null, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    if (!this.noiseBuf) {
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const flt = ctx.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.setValueAtTime(freq, now);
    if (sweepTo) flt.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(now); src.stop(now + dur + 0.05);
  }
  tone(freq, type = "sine", vol = 0.1, dur = 0.25, freqEnd = null, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, now);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    o.connect(g); g.connect(this.master);
    o.start(now); o.stop(now + dur + 0.04);
  }
  seq(notes, type = "sine", vol = 0.1, dur = 0.4, gap = 80) {
    notes.forEach((f, i) => this.tone(f, type, vol, dur, null, (i * gap) / 1000));
  }
  click() { this.tone(680, "triangle", 0.085, 0.075, 1040); }
  start() { this.seq([523.25, 659.25, 783.99], "triangle", 0.095, 0.22, 70); }
  jump() { this.tone(360, "triangle", 0.11, 0.16, 680); this.noise(0.08, 0.035, 1800, 0.6, 900); }
  land(power = 1) {
    const p = Math.max(0.5, Math.min(1, power));
    this.tone(150, "sine", 0.13 * p, 0.12, 70);
    this.noise(0.1, 0.075 * p, 520, 0.7, 170);
  }
  step() { this.tone(230, "triangle", 0.065, 0.06, 150); }
  dash() {
    this.tone(820, "sine", 0.10, 0.22, 420);
    this.tone(1240, "triangle", 0.06, 0.18, 980);
    this.noise(0.2, 0.06, 2600, 0.6, 600);
  }
  dashDeny() { this.tone(170, "square", 0.06, 0.1, 130); }
  piano(f) { this.tone(f, "sine", 0.11, 0.75); this.tone(f * 2, "triangle", 0.035, 0.45); }
  seal() { this.seq([523.25, 659.25, 783.99, 1046.5], "sine", 0.1, 0.7, 70); }
  stairs() { this.seq([440, 523.25, 659.25, 783.99, 1046.5], "triangle", 0.10, 0.45, 110); this.noise(0.5, 0.04, 900, 0.6, 3200); }
  descend() { this.seq([783.99, 659.25, 523.25, 392], "triangle", 0.085, 0.3, 75); }
  stairStart() { this.tone(620, "sine", 0.08, 0.6, 920); this.noise(0.45, 0.055, 1500, 0.6, 420); }
  hurt() { this.tone(240, "sawtooth", 0.09, 0.26, 95); this.noise(0.14, 0.05, 1200, 0.8, 300); }
  gameOver() { this.seq([392, 329.63, 261.63, 196], "sawtooth", 0.095, 0.5, 170); this.noise(0.25, 0.05, 900, 0.7, 160); }
  carrot() { this.tone(880, "triangle", 0.105, 0.12, 1320); this.tone(1320, "sine", 0.07, 0.16, 1760, 0.05); }
  lifeUp() { this.seq([659.25, 783.99, 1046.5, 1318.5], "sine", 0.09, 0.5, 80); }
  thunder() { this.tone(95, "sawtooth", 0.12, 0.55, 38); this.noise(0.75, 0.12, 650, 0.5, 80); }
  warn() { this.tone(520, "square", 0.065, 0.12, 780); }
  crack() { this.noise(0.13, 0.12, 1700, 1.1, 420); this.tone(190, "square", 0.055, 0.09, 120); }
  weather(id) {
    if (id === 2) { this.thunder(); return; }
    if (id === 0) { this.tone(1046.5, "sine", 0.075, 0.5); this.tone(1318.5, "sine", 0.06, 0.5, null, 0.09); }
    else this.noise(0.5, 0.17, 3000, 0.7, 900);
  }
  gate() { this.seq([659.25, 880, 1108.73], "sine", 0.07, 0.28, 60); }
  win() { this.seq([523.25, 659.25, 783.99, 1046.5, 1318.5], "triangle", 0.11, 1.1, 110); this.noise(0.9, 0.04, 1200, 0.5, 4200, 0.2); }
}
const sfx = new GameAudio();
let soundMuted = false;
try { soundMuted = localStorage.getItem("sugarCastleMuted") === "1"; } catch (e) {}
sfx.setMuted(soundMuted);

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
uniform float uTime, uMelt[512], uFrozen[512], uVis[512];
uniform int uIsActor;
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
      melt = uMelt[bid];
      froz = uFrozen[bid];
      vis = uVis[bid];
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
  vec3 wp = uPos + vec3(aQ.x * uRad, 0.03, aQ.y * uRad);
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
const pSplat = prog(SPLAT_VS, SPLAT_FS);
const pRing = prog(RING_VS, RING_FS);
const pRain = prog(RAIN_VS, RAIN_FS);
const pFinal = prog(QUAD_VS, FINAL_FS);

const quadBuf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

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

const ringVao = gl.createVertexArray();
gl.bindVertexArray(ringVao);
gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

const rRnd = mulberry32(4242);
const R_COUNT = 240;
const rSeeds = new Float32Array(R_COUNT * 4);
for (let i = 0; i < R_COUNT; i++) {
  rSeeds[i * 4] = rRnd(); rSeeds[i * 4 + 1] = rRnd(); rSeeds[i * 4 + 2] = rRnd();
  rSeeds[i * 4 + 3] = i < 180 ? 0 : 1;
}
const rainVao = gl.createVertexArray();
gl.bindVertexArray(rainVao);
gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const rb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, rb);
gl.bufferData(gl.ARRAY_BUFFER, rSeeds, gl.STATIC_DRAW);
gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
gl.vertexAttribDivisor(1, 1);
gl.bindVertexArray(null);

const world = buildTower();
const worldGPU = makeMeshVAO(world.mesh);
const bunnyGPU = makeMeshVAO(buildBunnyKnight());
const carrotGPU = makeMeshVAO(buildCarrot());

// 날씨 시스템: 0 = ❄ 함박눈 (0.25x 천천히 녹음), 1 = 🌧 밤비 (1.0x 보통), 2 = ⛈ 폭풍우 (2.6x 급속 용해!)
const WEATHERS = [
  { id: 0, cls: "snow",  label: "❄ 함박눈 · 거의 안 녹음 (0.25x)", meltMul: 0.25, dur: 11.0, toast: "❄ 함박눈이 내립니다! 설탕이 천천히 녹아요!" },
  { id: 1, cls: "",      label: "🌧 밤비 · 보통 용해 (1.0x)",       meltMul: 1.00, dur: 10.0, toast: "🌧 밤비가 내리기 시작합니다." },
  { id: 2, cls: "storm", label: "⛈ 폭풍우 · 급속 용해! (2.6x)",    meltMul: 2.60, dur: 7.5,  toast: "⛈ 폭풍우가 쏟아집니다! 발판이 엄청 빨리 녹아요!" },
];

// 목숨은 1층부터 10층까지 합쳐 5개! (층을 내려가도 리셋되지 않습니다)
const MAX_HEARTS = 5;
// 층에 도착할 때마다 보여 주는 "집으로 가는 여정" 한 줄
const HOME_LINES = [
  "집으로 가는 첫 번째 계단",
  "피아노 다리를 건너 집으로",
  "눈 내리는 테라스를 지나 집으로",
  "하트섬을 건너 집으로",
  "촛불 회랑을 지나 집으로",
  "쇼팽의 노래를 따라 집으로",
  "진주 아치를 지나 집으로",
  "폭풍의 쌍둥이 탑을 넘어 집으로",
  "천사의 첨탑에서 집으로",
  "다시, 내 집 토끼굴",
];

// ------------------------------------------------------------------ 진행 저장 · 모드 · 순위표
const PROGRESS_KEY = "sugarCastleProgress";
const BOARD_KEY = "sugarCastleBoard";
// 도달한 층 / 완주 횟수 / 최고 기록을 브라우저에 저장합니다.
const progress = { maxFloor: 0, clears: 0, bestTime: 0, bestRank: "", name: "" };
try {
  const raw = localStorage.getItem(PROGRESS_KEY);
  if (raw) Object.assign(progress, JSON.parse(raw));
} catch (e) {}
function saveProgress() {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch (e) {}
}

// 도전 모드
const MODES = [
  { id: "normal",   label: "🍬 일반",  tip: "목숨 5 · 기본 용해", hearts: 5, melt: 1.0, lifeUp: true },
  { id: "oneheart", label: "💔 하트 1", tip: "목숨 1 · 당근은 점수만", hearts: 1, melt: 1.0, lifeUp: false },
  { id: "storm",    label: "⛈ 폭풍",  tip: "목숨 3 · 용해 2배", hearts: 3, melt: 2.0, lifeUp: true },
];
// 완주 1회 뒤 열리는 비밀 층 (9층 폭풍 첨탑부터 시작)
const SECRET_MODE = { id: "secret", label: "🌙 비밀 층", tip: "목숨 1 · 용해 1.8배", hearts: 1, melt: 1.8, lifeUp: false };
let modeIdx = 0;
let curMode = MODES[0];
// 이번 판에서 내려간 가장 깊은 층 (다시 도전할 때 여기서 시작)
let runMax = 0;

function maxHearts() { return Math.max(1, curMode.hearts || MAX_HEARTS); }
function fmtTime(t) {
  const mm = String(Math.floor(t / 60)).padStart(2, "0");
  const ss = String(Math.floor(t % 60)).padStart(2, "0");
  return `${mm}:${ss}`;
}

// ---- 순위표 (이 브라우저 기록 + 친구 기록 코드)
function playerName() { return progress.name || "🐇 토끼"; }
function loadBoard() {
  try {
    const a = JSON.parse(localStorage.getItem(BOARD_KEY) || "[]");
    return Array.isArray(a) ? a : [];
  } catch (e) { return []; }
}
function saveBoard(list) {
  try { localStorage.setItem(BOARD_KEY, JSON.stringify(list.slice(0, 50))); } catch (e) {}
}
function addRecord(t, rank, modeId) {
  const list = loadBoard();
  list.push({ name: playerName(), t: Math.round(t * 10) / 10, rank, mode: modeId, date: Date.now() });
  list.sort((a, b) => a.t - b.t);
  saveBoard(list);
  return list;
}
function modeLabel(id) {
  const m = MODES.find((x) => x.id === id);
  return m ? m.label : id === SECRET_MODE.id ? SECRET_MODE.label : id;
}
// 친구에게 보낼 기록 코드 (이름·시간·등급·모드 5개)
function makeCode() {
  const top = [...loadBoard()].sort((a, b) => a.t - b.t).slice(0, 5)
    .map((r) => [r.name, Math.round(r.t * 10) / 10, r.rank, r.mode]);
  try { return btoa(unescape(encodeURIComponent(JSON.stringify(top)))); } catch (e) { return ""; }
}
function readCode(str) {
  try {
    const a = JSON.parse(decodeURIComponent(escape(atob(String(str).trim()))));
    return Array.isArray(a) ? a : [];
  } catch (e) { return []; }
}
function copyText(t) {
  try { navigator.clipboard.writeText(t); return; } catch (e) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
  } catch (e) {}
}

function showBoard(msg = "") {
  const rows = [...loadBoard()].sort((a, b) => a.t - b.t).slice(0, 10);
  const list = rows.length
    ? rows.map((r, i) => `${i + 1}. ${r.name} · ${fmtTime(r.t)} · RANK ${r.rank} · ${modeLabel(r.mode)}`).join("\n")
    : "아직 기록이 없습니다.\n10층 토끼굴까지 완주하면 여기에 기록이 쌓입니다.";
  const best = progress.bestTime > 0
    ? `\n\n내 최고 ${fmtTime(progress.bestTime)} · RANK ${progress.bestRank} · 완주 ${progress.clears}회`
    : "";
  showCard("🏆 SUGAR CASTLE RANKING", "순위표", `${msg}${list}${best}\n\n이름: ${playerName()}`, [
    {
      label: "✏ 이름 바꾸기",
      onClick: () => {
        const n = prompt("순위표에 표시할 이름 (12자까지)", playerName());
        if (n && n.trim()) { progress.name = n.trim().slice(0, 12); saveProgress(); }
        showBoard();
      },
    },
    {
      label: "📋 내 기록 코드",
      onClick: () => {
        const c = makeCode();
        copyText(c);
        showBoard(`기록 코드를 복사했습니다. 친구에게 보내세요.\n${c}\n\n`);
      },
    },
    {
      label: "📥 친구 기록 코드",
      onClick: () => {
        const c = prompt("친구 기록 코드를 붙여넣으세요");
        if (!c) { showBoard(); return; }
        const arr = readCode(c);
        if (!arr.length) { showBoard("코드를 읽을 수 없습니다. 다시 확인해 주세요.\n\n"); return; }
        const list2 = loadBoard();
        for (const r of arr) {
          list2.push({
            name: String(r[0] || "친구").slice(0, 12), t: Number(r[1]) || 9999,
            rank: String(r[2] || "-"), mode: String(r[3] || "normal"), date: Date.now(),
          });
        }
        list2.sort((a, b) => a.t - b.t);
        saveBoard(list2);
        showBoard(`${arr.length}개 기록을 추가했습니다.\n\n`);
      },
    },
    { label: "◀ 돌아가기", gold: true, onClick: () => startMenu() },
  ]);
}

function showFloorSelect() {
  const top = Math.min(9, progress.maxFloor);
  const btns = [];
  for (let i = 0; i <= top; i++) {
    btns.push({ label: `${i + 1}층`, onClick: () => startGame(i, MODES[modeIdx]) });
  }
  btns.push({ label: "◀ 돌아가기", onClick: () => startMenu() });
  showCard("FLOOR SELECT", "🗺 층 선택", `가 본 층부터 바로 시작합니다.\n지금 열린 층: 1 ~ ${top + 1}층\n모드: ${MODES[modeIdx].label}`, btns);
}

// ------------------------------------------------------------------ 게임 상태
const G = {
  floor: 0,
  weatherIdx: 1, // 밤비로 시작 -> 함박눈 -> 폭풍우 순환!
  weatherTimer: 9.0,
  stairsOpen: new Array(10).fill(false),
  stairAnim: new Array(10).fill(0), // 황금 계단이 한 칸씩 짠! 하고 만들어지는 진행도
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
};

function showToast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 1900);
}

// 카드에 버튼 여러 개를 넣을 수 있는 공통 함수
function showCard(kicker, title, body, buttons) {
  $("#card-kicker").textContent = kicker;
  $("#card-title").textContent = title;
  $("#card-body").textContent = body;
  const btns = $("#card-btns");
  btns.innerHTML = "";
  for (const b of buttons) {
    const el = document.createElement("button");
    if (b.gold) el.className = "gold";
    el.textContent = b.label;
    el.onclick = () => { $("#overlay").classList.add("hidden"); b.onClick(); };
    btns.appendChild(el);
  }
  $("#overlay").classList.remove("hidden");
}

function showOverlay(kicker, title, body, btnLabel, onClick) {
  showCard(kicker, title, body, [{ label: btnLabel, gold: true, onClick }]);
}

// ------------------------------------------------------------------ 튜토리얼
const TUTORIAL_STEPS = [
  {
    kicker: "TUTORIAL 1/4 · 움직이기",
    title: "🐇 토끼를 움직여요",
    body: "W A S D 로 이동합니다. (화면 기준)\nSpace 점프 · Shift 설탕 대시\nQ / E 또는 마우스 드래그로 카메라를 돌립니다.\n\n📱 폰에서는 왼쪽 조이스틱으로 이동하고\n오른쪽 ⤒ 점프 · ⚡ 대시 버튼을 누릅니다.\n\n발판은 비에 조금씩 녹습니다.\n당근을 먹으면 목숨을 지킬 수 있어요!",
  },
  {
    kicker: "TUTORIAL 2/4 · 우산 봉인",
    title: "☂ 우산 봉인을 켜세요",
    body: "반짝이는 우산 가까이 걸어가면 봉인이 켜집니다.\n그 층의 우산 봉인을 모두 켜면\n황금 설탕 계단이 짠! 하고 나타납니다.\n\n설탕 대시(Shift)는 주변 발판을 잠시 굳혀 줍니다.",
  },
  {
    kicker: "TUTORIAL 3/4 · 황금 계단",
    title: "🪜 계단은 직접 걸어 내려가요",
    body: "열린 계단 입구에서 앞으로 걸으면\n한 칸씩 안전하게 내려갑니다. (S로 뒤로)\n계단 위에서는 떨어지지 않고 점프도 멈춥니다.\n\n맨 아래 칸을 밟으면 다음 층입니다.",
  },
  {
    kicker: "TUTORIAL 4/4 · 당근과 목숨",
    title: "🥕 당근 5개 = 목숨 +1",
    body: "목숨은 1층부터 10층까지 합쳐 5개입니다.\n층을 내려가도 목숨은 리셋되지 않습니다.\n\n🥕 당근을 5개 먹으면 목숨이 1개 늘어납니다.\n둥근 설탕 섬 위에도 당근이 있으니 올라가 보세요!",
  },
];
let tutorialSeen = false;

try {
  tutorialSeen = localStorage.getItem("sugarCastleTutorial") === "1";
} catch (e) {
  tutorialSeen = false;
}

// startAfter: 튜토리얼을 마친 뒤 실행할 함수 (없으면 게임으로 복귀)
function showTutorial(startAfter = null, resumePlaying = false) {
  let step = 0;
  const finish = () => {
    $("#overlay").classList.add("hidden");
    tutorialSeen = true;
    try { localStorage.setItem("sugarCastleTutorial", "1"); } catch (e) {}
    if (startAfter) startAfter();
    else if (resumePlaying) G.playing = true;
  };
  const render = () => {
    const s = TUTORIAL_STEPS[step];
    $("#card-kicker").textContent = s.kicker;
    $("#card-title").textContent = s.title;
    $("#card-body").textContent = s.body;
    const btns = $("#card-btns");
    btns.innerHTML = "";
    if (step > 0) {
      const p = document.createElement("button");
      p.textContent = "◀ 이전";
      p.onclick = () => { step--; render(); };
      btns.appendChild(p);
    }
    const skip = document.createElement("button");
    skip.textContent = "건너뛰기";
    skip.onclick = finish;
    btns.appendChild(skip);
    const next = document.createElement("button");
    next.className = "gold";
    next.textContent = step === TUTORIAL_STEPS.length - 1 ? "▶ 시작!" : "다음 ▶";
    next.onclick = () => {
      if (step < TUTORIAL_STEPS.length - 1) { step++; render(); } else finish();
    };
    btns.appendChild(next);
    $("#overlay").classList.remove("hidden");
  };
  render();
}

// 시작 화면: 이어하기 · 층 선택 · 모드 · 순위표
function startMenu() {
  G.playing = false;
  if (!tutorialSeen) { showTutorial(() => startMenu()); return; }
  const m = MODES[modeIdx];
  const rec = progress.bestTime > 0
    ? `최고 기록 ${fmtTime(progress.bestTime)} · RANK ${progress.bestRank} · 완주 ${progress.clears}회`
    : "아직 완주 기록이 없습니다";
  const body = `${STAGE_INFO[0].story}\n\n${rec}\n현재 모드: ${m.label} — ${m.tip}`;
  const btns = [{ label: "▶ 1층부터 시작", gold: true, onClick: () => startGame(0, m) }];
  if (progress.maxFloor > 0) {
    const n = Math.min(9, progress.maxFloor);
    btns.push({ label: `↩ ${n + 1}층부터 이어하기`, onClick: () => startGame(n, MODES[0]) });
    btns.push({ label: "🗺 층 선택", onClick: () => showFloorSelect() });
  }
  if (progress.clears > 0) btns.push({ label: "🌙 비밀 층 · 폭풍의 첨탑", onClick: () => startGame(8, SECRET_MODE) });
  btns.push({ label: `🎯 모드: ${m.label}`, onClick: () => { modeIdx = (modeIdx + 1) % MODES.length; startMenu(); } });
  btns.push({ label: "🏆 순위표", onClick: () => showBoard() });
  btns.push({ label: "🎓 튜토리얼", onClick: () => showTutorial(() => startMenu()) });
  showCard("A RABBIT'S JOURNEY HOME", "🍬 집으로 가는 설탕성", body, btns);
}

// 선택한 층 · 모드로 게임을 시작합니다.
function startGame(floorIdx, modeDef) {
  sfx.ensure();
  sfx.start();
  curMode = modeDef || MODES[0];
  runMax = floorIdx;
  resetRun(false);
  if (floorIdx > 0) resetFloor(floorIdx);
  G.hearts = maxHearts();
  G.carrots = 0;
  for (const c of world.carrots) c.taken = false;
  G.totalTime = 0;
  G.playing = true;
  updateHud();
  showToast(`🎯 ${curMode.label} 시작! ${curMode.tip}`);
}

function camConfigForFloor(i) {
  G.camHalfHT = i === 9 ? 7.9 : 4.65;
  G.camDistT = i === 9 ? 22.0 : 15.0;
  G.camYaw = i === 9 ? 0.42 : 0.58;
  G.camLift = i === 9 ? 1.9 : 0.35;
}

function resetFloor(i) {
  const f = world.floors[i];
  for (const p of f.platforms) {
    p.melt = 0;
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
  G.enterT = 0;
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
  updateHud();
}

function resetStageOnly() {
  resetFloor(G.floor);
}

function resetRun(showStory = true) {
  for (const p of world.platforms) {
    p.melt = 0;
    p.frozenTimer = p.safe ? 999 : 0;
    p.visible = p.isStair ? 0 : 1;
  }
  for (const s of world.seals) s.lit = false;
  G.stairsOpen.fill(false);
  G.stairAnim.fill(0);
  G.stairRide = null;
  G.hearts = MAX_HEARTS;
  G.carrots = 0;
  for (const c of world.carrots) c.taken = false;
  G.sealGrace = 0;
  G.totalTime = 0;
  G.wonAll = false;
  G.sunrise = 0;
  G.flash = 0;
  G.gateToast = false;
  resetFloor(0);

  if (showStory) {
    G.playing = false;
    startMenu();
  } else {
    G.playing = true;
  }
}

function winGame() {
  if (G.wonAll) return;
  G.wonAll = true;
  G.playing = false;
  G.lightnings = [];
  sfx.win();
  const hp = G.hearts / maxHearts();
  const rank = hp >= 0.8 && G.totalTime < 260 ? "S" : hp >= 0.4 ? "A" : "B";
  const mm = String(Math.floor(G.totalTime / 60)).padStart(2, "0");
  const ss = String(Math.floor(G.totalTime % 60)).padStart(2, "0");
  // 완주 기록 저장: 완주 횟수 · 최고 기록 · 순위표
  progress.clears += 1;
  if (progress.maxFloor < 9) progress.maxFloor = 9;
  addRecord(G.totalTime, rank, curMode.id);
  const isBest = !progress.bestTime || G.totalTime < progress.bestTime;
  if (isBest) { progress.bestTime = G.totalTime; progress.bestRank = rank; }
  saveProgress();
  showToast("🏡 집으로 돌아왔습니다!");
  setTimeout(() => {
    showCard(
      `ENDING · RANK ${rank}`,
      "🐇 다시, 내 집 토끼굴!",
      `설탕성에 놀러 갔다가 밤비에 갇힌 토끼.\n황금 당근 흔적을 따라 한 층씩 내려와\n마침내 내 집, 따뜻한 로코코 토끼굴로 돌아왔습니다!\n\n여정 시간 ${mm}:${ss} · 남은 하트 ${"♥".repeat(G.hearts)}\n모드 ${curMode.label}${isBest ? " · 🎉 최고 기록!" : ""}`,
      [
        { label: "↻ 처음부터 다시 도전", gold: true, onClick: () => resetRun(true) },
        { label: "🏆 순위표", onClick: () => showBoard() },
      ]
    );
  }, 1700);
  updateHud();
}

function updateHud() {
  const info = STAGE_INFO[G.floor];
  $("#stage-badge").textContent = info.name;
  const wb = $("#weather-badge");
  const w = WEATHERS[G.weatherIdx];
  if (G.wonAll) {
    wb.textContent = "☀ 맑은 아침 햇살";
    wb.className = "";
  } else if (info.isBurrow) {
    wb.textContent = "🌙 지상 정원 · 설탕 안전 지대";
    wb.className = "snow";
  } else {
    wb.textContent = w.label;
    wb.className = w.cls;
  }
  const maxH = maxHearts();
  $("#hearts").textContent = "♥".repeat(G.hearts) + "♡".repeat(Math.max(0, maxH - G.hearts));
  const ch = $("#carrot-hud");
  if (ch) {
    const next = G.carrots % 5;
    if (!curMode.lifeUp) ch.textContent = `🥕 당근 ${next} / 5 (총 ${G.carrots}개 · 이 모드는 목숨 없음)`;
    else ch.textContent = G.hearts >= maxH
      ? `🥕 당근 ${next} / 5 (총 ${G.carrots}개)`
      : `🥕 당근 ${next} / 5 · 목숨까지 ${5 - next}개`;
  }
  const mh = $("#mode-hud");
  if (mh) {
    if (curMode.id === "normal") { mh.style.display = "none"; mh.textContent = ""; }
    else { mh.style.display = "block"; mh.textContent = `🎯 ${curMode.label} 모드`; }
  }

  const sealEl = $("#seals-hud");
  const floorSeals = world.floors[G.floor].seals;
  if (G.wonAll) sealEl.textContent = "🐇 토끼굴 탈출 성공!";
  else if (G.stairsOpen[G.floor]) sealEl.textContent = "🪜 황금 계단이 열렸습니다! 계단 입구로 걸어가 직접 내려가세요";
  else if (!floorSeals.length) sealEl.textContent = "🐇 빛나는 토끼굴 문으로 들어가세요!";
  else {
    const lit = floorSeals.filter((s) => s.lit).length;
    sealEl.textContent = `☂ 우산 봉인 ${lit} / ${floorSeals.length}`;
  }

  const mm = String(Math.floor(G.totalTime / 60)).padStart(2, "0");
  const ss = String(Math.floor(G.totalTime % 60)).padStart(2, "0");
  $("#timer-txt").textContent = `${mm}:${ss}`;

  const dashPct = Math.round(Math.max(0, 1 - G.dashCD / 0.85) * 100);
  $("#dash-fill").style.width = `${dashPct}%`;
  $("#dash-txt").textContent = dashPct >= 100 ? "READY" : `${dashPct}%`;

  const nonSafe = world.floors[G.floor].platforms.filter((p) => !p.safe && !p.isStair);
  const avgMelt = nonSafe.reduce((a, p) => a + p.melt, 0) / Math.max(1, nonSafe.length);
  const mPct = Math.round(avgMelt * 100);
  $("#melt-fill").style.width = `${mPct}%`;
  $("#melt-txt").textContent = `${mPct}%`;

  // 계단이 열리면 큰 "계단 내려가기" 버튼을 보여 줍니다.
  // 계단이 열리면 버튼은 항상 보이게 둡니다. (입구가 아니면 안내 문구가 나옵니다)
  const stairsBtn = $("#btn-stairs");
  if (stairsBtn) stairsBtn.style.display = G.stairsOpen[G.floor] && !G.stairRide && !G.wonAll ? "inline-block" : "none";
}

// ------------------------------------------------------------------ 입력
// 모든 버튼은 눌릴 때 공통 "클릭" 소리를 냅니다. (터치 조작 버튼·음소거 버튼은 자체 소리 사용)
document.addEventListener("click", (e) => {
  const btn = e.target && e.target.closest ? e.target.closest("button") : null;
  if (!btn || btn.classList.contains("tbtn") || btn.id === "btn-sound" || btn.dataset.noclick) return;
  sfx.click();
});
const keys = new Set();
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  if (!keys.has(k)) {
    if (k === " " && G.playing) G.jumpBuf = 0.16;
    if ((k === "shift" || k === "j") && G.playing) tryDash();
  }
  keys.add(k);
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());
$("#btn-retry").addEventListener("click", () => { sfx.ensure(); resetStageOnly(); G.playing = true; showToast("현재 층 재시작!"); });
$("#btn-tutorial").addEventListener("click", () => {
  if (G.stairRide) return;
  const wasPlaying = G.playing;
  G.playing = false;
  sfx.ensure();
  showTutorial(null, wasPlaying);
});
$("#btn-reset").addEventListener("click", () => {
  sfx.ensure();
  resetRun(false);
  showToast("🏠 처음부터 다시 시작!");
});
$("#btn-stairs").addEventListener("click", () => {
  sfx.ensure();
  startStairRide();
});
$("#btn-weather").addEventListener("click", () => {
  sfx.ensure();
  G.weatherIdx = (G.weatherIdx + 1) % WEATHERS.length;
  const w = WEATHERS[G.weatherIdx];
  G.weatherTimer = w.dur;
  if (w.id === 2) G.flash = 0.85;
  sfx.weather(w.id);
  showToast(w.toast);
  updateHud();
});
const soundBtn = $("#btn-sound");
function updateSoundBtn() {
  if (!soundBtn) return;
  soundBtn.textContent = sfx.muted ? "🔇 음소거" : "🔊 사운드";
  soundBtn.setAttribute("aria-pressed", sfx.muted ? "true" : "false");
}
updateSoundBtn();
if (soundBtn) soundBtn.addEventListener("click", () => {
  sfx.setMuted(!sfx.muted);
  try { localStorage.setItem("sugarCastleMuted", sfx.muted ? "1" : "0"); } catch (e) {}
  updateSoundBtn();
  if (!sfx.muted) { sfx.ensure(); sfx.click(); }
  showToast(sfx.muted ? "🔇 효과음을 껐습니다" : "🔊 효과음을 켰습니다");
});

let drag = null;
canvas.addEventListener("pointerdown", (e) => { drag = [e.clientX, G.camYaw]; });
canvas.addEventListener("pointermove", (e) => { if (drag) G.camYaw = drag[1] - (e.clientX - drag[0]) * 0.006; });
canvas.addEventListener("pointerup", () => (drag = null));
canvas.addEventListener("pointercancel", () => (drag = null));

// ------------------------------------------------------------------ 터치 조작 (폰)
// 조이스틱은 화면 기준 방향을 그대로 게임 입력(ix, iz)으로 넘깁니다.
const touchInput = { x: 0, z: 0, active: false };
const stickEl = $("#stick");
const knobEl = $("#stick-knob");
const coarsePointer = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
let stickId = null;

function resetStick() {
  stickId = null;
  touchInput.active = false;
  touchInput.x = 0;
  touchInput.z = 0;
  if (knobEl) knobEl.style.transform = "translate(0px, 0px)";
}
function stickUpdate(e) {
  if (!stickEl || !knobEl) return;
  const r = stickEl.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  const max = Math.max(1, r.width / 2 - 12);
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
  knobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  const nx = dx / max, ny = dy / max;
  const mag = Math.hypot(nx, ny);
  if (mag < 0.16) { touchInput.active = false; touchInput.x = 0; touchInput.z = 0; return; }
  touchInput.active = true;
  touchInput.x = nx / mag;
  touchInput.z = ny / mag;
}
if (stickEl) {
  stickEl.addEventListener("pointerdown", (e) => {
    e.preventDefault(); e.stopPropagation();
    sfx.ensure();
    stickId = e.pointerId;
    try { stickEl.setPointerCapture(e.pointerId); } catch (err) {}
    stickUpdate(e);
  });
  stickEl.addEventListener("pointermove", (e) => {
    if (stickId !== e.pointerId) return;
    e.preventDefault();
    stickUpdate(e);
  });
  const stickEnd = (e) => { if (stickId === e.pointerId) resetStick(); };
  stickEl.addEventListener("pointerup", stickEnd);
  stickEl.addEventListener("pointercancel", stickEnd);
  stickEl.addEventListener("lostpointercapture", stickEnd);
}

const jumpBtn = $("#btn-jump-touch");
if (jumpBtn) {
  jumpBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault(); e.stopPropagation();
    sfx.ensure();
    if (G.playing) G.jumpBuf = 0.16;
  });
}
const dashBtn = $("#btn-dash-touch");
if (dashBtn) {
  dashBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault(); e.stopPropagation();
    sfx.ensure();
    if (G.playing) tryDash();
  });
}

function setTouchMode(on, persist = false) {
  document.body.classList.toggle("touch", !!on);
  if (persist) {
    try { localStorage.setItem("sugarCastleTouch", on ? "1" : "0"); } catch (e) {}
  }
  if (!on) resetStick();
}
let touchPref = null;
try { touchPref = localStorage.getItem("sugarCastleTouch"); } catch (e) {}
setTouchMode(touchPref === null ? coarsePointer : touchPref === "1");

$("#btn-touch").addEventListener("click", () => {
  const on = !document.body.classList.contains("touch");
  setTouchMode(on, true);
  showToast(on ? "🎮 터치 조작 켜짐" : "⌨ 키보드 조작으로 전환");
});

function freezeNearby(cx, cz, radius, bonus = 0.55) {
  for (const p of world.platforms) {
    if (p.safe || p.visible < 0.5) continue;
    const mx = (p.x0 + p.x1) * 0.5, mz = (p.z0 + p.z1) * 0.5;
    if (Math.hypot(mx - cx, mz - cz) < radius) {
      p.melt = Math.max(0, p.melt - bonus);
      p.frozenTimer = Math.max(p.frozenTimer, 4.5);
    }
  }
  G.waves.push({ x: cx, y: G.py, z: cz, rad: 0.3, alpha: 0.95 });
}

function tryDash() {
  if (G.dashCD > 0) { sfx.dashDeny(); return; }
  G.dashCD = 0.85;
  G.dashT = 0.16;
  // 대시는 위로 튀지 않습니다. (예전에는 점프처럼 떠올라 발판 밖으로 떨어졌습니다)
  sfx.dash();
  freezeNearby(G.px, G.pz, 2.8, 0.45);
}

function damagePlayer(reason) {
  if (G.hurtInv > 0 || G.wonAll) return;
  G.hearts--;
  G.hurtInv = 1.4;
  // 치명타면 피격음 대신 게임오버 음악만 냅니다. (두 소리가 겹치지 않게)
  if (G.hearts > 0) sfx.hurt();
  showToast(reason);
  if (G.hearts <= 0) {
    G.hearts = 0;
    G.playing = false;
    sfx.gameOver();
    const n = Math.min(9, Math.max(runMax, 0));
    showCard("GAME OVER", `목숨 ${maxHearts()}개를 모두 잃었습니다…`, `당근 5개를 먹으면 목숨이 1개 늘어납니다.\n${curMode.lifeUp ? "" : "이 모드에서는 당근으로 목숨이 늘지 않습니다.\n"}도달한 ${n + 1}층부터 다시 도전할 수 있습니다.`, [
      { label: `↩ ${n + 1}층부터 다시`, gold: true, onClick: () => startGame(n, curMode) },
      { label: "🏠 1층부터", onClick: () => resetRun(true) },
    ]);
  } else {
    G.px = G.lastSafe[0]; G.py = G.lastSafe[1] + 0.6; G.pz = G.lastSafe[2];
    G.vx = G.vy = G.vz = 0;
  }
  updateHud();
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
  if (!nearStairTop()) { showToast("🪜 계단 입구로 먼저 걸어가세요!"); return; }
  G.stairRide = { t: 0, dur: 3.0, path: f.stairPath, stepT: 0 };
  const p0 = f.stairPath.pts[0];
  G.px = p0[0]; G.py = p0[1]; G.pz = p0[2];
  G.camTarget = [p0[0], p0[1] + G.camLift, p0[2]];
  G.vx = G.vy = G.vz = 0;
  G.grounded = true;
  sfx.stairStart();
  showToast("🪜 황금 계단을 타고 내려갑니다...");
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
  const onlyBack = backKey && !fwdKey;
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
  G.floor += 1;
  runMax = Math.max(runMax, G.floor);
  if (G.floor > progress.maxFloor) { progress.maxFloor = Math.min(9, G.floor); saveProgress(); }
  stairOn = false;
  G.sealGrace = 0.6; // 도착 직후에는 봉인이 저절로 켜지지 않습니다.
  G.stairRide = null;
  // 목숨은 1층~10층을 합쳐 5개입니다. 층을 내려가도 회복하지 않습니다.
  G.hurtInv = 0;
  G.dashCD = 0;
  G.dashT = 0;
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
  showToast(`🏡 ${HOME_LINES[G.floor]}`);
  updateHud();
}

// ------------------------------------------------------------------ 게임 업데이트
function updateGame(dt) {
  if (!G.playing) return;
  G.totalTime += dt;
  G.flash = Math.max(0, G.flash - dt * 2.5);
  G.dashCD = Math.max(0, G.dashCD - dt);
  G.dashT = Math.max(0, G.dashT - dt);
  G.hurtInv = Math.max(0, G.hurtInv - dt);
  G.jumpBuf = Math.max(0, G.jumpBuf - dt);
  G.sealGrace = Math.max(0, G.sealGrace - dt);
  meltWarnCD = Math.max(0, meltWarnCD - dt);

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

  let ix = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  let iz = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  // 터치 조이스틱이 움직이면 키 입력보다 우선합니다.
  if (touchInput.active) { ix = touchInput.x; iz = touchInput.z; }
  const il = Math.hypot(ix, iz);
  const fX = -Math.sin(G.camYaw), fZ = -Math.cos(G.camYaw);
  const rX = Math.cos(G.camYaw), rZ = -Math.sin(G.camYaw);

  // 계단 위에서는 천천히 걸어야 한 칸씩 안전하게 내려갈 수 있습니다.
  const speed = G.dashT > 0 ? 9.6 : 5.0;
  // 지상에서는 5.0, 공중에서는 4.2로 제한해 점프 거리를 짧고 정확하게 만듭니다.
  const moveSp = G.grounded ? speed : Math.min(speed, 4.2);
  let tvx = 0, tvz = 0, wx = 0, wz = 0;
  if (il > 0) {
    ix /= il; iz /= il;
    wx = rX * ix - fX * iz; wz = rZ * ix - fZ * iz;
    tvx = wx * moveSp; tvz = wz * moveSp;
    const ty = Math.atan2(wx, wz);
    G.yaw += Math.atan2(Math.sin(ty - G.yaw), Math.cos(ty - G.yaw)) * Math.min(1, dt * 16);
  }
  if (G.dashT > 0) {
    // 대시는 지금 누른 방향으로 나갑니다. (방향이 어긋나 옆으로 튀지 않도록)
    if (il > 0) { G.vx = wx * speed; G.vz = wz * speed; }
    else { G.vx = Math.sin(G.yaw) * speed; G.vz = Math.cos(G.yaw) * speed; }
  } else {
    const dvx = tvx - G.vx, dvz = tvz - G.vz;
    const dv = Math.hypot(dvx, dvz);
    const maxDv = (G.grounded ? 34 : 18) * dt;
    if (dv > maxDv && dv > 0.0001) {
      G.vx += (dvx / dv) * maxDv;
      G.vz += (dvz / dv) * maxDv;
    } else {
      G.vx = tvx; G.vz = tvz;
    }
  }

  if (G.grounded) G.coyote = 0.15; else G.coyote = Math.max(0, G.coyote - dt);
  if (G.jumpBuf > 0 && G.coyote > 0 && !stairOn) { // 계단 위에서는 점프하지 않습니다. (낙사 방지)
    G.vy = 5.0; G.grounded = false; G.coyote = 0; G.jumpBuf = 0;
    sfx.jump();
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
    }
  }


  // 계단은 플레이어가 직접 걷습니다. 칸을 딛게 하고, 벗어나도 떨어지지 않게 잡아 줍니다.
  if (walkOnStairs(dt, wx, wz)) {
    descendFloor();
    return;
  }
  // 착지 소리 (떨어지던 속도에 따라 크기가 달라집니다)
  if (!wasGrounded && G.grounded && fallVy < -3.2 && !stairOn) sfx.land(Math.min(1, -fallVy / 9));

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
  if (G.py < floorBase - 9.6) damagePlayer("떨어졌습니다! (-1 ♥)");

  // 실시간 날씨 순환 (밤비 -> 함박눈 -> 폭풍우)
  G.weatherTimer -= dt;
  if (G.weatherTimer <= 0) {
    G.weatherIdx = (G.weatherIdx + 1) % WEATHERS.length;
    const w = WEATHERS[G.weatherIdx];
    G.weatherTimer = w.dur;
    if (w.id === 2) G.flash = 0.9;
    sfx.weather(w.id);
    showToast(w.toast);
  }

  // 현재 층의 발판만 날씨(눈=0.25x, 비=1x, 폭풍=2.6x)에 따라 용해!
  const meltSpd = STAGE_INFO[G.floor].meltSpeed * WEATHERS[G.weatherIdx].meltMul * (curMode.melt || 1);
  for (const p of world.floors[G.floor].platforms) {
    if (p.safe || p.isStair) continue;
    if (p.frozenTimer > 0) {
      p.frozenTimer = Math.max(0, p.frozenTimer - dt);
      p.melt = Math.max(0, p.melt - dt * 0.25);
    } else {
      const standBoost = standingPlat === p ? 1.55 : 0.40;
      p.melt = Math.min(1.0, p.melt + dt * meltSpd * p.meltRate * standBoost);
    }
    // 발판이 완전히 녹아 사라지면 건너길이 끊겨 그 층의 봉인을 영영 켤 수 없습니다.
    // (연결 발판 하나가 먼저 녹으면 층이 클리어 불가능해지는 소프트락)
    // 용해는 시각·압박 요소로 남기고, 충돌 판정(0.92) 아래로는 내려가지 않게 합니다.
    p.melt = Math.min(p.melt, 0.86);
  }
  // 서 있는 발판이 거의 녹으면 균열 경고음을 냅니다. (계속 나지 않게 1.6초 간격)
  if (standingPlat && !standingPlat.safe && !standingPlat.isStair && standingPlat.melt > 0.58 && meltWarnCD <= 0) {
    meltWarnCD = 1.6;
    sfx.crack();
  }

  // 우산 봉인 점화 체크 (지금 층의 봉인만!)
  for (const s of world.floors[G.floor].seals) {
    if (s.lit) continue;
    if (G.sealGrace > 0) continue;
    if (Math.hypot(G.px - s.x, G.pz - s.z) < 0.98 && Math.abs(G.py - s.y) < 1.15) {
      s.lit = true;
      const plat = world.platforms.find((p) => p.id === s.blockId);
      if (plat) { plat.safe = true; plat.melt = 0; plat.frozenTimer = 999; }
      freezeNearby(s.x, s.z, 4.0, 0.88);
      G.lastSafe = [s.x, s.y, s.z];

      const seals = world.floors[G.floor].seals;
      const litCnt = seals.filter((x) => x.lit).length;
      if (litCnt === seals.length) {
        // 이 층의 봉인을 모두 켜면 황금 계단이 실제로 나타납니다!
        // (마지막 봉인에서는 점화음 대신 계단 등장음만 냅니다. 두 음이 겹치지 않게)
        G.stairsOpen[G.floor] = true;
        G.stairAnim[G.floor] = 1;
        for (const p of world.floors[G.floor].platforms) if (p.isStair) p.visible = 1;
        sfx.stairs();
        for (const p of world.floors[G.floor].platforms) {
          if (p.isStair) continue;
          p.safe = true; p.melt = 0; p.frozenTimer = 999;
        }
        showToast("🪜 황금 계단이 열렸습니다! 계단을 직접 걸어 내려가세요!");
      } else {
        sfx.seal();
        showToast(`☂ 우산 봉인 점화! (${litCnt}/${seals.length})`);
      }
    }
  }

  // 🥕 당근 먹기: 당근 5개마다 목숨 +1 (모든 층 공통)
  for (const c of world.carrots) {
    if (c.taken || c.floor !== G.floor) continue;
    if (Math.hypot(G.px - c.x, G.pz - c.z) > 0.62 || Math.abs(G.py - c.y) > 1.2) continue;
    c.taken = true;
    G.carrots++;
    G.waves.push({ x: c.x, y: c.y - 0.12, z: c.z, rad: 0.15, alpha: 0.9 });
    sfx.carrot();
    if (G.carrots % 5 === 0) {
      if (!curMode.lifeUp) {
        showToast("🥕 당근 5개! 이 모드에서는 목숨이 늘지 않습니다.");
      } else if (G.hearts < maxHearts()) {
        G.hearts++;
        sfx.lifeUp();
        showToast("🥕 당근 5개! 목숨 +1 ♥");
      } else {
        showToast("🥕 당근 5개! 목숨이 이미 가득 찼습니다 ♥");
      }
    }
    updateHud();
  }

  // 보스 층: 먹구름 번개의 보라색 장판을 피하세요!
  if (STAGE_INFO[G.floor].isBoss) {
    G.bossTimer -= dt;
    if (G.bossTimer <= 0) {
      G.bossTimer = 2.35;
      G.lightnings.push({ x: G.px, y: Math.max(0.7, G.py), z: G.pz, rad: 1.35, timer: 0, dur: 1.25, struck: false });
      sfx.warn();
    }
    for (const l of G.lightnings) {
      l.timer += dt;
      if (!l.struck && l.timer >= l.dur) {
        l.struck = true; G.flash = 1.0; sfx.thunder();
        // 계단 위에서는 피할 수 없으므로 번개 피해를 받지 않습니다.
        if (Math.hypot(G.px - l.x, G.pz - l.z) < l.rad && G.dashT <= 0 && !stairOn) damagePlayer("⚡ 먹구름 번개에 맞았습니다! (-1 ♥)");
        for (const p of world.floors[G.floor].platforms) {
          if (p.safe || p.isStair) continue;
          const mx = (p.x0 + p.x1) * 0.5, mz = (p.z0 + p.z1) * 0.5;
          if (Math.hypot(mx - l.x, mz - l.z) < 2.1) p.melt = Math.min(0.95, p.melt + 0.40);
        }
      }
    }
    G.lightnings = G.lightnings.filter((l) => l.timer < l.dur + 0.35);
  }

  // 마지막 층: 지상 로코코 토끼굴 문으로 들어가면 대단원!
  if (G.floor === 9 && world.floors[9].burrowGate && !G.wonAll) {
    const g = world.floors[9].burrowGate;
    const d = Math.hypot(G.px - g.x, G.pz - g.z);
    if (d < 3.2 && !G.gateToast) {
      G.gateToast = true;
      showToast("🐇 따뜻한 불빛이 새어 나오는 토끼굴입니다…!");
    }
    if (d < 1.35) {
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
function resize() {
  const aspect = innerWidth / Math.max(innerHeight, 1);
  const outH = 290, outW = Math.round(outH * aspect);
  if (outW === W && outH === H) return;
  W = outW; H = outH;
  canvas.width = W; canvas.height = H;
  sw = W * 2; sh_ = H * 2;
  sceneTex = tex(sw, sh_, true, gl.LINEAR);
  sceneDepth = depthTex(sw, sh_);
  sceneFbo = fbo(sceneTex, sceneDepth);
}

resetRun(true);

const meltArr = new Float32Array(512);
const frozArr = new Float32Array(512);
const visArr = new Float32Array(512);
let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  const t = now * 0.001;
  resize();

  updateGame(dt);
  if (G.wonAll) G.sunrise = Math.min(1.0, G.sunrise + dt * 0.65);

  // 부드러운 카메라 추적 (계단을 타고 내려갈 때 자연스럽게 따라 내려감!)
  const lerpK = Math.min(1, dt * 5.0);
  G.camHalfH += (G.camHalfHT - G.camHalfH) * Math.min(1, dt * 2.5);
  G.camDist += (G.camDistT - G.camDist) * Math.min(1, dt * 2.5);
  G.camTarget[0] += (G.px - G.camTarget[0]) * lerpK;
  G.camTarget[1] += (G.py + G.camLift - G.camTarget[1]) * lerpK;
  G.camTarget[2] += (G.pz - G.camTarget[2]) * lerpK;

  const aspect = W / H;
  const dist = G.camDist, pitch = 0.56;
  const eye = [
    G.camTarget[0] + Math.cos(pitch) * Math.sin(G.camYaw) * dist,
    G.camTarget[1] + Math.sin(pitch) * dist,
    G.camTarget[2] + Math.cos(pitch) * Math.cos(G.camYaw) * dist,
  ];
  const cam = M4.look(eye, G.camTarget, [0, 1, 0]);
  // 폰 세로 화면처럼 가로가 좁으면 시야를 조금 넓혀서 앞뒤 발판이 보이게 합니다.
  const narrowZoom = Math.max(1, Math.min(1.45, 3.2 / Math.max(0.2, G.camHalfH * aspect)));
  const halfH = G.camHalfH * narrowZoom;
  const proj = M4.ortho(-halfH * aspect, halfH * aspect, -halfH, halfH, 1.0, 46.0);
  const vp = M4.mul(proj, cam.m);

  meltArr.fill(0); frozArr.fill(0); visArr.fill(1);
  for (const p of world.platforms) {
    if (p.id < 512) {
      meltArr[p.id] = p.melt;
      frozArr[p.id] = p.frozenTimer > 0 ? Math.min(1, p.frozenTimer * 0.5) : 0;
      visArr[p.id] = p.visible;
    }
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
  gl.viewport(0, 0, sw, sh_);
  gl.clearColor(0.05 + G.sunrise * 0.24, 0.05 + G.sunrise * 0.14, 0.12 + G.sunrise * 0.08, 1);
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
  gl.uniform1f(pSplat.u.uSunrise, G.sunrise);
  gl.uniform1f(pSplat.u.uFlash, G.flash);
  gl.uniform1fv(pSplat.u.uMelt, meltArr);
  gl.uniform1fv(pSplat.u.uFrozen, frozArr);
  gl.uniform1fv(pSplat.u.uVis, visArr);

  gl.uniform1i(pSplat.u.uIsActor, 0);
  gl.bindVertexArray(worldGPU.vao);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, worldGPU.count);

  const hop = G.stairRide ? Math.abs(Math.sin(t * 17)) * 0.11 : (G.grounded && Math.hypot(G.vx, G.vz) > 0.3 ? Math.abs(Math.sin(t * 14)) * 0.12 : 0);
  const squash = G.stairRide ? 1.0 - hop * 0.5 : (G.grounded ? 1.0 - hop * 0.6 : 1.0 + Math.min(0.28, Math.abs(G.vy) * 0.035));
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

  let shadowY = -99;
  for (const p of world.platforms) {
    if (p.visible >= 0.6 && p.melt < 0.92 && G.px >= p.x0 - 0.2 && G.px <= p.x1 + 0.2 && G.pz >= p.z0 - 0.2 && G.pz <= p.z1 + 0.2 && p.y <= G.py + 0.2) {
      shadowY = Math.max(shadowY, p.y);
    }
  }
  if (shadowY > -50) {
    const hDiff = Math.max(0, G.py - shadowY);
    drawRing(G.px, shadowY, G.pz, Math.max(0.18, 0.38 - hDiff * 0.08), [0.05, 0.03, 0.12, 0.65], 0);
  }
  for (const s of world.seals) {
    if (!s.lit) drawRing(s.x, s.y, s.z, 0.8 + Math.sin(t * 5) * 0.12, [1.2, 0.95, 0.45, 0.85], 1);
    else drawRing(s.x, s.y, s.z, 1.1, [1.0, 0.92, 0.65, 0.32], 1);
  }
  for (const c of world.carrots) {
    if (c.taken || c.floor !== G.floor) continue;
    drawRing(c.x, c.y - 0.5, c.z, 0.26 + Math.sin(t * 4 + c.x) * 0.04, [1.15, 0.78, 0.28, 0.38], 1);
  }
  const curFloor = world.floors[G.floor];
  if (G.stairsOpen[G.floor] && curFloor.stairExit) {
    const g = curFloor.stairExit;
    drawRing(g.x, g.y, g.z, 0.95 + Math.sin(t * 6) * 0.15, [1.5, 1.18, 0.42, 0.92], 1);
  }
  if (G.floor === 9 && curFloor.burrowGate && !G.wonAll) {
    const g = curFloor.burrowGate;
    const near = Math.hypot(G.px - g.x, G.pz - g.z) < 3.0;
    drawRing(g.x, g.y, g.z, (near ? 1.3 : 1.0) + Math.sin(t * 4.5) * 0.12, [1.6, 1.2, 0.5, 0.85], 1);
  }
  for (const w of G.waves) drawRing(w.x, w.y, w.z, w.rad, [1.2, 0.95, 0.55, w.alpha], 1);
  for (const l of G.lightnings) {
    const pr = Math.min(1, l.timer / l.dur);
    drawRing(l.x, l.y, l.z, l.rad, l.struck ? [1.6, 1.8, 2.2, 0.95] : [0.85, 0.45, 1.4, 0.88], 2, pr);
  }

  gl.useProgram(pRain.p);
  gl.uniformMatrix4fv(pRain.u.uVP, false, vp);
  gl.uniform3fv(pRain.u.uCamR, cam.r);
  gl.uniform3fv(pRain.u.uCamU, cam.u);
  gl.uniform3fv(pRain.u.uCenter, G.camTarget);
  gl.uniform1f(pRain.u.uTime, t);
  gl.uniform1f(pRain.u.uRainAmt, STAGE_INFO[G.floor].rainRate * (1.0 - G.sunrise));
  gl.uniform1f(pRain.u.uSnowAmt, G.weatherIdx === 0 ? 1.0 : 0.0);
  gl.uniform1f(pRain.u.uStormAmt, G.weatherIdx === 2 ? 1.0 : 0.0);
  gl.uniform1f(pRain.u.uSunrise, G.sunrise);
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
  gl.uniform1f(pFinal.u.uSunrise, G.sunrise);
  gl.uniform1f(pFinal.u.uFlash, G.flash);
  gl.uniform1f(pFinal.u.uAspect, aspect);
  gl.uniform3fv(pFinal.u.uPalStorm, new Float32Array(PAL_STORM.flat()));
  gl.uniform3fv(pFinal.u.uPalSun, new Float32Array(PAL_SUN.flat()));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
requestAnimationFrame(frame);




