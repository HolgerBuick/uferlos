// Sucht zu jeder Vorgabe den besten Raum und schreibt js/levels.js.  node tools/bake.mjs
import { writeFileSync } from 'node:fs';
import { generate, BOSSES } from '../js/gen.js';
const L = (name, tip, seed, o, foes, iv, cap, hold, x = {}) => ({ name, tip, seed, o, foes, iv, cap, hold, delay: 2.5, ...x });
const B = (w, seed, o, foes, iv, cap, hp, hold) => L(BOSSES[w], 'boss', seed, o, foes, iv, cap, hold, { boss: { name: BOSSES[w], hp } });
const S = 4711, worlds = [[
  { name: 'Erstes Licht', tip: 'spiegel', map: ['###########', '#.........#', '#.........#', '>..../....#', '#.P.......#', '#.........#', '#####g#####'], foes: {}, turns: 1, iv: 9, hold: 3 },
  L('Aufgewacht', 'strahl', S + 31, { w: 11, h: 8, rot: 2, recv: 1, walls: 2, turns: 2 }, { drone: 1 }, 3.2, 3, 5.6),
  L('Umwege', 'fokus', S + 62, { w: 12, h: 8, rot: 4, recv: 1, walls: 3, turns: 3 }, { drone: 1 }, 4, 3, 6),
  L('Sabotage', 'saboteur', S + 93, { w: 12, h: 8, rot: 4, recv: 1, walls: 3, turns: 2 }, { drone: 3, saboteur: 2 }, 2.7, 5, 6.8),
  L('Geteilt', 'teiler', S + 124, { w: 12, h: 9, rot: 4, split: 1, recv: 2, walls: 2, turns: 3 }, { drone: 4, saboteur: 1 }, 2.5, 5, 7.4),
  B(0, 11, { w: 12, h: 9, rot: 4, recv: 1, walls: 1, turns: 2 }, { drone: 1 }, 5, 3, 3, 3.5),
], [
  L('Hörner', 'rammer', S + 155, { w: 13, h: 9, rot: 5, split: 1, recv: 2, walls: 3, turns: 3 }, { drone: 3, rammer: 3 }, 2.4, 6, 8),
  L('Zwei Sonnen', 'blau', S + 186, { w: 13, h: 9, rot: 5, colors: 2, recv: 2, walls: 3, turns: 3 }, { drone: 4, rammer: 2, saboteur: 1 }, 2.5, 6, 8),
  L('Unter Beschuss', 'shooter', S + 217, { w: 13, h: 9, rot: 5, split: 1, colors: 2, recv: 2, walls: 5, turns: 3 }, { drone: 3, shooter: 3 }, 2.3, 7, 9),
  L('Zellteilung', 'twin', 21, { w: 13, h: 9, rot: 5, split: 1, recv: 2, walls: 3, turns: 3 }, { twin: 3, drone: 2 }, 4, 4, 7.5),
  L('Weißglut', 'weiss', S + 248, { w: 13, h: 9, rot: 6, colors: 2, recv: 1, white: true, walls: 3, turns: 4 }, { drone: 4, shooter: 2, saboteur: 1 }, 2.7, 7, 9),
  B(1, 12, { w: 13, h: 9, rot: 5, split: 1, recv: 2, walls: 1, turns: 2 }, { drone: 3, saboteur: 1 }, 4.4, 4, 3, 4),
], [
  L('Durch die Ringe', 'portal', 31, { w: 13, h: 9, rot: 4, portal: 1, recv: 1, walls: 3, turns: 3 }, { drone: 4, twin: 2, saboteur: 1 }, 2.6, 7, 8),
  L('Koloss', 'brute', 4, { w: 14, h: 9, rot: 6, split: 1, recv: 2, walls: 3, turns: 3 }, { drone: 4, brute: 2 }, 3.7, 5, 9),
  L('Kreuzfeuer', 'geysir', 33, { w: 14, h: 9, rot: 6, colors: 2, recv: 2, walls: 5, turns: 4 }, { shooter: 3, rammer: 3, drone: 2 }, 2.4, 7, 9),
  L('Spiegelkabinett', '', S + 310, { w: 14, h: 10, rot: 7, split: 1, colors: 2, recv: 3, walls: 3, turns: 4 }, { drone: 4, rammer: 2, shooter: 2, saboteur: 1.5 }, 1.9, 9, 11),
  L('Glutnest', '', 351, { w: 14, h: 9, rot: 6, portal: 1, split: 1, recv: 2, walls: 3, turns: 3 }, { twin: 3, drone: 3, rammer: 2 }, 2.1, 9, 10),
  B(2, 13, { w: 14, h: 9, rot: 5, colors: 2, recv: 2, walls: 2, turns: 3 }, { drone: 3, rammer: 1, saboteur: 1 }, 3.8, 5, 4, 4),
], [
  L('Sternbild', 'stern', 411, { w: 14, h: 10, rot: 7, split: 1, portal: 1, recv: 2, walls: 3, turns: 4 }, { drone: 4, shooter: 2, saboteur: 2 }, 2.2, 9, 10),
  L('Doppelstern', '', 42, { w: 14, h: 10, rot: 7, split: 1, colors: 2, recv: 2, white: true, walls: 3, turns: 4 }, { drone: 3, twin: 2, rammer: 2 }, 2.1, 9, 10),
  L('Finsternis', 'stern', 431, { w: 14, h: 10, rot: 7, colors: 2, fixed: 1, recv: 2, walls: 4, turns: 4 }, { brute: 2, drone: 4, shooter: 1 }, 3.2, 6, 10),
  L('Milchstraße', '', 44, { w: 15, h: 10, rot: 7, portal: 1, colors: 2, recv: 2, walls: 3, turns: 4 }, { twin: 2, rammer: 2, shooter: 1, drone: 2, saboteur: 1 }, 3.1, 7, 9),
  L('Lichtbruch', '', S + 341, { w: 15, h: 10, rot: 7, split: 2, colors: 2, recv: 3, white: true, walls: 3, turns: 4 }, { drone: 5, rammer: 2, shooter: 2, saboteur: 1.5, brute: 1.5 }, 1.6, 11, 11.6),
  B(3, 14, { w: 15, h: 10, rot: 6, split: 1, colors: 2, recv: 2, white: true, walls: 2, turns: 3 }, { drone: 4, rammer: 1, twin: 2, saboteur: 1 }, 3.2, 6, 5, 4.5),
]];
const out = worlds.flatMap((w, k) => w.map(l => { const { o, seed, ...rest } = l; rest.world = k; if (o) { const g = generate(seed, o, 700); rest.map = g.map; rest.turns = g.turns; if (process.argv.includes('-v')) console.log(l.name, g.turns, g.used, '\n' + g.map.join('\n')); } return rest; }));
writeFileSync(new URL('../js/levels.js', import.meta.url), '// Erzeugt von tools/bake.mjs; die Karten duerfen von Hand geaendert werden (Zeichen: siehe js/sim.js), danach: node tools/test.mjs\nexport const LEVELS = [\n' + out.map(l => '  ' + JSON.stringify(l).replace(/"map":\[(.*?)\]/, (_, m) => '"map":[\n    ' + m.replace(/","/g, '",\n    "') + ']')).join(',\n') + '\n];\n');
