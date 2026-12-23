// Zeichnet den Zustand aus sim.js. Liest nur, aendert nie etwas am Spiel.
import * as T from '../vendor/three.module.min.js';
import { FOES, GOLD, BLUE, turnable, trace, CFG } from './sim.js';

const BEAM_Y = .62, COL = { 1: 0xffb52e, 2: 0x35b8ff, 3: 0xfff4e0 }, PCOL = [0xff6a4d, 0x5fe0b0];
const FOG = 0x0c2a2e, lerp = (a, b, k) => a + (b - a) * k, ease = (r, dt) => 1 - Math.exp(-r * dt);
const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createView(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  const scene = new T.Scene(); scene.background = new T.Color(FOG); scene.fog = new T.Fog(FOG, 24, 62);
  const cam = new T.PerspectiveCamera(38, 1, .5, 120);
  scene.add(new T.HemisphereLight(0xbfe6e0, 0x3a2420, .55));
  const sun = new T.DirectionalLight(0xffdcb0, 1.75); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 40 }); scene.add(sun, sun.target);
  { // Spiegelnde Flaechen brauchen eine Umgebung
    const p = new T.PMREMGenerator(gl), e = new T.Scene(); e.background = new T.Color(0x1d4a4c);
    const add = (c, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.material.color.multiplyScalar(4); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    add(0xffd9a0, 0, 8, -6, 12, 4); add(0xff8a5c, -9, 3, 3, 5, 6); add(0x8fe0e8, 9, 4, 2, 4, 8); add(0xffffff, 0, 10, 4, 5, 5);
    scene.environment = p.fromScene(e, .03).texture; scene.environmentIntensity = .22; p.dispose();
  }

  /* ----- gemeinsame Formen und Materialien ----- */
  const std = (color, rough = .8, metal = 0, x = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...x });
  const glow = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  const M = { stone: std(0xffffff, .85), brass: std(0xe0a24a, .28, 1), dark: std(0x2b2f33, .55, .5), mirror: std(0xf3fbff, .12, .85, { emissive: 0x6f9ea0, emissiveIntensity: .5 }), glass: new T.MeshStandardMaterial({ color: 0x9ff0e4, roughness: .05, metalness: .2, transparent: true, opacity: .45, emissive: 0x2a8f86, emissiveIntensity: .5 }),
    cream: std(0xf7ead2, .45), shell: std(0x3a1f2b, .42, .35), armor: std(0x6b2a30, .5, .4), visor: std(0x14181a, .15, .3), eye: new T.MeshBasicMaterial({ color: 0xff5a36 }) };
  const G = { box: new T.BoxGeometry(1, 1, 1), ball: new T.SphereGeometry(1, 20, 14), ico: new T.IcosahedronGeometry(1, 0), oct: new T.OctahedronGeometry(1, 0), dode: new T.DodecahedronGeometry(1, 0), cyl: new T.CylinderGeometry(1, 1, 1, 24), cone: new T.ConeGeometry(1, 1, 5), ring: new T.TorusGeometry(1, .09, 8, 32), plane: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), disc: new T.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2) };
  const mesh = (g, m, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, sh = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = sh; o.receiveShadow = sh; return o; };
  const grad = (fn, w = 64, h = 64) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  const softLine = grad((x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#000'); g.addColorStop(.5, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, 4, 64);
  const softDot = grad((x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#777'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  const spot = (c, s, o = .6) => { const m = glow(c, o); m.map = softDot; const p = mesh(G.plane, m, 0, .03, 0, s, 1, s, false); return p; };

  for (const m of [M.brass, M.mirror]) { m.envMap = scene.environment; m.envMapIntensity = 1; }

  /* ----- Funken ----- */
  const NP = 700, pos = new Float32Array(NP * 3), pcol = new Float32Array(NP * 3), size = new Float32Array(NP), parts = Array.from({ length: NP }, () => ({ life: 0 })); let pi = 0;
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('color', new T.BufferAttribute(pcol, 3)); pg.setAttribute('size', new T.BufferAttribute(size, 1));
  const pm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { h: { value: 800 } },
    vertexShader: 'attribute float size;attribute vec3 color;uniform float h;varying vec3 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*h/-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6)*2.,1.);}' });
  const cloud = new T.Points(pg, pm); cloud.frustumCulled = false; scene.add(cloud);
  const tmpc = new T.Color();
  function burst(x, y, z, n, color, v = 4, s = .16, life = .6, up = 1) {
    for (let i = 0; i < n; i++) { const p = parts[pi = (pi + 1) % NP], a = Math.random() * 6.283, b = Math.random() * v; Object.assign(p, { x, y, z, vx: Math.cos(a) * b, vz: Math.sin(a) * b, vy: Math.random() * v * .7 * up, life: life * (.5 + Math.random() * .7), max: life, s: s * (.5 + Math.random()), c: tmpc.set(color).clone() }); }
  }
  function tickParts(dt) {
    parts.forEach((p, i) => { if (p.life <= 0) { size[i] = 0; return; } p.life -= dt; p.vy -= 7 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05) { p.y = .05; p.vy *= -.4; } const k = Math.max(0, p.life / p.max); pos.set([p.x, p.y, p.z], i * 3); pcol.set([p.c.r * k, p.c.g * k, p.c.b * k], i * 3); size[i] = p.s * (.4 + k); });
    pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = pg.attributes.size.needsUpdate = true;
  }
  const rings = []; for (let i = 0; i < 10; i++) { const r = mesh(G.disc, glow(0xffffff, 0), 0, .1, 0, 1, 1, 1, false); r.visible = false; r.userData = { t: 0 }; scene.add(r); rings.push(r); } let ri = 0;
  function wave(x, z, color, to = 2, dur = .45, y = .12) { const r = rings[ri = (ri + 1) % rings.length]; r.position.set(x, y, z); r.material.color.set(color); r.userData = { t: dur, dur, to }; r.visible = true; }

  /* ----- Raum ----- */
  let room = null, optics = new Map(), crystals = new Map(), sources = [], foes = new Map(), shots = [], warns = [], players = [], map = null, size0 = { w: 13, h: 9 }, state = null;
  function build(s) {
    if (room) { scene.remove(room); room.traverse(o => o.isInstancedMesh && o.dispose()); }
    state = s; map = s.map; room = new T.Group(); scene.add(room); optics = new Map(); crystals = new Map(); sources = [];
    for (const f of foes.values()) scene.remove(f); foes = new Map(); for (const o of [...shots, ...warns, ...players]) scene.remove(o); shots = []; warns = []; players = [];
    size0 = { w: map.w, h: map.h }; sun.position.set(map.w / 2 - 6, 15, map.h / 2 - 7); sun.target.position.set(map.w / 2, 0, map.h / 2);
    const rnd = (i, k = 1) => { const v = Math.sin(i * 127.1 * k + 311.7) * 43758.5; return v - Math.floor(v); }, m4 = new T.Matrix4(), c = new T.Color(), n = map.cells.length;
    const wallN = map.cells.filter(q => '#er'.includes(q.t)).length;
    const floor = new T.InstancedMesh(G.box, M.stone, n), wall = new T.InstancedMesh(G.box, M.stone, wallN), cap = new T.InstancedMesh(G.box, M.stone, wallN); let w = 0;
    map.cells.forEach((q, i) => {
      const x = i % map.w, z = i / map.w | 0, inner = x && z && x < map.w - 1 && z < map.h - 1;
      m4.makeScale(.965, .4, .965).setPosition(x + .5, -.2 - rnd(i) * .035, z + .5); floor.setMatrixAt(i, m4);
      floor.setColorAt(i, c.setHSL(.485 + rnd(i, 2) * .02, .24, ((x + z) & 1 ? .235 : .27) + rnd(i, 3) * .025));
      if ('#er'.includes(q.t)) { const h = (inner ? .95 : z === map.h - 1 ? .62 : 1.05) + (q.t === '#' ? rnd(i, 4) * .12 : 0);
        m4.makeScale(.98, h + .8, .98).setPosition(x + .5, h / 2 - .4, z + .5); wall.setMatrixAt(w, m4); wall.setColorAt(w, c.setHSL(.035 + rnd(i, 5) * .015, .42, .3 + rnd(i, 6) * .05));
        m4.makeScale(1.02, .1, 1.02).setPosition(x + .5, h, z + .5); cap.setMatrixAt(w, m4); cap.setColorAt(w, c.setHSL(.06, .45, .5 + rnd(i, 7) * .06)); w++;
        if (q.t === 'e') source(q, x + .5, z + .5, h); if (q.t === 'r') crystal(q, i, x + .5, z + .5, h); }
      if ('msf'.includes(q.t)) optic(q, i, x + .5, z + .5);
    });
    for (const o of [floor, wall, cap]) { o.castShadow = o !== floor; o.receiveShadow = true; room.add(o); }
    // Truemmer-Inseln in der Tiefe
    const N = 90, isl = new T.InstancedMesh(G.box, M.stone, N); for (let i = 0; i < N; i++) { const a = rnd(i, 8) * 6.283, d = 12 + rnd(i, 9) * 26, hh = 2 + rnd(i, 10) * 9, sx = 1 + rnd(i, 11) * 3; m4.makeScale(sx, hh, sx).setPosition(map.w / 2 + Math.cos(a) * d, -6 - rnd(i, 12) * 9, map.h / 2 + Math.sin(a) * d); isl.setMatrixAt(i, m4); isl.setColorAt(i, c.setHSL(rnd(i, 13) > .8 ? .04 : .49, .3, .2)); } room.add(isl);
    room.add(mesh(G.box, std(0x0a2226, 1, 0, { emissive: 0x0c2a2e, emissiveIntensity: .8 }), map.w / 2, -2.3, map.h / 2, map.w * .97, 4, map.h * .97));
    s.players.forEach((p, i) => { const o = hero(PCOL[i]); o.position.set(p.x, 0, p.y); scene.add(o); players.push(o); });
    look.set(s.players[0].x, 0, s.players[0].y);
  }
  function source(q, x, z, h) {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = -q.d * Math.PI / 2;
    g.add(mesh(G.cyl, M.brass, 0, h + .08, 0, .4, .14, .4)); const lamp = mesh(G.ball, new T.MeshBasicMaterial({ color: COL[q.c] }), 0, h + .22, 0, .25, .25, .25, false);
    const lens = mesh(G.cyl, M.brass, .46, BEAM_Y, 0, .24, .16, .24); lens.rotation.z = Math.PI / 2; const halo = new T.Sprite(new T.SpriteMaterial({ fog: false, map: softDot, color: COL[q.c], blending: T.AdditiveBlending, depthWrite: false, opacity: .8 })); halo.position.y = h + .25; halo.scale.setScalar(1.7);
    g.add(lamp, lens, halo); room.add(g); sources.push(halo);
  }
  function crystal(q, i, x, z, h) {                              // Form zeigt die Farbe: Kugel = Gold, Oktaeder = Blau, Stern = beides
    const g = new T.Group(); g.position.set(x, h, z); const col = COL[q.c], mat = std(col, .15, 0, { emissive: col, emissiveIntensity: .12, transparent: true, opacity: .95 }), gem = new T.Group();
    if (q.c === GOLD) gem.add(mesh(G.ball, mat, 0, 0, 0, .27)); else if (q.c === BLUE) gem.add(mesh(G.oct, mat, 0, 0, 0, .27, .4, .27)); else { gem.add(mesh(G.oct, mat, 0, 0, 0, .2, .46, .2)); const b = mesh(G.oct, mat, 0, 0, 0, .46, .2, .2), d = mesh(G.oct, mat, 0, 0, 0, .2, .2, .46); gem.add(b, d); }
    gem.position.y = .4; const ring = mesh(G.ring, M.brass, 0, .1, 0, .38); ring.rotation.x = Math.PI / 2; const halo = new T.Sprite(new T.SpriteMaterial({ fog: false, map: softDot, color: col, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 })); halo.position.y = .4; halo.scale.setScalar(2.6);
    g.add(gem, ring, halo); room.add(g); crystals.set(i, { gem, mat, halo, k: 0, c: q.c });
  }
  function optic(q, i, x, z) {                                   // drehbar = runder Messingfuss, fest = eckiger Steinblock mit Bolzen
    const g = new T.Group(), top = new T.Group(); g.position.set(x, 0, z); const fixed = q.t === 'f';
    if (fixed) { g.add(mesh(G.box, M.dark, 0, .15, 0, .8, .32, .8)); for (const a of [-.3, .3]) for (const b of [-.3, .3]) g.add(mesh(G.cyl, M.brass, a, .33, b, .06, .06, .06)); }
    else { g.add(mesh(G.cyl, M.dark, 0, .08, 0, .44, .18, .44), mesh(G.cyl, M.brass, 0, .2, 0, .3, .1, .3)); }
    top.add(mesh(G.box, q.t === 's' ? M.glass : M.mirror, 0, .66, 0, 1.02, .62, .05, q.t !== 's'));
    for (const a of [-.53, .53]) top.add(mesh(G.box, fixed ? M.dark : M.brass, a, .62, 0, .07, .84, .13)); top.add(mesh(G.box, fixed ? M.dark : M.brass, 0, 1.0, 0, 1.1, .07, .13), mesh(G.box, fixed ? M.dark : M.brass, 0, .33, 0, 1.1, .07, .13));
    top.rotation.y = q.o ? -Math.PI / 4 : Math.PI / 4; g.add(top); room.add(g); optics.set(i, { g, top, o: q.o, to: top.rotation.y, hint: 0 });
  }
  function hero(color) {                                         // kleiner Laternenwaechter mit Schal
    const g = new T.Group(), body = new T.Group(), sc = std(color, .7, 0, { emissive: color, emissiveIntensity: .25 }); g.add(body);
    body.add(mesh(new T.CapsuleGeometry(.2, .2, 6, 18), M.cream, 0, .4, 0), mesh(G.ball, M.cream, 0, .82, 0, .25, .24, .25), mesh(G.ball, M.visor, 0, .82, .07, .2, .15, .2));
    const eyes = new T.MeshBasicMaterial({ color: 0xbff8ff }); body.add(mesh(G.ball, eyes, -.075, .84, .25, .035, .06, .03, false), mesh(G.ball, eyes, .075, .84, .25, .035, .06, .03, false));
    const collar = mesh(new T.TorusGeometry(.19, .065, 8, 20), sc, 0, .63, 0); collar.rotation.x = Math.PI / 2; body.add(collar, mesh(G.cyl, M.brass, 0, 1.08, 0, .05, .08, .05)); const lamp = mesh(G.ball, new T.MeshBasicMaterial({ color: 0xffe9b0 }), 0, 1.16, 0, .07, .07, .07, false); body.add(lamp);
    const feet = [-.11, .11].map(x => mesh(G.ball, M.dark, x, .08, 0, .1, .08, .14)); feet.forEach(f => g.add(f));
    const tail = Array.from({ length: 6 }, (_, i) => { const m = mesh(G.box, sc, 0, .6, 0, .17 - i * .015, .05, .17); scene.add(m); return m; });
    g.scale.setScalar(1.15); const ring = spot(color, 1.5, .35); g.add(ring); g.userData = { body, feet, tail, lamp, ring, ph: 0, color }; g.addEventListener('removed', () => tail.forEach(t => scene.remove(t))); return g;
  }
  function foeMesh(t) {
    const g = new T.Group(), b = new T.Group(); g.add(b); const eye = (x, y, z, s) => mesh(G.ball, M.eye, x, y, z, s, s, s, false);
    if (t === 'drone') { b.add(mesh(G.ico, M.shell, 0, 0, 0, .28), eye(0, .04, .2, .11)); const r = mesh(G.ring, M.eye, 0, 0, 0, .36, .36, .36, false); r.rotation.x = Math.PI / 2; b.add(r); g.userData.spin = r; }
    if (t === 'saboteur') { const m = std(0x5fd36a, .4, .2, { emissive: 0x1f7a2d, emissiveIntensity: .6 }); b.add(mesh(G.ball, m, 0, 0, 0, .22, .17, .26), eye(-.08, .06, .22, .05), eye(.08, .06, .22, .05)); for (let i = 0; i < 6; i++) { const l = mesh(G.box, M.dark, (i % 2 ? 1 : -1) * .26, -.1, (i / 2 | 0) * .16 - .16, .26, .04, .04); l.rotation.z = (i % 2 ? -1 : 1) * .7; b.add(l); } }
    if (t === 'rammer') { b.add(mesh(G.dode, M.armor, 0, 0, -.05, .3)); for (const x of [-.17, .17]) { const h = mesh(G.cone, M.cream, x, .06, .34, .08, .42, .08); h.rotation.x = Math.PI / 2; b.add(h); } b.add(eye(-.1, .12, .24, .055), eye(.1, .12, .24, .055)); }
    if (t === 'shooter') { b.add(mesh(G.oct, M.shell, 0, .1, 0, .26, .46, .26)); const o = mesh(G.ball, M.eye, 0, .16, .25, .12, .12, .12, false); b.add(o); g.userData.orb = o; const r = mesh(G.ring, M.brass, 0, -.1, 0, .3); r.rotation.x = Math.PI / 2; b.add(r); }
    if (t === 'brute') { b.add(mesh(G.dode, M.dark, 0, .08, 0, .52, .6, .52), mesh(G.box, M.armor, -.44, .18, 0, .26, .4, .42), mesh(G.box, M.armor, .44, .18, 0, .26, .4, .42), mesh(G.box, M.eye, 0, .2, .47, .34, .08, .06, false)); }
    b.position.y = t === 'brute' ? .58 : .55; Object.assign(g.userData, { b, t, k: 0, ph: Math.random() * 6 }); scene.add(g); return g;
  }

  /* ----- Strahlen ----- */
  const beams = [], ghosts = [], ghostMat = { 1: glow(COL[1], .5), 2: glow(COL[2], .5) };
  const coreMat = { 1: new T.MeshBasicMaterial({ color: 0xffe3a0 }), 2: new T.MeshBasicMaterial({ color: 0xb8ecff }) }, haloMat = {}, floorMat = {};
  for (const c of [1, 2]) { haloMat[c] = glow(COL[c], .6); haloMat[c].map = softLine; haloMat[c].side = T.DoubleSide; floorMat[c] = glow(COL[c], .26); floorMat[c].map = softLine; }
  const vertical = new T.PlaneGeometry(1, 1);
  function setBeams(segs, t) {
    segs.forEach((s, i) => {
      let b = beams[i]; if (!b) { b = new T.Group(); b.add(mesh(G.box, coreMat[1], 0, 0, 0, 1, .055, .055, false), mesh(vertical, haloMat[1], 0, 0, 0, 1, .42, 1, false), mesh(G.plane, haloMat[1], 0, 0, 0, 1, 1, .42, false), mesh(G.plane, floorMat[1], 0, .02 - BEAM_Y, 0, 1, 1, 1.5, false)); scene.add(b); beams.push(b); }
      const dx = s[2] - s[0], dz = s[3] - s[1], l = Math.hypot(dx, dz), c = s[4]; b.visible = l > .01; const off = c === 2 ? .085 : -.085; b.position.set((s[0] + s[2]) / 2 + (dz ? off : 0), BEAM_Y, (s[1] + s[3]) / 2 + (dx ? off : 0)); b.rotation.y = -Math.atan2(dz, dx); b.scale.x = Math.max(l, .01);
      const p = 1 + Math.sin(t * 22 + i) * .1; b.children[0].material = coreMat[c]; b.children[1].material = b.children[2].material = haloMat[c]; b.children[3].material = floorMat[c]; b.children[1].scale.y = b.children[2].scale.z = .34 * p;
    }); for (let i = segs.length; i < beams.length; i++) beams[i].visible = false;
  }
  function setGhosts(segs) { let n = 0; for (const s of segs) { const dx = s[2] - s[0], dz = s[3] - s[1], l = Math.hypot(dx, dz), k = Math.floor(l / .32); for (let i = 0; i < k && n < 240; i++, n++) { let d = ghosts[n]; if (!d) { d = mesh(G.box, ghostMat[1], 0, 0, 0, .15, .05, .05, false); scene.add(d); ghosts.push(d); } d.visible = true; d.material = ghostMat[s[4]]; d.position.set(s[0] + dx * (i + .5) / k, BEAM_Y + .12, s[1] + dz * (i + .5) / k); d.rotation.y = -Math.atan2(dz, dx); } } for (; n < ghosts.length; n++) ghosts[n].visible = false; }

  const marker = mesh(G.disc, glow(0xffffff, .9), 0, .04, 0, .64, 1, .64, false); marker.visible = false; scene.add(marker);
  const arrow = mesh(new T.ConeGeometry(.16, .34, 4), new T.MeshBasicMaterial({ color: 0xffffff }), 0, 1.6, 0, 1, 1, 1, false); arrow.rotation.x = Math.PI; arrow.visible = false; scene.add(arrow);

  /* ----- Kamera ----- */
  const look = new T.Vector3(6, 0, 4), cp = new T.Vector3(); let dist = 18, shake = 0, W = 1, H = 1, dpr = 1, wide = 0, orbit = 0, snap = true;
  function resize(q = 1) { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, 2) * q; gl.setPixelRatio(dpr); gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); pm.uniforms.h.value = H * dpr / (2 * Math.tan(cam.fov * Math.PI / 360)); }
  function camera(s, dt, mode) {
    const asp = W / H, tan = Math.tan(cam.fov * Math.PI / 360), fit = (hw, hh) => Math.max(hw / (tan * asp), hh / tan) + 1.5, full = fit(size0.w / 2 + .5, size0.h / 2 * .88 + .9);
    if (mode === 'title') { orbit += dt * (quiet ? 0 : .07); const d = full * (asp < 1 ? .8 : .95), a = Math.sin(orbit) * .5; const sh = asp > 1 ? size0.w * .2 : 0; cp.set(size0.w / 2 - sh + Math.sin(a) * d * .7, d * (asp < 1 ? .72 : .6), size0.h / 2 + Math.cos(a) * d * .7); cam.position.lerp(cp, snap ? 1 : ease(3, dt)); look.lerp(cp.set(size0.w / 2 - sh, 0, size0.h / 2 + (asp < 1 ? 5.5 : 0)), snap ? 1 : ease(3, dt)); snap = false; cam.lookAt(look); return; }
    const up = s.players.filter(p => !p.down), P = up.length ? up : s.players; let cx = 0, cz = 0; for (const p of P) { cx += p.x / P.length; cz += p.y / P.length; }
    // Im Fokus zeigt die Kamera den ganzen Raum, sonst bleibt sie nah an der Figur (wichtig im Hochformat)
    let near = asp > 1.25 ? full : fit(4.1, 4.2); if (P.length > 1) near = fit(Math.abs(P[0].x - P[1].x) / 2 + 2.5, Math.abs(P[0].y - P[1].y) / 2 + 2.5);
    wide = lerp(wide, s.focus || mode === 'overview' ? 1 : 0, ease(5, dt)); const d = lerp(Math.min(full, near), full, wide) * (mode === 'overview' ? 1.12 : 1), f = Math.min(1, d / full);
    dist = lerp(dist, d, ease(5, dt)); const k = f > .97 ? 0 : 1 - wide;
    cp.set(lerp(size0.w / 2, cx, k) + (k ? 0 : (cx - size0.w / 2) * .06), 0, lerp(size0.h / 2, cz, k) + (asp < 1 ? .9 : .15) + (mode === 'overview' ? .9 : 0)); look.lerp(cp, ease(6, dt));
    shake = Math.max(0, shake - dt * 2.2); const q = quiet ? 0 : shake * shake * .5, r = () => (Math.random() - .5) * q;
    cam.position.set(look.x + r(), dist * .87 + r(), look.z + dist * .5); cam.lookAt(look.x + r(), 0, look.z);
  }

  /* ----- Ereignisse in Bilder uebersetzen ----- */
  function event(e) {
    if (e.k === 'turn') { const o = optics.get(e.i); wave(e.x, e.y, e.by < 0 ? 0x6fe07a : 0xffffff, .95, .3); burst(e.x, .4, e.y, 8, 0xffd27a, 2, .1, .35); if (o) { o.to += Math.PI / 2; o.o = 1 - o.o; o.hint = 0; } }
    if (e.k === 'kill') { burst(e.x, .55, e.y, e.t === 'brute' ? 70 : 26, 0xff7a3c, 5.5, .22, .7); burst(e.x, .55, e.y, 10, 0xffffff, 3, .14, .4); wave(e.x, e.y, 0xff9a5c, 1.2, .35); shake = Math.max(shake, e.t === 'brute' ? .9 : .35); }
    if (e.k === 'hurt') { shake = 1; burst(e.x, .6, e.y, 24, 0xffffff, 5, .18, .5); wave(e.x, e.y, 0xff4030, 1.8, .4); }
    if (e.k === 'nova') { shake = Math.max(shake, .7); wave(e.x, e.y, 0xffc24a, CFG.novaR, .35); wave(e.x, e.y, 0xffffff, CFG.novaR * .7, .3, .5); burst(e.x, .5, e.y, 44, 0xffd070, 9, .2, .4, .4); }
    if (e.k === 'dash') burst(e.x, .3, e.y, 10, 0xbff0e8, 2, .16, .35);
    if (e.k === 'spawn') burst(e.x, .3, e.y, 14, 0xff5a36, 2.5, .15, .4);
    if (e.k === 'shot') burst(e.x, .6, e.y, 6, 0xff7a3c, 2, .12, .25);
    if (e.k === 'bump') burst(e.x, .5, e.y, 10, 0xffffff, 4, .13, .3);
    if (e.k === 'revive') wave(e.x, e.y, 0x9ff5cf, 1.6, .6);
    if (e.k === 'won') { shake = 1; for (const [i, c] of crystals) { const x = i % map.w + .5, z = (i / map.w | 0) + .5; burst(x, 1.4, z, 70, COL[c.c], 8, .26, 1.2); wave(x, z, COL[c.c], 7, .9, 1.1); } }
  }
  const turnTo = (o, a, k) => { let d = (a - o.rotation.y) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; o.rotation.y += d * k; };

  let time = 0;
  function draw(s, dt, mode = 'play') {
    if (s !== state) build(s); time += dt; const t = time, w = s.focus ? dt * CFG.slowWorld : dt;
    for (const [i, o] of optics) { o.top.rotation.y = lerp(o.top.rotation.y, o.to, ease(22, dt)); o.hint = Math.max(0, o.hint - dt); }
    let hx = null; for (const [i, o] of optics) if (o.hint > 0) hx = i; arrow.visible = hx !== null; if (arrow.visible) { arrow.position.set(hx % map.w + .5, 1.75 + Math.sin(t * 7) * .12, (hx / map.w | 0) + .5); arrow.rotation.y = t * 3; }
    setBeams(s.light.segs, t);
    const p0 = s.players.find(p => p.near >= 0 && !p.down); marker.visible = mode === 'play' && !!p0; if (p0) { marker.position.set(p0.near % map.w + .5, .04, (p0.near / map.w | 0) + .5); marker.scale.setScalar(.64 + Math.sin(t * 8) * .03); }
    setGhosts(s.focus && p0 ? trace(map, p0.near).segs : []);
    const pr = s.charge / s.hold;
    for (const [i, c] of crystals) { const got = s.light.hits[i] || 0, on = got === c.c; c.k = lerp(c.k, on ? 1 : got & c.c ? .4 : 0, ease(9, dt)); c.mat.emissiveIntensity = .12 + c.k * (1.3 + pr * 2) + (on ? Math.sin(t * (8 + pr * 26)) * .25 : 0); c.halo.material.opacity = c.k * (.55 + pr * .45); c.halo.scale.setScalar(2 + pr * 2); c.gem.rotation.y += dt * (.6 + c.k * 2 + pr * 9); c.gem.position.y = .4 + Math.sin(t * 2 + i) * .05; if (on && Math.random() < .3 + pr) burst(i % map.w + .5, 1.6, (i / map.w | 0) + .5, 1, COL[c.c], 2.5, .12, .5); }
    s.players.forEach((p, i) => {
      const g = players[i], u = g.userData, v = Math.hypot(p.vx, p.vy), k = ease(30, dt); g.position.x = lerp(g.position.x, p.x, k); g.position.z = lerp(g.position.z, p.y, k); g.visible = mode !== 'title';
      u.ph += v * w * 3.2; if (Math.hypot(p.fx, p.fy)) turnTo(g, Math.atan2(p.fx, p.fy), ease(18, dt)); const run = Math.min(1, v / 4);
      u.feet.forEach((f, n) => { f.position.z = Math.sin(u.ph + n * Math.PI) * .16 * run; f.position.y = .08 + Math.max(0, Math.cos(u.ph + n * Math.PI)) * .1 * run; }); u.body.position.y = Math.abs(Math.sin(u.ph)) * .05 * run + Math.sin(t * 2.5) * .01; u.body.rotation.x = p.down ? 1.4 : run * .16 + (p.dash > 0 ? .5 : 0); u.body.visible = !(p.inv > .15 && p.dash <= 0 && Math.sin(t * 40) > .2); if (p.down) u.body.position.y = -.25;
      u.lamp.material.color.set(p.novaCd <= 0 ? 0xffd45c : 0x55483a); u.lamp.scale.setScalar(p.novaCd <= 0 ? .08 + Math.sin(t * 6) * .012 : .06); u.ring.material.color.set(p.lit ? 0xffd45c : u.color); u.ring.scale.set(p.lit ? 3 : 1.5, 1, p.lit ? 3 : 1.5);
      let bx = g.position.x - Math.sin(g.rotation.y) * .2, bz = g.position.z - Math.cos(g.rotation.y) * .2, by = .64; u.tail.forEach((q, n) => { q.visible = g.visible && !p.down; const wob = Math.sin(t * 7 - n) * .03; const dx = q.position.x - bx, dz = q.position.z - bz, d = Math.hypot(dx, dz) || 1, m = Math.min(d, .13); q.position.set(bx + dx / d * m + wob * .4, lerp(q.position.y, by - .035 * (n > 0) + wob, ease(14, dt)), bz + dz / d * m); q.lookAt(bx, q.position.y, bz); bx = q.position.x; bz = q.position.z; by = q.position.y; });
      if (p.dash > 0) burst(p.x, .5, p.y, 2, p.lit ? 0xffd070 : 0xd8fff6, 1, .24, .3, .2);
    });
    const seen = new Set();
    for (const e of s.enemies) {
      seen.add(e.id); let g = foes.get(e.id); if (!g) { g = foeMesh(e.t); g.position.set(e.x, 0, e.y); foes.set(e.id, g); } const u = g.userData, k = ease(25, dt);
      g.position.x = lerp(g.position.x, e.x, k); g.position.z = lerp(g.position.z, e.y, k); u.k = Math.min(1, u.k + dt * 5); const flash = e.burn ? 1 + Math.sin(t * 60) * .12 : 1; u.b.scale.setScalar(u.k * flash);
      if (e.dx || e.dy) turnTo(g, Math.atan2(e.dx, e.dy), ease(10, dt)); u.b.position.y = (e.t === 'brute' ? .58 : .55) + Math.sin(t * 3 + u.ph) * .05; u.b.rotation.z = e.stun > 0 ? Math.sin(t * 18) * .35 : 0; u.b.rotation.x = e.m === 'wind' ? -.45 : e.m === 'ram' ? .35 : 0;
      if (e.m === 'wind') u.b.position.x = Math.sin(t * 70) * .04; else u.b.position.x = 0; if (u.spin) u.spin.rotation.z += w * 5; if (u.orb) u.orb.scale.setScalar(e.m === 'aim' ? .12 + (.6 - e.mt) * .22 : .12);
      if (e.m === 'hack' && Math.random() < .5) burst(e.goal % map.w + .5, .7, (e.goal / map.w | 0) + .5, 1, 0x6fe07a, 2, .15, .4); if (e.burn) burst(e.x, .6, e.y, 2, 0xffc060, 3, .13, .3);
    }
    for (const [id, g] of foes) if (!seen.has(id)) { scene.remove(g); foes.delete(id); }
    s.shots.forEach((b, i) => { let m = shots[i]; if (!m) { m = new T.Group(); m.add(mesh(G.ball, new T.MeshBasicMaterial({ color: 0xffd9c0 }), 0, .6, 0, .12, .12, .12, false), spot(0xff5a36, 1.1, .9)); const h = new T.Sprite(new T.SpriteMaterial({ fog: false, map: softDot, color: 0xff5a36, blending: T.AdditiveBlending, depthWrite: false })); h.position.y = .6; h.scale.setScalar(.8); m.add(h); scene.add(m); shots.push(m); } m.visible = true; m.position.set(b.x, 0, b.y); }); for (let i = s.shots.length; i < shots.length; i++) shots[i].visible = false;
    s.spawns.forEach((q, i) => { let m = warns[i]; if (!m) { m = new T.Group(); m.add(mesh(G.disc, glow(0xff5a36, .9), 0, .05, 0, .5, 1, .5, false), spot(0xff5a36, 1.4, .7)); scene.add(m); warns.push(m); } m.visible = true; m.position.set(q.x, 0, q.y); m.children[0].scale.setScalar(.15 + q.left * .5); }); for (let i = s.spawns.length; i < warns.length; i++) warns[i].visible = false;
    for (const r of rings) if (r.visible) { const u = r.userData; u.t -= dt; const k = 1 - Math.max(0, u.t / u.dur); r.scale.setScalar(.2 + (u.to - .2) * (1 - (1 - k) ** 3)); r.material.opacity = 1 - k; r.visible = u.t > 0; }
    for (const h of sources) h.scale.setScalar(1.6 + Math.sin(t * 5) * .15);
    tickParts(w); camera(s, dt, mode); const far = cam.position.distanceTo(look); scene.fog.near = far + 7; scene.fog.far = far + 42; gl.render(scene, cam);
  }
  const v3 = new T.Vector3();
  return { draw, event, resize, get info() { return gl.info; }, hint(i) { const o = optics.get(i); if (o) o.hint = 6; }, screen(x, y, h = .8) { v3.set(x, h, y).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; }, reset() { state = null; } };
}
