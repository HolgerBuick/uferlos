// Prueft Vermittler, Verpackung des Zustands und Zusammenspiel.  node tools/testnet.mjs
import assert from 'node:assert/strict'; import { spawn } from 'node:child_process';
globalThis.location = { hostname: 'localhost' };
const { pack, unpack, guestStep, where } = await import('../js/net.js'), { createCity, stepCity, addPlayer, removePlayer, spot } = await import('../js/city.js'), { DISTRICTS } = await import('../js/districts.js'), { solid } = await import('../js/sim.js');
const srv = spawn(process.execPath, [new URL('../server/relay.mjs', import.meta.url).pathname], { env: { PORT: 3299, ORIGINS: 'http://test', MAX_IP: 8 }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => srv.stdout.once('data', r));
const U = 'ws://127.0.0.1:3299/lichtbruch', nap = ms => new Promise(r => setTimeout(r, ms));
const { default: http } = await import('node:http');
// Kleiner WebSocket-Klient mit freier Wahl der Herkunft (der eingebaute kann das ueber headers)
const open = (q = '', origin = 'http://test') => new Promise(res => { const w = new WebSocket(U + q, { headers: { origin } }); w.log = []; w.onmessage = e => { w.log.push(e.data); if (w.log.length === 1) res(w); }; w.onerror = () => res(null); w.onclose = () => { w.zu = true; res(w); }; });
try {
  assert.equal(await (await fetch('http://127.0.0.1:3299/lichtbruch')).text(), 'ok'); assert.equal((await fetch('http://127.0.0.1:3299/x')).status, 404);
  assert.equal(await open('', 'https://fremd.example'), null, 'fremde Seite kommt nicht herein');
  const h = await open(), code = JSON.parse(h.log[0].slice(1)).code; assert.match(code, /^[A-Z]{4}$/); const g = [await open('?raum=' + code), await open('?raum=' + code.toLowerCase()), await open('?raum=' + code)]; assert.deepEqual(g.map(x => JSON.parse(x.log[0].slice(1)).id), [1, 2, 3]);
  assert.match((await open('?raum=' + code)).log[0], /besetzt/); assert.match((await open('?raum=AAAA')).log[0], /unbekannt/);
  h.send('0alle'); h.send('2nur zwei'); g[1].send('hallo'); await nap(80); assert.deepEqual(g.map(x => x.log.slice(1)), [['alle'], ['alle', 'nur zwei'], ['alle']]); assert.ok(h.log.includes('2hallo'));
  g[0].close(); await nap(60); assert.ok(h.log.some(x => x.includes('"weg","id":1'))); assert.equal(JSON.parse((await open('?raum=' + code)).log[0].slice(1)).id, 1, 'Platz wird wieder frei');
  h.close(); await nap(60); assert.ok(g[1].log.at(-1).includes('ende')); assert.match((await open('?raum=' + code)).log[0], /unbekannt/); console.log('Vermittler ok');
} finally { srv.kill(); }

// Gastgeber und Gast mit Verzoegerung: Gast laeuft selbst, Zustand muss uebereinstimmen
let big = 0; for (const [n, d] of DISTRICTS.entries()) {
  const H = createCity(d, { seed: 3 }), G = createCity(d); addPlayer(H, 1, 2); G.players[0].id = 1; const far = { far: true, turn: -1 }, toG = [], toH = []; let off = 0;
  const fight = H.roofs.findIndex(q => q.type === 'fight');
  for (let i = 0; i < 60 * 40; i++) {
    if (i === 300) { const [x, y] = spot(H, fight); H.players[0].x = x; H.players[0].y = y; }                    // Kampf beginnt: Gast muss mitkommen
    if (toH[0]?.at <= i) { const m = JSON.parse(toH.shift().m); if (m.turn >= 0) far.turn = m.turn; else far.net = m; }
    stepCity(H, [{ mx: Math.sin(i / 40), my: Math.cos(i / 31) }, far], 1 / 60); far.turn = -1; for (const p of H.players) { assert.ok(!solid(H.map, p.x, p.y)); }
    if (i % 3 === 0) { const t = pack(H, H.events); big = Math.max(big, t.length); toG.push({ at: i + 6, m: t }); }
    while (toG[0]?.at <= i) unpack(G, JSON.parse(toG.shift().m), 1); if (i > 10) { guestStep(G, { mx: Math.cos(i / 25), my: Math.sin(i / 37), turn: i % 50 === 0, dash: i % 200 === 0 }, 1 / 60, m => toH.push({ at: i + 6, m: JSON.stringify(m) })); const p = G.players[G.me]; assert.ok(!solid(G.map, p.x, p.y)); if (i % 3 === 0) toH.push({ at: i + 6, m: where(p) }); }
    if (i === 340) assert.equal(H.players[1].here, fight, 'Gast ist beim Kampf dabei'); if (i > 360) off = Math.max(off, Math.hypot(G.players[G.me].x - H.players[1].x, G.players[G.me].y - H.players[1].y));
  }
  while (toG.length) unpack(G, JSON.parse(toG.shift().m), 1); assert.deepEqual(G.map.cells.map(c => c.o), H.map.cells.map(c => c.o)); assert.deepEqual(G.light.hits, H.light.hits); assert.deepEqual(G.roofs.map(r => [r.done, r.wave]), H.roofs.map(r => [r.done, r.wave]));
  removePlayer(H, 1); stepCity(H, [{}], 1 / 60); console.log(d.name.padEnd(15), 'Abweichung hoechstens', off.toFixed(1), 'Felder, Kampf:', H.roofs[fight].done ? 'gewonnen' : 'laeuft', 'Stuerze', H.falls);
}
// Aufhelfen
{ const s = createCity(DISTRICTS[0]), p = addPlayer(s, 1, 0); p.down = true; p.hp = 0; for (let i = 0; i < 120; i++) stepCity(s, [{}, { far: true, turn: -1 }], 1 / 60); assert.ok(!p.down && p.hp > 0); }
console.log('Zusammenspiel ok, groesste Nachricht', big, 'Zeichen');
