/* 토스 미니앱: 뒤로가기/닫기 시 종료 확인 모달 */
(function () {
  document.body.classList.add('toss');
  const ov = document.createElement('div');
  ov.id = 'tossExit';
  ov.style.cssText = 'position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;background:rgba(40,30,40,.55);font-family:inherit';
  ov.innerHTML = '<div style="background:#fff8e6;border:4px solid #4a3b47;border-radius:24px;padding:26px 34px;text-align:center;max-width:80%;box-shadow:0 6px 0 #4a3b47"><div style="font:900 26px/1.3 sans-serif;color:#4a3b47;margin-bottom:6px">설탕성을 종료할까요?</div><div style="font:700 17px/1.4 sans-serif;color:#7a6a74;margin-bottom:18px">진행 상황은 자동으로 저장돼요</div><button id="tossExitNo" style="font:900 20px sans-serif;padding:12px 26px;margin:0 8px;border:3px solid #4a3b47;border-radius:16px;background:#8fe3b3;color:#4a3b47">계속하기</button><button id="tossExitYes" style="font:900 20px sans-serif;padding:12px 26px;margin:0 8px;border:3px solid #4a3b47;border-radius:16px;background:#fff;color:#4a3b47">종료</button></div>';
  document.body.appendChild(ov);
  const hide = () => { ov.style.display = 'none'; };
  addEventListener('toss-exit-ask', () => {
    if (ov.style.display === 'flex') { hide(); return; }
    if (document.body.dataset.screen === 'play') document.getElementById('btn-pause').click();
    ov.style.display = 'flex';
  });
  ov.querySelector('#tossExitNo').onclick = hide;
  ov.querySelector('#tossExitYes').onclick = () => { dispatchEvent(new Event('toss-exit-yes')); };
})();

/* 새 창 대신 게임 안에서 개인정보 안내를 보여 준다 (토스는 밖으로 나가는 창을 허용하지 않는다) */
(function () {
  let box;
  window.open = url => {
    if (!/privacy\.html/.test(String(url)) || box) return null;
    box = document.createElement('div');
    box.id = 'tossPrivacy';
    box.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#fff;display:flex;flex-direction:column;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    const shut = document.createElement('button');
    shut.textContent = document.documentElement.lang === 'en' ? 'Close' : '닫기';
    shut.style.cssText = 'align-self:flex-end;flex:none;margin:10px 14px;min-width:88px;min-height:44px;font:700 17px sans-serif;border:2px solid #4a3b47;border-radius:12px;background:#fff8e6;color:#4a3b47';
    shut.onclick = () => { box.remove(); box = null; };
    const page = document.createElement('div');
    page.style.cssText = 'flex:1;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;user-select:text';
    for (const k of ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointermove', 'pointerup', 'wheel', 'click', 'keydown']) box.addEventListener(k, e => e.stopPropagation());
    box.append(shut, page); document.body.append(box);
    fetch('privacy.html').then(r => r.text()).then(t => {
      const d = new DOMParser().parseFromString(t, 'text/html');
      d.querySelectorAll('script').forEach(s => s.remove());
      d.querySelectorAll('a[href]').forEach(a => { a.textContent += ' (' + a.getAttribute('href') + ')'; a.removeAttribute('href'); a.style.wordBreak = 'break-all'; });
      const css = [...d.querySelectorAll('style')].map(s => s.textContent.replace(/(^|[},\s])(body|html|:root)(?=[\s,{])/g, '$1:host')).join('\n');
      const root = page.attachShadow({ mode: 'open' });
      root.innerHTML = '<style>' + css + '\n:host{display:block}main,.in{max-width:720px;margin:0 auto;padding:0 20px 30px}</style><div class="in">' + d.body.innerHTML + '</div>';
    });
    return null;
  };
})();
