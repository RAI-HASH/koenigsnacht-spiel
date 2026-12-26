// Königsnacht – Händler: Tagesangebot, Preise, Neuwürfeln, Verkaufen, Glückstruhe
import * as IT from './items.js';
const rnd = (a = 0, b = 1) => a + (b - a) * Math.random();

export const MOD = {buy: 0, reroll: 0};
export const setMods = o => { Object.assign(MOD, o); };
const disc = v => 1 - Math.min(.7, v / 100);
export const itemPrice = it => Math.max(1, Math.round((IT.sellPrice(it) * 3.5 + IT.itemPower(it) * 2) * disc(MOD.buy)));
export const RUNE_PRICE = [60, 220, 800];
export const runePrice = r => Math.max(1, Math.round(RUNE_PRICE[r.tier] * disc(MOD.buy)));
const boostOf = G => G.wave * .35 + Object.keys(G.areas || {}).length * 1.5;

/* Neues Angebot: 6 Items (2 davon bevorzugen die Familien deiner Gebiete), 1 Geheimangebot (mindestens Selten), 3 Runen */
export function restock(G, keepRerolls = false) {
  const b = boostOf(G), items = [];
  for (let i = 0; i < 6; i++) items.push(IT.rollItem(G, b, i < 2 && G.favs && G.favs.length ? G.favs[(Math.random() * G.favs.length) | 0] : null));
  let sp = null;
  for (let t = 0; t < 14; t++) { sp = IT.rollItem(G, b + 4); if (sp.rar >= 3) break; }
  const got = Object.keys(G.areas || {}), gs = got.length && Math.random() < .3 ? IT.rollSpecial(G, x => got.some(a => x.grp === 'a:' + a)) : null;
  if (gs) sp = gs; // manchmal ein Gebiets-Sonderstück
  sp.special = true; items.push(sp);
  const runes = [IT.rollRune(G.wave * .3), IT.rollRune(G.wave * .3), IT.rollRune(G.wave * .3 + 2)];
  G.shop = {items, runes, rerolls: keepRerolls && G.shop ? G.shop.rerolls + 1 : 0};
}
export const rerollCost = G => Math.max(1, Math.round((40 + 30 * (G.shop ? G.shop.rerolls : 0) + G.wave * 3) * disc(MOD.reroll)));

export function buyItem(G, it) {
  const p = itemPrice(it), i = G.shop.items.indexOf(it); if (i < 0 || G.coins < p) return false;
  G.coins -= p; G.shop.items.splice(i, 1); delete it.special; G.items.push(it); return true;
}
export function buyRune(G, r) {
  const p = runePrice(r), i = G.shop.runes.indexOf(r); if (i < 0 || G.coins < p) return false;
  G.coins -= p; G.shop.runes.splice(i, 1); G.runes.push(r); return true;
}
export function reroll(G) { const c = rerollCost(G); if (G.coins < c) return false; G.coins -= c; restock(G, true); return true; }

/* Alles Unwichtige verkaufen: nicht getragen, höchstens Ungewöhnlich, nicht geschmiedet/verschmolzen */
export function bulkList(G) {
  const eq = Object.values(IT.equipped(G));
  return G.items.filter(it => !eq.includes(it) && !it.fav && it.rar <= 2 && !it.lvl && !it.fus);
}

/* Glückstruhe */
export const luckyCost = G => Math.round(120 + G.wave * 15);
export function lucky(G) {
  const c = luckyCost(G); if (G.coins < c) return null; G.coins -= c;
  const r = Math.random(), b = boostOf(G);
  if (r < .42) { const n = Math.round(c * rnd(.4, 2.4)); G.coins += n; return {text: `🪙 ${n} Münzen`, kind: 'coins'}; }
  if (r < .68) { const it = IT.rollItem(G, b + 3); G.items.push(it); return {text: `${it.icon} ${IT.itemName(it)}`, kind: 'item', rar: it.rar}; }
  if (r < .84) { const ru = IT.rollRune(G.wave * .4 + 2); G.runes.push(ru); return {text: `💎 ${IT.runeName(ru)}`, kind: 'rune'}; }
  if (r < .94) { const a = IT.rollRune(2), d = IT.rollRune(2); G.runes.push(a, d); return {text: `💎 ${IT.runeName(a)} + ${IT.runeName(d)}`, kind: 'rune'}; }
  if (r < .985) { let it = Math.random() < .5 ? IT.rollSpecial(G, x => x.grp === 'u') : null; if (!it) { it = IT.rollItem(G, b + 9); for (let t = 0; t < 10 && it.rar < 4; t++) it = IT.rollItem(G, b + 9); } G.items.push(it); return {text: `${it.icon} ${IT.itemName(it)}`, kind: 'item', rar: it.rar, jackpot: true}; }
  G.tp += 2; return {text: '🌳 2 Talentpunkte', kind: 'tp', jackpot: true};
}
