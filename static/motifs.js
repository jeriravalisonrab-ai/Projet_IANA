// ---------------------------------------------------------------
// Motifs, format RLE et reconnaissance de motifs
// ---------------------------------------------------------------
// RLE = format texte standard pour décrire un motif du jeu de la vie
// (o = cellule vivante, b = morte, $ = fin de ligne, ! = fin).
// Exemple : le planeur s'écrit  bob$2bo$3o!
// Nécessite calcul.js (chargé avant ce fichier).
// ---------------------------------------------------------------

const BIBLIOTHEQUE = [
  { id: "planeur",    nom: "Planeur",           pluriel: "planeurs",          rle: "bob$2bo$3o!" },
  { id: "clignotant", nom: "Clignotant",        pluriel: "clignotants",       rle: "3o!" },
  { id: "crapaud",    nom: "Crapaud",           pluriel: "crapauds",          rle: "b3o$3o!" },
  { id: "bloc",       nom: "Bloc",              pluriel: "blocs",             rle: "2o$2o!" },
  { id: "ruche",      nom: "Ruche",             pluriel: "ruches",            rle: "b2o$o2bo$b2o!" },
  { id: "pain",       nom: "Pain",              pluriel: "pains",             rle: "b2o$o2bo$bobo$2bo!" },
  { id: "bateau",     nom: "Bateau",            pluriel: "bateaux",           rle: "2o$obo$bo!" },
  { id: "baignoire",  nom: "Baignoire",         pluriel: "baignoires",        rle: "bo$obo$bo!" },
  { id: "mare",       nom: "Mare",              pluriel: "mares",             rle: "b2o$o2bo$o2bo$b2o!" },
  { id: "balise",     nom: "Balise",            pluriel: "balises",           rle: "2o2b$2o2b$2b2o$2b2o!" },
  { id: "vaisseau",   nom: "Vaisseau léger",    pluriel: "vaisseaux légers",  rle: "bo2bo$o$o3bo$4o!" },
  { id: "pulsar",     nom: "Pulsar",            pluriel: "pulsars",
    rle: "2b3o3b3o2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2$2b3o3b3o$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o!" },
  // Motifs qu'on peut poser mais qu'on ne cherche pas dans la grille (reconnaitre: false)
  { id: "rpentomino", nom: "R-pentomino",       pluriel: "R-pentominos",      rle: "b2o$2ob$bo!", reconnaitre: false },
  { id: "acorn",      nom: "Acorn (gland)",     pluriel: "acorns",            rle: "bo$3bo$2o2b3o!", reconnaitre: false },
];

// ---------------------------------------------------------------
// Lecture et écriture du format RLE
// ---------------------------------------------------------------
const RLE_MAX = 1000;   // protège contre un texte du genre « 99999999o »

// Lit un texte RLE. Renvoie { lignes, entete, regle } (lignes = tableau de tableaux de 0/1).
function decoderRLE(texte) {
  let entete = null, regle = null;
  const corps = [];
  for (const brut of String(texte).split(/\r?\n/)) {
    const ligne = brut.trim();
    if (!ligne || ligne.startsWith("#")) continue;            // commentaires
    if (/^x\s*=/i.test(ligne)) {                              // ligne « x = 3, y = 3, rule = B3/S23 »
      const m = /x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)(?:\s*,\s*rule\s*=\s*([^\s,]+))?/i.exec(ligne);
      if (m) {
        entete = { x: +m[1], y: +m[2] };
        if (m[3] && analyserRegle(m[3])) regle = analyserRegle(m[3]).texte.toUpperCase();
      }
      continue;
    }
    corps.push(ligne);
  }

  const lignes = [[]];
  let nombre = "";
  for (const ch of corps.join("")) {
    if (/\s/.test(ch)) continue;
    if (/\d/.test(ch)) { nombre += ch; continue; }
    const k = nombre ? parseInt(nombre, 10) : 1;
    nombre = "";
    if (k > RLE_MAX) throw new Error("RLE trop grand");
    if (ch === "b" || ch === "B" || ch === ".") {
      for (let i = 0; i < k; i++) lignes[lignes.length - 1].push(0);
    } else if (ch === "o" || ch === "O") {
      for (let i = 0; i < k; i++) lignes[lignes.length - 1].push(1);
    } else if (ch === "$") {
      for (let i = 0; i < k; i++) lignes.push([]);
      if (lignes.length > RLE_MAX) throw new Error("RLE trop grand");
    } else if (ch === "!") {
      break;
    } else {
      throw new Error(`RLE invalide : caractère « ${ch} » inattendu`);
    }
  }
  return { lignes, entete, regle };
}

// Écrit la grille entière au format RLE (avec la ligne d'en-tête).
function encoderRLE(grille, regleTexte) {
  const h = grille.length, w = grille[0].length;
  let corps = "", sauts = 0;
  for (let l = 0; l < h; l++) {
    let fin = w;
    while (fin > 0 && grille[l][fin - 1] === 0) fin--;          // on n'écrit pas les cases mortes de fin de ligne
    let rangee = "";
    for (let c = 0; c < fin;) {
      const v = grille[l][c];
      let k = 0;
      while (c < fin && grille[l][c] === v) { k++; c++; }
      rangee += (k > 1 ? k : "") + (v ? "o" : "b");
    }
    if (rangee !== "") {
      if (sauts > 0) corps += (sauts > 1 ? sauts : "") + "$";
      corps += rangee;
      sauts = 1;
    } else {
      sauts++;                                                  // ligne vide : un « $ » de plus
    }
  }
  return `x = ${w}, y = ${h}, rule = ${regleTexte}\n${corps}!`;
}

// ---------------------------------------------------------------
// Géométrie des motifs
// ---------------------------------------------------------------
// Rend un tableau de lignes rectangulaire (toutes de même longueur).
function rendreRectangulaire(lignes) {
  const w = Math.max(1, ...lignes.map((r) => r.length));
  return lignes.map((r) => Array.from({ length: w }, (_, c) => r[c] || 0));
}

// Pivote un motif de « quarts » quarts de tour vers la droite.
function pivoterMotif(lignes, quarts) {
  let m = lignes;
  for (let q = 0; q < ((quarts % 4) + 4) % 4; q++) {
    const h = m.length, w = m[0].length;
    const n = Array.from({ length: w }, () => new Array(h).fill(0));
    for (let l = 0; l < h; l++) for (let c = 0; c < w; c++) n[c][h - 1 - l] = m[l][c];
    m = n;
  }
  return m;
}

function lignesDuMotif(motif) {
  return rendreRectangulaire(decoderRLE(motif.rle).lignes);
}

// ---------------------------------------------------------------
// Reconnaissance de motifs
// ---------------------------------------------------------------
// Idée : on décrit chaque motif connu par la liste de ses cellules,
// déplacée dans le coin (0, 0), pour toutes ses phases et pour les
// 8 orientations (4 rotations x miroir). Puis on découpe la grille
// en groupes de cellules proches et on cherche chaque groupe dans
// cette liste.

function signatureCellules(cellules) {
  const minL = Math.min(...cellules.map((p) => p[0]));
  const minC = Math.min(...cellules.map((p) => p[1]));
  return cellules
    .map(([l, c]) => [l - minL, c - minC])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map((p) => p.join(","))
    .join(";");
}

function cellulesDe(lignes) {
  const res = [];
  lignes.forEach((r, l) => r.forEach((v, c) => { if (v) res.push([l, c]); }));
  return res;
}

// Les 8 orientations d'un ensemble de cellules.
function orientations(cellules) {
  const res = [];
  let courant = cellules;
  for (let q = 0; q < 4; q++) {
    res.push(courant, courant.map(([l, c]) => [l, -c]));       // la rotation, et son miroir
    courant = courant.map(([l, c]) => [c, -l]);                // quart de tour suivant
  }
  return res;
}

let indexMotifs = null;    // construit au premier besoin : signature -> id du motif

function construireIndex() {
  const conway = analyserRegle(REGLE_CONWAY_TEXTE);
  const index = new Map();
  for (const motif of BIBLIOTHEQUE) {
    if (motif.reconnaitre === false) continue;
    // On pose le motif au centre d'une grande grille et on le fait évoluer :
    // chaque phase (état qui se répète) est ajoutée à l'index.
    const lignes = lignesDuMotif(motif);
    const taille = 40;
    let g = Array.from({ length: taille }, () => new Array(taille).fill(0));
    const l0 = Math.floor((taille - lignes.length) / 2), c0 = Math.floor((taille - lignes[0].length) / 2);
    lignes.forEach((r, i) => r.forEach((v, j) => { g[l0 + i][c0 + j] = v; }));

    const vues = new Set();
    for (let etape = 0; etape < 60; etape++) {
      const cellules = cellulesDe(g);
      const base = signatureCellules(cellules);
      if (vues.has(base)) break;                                // on est revenu à une phase déjà vue
      vues.add(base);
      for (const o of orientations(cellules)) index.set(signatureCellules(o), motif.id);
      g = generationLocale(g, false, conway);
    }
  }
  return index;
}

// Découpe les cellules vivantes en groupes : deux cellules sont dans
// le même groupe si elles sont à 2 cases ou moins l'une de l'autre.
function groupesDeCellules(grille) {
  const h = grille.length, w = grille[0].length;
  const vu = Array.from({ length: h }, () => new Array(w).fill(false));
  const groupes = [];
  for (let l = 0; l < h; l++) {
    for (let c = 0; c < w; c++) {
      if (grille[l][c] !== 1 || vu[l][c]) continue;
      const groupe = [], pile = [[l, c]];
      vu[l][c] = true;
      while (pile.length) {
        const [a, b] = pile.pop();
        groupe.push([a, b]);
        for (let da = -2; da <= 2; da++) {
          for (let db = -2; db <= 2; db++) {
            const x = a + da, y = b + db;
            if (x >= 0 && y >= 0 && x < h && y < w && grille[x][y] === 1 && !vu[x][y]) {
              vu[x][y] = true;
              pile.push([x, y]);
            }
          }
        }
      }
      groupes.push(groupe);
    }
  }
  return groupes;
}

// Renvoie { comptes: {id: nombre}, autres: nombre de groupes non reconnus }.
function reconnaitreMotifs(grille) {
  if (!indexMotifs) indexMotifs = construireIndex();
  const comptes = {};
  let autres = 0;
  for (const groupe of groupesDeCellules(grille)) {
    const id = indexMotifs.get(signatureCellules(groupe));
    if (id) comptes[id] = (comptes[id] || 0) + 1;
    else autres++;
  }
  return { comptes, autres };
}
