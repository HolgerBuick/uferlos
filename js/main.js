import { create, step, solve, flip, turnable, trace, STEP, PERKS, DIFF } from './sim.js';
import { LEVELS } from './levels.js';
import { DISTRICTS } from './districts.js';
import { createCity, stepCity, snapshot, hintRoof, addPlayer, removePlayer } from './city.js';
import { connect, pack, unpack, guestStep, where, PROTO } from './net.js';
import { endless, offer } from './gen.js';
import { WORLDS } from './worlds.js';
import { SKINS } from './skins.js';
import { createView } from './render.js';
import { createInput } from './input.js';
import * as snd from './audio.js';
import { setupApp, share, toast } from './app.js';

const $ = id => document.getElementById(id), body = document.body;
const KEY = 'lichtbruch', save = { done: {}, daily: {}, endless: 0, score: 0, sound: true, diff: 1, klang: .45, fx: .8, gfx: 0, shake: true, lefty: false, skin: 'funke', city: {}, stick: 0, size: 46, sens: .5, btn: 1 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
// Spielstaende der ersten Fassung hingen an der Levelnummer, jetzt am Namen
if (Array.isArray(save.stars)) { ['Erstes Licht', 'Aufgewacht', 'Umwege', 'Sabotage', 'Geteilt', 'Hörner', 'Zwei Sonnen', 'Unter Beschuss', 'Weißglut', 'Koloss', 'Spiegelkabinett', 'Lichtbruch'].forEach((n, i) => { if (save.stars[i]) save.done[n] = Math.max(save.done[n] || 0, save.stars[i]); }); delete save.stars; }
if (save.music === 0) save.klang = 0; delete save.music;                 // neue Musik, neue Grundlautstaerke; wer sie aus hatte, behaelt Ruhe
const starsOf = i => save.done[LEVELS[i]?.name] || 0;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

let touch = matchMedia('(pointer: coarse)').matches; const setTouch = v => { touch = v; body.classList.toggle('touch', v); }; setTouch(touch);
addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') setTouch(true); snd.unlock(); }, true); addEventListener('keydown', () => { setTouch(false); snd.unlock(); }, true);

let view; try { view = createView($('view')); } catch (e) { console.error(e); $('title').querySelector('p').textContent = 'Dieses Gerät oder dieser Browser kann keine 3D-Grafik (WebGL) anzeigen. Bitte einen aktuellen Browser benutzen.'; $('title').querySelector('nav').hidden = true; throw e; }
const input = createInput($('view'), $('pad'));

const TIPS = {
  spiegel: () => touch ? 'Lauf zum Spiegel und tipp auf „Drehen“, bis das Licht den Kristall trifft. Dann kurz halten.' : 'Lauf mit WASD zum Spiegel und dreh ihn mit E, bis das Licht den Kristall trifft. Dann kurz halten.',
  strahl: () => 'Drohnen scheuen das Licht. Dreh einen beleuchteten Spiegel: Der Strahl schwingt herum und trifft alles daneben. Oder stoß sie mit ' + (touch ? '„Sprint“' : 'der Leertaste') + ' ins Licht.',
  fokus: () => (touch ? '„Fokus“' : 'Q') + ' halten verlangsamt die Zeit und zeigt, wohin das Licht nach der Drehung ginge.',
  saboteur: () => 'Die grünen Saboteure verdrehen deine Spiegel. Ein Sprint durch sie hindurch genügt.',
  teiler: () => 'Der Glasspiegel teilt das Licht: Ein Teil geht geradeaus, einer wird umgelenkt.',
  rammer: () => 'Stürmer zittern kurz, dann rasen sie geradeaus. Spring zur Seite.',
  blau: () => 'Zwei Farben: Die Raute braucht blaues, die Kugel goldenes Licht.',
  shooter: () => 'Schützen halten Abstand. Bring den Strahl zu ihnen oder nimm Deckung.',
  weiss: () => 'Der Stern braucht goldenes und blaues Licht zugleich.',
  twin: () => 'Spalter zerfallen beim Verbrennen in zwei flinke Splitter. Bleib danach in Bewegung.',
  geysir: () => 'Im Glutwerk brechen Geysire aus. Sie treffen auch Gegner: Lock sie in die roten Kreise.',
  stern: () => 'Sternschnuppen fegen über ganze Reihen. Raus aus dem roten Streifen, oder hindurchsprinten.',
  portal: () => 'Licht, das in ein Portal fällt, kommt aus dem anderen heraus, in derselben Richtung.',
  boss: () => 'Lade die Kristalle voll, dann trifft das Licht den Boss. Danach verdreht er alle Spiegel. Raus aus den roten Kreisen!',
  start: () => (touch ? 'Wisch mit dem Daumen zum Laufen.' : 'Lauf mit WASD oder den Pfeiltasten.') + ' Der goldene Pfeil zeigt dir den Weg.',
  kampf: () => 'Deine Laterne schießt von selbst. Bleib in Bewegung und lauf durchs Licht, um sie zu laden.',
  schuetze: () => 'Schützen zielen mit einer roten Linie. Geh zur Seite, sobald sie erscheint.',
  turm: () => 'Der Turm! Bring alle Kristalle zum Leuchten und halte das Licht, bis der Balken voll ist.',
  brute: () => 'Kolosse schlucken das Licht. Solange einer im Strahl steht, wird es dahinter dunkel. Er verbrennt langsam.',
};
$('foelist').innerHTML = [['Drohne', 'jagt dich, verbrennt sofort'], ['Saboteur', 'verdreht Spiegel, stirbt auch durch Sprint'], ['Stürmer', 'nimmt Anlauf und rammt'], ['Schütze', 'schießt aus der Distanz'], ['Spalter', 'zerfällt in zwei schnelle Splitter'], ['Koloss', 'langsam, zäh, blockiert den Strahl']].map(([a, b]) => `<li><b>${a}:</b> ${b}</li>`).join('');

/* ---------- Ablauf ---------- */
let s, screen = 'title', run = null, acc = 0, freeze = 0, demoT = 0, endT = 0, hintUsed = false;
function show(name) { screen = body.dataset.screen = name; input.active = name === 'play'; if (name !== 'play') $('veil').className = ''; app.safe(['title', 'cityp', 'levels', 'howto', 'skins', 'settings'].includes(name)); }
const app = setupApp();
const cityStars = n => save.city[n]?.stars || 0, openQuarter = n => !n || cityStars(n - 1) > 0;
function demo() { const n = [3, 2, 1, 0].find(openQuarter), v = save.city[n]; s = createCity(DISTRICTS[n], { saved: v?.stars ? { done: DISTRICTS[n].roofs.map((_, i) => i), flies: [] } : v?.at || null }); s.status = 'demo'; snd.world(WORLDS[n].root); run = null; body.classList.remove('city'); }
function levelOf(r) { return r.mode === 'city' ? { name: DISTRICTS[r.n].name, turns: 0, hold: 0 } : r.mode === 'level' ? LEVELS[r.n] : endless(r.n, r.seed); }
// Stadt: kein Startbildschirm, man laeuft einfach los
function startCity(n, anew = false, from = null) {
  if (net && !net.host && !from) return;
  const v = from ? {} : save.city[n] ||= {}; if (anew) delete v.at; run = { mode: 'city', n, players: 1, level: levelOf({ mode: 'city', n }) }; hintUsed = warned = false; s = createCity(DISTRICTS[n], { diff: from ? from.diff : save.diff, seed: (Math.random() * 2 ** 31) | 0, saved: from ? from.at : v.at || null }); s.players[0].skin = skinIndex(); if (from) s.players[0].id = net.id; if (net?.host) { for (const [id, g] of net.guests) { addPlayer(s, id, g.skin); welcome(id); } }
  if (!from) $('energy').lastElementChild.textContent = 'Laterne'; document.querySelector('.act.f span').textContent = 'Überblick'; save.quarter = n; store(); snd.world(WORLDS[n].root); $('bossbar').hidden = true; $('hud').classList.remove('boss'); body.classList.add('city'); acc = endT = freeze = 0; hudKey = ''; show('play'); call(DISTRICTS[n].name); if (!v.at && !n && !from) setTimeout(() => toast(TIPS.start(), 6000), 1200);
}
function finishCity() {
  if (net?.host) sendState(); const n = run.n, v = save.city[n] ||= {}, f = s.flies.filter(q => q.got).length, all = f === s.flies.length, safe = s.falls <= 1 && !hintUsed && !s.hinted, stars = 1 + all + safe, before = total(); v.stars = Math.max(v.stars || 0, stars); v.best = Math.max(v.best || 0, s.score); if (!guest()) delete v.at; store(); unlocked(before);
  $('oname').textContent = n === 3 ? 'Die Stadt leuchtet!' : DISTRICTS[n].name + ' leuchtet'; $('stars').innerHTML = [1, all, safe].map(q => `<i class="star big ${q ? 'on' : ''}"></i>`).join(''); $('ostat').textContent = `${Math.floor(s.t / 60)} min ${Math.round(s.t % 60)} s, ${s.score} Punkte. Glühwürmchen ${f} von ${s.flies.length}, Stürze ${s.falls}. Sterne gibt es fürs Viertel, für alle Glühwürmchen und für höchstens einen Sturz ohne Tipp.`;
  $('next').hidden = false; $('next').textContent = n < 3 ? 'Weiter: ' + DISTRICTS[n + 1].name : 'Stadtviertel'; $('again').hidden = false; if (guest()) { $('next').hidden = $('again').hidden = true; $('ostat').textContent += ' Der Gastgeber wählt, wie es weitergeht.'; } $('again').classList.remove('main'); $('share2').hidden = !app.canShare; $('share2').onclick = () => share(`Ich habe in Lichtbruch das Viertel ${DISTRICTS[n].name} wieder hell gemacht. Schaffst du die ganze Stadt?`); show('over'); $('next').focus({ preventScroll: true });
}
const unlocked = before => { const got = SKINS.find(k => k.stars > before && k.stars <= total()); if (got) setTimeout(() => toast(`Neue Figur frei: ${got.name}! Du findest sie im Menü unter „Figuren“.`, 5000), 600); };
function start(r) {
  if (r.mode === 'city') return startCity(r.n); body.classList.remove('city'); $('energy').lastElementChild.textContent = document.querySelector('.act.f span').textContent = 'Fokus';
  run = r; const l = r.level = levelOf(r); hintUsed = warned = false;
  s = create(l, { players: r.players, seed: r.mode === 'daily' ? r.seed * 101 + r.n : (Math.random() * 2 ** 31) | 0, hp: r.hp, score: r.score || 0, perks: r.perks, diff: r.mode === 'daily' ? 1 : save.diff });
  snd.world(WORLDS[s.world].root); $('bossbar').hidden = !s.boss; $('hud').classList.toggle('boss', !!s.boss);
  acc = endT = 0; freeze = 0; hudKey = ''; $('rname').textContent = r.mode === 'level' ? r.n + 1 + '. ' + l.name : l.boss ? 'Raum ' + (r.n + 1) + ': ' + l.name : l.name; $('rtip').textContent = l.boss ? TIPS.boss() : TIPS[l.tip] ? TIPS[l.tip]() : 'Schau dir den Raum in Ruhe an. Die Zeit läuft erst, wenn du startest.'; show('ready');
}
const go = () => { if (screen === 'ready') { show('play'); call(s.boss ? s.boss.name : 'Los'); } };
function pause() { if (screen === 'play') show('paused'); }
function par(l) { return Math.round((l.hold + 14 + l.turns * 7) * (l.boss ? l.boss.hp * .8 : 1)); }
function finish() {
  if (run.mode === 'city') return finishCity();
  const won = s.status === 'won', r = run, end = r.mode !== 'level', time = Math.round(s.t); let stars = 0, text;
  if (won && end) { choose({ ...r, n: r.n + 1, score: s.score + 100 * (r.n + 1), hp: Math.max(...s.players.map(p => p.hp)) + 1 }); return; }
  if (end) { if (r.mode === 'daily') { const d = save.daily, first = d.date !== r.date; if (first || s.score > d.score) save.daily = { date: r.date, score: s.score, room: r.n + 1 }; }
    const best = s.score > save.score; save.score = Math.max(save.score, s.score); save.endless = Math.max(save.endless, r.n + 1); text = r.mode === 'daily' ? `Tagesraum vom ${r.date}: Raum ${r.n + 1}, ${s.score} Punkte. Dein Bestwert heute: ${save.daily.score}. Du darfst es heute beliebig oft versuchen.` : `Raum ${r.n + 1}, ${s.score} Punkte. ${best ? 'Neuer Rekord!' : 'Rekord: ' + save.score + ' Punkte.'}`; }
  else if (won) { stars = 1 + (time <= par(r.level)) + (s.hits <= 1 && !hintUsed); const before = total(); save.done[r.level.name] = Math.max(starsOf(r.n), stars); unlocked(before); text = `Zeit ${time} s (Ziel ${par(r.level)} s), Treffer ${s.hits} (Ziel höchstens 1${hintUsed ? ', ohne Tipp' : ''}), ${s.kills} Abschüsse.`; }
  else text = ['Dreh einen beleuchteten Spiegel, wenn Gegner daneben sind: Der Strahl trifft sie im Schwung.', 'Stoß Gegner mit dem Sprint ins Licht. Das gibt volle Punkte.', 'Bleib in Bewegung. Wer steht, wird beschossen.', 'Sprinte durch einen Strahl, wenn deine Laterne leuchtet: Das löst eine Lichtwelle aus.'][Math.random() * 4 | 0];
  store(); $('oname').textContent = won ? (r.n === LEVELS.length - 1 ? 'Alles leuchtet!' : r.level.boss ? 'Boss besiegt' : 'Geschafft') : end ? 'Licht aus' : 'Erloschen';
  $('stars').innerHTML = won ? [1, 2, 3].map(i => `<i class="star big ${i <= stars ? 'on' : ''}"></i>`).join('') : ''; $('ostat').textContent = text;
  const more = won && r.n + 1 < LEVELS.length; $('next').hidden = !won; $('next').textContent = more ? 'Nächstes Level' : 'Endlosmodus'; $('again').hidden = false; $('again').classList.toggle('main', !won); $('share2').hidden = !app.canShare || !(won || end);
  $('share2').onclick = () => share(r.mode === 'daily' ? `Lichtbruch, Tagesraum vom ${r.date}: Raum ${r.n + 1}, ${s.score} Punkte. Heute haben alle dieselben Räume. Schlägst du mich?` : end ? `Ich bin in Lichtbruch bis Raum ${r.n + 1} gekommen: ${s.score} Punkte. Schaffst du mehr?` : `Lichtbruch, Level ${r.n + 1} in ${time} Sekunden geschafft. Bist du schneller?`); show('over'); ($(won ? 'next' : 'again')).focus({ preventScroll: true });
}
const fresh = (mode, n, players = 1) => start({ mode, n, players, seed: 1 + (Math.random() * 1e6 | 0) });
const today = () => { const d = new Date(); return { date: `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`, seed: d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate() }; };
const daily = () => start({ mode: 'daily', n: 0, players: 1, ...today() });
const ICON = { speed: 'M4 7h9M2 12h12M5 17h8M14 5l7 7-7 7', dash: 'M4 6l6 6-6 6M12 6l6 6-6 6', nova: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', reach: 'M3 12h14M13 7l5 5-5 5M21 5v14', heart: 'M12 20C4 14 3 10 4 7.5C5.5 4 10 4 12 8C14 4 18.5 4 20 7.5C21 10 20 14 12 20z', focus: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9', hold: 'M12 2l7 9-7 11-7-11zM5 11h14', shield: 'M12 3l8 3v6c0 5-4 8-8 9c-4-1-8-4-8-9V6z', orb: 'M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4M20 12a8 8 0 1 1-3-6.2M18 4a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3', chain: 'M13 2L5 13h6l-1 9 9-12h-6z' };
function choose(r) {
  const l = offer(r.n, r.seed, r.perks || {}, PERKS); if (!l.length) return start(r); run = r; run.level = r.level;
  $('pinfo').textContent = `Raum ${r.n} geschafft, ${r.score} Punkte. Als Nächstes: Raum ${r.n + 1}${r.n % 5 === 4 ? ', ein Boss' : ''}.`;
  $('cards').innerHTML = l.map(k => { const n = r.perks?.[k] || 0; return `<button data-k="${k}"><svg viewBox="0 0 24 24"><path d="${ICON[k]}"/></svg><b>${PERKS[k].name}</b><span>${PERKS[k].text}</span><small>${n ? 'Stufe ' + (n + 1) : 'Neu'}</small></button>`; }).join('');
  $('cards').querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.k, perks = { ...r.perks, [k]: (r.perks?.[k] || 0) + 1 }; start({ ...r, perks, hp: r.hp + (k === 'heart' ? 2 : 0) }); }); show('perk');
}
const menu = () => { demo(); show('title'); };

/* ---------- Anzeige ---------- */
let hudKey = '', warned = false;
const call = t => { const c = $('call'); c.textContent = t; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); };
function pop(x, y, t) { const [a, b] = view.screen(x, y), e = document.createElement('span'); e.textContent = t; e.style.left = a + 'px'; e.style.top = b + 'px'; $('pops').append(e); setTimeout(() => e.remove(), 800); }
let cityKey = '';
function hudCity() {
  const p = s.players[s.me], q = s.roofs[p.here], done = s.roofs.filter(r => r.done && r.type !== 'garden').length, all = s.roofs.filter(r => r.type !== 'garden').length, live = !q.done && (q.type === 'puzzle' || q.type === 'tower'), cr = []; if (live) for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) { const i = y * s.map.w + x, c = s.map.cells[i]; if (c.t === 'r') cr.push(`<i class="g${c.c}${s.light.hits[i] === c.c ? ' on' : ''}"></i>`); }
  const sub = q.type === 'fight' && !q.done && q.wave >= 0 ? `Welle ${q.wave + 1} von ${q.waves.length}` : `${done} von ${all} Dächern hell · Glühwürmchen ${s.flies.filter(f => f.got).length}/${s.flies.length}`, k = [p.here, sub, cr.join(''), p.hp, p.maxHp, s.score, s.combo].join('|');
  if (k !== cityKey || hudKey !== 'city') { cityKey = k; hudKey = 'city'; $('place').firstElementChild.textContent = q.name; $('place').lastElementChild.textContent = sub; $('gems').innerHTML = cr.join(''); $('goal').classList.toggle('on', live); $('life').innerHTML = '<div style="--c:#ff6a4d">' + Array.from({ length: p.maxHp }, (_, n) => `<i class="${n < p.hp ? 'on' : ''}"></i>`).join('') + '</div>'; $('score').textContent = s.score; $('combo').textContent = s.combo > 2 ? Math.min(5, 1 + (s.combo - 1 >> 1)) + '-fach' : ''; }
  $('bar').firstElementChild.style.transform = `scaleX(${Math.min(1, s.charge / s.hold)})`; const e = $('energy'); e.firstElementChild.style.transform = `scaleX(${s.energy})`; e.classList.toggle('low', s.energy < .2); e.hidden = !s.enemies.length && !s.spawns.length && s.energy > .98; body.classList.toggle('near', p.near >= 0); const v = $('veil'); if (!v.classList.contains('hit')) v.className = p.hp === 1 ? 'low' : '';
}
function hud() {
  if (s.mode === 'city') return hudCity(); $('energy').hidden = false; $('goal').classList.remove('on');
  const cr = []; s.map.cells.forEach((c, i) => c.t === 'r' && cr.push(`<i class="g${c.c}${s.light.hits[i] === c.c ? ' on' : ''}"></i>`));
  const k = cr.join('') + s.players.map(p => p.hp) + s.players.map(p => p.shield) + s.score + '|' + s.combo;
  if (k !== hudKey) { hudKey = k; $('gems').innerHTML = cr.join(''); $('life').innerHTML = s.players.map((p, i) => `<div style="--c:${i ? '#5fe0b0' : '#ff6a4d'}">` + Array.from({ length: p.maxHp }, (_, n) => `<i class="${n < p.hp ? 'on' : ''}"></i>`).join('') + '</div>').join(''); $('score').textContent = s.score; const m = Math.min(8, 1 + (s.combo - 1 >> 1)); $('combo').textContent = s.combo > 2 ? m + '-fach' : ''; }
  $('bar').firstElementChild.style.transform = `scaleX(${Math.min(1, s.charge / s.hold)})`; $('energy').firstElementChild.style.transform = `scaleX(${s.energy})`;
  if (s.boss) { const b = $('bossbar'), k = s.boss.name + s.boss.hp; if (b.dataset.k !== k) { b.dataset.k = k; b.firstElementChild.textContent = s.boss.name; b.lastElementChild.innerHTML = Array.from({ length: s.boss.max }, (_, i) => `<i class="${i < s.boss.hp ? 'on' : ''}"></i>`).join(''); } }
  body.classList.toggle('near', s.players[0].near >= 0); const v = $('veil'); if (!v.classList.contains('hit')) v.className = s.focus ? 'focus' : s.players.some(p => p.hp === 1) ? 'low' : '';
}
const saveCity = () => { if (run?.mode === 'city' && s.status === 'play' && !guest()) { save.city[run.n].at = snapshot(s); store(); } };
function cityEvent(e) {
  const q = s.roofs[e.r]; if (e.k === 'enter' && q.tip && TIPS[q.tip] && !q.done && !(save.tips ||= {})[q.tip]) { save.tips[q.tip] = 1; store(); toast(TIPS[q.tip](), 7000); }
  if (e.k === 'lock') call(q.name); if (e.k === 'wave') call(`Welle ${e.n} von ${e.of}`); if (e.k === 'roof') { call(q.type === 'garden' ? q.name : 'Hell!'); buzz([30, 40, 80]); saveCity(); } if (e.k === 'fly') { pop(e.x, e.y, 'Glühwürmchen'); saveCity(); } if (e.k === 'fill') buzz(15); if (e.k === 'down') { if (e.all) { call('Kurz verschnaufen'); saveCity(); } else if (e.p === s.players[s.me]?.id) call('Warte auf Hilfe'); else call('Hilf auf!'); } if (e.k === 'revive' && e.all) toast('Du stehst wieder am letzten hellen Dach. Gelöste Dächer bleiben hell.', 3500);
}
const buzz = n => { try { touch && navigator.vibrate?.(n); } catch {} };
function events() {
  for (const e of s.events) {
    view.event(e); const other = run.mode === 'city' && net && e.p !== undefined && e.p !== s.players[s.me]?.id; if (!other || e.k !== 'fill' && e.k !== 'dash') snd.sfx(e);
    if (run.mode === 'city') cityEvent(e); if (other) continue;
    if (e.k === 'kill') { if (e.pts) pop(e.x, e.y, '+' + e.pts); freeze = Math.max(freeze, e.t === 'brute' ? .09 : .035); }
    if (e.k === 'hurt') { freeze = .1; buzz(60); const v = $('veil'); v.className = 'hit'; setTimeout(() => v.classList.remove('hit'), 140); }
    if (e.k === 'turn' && e.by >= 0) buzz(12); if (e.k === 'nova') { freeze = .05; buzz(30); }
    if (e.k === 'lance') { freeze = .16; call(e.left === 1 ? 'Noch ein Treffer' : 'Treffer'); buzz([30, 30, 90]); } if (e.k === 'boom') buzz(25);
    if (e.k === 'hunt') { buzz(20); if (!warned) { warned = true; call('Nicht stehen bleiben'); } } if (e.k === 'sweep') buzz(18);
    if (e.k === 'charge') call('Halte das Licht'); if (e.k === 'won') { freeze = .12; call(s.boss ? 'Boss besiegt' : 'Geschafft'); buzz([40, 40, 120]); }
  }
}

/* ---------- Bildschleife ---------- */
let last = performance.now(), quality = 1, slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (input.takeStart()) screen === 'play' ? pause() : screen === 'paused' ? show('play') : go();
  if (net && run && screen !== 'play' && s.status === 'play') { netAcc += dt; while (netAcc >= STEP) { netAcc -= STEP; netStep({}); events(); if (s.status !== 'play') { show('play'); break; } } } else netAcc = 0;
  if (net && run && screen === 'paused') hud(); tags();
  if (screen === 'play') {
    if (net) freeze = 0; if (freeze > 0) freeze -= dt; else acc += dt;
    while (acc >= STEP) { acc -= STEP; if (s.status !== 'play') { acc = 0; break; } if (net) netStep(input.read(1)[0]); else (s.mode === 'city' ? stepCity : step)(s, input.read(s.mode === 'city' ? 1 : s.players.length), STEP); events(); }
    if (s.status !== 'play' && (endT += dt) > (run.mode === 'city' ? 4.5 : s.status === 'won' && run.mode === 'level' ? 2.6 : 1.5)) finish(); hud();
    let danger = (s.mode === 'city' ? 0 : .15) + s.enemies.length * (s.mode === 'city' ? .16 : .09) + (s.charge > 0 ? .45 : 0) + (s.boss ? .35 : 0); snd.musicTick(s.status === 'play' ? Math.min(1, danger) : 0, s.focus);
    // Zu langsam? Dann Aufloesung schrittweise senken
    slow = dt > .024 ? slow + 1 : Math.max(0, slow - .5); if (save.gfx === 0 && slow > 30 && (quality > .5 || view.hasBloom)) { slow = 0; if (quality > .7) quality -= .15; else if (view.hasBloom) view.bloom(false); else quality -= .1; view.resize(quality); }
  } else { snd.musicTick(0, screen === 'paused'); if (!run && s.mode !== 'city' && screen !== 'skins' && (demoT += dt) > 1.6) { demoT = 0; const c = s.map.cells.map((q, i) => turnable(q) ? i : -1).filter(i => i >= 0), i = c[Math.random() * c.length | 0]; s.events = []; flip(s, i, 0); s.light = trace(s.map); for (const e of s.events) view.event(e); } if (screen === 'ready') hud(); }
  if (!document.hidden) view.draw(s, screen === 'paused' && !net ? 0 : dt, run ? screen === 'ready' ? 'overview' : 'play' : screen === 'skins' ? 'skin' : 'title');
}

/* ---------- Knoepfe ---------- */
const on = (id, f) => $(id).addEventListener('click', f);
/* ---------- Zusammen online ---------- */
let net = null, netAcc = 0, tick = 0, bag = [], stale = 0; const guest = () => !!net && !net.host;
const welcome = id => net.send(id + JSON.stringify({ k: 'start', v: PROTO, n: run.n, diff: save.diff, at: snapshot(s) })), sendState = () => { net.send('0' + pack(s, bag)); bag = []; };
function netStep(a) {
  tick++; if (net.host) { stepCity(s, s.players.map(p => p.id ? net.guests.get(p.id)?.in || {} : a), STEP); for (const g of net.guests.values()) g.in.turn = -1; bag.push(...s.events); if (tick % 3 === 0) sendState(); return; }
  guestStep(s, a, STEP, m => net.send(JSON.stringify(m))); if (bag.length) { s.events.push(...bag); bag = []; } if (tick % 3 === 0 && s.players[s.me]) net.send(where(s.players[s.me])); if ((stale += STEP) > 2.5) { stale = 0; toast('Warte auf den Gastgeber …', 2200); }
}
function leave() { const n = net; net = null; bag = []; n?.close(); $('tags').innerHTML = ''; $('roombox').hidden = true; $('retry').hidden = false; }
function online(code) {
  leave(); $('netmsg').textContent = 'Verbinde …'; const lost = t => { const was = run && net; leave(); if (was) { menu(); toast(t, 5000); } else $('netmsg').textContent = t; };
  net = connect(code, {
    open(c) { $('netmsg').textContent = ''; $('roomcode').textContent = c; $('roombox').hidden = false; $('retry').hidden = guest(); if (net.host) { net.guests = new Map(); startCity(nextQuarter()); setTimeout(() => toast(`Raum ${c} ist offen. Einladen kannst du über die Pause-Taste.`, 7000), 1500); } else { net.send(JSON.stringify({ hi: PROTO, skin: skinIndex() })); $('netmsg').textContent = 'Verbunden, gleich geht es los …'; } },
    join() {}, left(id) { if (!net.guests.delete(id)) return; removePlayer(s, id); toast('Ein Mitspieler ist gegangen.'); },
    msg(t, id) {
      let m; try { m = JSON.parse(t); } catch { return; }
      if (net.host) { let g = net.guests.get(id); if (m.hi) { if (m.hi !== PROTO) return net.send(id + '{"k":"alt"}'); if (g) return; const skin = SKINS[m.skin] ? m.skin : 0; net.guests.set(id, { skin, in: { far: true, turn: -1 } }); if (s.status === 'play') addPlayer(s, id, skin); welcome(id); toast('Ein Mitspieler ist da: ' + SKINS[skin].name); return; } if (!g) return; if (Number.isInteger(m.turn)) g.in.turn = m.turn; else g.in.net = m; return; }
      if (m.k === 'alt') { lost('Ihr habt verschiedene Fassungen. Ladet beide das Spiel neu.'); return; }
      if (m.k === 'start') { if (m.v !== PROTO || !DISTRICTS[m.n]) return lost('Ihr habt verschiedene Fassungen. Ladet beide das Spiel neu.'); bag = []; stale = 0; startCity(m.n, false, m); return; }
      if (run?.mode === 'city' && s.mode === 'city' && s.status === 'play' && m.p) { stale = 0; bag.push(...unpack(s, m, net.id)); if (s.status !== 'play') { s.events = bag; bag = []; events(); if (screen !== 'play') show('play'); } }
    },
    fail: lost, end: lost,
  });
}
const link = () => location.origin + location.pathname + '?raum=' + net.code;
on('toOnline', () => { $('netmsg').textContent = ''; show('online'); }); on('openRoom', () => online('')); $('joinForm').addEventListener('submit', e => { e.preventDefault(); const c = $('code').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) { $('code').blur(); online(c); } else $('netmsg').textContent = 'Der Code hat vier Buchstaben.'; });
on('invite', () => share(`Spiel mit mir Lichtbruch! Raum ${net.code}`, link()));
// Namensschilder der Mitspieler, am Bildrand festgehalten
function tags() {
  const box = $('tags'), l = net && run?.mode === 'city' && s.mode === 'city' ? s.players.filter((_, i) => i !== s.me) : []; while (box.children.length > l.length) box.lastChild.remove(); while (box.children.length < l.length) box.append(document.createElement('span'));
  l.forEach((p, i) => { const e = box.children[i], t = p.down ? 'Hilf auf!' : SKINS[p.skin].name; if (e.textContent !== t) { e.textContent = t; e.className = p.down ? 'down' : ''; e.style.setProperty('--c', css(SKINS[p.skin].scarf)); } const [x, y] = view.screen(p.x, p.y, 1.75); e.style.transform = `translate(${Math.max(46, Math.min(innerWidth - 46, x))}px,${Math.max(120, Math.min(innerHeight - 30, y))}px) translate(-50%,-100%)`; });
}

const nextQuarter = () => { if (save.city[save.quarter]?.at) return save.quarter; const n = DISTRICTS.findIndex((_, i) => !cityStars(i)); return n < 0 ? 0 : n; };
on('play', () => startCity(nextQuarter()));
on('toCity', () => { $('quarters').innerHTML = DISTRICTS.map((d, i) => { const v = save.city[i] || {}, all = d.roofs.filter(r => r.type !== 'garden').length; return `<button data-n="${i}" ${openQuarter(i) ? '' : 'disabled'}><b>${d.name}</b><span>${!openQuarter(i) ? 'Mach zuerst ' + DISTRICTS[i - 1].name + ' hell' : v.at ? `Weiterspielen, ${v.at.done.filter(r => d.roofs[r].type !== 'garden').length} von ${all} Dächern hell` : v.stars ? 'Hell. Bestwert ' + v.best + ' Punkte' : all + ' Dächer'}</span><i class="set">${[1, 2, 3].map(k => `<i class="star ${k <= cityStars(i) ? 'on' : ''}"></i>`).join('')}</i></button>`; }).join(''); show('cityp'); });
$('quarters').addEventListener('click', e => { const b = e.target.closest('button'); if (b) startCity(+b.dataset.n); });
on('toLevels', () => { $('grid').innerHTML = LEVELS.map((l, i) => `${i % 6 ? '' : `<h3>${WORLDS[l.world].name}</h3>`}<button data-n="${i}" class="${l.boss ? 'boss' : ''}" ${i && !starsOf(i - 1) && !starsOf(i) ? 'disabled' : ''}>${i + 1}. ${l.name}<i>${[1, 2, 3].map(k => `<i class="star ${k <= starsOf(i) ? 'on' : ''}"></i>`).join('')}</i></button>`).join(''); show('levels'); });
$('grid').addEventListener('click', e => { const b = e.target.closest('button'); if (b) fresh('level', +b.dataset.n); });
on('endless', () => fresh('endless', 0)); on('daily', daily); on('coop', () => { fresh('endless', 0, 2); $('rtip').textContent = 'Spieler 1: WASD, E, Leertaste, Q. Spieler 2: Pfeile, Enter, rechte Umschalttaste, Minus oder Gamepad. Wer fällt, steht wieder auf, wenn der andere daneben bleibt.'; });
on('help', () => show('howto')); document.querySelectorAll('.back').forEach(b => b.onclick = () => { if (screen === 'skins') demo(); show('title'); });
on('go', go); on('pause', pause); on('resume', () => show('play')); on('retry', () => run.mode === 'city' ? startCity(run.n, true) : start(run.mode === 'level' ? run : { ...run, n: 0, score: 0, hp: undefined, perks: undefined })); on('quit', () => { saveCity(); leave(); menu(); }); on('quit2', () => { leave(); menu(); });
on('again', () => run.mode === 'city' ? startCity(run.n, true) : run.mode === 'daily' ? daily() : run.mode === 'endless' ? fresh('endless', 0, run.players) : start(run)); on('next', () => run.mode === 'city' ? run.n < 3 ? startCity(run.n + 1) : (leave(), menu(), $('toCity').click()) : run.n + 1 < LEVELS.length ? start({ ...run, n: run.n + 1 }) : fresh('endless', 0));
on('hint', () => { if (run.mode === 'city') { const h = s.players[s.me].here, q = s.roofs[h], l = !q.done && (q.type === 'puzzle' || q.type === 'tower') ? hintRoof(s, h) : []; show('play'); if (l.length) { s.hinted = hintUsed = true; view.hint(l[0]); } else toast(q.done || q.type === 'fight' ? 'Tipps gibt es auf Rätseldächern. Folg sonst dem goldenen Pfeil.' : 'Die Spiegel stehen richtig.'); return; } const r = solve(s.map); if (r && r.turns.length) { hintUsed = true; view.hint(r.turns[0]); show('play'); } else { show('play'); toast('Die Spiegel stehen richtig. Halte das Licht!'); } });
on('share', () => share('Lichtbruch: Dreh Spiegel, lenk das Licht, überleb den Schwarm.'));
const sound = () => { $('sound2').textContent = save.sound ? 'Ton an' : 'Ton aus'; $('sound2').setAttribute('aria-pressed', save.sound); snd.mute(!save.sound); };
on('sound2', () => { save.sound = !save.sound; store(); sound(); }); sound();

/* ---------- Figuren und Einstellungen ---------- */
const total = () => LEVELS.reduce((a, _, i) => a + starsOf(i), 0) + DISTRICTS.reduce((a, _, i) => a + 3 * cityStars(i), 0), skinIndex = () => Math.max(0, SKINS.findIndex(k => k.id === save.skin)), css = c => '#' + c.toString(16).padStart(6, '0');
function skins() {
  const have = total(), cur = SKINS[skinIndex()]; view.skin = skinIndex(); $('sname').textContent = cur.name; const nxt = SKINS.find(k => k.stars > have); $('sinfo').textContent = `Du hast ${have} von ${LEVELS.length * 3 + 36} Sternen. In der Stadt zählt jeder Stern dreifach.` + (nxt ? ` ${nxt.name} gibt es ab ${nxt.stars}.` : ' Alle Figuren sind frei.');
  $('skinrow').innerHTML = SKINS.map((k, i) => `<button data-i="${i}" class="${k === cur ? 'on' : ''} ${k.stars > have ? 'locked' : ''}" aria-label="${k.name}${k.stars > have ? ', ab ' + k.stars + ' Sternen' : ''}" style="--b:${css(k.body)};--s:${css(k.scarf)}"><i></i></button>`).join('');
}
$('skinrow').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = SKINS[b.dataset.i]; if (k.stars > total()) return toast(`${k.name} gibt es ab ${k.stars} Sternen.`); save.skin = k.id; store(); skins(); });
on('toSkins', () => { const w = s.world; s = create({ map: LEVELS[0].map, hold: 1e9, world: w }); s.status = 'demo'; skins(); show('skins'); }); view.skin = skinIndex();
const seg = (id, names, key, f) => { const el = $(id), draw = () => { el.innerHTML = names.map((n, i) => `<button aria-pressed="${save[key] === i}" data-i="${i}">${n}</button>`).join(''); f?.(); }; el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { save[key] = +b.dataset.i; store(); draw(); } }); draw(); };
const gfx = () => { quality = save.gfx === 2 ? .7 : 1; slow = 0; view.bloom(save.gfx !== 2); view.shadows(save.gfx !== 2); view.resize(quality); };
seg('setDiff', DIFF.map(d => d.name), 'diff', () => { $('diffNote').textContent = ['Langsamere Gegner, zwei Leben mehr, weniger Punkte.', 'So ist das Spiel gedacht.', 'Schnellere und mehr Gegner, dafür eineinhalbfache Punkte.'][save.diff] + ' Der Tagesraum läuft immer auf Normal.'; });
const stick = () => { input.setup(save.size, save.sens, save.stick === 1); document.documentElement.style.setProperty('--btn', save.btn); };
seg('setStick', ['Folgt dem Daumen', 'Fester Platz'], 'stick', stick);
for (const [id, key] of [['setSize', 'size'], ['setSens', 'sens'], ['setBtn', 'btn']]) { $(id).value = save[key]; $(id).addEventListener('input', e => { save[key] = +e.target.value; store(); stick(); }); }
seg('setGfx', ['Automatisch', 'Schön', 'Sparsam'], 'gfx', gfx);
for (const [id, key] of [['setMusic', 'klang'], ['setFx', 'fx']]) { $(id).value = save[key]; $(id).addEventListener('input', e => { save[key] = +e.target.value; store(); snd.volumes(save.klang, save.fx); if (key === 'fx') snd.sfx({ k: 'turn' }); }); }
snd.volumes(save.klang, save.fx);
for (const [id, key] of [['setShake', 'shake'], ['setLeft', 'lefty']]) { const use = () => { view.shake = save.shake; body.classList.toggle('lefty', save.lefty); }; $(id).checked = save[key]; $(id).addEventListener('change', e => { save[key] = e.target.checked; store(); use(); }); use(); }
on('toSet', () => show('settings'));
const fit = () => { $('coop').hidden = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; view.resize(quality); }; addEventListener('resize', fit); new ResizeObserver(fit).observe($('view'));
addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'Escape') screen === 'play' ? pause() : screen === 'paused' ? show('play') : ['cityp', 'online', 'levels', 'howto', 'skins', 'settings'].includes(screen) && document.querySelector('#' + screen + ' .back').click(); else if (screen === 'ready' && /^(Space|Enter|Key[WASD]|Arrow)/.test(e.code)) { e.preventDefault(); go(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveCity(); pause(); } snd.sleep(document.hidden); }); addEventListener('blur', pause);
for (const k of ['gesturestart', 'dblclick']) document.addEventListener(k, e => e.preventDefault());

// Spielstand ueber ein Neuladen retten (nur wenn die Umgebung das anbietet)
const hot = window.claude?.hot; hot?.snapshot?.(() => run && !net && s.status === 'play' && run.mode !== 'city' ? { s, run: { ...run, level: 0 } } : {});
const wanted = new URLSearchParams(location.search).get('raum'); if (wanted) history.replaceState(null, '', location.pathname);
const boot = d => { if (d?.s?.mod && d.run) { run = { ...d.run }; run.level = levelOf(run); s = d.s; show('paused'); } else { demo(); show(wanted ? 'online' : 'title'); if (wanted && /^[A-Za-z]{4}$/.test(wanted)) { $('code').value = wanted.toUpperCase(); setTimeout(() => online(wanted.toUpperCase()), 50); } } fit(); requestAnimationFrame(frame); };
hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.lichtbruch = { get state() { return s; }, get info() { return view.info; }, start: fresh, city: startCity, go, get net() { return net; } };   // fuer Tests und Neugierige
