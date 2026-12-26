// Königsnacht – Talentbaum des Königs: 4 Äste, Talente mit Rängen, Voraussetzungen und Wirkung
// stat: Wirkung pro Rang. req: [id, Mindestrang]. cost: Talentpunkte pro Rang (Standard 1).
export const BRANCHES = [
  {id: 'krieger', name: 'Krieger', icon: '⚔️', color: '#ff6a5a'},
  {id: 'waechter', name: 'Wächter', icon: '🛡️', color: '#5ab0ff'},
  {id: 'baumeister', name: 'Baumeister', icon: '🏗️', color: '#ffb44a'},
  {id: 'winzer', name: 'Winzer', icon: '🍇', color: '#b06ae0'},
];
// Einheiten der Werte (für die Anzeige)
export const UNITS = {
  atk: ['Angriff', '%'], hp: ['Leben', '%'], spd: ['Lauftempo', '%'], coin: ['Münzfund', '%'], tower: ['Turmschaden', '%'], steal: ['Lebensraub', '%'],
  crit: ['Krit-Chance', '%'], critd: ['Krit-Schaden', '%'], skdmg: ['Skill-Schaden', '%'], cdr: ['schnellere Skills', '%'], rollcd: ['schnellere Rolle', '%'],
  regen: ['Leben pro Sekunde', '%'], dmgred: ['weniger Schaden', '%'], revive: ['schneller zurück nach K.O.', ' s'], heal: ['stärkerer Winzerruf', '%'],
  tcd: ['Turm-Feuerrate', '%'], range: ['Turm-Reichweite', '%'], hallhp: ['Hallenleben', '%'], wallhp: ['Mauerleben', '%'], tcost: ['günstigere Türme', '%'], rep: ['günstigere Reparatur', '%'],
  luck: ['Itemglück', '%'], rune: ['Runenglück', '%'], income: ['Nachtbelohnung', '%'], sell: ['Verkaufspreis', '%'], forge: ['günstigeres Schmieden', '%'],
};
const T = (br, id, name, icon, max, stat, req = null, cost = 1, tier = 0) => ({br, id, name, icon, max, stat, req, cost, tier});
export const TALENTS = [
  // ---- Krieger
  T('krieger', 'klinge', 'Scharfe Klinge', '🗡️', 5, {atk: 4}),
  T('krieger', 'krit', 'Kritischer Hieb', '💥', 5, {crit: 3}, ['klinge', 1], 1, 1),
  T('krieger', 'wucht', 'Wuchtschlag', '🔨', 3, {critd: 15}, ['krit', 2], 1, 2),
  T('krieger', 'blut', 'Blutdurst', '🩸', 4, {steal: .5}, ['klinge', 2], 1, 1),
  T('krieger', 'wirbel', 'Rebenmeister', '🌀', 5, {skdmg: 8}, ['klinge', 1], 1, 1),
  T('krieger', 'flink', 'Flinke Hände', '⚡', 5, {cdr: 4}, ['wirbel', 2], 1, 2),
  T('krieger', 'roll', 'Rollkünstler', '🤸', 4, {rollcd: 8}, ['flink', 1], 1, 3),
  T('krieger', 'zorn', 'Königlicher Zorn', '👑', 1, {atk: 20, crit: 10}, ['wucht', 2], 4, 3),
  // ---- Wächter
  T('waechter', 'herz', 'Starkes Herz', '❤️', 5, {hp: 5}),
  T('waechter', 'haut', 'Dicke Haut', '🪨', 5, {dmgred: 3}, ['herz', 1], 1, 1),
  T('waechter', 'regen', 'Erholung', '🌿', 5, {regen: .3}, ['herz', 2], 1, 1),
  T('waechter', 'fuss', 'Flinke Füße', '👟', 5, {spd: 3}, ['herz', 1], 1, 1),
  T('waechter', 'ruf', 'Rettender Ruf', '📯', 3, {heal: 12}, ['regen', 2], 1, 2),
  T('waechter', 'stur', 'Unerschütterlich', '⛓️', 3, {revive: .5}, ['haut', 2], 1, 2),
  T('waechter', 'turm', 'Eiserner Wille', '🏯', 1, {hp: 25, dmgred: 8}, ['stur', 2], 4, 3),
  // ---- Baumeister
  T('baumeister', 'schuss', 'Gute Bolzen', '🏹', 5, {tower: 5}),
  T('baumeister', 'feuer', 'Schnelles Nachladen', '⏱️', 5, {tcd: 3}, ['schuss', 1], 1, 1),
  T('baumeister', 'reich', 'Weitsicht', '🔭', 4, {range: 3}, ['schuss', 2], 1, 1),
  T('baumeister', 'halle', 'Dicke Mauern der Halle', '🏰', 5, {hallhp: 6}, ['schuss', 1], 1, 1),
  T('baumeister', 'mauer', 'Starke Mauern', '🧱', 5, {wallhp: 8}, ['halle', 1], 1, 2),
  T('baumeister', 'spar', 'Sparsamer Bau', '🪙', 5, {tcost: 3}, ['feuer', 1], 1, 2),
  T('baumeister', 'rep', 'Handwerker', '🔧', 5, {rep: 6}, ['mauer', 1], 1, 3),
  T('baumeister', 'meister', 'Festungsmeister', '🗼', 1, {tower: 15, tcd: 10, hallhp: 10}, ['spar', 2], 4, 3),
  // ---- Winzer
  T('winzer', 'ernte', 'Gute Ernte', '🌾', 5, {coin: 4}),
  T('winzer', 'glueck', 'Glückspilz', '🍀', 5, {luck: 4}, ['ernte', 1], 1, 1),
  T('winzer', 'rune', 'Runensucher', '💎', 5, {rune: 6}, ['glueck', 1], 1, 2),
  T('winzer', 'lohn', 'Fleißige Winzer', '🧺', 5, {income: 8}, ['ernte', 2], 1, 1),
  T('winzer', 'handel', 'Geschickter Händler', '🤝', 5, {sell: 4}, ['lohn', 1], 1, 2),
  T('winzer', 'schmied', 'Schmiedefreund', '⚒️', 5, {forge: 4}, ['handel', 1], 1, 3),
  T('winzer', 'koenig', 'Weinkönig', '🍷', 1, {coin: 20, luck: 10, income: 15}, ['rune', 2], 4, 3),
];
export const byId = id => TALENTS.find(t => t.id === id);
export const rankOf = (G, id) => (G.talents && G.talents[id]) || 0;
export function stats(G) {
  const s = {};
  for (const t of TALENTS) { const r = rankOf(G, t.id); if (r) for (const [k, v] of Object.entries(t.stat)) s[k] = (s[k] || 0) + v * r; }
  return s;
}
export const spent = G => TALENTS.reduce((a, t) => a + rankOf(G, t.id) * t.cost, 0);
export const isOpen = (G, t) => !t.req || rankOf(G, t.req[0]) >= t.req[1];
export const canBuy = (G, t) => isOpen(G, t) && rankOf(G, t.id) < t.max && G.tp >= t.cost;
export function buy(G, t) { if (!canBuy(G, t)) return false; G.talents[t.id] = rankOf(G, t.id) + 1; G.tp -= t.cost; return true; }
export const respecCost = G => spent(G) ? 100 + 20 * spent(G) : 0;
export function respec(G) { const c = respecCost(G); if (!c || G.coins < c) return false; G.coins -= c; G.tp += spent(G); G.talents = {}; return true; }
export const statText = st => Object.entries(st).map(([k, v]) => `+${+v.toFixed(1)}${UNITS[k][1]} ${UNITS[k][0]}`).join(', ');
