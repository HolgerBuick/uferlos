// Alle Klaenge entstehen im Browser.
let ac = null, out, music, filt, noise, muted = false, shift = 0, next = 0, heat = 0;
const hz = n => 440 * 2 ** ((n - 69) / 12);
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination); out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(comp);
  filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 9000; music = ac.createGain(); music.gain.value = vol.music * 1.2; fxBus = ac.createGain(); fxBus.gain.value = vol.fx * 1.25; fxBus.connect(out); music.connect(filt); filt.connect(out);
  wet = ac.createGain(); const dl = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(); dl.delayTime.value = .46; fb.gain.value = .42; lp.frequency.value = 1500; wet.connect(music); wet.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); fb.connect(music);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; next = ac.currentTime + .1; ac.resume().catch(() => {});
}
export function world(root, m = 0) { shift = root; if (m !== mood) { mood = m; bar = 0; } }
let mood = 0;
let wet, vol = { music: .35, fx: .8 }, fxBus;
export function volumes(m, f) { vol = { music: m, fx: f }; if (ac) { music.gain.setTargetAtTime(m * 1.2, ac.currentTime, .05); fxBus.gain.setTargetAtTime(f * 1.25, ac.currentTime, .05); } }
export function mute(v) { muted = v; if (ac) out.gain.setTargetAtTime(v ? 0 : .8, ac.currentTime, .03); }
export function sleep(v) { if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {}); }
function tone(f, t, d, vol, type = 'triangle', to = f, dest = fxBus) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + .02); }
function hiss(t, d, vol, f, q = 1, type = 'bandpass', to = f, dest = fxBus) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
const pent = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31]; let chain = 0;
const mal = (n, t, v, d = .5) => { tone(hz(n), t, d, v, 'sine'); tone(hz(n + 12), t, d * .4, v * .3, 'sine'); };
export function sfx(e) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime, R = 60 + shift;
  switch (e.k) {
    case 'dive': hiss(t, .22, .3, 1200, .8, 'lowpass', 400); tone(300, t, .16, .12, 'sine', 620); break;
    case 'tick': mal(R + pent[Math.min(13, e.n)], t, .09, .25); break;
    case 'claim': { const n = Math.min(7, 2 + e.gain / 1.6 | 0); hiss(t, .3 + n * .05, .26, 500, .8, 'bandpass', 1800); tone(120, t, .22, .4, 'sine', 55); for (let i = 0; i < n; i++) mal(R + pent[i * (e.big ? 2 : 1)] + (e.big ? 0 : 7), t + .04 + i * .055, .17, .6); break; }
    case 'catch': tone(260, t, .2, .22, 'triangle', 900); mal(R + 12 + pent[Math.min(6, e.n)], t + .12, .22); break;
    case 'rescue': case 'pair': [0, 4, 7, 12, 16, 19].forEach((n, i) => mal(R + 12 + n, t + .25 + i * .07, .18, .9)); break;
    case 'streit': [3, 2, 1].forEach((n, i) => mal(R + n, t + i * .13, .24)); hiss(t, .5, .3, 900, .7, 'lowpass', 200); break;
    case 'shield': tone(880, t, .4, .2, 'triangle', 440); mal(R + 19, t + .1, .2); break;
    case 'hurt': tone(330, t, .3, .3, 'triangle', 90); hiss(t, .25, .4, 1600, .7, 'lowpass', 300); break;
    case 'snap': tone(700, t, .18, .2, 'triangle', 240); break;
    case 'fuse': hiss(t, .5, .25, 4200, 2); tone(900, t, .1, .12, 'square'); tone(900, t + .15, .1, .12, 'square'); break;
    case 'wind': tone(150, t, .7, .2, 'sawtooth', 380); break;
    case 'dash': hiss(t, .4, .4, 500, 1, 'bandpass', 2400); break;
    case 'spit': tone(90, t, .35, .4, 'sine', 180); hiss(t, .3, .25, 600); break;
    case 'boom': tone(85, t, .45, .5, 'sine', 30); hiss(t, .4, .4, 2200, .6, 'lowpass', 150); break;
    case 'roar': tone(95, t, .7, .28, 'triangle', 55); hiss(t, .5, .16, 400, 1, 'bandpass', 180); break;
    case 'item': [7, 12, 16].forEach((n, i) => mal(R + 12 + n, t + i * .06, .17)); break;
    case 'cry': if (e.t === 'k') [0, .11, .25].forEach((d, i) => tone(2300 + i * 200, t + d, .08, .1, 'sine', 3300)); if (e.t === 's') for (let i = 0; i < 6; i++) tone(i % 2 ? 400 : 350, t + i * .07, .08, .11, 'sawtooth', i % 2 ? 350 : 390); if (e.t === 'f') { tone(700, t, .1, .13, 'triangle', 1250); tone(850, t + .15, .12, .12, 'triangle', 1400); } if (e.t === 'h') for (const d of [0, .2]) { tone(420, t + d, .1, .16, 'square', 190); hiss(t + d, .08, .2, 900); } if (e.t === 'b') { tone(105, t, .55, .3, 'sawtooth', 68); hiss(t, .5, .12, 300); } if (e.t === 'm') tone(1200, t, .07, .1, 'square'); if (e.t === 'c') { tone(560, t, .18, .1, 'sawtooth', 900); tone(900, t + .17, .3, .09, 'sawtooth', 480); } if (e.t === 'p') for (const d of [0, .14]) tone(520, t + d, .11, .12, 'square', 380); if (e.t === 'e') for (const d of [0, .18, .36]) tone(370, t + d, .12, .13, 'sawtooth', 270); break;
    case 'gift': [12, 19, 24].forEach((n, i) => mal(R + n, t + i * .05, .16, .4)); break;
    case 'click': mal(R + 12, t, .1, .2); break;
    case 'won': [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => mal(R + n, t + .15 + i * .1, .24, 1.2)); break;
    case 'lost': [7, 3, 0, -5].forEach((n, i) => mal(R + n, t + i * .18, .22, .8)); break;
    case 'star': mal(R + 12 + e.n * 4, t, .25, .9); break;
  }
}
// Ruhige Musik: weite Akkorde und einzelne Toene mit Nachhall, dazu je Welt eine kleine Melodie. Erst wenn es eng wird, kommt ein leiser Puls dazu.
// Vier Stimmungen: hell, vertraeumt, ernst, huepfend
const SETS = [
  [[36, 55, 60, 64], [41, 57, 60, 65], [33, 57, 60, 64], [43, 55, 59, 62], [36, 55, 62, 64], [41, 53, 60, 69], [38, 57, 60, 65], [43, 55, 60, 62]],
  [[33, 55, 60, 64], [41, 57, 60, 64], [36, 55, 59, 64], [43, 55, 57, 62], [38, 57, 60, 65], [45, 57, 60, 64], [41, 55, 57, 60], [40, 55, 59, 62]],
  [[33, 57, 60, 64], [29, 56, 60, 65], [31, 55, 58, 62], [28, 56, 59, 64]],
  [[36, 55, 60, 64], [43, 55, 59, 62], [45, 57, 60, 64], [41, 57, 60, 65]],
];
// Melodien als [Schlag von 8, Halbtoene ueber dem Grundton]
const TUNES = [[[0, 72], [1, 76], [2, 79], [4, 76], [5, 74], [6, 72]], [[0, 76], [3, 71], [4, 72], [6, 69]], [[0, 69], [2, 68], [4, 64]], [[0, 72], [1, 72], [2, 79], [3, 76], [4, 81], [5, 79], [6, 76], [7, 74]]];
const BAR = 5.6; let bar = 0, plucks = [], seed = 5, pulse = 0;
const luck = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function pad(f, t, d, v) { for (const det of [-5, 5]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .4); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g); g.connect(music); o.start(t); o.stop(t + d + .05); } }
function bell(f, t, v) { for (const [k, a, d] of [[1, 1, 2.6], [2, .25, 1.2], [3.01, .08, .6]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(wet); o.start(t); o.stop(t + d + .05); } }
// danger 0..1; focus: dumpfer Klang waehrend der Zeitlupe
export function musicTick(danger, focus) {
  if (!ac || ac.state !== 'running') return; heat += (danger - heat) * .012; filt.frequency.setTargetAtTime(focus ? 420 : 1700 + heat * 2600, ac.currentTime, .15);
  const now = ac.currentTime; if (next < now - 1) next = pulse = now + .1;
  if (next < now + .3) { const set = SETS[mood], c = set[bar % set.length]; c.forEach((n, i) => pad(hz(n + shift), next, BAR * 1.35, i ? .028 : .06)); const n = 1 + (luck() * 3 | 0); for (let i = 0; i < n; i++) plucks.push([hz(c[1 + (luck() * 3 | 0)] + shift + (luck() < .6 ? 12 : 0)), next + BAR * (i + luck() * .7) / n, .03 + luck() * .02]); if (bar % 4 >= 2) for (const [beat, note] of TUNES[mood]) plucks.push([hz(note + shift), next + BAR * beat / 8, bar % 4 === 2 ? .055 : .04]); bar++; next += BAR; }
  plucks = plucks.filter(([f, t, v]) => t > now + .15 || (bell(f, Math.max(t, now), v), false));
  while (pulse < now + .15) { if (heat > .42) { const v = Math.min(1, (heat - .42) * 2.2); tone(62, pulse, .32, .26 * v, 'sine', 40, music); tone(58, pulse + .19, .24, .14 * v, 'sine', 40, music); } pulse = Math.max(pulse + BAR / 6, now); }
}
