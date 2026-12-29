// 층마다 별 3개: 통과 · 한 번도 떨어지거나 맞지 않기 · 당근 모두 먹기. 순수 로직 (저장은 main.js).
export const CLEAR = 1, CLEAN = 2, CARROTS = 4;
export const FLOORS = 30;

export const starCount = (bits) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
export const starText = (bits) => "★".repeat(starCount(bits)) + "☆".repeat(3 - starCount(bits));

export function floorBits(clean, carrotsLeft) {
  return CLEAR | (clean ? CLEAN : 0) | (carrotsLeft === 0 ? CARROTS : 0);
}

const read = (list, i) => {
  const r = Array.isArray(list) ? list[i] : null;
  return { s: Number(r?.s) & 7 || 0, t: Number(r?.t) > 0 ? Number(r.t) : 0 };
};
// 예전 저장에는 floors 가 없습니다. 그때는 빈 기록으로 봅니다.
export const floorRecord = (progress, i) => read(progress.floors, i);

// 이번 결과를 합칩니다. 별은 여러 번에 나눠 모아도 되고, 시간은 가장 빠른 것만 남깁니다.
export function mergeFloor(progress, i, bits, time) {
  const old = read(progress.floors, i);
  const t = Math.round(time * 10) / 10;
  const list = Array.from({ length: FLOORS }, (_, k) => read(progress.floors, k));
  list[i] = { s: old.s | bits, t: old.t ? Math.min(old.t, t) : t };
  progress.floors = list;
  return { newStars: starCount(list[i].s) - starCount(old.s), best: old.t > 0 && t < old.t };
}

export const totalStars = (progress) =>
  Array.from({ length: FLOORS }, (_, i) => starCount(read(progress.floors, i).s)).reduce((a, b) => a + b, 0);
