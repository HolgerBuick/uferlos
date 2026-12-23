import { create, step, solve, flip, turnable, trace, STEP } from './sim.js';
import { LEVELS } from './levels.js';
import { endless } from './gen.js';
import { createView } from './render.js';
import { createInput } from './input.js';
import * as snd from './audio.js';
import { setupApp, share, toast } from './app.js';

const $ = id => document.getElementById(id), body = document.body;
const KEY = 'lichtbruch', save = { stars: [], endless: 0, score: 0, sound: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

let touch = matchMedia('(pointer: coarse)').matches; const setTouch = v => { touch = v; body.classList.toggle('touch', v); }; setTouch(touch);
addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') setTouch(true); snd.unlock(); }, true); addEventListener('keydown', () => { setTouch(false); snd.unlock(); }, true);

let view; try { view = createView($('view')); } catch (e) { console.error(e); $('title').querySelector('p').textContent = 'Dieses Gerät oder dieser Browser kann keine 3D-Grafik (WebGL) anzeigen. Bitte einen aktuellen Browser benutzen.'; $('title').querySelector('nav').hidden = true; throw e; }
const input = createInput($('view'), $('pad'));

const TIPS = {
  spiegel: () => touch ? 'Lauf zum Spiegel und tipp auf „Drehen“, bis das Licht den Kristall trifft. Dann kurz halten.' : 'Lauf mit WASD zum Spiegel und dreh ihn mit E, bis das Licht den Kristall trifft. Dann kurz halten.',
  strahl: () => 'Drohnen jagen dich. Der Strahl verbrennt sie, dich nicht: Lock sie hinein. Mit ' + (touch ? '„Sprint“' : 'der Leertaste') + ' weichst du aus.',
  fokus: () => (touch ? '„Fokus“' : 'Q') + ' halten verlangsamt die Zeit und zeigt, wohin das Licht nach der Drehung ginge.',
  saboteur: () => 'Die grünen Saboteure verdrehen deine Spiegel. Ein Sprint durch sie hindurch genügt.',
  teiler: () => 'Der Glasspiegel teilt das Licht: Ein Teil geht geradeaus, einer wird umgelenkt.',
  rammer: () => 'Stürmer zittern kurz, dann rasen sie geradeaus. Spring zur Seite.',
  blau: () => 'Zwei Farben: Die Raute braucht blaues, die Kugel goldenes Licht.',
  shooter: () => 'Schützen halten Abstand. Bring den Strahl zu ihnen oder nimm Deckung.',
  weiss: () => 'Der Stern braucht goldenes und blaues Licht zugleich.',
  brute: () => 'Kolosse schlucken das Licht. Solange einer im Strahl steht, wird es dahinter dunkel. Er verbrennt langsam.',
};
$('foelist').innerHTML = [['Drohne', 'jagt dich, verbrennt sofort'], ['Saboteur', 'verdreht Spiegel, stirbt auch durch Sprint'], ['Stürmer', 'nimmt Anlauf und rammt'], ['Schütze', 'schießt aus der Distanz'], ['Koloss', 'langsam, zäh, blockiert den Strahl']].map(([a, b]) => `<li><b>${a}:</b> ${b}</li>`).join('');

/* ---------- Ablauf ---------- */
let s, screen = 'title', run = null, acc = 0, freeze = 0, demoT = 0, endT = 0, hintUsed = false;
function show(name) { screen = body.dataset.screen = name; input.active = name === 'play'; if (name !== 'play') $('veil').className = ''; app.safe(name === 'title' || name === 'levels' || name === 'howto'); }
const app = setupApp();
function demo() { s = create({ map: LEVELS[7].map, hold: 1e9 }); s.status = 'demo'; run = null; }
function levelOf(r) { return r.mode === 'endless' ? endless(r.n, r.seed) : LEVELS[r.n]; }
function start(r) {
  run = r; const l = r.level = levelOf(r); hintUsed = false;
  s = create(l, { players: r.players, seed: (Math.random() * 2 ** 31) | 0, hp: r.hp || 5, score: r.score || 0 });
  acc = endT = 0; freeze = 0; hudKey = ''; $('rname').textContent = r.mode === 'endless' ? l.name : r.n + 1 + '. ' + l.name; $('rtip').textContent = TIPS[l.tip] ? TIPS[l.tip]() : 'Schau dir den Raum in Ruhe an. Die Zeit läuft erst, wenn du startest.'; show('ready');
}
const go = () => { if (screen === 'ready') { show('play'); call('Los'); } };
function pause() { if (screen === 'play') show('paused'); }
function par(l) { return Math.round(l.hold + 14 + l.turns * 7); }
function finish() {
  const won = s.status === 'won', r = run, end = r.mode === 'endless', time = Math.round(s.t); let stars = 0, text;
  if (won && end) { start({ ...r, n: r.n + 1, score: s.score + 100 * (r.n + 1), hp: Math.min(5, Math.max(1, Math.max(...s.players.map(p => p.hp))) + 1) }); return; }
  if (end) { const best = s.score > save.score; save.score = Math.max(save.score, s.score); save.endless = Math.max(save.endless, r.n + 1); text = `Raum ${r.n + 1}, ${s.score} Punkte. ${best ? 'Neuer Rekord!' : 'Rekord: ' + save.score + ' Punkte.'}`; }
  else if (won) { stars = 1 + (time <= par(r.level)) + (s.hits <= 1 && !hintUsed); save.stars[r.n] = Math.max(save.stars[r.n] || 0, stars); text = `Zeit ${time} s (Ziel ${par(r.level)} s), Treffer ${s.hits} (Ziel höchstens 1${hintUsed ? ', ohne Tipp' : ''}), ${s.kills} Abschüsse.`; }
  else text = 'Der Schwarm war schneller. Tipp: Bleib hinter dem Strahl und lock die Gegner hindurch.';
  store(); $('oname').textContent = won ? (r.n === LEVELS.length - 1 ? 'Alles leuchtet!' : 'Geschafft') : end ? 'Licht aus' : 'Erloschen';
  $('stars').innerHTML = won ? [1, 2, 3].map(i => `<i class="star big ${i <= stars ? 'on' : ''}"></i>`).join('') : ''; $('ostat').textContent = text;
  const more = won && r.n + 1 < LEVELS.length; $('next').hidden = !won; $('next').textContent = more ? 'Nächstes Level' : 'Endlosmodus'; $('again').classList.toggle('main', !won); $('share2').hidden = !app.canShare || !(won || end);
  $('share2').onclick = () => share(end ? `Ich bin in Lichtbruch bis Raum ${r.n + 1} gekommen: ${s.score} Punkte. Schaffst du mehr?` : `Lichtbruch, Level ${r.n + 1} in ${time} Sekunden geschafft. Bist du schneller?`); show('over'); ($(won ? 'next' : 'again')).focus({ preventScroll: true });
}
const fresh = (mode, n, players = 1) => start({ mode, n, players, seed: 1 + (Math.random() * 1e6 | 0) });
const menu = () => { demo(); show('title'); };

/* ---------- Anzeige ---------- */
let hudKey = '', callT = 0;
const call = t => { const c = $('call'); c.textContent = t; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); };
function pop(x, y, t) { const [a, b] = view.screen(x, y), e = document.createElement('span'); e.textContent = t; e.style.left = a + 'px'; e.style.top = b + 'px'; $('pops').append(e); setTimeout(() => e.remove(), 800); }
function hud() {
  const cr = []; s.map.cells.forEach((c, i) => c.t === 'r' && cr.push(`<i class="g${c.c}${s.light.hits[i] === c.c ? ' on' : ''}"></i>`));
  const k = cr.join('') + s.players.map(p => p.hp) + s.score + '|' + s.combo;
  if (k !== hudKey) { hudKey = k; $('gems').innerHTML = cr.join(''); $('life').innerHTML = s.players.map((p, i) => `<div style="--c:${i ? '#5fe0b0' : '#ff6a4d'}">` + Array.from({ length: p.maxHp }, (_, n) => `<i class="${n < p.hp ? 'on' : ''}"></i>`).join('') + '</div>').join(''); $('score').textContent = s.score; const m = Math.min(8, 1 + (s.combo - 1 >> 1)); $('combo').textContent = s.combo > 2 ? m + '-fach' : ''; }
  $('bar').firstElementChild.style.transform = `scaleX(${Math.min(1, s.charge / s.hold)})`; $('energy').firstElementChild.style.transform = `scaleX(${s.energy})`;
  body.classList.toggle('near', s.players[0].near >= 0); const v = $('veil'); if (!v.classList.contains('hit')) v.className = s.focus ? 'focus' : s.players.some(p => p.hp === 1) ? 'low' : '';
}
const buzz = n => { try { touch && navigator.vibrate?.(n); } catch {} };
function events() {
  for (const e of s.events) {
    view.event(e); snd.sfx(e);
    if (e.k === 'kill') { if (e.pts) pop(e.x, e.y, '+' + e.pts); freeze = Math.max(freeze, e.t === 'brute' ? .09 : .035); }
    if (e.k === 'hurt') { freeze = .1; buzz(60); const v = $('veil'); v.className = 'hit'; setTimeout(() => v.classList.remove('hit'), 140); }
    if (e.k === 'turn' && e.by >= 0) buzz(12); if (e.k === 'nova') { freeze = .05; buzz(30); }
    if (e.k === 'charge') call('Halte das Licht'); if (e.k === 'won') { call('Lichtbruch'); buzz([40, 40, 120]); }
  }
}

/* ---------- Bildschleife ---------- */
let last = performance.now(), quality = 1, slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (input.takeStart()) screen === 'play' ? pause() : screen === 'paused' ? show('play') : go();
  if (screen === 'play') {
    if (freeze > 0) freeze -= dt; else acc += dt;
    while (acc >= STEP) { acc -= STEP; if (s.status !== 'play') { acc = 0; break; } step(s, input.read(s.players.length)); events(); }
    if (s.status !== 'play' && (endT += dt) > 1.5) finish(); hud();
    let danger = .15 + s.enemies.length * .09 + (s.charge > 0 ? .45 : 0); snd.musicTick(s.status === 'play' ? Math.min(1, danger) : 0, s.focus);
    // Zu langsam? Dann Aufloesung schrittweise senken
    slow = dt > .024 ? slow + 1 : Math.max(0, slow - .5); if (slow > 50 && quality > .5) { quality -= .17; slow = 0; view.resize(quality); }
  } else { snd.musicTick(0, screen === 'paused'); if (!run && (demoT += dt) > 1.6) { demoT = 0; const c = s.map.cells.map((q, i) => turnable(q) ? i : -1).filter(i => i >= 0), i = c[Math.random() * c.length | 0]; s.events = []; flip(s, i, 0); s.light = trace(s.map); for (const e of s.events) view.event(e); } if (screen === 'ready') hud(); }
  if (!document.hidden) view.draw(s, screen === 'paused' ? 0 : dt, run ? screen === 'ready' ? 'overview' : 'play' : 'title');
}

/* ---------- Knoepfe ---------- */
const on = (id, f) => $(id).addEventListener('click', f);
on('play', () => { const n = LEVELS.findIndex((_, i) => !save.stars[i]); fresh('level', n < 0 ? 0 : n); });
on('toLevels', () => { $('grid').innerHTML = LEVELS.map((l, i) => `<button data-n="${i}" ${i && !save.stars[i - 1] && !save.stars[i] ? 'disabled' : ''}>${i + 1}. ${l.name}<i>${[1, 2, 3].map(k => `<i class="star ${k <= (save.stars[i] || 0) ? 'on' : ''}"></i>`).join('')}</i></button>`).join(''); show('levels'); });
$('grid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) fresh('level', +b.dataset.n); });
on('endless', () => fresh('endless', 0)); on('coop', () => { fresh('endless', 0, 2); $('rtip').textContent = 'Spieler 1: WASD, E, Leertaste, Q. Spieler 2: Pfeile, Enter, rechte Umschalttaste, Minus oder Gamepad. Wer fällt, steht wieder auf, wenn der andere daneben bleibt.'; });
on('help', () => show('howto')); document.querySelectorAll('.back').forEach(b => b.onclick = () => show('title'));
on('go', go); on('pause', pause); on('resume', () => show('play')); on('retry', () => start(run.mode === 'endless' ? { ...run, n: 0, score: 0, hp: 5 } : run)); on('quit', menu); on('quit2', menu);
on('again', () => run.mode === 'endless' ? fresh('endless', 0, run.players) : start(run)); on('next', () => run.n + 1 < LEVELS.length ? start({ ...run, n: run.n + 1 }) : fresh('endless', 0));
on('hint', () => { const r = solve(s.map); if (r && r.turns.length) { hintUsed = true; view.hint(r.turns[0]); show('play'); } else { show('play'); toast('Die Spiegel stehen richtig. Halte das Licht!'); } });
on('share', () => share('Lichtbruch: Dreh Spiegel, lenk das Licht, überleb den Schwarm.'));
const sound = () => { for (const i of ['sound', 'sound2']) { $(i).textContent = save.sound ? 'Ton an' : 'Ton aus'; $(i).setAttribute('aria-pressed', save.sound); } snd.mute(!save.sound); };
for (const i of ['sound', 'sound2']) on(i, () => { save.sound = !save.sound; store(); sound(); }); sound();
const fit = () => { $('coop').hidden = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; view.resize(quality); }; addEventListener('resize', fit); new ResizeObserver(fit).observe($('view'));
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'Escape') screen === 'play' ? pause() : screen === 'paused' ? show('play') : (screen === 'levels' || screen === 'howto') && show('title'); else if (screen === 'ready' && /^(Space|Enter|Key[WASD]|Arrow)/.test(e.code)) { e.preventDefault(); go(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); snd.sleep(document.hidden); }); addEventListener('blur', pause);
for (const k of ['gesturestart', 'dblclick']) document.addEventListener(k, e => e.preventDefault());

// Spielstand ueber ein Neuladen retten (nur wenn die Umgebung das anbietet)
const hot = window.claude?.hot; hot?.snapshot?.(() => run && s.status === 'play' ? { s, run: { ...run, level: 0 } } : {});
const boot = d => { if (d?.s && d.run) { run = { ...d.run }; run.level = levelOf(run); s = d.s; show('paused'); } else { demo(); show('title'); } fit(); requestAnimationFrame(frame); };
hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.lichtbruch = { get state() { return s; }, get info() { return view.info; }, start: fresh, go };   // fuer Tests und Neugierige
