// 설탕 발판이 녹고, 금 가고, 무너졌다가 다시 굳는 규칙. 순수 로직 (화면·소리는 main.js).
// 비를 맞기만 해서는 무너지지 않습니다. 다 녹은 발판에 "서 있을 때"만 금이 가고,
// 무너진 발판은 잠시 뒤 다시 굳으므로 층을 끝낼 길이 끊긴 채 남지 않습니다.
export const FRAGILE = 0.86; // 날씨만으로 녹는 한계. 이만큼 녹은 발판은 밟으면 금이 갑니다.
export const CRACK_HOLD = 0.9; // 금 간 발판이 버티는 시간 (걸어서 건너는 데 약 0.5초)
export const GONE_TIME = 2.6; // 무너진 발판이 다시 굳을 때까지
const BACK_MELT = 0.3;

export function resetMelt(p) {
  p.melt = 0;
  p.crack = 0;
  p.gone = 0;
}

// rate: 이 발판이 1초에 녹는 양. 무너지거나(“fall”) 다시 굳는(“back”) 순간에만 이름을 돌려줍니다.
export function stepMelt(p, dt, rate, standing) {
  if (p.gone > 0) {
    p.gone -= dt;
    if (p.gone > 0) return null;
    p.gone = 0;
    p.melt = BACK_MELT;
    p.frozenTimer = 1.2;
    return "back";
  }
  if (p.frozenTimer > 0) {
    p.frozenTimer = Math.max(0, p.frozenTimer - dt);
    p.melt = Math.max(0, p.melt - dt * 0.06);
    p.crack = 0;
    return null;
  }
  p.melt = Math.min(FRAGILE, p.melt + dt * rate * (standing ? 1.55 : 0.4));
  if (standing && p.melt >= FRAGILE) p.crack += dt / CRACK_HOLD;
  else p.crack = Math.max(0, p.crack - dt * 1.5);
  if (p.crack < 1) return null;
  p.crack = 0;
  p.melt = 1;
  p.gone = GONE_TIME;
  return "fall";
}

// 안내 중에는 읽는 동안 녹지 않습니다. 대시를 배우는 단계부터 보통 비로만 녹습니다.
export const meltWaits = (step) => step === "walk" || step === "jump" || step === "umbrella";
