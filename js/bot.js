// Spielt von selbst: fuer das Titelbild und fuer die Pruefungen. mut 0..1 bestimmt, wie grosse Bogen er wagt.
import { C, LAND, REEF, cellAt, reach } from './sim.js';
export function createBot({ mut = .6, react = .22, random = Math.random } = {}) {
  let path = [], think = 0, stuck = 0, lx = 0, ly = 0;
  let loose = false, home = [];                                             // Land, das zu Fuss erreichbar ist
  const walkable = s => { const a = Math.floor(s.p.y / C) * s.w + Math.floor(s.p.x / C), m = new Uint8Array(s.g.length); home = [a]; m[a] = 1; for (let h = 0; h < home.length; h++) for (const d of [1, -1, s.w, -s.w]) { const k = home[h] + d; if (s.g[k] === LAND && !m[k]) { m[k] = 1; home.push(k); } } };
  const coastal = s => { const l = []; for (let k = 0; k < 1500 && l.length < 34; k++) { const i = home[home.length * random() | 0]; const d = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => s.g[i + a * 2 + b * 2 * s.w] === 0); if (d.length) l.push([(i % s.w + .5) * C, ((i / s.w | 0) + .5) * C, ...d[random() * d.length | 0]]); } return l; };
  const land = (s, x, y) => cellAt(s, x, y) === LAND;
  function plan(s) {
    let best = null, bs = 0; const p = s.p, R = reach(s); walkable(s);
    for (const [x, y, dx, dy] of coastal(s)) for (let k = 0; k < 5; k++) {
      const u = 1.5 + random() * (3 + mut * 8), w = (1.5 + random() * (3 + mut * 9)) * (random() < .5 ? -1 : 1), A = [x + dx * u, y + dy * u], B = [A[0] - dy * w, A[1] + dx * w]; let E = null, len = u + Math.abs(w);
      const okay = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .4); for (let i = 0; i <= n; i++) if (cellAt(s, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) === REEF) return false; return true; }; if (!okay([x, y], A) || !okay(A, B)) continue;
      for (let q = 0; q < u + 8; q += .4) if (land(s, B[0] - dx * q, B[1] - dy * q)) { E = [B[0] - dx * (q + .5), B[1] - dy * (q + .5)]; len += q; break; } if (!E || len > R * .88 || !okay(B, E)) continue;
      const cx = (x + B[0]) / 2, cy = (y + B[1]) / 2; let risk = 0; for (const e of s.foes) { const d = Math.hypot(e.x - cx, e.y - cy); if (e.t !== 'crab') risk += Math.max(0, 1.6 - d / (len * .32 + 3)) * (e.t === 'kraken' ? 1.6 : 1); }
      const inn = s.pearls.filter(q => { const a = (q.x - x) * dx + (q.y - y) * dy, b = (q.x - x) * -dy + (q.y - y) * dx; return a > 0 && a < u && b * Math.sign(w) > 0 && Math.abs(b) < Math.abs(w); }), good = inn.length > 1 && inn.every(q => q.c === inn[0].c && q.c !== 9);
      const v = (Math.abs(u * w) / 10 + (good ? 12 : -(s.pairs < s.need && !loose ? 30 : 0) * inn.length) + (s.pct >= s.goal ? (good ? 5 : 0) : 0)) / (1 + risk * 2.4) - Math.hypot(x - p.x, y - p.y) * .06 - (s.foes.some(e => e.t === 'crab' && Math.hypot(e.x - x, e.y - y) < 2) ? 5 : 0); if (v > bs || !best) { bs = v; best = [[x, y], A, B, E]; }
    }
    // Perlenpaar mit einer Schlinge einfangen
    let found = false; if (s.pairs < s.need) for (const a of s.pearls) for (const b of s.pearls) { if (a.c === 9 || a.c !== b.c || a.id >= b.id) continue; const L0 = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L0, uy = (b.y - a.y) / L0, M = .85, loc = (x, y) => [(x - a.x) * ux + (y - a.y) * uy, (x - a.x) * -uy + (y - a.y) * ux]; if (s.pearls.some(q => { const [f, g] = loc(q.x, q.y); return q.c !== a.c && f > -M - .15 && f < L0 + M + .15 && Math.abs(g) < M + .15; })) continue;
      const wo = (f, g) => [a.x + ux * f - uy * g, a.y + uy * f + ux * g], K = [wo(-M, -M), wo(L0 + M, -M), wo(L0 + M, M), wo(-M, M)]; if (K.some(k => cellAt(s, ...k) === REEF)) continue; let c = null, cd = 1e9; for (const q of coastal(s)) K.forEach((k, i) => { const d = Math.hypot(q[0] - k[0], q[1] - k[1]); if (d < cd) { cd = d; c = [q, i]; } }); if (!c) continue; const len = cd + 2 * (L0 + 4 * M) + 1; if (len > R * .95) continue; let risk = 0; for (const e of s.foes) if (e.t !== 'crab') risk += Math.max(0, 1.5 - Math.hypot(e.x - (a.x + b.x) / 2, e.y - (a.y + b.y) / 2) / 7); found = true; const v = 14 / (1 + risk * 1.5) - len * .1; if (v > bs || !best) { bs = v; const o = [0, 1, 2, 3].map(i => K[(c[1] + i) % 4]), l = o[3], f = o[0], dx = f[0] - l[0], dy = f[1] - l[1], n = Math.hypot(dx, dy); best = [[c[0][0], c[0][1]], ...o, [f[0] + dx / n * .1, f[1] + dy / n * .1], [f[0] + (o[1][0] - f[0]) * .5, f[1] + (o[1][1] - f[1]) * .5], [o[1][0], o[1][1]]]; } }
    loose = !found;                                         // kein Paar erreichbar: stoerende Schaetze umsetzen
    path = best || [];
  }
  const ashore = s => { const p = s.p; let b = [p.sx, p.sy], bd = 1e9; for (let i = 0; i < s.g.length; i += 2) if (s.g[i] === LAND) { const x = (i % s.w + .5) * C, y = ((i / s.w | 0) + .5) * C, d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; b = [x, y]; } } const d = bd || 1; return [b[0] + (b[0] - p.x) / d * .7, b[1] + (b[1] - p.y) / d * .7]; };
  return s => {
    const p = s.p; think -= 1 / 60; if (s.status !== 'play') return {};
    if (!path.length && !p.out && think <= 0) { think = react; plan(s); if (path.length) route(s); }
    const cr = !p.out && s.foes.find(e => e.t === 'crab' && Math.hypot(e.x - p.x, e.y - p.y) < 1.5); if (cr) { path = []; return { mx: p.x - cr.x, my: p.y - cr.y }; }
    if (p.out) { // Gefahr: auf kuerzestem Weg an Land
      const near = s.fuse !== null || s.foes.some(e => e.t !== 'crab' && Math.hypot(e.x - p.x, e.y - p.y) < (e.m === 'wind' || e.m === 'dash' ? 6 : 2.6 + e.r)); if (near && think <= 0) { think = react; path = [ashore(s)]; }
      if (!path.length) path = [ashore(s)];
    }
    while (path.length && Math.hypot(path[0][0] - p.x, path[0][1] - p.y) < .3) path.shift(); if (!path.length) return {};
    if (Math.hypot(p.x - lx, p.y - ly) < .02) { if (++stuck > 50) { stuck = 0; path = p.out ? [ashore(s)] : []; return { mx: random() - .5, my: random() - .5 }; } } else stuck = 0; lx = p.x; ly = p.y; return path.length ? { mx: path[0][0] - p.x, my: path[0][1] - p.y } : {};
  };
  // Ueber Land zum Startpunkt laufen
  function route(s) { const p = s.p, a = Math.floor(p.y / C) * s.w + Math.floor(p.x / C), [tx, ty] = path[0], b = Math.floor(ty / C) * s.w + Math.floor(tx / C), from = new Map([[a, -1]]), q = [a]; for (let h = 0; h < q.length && !from.has(b); h++) for (const d of [1, -1, s.w, -s.w]) { const k = q[h] + d; if (s.g[k] === LAND && !from.has(k)) { from.set(k, q[h]); q.push(k); } } if (!from.has(b)) { path = []; return; } const w = []; for (let k = b, n = 0; k !== -1; k = from.get(k), n++) if (n % 3 === 0) w.unshift([(k % s.w + .5) * C, ((k / s.w | 0) + .5) * C]); path = [...w, ...path.slice(1)]; }
}
