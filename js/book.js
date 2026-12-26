// Königsnacht – Sammelbuch (Items, Gegner, Runen) und Erfolge
import * as IT from './items.js';
import * as TL from './talents.js';
import * as PR from './professions.js';
import {SPECIALS, STANDARD_COUNT, specialById} from './catalog.js';

export const newBook = () => ({v: 2, items: {}, runes: {}, kills: {}});
/* Alte Spielstände: Schlüssel Familie|Platz|Seltenheit werden zu Familie|Platz|Typ (erster Typ der Seltenheit) */
export function loadBook(saved) { const b = {...newBook(), ...(saved || {})}; if (saved && !saved.v) { delete b.v; migrateBook(saved, b); } return b; }
export function migrateBook(saved, book) {
  if (!saved || saved.v) return;
  const out = {};
  for (const [k, v] of Object.entries(book.items || {})) { const m = k.split('|'); if (m.length === 3) out[`${m[0]}|${m[1]}|${m[2] * 2}`] = v; }
  book.items = out; book.v = 2;
}
export const newStats = () => ({lucky: 0, buys: 0, lost: 0, skills: 0, tlv: 0, towers: 0, walls: 0, coins: 0, forge: 0, fus: 0, sets: 0, tal: 0, traps: 0});
export const FAMS = Object.keys(IT.FAM), SLOTN = IT.SLOTS.map(s => s[0]);
export const PER_FAM = SLOTN.length * 12, TOTAL = STANDARD_COUNT + SPECIALS.length;
export const entryKey = (f, slot, ty) => `${f}|${slot}|${ty}`;
export const tyOf = it => it.ty !== undefined ? it.ty : it.rar * 2;
export const spKey = id => 'S:' + id;
export const ENEMIES = [
  ['imp', '👹', 'Kobold'], ['runner', '💨', 'Läufer'], ['brute', '🦍', 'Brocken'], ['skel', '💀', 'Skelett'], ['wolf', '🐺', 'Wolf'],
  ['bandit', '🗡️', 'Räuber'], ['geist', '👻', 'Geist'], ['golem', '🗿', 'Golem'], ['troll', '👺', 'Troll'], ['boss', '👑', 'Boss'],
];

/* Ein Item im Buch eintragen (zählt für jede seiner Familien). Gibt die Zahl neuer Einträge zurück. */
export function noteItem(G, it) {
  let n = 0;
  if (it.sp) { const k = spKey(it.sp); if (!G.book.items[k]) { G.book.items[k] = 1; n++; } return n; }
  for (const f of it.fams || []) { const k = entryKey(f, it.slot, tyOf(it)); if (!G.book.items[k]) { G.book.items[k] = 1; n++; } }
  return n;
}
export function noteRune(G, r) { const k = r.t + ':' + r.tier; if (G.book.runes[k]) return 0; G.book.runes[k] = 1; return 1; }

/* Alles, was gerade im Besitz ist, eintragen, und Höchstwerte für Erfolge merken */
export function sync(G) {
  let n = 0; const st = G.stats;
  for (const it of G.items) { n += noteItem(G, it); for (const r of it.runes) n += noteRune(G, r); st.forge = Math.max(st.forge, it.lvl || 0); st.fus = Math.max(st.fus, it.fus || 0); }
  for (const r of G.runes) n += noteRune(G, r);
  st.coins = Math.max(st.coins, Math.floor(G.coins));
  st.tlv = Math.max(st.tlv, ...G.towers.map(t => (t ? t.lv : 0)));
  st.towers = Math.max(st.towers, G.towers.filter(Boolean).length);
  st.walls = Math.max(st.walls, G.walls.size);
  st.tal = Math.max(st.tal, TL.spent(G));
  st.sets = Math.max(st.sets, ...Object.values(IT.setCounts(IT.equipped(G))), 0);
  return n;
}

export const famFound = (G, f) => { let c = 0; for (const s of SLOTN) for (let t = 0; t < 12; t++) if (G.book.items[entryKey(f, s, t)]) c++; return c; };
export const specialFound = G => SPECIALS.filter(s => G.book.items[spKey(s.id)]).length;
export const itemsFound = G => Object.keys(G.book.items).length;

const STATS = {
  kills: G => Object.values(G.book.kills).reduce((a, b) => a + b, 0), boss: G => G.book.kills.boss || 0,
  nights: G => G.best, dungeon: G => G.dgBest, areas: G => Object.keys(G.areas).length,
  found: itemsFound, legend: G => Object.keys(G.book.items).filter(k => k.startsWith('S:') ? specialById[k.slice(2)] && specialById[k.slice(2)].rar === 5 : /\|1[01]$/.test(k)).length,
  runes: G => Object.keys(G.book.runes).length, famfull: G => FAMS.filter(f => famFound(G, f) >= PER_FAM).length,
  forge: G => G.stats.forge, fus: G => G.stats.fus, lucky: G => G.stats.lucky, buys: G => G.stats.buys, coins: G => G.stats.coins, tal: G => G.stats.tal, prof: G => PR.totalLevels(G), traps: G => G.stats.traps,
  towers: G => G.stats.towers, tlv: G => G.stats.tlv, walls: G => G.stats.walls, skills: G => G.stats.skills, lost: G => G.stats.lost, sets: G => G.stats.sets,
};
export const statOf = (G, k) => STATS[k](G);

const S = (id, name, icon, stat, goals, text, coins, tp = []) => ({id, name, icon, stat, goals, text, coins, tp});
export const SERIES = [
  S('kills', 'Gegnerschreck', '⚔️', 'kills', [50, 250, 1000, 5000, 20000], n => `Besiege ${n} Gegner`, [40, 150, 500, 2000, 8000], [0, 1, 1, 2, 3]),
  S('boss', 'Bosskiller', '👑', 'boss', [1, 5, 20, 50], n => `Besiege ${n} Boss${n > 1 ? 'e' : ''}`, [100, 400, 1500, 5000], [1, 1, 2, 3]),
  S('nights', 'Nachtwächter', '🌙', 'nights', [5, 15, 30, 60, 100], n => `Überstehe Nacht ${n}`, [60, 200, 600, 2000, 6000], [1, 1, 2, 2, 3]),
  S('dungeon', 'Tiefengräber', '🕳️', 'dungeon', [3, 5, 10, 20, 40], n => `Schaffe Dungeon-Ebene ${n}`, [80, 200, 700, 2500, 8000], [0, 1, 1, 2, 3]),
  S('areas', 'Eroberer', '🚩', 'areas', [1, 3, 5, 8], n => `Erobere ${n} Gebiet${n > 1 ? 'e' : ''}`, [100, 400, 1200, 4000], [1, 1, 2, 3]),
  S('found', 'Sammler', '📖', 'found', [25, 100, 300, 600, 1100], n => `Finde ${n} verschiedene Item-Designs`, [50, 200, 800, 3000, 10000], [0, 1, 2, 3, 5]),
  S('legend', 'Legendenjäger', '✨', 'legend', [1, 5, 15, 40, 100], n => `Finde ${n} ${n > 1 ? 'legendäre Designs' : 'legendäres Design'}`, [200, 600, 2000, 6000, 15000], [1, 1, 2, 3, 5]),
  S('famfull', 'Familienbande', '🧬', 'famfull', [1, 3, 8], n => `Vervollständige ${n} ${n > 1 ? 'Familien' : 'Familie'} im Sammelbuch (je 120 Designs)`, [3000, 8000, 25000], [3, 4, 6]),
  S('runes', 'Runenkenner', '💎', 'runes', [3, 9, 18], n => `Finde ${n} verschiedene Runen`, [100, 500, 3000], [0, 1, 2]),
  S('forge', 'Schmied', '🔨', 'forge', [3, 6, 10], n => `Schmiede ein Teil auf +${n}`, [80, 400, 3000], [0, 1, 2]),
  S('fus', 'Verschmelzer', '🔀', 'fus', [1, 2, 3], n => `Verschmelze ein Teil ${n}×`, [100, 400, 1500], [0, 1, 2]),
  S('sets', 'Setträger', '🛡️', 'sets', [2, 4, 6], n => `Trage ${n} Teile einer Familie gleichzeitig`, [80, 400, 2000], [0, 1, 2]),
  S('lucky', 'Glückskind', '🎁', 'lucky', [1, 10, 50], n => `Öffne ${n} Glückstruhe${n > 1 ? 'n' : ''}`, [50, 300, 1500], [0, 0, 1]),
  S('buys', 'Stammkunde', '🧺', 'buys', [1, 10, 50], n => `Kaufe ${n}× beim Händler`, [40, 250, 1200], [0, 0, 1]),
  S('coins', 'Goldschatz', '🪙', 'coins', [1000, 10000, 100000, 1000000], n => `Besitze gleichzeitig ${n.toLocaleString('de-DE')} Münzen`, [100, 500, 3000, 15000], [0, 1, 2, 4]),
  S('tal', 'Weiser König', '🌳', 'tal', [10, 30, 60, 100], n => `Gib ${n} Talentpunkte aus`, [100, 500, 2000, 6000], [0, 1, 1, 2]),
  S('prof', 'Meister seines Fachs', '🛠️', 'prof', [5, 15, 35, 60, 95], n => `Steigere deine Berufe um zusammen ${n} Stufen`, [60, 250, 1000, 3500, 10000], [0, 1, 1, 2, 3]),
  S('traps', 'Fallensteller', '🪤', 'traps', [25, 150, 600], n => `Löse ${n} Fallen aus`, [60, 300, 1500], [0, 1, 1]),
  S('towers', 'Turmherr', '🗼', 'towers', [4, 8, 12], n => `Habe ${n} Türme gleichzeitig`, [80, 400, 2000], [0, 1, 2]),
  S('tlv', 'Festungsbauer', '🏯', 'tlv', [3, 5], n => `Baue einen Turm auf Stufe ${n}`, [100, 600], [0, 1]),
  S('walls', 'Mauerbauer', '🧱', 'walls', [30, 100, 250], n => `Habe ${n} Mauerstücke gleichzeitig`, [60, 300, 1500], [0, 0, 1]),
  S('skills', 'Skillmeister', '🌀', 'skills', [50, 300, 1500], n => `Setze ${n} Skills ein`, [60, 300, 1500], [0, 1, 1]),
  S('lost', 'Aus Fehlern lernen', '💀', 'lost', [1, 5], n => `Verliere ${n === 1 ? 'eine Schlacht' : n + ' Schlachten'}`, [20, 100], [0, 0]),
];
export const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
export const achTotal = () => SERIES.reduce((a, s) => a + s.goals.length, 0);
export const achDone = G => SERIES.reduce((a, s) => a + s.goals.filter((_, i) => G.ach[s.id + i]).length, 0);

/* Neu erreichte Erfolge belohnen. Gibt eine Liste für die Anzeige zurück. */
export function checkAch(G) {
  const out = [];
  for (const s of SERIES) {
    const v = statOf(G, s.stat);
    s.goals.forEach((goal, i) => {
      const id = s.id + i; if (G.ach[id] || v < goal) return;
      G.ach[id] = 1; G.coins += s.coins[i]; G.tp += s.tp[i] || 0;
      out.push({name: `${s.name} ${ROMAN[i]}`, icon: s.icon, coins: s.coins[i], tp: s.tp[i] || 0});
    });
  }
  return out;
}
