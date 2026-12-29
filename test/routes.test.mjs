import test from "node:test";
import assert from "node:assert/strict";
import { buildTower } from "../stages.js";
import { platformAt } from "../nav.js";
import { CRACK_HOLD } from "../melt.js";
import { collect } from "../journey.js";

const world = buildTower();
const { floors } = world;
const inside = (p, {x,z}) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1;
const gap = (a,b) => Math.hypot(
  Math.max(0, b.x0-a.x1, a.x0-b.x1),
  Math.max(0, b.z0-a.z1, a.z0-b.z1),
);

// Static conservative estimate. Check both extremes of moving keys and allow
// takeoff at the pad edge. Physics, steering and lightning are tested separately.
function canCross(a,b) {
  const up = b.y-a.y + 0.15 * ((a.kind === "key") + (b.kind === "key"));
  const vy = a.kind === "jelly" ? 6.55 : 5;
  const gravity = 19.5;
  const d = vy**2 - 2*gravity*up;
  return d >= 0 && gap(a,b) <= 4.2 * ((vy + Math.sqrt(d))/gravity - 1/30);
}

test("렌더 범위, 블록 ID, 29개 계단의 실제 착지점", () => {
  assert.equal(floors.length, 30);
  assert.equal(new Set(floors.map(f => f.info.layout)).size, floors.length);
  assert.ok(world.blockCount <= 512);
  let end = 0;
  for (const [i,f] of floors.entries()) {
    assert.equal(f.first, end);
    end += f.count;
    for (let k = f.first; k < end; k++) {
      const id = world.mesh.meta[k*4+1];
      if (world.platforms[id]?.floor !== i) assert.fail("invalid block " + id);
    }
    if (i < floors.length-1) assert.deepEqual(f.stairPath.pts.at(-1), floors[i+1].spawn);
    else assert.ok(f.burrowGate && !f.stairPath);
  }
  assert.equal(end, world.mesh.count);
});

test("90개 당근의 위치·단일 획득·복귀 경로", () => {
  const g = {carrots: 0};
  for (const [i,f] of floors.entries()) {
    assert.equal(f.carrots.length, 3);
    assert.equal(new Set(f.carrots.map(c => [c.x,c.z].join())).size, 3);
    for (const c of f.carrots) {
      const p = f.platforms.find(p => !p.isStair && inside(p,c) && Math.abs(c.y-p.y-0.55)<1e-6);
      assert.ok(p, i+1);
      assert.ok(f.route.some(w => w.kind === "carrot" && w.x === c.x && w.z === c.z));
      Object.assign(g, {px:c.x, py:p.y, pz:c.z, floor:i});
      const copy = {...c};
      assert.ok(collect(copy, g, c.x-0.1,p.y,c.z));
      assert.ok(!collect(copy, g, c.x,p.y,c.z));
    }
    const pads = f.platforms.filter(p => !p.isStair);
    const start = platformAt(pads,...f.spawn);
    for (const reverse of [false,true]) {
      const visited = new Set([start]);
      for (const a of visited) for (const b of pads)
        if (!visited.has(b) && (reverse ? canCross(b,a) : canCross(a,b))) visited.add(b);
      assert.equal(visited.size,pads.length,"floor " + (i+1));
    }
  }
  assert.equal(g.carrots,90);
});

test("모든 수집 경로의 점프·균열 여유·목표 시간 추정", () => {
  for (const f of floors) {
    const note = f.info.id + "층";
    const path = f.route;
    assert.equal(path.filter(w => w.kind === "seal").length, f.seals.length, note);
    let seconds = f.stairPath ? 3 : 0.55;
    for (let j=1;j<path.length;j++) {
      const a = path[j-1], b = path[j];
      const from = platformAt(f.platforms,a.x,a.y,a.z);
      const to = platformAt(f.platforms,b.x,b.y,b.z);
      assert.ok(canCross(from,to), note + " " + a.cell + "→" + b.cell);
      const travel = Math.hypot(a.x-b.x,a.z-b.z) / 4.2;
      // Ideal traversal at normal air speed with 0.25 s per steering change.
      seconds += travel + 0.25;
      if (!from.safe) assert.ok(travel < CRACK_HOLD, note);
    }
    assert.ok(seconds < f.info.par,note);
  }
});

test("GPU 화면에 함께 그리는 다섯 층의 블록 번호가 겹치지 않는다",()=>{
  for(let i=0;i<floors.length;i++){
    const ids=floors.slice(i,i+5).flatMap(f=>f.platforms.map(p=>p.id%128));
    assert.equal(new Set(ids).size,ids.length);
  }
});
