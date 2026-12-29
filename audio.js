// 모든 소리는 브라우저가 직접 합성합니다. (외부 오디오 파일 없음)
// 첫 사용자 입력에서 unlock() 이 불리기 전에는 아무 소리도 나지 않습니다.

// ---- 배경음악: 「비 내리는 밤의 왈츠」 (이 게임을 위해 지은 8마디, 3박자)
const F = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI 번호 → Hz
const CALM = [
  // [베이스, 화음 두 음, 가락(박마다 · 0 은 쉼)]
  [41, [57, 60], [72, 0, 76]],
  [45, [55, 60], [77, 76, 72]],
  [46, [57, 62], [74, 0, 70]],
  [48, [58, 62], [72, 0, 0]],
  [50, [57, 60], [69, 0, 74]],
  [45, [55, 60], [76, 72, 69]],
  [43, [58, 62], [70, 74, 72]],
  [48, [55, 58], [67, 0, 0]],
];
const STORM = [
  [38, [57, 62], [74, 0, 69]],
  [46, [58, 62], [70, 69, 65]],
  [43, [55, 58], [67, 0, 70]],
  [45, [55, 61], [69, 0, 73]],
];

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.muted = false;
    this.musicMuted = false;
    this.noiseBuf = null;
    this.mood = { floor: 0, weather: 1, level: 1 };
    this.bar = 0;
    this.nextBar = 0;
    this.timer = null;
  }
  // 첫 입력에서 한 번 부릅니다.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.muted ? 0 : 1;
      this.sfxBus.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0;
      this.musicBus.connect(this.ctx.destination);
      this.nextBar = this.ctx.currentTime + 0.15;
      this.timer = setInterval(() => this.schedule(), 120);
      this.applyMusicGain(1.5);
    }
    if (this.ctx.state === "suspended" && !document.hidden) this.ctx.resume();
  }
  ensure() {
    if (this.ctx && this.ctx.state === "suspended" && !document.hidden) this.ctx.resume();
    return this.ctx;
  }
  suspend() { if (this.ctx) this.ctx.suspend(); }
  setMuted(m) {
    this.muted = !!m;
    if (this.sfxBus) this.sfxBus.gain.value = this.muted ? 0 : 1;
  }
  setMusicMuted(m) {
    this.musicMuted = !!m;
    this.applyMusicGain(0.4);
  }
  // level: 1 = 플레이, 0.55 = 제목·메뉴
  setMood(floor, weather, level) {
    const changed = this.mood.level !== level;
    this.mood = { floor, weather, level };
    if (changed) this.applyMusicGain(0.6);
  }
  applyMusicGain(sec) {
    if (!this.ctx) return;
    const g = this.musicBus.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(this.musicMuted ? 0 : this.mood.level, now + sec);
  }
  note(freq, when, dur, vol, type = "sine", attack = 0.02) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vol, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0005, when + dur);
    o.connect(g); g.connect(this.musicBus);
    o.start(when); o.stop(when + dur + 0.05);
  }
  schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    if (this.nextBar < ctx.currentTime) this.nextBar = ctx.currentTime + 0.05;
    while (this.nextBar < ctx.currentTime + 0.4) {
      const { floor, weather } = this.mood;
      const storm = weather === 2, snow = weather === 0;
      const song = storm ? STORM : CALM;
      // 아래층으로 갈수록 살짝 빨라집니다.
      const beat = (storm ? 0.46 : snow ? 0.62 : 0.55) - Math.min(29, floor) * 0.002;
      const [bass, chord, tune] = song[this.bar % song.length];
      const t = this.nextBar;
      if (!this.musicMuted) {
        this.note(F(bass), t, beat * 2.4, 0.075, "triangle", 0.03);
        for (const b of [1, 2]) for (const n of chord) this.note(F(n), t + beat * b, beat * 0.95, 0.018, "triangle", 0.03);
        const lift = snow ? 12 : 0;
        tune.forEach((n, i) => {
          if (!n) return;
          this.note(F(n + lift), t + beat * i, beat * 1.9, snow ? 0.026 : 0.038, "sine", 0.008);
          this.note(F(n + lift + 12), t + beat * i, beat * 0.7, 0.008, "sine", 0.005);
        });
        // 긴장: 폭풍에는 낮은 맥박
        if (storm) for (let i = 0; i < 6; i++) this.note(F(bass - 12), t + (beat / 2) * i, 0.16, i % 2 ? 0.03 : 0.06, "sine", 0.01);
      }
      this.nextBar += beat * 3;
      this.bar++;
    }
  }

  // ---- 효과음
  noise(dur = 0.4, vol = 0.1, freq = 900, q = 0.8, sweepTo = null, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    if (!this.noiseBuf) {
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const flt = ctx.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.setValueAtTime(freq, now);
    if (sweepTo) flt.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(flt); flt.connect(g); g.connect(this.sfxBus);
    src.start(now); src.stop(now + dur + 0.05);
  }
  tone(freq, type = "sine", vol = 0.1, dur = 0.25, freqEnd = null, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, now);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    o.connect(g); g.connect(this.sfxBus);
    o.start(now); o.stop(now + dur + 0.04);
  }
  seq(notes, type = "sine", vol = 0.1, dur = 0.4, gap = 80) {
    notes.forEach((f, i) => this.tone(f, type, vol, dur, null, (i * gap) / 1000));
  }
  click() { this.tone(680, "triangle", 0.085, 0.075, 1040); }
  start() { this.seq([523.25, 659.25, 783.99], "triangle", 0.095, 0.22, 70); }
  jump() { this.tone(360, "triangle", 0.11, 0.16, 680); this.noise(0.08, 0.035, 1800, 0.6, 900); }
  land(power = 1) {
    const p = Math.max(0.5, Math.min(1, power));
    this.tone(150, "sine", 0.13 * p, 0.12, 70);
    this.noise(0.1, 0.075 * p, 520, 0.7, 170);
  }
  step() { this.tone(230, "triangle", 0.065, 0.06, 150); }
  dash() {
    this.tone(820, "sine", 0.10, 0.22, 420);
    this.tone(1240, "triangle", 0.06, 0.18, 980);
    this.noise(0.2, 0.06, 2600, 0.6, 600);
  }
  dashDeny() { this.tone(170, "square", 0.06, 0.1, 130); }
  piano(f) { this.tone(f, "sine", 0.11, 0.75); this.tone(f * 2, "triangle", 0.035, 0.45); }
  seal() { this.seq([523.25, 659.25, 783.99, 1046.5], "sine", 0.1, 0.7, 70); }
  stairs() { this.seq([440, 523.25, 659.25, 783.99, 1046.5], "triangle", 0.10, 0.45, 110); this.noise(0.5, 0.04, 900, 0.6, 3200); }
  descend() { this.seq([783.99, 659.25, 523.25, 392], "triangle", 0.085, 0.3, 75); }
  stairStart() { this.tone(620, "sine", 0.08, 0.6, 920); this.noise(0.45, 0.055, 1500, 0.6, 420); }
  hurt() { this.tone(240, "sawtooth", 0.09, 0.26, 95); this.noise(0.14, 0.05, 1200, 0.8, 300); }
  gameOver() { this.seq([392, 329.63, 261.63, 196], "sawtooth", 0.095, 0.5, 170); this.noise(0.25, 0.05, 900, 0.7, 160); }
  carrot() { this.tone(880, "triangle", 0.105, 0.12, 1320); this.tone(1320, "sine", 0.07, 0.16, 1760, 0.05); }
  lifeUp() { this.seq([659.25, 783.99, 1046.5, 1318.5], "sine", 0.09, 0.5, 80); }
  thunder() { this.tone(95, "sawtooth", 0.12, 0.55, 38); this.noise(0.75, 0.12, 650, 0.5, 80); }
  warn() { this.tone(520, "square", 0.065, 0.12, 780); }
  crack() { this.noise(0.13, 0.12, 1700, 1.1, 420); this.tone(190, "square", 0.055, 0.09, 120); }
  weather(id) {
    if (id === 2) { this.thunder(); return; }
    if (id === 0) { this.tone(1046.5, "sine", 0.075, 0.5); this.tone(1318.5, "sine", 0.06, 0.5, null, 0.09); }
    else this.noise(0.5, 0.17, 3000, 0.7, 900);
  }
  gate() { this.seq([659.25, 880, 1108.73], "sine", 0.07, 0.28, 60); }
  win() { this.seq([523.25, 659.25, 783.99, 1046.5, 1318.5], "triangle", 0.11, 1.1, 110); this.noise(0.9, 0.04, 1200, 0.5, 4200, 0.2); }
}
