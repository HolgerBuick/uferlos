// Die Stadt: Regeln fuer das grosse Spiel ueber viele Daecher. Wie sim.js ohne Browser, Uhr und fremden Zufall; Zustand ist reines JSON.
// Raetseldaecher sind friedlich. Kampfdaecher schliessen sich, bis alle Wellen besiegt sind. Wer faellt, steht am letzten Leuchtfeuer wieder auf.
import { DX, DY, DIFF, turnable, trace, solid, move, flow, steer, norm, sight, rnd, inBeam, litCells, solve, modsOf } from './sim.js';

export const RULE = { r: .3, speed: 5.4, hp: 6, reach: 1.7, dashV: 17, dashT: .17, dashCd: .8, range: 6.5, fire: .42, ammo: 6, regen: .9, idle: 6, bolt: 15, inv: 1.6 };
export const FOE = { drone: { r: .3, hp: 2, v: 2, pts: 10 }, rammer: { r: .36, hp: 3, v: 1.7, pts: 20 }, shooter: { r: .32, hp: 3, v: 1.6, pts: 20 }, twin: { r: .34, hp: 3, v: 1.8, pts: 15 }, mite: { r: .22, hp: 1, v: 2.5, pts: 8 }, brute: { r: .5, hp: 11, v: 1, pts: 60 } };
const CH = { '/': ['m', 0], '\\': ['m', 1], x: ['s', 0], X: ['s', 1], f: ['f', 0], F: ['f', 1], g: ['r', 1], b: ['r', 2], w: ['r', 3], '>': ['e', 0, 1], v: ['e', 1, 1], '<': ['e', 2, 1], '^': ['e', 3, 1], R: ['e', 0, 2], D: ['e', 1, 2], L: ['e', 2, 2], U: ['e', 3, 2] };

export function createCity(d, { diff = 1, seed = 1, saved = null } = {}) {
  const cells = Array.from({ length: d.w * d.h }, () => ({ t: ' ' }));
  d.roofs.forEach((q, r) => q.rows.forEach((row, b) => [...row].forEach((c, a) => {
    const k = CH[c], o = { r }; if (c === '#') o.t = '#'; else if (c === '1' || c === '2') { o.t = 'o'; o.n = +c; } else if (k) { o.t = k[0]; if (k[0] === 'e') { o.d = k[1]; o.c = k[2]; } else if (k[0] === 'r') o.c = k[1]; else o.o = k[1]; } else o.t = '.';
    if (o.t === '#' && a && b && a < row.length - 1 && b < q.rows.length - 1) o.in = 1; cells[(q.y + b) * d.w + q.x + a] = o;
  })));
  cells.forEach((c, i) => { if (c.t === 'o') c.to = cells.findIndex((q, j) => j !== i && q.t === 'o' && q.n === c.n && q.r === c.r); });
  const links = d.links.map((l, n) => { for (const i of l.cells) cells[i] = { t: 'b', l: n, open: 0 }; for (const [i, r] of l.gates) cells[i] = { t: 'g', l: n, r, open: 0 }; return { ...l, open: false }; });
  const df = DIFF[diff], hp = RULE.hp + df.hp, a = d.roofs[0], at = [a.x + a.rows[0].length / 2, a.y + a.rows.length / 2];
  const s = { mode: 'city', map: { w: d.w, h: d.h, cells }, world: d.world, roofs: d.roofs.map(q => ({ x: q.x, y: q.y, w: q.rows[0].length, h: q.rows.length, z: q.z, type: q.type, tip: q.tip, name: q.name, waves: q.waves || [], done: false, k: 0, wave: -1, seen: false })), links, rng: seed | 0, df, t: 0,
    players: [{ x: at[0], y: at[1], vx: 0, vy: 0, fx: 0, fy: -1, hp, maxHp: hp, inv: 1, dash: 0, dashCd: 0, novaCd: 0, lit: false, turnCd: 0, near: -1, down: false, revive: 0, shield: 0, orbA: 0, orbCd: [0, 0, 0], ammo: RULE.ammo, fireCd: 0, inLight: false, idle: 0, ax: 0, ay: 0 }],
    enemies: [], shots: [], bolts: [], spawns: [], zones: [], drops: [], flies: d.flies.map(([x, y]) => ({ x, y, got: false })), nextId: 1, save: { x: at[0], y: at[1], r: 0 }, here: 0, fall: 0, falls: 0, tower: 9,
    charge: 0, hold: 1, energy: 1, focus: false, score: 0, combo: 0, comboT: 0, hits: 0, turns: 0, kills: 0, mod: modsOf(), boss: null, status: 'play', events: [], light: null };
  relight(s); finish(s, 0);
  if (saved) { for (const r of saved.done) if (r && s.roofs[r]) { finish(s, r); s.roofs[r].seen = true; } for (const i of saved.flies) if (s.flies[i]) s.flies[i].got = true; const p = s.players[0], [x, y] = spot(s, saved.r || 0); Object.assign(p, { x, y, hp }); s.save = { x, y, r: saved.r || 0 }; s.here = saved.r || 0; s.score = saved.score || 0; s.t = saved.t || 0; s.falls = saved.falls || 0; }
  s.events = []; return s;
}
export const snapshot = s => ({ done: s.roofs.flatMap((q, i) => q.done ? [i] : []), flies: s.flies.flatMap((f, i) => f.got ? [i] : []), r: s.save.r, score: s.score, t: Math.round(s.t), falls: s.falls });
export function spot(s, r) { const q = s.roofs[r], mx = q.x + q.w / 2, my = q.y + q.h / 2; let b = null, bd = 1e9; for (let y = q.y + 2; y < q.y + q.h - 2; y++) for (let x = q.x + 2; x < q.x + q.w - 2; x++) if (!solid(s.map, x, y)) { const d = Math.hypot(x + .5 - mx, y + .5 - my); if (d < bd) { bd = d; b = [x + .5, y + .5]; } } return b; }
// Naechster Schritt des kuerzesten Wegs zum Ziel, fuer den Wegweiser
export function way(s) { const g = goalRoof(s), p = s.players[0]; if (g < 0 || s.here === g && s.roofs[g].type !== 'garden') return null; const W = s.map.w, [tx, ty] = spot(s, g), f = flow(s.map, [Math.floor(ty) * W + Math.floor(tx)]); let x = Math.floor(p.x), y = Math.floor(p.y); if (f[y * W + x] >= 9999) return null; for (let k = 0; k < 6; k++) { let b = null; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (f[(y + c) * W + x + a] < f[y * W + x]) b = [x + a, y + c]; if (!b) break; [x, y] = b; } return [x + .5 - p.x, y + .5 - p.y]; }
const cell = (s, x, y) => s.map.cells[Math.floor(y) * s.map.w + Math.floor(x)];
export function ground(s, x, y) {                                // Bodenhoehe: Dach, oder auf Bruecke/Treppe dazwischen
  if (s.mode !== 'city') return 0; const c = cell(s, x, y); if (!c) return 0; if (c.t !== 'b') return c.r === undefined ? 0 : s.roofs[c.r].z;
  const l = s.links[c.l], k = Math.max(0, Math.min(1, ((l.ax === 'x' ? x : y) - l.p0) / (l.p1 - l.p0))); return l.z0 + (l.z1 - l.z0) * k;
}
function relight(s) { s.light = trace(s.map); s.map.cells.forEach((c, i) => { if (c.t === 'r' && s.roofs[c.r].done) s.light.hits[i] = c.c; }); }
function gates(s) { const lock = s.roofs.findIndex(r => r.type === 'fight' && r.wave >= 0 && !r.done); s.links.forEach((l, n) => { for (const i of l.cells) s.map.cells[i].open = l.open ? 1 : 0; for (const [i] of l.gates) s.map.cells[i].open = l.open && l.a !== lock && l.b !== lock ? 1 : 0; }); s.lock = lock; }
function finish(s, r) {
  const q = s.roofs[r]; if (q.done) return; q.done = true; s.links.forEach((l, n) => { if (l.a === r) { l.open = true; s.events.push({ k: 'bridge', n }); } }); gates(s); relight(s);
  s.save = { x: s.players[0].x, y: s.players[0].y, r }; if (q.type !== 'start') { const p = s.players[0]; p.hp = Math.min(p.maxHp, p.hp + 2); s.score += 200; s.events.push({ k: 'roof', r, type: q.type, x: q.x + q.w / 2, y: q.y + q.h / 2 }); }
  if (q.type === 'tower') { s.status = 'won'; for (const e of s.enemies) s.events.push({ k: 'kill', x: e.x, y: e.y, t: e.t, pts: 0, how: 'win', combo: 0 }); s.enemies = []; s.shots = []; s.zones = []; s.spawns = []; s.events.push({ k: 'won' }); }
}
// Ein einzelnes Dach als eigene kleine Karte (fuer Tipps und Tests)
export function roofMap(s, r) { const q = s.roofs[r], cells = []; for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const c = { ...s.map.cells[(q.y + y) * s.map.w + q.x + x] }; if (c.t === 'g') c.t = '#'; if (c.t === 'o') c.to = ((c.to / s.map.w | 0) - q.y) * q.w + c.to % s.map.w - q.x; cells.push(c); } return { w: q.w, h: q.h, cells }; }
export function hintRoof(s, r) { const q = s.roofs[r], v = solve(roofMap(s, r)); return v ? v.turns.map(i => (q.y + (i / q.w | 0)) * s.map.w + q.x + i % q.w) : []; }
export function goalRoof(s) { let g = -1; s.roofs.forEach((q, r) => { if (g < 0 && !q.done && q.type !== 'garden' && s.links.some(l => l.b === r && l.open)) g = r; }); return g; }

function kill(s, e, how) { e.dead = true; s.kills++; s.combo++; s.comboT = 3; const pts = Math.round(FOE[e.t].pts * Math.min(5, 1 + (s.combo - 1 >> 1)) * s.df.pts); s.score += pts; s.events.push({ k: 'kill', x: e.x, y: e.y, t: e.t, pts, how, combo: s.combo });
  if (e.t === 'twin') for (const k of [-1, 1]) s.born.push(foe(s, 'mite', e.x + k * .12, e.y, k * 5)); if (rnd(s) < .1 && s.players[0].hp < s.players[0].maxHp) s.drops.push({ x: e.x, y: e.y, t: 'heart', left: 12 }); }
function foe(s, t, x, y, kx = 0) { return { id: s.nextId++, t, x, y, hp: FOE[t].hp, stun: .5, kx, ky: 0, m: '', mt: 0, cd: .6 + rnd(s), dx: 0, dy: 1, goal: -1, wait: 0, guard: 0, bump: 0, hit: 0 }; }
function hurt(s, p, x, y) { if (p.inv > 0 || p.down || s.status !== 'play') return false; p.hp--; p.inv = RULE.inv; s.hits++; s.combo = 0; const [a, b] = norm(p.x - x, p.y - y); p.kx = a * 7; p.ky = b * 7; s.events.push({ k: 'hurt', x: p.x, y: p.y, p: 0 }); if (p.hp <= 0) { p.down = true; s.fall = 1.4; s.falls++; s.events.push({ k: 'down', x: p.x, y: p.y }); } return true; }
function spawn(s, q, list) {
  const p = s.players[0]; if (s.df.pts > 1) list = [...list, list[0]]; for (const t of list) for (let k = 0; k < 60; k++) { const x = q.x + 1.5 + Math.floor(rnd(s) * (q.w - 2)), y = q.y + 1.5 + Math.floor(rnd(s) * (q.h - 2)); if (solid(s.map, x, y) || Math.hypot(p.x - x, p.y - y) < 3.6 || inBeam(s, x, y, .7) || s.spawns.some(z => Math.hypot(z.x - x, z.y - y) < 1.2)) continue; s.spawns.push({ x, y, t, left: 1.2 + rnd(s) * .5 }); s.events.push({ k: 'warn', x, y }); break; }
}

export function stepCity(s, inputs, dt) {
  s.events = []; s.born = []; if (s.status !== 'play') return s; const map = s.map, p = s.players[0], a = inputs[0] || {}; s.t += dt; s.focus = false; s.look = !!a.focus; if (s.comboT > 0 && (s.comboT -= dt) <= 0) s.combo = 0;
  if (p.down) {
    if ((s.fall -= dt) <= 0) { Object.assign(p, { down: false, hp: p.maxHp, x: s.save.x, y: s.save.y, vx: 0, vy: 0, kx: 0, ky: 0, inv: 2, ammo: RULE.ammo, dash: 0 }); s.enemies = []; s.shots = []; s.bolts = []; s.spawns = []; s.zones = []; for (const q of s.roofs) if (!q.done) q.wave = -1; s.tower = 9; gates(s); s.events.push({ k: 'revive', x: p.x, y: p.y }); }
    return s;
  }
  // Figur: Eingabe wirkt sofort, ohne Traegheit
  for (const k of ['inv', 'dashCd', 'turnCd', 'fireCd']) p[k] = Math.max(0, p[k] - dt); let mx = a.mx || 0, my = a.my || 0; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } if (l > .05) { p.fx = mx / Math.min(1, l); p.fy = my / Math.min(1, l); }
  if (a.dash && p.dashCd <= 0 && p.dash <= 0) { p.dash = RULE.dashT; p.dashCd = RULE.dashCd; s.events.push({ k: 'dash', x: p.x, y: p.y, p: 0 }); }
  if (p.dash > 0) { p.dash -= dt; p.vx = p.fx * RULE.dashV; p.vy = p.fy * RULE.dashV; p.inv = Math.max(p.inv, .15); } else { p.vx = mx * RULE.speed; p.vy = my * RULE.speed; }
  const kd = Math.exp(-9 * dt); p.kx = (p.kx || 0) * kd; p.ky = (p.ky || 0) * kd; move(map, p, RULE.r, (p.vx + p.kx) * dt, (p.vy + p.ky) * dt);
  p.near = -1; let bd = RULE.reach; const cx = Math.floor(p.x), cy = Math.floor(p.y); for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) { const c = map.cells[y * map.w + x]; if (!c || !turnable(c)) continue; const d = Math.hypot(x + .5 - p.x - p.fx * .25, y + .5 - p.y - p.fy * .25); if (d < bd) { bd = d; p.near = y * map.w + x; } }
  if (a.turn && p.near >= 0 && p.turnCd <= 0) { const c = map.cells[p.near]; c.o = 1 - c.o; p.turnCd = .15; s.turns++; s.events.push({ k: 'turn', i: p.near, by: 0, x: p.near % map.w + .5, y: (p.near / map.w | 0) + .5 }); relight(s); }
  // Licht: Wer hineinlaeuft, fuellt die Laterne
  const inL = inBeam(s, p.x, p.y, .35); if (inL && !p.inLight && p.ammo < RULE.ammo - .5) { p.ammo = RULE.ammo; s.events.push({ k: 'fill', x: p.x, y: p.y }); } p.inLight = inL; const go = Math.hypot(p.vx, p.vy) > 1; if (go) p.ammo = Math.min(RULE.ammo, p.ammo + RULE.regen * dt);          // laedt nur in Bewegung
  if (Math.hypot(p.x - p.ax, p.y - p.ay) > 1.5 || !s.enemies.length) { p.ax = p.x; p.ay = p.y; p.idle = 0; } else if ((p.idle += dt) > RULE.idle) { p.idle -= 1.8; s.zones.push({ x: p.x, y: p.y, r: 1.3, left: 1.1, max: 1.1, line: '' }); s.events.push({ k: 'hunt', x: p.x, y: p.y }); }
  s.energy = p.ammo / RULE.ammo;
  // Daecher
  const c = cell(s, p.x, p.y); if (c.t === '.' && c.r !== undefined) { const r = c.r, q = s.roofs[r], deep = p.x > q.x + 1.6 && p.y > q.y + 1.6 && p.x < q.x + q.w - 1.6 && p.y < q.y + q.h - 1.6; if (deep) { s.here = r; if (!q.seen) { q.seen = true; s.events.push({ k: 'enter', r }); } if (q.type === 'garden') finish(s, r); if (q.type === 'fight' && !q.done && q.wave < 0) { q.wave = 0; s.save = { x: s.save.x, y: s.save.y, r: s.save.r }; gates(s); s.events.push({ k: 'lock', r }); spawn(s, q, q.waves[0]); } } }
  const q = s.roofs[s.here]; s.charge = 0;
  if ((q.type === 'puzzle' || q.type === 'tower') && !q.done) {
    let ok = true; for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) { const i = y * map.w + x, k = map.cells[i]; if (k.t === 'r' && (s.light.hits[i] || 0) !== k.c) ok = false; }
    if (ok && !q.k) s.events.push({ k: 'charge' }); q.k = ok ? q.k + dt : 0; s.charge = q.k; s.hold = q.type === 'tower' ? 3 : 1.1; if (q.k >= s.hold) finish(s, s.here);
    else if (q.type === 'tower' && q.waves.length && (s.tower -= dt) <= 0) { s.tower = 13 * s.df.iv; if (s.enemies.length < 3) spawn(s, q, q.waves[Math.floor(rnd(s) * q.waves.length)]); }
  }
  if (q.type === 'fight' && q.wave >= 0 && !q.done && !s.enemies.length && !s.spawns.length) { if (++q.wave < q.waves.length) { s.events.push({ k: 'wave', n: q.wave + 1, of: q.waves.length }); spawn(s, q, q.waves[q.wave]); } else finish(s, s.here); }
  if (s.status !== 'play') return s;
  for (const z of s.spawns) if ((z.left -= dt) <= 0) { s.enemies.push(foe(s, z.t, z.x, z.y)); s.events.push({ k: 'spawn', x: z.x, y: z.y }); } s.spawns = s.spawns.filter(z => z.left > 0);

  // Die Laterne schiesst von selbst auf den naechsten sichtbaren Gegner
  if (p.fireCd <= 0 && p.ammo >= 1 && p.dash <= 0) { let t = null, bd = RULE.range; for (const e of s.enemies) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd && sight(map, p, e)) { bd = d; t = e; } } if (t) { const [x, y] = norm(t.x - p.x, t.y - p.y); p.ammo--; p.fireCd = RULE.fire; s.bolts.push({ x: p.x + x * .3, y: p.y + y * .3, vx: x * RULE.bolt, vy: y * RULE.bolt, left: .6 }); s.events.push({ k: 'bolt', x: p.x, y: p.y }); } }
  for (const b of s.bolts) { b.x += b.vx * dt; b.y += b.vy * dt; b.left -= dt; if (solid(map, b.x, b.y)) b.left = 0; for (const e of s.enemies) if (!e.dead && b.left > 0 && Math.hypot(e.x - b.x, e.y - b.y) < FOE[e.t].r + .16) { b.left = 0; e.hp--; e.hit = .12; if (e.t !== 'brute') { e.kx += b.vx * .16; e.ky += b.vy * .16; } if (e.hp <= 0) kill(s, e, 'bolt'); else s.events.push({ k: 'bump', x: e.x, y: e.y }); } } s.bolts = s.bolts.filter(b => b.left > 0);

  // Gegner. Schaden gibt es nur durch angekuendigte Angriffe, nie durch blosse Beruehrung
  if (s.enemies.length) {
    const lit = litCells(s), here = Math.floor(p.y) * map.w + Math.floor(p.x), all = flow(map, [here]), safe = lit[here] ? all : flow(map, [here], lit);
    for (const e of s.enemies) {
      if (e.dead) continue; const F = FOE[e.t]; let vx = 0, vy = 0; const v = F.v * s.df.v; e.hit = Math.max(0, e.hit - dt);
      if (e.kx || e.ky) { move(map, e, F.r, e.kx * dt, e.ky * dt); e.kx *= kd; e.ky *= kd; if (Math.abs(e.kx) + Math.abs(e.ky) < .1) e.kx = e.ky = 0; }
      const d = Math.hypot(p.x - e.x, p.y - e.y), dir = norm(p.x - e.x, p.y - e.y), see = d < 8 && sight(map, e, p), i = Math.floor(e.y) * map.w + Math.floor(e.x), go = see && d < 2 ? dir : steer(map, safe[i] < 9999 ? safe : all, e); e.cd -= dt; e.mt -= dt;
      if (e.stun > 0) { e.stun -= dt; if (e.m !== 'ram') e.m = ''; }
      else if (e.m === 'wind') { if (e.mt <= 0) { if (e.t === 'shooter') { e.m = ''; e.cd = 2.4; s.shots.push({ x: e.x, y: e.y, vx: dir[0] * 4.2, vy: dir[1] * 4.2, left: 4 }); s.events.push({ k: 'shot', x: e.x, y: e.y }); } else if (e.t === 'brute') { e.m = ''; e.cd = 2.6; e.stun = .5; } else { e.m = 'ram'; e.mt = e.t === 'rammer' ? .6 : .26; s.events.push({ k: 'ram', x: e.x, y: e.y }); } } }
      else if (e.m === 'ram') { const V = e.t === 'rammer' ? 9.5 : 7; const wall = move(map, e, F.r, e.dx * V * dt, e.dy * V * dt); if (Math.hypot(p.x - e.x, p.y - e.y) < F.r + RULE.r) hurt(s, p, e.x, e.y); if (wall || e.mt <= 0) { e.m = ''; e.stun = e.t === 'rammer' ? 1.3 : .8; e.cd = 1; } }
      else {
        const reach = { rammer: 5.5, shooter: 7, brute: 2.1 }[e.t] || 1.7;
        if (see && d < reach && e.cd <= 0) { e.m = 'wind'; e.mt = { rammer: .85, shooter: .8, brute: 1 }[e.t] || .6; [e.dx, e.dy] = dir; if (e.t === 'brute') { s.zones.push({ x: e.x, y: e.y, r: 2, left: 1, max: 1, line: '' }); s.events.push({ k: 'zone', x: e.x, y: e.y }); } else s.events.push({ k: 'wind', x: e.x, y: e.y }); }
        else if (e.t === 'shooter' && see) { if (d > 5.5) [vx, vy] = go; else if (d < 3.5) [vx, vy] = [-dir[0], -dir[1]]; } else if (d > .9) [vx, vy] = go;
      }
      for (const o of s.enemies) if (o !== e) { const ox = e.x - o.x, oy = e.y - o.y, q = Math.hypot(ox, oy), m = F.r + FOE[o.t].r + .25; if (q < m && q > 1e-4) { vx += ox / q * .8; vy += oy / q * .8; } }
      const n = Math.hypot(vx, vy); if (n > 0 && !inBeam(s, e.x, e.y, F.r + .08) && inBeam(s, e.x + vx / n * .3, e.y + vy / n * .3, F.r + .1)) vx = vy = 0;          // ins Licht geht keiner freiwillig
      if (e.m !== 'ram') move(map, e, F.r, vx * v * dt, vy * v * dt); if ((vx || vy) && e.m !== 'wind') { e.dx = vx; e.dy = vy; }
      e.burn = inBeam(s, e.x, e.y, F.r + .05); if (!e.dead && e.burn && (e.hp -= 9 * dt) <= 0) kill(s, e, 'beam');
    }
  }
  s.enemies = s.enemies.filter(e => !e.dead).concat(s.born); s.born = [];
  for (const b of s.shots) { b.x += b.vx * dt; b.y += b.vy * dt; b.left -= dt; if (solid(map, b.x, b.y)) b.left = 0; if (b.left > 0 && Math.hypot(p.x - b.x, p.y - b.y) < RULE.r + .13) { if (hurt(s, p, b.x - b.vx, b.y - b.vy)) b.left = 0; } } s.shots = s.shots.filter(b => b.left > 0);
  for (const z of s.zones) if ((z.left -= dt) <= 0) { s.events.push({ k: 'boom', x: z.x, y: z.y, r: z.r }); if (Math.hypot(p.x - z.x, p.y - z.y) < z.r + .1) hurt(s, p, z.x, z.y + .01); } s.zones = s.zones.filter(z => z.left > 0);
  for (const h of s.drops) { h.left -= dt; if (Math.hypot(p.x - h.x, p.y - h.y) < .8) { h.left = 0; p.hp = Math.min(p.maxHp, p.hp + 1); s.events.push({ k: 'pick', t: 'heart', x: p.x, y: p.y }); } } s.drops = s.drops.filter(h => h.left > 0);
  for (const f of s.flies) if (!f.got && Math.hypot(p.x - f.x, p.y - f.y) < .9) { f.got = true; s.score += 50; s.events.push({ k: 'fly', x: f.x, y: f.y }); }
  return s;
}
