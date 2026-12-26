// Königsnacht – Ton: Effekte und Musik, alles selbst erzeugt (WebAudio, keine Dateien)
const KEY = 'koenigsnacht-settings-v1';
export const OPT = {sfx: true, music: true, vol: .7, shake: true, dmgText: true, fps: false, ...(() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })()};
export const saveOpt = () => { try { localStorage.setItem(KEY, JSON.stringify(OPT)); } catch (e) { /* ignorieren */ } };

let ctx = null, master = null, musicGain = null, mood = 'day', last = {};
function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = OPT.vol; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = OPT.music ? .32 : 0; musicGain.connect(master);
    startMusic();
  } catch (e) { ctx = null; }
  return ctx;
}
/* iPhone: Ton darf erst nach einer Berührung starten */
export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
addEventListener('pointerdown', unlock, {passive: true}); addEventListener('keydown', unlock);
document.addEventListener('visibilitychange', () => { if (ctx) { if (document.hidden) ctx.suspend(); else ctx.resume(); } });

export function setVol(v) { OPT.vol = v; if (master) master.gain.value = v; saveOpt(); }
export function setMusic(on) { OPT.music = on; if (musicGain) musicGain.gain.value = on ? .32 : 0; saveOpt(); }
export function setSfx(on) { OPT.sfx = on; saveOpt(); }
export function setMood(m) { mood = m; }

function tone(freq, dur, type = 'square', vol = .15, slide = 0, delay = 0, dest = null) {
  const c = ctx; if (!c) return; const t0 = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + .008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || master); o.start(t0); o.stop(t0 + dur + .02);
}
function noise(dur, vol = .2, freq = 1200, delay = 0) {
  const c = ctx; if (!c) return; const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t0 = c.currentTime + delay;
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start(t0);
}
const SFX = {
  hit: () => { tone(220, .06, 'square', .07, .6); noise(.05, .06, 2500); },
  kill: () => { tone(300, .14, 'sawtooth', .09, .35); noise(.1, .08, 1800); },
  hurt: () => { tone(140, .18, 'sawtooth', .16, .5); noise(.12, .12, 800); },
  coin: () => { tone(988, .07, 'square', .06); tone(1319, .12, 'square', .06, 0, .06); },
  item: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, .14, 'triangle', .1, 0, i * .07)); },
  rune: () => { tone(660, .2, 'sine', .1); tone(990, .3, 'sine', .08, 0, .08); },
  skill: () => { tone(180, .35, 'sawtooth', .12, 2.4); noise(.25, .1, 3000); },
  roll: () => { noise(.18, .1, 1500); tone(260, .15, 'sine', .06, 1.6); },
  build: () => { tone(196, .09, 'square', .1); tone(294, .12, 'square', .1, 0, .09); noise(.06, .08, 900); },
  shoot: () => { tone(520, .07, 'triangle', .05, .5); },
  boom: () => { noise(.35, .22, 500); tone(90, .3, 'sine', .2, .5); },
  zap: () => { tone(900, .12, 'sawtooth', .07, .3); noise(.1, .08, 4000); },
  click: () => { tone(700, .04, 'square', .05); },
  boss: () => { [110, 98, 82].forEach((f, i) => tone(f, .5, 'sawtooth', .16, .9, i * .35)); },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .22, 'triangle', .12, 0, i * .11)); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, .4, 'sawtooth', .12, .97, i * .22)); },
  ach: () => { [784, 988, 1175].forEach((f, i) => tone(f, .18, 'triangle', .1, 0, i * .09)); },
};
export function play(name, minGap = 0.05) {
  if (!OPT.sfx || !ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime; if (last[name] && now - last[name] < minGap) return; last[name] = now;
  const f = SFX[name]; if (f) f();
}

/* Musik: ruhige Folge aus Pentatonik, am Tag hell, nachts dunkler und schneller */
const SCALE = {day: [0, 2, 4, 7, 9, 12, 14], night: [0, 3, 5, 7, 10, 12, 15]};
let step = 0, musicTimer = null;
function startMusic() {
  if (musicTimer) return;
  const base = () => (mood === 'night' ? 110 : mood === 'dungeon' ? 98 : 164.8);
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running' || !OPT.music) return;
    const sc = SCALE[mood === 'day' ? 'day' : 'night'], b = base(), bar = (step >> 3) % 4, chord = [0, 3, 5, 2][bar];
    const f = n => b * Math.pow(2, n / 12);
    if (step % 2 === 0) { const n = sc[(step * 3 + bar * 2 + (step >> 2)) % sc.length]; tone(f(n), .5, 'triangle', .12, 0, 0, musicGain); }
    if (step % 8 === 0) { tone(f(sc[chord] - 12), 1.6, 'sine', .16, 0, 0, musicGain); tone(f(sc[chord] - 5), 1.6, 'sine', .08, 0, 0, musicGain); }
    if (mood === 'night' && step % 4 === 0) tone(f(-24), .2, 'sine', .14, .6, 0, musicGain);
    step++;
  }, 260);
}
