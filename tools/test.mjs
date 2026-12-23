// node tools/test.mjs   prueft Karten, Rechenkern und Endlosmodus; ein einfacher Bot spielt jedes Level durch
import assert from 'node:assert/strict';
import { LEVELS } from '../js/levels.js';
import { create, step, parse, trace, solve, solved, solid, turnable, PERKS, DX, DY, STEP } from '../js/sim.js';
import { endless, offer } from '../js/gen.js';

function check(l) {
  const m = parse(l.map); assert(l.map.every(r => r.length === m.w), l.name + ': Zeilen ungleich lang');
  assert(!solved(m, trace(m)), l.name + ': schon geloest'); const s = solve(m); assert(s, l.name + ': unloesbar');
  assert.equal(s.turns.length, l.turns, l.name + ': kuerzeste Loesung'); return s;
}
// Bot: laeuft zum naechsten falschen Spiegel, weicht Gegnern grob aus, dasht in der Not
const cache = new WeakMap();
export function bot(s, n = 0, skill = 1) {
  const p = s.players[n], m = s.map, a = { mx: 0, my: 0 }; if (p.down) return a;
  const key = m.cells.map(c => c.o ?? '').join(''), known = cache.get(m) || cache.set(m, {}).get(m), plan = known[key] ||= solve(m); let goal = -1;
  if (plan && plan.turns.length) goal = plan.turns.reduce((b, i) => { const d = i => Math.hypot(i % m.w + .5 - p.x, (i / m.w | 0) + .5 - p.y); return b < 0 || d(i) < d(b) ? i : b; }, -1);
  if (goal >= 0 && p.near === goal && s.t > 4 * (s.turns + 1) - (s.boss ? 2 * s.turns : 0)) a.turn = true;      // denkt vor jeder Drehung etwa 4 s nach wie ein Mensch
  if (goal >= 0) {
    const dist = new Map(), q = []; for (let d = 0; d < 4; d++) { const x = goal % m.w + DX[d], y = (goal / m.w | 0) + DY[d]; if (!solid(m, x, y)) { dist.set(y * m.w + x, 0); q.push(y * m.w + x); } }
    for (const i of q) for (let d = 0; d < 4; d++) { const x = i % m.w + DX[d], y = (i / m.w | 0) + DY[d], j = y * m.w + x; if (!solid(m, x, y) && !dist.has(j)) { dist.set(j, dist.get(i) + 1); q.push(j); } }
    const cx = Math.floor(p.x), cy = Math.floor(p.y); let b = dist.get(cy * m.w + cx) ?? 99, tx = b ? cx + .5 : goal % m.w + .5, ty = b ? cy + .5 : (goal / m.w | 0) + .5;
    for (let d = 0; d < 4; d++) { const v = dist.get((cy + DY[d]) * m.w + cx + DX[d]); if (v < b) { b = v; tx = cx + DX[d] + .5; ty = cy + DY[d] + .5; } }
    const l = Math.hypot(tx - p.x, ty - p.y) || 1; a.mx = (tx - p.x) / l; a.my = (ty - p.y) / l;
  }
  let close = 9; for (const e of [...s.enemies, ...s.shots, ...s.zones.filter(z => z.left < z.max).map(z => ({ x: z.line === 'x' ? p.x : z.x + .01, y: z.line === 'y' ? p.y : z.y + .01 }))]) { const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy); close = Math.min(close, d); if (d < 2.4) { const k = (2.4 - d) * 1.3 * skill; a.mx += dx / d * k; a.my += dy / d * k; } }
  if (close < 1 && p.dashCd <= 0) a.dash = true;
  return a;
}
function play(l, seed, players = 1, diff = 1, limit = 240) {
  const s = create(l, { seed, players, diff }); let n = 0;
  while (s.status === 'play' && n++ < limit * 60) { step(s, s.players.map((_, i) => bot(s, i)));
    for (const o of [...s.players, ...s.enemies]) { assert(Number.isFinite(o.x + o.y)); assert(!solid(s.map, o.x, o.y), l.name + ': jemand steckt in der Wand'); } }
  return s;
}
for (const l of LEVELS) {
  const { count } = check(l), r = Array.from({ length: 12 }, (_, k) => play(l, k + 1)), won = r.filter(s => s.status === 'won'), side = [0, 2].map(d => Array.from({ length: 6 }, (_, k) => play(l, k + 1, 1, d)).filter(s => s.status === 'won').length);
  assert(won.length, l.name + ': Bot schafft es nie');
  const avg = f => (r.reduce((a, s) => a + f(s), 0) / r.length).toFixed(1);
  console.log(l.name.padEnd(16), 'Drehungen', l.turns, 'Loesungen', String(count).padStart(3), ' Bot gewinnt', won.length + '/12', 'leicht', side[0] + '/6 hart', side[1] + '/6', 'Zeit', avg(s => s.t), 'Treffer', avg(s => s.hits), 'Abschuesse', avg(s => s.kills));
}
{ // Faulpelz: steht nur an einer Stelle. Das darf in keinem Level mit Gegnern gutgehen
  let safeSpots = 0, n = 0, sum = 0; const bad = [];
  for (const l of LEVELS) { if (!Object.keys(l.foes).length) continue; const m = parse(l.map), f = m.cells.map((c, i) => c.t === '.' ? i : -1).filter(i => i >= 0), pick = [f[0], f.at(-1), f.find(i => i % m.w === m.w - 2), f.findLast(i => i % m.w === 1), f[f.length >> 1], f[f.length >> 2]];
    for (const [k, i] of pick.entries()) { const s = create(l, { seed: 70 + k }); Object.assign(s.players[0], { x: i % m.w + .5, y: (i / m.w | 0) + .5 }); let q = 0; while (s.status === 'play' && q++ < 90 * 60) step(s, [{}]); n++; sum += s.t; if (s.status !== 'lost') { safeSpots++; bad.push(l.name); } } }
  console.log(`Faulpelz: ${n - safeSpots} von ${n} Verstecken enden mit Niederlage, im Mittel nach ${(sum / n).toFixed(0)} s`, bad.join(', ')); assert.equal(safeSpots, 0); }
for (let g = 1; g <= 6; g++) for (let n = 0; n < 20; n++) check(endless(n, g));
{ // Endloslaeufe mit zufaelligen Upgrades
  const far = []; for (let r = 1; r <= 6; r++) { let perks = {}, hp, n = 0; for (; n < 25; n++) { const s = create(endless(n, r), { seed: r * 50 + n, perks, hp }); let k = 0; while (s.status === 'play' && k++ < 180 * 60) step(s, [bot(s)]); if (s.status !== 'won') break; const o = offer(n, r, perks, PERKS); if (!o.length) break; perks = { ...perks, [o[r % 3]]: (perks[o[r % 3]] || 0) + 1 }; hp = s.players[0].hp + 1; } far.push(n); } console.log('Endloslauf: Bot kommt bis Raum', far.join(', ')); }
{ const t = performance.now(); for (let n = 0; n < 20; n++) endless(n, 99); console.log('Endlos: 120 Raeume ok, im Mittel', ((performance.now() - t) / 20).toFixed(0), 'ms je Raum'); }
{ // gleiche Eingaben -> gleicher Zustand, auch nach Speichern/Laden mittendrin
  let a = create(LEVELS[23], { seed: 7, players: 2 }), b = create(LEVELS[23], { seed: 7, players: 2 });
  for (let i = 0; i < 1500; i++) { const inp = [bot(a, 0), bot(a, 1)]; if (i % 200 < 60) inp[0].focus = true; if (i === 700) b = JSON.parse(JSON.stringify(b)); step(a, inp); step(b, inp); }
  assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b))); console.log('Deterministisch und speicherbar, 2 Spieler ok; Zustand', JSON.stringify(a).length, 'Zeichen');
}
