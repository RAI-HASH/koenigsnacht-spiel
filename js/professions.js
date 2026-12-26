// Königsnacht – Berufe: Erfahrung durch Tätigkeiten, bis Stufe 20, Boni je Stufe und Meilensteine
import * as TL from './talents.js';

export const MAXL = 20;
export const PROFS = [
  {id: 'winzer', name: 'Winzer', icon: '🍇', color: '#b06ae0', xp: 'Münzen im Dorf einsammeln, Nächte überstehen',
    per: {coin: 1, income: 2}, ms: {5: {coin: 3}, 10: {income: 10}, 15: {coin: 5}, 20: {coin: 8, income: 15}}},
  {id: 'schmied', name: 'Schmied', icon: '⚒️', color: '#ff9a4a', xp: 'Items schmieden und verschmelzen',
    per: {forge: 1.5, forgeCh: .5, fuseDisc: 1.5}, ms: {5: {forgeCh: 3}, 10: {forge: 8, fuseDisc: 8}, 15: {forgeCh: 4}, 20: {forgeCh: 5, forge: 10, fuseDisc: 10}}},
  {id: 'schatz', name: 'Schatzsucher', icon: '⛏️', color: '#ffd23f', xp: 'Münzen und Truhen im Dungeon, geschaffte Ebenen',
    per: {dgcoin: 2, rune: 1}, ms: {5: {keep: 10}, 10: {keep: 10, dgcoin: 10}, 15: {keep: 10}, 20: {keep: 10, dgcoin: 15}}},
  {id: 'alch', name: 'Alchemist', icon: '🧪', color: '#5adfa0', xp: 'Runen einsetzen, entfernen und verschmelzen',
    per: {runeDisc: 2.5, unsock: 4, rune: 1}, ms: {5: {runeDisc: 10}, 10: {unsock: 20}, 15: {rune: 10}, 20: {runeDisc: 15, unsock: 20}}},
  {id: 'haendler', name: 'Kaufmann', icon: '🤝', color: '#5ab0ff', xp: 'Beim Händler kaufen, verkaufen und Truhen öffnen',
    per: {sell: 1, buyDisc: 1, rerollDisc: 2}, ms: {5: {buyDisc: 4}, 10: {sell: 5, rerollDisc: 10}, 15: {buyDisc: 5}, 20: {sell: 8, buyDisc: 6, rerollDisc: 15}}},
];
export const byId = id => PROFS.find(p => p.id === id);
export const UNITS = {...TL.UNITS,
  forgeCh: ['Schmiede-Chance', '%'], fuseDisc: ['günstigeres Verschmelzen', '%'], dgcoin: ['Dungeon-Münzen', '%'], keep: ['Münzen bleiben bei Tod im Dungeon', '%'],
  runeDisc: ['günstigere Runen-Verschmelzung', '%'], unsock: ['günstigeres Runen-Entfernen', '%'], buyDisc: ['günstigere Händlerpreise', '%'], rerollDisc: ['günstigeres Neuwürfeln', '%']};
export const statText = st => Object.entries(st).map(([k, v]) => `+${+v.toFixed(1)}${UNITS[k][1]} ${UNITS[k][0]}`).join(', ');

export const need = l => Math.round(16 * Math.pow(l, 1.5));
export function progress(G, id) {
  let rem = (G.prof && G.prof[id]) || 0, l = 1;
  while (l < MAXL && rem >= need(l)) { rem -= need(l); l++; }
  return {lv: l, cur: l >= MAXL ? 0 : Math.floor(rem), need: l >= MAXL ? 0 : need(l)};
}
export const level = (G, id) => progress(G, id).lv;
export const totalLevels = G => PROFS.reduce((a, p) => a + level(G, p.id) - 1, 0);

/* Boni eines Berufs auf einer Stufe */
export function profStats(p, lv) {
  const s = {};
  for (const [k, v] of Object.entries(p.per)) s[k] = v * (lv - 1);
  for (const [m, o] of Object.entries(p.ms)) if (lv >= +m) for (const [k, v] of Object.entries(o)) s[k] = (s[k] || 0) + v;
  return s;
}
export function stats(G) {
  const out = {};
  for (const p of PROFS) for (const [k, v] of Object.entries(profStats(p, level(G, p.id)))) out[k] = (out[k] || 0) + v;
  return out;
}
/* Was bringt die nächste Stufe? */
export function nextGain(p, lv) {
  if (lv >= MAXL) return null;
  const a = profStats(p, lv), b = profStats(p, lv + 1), d = {};
  for (const k of Object.keys(b)) if (b[k] - (a[k] || 0) > 1e-9) d[k] = b[k] - (a[k] || 0);
  return d;
}
