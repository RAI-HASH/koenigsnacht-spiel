// Königsnacht – Item-Katalog: 1.100 Designs mit festen Namen
//  960 Standard-Items = 10 Plätze × 12 Typen (2 je Seltenheit) × 8 Familien   → Name = Familie + Typ, z. B. "Frost-Rapier"
//   80 Gebiets-Stücke = 8 Gebiete × 10 Plätze (Boss der Gebiete, Boss-Nächte, Händler)
//   40 Dungeon-Stücke = 4 Optiken × 10 Plätze (Dungeon-Bosse, Dungeon-Truhen)
//   20 Unikate        = 10 Plätze × 2 (Boss-Nächte, Glückstruhe)

export const SLOT_NAMES = ['Schwert', 'Bogen', 'Stab', 'Helm', 'Brustpanzer', 'Handschuhe', 'Stiefel', 'Ring', 'Amulett', 'Umhang'];

/* 12 Typen je Platz: Index 0/1 = Normal, 2/3 = Gewöhnlich, 4/5 = Ungewöhnlich, 6/7 = Selten, 8/9 = Außergewöhnlich, 10/11 = Legendär */
export const TYPES = {
  Schwert: ['Rostklinge', 'Kurzschwert', 'Langschwert', 'Säbel', 'Rapier', 'Krummsäbel', 'Breitschwert', 'Bastardschwert', 'Zweihänder', 'Prunkklinge', 'Königsschwert', 'Himmelsspalter'],
  Bogen: ['Astbogen', 'Jagdbogen', 'Kurzbogen', 'Hornbogen', 'Langbogen', 'Reiterbogen', 'Kriegsbogen', 'Schuppenbogen', 'Prunkbogen', 'Windbogen', 'Adlerbogen', 'Himmelsbogen'],
  Stab: ['Wanderstab', 'Knotenstab', 'Hirtenstab', 'Eichenstab', 'Zauberstab', 'Kristallstab', 'Runenstab', 'Weisenstab', 'Mondstab', 'Hexenstab', 'Weltenzepter', 'Königszepter'],
  Helm: ['Lederkappe', 'Topfhelm', 'Kettenhaube', 'Stahlhut', 'Visierhelm', 'Nasalhelm', 'Kriegshelm', 'Hörnerhelm', 'Paradehelm', 'Greifenhelm', 'Löwenhelm', 'Königskrone'],
  Brustpanzer: ['Leinenwams', 'Lederharnisch', 'Kettenhemd', 'Schuppenpanzer', 'Ringpanzer', 'Plattenweste', 'Kürass', 'Schienenpanzer', 'Prunkpanzer', 'Ritterharnisch', 'Königsharnisch', 'Heldenpanzer'],
  Handschuhe: ['Stoffhandschuhe', 'Lederhandschuhe', 'Fäustlinge', 'Armschienen', 'Kettenhandschuhe', 'Reiterhandschuhe', 'Stulpenhandschuhe', 'Kampfhandschuhe', 'Plattenhandschuhe', 'Prunkhandschuhe', 'Meisterfäuste', 'Kronenhandschuhe'],
  Stiefel: ['Holzschuhe', 'Lederstiefel', 'Wanderstiefel', 'Bundschuhe', 'Reitstiefel', 'Kettenstiefel', 'Kampfstiefel', 'Schienenstiefel', 'Jägerstiefel', 'Prunkstiefel', 'Siebenmeilenstiefel', 'Königsstiefel'],
  Ring: ['Bastring', 'Kupferring', 'Silberring', 'Bronzering', 'Siegelring', 'Perlenring', 'Rubinring', 'Smaragdring', 'Saphirring', 'Diamantring', 'Königsring', 'Ewigkeitsring'],
  Amulett: ['Holzanhänger', 'Knochenamulett', 'Zahnkette', 'Bernsteinkette', 'Silberamulett', 'Glücksamulett', 'Mondamulett', 'Jadeamulett', 'Sonnenamulett', 'Weisenamulett', 'Königsamulett', 'Weltenherz'],
  Umhang: ['Lumpenmantel', 'Wollumhang', 'Reisemantel', 'Filzumhang', 'Wolfsumhang', 'Reiterumhang', 'Kriegsmantel', 'Pelzumhang', 'Samtumhang', 'Prunkmantel', 'Königsmantel', 'Purpurmantel'],
};

/* Sonderstücke: je Gruppe 10 Namen in der Reihenfolge der Plätze (Schwert … Umhang) */
export const AREA_SETS = {
  rebhang: ['Rebschere des Kobolds', 'Weidenbogen vom Hang', 'Rebstock-Stab', 'Strohhut der Lese', 'Winzerschürzen-Wams', 'Erntehandschuhe', 'Fassstampfer-Stiefel', 'Traubenring', 'Most-Amulett', 'Lesemantel'],
  wolfswald: ['Rudelreißer', 'Nachtjäger-Bogen', 'Kiefernstab', 'Wolfskopfhelm', 'Fellharnisch des Alphas', 'Klauenhandschuhe', 'Pirschstiefel', 'Fangzahnring', 'Heulamulett', 'Wolfspelzmantel'],
  ruinen: ['Grabklinge', 'Bogen der Totenwache', 'Knochenstab des Fürsten', 'Helm der Alten Wache', 'Bruchstein-Harnisch', 'Schatzgräber-Handschuhe', 'Moderstiefel', 'Siegelring der Ruinen', 'Amulett der letzten Wache', 'Staubmantel'],
  frosthoehen: ['Eiszapfenklinge', 'Gletscherbogen', 'Schneesturm-Stab', 'Eisgolem-Helm', 'Panzer aus Gletschereis', 'Frostbeißer-Handschuhe', 'Schneeschuhe des Pfadfinders', 'Reifring', 'Amulett der weißen Stille', 'Mantel des ewigen Winters'],
  glutschlucht: ['Schlackenschneide', 'Rauchbogen', 'Funkenstab', 'Schmiedemeister-Haube', 'Lavapanzer', 'Zangenhandschuhe', 'Aschestiefel', 'Glutkernring', 'Esse-Amulett', 'Rußmantel'],
  donnerpass: ['Wetterklinge', 'Gewitterbogen', 'Stab des Sturmtrolls', 'Helm der Wolkenspalter', 'Blitzableiter-Harnisch', 'Faust des Donners', 'Sturmläufer-Stiefel', 'Ring des Wetterleuchtens', 'Amulett des Hagelkorns', 'Regenmantel der Gipfel'],
  drachenhort: ['Drachenzahn-Schwert', 'Hortwächter-Bogen', 'Stab der Goldflamme', 'Helm der Schuppenkrone', 'Schuppenharnisch des Hortes', 'Klauenfäuste', 'Stiefel aus Drachenhaut', 'Goldhort-Ring', 'Amulett des Drachenherzens', 'Flügelmantel'],
  eisenfeste: ['Klinge des Gegenkönigs', 'Zinnenbogen', 'Stab des Eisernen Rates', 'Helm der Eisenfeste', 'Bollwerk-Harnisch', 'Handschuhe des Torwächters', 'Marschstiefel der Garde', 'Ring des Gegenkönigs', 'Amulett der Festungsherren', 'Banner-Mantel'],
};
export const DUNGEON_SETS = [
  ['Verlies-Henker', 'Kerkerbogen', 'Stab des Gefangenen', 'Helm des Kerkermeisters', 'Verlies-Harnisch', 'Kettenfäuste', 'Stiefel der Wache', 'Zellenschlüssel-Ring', 'Amulett der Tiefe', 'Mantel des Kerkers'], // Verlies
  ['Eissplitter-Dolch', 'Bogen der Eishöhle', 'Stab der Kältekönigin', 'Helm aus Eiskristall', 'Panzer des Eiskellers', 'Frosthandschuhe der Tiefe', 'Gletscher-Stiefel', 'Ring des klaren Eises', 'Amulett des Schneeherzens', 'Mantel aus Raureif'], // Eiskeller
  ['Magmaklinge', 'Bogen der Glutkammer', 'Stab des Feuerschlunds', 'Helm der Kohlenwache', 'Harnisch aus Glutstein', 'Handschuhe der Schmelze', 'Lavaläufer-Stiefel', 'Ring der Weißglut', 'Amulett des Funkenherzens', 'Mantel der Asche'], // Glutkammer
  ['Kristallsäbel', 'Bogen der Splitter', 'Stab des Echos', 'Helm der Kristallkrone', 'Prismenpanzer', 'Handschuhe der Facetten', 'Stiefel des Leuchtens', 'Amethystring', 'Amulett des Kristallherzens', 'Mantel des Schimmers'], // Kristallgrotte
];
export const UNIQUES = [
  ['Traubenkönigs Schwert', 'Klinge der ewigen Nacht'], ['Bogen der letzten Ernte', 'Rheingold-Bogen'], ['Zepter des Winzerkönigs', 'Stab des Zinnenwächters'],
  ['Krone des Traubenkönigs', 'Helm des Zinnenwächters'], ['Harnisch der Weinberge', 'Panzer der ewigen Nacht'], ['Handschuhe der Kelter', 'Fäuste des Rheintals'],
  ['Stiefel der Weinlese', 'Wanderschuhe der Könige'], ['Siegelring des Winzerkönigs', 'Ring des Rheingolds'], ['Amulett der Weinberge', 'Herz der Königsnacht'], ['Mantel der Weinkönigin', 'Umhang der Mitternacht'],
];
// Familie und Seltenheit der Sonderstücke
export const AREA_RAR = [3, 3, 3, 4, 4, 4, 5, 5];
export const DUNGEON_FAM = ['eisen', 'frost', 'glut', 'stern'];
export const UNIQUE_FAM = ['winzer', 'schatten'];

/* Alle Sonderstücke als Liste: {id, name, slot, rar, fam, grp, gname} */
export const SPECIALS = [];
export const AREA_IDS = Object.keys(AREA_SETS);
export const AREA_FAM = {rebhang: 'winzer', wolfswald: 'schatten', ruinen: 'stern', frosthoehen: 'frost', glutschlucht: 'glut', donnerpass: 'donner', drachenhort: 'drache', eisenfeste: 'eisen'};
const GROUP_NAME = {rebhang: 'Rebhang', wolfswald: 'Wolfswald', ruinen: 'Alte Ruinen', frosthoehen: 'Frosthöhen', glutschlucht: 'Glutschlucht', donnerpass: 'Donnerpass', drachenhort: 'Drachenhort', eisenfeste: 'Eisenfeste'};
const DG_NAME = ['Verlies', 'Eiskeller', 'Glutkammer', 'Kristallgrotte'];
AREA_IDS.forEach((a, ai) => AREA_SETS[a].forEach((name, i) => SPECIALS.push({id: `a:${a}:${i}`, name, slot: SLOT_NAMES[i], rar: AREA_RAR[ai], fam: AREA_FAM[a], grp: 'a:' + a, gname: '🚩 ' + GROUP_NAME[a]})));
DUNGEON_SETS.forEach((set, di) => set.forEach((name, i) => SPECIALS.push({id: `d:${di}:${i}`, name, slot: SLOT_NAMES[i], rar: 4, fam: DUNGEON_FAM[di], grp: 'd:' + di, gname: '🕳️ ' + DG_NAME[di]})));
UNIQUES.forEach((pair, i) => pair.forEach((name, j) => SPECIALS.push({id: `u:${i}:${j}`, name, slot: SLOT_NAMES[i], rar: 5, fam: UNIQUE_FAM[j], grp: 'u', gname: '👑 Unikate'})));
export const specialById = Object.fromEntries(SPECIALS.map(s => [s.id, s]));
export const SPECIAL_GROUPS = [...new Set(SPECIALS.map(s => s.grp))].map(g => ({id: g, name: SPECIALS.find(s => s.grp === g).gname}));

export const STANDARD_COUNT = SLOT_NAMES.length * 12 * 8; // 960
export const typeName = (slot, ty) => TYPES[slot][ty];
