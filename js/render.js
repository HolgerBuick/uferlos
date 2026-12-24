// Zeichnet den Zustand aus sim.js. Liest nur, aendert nie etwas am Spiel.
import * as T from '../vendor/three.module.min.js';
import { createPost } from './post.js';
import { WORLDS } from './worlds.js';
import { SKINS } from './skins.js';
import { FOES, GOLD, BLUE, turnable, trace, CFG } from './sim.js';
import { ground, way } from './city.js';

const BEAM_Y = .62, COL = { 1: 0xffb52e, 2: 0x35b8ff, 3: 0xfff4e0 }, PCOL = [0xff6a4d, 0x5fe0b0];
const lerp = (a, b, k) => a + (b - a) * k, ease = (r, dt) => 1 - Math.exp(-r * dt);
const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createView(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  const post = createPost(gl), hdr = post.ok ? 1 : 0;
  const scene = new T.Scene(); scene.background = new T.Color(0x0a272b); scene.fog = new T.Fog(0x0a272b, 24, 62);
  const cam = new T.PerspectiveCamera(38, 1, .5, 170);
  const hemi = new T.HemisphereLight(0xffffff, 0x000000, .5), lantern = new T.PointLight(0xffc98a, 5, 5.5, 1.6), flash = new T.PointLight(0xffa050, 0, 9, 1.4); scene.add(hemi, lantern, flash);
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
  const hot = (c, k) => new T.Color(c).multiplyScalar(hdr ? k : 1);
  const glow = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  const M = { stone: std(0xffffff, .85), brass: std(0xe0a24a, .28, 1), dark: std(0x2b2f33, .55, .5), mirror: std(0xf3fbff, .12, .85, { emissive: 0x6f9ea0, emissiveIntensity: .5 }), glass: new T.MeshStandardMaterial({ color: 0x9ff0e4, roughness: .05, metalness: .2, transparent: true, opacity: .45, emissive: 0x2a8f86, emissiveIntensity: .5 }),
    cream: std(0xf7ead2, .45), ice: std(0xd6f4ff, .1, .1, { emissive: 0x5fb8e8, emissiveIntensity: .5 }), shell: std(0x3a1f2b, .42, .35), armor: std(0x6b2a30, .5, .4), visor: std(0x14181a, .15, .3), eye: new T.MeshBasicMaterial({ color: hot(0xff4a26, 2.6) }) };
  // Block mit gebrochenen Kanten
  const block = (() => { const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, b = .045, v = new T.Vector3(), q = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const f = a => Math.abs(a) > .4 ? Math.sign(a) * .5 : Math.sign(a) * (.5 - b); v.set(f(v.x), f(v.y), f(v.z)); q.copy(v).clampScalar(-.5 + b, .5 - b); v.sub(q); if (v.lengthSq()) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); q.addScaledVector(v, b); } p.setXYZ(i, q.x, q.y, q.z); } return g; })();
  const G = { block, box: new T.BoxGeometry(1, 1, 1), ball: new T.SphereGeometry(1, 20, 14), ico: new T.IcosahedronGeometry(1, 0), oct: new T.OctahedronGeometry(1, 0), dode: new T.DodecahedronGeometry(1, 0), cyl: new T.CylinderGeometry(1, 1, 1, 24), cone: new T.ConeGeometry(1, 1, 7), spike: new T.ConeGeometry(1, 1, 5), ring: new T.TorusGeometry(1, .09, 8, 32), plane: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), disc: new T.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2) };
  const mesh = (g, m, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, sh = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = sh; o.receiveShadow = sh; return o; };
  const grad = (fn, w = 64, h = 64) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  const softLine = grad((x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#000'); g.addColorStop(.5, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, 4, 64);
  const softDot = grad((x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#777'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  // Steinstruktur: Koernung, Adern, bei Bodenplatten eine eingelassene Fuge
  const stoneTex = tile => { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); let sd = tile ? 7 : 3; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647; x.fillStyle = '#d4d4d4'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) { const r = 10 + R() * 40, a = R() * S, b = R() * S, g = x.createRadialGradient(a, b, 0, a, b, r), l = R() > .5 ? 255 : 90; g.addColorStop(0, `rgba(${l},${l},${l},.13)`); g.addColorStop(1, `rgba(${l},${l},${l},0)`); x.fillStyle = g; x.fillRect(0, 0, S, S); }
    for (let i = 0; i < 1500; i++) { const l = R() > .5 ? 255 : 50; x.fillStyle = `rgba(${l},${l},${l},${.05 + R() * .14})`; x.fillRect(R() * S, R() * S, 1 + R() * 2.5, 1 + R() * 2.5); }
    x.strokeStyle = 'rgba(40,40,40,.5)'; x.lineWidth = 1.3; for (let i = 0; i < 3; i++) { let a = R() * S, b = R() * S; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 7; k++) { a += (R() - .5) * 42; b += (R() - .3) * 26; x.lineTo(a, b); } x.stroke(); }
    if (tile) { x.strokeStyle = 'rgba(35,35,35,.55)'; x.lineWidth = 5; x.strokeRect(26, 26, S - 52, S - 52); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 2; x.strokeRect(30, 30, S - 60, S - 60); }
    const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
  { const a = stoneTex(false), b = stoneTex(true); M.stone.map = a; M.stone.bumpMap = a; M.stone.bumpScale = 1.4; M.tile = std(0xffffff, .62, .05, { map: b, bumpMap: b, bumpScale: 1.6 }); }
  const spot = (c, s, o = .6) => { const m = glow(c, o); m.map = softDot; const p = mesh(G.plane, m, 0, .03, 0, s, 1, s, false); return p; };

  for (const m of [M.brass, M.mirror]) { m.envMap = scene.environment; m.envMapIntensity = 1; }

  let state = null, yb = 0; const gy = (x, y) => state && state.mode === 'city' ? ground(state, x, y) : 0;

  /* ----- Funken ----- */
  const NP = 700, pos = new Float32Array(NP * 3), pcol = new Float32Array(NP * 3), size = new Float32Array(NP), parts = Array.from({ length: NP }, () => ({ life: 0 })); let pi = 0;
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('color', new T.BufferAttribute(pcol, 3)); pg.setAttribute('size', new T.BufferAttribute(size, 1));
  const pm = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { h: { value: 800 } },
    vertexShader: 'attribute float size;attribute vec3 color;uniform float h;varying vec3 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=size*h/-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6)*2.,1.);}' });
  const cloud = new T.Points(pg, pm); cloud.frustumCulled = false; scene.add(cloud);
  const tmpc = new T.Color();
  function burst(x, y, z, n, color, v = 4, s = .16, life = .6, up = 1) { const fl = gy(x, z); y += fl;
    for (let i = 0; i < n; i++) { const p = parts[pi = (pi + 1) % NP], a = Math.random() * 6.283, b = Math.random() * v; Object.assign(p, { x, y, z, fl, vx: Math.cos(a) * b, vz: Math.sin(a) * b, vy: Math.random() * v * .7 * up, life: life * (.5 + Math.random() * .7), max: life, s: s * (.5 + Math.random()), c: tmpc.set(color).clone() }); }
  }
  function tickParts(dt) {
    parts.forEach((p, i) => { if (p.life <= 0) { size[i] = 0; return; } p.life -= dt; p.vy -= 7 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.fl + .05) { p.y = p.fl + .05; p.vy *= -.4; } const k = Math.max(0, p.life / p.max); pos.set([p.x, p.y, p.z], i * 3); pcol.set([p.c.r * k, p.c.g * k, p.c.b * k], i * 3); size[i] = p.s * (.4 + k); });
    pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = pg.attributes.size.needsUpdate = true;
  }
  const rings = []; for (let i = 0; i < 10; i++) { const r = mesh(G.disc, glow(0xffffff, 0), 0, .1, 0, 1, 1, 1, false); r.visible = false; r.userData = { t: 0 }; scene.add(r); rings.push(r); } let ri = 0;
  function wave(x, z, color, to = 2, dur = .45, y = .12) { const r = rings[ri = (ri + 1) % rings.length]; r.position.set(x, y + gy(x, z), z); r.material.color.set(color); r.userData = { t: dur, dur, to }; r.visible = true; }

  /* ----- Raum ----- */
  let room = null, optics = new Map(), crystals = new Map(), sources = [], foes = new Map(), shots = [], warns = [], players = [], map = null, world = WORLDS[0], lamps = [], portals = [], boss = null, born = 0, size0 = { w: 13, h: 9 }, city = null;
  function build(s) {
    if (room) { scene.remove(room); city?.dispose(); city = null; yb = 0; room.traverse(o => o.isInstancedMesh && o.dispose()); }
    state = s; map = s.map; room = new T.Group(); scene.add(room); optics = new Map(); crystals = new Map(); sources = [];
    for (const f of foes.values()) scene.remove(f); foes = new Map(); for (const o of [...shots, ...warns, ...players]) scene.remove(o); shots = []; warns = []; players = []; lamps = []; portals = []; if (boss) { scene.remove(boss); boss = null; }
    if (s.mode === 'city') { buildCity(s); return; }
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9 }); sun.shadow.camera.updateProjectionMatrix();
    size0 = { w: map.w, h: map.h }; sun.position.set(map.w / 2 - 6, 15, map.h / 2 - 7); sun.target.position.set(map.w / 2, 0, map.h / 2);
    const rnd = (i, k = 1) => { const v = Math.sin(i * 127.1 * k + 311.7) * 43758.5; return v - Math.floor(v); }, m4 = new T.Matrix4(), c = new T.Color(), n = map.cells.length;
    const th = WORLDS[s.world || 0], hsl = (k, i, d = 1) => c.setHSL((k[0] + (rnd(i, 5) - .5) * .02 + 1) % 1, k[1], k[2] * (d + (rnd(i, 6) - .5) * .16));
    scene.background.set(th.bg); scene.fog.color.set(th.bg); sun.color.set(th.sun); sun.intensity = th.sunK; hemi.color.set(th.sky); hemi.groundColor.set(th.ground); hemi.intensity = th.hemi; world = th;
    const wallN = map.cells.filter(q => '#er'.includes(q.t)).length;
    const floor = new T.InstancedMesh(G.block, M.tile, n), wall = new T.InstancedMesh(G.block, M.stone, wallN), cap = new T.InstancedMesh(G.block, M.stone, wallN); let w = 0; const spin = new T.Matrix4(), corner = i => { const x = i % map.w, z = i / map.w | 0; return (!x || x === map.w - 1) && (!z || z === map.h - 1); };
    map.cells.forEach((q, i) => {
      const x = i % map.w, z = i / map.w | 0, inner = x && z && x < map.w - 1 && z < map.h - 1;
      m4.makeScale(.975, .4, .975).setPosition(x + .5, -.2 - rnd(i) * .03, z + .5); m4.multiply(spin.makeRotationY((rnd(i, 14) * 4 | 0) * Math.PI / 2)); floor.setMatrixAt(i, m4); floor.setColorAt(i, hsl(th.floor, i, (x + z) & 1 ? .94 : 1.12));
      if ('#er'.includes(q.t)) { const h = (corner(i) ? 1.45 : inner ? .95 : z === map.h - 1 ? .62 : 1.05) + (q.t === '#' ? rnd(i, 4) * .1 : 0);
        m4.makeScale(.97, h + .8, .97).setPosition(x + .5, h / 2 - .4, z + .5); wall.setMatrixAt(w, m4); wall.setColorAt(w, hsl(th.wall, i));
        m4.makeScale(1.04, .16, 1.04).setPosition(x + .5, h, z + .5); cap.setMatrixAt(w, m4); cap.setColorAt(w, hsl(th.cap, i)); w++;
        if (corner(i)) { const l = mesh(G.oct, new T.MeshBasicMaterial({ color: hot(th.lamp, 1.5) }), x + .5, h + .5, z + .5, .17, .28, .17, false), k = halo(th.lamp, 1.2, .3); k.position.copy(l.position); room.add(l, k, mesh(G.cyl, M.brass, x + .5, h + .13, z + .5, .27, .12, .27)); lamps.push(l); }
        if (q.t === 'e') source(q, x + .5, z + .5, h); if (q.t === 'r') crystal(q, i, x + .5, z + .5, h); }
      if ('msf'.includes(q.t)) optic(q, i, x + .5, z + .5); if (q.t === 'o') portal(q, i, x + .5, z + .5);
    });
    for (const o of [floor, wall, cap]) { o.castShadow = o !== floor; o.receiveShadow = true; room.add(o); }
    // Inseln in der Tiefe, je Welt anders bewachsen
    const N = 80, isl = new T.InstancedMesh(G.block, M.stone, N), pg = { column: G.cyl, ice: G.spike, rock: G.spike, ring: G.ring }[th.prop], deco = new T.InstancedMesh(pg, th.prop === 'ring' ? M.brass : M.stone, N), eul = new T.Euler(), qu = new T.Quaternion(), va = new T.Vector3(), vb = new T.Vector3();
    for (let i = 0; i < N; i++) { const a = rnd(i, 8) * 6.283, d = Math.max(map.w, map.h) * .5 + 6 + rnd(i, 9) * 24, hh = 2 + rnd(i, 10) * 9, sx = 1.2 + rnd(i, 11) * 3, px = map.w / 2 + Math.cos(a) * d, pz = map.h / 2 + Math.sin(a) * d, py = -7 - rnd(i, 12) * 9, topY = py + hh / 2;
      m4.makeScale(sx, hh, sx).setPosition(px, py, pz); isl.setMatrixAt(i, m4); isl.setColorAt(i, hsl(rnd(i, 13) > .6 ? th.wall : th.floor, i, .8));
      const ph = th.prop === 'column' ? 1 + rnd(i, 15) * 3.5 : 1.5 + rnd(i, 15) * 4, pr = th.prop === 'ring' ? .8 + rnd(i, 16) * 1.6 : th.prop === 'column' ? .32 : .35 + rnd(i, 16) * .6;
      eul.set(th.prop === 'ring' ? rnd(i, 17) * 3 : (rnd(i, 17) - .5) * .35, rnd(i, 18) * 6, (rnd(i, 19) - .5) * .35); qu.setFromEuler(eul); m4.compose(va.set(px, topY + (th.prop === 'ring' ? pr + .4 : ph / 2 - .1), pz), qu, th.prop === 'ring' ? vb.set(pr, pr, pr) : vb.set(pr, ph, pr)); deco.setMatrixAt(i, m4); deco.setColorAt(i, hsl(th.cap, i, .8)); }
    room.add(isl, deco);
    const abyss = mesh(G.plane, glow(th.deep, th.deepK * .5), map.w / 2, -13, map.h / 2 - 2, 64, 1, 52, false); abyss.material.map = softDot; room.add(abyss);
    { const q = std(0x000000, 1, 0, { color: new T.Color().setHSL(th.wall[0], th.wall[1], th.wall[2] * .4) }); q.map = M.stone.map; room.add(mesh(G.box, q, map.w / 2, -3.4, map.h / 2, map.w * .97, 6, map.h * .97)); }
    s.players.forEach((p, i) => { const k = SKINS[i ? (skinNo + 1) % SKINS.length : skinNo], o = hero(i ? PCOL[1] : k.scarf, k); o.position.set(p.x, 0, p.y); scene.add(o); players.push(o); });
    look.set(s.players[0].x, 0, s.players[0].y); if (s.boss) makeBoss(s.world || 0); born = 0; air.forEach(a => { a.x = Math.random() * 26 - 6; a.y = Math.random() * 12 - 5; a.z = Math.random() * 20 - 6; });
  }
  const halo = (c, k, o) => { const h = new T.Sprite(new T.SpriteMaterial({ fog: false, map: softDot, color: c, blending: T.AdditiveBlending, depthWrite: false, opacity: o })); h.scale.setScalar(k); return h; };
  function portal(q, i, x, z) {                                  // Paar 1 tuerkis, Paar 2 rosa; das Licht laeuft in gleicher Richtung weiter
    const c = q.n === 1 ? 0x35ffd0 : 0xff6ad0, g = new T.Group(); g.position.set(x, yb, z); const base = mesh(G.cyl, M.dark, 0, .1, 0, .46, .22, .46), a = mesh(G.ring, new T.MeshBasicMaterial({ color: hot(c, 2.2) }), 0, .68, 0, .4, .4, .7, false), b = a.clone(); b.scale.setScalar(.3); const core = mesh(G.ball, new T.MeshBasicMaterial({ color: hot(c, .5), transparent: true, opacity: .55 }), 0, .68, 0, .26, .26, .26, false), h = halo(c, 1.8, .6); h.position.y = .68;
    g.add(base, a, b, core, h); room.add(g); portals.push([a, b]);
  }
  function makeBoss(k) {
    boss = new T.Group(); const body = new T.Group(), shell = std([0x3a1f2b, 0x1c3a58, 0x2a1512, 0x15151f][k], .35, .5), horn = std([0xe0a24a, 0xcfefff, 0xff7a3c, 0xe9d08a][k], .4, .5), c = [0xff5a2a, 0x58d0ff, 0xffa020, 0xd8b0ff][k];
    body.add(mesh(G.ball, shell, 0, 0, 0, 1.15)); const eye = new T.Group(); eye.add(mesh(G.ball, M.cream, 0, 0, .42, .85, .85, .8), mesh(G.ball, new T.MeshBasicMaterial({ color: hot(c, 2.4) }), 0, 0, .86, .46, .46, .4, false), mesh(G.ball, M.visor, 0, 0, 1.13, .17, .3, .16, false)); body.add(eye);
    const lids = [1, -1].map(q => { const l = mesh(new T.SphereGeometry(1.24, 24, 10, 0, 6.2832, 0, 1.05), shell); l.rotation.x = q > 0 ? .1 : Math.PI - .1; body.add(l); return l; });
    const crown = new T.Group(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, h = mesh(G.cone, horn, Math.cos(a) * 1.45, Math.sin(a) * 1.45, -.15, .17, .7, .17); h.rotation.z = a - Math.PI / 2; crown.add(h); } body.add(crown); const h = halo(c, 5.5, .45); h.position.z = -.5; body.add(h);
    body.scale.setScalar(1); boss.add(body); boss.userData = { body, eye, crown, lids, c, rage: 0 }; boss.position.set(map.w / 2, 2.2, -1.9); scene.add(boss);
  }
  function source(q, x, z, h) {
    const g = new T.Group(); g.position.set(x, yb, z); g.rotation.y = -q.d * Math.PI / 2;
    g.add(mesh(G.cyl, M.brass, 0, h + .08, 0, .4, .14, .4)); const lamp = mesh(G.ball, new T.MeshBasicMaterial({ color: hot(COL[q.c], 2.6) }), 0, h + .22, 0, .25, .25, .25, false);
    const lens = mesh(G.cyl, M.brass, .46, BEAM_Y, 0, .24, .16, .24); lens.rotation.z = Math.PI / 2; const halo = new T.Sprite(new T.SpriteMaterial({ fog: false, map: softDot, color: COL[q.c], blending: T.AdditiveBlending, depthWrite: false, opacity: .8 })); halo.position.y = h + .25; halo.scale.setScalar(1.7);
    g.add(lamp, lens, halo); room.add(g); sources.push(halo);
  }
  function crystal(q, i, x, z, h) {                              // Form zeigt die Farbe: Kugel = Gold, Oktaeder = Blau, Stern = beides
    const g = new T.Group(); g.position.set(x, yb + h, z); const col = COL[q.c], mat = std(col, .15, 0, { emissive: col, emissiveIntensity: .12, transparent: true, opacity: .95 }), gem = new T.Group();
    if (q.c === GOLD) gem.add(mesh(G.ball, mat, 0, 0, 0, .27)); else if (q.c === BLUE) gem.add(mesh(G.oct, mat, 0, 0, 0, .27, .4, .27)); else { gem.add(mesh(G.oct, mat, 0, 0, 0, .2, .46, .2)); const b = mesh(G.oct, mat, 0, 0, 0, .46, .2, .2), d = mesh(G.oct, mat, 0, 0, 0, .2, .2, .46); gem.add(b, d); }
    gem.position.y = .4; const ring = mesh(G.ring, M.brass, 0, .1, 0, .38); ring.rotation.x = Math.PI / 2; const halo = new T.Sprite(new T.SpriteMaterial({ fog: false, map: softDot, color: col, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 })); halo.position.y = .4; halo.scale.setScalar(2.6);
    g.add(gem, ring, halo); room.add(g); crystals.set(i, { gem, mat, halo, k: 0, c: q.c, x, z });
  }
  function optic(q, i, x, z) {                                   // drehbar = runder Messingfuss, fest = eckiger Steinblock mit Bolzen
    const g = new T.Group(), top = new T.Group(); g.position.set(x, yb, z); const fixed = q.t === 'f';
    if (fixed) { g.add(mesh(G.box, M.dark, 0, .15, 0, .8, .32, .8)); for (const a of [-.3, .3]) for (const b of [-.3, .3]) g.add(mesh(G.cyl, M.brass, a, .33, b, .06, .06, .06)); }
    else { g.add(mesh(G.cyl, M.dark, 0, .08, 0, .44, .18, .44), mesh(G.cyl, M.brass, 0, .2, 0, .3, .1, .3)); }
    top.add(mesh(G.box, q.t === 's' ? M.glass : M.mirror, 0, .66, 0, 1.02, .62, .05, q.t !== 's'));
    for (const a of [-.53, .53]) top.add(mesh(G.box, fixed ? M.dark : M.brass, a, .62, 0, .07, .84, .13)); top.add(mesh(G.box, fixed ? M.dark : M.brass, 0, 1.0, 0, 1.1, .07, .13), mesh(G.box, fixed ? M.dark : M.brass, 0, .33, 0, 1.1, .07, .13));
    top.rotation.y = q.o ? -Math.PI / 4 : Math.PI / 4; g.add(top); room.add(g); optics.set(i, { g, top, o: q.o, to: top.rotation.y, hint: 0 });
  }
  function hat(kind, sc) {
    const g = new T.Group(), add = (...m) => m.forEach(q => g.add(q)), turn = (m, x, z) => { m.rotation.set(x, 0, z); return m; };
    if (kind === 'leaf') add(turn(mesh(G.ball, sc, -.09, 1.14, 0, .12, .03, .07), 0, -.6), turn(mesh(G.ball, sc, .09, 1.14, 0, .12, .03, .07), 0, .6));
    if (kind === 'plume') for (let i = 0; i < 5; i++) add(mesh(G.ball, sc, 0, 1.08 - i * .035, .1 - i * .09, .05, .09, .07));
    if (kind === 'spikes') for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; add(turn(mesh(G.cone, M.ice, Math.sin(a) * .15, 1.06, Math.cos(a) * .15, .05, .26, .05), Math.cos(a) * .5, -Math.sin(a) * .5)); }
    if (kind === 'cone') add(mesh(G.cyl, sc, 0, .99, 0, .34, .03, .34), turn(mesh(new T.ConeGeometry(1, 1, 20), sc, 0, 1.24, -.03, .21, .5, .21), -.12, 0));
    if (kind === 'horns') for (const k of [-1, 1]) add(turn(mesh(G.cone, M.brass, k * .22, 1.06, 0, .07, .34, .07), 0, -k * .6));
    if (kind === 'crown') { add(mesh(new T.CylinderGeometry(1, .9, 1, 20, 1, true), M.brass, 0, 1.05, 0, .2, .1, .2)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; add(mesh(G.cone, M.brass, Math.sin(a) * .19, 1.14, Math.cos(a) * .19, .05, .12, .05)); } }
    if (kind === 'halo') add(turn(mesh(G.ring, new T.MeshBasicMaterial({ color: hot(0xffe28a, 2) }), 0, 1.22, 0, .22, .22, .22, false), Math.PI / 2, 0));
    return g;
  }
  function hero(color, skin) {                                         // kleiner Laternenwaechter mit Schal
    const g = new T.Group(), body = new T.Group(), suit = std(skin.body, .45, skin.hat === 'plume' ? .5 : 0), sc = std(color, .7, 0, { emissive: color, emissiveIntensity: .25 }); g.add(body);
    body.add(hat(skin.hat, sc), mesh(new T.CapsuleGeometry(.2, .2, 6, 18), suit, 0, .4, 0), mesh(G.ball, suit, 0, .82, 0, .25, .24, .25), mesh(G.ball, M.visor, 0, .82, .07, .2, .15, .2));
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
    if (t === 'twin') { const m = std(0x7a3fa0, .3, .1, { emissive: 0x4a1a70, emissiveIntensity: .7 }); b.add(mesh(G.ball, m, -.15, 0, 0, .22), mesh(G.ball, m, .15, 0, 0, .22), eye(-.15, .05, .18, .07), eye(.15, .05, .18, .07)); }
    if (t === 'mite') { const m = std(0x7a3fa0, .3, .1, { emissive: 0x4a1a70, emissiveIntensity: .9 }); b.add(mesh(G.ball, m, 0, 0, 0, .17), eye(0, .04, .13, .06)); }
    if (t === 'brute') { b.add(mesh(G.dode, M.dark, 0, .08, 0, .52, .6, .52), mesh(G.box, M.armor, -.44, .18, 0, .26, .4, .42), mesh(G.box, M.armor, .44, .18, 0, .26, .4, .42), mesh(G.box, M.eye, 0, .2, .47, .34, .08, .06, false)); }
    b.position.y = t === 'brute' ? .58 : .55; Object.assign(g.userData, { b, t, k: 0, ph: Math.random() * 6 }); scene.add(g); return g;
  }

  /* ----- Strahlen ----- */
  const beams = [], ghosts = [], ghostMat = { 1: glow(COL[1], .5), 2: glow(COL[2], .5) };
  const coreMat = { 1: new T.MeshBasicMaterial({ color: hot(0xffc258, 5) }), 2: new T.MeshBasicMaterial({ color: hot(0x58c0ff, 5) }) }, haloMat = {}, floorMat = {};
  for (const c of [1, 2]) { haloMat[c] = glow(COL[c], .6); haloMat[c].map = softLine; haloMat[c].side = T.DoubleSide; floorMat[c] = glow(COL[c], .26); floorMat[c].map = softLine; }
  const vertical = new T.PlaneGeometry(1, 1);
  function setBeams(segs, t) {
    segs.forEach((s, i) => {
      let b = beams[i]; if (!b) { b = new T.Group(); b.add(mesh(G.box, coreMat[1], 0, 0, 0, 1, .055, .055, false), mesh(vertical, haloMat[1], 0, 0, 0, 1, .42, 1, false), mesh(G.plane, haloMat[1], 0, 0, 0, 1, 1, .42, false), mesh(G.plane, floorMat[1], 0, .02 - BEAM_Y, 0, 1, 1, 1.5, false)); scene.add(b); beams.push(b); }
      const grow = Math.max(0, Math.min(1, state.mode === 'city' ? 1 : born * 7 - i)), dx = (s[2] - s[0]) * grow, dz = (s[3] - s[1]) * grow, l = Math.hypot(dx, dz), c = s[4]; b.visible = l > .01; const off = c === 2 ? .085 : -.085; b.position.set(s[0] + dx / 2 + (dz ? off : 0), BEAM_Y + gy((s[0] + s[2]) / 2, (s[1] + s[3]) / 2), s[1] + dz / 2 + (dx ? off : 0)); b.rotation.y = -Math.atan2(dz, dx); b.scale.x = Math.max(l, .01);
      const p = 1 + Math.sin(t * 22 + i) * .1; b.children[0].material = coreMat[c]; b.children[1].material = b.children[2].material = haloMat[c]; b.children[3].material = floorMat[c]; b.children[1].scale.y = b.children[2].scale.z = .34 * p;
    }); for (let i = segs.length; i < beams.length; i++) beams[i].visible = false;
  }
  function setGhosts(segs) { let n = 0; for (const s of segs) { const dx = s[2] - s[0], dz = s[3] - s[1], l = Math.hypot(dx, dz), k = Math.floor(l / .32); for (let i = 0; i < k && n < 240; i++, n++) { let d = ghosts[n]; if (!d) { d = mesh(G.box, ghostMat[1], 0, 0, 0, .15, .05, .05, false); scene.add(d); ghosts.push(d); } d.visible = true; d.material = ghostMat[s[4]]; d.position.set(s[0] + dx * (i + .5) / k, BEAM_Y + .12 + gy(s[0] + dx / 2, s[1] + dz / 2), s[1] + dz * (i + .5) / k); d.rotation.y = -Math.atan2(dz, dx); } } for (; n < ghosts.length; n++) ghosts[n].visible = false; }

  const marker = mesh(G.disc, glow(0xffffff, .9), 0, .04, 0, .64, 1, .64, false); marker.visible = false; scene.add(marker);
  const arrow = mesh(new T.ConeGeometry(.16, .34, 4), new T.MeshBasicMaterial({ color: 0xffffff }), 0, 1.6, 0, 1, 1, 1, false); arrow.rotation.x = Math.PI; arrow.visible = false; scene.add(arrow);

  /* ----- Kamera ----- */
  const look = new T.Vector3(6, 0, 4), cp = new T.Vector3(); let dist = 18, shake = 0, W = 1, H = 1, dpr = 1, wide = 0, orbit = 0, snap = true, winT = 0;
  function resize(q = 1) { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, 2) * q; gl.setPixelRatio(dpr); gl.setSize(W, H, false); post.resize(W * dpr, H * dpr); cam.aspect = W / H; cam.updateProjectionMatrix(); pm.uniforms.h.value = H * dpr / (2 * Math.tan(cam.fov * Math.PI / 360)); }
  function camera(s, dt, mode) {
    const asp = W / H, tan = Math.tan(cam.fov * Math.PI / 360), fit = (hw, hh) => Math.max(hw / (tan * asp), hh / tan) + 1.5, full = fit(size0.w / 2 + .5, size0.h / 2 * .88 + (s.boss ? 2.1 : .9)), bz = s.boss ? asp < 1 ? -2.3 : -1.5 : 0;
    if (city && mode !== 'skin') { city.camera(s, dt, mode, asp, fit); return; }
    if (mode === 'title') { orbit += dt * (quiet ? 0 : .07); const d = full * (asp < 1 ? .8 : .95), a = Math.sin(orbit) * .5; const sh = asp > 1 ? size0.w * .2 : 0; cp.set(size0.w / 2 - sh + Math.sin(a) * d * .7, d * (asp < 1 ? .72 : .6), size0.h / 2 + Math.cos(a) * d * .7); cam.position.lerp(cp, snap ? 1 : ease(3, dt)); look.lerp(cp.set(size0.w / 2 - sh, 0, size0.h / 2 + (asp < 1 ? 5.5 : 0)), snap ? 1 : ease(3, dt)); snap = false; cam.lookAt(look); return; }
    if (mode === 'skin') { const p = players[0].position, sh = asp > 1 ? 1.1 : 0, py = p.y; cam.position.lerp(cp.set(p.x + sh * .9, py + 2.1, p.z + (asp < 1 ? 4.6 : 3.3)), snap ? 1 : ease(5, dt)); look.lerp(cp.set(p.x + sh, py + (asp < 1 ? -.1 : .7), p.z), snap ? 1 : ease(5, dt)); snap = false; cam.lookAt(look); return; }
    if (s.status === 'won') { const p = players[0].position, a = born * .35; winT += dt; cam.position.lerp(cp.set(p.x + Math.sin(a) * 5, 4.2, p.z + 5 + Math.cos(a) * 2), ease(1.6, dt)); look.lerp(cp.set(p.x, .6, p.z), ease(3, dt)); cam.lookAt(look); return; }
    winT = 0; const up = s.players.filter(p => !p.down), P = up.length ? up : s.players; let cx = 0, cz = 0; for (const p of P) { cx += p.x / P.length; cz += p.y / P.length; }
    // Im Fokus zeigt die Kamera den ganzen Raum, sonst bleibt sie nah an der Figur (wichtig im Hochformat)
    let near = asp > 1.25 ? full : fit(4.1, 4.2); if (P.length > 1) near = fit(Math.abs(P[0].x - P[1].x) / 2 + 2.5, Math.abs(P[0].y - P[1].y) / 2 + 2.5);
    wide = lerp(wide, s.focus || mode === 'overview' ? 1 : 0, ease(5, dt)); const d = lerp(Math.min(full, near), full, wide) * (mode === 'overview' ? 1.12 : 1), f = Math.min(1, d / full);
    dist = lerp(dist, d, ease(5, dt)); const k = f > .97 ? 0 : 1 - wide;
    cp.set(lerp(size0.w / 2, cx, k) + (k ? 0 : (cx - size0.w / 2) * .06), 0, lerp(size0.h / 2, cz, k) + (asp < 1 ? .9 : .15) + (mode === 'overview' ? .9 : 0) + bz); look.lerp(cp, ease(6, dt));
    shake = Math.max(0, shake - dt * 2.2); const q = quiet || !rumble ? 0 : shake * shake * .5, r = () => (Math.random() - .5) * q;
    cam.position.set(look.x + r(), dist * .87 + r(), look.z + dist * .5); cam.lookAt(look.x + r(), 0, look.z);
    if (mode === 'overview' && born < 1.6 && !quiet) { const k = (1 - born / 1.6) ** 3; cam.position.y -= dist * .45 * k; cam.position.z += dist * .3 * k; cam.position.x += dist * .5 * k; cam.lookAt(look); }
  }

  /* ----- Ereignisse in Bilder uebersetzen ----- */
  function event(e) {
    if (e.k === 'turn') { const o = optics.get(e.i); wave(e.x, e.y, e.by < 0 ? 0x6fe07a : 0xffffff, .95, .3); burst(e.x, .4, e.y, 8, 0xffd27a, 2, .1, .35); if (o) { o.to += Math.PI / 2; o.o = 1 - o.o; o.hint = 0; } }
    if (e.k === 'kill') { burst(e.x, .55, e.y, e.t === 'brute' ? 70 : 26, 0xff7a3c, 5.5, .22, .7); burst(e.x, .55, e.y, 10, 0xffffff, 3, .14, .4); wave(e.x, e.y, 0xff9a5c, 1.2, .35); shake = Math.max(shake, e.t === 'brute' ? .9 : .35); }
    if (e.k === 'hurt') { if (!city || e.p === state.players[state.me]?.id) shake = 1; burst(e.x, .6, e.y, 24, 0xffffff, 5, .18, .5); wave(e.x, e.y, 0xff4030, 1.8, .4); }
    if (e.k === 'nova') { shake = Math.max(shake, .7); wave(e.x, e.y, 0xffc24a, CFG.novaR, .35); wave(e.x, e.y, 0xffffff, CFG.novaR * .7, .3, .5); burst(e.x, .5, e.y, 44, 0xffd070, 9, .2, .4, .4); }
    if (e.k === 'dash') burst(e.x, .3, e.y, 10, 0xbff0e8, 2, .16, .35);
    if (e.k === 'spawn') burst(e.x, .3, e.y, 14, 0xff5a36, 2.5, .15, .4);
    if (e.k === 'shot') burst(e.x, .6, e.y, 6, 0xff7a3c, 2, .12, .25);
    if (e.k === 'bump') burst(e.x, .5, e.y, 10, 0xffffff, 4, .13, .3);
    if (e.k === 'revive') wave(e.x, e.y, 0x9ff5cf, 1.6, .6);
    if (e.k === 'kill' || e.k === 'nova' || e.k === 'boom') { flash.position.set(e.x, 1.2 + gy(e.x, e.y), e.y); flash.intensity = e.k === 'kill' ? 14 : 30; }
    if (e.k === 'boom' && e.line) { shake = Math.max(shake, .4); const n = e.line === 'x' ? map.w - 2 : map.h - 2; for (let i = 0; i < n; i++) burst(e.line === 'x' ? i + 1.5 : e.x, .15, e.line === 'x' ? e.y : i + 1.5, 5, world.deep, 2, .3, .55, 4); }
    else if (e.k === 'boom') { shake = Math.max(shake, .6); wave(e.x, e.y, 0xff6a30, e.r, .35); burst(e.x, .2, e.y, 36, 0xff7a30, 6, .24, .6, 1.6); }
    if (e.k === 'pick') burst(e.x, .8, e.y, 16, e.t === 'heart' ? 0xff7a8a : 0xffe08a, 2.5, .16, .5);
    if (e.k === 'shield') { wave(e.x, e.y, 0x7fe4ff, 1.6, .4); burst(e.x, .7, e.y, 24, 0x9fe8ff, 5, .16, .5); }
    if (e.k === 'sweep') { const b = blades[bi = (bi + 1) % blades.length]; b.position.set(e.x, BEAM_Y, e.y); b.userData.t = .32; b.visible = true; wave(e.x, e.y, 0xffe09a, CFG.sweepR, .4); shake = Math.max(shake, .3); flash.position.set(e.x, 1.2, e.y); flash.intensity = 24; burst(e.x, .6, e.y, 26, 0xffdc8a, 8, .18, .35, .3); }
    if (e.k === 'guard') burst(e.x, .6, e.y, 10, 0x9fdcff, 3, .13, .35);
    if (e.k === 'orb') burst(e.x, .7, e.y, 12, 0xfff0b0, 4, .16, .35);
    if (e.k === 'roar') shake = Math.max(shake, .5);
    if (e.k === 'lance' || e.k === 'won' && boss) { shake = 1; hitK = 1; flash.position.set(e.x ?? map.w / 2, 3, 0); flash.intensity = 60; let n = 0; for (const [i, c] of crystals) lance(n++, i % map.w + .5, 1.5, (i / map.w | 0) + .5, COL[c.c]); if (boss) { burst(boss.position.x, 2.4, -1, 90, boss.userData.c, 9, .3, 1.1); if (e.k === 'won') { for (let k = 0; k < 3; k++) burst(boss.position.x, 2.4, -1.5, 90, 0xffffff, 12, .3, 1.5); boss.visible = false; } } }
    if (e.k === 'hurt' && (!city || e.p === state.players[state.me]?.id)) hitK = 1;
    if (city) city.event(e);
    if (e.k === 'won' && !city) { shake = 1; for (const [i, c] of crystals) { const x = i % map.w + .5, z = (i / map.w | 0) + .5; burst(x, 1.4, z, 70, COL[c.c], 8, .26, 1.2); wave(x, z, COL[c.c], 2.6, .8, 1.1); } }
  }
  /* ----- Stadt: Haeuser mit Fenstern, Daecher, Bruecken und Treppen ----- */
  const winTex = lit => { const S = 128, t = grad((x, w, h) => { let sd = 11; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647; x.fillStyle = lit ? '#000' : '#b9b9b9'; x.fillRect(0, 0, w, h); for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const X = a * 64 + 20, Y = b * 64 + 14; if (!lit) { x.fillStyle = '#8d8d8d'; x.fillRect(X - 4, Y - 4, 32, 42); x.fillStyle = '#26323a'; } else x.fillStyle = ['#ffc56a', '#ffd994', '#e79a45', '#ffcf80'][R() * 4 | 0]; x.fillRect(X, Y, 24, 34); x.fillStyle = lit ? '#000' : '#8d8d8d'; x.fillRect(X + 11, Y, 2, 34); x.fillRect(X, Y + 15, 24, 2); } if (!lit) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 60, w, 3); x.fillRect(0, 124, w, 3); } }, S, S); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; };
  const winA = winTex(false), winB = winTex(true);
  // Hauskoerper, dessen Fensterraster unabhaengig von der Groesse gleich bleibt
  const house = (w, h, d) => { const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const f = i / 4 | 0; if (f === 2 || f === 3) u.setXY(i, 0, 0); else u.setXY(i, u.getX(i) * Math.round((f < 2 ? d : w) / 3), u.getY(i) * h / 3.4); } return g; };
  function team(s) { for (const o of players) scene.remove(o); players = s.players.map((p, i) => { const k = SKINS[i === s.me ? skinNo : p.skin] || SKINS[0], o = hero(k.scarf, k); o.userData.id = p.id; o.position.set(p.x, gy(p.x, p.y), p.y); scene.add(o); return o; }); }
  function buildCity(s) {
    const th = WORLDS[s.world], c = new T.Color(), m4 = new T.Matrix4(), rnd = (i, k = 1) => { const v = Math.sin(i * 127.1 * k + 311.7) * 43758.5; return v - Math.floor(v); }, hsl = (k, i, d = 1) => c.setHSL((k[0] + (rnd(i, 5) - .5) * .02 + 1) % 1, k[1], k[2] * (d + (rnd(i, 6) - .5) * .16)), made = [];
    world = th; scene.background.set(th.bg); scene.fog.color.set(th.bg); sun.color.set(th.sun); sun.intensity = th.sunK; hemi.color.set(th.sky); hemi.groundColor.set(th.ground); hemi.intensity = th.hemi + .1; Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 }); sun.shadow.camera.updateProjectionMatrix();
    const wallMat = () => { const m = new T.MeshStandardMaterial({ color: new T.Color().setHSL(th.wall[0], th.wall[1] * .8, th.wall[2] * .95), roughness: .9, map: winA, emissiveMap: winB, emissive: 0xffffff, emissiveIntensity: 0 }); made.push(m); return m; };
    const roofs = s.roofs.map((q, r) => {
      yb = q.z; const base = room, g = new T.Group(); base.add(g); room = g; const cells = []; for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) cells.push(y * map.w + x);
      const floor = new T.InstancedMesh(G.box, M.tile, cells.length), rim = cells.filter(i => '#er'.includes(map.cells[i].t)), wall = new T.InstancedMesh(G.block, M.stone, rim.length), cap = new T.InstancedMesh(G.block, M.stone, rim.length); let w = 0;
      cells.forEach((i, n) => { const x = i % map.w, z = i / map.w | 0, k = map.cells[i]; m4.makeScale(.985, .3, .985).setPosition(x + .5, yb - .15, z + .5); floor.setMatrixAt(n, m4); floor.setColorAt(n, hsl(q.type === 'garden' ? [.3, .34, .2] : th.floor, i, (x + z) & 1 ? .96 : 1.1));
        if ('#er'.includes(k.t)) { const corner = (x === q.x || x === q.x + q.w - 1) && (z === q.y || z === q.y + q.h - 1), h = k.t !== '#' ? 1 : corner ? .95 : k.in ? q.type === 'garden' ? .4 : 1 + rnd(i, 4) * .25 : .5; m4.makeScale(.98, h + .1, .98).setPosition(x + .5, yb + h / 2 - .05, z + .5); wall.setMatrixAt(w, m4); wall.setColorAt(w, hsl(k.in ? th.wall : th.wall, i, k.in ? 1.25 : 1)); m4.makeScale(1.04, .12, 1.04).setPosition(x + .5, yb + h, z + .5); cap.setMatrixAt(w, m4); cap.setColorAt(w, hsl(q.type === 'garden' && k.in ? [.33, .5, .3] : th.cap, i)); w++;
          if (k.t === 'e') source(k, x + .5, z + .5, h); if (k.t === 'r') crystal(k, i, x + .5, z + .5, h); if (corner) { const l = mesh(G.oct, new T.MeshBasicMaterial({ color: 0x223033 }), x + .5, yb + 1.45, z + .5, .17, .28, .17, false); room.add(l, mesh(G.cyl, M.brass, x + .5, yb + 1.08, z + .5, .25, .12, .25)); lamps.push(l); l.userData.r = r; } }
        if ('msf'.includes(k.t)) optic(k, i, x + .5, z + .5); if (k.t === 'o') portal(k, i, x + .5, z + .5); });
      for (const o of [floor, wall, cap]) { o.castShadow = o !== floor; o.receiveShadow = true; g.add(o); }
      const mat = wallMat(), hh = 16 + q.z, geo = house(q.w * .96, hh, q.h * .96); made.push(geo); g.add(mesh(geo, mat, q.x + q.w / 2, q.z - .3 - hh / 2, q.y + q.h / 2, 1, 1, 1, false));
      if (q.type === 'garden') for (let k = 0; k < 9; k++) { const a = rnd(r * 20 + k, 3), side = k & 3, x = side < 2 ? q.x + 1.4 + a * (q.w - 2.8) : side === 2 ? q.x + .6 : q.x + q.w - .6, z = side === 0 ? q.y + .6 : side === 1 ? q.y + q.h - .6 : q.y + 1.4 + a * (q.h - 2.8), f = .3 + rnd(k, 9) * .25; g.add(mesh(G.ico, std([0x3f7a45, 0x5b9450, 0x2f6a52][k % 3], .9), x, yb + .6 + f * .4, z, f)); } if (q.type === 'garden') g.add(mesh(G.cyl, std(0x6b4630), q.x + 5, yb + 1, q.y + 5, .2, 2, .2), mesh(G.ico, std(0x4c8a48, .9), q.x + 5, yb + 2.4, q.y + 5, 1.3, 1, 1.3), mesh(G.ico, std(0x68a355, .9), q.x + 5.5, yb + 3, q.y + 4.6, .8));
      if (q.type === 'tower') { const l = mesh(G.oct, new T.MeshBasicMaterial({ color: 0x33424a }), q.x + q.w / 2, yb + 5.4, q.y + .5, .7, 1.1, .7, false); g.add(l); for (const a of [-1.2, 1.2]) g.add(mesh(G.cyl, M.brass, q.x + q.w / 2 + a, yb + 2.4, q.y + .5, .12, 4.8, .12)); g.add(mesh(G.box, M.brass, q.x + q.w / 2, yb + 4.2, q.y + .5, 2.8, .18, .5)); lamps.push(l); l.userData.r = r; l.userData.big = 1; }
      room = base; return { mat, k: 0 };
    });
    yb = 0;
    // Wege: Planken heben sich, sobald die Bruecke offen ist
    const links = s.links.map((l, n) => { const g = new T.Group(); room.add(g); const len = l.p1 - l.p0, N = Math.round(len * 2), along = l.ax === 'x', mid = along ? (l.box[1] + l.box[3]) / 2 : (l.box[0] + l.box[2]) / 2, planks = new T.InstancedMesh(G.box, M.stone, N), rails = new T.InstancedMesh(G.box, M.brass, N * 2); for (let k = 0; k < N; k++) { planks.setColorAt(k, hsl(th.cap, k + n * 40, .8)); } planks.receiveShadow = planks.castShadow = true; g.add(planks, rails);
      const gate = l.gates.map(([i, r]) => { const m = mesh(G.box, glow(0xff5a36, .5), i % map.w + .5, s.roofs[r].z + .45, (i / map.w | 0) + .5, along ? .12 : .96, .9, along ? .96 : .12, false); room.add(m); return m; });
      const put = k => { for (let i = 0; i < N; i++) { const f = (i + .5) / N, e = Math.max(0, Math.min(1, k * 2.2 - f * 1.2)), p = l.p0 + f * len, y = l.z0 + (l.z1 - l.z0) * f - .09 - (1 - e) * 5, S = Math.max(.001, e), x = along ? p : mid, z = along ? mid : p; m4.makeScale(along ? .47 * S : 3 * S, .16, along ? 3 * S : .47 * S).setPosition(x, y, z); planks.setMatrixAt(i, m4); for (const q of [0, 1]) { const o = q ? 1.46 : -1.46; m4.makeScale(along ? .5 * S : .08, .5 * S, along ? .08 : .5 * S).setPosition(x + (along ? 0 : o), y + .33, z + (along ? o : 0)); rails.setMatrixAt(i * 2 + q, m4); } } planks.instanceMatrix.needsUpdate = rails.instanceMatrix.needsUpdate = true; planks.computeBoundingSphere(); rails.computeBoundingSphere(); g.visible = k > 0; };
      const o = { k: l.open ? 1 : 0, put, gate }; put(o.k); return o; });
    // Umliegende Stadt
    const free = (x, z, w, d) => s.roofs.every(q => x + w < q.x - 1 || x > q.x + q.w + 1 || z + d < q.y - 1 || z > q.y + q.h + 1) && s.links.every(l => x + w < l.box[0] - .5 || x > l.box[2] + .5 || z + d < l.box[1] - .5 || z > l.box[3] + .5), hs = []; for (let z = -26, n = 0; z < map.h + 22; z += 8) for (let x = -30; x < map.w + 28; x += 8, n++) { const w = 4.6 + rnd(n, 2) * 2.4, d = 4.6 + rnd(n, 3) * 2.4, X = x + rnd(n, 4) * 1.4, Z = z + rnd(n, 5) * 1.4; if (rnd(n, 6) > .1 && free(X, Z, w, d)) hs.push([X + w / 2, Z + d / 2, w, d, -5.5 + rnd(n, 7) * 3.6, n]); }
    const unit = house(6, 14, 6); made.push(unit); const mats = [wallMat(), wallMat()]; mats[0].emissiveIntensity = .12; const roofG = new T.ConeGeometry(.74, 1, 4).rotateY(Math.PI / 4); made.push(roofG);
    const set = [0, 1].map(v => { const l = hs.filter(h => (h[5] % 3 === 0) === !!v), b = new T.InstancedMesh(unit, mats[v], l.length), t = new T.InstancedMesh(roofG, M.stone, l.length); l.forEach(([x, z, w, d, top, n], i) => { m4.makeScale(w / 6, 1, d / 6).setPosition(x, top - 7, z); b.setMatrixAt(i, m4); b.setColorAt(i, c.setHSL(th.wall[0], .1, .7 + rnd(n, 8) * .3)); const f = 1.6 + rnd(n, 9) * 1.6; m4.makeScale(w, f, d).setPosition(x, top + f / 2, z); t.setMatrixAt(i, m4); t.setColorAt(i, hsl(th.cap, n, .62)); }); room.add(b, t); return b; });
    const haze = mesh(G.plane, glow(th.deep, th.deepK * .16), map.w / 2, -13, map.h / 2, map.w + 90, 1, map.h + 90, false); room.add(haze);
    const flies = s.flies.map(f => { const g = new T.Group(); g.add(mesh(G.ball, new T.MeshBasicMaterial({ color: hot(0xd8ff8a, 3) }), 0, 0, 0, .1, .1, .1, false), halo(0xc8ff70, 1.4, .8)); room.add(g); return [g, f]; });
    team(s); { const p = s.players[s.me]; look.set(p.x, gy(p.x, p.y), p.y); } snap = true; born = 0; vx = vz = 0;
    let gk = '', gs = [], wt = 0, dir = null, done = 0;
    city = {
      ghosts(p) { const q = s.roofs[s.players[s.me].here]; if (!p || q.done || s.enemies.length) return []; const k = p.near + '|' + s.turns; if (k !== gk) { gk = k; gs = trace(map, p.near).segs.filter(g => g[0] >= q.x && g[0] <= q.x + q.w && g[1] >= q.y && g[1] <= q.y + q.h); } return gs; },
      event(e) { if (e.k === 'bridge') links[e.n].k = Math.max(.001, links[e.n].k); if (e.k === 'roof' || e.k === 'won') { shake = Math.max(shake, .5); const q = e.k === 'won' ? s.roofs.at(-1) : s.roofs[e.r]; for (let k = 0; k < 6; k++) burst(q.x + 1 + Math.random() * (q.w - 2), .8, q.y + 1 + Math.random() * (q.h - 2), 20, 0xffd27a, 6, .22, 1.1, 1.8); wave(q.x + q.w / 2, q.y + q.h / 2, 0xffd27a, q.w * .45, .7); } if (e.k === 'bolt') burst(e.x, .7, e.y, 4, 0xffd98a, 2, .12, .2); if (e.k === 'fill') { wave(e.x, e.y, 0xffd070, 1.4, .4); burst(e.x, .6, e.y, 18, 0xffd070, 3, .16, .5, 2); } if (e.k === 'fly') burst(e.x, .8, e.y, 24, 0xd0ff80, 3, .16, .7, 2); },
      tick(s, dt, t, mode) {
        let n = 0; s.roofs.forEach((q, r) => { const o = roofs[r]; n += q.done; o.k = lerp(o.k, q.done ? 1 : .05, ease(1.6, dt)); o.mat.emissiveIntensity = o.k * 1.5; }); done = lerp(done, n / s.roofs.length, ease(1, dt)); mats[1].emissiveIntensity = .1 + done * 1.3; mats[0].emissiveIntensity = Math.max(0, done - .4) * 1.4;
        for (const l of lamps) if (l.userData.r !== undefined) { const on = s.roofs[l.userData.r].done; l.material.color.copy(on ? hot(th.lamp, l.userData.big ? 2.4 : 1.5) : tmpc.set(0x33424a)); if (l.userData.big) l.rotation.y = t; }
        s.links.forEach((l, i) => { const o = links[i], to = l.open ? 1 : 0; if (o.k !== to) { o.k = Math.min(1, o.k + dt / 1.1); o.put(o.k); } o.gate.forEach((m, j) => { const shut = !map.cells[l.gates[j][0]].open; m.visible = shut; if (shut) { m.material.opacity = .28 + Math.sin(t * 3 + j) * .06; m.material.color.set(l.open ? 0xff4a2c : 0x8fb6c0); } }); });
        for (const [g, f] of flies) { g.visible = !f.got; g.position.set(f.x + Math.sin(t * 1.3 + f.x) * .2, gy(f.x, f.y) + .8 + Math.sin(t * 2 + f.y) * .15, f.y + Math.cos(t * 1.1 + f.y) * .2); }
        const p = s.players[s.me]; if ((wt -= dt) <= 0) { wt = .25; dir = mode === 'play' && !s.enemies.length && !s.spawns.length && !p.down ? way(s) : null; }
        guide.visible = !!dir; if (dir) { const a = Math.atan2(dir[1], dir[0]), d = 1.15 + Math.sin(t * 5) * .1, x = p.x + Math.cos(a) * d, z = p.y + Math.sin(a) * d; guide.position.set(x, gy(p.x, p.y) + .12, z); guide.rotation.y = -a; }
        const pp = players[s.me].position; const q = 30 / 1536 * 8; sun.target.position.set(Math.round(pp.x / q) * q, pp.y, Math.round(pp.z / q) * q); sun.position.set(sun.target.position.x - 6, pp.y + 15, sun.target.position.z - 7); sun.target.updateMatrixWorld();
      },
      camera(s, dt, mode, asp, fit) {
        const p = s.players[s.me], y = gy(p.x, p.y);
        if (mode === 'title') { orbit += dt * (quiet ? 0 : .06); const q = s.roofs.at(-1), a = Math.sin(orbit) * .7, x = q.x + q.w / 2, z = q.y + q.h / 2, sh = asp > 1 ? 9 : 0, D = asp > 1 ? 26 : 34; cam.position.set(x - sh + Math.sin(a) * D, q.z + D * .62, z + Math.cos(a) * D); look.set(x - sh, q.z - (asp > 1 ? 3 : 9), z + 2); cam.lookAt(look); snap = true; return; }
        const roof = s.roofs[p.here], near = asp > 1 ? fit(6, 5.9) : fit(5.1, 5.5), far = Math.max(near * 1.35, fit(roof.w / 2 + 1, roof.h / 2 + 1)), over = mode === 'overview' || s.look; wide = lerp(wide, over ? 1 : 0, snap ? 1 : ease(6, dt)); const d = lerp(near, far, wide); dist = snap ? d : lerp(dist, d, ease(5, dt));
        vx = lerp(vx, p.vx * .16, ease(2.5, dt)); vz = lerp(vz, p.vy * .16, ease(2.5, dt));                    // etwas vorausschauen
        const inside = p.x > roof.x && p.x < roof.x + roof.w && p.y > roof.y && p.y < roof.y + roof.h ? .18 : 0; cp.set(lerp(p.x + vx, roof.x + roof.w / 2, wide), y, lerp(p.y + vz, roof.y + roof.h / 2, wide) + (asp < 1 ? 1.2 : .3)); cp.x = lerp(cp.x, roof.x + roof.w / 2, inside); cp.z = lerp(cp.z, roof.y + roof.h / 2, inside); look.lerp(cp, snap ? 1 : ease(9, dt)); snap = false;
        if (s.status === 'won') { winT += dt; dist = lerp(dist, near * 1.9, ease(.8, dt)); } else winT = 0;
        shake = Math.max(0, shake - dt * 2.4); const q = quiet || !rumble ? 0 : shake * shake * .35, r = () => (Math.random() - .5) * q, tilt = s.status === 'won' ? .62 : .8; cam.position.set(look.x + r(), look.y + dist * tilt + r(), look.z + dist * Math.sqrt(1 - tilt * tilt)); cam.lookAt(look);
      },
      dispose() { made.forEach(o => o.dispose()); guide.visible = false; boltsP([], () => {}); },
    };
  }
  let vx = 0, vz = 0; const guide = (() => { const sh = new T.Shape(); sh.moveTo(.34, 0); sh.lineTo(-.16, .3); sh.lineTo(-.02, 0); sh.lineTo(-.16, -.3); const m = new T.Mesh(new T.ShapeGeometry(sh).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: hot(0xffe2a0, 1.6), transparent: true, opacity: .95, depthWrite: false })), g = new T.Group(); g.add(m); g.visible = false; scene.add(g); return g; })();
  // Schwingender Strahl nach einer Drehung
  const blades = Array.from({ length: 4 }, () => { const g = new T.Group(); for (let k = 0; k < 4; k++) { const h = new T.Group(); h.rotation.y = k * Math.PI / 2; h.add(mesh(G.box, new T.MeshBasicMaterial({ color: hot(0xffd070, 4), transparent: true, blending: T.AdditiveBlending, depthWrite: false }), CFG.sweepR / 2, 0, 0, CFG.sweepR, .07, .07, false)); g.add(h); } g.visible = false; g.userData.t = 0; scene.add(g); return g; }); let bi = 0;
  const lances = []; let hitK = 0;
  function lance(n, x, y, z, c) { let l = lances[n]; if (!l) { l = mesh(G.box, new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 0, 0, 0, 1, 1, 1, false); scene.add(l); lances.push(l); } const b = boss.position, d = Math.hypot(b.x - x, b.y - y, b.z - z); l.material.color.copy(hot(c, 5)); l.position.set((x + b.x) / 2, (y + b.y) / 2, (z + b.z) / 2); l.lookAt(b.x, b.y, b.z); l.scale.set(.3, .3, d); l.userData.t = .7; l.visible = true; }
  // Schwebeteilchen: Staub, Schnee, Glut oder Sterne
  const NA = 150, air = Array.from({ length: NA }, () => ({ x: Math.random() * 26 - 6, y: Math.random() * 12 - 5, z: Math.random() * 20 - 6, p: Math.random() * 6 })), ag = new T.BufferGeometry(), apos = new Float32Array(NA * 3), acol = new Float32Array(NA * 3), asz = new Float32Array(NA); ag.setAttribute('position', new T.BufferAttribute(apos, 3)); ag.setAttribute('color', new T.BufferAttribute(acol, 3)); ag.setAttribute('size', new T.BufferAttribute(asz, 1)); const airP = new T.Points(ag, pm); airP.frustumCulled = false; scene.add(airP);
  function tickAir(dt, t) { const a = world.air; tmpc.set(a.c); air.forEach((p, i) => { p.y += a.vy * dt * (.6 + p.p * .1); p.x += Math.sin(t * .6 + p.p) * dt * .25; if (p.y > 7) p.y -= 12; if (p.y < -5) p.y += 12; const k = (.55 + .4 * Math.sin(t * 1.7 + p.p * 3)) * .9; apos.set([p.x, p.y, p.z], i * 3); acol.set([tmpc.r * k, tmpc.g * k, tmpc.b * k], i * 3); asz[i] = i < a.n ? a.s * (1.6 + p.p * .35) : 0; }); ag.attributes.position.needsUpdate = ag.attributes.color.needsUpdate = ag.attributes.size.needsUpdate = true; }
  const pool = (make) => { const l = []; return (list, put) => { list.forEach((q, i) => { if (!l[i]) { l[i] = make(q); scene.add(l[i]); } l[i].visible = true; put(l[i], q, i); }); for (let i = list.length; i < l.length; i++) l[i].visible = false; }; };
  const zonesP = pool(() => { const g = new T.Group(); g.add(mesh(G.disc, glow(0xff4a1c, 1), 0, .06, 0, 1, 1, 1, false), spot(0xff4a1c, 2, .7), mesh(G.disc, glow(0xffd0a0, .9), 0, .07, 0, 1, 1, 1, false)); return g; });
  const linesP = pool(() => { const g = new T.Group(); for (const [c, w] of [[0xff4a1c, 1], [0xff8a4c, 1], [0xffc09a, .06], [0xffc09a, .06]]) g.add(mesh(G.plane, glow(c, .8), 0, .05, 0, 1, 1, w, false)); return g; });
  const heart = (() => { const h = new T.Shape(); h.moveTo(0, -.9); h.bezierCurveTo(-1.6, .2, -.9, 1.3, 0, .5); h.bezierCurveTo(.9, 1.3, 1.6, .2, 0, -.9); return new T.ExtrudeGeometry(h, { depth: .4, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 }).center(); })();
  const dropsP = pool(() => { const g = new T.Group(); g.add(mesh(heart, std(0xff4a5e, .3, 0, { emissive: 0xff2a40, emissiveIntensity: .8 }), 0, 0, 0, .24), mesh(G.oct, new T.MeshBasicMaterial({ color: hot(0xffd66a, 2) }), 0, 0, 0, .13, .22, .13, false), halo(0xffc070, 1, .5)); return g; });
  const orbsP = pool(() => { const g = new T.Group(); g.add(mesh(G.ball, new T.MeshBasicMaterial({ color: hot(0xffe9a8, 3) }), 0, 0, 0, .13, .13, .13, false), halo(0xffd070, .9, .8)); return g; });
  const guardP = pool(() => { const m = mesh(G.ico, glow(0xbfe8ff, .3), 0, .55, 0, .5, .5, .5, false); m.material.wireframe = true; const g = new T.Group(); g.add(m, mesh(G.ball, glow(0x7fd0ff, .2), 0, .55, 0, .46, .46, .46, false)); return g; });
  const boltsP = pool(() => { const g = new T.Group(); g.add(mesh(G.ball, new T.MeshBasicMaterial({ color: hot(0xffdf90, 4) }), 0, .62, 0, .1, .1, .26, false)); const h = halo(0xffc050, 1, .8); h.position.y = .62; g.add(h); return g; });
  // Angriff mit Ansage: Streifen zeigt die Richtung, er fuellt sich bis zum Losschlagen
  const aimP = pool(() => { const g = new T.Group(); for (const c of [0xff3a1c, 0xff7a4c]) { const m = mesh(G.plane, glow(c, .5), 0, .05, 0, 1, 1, 1, false); g.add(m); } return g; });
  const shieldP = pool(() => mesh(G.ball, glow(0x5fd0ff, .22), 0, .6, 0, .62, .72, .62, false));

  const turnTo = (o, a, k) => { let d = (a - o.rotation.y) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; o.rotation.y += d * k; };

  let skinNo = 0, rumble = true;
  let time = 0, slowK = 0;
  function draw(s, dt, mode = 'play') {
    if (s !== state) build(s); else if (city && (s.players.length !== players.length || s.players.some((p, i) => players[i].userData.id !== p.id))) team(s); time += dt; const me = s.me || 0; born += dt; const t = time, w = s.focus ? dt * CFG.slowWorld : dt;
    for (const [i, o] of optics) { o.top.rotation.y = lerp(o.top.rotation.y, o.to, ease(22, dt)); o.hint = Math.max(0, o.hint - dt); }
    let hx = null; for (const [i, o] of optics) if (o.hint > 0) hx = i; arrow.visible = hx !== null; if (arrow.visible) { arrow.position.set(hx % map.w + .5, gy(hx % map.w + .5, (hx / map.w | 0) + .5) + 1.75 + Math.sin(t * 7) * .12, (hx / map.w | 0) + .5); arrow.rotation.y = t * 3; }
    setBeams(s.light.segs, t);
    const p0 = s.players.find((p, i) => p.near >= 0 && !p.down && (!city || i === me)); marker.visible = mode === 'play' && !!p0; if (p0) { marker.position.set(p0.near % map.w + .5, .04 + gy(p0.near % map.w + .5, (p0.near / map.w | 0) + .5), (p0.near / map.w | 0) + .5); marker.scale.setScalar(.64 + Math.sin(t * 8) * .03); }
    setGhosts(city ? city.ghosts(p0) : s.focus && p0 ? trace(map, p0.near).segs : []);
    const pr = s.charge / s.hold;
    for (const [i, c] of crystals) { const got = s.light.hits[i] || 0, on = got === c.c; c.k = lerp(c.k, on ? 1 : got & c.c ? .4 : 0, ease(9, dt)); c.mat.emissiveIntensity = .12 + c.k * (1.3 + pr * 2) + (on ? Math.sin(t * (8 + pr * 26)) * .25 : 0); c.halo.material.opacity = c.k * (.55 + pr * .45); c.halo.scale.setScalar(2 + pr * 2); c.gem.rotation.y += dt * (.6 + c.k * 2 + pr * 9); c.gem.position.y = .4 + Math.sin(t * 2 + i) * .05; if (on && Math.random() < .3 + pr) burst(i % map.w + .5, 1.6, (i / map.w | 0) + .5, 1, COL[c.c], 2.5, .12, .5); }
    s.players.forEach((p, i) => {
      const g = players[i], u = g.userData, v = Math.hypot(p.vx, p.vy), k = ease(i === me ? 60 : 30, dt); g.position.y = gy(g.position.x, g.position.z); g.position.x = lerp(g.position.x, p.x, k); g.position.z = lerp(g.position.z, p.y, k); g.visible = mode !== 'title';
      u.ph += v * w * 3.2; if (Math.hypot(p.fx, p.fy)) turnTo(g, Math.atan2(p.fx, p.fy), ease(18, dt)); const run = Math.min(1, v / 4);
      u.feet.forEach((f, n) => { f.position.z = Math.sin(u.ph + n * Math.PI) * .16 * run; f.position.y = .08 + Math.max(0, Math.cos(u.ph + n * Math.PI)) * .1 * run; }); u.body.position.y = Math.abs(Math.sin(u.ph)) * .05 * run + Math.sin(t * 2.5) * .01; if (s.status === 'won') { u.body.position.y = Math.abs(Math.sin(t * 7)) * .35; g.rotation.y += dt * 5; } if (mode === 'skin') { turnTo(g, Math.sin(t * .8) * .7, 1); u.body.position.y = Math.abs(Math.sin(t * 3)) * .05; } u.body.rotation.x = p.down ? 1.4 : run * .16 + (p.dash > 0 ? .5 : 0); u.body.visible = !(p.inv > .15 && p.dash <= 0 && Math.sin(t * 40) > .2); if (p.down) u.body.position.y = -.25;
      u.lamp.material.color.set((city ? p.ammo >= 1 : p.novaCd <= 0) ? 0xffd45c : 0x55483a); u.lamp.scale.setScalar(p.novaCd <= 0 ? .08 + Math.sin(t * 6) * .012 : .06); u.ring.material.color.set(p.lit ? 0xffd45c : u.color); u.ring.scale.set(p.lit ? 3 : 1.5, 1, p.lit ? 3 : 1.5);
      let bx = g.position.x - Math.sin(g.rotation.y) * .2, bz = g.position.z - Math.cos(g.rotation.y) * .2, by = .64 + g.position.y; u.tail.forEach((q, n) => { q.visible = g.visible && !p.down; const wob = Math.sin(t * 7 - n) * .03; const dx = q.position.x - bx, dz = q.position.z - bz, d = Math.hypot(dx, dz) || 1, m = Math.min(d, .13); q.position.set(bx + dx / d * m + wob * .4, lerp(q.position.y, by - .035 * (n > 0) + wob, ease(14, dt)), bz + dz / d * m); q.lookAt(bx, q.position.y, bz); bx = q.position.x; bz = q.position.z; by = q.position.y; });
      if (p.dash > 0) burst(p.x, .5, p.y, 2, p.lit ? 0xffd070 : 0xd8fff6, 1, .24, .3, .2);
    });
    const p1 = players[me].position, vis = mode !== 'title'; lantern.position.set(p1.x, p1.y + 2.1, p1.z + .3); lantern.intensity = vis ? 2.6 : 0; flash.intensity *= Math.exp(-9 * dt); hitK = Math.max(0, hitK - dt * 3);
    portals.forEach(([a, b], i) => { a.rotation.y = t * 1.2 + i; b.rotation.set(t * 1.7, t * 2.1, 0); }); lamps.forEach((l, i) => { l.rotation.y = t + i; });
    for (const b of blades) if (b.visible) { b.userData.t -= dt; const k = Math.max(0, b.userData.t / .32); b.rotation.y = -(1 - k) * Math.PI / 2; b.children.forEach(h => { h.children[0].material.opacity = k; }); b.visible = k > 0; }
    for (const l of lances) if (l.visible) { l.userData.t -= dt; const k = Math.max(0, l.userData.t / .7); l.scale.x = l.scale.y = .34 * k; l.visible = k > 0; }
    linesP(s.zones.filter(z => z.line && z.left < z.max), (g, z) => { const k = 1 - z.left / z.max, L = z.line === 'x' ? map.w - 2 : map.h - 2; g.position.set(z.line === 'x' ? map.w / 2 : z.x, 0, z.line === 'x' ? z.y : map.h / 2); g.rotation.y = z.line === 'x' ? 0 : Math.PI / 2; g.scale.set(L, 1, 1); g.children[0].scale.z = z.r * 2; g.children[0].material.opacity = .12 + k * .3; g.children[1].scale.z = z.r * 2 * k; g.children[1].material.opacity = .25 + k * .4; g.children[2].position.z = z.r; g.children[3].position.z = -z.r; });
    zonesP(s.zones.filter(z => !z.line && z.left < z.max), (g, z) => { g.position.set(z.x, gy(z.x, z.y), z.y); g.scale.setScalar(z.r); g.children[2].scale.setScalar(Math.max(.01, 1 - z.left / z.max)); g.children[1].material.opacity = .4 + .4 * (1 - z.left / z.max); });
    dropsP(s.drops, (g, d) => { g.position.set(d.x, gy(d.x, d.y) + .55 + Math.sin(t * 4 + d.x) * .1, d.y); g.rotation.y = t * 2.5; g.children[0].visible = d.t === 'heart'; g.children[1].visible = d.t !== 'heart'; if (d.left < 2) g.visible = Math.sin(t * 20) > -.3; });
    orbsP(s.players.flatMap(p => p.down || !vis || city ? [] : Array.from({ length: s.mod.orb }, (_, k) => ({ x: p.x + Math.cos(p.orbA + k * 6.2832 / s.mod.orb) * 1.15, y: p.y + Math.sin(p.orbA + k * 6.2832 / s.mod.orb) * 1.15, on: !p.orbCd[k] }))), (g, o) => { g.position.set(o.x, .6, o.y); g.scale.setScalar(o.on ? 1 : .35); });
    guardP(s.enemies.filter(e => e.guard > 0 || e.wait > .5), (g, e) => { g.position.set(e.x, 0, e.y); g.rotation.y = t * 4; g.scale.setScalar(e.guard > 0 ? 1 : e.wait / 1.5); });
    boltsP(s.bolts || [], (g, b) => { g.position.set(b.x, gy(b.x, b.y), b.y); g.rotation.y = Math.atan2(b.vx, b.vy); });
    aimP(city ? s.enemies.filter(e => e.m === 'wind' && e.t !== 'brute') : [], (g, e) => { const L = { rammer: 5.4, shooter: 7 }[e.t] || 2, k = 1 - Math.max(0, e.mt) / ({ rammer: .85, shooter: .8 }[e.t] || .6), a = Math.atan2(e.dy, e.dx), w = e.t === 'shooter' ? .12 : .6; g.position.set(e.x, gy(e.x, e.y), e.y); g.rotation.y = -a; g.children[0].position.x = L / 2; g.children[0].scale.set(L, 1, w); g.children[1].position.x = L * k / 2; g.children[1].scale.set(L * k + .01, 1, w); g.children[1].position.y = .06; });
    shieldP(s.players.filter(p => vis && p.shield > 0 && !p.down), (m, p) => { m.position.set(p.x, .6, p.y); m.material.opacity = .18 + Math.sin(t * 3) * .05; });
    if (boss && s.boss) { const u = boss.userData, b = s.boss, q = s.players[0]; u.rage = lerp(u.rage, b.max - b.hp, ease(2, dt)); boss.position.x = lerp(boss.position.x, b.x, ease(6, dt)); boss.position.y = 2.15 + Math.sin(t * 1.4) * .16; const sh = b.flash > 0 ? Math.sin(t * 70) * .14 * b.flash : 0; u.body.position.x = sh; u.crown.rotation.z += w * (.4 + u.rage * .8); u.eye.rotation.set(-.72 + Math.atan2(2.1, q.y + 1.9) * .45, Math.atan2(q.x - b.x, q.y + 1.9) * .8, 0); const op = b.cd < .7 ? -1.35 : b.flash > 0 ? -.25 : -1.05 + Math.max(0, Math.sin(t * .9) - .97) * 14; u.lids[0].rotation.x = lerp(u.lids[0].rotation.x, op, ease(12, dt)); u.lids[1].rotation.x = Math.PI - .55 + (u.lids[0].rotation.x + 1.05) * -.6; u.body.scale.setScalar(1 + (b.cd < .7 ? .08 : 0) + pr * .06); if (pr > .1 && Math.random() < pr) for (const [i, c] of crystals) burst(i % map.w + .5, 1.6, (i / map.w | 0) + .5, 1, COL[c.c], 3, .2, .7, 2); }
    const seen = new Set();
    for (const e of s.enemies) {
      seen.add(e.id); let g = foes.get(e.id); if (!g) { g = foeMesh(e.t); g.position.set(e.x, 0, e.y); foes.set(e.id, g); } const u = g.userData, k = ease(25, dt);
      g.position.x = lerp(g.position.x, e.x, k); g.position.z = lerp(g.position.z, e.y, k); g.position.y = gy(e.x, e.y); u.k = Math.min(1, u.k + dt * 5); const flash = e.burn ? 1 + Math.sin(t * 60) * .12 : e.hit > 0 ? 1.25 : 1; u.b.scale.setScalar(u.k * flash);
      if (e.dx || e.dy) turnTo(g, Math.atan2(e.dx, e.dy), ease(10, dt)); u.b.position.y = (e.t === 'brute' ? .58 : e.t === 'mite' ? .4 : .55) + Math.sin(t * 3 + u.ph) * .05; u.b.rotation.z = e.stun > 0 ? Math.sin(t * 18) * .35 : 0; u.b.rotation.x = e.m === 'wind' ? -.45 : e.m === 'ram' ? .35 : 0;
      if (e.m === 'wind') u.b.position.x = Math.sin(t * 70) * .04; else u.b.position.x = 0; if (u.spin) u.spin.rotation.z += w * 5; if (u.orb) u.orb.scale.setScalar(e.m === 'aim' ? .12 + (.6 - e.mt) * .22 : .12);
      if (e.m === 'hack' && Math.random() < .5) burst(e.goal % map.w + .5, .7, (e.goal / map.w | 0) + .5, 1, 0x6fe07a, 2, .15, .4); if (e.burn) burst(e.x, .6, e.y, 2, 0xffc060, 3, .13, .3);
    }
    for (const [id, g] of foes) if (!seen.has(id)) { scene.remove(g); foes.delete(id); }
    s.shots.forEach((b, i) => { let m = shots[i]; if (!m) { m = new T.Group(); m.add(mesh(G.ball, new T.MeshBasicMaterial({ color: 0xffd9c0 }), 0, .6, 0, .12, .12, .12, false), spot(0xff5a36, 1.1, .9)); const h = new T.Sprite(new T.SpriteMaterial({ fog: false, map: softDot, color: 0xff5a36, blending: T.AdditiveBlending, depthWrite: false })); h.position.y = .6; h.scale.setScalar(.8); m.add(h); scene.add(m); shots.push(m); } m.visible = true; m.position.set(b.x, gy(b.x, b.y), b.y); }); for (let i = s.shots.length; i < shots.length; i++) shots[i].visible = false;
    s.spawns.forEach((q, i) => { let m = warns[i]; if (!m) { m = new T.Group(); m.add(mesh(G.disc, glow(0xff5a36, .9), 0, .05, 0, .5, 1, .5, false), spot(0xff5a36, 1.4, .7)); scene.add(m); warns.push(m); } m.visible = true; m.position.set(q.x, gy(q.x, q.y), q.y); m.children[0].scale.setScalar(.15 + q.left * .5); }); for (let i = s.spawns.length; i < warns.length; i++) warns[i].visible = false;
    for (const r of rings) if (r.visible) { const u = r.userData; u.t -= dt; const k = 1 - Math.max(0, u.t / u.dur); r.scale.setScalar(.2 + (u.to - .2) * (1 - (1 - k) ** 3)); r.material.opacity = 1 - k; r.visible = u.t > 0; }
    city?.tick(s, dt, t, mode); for (const h of sources) h.scale.setScalar(1.6 + Math.sin(t * 5) * .15);
    tickParts(w); airP.position.set(city ? look.x - 7 : 0, city ? look.y : 0, city ? look.z - 4 : 0); tickAir(w, t); camera(s, dt, mode); const far = cam.position.distanceTo(look); scene.fog.near = far + (city ? 12 : 7); scene.fog.far = far + (city ? 58 : 42); slowK = lerp(slowK, s.focus ? 1 : 0, ease(9, dt)); post.render(scene, cam, { hit: hitK, slow: slowK });
  }
  const v3 = new T.Vector3();
  return { draw, event, resize, bloom(v) { post.on = v; }, shadows(v) { if (gl.shadowMap.enabled !== v) { gl.shadowMap.enabled = v; scene.traverse(o => o.material && [o.material].flat().forEach(m => m.needsUpdate = true)); } }, set shake(v) { rumble = v; }, set skin(n) { if (n !== skinNo) { skinNo = n; state = null; } }, get hasBloom() { return post.on; }, get info() { return gl.info; }, hint(i) { const o = optics.get(i); if (o) o.hint = 6; }, screen(x, y, h = .8) { v3.set(x, h + gy(x, y), y).project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; }, reset() { state = null; } };
}
