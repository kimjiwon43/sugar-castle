import * as opening from "./cinema.js?v=66";
// Storybook vignettes share the game's rose cloak, lamplight and icing colours.
// Scene numbers are local to the book. Floor indices, like G.floor, start at 0.
const book = {
  ko: {
    intro: [
      ["달콤한 초대", "별사탕을 따러 설탕성 꼭대기에 올랐어요."],
      ["후두둑, 쏴아!", "폭우에 다리가 녹아 버렸어요.\n남은 길은 아래로 난 계단뿐!"],
      ["저 불빛은 우리 집이야!", "우산을 모두 켜서 황금 계단을 열어요.\n집까지, 서른 층을 내려가요."],
    ],
    ending: [
      ["똑, 똑똑.", "우리만 아는 신호를 보냈어요."],
      ["문이 열렸어요", "“엄마, 나야!”"],
      ["“알지.”", "“네 발소리부터 알아들었단다.”"],
      ["다녀왔어요", "엄마 품에 안기자, 긴 비가 그쳤어요."],
    ],
    recall: {
      5: "똑, 똑똑. 우리 집 문을 두드리는 박자다.",
      10: "푸딩이 흔들리니 식탁 위 수프가 생각나.",
      15: "엄마는 당근을 별 모양으로 썰어 주셨지.",
      20: "“비 오는 밤엔 창가에 등을 켜 둘게.”",
      25: "저 아래, 별빛보다 노란 불이 보여!",
      29: "문 앞이야. 똑, 똑똑. 기억하겠지?",
    },
    skip: "건너뛰기", next: "다음", start: "내려가기", end: "여정 기록", replay: "이야기와 연습",
  },
  en: {
    intro: [
      ["A sweet invitation", "I climbed Sugar Castle to pick candy stars."],
      ["Then the rain came", "The downpour melted the bridge!\nOnly the stairs below me remained."],
      ["That light is home!", "Light every umbrella to open the golden stairs.\nThirty floors down to home."],
    ],
    ending: [
      ["Tap, tap-tap.", "I knocked our secret knock."],
      ["The door swung open", "“Mum, it’s me!”"],
      ["“I know.”", "“I knew your footsteps before you knocked.”"],
      ["Home at last", "In Mum’s arms, the long rain finally stopped."],
    ],
    recall: {
      5: "Tap, tap-tap. My secret knock at home.",
      10: "The pudding wobbles like soup on our table.",
      15: "Mum always cut carrots into little stars.",
      20: "“On rainy nights, I’ll leave a light in the window.”",
      25: "Down there! A light brighter than the stars.",
      29: "At last, the door. Tap, tap-tap. Will she remember?",
    },
    skip: "Skip", next: "Next", start: "Descend", end: "Results", replay: "Story & practice",
  },
};
export function memory(floor, lang) { return book[lang].recall[floor]; }

const seenKey = "sugarCastleOpening1";
const hideKey = "sugarCastleHideOpening";
let hideOpening = false;
try { hideOpening = localStorage.getItem(hideKey) === "1"; } catch { /* session only */ }

export function storyTitle(lang, practice) {
  let button = document.querySelector("#t-story");
  if (!button) {
    button = document.createElement("button");
    button.id = "t-story";
    document.querySelector("#t-lang").before(button);
  }
  button.parentElement.classList.toggle("has-progress", document.querySelector("#t-continue")?.style.display !== "none");
  button.textContent = book[lang].replay;
  button.onclick = () => playStory("intro", lang, practice, true);
}

// One small, reusable illustration per actor, with gestures applied to groups.
const carrot = '<path d="M0 0Q-9-14-2-11L0-4Q5-18 6-9L3 0" fill="#b6da88"/><path d="M-7 1Q-7-5 0-4T7 1Q6 9 0 15Q-5 13-7 1" fill="#ffa044"/><path d="M-5 2H0M2 6H5" stroke="#ce6236" stroke-width="2"/>';
const umbrella = '<path d="M0-8V9Q-1 16-5 10" fill="none" stroke="#ffe393" stroke-width="2.5"/><path d="M-14 0Q-12-12 0-12T14 0Q7-4 0 0Q-7-4-14 0" fill="#ff8eac"/><path d="M-5-2Q-4-12 0-12T5-2L0 0" fill="#fff1be"/>';
function rabbit(x, y, scale, adult = false) {
  return `<g transform="translate(${x} ${y}) scale(${adult ? -scale : scale} ${scale})">
    <ellipse cy="-1" rx="24" ry="5" fill="#401d4c" opacity=".35"/>
    <g class="sc-breathe">
      <path fill="#fff1dc" d="M-16-7q-8-4-7 4t10 1H14q9 0 4-6Z"/>
      <path fill="${adult ? "#508188" : "#ad3958"}" d="M-10-35Q-19-14-28-9Q-10-2 16-7L11-34"/>
      <path fill="${adult ? "#89bfb1" : "#eb6777"}" d="M-9-33Q-10-18-17-8Q-4-4 16-7L10-32"/>
      <path fill="none" stroke="#ffd792" stroke-width="2" d="M-21-10Q-6-5 15-9"/>
      <circle cx="-21" cy="-16" r="5.5" fill="#ffedd9"/>
      <g transform="rotate(-12 0 -41)">
        <ellipse cx="-9" cy="-62" rx="6" ry="19" fill="#fff1dd"/>
        <ellipse cx="-8" cy="-64" rx="2.5" ry="13" fill="#ffb4b1"/>
        <ellipse cx="8" cy="-62" rx="6" ry="18" fill="#ffdfd3"/>
        <ellipse cx="9" cy="-64" rx="2.5" ry="13" fill="#f3a6ac"/>
      </g>
      <ellipse cy="-41" rx="21" ry="17" fill="#fff4e1"/>
      <ellipse cx="-6" cy="-35" rx="5" ry="2.7" fill="#ffb0a0"/>
      <path d="M0-42v3M15-42v3" stroke="#412138" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M6-38h4l-2 2Z" fill="#a04e59"/>
      <path d="M-14-26Q-3-21 12-25" stroke="#ffe49c" stroke-width="4" fill="none"/>
      <ellipse cx="11" cy="-17" rx="5" ry="6" fill="#fff4e1"/>
      ${adult ? "" : `<g transform="translate(23 -15)"><circle r="39" fill="url(#sc-aura)"/><rect x="-6" y="-8" width="12" height="15" rx="5" fill="#fff9b7"/><path d="M-5-9H5M-5 7H5" stroke="#b67739" stroke-width="3"/></g>`}
    </g></g>`;
}
// Start decoding during the last floor, not on the title screen.
export const endingFilm=()=>import("./homecoming.js?v=66");

export function playStory(kind, lang, complete, replay = false) {
  if (document.getElementById("storybook")) return;
  const intro = kind === "intro";
  if (intro && hideOpening && !replay) return complete();
  const words = book[lang], pages = words[kind];
  const dialog = document.createElement("dialog");
  dialog.id = "storybook";
  dialog.className="sc-dream";
  dialog.setAttribute("aria-labelledby","sc-heading");
  dialog.innerHTML = `<div class="sc-scene"></div>
    <div class="sc-caption" aria-live="polite" aria-atomic="true"><h2 id="sc-heading"></h2><p></p></div>
    <div class="sc-tools"><button type="button" class="sc-skip">${words.skip}</button>
      <div class="sc-pages" aria-hidden="true">${"<i></i>".repeat(pages.length)}</div>
      <button type="button" class="gold" autofocus></button></div>`;
  if (intro) {
    const label = document.createElement("label");
    label.className = "skip-pref";
    const option = document.createElement("input");
    option.type = "checkbox";
    option.id = "hide-opening";
    option.checked = hideOpening;
    option.onchange = () => {
      hideOpening = option.checked;
      try { localStorage.setItem(hideKey, hideOpening ? "1" : "0"); } catch { /* session only */ }
    };
    label.append(option, lang === "ko" ? "다음부터 보지 않기" : "Don’t show again");
    dialog.querySelector(".sc-tools").prepend(label);
  }
  document.body.append(dialog);
  const cues=intro ? [0,5.1,10.4] : [0,4.2,6.6,11];
  const canvas=document.createElement("canvas");
  canvas.width=1024; canvas.height=512; canvas.className="sc-art";
  dialog.querySelector(".sc-scene").append(canvas);
  const ctx=canvas.getContext("2d");
  const next=dialog.querySelector(".gold");
  const track=new Audio(intro ? "dream.mp3" : "homecoming.mp3");
  try {track.muted=localStorage.getItem("sugarCastleMuted")==="1";} catch {}
  let frame, epoch, pausedAt, film, current=-1;
  function caption(page) {
    const [title,line]=pages[page];
    dialog.querySelector("h2").textContent=title;
    dialog.querySelector("p").textContent=line;
    dialog.querySelectorAll("i").forEach((el,n)=>el.classList.toggle("lit",n===page));
    next.textContent=page<pages.length-1 ? words.next : intro ? words.start : words.end;
    current=page;
  }
  function close() {
    if (!dialog.isConnected) return;
    cancelAnimationFrame(frame);
    track.pause();
    document.removeEventListener("visibilitychange",visibility);
    if (intro) {
      try {localStorage.setItem(seenKey,"1");} catch {}
    }
    if (dialog.open) dialog.close?.();
    dialog.remove();
    complete();
  }
  function tick() {
    if (!dialog.isConnected || document.hidden) return;
    const seconds=(performance.now()-epoch)/1000;
    if(seconds>=16) return close();
    let page=0;
    while(page+1<cues.length && seconds>=cues[page+1]) page++;
    if(page!==current) caption(page);
    film?.paint(ctx,seconds,lang);
    if(!track.paused && track.readyState && Math.abs(track.currentTime-seconds)>.22) track.currentTime=seconds;
    frame=requestAnimationFrame(tick);
  }
  function resume() {
    if (!dialog.isConnected || document.hidden || epoch==null) return;
    if (!track.muted) track.play().catch(()=>{});
    tick();
  }
  function visibility(){
    if(epoch==null)return;
    if(document.hidden){
      pausedAt=performance.now();track.pause();cancelAnimationFrame(frame);
    }else if(pausedAt!=null){
      epoch+=performance.now()-pausedAt;pausedAt=null;resume();
    }
  }
  dialog.querySelector(".sc-skip").onclick=close;
  next.onclick=()=>{
    if(current===pages.length-1)return close();
    const seek=cues[current+1];
    if(epoch!=null)epoch=performance.now()-seek*1000;
    if(track.readyState)track.currentTime=seek;
    caption(current+1);
  };
  dialog.oncancel=e=>{e.preventDefault();close();};
  document.addEventListener("visibilitychange",visibility);
  caption(0);
  const source=intro ? Promise.resolve(opening) : endingFilm();
  source.then(async mod=>{await mod.ready;film=mod;})
    .catch(()=>{canvas.style.display="none";})
    .finally(()=>{
      if(!dialog.isConnected)return;
      epoch=performance.now()-cues[current]*1000;
      if(document.hidden) pausedAt=performance.now();
      else resume();
    });
  if (dialog.showModal) dialog.showModal();
  else dialog.setAttribute("open", "");
}

// Animate the action inside the existing hint header, without adding HUD height.
export function showDemo(step) {
  const header = document.querySelector("#tut-head");
  let demo = header.querySelector(".sc-demo");
  if (!step) { demo?.remove(); return; }
  if (demo?.dataset.action === step) return;
  if (!demo) {
    demo = document.createElement("span");
    demo.className = "sc-demo";
    demo.setAttribute("aria-hidden","true");
    header.querySelector("#tut-step").after(demo);
  }
  demo.dataset.action = step;
  const target = step === "carrot" ? carrot : step === "umbrella" ? umbrella : "";
  demo.innerHTML = `<svg viewBox="0 0 96 36">
    <path d="${step==="stairs"?"M1 21H40V26H57V31H74V35H94":step==="jump"?"M1 33H35M59 33H94":"M1 33H94"}" stroke="#f4c885" stroke-width="2" fill="none"/>
    <g transform="translate(70 19)"><g class="sc-prize">${target}</g></g>
    <g class="sc-example">${rabbit(16,step==="stairs"?20:32,.26)}</g></svg>`;
}
