// Uferlos: Spielregeln. Ohne Browser, Uhr und fremden Zufall; der Zustand ist einfach zu speichern und zu verschicken.
// Der Otter zieht auf dem Wasser eine Schnur. Schliesst sie sich, wird das Umschlossene zu Land und die Freunde darin sind gerettet,
// wenn sie sich vertragen (verdict). Sonst versinkt der Bogen wieder.
export const C = .25, WATER = 0, LAND = 1, REEF = 2, LINE = 3, STEP = 1 / 60;
export const CFG = { swim: 8.4, walk: 9.6, r: .3, hearts: 3, inv: 2, fuse: 12.5, loop: 14, minLasso: 8 };
export const FOES = {
  jelly: { r: .5, v: 3.1, pts: 100, name: 'Qualle' }, shark: { r: .5, v: 3.3, pts: 250, name: 'Hai' }, puffer: { r: .45, v: 2.4, pts: 200, name: 'Kugelfisch' },
  crab: { r: .4, v: 3.7, pts: 200, name: 'Krabbe' }, berg: { r: 1.05, v: 1.5, pts: 300, name: 'Eisberg' }, vent: { r: .8, v: 0, pts: 400, name: 'Feuerschlot' }, kraken: { r: 1.25, v: 2.7, pts: 2000, name: 'Krake' },
};
// Freunde: k Kueken, s Schaf, f Fuchs, h Hund, b Baer, c Katze, p Pinguin, e Entenmama; m ist eine Mine
export function verdict(list, all) {
  const n = (l, t) => l.filter(q => q.t === t).length; if (n(list, 'm')) return 'm'; if (n(list, 's') && n(list, 's') < n(all, 's')) return 's';
  if (n(list, 'b') && list.length > 1) return 'b'; if (n(list, 'f') && n(list, 'k') && !n(list, 'h')) return 'f';
  if (n(list, 'c') && n(list, 'h')) return 'c'; if (n(list, 'p') && n(list, 'p') !== 2) return 'p'; if (n(list, 'e') && n(list, 'k') < n(all, 'k')) return 'e'; return '';
}
export const rnd = s => { s.rng = (s.rng + 0x6D2B79F5) | 0; let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const at = (s, x, y) => { const a = Math.floor(x / C), b = Math.floor(y / C); return a < 0 || b < 0 || a >= s.w || b >= s.h ? REEF : s.g[b * s.w + a]; };
export const cellAt = at;

// Formen des Meeres; Masse in Feldern von -1 bis 1
const SHAPES = {
  rund: (x, y) => x * x + y * y < 1, eckig: (x, y) => Math.max(Math.abs(x), Math.abs(y)) < 1 && Math.abs(x) + Math.abs(y) < 1.72,
  acht: (x, y) => x * x * 1.3 + (y - .5) ** 2 * 4 < 1.05 || x * x * 1.3 + (y + .5) ** 2 * 4 < 1.05 || Math.abs(x) < .34 && Math.abs(y) < .5,
  ring: (x, y) => { const d = Math.hypot(x, y); return d < 1 && d > .27; }, kreuz: (x, y) => Math.abs(x) < .98 && Math.abs(y) < .98 && (Math.abs(x) < .52 || Math.abs(y) < .52),
  bohne: (x, y) => x * x + y * y < 1 && Math.hypot(x - 1.02, y) > .52, herz: (x, y) => { const X = x * 1.12, Y = -y * 1.12 + .12; return (X * X + Y * Y - .82) ** 3 - 1.3 * X * X * Y ** 3 < 0; },
  welle: (x, y) => Math.abs(x + .28 * Math.sin(y * 4.2)) < .68 && Math.abs(y) < .98, sanduhr: (x, y) => Math.abs(y) < .98 && Math.abs(x) < .4 + .58 * y * y,
  klee: (x, y) => [[.42, .42], [-.42, .42], [.42, -.42], [-.42, -.42]].some(([a, b]) => Math.hypot(x - a, y - b) < .57) || Math.hypot(x, y) < .5, stern: (x, y) => Math.hypot(x, y) < .84 + .16 * Math.cos(5 * Math.atan2(x, -y)),
};
// boon: Hilfen von der Heimatinsel { rope, calm, shield, market }
export function create(L, { seed = 1, hearts = CFG.hearts, boon = {}, flip = false, chest = false } = {}) {
  const turn = l => l?.map(q => q.length === 3 && typeof q[0] === 'string' ? [q[0], q[2], q[1]] : [q[1], q[0], q[2]]); if (flip) L = { ...L, w: L.h, h: L.w, land: turn(L.land), rocks: turn(L.rocks), friends: turn(L.friends) };   // Querformat
  const w = Math.round((L.w + 2) / C), h = Math.round((L.h + 2) / C), s = { name: L.name, world: L.world || 0, w, h, W: w * C, H: h * C, g: new Uint8Array(w * h), rng: seed | 0, t: 0, status: 'play', goal: L.boss ? L.goal || 75 : 0, par: L.par || 0, loops: 0, wait: true, calm: boon.calm || 0, shield: !!boon.shield, market: 1 + (boon.market || 0), home: false, cozy: !!boon.cozy, max: (L.thread || 30) + (boon.rope || 0), pct: 0, total: 0, land: 0, shell: 0, hearts, hits: 0,
    p: { x: 0, y: 0, a: -Math.PI / 2, v: 0, out: false, sx: 0, sy: 0, inv: 1, fast: 0, long: 0 }, line: [], len: 0, fuse: null, foes: [], friends: [], folk: [], items: [], bombs: [], freeze: 0, nextItem: 7, boss: !!L.boss, crabs: L.crabs || 0, crabT: L.crabs ? 20 : 1e9, nextId: 1, ver: 0, events: [] };
  const f = SHAPES[L.shape || 'rund'], cx = s.W / 2, cy = s.H / 2;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + .5) * C, y = (j + .5) * C, u = (x - cx) / (L.w / 2), v = (y - cy) / (L.h / 2); let k = (flip ? f(v, u) : f(u, v)) ? WATER : REEF; for (const [a, b, r] of L.rocks || []) if (Math.hypot(x - cx - a * L.w / 2, y - cy - b * L.h / 2) < r) k = REEF; if (k === WATER) s.total++; for (const [a, b, r] of L.land) if (k === WATER && Math.hypot(x - cx - a * L.w / 2, y - cy - b * L.h / 2) < r) k = LAND; s.g[j * w + i] = k; }
  const [a, b] = L.land[0]; Object.assign(s.p, { x: cx + a * L.w / 2, y: cy + b * L.h / 2 }); s.p.sx = s.p.x; s.p.sy = s.p.y; count(s);
  for (const [t, n] of Object.entries(L.foes || {})) for (let k = 0; k < n; k++) addFoe(s, t);
  for (const [t, x, y] of L.friends || []) s.friends.push({ id: s.nextId++, t, x, y });
  if (chest) { const q = free(s, 1.4, 2.4, true); if (q) s.items.push({ id: s.nextId++, x: q[0], y: q[1], t: 'truhe', left: 1e9 }); }
  return s;
}
// Die naechste Landzelle zu einem Ort, als [x, y]
export function nearestLand(s, x, y) { let best = null, bd = 1e9; for (let i = 0; i < s.g.length; i++) if (s.g[i] === LAND) { const X = (i % s.w + .5) * C, Y = ((i / s.w | 0) + .5) * C, d = Math.hypot(X - x, Y - y); if (d < bd) { bd = d; best = [X, Y]; } } return best; }
function count(s) { let n = 0; for (const c of s.g) n += c === LAND; s.land = n; s.pct = n / s.total * 100; }
// Freier Platz im Wasser, mit Abstand zu Land, Otter und anderen Dingen
export function free(s, off, gap, things) { for (let k = 0; k < 300; k++) { const x = rnd(s) * s.W, y = rnd(s) * s.H, m = k < 150 ? 1 : .45; if (at(s, x, y) !== WATER || Math.hypot(x - s.p.x, y - s.p.y) < (things ? 3.4 : 6) * m) continue; let ok = true; for (let a = 0; a < 8 && ok; a++) for (const q of [.5, 1]) if (at(s, x + Math.cos(a * .785) * off * q * m, y + Math.sin(a * .785) * off * q * m) !== WATER) ok = false; if (ok && [...s.friends, ...s.items, ...(things ? [] : s.foes)].every(o => Math.hypot(o.x - x, o.y - y) > gap * m)) return [x, y]; } return null; }
export function addFoe(s, t) {
  if (t === 'crab') { for (let k = 0; k < 400; k++) { const i = Math.floor(rnd(s) * s.g.length); if (s.g[i] !== LAND) continue; const x = (i % s.w + .5) * C, y = ((i / s.w | 0) + .5) * C; if (Math.hypot(x - s.p.x, y - s.p.y) < 3) continue; const d = [0, 1, 2, 3].find(d => s.g[i + STEPS(s)[d]] !== LAND); if (d === undefined) continue; s.foes.push({ id: s.nextId++, t, x, y, i, d: (d + 3) % 4, hand: 1, acc: 0, r: FOES.crab.r, warn: 1.5 }); return; } return; }
  const q = free(s, FOES[t].r + .5, 2.5); if (!q) return; const a = rnd(s) * 6.283, v = FOES[t].v; s.foes.push({ id: s.nextId++, t, x: q[0], y: q[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: FOES[t].r, m: '', mt: 0, cd: 2 + rnd(s) * 3, ph: rnd(s) * 6, warn: 1 });
}
const STEPS = s => [1, s.w, -1, -s.w];

/* ---------- Umschliessen ---------- */
// Zusammenhaengende Wasserflaechen nummerieren (Schnur und Land trennen)
function regions(s) {
  const lab = new Int32Array(s.g.length).fill(-1), size = [], st = [], D = STEPS(s);
  for (let i = 0; i < s.g.length; i++) { if (s.g[i] !== WATER || lab[i] >= 0) continue; const n = size.length; let c = 0; lab[i] = n; st.push(i); while (st.length) { const q = st.pop(); c++; for (const d of D) { const k = q + d; if (s.g[k] === WATER && lab[k] < 0) { lab[k] = n; st.push(k); } } } size.push(c); }
  return { lab, size };
}
// Was offen bleibt: das groesste Becken, beim Kraken nur seins. spot() sagt, in welchem Becken etwas liegt.
function basin(s) {
  const { lab, size } = regions(s), keep = new Set();
  const spot = (o, r = .6) => { const i = Math.floor(o.y / C) * s.w + Math.floor(o.x / C); if (lab[i] >= 0) return lab[i]; const n = Math.ceil(r / C), near = new Map(); let best = -1, most = 0; for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) { const l = lab[i + y * s.w + x]; if (l >= 0 && Math.hypot(x, y) * C <= r) { const c = (near.get(l) || 0) + 1; near.set(l, c); if (c > most) { most = c; best = l; } } } return best; };      // auf der Schnur: die Mehrheit entscheidet
  const kr = s.foes.find(e => e.t === 'kraken'); if (kr) keep.add(spot(kr, 1.6)); else if (size.length) keep.add(size.indexOf(Math.max(...size))); return { lab, size, keep, spot };
}
function close(s, lasso) {
  const { lab, size, keep, spot } = basin(s), p = s.p;
  const old = s.land, D8 = i => s.g[i] === LINE; if (lasso) { let n = 0; size.forEach((c, k) => { if (!keep.has(k)) n += c; }); if (n < CFG.minLasso) return false; }
  const inn = s.friends.filter(o => !keep.has(spot(o))), why = verdict(inn, s.friends); let size0 = 0; size.forEach((c, k) => { if (!keep.has(k)) size0 += c; }); if (inn.length || size0 > 50) s.loops++;      // eine gestreifte Uferecke zaehlt nicht
  if (why) { const cells = []; for (let i = 0; i < s.g.length; i++) if (D8(i) || s.g[i] === WATER && !keep.has(lab[i])) cells.push(i); s.events.push({ k: 'streit', why, x: p.x, y: p.y, cells, list: inn.map(o => ({ ...o })), line: s.line.map(q => [q[0], q[1]]) }); if (why === 'm') { s.friends = s.friends.filter(o => !inn.includes(o) || o.t !== 'm'); p.inv = 0; hurt(s, 'mine'); if (p.out) back(s, !lasso); } else back(s, !lasso); return true; }
  // Wer draussen bleibt, aber halb unter der Schnur liegt, behaelt Wasser unterm Floss
  for (const o of s.friends) if (!inn.includes(o)) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const k = (Math.floor(o.y / C) + y) * s.w + Math.floor(o.x / C) + x; if (s.g[k] === LINE) s.g[k] = WATER; }
  const fresh = []; let x0 = 0, y0 = 0; for (let i = 0; i < s.g.length; i++) if (s.g[i] === LINE || s.g[i] === WATER && !keep.has(lab[i])) { s.g[i] = LAND; fresh.push(i); x0 += i % s.w; y0 += i / s.w | 0; }
  s.line = []; s.len = 0; const saved = s.fuse; s.fuse = null; p.out = false; p.sx = p.x; p.sy = p.y; count(s); s.ver++; if (!fresh.length) return true; x0 = (x0 / fresh.length + .5) * C; y0 = (y0 / fresh.length + .5) * C;
  const gain = (s.land - old) / s.total * 100, pay = n => { n = Math.round(n * s.market); s.shell += n; return n; }; s.events.push({ k: 'claim', x: p.x, y: p.y, cx: x0, cy: y0, cells: fresh, gain, pts: pay(gain * (s.boss ? .8 : 1.1)), big: gain > 7, lasso, saved: saved !== null });
  const inside = o => at(s, o.x, o.y) === LAND; let n = 0;
  for (const e of s.foes) if (e.t !== 'kraken' && e.t !== 'crab' && inside(e)) { e.dead = true; n++; s.events.push({ k: 'catch', x: e.x, y: e.y, t: e.t, pts: pay(FOES[e.t].pts / 40 * n), n }); } s.foes = s.foes.filter(e => !e.dead);
  for (const e of s.items) if (inside(e)) { e.dead = true; use(s, e); } s.items = s.items.filter(e => !e.dead);
  if (inn.length) { s.friends = s.friends.filter(o => !inn.includes(o)); s.folk.push(...inn); s.events.push({ k: 'rescue', list: inn.map(o => ({ ...o })), pts: pay(6 * inn.length * (1 + inn.length) / 2) }); }
  check(s); return true;
}
// Vorschau: Was passiert, wenn der Otter diese Spur schwimmt? ok und bad sind Nummern von Freunden, done: die Spur ist schon am Ufer.
export function preview(s, trail) {
  const q = { ...s, g: s.g.slice() }, ord = { ...s.order }, idx = (x, y) => Math.floor(y / C) * s.w + Math.floor(x / C), ok = []; let list = s.friends, out = s.p.out, len = s.len, bad = null, done = false, x = s.p.x, y = s.p.y, land = 0;
  const settle = () => { const { lab, keep, spot } = basin(q), inn = list.filter(o => !keep.has(spot(o))), why = inn.length ? verdict(inn, list) : ''; out = false; if (why) { const of = k => inn.filter(o => k.includes(o.t)); bad = { why, ids: (why === 's' ? list.filter(o => o.t === 's' && !inn.includes(o)) : why === 'm' ? of('m') : why === 'f' ? of('fk') : why === 'c' ? of('ch') : why === 'p' ? of('p') : why === 'e' ? [...of('e'), ...list.filter(o => o.t === 'k' && !inn.includes(o))] : inn).map(o => o.id) }; return; } ok.push(...inn.map(o => o.id)); list = list.filter(o => !inn.includes(o)); for (let i = 0; i < q.g.length; i++) if (q.g[i] === LINE || q.g[i] === WATER && !keep.has(lab[i])) { q.g[i] = LAND; land++; } };
  const go = (X, Y) => { const n = Math.max(1, Math.ceil(Math.hypot(X - x, Y - y) / .1)), x0 = x, y0 = y; for (let k = 1; k <= n && !bad; k++) { const a = x0 + (X - x0) * k / n, b = y0 + (Y - y0) * k / n, i = idx(a, b), c = at(s, a, b) === REEF ? REEF : q.g[i]; len += Math.hypot(X - x0, Y - y0) / n; if (c === LAND) { if (out) { settle(); done = true; } } else if (c !== REEF) { if (!out) { out = true; len = 0; } done = false; const e = idx(a, y); if (q.g[e] === WATER) { q.g[e] = LINE; ord[e] ??= len; } if (c === WATER) { q.g[i] = LINE; ord[i] = len; } else if (c === LINE && len - (ord[i] ?? 0) > CFG.loop * C) { settle(); done = true; } } x = a; y = b; if (out && !bad && len > reach(s)) bad = { why: 'snap', ids: [] }; } };
  for (const [a, b] of trail) go(a, b);
  if (out && !bad) { const b = nearestLand(q, x, y), near = b && Math.hypot(b[0] - x, b[1] - y) < 1.2; if (b) go(...b); if (bad?.why === 'snap') { bad = null; done = false; } else done = near; }   // das geratene letzte Stueck darf noch zu lang sein
  return { ok, bad, done, land };
}
const left = s => s.friends.filter(o => o.t !== 'm').length;
function check(s) { if (s.status !== 'play' || (s.goal ? s.pct < s.goal : left(s))) return; s.status = 'won'; for (const e of s.foes) s.events.push({ k: 'catch', x: e.x, y: e.y, t: e.t, pts: 0, n: 0 }); s.foes = []; s.bombs = []; s.events.push({ k: 'won' }); }
function crater(s, x, y, r) { const n = Math.ceil(r / C), a = Math.floor(x / C), b = Math.floor(y / C); let hit = 0; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const k = (b + j) * s.w + a + i; if (Math.hypot(i, j) * C < r && s.g[k] === LAND) { s.g[k] = WATER; hit++; } } if (hit) { s.ver++; count(s); } return hit; }
function use(s, e) { if (e.t === 'eis') s.freeze = Math.max(s.freeze, 5); if (e.t === 'muschel') s.shell += 15; if (e.t === 'truhe') s.shell += 25; if (e.t === 'herz') s.hearts = Math.min(5, s.hearts + 1); if (e.t === 'schnur') s.p.long = 15; s.events.push({ k: 'item', t: e.t, x: e.x, y: e.y }); }
function back(s, stay) { const p = s.p; for (let i = 0; i < s.g.length; i++) if (s.g[i] === LINE) s.g[i] = WATER; s.line = []; s.len = 0; s.fuse = null; p.out = false; if (stay && at(s, p.x, p.y) === LAND) { p.sx = p.x; p.sy = p.y; return; } const b = nearestLand(s, p.sx, p.sy); if (b) { [p.x, p.y] = b; p.sx = p.x; p.sy = p.y; } else crown(s); }
function crown(s) { const i = Math.floor(s.p.sy / C) * s.w + Math.floor(s.p.sx / C); for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (s.g[i + b * s.w + a] === WATER) s.g[i + b * s.w + a] = LAND; s.p.x = s.p.sx; s.p.y = s.p.sy; s.ver++; }
function hurt(s, why) { const p = s.p; if (p.inv > 0 || s.status !== 'play') return; if (s.shield) { s.shield = false; p.inv = 1.5; s.fuse = null; s.events.push({ k: 'shield', x: p.x, y: p.y }); return; } s.events.push({ k: 'hurt', x: p.x, y: p.y, why, line: s.line.map(q => [q[0], q[1]]) }); s.hits++; if (!s.cozy) s.hearts--; back(s); p.inv = CFG.inv; if (s.hearts <= 0) { s.status = 'lost'; s.events.push({ k: 'lost' }); } }
export const reach = s => s.max + (s.p.long > 0 ? 14 : 0);

/* ---------- Ein Schritt ---------- */
export function step(s, a, dt = STEP) {
  s.events = []; if (s.status !== 'play') return s; const p = s.p; if (!s.wait) s.t += dt;
  for (const k of ['inv', 'fast', 'long']) p[k] = Math.max(0, p[k] - dt); s.freeze = Math.max(0, s.freeze - dt);
  // Entweder Richtung (mx, my) mit festem Tempo oder eine genaue Strecke (dx, dy), die der Daumen vorgibt
  const own = a.dx !== undefined, m = own ? 0 : Math.min(1, Math.hypot(a.mx || 0, a.my || 0));
  if (own) { const d = Math.min(.4, Math.hypot(a.dx, a.dy)); p.v += (d / dt - p.v) * .4; if (d > .001) { p.a = Math.atan2(a.dy, a.dx); walk(s, d); } }
  if (m > .1) { const to = Math.atan2(a.my, a.mx); let d = to - p.a; d -= Math.round(d / 6.28318) * 6.28318; p.a += Math.abs(d) > 2.6 ? d : Math.max(-45 * dt, Math.min(45 * dt, d)); }     // Kehrtwende sofort, Kurven butterweich
  const V = m > .1 ? (at(s, p.x, p.y) === LAND ? CFG.walk : CFG.swim) * (p.fast > 0 ? 1.4 : 1) : 0; if (!own) p.v += Math.max(-120 * dt, Math.min(110 * dt, V - p.v)); if (!own && p.v > 0) walk(s, p.v * dt); if (s.status !== 'play') return s;
  if (s.fuse !== null) { s.fuse += CFG.fuse * dt; if (s.fuse >= s.len - .25) hurt(s, 'schnur'); }
  if (s.wait && p.out) { s.wait = false; s.freeze = s.calm; }
  if (s.wait || s.home) return s;                                 // die Tiere wachen erst auf, wenn der Otter losschwimmt
  if (s.freeze <= 0) for (const e of s.foes) foe(s, e, s.cozy ? dt * .6 : dt);      // gemuetlich: traege Tiere, kein Herz geht verloren
  for (const e of s.foes) touch(s, e); s.foes = s.foes.filter(e => !e.dead);
  for (const b of s.bombs) if ((b.left -= dt) <= 0) { s.events.push({ k: 'boom', x: b.x, y: b.y, r: b.r }); if (b.burn) crater(s, b.x, b.y, b.r); ignite(s, b.x, b.y, b.r); if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + .1) hurt(s, 'bombe'); } s.bombs = s.bombs.filter(b => b.left > 0);
  if (at(s, p.x, p.y) !== LAND && !p.out && s.status === 'play') back(s);                 // Boden unter den Fuessen weggebrochen
  if ((s.nextItem -= dt) <= 0) { s.nextItem = 13 + rnd(s) * 8; if (s.items.filter(e => e.t !== 'truhe').length < 2) { const q = free(s, 1, 2, true), l = ['eis', 'muschel', 'schnur', 'eis', s.hearts < CFG.hearts ? 'herz' : 'muschel']; if (q) s.items.push({ id: s.nextId++, x: q[0], y: q[1], t: l[Math.floor(rnd(s) * l.length)], left: 16 }); } }
  for (const e of s.items) { e.left -= dt; if (Math.hypot(e.x - p.x, e.y - p.y) < .8) { e.left = 0; use(s, e); } } s.items = s.items.filter(e => e.left > 0);
  if ((s.crabT -= dt) <= 0) { s.crabT = 26; if (s.foes.filter(e => e.t === 'crab').length < s.crabs) { addFoe(s, 'crab'); s.events.push({ k: 'crab' }); } }
  return s;
}
function walk(s, d) {
  const p = s.p, n = Math.max(1, Math.ceil(d / (C * .45))), q = d / n;
  for (let k = 0; k < n; k++) {
    let ok = false; for (const t of [0, .4, -.4, .8, -.8, 1.25, -1.25]) { const x = p.x + Math.cos(p.a + t) * q * Math.cos(t), y = p.y + Math.sin(p.a + t) * q * Math.cos(t), r = CFG.r; if (at(s, x + Math.cos(p.a + t) * r, y + Math.sin(p.a + t) * r) !== REEF && at(s, x, y) !== REEF && (!s.home || at(s, x + Math.cos(p.a + t) * .5, y + Math.sin(p.a + t) * .5) === LAND)) { p.x = x; p.y = y; ok = true; break; } } if (!ok) return;     // am Riff entlanggleiten
    const i = Math.floor(p.y / C) * s.w + Math.floor(p.x / C), c = s.g[i];
    if (c === LAND) { if (p.out) { close(s, false); return; } p.sx = p.x; p.sy = p.y; continue; }
    if (!p.out) { p.out = true; s.len = 0; s.lastTry = 0; s.line = [[p.sx, p.sy, 0]]; s.events.push({ k: 'dive', x: p.x, y: p.y }); }
    s.len += q; const l = s.line.at(-1); if (Math.hypot(p.x - l[0], p.y - l[1]) > .24) s.line.push([p.x, p.y, s.len]);
    if (c === WATER) { s.g[i] = LINE; (s.order ||= {})[i] = s.len; } else if (c === LINE && s.len - (s.order?.[i] ?? 0) > CFG.loop * C && s.len - (s.lastTry || 0) > .5) { s.lastTry = s.len; if (close(s, true)) { s.lastTry = 0; return; } }
    if (s.len > reach(s)) { s.events.push({ k: 'snap', x: p.x, y: p.y, line: s.line.map(q => [q[0], q[1]]) }); back(s); p.inv = .6; return; }
  }
}
function ignite(s, x, y, r) { if (!s.p.out || s.fuse !== null) return false; for (const q of s.line) if (Math.hypot(q[0] - x, q[1] - y) < r) { s.fuse = q[2]; s.events.push({ k: 'fuse', x: q[0], y: q[1] }); return true; } return false; }
function touch(s, e) {
  const p = s.p, d = Math.hypot(e.x - p.x, e.y - p.y); if (e.warn > 0) return; if (e.t === 'crab') { if (d < e.r + .26) hurt(s, 'crab'); return; }
  if (s.freeze > 0) return; if (p.out) { if (d < e.r + .2) hurt(s, e.t); else ignite(s, e.x, e.y, e.r); }
}
function bounce(s, e, dt) {                                      // prallt an Land und Riff ab, schwimmt durch die Schnur
  const hit = (x, y) => { let nx = 0, ny = 0; for (let k = 0; k < 12; k++) { const a = k * .5236, c = at(s, x + Math.cos(a) * e.r, y + Math.sin(a) * e.r); if (c === LAND || c === REEF) { nx -= Math.cos(a); ny -= Math.sin(a); } } return nx || ny ? [nx, ny] : null; };
  const x = e.x + e.vx * dt, y = e.y + e.vy * dt, n = hit(x, y); if (!n) { e.x = x; e.y = y; return false; }
  const l = Math.hypot(n[0], n[1]) || 1, nx = n[0] / l, ny = n[1] / l, dot = e.vx * nx + e.vy * ny; if (dot < 0) { e.vx -= 2 * dot * nx; e.vy -= 2 * dot * ny; } const a = Math.atan2(e.vy, e.vx) + (rnd(s) - .5) * .5, v = Math.hypot(e.vx, e.vy); e.vx = Math.cos(a) * v; e.vy = Math.sin(a) * v; const X = e.x + nx * .05, Y = e.y + ny * .05; if (at(s, X, Y) === WATER || at(s, X, Y) === LINE) { e.x = X; e.y = Y; } return true;
}
function aimAt(e, x, y, v) { const l = Math.hypot(x - e.x, y - e.y) || 1; e.vx = (x - e.x) / l * v; e.vy = (y - e.y) / l * v; }
function foe(s, e, dt) {
  const p = s.p, F = FOES[e.t]; if (e.warn > 0) { e.warn -= dt; if (e.t === 'crab') return; } e.cd -= dt; e.mt -= dt; const d = Math.hypot(p.x - e.x, p.y - e.y);
  if (e.t === 'crab') return crab(s, e, dt);
  if (e.t === 'puffer') { const k = Math.sin(s.t * 1.1 + e.ph); e.big = Math.max(0, Math.min(1, k * 2.2 - .5)); e.r = F.r + e.big * .75; }
  if (e.t === 'shark') {
    if (e.m === 'wind') { if (e.mt <= 0) { e.m = 'dash'; e.mt = 1; aimAt(e, p.x, p.y, 13); s.events.push({ k: 'dash', x: e.x, y: e.y }); } return; }
    if (e.m === 'dash') { if (bounce(s, e, dt) || e.mt <= 0) { e.m = ''; e.cd = 3 + rnd(s) * 2; const v = Math.hypot(e.vx, e.vy) / F.v; e.vx /= v; e.vy /= v; } return; }
    if (p.out && d < 8.5 && e.cd <= 0) { e.m = 'wind'; e.mt = .8; e.tx = p.x; e.ty = p.y; s.events.push({ k: 'wind', x: e.x, y: e.y }); return; }
  }
  if (e.t === 'vent') { if (e.cd <= 0) { e.cd = 7.5; for (let k = 0; k < 2; k++) { let x = p.x + (rnd(s) - .5) * 5, y = p.y + (rnd(s) - .5) * 5; if (k) for (let q = 0; q < 40; q++) { const X = rnd(s) * s.W, Y = rnd(s) * s.H; if (at(s, X, Y) === LAND) { x = X; y = Y; break; } } if (at(s, x, y) !== REEF) s.bombs.push({ id: s.nextId++, x, y, fx: e.x, fy: e.y, r: 1.1, left: 2.1, max: 2.1, burn: s.land > s.total * .06 }); } s.events.push({ k: 'spit', x: e.x, y: e.y }); } return; }
  if (e.t === 'kraken') {
    const a = Math.atan2(e.vy, e.vx) + Math.sin(s.t * .9 + e.ph) * 1.1 * dt, v = F.v * (1 + s.pct / 90); e.vx = Math.cos(a) * v; e.vy = Math.sin(a) * v;
    if (e.cd <= 0) { const k = s.world % 5; e.cd = 4.6 - s.pct / 40; if (k === 1 || k === 4 || k === 0 && e.n) for (let i = 0; i < 3; i++) s.bombs.push({ id: s.nextId++, x: p.x + (i ? (rnd(s) - .5) * 5 : Math.cos(p.a) * p.v * .7), y: p.y + (i ? (rnd(s) - .5) * 5 : Math.sin(p.a) * p.v * .7), fx: e.x, fy: e.y, r: 1.1, left: 1.6, max: 1.6, burn: false, ink: true }); else if (k === 3) for (let i = 0; i < 3; i++) s.bombs.push({ id: s.nextId++, x: p.x + (rnd(s) - .5) * 6, y: p.y + (rnd(s) - .5) * 6, fx: e.x, fy: e.y, r: 1.2, left: 1.7, max: 1.7, burn: s.land > s.total * .08 }); else if (s.foes.length < 5) { const t = k === 2 ? 'berg' : 'jelly', b = s.foes.length; addFoe(s, t); if (s.foes.length > b) { const o = s.foes.at(-1), q = [e.x + Math.cos(a) * 1.4, e.y + Math.sin(a) * 1.4]; if (at(s, ...q) === WATER) [o.x, o.y] = q; } } e.n = !e.n; s.events.push({ k: 'roar', x: e.x, y: e.y }); }
  }
  bounce(s, e, dt);
}
// Krabbe: laeuft die Kueste entlang, eine Hand am Wasser
function crab(s, e, dt) {
  const D = STEPS(s), land = i => s.g[i] === LAND; if (!land(e.i)) { e.dead = true; s.events.push({ k: 'catch', x: e.x, y: e.y, t: 'crab', pts: 0, n: 0 }); return; }
  if ([1, -1, s.w, -s.w, s.w + 1, s.w - 1, 1 - s.w, -1 - s.w].every(d => land(e.i + d))) { e.dead = true; s.shell += 5; s.events.push({ k: 'catch', x: e.x, y: e.y, t: 'crab', pts: 5, n: 1 }); return; }
  e.acc += FOES.crab.v * dt / C; while (e.acc >= 1) { e.acc--; for (const k of [1, 0, 3, 2]) { const d = (e.d + k) % 4; if (land(e.i + D[d])) { e.d = d; e.i += D[d]; break; } } }
  const X = (e.i % s.w + .5) * C, Y = ((e.i / s.w | 0) + .5) * C, k = Math.min(1, dt * 14); e.vx = X - e.x; e.vy = Y - e.y; e.x += e.vx * k; e.y += e.vy * k;
}
