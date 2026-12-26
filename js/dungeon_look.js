// Königsnacht – Dungeon-Räume (zufällig erzeugt, 4 Optiken je nach Tiefe)
import * as THREE from 'three';
import {Kit, rnd, setSeed, MAT} from './look.js';

export const DX = 400; // Dungeons liegen weit weg von der Basis, in derselben Szene

export const THEMES = [
  {name: 'Verlies', a: '#6b6478', b: '#5d566b', wall: ['#4a4458', '#5a546a', '#3e394c'], accent: '#ff9a40', sky: '#14101f', light: 0xffa060},
  {name: 'Eiskeller', a: '#9ac4e0', b: '#86b2d2', wall: ['#6f9cc0', '#82aed0', '#5c88ab'], accent: '#8ff0ff', sky: '#0d1a2e', light: 0x9fd8ff},
  {name: 'Glutkammer', a: '#6a4040', b: '#553335', wall: ['#3a2226', '#4d2d30', '#2d1a1e'], accent: '#ff5a2e', sky: '#1f0c0c', light: 0xff6a3a},
  {name: 'Kristallgrotte', a: '#5a4e92', b: '#4a4078', wall: ['#352c5e', '#4a3f7a', '#2a2250'], accent: '#e08aff', sky: '#150d2a', light: 0xc890ff},
];
export const themeFor = depth => THEMES[Math.floor((depth - 1) / 4) % THEMES.length];

function makeChest(accent) {
  const G = new THREE.Group(), body = new Kit(), lid = new Kit();
  body.box(1.2, .6, .8, '#8a5a36', 0, .3, 0, 0, .06); body.box(1.24, .12, .84, '#ffcf45', 0, .52, 0, 0, .03);
  for (const s of [-1, 1]) body.box(.14, .62, .86, '#ffcf45', s * .42, .3, 0, 0, .03);
  body.glow(new THREE.BoxGeometry(.2, .22, .06), accent, 0, .45, .43);
  lid.box(1.2, .3, .8, '#a8693a', 0, .15, -.4, 0, .1); lid.box(1.24, .1, .84, '#ffcf45', 0, .22, -.4, 0, .03);
  const lidG = lid.build(); lidG.position.set(0, .6, .4);
  G.add(body.build(), lidG);
  return {G, lid: lidG};
}

export function buildFloor(depth) {
  setSeed(1 + ((Math.random() * 2147483000) | 0));
  const th = themeFor(depth), boss = depth % 5 === 0;
  const w = boss ? 24 : 18 + Math.floor(rnd(0, 7)), d = boss ? 30 : 26 + Math.floor(rnd(0, 9));
  const group = new THREE.Group(), k = new Kit();
  // Boden: Schachbrett
  {
    const g = new THREE.PlaneGeometry(w, d, w, d).toNonIndexed(); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3), A = new THREE.Color(th.a), B = new THREE.Color(th.b), c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const t = (Math.floor(cx + w / 2) + Math.floor(cz + d / 2)) & 1; c.copy(t ? A : B).multiplyScalar(.93 + ((Math.sin(cx * 12.9 + cz * 78.2) * 43758.5) % 1 + 1) % 1 * .12);
      for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (i + j) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, MAT); m.receiveShadow = true; group.add(m);
  }
  // Mauern aus Steinblöcken
  const wc = th.wall;
  for (const sz of [-1, 1]) for (let x = -w / 2 - .8; x <= w / 2 + .8; x += 1.6) {
    const h = rnd(2.2, 3.4); k.box(1.7, h, 1.3, wc[(rnd(0, 3)) | 0], x, h / 2, sz * (d / 2 + .65), 0, .1);
    if (rnd() < .5) k.box(.9, .5, 1.4, wc[(rnd(0, 3)) | 0], x + rnd(-.3, .3), h + .2, sz * (d / 2 + .65), 0, .06);
  }
  for (const sx of [-1, 1]) for (let z = -d / 2; z <= d / 2; z += 1.6) {
    const h = rnd(2.2, 3.4); k.box(1.3, h, 1.7, wc[(rnd(0, 3)) | 0], sx * (w / 2 + .65), h / 2, z, 0, .1);
    if (rnd() < .5) k.box(1.4, .5, .9, wc[(rnd(0, 3)) | 0], sx * (w / 2 + .65), h + .2, z + rnd(-.3, .3), 0, .06);
  }
  // Fackeln an den Seitenwänden
  const lights = [];
  for (const sx of [-1, 1]) for (let z = -d / 2 + 4; z < d / 2 - 2; z += 7) {
    k.cyl(.1, .14, .9, '#4d3a2e', sx * (w / 2 - .15), 2.1, z, 6); k.glow(new THREE.ConeGeometry(.2, .55, 6), th.accent, sx * (w / 2 - .15), 2.75, z);
    k.glow(new THREE.ConeGeometry(.1, .3, 6), '#ffffff', sx * (w / 2 - .15), 2.7, z);
  }
  lights.push([0, 3.2, -d / 4], [0, 3.2, d / 4], [0, 3.2, -d / 2 + 3]);

  // Hindernisse
  const blockers = [], spawn = {x: 0, z: d / 2 - 2.5}, stairs = {x: 0, z: -d / 2 + 1.8}, barrierZ = -d / 2 + 3.7;
  const free = (x, z, r) => Math.abs(x) < w / 2 - 1.4 && z > -d / 2 + 4.6 && z < d / 2 - 4 && blockers.every(b => Math.hypot(b.x - x, b.z - z) > b.r + r + 1.6);
  const nObs = (boss ? 4 : 5) + Math.floor(rnd(0, 5));
  for (let i = 0, tries = 0; i < nObs && tries < 80; tries++) {
    const x = rnd(-w / 2 + 2, w / 2 - 2), z = rnd(-d / 2 + 5, d / 2 - 5), kind = (rnd(0, 3)) | 0, r = [.75, .95, 1.05][kind];
    if (!free(x, z, r)) continue; i++;
    blockers.push({x: x + DX, z, r});
    if (kind === 0) { // Säule
      k.box(1.5, .4, 1.5, wc[1], x, .2, z); k.cyl(.55, .62, 3.2, wc[2], x, 2, z, 10); k.box(1.4, .35, 1.4, wc[1], x, 3.75, z);
      k.glow(new THREE.OctahedronGeometry(.14), th.accent, x, 2.2, z + .62);
    } else if (kind === 1) { // Kisten
      k.box(1.5, 1.4, 1.5, '#8a5a36', x, .7, z, rnd(0, 1), .08); k.box(1.55, .16, 1.55, '#6e442c', x, 1.1, z, 0, .04); k.box(.9, .8, .9, '#a8693a', x + .3, 1.8, z - .2, rnd(0, 1), .06);
    } else k.rock(1.1, wc[0], x, .8, z, 1.1, .9, 1.1); // Fels
  }
  // Treppe nach unten
  for (let i = 0; i < 4; i++) k.box(4.4 - i * .4, .28, 1, i % 2 ? wc[1] : wc[2], 0, .14 + i * .28, stairs.z + .9 - i * .5, 0, .05);
  for (const s of [-1, 1]) { k.box(.7, 3.4, .7, wc[2], s * 2.5, 1.7, stairs.z + .4); k.glow(new THREE.OctahedronGeometry(.22), th.accent, s * 2.5, 3.8, stairs.z + .4); }
  k.box(5.7, .6, .8, wc[2], 0, 3.6, stairs.z + .4); k.glow(new THREE.BoxGeometry(2.2, .2, .1), th.accent, 0, 3.4, stairs.z + .8);
  group.add(k.build());
  const barrier = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.6, 2.8), new THREE.MeshBasicMaterial({color: th.accent, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false}));
  barrier.position.set(0, 1.4, barrierZ - .4); group.add(barrier);

  // Truhen
  const chests = []; const nCh = boss ? 1 : 1 + ((rnd(0, 2.2)) | 0);
  for (let i = 0, tries = 0; i < nCh && tries < 80; tries++) {
    const x = rnd(-w / 2 + 2, w / 2 - 2), z = rnd(-d / 2 + 5, d / 2 - 6); if (!free(x, z, .9)) continue;
    const c = makeChest(th.accent); c.G.position.set(x, 0, z); c.G.rotation.y = rnd(-.4, .4); group.add(c.G);
    chests.push({x: x + DX, z, lid: c.lid, open: false, t: 0, boss: false}); blockers.push({x: x + DX, z, r: .8}); i++;
  }
  // Monstergruppen
  const groups = [], nG = boss ? 0 : Math.min(6, 2 + Math.floor(depth / 3)) + (rnd() < .5 ? 1 : 0);
  for (let i = 0, tries = 0; i < nG && tries < 120; tries++) {
    const x = rnd(-w / 2 + 3, w / 2 - 3), z = rnd(-d / 2 + 7, d / 2 - 9);
    if (!free(x, z, 1.5) || groups.some(g => Math.hypot(g.x - (x + DX), g.z - z) < 6)) continue; groups.push({x: x + DX, z}); i++;
  }
  group.position.x = DX;
  return {group, w, d, th, boss, blockers, chests, groups, barrier, barrierZ, stairs: {x: DX, z: stairs.z}, spawn: {x: DX, z: spawn.z}, lights: lights.map(([x, y, z]) => [x + DX, y, z])};
}
