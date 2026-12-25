// Die Heimatinsel: Wer gerettet ist, wohnt hier. Gebaeude helfen im Spiel.
import { create, rnd, LAND, WATER, C } from './sim.js';
export const BUILD = [
  { id: 'seil', m: 'hut', icon: '🧵', name: 'Seilerei', text: 'Deine Schnur wird länger', cost: [30, 140, 320] },
  { id: 'eis', m: 'igloo', icon: '❄️', name: 'Eiskeller', text: 'Zu Beginn sind die Seetiere eingefroren', cost: [80, 200, 380] },
  { id: 'markt', m: 'mill', icon: '🐚', name: 'Windmühle', text: 'Du bekommst mehr Muscheln', cost: [100, 240, 420] },
  { id: 'herz', m: 'tent', icon: '❤️', name: 'Kräuterzelt', text: 'Ein Herz mehr', cost: [150, 450] },
  { id: 'schild', m: 'icecastle', icon: '🛡️', name: 'Schutzburg', text: 'Der erste Treffer in jedem Meer tut nichts', cost: [400] },
  { id: 'turm', m: 'lighthouse', icon: '🗼', name: 'Leuchtturm', text: 'Alle Tipps sind gratis', cost: [700] },
];
// Kleiderschrank: Huete und Schnuere (vier Farben im Wechsel), reiner Spass
export const HATS = [['', '🚫', 0], ['cap', '🧢', 40], ['blume', '🌸', 80], ['party', '🥳', 120], ['koch', '👨‍🍳', 180], ['pirat', '🏴‍☠️', 260], ['zauber', '🧙', 360], ['krone', '👑', 600], ['hase', '🐰', 500], ['pilz', '🍄', 450], ['stern', '⭐', 800], ['helm', '⛑️', 350]];
export const ROPES = [[0xf0394a, 0xf0394a, 0xffffff, 0xffffff], [0xffc93c, 0xffc93c, 0x39b54a, 0x39b54a], [0xff7ac0, 0xff7ac0, 0xfff0b0, 0xfff0b0], [0x18b7c9, 0x18b7c9, 0xffffff, 0x18b7c9], [0xf0394a, 0xffa11f, 0xffe03c, 0x3ecf52, 0x2f8df0, 0x9a5cf0], [0xffb700, 0xffd84a, 0xfff6c8, 0xffd84a], [0x7c5cff, 0x2fe0d0, 0xff6fae, 0xfff2a0], [0x27314d, 0xffffff, 0x27314d, 0xffa62b]], ROPE_COST = [0, 30, 60, 100, 200, 400, 550, 750];
// Alle 20 Minuten findet ein Bewohner Muscheln, hoechstens acht auf einmal
export const GIFT = 20 * 60e3, gifts = (since, now, n) => Math.max(0, Math.min(8, n, Math.floor((now - since) / GIFT)));
export const boon = b => ({ rope: (b.seil || 0) * 4, calm: [0, 5, 8, 12][b.eis || 0], market: (b.markt || 0) * .25, shield: !!b.schild });
export const cheapest = save => { const l = BUILD.filter(b => (save.build[b.id] || 0) < b.cost.length).map(b => b.cost[save.build[b.id] || 0]); return l.length ? Math.min(...l) : Infinity; };
const SLOT = [[-.5, -.42], [.52, -.36], [.02, -.72], [-.6, .3], [.6, .28], [-.04, .76]];
// folk: gerettete Freunde als Buchstaben, pearls: Zahl der Sonnenperlen
export function home(folk, build, pearls, neu) {
  const n = folk.length, r = 2.1 + Math.sqrt(n) * .5 + Object.keys(build).length * .4, D = 34, s = create({ name: 'Heimat', w: D, h: D, land: [[0, 0, r]], shape: 'rund', world: 0 }, { seed: 7 });
  s.home = true; s.mood = Math.min(1, pearls / 5); s.view = r * 2 + 4.2; s.p.y += r * .35; s.p.sy = s.p.y; const mid = s.W / 2;
  s.builds = BUILD.filter(b => build[b.id]).map(b => { const [x, y] = SLOT[BUILD.indexOf(b)], k = r * .86; return { m: b.m, x: mid + x * k, y: mid + y * k, size: (b.m === 'mill' ? .62 : b.m === 'icecastle' ? .8 : b.m === 'lighthouse' ? .65 : 1.1) * (1 + build[b.id] * .22), neu: neu === b.id }; });
  const show = folk.length > 46 ? Array.from({ length: 46 }, (_, i) => folk[Math.floor(i * folk.length / 46)]) : folk;   // bunt gemischt
  for (const t of show) { let x = mid, y = mid; for (let k = 0; k < 30; k++) { const a = rnd(s) * 6.283, d = Math.sqrt(rnd(s)) * (r - .7); x = mid + Math.cos(a) * d; y = mid + Math.sin(a) * d; if (s.builds.every(b => Math.hypot(b.x - x, b.y - y) > 1.2) && Math.hypot(s.p.x - x, s.p.y - y) > .8) break; } s.folk.push({ id: s.nextId++, t, x, y, home: true }); }
  return s;
}
