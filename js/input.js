// Der Finger malt vom Otter aus eine Spur aufs Wasser, der Otter schwimmt ihr nach. Wer am Ende der Spur ansetzt, malt weiter,
// wer den Otter wieder anfasst, faengt neu an. Woanders passiert nichts. Dasselbe mit der Maus. Dazu Tasten und Gamepad.
const V = 10, HURRY = .55, TOP = 17, GRIP = 58;                  // Tempo in Feldern je Sekunde, schneller bei viel Vorsprung; Griffweite in Pixeln
// at() liefert die Stelle des Otters auf dem Bildschirm, screen und world rechnen Feld und Pixel um, miss() meldet danebengetippt
export function createInput(stage, { at, screen, world, miss, first }) {
  const held = new Set(); let id = null, lx = 0, ly = 0, ox = 0, oy = 0, on = false, padStart = false, padA = false, path = [], v = null, lifted = false, keys = false;
  const drop = l => { if (id !== null) lifted = l; id = null; }, clear = () => { held.clear(); drop(false); path = []; v = null; lifted = false; };
  addEventListener('keydown', e => { if (!on || e.metaKey || e.ctrlKey || e.altKey || e.code === 'Space' && e.target.tagName === 'BUTTON') return; if (/^(Arrow|Space|Key[WASD])/.test(e.code)) { held.add(e.code); keys = true; drop(false); path = []; v = null; e.preventDefault(); } }); addEventListener('keyup', e => held.delete(e.code)); addEventListener('blur', clear);
  stage.addEventListener('contextmenu', e => e.preventDefault());
  const mark = () => { const q = world(lx + ox, ly + oy), l = path[path.length - 1] || v, n = l ? Math.hypot(q[0] - l[0], q[1] - l[1]) : 0; if (!l || n > .05) path.push([q[0], q[1], (l?.[2] || 0) + n]); };
  // Ein neuer Finger auf dem Otter uebernimmt immer, damit nie ein haengender Finger die Steuerung sperrt
  stage.addEventListener('pointerdown', e => { if (!on || first(e.clientX, e.clientY)) return; keys = false; let [x, y] = at(); const d = Math.hypot(x - e.clientX, y - e.clientY), l = path[path.length - 1], z = l && screen(l[0], l[1]), more = z && Math.hypot(z[0] - e.clientX, z[1] - e.clientY) < Math.min(GRIP, d); if (more) [x, y] = z; else if (d > GRIP) { if (id === null) miss(e.clientX, e.clientY); return; } id = e.pointerId; try { stage.setPointerCapture(id); } catch {} lx = e.clientX; ly = e.clientY; ox = x - lx; oy = y - ly; if (!more) { path = []; v = null; } lifted = false; });
  // Nicht genau in der Mitte angefasst: Der Rest gleicht sich auf den ersten Zentimetern aus
  stage.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const l = e.getCoalescedEvents?.() || []; for (const q of l.length ? l : [e]) { const m = Math.hypot(q.clientX - lx, q.clientY - ly), k = Math.exp(-m / 45); if (!m) continue; lx = q.clientX; ly = q.clientY; ox *= k; oy *= k; mark(); } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, e => { if (e.pointerId === id) drop(true); });
  // v laeuft die Spur ab, der Otter haengt an v. q[2] ist die Laenge der Spur bis zu diesem Punkt.
  function follow(p, dt) {
    if (!v) { if (!path.length) return null; v = [p.x, p.y, path[0][2]]; } const q0 = path[0], rest = q0 ? Math.hypot(q0[0] - v[0], q0[1] - v[1]) + path[path.length - 1][2] - q0[2] : 0, top = Math.min(TOP, V + rest * HURRY); let d = Math.min(top * dt, Math.max(.004, rest * (1 - Math.exp(-14 * dt))));
    while (d > 0 && path.length) { const q = path[0], n = Math.hypot(q[0] - v[0], q[1] - v[1]); if (n <= d) { v = path.shift(); d -= n; } else { v = [v[0] + (q[0] - v[0]) * d / n, v[1] + (q[1] - v[1]) * d / n, q[2] - n + d]; d = 0; } }
    const x = v[0] - p.x, y = v[1] - p.y, n = Math.hypot(x, y); if (id === null && !path.length) v = null; if (n < .004) return {}; const k = Math.min(1, TOP * 1.2 * dt / n); return { dx: x * k, dy: y * k };
  }
  return {
    set active(w) { on = w; clear(); }, get grip() { return id === null ? null : [lx, ly]; }, get keys() { return keys; }, get trail() { return v && path.length ? [v, ...path] : path; },
    stop() { drop(false); path = []; v = null; lifted = false; }, get lifted() { return lifted && !path.length; }, settle() { lifted = false; },
    read(p, dt) {
      const h = (...l) => l.some(k => held.has(k)); let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), y = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'); if (x || y) return { mx: x, my: y };
      const f = follow(p, dt); if (f) return f;
      const g = [...(navigator.getGamepads?.() || [])].find(g => g?.connected); if (g) { const b = g.buttons; x = (b[15]?.pressed || 0) - (b[14]?.pressed || 0) || g.axes[0]; y = (b[13]?.pressed || 0) - (b[12]?.pressed || 0) || g.axes[1]; if (Math.hypot(x, y) > .25) { keys = true; return { mx: x, my: y }; } } return {};
    },
    // Start und A am Gamepad: einmal je Druck, in jedem Bildschirm
    poll() { const g = [...(navigator.getGamepads?.() || [])].find(g => g?.connected), s = !!g?.buttons[9]?.pressed, a = !!g?.buttons[0]?.pressed, r = { start: s && !padStart, a: a && !padA }; padStart = s; padA = a; return r; },
  };
}
