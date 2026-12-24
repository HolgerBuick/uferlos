import { create, step, STEP, C, LAND, REEF, LINE } from './sim.js'; import { LEVELS, ocean, par } from './levels.js'; import { WORLDS, PEARL } from './worlds.js'; import { createView } from './render.js'; import { createInput } from './input.js'; import { createBot } from './bot.js'; import * as audio from './audio.js'; import { setupApp, share, toast } from './app.js';
const $ = id => document.getElementById(id), KEY = 'uferlos', S0 = { stars: [], best: [], endless: 0, daily: null, music: .35, fx: .8, reach: 1, finger: 'mit', gfx: 'auto', buzz: true, seen: {} };
const save = (() => { try { return { ...S0, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...S0 }; } })(), store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const view = createView($('view')), input = createInput($('view'), $('thumb'), (x, y) => view.world(x, y)), app = setupApp(), coarse = matchMedia('(pointer: coarse)').matches;
let s = null, mode = 'demo', idx = 0, run = null, bot = null, acc = 0, last = 0, prev = new Map(), hold = 0, screen = 'title', tick = 0, over = 0, demoN = Math.random() * 5 | 0, warned = 0, shown = {};
const num = n => Math.round(n).toLocaleString('de-DE'), today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }, stars = () => save.stars.reduce((a, b) => a + (b || 0), 0), open = i => i === 0 || save.stars[i - 1] > 0;

const TIPS = {
  start: [coarse ? 'Beweg den Daumen, egal wo: Der Otter macht es genau nach' : 'Pfeiltasten, WASD oder Maustaste halten', 'Schwimm raus und zurück ans Land: Was du umschließt, wird Insel'],
  fuse: ['Berührt ein Tier deine Schnur, läuft ein Funke los. Schnell an Land!', 'Umschließt du Tiere, sind sie gefangen und bringen Punkte'],
  perlen: ['Umschließe zwei gleiche Schätze in einem Zug', 'Ein fremder Schatz dazwischen? Dann klappt es nicht. Schwimm drum herum'],
  hai: ['Der Hai zittert, bevor er losschießt. Dann ausweichen'], krake: ['Der Krake braucht Platz. Nimm ihm das Meer weg!'], puffer: ['Kugelfische blasen sich auf. Warte, bis sie klein sind'], crab: ['Krabben laufen an der Küste. An Land bist du nur im Inneren sicher', 'Umbaue eine Krabbe mit Land, dann ist sie gefangen'],
  berg: ['Eisberge sind breit und langsam. Plan deinen Bogen vorher'], fluch: ['Dunkle Stachelsteine nie mit umschließen. Sie reißen ein Loch'], vent: ['Der rote Kreis zeigt, wo der Brocken landet. Weg da!'],
};
const ICON = ['circle(46%)', 'inset(8%)', 'polygon(50% 0,100% 50%,50% 100%,0 50%)', 'circle(46%)'];

/* ---------- Bildschirme ---------- */
function show(n) { screen = n; document.body.dataset.screen = n; app.safe(n !== 'play' && n !== 'pause'); input.active = n === 'play'; for (const e of document.querySelectorAll('.screen')) e.inert = e.id !== n; if (n === 'title') { $('go').innerHTML = stars() ? `Weiter<small>Meer ${next() + 1}: ${LEVELS[next()].name}</small>` : 'Spielen'; $('sum').textContent = stars() ? stars() + ' / ' + LEVELS.length * 3 : ''; } if (n === 'map') map(); }
const next = () => { const i = LEVELS.findIndex((_, i) => !save.stars[i]); return i < 0 ? 0 : i; };
function title() { mode = 'demo'; begin(ocean(1 + (demoN++ * 3 + 1) % 9, demoN), demoN * 7 + 1); show('title'); }
function begin(L, seed, hearts) { s = create(L, { seed, hearts }); if (mode === 'demo') { bot = createBot({ mut: .75 }); s.foes = s.foes.filter(e => e.t !== 'vent'); s.goal = Math.max(s.goal, 75); } prev.clear(); acc = hold = over = tick = warned = 0; shown = {}; view.start(s, mode === 'demo'); audio.world([0, 2, -3, -5, 4][s.world]); $('hud').style.setProperty('--goal', s.goal + '%'); hud(true); $('say').className = ''; tipQ = []; clearTimeout(tipT); }
function level(i) { mode = 'level'; idx = i; const L = LEVELS[i]; begin(L, 11 + i * 31 + (Math.random() * 1000 | 0)); show('play'); banner(`Meer ${i + 1}`, L.name, goalText()); if (L.tip) tips(L.tip); $('hand').hidden = !(i === 0 && !save.stars[0]); }
function endless(n = 0) { if (!n) run = { score: 0, hearts: 3, seed: Math.random() * 1e6 | 0 }; mode = 'endless'; idx = n; begin(ocean(n, run.seed), run.seed + n, run.hearts); show('play'); banner('Endlos', s.name, goalText()); $('hand').hidden = true; }
function daily() { mode = 'daily'; const d = today(); begin({ ...ocean(3 + d % 5, d), name: 'Tagesmeer' }, d); show('play'); banner('Heute für alle gleich', 'Tagesmeer', goalText()); $('hand').hidden = true; }
const goalText = () => `${s.goal} % Land` + (s.need ? ` und ${s.need} ${s.need > 1 ? 'Paare' : 'Paar'}` : '');
function banner(a, b, c) { const e = $('banner'); e.innerHTML = `<small>${a}</small><b>${b}</b><span>${c}</span>`; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); }
let tipQ = [], tipT = 0; function tips(k) { tipQ = [...TIPS[k]]; clearTimeout(tipT); tipT = setTimeout(nextTip, 2300); }
function nextTip() { const e = $('say'); if (screen !== 'play' && screen !== 'pause') return; e.className = ''; if (!tipQ.length) return; tipT = setTimeout(() => { e.textContent = tipQ.shift(); e.className = 'show'; tipT = setTimeout(nextTip, 5600); }, 260); }
function say(t, ms = 2600) { if (tipQ.length || $('say').className) return; const e = $('say'); e.textContent = t; e.className = 'show'; clearTimeout(tipT); tipT = setTimeout(() => { e.className = ''; }, ms); }
function map() { let h = ''; for (let w = 0; w < 5; w++) { const css = c => '#' + c.toString(16).padStart(6, '0'), W = WORLDS[w]; h += `<section style="--a:${css(W.low)};--b:${css(W.deep)};--c:${css(W.shallow)};--s:${css(W.sand)}"><h3>${W.name}</h3><div>`; for (let i = w * 5; i < w * 5 + 5; i++) { const n = save.stars[i] || 0, o = open(i); h += `<button data-l="${i}" ${o ? '' : 'disabled'} class="${LEVELS[i].boss ? 'boss' : ''}${o && !n ? ' now' : ''}" aria-label="Meer ${i + 1}, ${LEVELS[i].name}${o ? '' : ', noch zu'}, ${n} Sterne"><b>${i + 1}</b><i>${[0, 1, 2].map(k => `<u class="${k < n ? 'on' : ''}"></u>`).join('')}</i></button>`; } h += '</div></section>'; } $('sea').innerHTML = h; $('all').textContent = `${stars()} / ${LEVELS.length * 3}`; const n = $('sea').querySelector('.now'); $('sea').scrollTop = n ? n.closest('section').offsetTop - $('sea').offsetTop - 60 : 0; }

/* ---------- Anzeige ---------- */
const mc = $('mini').getContext('2d'); let mv = -1, base = null, hx = '';
function hud(force) {
  const k = [s.hearts, s.pairs, s.need].join(); if (force || k !== hx) { hx = k; $('hearts').innerHTML = '<i></i>'.repeat(Math.max(0, s.hearts)) + '<i class="off"></i>'.repeat(Math.max(0, 3 - s.hearts)); $('pairs').innerHTML = Array.from({ length: s.need }, (_, i) => `<i class="${i < s.pairs ? 'on' : ''}"></i>`).join(''); }
  $('fill').style.width = Math.min(100, s.pct) + '%'; $('pct').textContent = Math.floor(s.pct) + ' %'; $('hud').classList.toggle('full', s.pct >= s.goal); $('score').textContent = num(s.score + (mode === 'endless' ? run.score : 0));
  if (mv !== s.ver || force || !base) { mv = s.ver; base = new ImageData(s.w, s.h); const W = WORLDS[s.world], L = [W.low >> 16, W.low >> 8 & 255, W.low & 255], D = [W.deep >> 16, W.deep >> 8 & 255, W.deep & 255]; for (let i = 0; i < s.g.length; i++) { const g = s.g[i], c = g === LAND ? L : D; base.data.set([...c, g === REEF ? 0 : 235], i * 4); } $('mini').width = s.w; $('mini').height = s.h; }
  mc.putImageData(base, 0, 0); mc.lineWidth = 3; mc.strokeStyle = '#fff'; mc.beginPath(); for (const q of s.line) mc.lineTo(q[0] / C, q[1] / C); mc.stroke(); const dot = (x, y, r, c) => { mc.fillStyle = c; mc.beginPath(); mc.arc(x / C, y / C, r, 0, 7); mc.fill(); }; for (const p of s.pearls) dot(p.x, p.y, 4, p.c === 9 ? '#2a1040' : '#' + PEARL[p.c].toString(16).padStart(6, '0')); for (const e of s.foes) dot(e.x, e.y, e.t === 'kraken' ? 9 : 5, '#ff3b4e'); dot(s.p.x, s.p.y, 7, '#fff'); dot(s.p.x, s.p.y, 4.5, '#ff7a1f');
}
function pop(t, x, y, c = '') { const [a, b] = view.screen(x, y, 1.4), e = document.createElement('div'); e.className = 'pop ' + c; e.textContent = t; const m = Math.min(innerWidth - 70, Math.max(70, a)); e.style.left = m + 'px'; e.style.top = Math.max(120, b) + 'px'; $('pops').append(e); setTimeout(() => e.remove(), 1300); }
const buzz = p => { if (save.buzz && mode !== 'demo') try { navigator.vibrate?.(p); } catch {} };
function react(e) {
  view.event(e); if (mode === 'demo') return; audio.sfx(e);
  if (e.k === 'claim') { hold = e.big ? .09 : .03; buzz(e.big ? 30 : 12); $('hand').hidden = true; pop(e.gain > 18 ? 'UNGLAUBLICH!' : e.gain > 11 ? 'Riesig!' : e.big ? 'Stark!' : '+' + num(e.pts), e.cx, e.cy, e.big ? 'big' : ''); if (e.big) pop('+' + num(e.pts), e.cx, e.cy + 1.6); if (e.saved) pop('Gerettet!', s.p.x, s.p.y - 1, 'big'); $('bar').classList.remove('hit'); void $('bar').offsetWidth; $('bar').classList.add('hit'); }
  if (e.k === 'catch' && e.pts) pop((e.n > 1 ? e.n + 'x  ' : '') + '+' + num(e.pts), e.x, e.y, 'gold'); if (e.k === 'pair') pop(e.n > 2 ? 'Meisterzug!' : 'Paar!', e.list[0][0], e.list[0][1], 'big'); if (e.k === 'mixed') { say(e.one ? 'Du brauchst zwei gleiche in einem Zug' : 'Das waren verschiedene Schätze'); } if (e.k === 'curse') say('Fluchstein! Er hat ein Loch gerissen');
  if (e.k === 'hurt') { hold = .14; buzz([40, 30, 60]); $('veil').classList.remove('hit'); void $('veil').offsetWidth; $('veil').classList.add('hit'); } if (e.k === 'snap') say('Deine Schnur war zu Ende. Kleinere Bögen gehen immer'); if (e.k === 'item') pop({ eis: 'Alles gefroren!', flosse: 'Tempo!', herz: 'Ein Herz!', schnur: 'Lange Schnur!' }[e.t], e.x, e.y, 'gold');
  if (e.k === 'won' || e.k === 'lost') { over = .001; tipQ = []; clearTimeout(tipT); $('say').className = ''; }
}
function finish() {
  const won = s.status === 'won', L = LEVELS[idx], limit = mode === 'level' ? par(L) : 0; let st = 0, note = '', again = 'Nochmal'; const fast = s.t <= limit, clean = s.hits === 0; $('end').dataset.won = won;
  if (mode === 'level' && won) { st = 1 + fast + clean; const old = save.best[idx] || 0; save.stars[idx] = Math.max(save.stars[idx] || 0, st); save.best[idx] = Math.max(old, s.score); note = s.score > old && old ? 'Neuer Rekord' : ''; }
  if (mode === 'endless') { if (won) { run.score += s.score; run.hearts = Math.min(5, s.hearts + 1); note = run.score > save.endless ? 'Neuer Rekord' : 'Rekord ' + num(save.endless); save.endless = Math.max(save.endless, run.score); } else { const t = run.score + s.score; note = t > save.endless ? 'Neuer Rekord' : 'Rekord ' + num(save.endless); save.endless = Math.max(save.endless, t); } }
  if (mode === 'daily') { const d = today(), b = save.daily?.d === d ? save.daily.s : 0; if (s.score > b) save.daily = { d, s: s.score }; note = 'Dein Bestes heute: ' + num(Math.max(b, s.score)); } store();
  const lastL = mode === 'level' && idx === LEVELS.length - 1; $('head').textContent = won ? (lastL ? 'Alle Meere geschafft!' : L?.boss && mode === 'level' ? 'Krake besiegt!' : 'Geschafft!') : s.pct > s.goal - 12 ? 'So knapp!' : 'Nochmal?'; $('three').innerHTML = mode === 'level' && won ? [1, 1, 1].map((_, i) => `<i class="${i < st ? 'on' : ''}" style="--d:${.25 + i * .22}s"></i>`).join('') : '';
  $('facts').innerHTML = `<li>${num(s.score + (mode === 'endless' && !won ? run.score : 0))}<small>Punkte</small></li><li>${Math.floor(s.pct)} %<small>Land</small></li><li>${Math.floor(s.t / 60)}:${String(Math.floor(s.t % 60)).padStart(2, '0')}<small>Zeit</small></li>`;
  $('note').textContent = mode === 'level' && won && st < 3 ? 'Noch ein Stern: ' + [!clean && 'kein Treffer', !fast && `unter ${limit} Sekunden`].filter(Boolean).join(', ') : note; $('next').hidden = !(won && mode !== 'daily') || lastL; $('retry').textContent = mode === 'endless' && !won ? 'Neuer Lauf' : again; $('retry').className = $('next').hidden ? 'big' : ''; $('retry').hidden = mode === 'endless' && won; show('end'); if (st) for (let i = 0; i < st; i++) setTimeout(() => audio.sfx({ k: 'star', n: i }), 300 + i * 220);
}

/* ---------- Schleife ---------- */
let slow = 0, frames = 0; const auto = { q: coarse ? 1 : 2 };
function gfx() { const g = save.gfx; auto.q = g === 'auto' ? (coarse ? 1 : 2) : { hoch: 2, mittel: 1, schnell: 0 }[g]; view.dpr = 1; view.quality(auto.q); }
function adapt(ms) { if (save.gfx !== 'auto' || document.hidden) return; slow += ms; if (++frames < 50) return; const m = slow / frames; slow = frames = 0; if (m > 21 && view.dpr > .62) view.dpr = Math.max(.6, view.dpr - (m > 32 ? .2 : .1)); else if (m > 24 && auto.q > 0) { auto.q--; view.quality(auto.q); } }
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.25, (now - last) / 1000 || 0); last = now; let dt = Math.min(raw, .1); if (!s) return; if (raw < .2) adapt(raw * 1000);
  const live = screen === 'play' || mode === 'demo'; if (screen === 'pause') dt = 0; let sim = dt; if (hold > 0) { hold -= dt; sim = 0; }
  if (live && s.status === 'play') { acc = Math.min(acc + sim, .1); let a = null; while (acc >= STEP) { if (mode === 'demo') a = bot(s); else a = act(input.read(s.p, STEP)); prev.clear(); prev.set(0, [s.p.x, s.p.y]); for (const e of s.foes) prev.set(e.id, [e.x, e.y]); step(s, a); acc -= STEP; for (const e of s.events) { react(e); if (mode !== 'demo' && (e.k === 'hurt' || e.k === 'snap')) input.stop(); } if (s.status !== 'play') break; } if (input.takeStart()) pause();
    if (mode !== 'demo') { if (s.p.out) { const n = s.len / 1.6 | 0; if (n > tick) audio.sfx({ k: 'tick', n: n - 1 }); tick = n; } else tick = 0; audio.musicTick(s.fuse !== null ? 1 : s.p.out ? .35 : .15, s.freeze > 0); } }
  else if (over) { over += dt; if (s.status === 'won' && Math.random() < dt * 4.5) view.firework(); if (over > (s.status === 'won' ? 2.5 : 1.1) && screen === 'play') finish(); audio.musicTick(.1, false); }
  if (mode === 'demo') { audio.musicTick(.1, false); if (s.status !== 'play' && (over += dt) > 4) { begin(ocean(1 + (demoN++ * 3 + 1) % 9, demoN), demoN * 7 + 1); } }
  if (mode !== 'demo') { const { x, y } = s.p, o = view.screen(x, y, 0); input.scale(view.screen(x + 1, y, 0)[0] - o[0], view.screen(x, y + .5, 0)[1] * 2 - o[1] * 2); }
  view.draw(dt, s.status === 'play' ? acc / STEP : 1, prev); if (mode !== 'demo') hud();
}
// Daumen kurz vor dem Ufer hochgenommen: den letzten Meter schwimmt der Otter selbst
function act(a) {
  if (!input.lifted) return a; const p = s.p; if (!p.out || s.len < 2) { input.settle(); return a; } const i = Math.floor(p.x / C), j = Math.floor(p.y / C); let b = null, bd = 1.3; for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (s.g[(j + y) * s.w + i + x] === LAND) { const X = (i + x + .5) * C - p.x, Y = (j + y + .5) * C - p.y, d = Math.hypot(X, Y); if (d < bd) { bd = d; b = [X, Y]; } }
  if (!b) { input.settle(); return a; } return { mx: b[0], my: b[1] };
}
function pause() { if (screen === 'play' && s.status === 'play') { show('pause'); $('pt').textContent = s.name; $('pg').textContent = goalText(); } }

/* ---------- Bedienung ---------- */
const on = (id, f) => $(id).addEventListener('click', () => { audio.unlock(); audio.sfx({ k: 'click' }); f(); });
on('go', () => level(next())); on('tomap', () => show('map')); on('toend', () => endless()); on('today', daily); on('gear', () => show('opts')); on('share', () => share('Uferlos: Zieh deine Schnur durchs Meer und erschaffe Inseln!'));
on('pausebtn', pause); on('resume', () => show('play')); on('restart', () => again()); on('quit', title); on('next', () => mode === 'endless' ? endless(idx + 1) : level(idx + 1)); on('retry', () => again()); on('home', title); for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => { audio.sfx({ k: 'click' }); show('title'); });
const again = () => mode === 'level' ? level(idx) : mode === 'daily' ? daily() : endless();
$('sea').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) { audio.unlock(); audio.sfx({ k: 'click' }); level(+b.dataset.l); } });
for (const [id, k] of [['music', 'music'], ['fx', 'fx']]) { $(id).value = save[k] * 100; $(id).oninput = () => { save[k] = $(id).value / 100; audio.unlock(); audio.volumes(save.music, save.fx); store(); }; }
const pick = (id, k, f) => { const g = $(id), set = () => { for (const b of g.children) b.setAttribute('aria-pressed', String(String(save[k]) === b.dataset.v)); f?.(); }; g.onclick = e => { const v = e.target.dataset?.v; if (v === undefined) return; save[k] = v === 'true' ? true : v === 'false' ? false : isNaN(v) ? v : +v; store(); set(); }; set(); };
pick('reach', 'reach', () => { input.gain = [1, 1.3, 1.8][save.reach]; }); pick('finger', 'finger', () => { input.point = save.finger === 'hin'; }); pick('gfx', 'gfx', gfx); pick('buzz', 'buzz');
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'play') pause(); else if (screen === 'pause') show('play'); else if (screen === 'map' || screen === 'opts') show('title'); } if ((e.code === 'Enter' || e.code === 'Space') && !/BUTTON|INPUT/.test(document.activeElement?.tagName)) { if (screen === 'title') $('go').click(); else if (screen === 'end') ($('next').hidden ? $('retry') : $('next')).click(); else if (screen === 'pause') show('play'); } if (e.code === 'KeyR' && screen === 'play') again(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.sleep(true); } else audio.sleep(false); }); addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
audio.volumes(save.music, save.fx); title(); document.body.classList.add('ready'); requestAnimationFrame(frame);
// Fuer Pruefungen
window.__u = { input, get s() { return s; }, view, level, begin(L, seed) { mode = 'level'; begin(L, seed); show('play'); }, save, get screen() { return screen; } };
