// Königsnacht – 3D-Bauteile (Look: bunter Cartoon, Rheintal mit Weinbergen)
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 7;
export const setSeed = s => { seed = s; };
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

export const MAT = new THREE.MeshLambertMaterial({vertexColors: true});
export const FLAT = new THREE.MeshLambertMaterial({vertexColors: true, flatShading: true});
export const GLOW = new THREE.MeshBasicMaterial({vertexColors: true});

/* Sammelt viele Formen und macht daraus ein einziges Mesh (schnell auf dem iPhone) */
export class Kit {
  constructor() { this.p = {s: [], f: [], g: []}; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, m = 's', sx = 1, sy = 1, sz = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.p[m].push(g); return this;
  }
  box(w, h, d, c, x, y, z, ry = 0, r = .08, rx = 0, rz = 0) {
    return this.add(new RoundedBoxGeometry(w, h, d, Kit.Q ? 2 : 1, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), c, x, y, z, rx, ry, rz);
  }
  cyl(rt, rb, h, c, x, y, z, n = 10, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, n), c, x, y, z, rx, ry, rz, n < 9 ? 'f' : 's');
  }
  cone(r, h, c, x, y, z, n = 8, ry = 0) { return this.add(new THREE.ConeGeometry(r, h, n), c, x, y, z, 0, ry, 0, 'f'); }
  ball(r, c, x, y, z, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, Kit.Q ? 14 : 10, Kit.Q ? 10 : 7), c, x, y, z, 0, 0, 0, 's', sx, sy, sz); }
  rock(r, c, x, y, z, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.DodecahedronGeometry(r, 0), c, x, y, z, rnd(-.25, .25), rnd(0, 6), rnd(-.25, .25), 'f', sx, sy, sz); }
  glow(geo, c, x, y, z, rx = 0, ry = 0, rz = 0) { return this.add(geo, c, x, y, z, rx, ry, rz, 'g'); }
  build(shadow = true) {
    const G = new THREE.Group();
    for (const [k, m] of [['s', MAT], ['f', FLAT], ['g', GLOW]]) {
      if (!this.p[k].length) continue;
      const me = new THREE.Mesh(mergeGeometries(this.p[k]), m);
      me.castShadow = shadow && k !== 'g'; me.receiveShadow = true; G.add(me);
    }
    return G;
  }
}
Kit.Q = 0; // 0 = sparsam (Spiel), 1 = fein (Vorschaubilder)
export const place = (o, x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); return o; };
export const disposeGroup = o => { o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); };

/* ---------- Weg ---------- */
export const PATH = new THREE.CatmullRomCurve3([[3.5, 34], [1.5, 24], [-1, 15], [-2.6, 9], [1.6, 3.5], [2.4, -1], [0, -4], [0, -6]]
  .map(([x, z]) => new THREE.Vector3(x, 0, z)));
const pathPts = PATH.getSpacedPoints(200);
export const onPath = (x, z, r = 1.9) => pathPts.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);

/* ---------- Welt: Boden, Weg, Felsen, Wald, Weinberge, Häuser ---------- */
export const HOUSES = [[-8.4, -9.5, .45, 0], [8.6, -9, -.5, 1], [9.2, -2.6, -.75, 2]]; // Häuser im Weg
export const MILL = [-9.6, -4.4, .6];
export function buildWorld(S) {
  const land = new Kit(), anim = [];
  setSeed(7);
  {
    const g = new THREE.PlaneGeometry(110, 130, 110, 130).toNonIndexed(); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    const a = new THREE.Color('#34a862'), b = new THREE.Color('#47bd74'), e = new THREE.Color('#1f7d4c'), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const t = .5 + .25 * Math.sin(x * .55 + Math.sin(z * .31) * 2) + .25 * Math.sin(z * .47 + x * .2);
      c.copy(a).lerp(b, t);
      const edge = Math.min(1, Math.max(0, (Math.abs(x) - 9.5) / 5)); c.lerp(e, edge * .75);   // Schüssel: Rand dunkler
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, MAT); m.receiveShadow = true; m.name = 'ground'; S.add(m);
  }
  const strip = (pts, width, color, y) => {
    const v = [], n = [], c = [], C = new THREE.Color(color);
    for (let i = 0; i < pts.length - 1; i++) {
      const q = [];
      for (const j of [i, i + 1]) {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
        let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        const w = width + Math.sin(j * .9) * .08;
        q.push([pts[j][0] - tz * w, y, pts[j][1] + tx * w], [pts[j][0] + tz * w, y, pts[j][1] - tx * w]);
      }
      for (const k of [0, 2, 1, 1, 2, 3]) { v.push(...q[k]); n.push(0, 1, 0); c.push(C.r, C.g, C.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, MAT); m.receiveShadow = true; S.add(m);
  };
  const N = 200;
  strip(pathPts.map(p => [p.x, p.z]), 1.75, '#cdb98c', .02); strip(pathPts.map(p => [p.x, p.z]), 1.45, '#e8d8ae', .035);
  const ring = (cx, cz, rx, rz, a0, a1, w) => {
    const pts = []; for (let i = 0; i <= 48; i++) { const t = a0 + (a1 - a0) * i / 48; pts.push([cx + Math.cos(t) * rx, cz + Math.sin(t) * rz]); }
    strip(pts, w, '#cdb98c', .022); strip(pts, w * .78, '#e8d8ae', .037);
  };
  ring(0, -8.6, 7.4, 5.6, 0, Math.PI * 2, .75); ring(0, -8.6, 12, 9.6, .12 * Math.PI, .88 * Math.PI, .7);
  for (let i = 0; i < 130; i++) {
    const p = pathPts[(rnd(2, 198)) | 0];
    land.box(rnd(.2, .55), .07, rnd(.2, .45), rnd() < .5 ? '#d3c198' : '#f1e5c3', p.x + rnd(-1.1, 1.1), .05, p.z + rnd(-1.1, 1.1), rnd(0, 3), .03);
  }
  land.cyl(4.4, 4.6, .06, '#dccaa0', 0, .04, -8.2, 28);
  const patch = (x, z, r) => { land.cyl(r, r * 1.04, .05, '#dccaa0', x, .045, z, 22); };
  const onRing = (x, z) => [[7.4, 5.6], [12, 9.6]].some(([rx, rz]) => Math.abs(Math.hypot((x) / rx, (z + 8.6) / rz) - 1) < .1);
  for (let i = 0; i < 700; i++) {
    const x = rnd(-11.5, 11.5), z = rnd(-14, 33); if (onPath(x, z, 2.1) || onRing(x, z)) continue;
    if (rnd() < .85) for (let k = 0; k < 3; k++) land.cone(.07, rnd(.18, .32), '#2f9a55', x + rnd(-.15, .15), .1, z + rnd(-.15, .15), 4);
    else { const c = ['#fff3a8', '#ffffff', '#ff9fc0', '#c9a2ff'][(rnd(0, 4)) | 0]; land.ball(.09, c, x, .12, z); }
  }
  const ROCK = ['#7f90b4', '#8d9dc2', '#7184aa', '#9fadcd'];
  const cliff = (x, z, sc) => {
    const h = rnd(1.4, 3.0) * sc, r = rnd(1.3, 1.9) * sc, c = ROCK[(rnd(0, 4)) | 0];
    land.rock(r, c, x, h * .35, z, 1, h / r, 1);
    land.rock(r * .6, ROCK[(rnd(0, 4)) | 0], x + rnd(-1, 1), r * .3, z + rnd(-1.2, 1.2));
    if (rnd() < .6) land.rock(r * .55, '#e4cfa8', x, h * .35 + h * .78, z, 1, .3, 1);
  };
  for (let z = -23; z < 38; z += 1.7) {
    cliff(-12.8 + rnd(-.5, .5) + Math.sin(z * .4), z, 1); cliff(12.8 + rnd(-.5, .5) + Math.sin(z * .33), z, 1);
    cliff(-16 + rnd(-1, 1), z, 1.5); cliff(16 + rnd(-1, 1), z, 1.5); cliff(-20, z, 1.8); cliff(20, z, 1.8);
  }
  for (let x = -14; x < 15; x += 1.9) { cliff(x, -23.5 + rnd(-.8, .8), 1); cliff(x + 1, -26, 1.3); cliff(x, -30, 1.6); cliff(x, -35, 1.9); }
  for (let x = -14; x < 15; x += 2.2) cliff(x + rnd(-.5, .5), 37 + rnd(-.5, .5), 1.1);
  const pine = (x, z, s) => {
    land.cyl(.14 * s, .2 * s, .6 * s, '#7a5136', x, .3 * s, z, 6);
    const c = ['#2f7d57', '#3a8f66', '#276b4a'][(rnd(0, 3)) | 0];
    for (let i = 0; i < 3; i++) land.cone((.95 - .22 * i) * s, 1.05 * s, c, x, (.95 + .55 * i) * s, z, 7, rnd(0, 2));
  };
  for (let i = 0; i < 190; i++) { const side = rnd() < .5 ? -1 : 1; pine(side * rnd(11.2, 13), rnd(-20, 36), rnd(.6, 1.05)); }
  for (let i = 0; i < 70; i++) pine(rnd(-12, 12), rnd(-22, -19), rnd(.7, 1.2));
  for (let i = 0; i < 26; i++) { const x = rnd(-11, 11), z = rnd(-18, -13.6); if (Math.abs(x) < 7 && z > -17) continue; pine(x, z, rnd(.6, .95)); }
  /* Weinberge: unser Markenzeichen */
  const vines = (x0, z0, rows, len) => {
    land.box(rows * 1.15 + .5, .1, len + .6, '#b98a5a', x0 + (rows - 1) * .575, .05, z0 + len / 2, 0, .04);
    for (let r = 0; r < rows; r++) {
      const x = x0 + r * 1.15;
      for (let z = 0; z <= len; z += 1.5) land.box(.12, .85, .12, '#8a5a36', x, .45, z0 + z, 0, .02);
      land.box(.04, .04, len, '#8a5a36', x, .8, z0 + len / 2, 0, .01);
      for (let z = .2; z < len; z += .42) {
        land.ball(rnd(.24, .34), rnd() < .5 ? '#5ea83c' : '#79bf45', x + rnd(-.08, .08), rnd(.55, .8), z0 + z, 1, .85, 1);
        if (rnd() < .55) for (let k = 0; k < 4; k++) land.ball(.09, '#7b3fa8', x + .28 + rnd(-.05, .05), .5 - k * .07, z0 + z + rnd(-.1, .1));
      }
    }
  };
  vines(4.9, 12.5, 4, 6); vines(-9.6, 14.5, 4, 5.5); vines(-9.4, 22, 3, 4); vines(5.5, 24, 4, 5);
  const barrel = (x, z) => { land.cyl(.45, .45, .85, '#a8693a', x, .45, z, 12); for (const y of [.2, .7]) land.cyl(.48, .48, .1, '#4d4552', x, y, z, 12); land.cyl(.36, .36, .05, '#c98c55', x, .9, z, 12); };
  const crate = (x, z, s = 1) => { land.box(.7 * s, .7 * s, .7 * s, '#b98450', x, .36 * s, z, rnd(0, 3), .04); land.box(.74 * s, .08 * s, .74 * s, '#7d4a2c', x, .6 * s, z, 0, .02); };
  for (const [x, z] of [[4.2, 20], [-4.4, 19], [7.8, 9.2], [-7.5, 11.5], [8, -5.5]]) barrel(x, z);
  S.add(land.build());
  /* Dorf: Häuser in Erdkreisen, Mühle, Hinterhof. Die ersten stehen im Weg (der König läuft drumherum). */
  const vill = new Kit();
  const dirt = (x, z, r) => vill.cyl(r, r * 1.05, .05, '#dccaa0', x, .045, z, 22);
  for (const [x, z] of [...HOUSES.map(h => h), MILL]) dirt(x, z, 2.2);
  const back = [[-4.9, -15.3, .25, 1], [5.2, -15.6, -.2, 0], [-9.8, -14.7, .55, 2], [10, -14.9, -.5, 1], [-1.2, -18.4, 0, 2], [3.4, -19.2, .2, 0], [-6.6, -19, -.3, 0], [8.4, -18.6, -.4, 2], [-11.6, -18.2, .6, 1]];
  for (const [x, z] of back) dirt(x, z, 2.2);
  S.add(vill.build(false));
  for (const [x, z, ry, v] of HOUSES) S.add(makeHouse(x, z, ry, v));
  for (const [x, z, ry, v] of back) S.add(makeHouse(x, z, ry, v));
  const mill = makeMill(MILL[0], MILL[1], MILL[2]); S.add(mill.G); anim.push(mill.sails);
  const props = new Kit();
  for (const [x, z] of [[-6.9, -3.2], [-7.4, -2.3], [10.7, -4.2], [10.4, -5.1], [-3.6, -14.2], [4.1, -14], [7.7, -13.9]]) { const b = {x, z};
    if (rnd() < .5) { props.cyl(.45, .45, .85, '#a8693a', x, .45, z, 12); for (const y of [.2, .7]) props.cyl(.48, .48, .1, '#4d4552', x, y, z, 12); }
    else { props.box(.7, .7, .7, '#b98450', x, .36, z, rnd(0, 3), .04); props.box(.74, .08, .74, '#7d4a2c', x, .6, z, 0, .02); } void b; }
  S.add(props.build());
  return {houses: [...HOUSES.map(h => ({x: h[0], z: h[1], r: 1.5})), {x: MILL[0], z: MILL[1], r: 1.7}], anim};
}

/* ---------- Gebäude ---------- */
function roof(k, w, h, d, c1, c2, x, y, z) {
  const half = w / 2, len = Math.hypot(half, h), ang = Math.atan2(h, half), rows = 5;
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) {
    const t = (i + .5) / rows;
    k.box(len / rows + .14, .14, d + (i % 2) * .1, i % 2 ? c1 : c2, x + s * half * (1 - t), y + h * t + i * .012, z, 0, .05, 0, -s * ang);
  }
  k.box(.26, .22, d + .2, '#5d3a28', x, y + h + .08, z);
  const sh = new THREE.Shape(); sh.moveTo(-half + .15, 0); sh.lineTo(half - .15, 0); sh.lineTo(0, h - .08);
  for (const s of [-1, 1]) k.add(new THREE.ExtrudeGeometry(sh, {depth: .12, bevelEnabled: false}), '#f0ddb4', x, y, z + s * (d / 2 - .3) - .06);
}
function grapes(k, x, y, z, s = 1) { // unser Wappen
  k.cyl(.62 * s, .62 * s, .12, '#ffcf45', x, y, z, 20, Math.PI / 2);
  let n = 0;
  for (const row of [3, 2, 1]) { for (let i = 0; i < row; i++) k.ball(.13 * s, '#6d2f9e', x + (i - (row - 1) / 2) * .24 * s, y + (.14 - n * .2) * s, z + .1); n++; }
  k.ball(.14 * s, '#4f9a35', x + .1 * s, y + .36 * s, z + .1, 1.3, .5, .5);
}
function banner(k, x, y, z) {
  k.box(.62, 1.25, .08, '#8e2f6b', x, y, z, 0, .03); k.box(.72, .1, .14, '#ffcf45', x, y + .66, z);
  k.cone(.3, .3, '#8e2f6b', x, y - .72, z, 4, Math.PI / 4); k.ball(.12, '#ffcf45', x, y + .1, z + .07);
}
function makeHouse(x, z, ry, v = 0) {
  const k = new Kit(), rc = [['#8a5b3b', '#a3704a'], ['#7a4d33', '#965f3d'], ['#94613f', '#b07a50']][v % 3];
  const sx = [1, 1.18, .9][v % 3], wall = ['#efe0bf', '#e3d6b8', '#f3e8cd'][v % 3];
  k.box(2.4 * sx, .34, 2.1, '#a7a3ad', 0, .17, 0); k.box(2.15 * sx, 1.25, 1.85, wall, 0, .97, 0);
  for (const sxx of [-1, 0, 1]) k.box(.13, 1.25, .08, '#6e442c', sxx * .98 * sx, .97, .93);
  k.box(2.17 * sx, .12, .08, '#6e442c', 0, 1.55, .93); k.box(.5, .85, .1, '#7d4a2c', .5 * sx, .74, .94);
  k.glow(new THREE.BoxGeometry(.4, .4, .06), '#ffd97a', -.5 * sx, 1.05, .96);
  roof(k, 2.85 * sx, 1.1, 2.4, rc[0], rc[1], 0, 1.6, 0);
  k.box(.4, .95, .4, '#4a4350', .75 * sx, 2.45, -.45); k.box(.5, .12, .5, '#5d5766', .75 * sx, 2.95, -.45);
  if (v === 2) { k.box(.9, .5, .7, '#b98450', -1.55 * sx, .3, .5); k.box(.5, .5, .5, '#a8693a', -1.5 * sx, .28, -.4); }
  return place(k.build(), x, 0, z, ry);
}
function makeMill(x, z, ry) {
  const k = new Kit(), G = new THREE.Group();
  k.cyl(1.0, 1.45, .4, '#a7a3ad', 0, .2, 0, 12); k.cyl(.95, 1.3, 2.6, '#eadcba', 0, 1.7, 0, 12);
  for (const y of [.9, 1.8, 2.7]) k.cyl(1.32 - (y - .9) * .13, 1.32 - (y - .9) * .13, .08, '#6e442c', 0, y, 0, 12);
  k.cone(1.35, 1.5, '#8a5b3b', 0, 3.75, 0, 12); k.cyl(.2, .2, .4, '#6e442c', 0, 4.65, 0, 6);
  k.box(.75, 1.0, .1, '#7d4a2c', 0, .75, 1.38); k.glow(new THREE.BoxGeometry(.4, .4, .06), '#ffd97a', 0, 2.2, 1.18);
  const m = k.build(); G.add(m);
  const sk = new Kit(); // Flügel
  sk.cyl(.12, .12, .4, '#4d4552', 0, 0, .1, 6, Math.PI / 2);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2;
    sk.box(.14, 3.3, .1, '#6e442c', Math.sin(a) * 1.65, Math.cos(a) * 1.65, 0, 0, .02, 0, -a);
    sk.box(.7, 1.9, .06, '#f3e9d0', Math.sin(a) * 1.65 + Math.cos(a) * .4, Math.cos(a) * 1.65 - Math.sin(a) * .4, .02, 0, .02, 0, -a); }
  const sails = sk.build(); sails.position.set(0, 3.2, 1.5); G.add(sails);
  return {G: place(G, x, 0, z, ry), sails};
}

/* Thronhalle: l = 1, 3, 5 (Holz, Stein+Türme, Prunk) */
export function makeHall(l) {
  const k = new Kit(), stone = l < 5 ? '#bdb6c2' : '#efeafc', wood = l < 3 ? '#c98b52' : l < 5 ? '#d9c9a3' : '#f4efff',
    r = l < 3 ? ['#2f5f9e', '#3f77b8'] : l < 5 ? ['#2a4a8a', '#3a62a8'] : ['#7b2c78', '#933a8e'], trim = l < 5 ? '#6e442c' : '#ffcf45';
  setSeed(5);
  k.box(6.2, .55, 4.8, stone, 0, .28, 0, 0, .15); k.box(3.4, .3, 1, stone, 0, .15, 2.8);
  k.box(5.1, 1.05, 3.7, l < 5 ? '#a9acb8' : '#e6e2f4', 0, 1.1, 0, 0, .1); k.box(5, 1.0, 3.6, wood, 0, 2.1, 0);
  for (let i = 0; i < 6; i++) k.box(.7, .05, .02, '#8c8f9c', -2 + (i % 3) * 1.6, .75 + (i / 3 | 0) * .55, 1.88);
  for (const sx of [-.2, .2]) k.box(.07, 1.9, .08, '#8a5a36', 2.2 + sx, 1.1, 2.0, 0, .02, -.18); for (let i = 0; i < 5; i++) k.box(.5, .06, .08, '#8a5a36', 2.2, .35 + i * .36, 2.0 + i * -.065, 0, .02);
  k.box(1.7, .12, .95, '#2f5f9e', 0, 2.05, 2.25, 0, .04, .42); for (const sx of [-.8, .8]) k.box(.08, 1.1, .08, '#6e442c', sx, 1.1, 2.55);
  for (const x of [-2.45, -1.3, 1.3, 2.45]) k.box(.26, 2.05, .26, trim, x, 1.55, 1.8);
  k.box(5.3, .25, 3.9, trim, 0, 2.62, 0);
  for (const x of [-2.9, 2.9]) { k.box(.24, 1.7, .24, '#6e442c', x, 1.4, 2.1); k.box(.24, 1.7, .24, '#6e442c', x, 1.4, -2.1); k.box(.5, .16, 4.4, '#a5703f', x, 2.3, 0); }
  k.box(1.25, 1.45, .16, '#7d4a2c', 0, 1.27, 1.86); k.cyl(.62, .62, .15, '#7d4a2c', 0, 1.98, 1.86, 16, Math.PI / 2);
  k.ball(.09, '#ffcf45', .3, 1.25, 1.98);
  for (const x of [-1.85, 1.85]) k.glow(new THREE.BoxGeometry(.55, .7, .1), '#ffd97a', x, 1.6, 1.86);
  roof(k, 5.7, 1.6, 4.2, r[0], r[1], 0, 2.72, 0);
  k.box(3, 1.6, 2.4, wood, 0, 4.0, .5); for (const x of [-1.45, 1.45]) k.box(.2, 1.65, .2, trim, x, 4.0, 1.72);
  roof(k, 3.7, 1.45, 3, r[0], r[1], 0, 4.8, .5);
  grapes(k, 0, 4.35, 1.78, .95);
  if (l >= 3) {
    banner(k, -1.85, 3.0, 2.2); banner(k, 1.85, 3.0, 2.2);
    for (const x of [-3.5, 3.5]) {
      k.cyl(.85, .98, 4, stone, x, 2, -.9, 10); k.cyl(1, 1, .3, trim, x, 4.05, -.9, 10);
      k.cone(1.15, 1.9, r[1], x, 5.15, -.9, 10); k.ball(.16, '#ffcf45', x, 6.2, -.9);
      k.glow(new THREE.BoxGeometry(.28, .5, .1), '#ffd97a', x, 2.8, -.02);
    }
  }
  if (l >= 5) {
    for (const x of [-3.2, 3.2]) { k.cyl(.6, .72, 3, stone, x, 1.5, 1.9, 10); k.cyl(.75, .75, .25, '#ffcf45', x, 3.05, 1.9, 10); k.cone(.85, 1.4, r[1], x, 3.85, 1.9, 10); k.ball(.13, '#ffcf45', x, 4.65, 1.9); }
    k.cyl(.55, .6, 1.6, stone, 0, 6.6, .2, 10); k.cone(.85, 2, '#ffcf45', 0, 8.4, .2, 10);
    k.glow(new THREE.OctahedronGeometry(.34), '#8ff0ff', 0, 9.75, .2);
    for (let i = 0; i < 6; i++) k.box(.3, .3, .3, '#ffcf45', -2.6 + i * 1.04, .7, 2.35);
  }
  for (const x of [-2, 2]) {
    k.box(.36, .9, .36, stone, x, .45, 3.1); k.cyl(.3, .2, .2, '#4d4552', x, .98, 3.1, 8);
    k.glow(new THREE.ConeGeometry(.22, .55, 6), '#ff8c2e', x, 1.35, 3.1); k.glow(new THREE.ConeGeometry(.12, .32, 6), '#ffe24a', x, 1.3, 3.18);
  }
  return place(k.build(), 0, 0, -8.6);
}

/* Armbrustturm, Stufe 1-5. Der Kopf dreht sich. */
export function makeTower(l) {
  const G = new THREE.Group(), b = new Kit(), h = new Kit();
  setSeed(30 + l);
  const t = l < 3 ? 1 : l < 5 ? 2 : 3;
  const st = t === 1 ? '#a98561' : t === 2 ? '#8f8aa0' : '#e9e3fa', top = t < 3 ? '#6c6680' : '#ffcf45';
  const H = [1.7, 1.95, 2.3, 2.55, 2.8][l - 1], w = [1.15, 1.2, 1.35, 1.4, 1.45][l - 1];
  b.box(w + .5, .4, w + .5, t === 1 ? '#8b6a4c' : '#77728a', 0, .2, 0, 0, .12);
  b.box(w, H, w, st, 0, .4 + H / 2, 0, 0, .14);
  for (let i = 0; i < 7; i++) b.box(.45, .22, .09, t === 1 ? '#8b6a4c' : '#77728a', rnd(-.35, .35), .8 + rnd(0, H - .7), w / 2 + .02, 0, .03);
  const y = .4 + H;
  b.box(w + .45, .35, w + .45, top, 0, y + .1, 0, 0, .1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(.36, .42, .36, st, sx * (w / 2 + .05), y + .45, sz * (w / 2 + .05));
  if (l === 2 || l === 4) { b.box(w + .3, .14, w + .3, '#ffcf45', 0, .62, 0, 0, .05); b.ball(.14, '#ffcf45', 0, y - .5, w / 2 + .1); }
  if (l >= 3) { b.box(.6, .9, .07, '#8e2f6b', 0, y - .65, w / 2 + .08, 0, .02); b.ball(.12, '#ffcf45', 0, y - .55, w / 2 + .13); }
  if (l >= 5) {
    for (const sx of [-1, 1]) { b.cyl(.24, .3, 2, st, sx * (w / 2 + .25), 1, w / 2, 8); b.cone(.4, .8, '#7b2c78', sx * (w / 2 + .25), 2.4, w / 2, 8); }
    b.glow(new THREE.OctahedronGeometry(.2), '#8ff0ff', 0, 1.3, w / 2 + .16);
  }
  const sc = 1 + .07 * (l - 1), wood = t < 3 ? '#8a5a36' : '#ffcf45';
  h.cyl(.22, .3, .35, '#5d4a40', 0, .15, 0, 8);
  h.box(.24, .22, 1.5, wood, 0, .45, .1);
  for (const s of [-1, 1]) {
    h.box(.72, .13, .17, wood, s * .34, .48, .62, s * .42, .05);
    h.box(.34, .12, .15, t === 1 ? '#b0773f' : '#d9dde8', s * .78, .48, .4, s * .8, .05);
    h.box(1.0, .025, .025, '#f7f3e8', s * .44, .5, .16, -s * .52, .01);
  }
  h.box(.07, .07, 1.1, '#c9cfdc', 0, .6, .35); h.box(.14, .14, .3, '#e9eefb', 0, .6, .98);
  h.ball(.26, '#ffcfa3', 0, .82, -.5); h.ball(.3, t < 3 ? '#8e2f6b' : '#ffcf45', 0, .94, -.52, 1, .75, 1); h.box(.45, .45, .3, '#5b3a72', 0, .48, -.55);
  const head = h.build(); head.position.y = y + .25; head.scale.setScalar(sc);
  G.add(b.build(), head);
  return {G, head, topY: y + .25 + .6 * sc, radius: w / 2 + .3};
}

/* Fasskatapult (das mit den Trauben): l = 1..5 */
export function makeCatapult(l) {
  const k = new Kit(), t = l < 3 ? 1 : l < 5 ? 2 : 3, iron = t < 3 ? '#4d4552' : '#ffcf45';
  const arm = new Kit();
  k.cyl(1.25, 1.45, .6, t === 1 ? '#a98561' : t === 2 ? '#8f8aa0' : '#e9e3fa', 0, .3, 0, 12);
  for (const s of [-1, 1]) {
    k.box(.24, .3, 2.1, '#8a5a36', s * .62, .8, 0);
    for (const e of [-1, 1]) k.cyl(.36, .36, .2, iron, s * .86, .78, e * .75, 10, 0, 0, Math.PI / 2);
    k.box(.2, 1.1, .2, '#8a5a36', s * .55, 1.35, -.15);
  }
  k.box(1.4, .2, .2, '#8a5a36', 0, 1.85, -.15);
  if (t >= 2) grapes(k, 0, 1.0, 1.32, .6);
  const s = 0.8 + .1 * l;
  arm.box(.24, .2, 2.4, '#a8693a', 0, 0, .4, 0, .05, -.55);
  arm.cyl(.5 * s, .5 * s, .95 * s, '#a8693a', 0, .7, 1.35, 12, Math.PI / 2, 0, 0);
  for (const d of [-.3, .3]) arm.cyl(.54 * s, .54 * s, .1, iron, 0, .7, 1.35 + d * s, 12, Math.PI / 2);
  if (l >= 5) { arm.glow(new THREE.ConeGeometry(.3, .8, 6), '#ff8c2e', 0, 1.55, 1.35); arm.glow(new THREE.ConeGeometry(.16, .5, 6), '#ffe24a', 0, 1.45, 1.5); }
  const head = arm.build(); head.position.y = 1.85;
  const G = new THREE.Group(); G.add(k.build(), head);
  return {G, head, topY: 3, radius: 1.5};
}

/* Blitzturm (Donnerturm): l = 1..5. Stufe 1 Holz mit Kupferspule, 3 Stein mit Stäben, 5 Gold und Weiß mit kreisenden Kugeln */
export function makeZapTower(l) {
  const G = new THREE.Group(), b = new Kit(), h = new Kit();
  const t = l < 3 ? 1 : l < 5 ? 2 : 3, cu = t < 3 ? '#c97a3a' : '#ffcf45', cyan = l >= 5 ? '#ffffff' : '#8ff0ff';
  const st = t === 1 ? '#9a7550' : t === 2 ? '#7f7a96' : '#e9e3fa', dk = t === 1 ? '#6e4f33' : t === 2 ? '#5f5a73' : '#b9b2d6';
  const H = [1.5, 1.8, 2.1, 2.4, 2.7][l - 1], w = [.8, .85, .95, 1.0, 1.05][l - 1];
  b.box(w + .5, .35, w + .5, dk, 0, .18, 0, 0, .1);
  b.box(w, H, w, st, 0, .35 + H / 2, 0, 0, .1);
  const rings = 1 + (l >> 1);                                              // Kupferringe um den Schaft
  for (let i = 0; i < rings; i++) b.box(w + .14, .09, w + .14, cu, 0, .7 + i * (H - .5) / rings, 0, 0, .03);
  const y = .35 + H;
  b.box(w + .35, .22, w + .35, dk, 0, y + .05, 0, 0, .06);
  if (l >= 2) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {      // Blitzableiter an den Ecken
    const rh = .5 + l * .12; b.cyl(.035, .05, rh, '#4d4552', sx * (w / 2 + .1), y + .15 + rh / 2, sz * (w / 2 + .1), 6); b.glow(new THREE.OctahedronGeometry(.07 + .01 * l), cyan, sx * (w / 2 + .1), y + .2 + rh, sz * (w / 2 + .1));
  }
  if (l >= 4) b.box(.5, .8, .06, '#5b3a72', 0, y - .7, w / 2 + .06, 0, .02);
  // drehender Kopf: Kristall und Ringe
  const sc = 1 + .1 * (l - 1);
  h.cyl(.16, .2, .3, '#4d4552', 0, .15, 0, 8);
  h.glow(new THREE.OctahedronGeometry(.28 * sc), cyan, 0, .62 * sc, 0);
  h.add(new THREE.TorusGeometry(.42 * sc, .045, 6, 18), cu, 0, .62 * sc, 0, Math.PI / 2, 0, 0, 's');
  if (l >= 3) h.add(new THREE.TorusGeometry(.5 * sc, .04, 6, 18), cu, 0, .62 * sc, 0, 0, 0, 0, 's');
  if (l >= 4) h.add(new THREE.TorusGeometry(.58 * sc, .035, 6, 18), cu, 0, .62 * sc, 0, Math.PI / 4, Math.PI / 4, 0, 's');
  if (l >= 5) for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; h.glow(new THREE.SphereGeometry(.1, 8, 6), '#8ff0ff', Math.sin(a) * .7, .62 * sc + Math.cos(a * 2) * .15, Math.cos(a) * .7); }
  const head = h.build(); head.position.y = y + .2;
  G.add(b.build(), head);
  return {G, head, topY: y + .2 + .62 * sc, radius: w / 2 + .3};
}

/* Fallen: 'spike' Stacheln, 'tar' Mostpfütze (bremst), 'bomb' Sprengfass */
export function makeTrap(kind) {
  const k = new Kit();
  if (kind === 'spike') {
    k.box(1.3, .12, 1.3, '#4d4552', 0, .06, 0, 0, .04);
    for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * .38, z = ((i / 3 | 0) - 1) * .38; k.cone(.1, .5, '#dfe5f2', x, .35, z, 5); }
    k.box(1.4, .08, .12, '#8a5a36', 0, .12, .66); k.box(1.4, .08, .12, '#8a5a36', 0, .12, -.66);
  } else if (kind === 'tar') {
    k.cyl(1.25, 1.3, .08, '#4a1f55', 0, .06, 0, 16); k.cyl(1.0, 1.05, .05, '#7a2f78', 0, .1, 0, 16);
    for (const [x, z, r] of [[-.4, .2, .16], [.35, -.3, .2], [.1, .5, .12], [-.2, -.45, .1]]) k.ball(r, '#b25ab0', x, .12, z, 1, .5, 1);
    k.ball(.12, '#e8b3e6', .1, .2, -.1, 1, .6, 1);
  } else {
    k.cyl(.45, .42, .8, '#8a5a36', 0, .4, 0, 12); k.cyl(.47, .47, .08, '#4d4552', 0, .22, 0, 12); k.cyl(.47, .47, .08, '#4d4552', 0, .6, 0, 12);
    k.box(.5, .12, .08, '#c8383a', 0, .45, .44); k.ball(.12, '#2b1c33', 0, .45, .46);
    k.cyl(.04, .04, .3, '#5b3a72', 0, .95, 0, 6); k.glow(new THREE.SphereGeometry(.1, 8, 6), '#ff9a2e', 0, 1.14, 0);
  }
  return k.build();
}

export const CELL = 1.5;
/* eine Mauer-Zelle (1.5 breit). Stufe 1 Pfahlzaun, 3 Steinmauer mit Zinnen, 5 Prunkmauer. post = Wachturm-Pfeiler (an Ecken, Enden, alle 4 Stück) */
export function makeWallPiece(l, post = false) {
  const k = new Kit(); setSeed(11 + l + (post ? 50 : 0));
  if (l < 3) {
    const cols = ['#4b3226', '#5a3d2d', '#3f2a20'];
    for (let i = 0; i < 9; i++) {
      const x = -.66 + i * .165, h = rnd(1.2, 1.6), c = cols[i % 3];
      k.cyl(.065, .085, h, c, x, h / 2, rnd(-.06, .06), 6, rnd(-.12, .12)); k.cone(.08, .3, c, x, h + .1, 0, 6);
    }
    k.box(1.6, .09, .1, '#35231a', 0, .42, .09, 0, .02); k.box(1.6, .09, .1, '#35231a', 0, .92, .09, 0, .02);
    if (post) { k.cyl(.17, .21, 1.95, '#3a271d', 0, .98, 0, 8); k.cone(.22, .45, '#3a271d', 0, 2.1, 0, 8); k.box(.5, .1, .5, '#6e442c', 0, 1.5, 0, .6, .02); }
  } else {
    const rich = l >= 5, H = 1.3, c = rich ? '#ebe6fb' : '#aeb0bc', c2 = rich ? '#fbf8ff' : '#c9cad4', dk = rich ? '#c9c2e4' : '#8f91a0';
    if (!post) {
      k.box(1.56, .3, .9, dk, 0, .15, 0, 0, .05); k.box(1.56, H - .3, .8, c, 0, .3 + (H - .3) / 2, 0, 0, .05); k.box(1.62, .14, .94, c2, 0, H + .05, 0, 0, .03);
      for (const d of [-.5, 0, .5]) k.box(.38, .36, .55, c2, d, H + .3, 0, 0, .04);
      for (const d of [-.4, .4]) k.box(.08, .28, .04, '#3d3a4a', d, H * .55, .41, 0, .01);
      if (rich) { k.box(1.6, .14, .86, '#ffcf45', 0, H - .2, 0, 0, .03); }
    } else {
      const T = 2.15;
      k.box(1.6, .3, 1.6, dk, 0, .15, 0, 0, .05); k.box(1.46, T - .3, 1.46, c, 0, .3 + (T - .3) / 2, 0, 0, .05);
      k.box(1.78, .2, 1.78, c2, 0, T + .02, 0, 0, .04); k.box(1.4, .08, 1.4, '#8a5a36', 0, T + .14, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(.42, .4, .42, c2, sx * .68, T + .4, sz * .68, 0, .04);
      for (const d of [-.34, .34]) { k.box(.4, .4, .3, c2, d, T + .4, .76, 0, .04); k.box(.4, .4, .3, c2, d, T + .4, -.76, 0, .04); k.box(.3, .4, .4, c2, .76, T + .4, d, 0, .04); k.box(.3, .4, .4, c2, -.76, T + .4, d, 0, .04); }
      k.box(.12, .42, .06, '#3d3a4a', 0, T * .6, .75, 0, .01);
      k.glow(new THREE.BoxGeometry(.22, .3, .05), '#ffd97a', 0, T * .78, .74);
      if (rich) { k.box(1.82, .16, 1.82, '#ffcf45', 0, T - .35, 0, 0, .03); k.cyl(.04, .04, 1, '#5d4a40', 0, T + 1.0, 0, 5); k.box(.5, .32, .04, '#8e2f6b', .27, T + 1.2, 0, 0, .01); k.glow(new THREE.OctahedronGeometry(.14), '#8ff0ff', 0, T * .45, .78); }
    }
  }
  return k.build();
}

/* Tor: zwei Pfeiler, Sturz und zwei Torflügel (die sich öffnen, wenn der König nah ist) */
export function makeGatePiece(l) {
  const G = new THREE.Group(), k = new Kit(); setSeed(41 + l);
  const stone = l >= 3, rich = l >= 5, H = stone ? 2.0 : 1.9;
  const post = !stone ? '#3a271d' : rich ? '#ebe6fb' : '#aeb0bc', cap = !stone ? '#5a3d2d' : rich ? '#fbf8ff' : '#c9cad4', wood = !stone ? '#6e442c' : rich ? '#ffcf45' : '#4a4350';
  for (const s of [-1, 1]) {
    if (!stone) { k.cyl(.2, .24, H, post, s * .66, H / 2, 0, 8); k.cone(.24, .5, post, s * .66, H + .22, 0, 8); }
    else {
      k.box(.5, H, 1.0, post, s * .66, H / 2, 0, 0, .05); k.box(.64, .2, 1.14, cap, s * .66, H + .08, 0, 0, .04);
      for (const d of [-.3, .3]) k.box(.3, .34, .34, cap, s * .66, H + .35, d, 0, .04);
    }
  }
  k.box(1.5, .3, .6, stone ? cap : '#5a3d2d', 0, H - .12, 0, 0, .04);
  if (stone) { k.box(1.0, .25, .7, '#8e2f6b', 0, H - .42, .0, 0, .03); k.glow(new THREE.SphereGeometry(.11, 8, 6), '#ffd97a', 0, H - .18, .34); }
  if (rich) { k.glow(new THREE.OctahedronGeometry(.17), '#8ff0ff', 0, H + .42, 0); }
  k.box(.12, .12, 1.1, '#4d4552', 0, .06, 0, 0, .02);
  G.add(k.build());
  for (const s of [-1, 1]) { // Torflügel, Drehpunkt am Pfeiler
    const d = new Kit(), lh = H - .45;
    if (!stone) { for (let i = 0; i < 4; i++) d.box(.15, lh, .1, '#8a5a36', -s * (.1 + i * .15), lh / 2 + .05, 0, 0, .02); d.box(.62, .1, .13, '#4d4552', -s * .3, lh * .3, .05); d.box(.62, .1, .13, '#4d4552', -s * .3, lh * .75, .05); }
    else { for (let i = 0; i < 5; i++) d.box(.05, lh, .05, '#3d3a4a', -s * (.08 + i * .12), lh / 2 + .05, 0, 0, .01); d.box(.62, .06, .07, '#3d3a4a', -s * .3, lh * .3, 0); d.box(.62, .06, .07, '#3d3a4a', -s * .3, lh * .75, 0); d.box(.62, .06, .07, '#3d3a4a', -s * .3, lh * .98, 0); }
    const leaf = d.build(); leaf.name = 'leaf'; const piv = new THREE.Group(); piv.name = 'piv'; piv.position.set(s * .44, 0, 0); piv.add(leaf); G.add(piv);
  }
  return G;
}

/* Graben: Wasser- oder Mostgraben, eine Zelle. Optik wie die Mauerstufe (1 Schlamm, 3 klares Wasser, 5 leuchtend) */
export function makeMoatPiece(l) {
  const k = new Kit(); setSeed(71 + l);
  const bank = l < 3 ? '#7a573a' : l < 5 ? '#8f8aa0' : '#d9d2f0', water = l < 3 ? '#5b8fb4' : l < 5 ? '#3fa0dc' : '#37d6e6';
  k.box(CELL + .02, .05, CELL + .02, bank, 0, .025, 0, 0, .02); k.box(CELL + .02, .07, CELL + .02, water, 0, .045, 0, 0, .02);
  for (let i = 0; i < 4; i++) k.box(rnd(.2, .42), .02, .05, '#eaf7ff', rnd(-.45, .45), .09, rnd(-.45, .45), rnd(0, 3), .01);
  if (l < 3) for (let i = 0; i < 3; i++) k.rock(.1, '#6a5a4a', rnd(-.6, .6), .06, rnd(-.6, .6));
  if (l >= 5) for (let i = 0; i < 2; i++) k.glow(new THREE.OctahedronGeometry(.07), '#ffffff', rnd(-.4, .4), .14, rnd(-.4, .4));
  return k.build(false);
}

/* ---------- Figuren ---------- */
export function makeKing(o = {}) {
  const G = new THREE.Group(), k = new Kit();
  const horse = '#f6efe2', mane = '#c9a46a';
  k.box(.75, .7, 1.45, horse, 0, .9, 0, 0, .28);
  for (const x of [-.26, .26]) for (const z of [-.5, .5]) { k.box(.22, .62, .24, horse, x, .33, z); k.box(.24, .14, .27, '#5b4636', x, .07, z); }
  k.box(.38, .75, .42, horse, 0, 1.42, .68, 0, .16, .45); k.box(.42, .42, .7, horse, 0, 1.78, 1.0, 0, .18, .18);
  k.box(.3, .26, .2, '#e7cfb8', 0, 1.7, 1.36);
  for (const s of [-1, 1]) { k.cone(.09, .24, horse, s * .14, 2.08, .82, 6); k.ball(.055, '#2b1c33', s * .2, 1.87, 1.12); }
  k.box(.14, .72, .2, mane, 0, 1.66, .5, 0, .07, .45); k.box(.18, .7, .22, mane, 0, .85, -.82, 0, .08, .5);
  k.box(.86, .12, .8, '#8e2f6b', 0, 1.28, -.05); k.box(.9, .06, .86, '#ffcf45', 0, 1.22, -.05);
  k.box(.66, .68, .48, '#6b4bd0', 0, 1.68, -.08, 0, .16); k.box(.7, .16, .52, '#ffcf45', 0, 1.42, -.08);
  for (const s of [-1, 1]) {
    k.ball(.19, '#ffcf45', s * .4, 1.95, -.08); k.box(.18, .5, .2, '#6b4bd0', s * .45, 1.66, .04, 0, .08, -.35); k.ball(.11, '#ffcfa3', s * .45, 1.45, .18);
    k.box(.2, .45, .24, '#3b3357', s * .42, 1.12, .05);
  }
  if (!o.noCape) k.box(.82, 1.0, .14, '#a8234f', 0, 1.52, -.46, 0, .06, .38);
  k.ball(.4, '#ffcfa3', 0, 2.35, -.02);
  k.ball(.3, '#8a4b25', 0, 2.18, .17, 1.1, .85, .75); k.ball(.09, '#f2a57c', 0, 2.32, .39);
  for (const s of [-1, 1]) { k.ball(.06, '#2b1c33', s * .14, 2.42, .35); k.box(.16, .05, .06, '#6b3818', s * .15, 2.53, .35, 0, .02, 0, -s * .2); }
  k.cyl(.33, .3, .24, '#ffcf45', 0, 2.72, -.04, 10);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; k.cone(.09, .26, '#ffcf45', Math.sin(a) * .27, 2.94, -.04 + Math.cos(a) * .27, 4); k.ball(.05, i % 2 ? '#8ff0ff' : '#ff5a6e', Math.sin(a) * .33, 2.72, -.04 + Math.cos(a) * .33); }
  if (!o.noSword) { k.box(.09, 1.1, .05, '#e8f0ff', .62, 2.02, .3, 0, .02, .25); k.box(.36, .08, .1, '#ffcf45', .62, 1.52, .17); }
  G.add(k.build());
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.18, 40), new THREE.MeshBasicMaterial({color: '#ffe45c', transparent: true, opacity: .8}));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .08; G.add(ring);
  return G;
}

const enemyCache = {};
/* Gegner: imp (normal), runner (schnell, klein), brute (dick), boss */
export function makeEnemy(type) {
  if (!enemyCache[type]) {
    const P = {
      imp: ['#d8383a', '#ee4a45', '#b82c33'], runner: ['#e8892b', '#ffb13d', '#c46a1c'],
      brute: ['#7a2a8a', '#9a3fb0', '#5a1f68'], boss: ['#22222e', '#3c3c52', '#161620'],
      skel: ['#d9d4c4', '#efe9d8', '#b8b3a2'], golem: ['#7a7a8c', '#9a9aae', '#5e5e70'],
      wolf: ['#6b6b78', '#8a8a99', '#4e4e5a'], bandit: ['#4d6a3a', '#e2b088', '#2f4326'],
      troll: ['#4f7d3a', '#6aa04c', '#3a5c2b'], geist: ['#cfe8ff', '#eaf7ff', '#9cc4e8'],
    }[type];
    const eye = {skel: '#9fffe0', golem: '#ff8c2e', geist: '#4ab8ff', wolf: '#ffd24a', troll: '#ffb84a', bandit: '#2b1c33'}[type] || '#ffe45c';
    const k = new Kit();
    k.cyl(.24, .36, .6, P[0], 0, .48, 0, 10); k.ball(.3, P[1], 0, .94, 0); k.ball(.2, '#5a1f2b', 0, .9, .17, 1, .85, .7);
    for (const s of [-1, 1]) { k.ball(.06, eye, s * .09, .94, .31); if (type !== 'bandit' && type !== 'geist') k.cone(.08, .3, type === 'wolf' ? P[1] : '#ffeac0', s * .22, 1.22, 0, 5); k.box(.14, .2, .18, '#4d2230', s * .14, .1, 0); k.ball(.1, P[2], s * .34, .56, .08); }
    if (type !== 'wolf' && type !== 'geist') { k.box(.07, .7, .07, '#7a5136', .42, .66, .14, 0, .02, .3); k.cone(.11, .24, '#d9dde8', .42, 1.02, .25, 4); }
    if (type === 'wolf') { k.ball(.15, '#c9c9d4', 0, .86, .4, 1, .8, 1.3); k.ball(.05, '#222', 0, .9, .55); k.cone(.1, .55, P[0], 0, .5, -.42, 5); }
    if (type === 'bandit') { k.cyl(.31, .31, .11, '#c0392b', 0, 1.1, 0, 10); k.ball(.1, '#c0392b', .3, 1.04, 0); }
    if (type === 'geist') { k.cone(.2, .5, P[2], 0, .1, -.05, 8); k.ball(.28, P[0], 0, 1.3, 0, 1, .5, 1); }
    if (type === 'brute' || type === 'troll') { k.ball(.22, P[1], 0, .56, .2, 1.6, 1, 1); k.box(.2, .9, .2, '#6e442c', .5, .7, .2, 0, .06, .3); k.ball(.24, '#4d4552', .55, 1.18, .27); }
    if (type === 'golem') { k.ball(.3, P[1], 0, .62, .1, 1.5, 1, 1); for (const s of [-1, 1]) k.ball(.2, P[2], s * .42, .5, .08); k.ball(.18, '#ff8c2e', 0, .6, .3); }
    if (type === 'boss') { k.cyl(.26, .3, .18, '#ffcf45', 0, 1.3, 0, 8); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; k.cone(.06, .2, '#ffcf45', Math.sin(a) * .22, 1.5, Math.cos(a) * .22, 4); } }
    enemyCache[type] = k.build();
  }
  const g = enemyCache[type].clone();
  return g;
}

/* Händler: Marktstand mit Figur (Vorderseite zeigt nach +z) */
export function makeStall() {
  const k = new Kit(), wood = '#8a5a32', dark = '#5e3d22';
  k.box(2.5, .8, .9, wood, 0, .4, .25); k.box(2.7, .1, 1.1, '#b07a45', 0, .85, .25);                  // Tresen
  k.box(2.5, 2.0, .12, dark, 0, 1.0, -.62);                                                           // Rückwand
  for (const x of [-1.25, 1.25]) { k.cyl(.07, .08, 2.4, dark, x, 1.2, -.58, 8); k.cyl(.07, .08, 2.2, dark, x, 1.1, .85, 8); }
  for (let i = 0; i < 6; i++) k.box(.44, .08, 1.75, i % 2 ? '#fff3d6' : '#c8383a', -1.1 + i * .44, 2.28, .15, 0, .02, .2);   // gestreifte Plane
  k.box(2.66, .16, .1, '#c8383a', 0, 2.2, 1.0);
  for (const x of [-.8, -.3, .35, .85]) k.ball(.13, ['#7ad05a', '#ff7a2e', '#b06ae0', '#ffcf45'][(x * 10 | 0) & 3 || 0], x, 1.02, .4);   // Ware
  for (const x of [-.55, .6]) { k.cyl(.07, .09, .3, '#3c9a52', x, 1.05, .15, 8); k.cyl(.03, .05, .1, '#e8dcc0', x, 1.25, .15, 6); }
  k.box(.5, .3, .4, '#a8794a', -.95, 1.05, .55); k.box(.45, .26, .36, '#b88a5a', -.9, 1.3, .52, .4);
  k.cyl(.38, .34, .8, '#7a4b25', 1.75, .4, .6, 12); k.cyl(.39, .39, .06, '#444', 1.75, .25, .6, 12); k.cyl(.39, .39, .06, '#444', 1.75, .58, .6, 12);   // Fass
  k.box(.9, .45, .1, '#f3dfa8', 0, .55, 1.0); k.cyl(.17, .17, .05, '#ffcf45', 0, .55, 1.07, 14, Math.PI / 2);   // Schild mit Münze
  // Händler
  k.cyl(.3, .42, .95, '#2d6a4f', 0, 1.2, -.2, 10); k.box(.7, .12, .4, '#b8892e', 0, 1.2, -.2);
  k.ball(.3, '#f2c9a0', 0, 1.9, -.2); k.ball(.07, '#2b1c33', -.1, 1.95, .06); k.ball(.07, '#2b1c33', .1, 1.95, .06);
  k.ball(.1, '#e9a07a', 0, 1.85, .09); k.ball(.09, '#6b3818', -.1, 1.76, .08, 1.5, .6, .7); k.ball(.09, '#6b3818', .1, 1.76, .08, 1.5, .6, .7);
  k.cyl(.5, .5, .06, '#7a2a8a', 0, 2.12, -.2, 14); k.cyl(.27, .32, .34, '#8e3aa0', 0, 2.3, -.2, 12); k.box(.04, .35, .04, '#ff5a6e', .25, 2.45, -.2, 0, .02, 0, -.5);
  for (const sx of [-1, 1]) { k.box(.16, .5, .18, '#2d6a4f', sx * .42, 1.25, .1, 0, .06, -.6 * sx * .3); k.ball(.1, '#f2c9a0', sx * .45, 1.0, .35); }
  const G = k.build();
  return G;
}

let coinProto;
export function makeCoin() {
  if (!coinProto) { const k = new Kit(); k.cyl(.22, .22, .09, '#ffcf45', 0, 0, 0, 12, Math.PI / 2); k.cyl(.12, .12, .11, '#e8a317', 0, 0, 0, 10, Math.PI / 2); coinProto = k.build(false); }
  return coinProto.clone();
}
const gemCache = {};
export function makeGem(color) {
  if (!gemCache[color]) { const k = new Kit(); k.glow(new THREE.OctahedronGeometry(.3), color, 0, 0, 0, 0, 0, 0); k.glow(new THREE.OctahedronGeometry(.14), '#ffffff', -.05, .05, .1); gemCache[color] = k.build(false); }
  return gemCache[color].clone();
}

/* Bauplatz-Markierung */
export function makePad(label) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#ffffff38'; g.strokeStyle = '#fff'; g.lineWidth = 14; g.setLineDash([40, 26]); g.beginPath(); g.roundRect(14, 14, 228, 228, 30); g.fill(); g.stroke();
  g.setLineDash([]); g.font = '800 130px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 18; g.strokeStyle = '#2b1c33'; g.strokeText(label, 128, 132); g.fillStyle = '#ffe27a'; g.fillText(label, 128, 132);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false}));
  m.rotation.x = -Math.PI / 2; m.position.y = .12;
  return m;
}
