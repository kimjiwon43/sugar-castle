// 1층 플레이 속 안내. 순수 로직 (화면·저장은 main.js).
export const STEPS = ["walk", "jump", "carrot", "umbrella", "stairs"];
export const WALK_GOAL = 1.4;

export function createTutorial() {
  return { done: new Set(), walked: 0 };
}

export function currentStep(t) {
  return STEPS.find((id) => !t.done.has(id)) || null;
}

// 게임 이벤트를 받습니다. 순서를 앞질러 해 본 단계도 인정합니다.
// "walk" 는 amount(이동 거리)를 누적합니다. "stairs"(아래층 도착)는 안내 전체를 끝냅니다.
// 현재 단계가 바뀌면 true.
export function feed(t, event, amount = 0) {
  const before = currentStep(t);
  if (event === "walk") {
    t.walked += amount;
    if (t.walked >= WALK_GOAL) t.done.add("walk");
  } else if (event === "stairs") {
    for (const id of STEPS) t.done.add(id);
  } else if (STEPS.includes(event)) {
    t.done.add(event);
  }
  return currentStep(t) !== before;
}
