// Die Seekarte: eine Reise von oben nach unten, Welt fuer Welt. Der Otter sitzt dort, wo es weitergeht.
import { LEVELS } from './levels.js'; import { WORLDS } from './worlds.js';
const css = c => '#' + c.toString(16).padStart(6, '0'), X = [50, 78, 62, 26, 18, 48], STEP = 86;
export const PER = 6;
export function voyage(stars, open, here) {
  let h = ''; WORLDS.forEach((W, w) => {
    const from = w * PER, ids = LEVELS.slice(from, from + PER).map((_, i) => from + i); if (!ids.length) return;
    const got = ids.reduce((a, i) => a + (stars[i] || 0), 0), shut = !open(from), H = ids.length * STEP + 24;
    const pts = ids.map((_, k) => [X[(k + w * 2) % X.length], 46 + k * STEP]);
    const path = pts.map(([x, y], k) => k ? `C ${pts[k - 1][0]} ${pts[k - 1][1] + STEP / 2} ${x} ${y - STEP / 2} ${x} ${y}` : `M ${x} ${y}`).join(' ');
    h += `<section class="${shut ? 'shut' : ''}" style="--a:${css(W.low)};--b:${css(W.deep)};--c:${css(W.shallow)};--s:${css(W.sand)}"><h3><span>${W.icon}</span>${W.name}<small><i class="star"></i>${got} / ${ids.length * 3}</small></h3><div style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${path}"/></svg>`;
    ids.forEach((i, k) => { const n = stars[i] || 0, o = open(i), L = LEVELS[i]; h += `<button data-l="${i}" style="left:${pts[k][0]}%;top:${pts[k][1]}px" ${o ? '' : 'disabled'} class="${L.boss ? 'boss' : ''}${n ? ' done' : ''}${i === here ? ' here' : ''}" aria-label="Meer ${i + 1}, ${L.name}${o ? '' : ', noch zu'}, ${n} Sterne"><b>${L.boss && o ? '🐙' : i + 1}</b><i>${[0, 1, 2].map(s => `<u class="${s < n ? 'on' : ''}"></u>`).join('')}</i>${i === here ? '<em>🦦</em>' : ''}</button>`; });
    h += '</div></section>';
  }); return h;
}
