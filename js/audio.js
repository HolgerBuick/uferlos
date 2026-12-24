// Alle Klaenge entstehen im Browser.
let ac = null, out, music, filt, noise, muted = false, shift = 0, next = 0, heat = 0;
const hz = n => 440 * 2 ** ((n - 69) / 12), SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination); out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(comp);
  filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 9000; music = ac.createGain(); music.gain.value = vol.music * 1.2; fxBus = ac.createGain(); fxBus.gain.value = vol.fx * 1.25; fxBus.connect(out); music.connect(filt); filt.connect(out);
  wet = ac.createGain(); const dl = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(); dl.delayTime.value = .46; fb.gain.value = .42; lp.frequency.value = 1500; wet.connect(music); wet.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); fb.connect(music);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; next = ac.currentTime + .1; ac.resume().catch(() => {});
}
export function world(root) { shift = root; }
let wet, vol = { music: .45, fx: .8 }, fxBus;
export function volumes(m, f) { vol = { music: m, fx: f }; if (ac) { music.gain.setTargetAtTime(m * 1.2, ac.currentTime, .05); fxBus.gain.setTargetAtTime(f * 1.25, ac.currentTime, .05); } }
export function mute(v) { muted = v; if (ac) out.gain.setTargetAtTime(v ? 0 : .8, ac.currentTime, .03); }
export function sleep(v) { if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {}); }
function tone(f, t, d, vol, type = 'triangle', to = f, dest = fxBus) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + .02); }
function hiss(t, d, vol, f, q = 1, type = 'bandpass', to = f, dest = fxBus) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
export function sfx(e) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
  switch (e.k) {
    case 'turn': tone(620, t, .07, .16, 'square', 900); tone(1240, t + .04, .12, .12); hiss(t, .05, .2, 3000, 2); break;
    case 'dash': hiss(t, .22, .4, 700, 1, 'bandpass', 3200); break;
    case 'kill': { const n = 62 + SCALE[Math.min(7, e.combo || 0)]; tone(hz(n + 12), t, .22, .2, 'triangle'); hiss(t, .25, .4, 1800, .7, 'lowpass', 200); tone(e.t === 'brute' ? 110 : 190, t, .3, .35, 'sine', 40); break; }
    case 'hurt': tone(220, t, .35, .35, 'sawtooth', 60); hiss(t, .2, .4, 900); break;
    case 'nova': tone(90, t, .5, .6, 'sine', 32); hiss(t, .45, .5, 4000, .6, 'lowpass', 200); tone(hz(74), t, .4, .15); break;
    case 'warn': tone(320, t, .1, .06, 'square'); break;
    case 'hack': tone(980, t, .06, .1, 'square'); tone(740, t + .09, .06, .1, 'square'); tone(980, t + .18, .06, .1, 'square'); break;
    case 'wind': tone(140, t, .6, .14, 'sawtooth', 420); break;
    case 'ram': hiss(t, .4, .35, 400, 1, 'bandpass', 1600); break;
    case 'shot': tone(760, t, .16, .14, 'square', 240); break;
    case 'bump': tone(150, t, .12, .3, 'sine', 70); break;
    case 'focus': tone(500, t, .5, .16, 'sine', 120); break;
    case 'unfocus': tone(130, t, .3, .14, 'sine', 480); break;
    case 'charge': [62, 69, 74].forEach((n, i) => tone(hz(n), t + i * .07, .4, .16)); break;
    case 'sweep': hiss(t, .3, .45, 900, 1.2, 'bandpass', 5200); tone(330, t, .3, .2, 'triangle', 990); break;
    case 'guard': tone(420, t, .25, .07, 'sine', 700); break;
    case 'hunt': tone(700, t, .12, .13, 'triangle'); tone(520, t + .15, .18, .13, 'triangle'); break;
    case 'bolt': tone(1180, t, .09, .1, 'triangle', 620); break;
    case 'fill': [69, 74, 81].forEach((n, i) => tone(hz(n), t + i * .05, .25, .12)); break;
    case 'fly': [81, 86, 90].forEach((n, i) => tone(hz(n), t + i * .07, .4, .1, 'sine')); break;
    case 'bridge': for (let i = 0; i < 6; i++) tone(180 + i * 45, t + .3 + i * .13, .1, .16, 'triangle', 90 + i * 20); break;
    case 'lock': tone(140, t, .35, .3, 'triangle', 60); hiss(t, .2, .3, 600); break;
    case 'wave': tone(hz(57), t, .3, .16); tone(hz(64), t + .12, .3, .16); break;
    case 'roof': [62, 66, 69, 74].forEach((n, i) => tone(hz(n + shift), t + i * .1, .9, .16)); break;
    case 'zone': tone(240, t, .5, .16, 'sawtooth', 90); break;
    case 'boom': tone(80, t, .5, .6, 'sine', 28); hiss(t, .4, .5, 2500, .6, 'lowpass', 150); break;
    case 'roar': tone(70, t, .9, .4, 'sawtooth', 38); hiss(t, .8, .3, 500, 1, 'bandpass', 200); break;
    case 'lance': tone(60, t, 1.2, .7, 'sine', 25); hiss(t, 1, .6, 7000, .5, 'lowpass', 200); [62, 69, 74, 81].forEach((n, i) => tone(hz(n), t + i * .05, .9, .16, 'sawtooth')); break;
    case 'pick': tone(hz(74), t, .12, .16); tone(hz(e.t === 'heart' ? 81 : 78), t + .07, .2, .16); break;
    case 'shield': tone(900, t, .3, .2, 'triangle', 300); break;
    case 'orb': tone(1100, t, .1, .1); break;
    case 'revive': [57, 62, 69].forEach((n, i) => tone(hz(n), t + i * .08, .3, .18)); break;
    case 'won': [62, 66, 69, 74, 78, 81].forEach((n, i) => tone(hz(n), t + i * .08, 1.1, .18)); hiss(t, 1.2, .35, 6000, .5, 'lowpass', 300); break;
    case 'lost': [57, 53, 50, 45].forEach((n, i) => tone(hz(n), t + i * .16, .6, .18, 'sawtooth')); break;
  }
}
// Ruhige Musik: weite Akkorde und einzelne Toene mit Nachhall. Erst wenn es eng wird, kommt ein leiser Puls dazu.
const CHORDS = [[38, 57, 60, 65], [34, 58, 62, 65], [41, 57, 60, 64], [36, 55, 62, 64], [38, 57, 62, 65], [31, 58, 62, 67], [34, 57, 62, 65], [33, 57, 61, 64]], BAR = 5.6; let bar = 0, plucks = [], seed = 5, pulse = 0;
const luck = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function pad(f, t, d, v) { for (const det of [-5, 5]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .4); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g); g.connect(music); o.start(t); o.stop(t + d + .05); } }
function bell(f, t, v) { for (const [k, a, d] of [[1, 1, 2.6], [2, .25, 1.2], [3.01, .08, .6]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(wet); o.start(t); o.stop(t + d + .05); } }
// danger 0..1; focus: dumpfer Klang waehrend der Zeitlupe
export function musicTick(danger, focus) {
  if (!ac || ac.state !== 'running') return; heat += (danger - heat) * .012; filt.frequency.setTargetAtTime(focus ? 420 : 1700 + heat * 2600, ac.currentTime, .15);
  const now = ac.currentTime; if (next < now - 1) next = pulse = now + .1;
  if (next < now + .3) { const c = CHORDS[bar++ % CHORDS.length]; c.forEach((n, i) => pad(hz(n + shift), next, BAR * 1.35, i ? .028 : .06)); const n = 1 + (luck() * 3 | 0); for (let i = 0; i < n; i++) plucks.push([hz(c[1 + (luck() * 3 | 0)] + shift + (luck() < .6 ? 12 : 0)), next + BAR * (i + luck() * .7) / n, .05 + luck() * .03]); next += BAR; }
  plucks = plucks.filter(([f, t, v]) => t > now + .15 || (bell(f, Math.max(t, now), v), false));
  while (pulse < now + .15) { if (heat > .42) { const v = Math.min(1, (heat - .42) * 2.2); tone(62, pulse, .32, .26 * v, 'sine', 40, music); tone(58, pulse + .19, .24, .14 * v, 'sine', 40, music); } pulse = Math.max(pulse + BAR / 6, now); }
}
