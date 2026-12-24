// Zusammenspiel uebers Internet. Der Gastgeber rechnet und verschickt den Zustand, Gaeste schicken nur Ort und Tasten.
// Der Server (server/relay.mjs) reicht die Nachrichten weiter.
import { walk, refresh, mine } from './city.js';
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), URL_ = LOCAL ? 'ws://localhost:3200/lichtbruch' : 'wss://insel.tsoo.de/lichtbruch';
export const PROTO = 1;                                          // erhoehen, wenn sich Nachrichten oder Karten aendern
const WHY = { voll: 'Gerade sind alle Räume belegt. Versuch es gleich noch einmal.', unbekannt: 'Diesen Raum gibt es nicht. Stimmt der Code?', besetzt: 'Der Raum ist schon voll (4 Spieler).', zuviel: 'Zu viele Versuche. Warte eine Minute.' };
const R = v => Math.round(v * 100) / 100;

export function connect(code, on) {                              // on: { open(code,id), join(id), left(id), msg(text,from), fail(text), end() }
  const ws = new WebSocket(URL_ + (code ? '?raum=' + encodeURIComponent(code) : '')); let ready = false, over = false; const stop = (f, t) => { if (over) return; over = true; clearTimeout(wait); try { ws.close(); } catch {} f?.(t); };
  const wait = setTimeout(() => stop(on.fail, 'Der Spielserver antwortet nicht. Bist du online?'), 9000);
  const c = { host: !code, id: 0, code: '', send(t) { if (ws.readyState === 1 && ws.bufferedAmount < 131072) ws.send(t); }, close() { stop(); } };
  ws.onmessage = ({ data }) => {
    if (typeof data !== 'string' || over) return; if (data[0] !== '#') { if (c.host) on.msg(data.slice(1), +data[0]); else on.msg(data, 0); return; }
    const m = JSON.parse(data.slice(1)); if (m.t === 'da') { ready = true; clearTimeout(wait); c.code = m.code; c.id = m.id; on.open(m.code, m.id); } if (m.t === 'neu') on.join(m.id); if (m.t === 'weg') on.left(m.id); if (m.t === 'nein') stop(on.fail, WHY[m.why] || 'Das hat nicht geklappt.'); if (m.t === 'ende') stop(on.end, 'Der Gastgeber hat das Spiel beendet.');
  };
  ws.onclose = () => stop(ready ? on.end : on.fail, ready ? 'Die Verbindung ist abgerissen.' : 'Der Spielserver ist gerade nicht erreichbar.');
  return c;
}

/* ---------- Zustand verpacken ---------- */
const turnables = s => s.turnIdx ||= s.map.cells.flatMap((c, i) => c.t === 'm' || c.t === 's' ? [i] : []);
export function pack(s, ev) {
  return JSON.stringify({ t: R(s.t), st: s.status, sc: s.score, co: s.combo, fa: s.falls, tu: s.turns, m: turnables(s).map(i => s.map.cells[i].o).join(''), r: s.roofs.map(q => [q.done ? 1 : 0, q.wave, q.seen ? 1 : 0, R(q.k)]), l: s.links.map(l => l.open ? 1 : 0).join(''), f: s.flies.map(f => f.got ? 1 : 0).join(''),
    p: s.players.map(p => [p.id, p.skin, p.hp, p.maxHp, p.wn, p.hn, R(p.x), R(p.y), R(p.vx), R(p.vy), R(p.fx), R(p.fy), p.down ? 1 : 0, R(p.revive), R(p.ammo), R(p.inv), p.here, R(p.dash), R(p.kx), R(p.ky)]),
    e: s.enemies.map(e => [e.id, e.t, e.m, R(e.x), R(e.y), R(e.hp), R(e.mt), R(e.dx), R(e.dy), R(e.stun), e.burn ? 1 : 0, R(e.hit)]), b: s.bolts.map(b => [b.x, b.y, b.vx, b.vy, b.left].map(R)), h: s.shots.map(b => [b.x, b.y, b.vx, b.vy, b.left].map(R)), w: s.spawns.map(w => [R(w.x), R(w.y), w.t, R(w.left)]), z: s.zones.map(z => [z.x, z.y, z.r, z.left, z.max].map(R)), d: s.drops.map(d => [R(d.x), R(d.y), R(d.left)]), ev });
}
export function unpack(s, o, id) {                             // Gast uebernimmt den Zustand; die eigene Figur bleibt, wo sie auf diesem Geraet ist
  const T = turnables(s), dt = Math.max(.02, Math.min(.3, o.t - s.t)); let dirty = false; s.t = o.t; s.status = o.st; s.score = o.sc; s.combo = o.co; s.falls = o.fa; s.turns = o.tu;
  T.forEach((i, k) => { const v = +o.m[k]; if (s.map.cells[i].o !== v) { s.map.cells[i].o = v; dirty = true; } }); s.links.forEach((l, k) => { const v = o.l[k] === '1'; if (l.open !== v) { l.open = v; dirty = true; } }); s.flies.forEach((f, k) => { f.got = o.f[k] === '1'; });
  s.roofs.forEach((q, k) => { const [d, w, e, c] = o.r[k]; if (q.done !== !!d || (q.wave >= 0) !== (w >= 0)) dirty = true; q.done = !!d; q.wave = w; q.seen = !!e; q.k = c; }); if (dirty) refresh(s);
  const old = new Map(s.players.map(p => [p.id, p])); s.players = o.p.map(a => { const p = old.get(a[0]) || { dashCd: 0, turnCd: 0, near: -1, novaCd: 0, lit: false, shield: 0, orbA: 0, orbCd: [0, 0, 0], x: a[6], y: a[7], fx: 0, fy: -1, wn: -1, hn: a[5] }, me = a[0] === id, first = p.wn === -1; [p.id, p.skin, p.hp, p.maxHp] = a; if (me) { if (a[4] !== p.wn) { p.x = a[6]; p.y = a[7]; p.vx = p.vy = p.kx = p.ky = p.dash = 0; } if (a[5] !== p.hn) { p.kx = a[18]; p.ky = a[19]; } } else { p.tx = a[6]; p.ty = a[7]; if (first || a[4] !== p.wn) { p.x = p.tx; p.y = p.ty; } [p.vx, p.vy, p.fx, p.fy] = a.slice(8, 12); p.dash = a[17]; } p.wn = a[4]; p.hn = a[5]; p.down = !!a[12]; [p.revive, p.ammo, p.inv, p.here] = a.slice(13, 17); return p; }); s.me = Math.max(0, s.players.findIndex(p => p.id === id));
  const foes = new Map(s.enemies.map(e => [e.id, e])); s.enemies = o.e.map(a => { const e = foes.get(a[0]) || { id: a[0], x: a[3], y: a[4], tx: a[3], ty: a[4] }; e.vx = (a[3] - e.tx) / dt; e.vy = (a[4] - e.ty) / dt; [, e.t, e.m, e.tx, e.ty, e.hp, e.mt, e.dx, e.dy, e.stun, e.burn, e.hit] = a; return e; });
  const fly = ([x, y, vx, vy, left]) => ({ x, y, vx, vy, left }); s.bolts = o.b.map(fly); s.shots = o.h.map(fly); s.spawns = o.w.map(([x, y, t, left]) => ({ x, y, t, left })); s.zones = o.z.map(([x, y, r, left, max]) => ({ x, y, r, left, max, line: '' })); s.drops = o.d.map(([x, y, left]) => ({ x, y, left, t: 'heart' })); s.age = 0; mine(s); return o.ev;
}
// Zwischen zwei Nachrichten: eigene Figur sofort bewegen, alles andere weiterdenken
export function guestStep(s, a, dt, send) {
  s.events = []; if (s.status !== 'play') return; s.age += dt; s.look = !!a.focus; const p = s.players[s.me]; if (!p) return; const k = 1 - Math.exp(-16 * dt), g = Math.min(s.age, .2);
  if (!p.down) { walk(s, p, a, dt); if (a.turn && p.near >= 0 && p.turnCd <= 0) { p.turnCd = .25; send({ turn: p.near }); } } else p.vx = p.vy = 0;
  for (const o of s.players) if (o !== p) { o.x += (o.tx + o.vx * g - o.x) * k; o.y += (o.ty + o.vy * g - o.y) * k; }
  for (const e of s.enemies) { e.x += (e.tx + e.vx * g - e.x) * k; e.y += (e.ty + e.vy * g - e.y) * k; e.mt -= dt; }
  for (const b of [...s.bolts, ...s.shots]) { b.x += b.vx * dt; b.y += b.vy * dt; } for (const l of [s.spawns, s.zones, s.drops]) for (const q of l) q.left = Math.max(.01, q.left - dt);
}
export const where = p => JSON.stringify({ x: R(p.x), y: R(p.y), vx: R(p.vx), vy: R(p.vy), fx: R(p.fx), fy: R(p.fy), d: p.dash > 0 ? 1 : 0, wn: p.wn });
