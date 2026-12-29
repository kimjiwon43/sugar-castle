// No production ad group is configured. Only the Toss QA build supplies this adapter.
export function rewardAvailable() {
  try { return !!globalThis.Toss?.reward?.supported(); } catch { return false; }
}
export function requestReward(adapter = globalThis.Toss?.reward, timeout = 9000) {
  return new Promise(resolve => {
    let cancelLoad, cancelShow, timer, done=false, showing=false, earned=false;
    const finish = () => {
      if (done) return;
      done=true;
      clearTimeout(timer);
      resolve(earned);
      try { cancelLoad?.(); cancelShow?.(); } catch {}
    };
    timer = setTimeout(finish, timeout);
    try {
      cancelLoad = adapter.load({
        onError:finish,
        onEvent: e => {
          if (done || showing || e.type !== "loaded") return;
          showing=true;
          clearTimeout(timer);
          timer=setTimeout(finish,120000);
          try {
            cancelShow=adapter.show({
              onError:finish,
              onEvent: event => {
                if (done) return;
                if (event.type==="userEarnedReward") earned=true;
                if (["dismissed","failedToShow"].includes(event.type)) finish();
              }
            });
          } catch { finish(); }
        }
      });
    } catch { finish(); }
  });
}
