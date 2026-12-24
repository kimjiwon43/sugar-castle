import test from "node:test";
import assert from "node:assert/strict";
import { STRINGS, pickLang } from "../strings.js";
import { STEPS, createTutorial, currentStep, feed } from "../tutorial.js";
import { findGoal, findPath, platformAt } from "../nav.js";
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
