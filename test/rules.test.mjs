import test from "node:test";
import assert from "node:assert/strict";
import { STRINGS, pickLang } from "../strings.js";
import { STEPS, createTutorial, currentStep, feed } from "../tutorial.js";
import { findGoal, findPath, platformAt } from "../nav.js";
import { FRAGILE, CRACK_HOLD, GONE_TIME, resetMelt, stepMelt, meltWaits } from "../melt.js";
import { floorBits, floorRecord, mergeFloor, starText, totalStars } from "../stars.js";
import { buildTower, STAGE_INFO } from "../stages.js";

const shape = (o) => (o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o);
const texts = (o) => (typeof o === "string" ? [o] : Object.values(o).flatMap(texts));

test("한국어와 영어 표의 키가 같다", () => {
  assert.deepEqual(shape(STRINGS.en), shape(STRINGS.ko));
  assert.equal(STRINGS.ko.floors.length, STAGE_INFO.length);
});

test("영어 표에 한글이 없다 (언어 전환 버튼 제외)", () => {
  const { langBtn, ...rest } = STRINGS.en;
  assert.deepEqual(texts(rest).filter((s) => /[가-힣]/.test(s)), []);
});

test("언어 선택 우선순위", () => {
  assert.equal(pickLang("en", "ko", "ko-KR"), "en");
  assert.equal(pickLang(null, "en", "ko-KR"), "en");
  assert.equal(pickLang(null, null, "ko-KR"), "ko");
  assert.equal(pickLang("fr", null, "ja"), "en");
});

test("튜토리얼은 해 보면 넘어가고, 앞질러 한 것도 인정한다", () => {
  const t = createTutorial();
  assert.equal(currentStep(t), "walk");
  assert.equal(feed(t, "walk", 0.5), false);
  assert.equal(feed(t, "dash"), false);
  assert.equal(feed(t, "walk", 1.0), true);
  assert.equal(currentStep(t), "jump");
  feed(t, "jump");
  assert.equal(currentStep(t), "carrot");
  feed(t, "carrot");
  feed(t, "umbrella");
  assert.equal(currentStep(t), "stairs");
  feed(t, "stairs");
  assert.equal(currentStep(t), null);
  assert.equal(STEPS.length, 5);
});

test("모든 층에서 시작점 → 모든 봉인 → 계단 입구로 가는 길이 있다", () => {
  const world = buildTower();
  for (const [i, f] of world.floors.entries()) {
    if (!f.seals.length) continue;
    const start = platformAt(f.platforms, f.spawn[0], f.spawn[1], f.spawn[2]);
    const [x, y, z] = f.stairPath.pts[0];
    const top = platformAt(f.platforms, x - 0.45, y, z);
    for (const s of f.seals) {
      const at = f.platforms.find((p) => p.id === s.blockId);
      assert.ok(findPath(f.platforms, start, at), `${i + 1}층 봉인 ${s.id} 까지 길 없음`);
      assert.ok(findPath(f.platforms, at, top), `${i + 1}층 봉인 ${s.id} → 계단 길 없음`);
    }
    assert.equal(findGoal(f, { x: f.spawn[0], y: f.spawn[1], z: f.spawn[2] }, false).kind, "seal");
  }
});

test("발판은 비만 맞아서는 무너지지 않고, 서 있을 때만 금이 가며, 다시 굳는다", () => {
  const p = { frozenTimer: 0 }; resetMelt(p);
  for (let i = 0; i < 60 * 300; i++) assert.equal(stepMelt(p, 1 / 60, 0.4, false), null);
  assert.equal(p.melt, FRAGILE);
  let t = 0;
  while (stepMelt(p, 1 / 60, 0.4, true) !== "fall") t += 1 / 60;
  assert.ok(Math.abs(t - CRACK_HOLD) < 0.05);
  let g = 0;
  while (stepMelt(p, 1 / 60, 0.4, false) !== "back") g += 1 / 60;
  assert.ok(Math.abs(g - GONE_TIME) < 0.05);
  assert.ok(p.melt < FRAGILE);
});

test("금이 간 발판도 대시(얼림)로 살릴 수 있다", () => {
  const p = { frozenTimer: 0 }; resetMelt(p);
  p.melt = FRAGILE; stepMelt(p, 0.5, 0.4, true);
  assert.ok(p.crack > 0);
  p.frozenTimer = 4.5; stepMelt(p, 1 / 60, 0.4, true);
  assert.equal(p.crack, 0);
});

test("안내에서 걷기·점프·우산을 읽는 동안에는 녹지 않는다", () => {
  assert.deepEqual(STEPS.filter(meltWaits), ["walk", "jump", "umbrella"]);
  assert.equal(meltWaits(null), false);
});

test("별은 나눠 모을 수 있고, 예전 저장과 깨진 저장도 읽는다", () => {
  const old = { maxFloor: 4, clears: 1 };
  assert.equal(totalStars(old), 0);
  mergeFloor(old, 2, floorBits(true, 3), 40.04);
  assert.equal(starText(floorRecord(old, 2).s), "★★☆");
  assert.deepEqual(mergeFloor(old, 2, floorBits(false, 0), 35), { newStars: 1, best: true });
  assert.equal(mergeFloor(old, 2, floorBits(false, 1), 50).best, false);
  assert.deepEqual(floorRecord(old, 2), { s: 7, t: 35 });
  assert.equal(totalStars({ floors: [null, { s: "x" }, 5] }), 0);
});
