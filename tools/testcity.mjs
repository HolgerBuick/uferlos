// Spielt jedes Stadtviertel mit einem Bot durch.  node tools/testcity.mjs [Viertel]
import assert from 'node:assert/strict';
import { DISTRICTS } from '../js/districts.js';
import { createCity, stepCity, hintRoof, goalRoof, RULE } from '../js/city.js';
import { flow, solid, sight } from '../js/sim.js';
const only = process.argv[2];
function dirTo(s, tx, ty) { // Richtung auf dem kuerzesten Weg
  const p = s.players[0], W = s.map.w, f = flow(s.map, [Math.floor(ty) * W + Math.floor(tx)]), x = Math.floor(p.x), y = Math.floor(p.y); let b = f[y * W + x], g = null;
  for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = (y + c) * W + x + a; if (!solid(s.map, x + a, y + c) && f[i] < b) { b = f[i]; g = [x + a + .5, y + c + .5]; } }
  if (!g) g = [tx, ty]; const l = Math.hypot(g[0] - p.x, g[1] - p.y) || 1; return { mx: (g[0] - p.x) / l, my: (g[1] - p.y) / l };
}
function play(d, diff, seed, skill) {
  const s = createCity(d, { diff, seed }), W = s.map.w; let q = 0, plan = null, planR = -1, think = 0, fights = 0;
  while (s.status === 'play' && q++ < 60 * 60 * 15) {
    const p = s.players[0], g = goalRoof(s); let a = {};
    if (p.down) { stepCity(s, [{}], 1 / 60); continue; }
    const danger = s.enemies.find(e => (e.m === 'wind' && e.mt < .35 || e.m === 'ram') && Math.hypot(e.x - p.x, e.y - p.y) < 5) || s.zones.find(z => Math.hypot(z.x - p.x, z.y - p.y) < z.r + .5) || s.shots.find(b => Math.hypot(b.x - p.x, b.y - p.y) < 2);
    if (danger && skill) { const l = Math.hypot(p.x - danger.x, p.y - danger.y) || 1, x = (p.x - danger.x) / l, y = (p.y - danger.y) / l; a = danger.r ? { mx: x, my: y } : { mx: -y, my: x }; if (q % 100 < skill) a.dash = true; }
    else if (s.enemies.length || s.spawns.length) { const e = s.enemies.slice().sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y) - Math.hypot(v.x - p.x, v.y - p.y))[0]; if (e) { const l = Math.hypot(e.x - p.x, e.y - p.y); if (l > 5.5 || !sight(s.map, p, e)) a = dirTo(s, e.x, e.y); else if (l < 3.2) a = { mx: (p.x - e.x) / l * .9 - (p.y - e.y) / l * .5, my: (p.y - e.y) / l * .9 + (p.x - e.x) / l * .5 }; else { const o = q % 400 < 200 ? .7 : -.7; a = { mx: -(p.y - e.y) / l * o, my: (p.x - e.x) / l * o }; }; } }
    else if (g >= 0) { const r = s.roofs[g];
      if (p.here === g && (r.type === 'puzzle' || r.type === 'tower')) { if (planR !== g) { plan = hintRoof(s, g); planR = g; assert.ok(plan.length, r.name + ': unloesbar'); }
        if (plan.length) { const i = plan[0]; if (p.near === i && p.turnCd <= 0) { a.turn = true; plan.shift(); } else { const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [i % W + x, (i / W | 0) + y]).filter(([x, y]) => !solid(s.map, x, y)); let best = o[0], f = 1e9; for (const c of o) { const l = Math.hypot(c[0] + .5 - p.x, c[1] + .5 - p.y); if (l < f) { f = l; best = c; } } a = f > .25 ? dirTo(s, best[0] + .5, best[1] + .5) : { mx: (i % W + .5 - p.x) * .3, my: ((i / W | 0) + .5 - p.y) * .3 }; } } }
      else { let c = null, bd = 1e9; for (let y = r.y + 2; y < r.y + r.h - 2; y++) for (let x = r.x + 2; x < r.x + r.w - 2; x++) if (!solid(s.map, x, y)) { const l = Math.hypot(x - r.x - r.w / 2, y - r.y - r.h / 2); if (l < bd) { bd = l; c = [x + .5, y + .5]; } } a = dirTo(s, ...c); } }
    stepCity(s, [a], 1 / 60); assert.ok(!solid(s.map, p.x, p.y), 'Figur steckt in der Wand');
  }
  return s;
}
for (const [n, d] of DISTRICTS.entries()) { if (only !== undefined && +only !== n) continue;
  // Erreichbar: alle Daecher haengen zusammen, jede Bruecke geht auf beiden Seiten in freie Felder
  const all = createCity(d); all.links.forEach(l => { l.cells.forEach(i => all.map.cells[i].open = 1); l.gates.forEach(([i]) => all.map.cells[i].open = 1); }); const f = flow(all.map, [Math.floor(all.players[0].y) * d.w + Math.floor(all.players[0].x)]); for (const r of d.roofs) for (let y = 0; y < r.rows.length; y++) for (let x = 0; x < r.rows[0].length; x++) if (r.rows[y][x] === '.') assert.ok(f[(r.y + y) * d.w + r.x + x] < 9999, d.name + ' ' + r.name + ': Feld nicht erreichbar'); for (const [x, y] of d.flies) assert.ok(f[Math.floor(y) * d.w + Math.floor(x)] < 9999);
  for (const [diff, skill, label] of [[1, 60, 'normal, geuebt'], [1, 0, 'normal, weicht nie aus'], [0, 0, 'leicht, weicht nie aus'], [2, 60, 'schwer, geuebt']]) { const o = [1, 2, 3].map(k => play(d, diff, k, skill)); console.log(d.name.padEnd(15), label.padEnd(24), 'geschafft', o.filter(s => s.status === 'won').length + '/3', 'Minuten', (o.reduce((a, s) => a + s.t, 0) / 180).toFixed(1), 'Stuerze', o.map(s => s.falls).join(' '), 'Treffer', o.map(s => s.hits).join(' ')); if (diff < 2) assert.ok(o.every(s => s.status === 'won' || s.falls), d.name + ': haengt fest bei ' + o.map(s => s.roofs[s.players[0].here].name)); }
  // Faulpelz: Wer auf einem Kampfdach nur dasteht, darf nicht gewinnen
  let wins = 0, tries = 0; for (const [r, q] of d.roofs.entries()) if (q.type === 'fight') for (let k = 0; k < 8; k++) { const s = createCity(d, { seed: k + 1 }), p = s.players[0]; for (let j = 0, z = k * 7919 + 13; j < 400; j++) { z = z * 48271 % 2147483647; const x = q.x + 2 + z % (q.rows[0].length - 4), y = q.y + 2 + (z >> 8) % (q.rows.length - 4); if (!solid(s.map, x, y)) { p.x = x + .5; p.y = y + .5; break; } } let i = 0; while (!s.falls && !s.roofs[r].done && i++ < 5400) stepCity(s, [{}], 1 / 60); tries++; wins += s.roofs[r].done; }
  console.log(d.name.padEnd(15), 'Faulpelz gewinnt', wins + '/' + tries); assert.equal(wins, 0);
  { const s = createCity(d, { saved: { done: [0, 1, 2], flies: [0], r: 2, score: 5, t: 9, falls: 1 } }); assert.ok(s.roofs[2].done && s.links.some(l => l.a === 2 && l.open) && !solid(s.map, s.players[0].x, s.players[0].y)); }
  { const s = createCity(d), t = JSON.parse(JSON.stringify(createCity(d))); for (let i = 0; i < 1200; i++) { const a = { mx: Math.sin(i / 50), my: -.8, turn: i % 40 === 0 }; stepCity(s, [a], 1 / 60); stepCity(t, [a], 1 / 60); } assert.deepEqual(JSON.parse(JSON.stringify(s)), JSON.parse(JSON.stringify(t))); }
}
console.log('Stadt ok');
