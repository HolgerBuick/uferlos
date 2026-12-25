// Die fertigen Meere: Vorgaben aus specs.js, Plaetze der Freunde aus places.js
import { SPECS, ENDLESS } from './specs.js'; import { PLACES } from './places.js';
const fill = (L, i) => PLACES[i] ? { ...L, par: PLACES[i][0], friends: PLACES[i][1] } : L;
export const LEVELS = SPECS.map(fill), POOL = ENDLESS.map((L, i) => fill(L, i + SPECS.length)).filter(L => L.friends);
export const PAR_BOSS = 110;                                      // Sekunden fuer den Stern gegen einen Kraken
export const ocean = (n, seed) => ({ ...POOL[(n * 7 + seed) % POOL.length], name: 'Meer ' + (n + 1) });
