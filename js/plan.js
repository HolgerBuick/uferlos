// Loeser: findet, mit wie wenigen Schnueren alle Freunde zu retten sind, und spielt den Plan mit den echten Regeln nach.
// Rechnet auf einem groben Raster (halbes Feld). Wird nur beim Bauen der Meere und in den Pruefungen gebraucht.
import { C, LAND, REEF, WATER, verdict, step, STEP } from './sim.js';
const G = .5, F = G / C, R = 1.3, SAFE = 2.15;
export function solver(s, slack = 2) {
  const w = s.w / F | 0, h = s.h / F | 0, base = new Uint8Array(w * h), all = s.friends, need = all.map((q, i) => q.t === 'm' ? -1 : i).filter(i => i >= 0), m = need.length, D = [1, -1, w, -w];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let l = 0, r = 0; for (let b = 0; b < F; b++) for (let a = 0; a < F; a++) { const g = s.g[(j * F + b) * s.w + i * F + a]; l += g === LAND; r += g === REEF; } base[j * w + i] = r ? REEF : l > 1 ? LAND : WATER; }
  const X = k => (k % w + .5) * G, Y = k => ((k / w | 0) + .5) * G, cell = q => Math.floor(q.y / G) * w + Math.floor(q.x / G), far = (k, q) => Math.hypot(X(k) - q.x, Y(k) - q.y), disc = r => { const l = [], n = Math.ceil(r / G); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) * G <= r) l.push(j * w + i); return l; }, B = disc(R), edge = new Uint8Array(w * h);
  for (let k = 0; k < base.length; k++) if (base[k] === REEF) for (const d of disc(R + .7)) if (k + d >= 0 && k + d < edge.length && Math.abs((k + d) % w - k % w) < 9) edge[k + d] = 1;
  // Ob eine Gruppe zusammen darf, haengt davon ab, wer noch da ist (die Entenmama nimmt alle uebrigen Kueken mit)
  const pick = b => need.filter((_, i) => b >> i & 1).map(i => all[i]), memo = new Map(), fits = (v, rest) => { const k = v * 1024 + rest; let r = memo.get(k); if (r === undefined) memo.set(k, r = !verdict(pick(v), pick(rest))); return r; };
  const parts = rest => { const l = []; for (let v = rest; v; v = (v - 1) & rest) if (fits(v, rest)) l.push(v); return l.reverse(); };
  const min = new Array(1 << m).fill(9); min[0] = 0; for (let r = 1; r < 1 << m; r++) for (const v of parts(r)) min[r] = Math.min(min[r], 1 + min[r ^ v]);
  // Ein Bogen um die Gruppe v: Weg vom Ufer zu allen Mitgliedern, verbreitert; die Aussenkante ist die Schnur
  function loop(g, rest, v) {
    const inn = pick(v), out = all.filter((q, i) => q.t === 'm' || rest >> need.indexOf(i) & 1 && !(v >> need.indexOf(i) & 1)), bad = k => edge[k] || out.some(q => far(k, q) < SAFE), tree = new Set(), todo = new Set(inn.map(cell)); let src = []; for (let k = w; k < g.length - w; k++) if (g[k] === LAND && D.some(d => g[k + d] === WATER)) src.push(k);
    while (todo.size) { const from = new Int32Array(g.length).fill(-2), q = src.slice(); for (const k of q) from[k] = -1; let hit = -1; for (let i = 0; i < q.length && hit < 0; i++) { const k = q[i]; if (todo.has(k)) { hit = k; break; } for (const d of D) { const n = k + d; if (from[n] === -2 && g[n] === WATER && !bad(n)) { from[n] = k; q.push(n); } } } if (hit < 0) return null; todo.delete(hit); for (let k = hit; k >= 0; k = from[k]) tree.add(k); src = [...new Set([...src, ...tree])]; }
    const reg = new Uint8Array(g.length); for (const k of tree) for (const d of B) if (g[k + d] === WATER) reg[k + d] = 1; const V = w + 1, next = new Map(); let n = 0;
    for (let k = 0; k < g.length; k++) if (reg[k]) { const i = k % w, j = k / w | 0, a = j * V + i, E = [[k - w, a, a + 1], [k + 1, a + 1, a + V + 1], [k + w, a + V + 1, a + V], [k - 1, a + V, a]]; for (const [o, p, q] of E) if (!reg[o]) { if (g[o] === REEF) return null; if (!next.has(p)) next.set(p, []); next.get(p).push([q, g[o] === LAND]); n++; } }
    let best = []; while (next.size) { const s0 = next.keys().next().value; let p = s0; const ring = []; do { const l = next.get(p); if (!l) break; const [q, la] = l.pop(); if (!l.length) next.delete(p); ring.push([p, la]); p = q; } while (p !== s0); const z = ring.findIndex((e, i) => ring[(i + ring.length - 1) % ring.length][1] && !e[1]); if (z < 0) continue; let run = []; for (let i = 0; i <= ring.length; i++) { const e = ring[(z + i) % ring.length]; run.push(e[0]); if (e[1]) { if (run.length > best.length) best = run; run = []; } } }
    if (best.length < 4) return null; const P = best.map(p => [(p % V) * G, (p / V | 0) * G]), S = P.map((p, i) => i && i < P.length - 1 ? [(P[i - 1][0] + p[0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + p[1] * 2 + P[i + 1][1]) / 4] : p); let len = 0; for (let i = 1; i < S.length; i++) len += Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]); if (len > s.max * .92) return null;
    const g2 = g.slice(); for (let k = 0; k < g.length; k++) if (reg[k]) g2[k] = LAND; const lab = new Int32Array(g.length), sz = [0]; for (let k = 0; k < g.length; k++) if (g2[k] === WATER && !lab[k]) { const id = sz.length, st = [k]; lab[k] = id; let c = 0; while (st.length) { const q = st.pop(); c++; for (const d of D) if (g2[q + d] === WATER && !lab[q + d]) { lab[q + d] = id; st.push(q + d); } } sz.push(c); } const big = sz.indexOf(Math.max(...sz)); for (let k = 0; k < g.length; k++) if (g2[k] === WATER && lab[k] !== big) g2[k] = LAND; if (out.some(q => g2[cell(q)] !== WATER)) return null;
    return { g: g2, path: S, len, v };
  }
  let work = 0; const dfs = (g, rest, left) => { if (!rest) return []; if (min[rest] > left) return null; for (const v of parts(rest).filter(v => min[rest ^ v] < left).sort((a, b) => pick(b).length - pick(a).length)) { if (++work > 5000) return null; const l = loop(g, rest, v); if (!l) continue; const r = dfs(l.g, rest ^ v, left - 1); if (r) return [l, ...r]; } return null; };
  const full = (1 << m) - 1;
  return { min: min[full], solve(max = min[full] + slack) { for (let d = min[full]; d <= max; d++) { work = 0; const r = dfs(base, full, d); if (r) return r; } return null; },
    // Anteil der ersten Zuege, mit denen die Bestzahl noch klappt: je kleiner, desto mehr muss man ueberlegen
    ease(n) { let a = 0, b = 0; for (const v of parts(full)) { const l = loop(base, full, v); if (!l) continue; b++; work = 0; if (min[full ^ v] < n && dfs(l.g, full ^ v, n - 1)) a++; } return b ? a / b : 1; } };
}
// Spielt den Plan mit den echten Regeln; der Otter startet jeden Bogen an seinem Ufer
export function drive(s, plan, v = 9, pause = 0) {
  for (const l of plan) for (let tries = 0; tries < 6; tries++) {
    if (s.status !== 'play') return s; const n = s.friends.length, [a, b] = l.path; let bd = 1e9, k = -1; for (let i = 0; i < s.g.length; i++) if (s.g[i] === LAND) { const d = Math.hypot((i % s.w + .5) * C - a[0], ((i / s.w | 0) + .5) * C - a[1]); if (d < bd) { bd = d; k = i; } } s.p.x = s.p.sx = (k % s.w + .5) * C; s.p.y = s.p.sy = ((k / s.w | 0) + .5) * C; s.p.out = false;
    for (let i = 0; i < pause * (tries + 1); i++) step(s, {}); const P = l.path.slice(1), e = P.at(-1), e0 = P.at(-3) || a; let hits = s.hits; const to = (x, y) => { for (let q = 0; q < 400 && s.status === 'play' && s.hits === hits; q++) { const dx = x - s.p.x, dy = y - s.p.y, d = Math.hypot(dx, dy), m = Math.min(d, v * STEP); if (d < .03) return true; step(s, { dx: dx / d * m, dy: dy / d * m }); if (s.events.some(o => o.k === 'claim' || o.k === 'streit' || o.k === 'snap')) return false; } return false; };
    let on = true; for (const [x, y] of P) if (on) on = to(x, y); if (on && s.p.out) { let b = null, bd = 9; for (let i = 0; i < s.g.length; i++) if (s.g[i] === LAND) { const x = (i % s.w + .5) * C, y = ((i / s.w | 0) + .5) * C, d = Math.hypot(x - s.p.x, y - s.p.y); if (d < bd) { bd = d; b = [x, y]; } } if (b) to(...b); }
    if (s.friends.length < n) break;
  } return s;
}
// Tipp im Spiel: Der Loeser rechnet grob, darum wird jeder Vorschlag mit den echten Regeln ausprobiert. Klappt er nicht,
// wird das Meer gedreht oder gespiegelt noch einmal gerechnet (das Raster liegt dann anders).
export function hintFor(s) {
  const views = [[s, q => q], [turned(s), ([x, y]) => [y, x]], [mirrored(s, true), ([x, y]) => [s.W - x, y]], [mirrored(s, false), ([x, y]) => [x, s.H - y]], [mirrored(mirrored(s, true), false), ([x, y]) => [s.W - x, s.H - y]], [turned(mirrored(s, true)), ([x, y]) => [s.W - y, x]], [turned(mirrored(s, false)), ([x, y]) => [y, s.H - x]]]; let best = null;
  for (const [view, back] of views) {
    const z = solver(view, 4), p = z.solve()?.map(l => ({ ...l, path: l.path.map(back) })); if (!p?.length) continue;
    const c = structuredClone(s); Object.assign(c, { foes: [], items: [], crabs: 0, crabT: 1e9, nextItem: 1e9 }); drive(c, p.slice(0, 1)); if (!(c.friends.length < s.friends.length && c.loops === s.loops + 1)) continue;
    drive(c, p.slice(1)); const cost = c.status === 'won' ? c.loops : 100 + p.length;     // lieber ein Weg, der bis zum Ende aufgeht
    if (!best || cost < best.cost) best = { p, cost }; if (cost === s.loops + z.min) break;
  }
  return best?.p || null;
}
const turned = s => { const W = s.H, H = s.W; const g = new Uint8Array(s.g.length); for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) g[i * s.h + j] = s.g[j * s.w + i]; return { g, w: s.h, h: s.w, W, H, max: s.max, friends: s.friends.map(f => ({ t: f.t, x: f.y, y: f.x })) }; };
const mirrored = (s, sideways) => { const g = new Uint8Array(s.g.length); for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) g[j * s.w + i] = s.g[sideways ? j * s.w + s.w - 1 - i : (s.h - 1 - j) * s.w + i]; return { g, w: s.w, h: s.h, W: s.W, H: s.H, max: s.max, friends: s.friends.map(f => ({ t: f.t, x: sideways ? s.W - f.x : f.x, y: sideways ? f.y : s.H - f.y })) }; };
