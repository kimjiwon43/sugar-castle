// sugar-castle/cpu-renderer.js
// WebGL2 를 쓸 수 없는 기기에서 같은 장면을 2D 캔버스에 그립니다.
// 스플랫은 카메라를 마주 보는 원판이라 색과 깊이가 원판마다 하나입니다. 그래서 원판 단위로 색을 계산해 칠합니다.
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const aces = (x) => clamp01((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
// 선형 밝기(0~8) → 톤매핑한 0~255. 원래 셰이더의 aces + 감마와 같습니다.
const TONE_N = 4096, TONE_MAX = 8;
const TONE = new Uint8Array(TONE_N + 1);
for (let i = 0; i <= TONE_N; i++) TONE[i] = Math.round(255 * Math.pow(aces((i / TONE_N) * TONE_MAX * 0.94), 1 / 2.2));
const TONE_K = TONE_N / TONE_MAX;
const tone = (v) => TONE[v <= 0 ? 0 : v >= TONE_MAX ? TONE_N : (v * TONE_K) | 0];
const mix = (a, b, t) => a + (b - a) * t;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const KL = Math.hypot(0.55, 0.82, 0.35);
const KX = 0.55 / KL, KY = 0.82 / KL, KZ = 0.35 / KL;

// 스플랫을 발판(블록)별로 모아 두면 화면 밖·숨은 발판을 통째로 건너뛸 수 있습니다.
function prepare(mesh, grouped) {
  const n = mesh.count;
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  const idOf = (i) => (grouped ? Math.round(mesh.meta[i * 4 + 1]) : 0);
  if (grouped) order.sort((a, b) => idOf(a) - idOf(b) || Math.floor(mesh.pos[a * 3 + 1] / 9) - Math.floor(mesh.pos[b * 3 + 1] / 9));
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), alb = new Float32Array(n * 3);
  const rad = new Float32Array(n), emi = new Float32Array(n);
  const groups = [];
  let cur = null;
  for (let k = 0; k < n; k++) {
    const i = order[k], id = idOf(i);
    const l = Math.hypot(mesh.nor[i * 3], mesh.nor[i * 3 + 1], mesh.nor[i * 3 + 2]) || 1;
    for (let c = 0; c < 3; c++) {
      pos[k * 3 + c] = mesh.pos[i * 3 + c];
      nor[k * 3 + c] = mesh.nor[i * 3 + c] / l;
      alb[k * 3 + c] = Math.pow(Math.max(mesh.col[i * 3 + c], 0), 2.2);
    }
    rad[k] = mesh.meta[i * 4]; emi[k] = mesh.meta[i * 4 + 2];
    // 한 묶음이 너무 크면 나눠서 화면 밖 검사가 잘 들게 합니다.
    if (!cur || cur.id !== id || k - cur.start >= 600) {
      cur = { id, start: k, end: k, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
      groups.push(cur);
    }
    cur.end = k + 1;
    for (let c = 0; c < 3; c++) {
      cur.lo[c] = Math.min(cur.lo[c], pos[k * 3 + c] - 0.5);
      cur.hi[c] = Math.max(cur.hi[c], pos[k * 3 + c] + 0.5);
    }
  }
  return { n, pos, nor, alb, rad, emi, groups };
}

export function makeCpuRenderer(canvas, meshes, rainSeeds, palStorm, palSun) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas unavailable");
  const world = prepare(meshes.world, true);
  const actors = [null, prepare(meshes.bunny, false), prepare(meshes.carrot, false)];

  let W = 0, H = 0, image, out, col, depth, vig;
  function resize(w, h) {
    W = w; H = h;
    canvas.width = w; canvas.height = h;
    image = ctx.createImageData(w, h);
    out = new Uint32Array(image.data.buffer);
    col = new Uint32Array(w * h);
    depth = new Float32Array(w * h);
    vig = new Uint16Array(w * h); // 비네트를 감마 공간 배율(0~256)로 미리 계산
    const aspect = w / h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot(((x + 0.5) / w - 0.5) * aspect, (y + 0.5) / h - 0.5);
      const t = clamp01((d - 1.42) / (0.30 - 1.42));
      vig[y * w + x] = Math.round(256 * Math.pow(mix(0.45, 1, t * t * (3 - 2 * t)), 1 / 2.2));
    }
  }

  // 색(5비트씩) → 16색 팔레트 표. 해돋이로 팔레트가 바뀔 때만 다시 만듭니다.
  const lut = new Uint32Array(32768);
  let lutKey = -1;
  function buildLut(sunrise) {
    const key = Math.round(sunrise * 24);
    if (key === lutKey) return;
    lutKey = key;
    const s = key / 24;
    const pal = palStorm.map((c, i) => c.map((v, k) => mix(v, palSun[i][k], s)));
    const packed = pal.map(([r, g, b]) => (255 << 24 | Math.round(b * 255) << 16 | Math.round(g * 255) << 8 | Math.round(r * 255)) >>> 0);
    for (let i = 0; i < 32768; i++) {
      const r = (i & 31) / 31, g = (i >> 5 & 31) / 31, b = (i >> 10) / 31;
      let best = 0, bd = 1e9;
      for (let k = 0; k < 16; k++) {
        const p = pal[k], dr = r - p[0], dg = g - p[1], db = b - p[2];
        const d = dr * dr * 1.15 + dg * dg * 1.3 + db * db * 0.95;
        if (d < bd) { bd = d; best = k; }
      }
      lut[i] = packed[best];
    }
  }

  // 가로 rx, 세로 ry(픽셀) 원판을 깊이 검사하며 칠합니다. z 는 작을수록 앞입니다.
  function disc(cx, cy, rx, ry, z, c) {
    if (rx < 0.5) rx = 0.5;
    if (ry < 0.5) ry = 0.5;
    let y0 = Math.ceil(cy - ry - 0.5), y1 = Math.floor(cy + ry - 0.5);
    if (y1 < y0) y0 = y1 = Math.floor(cy);
    if (y0 < 0) y0 = 0;
    if (y1 >= H) y1 = H - 1;
    const iy = 1 / ry;
    for (let y = y0; y <= y1; y++) {
      const dy = (y + 0.5 - cy) * iy, q = 1 - dy * dy;
      const hw = q > 0 ? rx * Math.sqrt(q) : 0.5;
      let x0 = Math.ceil(cx - hw - 0.5), x1 = Math.floor(cx + hw - 0.5);
      if (x1 < x0) x0 = x1 = Math.floor(cx);
      if (x0 < 0) x0 = 0;
      if (x1 >= W) x1 = W - 1;
      for (let i = y * W + x0, e = y * W + x1; i <= e; i++) if (z < depth[i]) { depth[i] = z; col[i] = c; }
    }
  }

  function blend(i, r, g, b, a) {
    const c = col[i], k = 1 - a;
    col[i] = ((c & 255) * k + r * a) | ((c >> 8 & 255) * k + g * a) << 8 | ((c >> 16 & 255) * k + b * a) << 16;
  }

  function render(s) {
    const { vp, cam, time, sunrise, flash, halfH } = s;
    const scale = H / (2 * halfH); // 월드 1 의 픽셀 수
    const fx = cam.f[0], fy = cam.f[1], fz = cam.f[2];
    // 화면 좌표와 깊이의 선형 계수 (직교 투영)
    const ax = vp[0] * W / 2, bx = vp[4] * W / 2, cx = vp[8] * W / 2, dx = (vp[12] + 1) * W / 2;
    const ay = -vp[1] * H / 2, by = -vp[5] * H / 2, cy = -vp[9] * H / 2, dy = (1 - vp[13]) * H / 2;
    const az = vp[2], bz = vp[6], cz = vp[10], dz = vp[14];

    const key = [0, 1, 2].map((i) => mix([0.62, 0.72, 1.05][i], [1.22, 0.96, 0.76][i], sunrise) + flash * 0.9);
    const top = [0, 1, 2].map((i) => mix([0.14, 0.16, 0.28][i], [0.36, 0.28, 0.28][i], sunrise));
    const bot = [0, 1, 2].map((i) => mix([0.05, 0.05, 0.11][i], [0.14, 0.10, 0.12][i], sunrise));
    const [kr, kg, kb] = key, [tr, tg, tb] = top, [br, bg, bb] = bot;
    const fr = 0.45 * flash * 0.35, fg = 0.55 * flash * 0.35, fb = 0.95 * flash * 0.35;
    const hl = Math.hypot(KX - fx, KY - fy, KZ - fz) || 1;
    const hx = (KX - fx) / hl, hy = (KY - fy) / hl, hz = (KZ - fz) / hl;
    const lx = s.player[0], ly = s.player[1] + 0.55, lz = s.player[2];
    const glow = 1.1 + 0.15 * Math.sin(time * 8);

    const shade = (r, g, b, nx, ny, nz, px, py, pz, e, droop) => {
      const ndl = Math.max(nx * KX + ny * KY + nz * KZ, 0) * 0.75 + 0.18, h = ny * 0.5 + 0.5;
      const qx = lx - px, qy = ly - py, qz = lz - pz;
      const near = 0.95 / (qx * qx + qy * qy + qz * qz + 0.55), em = e * glow;
      const ndh = nx * hx + ny * hy + nz * hz;
      const sp = ndh > 0.75 ? Math.pow(ndh, 24 + 32 * droop) * (0.14 + droop * 0.75) : 0;
      return tone(r * (br + (tr - br) * h + kr * ndl + 1.2 * near + em) + kr * sp + fr)
        | tone(g * (bg + (tg - bg) * h + kg * ndl + 0.86 * near + em) + kg * sp + fg) << 8
        | tone(b * (bb + (tb - bb) * h + kb * ndl + 0.44 * near + em) + kb * sp + fb) << 16;
    };

    const bgc = tone(0.05 + sunrise * 0.24 + fr) | tone(0.05 + sunrise * 0.14 + fg) << 8 | tone(0.12 + sunrise * 0.08 + fb) << 16;
    col.fill(bgc);
    depth.fill(1);

    // 성
    {
      const { pos, nor, alb, rad, emi } = world;
      for (const g of world.groups) {
        const tracked = g.id >= 0 && g.id < 512;
        const melt = tracked ? s.melt[g.id] : 0, frozen = tracked ? s.frozen[g.id] : 0, vis = tracked ? s.vis[g.id] : 1;
        if (vis < 0.02 || melt > 0.96) continue;
        const mx = (g.lo[0] + g.hi[0]) / 2, my = (g.lo[1] + g.hi[1]) / 2, mz = (g.lo[2] + g.hi[2]) / 2;
        const ex = (g.hi[0] - g.lo[0]) / 2, ey = (g.hi[1] - g.lo[1]) / 2 + melt * 4, ez = (g.hi[2] - g.lo[2]) / 2;
        const sx = ax * mx + bx * my + cx * mz + dx, wx = Math.abs(ax) * ex + Math.abs(bx) * ey + Math.abs(cx) * ez;
        const sy = ay * mx + by * my + cy * mz + dy, wy = Math.abs(ay) * ex + Math.abs(by) * ey + Math.abs(cy) * ez;
        if (sx + wx < 0 || sx - wx > W || sy + wy < 0 || sy - wy > H) continue;
        const lift = (tracked ? s.lifts[g.id] : 0) + (vis < 0.99 ? (1 - vis) * 0.95 : 0);
        const fm = frozen > 0.1 ? Math.min(frozen, 1) * 0.22 : 0;
        for (let i = g.start; i < g.end; i++) {
          const j = i * 3;
          if (nor[j] * fx + nor[j + 1] * fy + nor[j + 2] * fz > 0.3) continue; // 뒤를 보는 점은 앞면에 가려집니다.
          const x = pos[j], z = pos[j + 2];
          let y = pos[j + 1] + lift, droop = 0, st = 1;
          if (melt > 0.02) {
            const riv = 0.5 + 0.5 * Math.sin(x * 7.5 + z * 6.8 + Math.sin(x * 3.1 - z * 2.9) * 1.8);
            droop = melt * (1 - Math.abs(nor[j + 1]) * 0.5) * (0.28 + riv * 0.95);
            y -= droop * droop * 1.85 * (0.88 + 0.12 * Math.sin(time * 3.2 - y * 4.5 + x * 4));
            st = 1 + droop * 1.8;
          }
          const r = rad[i] * 1.52 * scale, ry = r * st;
          const px = ax * x + bx * y + cx * z + dx, py = ay * x + by * y + cy * z + dy;
          if (px + r < 0 || px - r > W || py + ry < 0 || py - ry > H) continue;
          const zz = az * x + bz * y + cz * z + dz;
          if (zz < -1 || zz >= 1) continue;
          let cr = alb[j], cg = alb[j + 1], cb = alb[j + 2];
          if (droop > 0.10) {
            const w = Math.min(droop * 1.15, 1) * 0.5;
            cr *= 1 - 0.16 * w; cg *= 1 - 0.38 * w; cb *= 1 - 0.15 * w;
          }
          if (fm) { cr += (1 - cr) * fm; cg += (0.9 - cg) * fm; cb += (0.65 - cb) * fm; }
          disc(px, py, r / Math.sqrt(st), ry, zz, shade(cr, cg, cb, nor[j], nor[j + 1], nor[j + 2], x, y, z, emi[i], Math.min(droop, 1)));
        }
      }
    }

    // 토끼와 당근
    for (const a of s.actors) {
      const { n, pos, nor, alb, rad, emi } = actors[a.kind];
      const cs = Math.cos(a.yaw), sn = Math.sin(a.yaw), xz = 1 / Math.sqrt(Math.max(a.squash, 0.5));
      const size = (a.kind === 1 ? 1.55 : 1.52) * scale, e = a.kind === 2 ? 0.12 : a.glow * 1.4;
      for (let i = 0; i < n; i++) {
        const j = i * 3, x0 = pos[j] * xz, z0 = pos[j + 2] * xz;
        const x = x0 * cs + z0 * sn + a.x, y = pos[j + 1] * a.squash + a.y, z = -x0 * sn + z0 * cs + a.z;
        const nx = nor[j] * cs + nor[j + 2] * sn, nz = -nor[j] * sn + nor[j + 2] * cs, r = rad[i] * size;
        const mint = a.mint && pos[j+1]<.43 && emi[i]<.1;
        disc(ax * x + bx * y + cx * z + dx, ay * x + by * y + cy * z + dy, r, r, az * x + bz * y + cz * z + dz,
          shade(mint ? .052 : alb[j], mint ? .664 : alb[j + 1], mint ? .547 : alb[j + 2], nx, nor[j + 1], nz, x, y, z, emi[i] + e, 0));
      }
    }

    // 바닥 링: 월드 xz 평면의 원. 화면 픽셀을 역변환해 거리로 농도를 정합니다.
    const det = ax * cy - cx * ay;
    if (Math.abs(det) > 1e-6) for (const g of s.rings) {
      const y = g.y + 0.15;
      const ox = ax * g.x + bx * y + cx * g.z + dx, oy = ay * g.x + by * y + cy * g.z + dy, oz = az * g.x + bz * y + cz * g.z + dz;
      const wx = Math.hypot(ax, cx) * g.rad, wy = Math.hypot(ay, cy) * g.rad;
      const x0 = Math.max(0, Math.floor(ox - wx)), x1 = Math.min(W - 1, Math.ceil(ox + wx));
      const y0 = Math.max(0, Math.floor(oy - wy)), y1 = Math.min(H - 1, Math.ceil(oy + wy));
      const r = tone(g.c[0]), gg = tone(g.c[1]), b = tone(g.c[2]);
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const u = px + 0.5 - ox, v = py + 0.5 - oy;
        const qx = (u * cy - cx * v) / det, qz = (ax * v - u * ay) / det;
        const d = Math.hypot(qx, qz) / g.rad;
        if (d > 1) continue;
        const i = py * W + px;
        if (!g.over && oz + az * qx + cz * qz > depth[i]) continue;
        let a;
        if (g.mode === 0) a = smooth(1, 0.35, d);
        else if (g.mode === 1) a = smooth(0.68, 0.84, d) * smooth(1, 0.88, d);
        else a = Math.max(smooth(0.82, 0.92, d), d <= g.prog ? 0.45 : 0);
        a *= g.c[3];
        if (a > 0.01) blend(i, r, gg, b, a > 1 ? 1 : a);
      }
    }

    // 비·눈·햇살 가루
    const [ux, uy, uz] = s.center, up = cam.u;
    const n = rainSeeds.length / 4, fract = (v) => v - Math.floor(v);
    for (let k = 0; k < n; k++) {
      const q = k * 4, sx = rainSeeds[q], sy = rainSeeds[q + 1], sz = rainSeeds[q + 2];
      let x, y, z, rx, ry, a, r, g, b;
      if (rainSeeds[q + 3] < 0.5) {
        if (sunrise > 0.92) continue;
        if (s.snow) {
          const t = fract(sy + time * (0.24 + fract(sx * 7.3) * 0.14));
          x = (sx - 0.5) * 16 + Math.sin(time * 1.9 + sx * 13) * 0.85; y = 6 - 10 * t; z = (sz - 0.5) * 16 + Math.cos(time * 1.5 + sz * 11) * 0.75;
          rx = ry = mix(0.055, 0.105, fract(sx * 19.1)); r = 0.96; g = 0.98; b = 1.05; a = 0.88 * (1 - sunrise);
        } else {
          const t = fract(sy + time * (1.2 + s.rain * 0.4 + s.storm * 1.1));
          x = (sx - 0.5) * 16 - t * (1.4 + s.storm * 2.4); y = 6 - 10 * t; z = (sz - 0.5) * 16;
          rx = 0.018 + s.storm * 0.012; ry = 0.36 + s.storm * 0.28;
          r = mix(0.72, 0.85, s.storm); g = mix(0.82, 0.72, s.storm); b = mix(1.15, 1.25, s.storm); a = (0.48 + s.storm * 0.34) * (1 - sunrise);
        }
      } else {
        const t = fract(sy + time * 0.14), m = fract(sx * 7.1);
        x = (sx - 0.5) * 14 + Math.sin(time * 1.5 + sx * 9) * 0.5; y = 5 - 8 * t; z = (sz - 0.5) * 14;
        rx = ry = 0.05 + sunrise * 0.05; r = 1; g = mix(0.84, 0.82, m); b = mix(0.55, 0.88, m); a = Math.sin(t * 3.14159) * (0.28 + sunrise * 0.72);
      }
      x += ux; y += uy; z += uz;
      const px = ax * x + bx * y + cx * z + dx, py = ay * x + by * y + cy * z + dy, zz = az * x + bz * y + cz * z + dz;
      const wpx = rx * scale, hpx = Math.max(0.5, ry * scale);
      if (wpx < 0.5) a *= wpx * 2; // 한 픽셀보다 가는 빗줄기는 옅게
      const hw = Math.max(0.5, wpx);
      const x0 = Math.max(0, Math.round(px - hw)), x1 = Math.min(W - 1, Math.round(px + hw) - 1);
      const y0 = Math.max(0, Math.round(py - hpx)), y1 = Math.min(H - 1, Math.round(py + hpx) - 1);
      const R = tone(r), Gc = tone(g), B = tone(b);
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
        const ex = wpx < 0.5 ? 0 : (xx + 0.5 - px) / hw, ey = (yy + 0.5 - py) / hpx, d = ex * ex + ey * ey, i = yy * W + xx;
        if (d < 1 && zz < depth[i]) blend(i, R, Gc, B, a * (1 - d));
      }
    }

    // 비네트 + 디더 + 16색 팔레트
    buildLut(sunrise);
    for (let y = 0, i = 0; y < H; y++) {
      const row = (H - 1 - y & 3) * 4;
      for (let x = 0; x < W; x++, i++) {
        const c = col[i], v = vig[i], d = DITHER[row + (x & 3)];
        let r = ((c & 255) * v >> 8) + d, g = ((c >> 8 & 255) * v >> 8) + d, b = ((c >> 16 & 255) * v >> 8) + d;
        r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
        out[i] = lut[r >> 3 | g >> 3 << 5 | b >> 3 << 10];
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  return { resize, render };
}
const DITHER = Int8Array.from(BAYER, (b) => Math.round(((b + 0.5) / 16 - 0.5) * 0.08 * 255));
function smooth(a, b, x) { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
