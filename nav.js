// 층 안의 길 찾기: 화면의 방향 표시와 자동 플레이 검사에 씁니다. (순수 함수)
const MARGIN = 0.34; // 발판 가장자리 지지 여유 (main.js 의 충돌 판정과 같음)
const JUMP_GAP = 1.7; // 점프로 건널 수 있는 가장 넓은 틈
const UP = 0.6; // 올라설 수 있는 높이 차

const gap = (a, b) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.z0 - b.z1, b.z0 - a.z1));
const center = (p) => [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2];

export function platformAt(platforms, x, y, z) {
  let best = null, bd = 1e9;
  for (const p of platforms) {
    if (p.isStair) continue;
    const d = Math.hypot(Math.max(0, p.x0 - x, x - p.x1), Math.max(0, p.z0 - z, z - p.z1)) + Math.abs(y - p.y) * 0.6;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// from 발판에서 to 발판까지의 발판 목록. 갈 수 없으면 null.
export function findPath(platforms, from, to) {
  const list = platforms.filter((p) => !p.isStair);
  const dist = new Map([[from, 0]]), prev = new Map(), open = new Set([from]);
  while (open.size) {
    let cur = null;
    for (const p of open) if (cur === null || dist.get(p) < dist.get(cur)) cur = p;
    open.delete(cur);
    if (cur === to) break;
    for (const n of list) {
      if (n === cur || n.y - cur.y > UP) continue;
      const g = gap(cur, n);
      if (g > JUMP_GAP) continue;
      const a = center(cur), b = center(n);
      const cost = Math.hypot(a[0] - b[0], a[1] - b[1]) + (g > MARGIN * 1.6 ? 3 + g * 2 : 0);
      const d = dist.get(cur) + cost;
      if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); prev.set(n, cur); open.add(n); }
    }
  }
  if (!dist.has(to)) return null;
  const path = [to];
  while (path[0] !== from) path.unshift(prev.get(path[0]));
  return { path, cost: dist.get(to) };
}

// 지금 가야 할 곳: 남은 봉인 중 걷는 거리가 가장 짧은 것 → 계단 입구 → 토끼굴 문.
export function findGoal(floor, pos, stairsOpen) {
  const here = platformAt(floor.platforms, pos.x, pos.y, pos.z);
  const route = (x, y, z, plat) => {
    const r = here && plat ? findPath(floor.platforms, here, plat) : null;
    return { x, y, z, path: r ? r.path : [], cost: r ? r.cost : 1e3 + Math.hypot(pos.x - x, pos.z - z) };
  };
  if (stairsOpen && floor.stairPath) {
    const [x, y, z] = floor.stairPath.pts[0];
    return { kind: "stairs", ...route(x - 0.45, y, z, platformAt(floor.platforms, x - 0.45, y, z)) };
  }
  if (floor.burrowGate) {
    const g = floor.burrowGate;
    return { kind: "gate", x: g.x, y: g.y, z: g.z, path: [], cost: 0 };
  }
  let best = null;
  for (const s of floor.seals) {
    if (s.lit) continue;
    const r = route(s.x, s.y, s.z, floor.platforms.find((p) => p.id === s.blockId));
    if (!best || r.cost < best.cost) best = { kind: "seal", seal: s, ...r };
  }
  return best;
}

// 길 위에서 지금 향할 점: 이미 닿은 발판은 건너뜁니다.
export function waypoint(goal, pos) {
  for (const p of goal.path.slice(1)) {
    const x = Math.max(p.x0 + 0.4, Math.min(p.x1 - 0.4, pos.x));
    const z = Math.max(p.z0 + 0.4, Math.min(p.z1 - 0.4, pos.z));
    if (Math.hypot(x - pos.x, z - pos.z) > 0.25) return { x, y: p.y, z };
  }
  return { x: goal.x, y: goal.y, z: goal.z };
}
