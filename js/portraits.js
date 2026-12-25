// Bilder der Tiere fuers Logbuch: einmal aus denselben Modellen gezeichnet, die auch im Meer schwimmen.
import * as T from '../vendor/three.module.min.js'; import { FRIENDS, PROPS, creature, material } from './models.js'; import { WORLDS } from './worlds.js';
let cache = null;
export function portraits(pals, foes, builds) {
  if (cache) return cache; cache = {};
  try {
    const canvas = document.createElement('canvas'), gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.setSize(192, 192, false); gl.toneMapping = T.NeutralToneMapping;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 60), sun = new T.DirectionalLight(0xfff1cf, 2.6); sun.position.set(-3, 5, 4); scene.add(sun, new T.HemisphereLight(0xffffff, 0x8899aa, 1.6));
    const shoot = (key, o) => {
      scene.add(o); o.updateMatrixWorld(true); const box = new T.Box3().setFromObject(o), mid = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() / 2;
      const d = r / Math.sin(cam.fov * Math.PI / 360) * .92; cam.position.set(mid.x + d * .42, mid.y + d * .3, mid.z + d * .86); cam.lookAt(mid); gl.render(scene, cam); cache[key] = canvas.toDataURL('image/png');
      scene.remove(o); o.traverse(m => { m.geometry?.dispose(); m.material?.dispose?.(); });
    };
    for (const b of builds) shoot(b.m, new T.Mesh(PROPS[b.m](), material(true)));
    for (const [t] of pals) shoot(t, new T.Mesh(FRIENDS[t](), material(false)));
    for (const [t] of foes) {
      const g = creature(t, WORLDS[0]), u = g.userData;
      if (t === 'kraken') u.arms.forEach((a, i) => a.forEach((m, j) => { const q = i * .785, r = .85 + j * .33; m.position.set(Math.cos(q) * r, .12, Math.sin(q) * r); }));
      shoot(t, g);
    }
    gl.dispose(); gl.forceContextLoss();
  } catch {}
  return cache;
}
