// Baut die vier Stadtviertel aus Bauplaenen und schreibt js/districts.js.  node tools/bakecity.mjs [-v]
import { writeFileSync } from 'node:fs';
import { generate, random } from '../js/gen.js';
import { DX, DY } from '../js/sim.js';
// [Art, Vorgaenger, Richtung (E S W N), Hoehenunterschied, Vorgaben/Wellen, Name, Hinweis]
const P = (o, name, tip) => ({ type: 'puzzle', o: { w: 12, h: 12, gap: 2, walls: 2, ...o }, name, tip }), K = (waves, name, tip) => ({ type: 'fight', o: { w: 15, h: 13, rot: 3, gap: 2, recv: 1, walls: 4, turns: 1 }, waves, name, tip }), G = name => ({ type: 'garden', name }), T = (o, waves, name) => ({ type: 'tower', o: { w: 14, h: 13, gap: 2, walls: 2, ...o }, waves, name, tip: 'turm' });
const d = 'drone', r = 'rammer', h = 'shooter', t = 'twin', b = 'brute';
const plan = [
  { name: 'Altstadt', world: 0, seed: 1, n: [[{ type: 'start', name: 'Dachterrasse', tip: 'start' }],
    [P({ rot: 1, recv: 1, turns: 1, walls: 1 }, 'Erste Laterne', 'spiegel'), 0, 3, .8], [P({ rot: 2, recv: 1, turns: 2 }, 'Wäscheleinen'), 1, 0, 1], [K([[d, d], [d, d, d], [d, d, d]], 'Marktdach', 'kampf'), 2, 0, 0], [G('Kräutergarten'), 3, 1, -1.2], [P({ rot: 3, recv: 1, turns: 2 }, 'Uhrmacherhaus'), 3, 3, 1.4], [K([[d, d, d], [r, d], [r, d, d]], 'Ziegelhof', 'rammer'), 5, 2, 1], [T({ rot: 4, recv: 1, turns: 3 }, [], 'Glockenturm'), 6, 3, 2]] },
  { name: 'Hafenviertel', world: 1, seed: 2, n: [[{ type: 'start', name: 'Kaimauer' }],
    [P({ rot: 3, split: 1, recv: 2, turns: 2 }, 'Glashütte', 'teiler'), 0, 0, 1], [K([[d, d, d], [h, d], [h, d, d]], 'Lagerhaus', 'schuetze'), 1, 3, 1], [P({ rot: 4, recv: 1, turns: 3 }, 'Eiskeller'), 2, 3, 1], [G('Möwennest'), 3, 2, 1.6], [K([[r, r], [d, d, h], [r, h, d]], 'Werft'), 3, 0, 0], [P({ rot: 4, colors: 2, recv: 2, turns: 3 }, 'Zwei Ufer', 'blau'), 5, 1, -1], [K([[d, d, d, d], [h, h, r]], 'Kranbrücke'), 6, 0, 1.5], [T({ rot: 5, colors: 2, recv: 2, turns: 3 }, [[d, d]], 'Leuchtturm'), 7, 3, 2.5]] },
  { name: 'Schmiedeviertel', world: 2, seed: 3, n: [[{ type: 'start', name: 'Kohlenrampe' }],
    [P({ rot: 3, portal: 1, recv: 1, turns: 2 }, 'Ofentor', 'portal'), 0, 3, 1], [K([[t, t], [t, d, d], [t, t, d]], 'Gießerei', 'twin'), 1, 2, 1], [P({ rot: 5, split: 1, recv: 2, turns: 3 }, 'Kaminwald'), 2, 3, 1.2], [G('Aschegarten'), 3, 2, -1], [K([[r, r, d], [b], [b, d, d]], 'Ambossplatz', 'brute'), 3, 0, 1], [P({ rot: 5, colors: 2, recv: 2, turns: 3 }, 'Doppelesse'), 5, 0, 1], [K([[h, h, d], [b, r], [t, t, h]], 'Walzwerk'), 6, 1, -1], [T({ rot: 5, portal: 1, colors: 2, recv: 2, turns: 3 }, [[d, d], [r]], 'Hochofen'), 7, 0, 3]] },
  { name: 'Sternenhügel', world: 3, seed: 4, n: [[{ type: 'start', name: 'Himmelstreppe' }],
    [P({ rot: 5, colors: 2, recv: 1, white: true, turns: 3 }, 'Weiße Kuppel', 'weiss'), 0, 3, 1.5], [K([[d, d, d, d], [h, r, r], [b, h]], 'Planetenhof'), 1, 0, 1], [P({ rot: 5, split: 1, portal: 1, recv: 2, turns: 3 }, 'Ringbahn'), 2, 3, 1.5], [G('Mondgarten'), 3, 0, 1], [K([[t, t, h], [r, r, d, d], [b, b]], 'Kometendach'), 3, 2, 1], [P({ rot: 6, split: 1, colors: 2, recv: 2, turns: 4 }, 'Sternwarte'), 5, 3, 1.5], [K([[h, h, h], [t, t, r], [b, t, t], [b, r, r]], 'Letzte Wache'), 6, 2, 1], [T({ rot: 6, split: 1, colors: 2, recv: 2, white: true, turns: 4 }, [[d, d], [h, d]], 'Himmelsturm'), 7, 3, 3.5]] },
];
function room(n, seed) {
  if (!n.o) { const w = n.type === 'garden' ? 10 : 11, h = n.type === 'garden' ? 10 : 9, g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => x && y && x < w - 1 && y < h - 1 ? '.' : '#')); if (n.type === 'garden') g[4][4] = g[4][5] = g[5][4] = g[5][5] = '#'; return { rows: g.map(r => r.join('')) }; }
  const g = generate(seed, n.o, 250); return { rows: g.map.map(r => r.replace('P', '.').replace(/[gbw]/g, c => n.type === 'fight' ? '#' : c)), turns: g.turns, share: g.share };
}
// Stellen am Rand, an denen eine drei Felder breite Oeffnung Platz hat
function slots(rows, dir) { const w = rows[0].length, h = rows.length, out = [], at = (k, q) => dir === 0 ? rows[k]?.[w - 1 - q] : dir === 2 ? rows[k]?.[q] : dir === 1 ? rows[h - 1 - q]?.[k] : rows[q]?.[k]; const n = dir % 2 ? w : h; for (let k = 1; k < n - 3; k++) if ([0, 1, 2].every(i => at(k + i, 0) === '#' && at(k + i, 1) === '.' && at(k + i, 2) !== '#')) out.push(k); return out; }
function build(c, R) {
  const roofs = [], links = [];
  for (const [i, [n, from, dir, dz]] of c.n.entries()) {
    for (let k = 0; ; k++) {
      if (k > 60) return null; const q = { ...room(n, c.seed * 1000 + i * 37 + (R() * 1e5 | 0)), type: n.type, name: n.name, tip: n.tip, waves: n.waves, z: 0, x: 0, y: 0, used: [] }; if (!i) { roofs.push(q); break; }
      const a = roofs[from], sa = slots(a.rows, dir).filter(z => !a.used.some(u => u[0] === dir && Math.abs(u[1] - z) < 4)), sb = slots(q.rows, (dir + 2) % 4); if (!sa.length || !sb.length) continue;
      const pa = sa[R() * sa.length | 0], pb = sb[R() * sb.length | 0], len = 5 + (R() * 3 | 0) + Math.ceil(Math.abs(dz)), aw = a.rows[0].length, ah = a.rows.length, w = q.rows[0].length, h = q.rows.length; q.z = +(a.z + dz).toFixed(2);
      if (dir === 0) { q.x = a.x + aw + len; q.y = a.y + pa - pb; } if (dir === 2) { q.x = a.x - len - w; q.y = a.y + pa - pb; } if (dir === 1) { q.y = a.y + ah + len; q.x = a.x + pa - pb; } if (dir === 3) { q.y = a.y - len - h; q.x = a.x + pa - pb; }
      const box = z => z.rows ? [z.x, z.y, z.x + z.rows[0].length, z.y + z.rows.length] : z.box, hit = (u, v, m) => { u = box(u); v = box(v); return u[0] < v[2] + m && v[0] < u[2] + m && u[1] < v[3] + m && v[1] < u[3] + m; };
      const L = { a: from, b: i, dir, pa, len }; L.box = dir === 0 ? [a.x + aw, a.y + pa, q.x, a.y + pa + 3] : dir === 2 ? [q.x + w, a.y + pa, a.x, a.y + pa + 3] : dir === 1 ? [a.x + pa, a.y + ah, a.x + pa + 3, q.y] : [a.x + pa, q.y + h, a.x + pa + 3, a.y];
      if (roofs.some(z => hit(z, q, 2)) || links.some(z => hit(z, q, 2) || hit(z, L, 2)) || roofs.some((z, m) => m !== from && hit(z, L, 2))) continue;
      a.used.push([dir, pa]); q.used.push([(dir + 2) % 4, pb]); roofs.push(q); links.push(L); break;
    }
  }
  const x0 = Math.min(...roofs.map(q => q.x)) - 1, y0 = Math.min(...roofs.map(q => q.y)) - 1; roofs.forEach(q => { q.x -= x0; q.y -= y0; }); const w = Math.max(...roofs.map(q => q.x + q.rows[0].length)) + 1, h = Math.max(...roofs.map(q => q.y + q.rows.length)) + 1;
  const flies = []; roofs.forEach((q, i) => { const free = []; q.rows.forEach((row, y) => [...row].forEach((c, x) => c === '.' && x > 1 && y > 1 && x < row.length - 2 && y < q.rows.length - 2 && free.push([q.x + x + .5, q.y + y + .5]))); const n = q.type === 'garden' ? 3 : q.type === 'fight' || q.type === 'start' ? 0 : i % 2; for (let k = 0; k < n; k++) flies.push(free.splice(R() * free.length | 0, 1)[0]); });
  const ls = links.map(l => { const [a, b, c2, d2] = l.box.map((v, i) => v - (i % 2 ? y0 : x0)), cells = []; for (let y = b; y < d2; y++) for (let x = a; x < c2; x++) cells.push(y * w + x); const gates = []; for (const i of cells) { const x = i % w, y = i / w | 0; if (l.dir === 0) { if (x === a) gates.push([i - 1, l.a]); if (x === c2 - 1) gates.push([i + 1, l.b]); } if (l.dir === 2) { if (x === a) gates.push([i - 1, l.b]); if (x === c2 - 1) gates.push([i + 1, l.a]); } if (l.dir === 1) { if (y === b) gates.push([i - w, l.a]); if (y === d2 - 1) gates.push([i + w, l.b]); } if (l.dir === 3) { if (y === b) gates.push([i - w, l.b]); if (y === d2 - 1) gates.push([i + w, l.a]); } } const ax = l.dir % 2 ? 'y' : 'x', fwd = l.dir < 2, lo = ax === 'x' ? a : b, hi = ax === 'x' ? c2 : d2; return { a: l.a, b: l.b, ax, p0: lo, p1: hi, z0: roofs[fwd ? l.a : l.b].z, z1: roofs[fwd ? l.b : l.a].z, box: [a, b, c2, d2], cells, gates }; });
  return { name: c.name, world: c.world, w, h, roofs: roofs.map(({ used, share, ...q }) => q), links: ls, flies };
}
const out = plan.map(c => { const R = random(c.seed * 99); let b = null, n = 0; while (!b && n++ < 40) b = build(c, R); if (!b) throw new Error('kein Platz: ' + c.name); console.log(b.name, b.w + 'x' + b.h, 'Daecher', b.roofs.length, 'Raetsel', b.roofs.filter(q => q.turns && q.type !== 'fight').map(q => q.turns).join(' '), 'Gluehwuermchen', b.flies.length); return b; });
writeFileSync(new URL('../js/districts.js', import.meta.url), '// Erzeugt von tools/bakecity.mjs\nexport const DISTRICTS = [\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n];\n');
if (process.argv.includes('-v')) for (const o of out) { const g = Array.from({ length: o.h }, () => Array(o.w).fill(' ')); o.roofs.forEach(q => q.rows.forEach((r, y) => [...r].forEach((c, x) => g[q.y + y][q.x + x] = c))); o.links.forEach(l => { l.cells.forEach(i => g[i / o.w | 0][i % o.w] = ':'); l.gates.forEach(([i]) => g[i / o.w | 0][i % o.w] = '='); }); console.log(g.map(r => r.join('')).join('\n')); }
