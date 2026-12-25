import { create, step, preview, nearestLand, STEP, C, LAND, REEF } from './sim.js'; import { LEVELS, ocean, POOL, PAR_BOSS } from './levels.js'; import { WORLDS } from './worlds.js'; import { hintFor } from './plan.js'; import { home, BUILD, HATS, ROPES, ROPE_COST, GIFT, gifts, boon, cheapest } from './home.js'; import { createView } from './render.js'; import { createInput } from './input.js'; import * as audio from './audio.js'; import { setupApp, share, toast } from './app.js'; import { voyage, PER } from './voyage.js'; import { PALS, FOES as SEA, rated } from './book.js'; import { portraits } from './portraits.js';
const $ = id => document.getElementById(id), KEY = 'uferlos2', S0 = { stars: [], shell: 0, build: {}, seen: {}, story: false, hat: 0, rope: 0, own: [], gift: 0, fails: 0, endless: 0, run: null, daily: null, streak: 0, day: 0, badges: [], top: 0, music: .35, fx: .8, gfx: 'auto', buzz: true, cozy: false, lost: 0 };
const save = (() => { let raw = null; try { raw = localStorage.getItem(KEY); return { ...S0, ...JSON.parse(raw || '{}') }; } catch { try { if (raw) localStorage.setItem(KEY + '-kaputt', raw); } catch {} return { ...S0 }; } })(),      // Unlesbares wird beiseitegelegt, nicht ueberschrieben
 store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
// Ohne WebGL gibt es kein Meer: dann wenigstens sagen, woran es liegt
const open3d = () => { try { return createView($('view')); } catch (e) { document.body.insertAdjacentHTML('beforeend', '<p id="nogl">Dein Browser zeigt kein 3D (WebGL). Versuch es mit einem anderen Browser oder starte das Gerät neu.</p>'); throw e; } };
const view = open3d(), input = createInput($('view'), { at: () => view.screen(s.p.x, s.p.y, .3), screen: (x, y) => view.screen(x, y, .3), world: (x, y) => view.world(x, y, .3), miss: (x, y) => tap(x, y), first: (x, y) => mode === 'home' && !!view.near(x, y, s.folk.filter(f => given.has(f.id)), 34, 1.9) && (tap(x, y), true) }), app = setupApp(h => card('Als App holen', '', h, 'Fertig', () => show('home'), () => show('home'))), coarse = matchMedia('(pointer: coarse)').matches;
let s = null, mode = 'home', idx = 0, run = null, acc = 0, last = 0, prev = new Map(), hold = 0, screen = '', tick = 0, over = 0, paused = false, hist = [];
const MOOD = [0, 0, 1, 2, 1, 0, 1, 1, 3, 1];          // Stimmung der Musik je Welt
const num = n => Math.round(n).toLocaleString('de-DE'), today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }, stars = () => save.stars.reduce((a, b) => a + (b || 0), 0), open = i => i === 0 || save.stars[i - 1] > 0, solved = () => LEVELS.filter((_, i) => save.stars[i]).length;
// Wo geht es weiter? Erst das naechste ungeloeste Meer, dann fehlende Sterne; -1 heisst: alles geschafft
const next = () => { const i = LEVELS.findIndex((_, i) => !save.stars[i]); return i >= 0 ? i : LEVELS.findIndex((_, i) => save.stars[i] < 3); };
const onward = () => { const i = next(); if (i < 0) endless(); else level(i); };
const facts = () => ({ solved: solved(), stars: stars(), folk: folk().length, pearls: pearls(), built: BUILD.reduce((a, b) => a + Math.min(b.cost.length, save.build[b.id] || 0), 0), parts: BUILD.reduce((a, b) => a + b.cost.length, 0), hats: save.own.filter(k => k[0] === 'h').length, endless: save.endless, streak: Math.max(save.top, save.streak) });
const unclaimed = () => rated(facts()).filter(b => b.done && !save.badges.includes(b.id));
const folk = () => LEVELS.flatMap((l, i) => save.stars[i] && l.friends ? l.friends.map(f => f[0]).filter(t => t !== 'm') : []), pearls = () => LEVELS.filter((l, i) => l.boss && save.stars[i]).length;
const ICON = { k: '🐥', s: '🐑', f: '🦊', h: '🐶', b: '🐻', c: '🐱', p: '🐧', e: '🦆', m: '💣' }, ORDER = ['s', 'f', 'h', 'e', 'c', 'p', 'm', 'b'];
// Regeln als Bilder: [kurz gesagt, Bild, gut oder nein]. LIKE zeigt ein Tier, wenn man es antippt.
const RULES = { s: ['Immer alle Schafe', '🐑🐑', 'gut'], f: ['Nicht zusammen!', '🦊🐥', 'nein'], h: ['Mit Hund geht es', '🦊🐥🐶', 'gut'], m: ['Bleibt draußen', '💣', 'nein'], b: ['Kommt nur allein', '🐻👥', 'nein'], boss: ['Mach alles zu Land', '🐙', 'nein'], c: ['Nicht mit dem Hund', '🐱🐶', 'nein'], p: ['Immer genau zu zweit', '🐧🐧', 'gut'], e: ['Nimmt alle Küken mit', '🦆🐥🐥', 'gut'] };
const LIKE = { k: ['🦊', 'nein'], s: ['🐑🐑🐑', 'gut'], f: ['🐥', 'nein'], h: ['🦊🐥', 'gut'], b: ['👥', 'nein'], c: ['🐶', 'nein'], p: ['🐧🐧', 'gut'], e: ['🐥🐥', 'gut'], m: ['💥', ''] }, pic = k => `<span class="${RULES[k][2]}">${RULES[k][1]}</span>`, rp = n => '<b class="rp"></b>'.repeat(n);
const TIPS = { shark: '🦈❗ Er zielt', crab: '🦀 kommt am Ufer', vent: '🎯 Weg vom Kreis', fuse: '🔥 Schnell an Land!' };

/* ---------- Bildschirme ---------- */
function show(n) { if (n !== 'opts') paused = n === 'pause'; screen = n; document.body.dataset.screen = n; app.safe(!paused && n !== 'play' && n !== 'card' && n !== 'end');   // nie mitten im Meer neu laden
   input.active = n === 'play' || n === 'home'; for (const e of document.querySelectorAll('.screen')) e.inert = e.id !== n; guard(); }
let skip = false; function guard() { try { if (screen !== 'home' && !history.state?.u) history.pushState({ u: 1 }, ''); else if (screen === 'home' && history.state?.u && !skip) { skip = true; history.back(); } } catch {} }
addEventListener('popstate', () => { if (skip) { skip = false; guard(); return; } if (screen === 'play') pause(); else if (screen === 'pause') goHome(); else if (screen === 'opts') back(); else if (screen === 'card') away?.(); else if (screen === 'end') goHome(); else if (screen !== 'home') back(); guard(); });
function reset(state, quiet) { s = state; hist = []; prev.clear(); acc = hold = over = tick = 0; view.start(s, s.home, quiet); audio.world(WORLDS[s.world].tone, s.home ? 0 : MOOD[s.world]); $('say').className = ''; clearTimeout(sayT); $('pops').textContent = $('lesson').innerHTML = ''; ghost = look = null; lookK = ''; $('hand').hidden = true; bub.clear(); }
function goHome(neu) {
  mode = 'home'; const f = folk(), isle = home(f, save.build, pearls(), neu); isle.hour = new Date().getHours(); reset(isle); show('home'); view.focus = false; dressUp(); if (!save.gift) save.gift = Date.now() - GIFT * 3; giftIds(); homeUI();
  const d = solved(); if (!save.story) card('Der Sturm!', '🏝️ 🌪️ 🌊', 'Alle Inseln sind weg.<br><b>Hol deine Freunde nach Hause!</b>', 'Los', () => { save.story = true; store(); level(0); });
  else if (d >= 30 && LEVELS.slice(30).every((_, i) => !save.stars[30 + i]) && !save.seen.more) card('Neue Inseln am Horizont!', faces(['e', 'c', 'p']) || '🍁 🍄 🌌 🍭 ⭐', 'Der Sturm ist weitergezogen.<br><b>30 neue Meere und 3 neue Freunde warten auf dich.</b>', 'Zur Seekarte', () => { save.seen.more = true; store(); map(); }, () => { save.seen.more = true; store(); show('home'); });
}
function homeUI() {
  const f = folk(), n = next(), k = save.run ? save.run.n + 1 : 1;
  $('go').innerHTML = n < 0 ? `Endlos schwimmen<small>Alles geschafft!${k > 1 ? ' Weiter bei Meer ' + k : ''}</small>` : `${save.stars[n] ? 'Sterne holen' : 'Losschwimmen'}<small>${LEVELS[n].boss ? 'Krake' : 'Meer'} ${n + 1}: ${LEVELS[n].name}</small>`;
  const d = solved(); $('purse').textContent = num(save.shell); $('people').textContent = f.length; $('starn').textContent = stars(); $('progress').hidden = !d; $('pfill').style.width = d / LEVELS.length * 100 + '%'; $('ptext').textContent = `${d} von ${LEVELS.length} Meeren`;
  for (const id of ['tobuild', 'tomap', 'todress', 'tobook', 'stats']) $(id).hidden = !save.stars[0]; $('tobuild').classList.toggle('new', cheapest(save) <= save.shell); $('tobook').classList.toggle('new', !!unclaimed().length);
  $('today2').hidden = !save.stars[5]; $('today2').querySelector('span').textContent = `${save.streak && (save.day === today() || save.day === yesterday()) ? `🔥 ${save.streak}` : 'Heute'}${save.day === today() ? ' ✓' : ''}`;
  $('todress').classList.toggle('new', !save.own.length && save.shell >= 30);
}
const before = k => { const d = new Date(k / 10000 | 0, (k / 100 | 0) % 100 - 1, k % 100 - 1); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }, yesterday = () => before(today());
// Neue Tiere stellen sich auf der Karte mit ihrem Bild vor
const faces = list => { const pics = portraits(PALS, SEA, BUILD); return list.map(t => pics[t] ? `<img class="face" src="${pics[t]}" alt="">` : '').join(''); };
const newcomers = i => { const types = l => l.flatMap(L => (L.friends || []).map(f => f[0])), old = new Set(types(LEVELS.slice(0, i))); return [...new Set(types(LEVELS.slice(i, i + PER)))].filter(t => !old.has(t)); };
let after = null, away = null; function card(title, art, text, ok, then, cancel) { away = cancel; $('ch').textContent = title; $('cp').innerHTML = art ? `<span class="story">${art}</span>` : ''; $('ct').innerHTML = text; $('ok').textContent = ok; after = then; show('card'); }
const hearts = () => 3 + (save.build.herz || 0);
function begin(L, seed, h, a, b, help = boon(save.build)) {
  reset(create(L, { seed, hearts: h, boon: { ...help, cozy: save.cozy }, flip: innerWidth > innerHeight, chest: !L.boss && !(mode === 'level' && idx < 2) })); if (!s.goal) hist = [structuredClone(s)]; dressUp(); $('hud').classList.toggle('boss', !!s.goal); hud(true); show('play'); banner(a, b, s.goal ? '🐙 ➜ ☀️' : rp(s.par));
  const l = L.boss ? ['boss'] : ORDER.filter(t => L.friends.some(f => f[0] === t)); fresh = l.filter(t => !save.seen[t]); $('lesson').innerHTML = fresh.map(t => `<div>${pic(t)}${RULES[t][0]}</div>`).join(''); $('tip').hidden = !!L.boss || mode === 'level' && idx === 0; idle = stuck = 0; tipState(); if (mode === 'level' && idx === 0 && !save.stars[0]) showHow();
}
// Den letzten Bogen zuruecknehmen. Herzen und Treffer bleiben, wie sie sind.
function undo() {
  if (hist.length < 2 || screen !== 'play' || s.status !== 'play' || s.p.out) return; const keep = hist.slice(0, -1), old = structuredClone(keep.at(-1)); Object.assign(old, { hearts: s.hearts, hits: s.hits, shield: s.shield, cozy: s.cozy, t: s.t, events: [] }); old.p.inv = 1.2; old.items = old.items.filter(o => o.t !== 'herz' || s.items.some(c => c.id === o.id && c.t === 'herz'));
  input.stop(); reset(old, true); hist = keep; hud(true); audio.sfx({ k: 'snap' });
}
const undoState = () => { const on = screen === 'play' && hist.length > 1 && !s.p.out && s.status === 'play'; $('undo').hidden = !on; $('undo').classList.toggle('new', on && s.loops > s.par); };
function level(i) { const w = i / PER | 0, W = WORLDS[w]; if (i % PER === 0 && w && !save.stars[i] && !save.seen['w' + w]) { const from = screen; card(W.name, faces(newcomers(i)) || W.icon, `${W.news || 'Ein neues Meer wartet.'}<br><small>Welt ${w + 1} von ${WORLDS.length}</small>`, 'Auf geht’s', () => { save.seen['w' + w] = true; store(); level(i); }, () => from === 'map' ? map() : goHome()); return; }
  mode = 'level'; idx = i; const L = LEVELS[i]; begin(L, 11 + i * 31 + (Math.random() * 1000 | 0), hearts(), (L.boss ? 'Krake ' : 'Meer ') + (i + 1), L.name); }
function endless(n) { if (n === undefined) { run = save.run ? { ...save.run } : { n: 0, hearts: hearts(), seed: Math.random() * 1000 | 0 }; n = run.n; } mode = 'endless'; idx = n; begin(ocean(n, run.seed), run.seed + n, run.hearts, 'Endlos', 'Meer ' + (n + 1)); }
function daily() { mode = 'daily'; const d = dayOf = today(); begin({ ...POOL[(d * 7) % POOL.length] }, d, 3, 'Heute für alle gleich', 'Tagesmeer', {}); }   // ohne Hilfen der Insel
let fresh = [], idle = 0, stuck = 0;
function banner(a, b, c) { const e = $('banner'); e.innerHTML = `<small>${a}</small><b>${b}</b><span>${c}</span>`; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); }
let sayT = 0; function say(t, ms = 2800) { const e = $('say'); e.innerHTML = t; e.className = 'show'; clearTimeout(sayT); sayT = setTimeout(() => { e.className = ''; }, ms); } const once = k => { if (save.seen['t' + k]) return; save.seen['t' + k] = true; store(); say(TIPS[k], 3600); };
function map() {
  const n = next(); $('sea').innerHTML = voyage(save.stars, open, n); $('all').textContent = `${stars()} / ${LEVELS.length * 3}`; $('extra').hidden = !save.stars[5]; $('rec').textContent = save.run ? 'weiter bei ' + (save.run.n + 1) : save.endless ? 'Rekord ' + save.endless : '';
  $('onward').textContent = n < 0 ? 'Endlos schwimmen' : `${save.stars[n] ? 'Sterne holen' : 'Weiter'}: Meer ${n + 1}`; show('map'); const h = $('sea').querySelector('.here'); $('sea').scrollTop = h ? h.getBoundingClientRect().top - $('sea').getBoundingClientRect().top + $('sea').scrollTop - $('sea').clientHeight * .4 : 0;
}
// Logbuch
function book() {
  const pics = portraits(PALS, SEA, BUILD), f = folk(), known = t => f.includes(t) || save.seen[t], img = (t, on) => pics[t] ? `<img src="${pics[t]}" alt="" class="${on ? '' : 'dark'}">` : `<em>${ICON[t] || '🌊'}</em>`;
  const list = rated(facts()).sort((a, b) => (b.done && !save.badges.includes(b.id)) - (a.done && !save.badges.includes(a.id)) || save.badges.includes(a.id) - save.badges.includes(b.id));
  $('badges').innerHTML = list.map(b => { const got = save.badges.includes(b.id); return `<li class="${got ? 'got' : b.done ? 'ready' : ''}"><em>${b.icon}</em><div><b>${b.name}</b><span>${b.text}</span><i><u style="width:${b.v / b.goal * 100}%"></u></i></div>${got ? '<strong>✓</strong>' : b.done ? `<button data-g="${b.id}">+${b.pay} 🐚</button>` : `<small>${num(b.v)} / ${num(b.goal)}</small>`}</li>`; }).join('');
  $('pals').innerHTML = PALS.map(([t, name, text]) => { const on = known(t), n = f.filter(q => q === t).length; return `<li>${img(t, on)}<b>${on ? name : '???'}</b><span>${on ? text : 'Noch nicht getroffen'}</span>${n ? `<small>${n} daheim</small>` : ''}</li>`; }).join('');
  $('beasts').innerHTML = SEA.map(([t, name, text]) => `<li>${img(t, true)}<b>${name}</b><span>${text}</span></li>`).join('');
  $('coins2').textContent = num(save.shell); show('book');
}
// Kleiderschrank
function dressUp() { view.dress(HATS[save.hat]?.[0] || '', ROPES[save.rope] || ROPES[0]); }
function wardrobe() { const own = k => k.slice(1) === '0' || save.own.includes(k), b = (k, on, face, c) => `<button data-w="${k}" class="${on ? 'on' : ''}" ${own(k) || save.shell >= c ? '' : 'disabled'}>${face}${own(k) ? '' : `<small>${c}</small>`}</button>`; $('coins').textContent = num(save.shell); $('hats').innerHTML = HATS.map(([, e, c], i) => b('h' + i, save.hat === i, e, c)).join(''); $('cords').innerHTML = ROPES.map((r, i) => b('r' + i, save.rope === i, `<i style="background:repeating-linear-gradient(100deg,${r.map((c, k) => `#${c.toString(16).padStart(6, '0')} ${k * 6}px ${k * 6 + 6}px`).join()})"></i>`, ROPE_COST[i])).join(''); s.p.a = Math.PI / 2; view.focus = true; show('dress'); }

// Antippen: Tiere zeigen, was sie moegen; daheim freuen sie sich und verschenken Muscheln
const bub = new Map(); let given = new Set(); function giftIds() { const n = gifts(save.gift, Date.now(), s.folk.length); given = new Set(s.folk.map(f => [Math.random(), f.id]).sort((a, b) => a[0] - b[0]).slice(0, n).map(f => f[1])); }
function tap(x, y) {
  const f = mode === 'home' ? view.near(x, y, s.folk.filter(f => given.has(f.id)), 46, 1.9) || view.near(x, y, s.folk, 40) : view.near(x, y, [...s.friends, ...s.folk], 40); if (f) { audio.sfx({ k: 'cry', t: f.t }); view.joy(f.id); buzz(8); if (given.delete(f.id)) { const left = given.size, now = Date.now(); save.gift = Math.max(save.gift + GIFT, now - (left + 1) * GIFT + 1000); if (!left) save.gift = now; save.shell += 5; store(); audio.sfx({ k: 'gift' }); $('purse').textContent = num(save.shell); const q = view.folkAt(f.id) || [f.x, f.y]; pop('+5 🐚', q[0], q[1], 'gold'); $('tobuild').classList.toggle('new', cheapest(save) <= save.shell); } else bub.set(f.id, s.friends.includes(f) ? { h: `<b class="${LIKE[f.t][1]}">${LIKE[f.t][0]}</b>`, t: 2.4 } : { h: '❤️', t: 1.2 }); return; }
  const e = $('grab'); e.classList.remove('miss'); void e.offsetWidth; e.classList.add('miss');
}
// Vorschau und Sprechblasen
let look = null, lookK = '', lookT = 0; const spots = new Map();
function think(trail, dt) { lookT -= dt; if (s.home || s.status !== 'play') { look = null; return; } const l = trail.length ? trail : s.p.out ? [[s.p.x, s.p.y, 0]] : []; if (!l.length) { look = null; lookK = ''; return; } const e = l[l.length - 1], k = [e[0].toFixed(1), e[1].toFixed(1), s.ver, s.friends.length].join(); if (k === lookK || lookT > 0) return; lookK = k; lookT = .08; look = preview(s, l); }
function emotes(dt) {
  const want = new Map(); if (s.home) for (const id of given) want.set(id, ['🐚', 'gift']); else if (s.wait && s.status === 'play' && s.friends.length && screen === 'play') { const n = Math.floor(idle / 2.6), f = s.friends[(n * 7) % s.friends.length]; if (idle % 2.6 < 1.7 && f.t !== 'm') want.set(f.id, ['👋', '']); }
  if (look && !ghostEnd()) { const w = look.done ? '' : ' weak'; for (const id of look.ok) want.set(id, ['❤️', 'ok' + w]); if (look.bad) for (const id of look.bad.ids) want.set(id, [{ s: '❗', f: '💢', b: '💢', m: '💥', c: '💢', p: '❗', e: '❗' }[look.bad.why], 'bad' + w]); }
  for (const [id, b] of bub) if ((b.t -= dt) > 0) want.set(id, [b.h, '']); else bub.delete(id); if (screen !== 'play' && screen !== 'home') want.clear();
  for (const [id, e] of spots) if (!want.has(id)) { e.remove(); spots.delete(id); } for (const [id, [h, c]] of want) { let e = spots.get(id); if (!e) { e = document.createElement('div'); $('emo').append(e); spots.set(id, e); } if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = `<span>${h}</span>`; } e.className = c; const f = s.friends.find(f => f.id === id), q = f ? [f.x, f.y] : view.folkAt(id); if (!q) { e.style.display = 'none'; continue; } const [x, y] = view.screen(q[0], q[1], f ? (f.t === 'b' ? 2.3 : 1.9) : 1.1); e.style.display = ''; e.style.transform = `translate(${Math.max(30, Math.min(innerWidth - 30, x))}px,${Math.max(40, y)}px)`; }
}
// Vormalen: Eine Hand zieht den naechsten guten Bogen, gerechnet aus der jetzigen Lage
let ghost = null; const ghostEnd = () => ghost && ghost.t < 0;
function overland(a, b) { const id = q => Math.floor(q[1] / C) * s.w + Math.floor(q[0] / C), A = id(a), B = id(b), from = new Int32Array(s.g.length).fill(-1), l = [A]; from[A] = A; for (let i = 0; i < l.length && from[B] < 0; i++) for (const d of [1, -1, s.w, -s.w]) { const k = l[i] + d; if (from[k] < 0 && (s.g[k] === LAND || k === B)) { from[k] = l[i]; l.push(k); } } if (from[B] < 0) return []; const r = []; for (let k = B, n = 0; k !== A; k = from[k], n++) if (n % 4 === 3) r.unshift([(k % s.w + .5) * C, ((k / s.w | 0) + .5) * C]); return r; }
const shore = q => nearestLand(s, ...q) || q;
const hire = () => { try { return new Worker(new URL('./hint.js', import.meta.url), { type: 'module' }); } catch { return null; } };
let brain = hire(), asking = false;
const ponder = state => new Promise(done => { const here = () => done(hintFor(state)); try { brain ||= hire(); brain.onmessage = e => done(e.data); brain.onerror = () => { brain = null; here(); }; brain.postMessage(state); } catch { here(); } });
// true: Weg wird gezeigt, false: keiner gefunden, null: inzwischen ueberholt
async function showHow() {
  if (asking) return null; const state = s, loops = s.loops; asking = true; $('tip').classList.add('think'); const pl = await ponder(s); asking = false; $('tip').classList.remove('think');
  if (s !== state || s.loops !== loops || s.p.out || s.status !== 'play' || ghost || input.grip || input.trail.length) return null; if (!pl?.length) return false; const P = pl[0].path, a = shore(P[0]), pts = [[s.p.x, s.p.y], ...overland([s.p.x, s.p.y], a), a, ...P, shore(P[P.length - 1])]; let len = 0; ghost = { pts: pts.map((q, i) => { if (i) len += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]); return [q[0], q[1], len]; }), len, t: -.9 }; return true; }
function ghostTrail(dt) { if (!ghost) return null; if (input.grip || input.trail.length || s.p.out || s.status !== 'play') { ghost = null; $('hand').hidden = true; return null; } ghost.t += dt; const T = ghost.len / 11; if (ghost.t > T + 1.8) ghost.t = -.7; const d = Math.max(0, Math.min(1, ghost.t / T)) * ghost.len, l = []; for (const q of ghost.pts) { if (q[2] <= d) { l.push(q); continue; } const o = l[l.length - 1] || ghost.pts[0], k = (d - o[2]) / (q[2] - o[2]); l.push([o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k, d]); break; } const e = l[l.length - 1], [x, y] = view.screen(e[0], e[1], .2); $('hand').hidden = false; $('hand').style.transform = `translate(${x}px,${y}px) scale(${ghost.t < 0 ? 1.25 : 1})`; return ghost.t > 0 ? l : []; }
const price = () => save.build.turm && mode !== 'daily' || save.fails || save.shell < 15 ? 0 : 15; function tipState() { $('tip').querySelector('small').textContent = price() ? price() + ' 🐚' : ''; $('tip').classList.toggle('new', !!save.fails); }
async function hint() { if (ghost || s.p.out || s.status !== 'play') return; if (save.shell < price()) return; const c = price(), found = await showHow(); if (found) { save.shell -= c; save.fails = 0; store(); tipState(); } else if (found === false) say(hist.length > 1 ? '🤔 ↩ Bogen zurücknehmen' : '🤔 ↻ Neu starten'); }
function shop() { const pics = portraits(PALS, SEA, BUILD); $('money').textContent = num(save.shell); $('shoplist').innerHTML = BUILD.map(b => { const n = save.build[b.id] || 0, c = b.cost[n]; return `<li>${pics[b.m] ? `<img src="${pics[b.m]}" alt="">` : `<em>${b.icon}</em>`}<div><b>${b.name}</b><span>${b.text}</span><i>${b.cost.map((_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</i></div>${c ? `<button data-b="${b.id}" ${save.shell < c ? 'disabled' : ''}>${c} 🐚</button>` : '<strong>fertig</strong>'}</li>`; }).join(''); show('shop'); }

/* ---------- Anzeige ---------- */
let hx = '';
function hud(force) {
  const k = [s.hearts, s.shield, s.loops, s.friends.length].join(); if (force || k !== hx) { hx = k; $('hearts').innerHTML = '<i></i>'.repeat(Math.max(0, s.hearts)) + '<i class="off"></i>'.repeat(Math.max(0, (mode === 'daily' ? 3 : hearts()) - s.hearts)) + (s.shield ? '<b>🛡️</b>' : ''); $('ropes').innerHTML = s.goal ? '' : Array.from({ length: Math.max(s.par, s.loops) }, (_, i) => `<i class="${i < s.loops ? 'on' : ''}${i >= s.par ? ' more' : ''}"></i>`).join('');
    if (!s.goal) { const l = [...s.friends.map(f => [f, 0]), ...s.folk.map(f => [f, 1])].filter(([f]) => f.t !== 'm').sort((a, b) => a[0].id - b[0].id); $('crew').innerHTML = l.map(([f, ok]) => `<span class="${ok ? 'ok' : ''}">${ICON[f.t]}</span>`).join(''); } }
  if (s.goal) $('fill').style.width = Math.max(0, 100 - s.pct / s.goal * 100) + '%'; $('score').textContent = num(s.shell);
}
function pop(t, x, y, c = '') { const [a, b] = view.screen(x, y, 1.4), e = document.createElement('div'); e.className = 'pop ' + c; e.textContent = t; e.style.left = Math.min(innerWidth - 90, Math.max(90, a)) + 'px'; e.style.top = Math.max(130, Math.min(innerHeight - 80, b)) + 'px'; $('pops').append(e); setTimeout(() => e.remove(), 1300); }
const buzz = p => { if (save.buzz) try { navigator.vibrate?.(p); } catch {} };
function react(e) {
  view.event(e); audio.sfx(e);
  if (e.k === 'dive') { $('lesson').innerHTML = ''; if (fresh.length) { for (const t of fresh) save.seen[t] = true; fresh = []; store(); } } if (e.k === 'rescue') e.list.slice(0, 4).forEach((f, i) => setTimeout(() => audio.sfx({ k: 'cry', t: f.t }), 350 + i * 170));
  if (e.k === 'claim') { hold = e.big ? .08 : .03; buzz(e.big ? 30 : 12); if (e.pts) pop('+' + e.pts + ' 🐚', e.cx, e.cy + 1.4); if (e.saved) pop('Gerade noch!', s.p.x, s.p.y - 1, 'big'); }
  if (e.k === 'rescue') { buzz([20, 40, 20]); const n = e.list.length; pop(s.status === 'won' ? 'Alle gerettet!' : n > 3 ? 'Meisterbogen!' : n > 1 ? n + ' gerettet!' : 'Gerettet!', e.list[0].x, e.list[0].y, 'big'); }
  if (e.k === 'streit') { hold = .12; buzz([50, 40, 50]); say(pic(e.why), 3000); } if (e.k === 'shield') pop('Schutzburg!', e.x, e.y, 'big'); if (e.k === 'catch' && e.pts) pop('+' + e.pts + ' 🐚', e.x, e.y, 'gold');
  if (e.k === 'hurt' && mode === 'endless') { run.hearts = s.hearts; save.run = s.hearts > 0 ? { ...run, n: idx } : null; store(); }
  if (e.k === 'hurt') { hold = .14; buzz([40, 30, 60]); $('veil').classList.remove('hit'); void $('veil').offsetWidth; $('veil').classList.add('hit'); } if (e.k === 'snap') say('✂️ Schnur zu Ende'); if (e.k === 'item') pop({ eis: 'Alles gefroren!', muschel: '+15 🐚', truhe: '+25 🐚', herz: 'Ein Herz!', schnur: 'Lange Schnur!' }[e.t], e.x, e.y, 'gold');
  if (e.k === 'fuse') once('fuse'); if (e.k === 'wind') once('shark'); if (e.k === 'crab') once('crab'); if (e.k === 'spit') once('vent'); if (e.k === 'won' || e.k === 'lost') { settle(); over = .001; $('say').className = ''; }
}
// Was als Naechstes winkt: ein neues Abzeichen oder das naechste Gebaeude
function goalLine(had) {
  const fresh = unclaimed().find(b => !had.has(b.id)), b = BUILD.filter(b => (save.build[b.id] || 0) < b.cost.length).sort((x, y) => x.cost[save.build[x.id] || 0] - y.cost[save.build[y.id] || 0])[0], c = b && b.cost[save.build[b.id] || 0];
  $('goal').innerHTML = !save.stars[0] ? '' : fresh ? `<em>${fresh.icon}</em><div>Neues Abzeichen: <b>${fresh.name}</b><small>Im Logbuch wartet +${fresh.pay} 🐚</small></div>` : !b ? '' : `<em>${b.icon}</em><div>${save.shell >= c ? `<b>${b.name}</b> kann gebaut werden` : `Noch <b>${num(c - save.shell)} 🐚</b> bis ${b.name}<i><u style="width:${save.shell / c * 100}%"></u></i>`}</div>`;
}
// Gesichert wird sofort beim letzten Bogen: Wer die App gleich wegwischt, verliert nichts
let result = null, dayOf = 0;
function settle() {
  const had = new Set(unclaimed().map(b => b.id)), won = s.status === 'won', L = LEVELS[idx], boss = !!s.goal, clean = s.hits === 0, smart = boss ? s.t <= PAR_BOSS : s.loops <= s.par; let st = 0, note = '', got = s.shell; const first = mode === 'level' && !save.stars[idx];
  if (!won) got = Math.round(got / 2); if (mode === 'level' && won) { st = 1 + smart + clean; const old = save.stars[idx] || 0; got += Math.max(0, st - old) * 10 + (boss && first ? 100 : 0); save.stars[idx] = Math.max(old, st); } save.fails = won ? 0 : 1; save.lost = won ? 0 : save.lost + 1;
  if (mode === 'endless') { const n = idx + won; note = n > save.endless ? 'Neuer Rekord!' : 'Rekord: ' + save.endless + ' Meere'; save.endless = Math.max(save.endless, n); if (won) run.hearts = Math.min(6, s.hearts + 1); save.run = won ? { ...run, n } : null; } if (mode === 'daily' && won) { const d = dayOf, b = save.daily?.d === d ? save.daily.n : 99; save.daily = { d, n: Math.min(b, s.loops) }; if (save.day !== d) { save.streak = save.day === before(d) ? save.streak + 1 : 1; save.top = Math.max(save.top, save.streak); save.day = d; got += Math.min(7, save.streak) * 10; } note = `Deine Bestzahl: ${save.daily.n} (möglich: ${s.par}) · ${save.streak} ${save.streak > 1 ? 'Tage' : 'Tag'} in Folge 🔥`; }
  save.shell += got; store(); const end = won && mode === 'level' && idx === LEVELS.length - 1, half = won && first && idx === 29, pals = first && won && !boss ? L.friends.filter(f => f[0] !== 'm') : [];
  result = { had, won, boss, clean, smart, st, note, got, first, end, half, pals };
}
function finish() {
  const { had, won, boss, clean, smart, st, note, got, first, end, half, pals } = result; $('end').dataset.won = won;
  $('head').textContent = end ? 'Alle Meere befreit!' : half ? 'Halbzeit!' : won ? (boss ? 'Sonnenperle gewonnen!' : 'Alle gerettet!') : !boss && s.friends.filter(f => f.t !== 'm').length === 1 ? 'So knapp!' : 'Nochmal?'; $('three').innerHTML = mode === 'level' && won ? [[1, boss ? '🐙' : s.folk.slice(0, 3).map(f => ICON[f.t]).join('')], [smart, boss ? `⏱️ ${PAR_BOSS}` : rp(s.par)], [clean, '❤️ ✓']].map(([ok, h], i) => `<div class="${ok ? '' : 'no'}"><i class="${ok ? 'on' : ''}" style="--d:${.25 + i * .22}s"></i><span>${h}</span></div>`).join('') : '';
  $('facts').innerHTML = `<li>+${num(got)} 🐚<small>Muscheln</small></li>` + (boss ? `<li>${Math.floor(s.t / 60)}:${String(Math.floor(s.t % 60)).padStart(2, '0')}<small>Zeit</small></li>` : (mode === 'level' ? '' : `<li>${s.loops} / ${s.par}<small>Schnüre</small></li>`)); $('moved').textContent = end ? 'Alle sind zu Hause. Endlos und Tagesmeer warten noch.' : half ? 'Am Horizont tauchen neue Inseln auf …' : pals.length ? pals.map(f => ICON[f[0]]).join(' ') + ' ziehen bei dir ein' : boss && first && won ? (pearls() > 5 ? 'Eine neue Sonnenperle für deine Insel' : 'Über deiner Insel wird es heller') : ''; $('note').textContent = note; goalLine(had); $('soft').hidden = won || save.cozy || save.lost < 2;
  const visit = won && mode === 'level' && (idx === 0 && first || boss && first || end), rich = cheapest(save) <= save.shell; $('next').hidden = !won || mode === 'daily' || visit; $('brag').hidden = !(won && mode === 'daily'); $('retry').className = won ? '' : 'big'; $('retry').textContent = mode === 'endless' && !won ? 'Neuer Lauf' : 'Nochmal'; $('retry').hidden = mode === 'endless' && won; $('homeb').className = visit || mode === 'daily' && won ? 'big' : rich ? 'new' : ''; $('homeb').textContent = 'Nach Hause'; $('nx').prepend($('next')); if (visit) $('nx').prepend($('homeb')); else if (!won) $('nx').prepend($('retry')); show('end'); for (let i = 0; i < st; i++) setTimeout(() => audio.sfx({ k: 'star', n: i }), 300 + i * 220);
}

/* ---------- Schleife ---------- */
let slow = 0, frames = 0, good = 0, need = 6; const auto = { q: coarse ? 1 : 2 };
function gfx() { const g = save.gfx; auto.q = g === 'auto' ? (coarse ? 1 : 2) : { hoch: 2, mittel: 1, schnell: 0 }[g]; view.dpr = 1; need = 6; good = 0; view.quality(auto.q); }
function adapt(ms) { if (save.gfx !== 'auto' || document.hidden) return; slow += ms; if (++frames < 50) return; const m = slow / frames; slow = frames = 0; const top = coarse ? 1 : 2; good = m < 18 && (view.dpr < 1 || auto.q < top) ? good + 1 : 0; if (good >= need) { if (view.dpr < 1) view.dpr = Math.min(1, view.dpr + .1); else view.quality(++auto.q); good = 0; need *= 2; } else if (m > 21 && view.dpr > .62) view.dpr = Math.max(.6, view.dpr - (m > 32 ? .2 : .1)); else if (m > 24 && auto.q > 0) { auto.q--; view.quality(auto.q); } }
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.25, (now - last) / 1000 || 0); last = now; let dt = Math.min(raw, .1); if (!s) return; if (raw < .2) adapt(raw * 1000); const pad = input.poll(); if (pad.start) escape(); else if (pad.a && screen !== 'play') enter();
  if (screen === 'pause') dt = 0; let sim = dt; if (hold > 0) { hold -= dt; sim = 0; }
  if ((screen === 'play' || screen === 'home') && s.status === 'play') { acc = Math.min(acc + sim, .1); while (acc >= STEP) { const a = act(input.read(s.p, STEP)); prev.clear(); prev.set(0, [s.p.x, s.p.y]); for (const e of s.foes) prev.set(e.id, [e.x, e.y]); step(s, a); acc -= STEP; for (const e of s.events) { react(e); if (e.k === 'hurt' || e.k === 'snap' || e.k === 'streit') input.stop(); } if (s.status !== 'play') break; if (hist.length && !s.p.out && s.loops > hist.at(-1).loops) hist.push(structuredClone(s)); } if (s.p.out) { const n = s.len / 2 | 0; if (n > tick) audio.sfx({ k: 'tick', n: n - 1 }); tick = n; } else tick = 0; }
  else if (over) { over += dt; if (s.status === 'won' && Math.random() < dt * 4.5) view.firework(); if (over > (s.status === 'won' ? 2.3 : 1.1) && screen === 'play') finish(); }
  audio.musicTick(s.fuse !== null ? 1 : s.p.out ? .35 : .12, s.freeze > 0 && !s.home); 
  if (screen === 'play') { idle += s.wait ? dt : 0; if (idle > 22 && mode === 'level' && save.shell >= price()) $('tip').classList.add('new'); } // Im ersten Meer gibt es keinen Tipp-Knopf: Wer nicht weiterkommt, bekommt die Hand noch einmal
  if (screen === 'play' && mode === 'level' && idx === 0) { stuck = ghost || s.p.out || input.grip || input.trail.length || s.status !== 'play' ? 0 : stuck + dt; if (stuck > 6) { stuck = 0; showHow(); } }
  const g = screen === 'play' ? ghostTrail(dt) : null, trail = g || (s.status === 'play' ? input.trail : []); think(trail, dt);
  if (!/^(map|book|shop|opts)$/.test(screen)) view.draw(dt, s.status === 'play' ? acc / STEP : 1, prev, trail, !!input.grip || !!ghost && ghost.t > 0, look && look.done ? look.bad ? 'nein' : look.ok.length ? 'gut' : '' : ''); emotes(dt); marker(); undoState(); if (!s.home) hud();
}
// Ring um den Otter: nur im allerersten Meer und nach einem Tipp daneben
function marker() { const [x, y] = view.screen(view.at[0], view.at[1], .3), e = $('grab'), t = `translate(${x}px,${y}px)`; e.style.transform = t; e.classList.toggle('show', !!ghost && ghost.t < 0 && screen === 'play'); }
// Finger kurz vor dem Ufer hochgenommen: den letzten Meter schwimmt der Otter selbst
function act(a) {
  if (!input.lifted) return a; const p = s.p; if (!p.out || s.len < 2) { input.settle(); return a; } const i = Math.floor(p.x / C), j = Math.floor(p.y / C); let b = null, bd = 1.3; for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (s.g[(j + y) * s.w + i + x] === LAND) { const X = (i + x + .5) * C - p.x, Y = (j + y + .5) * C - p.y, d = Math.hypot(X, Y); if (d < bd) { bd = d; b = [X, Y]; } }
  if (!b) { input.settle(); return a; } return { mx: b[0], my: b[1] };
}
function pause() { if (screen !== 'play' || s.status !== 'play') return; $('pt').textContent = mode === 'level' ? LEVELS[idx].name : 'Pause'; $('restart').textContent = mode === 'endless' ? 'Neuer Lauf' : 'Neu starten'; const l = s.goal ? [] : ORDER.filter(t => save.seen[t] && [...s.friends, ...s.folk].some(f => f.t === t)); $('rules').innerHTML = l.map(t => `<li>${pic(t)}${RULES[t][0]}</li>`).join(''); show('pause'); }

/* ---------- Bedienung ---------- */
const on = (id, f) => $(id).addEventListener('click', () => { audio.unlock(); audio.sfx({ k: 'click' }); f(); }), again = () => { if (mode === 'level') level(idx); else if (mode === 'daily') daily(); else { save.run = null; endless(); } }, back = () => { view.focus = false; if (screen === 'opts' && paused) return show('pause'); show('home'); homeUI(); };
on('go', onward); on('onward', onward); on('tomap', map); on('tobook', book); on('today2', daily); on('brag', () => share(`Uferlos Tagesmeer: ${s.loops <= s.par ? '🌟' : '✅'} ${s.loops} von ${s.par} Schnüren, ${'❤️'.repeat(s.hearts)} 🔥${save.streak}`)); on('tobuild', shop); on('toend', () => endless()); on('today', daily); on('todress', wardrobe); on('tip', hint); on('undo', undo); on('soft', () => { save.cozy = true; save.lost = 0; store(); setCozy(); again(); }); on('gear', () => show('opts')); on('sound', () => show('opts')); on('share', () => share('Uferlos: Mal mit dem Daumen Inseln ins Meer und rette deine Freunde!')); on('ok', () => after()); on('pausebtn', pause); on('resume', () => show('play')); on('restart', again); on('quit', () => goHome()); on('next', () => mode === 'endless' ? endless(idx + 1) : level(idx + 1)); on('retry', again); on('homeb', () => goHome()); for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => { audio.sfx({ k: 'click' }); back(); });
$('sea').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) { audio.unlock(); audio.sfx({ k: 'click' }); level(+b.dataset.l); } });
$('badges').addEventListener('click', e => { const id = e.target.closest('[data-g]')?.dataset.g, b = id && unclaimed().find(b => b.id === id); if (!b) return; save.badges.push(id); save.shell += b.pay; store(); audio.unlock(); audio.sfx({ k: 'gift' }); book(); });
$('shoplist').addEventListener('click', e => { const id = e.target.closest('[data-b]')?.dataset.b; if (!id) return; const b = BUILD.find(b => b.id === id), n = save.build[id] || 0; if (!(save.shell >= b.cost[n])) return; save.shell -= b.cost[n]; save.build[id] = n + 1; store(); audio.sfx({ k: 'pair' }); goHome(id); toast(b.name + (n ? ' ausgebaut: ' : ' gebaut: ') + b.text); const o = s.builds.find(o => o.neu); if (o) view.event({ k: 'rescue', list: [{ id: -1, x: o.x, y: o.y }] }); });
$('dress').addEventListener('click', e => { const k = e.target.closest('[data-w]')?.dataset.w; if (!k) return; const h = k[0] === 'h', i = +k.slice(1), c = h ? HATS[i][2] : ROPE_COST[i]; if (i && !save.own.includes(k)) { if (save.shell < c) return; save.shell -= c; save.own.push(k); audio.sfx({ k: 'pair' }); view.event({ k: 'rescue', list: [{ id: -1, x: s.p.x, y: s.p.y }] }); } else audio.sfx({ k: 'click' }); save[h ? 'hat' : 'rope'] = i; store(); dressUp(); $('purse').textContent = num(save.shell); wardrobe(); });
for (const k of ['music', 'fx']) { $(k).value = save[k] * 100; $(k).oninput = () => { save[k] = $(k).value / 100; audio.unlock(); audio.volumes(save.music, save.fx); store(); }; }
const pick = (k, f) => { const g = $(k), set = () => { for (const b of g.children) b.setAttribute('aria-pressed', String(String(save[k]) === b.dataset.v)); f?.(); }; g.onclick = e => { const v = e.target.dataset?.v; if (v === undefined) return; save[k] = v === 'true' ? true : v === 'false' ? false : isNaN(v) ? v : +v; store(); set(); }; set(); return set; };
pick('gfx', gfx); pick('buzz'); const setCozy = pick('cozy', () => { if (s && !s.home) s.cozy = save.cozy; });
const enter = () => { const b = { home: 'go', card: 'ok', pause: 'resume' }[screen]; if (b) $(b).click(); else if (screen === 'end') document.querySelector('#end .big:not([hidden])')?.click(); }, escape = () => { if (screen === 'play') pause(); else if (screen === 'pause') show('play'); else if (['map', 'opts', 'shop', 'dress', 'book'].includes(screen)) back(); };
addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape' || e.code === 'KeyP') escape(); if ((e.code === 'Enter' || e.code === 'Space') && !/BUTTON|INPUT/.test(document.activeElement?.tagName)) enter(); if (e.code === 'KeyR' && screen === 'play' && mode !== 'endless') again(); if (e.code === 'Backspace' || e.code === 'KeyZ') undo(); });      // im Endlosmodus wirft keine Taste den Lauf weg
// Ein zweites offenes Fenster hat gespeichert: dessen Stand uebernehmen, statt ihn spaeter zu ueberschreiben
addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; try { Object.assign(save, JSON.parse(e.newValue)); } catch { return; } if (screen === 'home') homeUI(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.sleep(true); } else audio.sleep(false); }); addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
audio.volumes(save.music, save.fx); goHome(); document.body.classList.add('ready'); requestAnimationFrame(frame);
// Fuer Pruefungen
window.__u = { input, get s() { return s; }, view, level, goHome, save, preview: () => look, get ghost() { return ghost; }, get screen() { return screen; } };
