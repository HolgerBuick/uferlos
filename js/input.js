// Ein Finger reicht: Der Otter schwimmt dorthin, wohin der Daumen zieht, egal wo man aufsetzt.
// Es zaehlt nur die letzte Bewegung des Daumens (R Pixel Gedaechtnis), nicht der Abstand zu einem Mittelpunkt:
// deshalb gibt es kein Nachziehen beim Abbiegen und Umkehren. Dazu Maus, Tasten und Gamepad.
export function createInput(stage, ringEl) {
  const held = new Set(), dir = { x: 0, y: 0 }; let id = null, ax = 0, ay = 0, lx = 0, ly = 0, vx = 0, vy = 0, R = 12, on = false, mouse = null, start = false, padStart = false;
  const show = (x, y) => { ringEl.style.transform = `translate(${ax}px,${ay}px)`; ringEl.firstElementChild.style.transform = `translate(${x}px,${y}px)`; }, end = () => { id = null; mouse = null; dir.x = dir.y = 0; ringEl.classList.remove('on'); }, clear = () => { held.clear(); end(); };
  addEventListener('keydown', e => { if (!on || e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Arrow|Space|Key[WASD])/.test(e.code)) { held.add(e.code); e.preventDefault(); } }); addEventListener('keyup', e => held.delete(e.code)); addEventListener('blur', clear);
  stage.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('pointerdown', e => { if (!on || id !== null) return; id = e.pointerId; try { stage.setPointerCapture(id); } catch {} if (e.pointerType === 'mouse') { mouse = [e.clientX, e.clientY]; return; } ax = lx = e.clientX; ay = ly = e.clientY; vx = vy = 0; ringEl.classList.add('on'); show(0, 0); });
  const move = e => { if (e.pointerId !== id) return; if (mouse) { mouse = [e.clientX, e.clientY]; return; } for (const q of e.getCoalescedEvents?.().concat(e) || [e]) { const dx = q.clientX - lx, dy = q.clientY - ly, n = Math.hypot(dx, dy); if (!n) continue; lx = q.clientX; ly = q.clientY; const k = Math.exp(-n / R), g = R * (1 - k) / n; vx = vx * k + dx * g; vy = vy * k + dy * g; const l = Math.hypot(vx, vy); if (l > R * .32) { dir.x = vx / l; dir.y = vy / l; if (Math.abs(dir.x) < .12) dir.x = 0; if (Math.abs(dir.y) < .12) dir.y = 0; } ax = lx - dir.x * 26; ay = ly - dir.y * 26; show(dir.x * 26, dir.y * 26); } };
  stage.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, e => { if (e.pointerId === id) end(); });
  return {
    set active(v) { on = v; clear(); }, set reach(v) { R = v; },
    // px, py: Ort des Otters auf dem Bildschirm, fuer die Maus
    read(px, py) {
      const h = (...l) => l.some(k => held.has(k)); let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), y = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'); if (x || y) return { mx: x, my: y };
      if (mouse) { x = mouse[0] - px; y = (mouse[1] - py) * 1.15; return Math.hypot(x, y) > 14 ? { mx: x, my: y } : { mx: 0, my: 0 }; } if (dir.x || dir.y) return { mx: dir.x, my: dir.y };
      const p = [...(navigator.getGamepads?.() || [])].find(g => g?.connected); if (p) { const b = p.buttons, s = !!b[9]?.pressed; if (s && !padStart) start = true; padStart = s; x = (b[15]?.pressed || 0) - (b[14]?.pressed || 0) || p.axes[0]; y = (b[13]?.pressed || 0) - (b[12]?.pressed || 0) || p.axes[1]; if (Math.hypot(x, y) > .25) return { mx: x, my: y }; } return { mx: 0, my: 0 };
    }, takeStart() { const s = start; start = false; return s; },
  };
}
