// 집으로 가는 설탕성 · 6개 테마, 30층의 설탕 탑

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

// Append the tower directly to typed buffers. No intermediate array of
// 30 complete meshes, and no second copy of each channel at merge time.
function meshBuffer(capacity) {
  const data = { count: 0 };
  const channels = { pos: 3, nor: 3, col: 3, meta: 4 };
  function reserve(n) {
    for (const [key, stride] of Object.entries(channels)) {
      const values = new Float32Array(n * stride);
      if (data[key]) values.set(data[key]);
      data[key] = values;
    }
  }
  reserve(capacity);
  data.grow = () => reserve(Math.ceil(data.count * 1.25));
  data.slice = (first) => {
    const view = { count: data.count - first };
    for (const [key, stride] of Object.entries(channels))
      view[key] = data[key].subarray(first * stride, data.count * stride);
    return view;
  };
  return data;
}

function createBuilder(seed = 2026, data = meshBuffer(4096)) {
  const rnd = mulberry32(seed);
  const first = data.count;
  let curBlock = 0;
  const add = (p, n, c, r, e = 0, blk = curBlock) => {
    const k = data.count;
    if (k * 3 === data.pos.length) data.grow();
    const j = k * 3, m = k * 4;
    const {pos, nor, col, meta} = data;
    pos[j] = p[0]; pos[j + 1] = p[1]; pos[j + 2] = p[2];
    nor[j] = n[0]; nor[j + 1] = n[1]; nor[j + 2] = n[2];
    col[j] = c[0]; col[j + 1] = c[1]; col[j + 2] = c[2];
    meta[m] = r; meta[m + 1] = blk; meta[m + 2] = e; meta[m + 3] = rnd();
    data.count++;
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
    add, box, disc, cylinder, ellipsoid, rose, bow, umbrella,
    setBlock(id) { curBlock = id; },
    finish() { return data.slice(first); },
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
// 🥕 아기자기한 당근 (먹으면 이득! 당근 3개 = 목숨 1개)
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
// Each cell is a hand-placed pad. A–E run west to east, 1–5 north to south.
// + carrot, * parasol, k key, j jelly, i ice, f flow, b bridge, p press, r rest.
// Revisiting a cell denotes a return via the same pad, not a duplicate platform.
const chapters = [
  // Difficulty, par seconds, landmark, weather, wind, collection route, Korean and English captions.
  [1, 32, 0, 0, 0, "A3 B3+ C3+ D3+ E3*",
    "장미 설탕길|첫 우산까지 곧장|우산을 펴면 집으로 가는 황금 계단이 열려요.",
    "Rose Sugar Walk|One little parasol|Open the parasol to reveal the golden stairs home."],
  [2, 23, 3, 1, 0, "A4 B4+ C4* C3+ C2r D2+ E2*",
    "딸기 모퉁이|분홍 길에서 한 번 꺾기|딸기 냄새다. 집에선 지금쯤 잼을 끓이고 있을 텐데.",
    "Strawberry Bend|Turn at the pink corner|Strawberries! It must be jam-making time at home."],
  [3, 25, 2, 0, 0, "A5 B4+ C3* D2+ C1* D1+ E1r",
    "거울 테라스|눈 내리는 사선길|거울 속 작은 발자국. 눈이 오면 설탕도 천천히 녹아요.",
    "Mirror Terrace|A diagonal in the snow|Little tracks in the mirror. Snow slows the melting."],
  [4, 29, 6, 1, 0, "A2 B2+ C2 D2* D3+ C4 B4* C4 D4+ E4*",
    "진주 숨바꼭질|돌아오는 길을 기억해|진주 뒤에 숨던 날, 엄마는 긴 귀부터 찾았지.",
    "Pearl Hideaway|Remember the way back|Mum always found my ears first, even behind the pearls."],
  [5, 31, 4, 1, 0, "A3 B3+ C3r C2 C1* C2 C3 C4+ C5* D4+ E3*",
    "세 개의 촛불|가운데 쉼터에서 양쪽으로|세 촛불을 다 켜면 저 아래서도 날 볼 수 있을까?",
    "Three Candles|Branch from the middle|If I light all three candles, will they see me from home?"],

  [2, 22, 1, 0, 0, "A3 B3k+ C3* D3k+ D4+ E4*",
    "첫 음|건반이 오를 때 건너기|건반을 밟으면 짧은 종소리와 함께 설탕이 굳어요.",
    "First Note|Step on a rising key|Each chime briefly hardens the sugar nearby."],
  [4, 25, 5, 1, 0, "A2 B2k C2+ C3* B4+ C4k D4* D3+ E2k",
    "종이 악보|두 줄 사이를 오가며|비가 번진 악보에도 동생이 그린 토끼는 남아 있어.",
    "Paper Score|Cross between two lines|Rain blurred the notes, but my sister’s bunny is still there."],
  [5, 28, 1, 1, 0, "A4 B3k C2+ B1* C2 D2k E2+ D3* C4k D5+ E5*",
    "메트로놈 정원|높은 음에서 방향 바꾸기|똑, 딱. 한 발씩 내딛으면 무서운 빗소리도 박자가 돼.",
    "Clockwork Garden|Turn on the high note|Tick, tock. One step at a time, the rain turns into a beat."],
  [3, 25, 6, 0, 0, "A1 B1+ C1k D1* D2+ D3k C3+ D3 E3*",
    "눈의 간주곡|느린 건반 옆 짧은 샛길|옆길에서 잠깐 쉬어 가자. 우리 집 지붕도 하얘졌을까?",
    "Snow Interlude|A quiet side path|A moment to breathe. Is our roof white too?"],
  [6, 33, 5, 1, 0, "A3 B3k C3r B2+ C1* D2k E3* D4+ C5* B4k C3 D3+ E4*",
    "빗방울 사중주|네 우산을 잇는 순환로|네 개의 종이 함께 울려. 식탁에 놓인 네 잔처럼.",
    "Raindrop Quartet|A loop of four parasols|Four bells together, like our four cups at the table."],

  [3, 24, 3, 0, 0, "A4 B4j C4+ D3* D2j C2+ D1+ E1*",
    "복숭아 푸딩|젤리 위에서 높이 점프|분홍 젤리에서 뛰면 귀가 구름에 닿을 것 같아!",
    "Peach Pudding|Jump higher from jelly|Jump on pink jelly and my ears almost brush the clouds!"],
  [4, 26, 2, 1, 0, "A3 B3i C3+ D3r D2* C1+ B2* C3 D4i E5+ E4*",
    "얼음 거울|미끄러지기 전에 멈추기|파란 얼음에선 한 발 먼저 멈춰야 해요.",
    "Ice Mirror|Brake before the turn|On blue ice, let go a step before the turn."],
  [5, 29, 6, 1, 0, "A3 B2+ C2j D2* C3r B4+ C4i D4* C3 D3+ E3*",
    "두 갈래 동굴|위쪽 젤리와 아래쪽 얼음|말랑한 길, 미끄러운 길. 두 길은 가운데서 다시 만나요.",
    "Twin Grottos|Jelly above, ice below|Soft or slippery? The paths meet again in the middle."],
  [4, 27, 0, 0, 0, "A5 B5+ B4j B3* C3+ C2r D2i E2+ E3*",
    "우유빛 샘|계단 사이의 작은 쉼터|따뜻한 우유 한 잔이 생각나. 손으로 컵을 꼭 감싸던 밤.",
    "Milky Spring|Rest between steps|I miss those nights with both paws round a warm cup."],
  [6, 32, 3, 1, 0, "A2 B2j C1+ D1* D2i C3r B4+ B5* C5j D4+ E3* E2 E1*",
    "흔들리는 왕관|얼음 능선에서 젤리로|미끄러진 뒤엔 젤리에서 한 번 더 높이!",
    "Wobbling Crown|From ice ridge to jelly|After the icy slide, leap from the jelly!"],

  [4, 25, 4, 0, 0, "A2 B2f C2+ D2* C3+ C4f D4+ E4*",
    "꿀빛 수로|흐르는 캐러멜 타기|금빛 물결이 오른쪽으로 밀어요. 모퉁이에선 천천히.",
    "Honey Canal|Ride the caramel|Amber currents push right. Take the corner slowly."],
  [5, 27, 7, 1, 0, "A4 B4b C4+ D4* D3b C2+ B2* C2 D2b E2+ E1*",
    "실타래 다리|먼저 녹는 다리 건너기|줄무늬 다리는 빨리 녹아요. 대시로 잠깐 굳힐 수 있어요.",
    "Spun Sugar|Cross the fast melt|Striped bridges melt quickly. Dash to harden them."],
  [6, 31, 1, 1, 0, "A1 B1+ B2p B3* C3r C4+ D4p E4* E3+ E2*",
    "사탕틀 시계|틀이 올라갈 때 통과|사탕틀이 내려와요. 올라가는 순간을 기다려요.",
    "Candy Clock|Cross when the press rises|Watch the candy press. Cross as it lifts."],
  [4, 28, 5, 0, 0, "A3 B4+ C5* D4f C3r B2+ C1* D2+ E3*",
    "버터 나비|양 날개 사이의 쉼터|밀가루 묻은 앞치마에 나비가 앉았던 날, 우리 다 웃었지.",
    "Butterfly Break|Rest between the wings|A butterfly landed on Dad’s floury apron. We all laughed."],
  [7, 34, 4, 1, 0, "A4 B4f C4+ D4* D3b C2r B2p A2* B1+ C1f D1* E2b E3+ E4*",
    "마지막 가마|흐름을 거슬러 사탕틀까지|가마가 식기 전에 건너자. 저 너머로 빗소리가 다시 들려.",
    "Last Kiln|Upstream to the press|Across before the kiln cools. I can hear rain again."],

  [5, 28, 7, 1, 0.55, "A2 B2+ C2r D2* D3+ D4b C4* D5+ E4*",
    "바람의 첫 계단|횡풍 속에서 중심 잡기|귀가 펄럭여! 바람 반대쪽으로 살짝 걸어요.",
    "Windward Steps|Balance in a crosswind|My ears are flapping! Lean gently into the wind."],
  [6, 30, 8, 2, 0.85, "A5 B4k C3+ B2* C2b D2+ E1* D2 D3r D4k E5+ E4*",
    "천둥 오르간|건반과 번개 사이|보랏빛 원에서 벗어나요. 천둥보다 먼저 울리는 건반을 따라.",
    "Thunder Organ|Keys and lightning|Leave the violet circle. Follow the keys before thunder."],
  [7, 34, 7, 2, 1.05, "A3 B3b C3r B2+ B1* C1i D1+ D2* C3 B4j C5* D5+ D4b E3*",
    "쌍둥이 탑|두 탑을 잇는 얼음다리|탑 하나에 빛 하나. 번개가 지나면 얼음을 건너요.",
    "Twin Towers|An icy link|A light in each tower. Cross the ice after each flash."],
  [4, 28, 6, 0, 0.4, "A2 B3+ C4* D3+ C2r C1* D1+ E2*",
    "폭풍의 눈|고요할 때 당근 챙기기|구름이 갈라졌어. 저기, 굴뚝에서 연기가 올라와!",
    "Eye of the Storm|Gather carrots in the calm|The clouds have parted. Smoke from our chimney!"],
  [8, 37, 8, 2, 1.2, "A4 B4k C4+ D4* C3r B2b A2* B1+ C1j D1* E2b D3+ C3 C4 D5* E4*",
    "번개의 첨탑|다섯 불빛을 따라|다섯 우산을 켜자. 빗소리 너머로 누가 날 부르고 있어.",
    "Lightning Spire|Five lights in the rain|Five parasols. Beyond the rain, someone is calling me."],

  [5, 29, 0, 0, 0, "A3 B2j C1+ D2* C3r B4+ C4k D4+ E3*",
    "장미 향기|젤리에서 건반으로|처음의 장미 향기야. 이번엔 흙냄새도 함께 나.",
    "Scent of Roses|From jelly to keys|The same roses as before. Now I smell earth too."],
  [7, 34, 2, 1, 0.5, "A1 B2i C3r B4p A5* B5+ C5j D4* E3+ D2k C1* C2+ D3b E4*",
    "창문 속 불빛|창틀 네 모퉁이 순회|창에 비친 기다란 귀 둘. 동생이 아직 깨어 있나 봐.",
    "Window Light|Trace the four corners|Two long ears at the window. My sister is still awake."],
  [8, 36, 5, 1, 0.7, "A5 B5f C5* C4b B3+ A2* B1j C2+ D1* D2p D3r C3k D4+ E5*",
    "저녁 종|빠른 길과 돌아가는 길|저녁 종이 울려. 늘 마지막 한 입은 내 몫이었지.",
    "Supper Bell|Shortcuts and detours|The supper bell! They always save the last bite for me."],
  [9, 41, 8, 2, 0.9, "A3 B3k C3r B4b A5* B5+ C5f D4* E3+ D2p C1* B1i A2* B2+ C3 D3j E2*",
    "마지막 빗방울|가운데로 돌아와 마지막 점프|하나, 둘, 셋… 이제 마지막 빗방울만 남았어.",
    "The Last Drop|Return for one last leap|One, two, three… just one last raindrop."],
  [1, 22, 9, 0, 0, "",
    "로코코 토끼굴|불 켜진 문 안으로|문 앞에 당근이 세 개. 나를 위해 남겨 둔 거야.",
    "The Rabbit Burrow|Step into the light|Three carrots at the door. They kept them just for me."],
];

function caption(line) {
  const [name, sub, story] = line.split("|");
  return { name, sub, story };
}
export const STAGE_INFO = chapters.map(([difficulty, par, decor, startWeather, wind, layout, ko, en], i) => ({
  id: i + 1, theme: Math.floor(i / 5), difficulty, par, decor, startWeather, wind, layout,
  ko: caption(ko), en: caption(en), isBoss: startWeather === 2, isBurrow: i === 29,
  rainRate: i === 29 ? 0.35 : 0.5 + difficulty * 0.085,
  meltSpeed: i === 29 ? 0 : 0.04 + difficulty * 0.045,
}));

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
// Decorative models must not resemble the small collectible carrots.
function addStageDecor(b, i, addCakeBlock, z) {
  const x = -7.2, y = 0.0;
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
    // 로즈 컵케이크 분수
    b.cylinder(x, y, y + 1.1, z, 0.85, 0.6, 0.06, () => mix3(ROSE, CREAM, 0.3));
    b.cylinder(x, y + 1.1, y + 1.45, z, 0.6, 0.9, 0.06, () => mix3(CREAM, BLUSH, 0.3));
    b.ellipsoid([x, y + 1.55, z], [1.0, 0.32, 1.0], 0.07, () => BLUSH);
    b.rose([x, y + 1.9, z], 0.36);
  } else if (i === 1) {
    // 거대한 메트로놈
    b.box([x - 0.5, y, z - 0.32], [x + 0.5, y + 1.55, z + 0.32], 0.06, () => mix3(WOOD, ROSE, 0.25));
    b.box([x - 0.05, y + 0.35, z + 0.18], [x + 0.05, y + 1.45, z + 0.28], 0.04, () => DARKKEY);
    b.ellipsoid([x, y + 1.72, z], [0.32, 0.22, 0.22], 0.05, () => GOLD);
  } else if (i === 2) {
    // 파스텔 거울 아치
    for (const sg of [-1, 1]) b.cylinder(x + sg * 0.75, y, y + 1.55, z, 0.13, 0.1, 0.05, () => mix3(CREAM, POWDER, 0.35));
    b.ellipsoid([x, y + 1.62, z], [0.95, 0.24, 0.24], 0.05, () => mix3(CREAM, PEARL, 0.4));
    b.ellipsoid([x, y + 0.9, z], [0.5, 0.7, 0.5], 0.04, () => ({ c: [0.86, 0.93, 0.98], e: 0.35 }));
  } else if (i === 3) {
    // 하트 케이크 탑
    for (let k = 0; k < 3; k++) b.cylinder(x, y + k * 0.5, y + k * 0.5 + 0.42, z, 0.9 - k * 0.2, 0.8 - k * 0.2, 0.06, () => mix3(ROSE, IVORY, 0.15 + k * 0.25));
    b.ellipsoid([x, y + 1.8, z], [0.34, 0.3, 0.3], 0.05, () => ROSE);
  } else if (i === 4) {
    // 촛불 회랑의 대형 촛대
    b.cylinder(x, y, y + 2.0, z, 0.22, 0.1, 0.05, () => GOLD);
    for (const [dx, dz, h] of [[-0.6, 0, 1.2], [0.6, 0, 1.35], [0, 0.55, 1.5]]) {
      b.cylinder(x + dx, y, y + h, z + dz, 0.07, 0.05, 0.04, () => IVORY);
      b.ellipsoid([x + dx, y + h + 0.12, z + dz], [0.14, 0.22, 0.14], 0.04, () => ({ c: [1.0, 0.82, 0.45], e: 1.5 }));
    }
  } else if (i === 5) {
    // 거대한 축음기
    b.box([x - 0.7, y, z - 0.5], [x + 0.7, y + 0.55, z + 0.5], 0.06, () => WOOD);
    b.cylinder(x, y + 0.55, y + 0.8, z, 0.3, 0.06, 0.05, () => GOLD);
    b.ellipsoid([x, y + 1.35, z], [0.85, 0.55, 0.85], 0.06, () => mix3(GOLD, ROSE, 0.25));
    b.ellipsoid([x, y + 1.35, z], [0.35, 0.2, 0.35], 0.04, () => DARKKEY);
  } else if (i === 6) {
    // 진주 아치
    for (const sg of [-1, 1]) b.cylinder(x + sg * 0.85, y, y + 1.7, z, 0.09, 0.07, 0.05, () => PEARL);
    for (let k = 0; k <= 8; k++) {
      const th = (k / 8) * Math.PI;
      b.ellipsoid([x + Math.cos(th) * 0.85, y + 1.7 + Math.sin(th) * 0.65, z], [0.09, 0.09, 0.09], 0.04, () => PEARL);
    }
  } else if (i === 7) {
    // 폭풍의 쌍둥이 탑
    for (const sg of [-1, 1]) {
      b.cylinder(x + sg * 0.7, y, y + 2.0, z, 0.35, 0.22, 0.06, () => mix3(POWDER, IVORY, 0.25));
      b.ellipsoid([x + sg * 0.7, y + 2.05, z], [0.4, 0.18, 0.4], 0.05, () => GOLD);
    }
  } else if (i === 8) {
    // 천사의 첨탑
    b.cylinder(x, y, y + 2.5, z, 0.16, 0.02, 0.05, () => mix3(GOLD, IVORY, 0.45));
    b.ellipsoid([x, y + 2.6, z], [0.2, 0.2, 0.2], 0.05, () => ({ c: [1.0, 0.9, 0.6], e: 1.2 }));
    for (const sg of [-1, 1]) b.ellipsoid([x + sg * 0.45, y + 1.8, z], [0.4, 0.12, 0.2], 0.04, () => PEARL);
  } else {
    // 마지막 정원의 커다란 당근 조형물
    b.ellipsoid([x, y + 1.0, z], [0.7, 1.1, 0.7], 0.05, () => ({ c: [1.0, 0.6, 0.2], e: 0.3 }));
    for (const sg of [-1, 1]) b.ellipsoid([x + sg * 0.3, y + 2.15, z], [0.22, 0.6, 0.18], 0.04, () => ({ c: [0.45, 0.8, 0.4], e: 0.15 }));
  }
}

const palettes = [
  [ROSE, BLUSH, SAGE], [POWDER, PEARL, [0.56,0.45,0.73]],
  [[0.44,0.76,0.74], [0.76,0.57,0.82], BLUSH],
  [CARAMEL, [0.85,0.47,0.29], CREAM],
  [[0.36,0.46,0.69], [0.57,0.48,0.69], POWDER],
  [[0.76,0.49,0.51], [0.94,0.75,0.58], SAGE],
];
const kinds = { k: "key", j: "jelly", i: "ice", p: "press", b: "bridge", f: "flow", r: "rest" };
const material = {
  key: PEARL, jelly: [1,0.47,0.65], ice: [0.38,0.82,0.98], press: [0.72,0.35,0.33],
  bridge: [0.80,0.48,0.28], flow: [0.94,0.62,0.23], rest: SAGE,
};

function centre(token) {
  return [(token.charCodeAt(0) - 67) * 2.2, (+token[1] - 3) * 2.2];
}
function spawnFor(info) {
  if (info.isBurrow) return [0, 0, 4.1];
  const [x, z] = centre(info.layout);
  return [x, 0.5, z];
}

function inlay(b, x, y, z, kind, size) {
  const ivory = () => ({ c: CREAM, e: 0.25 });
  if (kind === "key") {
    b.box([x - size + 0.1,y,z - size + 0.08], [x - size + 0.52,y + 0.075,z + 0.06], 0.07, () => DARKKEY);
  } else if (kind === "ice" || kind === "jelly" || kind === "rest") {
    b.disc([x, y + 0.024, z], [0, 1, 0], 0.58, 0.06, (p,n,r,theta) => {
      if (kind === "ice") return Math.abs(Math.sin(3 * theta)) * r < 0.1 ? ivory() : null;
      if (kind === "rest") return r > 0.81 || r < 0.18 ? ivory() : null;
      return Math.abs(Math.abs(p[0]-x) - Math.abs(p[2]-z-0.08)) < 0.08 && p[2] > z ? ivory() :
        Math.abs(Math.abs(p[0]-x) - (p[2]-z+0.36)) < 0.08 ? ivory() : null;
    });
  } else if (kind === "flow") {
    for (let k = -1; k <= 1; k++) for (const sign of [-1,1]) for (let j = 0; j <= 6; j++) {
      b.add([x + 0.45 * k + 0.14 - 0.04*j, y + 0.04, z + sign * j * 0.06], [0,1,0], CREAM, 0.065, 0.4);
    }
  } else if (kind === "press" || kind === "bridge") {
    for (const sign of [-1,1]) for (let k = -2; k <= 2; k++) {
      const cx = x + size * 0.36 * k, cz = z + sign * (size - 0.18);
      b.box([cx-0.09,y,cz-0.12],[cx+0.09,y+0.05,cz+0.12],0.065,() => DARKKEY);
    }
  }
}

export function buildStage(stageIdx, data) {
  const b = createBuilder(1000 + stageIdx * 313, data);
  const platforms = []; // { id, x0, x1, z0, z1, y, safe, meltRate, melt, frozenTimer, pianoFreq, isStair, visible }
  const seals = [];     // { id, x, y, z, blockId, lit }

  const info = STAGE_INFO[stageIdx];
  const spawn = spawnFor(info);
  let stairExit = null; // 황금 계단 입구 { x, y, z }
  let stairPath = null; // 계단을 안전하게 걷기 위한 경사면 정보
  let burrowGate = null; // 30단계 토끼굴 문 좌표 { x, y, z }

  const addCakeBlock = (x0, x1, z0, z1, yTop, h, colMain, opts = {}) => {
    const id = opts.sharedId ?? platforms.length;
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
    }, "-y"); // The camera always looks down on the course.
    if (opts.sharedId !== undefined) return id;
    platforms.push({
      id, x0, x1, z0, z1, y: yTop, safe, meltRate, melt: 0,
      frozenTimer: safe ? 999 : 0, pianoFreq, isStair, isLedge,
      visible: isStair ? 0.0 : 1.0,
    });
    return id;
  };

  // Each stair uses one render state. Its individual treads are decorative
  // after the first one, as walkOnStairs follows the continuous 3D path.
  const addDescendingStairs = (startX, startY, startZ) => {
    const [nx,ny,nz] = spawnFor(STAGE_INFO[stageIdx + 1]);
    const endY = ny - FLOOR_H;
    const bend = startZ > 0 ? -5.9 : 5.9;
    const W = 2.4;
    const STEP = 0.78;
    const pts = [
      [startX + 0.05, startY, startZ],
      [startX + 4.5, startY - 1.75, startZ],
      [startX + 4.5, startY - 3.8, bend],
      [nx, endY, nz],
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
    let stairId;
    const step = (x0, x1, z0, z1, y) =>
      addCakeBlock(x0, x1, z0, z1, y, 0.51, GOLD, {
        safe: true, meltRate: 0, isStair: true, sharedId: stairId,
        emissive: 0.34, edgeCol: CREAM, topMix: 0.12,
      });
    for (let k = 0; k < N; k++) {
      const d = (k + 0.5) * gap;
      let sg = segs[0];
      for (const s of segs) if (d >= s.at - 1e-6) sg = s;
      const t = Math.min(1, Math.max(0, (d - sg.at) / Math.max(sg.len, 1e-6)));
      const cx = sg.a[0] + (sg.c[0] - sg.a[0]) * t;
      const cz = sg.a[2] + (sg.c[2] - sg.a[2]) * t;
      const cy = sg.a[1] + (sg.c[1] - sg.a[1]) * t;

      // 첫 칸은 덱 높이에 맞춥니다. 참이 덱보다 낮으면 덱의 0.34 지지 여유에 걸려
      // 플레이어가 참 위 허공에 붙잡히고, 낮은 참으로 내려가지 못합니다.
      const by = k === 0 ? startY : cy;
      const alongX = Math.abs(sg.c[0] - sg.a[0]) >= Math.abs(sg.c[2] - sg.a[2]);
      const hx = alongX ? gap * 0.5 + 0.04 : W * 0.5;
      const hz = alongX ? W * 0.5 : gap * 0.5 + 0.04;
      stairId = step(cx - hx, cx + hx, cz - hz, cz + hz, by);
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

  const carrots = [], route = [];

  if (info.isBurrow) {
    buildGrandRabbitBurrow(b, addCakeBlock);
    burrowGate = { x: 0, y: 0.35, z: 0.65 };
    route.push({ x: spawn[0], y: 0, z: spawn[2], kind: "spawn" });
    for (const [x,z] of [[-1.6,3.5], [0,2.75], [1.6,2.15]]) {
      carrots.push({ x, y: 0.55, z });
      route.push({ x, y: 0, z, kind: "carrot" });
    }
    route.push({ ...burrowGate, kind: "gate" });
  } else {
    const cells = new Map();
    const tokens = info.layout.split(" ");
    const palette = palettes[info.theme];
    for (const [index, token] of tokens.entries()) {
      const cell = token.slice(0, 2);
      const [x,z] = centre(cell);
      const item = token.includes("+"), seal = token.includes("*");
      const kind = kinds[token[2]] ?? "plain";
      const safe = index === 0 || kind === "rest" || index === tokens.length - 1 || stageIdx === 0;
      if (!cells.has(cell)) {
        const y = index === 0 ? 0.5 : 0.70 + 0.14 * Math.sin(index * 0.78 + stageIdx);
        const half = safe || seal ? 1.04 : kind === "bridge" ? 0.68 : 1.045 - info.difficulty * 0.036;
        const deep = kind === "key" ? 1.06 : half;
        const tone = palette[(index + stageIdx) % 3];
        const col = material[kind] ?? mix3(tone, palette[stageIdx % 3], 0.14);
        const id = addCakeBlock(x-half, x+half, z-deep, z+deep, y, kind === "key" ? 0.46 : 0.75, col, {
          safe, meltRate: safe ? 0 : kind === "bridge" ? 2.1 : seal ? 0.60 : 1,
          edgeCol: safe ? [0.98,0.88,0.54] : kind === "bridge" || kind === "press" ? GOLD : CREAM,
          topMix: 0.12, emissive: safe ? 0.15 : 0,
          pianoFreq: kind === "key" ? 293.66 * 2 ** ([0,2,5,7,9][index % 5] / 12) : 0,
        });
        const pad = platforms[id];
        Object.assign(pad, { kind: kind === "rest" ? "plain" : kind, phase: index * 1.2, cell });
        cells.set(cell, pad);
        inlay(b, x, y, z, kind, half);
        if (index === 0) { b.rose([x - 0.72, y + 0.08, z - 0.64], 0.2); }
        if (seal) {
          b.umbrella(x,y,z,id);
          seals.push({ id: seals.length, x,y,z,blockId: id, lit: false });
        }
        if (item) carrots.push({ x, y: y + 0.55, z });
      }
      const pad = cells.get(cell);
      const prev = route.at(-1);
      const jump = !!prev && (Math.hypot(prev.x-x, prev.z-z) > 2.3 || pad.x1-pad.x0 < 1.6 || prev.narrow);
      route.push({ x, y: pad.y, z, kind: !index ? "spawn" : item ? "carrot" : seal ? "seal" : "step",
        jump, narrow: pad.x1-pad.x0 < 1.6, cell });
    }
    const last = route.at(-1);
    addDescendingStairs(last.x + 1, last.y, last.z);
    route.push({ x: last.x + 1.4, y: last.y, z: last.z, kind: "stairs" });
  }
  b.setBlock(0);
  addStageDecor(b, info.decor, addCakeBlock, info.isBurrow ? 0 : spawn[2]);
  for (const p of platforms) {
    p.baseY = p.y;
    p.kind ??= "plain";
    p.phase ??= 0;
  }

  return {
    route,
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
// 30개 층을 실제로 위아래로 쌓아 하나의 탑으로 만듭니다.
// 각 층의 y = -i * FLOOR_H. 황금 계단이 다음 층 발코니까지 실제로 이어집니다.
// =========================================================================
export function buildTower() {
  const data = meshBuffer(STAGE_INFO.length * 42000);
  const floors = [];
  const allCarrots = [];
  let idBase = 0;
  for (let i = 0; i < STAGE_INFO.length; i++) {
    const first = data.count;
    const f = buildStage(i, data);
    f.first = first; f.count = f.mesh.count;
    const yOff = -i * FLOOR_H;
    for (let k = 0; k < f.mesh.pos.length; k += 3) f.mesh.pos[k + 1] += yOff;
    for (let k = 0; k < f.mesh.meta.length; k += 4) f.mesh.meta[k + 1] += idBase;
    for (const p of f.platforms) { p.id += idBase; p.y += yOff; p.baseY = p.y; p.floor = i; }
    for (const s of f.seals) { s.blockId += idBase; s.y += yOff; s.floor = i; }
    for (const c of f.carrots) { c.y += yOff; c.floor = i; c.taken = false; allCarrots.push(c); }
    f.spawn[1] += yOff;
    for (const pt of f.route) pt.y += yOff;
    if (f.stairExit) f.stairExit.y += yOff;
    if (f.stairPath) {
      for (const pt of f.stairPath.pts) pt[1] += yOff;
      f.stairPath.bottomY += yOff;
    }
    if (f.burrowGate) f.burrowGate.y += yOff;
    delete f.mesh;
    floors.push(f);
    idBase += f.platforms.length;
  }

  if (idBase > 512) throw new Error("too many sugar blocks: " + idBase);

  return {
    mesh: data.slice(0),
    floors,
    platforms: floors.flatMap((f) => f.platforms),
    seals: floors.flatMap((f) => f.seals),
    carrots: allCarrots,
    blockCount: idBase,
  };
}
