// Königsnacht – 3D-Modelle für Ausrüstung (aus Regeln gebaut: Platz × Typ × Familie × Fusion × Sonderstück)
import * as THREE from 'three';
import {Kit} from './look.js';
import {FAM} from './items.js';

const METAL = ['#8d8a84', '#a9aeb8', '#c4ccd8', '#9fc4ee', '#c9a8f2', '#ffd86a'];
const WOOD = ['#8a5a2b', '#9a6a38', '#a8743c', '#7a4f2a', '#5f3d6e', '#f0d890'];
const LEATH = ['#7b5a3c', '#8a6040', '#6b4a35', '#4a5a8a', '#5a3a7a', '#b8332e'];
const GEMS = ['#bbbbbb', '#6fcf5a', '#3fc7c0', '#4a90ff', '#b45cff', '#ffb020'];
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const tor = (k, R, r, c, x, y, z, rx = 0, ry = 0, rz = 0) => k.add(new THREE.TorusGeometry(R, r, 8, 18), c, x, y, z, rx, ry, rz, 's');
const oct = (k, r, c, x, y, z, sy = 1) => k.add(new THREE.OctahedronGeometry(r), c, x, y, z, 0, .6, 0, 'f', 1, sy, 1);
const glowBall = (k, r, c, x, y, z) => k.glow(new THREE.SphereGeometry(r, 10, 8), c, x, y, z);

function colors(it) {
  const rar = it.rar, fams = it.fams && it.fams.length ? it.fams : ['eisen'];
  const f0 = FAM[fams[0]].color, f1 = FAM[fams[fams.length - 1]].color;
  const metal = mix(METAL[rar], f0, .38);
  return {
    metal, dark: mix(metal, '#1c1c2c', .5), light: mix(metal, '#ffffff', .4),
    trim: rar >= 3 ? '#ffcf45' : mix(metal, '#ffffff', .25), fam: f0, fam2: f1, wood: WOOD[rar], leath: mix(LEATH[rar], f0, .4),
    gem: GEMS[rar], glow: mix(f0, '#ffffff', .35), cloth: mix(f0, '#2a2036', .3), cloth2: mix(f1, '#ffffff', .1),
  };
}
const tyOf = it => it.ty !== undefined ? it.ty : it.rar * 2;

/* ---------- Waffen (Griff / Fuß bei y = 0, nach oben aufgebaut) ---------- */
function sword(k, c, ty, it) {
  const rar = it.rar, v = ty & 1, L = .75 + ty * .075, W = .1 + rar * .012 + (v ? .035 : 0), by = .3;
  k.box(W, L, .04, c.metal, 0, by + L / 2, 0, 0, .02);
  k.cone(W * .72, W * 1.7, c.metal, 0, by + L + W * .8, 0, 4, Math.PI / 4);
  if (rar >= 1) k.box(W * .3, L * .8, .05, c.dark, 0, by + L / 2, 0, 0, .01);
  if (v && rar >= 2) for (const s of [-1, 1]) k.box(.03, L * .5, .035, c.metal, s * W * .62, by + L * .35, 0, 0, .01);
  const gw = .32 + rar * .04 + (v ? .1 : 0); k.box(gw, .07, .09, c.trim, 0, by, 0, 0, .03);
  if (rar >= 2) for (const s of [-1, 1]) k.ball(.05, c.trim, s * gw / 2, by, 0);
  k.cyl(.04, .04, .28, c.leath, 0, by / 2 - .02, 0, 8); k.ball(.07, c.trim, 0, -.03, 0);
  if (rar >= 3) k.ball(.05, c.gem, 0, by + .06, .05);
  if (rar >= 4) k.glow(new THREE.BoxGeometry(W * .3, L * .8, .06), c.glow, 0, by + L / 2, 0);
  if (rar >= 5) { k.glow(new THREE.BoxGeometry(W * 1.5, L, .02), c.glow, 0, by + L / 2, 0); glowBall(k, .08, c.glow, 0, -.03, 0); }
}
function bow(k, c, ty, it) {
  const rar = it.rar, v = ty & 1, H = .95 + ty * .055, bulge = .26 + (v ? .06 : 0) + rar * .01, n = 7, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([-bulge * Math.sin(Math.PI * t) - (rar >= 3 ? .05 * Math.sin(Math.PI * t * 2) : 0), (t - .5) * H]); }
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(x1 - x0, y1 - y0);
    k.box(.06 + (rar >= 2 ? .015 : 0), len + .03, .06, i % 2 && rar >= 1 ? c.dark : c.wood, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, .02, 0, -ang);
  }
  k.box(.012, H * .98, .012, rar >= 4 ? c.glow : '#f4efe0', 0, 0, 0, 0, .004);
  k.box(.09, .22, .08, c.leath, -bulge, 0, 0, 0, .03);
  if (rar >= 2) for (const s of [-1, 1]) k.ball(.045, c.trim, pts[s > 0 ? n : 0][0], pts[s > 0 ? n : 0][1], 0);
  if (rar >= 3) k.ball(.04, c.gem, -bulge - .02, 0, .05);
  if (rar >= 5) glowBall(k, .07, c.glow, -bulge, .18, 0);
  k.box(.012, .5, .012, c.wood, .05, 0, 0, 0, .004); k.cone(.03, .1, c.metal, .05, .3, 0, 4); // eingelegter Pfeil
}
function staff(k, c, ty, it) {
  const rar = it.rar, v = ty & 1, Ls = 1.3, top = Ls;
  k.cyl(.035, .047, Ls, c.wood, 0, Ls / 2, 0, 7);
  if (rar >= 2) { k.cyl(.052, .052, .06, c.trim, 0, .5, 0, 8); k.cyl(.052, .052, .06, c.trim, 0, 1.0, 0, 8); }
  if (rar === 0) {
    if (!v) { k.ball(.09, c.wood, 0, top + .05, 0); k.ball(.05, c.dark, .05, top - .1, .04); }
    else for (const s of [-1, 1]) k.cyl(.025, .03, .3, c.wood, s * .07, top + .1, 0, 6, 0, 0, -s * .35);
  } else if (rar === 1) {
    tor(k, .14, .03, c.wood, 0, top + .12, 0, 0, 0, 0); if (v) k.ball(.06, c.leath, 0, top + .12, 0); else k.cone(.04, .14, c.wood, 0, top + .32, 0, 5);
  } else if (rar === 2) {
    oct(k, .13, c.gem, 0, top + .16, 0, 1.5); if (v) for (const s of [-1, 1]) k.cone(.04, .2, c.metal, s * .1, top + .02, 0, 4, 0);
  } else if (rar === 3) {
    tor(k, .15, .035, c.trim, 0, top + .18, 0, 0, 0, 0); oct(k, .09, c.gem, 0, top + .18, 0, 1.3); if (v) tor(k, .15, .02, c.metal, 0, top + .18, 0, Math.PI / 2, 0, 0);
  } else if (rar === 4) {
    k.add(new THREE.TorusGeometry(.16, .045, 8, 14, Math.PI * 1.35), c.trim, 0, top + .2, 0, 0, 0, Math.PI * .83, 's'); glowBall(k, .09, c.glow, 0, top + .2, 0);
    if (v) for (let i = 0; i < 3; i++) { const a = i * 2.1; glowBall(k, .035, c.glow, Math.cos(a) * .25, top + .2 + Math.sin(a) * .08, Math.sin(a) * .25); }
  } else {
    k.cyl(.07, .04, .16, c.trim, 0, top + .06, 0, 8); oct(k, .17, c.glow, 0, top + .34, 0, 1.4); glowBall(k, .12, c.glow, 0, top + .34, 0);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; k.cone(.035, .24, c.trim, Math.cos(a) * .13, top + .22, Math.sin(a) * .13, 4); }
  }
}

/* ---------- Rüstung (Kopf bei y ≈ 0,3) ---------- */
function helm(k, c, ty, it) {
  const rar = it.rar, r = .3, cy = .3, tr = c.trim;
  const dome = (col, sy = .9) => k.ball(r, col, 0, cy, 0, 1, sy, 1);
  switch (ty) {
    case 0: dome(c.leath, .85); k.box(.5, .06, .5, c.dark, 0, cy - .08, 0, 0, .02); break; // Lederkappe
    case 1: k.cyl(r * .95, r, .4, c.metal, 0, cy, 0, 12); k.cyl(r * .95, r * .95, .04, c.dark, 0, cy + .2, 0, 12); k.box(.3, .05, .06, c.dark, 0, cy + .02, r * .93); break; // Topfhelm
    case 2: dome(c.dark, .9); k.cyl(r * 1.02, r * 1.1, .26, c.dark, 0, cy - .12, 0, 12); k.box(.3, .22, .06, c.leath, 0, cy - .02, r * .85); break; // Kettenhaube
    case 3: dome(c.metal, .8); k.cyl(.5, .5, .04, c.metal, 0, cy - .02, 0, 14); break; // Stahlhut
    case 4: dome(c.metal); k.box(.42, .24, .12, c.light, 0, cy - .02, r * .78, 0, .04); for (let i = 0; i < 3; i++) k.box(.3, .02, .02, c.dark, 0, cy - .08 + i * .06, r * .86); break; // Visierhelm
    case 5: dome(c.metal); k.box(.06, .26, .05, c.light, 0, cy - .02, r * .92); break; // Nasalhelm
    case 6: dome(c.metal); k.box(.07, .16, .5, c.fam, 0, cy + r * .95, 0, 0, .03); k.box(.5, .06, .1, c.dark, 0, cy - .04, r * .8); break; // Kriegshelm mit Kamm
    case 7: dome(c.metal); for (const s of [-1, 1]) { k.cone(.07, .34, '#f1e6c8', s * .34, cy + .12, 0, 6); k.cyl(.06, .07, .12, '#f1e6c8', s * .3, cy, 0, 6, 0, 0, s * 1.1); } break; // Hörner
    case 8: dome(c.metal); k.cyl(.05, .05, .1, tr, 0, cy + r * .95, 0, 6); for (let i = 0; i < 5; i++) k.box(.05, .34 - Math.abs(i - 2) * .05, .03, i % 2 ? c.fam : c.fam2, (i - 2) * .06, cy + r * 1.1 + .15, 0, 0, .01, 0, (i - 2) * .12); break; // Parade, Federbusch
    case 9: dome(c.metal); for (const s of [-1, 1]) { k.box(.05, .3, .22, tr, s * .32, cy + .12, -.02, 0, .02, 0, -s * .5); k.box(.04, .22, .16, c.light, s * .42, cy + .2, -.04, 0, .02, 0, -s * .7); } k.cone(.04, .12, tr, 0, cy + .3, r * .8, 4); break; // Greifenhelm
    case 10: dome(c.metal); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.cone(.06, .2, '#d8a23a', Math.sin(a) * .31, cy + Math.cos(a) * .12, Math.cos(a) * .31 - .02, 4); } k.box(.22, .16, .1, '#e8b84a', 0, cy - .04, r * .9); break; // Löwenmähne
    default: dome(c.dark, .8); k.cyl(.34, .3, .24, tr, 0, cy + .12, 0, 10); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; k.cone(.07, .22, tr, Math.sin(a) * .26, cy + .34, Math.cos(a) * .26, 4); k.ball(.04, i % 2 ? c.gem : c.glow, Math.sin(a) * .3, cy + .12, Math.cos(a) * .3); } // Krone
  }
  if (rar >= 3 && ty < 11) k.ball(.05, c.gem, 0, cy + .12, r * .95);
  if (rar >= 5) glowBall(k, .06, c.glow, 0, cy + r + .08, 0);
}
function chest(k, c, ty, it) {
  const rar = it.rar, W = .62, H = .7, D = .4, base = ty < 2 ? c.leath : ty < 4 ? c.dark : c.metal;
  k.box(W, H, D, ty === 0 ? c.cloth : base, 0, .35, 0, 0, .1);
  if (ty === 0) { k.box(W * .2, H, D + .02, c.cloth2, 0, .35, 0); }
  if (ty === 1) for (const s of [-1, 1]) k.box(.07, H * .9, D + .03, c.wood, s * .18, .35, 0, 0, .02);
  if (ty === 2 || ty === 4) for (let i = 0; i < 6; i++) k.box(W + .02, .02, D + .02, c.light, 0, .08 + i * .11, 0, 0, .005);
  if (ty === 3) for (let r2 = 0; r2 < 5; r2++) for (let i = 0; i < 4; i++) k.box(.13, .1, .04, c.metal, -.24 + i * .16 + (r2 % 2) * .08, .1 + r2 * .13, D / 2 + .01, 0, .02);
  if (ty === 5 || ty === 6) k.box(W * .92, H * .55, D + .04, c.light, 0, .45, 0, 0, .06);
  if (ty === 7) for (let i = -2; i <= 2; i++) k.box(.04, H, D + .03, c.light, i * .1, .35, 0, 0, .01);
  if (ty >= 6) for (const s of [-1, 1]) k.ball(.2, ty >= 8 ? c.trim : c.metal, s * (W / 2 + .06), .62, 0, 1, .8, 1);
  if (ty >= 8) { k.box(W * .94, .07, D + .03, c.trim, 0, .06, 0); k.box(.1, H, D + .03, c.fam, 0, .35, .005); }
  if (ty === 9) { k.cyl(.2, .26, .14, c.metal, 0, .74, 0, 10); }
  if (ty >= 10) { for (const s of [-1, 1]) k.cone(.05, .2, c.trim, s * (W / 2 + .06), .8, 0, 4); k.ball(.07, c.gem, 0, .5, D / 2 + .03); }
  if (ty === 11) for (const s of [-1, 1]) k.box(.05, .5, .3, c.glow, s * .4, .5, -.25, 0, .01, 0, s * .4);
  if (rar >= 3) k.ball(.05, c.gem, 0, .45, D / 2 + .03);
  if (rar >= 5) glowBall(k, .08, c.glow, 0, .32, D / 2 + .05);
}
function gloves(k, c, ty, it) {
  const rar = it.rar;
  for (const s of it.__one ? [1] : [-1, 1]) {
    const x = it.__one ? 0 : s * .22, body = ty < 2 ? (ty ? c.leath : c.cloth) : c.metal;
    k.box(.2, .2, .17, body, x, .1, 0, 0, .06);
    const cuffH = [.12, .14, .1, .34, .16, .3, .22, .18, .22, .2, .2, .2][ty], cuffC = ty === 3 ? c.metal : ty === 5 ? c.leath : ty === 9 || ty === 11 ? c.trim : ty >= 6 ? c.metal : c.cloth2;
    k.cyl(.1, .115, cuffH, cuffC, x, .2 + cuffH / 2, 0, 10);
    if (ty === 2) k.ball(.1, body, x, .1, .04, 1.1, .9, 1);
    if (ty === 4) for (let i = 0; i < 3; i++) k.box(.21, .02, .18, c.light, x, .04 + i * .06, 0);
    if (ty === 7) for (let i = -1; i <= 1; i++) k.cone(.025, .07, c.light, x + i * .06, .21, .09, 4);
    if (ty >= 8) for (let i = 0; i < 4; i++) k.box(.045, .09, .05, c.light, x - .075 + i * .05, .2, .09, 0, .01);
    if (ty === 10) glowBall(k, .08, c.glow, x, .12, .1);
    if (ty === 11) for (let i = 0; i < 3; i++) k.cone(.04, .14, c.trim, x + (i - 1) * .06, .2 + cuffH + .05, 0, 4);
    if (rar >= 3) k.ball(.035, c.gem, x, .2 + cuffH * .8, .11);
  }
}
function boots(k, c, ty, it) {
  const rar = it.rar;
  for (const s of [-1, 1]) {
    const x = s * .2, wood = ty === 0, body = wood ? c.wood : ty >= 5 ? c.metal : c.leath;
    const shaft = [.14, .3, .34, .14, .5, .38, .4, .4, .44, .44, .46, .5][ty];
    k.box(.18, .12, .38, body, x, .06, .08, 0, .05);
    k.cyl(.1, .11, shaft, ty >= 8 ? c.trim : body, x, .1 + shaft / 2, -.04, 10);
    k.box(.2, .04, .4, c.dark, x, .01, .08, 0, .02);
    if (ty === 2) for (let i = 0; i < 3; i++) k.box(.12, .015, .02, '#eeeeee', x, .22 + i * .06, .06);
    if (ty === 3) k.box(.2, .02, .02, c.trim, x, .1, .1);
    if (ty === 4) k.box(.24, .06, .1, c.dark, x, .1 + shaft, -.04, 0, .02);
    if (ty === 5) for (let i = 0; i < 4; i++) k.box(.22, .015, .22, c.light, x, .12 + i * .08, -.04);
    if (ty === 6 || ty === 7) for (let i = 0; i < 3; i++) k.box(.22, .04, .14, c.light, x, .16 + i * .11, .03, 0, .01);
    if (ty === 8) k.box(.02, .16, .04, c.fam, x + s * .1, .35, -.04, 0, .01, 0, s * .3);
    if (ty >= 10) for (const q of [-1, 1]) k.box(.04, .3, .18, ty === 10 ? c.glow : c.trim, x + s * .13, .3, -.06, 0, .02, 0, s * .6 * q + s * .1);
    if (ty === 10) glowBall(k, .06, c.glow, x, .06, .24);
    if (rar >= 3) k.ball(.035, c.gem, x, .16, .22);
  }
}
function umhang(k, c, ty, it) {
  const rar = it.rar, W = .8, H = 1.0, main = [c.leath, c.cloth, c.cloth, c.leath, c.cloth2, c.cloth, c.dark, '#8a6a4a', c.cloth, c.fam, c.fam, '#6b2a9a'][ty];
  k.box(W, H, .08, main, 0, H / 2, 0, 0, .03);
  if (ty === 0) for (let i = 0; i < 5; i++) k.cone(.08, .2, main, -.32 + i * .16, -.04, 0, 3);
  if (ty === 4 || ty === 7) k.box(W + .06, .16, .12, ty === 4 ? '#f4efe6' : '#e8e0d0', 0, H - .06, 0, 0, .05);
  if (ty >= 8) { k.box(W + .04, .07, .1, c.trim, 0, .02, 0, 0, .02); for (const s of [-1, 1]) k.box(.05, H, .1, c.trim, s * (W / 2), H / 2, 0, 0, .01); }
  if (ty >= 10) { k.box(W + .1, .2, .14, '#f4efe6', 0, H - .06, 0, 0, .06); for (let i = 0; i < 5; i++) k.ball(.025, '#222233', -.3 + i * .15, H - .06, .08); }
  if (ty === 6) for (let i = 0; i < 3; i++) k.box(.06, H * .7, .1, c.light, (i - 1) * .22, H * .45, 0);
  k.cyl(.07, .07, .04, c.trim, 0, H - .02, .06, 10, Math.PI / 2); k.ball(.04, rar >= 3 ? c.gem : c.metal, 0, H - .02, .09);
  if (ty === 11) for (let i = 0; i < 4; i++) glowBall(k, .03, c.glow, -.25 + i * .17, .3 + (i % 2) * .3, .06);
}
function ring(k, c, ty, it) {
  const rar = it.rar, rcol = [c.wood, '#d98b5a', '#d8dce6', '#c7893b', c.trim, c.trim, c.trim, c.trim, c.trim, c.metal, c.trim, c.trim][ty];
  tor(k, .2, .035 + (ty >= 10 ? .015 : 0), rcol, 0, .2, 0, 0, 0, 0);
  const gemc = [null, null, null, null, null, '#f4efe6', '#e8283e', '#2ed36a', '#2a6cff', '#bff6ff', c.gem, c.glow][ty];
  if (ty === 4) k.box(.2, .12, .06, rcol, 0, .43, 0, 0, .03);
  if (gemc) { if (ty === 9) oct(k, .09, gemc, 0, .46, 0, 1.2); else if (ty === 5) k.ball(.07, gemc, 0, .44, 0); else k.box(.11, .11, .09, gemc, 0, .44, 0, .78, .03, 0, 0); }
  if (ty === 10) for (const s of [-1, 1]) k.cone(.03, .12, c.trim, s * .08, .52, 0, 4);
  if (ty === 11) { tor(k, .23, .02, c.glow, 0, .2, 0, 0, 0, 0); glowBall(k, .07, c.glow, 0, .44, 0); }
  if (rar >= 5 && ty < 11) glowBall(k, .05, c.glow, 0, .52, 0);
}
function amulett(k, c, ty, it) {
  const rar = it.rar, n = 14;
  for (let i = 0; i <= n; i++) { const a = Math.PI * (.08 + .84 * i / n), x = Math.cos(a) * .42, y = .75 - Math.sin(a) * .62; k.ball(.025, ty === 0 ? c.wood : ty === 5 ? c.trim : c.metal, x, y, 0); }
  const py = .1, pc = [c.wood, '#efe8d4', '#f4efe6', '#d9902f', c.light, '#4fc86a', c.light, '#58b878', c.trim, c.cloth2, c.trim, c.glow][ty];
  switch (ty) {
    case 0: k.box(.2, .26, .06, pc, 0, py, 0, 0, .05, 0, .25); break;
    case 1: k.box(.07, .3, .06, pc, 0, py, 0, 0, .03, 0, .3); k.ball(.07, pc, -.04, py + .15, 0); k.ball(.07, pc, .05, py + .14, 0); break;
    case 2: for (const x of [-.1, 0, .1]) k.cone(.05, .2, pc, x, py, 0, 5); break;
    case 3: k.ball(.13, pc, 0, py, 0, 1, 1.2, .7); break;
    case 4: k.cyl(.17, .17, .05, pc, 0, py, 0, 14, Math.PI / 2); break;
    case 5: for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; k.ball(.08, pc, Math.cos(a) * .09, py + Math.sin(a) * .09, 0); } break;
    case 6: k.add(new THREE.TorusGeometry(.14, .045, 8, 14, Math.PI * 1.4), pc, 0, py, 0, 0, 0, Math.PI * .8, 's'); break;
    case 7: k.cyl(.16, .16, .05, pc, 0, py, 0, 14, Math.PI / 2); k.cyl(.06, .06, .06, c.dark, 0, py, 0, 8, Math.PI / 2); break;
    case 8: k.ball(.1, pc, 0, py, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.cone(.03, .12, pc, Math.cos(a) * .17, py + Math.sin(a) * .17, 0, 4); } break;
    case 9: k.ball(.14, '#f4efe6', 0, py, 0, 1, .7, .5); k.ball(.07, pc, 0, py, .06); k.ball(.035, '#222233', 0, py, .1); break;
    case 10: k.cyl(.14, .12, .1, pc, 0, py - .04, 0, 8); for (let i = 0; i < 5; i++) k.cone(.035, .14, pc, (i - 2) * .06, py + .08, 0, 4); k.ball(.04, c.gem, 0, py - .04, .1); break;
    default: glowBall(k, .15, pc, 0, py, 0); k.add(new THREE.TorusGeometry(.19, .02, 6, 16), c.trim, 0, py, 0, 0, 0, 0, 's');
  }
  if (rar >= 3 && ty !== 3) k.ball(.035, c.gem, 0, py + .17, .03);
}

const GEN = {Schwert: sword, Bogen: bow, Stab: staff, Helm: helm, Brustpanzer: chest, Handschuhe: gloves, Stiefel: boots, Ring: ring, Amulett: amulett, Umhang: umhang};

/* Zierteile durch Fusion: je Fusion ein farbiger Stein, Fusionsfarbe als Zierstreifen */
function fuseOrnament(k, c, it) {
  for (let i = 0; i < (it.fus || 0); i++) { const a = i * 2.1; glowBall(k, .05, i % 2 ? c.fam2 : c.fam, Math.cos(a) * .12, .1 + i * .12, .12 + Math.sin(a) * .04); }
}
function specialMark(k, c) { k.glow(new THREE.TorusGeometry(.62, .02, 6, 28), '#ffd86a', 0, 0, 0, Math.PI / 2, 0, 0); k.glow(new THREE.TorusGeometry(.5, .012, 6, 28), c.glow, 0, 0, 0, Math.PI / 2, 0, 0); }

/* Das Modell im eigenen Bezugssystem (z. B. Schwertgriff bei y = 0). */
export function buildGear(it) {
  const c = colors(it), ty = it.sp ? Math.min(11, it.rar * 2 + 1) : tyOf(it), k = new Kit();
  (GEN[it.slot] || sword)(k, c, ty, it);
  fuseOrnament(k, c, it);
  const g = k.build(false); g.userData.ty = ty; g.userData.c = c; return g;
}
/* Fürs Vorschaubild: mittig, Höhe etwa 1,6 */
export function makeGear(it) {
  const g = buildGear(it), box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const s = 1.6 / Math.max(size.x, size.y, size.z, .001), w = new THREE.Group(), out = new THREE.Group();
  g.position.set(-ctr.x, -ctr.y, -ctr.z); w.add(g); w.scale.setScalar(s); out.add(w);
  if (it.sp) { const k = new Kit(); specialMark(k, colors(it)); const m = k.build(false); m.position.y = -.95; m.scale.set(1.2, 1.2, 1.2); out.add(m); }
  return out;
}
export const gearKey = it => [it.slot, it.sp || (it.ty !== undefined ? it.ty : 'r' + it.rar), (it.fams || []).join('+'), it.fus || 0, it.rar].join('|');
