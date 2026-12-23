// Alle Klaenge entstehen im Browser. Die Musik hat Schichten, die mit der Gefahr lauter werden.
let ac = null, out, music, filt, noise, muted = false, shift = 0, step = 0, next = 0, heat = 0, target = 0;
const hz = n => 440 * 2 ** ((n - 69) / 12), ROOTS = [38, 38, 34, 36], SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination); out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(comp);
  filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 9000; music = ac.createGain(); music.gain.value = vol.music * .75; fxBus = ac.createGain(); fxBus.gain.value = vol.fx * 1.25; fxBus.connect(out); music.connect(filt); filt.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; next = ac.currentTime + .1; ac.resume().catch(() => {});
}
export function world(root) { shift = root; }
let vol = { music: .7, fx: .8 }, fxBus;
export function volumes(m, f) { vol = { music: m, fx: f }; if (ac) { music.gain.setTargetAtTime(m * .75, ac.currentTime, .05); fxBus.gain.setTargetAtTime(f * 1.25, ac.currentTime, .05); } }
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
// danger 0..1, focus: dumpfer Klang waehrend der Zeitlupe
export function musicTick(danger, focus) {
  if (!ac || ac.state !== 'running') return; target = danger; heat += (target - heat) * .02; filt.frequency.setTargetAtTime(focus ? 380 : 2500 + heat * 7000, ac.currentTime, .08);
  if (next < ac.currentTime - .3) next = ac.currentTime + .05; const beat = 60 / 126 / 4;
  while (next < ac.currentTime + .12) {
    const s = step % 16, bar = (step >> 4) % 8, root = ROOTS[bar >> 1] + shift, t = next;
    if (s % 8 === 0 || heat > .35 && s % 4 === 0) tone(130, t, .16, .55, 'sine', 42, music);
    if (heat > .2 && s % 8 === 4) hiss(t, .13, .28, 1700, .7, 'bandpass', 900, music);
    if (heat > .12 && (s % 4 === 2 || heat > .6)) hiss(t, .04, .14, 8000, 1, 'highpass', 8000, music);
    if ([0, 3, 6, 8, 11, 14].includes(s) || heat > .7) tone(hz(root), t, .16, .2 + heat * .1, 'sawtooth', hz(root), music);
    if ((s * 5 + bar * 3) % 7 < 2 + heat * 3) tone(hz(root + 24 + SCALE[(s * 3 + bar) % 8]), t, .2, .06 + heat * .05, 'triangle', hz(root + 24 + SCALE[(s * 3 + bar) % 8]), music);
    if (s === 0 && bar % 2 === 0) for (const n of [12, 19, 22]) tone(hz(root + n), t, beat * 30, .05, 'triangle', hz(root + n), music);
    next += beat; step++;
  }
}
