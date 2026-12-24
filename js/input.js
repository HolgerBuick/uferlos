// Tastatur, Maus, Gamepad und Touch -> einheitliche Eingaben { mx, my, dash, turn, focus } je Spieler.
const KEYS = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], dash: ['Space'], turn: ['KeyE'], focus: ['KeyQ', 'ShiftLeft'] },
  { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], dash: ['ShiftRight'], turn: ['Enter', 'NumpadEnter'], focus: ['Minus', 'Slash', 'Backspace'] },
];
export function createInput(stage, pad) {
  const held = new Set(), edge = new Set(), touch = { mx: 0, my: 0, dash: false, turn: false, focus: false }, last = [{}, {}]; let on = false, startEdge = false;
  const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
  addEventListener('keydown', e => { if (!on || typing(e) || e.metaKey || e.ctrlKey) return; if (!held.has(e.code)) edge.add(e.code); held.add(e.code); if (/^(Arrow|Space|Enter|Backspace|Slash)/.test(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => held.delete(e.code));
  const clear = () => { held.clear(); edge.clear(); Object.assign(touch, { mx: 0, my: 0, dash: false, turn: false, focus: false }); sid = null; knob(0, 0, false); pad.querySelectorAll('.held').forEach(b => b.classList.remove('held')); };
  addEventListener('blur', () => clear());
  stage.addEventListener('contextmenu', e => e.preventDefault());

  // Schwebender Stick: entsteht dort, wo der linke Daumen aufsetzt
  const base = pad.querySelector('#stick'), dot = base.firstElementChild; let sid = null, sx = 0, sy = 0, R = 46, sens = .5, fixed = false;
  function knob(x, y, vis) { base.classList.toggle('live', vis); dot.style.transform = `translate(${x}px,${y}px)`; if (!vis) base.style.left = base.style.top = ''; }
  stage.addEventListener('pointerdown', e => {
    if (!on) return;
    if (e.pointerType === 'mouse') { if (e.button === 0) touch.turn = true; if (e.button === 2) touch.dash = true; return; }
    if (sid === null) { sid = e.pointerId; sx = e.clientX; sy = e.clientY; if (fixed) { const r = base.getBoundingClientRect(); sx = r.x + r.width / 2; sy = r.y + r.height / 2; steer(e); return; } base.style.left = sx + 'px'; base.style.top = sy + 'px'; knob(0, 0, true); }
  });
  // Der erste Millimeter zaehlt: kleine tote Zone, volles Tempo schon vor dem Rand (je nach Empfindlichkeit), Rest folgt dem Daumen
  function steer(e) { let x = e.clientX - sx, y = e.clientY - sy; const d = Math.hypot(x, y);
    if (d > R && !fixed) { sx += x * (1 - R / d); sy += y * (1 - R / d); base.style.left = sx + 'px'; base.style.top = sy + 'px'; x = e.clientX - sx; y = e.clientY - sy; }
    const k = Math.min(1, R / (Math.hypot(x, y) || 1)); x *= k; y *= k; knob(x, y, true); const m = Math.hypot(x, y), v = m < 4 ? 0 : Math.min(1, m / (R * (1 - sens * .75))); touch.mx = m ? x / m * v : 0; touch.my = m ? y / m * v : 0; }
  addEventListener('pointermove', e => { if (e.pointerId === sid) steer(e); });
  const up = e => { if (e.pointerId === sid) { sid = null; touch.mx = touch.my = 0; knob(0, 0, false); } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  for (const b of pad.querySelectorAll('[data-a]')) {
    const a = b.dataset.a, end = () => { b.classList.remove('held'); if (a === 'focus') touch.focus = false; };
    b.addEventListener('pointerdown', e => { e.preventDefault(); touch[a] = true; b.classList.add('held'); try { b.setPointerCapture(e.pointerId); } catch {} });
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end);
  }

  function gamepad(i) {
    const p = (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(g => g && g.connected)[i]; if (!p) return null;
    const b = n => !!p.buttons[n]?.pressed, l = last[i], now = { dash: b(0) || b(5), turn: b(2) || b(1), start: b(9) }; let x = p.axes[0] || 0, y = p.axes[1] || 0; if (Math.hypot(x, y) < .2) x = y = 0;
    if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1;
    const r = { mx: x, my: y, dash: now.dash && !l.dash, turn: now.turn && !l.turn, focus: b(4) || b(6) || b(7) }; if (now.start && !l.start) startEdge = true; last[i] = now; return r;
  }
  const merge = (...l) => l.filter(Boolean).reduce((a, b) => ({ mx: a.mx || b.mx, my: a.my || b.my, dash: a.dash || b.dash, turn: a.turn || b.turn, focus: a.focus || b.focus }), { mx: 0, my: 0, dash: false, turn: false, focus: false });
  function keys(k) { const h = l => l.some(c => held.has(c)), d = l => l.some(c => edge.has(c)); return { mx: h(k.right) - h(k.left), my: h(k.down) - h(k.up), dash: d(k.dash), turn: d(k.turn), focus: h(k.focus) }; }
  let pads = 0; const count = () => (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(g => g && g.connected).length;
  return {
    // size: Radius in Pixeln, sens 0..1, fix: Stick bleibt an seinem Platz
    setup(size, s, fix) { R = size; sens = s; fixed = fix; const r = document.documentElement.style; r.setProperty('--stick', size * 2 + 16 + 'px'); },
    set active(v) { on = v; clear(); },
    // Kurzer Druck gilt fuer genau einen Rechenschritt
    read(n) {
      pads = count(); const t = { ...touch }; touch.dash = touch.turn = false;
      const r = n === 1 ? [merge(keys(KEYS[0]), keys(KEYS[1]), t, gamepad(0))] : [merge(keys(KEYS[0]), t, pads > 1 ? gamepad(0) : null), merge(keys(KEYS[1]), gamepad(pads > 1 ? 1 : 0))];
      edge.clear(); return r;
    },
    takeStart() { const v = startEdge; startEdge = false; return v; },
  };
}
