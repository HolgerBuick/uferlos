// Vermittler fuer das Zusammenspiel: bringt bis zu 4 Spieler per Raum-Code zusammen und reicht Nachrichten weiter.
// Kennt keine Spielregeln, speichert nichts, schreibt keine Adressen mit. Aus dieser Datei entsteht relay.mjs (siehe README).
import { createServer } from 'node:http';
import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';

const PORT = +(process.env.PORT || 3200), HOST = process.env.HOST || '127.0.0.1', PROXY = process.env.PROXY === '1', PATH = '/lichtbruch';
const ORIGINS = (process.env.ORIGINS || 'https://holgerbuick.github.io').split(','), MAX_ROOMS = +(process.env.MAX_ROOMS || 200), MAX_IP = +(process.env.MAX_IP || 12), ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ', rooms = new Map(), ips = new Map(), wrong = new Map();
setInterval(() => wrong.clear(), 60000).unref();
const http = createServer((q, r) => { r.writeHead(q.url.startsWith(PATH) ? 200 : 404, { 'content-type': 'text/plain', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); r.end(q.url.startsWith(PATH) ? 'ok' : ''); });
const wss = new WebSocketServer({ noServer: true, maxPayload: 32768, perMessageDeflate: false });
const ipOf = q => PROXY && String(q.headers['x-forwarded-for'] || '').split(',').pop().trim() || q.socket.remoteAddress;
http.on('upgrade', (q, sock, head) => {
  sock.on('error', () => {}); const ip = ipOf(q), url = new URL(q.url, 'http://x');
  if (url.pathname !== PATH || !ORIGINS.includes(q.headers.origin) || (ips.get(ip) || 0) >= MAX_IP) { sock.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; }
  wss.handleUpgrade(q, sock, head, ws => join(ws, ip, url.searchParams.get('raum')));
});
const tell = (ws, o) => ws.readyState === 1 && ws.send('#' + JSON.stringify(o));
function join(ws, ip, code) {
  ips.set(ip, (ips.get(ip) || 0) + 1); ws.alive = true; ws.budget = 240; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  let room, id = 0; const bye = why => { tell(ws, { t: 'nein', why }); ws.close(); };
  ws.on('close', () => { const n = ips.get(ip) - 1; n > 0 ? ips.set(ip, n) : ips.delete(ip); if (!room) return; if (id === 0) { for (const p of room.p) if (p && p !== ws) { tell(p, { t: 'ende' }); p.close(); } rooms.delete(room.code); } else { room.p[id] = null; tell(room.p[0], { t: 'weg', id }); } });
  if (!code) { if (rooms.size >= MAX_ROOMS) return bye('voll'); do code = Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join(''); while (rooms.has(code)); room = { code, p: [ws, null, null, null] }; rooms.set(code, room); }
  else { if ((wrong.get(ip) || 0) > 20) return bye('zuviel'); room = rooms.get(code.toUpperCase()); if (!room) { wrong.set(ip, (wrong.get(ip) || 0) + 1); return bye('unbekannt'); } id = room.p.indexOf(null); if (id < 0) { room = null; return bye('besetzt'); } room.p[id] = ws; }
  tell(ws, { t: 'da', code: room.code, id }); if (id) tell(room.p[0], { t: 'neu', id });
  // Gastgeber: erstes Zeichen = Empfaenger (0 = alle). Gast: geht an den Gastgeber, mit seiner Nummer davor.
  ws.on('message', (d, bin) => {
    if (bin || --ws.budget < 0) return; const m = d.toString(); if (id) { const h = room.p[0]; if (h?.readyState === 1 && h.bufferedAmount < 262144) h.send(id + m); return; }
    const to = +m[0], x = m.slice(1); for (let k = 1; k < 4; k++) if ((!to || to === k) && room.p[k]?.readyState === 1 && (to || room.p[k].bufferedAmount < 65536)) room.p[k].send(x);
  });
}
setInterval(() => { for (const ws of wss.clients) ws.budget = Math.min(240, ws.budget + 120); }, 1000).unref();
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20000).unref();
process.on('SIGTERM', () => process.exit(0));
http.listen(PORT, HOST, () => console.log('Vermittler laeuft auf ' + PORT));
