// Erzeugt Raetselraeume, die garantiert loesbar sind: Spiegel werden gestreut, alle Stellungen durchgerechnet,
// und erst danach kommen die Kristalle dorthin, wo das Licht in einer seltenen Stellung auftrifft.
import { parse, trace, turnable, solid, DX, DY } from './sim.js';

export function random(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function attempt(R, o) {
  const { w, h } = o, g = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => x && y && x < w - 1 && y < h - 1 ? '.' : '#'));
  const int = n => Math.floor(R() * n), free = () => { for (let k = 0; k < 99; k++) { const x = 1 + int(w - 2), y = 1 + int(h - 2); if (g[y][x] === '.') return [x, y]; } return [1, 1]; };
  for (let k = 0; k < (o.walls || 0); k++) { const [x, y] = free(), d = int(2); g[y][x] = '#'; if (R() < .6 && x + DX[d] < w - 1 && y + DY[d] < h - 1) g[y + DY[d]][x + DX[d]] = '#'; }
  for (const set of o.colors === 2 ? ['>v<^', 'RDLU'] : ['>v<^']) {
    const d = int(4), x = d === 0 ? 0 : d === 2 ? w - 1 : 2 + int(w - 4), y = d === 1 ? 0 : d === 3 ? h - 1 : 2 + int(h - 4);
    if (g[y][x] !== '#' || g[y + DY[d]][x + DX[d]] !== '.') return null; g[y][x] = set[d];
  }
  // Spiegel bevorzugt auf Zeilen/Spalten, in denen schon etwas steht: so entstehen lange, verzweigte Wege
  const lines = []; g.forEach((r, y) => r.forEach((c, x) => '><RL'.includes(c) ? lines.push([-1, y]) : '^vUD'.includes(c) && lines.push([x, -1])));
  const G = o.gap || 1, crowded = (x, y) => { for (let b = -G; b <= G; b++) for (let a = -G; a <= G; a++) if ((a || b) && '/\\xXfF12'.includes(g[y + b]?.[x + a] || '#')) return true; return false; };
  const put = chars => { for (let k = 0; k < 60; k++) { let [x, y] = free(); if (lines.length && R() < .92) { const l = lines[int(lines.length)]; if (l[0] >= 0) x = l[0]; else y = l[1]; }
    if (g[y][x] !== '.' || crowded(x, y)) continue;
    g[y][x] = chars[int(2)]; lines.push([x, -1], [-1, y]); return true; } return false; };
  if (o.portal && !(put('11') && put('11'))) return null;
  for (let k = 0; k < (o.split || 0); k++) if (!put('xX')) return null;
  for (let k = 0; k < o.rot; k++) if (!put('/\\')) return null;
  for (let k = 0; k < (o.fixed || 0); k++) if (!put('fF')) return null;

  const map = parse(g.map(r => r.join(''))), idx = []; map.cells.forEach((c, i) => turnable(c) && idx.push(i));
  // alles begehbar?
  const floor = []; map.cells.forEach((c, i) => c.t === '.' && floor.push(i));
  const seen = new Set([floor[0]]), q = [floor[0]];
  for (const i of q) for (let d = 0; d < 4; d++) { const x = i % w + DX[d], y = (i / w | 0) + DY[d], j = y * w + x; if (!solid(map, x, y) && !seen.has(j)) { seen.add(j); q.push(j); } }
  if (seen.size !== floor.length) return null;
  if (idx.some(i => [0, 1, 2, 3].every(d => solid(map, i % w + DX[d], (i / w | 0) + DY[d])))) return null;

  const N = 1 << idx.length, base = map.cells.map(c => c.o), all = [];
  for (let s = 0; s < N; s++) { idx.forEach((i, k) => map.cells[i].o = s >> k & 1); const t = trace(map); all.push({ hits: t.hits, used: idx.filter(i => t.touched[i]).length, port: map.cells.some((c, i) => c.t === 'o' && t.touched[i]) }); }
  let best = null;
  for (let k = 0; k < 24; k++) {
    const s = int(N), hits = Object.entries(all[s].hits).filter(([i]) => map.cells[i].t === '#');
    if (hits.length < o.recv || o.portal && !all[s].port) continue;
    hits.sort(() => R() - .5); hits.sort((a, b) => (o.white ? (b[1] === 3) - (a[1] === 3) : 0));
    const pick = hits.slice(0, o.recv); if (o.white && pick[0][1] !== 3) continue;
    if (o.colors === 2 && new Set(pick.map(p => p[1])).size < Math.min(2, o.recv)) continue;
    const xs = pick.map(p => [p[0] % w, p[0] / w | 0]); if (xs.some((a, i) => xs.some((b, j) => i < j && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 3))) continue;
    const sol = []; for (let z = 0; z < N; z++) if (pick.every(([i, m]) => (all[z].hits[i] || 0) === m)) sol.push(z);
    const dist = z => Math.min(...sol.map(v => { let b = v ^ z, n = 0; while (b) { n += b & 1; b >>= 1; } return n; }));
    let start = 0, sd = -1; for (let z = 0; z < 60; z++) { const v = int(N), d = dist(v); if (d <= o.turns + 1 && d > sd) { sd = d; start = v; } }
    if (sd < o.turns) continue;
    const score = all[s].used * 2 + sd - sol.length / N * 60;
    if (!best || score > best.score) best = { score, pick, start, sd, share: sol.length / N, used: all[s].used };
  }
  if (!best) return null;
  for (const [i, m] of best.pick) g[i / w | 0][i % w] = 'gbw'[m - 1];
  idx.forEach((i, k) => { const y = i / w | 0, x = i % w, v = best.start >> k & 1; g[y][x] = map.cells[i].t === 's' ? 'xX'[v] : '/\\'[v]; });
  // Start moeglichst in der Mitte
  floor.sort((a, b) => Math.hypot(a % w - w / 2, (a / w | 0) - h / 2) - Math.hypot(b % w - w / 2, (b / w | 0) - h / 2));
  g[floor[0] / w | 0][floor[0] % w] = 'P';
  return { map: g.map(r => r.join('')), turns: best.sd, score: best.score, share: best.share, used: best.used };
}
export function generate(seed, o, tries = 60) {
  const R = random(seed); let best = null, relaxed = o;
  for (let k = 0; k < tries || !best; k++) { if (k > 1500) relaxed = { ...o, turns: 1, white: false, split: 0, colors: 1, recv: 1, portal: 0 }; const a = attempt(R, relaxed); if (a && (!best || a.score > best.score)) best = a; }
  return best;
}

// Endlosmodus: Raum n (ab 0) wird mit jeder Stufe dichter und voller; jeder fuenfte Raum ist ein Boss
export const BOSSES = ['Der Wächter', 'Frostauge', 'Der Schmied', 'Das schwarze Auge'];
export function endless(n, seed) {
  const big = Math.min(4, n >> 2), boss = n % 5 === 4, o = {
    w: 11 + big, h: 8 + (big >> 1), rot: Math.min(7, 3 + (n >> 1)) - (boss ? 1 : 0), split: n > 2 ? 1 + (n % 5 === 3 && n > 6) : 0, colors: n > 3 && n % 2 ? 2 : 1, portal: n > 4 && n % 3 === 0,
    recv: n > 2 ? 2 : 1, white: n > 5 && n % 4 === 3, walls: boss ? 1 : 2 + (n % 4), fixed: n > 6 ? 1 : 0, turns: Math.min(4, 2 + (n >> 2)) - (boss ? 1 : 0) };
  const g = generate(seed * 7919 + n * 104729, o, 40), foes = { drone: 5 };
  if (n > 0) foes.saboteur = 1.5; if (n > 1) foes.rammer = 2; if (n > 2) foes.twin = 2; if (n > 3) foes.shooter = 2; if (n > 5) foes.brute = 1;
  if (boss) { delete foes.brute; delete foes.shooter; }
  return { name: boss ? BOSSES[(n / 5 | 0) % 4] : 'Raum ' + (n + 1), map: g.map, turns: g.turns, foes, world: (n / 5 | 0) % 4, boss: boss ? { name: BOSSES[(n / 5 | 0) % 4], hp: Math.min(5, 3 + (n / 10 | 0)) } : undefined,
    iv: Math.max(1.3, 5.2 - n * .28) * (boss ? 1.5 : 1), cap: Math.min(12, 3 + (n * .7 | 0)) - (boss ? 2 : 0), delay: 2.5, hold: boss ? 4 : 5 + Math.min(7, n * .5) };
}
// Drei Upgrades zur Auswahl; gleicher Seed, gleiches Angebot
export function offer(n, seed, have, all) { const R = random(seed * 31 + n * 977), l = Object.keys(all).filter(k => (have[k] || 0) < all[k].max); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.slice(0, 3); }
