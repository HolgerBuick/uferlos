// Die komplette Spiellogik. Kein DOM, kein Three.js, kein Math.random, keine Uhr:
//   Zustand + Eingaben aller Spieler + Zeitschritt -> neuer Zustand.
// Der Zustand ist reines JSON. Dadurch laeuft dieselbe Datei im Browser, im Test und spaeter auf einem Server.

export const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];            // Ost, Sued, West, Nord
const REFLECT = [[3, 2, 1, 0], [1, 0, 3, 2]];                    // o=0: "/"   o=1: "\"
export const GOLD = 1, BLUE = 2, WHITE = 3;
export const STEP = 1 / 60;
export const CFG = {
  playerR: .3, speed: 4.3, hp: 5, reach: 1.5, turnCd: .16,
  dashV: 15, dashT: .16, dashCd: .7, novaCd: 3.5, novaR: 2.1,
  slowWorld: .2, slowPlayer: .55, drain: .2, regen: .035, killEnergy: .07,
  hold: 4, reviveT: 2, sweepR: 2.3, sweepCd: 2.5, idle: 5.5,
};
export const FOES = {
  drone:    { r: .28, hp: .1,  v: 2.2,  pts: 10 },
  saboteur: { r: .26, hp: .1,  v: 2.3,  pts: 25 },
  rammer:   { r: .34, hp: .22, v: 1.7,  pts: 20 },
  shooter:  { r: .3,  hp: .16, v: 1.6,  pts: 20 },
  brute:    { r: .48, hp: 1.8, v: .95,  pts: 60 },
  twin:     { r: .34, hp: .16, v: 1.7,  pts: 15 },              // Spalter: zerfaellt in zwei Splitter
  mite:     { r: .2,  hp: .05, v: 2.8,  pts: 8 },
};
// Upgrades fuer Endlosmodus und Tagesraum. max: wie oft waehlbar
export const PERKS = {
  speed:  { name: 'Leichte Füße',   text: 'Du läufst 12 % schneller.', max: 3 },
  dash:   { name: 'Sprintfeder',    text: 'Der Sprint lädt ein Drittel schneller.', max: 2 },
  nova:   { name: 'Große Welle',    text: 'Die Lichtwelle reicht weiter und lädt schneller.', max: 3 },
  reach:  { name: 'Langer Arm',     text: 'Du drehst Spiegel aus größerer Entfernung.', max: 2 },
  heart:  { name: 'Dickes Fell',    text: 'Ein Leben mehr und zwei geheilt.', max: 3 },
  focus:  { name: 'Klarer Kopf',    text: 'Der Fokus hält viel länger.', max: 2 },
  hold:   { name: 'Heller Schliff', text: 'Kristalle laden 20 % schneller.', max: 3 },
  shield: { name: 'Lichtschild',    text: 'Fängt in jedem Raum den ersten Treffer ab.', max: 2 },
  orb:    { name: 'Leuchtkugel',    text: 'Eine Kugel kreist um dich und verbrennt Gegner.', max: 3 },
  chain:  { name: 'Funkenflug',     text: 'Verbrannte Gegner stecken ihre Nachbarn an.', max: 2 },
};
// Schwierigkeit: Tempo der Gegner, Abstand der Wellen, Zusatzleben, Punkte
export const DIFF = [{ name: 'Gemütlich', v: .8, iv: 1.4, hp: 2, pts: .7 }, { name: 'Normal', v: 1, iv: 1, hp: 0, pts: 1 }, { name: 'Hart', v: 1.15, iv: .75, hp: 0, pts: 1.5 }];
export function modsOf(k = {}) { const n = q => k[q] || 0; return { speed: CFG.speed * (1 + .12 * n('speed')), dashCd: CFG.dashCd * .67 ** n('dash'), novaCd: Math.max(1.2, CFG.novaCd - n('nova') * .8), novaR: CFG.novaR + n('nova') * .55, reach: CFG.reach + n('reach') * .9, drain: CFG.drain * .6 ** n('focus'), hold: .8 ** n('hold'), orb: n('orb'), chain: n('chain') }; }

/* ---------- Karte ----------
   #  Wand      .  Boden      P  Start
   / \  drehbarer Spiegel     x X  drehbarer Strahlteiler (/ und \)     f F  fester Spiegel (/ und \)
   > v < ^  goldene Quelle    R D L U  blaue Quelle
   1 2    Lichtportale, immer paarweise: was in das eine faellt, kommt aus dem anderen heraus
   g b w  Kristall: braucht goldenes, blaues oder beides Licht zugleich                          */
const EMIT = { '>': [0, 1], 'v': [1, 1], '<': [2, 1], '^': [3, 1], R: [0, 2], D: [1, 2], L: [2, 2], U: [3, 2] };
const OPT = { '/': ['m', 0], '\\': ['m', 1], x: ['s', 0], X: ['s', 1], f: ['f', 0], F: ['f', 1] };
const RECV = { g: 1, b: 2, w: 3 };
export function parse(rows) {
  const h = rows.length, w = rows[0].length, cells = [];
  let start = [1.5, 1.5];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = rows[y][x];
    if (EMIT[c]) cells.push({ t: 'e', d: EMIT[c][0], c: EMIT[c][1] });
    else if (OPT[c]) cells.push({ t: OPT[c][0], o: OPT[c][1] });
    else if (RECV[c]) cells.push({ t: 'r', c: RECV[c] });
    else if (c === '#') cells.push({ t: '#' });
    else if (c === '1' || c === '2') cells.push({ t: 'o', n: +c });
    else { cells.push({ t: '.' }); if (c === 'P') start = [x + .5, y + .5]; }
  }
  cells.forEach((c, i) => { if (c.t === 'o') c.to = cells.findIndex((q, j) => j !== i && q.t === 'o' && q.n === c.n); });
  return { w, h, cells, start };
}
export const turnable = c => c.t === 'm' || c.t === 's';

/* ---------- Licht ---------- */
// flip: Index eines Spiegels, der fuer eine Vorschau gedreht gedacht wird; block: Zellen, die Licht schlucken
export function trace(map, flip = -1, block = null) {
  const { w, h, cells } = map, segs = [], hits = {}, touched = {}, seen = new Set(), todo = [];
  for (let i = 0; i < cells.length; i++) if (cells[i].t === 'e') todo.push([i % w, i / w | 0, cells[i].d, cells[i].c]);
  while (todo.length) {
    let [x, y, d, c] = todo.pop(); const x0 = x, y0 = y;
    for (;;) {
      x += DX[d]; y += DY[d];
      const i = y * w + x, cell = x >= 0 && y >= 0 && x < w && y < h ? cells[i] : null;
      if (!cell || cell.t === '#' || cell.t === 'e' || cell.t === 'r') {
        segs.push([x0 + .5, y0 + .5, x + .5 - DX[d] * .5, y + .5 - DY[d] * .5, c]);
        if (cell) hits[i] = (hits[i] || 0) | c;
        break;
      }
      if (block && block[i]) { segs.push([x0 + .5, y0 + .5, x + .5, y + .5, c]); break; }
      if (cell.t === '.') continue;
      segs.push([x0 + .5, y0 + .5, x + .5, y + .5, c]); touched[i] = 1;
      const o = i === flip ? 1 - cell.o : cell.o, key = (i * 4 + d) * 4 + c;
      if (seen.has(key)) break; seen.add(key);
      if (cell.t === 'o') { touched[cell.to] = 1; todo.push([cell.to % w, cell.to / w | 0, d, c]); break; }
      if (cell.t === 's') todo.push([x, y, d, c]);
      todo.push([x, y, REFLECT[o][d], c]);
      break;
    }
  }
  return { segs, hits, touched };
}
export function solved(map, tr) {
  for (let i = 0; i < map.cells.length; i++) if (map.cells[i].t === 'r' && (tr.hits[i] || 0) !== map.cells[i].c) return false;
  return true;
}
// Kuerzester Weg zur Loesung: Liste der Spiegel, die noch gedreht werden muessen (oder null)
export function solve(map) {
  const m = { ...map, cells: map.cells.map(c => ({ ...c })) }, idx = [];
  m.cells.forEach((c, i) => turnable(c) && idx.push(i));
  let best = null, count = 0;
  for (let s = 0; s < 1 << idx.length; s++) {
    let list = [];
    idx.forEach((i, k) => { const f = s >> k & 1; m.cells[i].o = map.cells[i].o ^ f; if (f) list.push(i); });
    if (solved(m, trace(m))) { count++; if (!best || list.length < best.length) best = list; }
  }
  return best && { turns: best, count };
}

/* ---------- Zustand ---------- */
function rnd(s) { let t = s.rng = s.rng + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }

export function create(level, { players = 1, seed = 1, hp, score = 0, perks = {}, diff = 1 } = {}) {
  const map = parse(level.map), mod = modsOf(perks), df = DIFF[diff], maxHp = CFG.hp + df.hp + (perks.heart || 0), s = {
    map, world: level.world || 0, rng: seed | 0, t: 0, foes: level.foes || {}, iv: (level.iv || 4) * df.iv, df, haz: 6, sweepT: -9, cap: level.cap || 6, hold: (level.hold || CFG.hold) * mod.hold, mod, drops: [], zones: [],
    boss: level.boss ? { name: level.boss.name, hp: level.boss.hp, max: level.boss.hp, x: map.w / 2, cd: 4, n: 0, kind: level.boss.kind ?? level.world ?? 0, flash: 0, turns: level.turns || 2 } : null,
    players: [], enemies: [], shots: [], spawns: [], nextId: 1, wave: level.delay ?? 3.5,
    charge: 0, surged: false, energy: 1, focus: false, score, combo: 0, comboT: 0, hits: 0, turns: 0, kills: 0, status: 'play', events: [], light: null,
  };
  for (let i = 0; i < players; i++) s.players.push({
    x: map.start[0], y: map.start[1], vx: 0, vy: 0, fx: 0, fy: 1, hp: Math.min(maxHp, hp ?? maxHp), maxHp, shield: perks.shield || 0, orbA: 0, orbCd: [0, 0, 0], idle: 0, ax: 0, ay: 0, inv: 1, dash: 0, dashCd: 0, novaCd: 0, lit: false, turnCd: 0, near: -1, down: false, revive: 0,
  });
  if (players > 1) { const p = s.players[1]; for (const d of [0, 1, 2, 3]) if (!solid(map, p.x + DX[d], p.y + DY[d])) { p.x += DX[d]; p.y += DY[d]; break; } }
  s.light = trace(map);
  return s;
}
export function solid(map, x, y) { x = Math.floor(x); y = Math.floor(y); return x < 0 || y < 0 || x >= map.w || y >= map.h || map.cells[y * map.w + x].t !== '.'; }

function collide(map, o, r) {
  const cx = Math.floor(o.x), cy = Math.floor(o.y); let hit = false;
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
    if (!solid(map, x, y)) continue;
    const qx = Math.max(x, Math.min(o.x, x + 1)), qy = Math.max(y, Math.min(o.y, y + 1)), dx = o.x - qx, dy = o.y - qy, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    hit = true;
    if (d > 1e-6) { o.x = qx + dx / d * r; o.y = qy + dy / d * r; }
    else {                                                       // Mittelpunkt steckt im Block: kuerzester Weg hinaus
      const e = [o.x - x, x + 1 - o.x, o.y - y, y + 1 - o.y], k = e.indexOf(Math.min(...e));
      if (k === 0) o.x = x - r; else if (k === 1) o.x = x + 1 + r; else if (k === 2) o.y = y - r; else o.y = y + 1 + r;
    }
  }
  return hit;
}
function move(map, o, r, dx, dy) {                               // in kleinen Schritten, damit schnelle Dinge nicht durch Waende springen
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .2)); let hit = false;
  for (let i = 0; i < n; i++) { o.x += dx / n; o.y += dy / n; hit = collide(map, o, r) || hit; }
  return hit;
}
function flow(map, targets, bad = null) {                                    // Abstand jeder Bodenzelle zum naechsten Ziel
  const dist = new Int16Array(map.w * map.h).fill(9999), q = [];
  for (const i of targets) { dist[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % map.w, y = i / map.w | 0;
    for (let d = 0; d < 4; d++) { const a = x + DX[d], b = y + DY[d], j = b * map.w + a; if (!solid(map, a, b) && !(bad && bad[j]) && dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; q.push(j); } } }
  return dist;
}
function steer(map, dist, e) {                                   // Richtung zur Nachbarzelle, die dem Ziel am naechsten ist
  const cx = Math.floor(e.x), cy = Math.floor(e.y); let best = dist[cy * map.w + cx], bx = cx, by = cy;
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    if (!x && !y || solid(map, cx + x, cy + y)) continue;
    if (x && y && (solid(map, cx + x, cy) || solid(map, cx, cy + y))) continue;
    const v = dist[(cy + y) * map.w + cx + x] + (x && y ? .4 : 0); if (v < best) { best = v; bx = cx + x; by = cy + y; }
  }
  return norm(bx + .5 - e.x, by + .5 - e.y);
}
function norm(x, y) { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; }
function sight(map, a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / .2); for (let i = 1; i < n; i++) if (solid(map, a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false; return true; }
export function segDist(px, py, g) {
  const dx = g[2] - g[0], dy = g[3] - g[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - g[0]) * dx + (py - g[1]) * dy) / l)) : 0;
  return Math.hypot(px - g[0] - dx * t, py - g[1] - dy * t);
}
const inBeam = (s, x, y, r) => s.light.segs.some(g => segDist(x, y, g) < r);

// Zellen, durch die gerade Licht laeuft
function litCells(s) { const m = s.map, c = new Uint8Array(m.w * m.h); for (const g of s.light.segs) { const n = Math.ceil(Math.hypot(g[2] - g[0], g[3] - g[1]) * 2); for (let i = 0; i <= n; i++) { const x = Math.floor(g[0] + (g[2] - g[0]) * i / n), y = Math.floor(g[1] + (g[3] - g[1]) * i / n); if (x >= 0 && y >= 0 && x < m.w && y < m.h) c[y * m.w + x] = 1; } } return c; }
function darkLine(s, a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / .25); for (let i = 1; i <= n; i++) if (inBeam(s, a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, .3)) return false; return true; }
// Dreht der Spieler einen beleuchteten Spiegel, schwingt der Strahl herum und trifft alles in der Naehe
function sweep(s, i) {
  const c = s.map.cells[i], x = i % s.map.w + .5, y = (i / s.map.w | 0) + .5; if (!s.light.touched[i] || s.t - (c.sw ?? -9) < CFG.sweepCd) return;
  c.sw = s.sweepT = s.t; s.events.push({ k: 'sweep', x, y });
  for (const e of s.enemies) { const d = Math.hypot(e.x - x, e.y - y); if (e.dead || d > CFG.sweepR + FOES[e.t].r || !sight(s.map, e, { x: x + (e.x - x) / (d || 1) * .75, y: y + (e.y - y) / (d || 1) * .75 })) continue; e.hp -= .35; e.guard = 0; e.stun = 1; const [a, b] = norm(e.x - x, e.y - y); e.kx = a * 6; e.ky = b * 6; if (e.hp <= 0) kill(s, e, 'sweep'); }
}

export function flip(s, i, by) { const c = s.map.cells[i]; c.o = 1 - c.o; s.events.push({ k: 'turn', i, by, x: i % s.map.w + .5, y: (i / s.map.w | 0) + .5 }); }

function kill(s, e, how) {
  const act = how !== 'beam' || s.t - s.sweepT < 1.5 || e.bump > 0;      // von allein ins Licht gelaufen: halbe Punkte, keine Serie, kein Fokus
  e.dead = true; s.kills++; if (act) { s.combo++; s.comboT = 3.5; }
  const pts = Math.round(FOES[e.t].pts * (act ? Math.min(8, 1 + (Math.max(0, s.combo - 1) >> 1)) : .5) * s.df.pts); s.score += pts;
  if (act) s.energy = Math.min(1, s.energy + CFG.killEnergy);
  s.events.push({ k: 'kill', x: e.x, y: e.y, t: e.t, pts, how, combo: s.combo });
  if (e.t === 'twin') for (const k of [-1, 1]) s.born.push(foe(s, 'mite', e.x + k * .1, e.y, k * 5));
  const hurtOne = s.players.some(p => !p.down && p.hp < p.maxHp), v = rnd(s);
  if (hurtOne && v < .09) s.drops.push({ x: e.x, y: e.y, t: 'heart', left: 9 }); else if (v > .8) s.drops.push({ x: e.x, y: e.y, t: 'spark', left: 7 });
  if (s.mod.chain && how !== 'win') for (const o of s.enemies) if (!o.dead && o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 1 + s.mod.chain * .5) { o.hp -= .12 * s.mod.chain; o.burn = true; if (o.hp <= 0) kill(s, o, 'chain'); }
}
function foe(s, t, x, y, kx = 0) { return { id: s.nextId++, t, x, y, hp: FOES[t].hp, stun: .2, kx, ky: 0, m: '', mt: 0, cd: 1 + rnd(s), dx: 0, dy: 0, goal: -1, wait: 0, guard: 0, bump: 0 }; }

/* ---------- Boss ----------
   Er schwebt vor der Nordwand. Verwundbar ist er nur durch voll geladene Kristalle: Jede volle Ladung schlaegt eine Phase ab,
   danach verdreht er alle Spiegel und wird schneller. */
export function scramble(s, min) {
  const m = s.map, idx = []; m.cells.forEach((c, i) => turnable(c) && idx.push(i)); const keep = m.cells.map(c => c.o), sol = [], N = 1 << idx.length;
  const set = v => idx.forEach((i, k) => m.cells[i].o = v >> k & 1);
  for (let v = 0; v < N; v++) { set(v); if (solved(m, trace(m))) sol.push(v); }
  let best = 0, bd = -1; for (let k = 0; k < 40; k++) { const v = Math.floor(rnd(s) * N), d = Math.min(...sol.map(q => { let b = q ^ v, n = 0; while (b) { n += b & 1; b >>= 1; } return n; })); if (d <= min + 1 && d > bd) { bd = d; best = v; } }
  set(best); idx.forEach(i => { if (m.cells[i].o !== keep[i]) s.events.push({ k: 'turn', i, by: -2, x: i % m.w + .5, y: (i / m.w | 0) + .5 }); });
}
function bossStep(s, wd, live) {
  const b = s.boss, map = s.map, rage = b.max - b.hp; b.flash = Math.max(0, b.flash - wd); if (!live.length) return;
  const p = live[Math.floor(b.n / 2) % live.length]; b.x += Math.max(-1, Math.min(1, p.x - b.x)) * 1.6 * wd; b.x = Math.max(2, Math.min(map.w - 2, b.x));
  if ((b.cd -= wd) > 0) return;
  // Jeder Boss hat eigene Angriffe; sie wechseln sich der Reihe nach ab
  const seq = [['fan', 'pools', 'call'], ['columns', 'fan', 'call'], ['wave', 'pools', 'fan', 'call'], ['cross', 'fan', 'wave', 'pools', 'call']][b.kind], act = seq[b.n++ % seq.length]; b.cd = Math.max(1.6, 3.1 - rage * .35) / s.df.v;
  if (act === 'fan') { const n = 3 + rage, a0 = Math.atan2(p.y - 1.1, p.x - b.x); for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * .3; s.shots.push({ x: b.x, y: 1.15, vx: Math.cos(a) * 3.6, vy: Math.abs(Math.sin(a)) * 3.6 + .3, left: 5 }); } s.events.push({ k: 'shot', x: b.x, y: 1.1 }); return; }
  if (act === 'call') { s.wave = Math.min(s.wave, .2); s.events.push({ k: 'roar', x: b.x, y: 0 }); return; }
  if (act === 'pools') for (let i = 0; i < 2 + rage; i++) zone(s, i ? 1.5 + Math.floor(rnd(s) * (map.w - 2)) : p.x, i ? 1.5 + Math.floor(rnd(s) * (map.h - 2)) : p.y, 1.25, 1.25);
  if (act === 'columns') for (let i = 0; i < 2 + Math.min(2, rage); i++) zone(s, i ? 1.5 + Math.floor(rnd(s) * (map.w - 2)) : p.x, map.h / 2, .6, 1.3, 'y');       // Eiszapfen: ganze Spalten
  if (act === 'cross') { zone(s, p.x, p.y, .6, 1.35, 'x'); zone(s, p.x, p.y, .6, 1.35, 'y'); }
  if (act === 'wave') { b.cd += 1; const across = b.kind === 3 && rnd(s) < .5, n = (across ? map.w : map.h) - 2; for (let i = 0; i < n; i++) zone(s, across ? 1.5 + i : map.w / 2, across ? map.h / 2 : 1.5 + i, .5, .9, across ? 'y' : 'x', i * .3); }   // Feuerwalze: hindurchsprinten
  s.events.push({ k: 'zone', x: p.x, y: p.y });
}
// line 'x' trifft eine ganze Reihe, 'y' eine ganze Spalte; wait: erscheint erst spaeter
function zone(s, x, y, r, t, line = '', wait = 0) { s.zones.push({ x, y, r, left: t + wait, max: t, line }); }
export function inZone(z, x, y, m = 0) { return (z.line === 'x' ? Math.abs(y - z.y) : z.line === 'y' ? Math.abs(x - z.x) : Math.hypot(x - z.x, y - z.y)) < z.r + m; }
function hurt(s, p, from) {
  if (p.inv > 0 || p.down || s.status !== 'play') return false;
  if (p.shield > 0) { p.shield--; p.inv = 1.2; s.events.push({ k: 'shield', x: p.x, y: p.y }); return true; }
  p.hp--; p.inv = 1.5; s.hits++; s.combo = 0;
  const [nx, ny] = norm(p.x - from.x, p.y - from.y); p.vx = nx * 9; p.vy = ny * 9;
  for (const e of s.enemies) if (e.t !== 'brute' && Math.hypot(e.x - p.x, e.y - p.y) < 1.7) { e.stun = Math.max(e.stun, .8); const [a, b] = norm(e.x - p.x, e.y - p.y); e.kx = a * 6; e.ky = b * 6; }
  s.events.push({ k: 'hurt', x: p.x, y: p.y, p: s.players.indexOf(p) });
  if (p.hp <= 0) { p.down = true; p.revive = 0; s.events.push({ k: 'down', x: p.x, y: p.y }); }
  return true;
}
function nova(s, p) {
  p.novaCd = s.mod.novaCd; p.lit = false; s.events.push({ k: 'nova', x: p.x, y: p.y });
  for (const e of s.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > s.mod.novaR + FOES[e.t].r) continue;
    e.hp -= .6; if (e.hp <= 0) kill(s, e, 'nova'); else { const [a, b] = norm(e.x - p.x, e.y - p.y); e.kx = a * 5; e.ky = b * 5; e.stun = 1; } }
  s.shots = s.shots.filter(b => Math.hypot(b.x - p.x, b.y - p.y) > s.mod.novaR);
}
function pickType(s) {
  const list = Object.entries(s.foes).filter(([t]) => t !== 'brute' && t !== 'saboteur' || s.enemies.filter(e => e.t === t).length < (t === 'brute' ? 1 : 2));
  let sum = list.reduce((a, [, w]) => a + w, 0) * rnd(s); for (const [t, w] of list) if ((sum -= w) <= 0) return t; return null;
}

/* ---------- Ein Zeitschritt ----------
   inputs[i] = { mx, my: Richtung -1..1, dash, turn: nur im Moment des Drueckens wahr, focus: solange gehalten } */
export function step(s, inputs, dt = STEP) {
  s.events = []; s.born = [];
  if (s.status !== 'play') return s;
  const map = s.map, alive = s.players.filter(p => !p.down);
  const want = s.players.some((p, i) => !p.down && inputs[i] && inputs[i].focus);
  const was = s.focus; s.focus = want && s.energy > (was ? 0 : .12);
  if (s.focus !== was) s.events.push({ k: s.focus ? 'focus' : 'unfocus' });
  s.energy = Math.max(0, Math.min(1, s.energy + (s.focus ? -s.mod.drain : CFG.regen) * dt));
  const wd = s.focus ? dt * CFG.slowWorld : dt, pd = s.focus ? dt * CFG.slowPlayer : dt;
  s.t += wd;
  if (s.comboT > 0 && (s.comboT -= wd) <= 0) s.combo = 0;

  // Spieler
  s.players.forEach((p, n) => {
    const a = inputs[n] || {};
    if (p.down) {
      const near = alive.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 1.3);
      p.revive = near ? p.revive + dt : Math.max(0, p.revive - dt);
      if (p.revive >= CFG.reviveT) { p.down = false; p.hp = 2; p.inv = 2; s.events.push({ k: 'revive', x: p.x, y: p.y }); }
      return;
    }
    p.inv = Math.max(0, p.inv - pd); p.dashCd = Math.max(0, p.dashCd - pd); p.novaCd = Math.max(0, p.novaCd - pd); p.turnCd = Math.max(0, p.turnCd - dt);
    let mx = a.mx || 0, my = a.my || 0; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    if (l > .15) { p.fx = mx / Math.min(1, l); p.fy = my / Math.min(1, l); }
    if (a.dash && p.dashCd <= 0 && p.dash <= 0) { p.dash = CFG.dashT; p.dashCd = s.mod.dashCd; p.lit = false; s.events.push({ k: 'dash', x: p.x, y: p.y, p: n }); }
    if (p.dash > 0) {
      p.dash -= pd; p.vx = p.fx * CFG.dashV; p.vy = p.fy * CFG.dashV; p.inv = Math.max(p.inv, .12);
      if (p.novaCd <= 0 && inBeam(s, p.x, p.y, .3)) p.lit = true;
      if (p.dash <= 0) { p.vx = p.fx * s.mod.speed; p.vy = p.fy * s.mod.speed; }
    } else { const k = 1 - Math.exp(-(s.world === 1 ? 5 : 14) * pd); p.vx += (mx * s.mod.speed - p.vx) * k; p.vy += (my * s.mod.speed - p.vy) * k; }
    move(map, p, CFG.playerR, p.vx * pd, p.vy * pd);
    if (p.lit && p.dash <= 0) nova(s, p);
    p.near = -1; let bd = s.mod.reach;
    for (let i = 0; i < map.cells.length; i++) if (turnable(map.cells[i])) { const d = Math.hypot(i % map.w + .5 - p.x - p.fx * .25, (i / map.w | 0) + .5 - p.y - p.fy * .25); if (d < bd) { bd = d; p.near = i; } }
    if (a.turn && p.turnCd <= 0 && p.near >= 0) { p.turnCd = CFG.turnCd; s.turns++; sweep(s, p.near); flip(s, p.near, n); }
    // Wer sich verschanzt, wird gezielt beschossen
    if (Math.hypot(p.x - p.ax, p.y - p.ay) > 1.7) { p.ax = p.x; p.ay = p.y; p.idle = 0; } else p.idle += wd;
    if (p.idle > CFG.idle && Object.keys(s.foes).length) { p.idle = CFG.idle - 2; zone(s, p.x, p.y, 1.3, 1.1); s.events.push({ k: 'hunt', x: p.x, y: p.y }); }
  });

  // Licht (Kolosse schlucken es)
  let block = null; for (const e of s.enemies) if (e.t === 'brute') (block ||= {})[Math.floor(e.y) * map.w + Math.floor(e.x)] = 1;
  s.light = trace(map, -1, block);

  // Nachschub
  const charging = s.charge > 0;
  s.wave -= wd * (charging ? 2.4 : 1);
  if (s.wave <= 0) {
    const late = Math.min(1, s.t / 100); s.wave = s.iv * (.75 + rnd(s) * .5) * (1 - late * .45);           // mit der Zeit immer dichter
    const t = s.enemies.length + s.spawns.length < s.cap + Math.floor(s.t / 25) + (s.players.length - 1) * 3 ? pickType(s) : null;
    if (t) for (let k = 0; k < 30; k++) {
      const x = 1.5 + Math.floor(rnd(s) * (map.w - 2)), y = 1.5 + Math.floor(rnd(s) * (map.h - 2));
      if (solid(map, x, y) || alive.some(p => Math.hypot(p.x - x, p.y - y) < 3.2) || inBeam(s, x, y, .8)) continue;
      s.spawns.push({ x, y, t, left: charging ? .8 : 1.1 }); s.events.push({ k: 'warn', x, y }); break;
    }
  }
  for (const q of s.spawns) if ((q.left -= wd) <= 0) { s.enemies.push(foe(s, q.t, q.x, q.y)); s.events.push({ k: 'spawn', x: q.x, y: q.y }); }
  s.spawns = s.spawns.filter(q => q.left > 0);

  // Gegner
  const live = s.players.filter(p => !p.down);
  const field = live.length ? flow(map, live.map(p => Math.floor(p.y) * map.w + Math.floor(p.x))) : null;
  const lit = litCells(s), safe = live.length ? flow(map, live.map(p => Math.floor(p.y) * map.w + Math.floor(p.x)).filter(i => !lit[i]), lit) : null;
  for (const e of s.enemies) {
    if (e.dead) continue; e.guard = Math.max(0, e.guard - wd); e.bump = Math.max(0, e.bump - wd);
    const F = FOES[e.t]; let vx = 0, vy = 0;
    const p = live.reduce((b, q) => !b || Math.hypot(q.x - e.x, q.y - e.y) < Math.hypot(b.x - e.x, b.y - e.y) ? q : b, null);
    if (e.kx || e.ky) { move(map, e, F.r, e.kx * wd, e.ky * wd); const k = Math.exp(-7 * wd); e.kx *= k; e.ky *= k; if (Math.abs(e.kx) + Math.abs(e.ky) < .1) e.kx = e.ky = 0; }
    if (e.stun > 0) { e.stun -= wd; e.m = ''; }
    else if (p) {
      const d = Math.hypot(p.x - e.x, p.y - e.y), see = d < 7 && sight(map, e, p), direct = norm(p.x - e.x, p.y - e.y), round = safe[Math.floor(e.y) * map.w + Math.floor(e.x)] < 9999 && e.guard <= 0 && e.t !== 'brute', go = (d < 1.2 || see && d < 2.5) && (e.guard > 0 || e.t === 'brute' || darkLine(s, e, p)) ? direct : steer(map, round ? safe : field, e);
      e.cd -= wd; e.mt -= wd;
      if (e.t === 'saboteur') {
        if (e.goal < 0) { const c = [], lit = []; map.cells.forEach((q, i) => { if (turnable(q)) { c.push(i); if (s.light.touched[i]) lit.push(i); } }); const l = lit.length ? lit : c; if (l.length) e.goal = l[Math.floor(rnd(s) * l.length)]; }
        if (e.goal >= 0) {
          const gx = e.goal % map.w + .5, gy = (e.goal / map.w | 0) + .5;
          if (Math.hypot(gx - e.x, gy - e.y) < 1.12) { if (e.m !== 'hack') { e.m = 'hack'; e.mt = 2; s.events.push({ k: 'hack', x: gx, y: gy, i: e.goal }); } else if (e.mt <= 0) { flip(s, e.goal, -1); e.m = ''; e.goal = -1; e.stun = 1.2; } }
          else { const t = []; for (let k = 0; k < 4; k++) if (!solid(map, gx + DX[k], gy + DY[k])) t.push((e.goal / map.w + DY[k] | 0) * map.w + e.goal % map.w + DX[k]); [vx, vy] = steer(map, flow(map, t), e); }
        }
      } else if (e.t === 'rammer') {
        if (e.m === 'wind') { if (e.mt <= 0) { e.m = 'ram'; e.mt = .55; s.events.push({ k: 'ram', x: e.x, y: e.y }); } }
        else if (e.m === 'ram') { if (move(map, e, F.r, e.dx * 9 * wd, e.dy * 9 * wd) || e.mt <= 0) { e.m = ''; e.stun = 1; e.cd = 1.5; } }
        else if (see && d < 4.5 && e.cd <= 0) { e.m = 'wind'; e.mt = .65; [e.dx, e.dy] = direct; s.events.push({ k: 'wind', x: e.x, y: e.y }); }
        else [vx, vy] = go;
      } else if (e.t === 'shooter') {
        if (e.m === 'aim') { if (e.mt <= 0) { e.m = ''; e.cd = 2.2; s.shots.push({ x: e.x, y: e.y, vx: direct[0] * 4.2, vy: direct[1] * 4.2, left: 4 }); s.events.push({ k: 'shot', x: e.x, y: e.y }); } }
        else if (see && e.cd <= 0) { e.m = 'aim'; e.mt = .6; }
        else if (!see || d > 5) [vx, vy] = go; else if (d < 3) { vx = -direct[0]; vy = -direct[1]; }
      } else [vx, vy] = go;
      if (d < F.r + CFG.playerR) {
        if (p.dash > 0 && e.t !== 'brute') { if (e.t === 'saboteur') kill(s, e, 'dash'); else { e.stun = 1.4; e.bump = 1.6; e.guard = 0; e.kx = p.fx * 13; e.ky = p.fy * 13; s.events.push({ k: 'bump', x: e.x, y: e.y }); } }
        else if (e.stun <= 0) hurt(s, p, e);
      }
    }
    for (const o of s.enemies) if (o !== e) { const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), m = F.r + FOES[o.t].r; if (d < m && d > 1e-4) { vx += dx / d * .9; vy += dy / d * .9; } }
    // Vor dem Licht zoegern sie, laden einen Schutz auf und brechen dann durch
    if ((vx || vy) && e.t !== 'brute' && e.m !== 'ram' && e.guard <= 0 && !inBeam(s, e.x, e.y, F.r + .08)) { const l = Math.hypot(vx, vy); if (inBeam(s, e.x + vx / l * .3, e.y + vy / l * .3, F.r + .1)) { vx = vy = 0; e.wait += wd; if (e.wait > 1.5) { e.wait = 0; e.guard = 1.25; s.events.push({ k: 'guard', x: e.x, y: e.y }); } } }
    if (e.m !== 'ram') move(map, e, F.r, vx * F.v * s.df.v * wd, vy * F.v * s.df.v * wd);
    if (vx || vy) { e.dx = e.m === 'wind' ? e.dx : vx; e.dy = e.m === 'wind' ? e.dy : vy; }
    e.burn = e.guard <= 0 && inBeam(s, e.x, e.y, F.r + .08);
    if (!e.dead && e.burn && (e.hp -= wd) <= 0) kill(s, e, 'beam');
  }
  // Leuchtkugeln, Beute, Boss und seine Einschlaege
  for (const p of live) for (let k = 0; k < s.mod.orb; k++) {
    if (!k) p.orbA = (p.orbA + 3.2 * wd) % 6.283185307; p.orbCd[k] = Math.max(0, p.orbCd[k] - wd); if (p.orbCd[k] > 0) continue;
    const a = p.orbA + k * 6.283185307 / s.mod.orb, x = p.x + Math.cos(a) * 1.15, y = p.y + Math.sin(a) * 1.15;
    const e = s.enemies.find(e => !e.dead && Math.hypot(e.x - x, e.y - y) < FOES[e.t].r + .2); if (e) { p.orbCd[k] = 2.2; s.events.push({ k: 'orb', x, y }); if ((e.hp -= .25) <= 0) kill(s, e, 'orb'); }
  }
  for (const d of s.drops) { d.left -= wd; for (const p of live) { const q = Math.hypot(p.x - d.x, p.y - d.y); if (q < 1.6) { d.x += (p.x - d.x) * 6 * wd; d.y += (p.y - d.y) * 6 * wd; } if (q < .5 && d.left > 0) { d.left = 0; if (d.t === 'heart') p.hp = Math.min(p.maxHp, p.hp + 1); else { s.energy = Math.min(1, s.energy + .25); s.score += 5; } s.events.push({ k: 'pick', t: d.t, x: p.x, y: p.y }); } } }
  s.drops = s.drops.filter(d => d.left > 0);
  if (s.boss) bossStep(s, wd, live);
  else if (s.world > 1 && live.length && (s.haz -= wd) <= 0) {    // Glutwerk: Geysire, Sternwarte: Sternschnuppen ueber eine ganze Reihe
    s.haz = (s.world === 2 ? 4.5 : 6) * s.df.iv * (.8 + rnd(s) * .4); const p = live[Math.floor(rnd(s) * live.length)];
    if (s.world === 2) for (let i = 0; i < 2; i++) zone(s, i ? 1.5 + Math.floor(rnd(s) * (map.w - 2)) : p.x, i ? 1.5 + Math.floor(rnd(s) * (map.h - 2)) : p.y, 1.1, 1.5); else zone(s, p.x, p.y, .6, 1.4, rnd(s) < .5 ? 'x' : 'y');
    s.events.push({ k: 'zone', x: p.x, y: p.y });
  }
  for (const z of s.zones) if ((z.left -= wd) <= 0) { s.events.push({ k: 'boom', x: z.x, y: z.y, r: z.r, line: z.line }); for (const p of live) if (inZone(z, p.x, p.y, .1)) hurt(s, p, { x: z.line === 'x' ? p.x : z.x, y: z.line === 'y' ? p.y : z.y + .01 });
    for (const e of s.enemies) if (!e.dead && inZone(z, e.x, e.y, .2)) { e.hp -= .5; if (e.hp <= 0) kill(s, e, 'boom'); } }
  s.zones = s.zones.filter(z => z.left > 0);
  s.enemies = s.enemies.filter(e => !e.dead).concat(s.born); s.born = [];

  for (const b of s.shots) { b.x += b.vx * wd; b.y += b.vy * wd; b.left -= wd; if (solid(map, b.x, b.y)) b.left = 0; for (const p of live) if (Math.hypot(p.x - b.x, p.y - b.y) < CFG.playerR + .13 && hurt(s, p, { x: b.x - b.vx, y: b.y - b.vy })) b.left = 0; }
  s.shots = s.shots.filter(b => b.left > 0);

  // Kristalle laden, Ende pruefen
  const ok = solved(map, s.light);
  if (ok && !s.charge) { s.events.push({ k: 'charge' }); if (!s.surged) { s.surged = true; s.wave = 0; } }   // Finale: das Licht weckt alle auf
  s.charge = Math.max(0, s.charge + (ok ? wd : -wd * .7));
  if (s.players.every(p => p.down)) { s.status = 'lost'; s.events.push({ k: 'lost' }); }
  else if (s.charge >= s.hold && s.boss && s.boss.hp > 1) {
    s.boss.hp--; s.boss.flash = 1.2; s.boss.cd = 3; s.charge = 0; s.surged = false; s.wave = 3; s.score += 250; s.events.push({ k: 'lance', x: s.boss.x, y: 0, left: s.boss.hp });
    for (const e of s.enemies) s.events.push({ k: 'kill', x: e.x, y: e.y, t: e.t, pts: 0, how: 'win', combo: 0 }); s.enemies = []; s.shots = []; s.spawns = []; s.zones = [];
    scramble(s, s.boss.turns); s.light = trace(map);
  } else if (s.charge >= s.hold) { if (s.boss) { s.boss.hp = 0; s.score += 500; } s.status = 'won'; for (const e of s.enemies) s.events.push({ k: 'kill', x: e.x, y: e.y, t: e.t, pts: 0, how: 'win', combo: 0 }); s.enemies = []; s.shots = []; s.spawns = []; s.zones = []; s.events.push({ k: 'won' }); }
  return s;
}
