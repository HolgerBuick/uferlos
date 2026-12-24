// Der Otter macht den Daumen nach: gleicher Weg, gleiches Tempo, egal wo man aufsetzt. Steht der Daumen, steht der Otter.
// Wahlweise "zeigen": Er schwimmt dorthin, wo der Finger ist (so arbeitet immer die Maus). Dazu Tasten und Gamepad.
export const TOUCH_V = 22;                                       // hoechstes Tempo in Feldern je Sekunde
export function createInput(stage, ringEl, world) {
  const held = new Set(); let id = null, lx = 0, ly = 0, mouse = false, on = false, start = false, padStart = false, path = [], kx = 25, ky = 21, gain = 1.3, point = false, lifted = false, block = 0;
  const show = () => { ringEl.style.transform = `translate(${lx}px,${ly}px)`; }, end = () => { if (id !== null) lifted = !mouse && !point; id = null; mouse = false; ringEl.classList.remove('on'); }, clear = () => { held.clear(); end(); path = []; lifted = false; };
  addEventListener('keydown', e => { if (!on || e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Arrow|Space|Key[WASD])/.test(e.code)) { held.add(e.code); e.preventDefault(); } }); addEventListener('keyup', e => held.delete(e.code)); addEventListener('blur', clear);
  stage.addEventListener('contextmenu', e => e.preventDefault());
  // Ein neuer Finger uebernimmt immer, damit nie ein haengender Finger die Steuerung sperrt
  stage.addEventListener('pointerdown', e => { if (!on) return; id = e.pointerId; try { stage.setPointerCapture(id); } catch {} lx = e.clientX; ly = e.clientY; mouse = e.pointerType === 'mouse'; lifted = false; if (!mouse) { ringEl.classList.add('on'); show(); } });
  stage.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const l = e.getCoalescedEvents?.() || []; for (const q of l.length ? l : [e]) { const dx = q.clientX - lx, dy = q.clientY - ly; lx = q.clientX; ly = q.clientY; if (!mouse && !point && block <= 0 && (dx || dy)) path.push([dx * gain / kx, dy * gain / ky]); } if (!mouse) show(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, e => { if (e.pointerId === id) end(); });
  // Naechste Strecke auf dem Weg des Daumens; leicht geglaettet, weil Finger ruckweise gemeldet werden
  function follow(dt) { let rest = 0; for (const q of path) rest += Math.hypot(q[0], q[1]); if (rest < .002) { path = []; return null; } let d = Math.min(TOUCH_V * dt, Math.max(.004, rest * (1 - Math.exp(-45 * dt)))), x = 0, y = 0; while (d > 0 && path.length) { const q = path[0], n = Math.hypot(q[0], q[1]); if (n <= d) { x += q[0]; y += q[1]; d -= n; path.shift(); } else { const k = d / n; x += q[0] * k; y += q[1] * k; q[0] *= 1 - k; q[1] *= 1 - k; d = 0; } } return { dx: x, dy: y }; }
  return {
    set active(v) { on = v; clear(); }, set gain(v) { gain = v; }, set point(v) { point = v; clear(); },
    scale(x, y) { kx = x; ky = y; }, stop(t = .25) { path = []; lifted = false; block = t; }, get lifted() { return lifted && !path.length; }, settle() { lifted = false; }, get finger() { return id !== null && !mouse; },
    read(p, dt) {
      block -= dt; const h = (...l) => l.some(k => held.has(k)); let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), y = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'); if (x || y) return { mx: x, my: y };
      if (id !== null && (mouse || point)) { if (block > 0) return {}; const [wx, wy] = world(lx, ly - (mouse ? 0 : 44)); x = wx - p.x; y = wy - p.y; const d = Math.hypot(x, y); if (d < .06) return {}; const k = Math.min(TOUCH_V * dt, d * (1 - Math.exp(-14 * dt))) / d; return { dx: x * k, dy: y * k }; }
      const f = follow(dt); if (f) return f;
      const g = [...(navigator.getGamepads?.() || [])].find(g => g?.connected); if (g) { const b = g.buttons, s = !!b[9]?.pressed; if (s && !padStart) start = true; padStart = s; x = (b[15]?.pressed || 0) - (b[14]?.pressed || 0) || g.axes[0]; y = (b[13]?.pressed || 0) - (b[12]?.pressed || 0) || g.axes[1]; if (Math.hypot(x, y) > .25) return { mx: x, my: y }; } return {};
    }, takeStart() { const s = start; start = false; return s; },
  };
}
