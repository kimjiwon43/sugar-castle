// sugar-castle/stages.js
// 《녹아내리는 설탕성》 — 10단계 하강 어드벤처 + 10단계 최종 지상 '로코코 토끼굴' 성소!
// 1~9단계: 우산 봉인 3개 점화 -> 5단 황금 설탕 계단 생성 -> 계단을 타고 아래층으로 하강!
// 10단계: 지상에 도착해 폭풍 번개를 뚫고 화려한 로코코 토끼굴 아치 문으로 들어가면 대단원 엔딩!

export function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const fract = (x) => x - Math.floor(x);
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
function vn(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nz = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const IVORY   = [0.96, 0.92, 0.86];
const CREAM   = [0.99, 0.95, 0.88];
const ROSE    = [0.89, 0.63, 0.69];
const BLUSH   = [0.95, 0.79, 0.82];
const DEEP_RS = [0.75, 0.38, 0.48];
const SAGE    = [0.55, 0.68, 0.56];
const LEAF    = [0.40, 0.54, 0.42];
const GOLD    = [0.92, 0.76, 0.42];
const POWDER  = [0.72, 0.82, 0.92];
const PEARL   = [0.99, 0.97, 0.94];
const DARKKEY = [0.16, 0.14, 0.19];
const WOOD    = [0.45, 0.30, 0.22];
const CARAMEL = [0.78, 0.60, 0.40];
const STONE   = [0.76, 0.72, 0.68];

export const FLOOR_H = 9.0; // 층과 층 사이의 실제 높이 차이

function createBuilder(seed = 2026) {
  const rnd = mulberry32(seed);
  const P = [], N = [], C = [], M = []; // M: [radius, blockId(0..31), emissive, seed]
  let curBlock = 0;

  const add = (p, n, c, r, e = 0, blk = curBlock) => {
    P.push(p[0], p[1], p[2]);
    N.push(n[0], n[1], n[2]);
    C.push(c[0], c[1], c[2]);
    M.push(r, blk, e, rnd());
  };
  const out = (s) => (Array.isArray(s) ? { c: s } : s);

  function rect(o, U, V, sp, shade) {
    const lu = len(U), lv = len(V);
    const nu = Math.max(1, Math.round(lu / sp)), nv = Math.max(1, Math.round(lv / sp));
    const n = nz(cross(U, V));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const u = (i + 0.5 + (rnd() - 0.5) * 0.4) / nu;
      const v = (j + 0.5 + (rnd() - 0.5) * 0.4) / nv;
      const p = [o[0] + U[0] * u + V[0] * v, o[1] + U[1] * u + V[1] * v, o[2] + U[2] * u + V[2] * v];
      const s = shade(p, n, u, v);
      if (!s) continue;
      const q = out(s);
      add(p, q.n ? nz(q.n) : n, q.c, sp * 0.88, q.e ?? 0, q.blk ?? curBlock);
    }
  }

  function box(a, b, sp, shade, skip = "") {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    if (!skip.includes("+x")) rect([b[0], a[1], b[2]], [0, 0, -dz], [0, dy, 0], sp, shade);
    if (!skip.includes("-x")) rect([a[0], a[1], a[2]], [0, 0, dz], [0, dy, 0], sp, shade);
    if (!skip.includes("+z")) rect([a[0], a[1], b[2]], [dx, 0, 0], [0, dy, 0], sp, shade);
    if (!skip.includes("-z")) rect([b[0], a[1], a[2]], [-dx, 0, 0], [0, dy, 0], sp, shade);
    if (!skip.includes("+y")) rect([a[0], b[1], a[2]], [0, 0, dz], [dx, 0, 0], sp, shade);
    if (!skip.includes("-y")) rect([a[0], a[1], a[2]], [dx, 0, 0], [0, 0, dz], sp, shade);
  }

  function disc(c, n, r, sp, shade) {
    const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = nz(cross(n, ref)), v = cross(n, u);
    const cnt = Math.max(8, Math.round((Math.PI * r * r) / (sp * sp)));
    for (let i = 0; i < cnt; i++) {
      const rr = r * Math.sqrt((i + 0.5) / cnt), th = i * 2.39996;
      const p = [
        c[0] + (u[0] * Math.cos(th) + v[0] * Math.sin(th)) * rr,
        c[1] + (u[1] * Math.cos(th) + v[1] * Math.sin(th)) * rr,
        c[2] + (u[2] * Math.cos(th) + v[2] * Math.sin(th)) * rr,
      ];
      const s = shade(p, n, rr / r, th);
      if (!s) continue;
      const q = out(s);
      add(p, n, q.c, sp * 0.92, q.e ?? 0, q.blk ?? curBlock);
    }
  }

  function cylinder(cx, y0, y1, cz, r0, r1, sp, shade, caps = "tb") {
    const h = y1 - y0, rm = (r0 + r1) * 0.5;
    const na = Math.max(10, Math.round((2 * Math.PI * rm) / sp));
    const ny = Math.max(1, Math.round(h / sp));
    const slope = (r0 - r1) / Math.max(h, 0.001);
    for (let j = 0; j < ny; j++) {
      const v = (j + 0.5) / ny, y = y0 + h * v, r = r0 + (r1 - r0) * v;
      for (let i = 0; i < na; i++) {
        const u = (i + 0.5) / na, th = u * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
        const p = [cx + cs * r, y, cz + sn * r];
        const n = nz([cs, slope, sn]);
        const s = shade(p, n, u, v, th);
        if (!s) continue;
        const q = out(s);
        add(p, n, q.c, sp * 0.88, q.e ?? 0, q.blk ?? curBlock);
      }
    }
    if (caps.includes("t") && r1 > 0.01) disc([cx, y1, cz], [0, 1, 0], r1, sp, shade);
    if (caps.includes("b") && r0 > 0.01) disc([cx, y0, cz], [0, -1, 0], r0, sp, shade);
  }

  function ellipsoid(c, r, sp, shade) {
    const area = 4 * Math.PI * ((r[0] * r[1] + r[1] * r[2] + r[0] * r[2]) / 3);
    const n = Math.max(10, Math.round(area / (sp * sp)));
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = ga * i;
      const d = [Math.cos(th) * rr, y, Math.sin(th) * rr];
      const p = [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]];
      const nn = nz([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
      const s = shade(p, nn);
      if (!s) continue;
      const q = out(s);
      add(p, nn, q.c, sp * 0.9, q.e ?? 0, q.blk ?? curBlock);
    }
  }

  function rose(c, s = 0.17) {
    ellipsoid(c, [s, s * 0.72, s], s * 0.38, (p) => {
      const sw = Math.sin(Math.atan2(p[2] - c[2], p[0] - c[0]) * 3 + (p[1] - c[1]) * 16) * 0.5 + 0.5;
      return mix3(DEEP_RS, BLUSH, sw);
    });
    for (const sg of [-1, 1]) {
      ellipsoid([c[0] + sg * s, c[1] - 0.04, c[2] + s * 0.3], [s * 0.68, 0.04, s * 0.42], s * 0.4, () => mix3(LEAF, SAGE, 0.5));
    }
  }

  function bow(c, s = 0.24, col = BLUSH) {
    ellipsoid(c, [s * 0.32, s * 0.28, s * 0.22], s * 0.2, () => col);
    for (const sg of [-1, 1]) {
      ellipsoid([c[0] + sg * s * 0.65, c[1] + s * 0.08, c[2]], [s * 0.52, s * 0.32, s * 0.18], s * 0.22, () => col);
      ellipsoid([c[0] + sg * s * 0.35, c[1] - s * 0.52, c[2] + 0.04], [s * 0.20, s * 0.48, s * 0.10], s * 0.22, () => mix3(col, ROSE, 0.3));
    }
  }

  function umbrella(cx, cy, cz, blk) {
    curBlock = blk;
    cylinder(cx, cy, cy + 1.02, cz, 0.045, 0.045, 0.052, () => ({ c: GOLD, e: 0.45 }));
    cylinder(cx, cy + 0.80, cy + 1.15, cz, 0.60, 0.05, 0.058, (p, n, u, v) => ({
      c: mix3(GOLD, CREAM, v * 0.45),
      e: 0.68,
    }), "t");
  }

  return {
    P, N, C, M, add, box, disc, cylinder, ellipsoid, rose, bow, umbrella,
    setBlock(id) { curBlock = id; },
    finish() {
      return {
        pos: new Float32Array(P),
        nor: new Float32Array(N),
        col: new Float32Array(C),
        meta: new Float32Array(M),
        count: P.length / 3,
      };
    },
  };
}

export function buildBunnyKnight() {
  const b = createBuilder(7777);
  b.setBlock(0);
  b.cylinder(0, 0.08, 0.42, 0, 0.22, 0.16, 0.042, (p) => (p[2] < -0.04 ? DEEP_RS : ROSE));
  b.ellipsoid([0, 0.56, 0], [0.19, 0.18, 0.18], 0.038, () => PEARL);
  b.ellipsoid([-0.08, 0.84, -0.02], [0.055, 0.17, 0.045], 0.036, () => PEARL);
  b.ellipsoid([0.08, 0.84, -0.02], [0.055, 0.17, 0.045], 0.036, () => mix3(PEARL, BLUSH, 0.4));
  b.ellipsoid([-0.065, 0.58, 0.16], [0.026, 0.028, 0.022], 0.022, () => DARKKEY);
  b.ellipsoid([0.065, 0.58, 0.16], [0.026, 0.028, 0.022], 0.022, () => DARKKEY);
  b.ellipsoid([0.24, 0.36, 0.14], [0.075, 0.095, 0.075], 0.032, () => ({ c: [1.0, 0.88, 0.52], e: 2.2 }));
  return b.finish();
}

// =========================================================================
// 🥕 아기자기한 당근 (먹으면 이득! 당근 5개 = 목숨 1개)
// =========================================================================
export function buildCarrot() {
  const b = createBuilder(3131);
  b.setBlock(0);
  const ORANGE = [1.0, 0.58, 0.16];
  const ORANGE_L = [1.0, 0.74, 0.30];
  // 통통한 당근 몸통 (아래로 갈수록 뾰족)
  b.ellipsoid([0, 0.24, 0], [0.155, 0.21, 0.155], 0.034, (p) => mix3(ORANGE, ORANGE_L, 0.5 + 0.5 * Math.sin(p[1] * 18 + p[0] * 9)));
  b.ellipsoid([0, 0.07, 0], [0.075, 0.11, 0.075], 0.03, () => ORANGE);
  // 몽글몽글 잎 3장
  b.ellipsoid([0, 0.52, 0], [0.045, 0.14, 0.04], 0.03, () => mix3([0.40, 0.72, 0.36], [0.62, 0.88, 0.50], 0.5));
  b.ellipsoid([-0.09, 0.48, 0.02], [0.04, 0.11, 0.035], 0.028, () => [0.52, 0.82, 0.44]);
  b.ellipsoid([0.09, 0.48, -0.02], [0.04, 0.11, 0.035], 0.028, () => [0.58, 0.86, 0.46]);
  // 귀여운 눈과 입 (정면)
  b.ellipsoid([-0.055, 0.26, 0.13], [0.022, 0.026, 0.016], 0.019, () => DARKKEY);
  b.ellipsoid([0.055, 0.26, 0.13], [0.022, 0.026, 0.016], 0.019, () => DARKKEY);
  b.ellipsoid([0, 0.18, 0.13], [0.018, 0.012, 0.014], 0.018, () => [0.85, 0.32, 0.32]);
  return b.finish();
}

// =========================================================================
// 10단계 메타데이터 (1층 설탕 정원 ~ 9층 천사의 첨탑 ~ 10층 지상 로코코 토끼굴!)
// =========================================================================
export const STAGE_INFO = [
  { id: 1,  name: "STAGE 1/10 · 설탕 정원",        subtitle: "집으로 돌아가는 첫 번째 계단",     story: "설탕성에 놀러 갔다가 밤비를 만난 토끼.\n집으로 돌아가는 길은 오직 아래층뿐입니다.\n우산 봉인을 모두 켜면 다음 층으로 가는 황금 계단이 열립니다.\n황금 계단은 직접 걸어서 내려가세요.\n황금 당근 흔적을 따라 10층 아래 내 집 토끼굴로 돌아가세요!", rainRate: 0.70, meltSpeed: 0.048, isBoss: false, isBurrow: false, startWeather: 1 },
  { id: 2,  name: "STAGE 2/10 · 피아노 건반 다리",  subtitle: "소나기 속 핑크 피아노 다리",       story: "2단계는 거대한 피아노 건반 다리입니다!\n건반을 밟으면 음표가 울리며 주변 발판이 굳습니다.", rainRate: 0.85, meltSpeed: 0.055, isBoss: false, isBurrow: false, startWeather: 1 },
  { id: 3,  name: "STAGE 3/10 · 파스텔 관 테라스",  subtitle: "함박눈이 흩날리는 고요한 층",       story: "함박눈이 내릴 때는 설탕이 천천히 녹습니다!\n길쭉한 파스텔 블루 케이크 다리를 건너 우산 봉인을 켜세요.", rainRate: 0.80, meltSpeed: 0.060, isBoss: false, isBurrow: false, startWeather: 0 },
  { id: 4,  name: "STAGE 4/10 · 하트 레이스 정원",  subtitle: "대각선으로 이어진 달콤한 섬들",     story: "점프(Space)와 설탕 대시(Shift)를 조합해\n사방으로 흩어진 하트 케이크 섬의 우산 봉인을 점화하세요!", rainRate: 0.90, meltSpeed: 0.064, isBoss: false, isBurrow: false, startWeather: 1 },
  { id: 5,  name: "STAGE 5/10 · 촛불 회랑 (중간 보스)", subtitle: "먹구름 유령이 처음 나타났습니다!", story: "벌써 절반을 내려왔습니다! 먹구름 유령의 보라색 번개 장판을 피하며\n우산 봉인 4개를 모두 켜고 6단계 계단을 여세요!", rainRate: 1.05, meltSpeed: 0.065, isBoss: true, isBurrow: false, startWeather: 2 },
  { id: 6,  name: "STAGE 6/10 · 쇼팽의 악보 다리",  subtitle: "2중 피아노 건반 코스",             story: "높낮이가 다른 피아노 건반을 리드미컬하게 밟으며\n음파로 발판을 굳히고 아래층 계단을 여세요!", rainRate: 0.95, meltSpeed: 0.068, isBoss: false, isBurrow: false, startWeather: 1 },
  { id: 7,  name: "STAGE 7/10 · 진주 아치 미로",    subtitle: "갈림길로 뻗은 파우더 블루 케이크",  story: "눈과 비가 번갈아 내리는 진주 아치층입니다.\n함박눈이 올 때 과감히 달려 우산 봉인을 켜세요!", rainRate: 1.00, meltSpeed: 0.072, isBoss: false, isBurrow: false, startWeather: 0 },
  { id: 8,  name: "STAGE 8/10 · 폭풍의 쌍둥이 탑",  subtitle: "거센 폭풍우가 몰아칩니다!",         story: "폭풍우 속에서는 발판이 2.6배 빠르게 녹습니다!\n설탕 대시로 발판을 굳히며 쌍둥이 케이크 탑을 돌파하세요!", rainRate: 1.15, meltSpeed: 0.074, isBoss: true, isBurrow: false, startWeather: 2 },
  { id: 9,  name: "STAGE 9/10 · 천사의 첨탑",       subtitle: "지상 토끼굴로 내려가는 마지막 관문!", story: "드디어 지상이 바로 아래 보입니다!\n먹구름 번개를 뚫고 마지막 우산 봉인 5개를 모두 켜면\n지상 토끼굴로 내려가는 최후의 황금 계단이 열립니다!", rainRate: 1.20, meltSpeed: 0.076, isBoss: true, isBurrow: false, startWeather: 2 },
  { id: 10, name: "STAGE 10/10 · 지상 · 로코코 토끼굴", subtitle: "드디어, 내 집에 도착했습니다!",     story: "폭우를 뚫고 마침내 지상 정원에 도착했습니다!\n눈앞에 장미 덩굴과 황금 토끼 액자로 꾸며진\n따뜻한 내 집, 로코코 토끼굴이 기다리고 있어요.\n황금 당근 밭을 지나 돌계단을 올라 집 안으로 들어가세요!", rainRate: 0.55, meltSpeed: 0.0, isBoss: false, isBurrow: true, startWeather: 0 },
];

// =========================================================================
// 10단계 최종 지상 '초호화 로코코 토끼굴 성소' 빌더 (보내주신 3·7번 시안 감성 극대화!)
// =========================================================================
function buildGrandRabbitBurrow(b, addCakeBlock) {
  // 넓은 지상 잔디/장미 정원 바닥 (안전지대, y = 0.0)
  const groundId = addCakeBlock(-4.8, 4.8, -2.5, 5.2, 0.0, 0.9, [0.40, 0.50, 0.34], {
    safe: true, meltRate: 0, edgeCol: [0.29, 0.37, 0.26], topMix: 0.08,
  });
  b.setBlock(groundId);

  // 정원 너머로 펼쳐지는 어두운 설탕 풀밭 원경 (허허벌판 대신 은은한 지평선!)
  b.disc([0, -1.15, 1.2], [0, 1, 0], 13.5, 0.34, (p) => {
    const n = vn(p[0] * 0.8 + 2.0, p[2] * 0.8);
    return mix3([0.11, 0.12, 0.20], [0.25, 0.31, 0.22], n * 0.8 + 0.08);
  });

  // 정원 앞 돌길 징검다리
  for (let i = 0; i < 4; i++) {
    b.box([-0.75, 0.0, 1.4 + i * 0.85], [0.75, 0.08, 1.95 + i * 0.85], 0.075, () => mix3(STONE, CREAM, 0.35));
  }

  // 정원 입구 장미 아치 (로코코 정원 감성!)
  for (const sg of [-1, 1]) {
    b.cylinder(sg * 1.55, 0.0, 2.75, 3.35, 0.105, 0.085, 0.065, (p, n, u, v, a) => mulc(mix3(SAGE, IVORY, 0.45), 0.9 + 0.1 * Math.cos(a * 7)));
  }
  for (let i = 0; i <= 11; i++) {
    const th = (i / 11) * Math.PI;
    b.rose([Math.cos(th) * 1.55, 2.75 + Math.sin(th) * 0.8, 3.35], 0.15);
  }

  // 아치 양옆 따뜻한 황금 랜턴 + 발광 버섯 램프
  for (const sg of [-1, 1]) {
    b.cylinder(sg * 2.05, 0.0, 1.30, 2.55, 0.045, 0.04, 0.05, () => ({ c: GOLD, e: 0.4 }));
    b.ellipsoid([sg * 2.05, 1.46, 2.55], [0.17, 0.17, 0.17], 0.05, () => ({ c: [1.0, 0.86, 0.52], e: 1.5 }));
  }
  for (const [mx, mz] of [[-2.9, 4.2], [3.0, 4.3], [-3.4, 2.0], [3.5, 1.6]]) {
    b.cylinder(mx, 0.0, 0.22, mz, 0.05, 0.06, 0.045, () => PEARL);
    b.ellipsoid([mx, 0.28, mz], [0.20, 0.12, 0.20], 0.045, () => ({ c: [1.0, 0.62, 0.78], e: 0.9 }));
  }

  // 설탕꽃 나무 두 그루가 정원을 부드럽게 감쌉니다.
  for (const sg of [-1, 1]) {
    b.cylinder(sg * 4.15, 0.0, 2.0, -2.0, 0.16, 0.12, 0.09, () => mix3(CARAMEL, WOOD, 0.35));
    b.ellipsoid([sg * 4.15, 2.72, -2.0], [1.05, 0.92, 1.05], 0.085, (p) => {
      const n = vn(p[0] * 4.5 + 3.0, p[1] * 4.5 + p[2] * 4.5);
      return mix3(ROSE, BLUSH, n * 0.85);
    });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      b.ellipsoid([sg * 4.15 + Math.cos(a) * 0.72, 2.85 + Math.sin(i * 1.7) * 0.45, -2.0 + Math.sin(a) * 0.72], [0.08, 0.08, 0.08], 0.05, () => ({ c: [1.0, 0.9, 0.62], e: 0.7 }));
    }
  }

  // 앞쪽 낮은 장미 울타리 + 반딧불이
  for (let i = 0; i < 11; i++) {
    const hx = -4.2 + i * 0.84;
    b.ellipsoid([hx, 0.16, 4.85], [0.5, 0.30, 0.34], 0.09, () => mix3(SAGE, LEAF, 0.5));
    if (i % 2 === 0) b.rose([hx, 0.45, 4.85], 0.16);
  }
  for (const [fx, fy, fz] of [[-3.6, 1.1, 3.6], [-2.4, 1.9, 2.2], [2.6, 1.3, 3.8], [3.6, 2.0, 1.2], [-4.0, 2.2, 0.6], [4.0, 1.6, 2.8]]) {
    b.ellipsoid([fx, fy, fz], [0.07, 0.07, 0.07], 0.045, () => ({ c: [1.0, 0.91, 0.64], e: 1.7 }));
  }

  // 거대 로코코 토끼굴 저택 본체 (z = -2.2 .. 0.3, y = 0 .. 4.3)
  // 아이보리·블러시 스투코 외벽
  b.box([-2.4, 0.0, -2.2], [2.4, 4.1, 0.25], 0.075, (p, n) => {
    const tex = 0.93 + 0.09 * vn(p[0] * 7 + p[2] * 7, p[1] * 7);
    if (p[1] > 3.82 || p[1] < 0.22) return mulc(CREAM, tex);
    return mulc(mix3(IVORY, BLUSH, 0.32), tex);
  });

  // 상단 바로크 크라운 장식 + 양쪽 작은 첨탑 (3번 시안!)
  for (const sg of [-1, 1]) {
    b.cylinder(sg * 2.15, 4.1, 4.85, -0.2, 0.32, 0.28, 0.07, () => IVORY);
    b.cylinder(sg * 2.15, 4.85, 5.65, -0.2, 0.38, 0.04, 0.068, (p, n, u, v) => mix3(POWDER, BLUSH, v * 0.45));
    b.ellipsoid([sg * 2.15, 5.68, -0.2], [0.09, 0.09, 0.09], 0.045, () => GOLD);
  }

  // 정면 4개의 플루티드(세로 홈) 아이보리 기둥 (7번 시안!)
  for (const cx of [-2.15, -1.08, 1.08, 2.15]) {
    b.cylinder(cx, 0.08, 3.95, 0.32, 0.16, 0.15, 0.055, (p, n, u, v, a) => mulc(IVORY, 0.92 + 0.08 * Math.cos(a * 8)));
    b.box([cx - 0.22, 3.85, 0.14], [cx + 0.22, 4.12, 0.50], 0.055, () => mix3(CREAM, GOLD, 0.35));
    b.box([cx - 0.22, 0.0, 0.14], [cx + 0.22, 0.22, 0.50], 0.055, () => CREAM);
  }

  // 문 위 황금 리본 몰딩 & 양쪽 금장 벽초
  b.box([-1.02, 2.02, 0.28], [1.02, 2.15, 0.45], 0.05, () => GOLD);
  for (const sg of [-1, 1]) {
    b.cylinder(sg * 0.98, 1.55, 1.95, 0.44, 0.055, 0.045, 0.04, () => GOLD);
    b.ellipsoid([sg * 0.98, 1.99, 0.44], [0.09, 0.12, 0.09], 0.04, () => ({ c: [1.0, 0.84, 0.48], e: 1.1 }));
  }

  // 중앙 아치형 토끼굴 입구 + 활짝 열린 나무 양문 + 황금빛 따뜻한 내부!!
  // 아치 프레임 (아이보리 석고)
  b.box([-0.92, 0.0, 0.18], [0.92, 2.05, 0.42], 0.052, (p) => {
    // 아치 모양으로 열린 문 안쪽 (따뜻한 앰버빛이 쏟아져 나오는 아늑한 토끼굴!)
    const halfW = 0.66 - Math.max(0, p[1] - 0.95) * 0.42;
    if (Math.abs(p[0]) < halfW && p[1] < 1.86) {
      const glow = 1.0 - Math.hypot(p[0], (p[1] - 0.85) * 0.7) * 0.5;
      return { c: [1.0, 0.72, 0.40], e: 0.55 + glow * 0.6 };
    }
    return CREAM;
  });
  // 양쪽으로 활짝 열린 원목 문짝 2개 + 황금 손잡이
  for (const sg of [-1, 1]) {
    b.box([sg * 0.74 - 0.06, 0.08, 0.36], [sg * 0.74 + 0.06, 1.80, 0.95], 0.052, () => WOOD);
    b.ellipsoid([sg * 0.74, 0.88, 0.88], [0.05, 0.05, 0.05], 0.03, () => GOLD);
  }

  // 문 앞 3단 돌계단 + 양옆 앤티크 석조 화분 & 장미 꽃다발 (7번 시안!)
  for (let s = 0; s < 3; s++) {
    const sy = (2 - s) * 0.12 + 0.12;
    const sz0 = 0.35 + s * 0.30;
    const sw = 0.88 + s * 0.10;
    b.box([-sw, 0.0, sz0], [sw, sy, sz0 + 0.32], 0.06, (p) => mulc(mix3(STONE, CARAMEL, 0.45), 0.86 + 0.08 * vn(p[0] * 10, p[2] * 10)));
  }
  for (const sg of [-1, 1]) {
    const ux = sg * 1.38, uz = 0.92;
    b.cylinder(ux, 0.0, 0.52, uz, 0.22, 0.30, 0.055, () => STONE);
    b.rose([ux, 0.62, uz], 0.22);
    b.rose([ux - sg * 0.16, 0.58, uz + 0.14], 0.16);
    b.rose([ux + sg * 0.14, 0.56, uz - 0.12], 0.16);
  }

  // 문 위 실크 리본 & 초호화 황금 바로크 카메오 토끼 초상화 (3·7번 시안의 핵심!)
  b.bow([0, 2.24, 0.44], 0.36, BLUSH);
  const cx = 0, cy = 3.12, cz = 0.40;
  for (let i = 0; i < 36; i++) {
    const th = (i / 36) * Math.PI * 2;
    const bulge = 1 + 0.16 * Math.cos(th * 8);
    b.ellipsoid([cx + Math.cos(th) * 0.56, cy + Math.sin(th) * 0.72, cz], [0.09 * bulge, 0.09 * bulge, 0.075], 0.042, () => GOLD);
  }
  b.ellipsoid([cx, cy, cz - 0.02], [0.48, 0.64, 0.04], 0.048, () => mix3(IVORY, CARAMEL, 0.18));
  // 액자 속 귀여운 토끼 부조!
  b.ellipsoid([cx, cy - 0.08, cz + 0.05], [0.22, 0.25, 0.10], 0.04, () => CARAMEL);
  b.ellipsoid([cx - 0.10, cy + 0.25, cz + 0.05], [0.07, 0.24, 0.06], 0.036, () => CARAMEL);
  b.ellipsoid([cx + 0.10, cy + 0.25, cz + 0.05], [0.07, 0.24, 0.06], 0.036, () => mix3(CARAMEL, BLUSH, 0.35));
  b.ellipsoid([cx, cy - 0.34, cz + 0.05], [0.20, 0.10, 0.08], 0.04, () => PEARL);
  b.ellipsoid([cx - 0.08, cy - 0.03, cz + 0.14], [0.035, 0.035, 0.035], 0.022, () => DARKKEY);
  b.ellipsoid([cx + 0.08, cy - 0.03, cz + 0.14], [0.035, 0.035, 0.035], 0.022, () => DARKKEY);

  // 양쪽 쉬폰 커튼 창문 (따뜻한 촛불 빛!)
  for (const sg of [-1, 1]) {
    const wx = sg * 1.62;
    b.box([wx - 0.36, 1.55, 0.18], [wx + 0.36, 2.75, 0.36], 0.05, (p) => {
      const dx = Math.abs(p[0] - wx);
      if (dx > 0.29 || p[1] < 1.63 || p[1] > 2.67) return CREAM;
      if (dx > 0.16) return PEARL; // 커튼
      return { c: [1.0, 0.88, 0.62], e: 0.95 };
    });
  }

  // 건물 전체를 감싸는 장미 덩굴 & 지붕 위 핑크 날개 작은 새 (7번 시안!)
  const vineSpots = [
    [-2.2, 1.2, 0.45], [-2.2, 2.4, 0.45], [-2.0, 3.7, 0.45],
    [2.2, 1.2, 0.45],  [2.2, 2.4, 0.45],  [2.0, 3.7, 0.45],
    [-1.0, 3.9, 0.45], [1.0, 3.9, 0.45],  [0.0, 4.15, 0.40],
  ];
  for (const [rx, ry, rz] of vineSpots) b.rose([rx, ry, rz], 0.20);

  // 지붕 위 작은 새
  const bx = 0.95, by = 4.28, bz = 0.18;
  b.ellipsoid([bx, by, bz], [0.22, 0.15, 0.14], 0.04, () => PEARL);
  b.ellipsoid([bx - 0.20, by + 0.11, bz], [0.12, 0.12, 0.10], 0.036, () => PEARL);
  b.ellipsoid([bx - 0.32, by + 0.10, bz], [0.07, 0.035, 0.035], 0.025, () => GOLD);
  b.ellipsoid([bx + 0.11, by + 0.19, bz - 0.06], [0.22, 0.16, 0.055], 0.04, () => ROSE);
}

// =========================================================================
// 10개 층의 서로 다른 대표 장식 + 마지막 토끼굴까지 이어지는 황금 당근 흔적
// =========================================================================
function addGoldenCarrot(b, x, y, z, s) {
  b.ellipsoid([x, y + 0.34 * s, z], [0.16 * s, 0.36 * s, 0.16 * s], 0.035, () => ({ c: [1.0, 0.62, 0.22], e: 0.25 }));
  for (const sg of [-1, 1]) {
    b.ellipsoid([x + sg * 0.1 * s, y + 0.72 * s, z], [0.055 * s, 0.17 * s, 0.045 * s], 0.03, () => ({ c: [0.55, 0.85, 0.45], e: 0.12 }));
  }
}

function addStageDecor(b, i, addCakeBlock) {
  const x = -7.2, z = 0, y = 0.0;
  // 대표 장식이 허공에 뜬 것처럼 보이지 않도록,
  // 장식 아래에 작은 '떠 있는 설탕 섬'을 받침으로 깔아 줍니다.
  b.disc([x, y - 0.03, z], [0, 1, 0], 1.65, 0.16, (p) => {
    const n = vn(p[0] * 3.4 + 5.0, p[2] * 3.4 + 2.0);
    return mix3(mix3(IVORY, BLUSH, 0.42), mix3(CREAM, POWDER, 0.28), n * 0.7);
  });
  // 둥근 '설탕 섬'은 눈에 보이는 그대로 밟고 올라설 수 있어야 합니다.
  // 장식만 있고 충돌이 없으면, 섬 위로 내려서는 순간 허공으로 떨어져 목숨을 잃습니다.
  // (원형은 두 개의 겹친 발판으로 근사합니다)
  if (addCakeBlock) {
    const islandOpts = { safe: true, meltRate: 0, edgeCol: CREAM, emissive: 0.05, topMix: 0.16 };
    const islandCol = mix3(IVORY, BLUSH, 0.42);
    addCakeBlock(x - 1.45, x + 1.45, z - 0.95, z + 0.95, y - 0.03, 0.55, islandCol, islandOpts);
    addCakeBlock(x - 0.95, x + 0.95, z - 1.45, z + 1.45, y - 0.03, 0.55, islandCol, islandOpts);
  }
  b.ellipsoid([x, y - 0.66, z], [1.5, 0.66, 1.5], 0.2, (p) => {
    const n = vn(p[0] * 4.2, p[1] * 4.2 + p[2] * 4.2);
    return mix3(mix3(CREAM, CARAMEL, 0.30), mix3(ROSE, BLUSH, 0.45), n * 0.6);
  });
  if (i === 0) {
    // 1층: 로즈 컵케이크 분수
    b.cylinder(x, y, y + 1.1, z, 0.85, 0.6, 0.06, () => mix3(ROSE, CREAM, 0.3));
    b.cylinder(x, y + 1.1, y + 1.45, z, 0.6, 0.9, 0.06, () => mix3(CREAM, BLUSH, 0.3));
    b.ellipsoid([x, y + 1.55, z], [1.0, 0.32, 1.0], 0.07, () => BLUSH);
    b.rose([x, y + 1.9, z], 0.36);
  } else if (i === 1) {
    // 2층: 거대한 메트로놈
    b.box([x - 0.5, y, z - 0.32], [x + 0.5, y + 1.55, z + 0.32], 0.06, () => mix3(WOOD, ROSE, 0.25));
    b.box([x - 0.05, y + 0.35, z + 0.18], [x + 0.05, y + 1.45, z + 0.28], 0.04, () => DARKKEY);
    b.ellipsoid([x, y + 1.72, z], [0.32, 0.22, 0.22], 0.05, () => GOLD);
  } else if (i === 2) {
    // 3층: 파스텔 거울 아치
    for (const sg of [-1, 1]) b.cylinder(x + sg * 0.75, y, y + 1.55, z, 0.13, 0.1, 0.05, () => mix3(CREAM, POWDER, 0.35));
    b.ellipsoid([x, y + 1.62, z], [0.95, 0.24, 0.24], 0.05, () => mix3(CREAM, PEARL, 0.4));
    b.ellipsoid([x, y + 0.9, z], [0.5, 0.7, 0.5], 0.04, () => ({ c: [0.86, 0.93, 0.98], e: 0.35 }));
  } else if (i === 3) {
    // 4층: 하트 케이크 탑
    for (let k = 0; k < 3; k++) b.cylinder(x, y + k * 0.5, y + k * 0.5 + 0.42, z, 0.9 - k * 0.2, 0.8 - k * 0.2, 0.06, () => mix3(ROSE, IVORY, 0.15 + k * 0.25));
    b.ellipsoid([x, y + 1.8, z], [0.34, 0.3, 0.3], 0.05, () => ROSE);
  } else if (i === 4) {
    // 5층: 촛불 회랑의 대형 촛대
    b.cylinder(x, y, y + 2.0, z, 0.22, 0.1, 0.05, () => GOLD);
    for (const [dx, dz, h] of [[-0.6, 0, 1.2], [0.6, 0, 1.35], [0, 0.55, 1.5]]) {
      b.cylinder(x + dx, y, y + h, z + dz, 0.07, 0.05, 0.04, () => IVORY);
      b.ellipsoid([x + dx, y + h + 0.12, z + dz], [0.14, 0.22, 0.14], 0.04, () => ({ c: [1.0, 0.82, 0.45], e: 1.5 }));
    }
  } else if (i === 5) {
    // 6층: 거대한 축음기
    b.box([x - 0.7, y, z - 0.5], [x + 0.7, y + 0.55, z + 0.5], 0.06, () => WOOD);
    b.cylinder(x, y + 0.55, y + 0.8, z, 0.3, 0.06, 0.05, () => GOLD);
    b.ellipsoid([x, y + 1.35, z], [0.85, 0.55, 0.85], 0.06, () => mix3(GOLD, ROSE, 0.25));
    b.ellipsoid([x, y + 1.35, z], [0.35, 0.2, 0.35], 0.04, () => DARKKEY);
  } else if (i === 6) {
    // 7층: 진주 아치
    for (const sg of [-1, 1]) b.cylinder(x + sg * 0.85, y, y + 1.7, z, 0.09, 0.07, 0.05, () => PEARL);
    for (let k = 0; k <= 8; k++) {
      const th = (k / 8) * Math.PI;
      b.ellipsoid([x + Math.cos(th) * 0.85, y + 1.7 + Math.sin(th) * 0.65, z], [0.09, 0.09, 0.09], 0.04, () => PEARL);
    }
  } else if (i === 7) {
    // 8층: 폭풍의 쌍둥이 탑
    for (const sg of [-1, 1]) {
      b.cylinder(x + sg * 0.7, y, y + 2.0, z, 0.35, 0.22, 0.06, () => mix3(POWDER, IVORY, 0.25));
      b.ellipsoid([x + sg * 0.7, y + 2.05, z], [0.4, 0.18, 0.4], 0.05, () => GOLD);
    }
  } else if (i === 8) {
    // 9층: 천사의 첨탑
    b.cylinder(x, y, y + 2.5, z, 0.16, 0.02, 0.05, () => mix3(GOLD, IVORY, 0.45));
    b.ellipsoid([x, y + 2.6, z], [0.2, 0.2, 0.2], 0.05, () => ({ c: [1.0, 0.9, 0.6], e: 1.2 }));
    for (const sg of [-1, 1]) b.ellipsoid([x + sg * 0.45, y + 1.8, z], [0.4, 0.12, 0.2], 0.04, () => PEARL);
  } else {
    // 10층: 거대한 황금 당근 + 토끼굴 당근 밭
    b.ellipsoid([x, y + 1.0, z], [0.7, 1.1, 0.7], 0.05, () => ({ c: [1.0, 0.6, 0.2], e: 0.3 }));
    for (const sg of [-1, 1]) b.ellipsoid([x + sg * 0.3, y + 2.15, z], [0.22, 0.6, 0.18], 0.04, () => ({ c: [0.45, 0.8, 0.4], e: 0.15 }));
    addGoldenCarrot(b, 2.4, 0.1, 4.0, 0.7);
    addGoldenCarrot(b, 3.1, 0.1, 3.4, 0.5);
    addGoldenCarrot(b, 3.6, 0.1, 4.4, 0.45);
  }
  addGoldenCarrot(b, x + 1.0, y + 0.25, z + 0.9, 0.5);
}

// =========================================================================
// 층별 계단/도착 좌표 (층마다 다른 모양을 이어 주는 공통 규칙)
// =========================================================================
function stageStartX(i) {
  if (i === 1 || i === 5) return 5.6;
  if (i === 4 || i === 7 || i === 8) return 4.9;
  return 4.1;
}
function stageCenterZ(i) {
  if (i >= 9) return 0;
  if (i === 1 || i === 4 || i === 5 || i === 7 || i === 8) return 0;
  return i % 2 === 1 ? 2.5 : -2.5;
}
function arrivalY(i) {
  if (i >= 9) return 0.0;
  if (i === 1 || i === 5) return 1.25;
  if (i === 4 || i === 7 || i === 8) return 1.15;
  return 1.75;
}

// =========================================================================
// 스테이지 빌더 (0..9 -> 1단계~10단계!)
// =========================================================================
export function buildStage(stageIdx) {
  const b = createBuilder(1000 + stageIdx * 313);
  const platforms = []; // { id, x0, x1, z0, z1, y, safe, meltRate, melt, frozenTimer, pianoFreq, isStair, visible }
  const seals = [];     // { id, x, y, z, blockId, lit }
  let nextId = 0;
  let spawn = [-3.6, 0.55, 2.6];
  let stairExit = null; // 5단 황금 설탕 계단 끝지점 { x, y, z }
  let stairPath = null; // 계단을 안전하게 걷기 위한 경사면 정보
  let burrowGate = null; // 10단계 토끼굴 문 좌표 { x, y, z }

  const addCakeBlock = (x0, x1, z0, z1, yTop, h, colMain, opts = {}) => {
    const id = nextId++;
    const { safe = false, meltRate = 1.0, pianoFreq = 0, isStair = false, isLedge = false, emissive = 0, edgeCol = CREAM, topMix = 0.25, trim = true } = opts;
    b.setBlock(id);
    b.box([x0, yTop - h, z0], [x1, yTop, z1], 0.098, (p, n, u, v) => {
      const tex = 0.92 + 0.1 * vn(p[0] * 6 + p[2] * 6, p[1] * 6);
      if (n[1] > 0.5) {
        const edge = Math.min(p[0] - x0, x1 - p[0], p[2] - z0, z1 - p[2]);
        if (trim && edge < 0.16) return { c: mulc(edgeCol, tex), e: emissive };
        return { c: mulc(mix3(colMain, edgeCol, topMix), tex), e: emissive };
      }
      if (trim && (v > 0.82 || v < 0.16)) return { c: mulc(edgeCol, tex), e: emissive };
      return { c: mulc(colMain, tex), e: emissive };
    });
    platforms.push({
      id, x0, x1, z0, z1, y: yTop, safe, meltRate, melt: 0,
      frozenTimer: safe ? 999 : 0, pianoFreq, isStair, isLedge,
      visible: isStair ? 0.0 : 1.0,
    });
    return id;
  };

  const STAIR_OFF = 2.6; // 두 계단 구간이 겹치지 않게 떨어뜨리는 거리

  // 스테이지 클리어 시 열리는 황금 계단! U자로 도는 18칸 계단입니다.
  // 모든 칸을 같은 크기로 경로 위에 배치하고, 플레이어가 직접 걸어서 내려갑니다.
  const addDescendingStairs = (startX, startY, startZ) => {
    const endY = arrivalY(stageIdx + 1) - FLOOR_H;
    const nextZ = stageCenterZ(stageIdx + 1);
    const dir = startZ <= nextZ ? -1 : 1;
    const bz = startZ + dir * STAIR_OFF;
    const run = 6.2;              // 계단 한 구간의 가로 길이
    const lx = startX + run;      // 회전 지점
    const W = 2.4;                // 계단 폭 (모든 칸 동일)
    const STEP = 0.78;            // 칸 깊이 (모든 칸 동일)
    const yMid = (startY + endY) * 0.5;
    const pts = [
      [startX + 0.05, startY, startZ],
      [lx + 0.6, yMid, startZ],
      [lx + 0.6, yMid, bz],
      [startX + 0.2, endY, bz],
    ];
    // 경로를 같은 간격으로 나눠 칸을 놓습니다. 그래서 모든 칸의 크기가 같습니다.
    const segs = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], c = pts[i + 1];
      const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
      segs.push({ a, c, len, at: total });
      total += len;
    }
    const N = Math.max(6, Math.round(total / STEP));
    const gap = total / N;
    const step = (x0, x1, z0, z1, y) =>
      addCakeBlock(x0, x1, z0, z1, y, 0.9, GOLD, {
        safe: true, meltRate: 0, isStair: true,
        emissive: 0.34, edgeCol: CREAM, topMix: 0.12,
      });
    let entryY = startY - 0.01;
    for (let k = 0; k < N; k++) {
      const d = (k + 0.5) * gap;
      let sg = segs[0];
      for (const s of segs) if (d >= s.at - 1e-6) sg = s;
      const t = Math.min(1, Math.max(0, (d - sg.at) / Math.max(sg.len, 1e-6)));
      const cx = sg.a[0] + (sg.c[0] - sg.a[0]) * t;
      const cz = sg.a[2] + (sg.c[2] - sg.a[2]) * t;
      const cy = sg.a[1] + (sg.c[1] - sg.a[1]) * t;
      if (k === 0) entryY = cy;
      // 첫 칸은 덱 높이에 맞춥니다. 참이 덱보다 낮으면 덱의 0.34 지지 여유에 걸려
      // 플레이어가 참 위 허공에 붙잡히고, 낮은 참으로 내려가지 못합니다.
      const by = k === 0 ? startY : cy;
      const alongX = Math.abs(sg.c[0] - sg.a[0]) >= Math.abs(sg.c[2] - sg.a[2]);
      const hx = alongX ? gap * 0.5 + 0.04 : W * 0.5;
      const hz = alongX ? W * 0.5 : gap * 0.5 + 0.04;
      step(cx - hx, cx + hx, cz - hz, cz + hz, by);
    }
    // 계단 입구 참: 덱 끝과 첫 칸 사이에 틈이 생기지 않도록 넓게 겹쳐 놓습니다.
    // (예전에는 이 틈으로 걸어 나가면 아래로 떨어졌습니다.)
    // 입구 참도 덱과 같은 높이로 붙입니다. 참이 낮으면 덱의 지지 여유에 걸려
    // 발이 뜨고, 참과 첫 칸 사이에서 낙하하던 문제를 없앱니다.
    addCakeBlock(startX - 1.0, startX + 0.15, startZ - W * 0.5, startZ + W * 0.5, startY - 0.01, 0.9, GOLD, {
      safe: true, meltRate: 0, emissive: 0.22, edgeCol: CREAM, topMix: 0.12,
    });
    stairExit = { x: startX + 0.15, y: startY + 0.12, z: startZ };
    stairPath = { pts, bottomY: endY };
  };

  // 다음 층에 생기는 도착 발판과, 다음 층 코스로 이어지는 ㄱ자 통로.
  // 계단 맨 아래 칸과 같은 높이에 붙어 있어 끊김 없이 걸어 나갈 수 있습니다.
  const addArrival = (u2x1, u2z0, u2z1, u2y) => {
    if (stageIdx === 0) return;
    const prevX = stageStartX(stageIdx - 1);
    const prevC = stageCenterZ(stageIdx - 1);
    const curC = stageCenterZ(stageIdx);
    const dir = prevC <= curC ? -1 : 1;
    const bz = prevC + dir * STAIR_OFF;
    const ly = u2y - 0.04;
    const nearZ = Math.max(u2z0, Math.min(u2z1, bz));
    const out = bz < u2z0 ? -1 : bz > u2z1 ? 1 : (curC >= bz ? 1 : -1);
    const col = mix3(CREAM, POWDER, 0.42);
    const opts = { safe: true, meltRate: 0, edgeCol: GOLD, emissive: 0.08, topMix: 0.12 };
    // 계단 아래 도착 발판
    addCakeBlock(prevX - 0.7, prevX + 0.7, bz - 0.8, bz + 0.8, ly, 0.5, col, opts);
    // 도착 발판 → 코스 가장자리로 이어지는 통로
    if (Math.abs(bz - nearZ) > 0.05) {
      addCakeBlock(prevX - 0.7, prevX + 0.7, Math.min(bz, nearZ), Math.max(bz, nearZ), ly, 0.5, col, opts);
    }
    const az0 = out > 0 ? nearZ : nearZ - 0.8;
    const az1 = out > 0 ? nearZ + 0.8 : nearZ;
    addCakeBlock(Math.min(u2x1, prevX - 0.7) - 0.1, Math.max(u2x1, prevX + 0.7) + 0.1, az0, az1, ly, 0.5, col, opts);
  };

  if (stageIdx === 9) {
    // -----------------------------------------------------------------
    // STAGE 10: 지상 · 초호화 로코코 토끼굴 성소!
    // -----------------------------------------------------------------
    spawn = [0.0, 0.05, 4.1];
    buildGrandRabbitBurrow(b, addCakeBlock);
    burrowGate = { x: 0.0, y: 0.35, z: 0.65 };
    addArrival(4.8, -2.5, 5.2, 0.0);
    addStageDecor(b, 9, addCakeBlock);
  } else if (stageIdx === 1) {
    // -----------------------------------------------------------------
    // STAGE 2 & 6: 피아노 건반 다리 (2중 높이 변주!)
    // -----------------------------------------------------------------
    spawn = [-4.4, 0.85, 0.0];
    const s0 = addCakeBlock(-5.4, -3.4, -1.6, 1.6, 0.8, 1.0, ROSE, { safe: true, meltRate: 0 });
    b.setBlock(s0); b.rose([-5.0, 0.85, 1.2], 0.2);

    const freqs = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77];
    const keyPlats = [];
    for (let i = 0; i < 7; i++) {
      const kx0 = -3.1 + i * 0.92, kx1 = kx0 + 0.78;
      const ky = 0.85 + (stageIdx === 5 ? Math.sin(i * 1.1) * 0.35 : (i % 2) * 0.14);
      const kz = Math.sin(i * 0.85 + stageIdx) * 0.55;
      const kid = addCakeBlock(kx0, kx1, -1.4 + kz, 1.4 + kz, ky, 0.45, PEARL, { meltRate: 1.1, pianoFreq: freqs[i] });
      keyPlats[i] = { id: kid, x: (kx0 + kx1) * 0.5, y: ky, z: kz };
      if (i !== 2 && i !== 6) {
        b.setBlock(kid);
        b.box([kx1 - 0.22, ky, -1.3 + kz], [kx1 + 0.08, ky + 0.14, -0.25 + kz], 0.09, () => DARKKEY);
      }
    }
    const u0 = addCakeBlock(-1.6, 0.4, 2.0, 3.8, 1.2, 0.85, BLUSH, { meltRate: 0.75 });
    b.umbrella(-0.6, 1.2, 2.9, u0); seals.push({ id: 0, x: -0.6, y: 1.2, z: 2.9, blockId: u0, lit: false });

    const u1 = addCakeBlock(0.2, 2.2, -3.8, -2.0, 1.35, 0.85, POWDER, { meltRate: 0.75 });
    b.umbrella(1.2, 1.35, -2.9, u1); seals.push({ id: 1, x: 1.2, y: 1.35, z: -2.9, blockId: u1, lit: false });

    const u2 = addCakeBlock(3.4, 5.5, -1.7, 1.7, 1.25, 1.1, ROSE, { meltRate: 0.65 });
    b.umbrella(4.4, 1.25, 0.0, u2); seals.push({ id: 2, x: 4.4, y: 1.25, z: 0.0, blockId: u2, lit: false });

    if (stageIdx >= 5) {
      for (const [n, ki] of [[3, 2], [4, 4]]) {
        const kp = keyPlats[ki];
        b.umbrella(kp.x, kp.y, kp.z, kp.id);
        seals.push({ id: n, x: kp.x, y: kp.y, z: kp.z, blockId: kp.id, lit: false });
      }
    }
    addArrival(5.5, -1.7, 1.7, 1.25);
    b.setBlock(s0);
    addStageDecor(b, stageIdx, addCakeBlock);
    addDescendingStairs(5.6, 1.25, 0.0);
  } else if (stageIdx === 5) {
    // -----------------------------------------------------------------
    // STAGE 6: 쇼팽의 악보 다리 — 2단 높이 변주 (계단식 피아노!)
    // -----------------------------------------------------------------
    spawn = [-4.4, 0.85, 0.0];
    const s0b = addCakeBlock(-5.4, -3.4, -1.6, 1.6, 0.8, 1.0, ROSE, { safe: true, meltRate: 0 });
    b.setBlock(s0b); b.rose([-5.0, 0.85, 1.2], 0.2);

    const freqs = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77];
    const keyPlats2 = [];
    for (let i = 0; i < 7; i++) {
      const kx0 = -3.1 + i * 0.92, kx1 = kx0 + 0.78;
      // 짝수 건반은 낮게, 홀수 건반은 높게 — 계단을 오르내리며 진행
      const ky = i % 2 === 0 ? 0.85 : 1.55;
      const kz = (i % 3 - 1) * 0.45;
      const kid = addCakeBlock(kx0, kx1, -1.4 + kz, 1.4 + kz, ky, 0.45, PEARL, { meltRate: 1.1, pianoFreq: freqs[i] });
      keyPlats2[i] = { id: kid, x: (kx0 + kx1) * 0.5, y: ky, z: kz };
      if (i !== 1 && i !== 5) {
        b.setBlock(kid);
        b.box([kx1 - 0.22, ky, -1.3 + kz], [kx1 + 0.08, ky + 0.14, -0.25 + kz], 0.09, () => DARKKEY);
      }
    }
    const u0b = addCakeBlock(-1.6, 0.4, 2.0, 3.8, 1.2, 0.85, BLUSH, { meltRate: 0.75 });
    b.umbrella(-0.6, 1.2, 2.9, u0b); seals.push({ id: 0, x: -0.6, y: 1.2, z: 2.9, blockId: u0b, lit: false });

    const u1b = addCakeBlock(0.2, 2.2, -3.8, -2.0, 1.85, 0.85, POWDER, { meltRate: 0.75 });
    b.umbrella(1.2, 1.85, -2.9, u1b); seals.push({ id: 1, x: 1.2, y: 1.85, z: -2.9, blockId: u1b, lit: false });

    const u2b = addCakeBlock(3.4, 5.5, -1.7, 1.7, 1.25, 1.1, ROSE, { meltRate: 0.65 });
    b.umbrella(4.4, 1.25, 0.0, u2b); seals.push({ id: 2, x: 4.4, y: 1.25, z: 0.0, blockId: u2b, lit: false });

    for (const [n, ki] of [[3, 2], [4, 4]]) {
      const kp = keyPlats2[ki];
      b.umbrella(kp.x, kp.y, kp.z, kp.id);
      seals.push({ id: n, x: kp.x, y: kp.y, z: kp.z, blockId: kp.id, lit: false });
    }
    addArrival(5.5, -1.7, 1.7, 1.25);
    b.setBlock(s0b);
    addStageDecor(b, stageIdx, addCakeBlock);
    addDescendingStairs(5.6, 1.25, 0.0);
  } else if (stageIdx === 4 || stageIdx === 7 || stageIdx === 8) {
    // -----------------------------------------------------------------
    // STAGE 5, 8, 9: 보스전 원형 십자 아레나 (번개 회피 + 외곽 3봉인 -> 동쪽 하강 계단!)
    // -----------------------------------------------------------------
    spawn = [-3.8, 0.85, 0.0];
    const bossOuter = stageIdx === 8 ? 4.2 : (stageIdx === 7 ? 5.0 : 4.8);
    addCakeBlock(-bossOuter, -bossOuter + 2.0, -1.3, 1.3, 0.8, 0.95, ROSE, { safe: true, meltRate: 0 });
    const cCol = stageIdx === 7 ? POWDER : (stageIdx === 8 ? ROSE : IVORY);
    const ctrHalf = stageIdx === 8 ? 1.1 : (stageIdx === 7 ? 1.8 : 1.5);
    const ctr = addCakeBlock(-ctrHalf, ctrHalf, -ctrHalf, ctrHalf, 1.25, 1.3, cCol, { safe: true, meltRate: 0 });
    b.setBlock(ctr); b.rose([0, 1.30, 0], 0.25);

    // 십자 아레나의 연결 팔은 항상 통행 가능해야 합니다. (외곽 봉인 발판이 녹아도
    // 계단으로 돌아올 길이 사라져 고립되는 것을 막습니다.)
    addCakeBlock(-2.7, -1.55, -0.9, 0.9, 1.0, 0.65, BLUSH, { safe: true, meltRate: 0 });
    addCakeBlock(1.55, 2.7, -0.9, 0.9, 1.0, 0.65, BLUSH, { safe: true, meltRate: 0 });
    const armN = addCakeBlock(-0.9, 0.9, -2.7, -1.55, 1.0, 0.65, BLUSH, { safe: true, meltRate: 0 });
    const armS = addCakeBlock(-0.9, 0.9, 1.55, 2.7, 1.0, 0.65, BLUSH, { safe: true, meltRate: 0 });
    if (stageIdx >= 4) {
      b.umbrella(0, 1.0, -2.1, armN);
      seals.push({ id: 3, x: 0, y: 1.0, z: -2.1, blockId: armN, lit: false });
    }
    if (stageIdx >= 7) {
      b.umbrella(0, 1.0, 2.1, armS);
      seals.push({ id: 4, x: 0, y: 1.0, z: 2.1, blockId: armS, lit: false });
    }

    const u0 = addCakeBlock(-1.3, 1.3, -(stageIdx === 8 ? 4.0 : 4.7), -(stageIdx === 8 ? 2.4 : 2.8), 1.15, 0.95, POWDER, { meltRate: 0.72 });
    b.umbrella(0, 1.15, -(stageIdx === 8 ? 3.2 : 3.7), u0); seals.push({ id: 0, x: 0, y: 1.15, z: -(stageIdx === 8 ? 3.2 : 3.7), blockId: u0, lit: false });

    const u1 = addCakeBlock(-1.3, 1.3, (stageIdx === 8 ? 2.4 : 2.8), (stageIdx === 8 ? 4.0 : 4.7), 1.15, 0.95, ROSE, { meltRate: 0.72 });
    b.umbrella(0, 1.15, (stageIdx === 8 ? 3.2 : 3.7), u1); seals.push({ id: 1, x: 0, y: 1.15, z: (stageIdx === 8 ? 3.2 : 3.7), blockId: u1, lit: false });

    const u2x = stageIdx === 7 ? 3.2 : (stageIdx === 8 ? 2.4 : 2.8);
    const u2 = addCakeBlock(u2x, u2x + 2.0, -1.3, 1.3, 1.15, 0.95, BLUSH, { meltRate: 0.72 });
    b.umbrella(u2x + 1.0, 1.15, 0, u2); seals.push({ id: 2, x: u2x + 1.0, y: 1.15, z: 0, blockId: u2, lit: false });

    addArrival(4.8, -1.3, 1.3, 1.15);
    b.setBlock(ctr);
    addStageDecor(b, stageIdx, addCakeBlock);
    addDescendingStairs(4.9, 1.15, 0.0);
  } else if (stageIdx === 0) {
    // -----------------------------------------------------------------
    // STAGE 1: 설탕 정원 (입문 코스)
    // -----------------------------------------------------------------
    const pal = [ROSE, BLUSH, IVORY];
    const flip = 1;
    spawn = [-3.6, 0.55, 1.4];

    const s0 = addCakeBlock(-4.8, -2.2, 1.4 - 1.1, 1.4 + 1.1, 0.5, 0.85, pal[0], { safe: true, meltRate: 0 });
    b.setBlock(s0); b.rose([-4.3, 0.55, 1.4], 0.2);

    addCakeBlock(-2.0, -0.4, 1.2 - 0.85, 1.2 + 0.85, 0.75, 0.7, pal[1], { meltRate: 0.9 });
    const p2 = addCakeBlock(-0.2, 1.4, 0.9 - 0.85, 0.9 + 0.85, 1.0, 0.75, pal[0], { meltRate: 1.0 });

    const u0 = addCakeBlock(1.7, 3.8, 1.1 - 1.0, 1.1 + 1.0, 1.15, 0.9, pal[1], { meltRate: 0.65 });
    b.umbrella(2.8, 1.15, 1.1, u0); seals.push({ id: 0, x: 2.8, y: 1.15, z: 1.1, blockId: u0, lit: false });

    addCakeBlock(1.4, 3.0, -0.9 - 0.8, -0.9 + 0.8, 1.35, 0.7, pal[2], { meltRate: 1.1 });
    const p4 = addCakeBlock(-0.9, 1.2, -1.6 - 0.9, -1.6 + 0.9, 1.55, 0.85, pal[0], { meltRate: 0.95 });

    const u1 = addCakeBlock(-4.5, -2.1, -2.3 - 1.0, -2.3 + 1.0, 1.85, 1.05, pal[0], { meltRate: 0.65 });
    b.umbrella(-3.3, 1.85, -2.3, u1); seals.push({ id: 1, x: -3.3, y: 1.85, z: -2.3, blockId: u1, lit: false });
    addCakeBlock(-2.5, -1.0, -1.8 - 0.75, -1.8 + 0.75, 1.7, 0.75, pal[1], { meltRate: 1.15 });

    const u2 = addCakeBlock(1.7, 4.0, -2.5 - 1.0, -2.5 + 1.0, 1.75, 1.0, pal[2], { meltRate: 0.7 });
    b.umbrella(2.9, 1.75, -2.5, u2); seals.push({ id: 2, x: 2.9, y: 1.75, z: -2.5, blockId: u2, lit: false });

    // 1층은 봉인 3개 (입문)
    // (4·7층 변주는 별도 분기에서 처리)

    addArrival(4.0, -2.5 - 1.0, -2.5 + 1.0, 1.75);
    b.setBlock(s0);
    addStageDecor(b, stageIdx, addCakeBlock);
    addDescendingStairs(4.1, 1.75, -2.5);
  } else if (stageIdx === 2) {
    // -----------------------------------------------------------------
    // STAGE 3: 파스텔 관 테라스 — 대각선 섬 (높이가 올라가는 대각선 경로)
    // -----------------------------------------------------------------
    const flip = 1;
    spawn = [-4.4, 0.55, 2.0];
    const pal2 = [POWDER, IVORY, BLUSH];
    const s0c = addCakeBlock(-5.0, -3.4, 1.4, 2.8, 0.5, 0.85, pal2[0], { safe: true, meltRate: 0 });
    b.setBlock(s0c); b.rose([-4.2, 0.55, 2.1], 0.2);
    addCakeBlock(-3.2, -1.8, 0.6, 1.6, 0.85, 0.7, pal2[1], { meltRate: 0.95 });
    const p2c = addCakeBlock(-1.6, 0.0, -0.2, 0.9, 1.2, 0.75, pal2[2], { meltRate: 1.0 });
    const u0c = addCakeBlock(0.2, 2.2, -1.2, 0.0, 1.5, 0.9, pal2[0], { meltRate: 0.65 });
    b.umbrella(1.2, 1.5, -0.6, u0c); seals.push({ id: 0, x: 1.2, y: 1.5, z: -0.6, blockId: u0c, lit: false });
    addCakeBlock(1.8, 3.4, -2.4, -1.2, 1.75, 0.8, pal2[1], { meltRate: 1.1 });
    const u1c = addCakeBlock(0.4, 2.4, -3.6, -2.4, 1.85, 1.0, pal2[2], { meltRate: 0.6 });
    b.umbrella(1.4, 1.85, -3.0, u1c); seals.push({ id: 1, x: 1.4, y: 1.85, z: -3.0, blockId: u1c, lit: false });
    const u2c = addCakeBlock(3.0, 4.6, -3.2, -2.0, 1.75, 0.9, pal2[0], { meltRate: 0.7 });
    b.umbrella(3.8, 1.75, -2.6, u2c); seals.push({ id: 2, x: 3.8, y: 1.75, z: -2.6, blockId: u2c, lit: false });
    addArrival(4.6, -3.2, -2.0, 1.75);
    b.setBlock(s0c);
    addStageDecor(b, stageIdx, addCakeBlock);
    addDescendingStairs(4.1, 1.75, -2.5);
  } else if (stageIdx === 3) {
    // -----------------------------------------------------------------
    // STAGE 4: 하트 레이스 정원 — L자 복도 (가로→세로 꺾임)
    // -----------------------------------------------------------------
    const flip = -1;
    spawn = [-4.4, 0.55, -1.4];
    const pal3 = [ROSE, BLUSH, IVORY];
    const s0d = addCakeBlock(-4.8, -2.2, -2.0, -0.8, 0.5, 0.85, pal3[0], { safe: true, meltRate: 0 });
    b.setBlock(s0d); b.rose([-4.3, 0.55, -1.4], 0.2);
    addCakeBlock(-2.0, -0.4, -2.0, -0.8, 0.75, 0.7, pal3[1], { meltRate: 0.9 });
    const p2d = addCakeBlock(-0.2, 1.4, -2.0, -0.8, 1.0, 0.75, pal3[2], { meltRate: 1.0 });
    const u0d = addCakeBlock(1.7, 3.8, -2.0, -0.8, 1.15, 0.9, pal3[0], { meltRate: 0.65 });
    b.umbrella(2.8, 1.15, -1.4, u0d); seals.push({ id: 0, x: 2.8, y: 1.15, z: -1.4, blockId: u0d, lit: false });
    // 세로 구간
    addCakeBlock(1.7, 3.0, 0.4, 1.6, 1.35, 0.7, pal3[1], { meltRate: 1.1 });
    const p4d = addCakeBlock(1.7, 3.0, 1.8, 3.0, 1.55, 0.85, pal3[2], { meltRate: 0.95 });
    const u1d = addCakeBlock(1.4, 3.6, 2.2, 3.4, 1.75, 1.0, pal3[0], { meltRate: 0.7 });
    b.umbrella(2.5, 1.75, 2.8, u1d); seals.push({ id: 1, x: 2.5, y: 1.75, z: 2.8, blockId: u1d, lit: false });
    const u2d = addCakeBlock(-0.6, 1.6, 1.4, 2.6, 1.85, 1.05, pal3[1], { meltRate: 0.65 });
    b.umbrella(0.5, 1.85, 2.0, u2d); seals.push({ id: 2, x: 0.5, y: 1.85, z: 2.0, blockId: u2d, lit: false });
    // 4번째 봉인 (idx3 >= 3)
    b.umbrella(0.6, 1.0, -1.4, p2d);
    seals.push({ id: 3, x: 0.6, y: 1.0, z: -1.4, blockId: p2d, lit: false });
    addArrival(3.6, 2.2, 3.4, 1.75);
    b.setBlock(s0d);
    addStageDecor(b, stageIdx, addCakeBlock);
    addDescendingStairs(4.1, 1.75, 2.5);
  } else {
    // -----------------------------------------------------------------
    // STAGE 7: 진주 아치 미로 — 여러 갈래 분기 + 5봉인
    // -----------------------------------------------------------------
    const flip = 1;
    spawn = [-3.6, 0.55, 1.4];
    const pal4 = [POWDER, IVORY, BLUSH];
    const s0e = addCakeBlock(-4.8, -2.2, 0.8, 2.0, 0.5, 0.85, pal4[0], { safe: true, meltRate: 0 });
    b.setBlock(s0e); b.rose([-4.3, 0.55, 1.4], 0.2);
    // 세 갈래 분기
    addCakeBlock(-2.0, -0.4, 0.8, 2.0, 0.75, 0.7, pal4[1], { meltRate: 0.9 });
    const p2e = addCakeBlock(-0.2, 1.4, 0.8, 2.0, 1.0, 0.75, pal4[0], { meltRate: 1.0 });
    addCakeBlock(-2.5, -1.0, -1.6, -0.4, 1.2, 0.7, pal4[2], { meltRate: 1.05 });
    // x1을 -2.6 -> -2.4로 넓혀 옆 갈래 발판(x0=-2.5)과 겹치게 합니다.
    // (0.1 틈 + 0.15 단차라 걸어서 건널 때 발이 걸려 떨어지던 구간입니다)
    const p4e = addCakeBlock(-4.0, -2.4, -2.4, -1.2, 1.35, 0.8, pal4[1], { meltRate: 0.95 });
    const u0e = addCakeBlock(1.7, 3.8, 0.8, 2.0, 1.15, 0.9, pal4[2], { meltRate: 0.65 });
    b.umbrella(2.8, 1.15, 1.4, u0e); seals.push({ id: 0, x: 2.8, y: 1.15, z: 1.4, blockId: u0e, lit: false });
    addCakeBlock(1.4, 3.0, -0.9, 0.3, 1.35, 0.7, pal4[0], { meltRate: 1.1 });
    const u1e = addCakeBlock(-4.5, -2.1, -2.8, -1.6, 1.85, 1.05, pal4[0], { meltRate: 0.65 });
    b.umbrella(-3.3, 1.85, -2.2, u1e); seals.push({ id: 1, x: -3.3, y: 1.85, z: -2.2, blockId: u1e, lit: false });
    addCakeBlock(-2.5, -1.0, -2.2, -1.0, 1.7, 0.75, pal4[1], { meltRate: 1.15 });
    const u2e = addCakeBlock(1.7, 4.0, -2.8, -1.6, 1.75, 1.0, pal4[2], { meltRate: 0.7 });
    b.umbrella(2.9, 1.75, -2.2, u2e); seals.push({ id: 2, x: 2.9, y: 1.75, z: -2.2, blockId: u2e, lit: false });
    b.umbrella(0.6, 1.0, 1.4, p2e);
    seals.push({ id: 3, x: 0.6, y: 1.0, z: 1.4, blockId: p2e, lit: false });
    b.umbrella(-3.3, 1.35, -1.8, p4e);
    seals.push({ id: 4, x: -3.3, y: 1.35, z: -1.8, blockId: p4e, lit: false });
    addArrival(4.0, -2.8, -1.6, 1.75);
    b.setBlock(s0e);
    addStageDecor(b, stageIdx, addCakeBlock);
    addDescendingStairs(4.1, 1.75, -2.5);
  }

  // 🥕 당근: 코스 발판 위 + 둥근 '설탕 섬' 위에 아기자기하게 놓습니다.
  // (봉인·토끼굴 문과 겹치지 않게 조금 떨어뜨립니다)
  const carrots = [];
  const spotFree = (cx, cz) =>
    seals.every((s) => Math.hypot(s.x - cx, s.z - cz) > 1.7) &&
    Math.hypot(cx - spawn[0], cz - spawn[2]) > 2.2 &&
    (!burrowGate || Math.hypot(burrowGate.x - cx, burrowGate.z - cz) > 1.6);
  const cands = platforms.filter((p) => !p.isStair && p.x0 > -5.5 && p.x1 - p.x0 > 0.9 && p.z1 - p.z0 > 0.9);
  let picked = 0;
  for (let k = 0; k < cands.length && picked < 4; k += 2) {
    const p = cands[k];
    const cx = (p.x0 + p.x1) * 0.5, cz = (p.z0 + p.z1) * 0.5;
    if (!spotFree(cx, cz)) continue;
    carrots.push({ x: cx, y: p.y + 0.55, z: cz });
    picked++;
  }
  // 둥근 섬 위 당근 3개 (장식 바깥 가장자리)
  for (const [ix, iz] of [[-8.42, 0.62], [-8.32, -0.72], [-5.98, 0.34]]) {
    carrots.push({ x: ix, y: 0.52, z: iz });
  }

  return {
    mesh: b.finish(),
    platforms,
    seals,
    carrots,
    spawn,
    stairExit,
    stairPath,
    burrowGate,
    info: STAGE_INFO[stageIdx],
  };
}

// =========================================================================
// 10개 층을 실제로 위아래로 쌓아 하나의 탑으로 만듭니다.
// 각 층의 y = -i * FLOOR_H. 황금 계단이 다음 층 발코니까지 실제로 이어집니다.
// =========================================================================
export function buildTower() {
  const floors = [];
  const allCarrots = [];
  let idBase = 0;
  for (let i = 0; i < STAGE_INFO.length; i++) {
    const f = buildStage(i);
    const yOff = -i * FLOOR_H;
    for (let k = 0; k < f.mesh.pos.length; k += 3) f.mesh.pos[k + 1] += yOff;
    for (let k = 0; k < f.mesh.meta.length; k += 4) f.mesh.meta[k + 1] += idBase;
    for (const p of f.platforms) { p.id += idBase; p.y += yOff; p.floor = i; }
    for (const s of f.seals) { s.blockId += idBase; s.y += yOff; s.floor = i; }
    for (const c of f.carrots) { c.y += yOff; c.floor = i; c.taken = false; allCarrots.push(c); }
    f.spawn[1] += yOff;
    if (f.stairExit) f.stairExit.y += yOff;
    if (f.stairPath) {
      for (const pt of f.stairPath.pts) pt[1] += yOff;
      f.stairPath.bottomY += yOff;
    }
    if (f.burrowGate) f.burrowGate.y += yOff;
    floors.push(f);
    idBase += f.platforms.length;
  }

  let posLen = 0, total = 0;
  for (const f of floors) { posLen += f.mesh.pos.length; total += f.mesh.count; }
  if (idBase > 512) throw new Error("too many sugar blocks: " + idBase);

  const pos = new Float32Array(posLen);
  const nor = new Float32Array(posLen);
  const col = new Float32Array(posLen);
  const meta = new Float32Array(total * 4);
  let o = 0, mo = 0;
  for (const f of floors) {
    pos.set(f.mesh.pos, o); nor.set(f.mesh.nor, o); col.set(f.mesh.col, o);
    meta.set(f.mesh.meta, mo);
    o += f.mesh.pos.length; mo += f.mesh.meta.length;
  }

  return {
    mesh: { pos, nor, col, meta, count: total },
    floors,
    platforms: floors.flatMap((f) => f.platforms),
    seals: floors.flatMap((f) => f.seals),
    carrots: allCarrots,
    blockCount: idBase,
  };
}
