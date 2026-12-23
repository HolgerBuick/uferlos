// Sucht zu jeder Vorgabe den besten Raum und schreibt js/levels.js.  node tools/bake.mjs
import { writeFileSync } from 'node:fs';
import { generate } from '../js/gen.js';
const spec = [
  { name: 'Erstes Licht', tip: 'spiegel', map: ['###########', '#.........#', '#.........#', '>..../....#', '#.P.......#', '#.........#', '#####g#####'], foes: {}, turns: 1 },
  { name: 'Aufgewacht', tip: 'strahl', o: { w: 11, h: 8, rot: 2, recv: 1, walls: 2, turns: 2 }, foes: { drone: 1 }, iv: 4, cap: 3 },
  { name: 'Umwege', tip: 'fokus', o: { w: 12, h: 8, rot: 4, recv: 1, walls: 3, turns: 3 }, foes: { drone: 1 }, iv: 5, cap: 3 },
  { name: 'Sabotage', tip: 'saboteur', o: { w: 12, h: 8, rot: 4, recv: 1, walls: 3, turns: 2 }, foes: { drone: 3, saboteur: 2 }, iv: 3.4, cap: 5 },
  { name: 'Geteilt', tip: 'teiler', o: { w: 12, h: 9, rot: 4, split: 1, recv: 2, walls: 2, turns: 3 }, foes: { drone: 4, saboteur: 1 }, iv: 3.1, cap: 5 },
  { name: 'Hörner', tip: 'rammer', o: { w: 13, h: 9, rot: 5, split: 1, recv: 2, walls: 3, turns: 3 }, foes: { drone: 3, rammer: 3 }, iv: 3, cap: 6 },
  { name: 'Zwei Sonnen', tip: 'blau', o: { w: 13, h: 9, rot: 5, colors: 2, recv: 2, walls: 3, turns: 3 }, foes: { drone: 4, rammer: 2, saboteur: 1 }, iv: 2.8, cap: 7 },
  { name: 'Unter Beschuss', tip: 'shooter', o: { w: 13, h: 9, rot: 5, split: 1, colors: 2, recv: 2, walls: 5, turns: 3 }, foes: { drone: 3, shooter: 3 }, iv: 2.8, cap: 7 },
  { name: 'Weißglut', tip: 'weiss', o: { w: 13, h: 9, rot: 6, colors: 2, recv: 1, white: true, walls: 3, turns: 4 }, foes: { drone: 4, shooter: 2, saboteur: 1 }, iv: 3.2, cap: 7 },
  { name: 'Koloss', tip: 'brute', seed: 4, tries: 400, o: { w: 14, h: 9, rot: 6, split: 1, recv: 2, walls: 3, turns: 3 }, foes: { drone: 4, brute: 2 }, iv: 4.6, cap: 5 },
  { name: 'Spiegelkabinett', tip: '', o: { w: 14, h: 10, rot: 7, split: 1, colors: 2, recv: 3, walls: 3, turns: 4 }, foes: { drone: 4, rammer: 2, shooter: 2, saboteur: 1.5 }, iv: 2.3, cap: 9 },
  { name: 'Lichtbruch', tip: '', o: { w: 15, h: 10, rot: 7, split: 2, colors: 2, recv: 3, white: true, walls: 3, turns: 4 }, foes: { drone: 5, rammer: 2, shooter: 2, saboteur: 1.5, brute: 1.5 }, iv: 2, cap: 11 },
];
const out = spec.map((l, n) => { const { o, seed, tries, ...rest } = l; rest.hold = n ? 5 + n * .6 : 3; rest.iv = l.iv && +(l.iv * .8).toFixed(2); rest.delay = 2.5; if (o) { const g = generate(seed ?? 4711 + n * 31, o, tries ?? 1500); rest.map = g.map; rest.turns = g.turns; console.log(l.name, 'Drehungen', g.turns, 'Spiegel im Weg', g.used, 'Anteil Loesungen', g.share.toFixed(3)); console.log(g.map.join('\n')); } return rest; });
writeFileSync(new URL('../js/levels.js', import.meta.url), '// Erzeugt von tools/bake.mjs; die Karten duerfen von Hand geaendert werden (Zeichen: siehe js/sim.js), danach: node tools/test.mjs\nexport const LEVELS = [\n' + out.map(l => '  ' + JSON.stringify(l).replace(/"map":\[(.*?)\]/, (_, m) => '"map":[\n    ' + m.replace(/","/g, '",\n    "') + ']')).join(',\n') + '\n];\n');
