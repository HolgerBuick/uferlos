// Anfassen und ziehen: Wer auf dem Otter ansetzt, hat ihn am Finger, er folgt genau der gemalten Spur. Daneben passiert nichts.
// Dasselbe mit der Maus. Dazu Tasten und Gamepad.
const V = 22, GRIP = 58;                                         // hoechstes Tempo in Feldern je Sekunde, Griffweite in Pixeln
// at() liefert die Stelle des Otters auf dem Bildschirm, world(x, y) das Feld unter einem Pixel, miss() meldet danebengetippt
export function createInput(stage, { at, world, miss }) {
  const held = new Set(); let id = null, lx = 0, ly = 0, ox = 0, oy = 0, on = false, start = false, padStart = false, path = [], v = null, lifted = false, keys = false;
  const drop = l => { if (id !== null) lifted = l; id = null; }, clear = () => { held.clear(); drop(false); path = []; v = null; lifted = false; };
  addEventListener('keydown', e => { if (!on || e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Arrow|Space|Key[WASD])/.test(e.code)) { held.add(e.code); keys = true; drop(false); path = []; v = null; e.preventDefault(); } }); addEventListener('keyup', e => held.delete(e.code)); addEventListener('blur', clear);
  stage.addEventListener('contextmenu', e => e.preventDefault());
  const mark = () => { const q = world(lx + ox, ly + oy), l = path[path.length - 1] || v; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > .02) path.push(q); };
  // Ein neuer Finger auf dem Otter uebernimmt immer, damit nie ein haengender Finger die Steuerung sperrt
  stage.addEventListener('pointerdown', e => { if (!on) return; keys = false; const [x, y] = at(); if (Math.hypot(x - e.clientX, y - e.clientY) > GRIP) { if (id === null) miss(); return; } id = e.pointerId; try { stage.setPointerCapture(id); } catch {} lx = e.clientX; ly = e.clientY; ox = x - lx; oy = y - ly; path = []; v = null; lifted = false; });
  // Nicht genau in der Mitte angefasst: Der Rest gleicht sich auf den ersten Zentimetern aus
  stage.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const l = e.getCoalescedEvents?.() || []; for (const q of l.length ? l : [e]) { const m = Math.hypot(q.clientX - lx, q.clientY - ly), k = Math.exp(-m / 45); if (!m) continue; lx = q.clientX; ly = q.clientY; ox *= k; oy *= k; mark(); } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, e => { if (e.pointerId === id) drop(true); });
  // v laeuft die Spur ab, der Otter haengt an v. So schneidet er bei schnellen Fingern keine Ecken ab.
  function follow(p, dt) {
    if (!v) { if (!path.length) return null; v = [p.x, p.y]; } let rest = 0, a = v; for (const q of path) { rest += Math.hypot(q[0] - a[0], q[1] - a[1]); a = q; } let d = Math.min(V * dt, Math.max(.004, rest * (1 - Math.exp(-45 * dt))));
    while (d > 0 && path.length) { const q = path[0], n = Math.hypot(q[0] - v[0], q[1] - v[1]); if (n <= d) { v = path.shift(); d -= n; } else { v = [v[0] + (q[0] - v[0]) * d / n, v[1] + (q[1] - v[1]) * d / n]; d = 0; } }
    const x = v[0] - p.x, y = v[1] - p.y, n = Math.hypot(x, y); if (id === null && !path.length) v = null; if (n < .004) return {}; const k = Math.min(1, V * 1.05 * dt / n); return { dx: x * k, dy: y * k };
  }
  return {
    set active(w) { on = w; clear(); }, get grip() { return id === null ? null : [lx, ly]; }, get keys() { return keys; }, slide() { if (id !== null) mark(); },
    stop() { drop(false); path = []; v = null; lifted = false; }, get lifted() { return lifted && !path.length; }, settle() { lifted = false; },
    read(p, dt) {
      const h = (...l) => l.some(k => held.has(k)); let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), y = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'); if (x || y) return { mx: x, my: y };
      const f = follow(p, dt); if (f) return f;
      const g = [...(navigator.getGamepads?.() || [])].find(g => g?.connected); if (g) { const b = g.buttons, s = !!b[9]?.pressed; if (s && !padStart) start = true; padStart = s; x = (b[15]?.pressed || 0) - (b[14]?.pressed || 0) || g.axes[0]; y = (b[13]?.pressed || 0) - (b[12]?.pressed || 0) || g.axes[1]; if (Math.hypot(x, y) > .25) { keys = true; return { mx: x, my: y }; } } return {};
    }, takeStart() { const s = start; start = false; return s; },
  };
}
