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
  hold: 4, reviveT: 2,
};
export const FOES = {
  drone:    { r: .28, hp: .1,  v: 2.2,  pts: 10 },
  saboteur: { r: .26, hp: .1,  v: 2.3,  pts: 25 },
  rammer:   { r: .34, hp: .22, v: 1.7,  pts: 20 },
  shooter:  { r: .3,  hp: .16, v: 1.6,  pts: 20 },
  brute:    { r: .48, hp: 1.8, v: .95,  pts: 60 },
};

/* ---------- Karte ----------
   #  Wand      .  Boden      P  Start
   / \  drehbarer Spiegel     x X  drehbarer Strahlteiler (/ und \)     f F  fester Spiegel (/ und \)
   > v < ^  goldene Quelle    R D L U  blaue Quelle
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
    else { cells.push({ t: '.' }); if (c === 'P') start = [x + .5, y + .5]; }
  }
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

export function create(level, { players = 1, seed = 1, hp = CFG.hp, score = 0 } = {}) {
  const map = parse(level.map), s = {
    map, rng: seed | 0, t: 0, foes: level.foes || {}, iv: level.iv || 4, cap: level.cap || 6, hold: level.hold || CFG.hold,
    players: [], enemies: [], shots: [], spawns: [], nextId: 1, wave: level.delay ?? 3.5,
    charge: 0, surged: false, energy: 1, focus: false, score, combo: 0, comboT: 0, hits: 0, turns: 0, kills: 0, status: 'play', events: [], light: null,
  };
  for (let i = 0; i < players; i++) s.players.push({
    x: map.start[0], y: map.start[1], vx: 0, vy: 0, fx: 0, fy: 1, hp, maxHp: CFG.hp, inv: 1, dash: 0, dashCd: 0, novaCd: 0, lit: false, turnCd: 0, near: -1, down: false, revive: 0,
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
function flow(map, targets) {                                    // Abstand jeder Bodenzelle zum naechsten Ziel
  const dist = new Int16Array(map.w * map.h).fill(9999), q = [];
  for (const i of targets) { dist[i] = 0; q.push(i); }
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % map.w, y = i / map.w | 0;
    for (let d = 0; d < 4; d++) { const a = x + DX[d], b = y + DY[d], j = b * map.w + a; if (!solid(map, a, b) && dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; q.push(j); } } }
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

export function flip(s, i, by) { const c = s.map.cells[i]; c.o = 1 - c.o; s.events.push({ k: 'turn', i, by, x: i % s.map.w + .5, y: (i / s.map.w | 0) + .5 }); }

function kill(s, e, how) {
  e.dead = true; s.kills++; s.combo++; s.comboT = 3.5;
  const pts = FOES[e.t].pts * Math.min(8, 1 + (s.combo - 1 >> 1)); s.score += pts;
  s.energy = Math.min(1, s.energy + CFG.killEnergy);
  s.events.push({ k: 'kill', x: e.x, y: e.y, t: e.t, pts, how, combo: s.combo });
}
function hurt(s, p, from) {
  if (p.inv > 0 || p.down || s.status !== 'play') return false;
  p.hp--; p.inv = 1.5; s.hits++; s.combo = 0;
  const [nx, ny] = norm(p.x - from.x, p.y - from.y); p.vx = nx * 9; p.vy = ny * 9;
  for (const e of s.enemies) if (e.t !== 'brute' && Math.hypot(e.x - p.x, e.y - p.y) < 1.7) { e.stun = Math.max(e.stun, .8); const [a, b] = norm(e.x - p.x, e.y - p.y); e.kx = a * 6; e.ky = b * 6; }
  s.events.push({ k: 'hurt', x: p.x, y: p.y, p: s.players.indexOf(p) });
  if (p.hp <= 0) { p.down = true; p.revive = 0; s.events.push({ k: 'down', x: p.x, y: p.y }); }
  return true;
}
function nova(s, p) {
  p.novaCd = CFG.novaCd; p.lit = false; s.events.push({ k: 'nova', x: p.x, y: p.y });
  for (const e of s.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > CFG.novaR + FOES[e.t].r) continue;
    e.hp -= .6; if (e.hp <= 0) kill(s, e, 'nova'); else { const [a, b] = norm(e.x - p.x, e.y - p.y); e.kx = a * 5; e.ky = b * 5; e.stun = 1; } }
  s.shots = s.shots.filter(b => Math.hypot(b.x - p.x, b.y - p.y) > CFG.novaR);
}
function pickType(s) {
  const list = Object.entries(s.foes).filter(([t]) => t !== 'brute' && t !== 'saboteur' || s.enemies.filter(e => e.t === t).length < (t === 'brute' ? 1 : 2));
  let sum = list.reduce((a, [, w]) => a + w, 0) * rnd(s); for (const [t, w] of list) if ((sum -= w) <= 0) return t; return null;
}

/* ---------- Ein Zeitschritt ----------
   inputs[i] = { mx, my: Richtung -1..1, dash, turn: nur im Moment des Drueckens wahr, focus: solange gehalten } */
export function step(s, inputs, dt = STEP) {
  s.events = [];
  if (s.status !== 'play') return s;
  const map = s.map, alive = s.players.filter(p => !p.down);
  const want = s.players.some((p, i) => !p.down && inputs[i] && inputs[i].focus);
  const was = s.focus; s.focus = want && s.energy > (was ? 0 : .12);
  if (s.focus !== was) s.events.push({ k: s.focus ? 'focus' : 'unfocus' });
  s.energy = Math.max(0, Math.min(1, s.energy + (s.focus ? -CFG.drain : CFG.regen) * dt));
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
    if (a.dash && p.dashCd <= 0 && p.dash <= 0) { p.dash = CFG.dashT; p.dashCd = CFG.dashCd; p.lit = false; s.events.push({ k: 'dash', x: p.x, y: p.y, p: n }); }
    if (p.dash > 0) {
      p.dash -= pd; p.vx = p.fx * CFG.dashV; p.vy = p.fy * CFG.dashV; p.inv = Math.max(p.inv, .12);
      if (p.novaCd <= 0 && inBeam(s, p.x, p.y, .3)) p.lit = true;
      if (p.dash <= 0) { p.vx = p.fx * CFG.speed; p.vy = p.fy * CFG.speed; }
    } else { const k = 1 - Math.exp(-14 * pd); p.vx += (mx * CFG.speed - p.vx) * k; p.vy += (my * CFG.speed - p.vy) * k; }
    move(map, p, CFG.playerR, p.vx * pd, p.vy * pd);
    if (p.lit && p.dash <= 0) nova(s, p);
    p.near = -1; let bd = CFG.reach;
    for (let i = 0; i < map.cells.length; i++) if (turnable(map.cells[i])) { const d = Math.hypot(i % map.w + .5 - p.x - p.fx * .25, (i / map.w | 0) + .5 - p.y - p.fy * .25); if (d < bd) { bd = d; p.near = i; } }
    if (a.turn && p.turnCd <= 0 && p.near >= 0) { p.turnCd = CFG.turnCd; s.turns++; flip(s, p.near, n); }
  });

  // Licht (Kolosse schlucken es)
  let block = null; for (const e of s.enemies) if (e.t === 'brute') (block ||= {})[Math.floor(e.y) * map.w + Math.floor(e.x)] = 1;
  s.light = trace(map, -1, block);

  // Nachschub
  const charging = s.charge > 0;
  s.wave -= wd * (charging ? 2.4 : 1);
  if (s.wave <= 0) {
    s.wave = s.iv * (.75 + rnd(s) * .5);
    const t = s.enemies.length + s.spawns.length < s.cap + (s.players.length - 1) * 3 ? pickType(s) : null;
    if (t) for (let k = 0; k < 30; k++) {
      const x = 1.5 + Math.floor(rnd(s) * (map.w - 2)), y = 1.5 + Math.floor(rnd(s) * (map.h - 2));
      if (solid(map, x, y) || alive.some(p => Math.hypot(p.x - x, p.y - y) < 3.2) || inBeam(s, x, y, .8)) continue;
      s.spawns.push({ x, y, t, left: charging ? .8 : 1.1 }); s.events.push({ k: 'warn', x, y }); break;
    }
  }
  for (const q of s.spawns) if ((q.left -= wd) <= 0) { s.enemies.push({ id: s.nextId++, t: q.t, x: q.x, y: q.y, hp: FOES[q.t].hp, stun: .2, kx: 0, ky: 0, m: '', mt: 0, cd: 1 + rnd(s), dx: 0, dy: 0, goal: -1 }); s.events.push({ k: 'spawn', x: q.x, y: q.y }); }
  s.spawns = s.spawns.filter(q => q.left > 0);

  // Gegner
  const live = s.players.filter(p => !p.down);
  const field = live.length ? flow(map, live.map(p => Math.floor(p.y) * map.w + Math.floor(p.x))) : null;
  for (const e of s.enemies) {
    const F = FOES[e.t]; let vx = 0, vy = 0;
    const p = live.reduce((b, q) => !b || Math.hypot(q.x - e.x, q.y - e.y) < Math.hypot(b.x - e.x, b.y - e.y) ? q : b, null);
    if (e.kx || e.ky) { move(map, e, F.r, e.kx * wd, e.ky * wd); const k = Math.exp(-7 * wd); e.kx *= k; e.ky *= k; if (Math.abs(e.kx) + Math.abs(e.ky) < .1) e.kx = e.ky = 0; }
    if (e.stun > 0) { e.stun -= wd; e.m = ''; }
    else if (p) {
      const d = Math.hypot(p.x - e.x, p.y - e.y), see = d < 7 && sight(map, e, p), direct = norm(p.x - e.x, p.y - e.y), go = d < 1.2 || see && d < 2.5 ? direct : steer(map, field, e);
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
        if (p.dash > 0 && e.t !== 'brute') { if (e.t === 'saboteur') kill(s, e, 'dash'); else { e.stun = 1.4; e.kx = p.fx * 9; e.ky = p.fy * 9; s.events.push({ k: 'bump', x: e.x, y: e.y }); } }
        else if (e.stun <= 0) hurt(s, p, e);
      }
    }
    for (const o of s.enemies) if (o !== e) { const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), m = F.r + FOES[o.t].r; if (d < m && d > 1e-4) { vx += dx / d * .9; vy += dy / d * .9; } }
    if (e.m !== 'ram') move(map, e, F.r, vx * F.v * wd, vy * F.v * wd);
    if (vx || vy) { e.dx = e.m === 'wind' ? e.dx : vx; e.dy = e.m === 'wind' ? e.dy : vy; }
    e.burn = !e.dead && inBeam(s, e.x, e.y, F.r + .08);
    if (e.burn && (e.hp -= wd) <= 0) kill(s, e, 'beam');
  }
  s.enemies = s.enemies.filter(e => !e.dead);

  for (const b of s.shots) { b.x += b.vx * wd; b.y += b.vy * wd; b.left -= wd; if (solid(map, b.x, b.y)) b.left = 0; for (const p of live) if (Math.hypot(p.x - b.x, p.y - b.y) < CFG.playerR + .13 && hurt(s, p, { x: b.x - b.vx, y: b.y - b.vy })) b.left = 0; }
  s.shots = s.shots.filter(b => b.left > 0);

  // Kristalle laden, Ende pruefen
  const ok = solved(map, s.light);
  if (ok && !s.charge) { s.events.push({ k: 'charge' }); if (!s.surged) { s.surged = true; s.wave = 0; } }   // Finale: das Licht weckt alle auf
  s.charge = Math.max(0, s.charge + (ok ? wd : -wd * .7));
  if (s.players.every(p => p.down)) { s.status = 'lost'; s.events.push({ k: 'lost' }); }
  else if (s.charge >= s.hold) { s.status = 'won'; for (const e of s.enemies) s.events.push({ k: 'kill', x: e.x, y: e.y, t: e.t, pts: 0, how: 'win', combo: 0 }); s.enemies = []; s.shots = []; s.spawns = []; s.events.push({ k: 'won' }); }
  return s;
}
