// 25 Meere in fuenf Welten. Jede Welt bringt eine neue Idee, das fuenfte Meer ist ein Krake.
// shape: Form, land: Startinseln [x, y, Radius], rocks: Felsen, foes: Seetiere, pearls: Anzahl je Farbe, pairs: noetige Paare, curse: Fluchsteine, thread: Schnurlaenge
const R = (name, w, h, goal, x) => ({ name, w, h, goal, shape: 'rund', land: [[0, 0, 1.9]], ...x });
export const LEVELS = [
  R('Erste Welle', 24, 26, 55, { foes: { jelly: 1 }, thread: 34, tip: 'start' }),
  R('Zwei Quallen', 26, 30, 60, { shape: 'eckig', foes: { jelly: 3 }, thread: 34, tip: 'fuse' }),
  R('Perlentaucher', 28, 30, 55, { foes: { jelly: 2 }, pearls: [2, 2], pairs: 2, thread: 34, tip: 'perlen' }),
  R('Haibucht', 28, 32, 65, { shape: 'bohne', land: [[-.35, 0, 2]], foes: { shark: 1, jelly: 2 }, tip: 'hai' }),
  R('Der alte Krake', 30, 32, 75, { boss: 1, foes: { kraken: 1 }, thread: 36, tip: 'krake' }),
  R('Palmenatoll', 30, 34, 60, { shape: 'ring', land: [[0, .62, 2]], foes: { jelly: 3, puffer: 1 }, tip: 'puffer' }),
  R('Krabbenküste', 28, 32, 65, { shape: 'eckig', foes: { jelly: 2, shark: 1 }, crabs: 2, tip: 'crab' }),
  R('Drei Farben', 30, 34, 55, { shape: 'herz', land: [[0, .1, 2]], foes: { puffer: 1, jelly: 1 }, pearls: [2, 2, 2], pairs: 3 }),
  R('Felsengarten', 32, 34, 65, { rocks: [[-.5, -.4, 1.3], [.5, -.35, 1.5], [-.45, .5, 1.5], [.5, .5, 1.2], [0, -.72, 1.1]], foes: { shark: 2, puffer: 1 }, crabs: 1 }),
  R('Tintenkrake', 32, 34, 75, { shape: 'eckig', boss: 1, foes: { kraken: 1, puffer: 1 }, crabs: 1, thread: 36 }),
  R('Treibeis', 30, 34, 60, { shape: 'welle', land: [[0, 0, 1.9]], foes: { berg: 3, jelly: 1 }, tip: 'berg' }),
  R('Verfluchte Bucht', 30, 34, 60, { foes: { jelly: 2, berg: 2 }, pearls: [2, 2], pairs: 2, curse: 2, tip: 'fluch' }),
  R('Zwei Becken', 30, 38, 65, { shape: 'acht', land: [[0, 0, 1.8]], foes: { shark: 2, berg: 2 }, crabs: 1 }),
  R('Eisperlen', 32, 34, 55, { shape: 'kreuz', foes: { berg: 3, shark: 1 }, pearls: [3, 3, 2], pairs: 3, curse: 2 }),
  R('Eiskrake', 32, 34, 75, { boss: 1, foes: { kraken: 1, berg: 2 }, thread: 36 }),
  R('Feuerschlund', 30, 34, 60, { foes: { vent: 1, jelly: 2 }, land: [[0, .4, 2.2]], tip: 'vent' }),
  R('Sanduhr', 30, 38, 65, { shape: 'sanduhr', land: [[0, .55, 2]], foes: { vent: 1, shark: 1, puffer: 2 } }),
  R('Glutperlen', 32, 34, 55, { shape: 'bohne', land: [[-.4, .1, 2]], foes: { vent: 1, puffer: 1, jelly: 1 }, pearls: [2, 2, 2], pairs: 3, curse: 2 }),
  R('Zwillingsschlote', 32, 36, 65, { shape: 'ring', land: [[0, .6, 2.1]], foes: { vent: 2, shark: 1 }, crabs: 1 }),
  R('Lavakrake', 34, 36, 75, { shape: 'eckig', boss: 1, foes: { kraken: 1, puffer: 1 }, thread: 38 }),
  R('Lichterhafen', 32, 36, 65, { shape: 'kreuz', foes: { shark: 2, jelly: 3 }, crabs: 2 }),
  R('Vier Farben', 34, 36, 55, { foes: { puffer: 1, shark: 1, jelly: 1 }, pearls: [2, 2, 2, 2], pairs: 4, curse: 3 }),
  R('Nachtwache', 34, 36, 70, { shape: 'herz', land: [[0, .1, 2]], foes: { shark: 2, puffer: 2 }, crabs: 1 }),
  R('Sternenmeer', 34, 38, 60, { shape: 'acht', land: [[0, 0, 1.9]], foes: { vent: 1, berg: 2, jelly: 1 }, pearls: [3, 3, 2], pairs: 3, curse: 3 }),
  R('König der Tiefe', 36, 38, 80, { boss: 1, foes: { kraken: 1, shark: 1, puffer: 1 }, crabs: 2, thread: 40 }),
].map((l, i) => ({ ...l, world: i / 5 | 0 }));
export const par = l => Math.round((l.goal * l.w * l.h / 1000) * .95 + (l.pairs || 0) * 8 + 10);
// Endlos und Tagesmeer: Meere aus einer Zahl
export function ocean(n, seed) {
  let q = (seed * 7919 + n * 104729) >>> 0; const R = () => (q = (Math.imul(q, 1664525) + 1013904223) >>> 0) / 4294967296, pick = l => l[R() * l.length | 0], shape = pick(['rund', 'eckig', 'ring', 'kreuz', 'bohne', 'herz', 'welle', 'acht', 'sanduhr']), boss = n % 5 === 4, d = 2 + Math.min(4, n * .5) | 0, foes = {}; for (let k = 0; k < (boss ? 1 + n / 6 | 0 : d); k++) { const t = pick(['jelly', 'jelly', 'puffer', 'shark', 'berg', ...(n > 2 ? ['vent', 'shark'] : [])]); foes[t] = Math.min(t === 'vent' ? 2 : 3, (foes[t] || 0) + 1); } if (boss) foes.kraken = 1;
  const pairs = boss ? 0 : R() < .5 ? 1 + Math.min(3, R() * (1 + n / 2) | 0) : 0; return { name: boss ? 'Krakenmeer' : 'Meer ' + (n + 1), w: 28 + Math.min(6, n), h: 32 + Math.min(6, n), goal: boss ? 75 : pairs ? 55 : 60 + Math.min(10, n * 2), shape: boss ? pick(['rund', 'eckig']) : shape, land: [shape === 'ring' && !boss ? [0, .62, 2] : shape === 'bohne' && !boss ? [-.35, 0, 2] : [0, .05, 2]], foes, crabs: Math.min(3, n / 2 | 0), pearls: pairs ? Array(pairs).fill(2) : [], pairs, curse: pairs && n > 1 ? Math.min(4, n / 2 | 0) : 0, boss, thread: 34, world: (n + seed) % 5 };
}
