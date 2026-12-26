// Königsnacht – Bauphase 1: spielbarer Prototyp
import * as THREE from 'three';
import {buildWorld, makeStall, makeZapTower, makeTrap, makeHall, makeTower, makeCatapult, makeWallPiece, makeGatePiece, makeMoatPiece, makeKing, makeEnemy, makeCoin, makeGem, makePad,
  place, disposeGroup, CELL} from './look.js';
import * as IT from './items.js';
import * as AR from './areas.js';
import * as TL from './talents.js';
import * as SH from './shop.js';
import * as BK from './book.js';
import * as PR from './professions.js';
import {buildFloor, DX, THEMES} from './dungeon_look.js';
import * as CAT from './catalog.js';
import * as GP from './gear_preview.js';
import * as GL from './gear_look.js';
import * as SND from './sound.js';

const $ = id => document.getElementById(id);
const rnd = (a = 0, b = 1) => a + (b - a) * Math.random(); // Spielzufall (die Bauteile in look.js haben ihren eigenen festen Zufall)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/* ================= Renderer, Licht, Welt ================= */
const R = new THREE.WebGLRenderer({antialias: true});
R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.setSize(innerWidth, innerHeight);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(R.domElement);
const S = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 1, 400);
const hemi = new THREE.HemisphereLight(0xdcefff, 0x7a8a55, 1.7); S.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, 2.3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -26, right: 26, top: 32, bottom: -32, near: 1, far: 140});
sun.shadow.bias = -0.0004; sun.shadow.normalBias = .03;
S.add(sun, sun.target);
const world = buildWorld(S);
const lamps = [[-2, 1.8, -5.3], [2, 1.8, -5.3], [0, 3, -3]].map(([x, y, z]) => { const p = new THREE.PointLight(0xff9a40, 0, 11, 1.6); p.position.set(x, y, z); S.add(p); return p; });

/* ================= Spielwerte ================= */
const HALL = {x: 0, z: -8.6, hx: 3.15, hz: 2.9};
const PADS = [[-4.6, 2], [4.6, 2], [-5.4, -4.2], [5.4, -4.2], [-8, 6], [8, 6], [-3, 9], [3, 9], [-9, 11.5], [9, 11.5], [-5.5, 14.5], [5.5, 14.5]];
const PAD_LIMIT = [4, 6, 8];
const padLimit = (lv = G.hallLv) => Math.min(PADS.length, PAD_LIMIT[lv - 1] + AR.mapPads(G));
const HALL_HP = [500, 900, 1500], HALL_COST = [0, 200, 600];
const GATE_MUL = 4, MOAT_COST = [3, 6, 10];
const WALL_HP = [40, 120, 300], WALL_COST = [4, 8, 14], WALL_UP = [0, 150, 450], WALL_LOOK = [1, 3, 5];
const HALL_LOOK = [1, 3, 5];
const TOWER = {
  bolt: {name: 'Armbrustturm', icon: '🏹', cost: 30, up: [40, 70, 120, 200], range: 8.5, dmg: 8, cd: .8, hp: 120},
  cata: {name: 'Fasskatapult', icon: '🛢️', cost: 90, up: [70, 120, 200, 320], range: 12, dmg: 30, cd: 2.6, hp: 100},
  zap: {name: 'Blitzturm', icon: '⚡', cost: 70, up: [60, 100, 170, 260], range: 7.5, dmg: 14, cd: 1.5, hp: 110},
};
const TRAP = {
  spike: {name: 'Stachelfalle', icon: '🪤', cost: 25, text: 'trifft alle Feinde darüber, bleibt stehen'},
  tar: {name: 'Mostpfütze', icon: '🫧', cost: 20, text: 'bremst Feinde stark, bleibt stehen'},
  bomb: {name: 'Sprengfass', icon: '💥', cost: 45, text: 'explodiert einmal mit großem Schaden'},
};
const trapLimit = () => 6 + 3 * (G.hallLv - 1);
let trapKind = 'spike';
const ARENA = {x0: -11, x1: 11, z0: -13, z1: 32};
const RAR = IT.RAR;
const SAVE_KEY = 'koenigsnacht-save-v1';

const G = {
  coins: 120, wave: 0, hallLv: 1, wallLv: 1, hallHp: HALL_HP[0], best: 0, dgBest: 0, diff: 1,
  towers: PADS.map(() => null), walls: new Map(), moats: new Map(), items: [], runes: [], worn: {}, seen: {}, areas: {}, favs: [], tp: 2, talents: {}, shop: null, traps: [], book: BK.newBook(), stats: BK.newStats(), ach: {}, prof: {}, kills: 0,
};
let phase = 'menu';          // menu | day | night | dungeon | over
const fighting = () => phase === 'night' || phase === 'dungeon';
let mode = 'none';           // none | wall | erase
let speedMul = 1, T = 0, shake = 0;

/* ================= Hall, Türme, Mauern (3D-Objekte) ================= */
let hallObj = null;
function buildHall() {
  if (hallObj) { S.remove(hallObj); disposeGroup(hallObj); }
  hallObj = makeHall(HALL_LOOK[G.hallLv - 1]); S.add(hallObj);
}
const hallMax = () => Math.round(HALL_HP[G.hallLv - 1] * (1 + tal('hallhp') / 100));

const padMeshes = PADS.map(([x, z]) => { const m = makePad('+'); m.position.set(x, .12, z); S.add(m); return m; });
function refreshPads() {
  PADS.forEach((_, i) => { padMeshes[i].visible = phase === 'day' && i < padLimit() && !G.towers[i]; });
}
const towerMax = t => Math.round(TOWER[t.kind].hp * (1 + .5 * (t.lv - 1)));
const TOWER_SC = 1.3;
function spawnTowerObj(i) {
  const t = G.towers[i]; if (t.obj) { S.remove(t.obj.G); disposeGroup(t.obj.G); }
  t.obj = t.kind === 'bolt' ? makeTower(t.lv) : t.kind === 'zap' ? makeZapTower(t.lv) : makeCatapult(t.lv);
  t.x = PADS[i][0]; t.z = PADS[i][1];
  t.obj.G.position.set(t.x, 0, t.z); t.obj.G.rotation.y = t.kind === 'cata' ? Math.PI : 0;
  t.obj.G.scale.setScalar(TOWER_SC); t.obj.G.userData.tower = i; S.add(t.obj.G); t.cd = 0; t.pop = 1;
}
function addTower(i, kind) {
  G.towers[i] = {kind, lv: 1, hp: 0, cd: 0}; G.towers[i].hp = towerMax(G.towers[i]); spawnTowerObj(i); refreshPads(); SND.play('build');
}

const wallProtos = {};
const wallKey = (ix, iz) => ix + ',' + iz;
const hasWall = (ix, iz) => G.walls.has(wallKey(ix, iz));
function addWallMesh(w) {
  if (w.mesh) S.remove(w.mesh);
  const look = WALL_LOOK[G.wallLv - 1];
  const nx = (hasWall(w.ix - 1, w.iz) ? 1 : 0) + (hasWall(w.ix + 1, w.iz) ? 1 : 0), nz = (hasWall(w.ix, w.iz - 1) ? 1 : 0) + (hasWall(w.ix, w.iz + 1) ? 1 : 0);
  const along = nz > nx ? 'z' : 'x', total = nx + nz, straight = total === 2 && (nx === 2 || nz === 2);
  const gateNb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => G.walls.get(wallKey(w.ix + dx, w.iz + dz))?.gate);
  const post = !w.gate && (!straight || gateNb || (w.ix + w.iz) % 4 === 0);
  const key = w.gate ? 'g' + look : look + (post ? 'p' : '');
  if (!wallProtos[key]) wallProtos[key] = w.gate ? makeGatePiece(look) : makeWallPiece(look, post);
  const m = wallProtos[key].clone(); m.position.set(w.ix * CELL, 0, w.iz * CELL); m.rotation.y = along === 'z' ? Math.PI / 2 : 0; S.add(m); w.mesh = m;
}
function refreshWallsAround(ix, iz) { for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = G.walls.get(wallKey(ix + dx, iz + dz)); if (o) addWallMesh(o); } }
function setWall(ix, iz, hp, gate = false) { const w = {ix, iz, hp, gate}; G.walls.set(wallKey(ix, iz), w); refreshWallsAround(ix, iz); return w; }
function removeWall(w) { S.remove(w.mesh); G.walls.delete(wallKey(w.ix, w.iz)); refreshWallsAround(w.ix, w.iz); }
function rebuildWalls() {
  for (const w of G.walls.values()) { S.remove(w.mesh); w.mesh = null; }
  for (const w of G.walls.values()) addWallMesh(w);
  for (const m of G.moats.values()) { S.remove(m.mesh); addMoatMesh(m); }
}
const moatProtos = {};
function addMoatMesh(m) { const look = WALL_LOOK[G.wallLv - 1]; if (!moatProtos[look]) moatProtos[look] = makeMoatPiece(look); const o = moatProtos[look].clone(); o.position.set(m.ix * CELL, 0, m.iz * CELL); S.add(o); m.mesh = o; }
function setMoat(ix, iz) { const m = {ix, iz}; G.moats.set(wallKey(ix, iz), m); addMoatMesh(m); return m; }
function removeMoat(m) { S.remove(m.mesh); G.moats.delete(wallKey(m.ix, m.iz)); }
const wmax = w => Math.round(wallMax() * (w.gate ? 1.6 : 1));
const wallMax = () => Math.round(WALL_HP[G.wallLv - 1] * (1 + tal('wallhp') / 100));

/* ================= Gegenstände (Details in items.js) ================= */
let bonusCache = null, bonusAt = 0;
let talCache = null;
let bookQuiet = false, noteQ = [], noteTm = 0;
function queueNote(text, color) {
  noteQ.push([text, color]);
  if (!noteTm) { const go = () => { const n = noteQ.shift(); if (!n) { noteTm = 0; return; } toast(n[0], 2200, n[1]); noteTm = setTimeout(go, 2400); }; noteTm = setTimeout(go, 700); }
}
function syncBook() {
  const n = BK.sync(G), done = BK.checkAch(G);
  if (bookQuiet) return;
  if (n) queueNote(`📖 ${n} neu im Sammelbuch`, '#9be37a');
  for (const a of done) queueNote(`🏆 ${a.name}  +${a.coins} 🪙${a.tp ? ' +' + a.tp + ' 🌳' : ''}`, '#ffd23f');
}
const dirty = () => { bonusCache = null; talCache = null; syncBook(); };
const tal = k => {
  if (!talCache) {
    talCache = TL.stats(G); for (const [kk, v] of Object.entries(PR.stats(G))) talCache[kk] = (talCache[kk] || 0) + v;
    IT.setForgeDisc(talCache.forge || 0);
    IT.setMods({forgeCh: talCache.forgeCh || 0, fuseDisc: talCache.fuseDisc || 0, runeDisc: talCache.runeDisc || 0, unsock: talCache.unsock || 0});
    SH.setMods({buy: talCache.buyDisc || 0, reroll: talCache.rerollDisc || 0});
  }
  return talCache[k] || 0;
};
function gainXP(id, amt) {
  const before = PR.level(G, id); G.prof[id] = (G.prof[id] || 0) + amt * 4;
  const after = PR.level(G, id); if (after > before) { const p = PR.byId(id); queueNote(`${p.icon} ${p.name} Stufe ${after}!`, p.color); dirty(); }
}
const bonus = () => {
  const n = performance.now();
  if (!bonusCache || n - bonusAt > 150) { const b = IT.bonus(G); for (const k of Object.keys(b)) b[k] += tal(k); bonusCache = b; bonusAt = n; }
  return bonusCache;
};
const rollItem = (boost, fav) => IT.rollItem(G, boost, fav);
const equipped = () => IT.equipped(G);

/* ================= König ================= */
/* Regen in manchen Nächten */
const RAIN_N = 240, rainPos = new Float32Array(RAIN_N * 6), rainGeo = new THREE.BufferGeometry(), rainSeed = [];
for (let i = 0; i < RAIN_N; i++) rainSeed.push([rnd(-15, 15), rnd(0, 16), rnd(-12, 34)]);
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({color: 0xbcd2ff, transparent: true, opacity: .4})); rainMesh.frustumCulled = false; rainMesh.visible = false; S.add(rainMesh);
let rainOn = false;
function updateRain(dt) {
  const on = rainOn && phase === 'night'; rainMesh.visible = on; if (!on) return;
  for (let i = 0; i < RAIN_N; i++) { const d = rainSeed[i]; d[1] -= 24 * dt; if (d[1] < 0) d[1] += 16; rainPos.set([d[0], d[1], d[2], d[0] - .18, d[1] + .9, d[2]], i * 6); }
  rainGeo.attributes.position.needsUpdate = true;
}
let kingObj = makeKing(); S.add(kingObj);
let kingSig = '', kingT = 0;
const DRESS = ['Schwert', 'Bogen', 'Stab', 'Helm', 'Brustpanzer', 'Handschuhe', 'Umhang', 'Amulett'];
/* König trägt, was er angelegt hat (Teile werden über das Grundmodell gelegt) */
function dressKing(force) {
  const eq = IT.equipped(G), sig = DRESS.map(sl => eq[sl] ? GL.gearKey(eq[sl]) : '-').join('/');
  if (!force && sig === kingSig) return; kingSig = sig;
  const n = makeKing({noCape: !!eq.Umhang, noSword: !!eq.Schwert}), ring = n.children[n.children.length - 1], at = (it, x, y, z, sc, rx = 0, ry = 0, rz = 0, extra = null) => {
    const g = GL.buildGear(extra ? {...it, ...extra} : it), h = new THREE.Group(); h.add(g); h.position.set(x, y, z); h.scale.setScalar(sc); h.rotation.set(rx, ry, rz); n.add(h); return h;
  };
  if (eq.Schwert) at(eq.Schwert, .62, 1.38, .3, .62, .25);
  if (eq.Bogen) at(eq.Bogen, .3, 1.75, -.62, .7, 0, 0, -.55);
  if (eq.Stab) at(eq.Stab, -.55, 1.05, .28, .72, .12);
  if (eq.Helm) at(eq.Helm, 0, 2.35 - .3 * 1.42, -.02, 1.42);
  if (eq.Brustpanzer) at(eq.Brustpanzer, 0, 1.68 - .35 * 1.12, -.08, 1.12, .16);
  if (eq.Handschuhe) for (const sd of [-1, 1]) at(eq.Handschuhe, sd * .45, 1.28, .18, .55, 0, 0, 0, {__one: 1});
  if (eq.Amulett) at(eq.Amulett, 0, 1.45, .3, .5, .2);
  if (eq.Umhang) { const g = GL.buildGear(eq.Umhang), h = new THREE.Group(); g.position.y = -.5; h.add(g); h.position.set(0, 1.52, -.47); h.rotation.x = .38; h.scale.set(1.04, 1, 1.4); n.add(h); }
  n.remove(ring); n.add(ring); n.visible = kingObj.visible; S.remove(kingObj); disposeGroup(kingObj); kingObj = n; S.add(kingObj);
}
const K = {x: 0, z: -3.2, hp: 120, face: 0, atkCd: 0, roll: 0, rdx: 0, rdz: 1, inv: 0, cd: [0, 0, 0, 0], haste: 0, dead: 0, vx: 0, vz: 0};
const KCD = [6, 9, 14], ROLL_CD = 1.4;
const kingMax = () => Math.round(120 * (1 + bonus().hp / 100));
place(kingObj, K.x, 0, K.z, 0, 1.15);
const slash = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.7, 20, 1, -Math.PI / 2 - .95, 1.9),
  new THREE.MeshBasicMaterial({color: '#fff6c8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false}));
slash.rotation.x = -Math.PI / 2; slash.position.y = .5;
const slashG = new THREE.Group(); slashG.add(slash); S.add(slashG);
let slashT = 0;
const novaFx = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 36), new THREE.MeshBasicMaterial({color: '#c77dff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false}));
novaFx.rotation.x = -Math.PI / 2; novaFx.position.y = .3; S.add(novaFx); let novaT = 0;
const shout = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.4, 36), new THREE.MeshBasicMaterial({color: '#ffe27a', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false}));
shout.rotation.x = -Math.PI / 2; shout.position.y = .25; S.add(shout); let shoutT = 0;

/* ================= Feinde ================= */
const ET = {
  imp: {hp: 22, spd: 2.2, dmg: 6, r: .45, sc: 1, coin: .3, item: .035, val: 2},
  runner: {hp: 12, spd: 3.7, dmg: 4, r: .4, sc: .82, coin: .26, item: .03, val: 2},
  brute: {hp: 120, spd: 1.5, dmg: 17, r: .85, sc: 1.75, coin: .75, item: .16, val: 8},
  boss: {hp: 950, spd: 1.35, dmg: 38, r: 1.3, sc: 2.9, coin: 1, item: 1, val: 80},
  skel: {hp: 26, spd: 2.6, dmg: 7, r: .45, sc: 1.05, coin: .4, item: .05, val: 3},
  golem: {hp: 150, spd: 1.3, dmg: 20, r: .9, sc: 1.8, coin: .8, item: .18, val: 10},
  wolf: {hp: 30, spd: 3.4, dmg: 9, r: .5, sc: 1, coin: .35, item: .04, val: 3},
  bandit: {hp: 55, spd: 2.3, dmg: 11, r: .5, sc: 1.1, coin: .6, item: .07, val: 5},
  troll: {hp: 300, spd: 1.25, dmg: 28, r: 1, sc: 2, coin: .8, item: .2, val: 12},
  geist: {hp: 22, spd: 2.9, dmg: 8, r: .45, sc: 1, coin: .4, item: .05, val: 3},
};
let conq = null;                       // läuft gerade ein Eroberungskampf? dann das Gebiet
const waveLv = () => conq ? conq.lvl : G.wave;
const enemies = []; let spawnQ = [], spawnT = 0, waveRaid = false, waveTotal = 0;
function spawnEnemy(type, at, mods) { // at/mods: nur im Dungeon (feste Position, eigene Stärke, wartet bis der König nah ist)
  const d = ET[type], wl = waveLv(), hm = mods ? mods.hp : (1 + .17 * wl) * (1 + wl * wl / 350) * [.75, 1, 1.5][G.diff], dm = mods ? mods.dmg : (1 + .07 * wl) * (1 + wl * wl / 1200) * [.7, 1, 1.4][G.diff];
  const e = {type, x: at ? at.x : rnd(-7, 7), z: at ? at.z : 31 + rnd(0, 3), hp: d.hp * hm, max: d.hp * hm, spd: d.spd * rnd(.9, 1.1), dmg: d.dmg * dm,
    r: d.r, sc: d.sc, atkCd: rnd(0, .8), hit: 0, bob: rnd(0, 6), mesh: makeEnemy(type), face: at ? rnd(0, 6.28) : Math.PI, dg: !!mods, aggro: !mods, grp: at ? at.grp : 0};
  if (type === 'boss' && conq && conq.tint) { e.mesh.traverse(m => { if (m.material && m.material.emissive) { m.material = m.material.clone(); m.material.emissive.set(conq.tint).multiplyScalar(.5); } }); e.bname = conq.boss; }
  e.sc = d.sc * (mods ? 1.3 : 1.6) * (e.bname ? 1.1 : 1); e.mesh.scale.setScalar(e.sc); S.add(e.mesh); enemies.push(e); return e;
}
/* Lebensbalken: erscheinen erst, wenn ein Gegner Schaden hat (Boss hat eigene Leiste) */
const BAR_BG = new THREE.MeshBasicMaterial({color: 0x120a1c, transparent: true, opacity: .75, depthTest: false}), BAR_FG = new THREE.MeshBasicMaterial({color: 0x5be36a, depthTest: false}), BAR_RED = new THREE.MeshBasicMaterial({color: 0xff6a4a, depthTest: false});
const BAR_G1 = new THREE.PlaneGeometry(1, .17), BAR_G2 = new THREE.PlaneGeometry(1, .11).translate(.5, 0, 0);
function makeBar() { const g = new THREE.Group(), a = new THREE.Mesh(BAR_G1, BAR_BG), b = new THREE.Mesh(BAR_G2, BAR_FG); b.position.set(-.5, 0, .002); g.add(a, b); g.renderOrder = 20; a.renderOrder = 20; b.renderOrder = 21; g.userData.fg = b; return g; }
function bossNova(e, dt) { // Boss holt aus: roter Ring, nach kurzer Warnung Schaden im Umkreis
  if (e.nova === undefined) e.nova = rnd(4, 7);
  e.nova -= dt;
  if (e.nova < 1.1 && !e.warn) { e.warn = true; e.ring = new THREE.Mesh(new THREE.RingGeometry(3.7, 4.3, 40), new THREE.MeshBasicMaterial({color: 0xff4a3a, transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide})); e.ring.rotation.x = -Math.PI / 2; S.add(e.ring); toast('⚠️ Boss holt aus!', 900, '#ff8a7a'); }
  if (e.ring) { e.ring.position.set(e.x, .12, e.z); e.ring.material.opacity = .35 + Math.abs(Math.sin(T * 14)) * .5; }
  if (e.nova <= 0) {
    if (e.ring) { S.remove(e.ring); e.ring.geometry.dispose(); e.ring.material.dispose(); e.ring = null; }
    e.warn = false; e.nova = rnd(6, 9); shake = .45; SND.play('boom'); burst(e.x, .3, e.z, '#ff6a4a', 28, 7);
    if (dist(e.x, e.z, K.x, K.z) < 4.3 && K.roll <= 0 && K.inv <= 0) { const dd = e.dmg * 1.4 * (1 - Math.min(.6, tal('dmgred') / 100)); K.hp -= dd; K.inv = .6; ftext(K.x, 3, K.z, '-' + Math.round(dd), 'h'); if (K.hp <= 0) { K.dead = Math.max(2.6, 4 - tal('revive')); ftext(K.x, 3.2, K.z, 'K.O.', 'h'); } }
  }
}
function rmEnemy(e) { if (e.ring) { S.remove(e.ring); e.ring = null; } S.remove(e.mesh); if (e.bar) { S.remove(e.bar); e.bar = null; } }
function updateBars() {
  for (const e of enemies) {
    const show = e.hp < e.max && e.type !== 'boss' && e.hp > 0;
    if (show && !e.bar) { e.bar = makeBar(); S.add(e.bar); }
    if (!e.bar) continue; e.bar.visible = show;
    if (show) { const f = clamp(e.hp / e.max, 0, 1); e.bar.position.set(e.x, 2.25 * e.sc + .2, e.z); e.bar.quaternion.copy(cam.quaternion); e.bar.scale.set(.9 + e.sc * .35, 1, 1); e.bar.userData.fg.scale.x = f; e.bar.userData.fg.material = f < .3 ? BAR_RED : BAR_FG; }
  }
}
function killEnemy(e, byKing) {
  const i = enemies.indexOf(e); if (i < 0) return; SND.play('kill', .05); enemies.splice(i, 1); G.book.kills[e.type] = (G.book.kills[e.type] || 0) + 1; rmEnemy(e); G.kills++;
  burst(e.x, .8, e.z, e.type === 'boss' ? '#ffcf45' : '#ff6a5a', e.type === 'boss' ? 26 : 8, 4);
  const dg = phase === 'dungeon', d = ET[e.type], b = bonus(), cm = 1 + b.coin / 100, rm = dg || waveRaid ? 1.5 : 1, dm = [1.2, 1, .85][G.diff], lvl = dg ? DG.depth * 1.4 : waveLv();
  if (rnd() < d.coin * rm * dm) dropCoin(e.x, e.z, Math.round(d.val * 2 * (1 + .07 * lvl) * cm * rnd(.8, 1.3)));
  const ib = e.type === 'boss' ? 3 : e.type === 'brute' || e.type === 'golem' ? 1 : 0;
  if (rnd() < d.item * rm * dm * (conq ? 1.5 : 1) * (1 + tal('luck') / 100)) dropItem(e.x, e.z, dg ? DG.depth * 1.2 + ib : ib, conq && conq.fam);
  if (rnd() < (d.item * .5 + (e.type === 'boss' ? .5 : 0)) * rm * dm * (1 + tal('rune') / 100)) dropRune(e.x, e.z, dg ? DG.depth : waveLv() * .5);
  if (dg) DG.left--;
  if (e.type === 'boss') { toast('👑 Boss besiegt!'); shake = .6; SND.play('boom'); bossLoot(e); }
  void byKing;
}
function damageEnemy(e, dmg, fromKing) {
  SND.play('hit', .07); e.hp -= dmg; e.hit = .12; ftext(e.x, 1.7, e.z, Math.round(dmg), fromKing ? '' : 'h');
  if (fromKing && bonus().steal > 0 && K.dead <= 0) K.hp = Math.min(kingMax(), K.hp + dmg * bonus().steal / 100);
  if (e.hp <= 0) killEnemy(e, fromKing);
}

/* ================= Kollision ================= */
const houseBlockers = world.houses;
const MERCHANT = {x: 6.9, z: -.8};
const merchantObj = makeStall(); place(merchantObj, MERCHANT.x, 0, MERCHANT.z, -.6, 1); S.add(merchantObj);
const merchantCoin = makeCoin(); merchantCoin.scale.setScalar(2.4); S.add(merchantCoin);
houseBlockers.push({x: MERCHANT.x, z: MERCHANT.z, r: 1.6});
function pushCircleAABB(p, r, cx, cz, hx, hz) {
  const nx = clamp(p.x, cx - hx, cx + hx), nz = clamp(p.z, cz - hz, cz + hz);
  let dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz);
  if (d >= r) return false;
  if (d < 1e-4) { // Mittelpunkt steckt im Kasten: raus in die nächste Richtung
    const ox = hx - Math.abs(p.x - cx), oz = hz - Math.abs(p.z - cz);
    if (ox < oz) p.x += Math.sign(p.x - cx || 1) * (ox + r); else p.z += Math.sign(p.z - cz || 1) * (oz + r);
  } else { p.x += dx / d * (r - d); p.z += dz / d * (r - d); }
  return true;
}
function pushCircle(p, r, cx, cz, rr) {
  const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz), m = r + rr;
  if (d >= m || d < 1e-4) return false;
  p.x += dx / d * (m - d); p.z += dz / d * (m - d); return true;
}
/* gibt zurück, was im Weg war: {kind:'wall'|'tower'|'hall'|'house', ref} */
function collide(p, r, canPassWalls) {
  if (phase === 'dungeon' || (phase === 'over' && DG.floor)) return collideDG(p, r);
  let hit = null;
  if (pushCircleAABB(p, r, HALL.x, HALL.z, HALL.hx, HALL.hz)) hit = {kind: 'hall'};
  for (const h of houseBlockers) if (pushCircle(p, r, h.x, h.z, h.r)) hit = hit || {kind: 'house'};
  G.towers.forEach(t => { if (t && pushCircle(p, r, t.x, t.z, t.obj.radius * TOWER_SC)) hit = {kind: 'tower', ref: t}; });
  if (!canPassWalls) {
    const cx = Math.round(p.x / CELL), cz = Math.round(p.z / CELL);
    for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iz = cz - 1; iz <= cz + 1; iz++) {
      const w = G.walls.get(wallKey(ix, iz));
      if (w && !(w.gate && p === K) && pushCircleAABB(p, r, ix * CELL, iz * CELL, CELL / 2, CELL / 2)) hit = {kind: 'wall', ref: w};
    }
  }
  p.x = clamp(p.x, ARENA.x0, ARENA.x1); p.z = clamp(p.z, ARENA.z0, ARENA.z1);
  return hit;
}

function collideDG(p, r) {
  let hit = null;
  for (const b of DG.blockers) if (pushCircle(p, r, b.x, b.z, b.r)) hit = {kind: 'obstacle'};
  p.x = clamp(p.x, DX - DG.w / 2 + 1 + r * .5, DX + DG.w / 2 - 1 - r * .5);
  p.z = clamp(p.z, DG.locked ? DG.barrierZ + r : -DG.d / 2 + 1, DG.d / 2 - 1);
  return hit;
}

/* ================= Projektile, Partikel, Texte ================= */
const parts = []; const partGeo = new THREE.BoxGeometry(.14, .14, .14);
for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial()); m.visible = false; S.add(m); parts.push({m, life: 0, vx: 0, vy: 0, vz: 0}); }
let partI = 0;
function burst(x, y, z, color, n, sp) {
  for (let i = 0; i < n; i++) {
    const p = parts[partI++ % parts.length], a = rnd(0, 6.283), s = rnd(.4, 1) * sp;
    p.m.material.color.set(color); p.m.position.set(x, y, z); p.m.visible = true; p.life = rnd(.35, .7);
    p.vx = Math.cos(a) * s; p.vz = Math.sin(a) * s; p.vy = rnd(2, 5);
  }
}
const lobs = []; const barrelGeo = new THREE.CylinderGeometry(.28, .28, .4, 10), barrelMat = new THREE.MeshLambertMaterial({color: '#a8693a'});
function lob(x0, y0, z0, x1, z1, dur, dmg, aoe, fromKing) {
  const m = new THREE.Mesh(barrelGeo, barrelMat); m.castShadow = true; S.add(m);
  lobs.push({m, x0, y0, z0, x1, z1, t: 0, dur, dmg, aoe, fromKing});
}
const tracers = []; const trGeo = new THREE.BoxGeometry(.07, .07, .7);
function tracer(x0, y0, z0, x1, y1, z1, color) {
  const m = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({color})); m.position.set(x0, y0, z0); m.lookAt(x1, y1, z1); S.add(m);
  tracers.push({m, a: new THREE.Vector3(x0, y0, z0), b: new THREE.Vector3(x1, y1, z1), t: 0});
}
const bolts = []; const boltGeo = new THREE.BoxGeometry(.09, .09, 1), boltMats = {};
function zapSeg(a, b, color) { // zackiger Blitz aus 3 Stücken
  const mat = boltMats[color] || (boltMats[color] = new THREE.MeshBasicMaterial({color})), pts = [a.clone()];
  for (let i = 1; i < 3; i++) { const p = a.clone().lerp(b, i / 3); p.x += rnd(-.3, .3); p.y += rnd(-.2, .2); p.z += rnd(-.3, .3); pts.push(p); }
  pts.push(b.clone());
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(boltGeo, mat), c = pts[i].clone().add(pts[i + 1]).multiplyScalar(.5); m.position.copy(c); m.lookAt(pts[i + 1]); m.scale.z = pts[i].distanceTo(pts[i + 1]); S.add(m); bolts.push({m, life: .16}); }
}
function zapChain(t, first, dmg) {
  const col = t.lv >= 5 ? '#ffffff' : '#8ff0ff', hit = new Set([first]), jumps = 1 + ((t.lv + 1) >> 1);
  let cur = first, a = new THREE.Vector3(t.x, t.obj.topY, t.z), d = dmg;
  for (let i = 0; i <= jumps; i++) {
    const b = new THREE.Vector3(cur.x, 1, cur.z); zapSeg(a, b, col); burst(cur.x, 1, cur.z, col, 4, 2);
    if (t.lv >= 3) cur.stun = t.lv >= 5 ? .6 : .3;
    damageEnemy(cur, d, false); d *= .8; a = b;
    let nx = null, bd = 3.4; for (const e of enemies) { if (hit.has(e)) continue; const dd = dist(e.x, e.z, cur.x, cur.z); if (dd < bd) { bd = dd; nx = e; } }
    if (!nx) break; hit.add(nx); cur = nx;
  }
}
const blasts = []; const blastGeo = new THREE.RingGeometry(.85, 1, 32);
function blast(x, z, r, color) {
  const m = new THREE.Mesh(blastGeo, new THREE.MeshBasicMaterial({color, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false}));
  m.rotation.x = -Math.PI / 2; m.position.set(x, .3, z); S.add(m); blasts.push({m, r, t: 0});
}
function aoeHit(x, z, r, dmg, fromKing) {
  blast(x, z, r, fromKing ? '#ffb347' : '#ff8c2e'); burst(x, .5, z, '#ffb347', 14, 5);
  for (const e of enemies.slice()) if (dist(e.x, e.z, x, z) < r + e.r) damageEnemy(e, dmg, fromKing);
}
const ftPool = [], ftLive = [];
for (let i = 0; i < 40; i++) { const d = document.createElement('div'); d.style.display = 'none'; $('floats').append(d); ftPool.push(d); }
const _v = new THREE.Vector3();
function ftext(x, y, z, text, cls = '') {
  if (typeof text === 'number' && !SND.OPT.dmgText) return;
  const d = ftPool.pop(); if (!d) return;
  d.textContent = text; d.className = cls; d.style.display = 'block'; ftLive.push({d, x, y, z, t: 0});
}
function updateFloats(dt) {
  for (let i = ftLive.length - 1; i >= 0; i--) {
    const f = ftLive[i]; f.t += dt; _v.set(f.x, f.y + f.t * 1.4, f.z).project(cam);
    f.d.style.left = (_v.x * .5 + .5) * innerWidth + 'px'; f.d.style.top = (-_v.y * .5 + .5) * innerHeight + 'px'; f.d.style.opacity = clamp(1.6 - f.t * 1.4, 0, 1);
    if (f.t > 1.1) { f.d.style.display = 'none'; ftPool.push(f.d); ftLive.splice(i, 1); }
  }
}

/* ================= Beute am Boden ================= */
const pickups = []; let vacuum = false;
function dropCoin(x, z, v) {
  const m = makeCoin(); m.position.set(x, .6, z); S.add(m);
  pickups.push({m, kind: 'coin', v, x: x + rnd(-.3, .3), z: z + rnd(-.3, .3), y: .6, vy: 3, t: 0});
}
/* Sonderstücke vom Boss: Gebiets-Boss 3 Stück, Boss-Nacht 1 Stück eines eroberten Gebiets (+ selten ein Unikat), Dungeon-Boss 1 Stück der Optik */
function bossLoot(e) {
  const out = [];
  if (phase === 'dungeon') { const ti = Math.max(0, THEMES.indexOf(DG.floor && DG.floor.th)); out.push(IT.rollSpecial(G, s => s.grp === 'd:' + ti)); }
  else if (conq) { for (let i = 0; i < 3; i++) out.push(IT.rollSpecial(G, s => s.grp === 'a:' + conq.id)); }
  else {
    const got = Object.keys(G.areas); if (got.length) out.push(IT.rollSpecial(G, s => got.some(a => s.grp === 'a:' + a)));
    if (rnd() < .15) out.push(IT.rollSpecial(G, s => s.grp === 'u'));
  }
  out.filter(Boolean).forEach((it, i) => setTimeout(() => dropItem(e.x + rnd(-1, 1), e.z + rnd(-1, 1), 0, null, it), i * 250));
}
function dropItem(x, z, boost, fav, forced) {
  const it = forced || rollItem(boost, fav), m = makeGem(RAR[it.rar][1]); m.position.set(x, .8, z); S.add(m);
  pickups.push({m, kind: 'item', it, x, z, y: .8, vy: 4, t: 0});
}
function dropRune(x, z, boost) {
  const r = IT.rollRune(boost), m = makeGem(IT.RUNES[r.t].color); m.scale.setScalar(.8 + r.tier * .3); m.position.set(x, .8, z); S.add(m);
  pickups.push({m, kind: 'rune', r, x, z, y: .8, vy: 4, t: 0});
}
function collect(p) {
  S.remove(p.m); pickups.splice(pickups.indexOf(p), 1);
  if (p.kind === 'coin') { const dg = phase === 'dungeon', v = dg ? Math.round(p.v * (1 + tal('dgcoin') / 100)) : p.v; (dg ? DG.bag : G).coins += v; SND.play('coin', .06); ftext(K.x, 2.9, K.z, '+' + v + ' 🪙', 'c'); gainXP(dg ? 'schatz' : 'winzer', v * .1); }
  else if (p.kind === 'rune') { SND.play('rune'); (phase === 'dungeon' ? DG.bag : G).runes.push(p.r); ftext(K.x, 3.2, K.z, '💎 ' + IT.runeName(p.r), ''); toast(`💎 ${IT.runeName(p.r)}`, 1500, IT.RUNES[p.r.t].color); }
  else { SND.play('item'); (phase === 'dungeon' ? DG.bag : G).items.push(p.it); const c = RAR[p.it.rar], nm = IT.itemName(p.it); ftext(K.x, 3.2, K.z, p.it.icon + ' ' + nm, ''); toast(`${p.it.icon} ${c[0]}: ${nm}`, 1800, c[1]); }
  dirty();
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.t += dt;
    if (p.t < .45) { p.vy -= 14 * dt; p.y = Math.max(.35, p.y + p.vy * dt); }
    else p.y = .45 + Math.sin(T * 4 + i) * .08;
    const d = dist(p.x, p.z, K.x, K.z);
    if (K.dead <= 0 && p.t > .35 && (vacuum || d < 3.4)) { const s = (vacuum ? 18 : 9) * dt, f = Math.min(1, s / Math.max(d, .01)); p.x += (K.x - p.x) * f; p.z += (K.z - p.z) * f; }
    if (K.dead <= 0 && d < 1) { collect(p); continue; }
    p.m.position.set(p.x, p.y, p.z); p.m.rotation.y += dt * 3;
  }
}

/* ================= Eingabe ================= */
const keys = {};
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (fighting()) { if (e.key === '1') skill(0); if (e.key === '2') skill(1); if (e.key === '3') skill(2); if (e.key === ' ' || e.key === 'Shift') doRoll(); }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
let stick = null, drawing = null; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function groundAt(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam);
  const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null;
}
const isUi = el => el !== R.domElement;
addEventListener('pointerdown', e => {
  if (isUi(e.target) || phase === 'menu' || phase === 'over') return;
  const id = e.pointerId;
  if (phase === 'day' && (mode === 'wall' || mode === 'gate' || mode === 'moat' || mode === 'erase')) { drawing = {id, lx: e.clientX, ly: e.clientY}; paintAt(e.clientX, e.clientY); return; }
  stick = {id, ox: e.clientX, oy: e.clientY, dx: 0, dz: 0, t: performance.now(), moved: 0};
  const b = $('stickbase'), k = $('stickknob'); b.style.left = k.style.left = e.clientX + 'px'; b.style.top = k.style.top = e.clientY + 'px';
});
addEventListener('pointermove', e => {
  if (drawing && e.pointerId === drawing.id) { paintStroke(e.clientX, e.clientY); return; }
  if (!stick || e.pointerId !== stick.id) return;
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy); stick.moved = Math.max(stick.moved, d);
  if (d > 10) { $('stickbase').classList.remove('hidden'); $('stickknob').classList.remove('hidden'); }
  const m = 55, k = Math.min(d, m) / Math.max(d, 1);
  $('stickknob').style.left = stick.ox + dx * k + 'px'; $('stickknob').style.top = stick.oy + dy * k + 'px';
  const mag = d < 10 ? 0 : Math.min(1, (d - 10) / 45); stick.dx = d ? dx / d * mag : 0; stick.dz = d ? dy / d * mag : 0;
});
const endPtr = e => {
  if (drawing && e.pointerId === drawing.id) { drawing = null; return; }
  if (!stick || e.pointerId !== stick.id) return;
  const tap = stick.moved < 12 && performance.now() - stick.t < 350;
  stick = null; $('stickbase').classList.add('hidden'); $('stickknob').classList.add('hidden');
  if (tap && phase === 'day') tapAt(e.clientX, e.clientY);
};
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);

/* ================= Bauen ================= */
function paintStroke(cx, cy) { // füllt die Strecke seit der letzten Berührung auf, damit schnelle Wischer keine Lücken lassen
  const d = drawing, n = Math.max(1, Math.ceil(Math.hypot(cx - d.lx, cy - d.ly) / 12));
  for (let i = 1; i <= n; i++) paintAt(d.lx + (cx - d.lx) * i / n, d.ly + (cy - d.ly) * i / n);
  d.lx = cx; d.ly = cy;
}
function paintAt(cx, cy) {
  const g = groundAt(cx, cy); if (!g) return;
  const ix = Math.round(g.x / CELL), iz = Math.round(g.z / CELL), k = wallKey(ix, iz), w = G.walls.get(k), mo = G.moats.get(k);
  const wc = WALL_COST[G.wallLv - 1];
  if (mode === 'erase') {
    if (w) { G.coins += Math.floor(wc * (w.gate ? GATE_MUL : 1) / 2); removeWall(w); burst(w.ix * CELL, .6, w.iz * CELL, '#c9a46a', 5, 3); }
    else if (mo) { G.coins += Math.floor(MOAT_COST[G.wallLv - 1] / 2); removeMoat(mo); burst(mo.ix * CELL, .3, mo.iz * CELL, '#8fd0ff', 5, 2.5); }
    return;
  }
  const x = ix * CELL, z = iz * CELL;
  if (x < ARENA.x0 + .8 || x > ARENA.x1 - .8 || z < -6 || z > ARENA.z1 - 4) return;
  if (Math.abs(x - HALL.x) < HALL.hx + 1 && Math.abs(z - HALL.z) < HALL.hz + 1.2) return;
  for (const h of houseBlockers) if (dist(x, z, h.x, h.z) < h.r + 1) return;
  for (let i = 0; i < PADS.length; i++) if (i < padLimit() && dist(x, z, PADS[i][0], PADS[i][1]) < 1.9) return;
  if (mode === 'wall' && dist(x, z, K.x, K.z) < 1.2) return;
  if (mode === 'moat') {
    if (w || mo || G.traps.some(f => dist(f.x, f.z, x, z) < 1.1)) return;
    const c = MOAT_COST[G.wallLv - 1]; if (G.coins < c) { hint('Zu wenig Münzen'); return; }
    G.coins -= c; setMoat(ix, iz); burst(x, .3, z, '#8fd0ff', 5, 2); return;
  }
  if (mo) return;
  if (mode === 'gate') {
    if (w && w.gate) return;
    const c = wc * GATE_MUL - (w ? Math.floor(wc / 2) : 0); if (G.coins < c) { hint('Zu wenig Münzen'); return; }
    G.coins -= c;
    if (w) { w.gate = true; w.hp = wmax(w); refreshWallsAround(ix, iz); } else setWall(ix, iz, Math.round(wallMax() * 1.6), true);
    burst(x, 1, z, '#ffe27a', 8, 3); return;
  }
  if (w) return;
  if (G.coins < wc) { hint('Zu wenig Münzen'); return; }
  G.coins -= wc; setWall(ix, iz, wallMax()); burst(x, .8, z, '#e6d6ac', 5, 2.5);
}
function spawnTrapObj(f) { f.obj = makeTrap(f.k); f.obj.position.set(f.x, .02, f.z); f.obj.rotation.y = (f.x * 7 + f.z * 3) % 6.28; f.cd = 0; f.pop = 0; S.add(f.obj); }
function removeTrap(f, refund) {
  const i = G.traps.indexOf(f); if (i < 0) return; G.traps.splice(i, 1); S.remove(f.obj); disposeGroup(f.obj);
  if (refund) { G.coins += Math.floor(TRAP[f.k].cost / 2); burst(f.x, .4, f.z, '#c9a46a', 6, 2); }
}
function trapTap(x, z) {
  const ex = G.traps.find(f => dist(f.x, f.z, x, z) < 1.0);
  if (ex) { removeTrap(ex, true); toast(`${TRAP[ex.k].icon} abgebaut (+${Math.floor(TRAP[ex.k].cost / 2)} 🪙)`, 1100); return; }
  const d = TRAP[trapKind];
  if (x < ARENA.x0 + 1 || x > ARENA.x1 - 1 || z < -4.5 || z > ARENA.z1 - 5) return hint('Hier kann keine Falle stehen');
  if (Math.abs(x - HALL.x) < HALL.hx + 1.2 && Math.abs(z - HALL.z) < HALL.hz + 1.4) return hint('Nicht direkt an der Halle');
  for (const h of houseBlockers) if (dist(x, z, h.x, h.z) < h.r + .9) return hint('Da steht schon etwas');
  for (let i = 0; i < PADS.length; i++) if (i < padLimit() && dist(x, z, PADS[i][0], PADS[i][1]) < 1.7) return hint('Das ist ein Bauplatz');
  const cx = Math.round(x / CELL), cz = Math.round(z / CELL); if (G.walls.has(wallKey(cx, cz)) || G.moats.has(wallKey(cx, cz))) return hint('Da ist schon etwas gebaut');
  if (G.traps.length >= trapLimit()) return hint(`Höchstens ${trapLimit()} Fallen (mehr mit größerer Halle)`);
  if (G.coins < d.cost) return hint('Zu wenig Münzen');
  G.coins -= d.cost; const f = {k: trapKind, x, z}; G.traps.push(f); spawnTrapObj(f); burst(x, .4, z, '#ffe27a', 8, 3);
}
function trapPanel() {
  const n = G.traps.length, lim = trapLimit();
  showPanel('🪤 Fallen', `Fallen liegen auf dem Boden und treffen Feinde, die darüberlaufen. ${n}/${lim} gesetzt (mehr mit größerer Halle). Wähle eine Art, dann tippe auf den Boden. Auf eine Falle tippen baut sie ab (halber Preis zurück).`,
    [...Object.entries(TRAP).map(([k, d]) => ({label: `${d.icon} ${d.name}: ${d.text}`, cost: d.cost, off: n >= lim, fn: () => { trapKind = k; closePanel(); mode = 'none'; setMode('trap'); }})), {label: 'Schließen', fn: () => { closePanel(); if (mode === 'trap') setMode('trap'); }}]);
}
function tapAt(cx, cy) {
  if (!$('panel').classList.contains('hidden')) { closePanel(); return; }
  if (mode === 'trap') { const g = groundAt(cx, cy); if (g) trapTap(g.x, g.z); return; }
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam);
  const objs = [hallObj, merchantObj, ...G.towers.filter(Boolean).map(t => t.obj.G)];
  const hits = ray.intersectObjects(objs, true);
  if (hits.length) {
    let o = hits[0].object; while (o && o.userData.tower === undefined && o !== hallObj && o !== merchantObj) o = o.parent;
    if (o === hallObj) return hallPanel();
    if (o === merchantObj) return openShop();
    if (o && o.userData.tower !== undefined) return towerPanel(o.userData.tower);
  }
  const g = groundAt(cx, cy); if (!g) return;
  for (let i = 0; i < PADS.length; i++) if (padMeshes[i].visible && dist(g.x, g.z, PADS[i][0], PADS[i][1]) < 1.7) return padPanel(i);
}
function showPanel(title, sub, btns) {
  GP.stopPreview(); const p = $('panel'); p.innerHTML = '';
  const h = document.createElement('h3'); h.textContent = title; const s = document.createElement('p'); s.textContent = sub;
  const b = document.createElement('div'); b.className = 'btns'; p.append(h, s, b);
  for (const x of btns) {
    const el = document.createElement('button'); el.innerHTML = `<span>${x.label}</span>` + (x.cost != null ? `<em>🪙 ${x.cost}</em>` : '');
    el.disabled = !!x.off || (x.cost != null && G.coins < x.cost); el.onclick = () => { x.fn(); };
    b.append(el);
  }
  p.classList.toggle('top', !$('bag').classList.contains('hidden')); p.classList.remove('hidden');
}
const closePanel = () => { GP.stopPreview(); $('panel').classList.add('hidden'); };
const gi = it => { const u = GP.iconOf(it); return u ? `<img src="${u}" alt="${it.icon}">` : it.icon; };
const tc = c => Math.max(1, Math.round(c * (1 - tal('tcost') / 100)));
function padPanel(i) {
  showPanel('Bauplatz', 'Was soll hier stehen?', Object.entries(TOWER).map(([k, d]) => ({
    label: `${d.icon} ${d.name}`, cost: tc(d.cost), fn: () => { G.coins -= tc(d.cost); addTower(i, k); closePanel(); burst(PADS[i][0], 1, PADS[i][1], '#ffe27a', 12, 3); },
  })).concat([{label: 'Abbrechen', fn: closePanel}]));
}
function towerPanel(i) {
  const t = G.towers[i], d = TOWER[t.kind], max = t.lv >= 5, st = towerStats(t);
  showPanel(`${d.icon} ${d.name} · Stufe ${t.lv}`, `Schaden ${st.dmg.toFixed(0)} · Reichweite ${d.range} · Leben ${Math.ceil(t.hp)}/${towerMax(t)}`, [
    {label: max ? 'Höchste Stufe' : `⬆ Aufwerten auf Stufe ${t.lv + 1}`, cost: max ? null : tc(d.up[t.lv - 1]), off: max, fn: () => { G.coins -= tc(d.up[t.lv - 1]); t.lv++; t.hp = towerMax(t); spawnTowerObj(i); burst(t.x, 2, t.z, '#ffe27a', 18, 4); towerPanel(i); }},
    {label: `Abreißen (+${Math.round(d.cost * .5)})`, fn: () => { G.coins += Math.round(d.cost * .5); S.remove(t.obj.G); disposeGroup(t.obj.G); G.towers[i] = null; refreshPads(); closePanel(); }},
    {label: 'Schließen', fn: closePanel}]);
}
function hallPanel() {
  const max = G.hallLv >= 3, nx = G.hallLv;
  showPanel(`🏰 Thronhalle · Stufe ${G.hallLv}`, `Leben ${Math.ceil(G.hallHp)}/${hallMax()} · Bauplätze ${padLimit()}${max ? '' : ' → ' + padLimit(nx + 1)}`, [
    {label: max ? 'Höchste Stufe' : `⬆ Ausbauen: ${padLimit(nx + 1)} Bauplätze, mehr Leben`, cost: max ? null : HALL_COST[nx], off: max, fn: () => {
      G.coins -= HALL_COST[nx]; const f = G.hallHp / hallMax(); G.hallLv++; G.hallHp = hallMax() * Math.max(f, .6); buildHall(); refreshPads(); burst(0, 3, -8, '#ffe27a', 30, 6); shake = .4; toast('🏰 Thronhalle Stufe ' + G.hallLv); closePanel();
    }},
    {label: 'Schließen', fn: closePanel}]);
}
function wallUpgrade() {
  const max = G.wallLv >= 3, nx = G.wallLv;
  showPanel(`🧱 Mauern · ${['Holzpalisade', 'Steinmauer', 'Prunkmauer'][G.wallLv - 1]}`, `Alle Mauern werden stärker und sehen anders aus. Leben pro Stück: ${wallMax()}${max ? '' : ' → ' + WALL_HP[nx]}`, [
    {label: max ? 'Höchste Stufe' : `⬆ ${['', 'Steinmauer', 'Prunkmauer'][nx]}`, cost: max ? null : WALL_UP[nx], off: max, fn: () => {
      G.coins -= WALL_UP[nx]; const old = wallMax(); G.wallLv++; for (const w of G.walls.values()) { const o = old * (w.gate ? 1.6 : 1); w.hp = Math.min(wmax(w), w.hp / o * wmax(w) + (wmax(w) - o) * .5); }
      rebuildWalls(); toast('🧱 ' + ['', 'Steinmauer', 'Prunkmauer'][G.wallLv - 1]); closePanel();
    }},
    {label: 'Schließen', fn: closePanel}]);
}
const repairCost = () => {
  let c = Math.max(0, hallMax() - G.hallHp) * .25;
  G.towers.forEach(t => { if (t) c += (towerMax(t) - t.hp) * .3; });
  for (const w of G.walls.values()) c += (wmax(w) - w.hp) * .35;
  return Math.ceil(c * (1 - tal('rep') / 100));
};
function repairAll(free) {
  G.hallHp = hallMax(); G.towers.forEach(t => { if (t) t.hp = towerMax(t); }); for (const w of G.walls.values()) w.hp = wmax(w); void free;
}

/* ================= Fertigkeiten ================= */
function nearestEnemy(x, z, maxD) {
  let b = null, bd = maxD; for (const e of enemies) { const d = dist(x, z, e.x, e.z) - e.r; if (d < bd) { bd = d; b = e; } } return b;
}
const kdmg = () => 16 * (1 + bonus().atk / 100) * (1 + .06 * Math.floor(G.wave / 3));
const critMul = () => rnd() * 100 < tal('crit') ? 1.5 + tal('critd') / 100 : 1;
const skd = () => kdmg() * (1 + tal('skdmg') / 100);
const cdMul = () => 1 - Math.min(.5, tal('cdr') / 100);
function skill(i) {
  if (!fighting() || K.dead > 0 || K.cd[i] > 0) return;
  K.cd[i] = KCD[i] * cdMul(); G.stats.skills++; SND.play('skill');
  if (i === 0) { // Rebenwirbel: Rundumschlag
    novaT = .4; aoeRing(K.x, K.z, 3.8, skd() * 3.2, '#c77dff'); shake = .25;
  } else if (i === 1) { // Fass: wird auf die dichteste Gruppe geworfen
    let best = null, bs = -1;
    for (const e of enemies) { if (dist(e.x, e.z, K.x, K.z) > 11) continue; let s = 0; for (const o of enemies) if (dist(o.x, o.z, e.x, e.z) < 3) s++; if (s > bs) { bs = s; best = e; } }
    const tx = best ? best.x : K.x + Math.sin(K.face) * 6, tz = best ? best.z : K.z + Math.cos(K.face) * 6;
    lob(K.x, 2.6, K.z, tx, tz, .7, skd() * 5, 3.2, true);
  } else { // Winzerruf: Tempo, Heilung
    K.haste = 6; K.hp = Math.min(kingMax(), K.hp + kingMax() * (.4 + tal('heal') / 100)); shoutT = .6; ftext(K.x, 3.2, K.z, '+Leben', 'g');
  }
}
function aoeRing(x, z, r, dmg, color) {
  blast(x, z, r, color); burst(x, .6, z, color, 22, 6);
  for (const e of enemies.slice()) if (dist(e.x, e.z, x, z) < r + e.r) damageEnemy(e, dmg, true);
}
function doRoll() {
  if (!fighting() || K.dead > 0 || K.roll > 0 || K.cd[3] > 0) return;
  K.cd[3] = ROLL_CD * (1 - Math.min(.6, tal('rollcd') / 100)); K.roll = .26; K.inv = .45; SND.play('roll');
  const m = Math.hypot(inp.x, inp.z); K.rdx = m > .1 ? inp.x / m : Math.sin(K.face); K.rdz = m > .1 ? inp.z / m : Math.cos(K.face);
  burst(K.x, .3, K.z, '#ffffff', 6, 2);
}
const inp = {x: 0, z: 0};

/* ================= Wellen ================= */
/* Gegnermischung der normalen Nächte: je höher die Nacht, desto mehr Sorten */
function nightMix(w) {
  const m = {imp: Math.max(.4, 3 - w * .08)};
  if (w >= 2) m.runner = Math.min(1.6, .5 + w * .06);
  if (w >= 4) { m.skel = Math.min(1.5, .3 + (w - 3) * .1); m.wolf = Math.min(1.3, .2 + (w - 3) * .08); }
  if (w >= 5) m.brute = Math.min(1.4, .2 + (w - 4) * .07);
  if (w >= 8) { m.bandit = Math.min(1.3, (w - 7) * .12); m.geist = Math.min(1.2, (w - 7) * .1); }
  if (w >= 12) m.golem = Math.min(1.2, (w - 11) * .1);
  if (w >= 18) m.troll = Math.min(1.2, (w - 17) * .09);
  return m;
}
function startWave(raid, area) {
  if (phase !== 'day') return;
  conq = area || null; if (!conq) G.wave++;
  rainOn = !conq && rnd() < .3; waveRaid = !!raid; phase = 'night'; closePanel(); mode = 'none'; setMode();
  const w = waveLv(), n = conq ? Math.min(70, 10 + conq.lvl) : Math.min(110, 6 + Math.ceil(w * 2.6)), list = [];
  for (let i = 0; i < n; i++) {
    if (conq) { list.push(AR.pickType(conq.mix)); continue; }
    list.push(AR.pickType(nightMix(w)));
  }
  if (conq || w % 5 === 0) list.push('boss');
  for (let i = list.length - 1; i > 0; i--) { const j = (rnd(0, i + 1)) | 0;[list[i], list[j]] = [list[j], list[i]]; }
  spawnQ = list; waveTotal = list.length; spawnT = 1;
  setNight(true); refreshPads(); ui();
  banner(conq ? `⚔️ ${conq.name}` : raid ? '⚠️ Überfall! Nacht ' + w : '🌙 Nacht ' + w);
  if (conq) toast(`👹 ${conq.boss} führt den Angriff an!`, 2600);
  else if (w % 5 === 0) toast('👹 Ein Boss naht!', 2200);
}
function endWave() {
  SND.play('win');
  phase = 'day'; vacuum = true; setTimeout(() => { vacuum = false; }, 2500);
  gainXP('winzer', 8 + waveLv() * 2);
  const won = conq, inc = won ? 0 : AR.mapIncome(G);
  const bonusC = Math.round(((32 + 11 * waveLv()) * (won ? 2.5 : 1) * [1.2, 1, .85][G.diff] + inc) * (1 + tal('income') / 100)); G.coins += bonusC;
  const tpGain = won ? 3 : G.wave % 5 === 0 ? 3 : 1; G.tp += tpGain; setTimeout(() => toast(`🌳 +${tpGain} Talentpunkt${tpGain > 1 ? 'e' : ''}`, 2200, '#9be37a'), 1800);
  if (!won) G.best = Math.max(G.best, G.wave);
  conq = null;
  if (won) { G.areas[won.id] = 1; G.favs = AR.favFams(G); }
  G.hallHp = Math.min(hallMax(), G.hallHp + hallMax() * .12);
  K.hp = kingMax(); K.dead = 0; kingObj.visible = true;
  setNight(false); refreshPads(); ui(); SH.restock(G); dirty(); save();
  banner(won ? `🚩 ${won.name} erobert! +${bonusC} 🪙` : `☀️ Geschafft! +${bonusC} 🪙${inc ? ` (davon ${inc} aus Gebieten)` : ''}`);
  if (won) toast(`${won.icon} ${won.name}: ${won.pads ? '+' + won.pads + ' Bauplatz · ' : ''}+${won.income} 🪙 pro Nacht · mehr ${IT.FAM[won.fam].name}-Beute`, 4200);
  raidT = G.wave >= 3 && rnd() < .35 ? 28 : -1; if (raidT > 0) toast('⚠️ Überfall in 28 Sekunden angekündigt!', 2600);
}
let raidT = -1;
const LOSE_TIPS = ['💡 Tipp: Mauern und Gräben halten Feinde lange genug auf, damit deine Türme treffen.', '💡 Tipp: Baue die Thronhalle aus, dann bekommst du mehr Bauplätze und mehr Leben.', '💡 Tipp: Der Händler hat jede Nacht neue Ausrüstung. Ausrüstung macht den König deutlich stärker.', '💡 Tipp: Talentpunkte nicht liegen lassen: im Talentbaum sind Türme und Mauern stärker auszubauen.', '💡 Tipp: Fallen auf dem Weg bremsen Gegner. Das Sprengfass räumt Gruppen auf.', '💡 Tipp: Rolle (💨) weicht Bossangriffen aus. Der rote Ring zeigt, wo es knallt.'];
function loseBattle() {
  SND.play('lose');
  G.stats.lost++; phase = 'over'; for (const e of enemies) rmEnemy(e); enemies.length = 0; spawnQ = [];
  for (const p of pickups) S.remove(p.m); pickups.length = 0;
  const lost = Math.floor(G.coins * .25); G.coins -= lost;
  G.towers.forEach(t => { if (t) t.hp = towerMax(t) * .3; });
  for (const w of G.walls.values()) w.hp = wmax(w) * .35;
  G.hallHp = hallMax() * .5; if (!conq) G.wave = Math.max(0, G.wave - 1); conq = null;
  K.hp = kingMax(); K.dead = 0; kingObj.visible = true; place(kingObj, 0, 0, -3.2, 0, 1.15); K.x = 0; K.z = -3.2;
  setNight(false); refreshPads(); save();
  const o = $('over'); o.classList.remove('hidden');
  o.innerHTML = `<h2>💀 Die Halle ist gefallen</h2><p>Die Feinde haben geplündert: <b>−${lost} 🪙</b> (25 %). Türme und Mauern sind beschädigt, die Halle hat nur noch die Hälfte ihres Lebens.</p><p>${LOSE_TIPS[(Math.random() * LOSE_TIPS.length) | 0]}</p><p>Beste Nacht bisher: <b>${G.best}</b> · Besiegte Gegner: <b>${G.kills}</b></p><div class="btns"><button class="go" id="overOk">Weiter</button></div>`;
  $('overOk').onclick = () => { o.classList.add('hidden'); phase = 'day'; ui(); };
}

/* ================= Hauptschleife ================= */
function update(dt) {
  if ((kingT -= dt) < 0) { kingT = .5; dressKing(); }
  updateRain(dt); updateBars(); SND.setMood(phase === 'dungeon' ? 'dungeon' : phase === 'night' ? 'night' : 'day');
  T += dt;
  merchantCoin.position.set(MERCHANT.x - .3, 3.5 + Math.sin(T * 2) * .12, MERCHANT.z + .2); merchantCoin.rotation.y = T * 2;
  const night = phase === 'night', dg = phase === 'dungeon', fight = night || dg;
  if (dg && DG.choice) return; // Entscheidungsfenster an der Treppe: Spiel pausiert
  // --- Eingabe
  let ix = 0, iz = 0;
  if (keys['a'] || keys['arrowleft']) ix -= 1; if (keys['d'] || keys['arrowright']) ix += 1;
  if (keys['w'] || keys['arrowup']) iz -= 1; if (keys['s'] || keys['arrowdown']) iz += 1;
  if (stick) { ix += stick.dx; iz += stick.dz; }
  const im = Math.hypot(ix, iz); if (im > 1) { ix /= im; iz /= im; } inp.x = ix; inp.z = iz;

  // --- König
  for (let i = 0; i < 4; i++) K.cd[i] = Math.max(0, K.cd[i] - dt);
  K.haste = Math.max(0, K.haste - dt); K.inv = Math.max(0, K.inv - dt); K.atkCd -= dt;
  if (K.dead > 0) { K.dead -= dt; if (dg) { if (K.dead < 2.4 && !DG.failed) { dungeonFail(); return; } } else if (K.dead <= 0) { K.hp = kingMax() * .6; K.x = 0; K.z = -4.6; K.inv = 2; kingObj.visible = true; } }
  else {
    if (fight && tal('regen') > 0) K.hp = Math.min(kingMax(), K.hp + kingMax() * tal('regen') / 100 * dt);
    const spd = 6.2 * (1 + bonus().spd / 100) * (K.haste > 0 ? 1.35 : 1);
    if (K.roll > 0) { K.roll -= dt; K.x += K.rdx * 17 * dt; K.z += K.rdz * 17 * dt; }
    else { K.x += ix * spd * dt; K.z += iz * spd * dt; if (im > .15) K.face = Math.atan2(ix, iz); }
    collide(K, .6, false);
    if (fight && K.roll <= 0) {
      const tgt = nearestEnemy(K.x, K.z, 3);
      if (tgt && K.atkCd <= 0) {
        K.atkCd = .5 / (K.haste > 0 ? 1.5 : 1); K.face = Math.atan2(tgt.x - K.x, tgt.z - K.z); slashT = .16;
        const dmg = kdmg() * critMul();
        for (const e of enemies.slice()) if (dist(e.x, e.z, tgt.x, tgt.z) < 1.5 || e === tgt) damageEnemy(e, dmg, true);
      }
    }
    kingObj.visible = !(K.inv > 0 && K.dead <= 0 && Math.floor(T * 20) % 2 && K.roll <= 0 && false);
  }
  place(kingObj, K.x, Math.abs(Math.sin(T * 12)) * (im > .1 ? .08 : 0), K.z, K.face, 1.15);
  kingObj.children[kingObj.children.length - 1].material.opacity = .55 + Math.sin(T * 5) * .2;
  kingObj.children[kingObj.children.length - 1].visible = K.dead <= 0;
  if (K.dead > 0) kingObj.visible = false;
  slashG.position.set(K.x, 0, K.z); slashG.rotation.y = K.face; slashT = Math.max(0, slashT - dt); slash.material.opacity = slashT > 0 ? slashT / .16 * .85 : 0;
  novaT = Math.max(0, novaT - dt); novaFx.position.set(K.x, .3, K.z); novaFx.scale.setScalar(.5 + (1 - novaT / .4) * 3.8); novaFx.material.opacity = novaT > 0 ? novaT / .4 * .8 : 0;
  shoutT = Math.max(0, shoutT - dt); shout.position.set(K.x, .25, K.z); shout.scale.setScalar(1 + (1 - shoutT / .6) * 3); shout.material.opacity = shoutT > 0 ? shoutT / .6 * .8 : 0;

  // --- Spawnen
  if (night && spawnQ.length) { spawnT -= dt; if (spawnT <= 0) { spawnEnemy(spawnQ.pop()); spawnT = Math.max(.12, .55 - waveLv() * .015); } }

  // --- Feinde
  for (const e of enemies) {
    e.atkCd -= dt; e.hit = Math.max(0, e.hit - dt); e.bob += dt * e.spd * 3.2; e.slow = Math.max(0, (e.slow || 0) - dt); e.stun = Math.max(0, (e.stun || 0) - dt);
    if (e.dg && !e.aggro) { // Dungeon-Monster warten, bis der König nah kommt (oder sie getroffen werden)
      if (K.dead <= 0 && (dist(e.x, e.z, K.x, K.z) < 8.5 || e.hp < e.max)) { for (const o of enemies) if (o.grp === e.grp) o.aggro = true; }
      else { e.mesh.position.set(e.x, Math.abs(Math.sin(T * 2 + e.bob)) * .05, e.z); e.mesh.scale.setScalar(e.sc * (e.hit > 0 ? 1.18 : 1)); continue; }
    }
    let tx = HALL.x, tz = HALL.z + 2.5;
    const dk = dist(e.x, e.z, K.x, K.z);
    if (K.dead <= 0 && (dg || dk < 4.5)) { tx = K.x; tz = K.z; }
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz) || 1;
    if (dk > e.r + .7 || K.dead > 0 || tx === HALL.x) { const sm = e.stun > 0 ? 0 : e.slow > 0 ? .4 : 1; e.x += dx / d * e.spd * dt * sm; e.z += dz / d * e.spd * dt * sm; }
    e.face = Math.atan2(dx, dz);
    // Abstand zu anderen
    for (const o of enemies) { if (o === e) continue; const ox = e.x - o.x, oz = e.z - o.z, dd = Math.hypot(ox, oz), m = (e.r + o.r) * .8; if (dd < m && dd > 1e-3) { const p = (m - dd) * .5; e.x += ox / dd * p; e.z += oz / dd * p; } }
    if (e.type === 'boss' && K.dead <= 0) bossNova(e, dt);
    const hit = collide(e, e.r, false);
    if (K.dead <= 0 && dk < e.r + .95 && e.atkCd <= 0) { e.atkCd = .9; if (K.inv <= 0) { const dd = e.dmg * (1 - Math.min(.6, tal('dmgred') / 100)); K.hp -= dd; K.inv = .25; SND.play('hurt', .2); ftext(K.x, 3, K.z, '-' + Math.round(dd), 'h'); shake = Math.max(shake, .15); if (K.hp <= 0) { K.dead = Math.max(2.6, 4 - tal('revive')); ftext(K.x, 3.2, K.z, 'K.O.', 'h'); burst(K.x, 1, K.z, '#6b4bd0', 18, 4); } } }
    else if (hit && e.atkCd <= 0 && (hit.kind === 'wall' || hit.kind === 'tower' || hit.kind === 'hall')) {
      e.atkCd = .9; e.lunge = .12;
      if (hit.kind === 'hall') { G.hallHp -= e.dmg; ftext(0, 3.5, -7, '-' + Math.round(e.dmg), 'h'); if (G.hallHp <= 0) { G.hallHp = 0; loseBattle(); return; } }
      else if (hit.kind === 'tower') { hit.ref.hp -= e.dmg; if (hit.ref.hp <= 0) destroyTower(hit.ref); }
      else { hit.ref.hp -= e.dmg; if (hit.ref.hp <= 0) { burst(hit.ref.ix * CELL, .8, hit.ref.iz * CELL, '#c9a46a', 8, 4); removeWall(hit.ref); } }
    }
    const sq = e.hit > 0 ? 1.18 : 1;
    e.mesh.position.set(e.x, Math.abs(Math.sin(e.bob)) * .14 * e.sc, e.z); e.mesh.rotation.y = e.face; e.mesh.scale.setScalar(e.sc * sq);
    if (e.type === 'boss' || e.type === 'brute') e.mesh.rotation.z = Math.sin(e.bob * .7) * .06;
    if (G.moats.size && G.moats.has(wallKey(Math.round(e.x / CELL), Math.round(e.z / CELL)))) {
      e.slow = Math.max(e.slow, .15); e.moatT = (e.moatT || 0) - dt;
      if (e.moatT <= 0) { e.moatT = .5; damageEnemy(e, (2 + 2 * G.wallLv) * (1 + .07 * waveLv()) * (1 + bonus().tower / 100), false); }
    }
  }
  for (const w of G.walls.values()) if (w.gate && w.mesh) {
    const near = K.dead <= 0 && dist(K.x, K.z, w.ix * CELL, w.iz * CELL) < 2.4; w.open = (w.open || 0) + ((near ? 1 : 0) - (w.open || 0)) * Math.min(1, dt * 8);
    for (const c of w.mesh.children) if (c.name === 'piv') c.scale.x = 1 - .88 * w.open;
  }

  for (const a of world.anim) a.rotation.z -= dt * .7; // Mühlenflügel
  // --- Türme
  const tb = 1 + bonus().tower / 100;
  G.towers.forEach(t => {
    if (!t) return; t.cd -= dt; const st = towerStats(t);
    const tgt = nearestEnemy(t.x, t.z, st.range);
    if (t.pop > 0) { t.pop = Math.max(0, t.pop - dt * 3); t.obj.G.scale.setScalar(TOWER_SC * (1 + Math.sin(t.pop * 3.14) * .12)); }
    if (t.kind === 'zap') t.obj.head.rotation.y += dt * (tgt && night ? 5 : 1.2);
    if (!tgt || !night) return;
    t.obj.head.rotation.y = t.kind === 'bolt' ? Math.atan2(tgt.x - t.x, tgt.z - t.z) : t.obj.head.rotation.y;
    if (t.kind === 'cata') t.obj.head.rotation.y = Math.atan2(tgt.x - t.x, tgt.z - t.z) - Math.PI;
    if (t.cd > 0) return; t.cd = st.cd;
    if (t.kind === 'bolt') { tracer(t.x, t.obj.topY, t.z, tgt.x, 1, tgt.z, t.lv >= 5 ? '#8ff0ff' : '#fff6c8'); damageEnemy(tgt, st.dmg * tb, false); }
    else if (t.kind === 'zap') { zapChain(t, tgt, st.dmg * tb); SND.play('zap', .15); }
    else { lob(t.x, t.obj.topY, t.z, tgt.x, tgt.z, .8, st.dmg * tb, 2.1 + .15 * t.lv, false); SND.play('shoot', .12); }
  });

  // --- Fallen
  if (night && G.traps.length) {
    const lvl = waveLv(), ttb = 1 + bonus().tower / 100;
    for (const f of G.traps.slice()) {
      if (f.pop > 0) { f.pop = Math.max(0, f.pop - dt * 4); f.obj.scale.y = 1 + f.pop * .8; }
      if (f.k === 'tar') { for (const e of enemies) if (dist(e.x, e.z, f.x, f.z) < 1.5 + e.r * .5) e.slow = .2; }
      else if (f.k === 'spike') {
        f.cd -= dt; if (f.cd > 0) continue;
        const hit = enemies.filter(e => dist(e.x, e.z, f.x, f.z) < .95 + e.r * .5); if (!hit.length) continue;
        f.cd = 1; f.pop = 1; G.stats.traps++; burst(f.x, .4, f.z, '#dfe5f2', 5, 2);
        for (const e of hit) damageEnemy(e, 22 * (1 + .07 * lvl) * ttb, false);
      } else if (enemies.some(e => dist(e.x, e.z, f.x, f.z) < 1.1 + e.r * .5)) {
        G.stats.traps++; removeTrap(f, false); shake = Math.max(shake, .3); aoeHit(f.x, f.z, 3.2, 110 * (1 + .12 * lvl) * ttb, false);
      }
    }
  }

  // --- Projektile
  for (let i = lobs.length - 1; i >= 0; i--) {
    const l = lobs[i]; l.t += dt; const p = Math.min(1, l.t / l.dur);
    l.m.position.set(l.x0 + (l.x1 - l.x0) * p, l.y0 + (0.3 - l.y0) * p + Math.sin(p * Math.PI) * 4.5, l.z0 + (l.z1 - l.z0) * p); l.m.rotation.x += dt * 9;
    if (p >= 1) { S.remove(l.m); lobs.splice(i, 1); aoeHit(l.x1, l.z1, l.aoe, l.dmg, l.fromKing); shake = Math.max(shake, .12); }
  }
  for (let i = bolts.length - 1; i >= 0; i--) { bolts[i].life -= dt; if (bolts[i].life <= 0) { S.remove(bolts[i].m); bolts.splice(i, 1); } }
  for (let i = tracers.length - 1; i >= 0; i--) { const q = tracers[i]; q.t += dt * 9; q.m.position.lerpVectors(q.a, q.b, Math.min(1, q.t)); if (q.t >= 1) { S.remove(q.m); q.m.material.dispose(); tracers.splice(i, 1); } }
  for (let i = blasts.length - 1; i >= 0; i--) { const b = blasts[i]; b.t += dt * 3.2; b.m.scale.setScalar(b.r * Math.min(1, b.t)); b.m.material.opacity = Math.max(0, .9 - b.t); if (b.t >= 1) { S.remove(b.m); b.m.material.dispose(); blasts.splice(i, 1); } }
  for (const p of parts) if (p.life > 0) { p.life -= dt; p.vy -= 14 * dt; p.m.position.x += p.vx * dt; p.m.position.z += p.vz * dt; p.m.position.y = Math.max(.05, p.m.position.y + p.vy * dt); if (p.life <= 0) p.m.visible = false; }

  updatePickups(dt);
  if (dg) dungeonTick(dt);
  // --- Wellenende / Überfall
  if (night && !spawnQ.length && !enemies.length && phase === 'night') endWave();
  if (phase === 'day' && raidT > 0) { raidT -= dt; if (raidT <= 0) { raidT = -1; startWave(true); } }
}
function towerStats(t) {
  const d = TOWER[t.kind], f = 1 + .55 * (t.lv - 1);
  return {dmg: d.dmg * f, range: (d.range + (t.kind === 'cata' ? 0 : .25 * (t.lv - 1))) * (1 + tal('range') / 100), cd: d.cd / (1 + .1 * (t.lv - 1)) / (1 + tal('tcd') / 100)};
}
function destroyTower(t) {
  const i = G.towers.indexOf(t); if (i < 0) return;
  burst(t.x, 1.5, t.z, '#a98561', 20, 5); shake = .3; S.remove(t.obj.G); disposeGroup(t.obj.G); G.towers[i] = null; refreshPads(); toast('💥 Ein Turm ist zerstört!');
}

/* ================= Tag / Nacht, Kamera ================= */
function setNight(n) {
  hemi.color.set(n ? 0x8d86ff : 0xdcefff); hemi.groundColor.set(n ? 0x452a55 : 0x7a8a55); hemi.intensity = n ? 1.0 : 1.7;
  sun.color.set(n ? 0xff9e6b : 0xfff0d0); sun.intensity = n ? 1.15 : 2.3; lamps.forEach(p => p.intensity = n ? 24 : 0);
  S.background = new THREE.Color(n ? '#2a1c45' : '#9fd3e8');
}
const look = new THREE.Vector3(0, 0, 4);
function aimCam(dt) {
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  const half = Math.tan(cam.fov * Math.PI / 360), W = (phase === 'night' ? 23 : 25) + (DG.floor && (phase === 'dungeon' || phase === 'over') ? -9 : 0), d = Math.max(W / 2 / (half * cam.aspect), 34);
  let tz = phase === 'night' ? clamp(K.z + 4, 4, 17) : clamp(K.z * .3 + 7, 5, 11), tx = clamp(K.x * .4, -2, 2);
  if (DG.floor && (phase === 'dungeon' || phase === 'over')) {
    tx = clamp(K.x, DX - DG.w / 2 + 5, DX + DG.w / 2 - 5); tz = clamp(K.z - 3, -DG.d / 2 + 6, DG.d / 2 - 6);
    if (snapCam) { look.set(tx, 0, tz); snapCam = false; }
  }
  look.x += (tx - look.x) * Math.min(1, dt * 4); look.z += (tz - look.z) * Math.min(1, dt * 4);
  const el = 1.0, sx = shake > 0 ? rnd(-1, 1) * shake : 0, sz = shake > 0 ? rnd(-1, 1) * shake : 0; shake = Math.max(0, shake - dt * 1.6);
  cam.position.set(look.x + sx, Math.sin(el) * d, look.z + Math.cos(el) * d + sz); cam.lookAt(look.x, 0, look.z);
  sun.position.set(K.x - 14, 28, K.z + 12); sun.target.position.set(K.x, 0, K.z); sun.target.updateMatrixWorld();
}
addEventListener('resize', () => { R.setSize(innerWidth, innerHeight); });

/* ================= Dungeon ================= */
const DG = {depth: 1, w: 0, d: 0, floor: null, blockers: [], chests: [], bag: {coins: 0, items: [], runes: []}, left: 0, total: 0, locked: true, choice: false, asked: false, failed: false, barrierZ: 0, stairs: null, barrier: null, boss: false};
const dgLights = [0, 1, 2].map(() => { const p = new THREE.PointLight(0xffa060, 0, 26, 1.3); S.add(p); return p; });
const dgTorch = new THREE.PointLight(0xffd9a0, 0, 12, 1.6); S.add(dgTorch);
let snapCam = false;
function setDungeonLook(on, th) {
  if (!on) { setNight(false); dgLights.forEach(l => { l.intensity = 0; }); dgTorch.intensity = 0; return; }
  hemi.color.set(0x8c86b8); hemi.groundColor.set(0x2a2238); hemi.intensity = 1.1;
  sun.color.set(th.light); sun.intensity = .8; lamps.forEach(p => { p.intensity = 0; });
  S.background = new THREE.Color(th.sky);
  dgLights.forEach(l => { l.color.set(th.light); l.intensity = 40; }); dgTorch.intensity = 22;
}
function startFloor(depth) {
  if (DG.floor) { S.remove(DG.floor.group); disposeGroup(DG.floor.group); }
  for (const e of enemies) rmEnemy(e); enemies.length = 0;
  for (const p of pickups) S.remove(p.m); pickups.length = 0; vacuum = false;
  const f = buildFloor(depth); S.add(f.group); DG.floor = f;
  Object.assign(DG, {depth, w: f.w, d: f.d, blockers: f.blockers, chests: f.chests, barrierZ: f.barrierZ, stairs: f.stairs, barrier: f.barrier, boss: f.boss, locked: true, asked: false, choice: false});
  dgLights.forEach((l, i) => l.position.set(...f.lights[i]));
  setDungeonLook(true, f.th);
  K.x = f.spawn.x; K.z = f.spawn.z; K.face = Math.PI; K.roll = 0; K.inv = 1.2; snapCam = true;
  const hm = (1 + .2 * (depth - 1)) * [.75, 1, 1.5][G.diff], dm = (1 + .09 * (depth - 1)) * [.7, 1, 1.4][G.diff], mods = {hp: hm, dmg: dm};
  const pick = () => { const r = rnd(); return depth >= 6 && r < .12 ? 'brute' : depth >= 4 && r < .24 ? 'golem' : depth >= 3 && r < .42 ? 'runner' : r < .75 ? 'skel' : 'imp'; };
  let n = 0;
  f.groups.forEach((g, gi) => {
    const cnt = Math.min(6, 2 + ((rnd(0, 2.6 + depth * .12)) | 0));
    for (let i = 0; i < cnt; i++) { const a = rnd(0, 6.28), rr = rnd(.4, 1.8); spawnEnemy(pick(), {x: g.x + Math.cos(a) * rr, z: g.z + Math.sin(a) * rr, grp: gi + 1}, mods); n++; }
  });
  if (f.boss) {
    spawnEnemy('boss', {x: DX, z: -f.d / 2 + 9, grp: 99}, {hp: hm * 1.2, dmg: dm}); n++;
    for (let i = 0; i < 6; i++) { spawnEnemy(i % 2 ? 'golem' : 'skel', {x: DX + rnd(-6, 6), z: -f.d / 2 + 11 + rnd(-1.5, 1.5), grp: 99}, mods); n++; }
  }
  DG.left = DG.total = n;
  toast(`🕳️ ${f.th.name} · Ebene ${depth}${f.boss ? ' · BOSS!' : ''}`, 2400);
}
function enterDungeon(depth) {
  closePanel(); mode = 'none'; setMode(); $('over').classList.add('hidden');
  DG.bag = {coins: 0, items: [], runes: []}; DG.failed = false; DG.floor = null; phase = 'dungeon';
  K.hp = kingMax(); K.dead = 0; K.cd = [0, 0, 0, 0]; kingObj.visible = true;
  startFloor(depth); ui(); refreshPads();
}
function exitDungeon(success) {
  closePanel(); $('over').classList.add('hidden');
  const b = DG.bag;
  if (success) { G.coins += b.coins; G.items.push(...b.items); G.runes.push(...b.runes); dirty(); }
  for (const e of enemies) rmEnemy(e); enemies.length = 0;
  for (const p of pickups) S.remove(p.m); pickups.length = 0; vacuum = false;
  if (DG.floor) { S.remove(DG.floor.group); disposeGroup(DG.floor.group); DG.floor = null; }
  phase = 'day'; setDungeonLook(false);
  K.x = 0; K.z = -3.2; K.hp = kingMax(); K.dead = 0; K.roll = 0; K.face = 0; kingObj.visible = true;
  look.set(0, 0, 4); DG.choice = false; DG.bag = {coins: 0, items: [], runes: []};
  ui(); save();
  if (success) toast(`🏠 Beute gesichert: 🪙 ${b.coins} · ${b.items.length} Items · ${b.runes.length} Runen`, 3400);
}
function dungeonFail() {
  DG.failed = true; const b = DG.bag, o = $('over'); o.classList.remove('hidden');
  const keepC = Math.floor(b.coins * Math.min(.8, tal('keep') / 100)); G.coins += keepC;
  o.innerHTML = `<h2>💀 Im Dungeon gefallen</h2><p>Ebene ${DG.depth}. Deine unversicherte Beute ist verloren: <b>🪙 ${b.coins}</b>, <b>${b.items.length} Items</b> und <b>${b.runes.length} Runen</b>.${keepC ? ` Dein Notgroschen rettet <b>🪙 ${keepC}</b>.` : ''}</p><p>Beim nächsten Mal rechtzeitig an der Treppe sichern!</p><div class="btns"><button class="go" id="dgOk">Heimkehren</button></div>`;
  $('dgOk').onclick = () => exitDungeon(false); phase = 'over';
}
function dungeonChoice() {
  DG.choice = true; const b = DG.bag, nx = DG.depth + 1, heal = Math.round(kingMax() * .3);
  showPanel(`✅ Ebene ${DG.depth} geschafft`, `Unversicherte Beute: 🪙 ${b.coins}, ${b.items.length} Items, ${b.runes.length} Runen. Stirbst du weiter unten, ist sie weg. Leben ${Math.ceil(K.hp)}/${kingMax()}.`, [
    {label: `⬇ Tiefer: Ebene ${nx}${nx % 5 === 0 ? ' (BOSS)' : ''}`, fn: () => { closePanel(); DG.choice = false; K.hp = Math.min(kingMax(), K.hp + heal); startFloor(nx); }},
    {label: '🏠 Beute sichern und heimkehren', fn: () => exitDungeon(true)},
    {label: 'Noch umsehen', fn: () => { closePanel(); DG.choice = false; }}]);
}
function dungeonTick(dt) {
  dgTorch.position.set(K.x, 3.2, K.z + 1);
  DG.barrier.visible = DG.locked; DG.barrier.material.opacity = .3 + Math.sin(T * 4) * .08;
  for (const c of DG.chests) {
    if (!c.open && K.dead <= 0 && dist(K.x, K.z, c.x, c.z) < 1.8) {
      c.open = true; gainXP('schatz', 15 + DG.depth * 2); const n = 3 + ((rnd(0, 3)) | 0);
      for (let i = 0; i < n; i++) dropCoin(c.x + rnd(-.8, .8), c.z + rnd(.5, 1.3), Math.round((6 + DG.depth * 4) * rnd(.8, 1.3) * (1 + bonus().coin / 100)));
      if (rnd() < .7) dropItem(c.x, c.z + 1, DG.depth * 1.5 + 2);
      if (rnd() < .1) { const ti = Math.max(0, THEMES.indexOf(DG.floor && DG.floor.th)), sp = IT.rollSpecial(G, s => s.grp === 'd:' + ti); if (sp) dropItem(c.x + .5, c.z + 1.4, 0, null, sp); }
      if (rnd() < .45) dropRune(c.x + .6, c.z + 1, DG.depth);
      burst(c.x, 1, c.z, '#ffe27a', 14, 4); toast('🎁 Truhe geöffnet!', 1300);
    }
    if (c.open && c.t < 1) { c.t = Math.min(1, c.t + dt * 2.5); c.lid.rotation.x = -c.t * 1.9; }
  }
  if (DG.locked && !enemies.length) {
    DG.locked = false; vacuum = true; setTimeout(() => { vacuum = false; }, 3000); G.dgBest = Math.max(G.dgBest, DG.depth); gainXP('schatz', 10 + DG.depth * 3); G.tp++; setTimeout(() => toast('🌳 +1 Talentpunkt', 1800, '#9be37a'), 1500);
    banner(`✅ Ebene ${DG.depth} geschafft – zur Treppe!`);
  }
  if (!DG.locked && K.dead <= 0) {
    const d = dist(K.x, K.z, DG.stairs.x, DG.stairs.z + 1.4);
    if (d > 4.8) DG.asked = false; else if (d < 2.4 && !DG.asked) { DG.asked = true; dungeonChoice(); }
  }
}
function dungeonPanel() {
  const opts = [{label: '🕳️ Ebene 1 betreten', fn: () => enterDungeon(1)}];
  for (let n = 6; n <= G.dgBest + 1; n += 5) opts.push({label: `⏩ Ab Ebene ${n} starten`, fn: () => enterDungeon(n)});
  opts.push({label: 'Abbrechen', fn: closePanel});
  showPanel('🕳️ Dungeon', `Zufällige Ebenen voller Monster und Truhen, alle 5 Ebenen ein Boss. Die Beute gehört dir erst, wenn du sie an der Treppe sicherst. Stirbst du, ist sie weg. Tiefste geschaffte Ebene: ${G.dgBest}.`, opts);
}

/* ================= Oberfläche ================= */
let lastUi = '';
function toast(text, ms = 1600, color) {
  const b = $('banner'); b.innerHTML = ''; const d = document.createElement('div'); d.textContent = text; if (color) d.style.color = color; b.append(d);
  clearTimeout(toast.t); toast.t = setTimeout(() => { b.innerHTML = ''; }, ms);
}
const banner = t => toast(t, 2000);
let hintT = 0;
function hint(t) { $('hint').textContent = t; hintT = 2; }
function setMode(m) {
  if (m !== undefined) mode = mode === m ? 'none' : m;
  const wm = mode === 'wall' || mode === 'gate' || mode === 'moat';
  $('wallsub').classList.toggle('hidden', !wm); $('hint').style.bottom = wm ? 'calc(200px + var(--sab))' : '';
  for (const [id, m] of [['cWall', 'wall'], ['cGate', 'gate'], ['cMoat', 'moat']]) $(id).classList.toggle('on', mode === m);
  $('bWall').classList.toggle('on', wm); $('bErase').classList.toggle('on', mode === 'erase'); $('bTrap').classList.toggle('on', mode === 'trap');
  hint(mode === 'wall' ? `Mit dem Finger ziehen: Mauer bauen (🪙 ${WALL_COST[G.wallLv - 1]} pro Stück)` : mode === 'gate' ? `🚪 Tor setzen (🪙 ${WALL_COST[G.wallLv - 1] * GATE_MUL}): auch auf eine Mauer tippen. Der König läuft durch, Feinde nicht.` : mode === 'moat' ? `🌊 Graben ziehen (🪙 ${MOAT_COST[G.wallLv - 1]} pro Stück): bremst und verletzt Feinde.` : mode === 'erase' ? 'Mit dem Finger über Mauern ziehen: abreißen' : mode === 'trap' ? `${TRAP[trapKind].icon} ${TRAP[trapKind].name}: auf den Boden tippen (🪙 ${TRAP[trapKind].cost}). Falle antippen = abbauen.` : '');
  if (mode !== 'none') hintT = 99;
}
function ui() {
  const day = phase === 'day';
  $('bBook').classList.toggle('hidden', !day); $('bTrap').classList.toggle('hidden', !day);
  $('dayui').classList.toggle('hidden', !day); $('fightui').classList.toggle('hidden', !fighting());
  $('wave').textContent = phase === 'dungeon' ? `Ebene ${DG.depth}` : phase === 'night' ? (conq ? `⚔️ ${conq.name}` : `Nacht ${G.wave}`) : `Tag ${G.wave + 1}`;
  refreshPads();
}
const miniC = $('mini'), miniX = miniC.getContext('2d');
function drawMini() {
  const on = phase === 'dungeon' && DG.floor; miniC.style.display = on ? 'block' : 'none'; if (!on) return;
  const W = DG.w, D = DG.d, cw = 64, ch = Math.round(cw * D / W); if (miniC.height !== ch) { miniC.height = ch; miniC.style.height = ch + 'px'; }
  const px = x => (x - (DX - W / 2)) / W * cw, pz = z => (z + D / 2) / D * ch, c = miniX;
  c.clearRect(0, 0, cw, ch); c.fillStyle = '#2a2040'; c.fillRect(0, 0, cw, ch);
  c.fillStyle = DG.locked ? '#ff6a6a' : '#6fe38a'; c.fillRect(px(DX) - 6, pz(-D / 2 + 2.2), 12, 3); // Treppe / Sperre
  for (const ch2 of DG.chests) { c.fillStyle = ch2.open ? '#6a5a3a' : '#ffd23f'; c.fillRect(px(ch2.x) - 2, pz(ch2.z) - 2, 4, 4); }
  c.fillStyle = '#ff5a4a'; for (const e of enemies) c.fillRect(px(e.x) - 1.5, pz(e.z) - 1.5, e.type === 'boss' ? 5 : 3, e.type === 'boss' ? 5 : 3);
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(px(K.x), pz(K.z), 3, 0, 6.3); c.fill();
}
function hud() {
  drawMini();
  $('coins').textContent = '🪙 ' + Math.floor(G.coins);
  if (phase !== 'dungeon') { const hp = G.hallHp / hallMax(); $('hallbar').firstElementChild.style.width = clamp(hp, 0, 1) * 100 + '%'; $('hallbar').lastElementChild.textContent = `Thronhalle ${Math.ceil(G.hallHp)}/${hallMax()}`; }
  const kp = K.hp / kingMax(); $('kingbar').firstElementChild.style.width = clamp(kp, 0, 1) * 100 + '%'; $('kingbar').lastElementChild.textContent = K.dead > 0 ? `K.O. ${Math.ceil(K.dead)}` : `König ${Math.ceil(K.hp)}/${kingMax()}`;
  const boss = enemies.find(e => e.type === 'boss'); $('bossbar').classList.toggle('hidden', !boss); if (boss) $('bossbar').lastElementChild.textContent = boss.bname ? '👑 ' + boss.bname : 'Boss'; if (boss) $('bossbar').firstElementChild.style.width = clamp(boss.hp / boss.max, 0, 1) * 100 + '%';
  if (phase === 'dungeon') {
    const done = DG.total ? 1 - DG.left / DG.total : 0, b = DG.bag;
    $('hallbar').firstElementChild.style.width = clamp(done, 0, 1) * 100 + '%';
    $('hallbar').lastElementChild.textContent = `${DG.floor ? DG.floor.th.name : 'Dungeon'} · Ebene ${DG.depth} · ${DG.locked ? DG.left + ' Monster' : 'Treppe frei'} · Beute 🪙${b.coins} ${b.items.length}📦 ${b.runes.length}💎`;
    $('wave').textContent = `Ebene ${DG.depth}`;
  }
  if (fighting()) {
    ['s1', 's2', 's3', 'roll'].forEach((id, i) => {
      const b = $(id); let c = b.querySelector('.cd'); const cd = K.cd[i];
      if (cd > 0) { if (!c) { c = document.createElement('div'); c.className = 'cd'; b.append(c); } c.textContent = Math.ceil(cd); } else if (c) c.remove();
    });
    if (phase === 'night') $('wave').textContent = `${conq ? '⚔️ ' + conq.name : 'Nacht ' + G.wave} · ${enemies.length + spawnQ.length} übrig`;
  }
  if (phase === 'day') {
    $('bRepair').disabled = repairCost() === 0 || G.coins < Math.min(repairCost(), 1);
    $('bRepair').lastChild.textContent = repairCost() ? `Reparatur ${repairCost()}🪙` : 'Alles heil';
    $('bWave').textContent = raidT > 0 ? `⚠️ Überfall in ${Math.ceil(raidT)} s – Jetzt starten` : `▶ Nacht ${G.wave + 1} starten · ${Math.min(110, 6 + Math.ceil((G.wave + 1) * 2.6))} Feinde${(G.wave + 1) % 5 === 0 ? ' + 👑 Boss' : ''}`;
    $('bWave').classList.toggle('red', raidT > 0);
  }
  if (hintT > 0 && hintT < 90) { hintT -= 1 / 60; if (hintT <= 0) $('hint').textContent = ''; }
}
$('bWave').onclick = () => startWave(false);
$('bDungeon').onclick = () => { mode = 'none'; setMode(); dungeonPanel(); };
$('bWall').onclick = () => { closePanel(); if (mode === 'wall' && G.wallLv < 3) { setMode('wall'); wallUpgrade(); return; } setMode('wall'); };
$('bWall').addEventListener('contextmenu', e => { e.preventDefault(); wallUpgrade(); });
$('bErase').onclick = () => { closePanel(); setMode('erase'); };
for (const [id, m] of [['cWall', 'wall'], ['cGate', 'gate'], ['cMoat', 'moat']]) $(id).onclick = () => { closePanel(); mode = m; setMode(); };
$('bTrap').onclick = () => { closePanel(); if (mode === 'trap') { setMode('trap'); return; } trapPanel(); };
$('bHall').onclick = () => { setMode('none'); hallPanel(); };
$('bRepair').onclick = () => { const c = repairCost(); if (c && G.coins >= c) { G.coins -= c; repairAll(); toast('🔧 Alles repariert'); } else if (c) { const part = Math.floor(G.coins); if (part > 0) { repairAll(); G.coins -= part; toast('🔧 Teilweise repariert'); } } };
$('s1').onclick = () => skill(0); $('s2').onclick = () => skill(1); $('s3').onclick = () => skill(2); $('roll').onclick = doRoll;
$('speed').onclick = () => { speedMul = speedMul === 1 ? 2 : speedMul === 2 ? 3 : 1; $('speed').textContent = `⏩ ×${speedMul}`; };
for (const id of ['s1', 's2', 's3', 'roll']) $(id).addEventListener('pointerdown', e => e.stopPropagation());

/* ================= Rüstkammer: Ausrüstung, Runen, Sets, Schmiede, Fusion ================= */
let bagTab = 'items', pickFuse = null, bagSort = 'power';
const SORTS = {power: ['⚡ Kraft', (a, c) => IT.itemPower(c) - IT.itemPower(a)], rar: ['💠 Seltenheit', (a, c) => c.rar - a.rar || IT.itemPower(c) - IT.itemPower(a)], slot: ['🧩 Platz', (a, c) => IT.SLOTS.findIndex(x => x[0] === a.slot) - IT.SLOTS.findIndex(x => x[0] === c.slot) || IT.itemPower(c) - IT.itemPower(a)], neu: ['🆕 Neueste', (a, c) => c.id - a.id]};
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
function openBag(tab) {
  if (tab) bagTab = tab; dirty();
  const root = $('bag'), eq = equipped(), b = bonus(), counts = IT.setCounts(eq);
  root.classList.remove('hidden'); $('bagclose').classList.remove('hidden'); root.innerHTML = '';
  root.append(el('h2', '', '⚒️ Rüstkammer'));
  root.append(el('p', '', `Angriff +${b.atk.toFixed(0)}% · Leben +${b.hp.toFixed(0)}% · Tempo +${b.spd.toFixed(0)}% · Münzen +${b.coin.toFixed(0)}% · Turmschaden +${b.tower.toFixed(0)}% · Lebensraub ${b.steal.toFixed(1)}%`));
  const tabs = el('div', 'tabs');
  for (const [id, label] of [['items', `Ausrüstung (${G.items.length})`], ['runes', `Runen (${G.runes.length})`], ['sets', 'Sets']]) {
    const t = el('button', bagTab === id ? 'on' : '', label); t.onclick = () => { pickFuse = null; closePanel(); openBag(id); }; tabs.append(t);
  }
  root.append(tabs);
  const list = el('div', 'list'); root.append(list);
  if (bagTab === 'items') {
    let items = G.items.slice().sort(SORTS[bagSort][1]);
    if (G.items.length > 3 && !pickFuse) { const sb = el('button', '', `Sortiert nach: ${SORTS[bagSort][0]} (tippen zum Wechseln)`); sb.onclick = () => { const ks = Object.keys(SORTS); bagSort = ks[(ks.indexOf(bagSort) + 1) % ks.length]; openBag(); }; list.append(sb); }
    if (pickFuse) {
      const cancel = el('button', 'red', '✕ Verschmelzen abbrechen'); cancel.onclick = () => { pickFuse = null; openBag(); }; list.append(cancel);
      list.append(el('p', '', `Wähle den Partner für <b>${IT.itemName(pickFuse.a)}</b>:`));
      items = items.filter(x => IT.canFuse(pickFuse.a, x));
    }
    if (!items.length) list.append(el('p', '', pickFuse ? 'Kein passender Partner (Teile mit 3 Fusionen gehen nicht mehr).' : 'Noch nichts gefunden. Besiege Feinde und erkunde Dungeons, dort fällt Beute.'));
    for (const it of items) {
      const worn = eq[it.slot] === it, row = el('div', 'it'), cols = it.fams.map(f => IT.FAM[f].color);
      row.style.setProperty('--r', RAR[it.rar][1]);
      if (cols.length > 1) row.style.borderImage = `linear-gradient(90deg,${cols.join(',')}) 1`;
      const dots = it.fams.map(f => `<i style="background:${IT.FAM[f].color}"></i>${IT.FAM[f].name}`).join(' + ');
      row.innerHTML = `<div class="ic">${gi(it)}</div><div><b>${it.fav ? '⭐ ' : ''}${IT.itemName(it)}${it.lvl ? ` <span class="lv">+${it.lvl}</span>` : ''}</b><small>${IT.itemText(it)}</small><small>${dots} ${it.sockets ? '· 💎' + it.runes.length + '/' + it.sockets : ''}${it.fus ? ' · ✨ verschmolzen' : ''}</small></div><div class="tag">${RAR[it.rar][0]}<br>${worn ? '✔ getragen' : ''}</div>`;
      row.onclick = () => { if (pickFuse) fuseConfirm(pickFuse.a, it); else itemPanel(it); };
      list.append(row);
    }
  } else if (bagTab === 'runes') {
    list.append(el('p', '', 'Runen steckst du in Sockel von Ausrüstung. Je 3 gleiche Runen werden zu einer stärkeren verschmolzen. Runen fallen vor allem in Dungeons und bei Bossen.'));
    const groups = {};
    for (const r of G.runes) { const k = r.t + ':' + r.tier; (groups[k] = groups[k] || {r, n: 0}).n++; }
    const keys = Object.keys(groups).sort();
    if (!keys.length) list.append(el('p', '', 'Noch keine Runen.'));
    for (const k of keys) {
      const {r, n} = groups[k], v = IT.runeValue(r), row = el('div', 'it'); row.style.setProperty('--r', IT.RUNES[r.t].color);
      row.innerHTML = `<div class="ic" style="color:${IT.RUNES[r.t].color}">💎</div><div><b>${IT.runeName(r)} × ${n}</b><small>+${v.v}% ${IT.ABIL[v.k][0]} im Sockel</small></div>`;
      if (n >= 3 && r.tier < 2) { const bt = el('button', '', `3→1 · 🪙${IT.mergeCost(r.tier)}`); bt.disabled = G.coins < IT.mergeCost(r.tier); bt.onclick = () => { if (IT.mergeRunes(G, r.t, r.tier)) { gainXP('alch', 20 * (r.tier + 1)); toast('💎 Stärkere Rune!', 1300); openBag(); } }; row.append(bt); }
      list.append(row);
    }
  } else {
    list.append(el('p', '', 'Jede Familie ist ein Set. Trage 2, 4 oder 6 Teile derselben Familie für Boni. Verschmolzene Teile zählen für alle ihre Familien.'));
    for (const [f, d] of Object.entries(IT.FAM)) {
      const n = counts[f] || 0, row = el('div', 'it'); row.style.setProperty('--r', d.color);
      const lines = [2, 4, 6].map(t => `<small style="opacity:${n >= t ? 1 : .5}">${n >= t ? '✔' : '○'} ${t} Teile: ${IT.setText(d.set[t])}</small>`).join('');
      row.innerHTML = `<div class="ic" style="color:${d.color}">⬤</div><div><b>${d.name}</b>${lines}</div><div class="tag">${n}/6 getragen</div>`;
      list.append(row);
    }
  }
}
function refreshBag() { dirty(); openBag(); }
const sellFor = it => Math.round(IT.sellPrice(it) * (1 + tal('sell') / 100));
function itemPanel(it) {
  const eq = equipped(), worn = eq[it.slot] === it, max = it.lvl >= IT.MAX_LV, ch = Math.round(IT.forgeChance(it) * 100);
  const fam = it.fams.length ? it.fams.map(f => IT.FAM[f].name).join(' + ') : 'ohne Familie';
  const cur = eq[it.slot], dl = cur && cur !== it ? Math.round(IT.itemPower(it) - IT.itemPower(cur)) : null, cmp = dl === null ? '' : `\nGegenüber dem getragenen Teil: ${dl > 0 ? '▲ +' + dl + ' besser' : dl < 0 ? '▼ ' + dl + ' schlechter' : '＝ gleich stark'}`;
  showPanel(`${it.fav ? '⭐ ' : ''}${it.icon} ${IT.itemName(it)}${it.lvl ? ' +' + it.lvl : ''}`, `${it.sp ? '⭐ Sonderstück · ' + CAT.specialById[it.sp].gname.slice(2) + ' · ' : ''}${RAR[it.rar][0]} · ${fam}\n${IT.itemText(it)}\nSockel ${it.runes.length}/${it.sockets} · Fusionen ${it.fus}/${IT.MAX_FUS}${cmp}`, [
    {label: worn ? '✔ wird getragen' : 'Tragen', off: worn, fn: () => { G.worn[it.slot] = it.id; refreshBag(); itemPanel(it); }},
    {label: max ? '⚒ Höchste Schmiedestufe' : `⚒ Aufwerten auf +${it.lvl + 1} (${ch} %)`, cost: max ? null : IT.forgeCost(it), off: max, fn: () => { const r = IT.forge(G, it); if (r.ok) gainXP('schmied', 6 + it.rar * 3 + (r.win ? 4 : 0)); toast((r.win ? '🔨 ' : '💥 ') + r.msg, 2000); burst(K.x, 1, K.z, r.win ? '#ffe27a' : '#999999', 10, 3); refreshBag(); itemPanel(it); }},
    {label: `💎 Runen (${it.runes.length}/${it.sockets})`, off: it.sockets === 0, fn: () => runePanel(it)},
    {label: '🔀 Verschmelzen mit …', off: it.fus >= IT.MAX_FUS || G.items.length < 2, fn: () => { closePanel(); pickFuse = {a: it}; openBag('items'); }},
    {label: it.fav ? '☆ Merkung entfernen' : '⭐ Behalten (vor Verkauf schützen)', fn: () => { it.fav = !it.fav; refreshBag(); itemPanel(it); }},
    {label: `Verkaufen (+${sellFor(it)} 🪙)`, off: worn || it.fav, fn: () => { G.coins += sellFor(it); G.runes.push(...it.runes); G.items.splice(G.items.indexOf(it), 1); closePanel(); refreshBag(); }},
    {label: 'Schließen', fn: closePanel}]);
  GP.mountPreview($('panel'), it, 190);
}
function runePanel(it) {
  const btns = [];
  it.runes.forEach((r, i) => btns.push({label: `Entfernen: ${IT.runeName(r)}`, cost: IT.unsocketCost(r), fn: () => { if (IT.unsocket(G, it, i)) { gainXP('alch', 3); refreshBag(); runePanel(it); } }}));
  if (it.runes.length < it.sockets) {
    const seen = new Set();
    G.runes.forEach((r, i) => {
      const k = r.t + r.tier; if (seen.has(k)) return; seen.add(k); const v = IT.runeValue(r);
      btns.push({label: `💎 ${IT.runeName(r)} einsetzen (+${v.v}% ${IT.ABIL[v.k][0]})`, fn: () => { IT.socketRune(G, it, i); gainXP('alch', 6); refreshBag(); runePanel(it); }});
    });
  }
  btns.push({label: 'Zurück', fn: () => itemPanel(it)});
  showPanel(`💎 Sockel · ${IT.itemName(it)}`, `${it.runes.length}/${it.sockets} belegt.${G.runes.length ? '' : ' Du hast keine freien Runen.'}`, btns);
}
function fuseConfirm(a, b) {
  const cost = IT.fuseCost(a, b), slots = [...new Set([a.slot, b.slot])];
  const btns = slots.map(sl => ({label: slots.length > 1 ? `Ergebnis: ${sl}` : 'Verschmelzen', cost, fn: () => {
    const r = IT.fuse(G, a, b, sl); pickFuse = null; if (!r) return; gainXP('schmied', 40 + r.rar * 12); toast(`✨ Neu: ${IT.itemName(r)}`, 2600, RAR[r.rar][1]); burst(K.x, 1.5, K.z, '#ffffff', 20, 5); refreshBag(); itemPanel(r);
  }}));
  btns.push({label: 'Abbrechen', fn: () => { closePanel(); }});
  showPanel('🔀 Verschmelzen', `${IT.itemName(a)}\n+ ${IT.itemName(b)}\n${IT.fusePreview(a, b)}`, btns);
}
$('bBag').onclick = () => { closePanel(); pickFuse = null; openBag(); };
$('bagclose').onclick = () => { paused = false; pickFuse = null; closePanel(); $('bag').classList.add('hidden'); $('bagclose').classList.add('hidden'); };

/* ================= Gebietskarte ================= */
function openMap() {
  const root = $('bag'); root.classList.remove('hidden'); $('bagclose').classList.remove('hidden'); root.innerHTML = '';
  const done = AR.AREAS.filter(a => G.areas[a.id]).length;
  root.append(el('h2', '', '🗺️ Gebietskarte'));
  root.append(el('p', '', `${done}/${AR.AREAS.length} erobert · Einkommen +${AR.mapIncome(G)} 🪙 pro Nacht · Bauplätze +${AR.mapPads(G)}<br>Erobere Gebiete in einem Nachtkampf. Jedes bringt Einkommen, mehr Beute seines Sets und manche mehr Baufläche.`));
  const box = el('div', 'map'), pts = [[50, 124], ...AR.AREAS.map(a => [a.x, a.y])];
  box.innerHTML = `<svg viewBox="0 0 100 133" preserveAspectRatio="none"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#6b4a2b" stroke-width="1.4" stroke-dasharray="2.4 2" stroke-linecap="round"/></svg>`;
  const home = el('div', 'node home', '🏰<small>Dorf</small>'); home.style.cssText = 'left:50%;top:' + (124 / 133 * 100) + '%'; box.append(home);
  AR.AREAS.forEach((a, i) => {
    const got = !!G.areas[a.id], open = AR.unlocked(G, i), n = el('button', 'node ' + (got ? 'got' : open ? 'open' : 'lock'), `${got ? '✅' : open ? a.icon : '🔒'}<small>${a.name}</small>`);
    n.style.cssText = `left:${a.x}%;top:${a.y / 133 * 100}%`; n.onclick = () => areaPanel(a, i); box.append(n);
  });
  root.append(box);
}
function areaPanel(a, i) {
  const got = !!G.areas[a.id], open = AR.unlocked(G, i), prev = i > 0 ? AR.AREAS[i - 1] : null;
  const enemies = Object.keys(a.mix).map(t => ({imp: 'Kobolde', runner: 'Läufer', brute: 'Brocken', skel: 'Skelette', golem: 'Golems', wolf: 'Wölfe', bandit: 'Räuber', troll: 'Trolle', geist: 'Geister'}[t])).join(', ');
  const why = got ? 'Erobert.' : !open ? (prev && !G.areas[prev.id] ? `Erobere zuerst ${prev.name}.` : `Überstehe erst ${a.need} Nächte im Dorf (jetzt ${G.wave}).`) : '';
  showPanel(`${a.icon} ${a.name}${got ? ' ✅' : ''}`, `${a.text}\nGegner: ${enemies} · Boss: ${a.boss}\nStärke wie Nacht ${a.lvl}\nBelohnung: +${a.income} 🪙 pro Nacht${a.pads ? ' · +' + a.pads + ' Bauplatz' : ''} · mehr Beute der Familie ${IT.FAM[a.fam].name}\n${why}`, [
    {label: got ? '✅ Schon erobert' : '⚔️ Erobern (Nachtkampf)', off: got || !open, fn: () => {
      closePanel(); $('bag').classList.add('hidden'); $('bagclose').classList.add('hidden'); startWave(false, a);
    }},
    {label: 'Schließen', fn: closePanel}]);
}
$('bMap').onclick = () => { closePanel(); pickFuse = null; openMap(); };

/* ================= Talentbaum ================= */
let talBranch = 'krieger';
function openTalents(which) {
  if (which) talBranch = which;
  const root = $('bag'); root.classList.remove('hidden'); $('bagclose').classList.remove('hidden'); root.innerHTML = '';
  root.append(el('h2', '', '🌳 Talente'));
  root.append(el('p', '', `<b>${G.tp}</b> Talentpunkte frei · ${TL.spent(G)} ausgegeben<br>Punkte gibt es für überstandene Nächte (Boss-Nächte mehr), eroberte Gebiete und Dungeon-Ebenen.`));
  const tabs = el('div', 'tabs wrap');
  for (const b of [...TL.BRANCHES, {id: 'berufe', icon: '🛠️', name: 'Berufe'}]) {
    const used = TL.TALENTS.filter(t => t.br === b.id).reduce((a, t) => a + TL.rankOf(G, t.id), 0), bt = el('button', talBranch === b.id ? 'on' : '', `${b.icon} ${b.name}${used ? ' ' + used : ''}`);
    bt.onclick = () => { closePanel(); openTalents(b.id); }; tabs.append(bt);
  }
  root.append(tabs);
  const list = el('div', 'list'), bc = TL.BRANCHES.find(b => b.id === talBranch); root.append(list);
  if (talBranch === 'berufe') return renderProfs(list);
  for (const t of TL.TALENTS.filter(x => x.br === talBranch)) {
    const r = TL.rankOf(G, t.id), open = TL.isOpen(G, t), full = r >= t.max, row = el('div', 'it tal' + (open ? '' : ' locked') + (full ? ' full' : ''));
    row.style.setProperty('--r', open ? bc.color : '#555'); row.style.marginLeft = t.tier * 14 + 'px';
    const req = t.req ? TL.byId(t.req[0]) : null;
    const now = r ? ` · jetzt ${TL.statText(Object.fromEntries(Object.entries(t.stat).map(([k, v]) => [k, v * r])))}` : '';
    row.innerHTML = `<div class="ic">${open ? t.icon : '🔒'}</div><div><b>${t.name}</b><small>${TL.statText(t.stat)} pro Rang${now}</small>${open ? '' : `<small>Braucht: ${req.name} (Rang ${t.req[1]})</small>`}</div><div class="tag">${r}/${t.max}<br>${full ? '✔' : '🌳' + t.cost}</div>`;
    row.onclick = () => {
      if (TL.buy(G, t)) { dirty(); K.hp = Math.min(K.hp, kingMax()); toast(`${t.icon} ${t.name} ${r + 1}/${t.max}`, 1000, bc.color); openTalents(); }
      else if (!open) toast('🔒 Erst die Voraussetzung lernen', 1400); else if (!full) toast('Zu wenig Talentpunkte', 1400);
    };
    list.append(row);
  }
  const rc = TL.respecCost(G), rs = el('button', 'red', rc ? `Alle Talente zurücksetzen (🪙 ${rc})` : 'Nichts zum Zurücksetzen'); rs.disabled = !rc || G.coins < rc;
  rs.onclick = () => { if (TL.respec(G)) { dirty(); toast('🌳 Alle Punkte zurück', 1500); openTalents(); } };
  list.append(rs);
}
function renderProfs(list) {
  list.append(el('p', '', 'Berufe steigen von selbst, wenn du die passende Tätigkeit machst. Jede Stufe bringt Boni, auf Stufe 5, 10, 15 und 20 zusätzlich einen Meilenstein.'));
  for (const p of PR.PROFS) {
    const pg = PR.progress(G, p.id), max = pg.lv >= PR.MAXL, row = el('div', 'it prof'), now = PR.profStats(p, pg.lv), nx = PR.nextGain(p, pg.lv);
    row.style.setProperty('--r', p.color);
    const nextMs = [5, 10, 15, 20].find(m => m > pg.lv);
    row.innerHTML = `<div class="ic">${p.icon}</div><div><b>${p.name} · Stufe ${pg.lv}${max ? ' (Max)' : ''}</b><small>${p.xp}</small>${max ? '' : `<div class="pbar"><i style="width:${Math.round(pg.cur / pg.need * 100)}%"></i></div><small>${pg.cur} / ${pg.need} Erfahrung</small>`}<small>Jetzt: ${pg.lv > 1 ? PR.statText(now) : 'noch nichts'}</small>${nx ? `<small>Nächste Stufe: ${PR.statText(nx)}${nextMs ? ` · Meilenstein auf Stufe ${nextMs}` : ''}</small>` : ''}</div>`;
    list.append(row);
  }
}
$('bTal').onclick = () => { closePanel(); pickFuse = null; openTalents(); };

/* ================= Händler ================= */
let shopTab = 'buy';
function openShop(tab) {
  if (tab) shopTab = tab; if (!G.shop) SH.restock(G);
  const root = $('bag'); root.classList.remove('hidden'); $('bagclose').classList.remove('hidden'); root.innerHTML = '';
  root.append(el('h2', '', '🧺 Händler'));
  root.append(el('p', '', `Du hast <b>🪙 ${Math.floor(G.coins)}</b>. Das Angebot wechselt nach jeder Nacht.`));
  const tabs = el('div', 'tabs');
  for (const [id, label] of [['buy', 'Kaufen'], ['sell', 'Verkaufen'], ['lucky', '🎁 Glückstruhe']]) { const t = el('button', shopTab === id ? 'on' : '', label); t.onclick = () => { closePanel(); openShop(id); }; tabs.append(t); }
  root.append(tabs);
  const list = el('div', 'list'); root.append(list);
  if (shopTab === 'buy') {
    const rr = el('button', '', `🔄 Neues Angebot (🪙 ${SH.rerollCost(G)})`); rr.disabled = G.coins < SH.rerollCost(G);
    rr.onclick = () => { if (SH.reroll(G)) { gainXP('haendler', 3); openShop(); } }; list.append(rr);
    for (const it of G.shop.items) {
      const price = SH.itemPrice(it), row = el('div', 'it'), cols = it.fams.map(f => IT.FAM[f].color);
      row.style.setProperty('--r', RAR[it.rar][1]);
      row.innerHTML = `<div class="ic">${gi(it)}</div><div><b>${it.special ? '⭐ ' : ''}${IT.itemName(it)}</b><small>${IT.itemText(it)}</small><small>${it.fams.map(f => `<i style="background:${IT.FAM[f].color}"></i>${IT.FAM[f].name}`).join(' + ')}${it.sockets ? ' · 💎0/' + it.sockets : ''}</small></div><div class="tag">${RAR[it.rar][0]}${it.special ? '<br>Geheimangebot' : ''}</div>`;
      const eqv = equipped()[it.slot], better = !eqv || IT.itemPower(it) > IT.itemPower(eqv);
      if (better) row.querySelector('.tag').innerHTML += '<br>⬆ Verbesserung';
      void cols;
      const bt = el('button', '', `🪙 ${price}`); bt.disabled = G.coins < price; bt.onclick = () => { if (SH.buyItem(G, it)) { G.stats.buys++; gainXP('haendler', 4 + price / 40); dirty(); toast(`${it.icon} ${IT.itemName(it)} gekauft`, 1500, RAR[it.rar][1]); openShop(); } };
      row.append(bt); list.append(row);
    }
    for (const r of G.shop.runes) {
      const v = IT.runeValue(r), price = SH.runePrice(r), row = el('div', 'it'); row.style.setProperty('--r', IT.RUNES[r.t].color);
      row.innerHTML = `<div class="ic" style="color:${IT.RUNES[r.t].color}">💎</div><div><b>${IT.runeName(r)}</b><small>+${v.v}% ${IT.ABIL[v.k][0]} im Sockel</small></div>`;
      const bt = el('button', '', `🪙 ${price}`); bt.disabled = G.coins < price; bt.onclick = () => { if (SH.buyRune(G, r)) { G.stats.buys++; gainXP('haendler', 4 + price / 40); dirty(); toast(`💎 ${IT.runeName(r)} gekauft`, 1300); openShop(); } };
      row.append(bt); list.append(row);
    }
  } else if (shopTab === 'sell') {
    const bulk = SH.bulkList(G), total = bulk.reduce((a, it) => a + sellFor(it), 0);
    const bb = el('button', 'red', bulk.length ? `Alles Unwichtige verkaufen: ${bulk.length} Teile (+🪙 ${total})` : 'Nichts Unwichtiges zu verkaufen'); bb.disabled = !bulk.length;
    bb.onclick = () => { for (const it of bulk) { G.runes.push(...it.runes); G.items.splice(G.items.indexOf(it), 1); } G.coins += total; gainXP('haendler', 2 + total / 60); dirty(); toast(`🪙 +${total}`, 1500); openShop(); }; list.append(bb);
    list.append(el('p', '', 'Verkauft werden nur nicht getragene Teile bis Ungewöhnlich ohne Schmiedestufe oder Fusion.'));
    const eq = Object.values(equipped());
    for (const it of G.items.filter(x => !eq.includes(x) && !x.fav).sort((a, c) => IT.itemPower(a) - IT.itemPower(c))) {
      const row = el('div', 'it'); row.style.setProperty('--r', RAR[it.rar][1]);
      row.innerHTML = `<div class="ic">${gi(it)}</div><div><b>${IT.itemName(it)}${it.lvl ? ` <span class="lv">+${it.lvl}</span>` : ''}</b><small>${IT.itemText(it)}</small></div><div class="tag">${RAR[it.rar][0]}</div>`;
      const bt = el('button', '', `🪙 ${sellFor(it)}`); bt.onclick = () => { gainXP('haendler', 2 + sellFor(it) / 60); G.coins += sellFor(it); G.runes.push(...it.runes); G.items.splice(G.items.indexOf(it), 1); dirty(); openShop(); };
      row.append(bt); list.append(row);
    }
  } else {
    const c = SH.luckyCost(G), box = el('div', 'it'); box.style.setProperty('--r', '#ffb020');
    box.innerHTML = `<div class="ic">🎁</div><div><b>Glückstruhe</b><small>Kostet 🪙 ${c}. Inhalt: Münzen (mal mehr, mal weniger als der Preis), Items, Runen, selten ein Prachtstück oder Talentpunkte.</small></div>`;
    const bt = el('button', '', `Öffnen 🪙 ${c}`); bt.disabled = G.coins < c;
    bt.onclick = () => { const r = SH.lucky(G); if (!r) return; G.stats.lucky++; gainXP('haendler', 10); dirty(); toast((r.jackpot ? '🎉 JACKPOT! ' : '🎁 ') + r.text, 3200, r.rar != null ? RAR[r.rar][1] : '#ffe27a'); burst(K.x, 1.5, K.z, '#ffd23f', r.jackpot ? 30 : 14, 5); openShop(); };
    box.append(bt); list.append(box);
  }
}

/* ================= Sammelbuch & Erfolge ================= */
let bookTab = 'items', bookFam = 'eisen';
function openBook(tab) {
  if (tab) bookTab = tab; syncBook();
  const root = $('bag'); root.classList.remove('hidden'); $('bagclose').classList.remove('hidden'); root.innerHTML = '';
  root.append(el('h2', '', '📖 Sammelbuch'));
  root.append(el('p', '', `Designs <b>${BK.itemsFound(G)}/${BK.TOTAL}</b> · Erfolge <b>${BK.achDone(G)}/${BK.achTotal()}</b>`));
  const tabs = el('div', 'tabs');
  for (const [id, label] of [['items', 'Items'], ['enemies', 'Feinde'], ['runes', 'Runen'], ['ach', '🏆 Erfolge']]) { const t = el('button', bookTab === id ? 'on' : '', label); t.onclick = () => { closePanel(); openBook(id); }; tabs.append(t); }
  root.append(tabs);
  const list = el('div', 'list'); root.append(list);
  if (bookTab === 'items') {
    list.append(el('p', '', 'Jedes Design hat einen festen Namen: Familie + Typ (je Platz 12 Typen, 2 pro Seltenheit). Tippe auf einen Punkt für den Namen. Verschmolzene Teile tragen alle ihre Familien ein.'));
    const chips = el('div', 'tabs wrap');
    for (const f of BK.FAMS) { const n = BK.famFound(G, f), c = el('button', bookFam === f ? 'on' : '', `<i style="background:${IT.FAM[f].color}"></i>${IT.FAM[f].name}<br>${n}/${BK.PER_FAM}`); c.onclick = () => { bookFam = f; openBook(); }; chips.append(c); }
    const sc = el('button', bookFam === 'sonder' ? 'on' : '', `⭐ Sonderstücke<br>${BK.specialFound(G)}/${CAT.SPECIALS.length}`); sc.onclick = () => { bookFam = 'sonder'; openBook(); }; chips.append(sc);
    list.append(chips);
    if (bookFam === 'sonder') {
      list.append(el('p', '', 'Sonderstücke gibt es nur an besonderen Orten: Gebiets-Bosse und Boss-Nächte, Dungeon-Bosse und -Truhen, Händler-Geheimangebot und Glückstruhe (Unikate).'));
      for (const g of CAT.SPECIAL_GROUPS) {
        const sps = CAT.SPECIALS.filter(x => x.grp === g.id), n = sps.filter(x => G.book.items[BK.spKey(x.id)]).length, row = el('div', 'it'); row.style.setProperty('--r', n === sps.length ? '#ffb020' : '#7a6a90');
        const names = sps.map(x => G.book.items[BK.spKey(x.id)] ? `<span style="color:${IT.RAR[x.rar][1]}">${x.name}</span>` : `<span style="opacity:.4">${IT.SLOTS.find(q => q[0] === x.slot)[1]} ???</span>`).join(' · ');
        row.innerHTML = `<div class="ic">⭐</div><div><b>${g.name} · ${n}/${sps.length}</b><small>${names}</small></div>`;
        list.append(row);
      }
    } else {
      const t = el('div', 'bk'); t.style.gridTemplateColumns = '1.5fr repeat(12,1fr)'; t.innerHTML = '<span></span>' + IT.RAR.map(r => `<b style="color:${r[1]};grid-column:span 2">${r[0].slice(0, 3)}.</b>`).join('');
      for (const [slot, icon] of IT.SLOTS) {
        t.append(el('span', 'sl', `${icon}`));
        for (let ty = 0; ty < 12; ty++) {
          const got = G.book.items[BK.entryKey(bookFam, slot, ty)], c = el('i', got ? 'got' : '', got ? '●' : '○'); c.style.color = got ? IT.RAR[ty >> 1][1] : '#6a5f78'; c.style.fontSize = '13px';
          c.onclick = () => toast(got ? `${IT.FAM[bookFam].stem}${CAT.TYPES[slot][ty]}` : `❔ ${slot} · ${IT.RAR[ty >> 1][0]}`, 1600, IT.RAR[ty >> 1][1]); t.append(c);
        }
      }
      list.append(t);
    }
  } else if (bookTab === 'enemies') {
    list.append(el('p', '', 'Besiege Gegner, um sie ins Buch zu schreiben. Ab 10 Besiegten siehst du ihre Werte.'));
    for (const [type, icon, name] of BK.ENEMIES) {
      const n = G.book.kills[type] || 0, d = ET[type], row = el('div', 'it'); row.style.setProperty('--r', n ? '#ff8a7a' : '#555');
      row.innerHTML = `<div class="ic">${n ? icon : '❔'}</div><div><b>${n ? name : '???'}</b><small>${n ? `Besiegt: ${n}` : 'Noch nicht begegnet'}${n >= 10 ? ` · Leben ${d.hp} · Schaden ${d.dmg} · Tempo ${d.spd}` : ''}</small></div>`;
      list.append(row);
    }
  } else if (bookTab === 'runes') {
    list.append(el('p', '', 'Jede Rune gibt es in 3 Stufen. Aus 3 gleichen entsteht eine stärkere.'));
    for (const [t, d] of Object.entries(IT.RUNES)) {
      const row = el('div', 'it'); row.style.setProperty('--r', d.color);
      const cells = [0, 1, 2].map(tier => G.book.runes[t + ':' + tier] ? `<span style="color:${d.color}">💎 ${['I', 'II', 'III'][tier]} ✔</span>` : `<span style="opacity:.4">○ ${['I', 'II', 'III'][tier]}</span>`).join(' &nbsp; ');
      row.innerHTML = `<div class="ic" style="color:${d.color}">💎</div><div><b>${d.name}</b><small>${IT.ABIL[d.k][0]}</small><small>${cells}</small></div>`;
      list.append(row);
    }
  } else {
    list.append(el('p', '', 'Erfolge werden automatisch belohnt.'));
    for (const sr of BK.SERIES) {
      const v = BK.statOf(G, sr.stat), idx = sr.goals.findIndex((g, i) => !G.ach[sr.id + i]), done = idx < 0, i = done ? sr.goals.length - 1 : idx;
      const row = el('div', 'it ach' + (done ? ' full' : '')); row.style.setProperty('--r', done ? '#6fcf5a' : '#ffd23f');
      const goal = sr.goals[i], pct = Math.min(100, Math.round(Math.min(v, goal) / goal * 100));
      row.innerHTML = `<div class="ic">${done ? '✅' : sr.icon}</div><div><b>${sr.name} ${BK.ROMAN[i]}${done ? ' · fertig' : ''}</b><small>${sr.text(goal)}</small><div class="pbar"><i style="width:${pct}%"></i></div><small>${Math.min(v, goal).toLocaleString('de-DE')} / ${goal.toLocaleString('de-DE')} · Belohnung 🪙 ${sr.coins[i]}${sr.tp[i] ? ' + 🌳 ' + sr.tp[i] : ''}</small></div><div class="tag">${sr.goals.filter((_, k) => G.ach[sr.id + k]).length}/${sr.goals.length}</div>`;
      list.append(row);
    }
  }
}
$('bBook').onclick = () => { closePanel(); pickFuse = null; openBook(); };

/* ================= Speichern ================= */
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: G.coins, wave: G.wave, hallLv: G.hallLv, wallLv: G.wallLv, hallHp: G.hallHp, best: G.best, dgBest: G.dgBest, diff: G.diff, items: G.items, runes: G.runes, worn: G.worn, seen: Object.keys(G.seen), areas: G.areas, tp: G.tp, talents: G.talents, shop: G.shop, book: G.book, stats: G.stats, ach: G.ach, prof: G.prof, traps: G.traps.map(f => ({k: f.k, x: f.x, z: f.z})),
      towers: G.towers.map(t => t && {kind: t.kind, lv: t.lv, hp: t.hp}), walls: [...G.walls.values()].map(w => [w.ix, w.iz, w.hp, w.gate ? 1 : 0]), moats: [...G.moats.values()].map(m => [m.ix, m.iz]),
    }));
  } catch (e) { /* Speicher voll oder gesperrt */ }
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!s) return false;
    Object.assign(G, {coins: s.coins, wave: s.wave, hallLv: s.hallLv, wallLv: s.wallLv, hallHp: s.hallHp, best: s.best || 0, dgBest: s.dgBest || 0, diff: s.diff ?? 1, items: (s.items || []).map(IT.normalize), runes: s.runes || [], worn: s.worn || {}, seen: Object.fromEntries((s.seen || []).map(k => [k, 1])), areas: s.areas || {}, tp: s.tp ?? 0, talents: s.talents || {}, shop: s.shop || null, book: BK.loadBook(s.book), stats: {...BK.newStats(), ...(s.stats || {})}, ach: s.ach || {}, prof: s.prof || {}, traps: []}); (s.traps || []).forEach(f => { const o = {k: f.k, x: f.x, z: f.z}; G.traps.push(o); spawnTrapObj(o); }); G.favs = AR.favFams(G); bookQuiet = true; dirty(); bookQuiet = false;
    s.towers.forEach((t, i) => { if (t) { G.towers[i] = {kind: t.kind, lv: t.lv, hp: t.hp, cd: 0}; spawnTowerObj(i); G.towers[i].pop = 0; } });
    s.walls.forEach(([ix, iz, hp, gt]) => G.walls.set(wallKey(ix, iz), {ix, iz, hp, gate: !!gt})); for (const w of G.walls.values()) addWallMesh(w);
    (s.moats || []).forEach(([ix, iz]) => setMoat(ix, iz)); return true;
  } catch (e) { return false; }
}
function resetWorld() {
  for (const f of G.traps) { S.remove(f.obj); disposeGroup(f.obj); }
  G.towers.forEach(t => { if (t) { S.remove(t.obj.G); disposeGroup(t.obj.G); } });
  for (const w of [...G.walls.values()]) removeWall(w);
  for (const m of [...G.moats.values()]) removeMoat(m);
  Object.assign(G, {coins: 120, wave: 0, best: 0, hallLv: 1, wallLv: 1, hallHp: HALL_HP[0], dgBest: 0, items: [], runes: [], worn: {}, seen: {}, areas: {}, favs: [], tp: 2, talents: {}, shop: null, traps: [], book: BK.newBook(), stats: BK.newStats(), ach: {}, prof: {}, kills: 0, towers: PADS.map(() => null)}); conq = null; bookQuiet = true; dirty(); bookQuiet = false;
}

/* ================= Start ================= */
function begin(diff, cont) {
  if (!cont) { resetWorld(); G.diff = diff; }
  if (!G.shop) SH.restock(G);
  buildHall(); K.hp = kingMax(); K.x = 0; K.z = -3.2; raidT = -1;
  $('menu').classList.add('hidden'); phase = 'day'; setNight(false); ui(); setMode();
  if (!G.wave && !G.towers.some(Boolean)) toast('Tippe auf ein ＋ und baue deinen ersten Turm!', 3500);
  try { if (!cont && !localStorage.getItem('kn-help-seen')) { localStorage.setItem('kn-help-seen', '1'); setTimeout(() => openMenu('help'), 500); } } catch (e) { /* egal */ }
}
function buildMenu() {
  const m = $('menubtns'); m.innerHTML = ''; const has = !!localStorage.getItem(SAVE_KEY);
  if (has) { const b = document.createElement('button'); b.className = 'go'; b.textContent = '▶ Weiterspielen'; b.onclick = () => { load(); begin(G.diff, true); }; m.append(b); }
  const lab = document.createElement('p'); lab.textContent = has ? 'Oder neues Spiel (überschreibt beim ersten Speichern):' : 'Neues Spiel – Schwierigkeit wählen:'; m.append(lab);
  const row = document.createElement('div'); row.className = 'btns row3';
  ['Leicht', 'Normal', 'Schwer'].forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => begin(i, false); row.append(b); });
  m.append(row);
}
/* ================= Menü: Einstellungen, Anleitung, Statistik, Spielstand ================= */
let paused = false, menuTab = 'set';
const HELP = [
  ['🌞 Tag und Nacht', 'Tagsüber baust du: tippe auf ein ＋ für einen Turm, Mauern ziehst du mit dem Finger. Mit „Welle starten“ beginnt die Nacht. Nachts kämpft dein König mit dem Joystick (links unten ziehen) und deinen Skills.'],
  ['🗡️ Kampf', 'Der König greift automatisch an. Drei Skills (Wirbel, Fass, Ruf) und die Ausweichrolle 💨 helfen. Besiegte Gegner lassen Münzen, Items und Runen fallen. Sammle sie ein, indem du darüberläufst.'],
  ['🏗️ Bauen', 'Türme (Armbrust, Fasskatapult, Blitz) lassen sich auf Stufe 5 ausbauen. Mauern, Tore und Gräben halten Feinde auf. Fallen (🪤) bremsen oder sprengen sie. Die Thronhalle bestimmt, wie viele Bauplätze du hast.'],
  ['⚒️ Schmiede und Items', 'Items haben 6 Seltenheiten. In der Schmiede wertest du sie auf (+1 bis +10), setzt Runen ein und verschmilzt zwei Teile zu etwas Neuem. 8 Familien bilden Sets mit Boni ab 2, 4 und 6 getragenen Teilen. Dein König trägt sichtbar, was du angelegt hast.'],
  ['🕳️ Dungeon', 'Zufällige Ebenen mit Monstern, Truhen und Boss. Beute ist erst sicher, wenn du sie an der Treppe sicherst. Stirbst du, ist sie weg.'],
  ['🗺️ Karte', 'Erobere Gebiete mit einem besonderen Nachtkampf. Das bringt Münzen pro Nacht, Bauplätze und Sonderstücke.'],
  ['🌳 Talente und Berufe', 'Punkte bekommst du für überstandene Nächte, eroberte Gebiete und Dungeon-Ebenen. Berufe steigen durch deine Tätigkeiten.'],
  ['📖 Sammelbuch', 'Alle 1.100 Item-Designs, Gegner, Runen und Erfolge. Erfolge geben Münzen und Talentpunkte.'],
  ['💀 Niederlage', 'Fällt die Thronhalle, verlierst du einen Teil der Münzen und Gebäude werden beschädigt. Danach geht es weiter.'],
];
function openMenu(tab) {
  if (tab) menuTab = tab; paused = true; closePanel();
  const root = $('bag'); root.classList.remove('hidden'); $('bagclose').classList.remove('hidden'); root.innerHTML = '';
  root.append(el('h2', '', '⚙️ Menü'));
  const tabs = el('div', 'tabs');
  for (const [id, label] of [['set', 'Optionen'], ['help', 'Anleitung'], ['stat', 'Statistik'], ['save', 'Spielstand']]) { const t = el('button', menuTab === id ? 'on' : '', label); t.onclick = () => openMenu(id); tabs.append(t); }
  root.append(tabs);
  const list = el('div', 'list'); root.append(list);
  const O = SND.OPT;
  if (menuTab === 'set') {
    const sw = (label, key, fn) => { const r = el('div', 'it'); r.style.setProperty('--r', O[key] ? '#6fcf5a' : '#555'); r.innerHTML = `<div class="ic">${O[key] ? '✅' : '⬜'}</div><div><b>${label}</b></div>`; r.onclick = () => { O[key] = !O[key]; if (fn) fn(O[key]); SND.saveOpt(); SND.play('click'); openMenu(); }; list.append(r); };
    sw('Soundeffekte', 'sfx', SND.setSfx); sw('Musik', 'music', SND.setMusic); sw('Bildschirmwackeln', 'shake'); sw('Schadenszahlen', 'dmgText'); sw('FPS-Anzeige', 'fps');
    const v = el('div', 'it'); v.style.setProperty('--r', '#7a6a90'); v.innerHTML = `<div class="ic">🔊</div><div style="flex:1"><b>Lautstärke ${Math.round(O.vol * 100)} %</b><input type="range" min="0" max="100" value="${Math.round(O.vol * 100)}" style="width:100%"></div>`;
    v.querySelector('input').oninput = e => { SND.setVol(e.target.value / 100); v.querySelector('b').textContent = `Lautstärke ${e.target.value} %`; }; v.querySelector('input').onchange = () => SND.play('coin');
    v.onclick = e => e.stopPropagation(); list.append(v);
    list.append(el('p', '', `Schwierigkeit: <b>${['Leicht', 'Normal', 'Schwer'][G.diff]}</b> (für ein neues Spiel unter „Spielstand“ wählbar).`));
  } else if (menuTab === 'help') {
    for (const [h, t] of HELP) { const r = el('div', 'it'); r.style.setProperty('--r', '#7a6a90'); r.innerHTML = `<div><b>${h}</b><small style="font-size:12px">${t}</small></div>`; list.append(r); }
  } else if (menuTab === 'stat') {
    const st = G.stats, rows = [['🌙 Beste Nacht', G.best], ['🕳️ Tiefste Dungeon-Ebene', G.dgBest], ['⚔️ Besiegte Gegner', G.kills], ['👑 Bosse besiegt', G.book.kills.boss || 0], ['🚩 Eroberte Gebiete', Object.keys(G.areas).length + ' / 8'], ['📖 Gefundene Designs', BK.itemsFound(G) + ' / ' + BK.TOTAL], ['🏆 Erfolge', BK.achDone(G) + ' / ' + BK.achTotal()], ['🔨 Höchste Schmiedestufe', '+' + st.forge], ['🔀 Meiste Fusionen', st.fus], ['🪙 Meiste Münzen auf einmal', st.coins], ['🪤 Fallen ausgelöst', st.traps], ['🌀 Skills benutzt', st.skills], ['💀 Niederlagen', st.lost], ['🧰 Items im Beutel', G.items.length]];
    for (const [k2, v2] of rows) { const r = el('div', 'it'); r.style.setProperty('--r', '#4d3d70'); r.innerHTML = `<div style="flex:1"><b>${k2}</b></div><div class="tag">${typeof v2 === 'number' ? v2.toLocaleString('de-DE') : v2}</div>`; list.append(r); }
  } else {
    const act = (icon, title, text, fn, color = '#7a6a90') => { const r = el('div', 'it'); r.style.setProperty('--r', color); r.innerHTML = `<div class="ic">${icon}</div><div><b>${title}</b><small>${text}</small></div>`; r.onclick = fn; list.append(r); return r; };
    act('💾', 'Jetzt speichern', 'Das Spiel speichert sich außerdem selbst alle 30 Sekunden am Tag und beim Verlassen.', () => { save(); toast('💾 Gespeichert', 1200); });
    act('📤', 'Spielstand sichern (Text)', 'Zeigt deinen Spielstand als Text. Kopieren und woanders aufheben.', () => {
      save(); const txt = localStorage.getItem(SAVE_KEY) || ''; list.querySelectorAll('textarea').forEach(x => x.remove());
      const ta = el('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'width:100%;height:110px;font-size:10px;border-radius:10px;padding:6px;background:#160e2a;color:#cfc3ee;border:2px solid #4d3d70'; list.append(ta); ta.select();
      try { navigator.clipboard.writeText(txt).then(() => toast('📋 In die Zwischenablage kopiert', 1600)); } catch (e) { /* manuell kopieren */ }
    });
    act('📥', 'Spielstand einfügen', 'Fügt einen gesicherten Text ein. Überschreibt deinen jetzigen Spielstand.', () => {
      list.querySelectorAll('.imp').forEach(x => x.remove()); const box = el('div', 'imp'); const ta = el('textarea'); ta.placeholder = 'Spielstand-Text hier einfügen'; ta.style.cssText = 'width:100%;height:110px;font-size:10px;border-radius:10px;padding:6px;background:#160e2a;color:#cfc3ee;border:2px solid #4d3d70';
      const b = el('button', 'go', 'Einfügen und neu laden'); b.onclick = () => { try { const o = JSON.parse(ta.value); if (typeof o.coins !== 'number' || !Array.isArray(o.towers)) throw 0; localStorage.setItem(SAVE_KEY, JSON.stringify(o)); location.reload(); } catch (e) { toast('❌ Das ist kein gültiger Spielstand', 2200); } };
      box.append(ta, b); list.append(box);
    });
    let armed = false; const nb = act('🗑️', 'Neues Spiel', 'Löscht deinen Spielstand. Tippe zweimal zum Bestätigen.', () => { if (!armed) { armed = true; nb.querySelector('b').textContent = 'Wirklich alles löschen? Nochmal tippen'; nb.style.setProperty('--r', '#e0452f'); return; } try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* egal */ } location.reload(); }, '#7a3a3a');
  }
}
$('bMenu').onclick = () => { SND.play('click'); openMenu(); };
setInterval(() => { if (phase === 'day' && !paused) save(); }, 30000);
addEventListener('pagehide', () => { if (phase !== 'menu') save(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && phase !== 'menu') save(); });
buildMenu(); buildHall(); refreshPads(); setNight(false); ui();
$('dayui').classList.add('hidden');

let last = performance.now(), acc = 0, fpsN = 0, fpsT = 0; const fpsEl = el('div'); fpsEl.style.cssText = 'position:fixed;left:6px;bottom:6px;font:11px monospace;color:#9fffb0;background:#0008;padding:2px 6px;border-radius:6px;z-index:30;display:none;pointer-events:none'; document.body.append(fpsEl);
R.setAnimationLoop(t => {
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  if (!SND.OPT.shake) shake = 0;
  if (!paused && (phase === 'day' || phase === 'night' || phase === 'dungeon')) { for (let i = 0; i < speedMul; i++) update(dt); }
  aimCam(dt); updateFloats(dt); R.render(S, cam);
  acc += dt; fpsN++; if (acc > .1) { if (SND.OPT.fps) { fpsEl.style.display = 'block'; if (!fpsT || t - fpsT > 500) { fpsEl.textContent = Math.round(fpsN / ((t - (fpsT || t - 500)) / 1000)) + ' FPS'; fpsT = t; fpsN = 0; } } else fpsEl.style.display = 'none'; acc = 0; if (phase !== 'menu') hud(); }
  // Mauern/Türme: Schadensanzeige durch leichtes Einsinken
  void lastUi;
});
window.kn = {R, GP, CAT, pickups, G, K, enemies, startWave, begin, skill, save, get phase() { return phase; }, dropItem, toast, update, aimCam, addTower, setWall, enterDungeon, DG, IT, AR, TL, SH, BK, PR, gainXP, tal, spawnTowerObj, setWall, setMoat, rebuildWalls, wmax, TRAP, trapTap, zapChain, setTrapKind: k => { trapKind = k; }, openBook, openShop, dropRune, openBag, openMap, openTalents, startWave, dirty, killAll: () => enemies.slice().forEach(e => damageEnemy(e, 1e9, true)),
  cheat: n => { G.coins += n; }, setHall: l => { G.hallLv = l; buildHall(); refreshPads(); }};
