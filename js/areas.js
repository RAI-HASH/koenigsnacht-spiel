// Königsnacht – Gebietskarte: Daten der Gebiete (Reihenfolge = Weg nach oben)
// lvl = Stärke des Eroberungskampfs, need = so viele Nächte musst du im Dorf überstanden haben,
// mix = Gegner (Gewicht), pads = zusätzliche Bauplätze, income = Münzen pro Nacht, fam = bevorzugtes Set
export const AREAS = [
  {id: 'rebhang', tint: '#7acb3a', name: 'Rebhang', icon: '🍇', x: 28, y: 104, lvl: 3, need: 2, mix: {imp: 1, runner: .5}, pads: 1, income: 6, fam: 'winzer', boss: 'Rebenkobold',
    text: 'Sonnige Weinberge direkt vor dem Dorf. Kobolde plündern die Ernte.'},
  {id: 'wolfswald', tint: '#8899aa', name: 'Wolfswald', icon: '🐺', x: 70, y: 96, lvl: 6, need: 5, mix: {wolf: 1, imp: .4}, pads: 1, income: 9, fam: 'schatten', boss: 'Alphawolf',
    text: 'Dunkle Kiefern, Rudel von schnellen Wölfen.'},
  {id: 'ruinen', tint: '#c8c4a8', name: 'Alte Ruinen', icon: '🏚️', x: 30, y: 82, lvl: 10, need: 9, mix: {skel: 1, geist: .6}, pads: 1, income: 12, fam: 'stern', boss: 'Knochenfürst',
    text: 'Verfallene Mauern. Skelette und Geister wachen über alte Schätze.'},
  {id: 'frosthoehen', tint: '#5ac8ff', name: 'Frosthöhen', icon: '❄️', x: 70, y: 70, lvl: 14, need: 13, mix: {wolf: .6, golem: .5, bandit: .7}, pads: 1, income: 16, fam: 'frost', boss: 'Eisgolem',
    text: 'Verschneite Pässe. Räuber, Wölfe und Steinriesen.'},
  {id: 'glutschlucht', tint: '#ff5a1a', name: 'Glutschlucht', icon: '🌋', x: 30, y: 56, lvl: 19, need: 18, mix: {brute: .8, bandit: .8, imp: 1}, pads: 0, income: 20, fam: 'glut', boss: 'Schlackenfürst',
    text: 'Heiße Spalten, Rauch und wütende Brocken.'},
  {id: 'donnerpass', tint: '#ffe14a', name: 'Donnerpass', icon: '⛈️', x: 68, y: 44, lvl: 25, need: 24, mix: {troll: .6, runner: 1, geist: .8}, pads: 0, income: 26, fam: 'donner', boss: 'Sturmtroll',
    text: 'Blitze zucken zwischen den Felsen. Trolle trampeln durchs Gewitter.'},
  {id: 'drachenhort', tint: '#ff3030', name: 'Drachenhort', icon: '🐉', x: 30, y: 30, lvl: 32, need: 31, mix: {troll: .7, golem: .7, brute: .7, geist: .5}, pads: 0, income: 32, fam: 'drache', boss: 'Hortwächter',
    text: 'Gold, Knochen und ein Wächter, der niemanden vorbeilässt.'},
  {id: 'eisenfeste', tint: '#b0b8d8', name: 'Eisenfeste', icon: '🏰', x: 62, y: 16, lvl: 40, need: 39, mix: {troll: .8, golem: .8, bandit: 1, skel: .8}, pads: 0, income: 40, fam: 'eisen', boss: 'Eisenkönig',
    text: 'Die Festung des Gegenkönigs. Wer sie nimmt, regiert das Tal.'},
];
export const areaById = id => AREAS.find(a => a.id === id);
export const mapIncome = G => AREAS.reduce((s, a) => s + (G.areas[a.id] ? a.income : 0), 0);
export const mapPads = G => AREAS.reduce((s, a) => s + (G.areas[a.id] ? a.pads : 0), 0);
export const favFams = G => AREAS.filter(a => G.areas[a.id]).map(a => a.fam);
export const unlocked = (G, i) => (i === 0 || G.areas[AREAS[i - 1].id]) && G.wave >= AREAS[i].need;
export function pickType(mix) {
  const tot = Object.values(mix).reduce((a, b) => a + b, 0); let r = Math.random() * tot;
  for (const [t, w] of Object.entries(mix)) { if ((r -= w) < 0) return t; }
  return Object.keys(mix)[0];
}
