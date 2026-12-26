// Königsnacht – Items: Familien, Sets, Runen, Schmieden, Verschmelzen
import {TYPES, SPECIALS, specialById} from './catalog.js';
const rnd = (a = 0, b = 1) => a + (b - a) * Math.random();
const pickOf = arr => arr[(Math.random() * arr.length) | 0];

export const RAR = [['Normal', '#b8bcc8'], ['Gewöhnlich', '#6fcf5a'], ['Ungewöhnlich', '#3fc7c0'], ['Selten', '#4a90ff'], ['Außergewöhnlich', '#b45cff'], ['Legendär', '#ffb020']];
export const SLOTS = [['Schwert', '⚔️', 'n'], ['Bogen', '🏹', 'm'], ['Stab', '🪄', 'm'], ['Helm', '⛑️', 'm'], ['Brustpanzer', '🛡️', 'm'],
  ['Handschuhe', '🧤', 'p'], ['Stiefel', '🥾', 'p'], ['Ring', '💍', 'm'], ['Amulett', '📿', 'n'], ['Umhang', '🧣', 'm']];
const END = {m: 'er', n: 'es', p: 'e'};
/* Familien = Sets. Bonus gilt ab 2 / 4 / 6 getragenen Teilen (aufsummiert). */
export const FAM = {
  eisen: {stem: 'Eisen-', name: 'Eisenwacht', color: '#b8bcc8', set: {2: {hp: 6}, 4: {hp: 10, atk: 6}, 6: {hp: 16, atk: 10, steal: 1}}},
  winzer: {stem: 'Winzer-', name: 'Winzerkönig', color: '#b06ae0', set: {2: {coin: 10}, 4: {coin: 12, hp: 10}, 6: {coin: 20, atk: 10, hp: 12}}},
  frost: {stem: 'Frost-', name: 'Frostwacht', color: '#6fd3ff', set: {2: {hp: 8}, 4: {hp: 12, spd: 6}, 6: {hp: 18, spd: 10, tower: 10}}},
  glut: {stem: 'Glut-', name: 'Glutschmied', color: '#ff7a3d', set: {2: {atk: 8}, 4: {atk: 12, tower: 8}, 6: {atk: 22, tower: 12, steal: 1.5}}},
  donner: {stem: 'Donner-', name: 'Donnerruf', color: '#ffd23f', set: {2: {spd: 6}, 4: {spd: 8, tower: 10}, 6: {spd: 12, tower: 18, atk: 8}}},
  drache: {stem: 'Drachen-', name: 'Drachenblut', color: '#e0452f', set: {2: {atk: 6, hp: 6}, 4: {atk: 10, hp: 10}, 6: {atk: 20, hp: 20, steal: 2}}},
  schatten: {stem: 'Schatten-', name: 'Schattenpfad', color: '#8a5cff', set: {2: {steal: 1}, 4: {steal: 1.5, spd: 8}, 6: {steal: 3, atk: 12, spd: 10}}},
  stern: {stem: 'Sternen-', name: 'Sternenlicht', color: '#ffe9a0', set: {2: {coin: 8}, 4: {coin: 10, atk: 8}, 6: {coin: 18, atk: 14, hp: 14}}},
};
export const ABIL = {
  atk: ['Angriff', 5, '%'], hp: ['Leben', 8, '%'], spd: ['Lauftempo', 4, '%'],
  coin: ['Münzfund', 6, '%'], tower: ['Turmschaden', 5, '%'], steal: ['Lebensraub', 1.2, '%'],
};
export const RUNES = {
  feuer: {name: 'Feuerrune', color: '#ff7a2e', k: 'atk', v: 2.5},
  frost: {name: 'Frostrune', color: '#7fe8ff', k: 'hp', v: 3},
  blitz: {name: 'Blitzrune', color: '#ffe94a', k: 'spd', v: 2},
  gift: {name: 'Giftrune', color: '#8dff5a', k: 'steal', v: .5},
  gold: {name: 'Goldrune', color: '#ffc52e', k: 'coin', v: 3},
  schatten: {name: 'Schattenrune', color: '#d27bff', k: 'tower', v: 3},
};
export const RUNE_MULT = [1, 2.2, 4];
export const MAX_LV = 10, MAX_FUS = 3;
const SOCKETS = [0, 0, 1, 1, 2, 3];

/* ---------- Anlegen / Umbauen ---------- */
export function rollRune(boost = 0) {
  const w = [78 - boost * 2, 19 + boost, 3 + boost]; let r = rnd(0, w.reduce((a, b) => a + b)), tier = 0;
  for (; tier < 2; tier++) { if ((r -= w[tier]) < 0) break; }
  return {t: pickOf(Object.keys(RUNES)), tier};
}
function makeAbs(rar, exclude = []) {
  const keys = Object.keys(ABIL).filter(k => !exclude.includes(k)), n = [1, 1, 1, 2, 3, 4][rar], abs = [];
  while (abs.length < n && keys.length) {
    const k = keys.splice((Math.random() * keys.length) | 0, 1)[0];
    abs.push({k, v: +(ABIL[k][1] * (1 + rar * .55) * rnd(.8, 1.25) * (rar === 0 ? .5 : 1)).toFixed(1)});
  }
  return abs;
}
export function rollItem(G, boost = 0, fav = null) {
  const w = [46, 28, 14, 7, 3, .8].map((v, i) => v * (1 + boost * i * .08 + G.wave * i * .015));
  let r = rnd(0, w.reduce((a, b) => a + b)), rar = 0;
  for (; rar < 5; rar++) { if ((r -= w[rar]) < 0) break; }
  let it;
  for (let tries = 0; tries < 6; tries++) { // Neues bevorzugen: schon bekannte Kombinationen werden meist verworfen
    const [slot, icon, g] = pickOf(SLOTS), fam = fav && Math.random() < .6 ? fav : G.favs && G.favs.length && Math.random() < .25 ? pickOf(G.favs) : pickOf(Object.keys(FAM)), ty = rar * 2 + (Math.random() < .5 ? 1 : 0);
    it = {id: Date.now() + Math.random(), slot, icon, g, rar, ty, fams: [fam], lvl: 0, sockets: SOCKETS[rar], runes: [], fus: 0, pity: 0, abs: makeAbs(rar)};
    // beide Typen dieser Seltenheit prüfen: erst den unbekannten nehmen
    const k1 = [fam, slot, ty].join('|'), k2 = [fam, slot, ty ^ 1].join('|');
    if (G.seen[k1] && !G.seen[k2]) { it.ty = ty ^ 1; G.seen[k2] = 1; break; }
    if (!G.seen[k1]) { G.seen[k1] = 1; break; }
  }
  return it;
}
/* Sonderstück (Gebiet, Dungeon, Unikat) aus dem Katalog. pred wählt die Gruppe; Unbekanntes wird bevorzugt. */
export function makeSpecial(sp) {
  const s = SLOTS.find(x => x[0] === sp.slot), abs = makeAbs(sp.rar).map(a => ({...a, v: +(a.v * 1.15).toFixed(1)}));
  return {id: Date.now() + Math.random(), slot: s[0], icon: s[1], g: s[2], rar: sp.rar, sp: sp.id, fams: [sp.fam], lvl: 0, sockets: Math.min(4, SOCKETS[sp.rar] + (sp.rar >= 5 ? 1 : 0)), runes: [], fus: 0, pity: 0, abs};
}
export function rollSpecial(G, pred) {
  const pool = SPECIALS.filter(pred); if (!pool.length) return null;
  const fresh = pool.filter(s => !G.seen['S:' + s.id]), from = fresh.length ? fresh : pool, sp = pickOf(from);
  G.seen['S:' + sp.id] = 1; return makeSpecial(sp);
}
/* alte Spielstände auf das neue Format bringen */
export function normalize(it) {
  if (it.lvl === undefined) it.lvl = 0;
  if (it.sockets === undefined) it.sockets = SOCKETS[it.rar];
  if (!it.runes) it.runes = [];
  if (!it.fams) it.fams = []; // alte Items ohne Familie zählen für keine Sets
  if (it.fus === undefined) it.fus = 0;
  if (it.pity === undefined) it.pity = 0;
  if (!it.g) { const s = SLOTS.find(x => x[0] === it.slot); it.g = s ? s[2] : 'm'; }
  return it;
}
export function itemName(it) {
  if (it.sp) return specialById[it.sp] ? specialById[it.sp].name : it.slot;
  if (it.ty !== undefined) return `${it.fams.map(f => FAM[f].stem).join('')}${TYPES[it.slot][it.ty]}`;
  if (!it.adj) return it.name || it.slot; // alter Spielstand
  return `${it.adj}${END[it.g]} ${it.fams.map(f => FAM[f].stem).join('')}${it.slot}${it.leg ? ' ' + it.leg : ''}`;
}
export const itemMult = it => 1 + .1 * (it.lvl || 0);
export const itemAbs = it => it.abs.map(a => ({k: a.k, v: +(a.v * itemMult(it)).toFixed(1), f: a.f}));
export function runeValue(r) { const d = RUNES[r.t]; return {k: d.k, v: +(d.v * RUNE_MULT[r.tier]).toFixed(1)}; }
export const runeName = r => `${RUNES[r.t].name} ${['I', 'II', 'III'][r.tier]}`;
export function itemPower(it) {
  return it.rar * 100 + itemAbs(it).reduce((a, b) => a + b.v, 0) + it.runes.reduce((a, r) => a + runeValue(r).v, 0);
}
export function itemText(it) {
  const parts = itemAbs(it).map(a => `${a.f ? '✨' : ''}+${a.v}${ABIL[a.k][2]} ${ABIL[a.k][0]}`);
  for (const r of it.runes) { const v = runeValue(r); parts.push(`💎+${v.v}${ABIL[v.k][2]} ${ABIL[v.k][0]}`); }
  return parts.join(' · ');
}

/* ---------- Tragen, Boni, Sets ---------- */
export function equipped(G) {
  const best = {};
  for (const it of G.items) { const cur = best[it.slot]; if (!cur || itemPower(it) > itemPower(cur)) best[it.slot] = it; }
  for (const [slot, id] of Object.entries(G.worn || {})) { const it = G.items.find(x => x.id === id && x.slot === slot); if (it) best[slot] = it; }
  return best;
}
export function setCounts(eq) {
  const c = {};
  for (const it of Object.values(eq)) for (const f of it.fams) c[f] = (c[f] || 0) + 1;
  return c;
}
export function setBonusNow(counts) {
  const out = [];
  for (const [f, n] of Object.entries(counts)) for (const t of [2, 4, 6]) if (n >= t) out.push([f, t, FAM[f].set[t]]);
  return out;
}
export function bonus(G) {
  const b = {atk: 0, hp: 0, spd: 0, coin: 0, tower: 0, steal: 0}, eq = equipped(G);
  for (const it of Object.values(eq)) {
    for (const a of itemAbs(it)) b[a.k] += a.v;
    for (const r of it.runes) { const v = runeValue(r); b[v.k] += v.v; }
  }
  for (const [, , o] of setBonusNow(setCounts(eq))) for (const [k, v] of Object.entries(o)) b[k] += v;
  return b;
}
export const setText = o => Object.entries(o).map(([k, v]) => `+${v}${ABIL[k][2]} ${ABIL[k][0]}`).join(', ');

/* ---------- Schmieden ---------- */
const CHANCE = [1, 1, 1, 1, .85, .7, .55, .45, .35, .28, .2]; // Chance für die Stufe lvl+1 = CHANCE[lvl+1]
export let FORGE_DISC = 0; export const setForgeDisc = v => { FORGE_DISC = Math.min(80, v); };
export const MOD = {forgeCh: 0, fuseDisc: 0, runeDisc: 0, unsock: 0};
export const setMods = o => { Object.assign(MOD, o); };
const disc = v => 1 - Math.min(.8, v / 100);
export const forgeCost = it => Math.max(1, Math.round(10 * (1 + it.rar * 1.6) * Math.pow(1.55, it.lvl) * (1 - FORGE_DISC / 100)));
export const forgeChance = it => Math.min(1, CHANCE[it.lvl + 1] + it.pity * .1 + MOD.forgeCh / 100);
export function forge(G, it) {
  if (it.lvl >= MAX_LV) return {ok: false, msg: 'Höchste Stufe erreicht'};
  const cost = forgeCost(it); if (G.coins < cost) return {ok: false, msg: 'Zu wenig Münzen'};
  G.coins -= cost;
  if (Math.random() < forgeChance(it)) { it.lvl++; it.pity = 0; return {ok: true, win: true, msg: `Gelungen! Jetzt +${it.lvl}`}; }
  it.pity++; return {ok: true, win: false, msg: 'Fehlschlag. Die nächste Chance ist um 10 % besser.'};
}

/* ---------- Verschmelzen ---------- */
export const canFuse = (a, b) => a !== b && a.fus < MAX_FUS && b.fus < MAX_FUS;
export const fuseCost = (a, b) => Math.round(40 * (1 + Math.max(a.rar, b.rar) * 1.5) * (1 + Math.max(a.fus, b.fus)) * disc(MOD.fuseDisc));
export function fusePreview(a, b) {
  const same = a.rar === b.rar;
  return `Qualität ${RAR[Math.max(a.rar, b.rar)][0]}${same ? ' (35 % Chance auf eine Stufe höher)' : ''}. Beide Teile werden verbraucht, eingesetzte Runen kommen zurück. Neue Familien, neue Boni.`;
}
export function fuse(G, a, b, slotName) {
  const cost = fuseCost(a, b); if (G.coins < cost) return null; G.coins -= cost;
  const rar = Math.min(5, Math.max(a.rar, b.rar) + (a.rar === b.rar && Math.random() < .35 ? 1 : 0));
  const pool = {};
  for (const it of [a, b]) for (const ab of itemAbs(it)) pool[ab.k] = pool[ab.k] === undefined ? [ab.v, 0] : [Math.max(pool[ab.k][0], ab.v), Math.min(pool[ab.k][0], ab.v)];
  let abs = Object.entries(pool).map(([k, [hi, lo]]) => ({k, v: +(hi + lo * .5).toFixed(1)})).sort((x, y) => y.v - x.v).slice(0, Math.min(5, [1, 1, 1, 2, 3, 4][rar]));
  const bonusAb = makeAbs(Math.min(5, rar + 1), abs.map(x => x.k))[0];
  if (bonusAb) abs.push({...bonusAb, f: true}); // Fusionsbonus
  const slot = SLOTS.find(s => s[0] === slotName) || SLOTS.find(s => s[0] === a.slot);
  const fams = [...new Set([...a.fams, ...b.fams])].slice(0, 3);
  const it = {id: Date.now() + Math.random(), slot: slot[0], icon: slot[1], g: slot[2], rar, ty: rar * 2 + (Math.random() < .5 ? 1 : 0), fams,
    lvl: Math.floor((a.lvl + b.lvl) / 4), sockets: Math.min(4, Math.max(a.sockets, b.sockets, SOCKETS[rar]) + 1), runes: [], fus: Math.max(a.fus, b.fus) + 1, pity: 0, abs};
  G.runes.push(...a.runes, ...b.runes);
  G.items = G.items.filter(x => x !== a && x !== b);
  for (const [s, id] of Object.entries(G.worn || {})) if (id === a.id || id === b.id) delete G.worn[s];
  G.items.push(it); return it;
}

/* ---------- Runen ---------- */
export function socketRune(G, it, ri) {
  if (it.runes.length >= it.sockets) return false;
  it.runes.push(G.runes.splice(ri, 1)[0]); return true;
}
export const unsocketCost = r => Math.max(1, Math.round(20 * (r.tier + 1) * disc(MOD.unsock)));
export const mergeCost = tier => Math.max(1, Math.round(25 * (tier + 1) * disc(MOD.runeDisc)));
export function unsocket(G, it, i) {
  const r = it.runes[i], c = unsocketCost(r); if (G.coins < c) return false;
  G.coins -= c; G.runes.push(it.runes.splice(i, 1)[0]); return true;
}
export function mergeRunes(G, t, tier) {
  const idx = G.runes.map((r, i) => (r.t === t && r.tier === tier ? i : -1)).filter(i => i >= 0);
  const cost = mergeCost(tier); if (idx.length < 3 || tier >= 2 || G.coins < cost) return false;
  G.coins -= cost; for (const i of idx.slice(0, 3).reverse()) G.runes.splice(i, 1);
  G.runes.push({t, tier: tier + 1}); return true;
}
export const sellPrice = it => Math.round(4 * Math.pow(3, it.rar) * (1 + .5 * it.lvl) + it.runes.length * 10);
