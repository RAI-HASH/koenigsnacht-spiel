// Königsnacht – Vorschaubilder und drehbare 3D-Vorschau für Ausrüstung
import * as THREE from 'three';
import {makeGear, gearKey} from './gear_look.js';
import {disposeGroup, Kit} from './look.js';
const fine = fn => { const q = Kit.Q; Kit.Q = 1; try { return fn(); } finally { Kit.Q = q; } };

function makeStage(size, alpha = true) {
  const R = new THREE.WebGLRenderer({antialias: true, alpha});
  R.setClearColor(0x000000, 0); R.setSize(size, size, false); R.setPixelRatio(1);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 50); cam.position.set(0, .15, 5.6); cam.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7aa0, 1.25));
  const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(2.5, 4, 3.5); scene.add(d);
  return {R, scene, cam};
}

let icons = null; const cache = new Map();
const LONG = ['Schwert', 'Bogen', 'Stab'];
const holderOf = (g, slot) => { const h = new THREE.Group(); h.add(g); if (LONG.includes(slot)) { h.rotation.z = .72; h.scale.setScalar(1.3); } return h; };
/* Kleines Vorschaubild (PNG als Text) für Listen; wird gemerkt */
export function iconOf(it, size = 112) {
  const key = gearKey(it); if (cache.has(key)) return cache.get(key);
  try {
    if (!icons) icons = makeStage(size);
    const g = fine(() => makeGear(it)), h = holderOf(g, it.slot); g.rotation.set(.12, -.55, .08); icons.scene.add(h);
    icons.R.render(icons.scene, icons.cam); const url = icons.R.domElement.toDataURL('image/png');
    icons.scene.remove(h); disposeGroup(g); cache.set(key, url); return url;
  } catch (e) { cache.set(key, ''); return ''; }
}

/* Drehbare Vorschau in einem Element; gibt eine Funktion zum Beenden zurück */
let live = null;
export function mountPreview(el, it, size = 200) {
  stopPreview();
  try {
    const st = makeStage(size); st.R.domElement.className = 'gearview'; st.R.domElement.style.cssText = `width:${size}px;height:${size}px;touch-action:none`;
    const g = fine(() => makeGear(it)), h = holderOf(g, it.slot); h.rotation.z *= .45; h.scale.setScalar(LONG.includes(it.slot) ? 1.1 : 1); st.scene.add(h); el.prepend(st.R.domElement);
    let t = 0, last = performance.now(), run = true, drag = null, spin = 0;
    const cv = st.R.domElement;
    cv.onpointerdown = e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (drag !== null) { spin += (e.clientX - drag) * .012; drag = e.clientX; } };
    cv.onpointerup = () => { drag = null; };
    const loop = now => {
      if (!run) return; const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
      g.rotation.y = -.55 + t * .7 + spin; g.rotation.x = .12 + Math.sin(t * 1.3) * .05;
      st.R.render(st.scene, st.cam); requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    live = () => { run = false; disposeGroup(g); st.R.dispose(); st.R.forceContextLoss(); cv.remove(); };
  } catch (e) { live = null; }
}
export function stopPreview() { if (live) { live(); live = null; } }
