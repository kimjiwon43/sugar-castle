/* 토스 앱 안에서 쓰는 연결 코드: 사용자 식별키, 안전영역, 뒤로가기→종료 확인, 화면 방향, 백그라운드 전환 */
import { getAnonymousKey, getSafeAreaInsets, closeView, graniteEvent, Screen } from '@apps-in-toss/web-framework';
const T = (window.Toss = { uid: null });
const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
// 1) 사용자 식별키 — 저장해 두고 게임이 정상 시작
safe(() => Promise.resolve(getAnonymousKey()).then(r => {
  if (r && r !== 'ERROR' && r.type === 'HASH' && r.hash) { T.uid = r.hash; try { localStorage.setItem('sugar-castle.tossUid', r.hash); } catch (e) { } }
  else console.warn('toss uid', r);
}).catch(e => console.warn('toss uid', e)));
// 2) Use the greater of the CSS and host insets, never add them twice.
function applyInsets() {
  const insets = getSafeAreaInsets();
  for (const side of ['top','right','bottom','left']) {
    document.documentElement.style.setProperty('--inset-'+side, Math.max(0, Number(insets?.[side]) || 0)+'px');
  }
}
safe(applyInsets);
addEventListener('resize',()=>safe(applyInsets));
// 3-1) 방향 전환 뒤 웹뷰가 resize 를 안 보내는 경우가 있어, 크기 변화를 감시해 직접 알린다 (전체화면 유지)
{
  let lw = 0, lh = 0;
  const poke = () => { if (innerWidth !== lw || innerHeight !== lh) { lw = innerWidth; lh = innerHeight; dispatchEvent(new Event('resize')); } };
  addEventListener('orientationchange', () => { setTimeout(poke, 50); setTimeout(poke, 400); });
  if (window.visualViewport) visualViewport.addEventListener('resize', poke);
  setInterval(poke, 300);
  [100, 400, 900, 1800, 3500].forEach(ms => setTimeout(() => dispatchEvent(new Event('resize')), ms));
}
// 4) 시스템 뒤로가기 → 종료 확인 모달 (확인하면 미니앱 종료)
const ask = () => dispatchEvent(new CustomEvent('toss-exit-ask'));
safe(() => graniteEvent.addEventListener('backEvent', { onEvent: ask }));
addEventListener('toss-exit-yes', () => safe(() => closeView()));
// 5) 백그라운드/복귀 → 사운드 정지·재개
document.addEventListener('visibilitychange', () => dispatchEvent(new CustomEvent(document.hidden ? 'os-pause' : 'os-resume', { detail: {} })));

import { loadFullScreenAd, showFullScreenAd } from '@apps-in-toss/web-framework';
if (TEST_REWARD) {
  const options = { adGroupId:'ait-ad-test-rewarded-id' };
  T.reward = {
    supported:()=>loadFullScreenAd.isSupported() && showFullScreenAd.isSupported(),
    load:handlers=>loadFullScreenAd({...handlers,options}),
    show:handlers=>showFullScreenAd({...handlers,options})
  };
}
