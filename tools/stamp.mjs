// node tools/stamp.mjs          traegt Dateiliste und Pruefsumme in sw.js ein (vor jedem Commit, loest das Update aus)
// node tools/stamp.mjs --check  meldet einen Fehler, wenn das vergessen wurde
import { createHash } from 'node:crypto'; import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname);
const files = ['index.html', 'style.css', 'manifest.webmanifest', ...['js', 'vendor', 'fonts', 'icons'].flatMap(d => readdirSync(d).filter(f => !/LICENSE|share|^(plan|bot)\.js/.test(f)).sort().map(f => d + '/' + f))];
const h = createHash('sha256'); for (const f of files) h.update(f).update(readFileSync(f)); const old = readFileSync('sw.js', 'utf8'); h.update(old.replace(/const (VERSION|FILES) = .*/g, ''));
const now = old.replace(/const VERSION = .*/, `const VERSION = '${h.digest('hex').slice(0, 10)}';`).replace(/const FILES = .*/, `const FILES = ${JSON.stringify(['./', ...files.slice(1)])};`);
if (process.argv.includes('--check')) { if (now !== old) { console.error('sw.js ist veraltet: node tools/stamp.mjs ausfuehren'); process.exit(1); } console.log('sw.js aktuell'); } else { writeFileSync('sw.js', now); console.log(now.match(/VERSION = .*/)[0]); }
