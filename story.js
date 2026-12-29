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
      ["똑, 똑똑.", "“내가 문 두드리는 소리, 기억할까?”"],
      ["어서 와, 우리 아가.", "“네 발소리부터 알아들었지.\n자, 당근 수프가 아직 따뜻하단다.”"],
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
      ["Tap, tap-tap.", "“Will she remember my special knock?”"],
      ["Welcome home, little one.", "“I knew your footsteps.\nCome in, your carrot soup is still warm.”"],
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
let seen = false;
try { seen = localStorage.getItem(seenKey) === "1"; } catch { /* session only */ }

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
const star = '<path fill="#fff3a9" d="M0-9 2-2 7 0 2 2 0 9-2 2-7 0-2-2Z"/>';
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
function tower(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-25 0H25V296H-25Z" fill="url(#sc-wall)"/>
    <path d="M-32 0Q-9-27 0-82Q8-28 32 0Z" fill="#ce6081"/>
    <path d="M-20-16 13-30M-12-36 8-46M-5-59 4-64" stroke="#ffb7bb" stroke-width="5"/>
    <circle cy="-82" r="5" fill="#ffe198"/>
    <path d="M-34-1H34" stroke="#fff0de" stroke-width="10" stroke-linecap="round"/>
    <path d="M-7 46V24A7 7 0 0 1 7 24V46Z" fill="#ffe299" stroke="#ab6377" stroke-width="3"/>
    <path d="M-30 66H30M-30 118H30" stroke="#ffd7c0" stroke-width="8"/>
    </g>`;
}
const hill = `<path d="M-20 22Q-8-66 74-66T165 22" fill="#575677"/>
  <path d="M-22 5Q-12-78 74-78T167 5L146-6Q134-26 126-16L108-34 91-27 65-35 44-24 33-30 13-14Z" fill="#729984"/>
  <g fill="#ee9a9b">${Array.from({length:16}, (_,i) => `<circle cx="${i*8+9}" cy="${-38-28*Math.sin(i/15*Math.PI)}" r="${2+i%3}"/>`).join("")}</g>
  <path d="M46 4V-22A28 28 0 0 1 102-22V4Z" fill="#ffe59b" stroke="#a86159" stroke-width="6"/>
  <circle cx="74" cy="-12" r="75" fill="url(#sc-aura)"/>
  <circle cx="19" cy="-19" r="11" fill="#ffdf8e" stroke="#9b525c" stroke-width="4"/>
  <path d="M19-31V-7M7-19H31" stroke="#9b525c" stroke-width="3"/>`;

function moonVeil(wet) {
  const dust = Array.from({length:26}, (_,n) =>
    `<circle cx="${(n*163+5)%480}" cy="${(n*43+15)%168}" r="${2+n%8}" fill="url(#sc-dust)"/>`).join("");
  return `<defs>
    <radialGradient id="sc-pearl" cx=".32" cy=".29" r=".78"><stop stop-color="#fffef6"/><stop offset=".63" stop-color="#ffefc2"/><stop offset="1" stop-color="#ffbdbc"/></radialGradient>
    <radialGradient id="sc-dust"><stop stop-color="#fffce7"/><stop offset=".2" stop-color="#ffda9b" stop-opacity=".68"/><stop offset="1" stop-color="#ffcfd7" stop-opacity="0"/></radialGradient>
    <linearGradient id="sc-silk" x2=".2" y2="1"><stop stop-color="#60dbff" stop-opacity="0"/><stop offset=".64" stop-color="#aab5ff" stop-opacity=".11"/><stop offset="1" stop-color="#ffbfe8" stop-opacity=".53"/></linearGradient>
    <linearGradient id="sc-fog" x2="0" y2="1"><stop stop-color="#f7dcff" stop-opacity=".62"/><stop offset="1" stop-color="#b8afff" stop-opacity="0"/></linearGradient>
    </defs>
    <g class="sc-silk" opacity="${wet ? .38:.82}">
      <path d="M-40 0H500V10C362 2 253 136 125 87S34 72-40 98Z" fill="url(#sc-silk)"/>
      <path d="M-36-32H426C308 7 237 119 104 66Q28 37-36 89Z" fill="url(#sc-silk)"/>
    </g>
    <g opacity="${wet ? .38:1}">
      <circle cx="331" cy="80" r="113" fill="url(#sc-dust)"/>
      <circle cx="331" cy="80" r="42" fill="url(#sc-pearl)"/>
      <g fill="none" stroke="#ffeac9" stroke-width=".65" opacity=".59">
      <circle cx="331" cy="80" r="48"/><circle cx="331" cy="80" r="53" stroke-dasharray="1 5"/>
      <ellipse cx="331" cy="80" rx="85" ry="15" transform="rotate(-23 331 80)"/></g>
      <g class="sc-float">${dust}</g>
    </g>
    <g class="sc-wish" opacity=".9"><path d="M106 3L199 46" stroke="#ffefd2" stroke-width=".7"/><g transform="translate(199 46) scale(.51)">${star}</g></g>`;
}

function scene(i) {
  const wet = i === 1 || i === 2;
  const home = i >= 3;
  const sky = wet ? ["#15183c","#58568e","#bc94bc"] : home ? ["#644371","#f29682","#ffdda7"] : ["#181848","#7364ae","#ffc3b1"];
  const sparkles = Array.from({length:34}, (_,n) =>
    `<g transform="translate(${(n*173+7)%480} ${n*37%169}) scale(${0.11+n%6*.076})"><g class="sc-spark" style="animation-delay:-${n*.24}s">${star}</g></g>`).join("");
  return `<svg viewBox="0 0 480 248" aria-hidden="true" class="sc-art">
    <defs>
      <linearGradient id="sc-sky" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset=".68" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient>
      <linearGradient id="sc-wall"><stop stop-color="#a95d7c"/><stop offset=".7" stop-color="#ffc9b6"/><stop offset="1" stop-color="#ffd5bb"/></linearGradient>
      <radialGradient id="sc-aura"><stop stop-color="#ffdb66" stop-opacity=".88"/><stop offset="1" stop-color="#ffc366" stop-opacity="0"/></radialGradient>
      <pattern id="sc-drizzle" width="60" height="64" patternUnits="userSpaceOnUse"><path d="M14 3l-5 18M48 12l-2 7M31 33l-7 25M60 46l-3 12" stroke="#bce5ff" stroke-linecap="round" stroke-width="1.6"/></pattern>
    </defs>
    <path d="M0 0H480V248H0Z" fill="url(#sc-sky)"/>
    ${home ? '<circle cx="331" cy="80" r="124" fill="url(#sc-aura)" opacity=".68"/><circle cx="331" cy="80" r="42" fill="#fff3ca" opacity=".96"/>' : moonVeil(wet)}
    ${sparkles}
    <path d="M0 126Q36 95 84 127Q124 110 158 142Q203 121 258 147Q303 105 374 111Q451 70 480 103V248H0Z" fill="#ffdddf" opacity=".29"/>
    <g opacity=".46">${tower(43,123,.95)}${tower(97,152,.67)}${tower(420,114,1.13)}${tower(462,131,.76)}</g>
    ${home ? `<path d="M0 185Q124 128 240 173T480 150V248H0Z" fill="#775775"/>
      <path d="M0 201Q270 169 480 193V248H0Z" fill="#615473"/>
      <g transform="translate(210 192) scale(1.65)">${hill}</g>
      <path d="M350 194Q253 209 275 248H119Q154 205 321 194Z" fill="#df9988"/>
      ${rabbit(i===4?224:181,210,1.25)}
      ${i===4?rabbit(293,210,1.6,true):""}
      <g fill="#ffb4a8">${Array.from({length:28},(_,n)=>`<circle cx="${n%2 ? 485-(n*47%177) : (n*29%127)}" cy="${192+n*19%62}" r="${2+n%6}"/>`).join("")}</g>` :
      `<path class="sc-mist" d="M-40 139 Q25 112 110 147T260 130T365 139T525 113V220H-40Z" fill="url(#sc-fog)"/>
      <g>${tower(28,77,1.2)}${tower(81,95,.8)}</g>
      ${i===2 ? `<path d="M282 248Q330 181 417 209Q466 199 480 184V248Z" fill="#514661"/><g transform="translate(328 213) scale(.79)">${hill}</g>
          <g transform="translate(110 75) scale(1.6)">${umbrella}</g>
          ${Array.from({length:8},(_,n)=>`<path d="M${202+n*15} ${130+n*14}h33v14h-33Z" fill="#e59a53" stroke="#ffe59b" stroke-width="3"/>`).join("")}` :
        `<g transform="translate(285 86) scale(1.48)"><circle r="33" fill="url(#sc-aura)"/><g class="sc-spark">${star}</g></g>
         <path d="M370 185H480V248H370Z" fill="url(#sc-wall)"/><path d="M370 182H480" stroke="#fff0d7" stroke-width="15" stroke-linecap="round"/>
         ${i===0 ? '<path d="M218 189Q302 147 381 185" stroke="#fbd3b9" stroke-width="15" fill="none"/>' :
          '<g class="sc-drop" fill="#ffbed3"><rect x="249" y="162" width="19" height="19" transform="rotate(27 249 162)"/><rect x="304" y="186" width="12" height="12"/><circle cx="332" cy="171" r="6"/></g>'}`}
      <g transform="translate(0 ${i===2?-53:0})"><path d="M0 180H229V310H0Z" fill="url(#sc-wall)"/>
        <path d="M0 182H229" stroke="#fff2e2" stroke-width="15" stroke-linecap="round"/>
        <path d="M0 209H229M0 237H229" stroke="#ce7081" stroke-width="9"/>
        ${rabbit(175,178,i===2?1.05:1.31)}</g>`}
    ${home ? "" : '<path class="sc-mist" d="M-40 236Q49 214 126 232T304 225T525 220V270H-40Z" fill="url(#sc-fog)" opacity=".72"/>'}
    ${wet?'<rect x="0" y="-192" width="540" height="450" fill="url(#sc-drizzle)" class="sc-rain" opacity=".54"/>':""}
    </svg>`;
}

export function playStory(kind, lang, complete, replay = false) {
  if (document.getElementById("storybook")) return;
  const intro = kind === "intro";
  if (intro && seen && !replay) return complete();
  const words = book[lang], pages = words[kind];
  const dialog = document.createElement("dialog");
  dialog.id = "storybook";
  if (intro) dialog.className="sc-dream";
  dialog.setAttribute("aria-labelledby","sc-heading");
  dialog.innerHTML = `<div class="sc-scene"></div>
    <div class="sc-caption" aria-live="polite" aria-atomic="true"><h2 id="sc-heading"></h2><p></p></div>
    <div class="sc-tools"><button type="button" class="sc-skip">${words.skip}</button>
      <div class="sc-pages" aria-hidden="true">${"<i></i>".repeat(pages.length)}</div>
      <button type="button" class="gold" autofocus></button></div>`;
  document.body.append(dialog);
  let current = -1, timer;
  const next = dialog.querySelector(".gold");
  function close() {
    if (!dialog.isConnected) return;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", visibility);
    if (intro) {
      seen = true;
      try { localStorage.setItem(seenKey, "1"); } catch { /* session only */ }
    }
    if (dialog.open) dialog.close?.();
    dialog.remove();
    complete();
  }
  function visibility() {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(turn, intro ? 4800 : 5100);
  }
  function turn() {
    if (++current >= pages.length) return close();
    const [title, line] = pages[current];
    dialog.querySelector(".sc-scene").innerHTML = scene(current + (intro ? 0 : 3));
    dialog.querySelector("h2").textContent = title;
    dialog.querySelector("p").textContent = line;
    dialog.querySelectorAll("i").forEach((el,n) => el.classList.toggle("lit",n===current));
    next.textContent = current < pages.length-1 ? words.next : intro ? words.start : words.end;
    visibility();
  }
  dialog.querySelector(".sc-skip").onclick = close;
  next.onclick = turn;
  dialog.oncancel = e => { e.preventDefault(); close(); };
  document.addEventListener("visibilitychange", visibility);
  turn();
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
