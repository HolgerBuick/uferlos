// node tools/bake.mjs [Teil] [Teile] [nur diese, mit Komma]  sucht fuer jedes Meer eine Aufstellung, die nachweislich mit par Schnueren geht und Nachdenken verlangt
import { create, free, rnd, preview, C, LAND } from '../js/sim.js'; import { SPECS, ENDLESS } from '../js/specs.js'; import { solver, drive } from '../js/plan.js'; import { readFileSync, writeFileSync } from 'node:fs'; import { PLACES } from '../js/places.js';
// Dieselben Bedingungen wie in tools/test.mjs: Plan in Spiel, Vorschau und Querformat
function proves(L) {
  const p = solver(create(L), 0).solve(L.par), bare = () => ({ ...L, foes: {}, crabs: 0 }); if (p?.length !== L.par) return false; const c = drive(create(bare()), p); if (c.status !== 'won' || c.loops !== L.par) return false;
  const v = create(L), P = p[0].path, at = q => { let b, bd = 1e9; for (let k = 0; k < v.g.length; k++) if (v.g[k] === LAND) { const X = (k % v.w + .5) * C, Y = ((k / v.w | 0) + .5) * C, d = Math.hypot(X - q[0], Y - q[1]); if (d < bd) { bd = d; b = [X, Y]; } } return b; }; [v.p.x, v.p.y] = at(P[0]);
  const o = preview(v, [...P, at(P.at(-1))]), w = drive(create(bare()), p.slice(0, 1)), low = l => l.reduce((m, f) => Math.min(m, f.id), 99), off = low(w.friends.concat(w.folk)) - low(v.friends);
  if (!(o.done && !o.bad && o.ok.sort().join() === w.folk.map(f => f.id).sort((a, b) => a - b).map(f => f - off).sort().join())) return false;
  const q = drive(create(bare(), { flip: true }), p.map(l => ({ ...l, path: l.path.map(([x, y]) => [y, x]) }))); return q.status === 'won' && q.loops === L.par;
}
const [part = 0, parts = 1] = process.argv.slice(2, 4).map(Number), only = process.argv[4]?.split(',').map(Number), all = [...SPECS, ...ENDLESS], out = {}, T = Date.now();
all.forEach((L, i) => { if (!L.who || (only ? only.indexOf(i) % parts !== part || !only.includes(i) : i % parts !== part)) return; let best = null; const t0 = Date.now();
  for (let k = 0; k < (+process.env.BAKE_K || 900) && (Date.now() - t0 < 3000 || !best && Date.now() - t0 < (+process.env.BAKE_MS || 8000)); k++) {
    const s = create(L, { seed: i * 977 + k }); s.friends = []; let ok = true; for (const t of L.who) { let q; for (let n = 0; n < 30; n++) { q = free(s, 2.3, 3.1, true); const o = s.friends.find(o => o.t === 's'); if (!q || t !== 's' || !o || Math.hypot(o.x - q[0], o.y - q[1]) < 8.5) break; q = null; } if (!q) { ok = false; break; } s.friends.push({ id: 900 + s.friends.length, t, x: +q[0].toFixed(2), y: +q[1].toFixed(2) }); } if (!ok || s.friends.some(a => s.friends.some(b => a !== b && Math.hypot(a.x - b.x, a.y - b.y) < 2.9))) continue;
    const z = solver(s, 2), p = z.solve(); if (!p) continue; const friends = s.friends.map(q => [q.t, q.x, q.y]), c = create({ ...L, friends, foes: {}, crabs: 0 }); drive(c, p); if (c.status !== 'won' || c.loops > p.length) continue;
    if (!proves({ ...L, friends, par: p.length })) continue;
    const e = z.ease(p.length), far = Math.max(...p.map(l => l.len)) / s.max, v = e - far * .25 + (i < 2 ? e * -2 : 0); if (!best || v < best.v) best = { v, e, par: p.length, min: z.min, friends };
  }
  if (!best) { console.log('KEINE LOESUNG', i, L.name); return; } out[i] = [best.par, best.friends]; console.log(String(i + 1).padStart(2), L.name.padEnd(18), L.who, 'Schnuere', best.par, 'mindestens', best.min, 'gute erste Zuege', Math.round(best.e * 100) + ' %'); });
// Ergebnis nach js/places.js; Teile, die gleichzeitig laufen, schreiben nacheinander dazu
const F = new URL('../js/places.js', import.meta.url), now = JSON.parse(readFileSync(F, 'utf8').match(/PLACES = (.*);/s)[1]); Object.assign(now, out); writeFileSync(F, '// Geschrieben von tools/bake.mjs: [Bestzahl an Schnueren, Freunde [Art, x, y]] je Meer\nexport const PLACES = {\n' + Object.entries(now).sort((a, b) => a[0] - b[0]).map(([k, v]) => `"${k}":${JSON.stringify(v)}`).join(',\n') + '};\n');
