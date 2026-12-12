// ---------------------------------------------------------------
// Calcul local (dans le navigateur)
// ---------------------------------------------------------------
// Les générations du jeu sont calculées UNIQUEMENT par le serveur Python
// (main.py). Ce fichier ne sert qu'à la reconnaissance de motifs
// (motifs.js) : pour connaître les différentes phases d'un motif
// (par exemple les 2 phases du clignotant), on le fait évoluer quelques
// générations dans le navigateur. Il n'est jamais utilisé pour faire
// avancer la grille affichée.
// ---------------------------------------------------------------

const REGLE_CONWAY_TEXTE = "B3/S23";

// Transforme "B3/S23" en { texte, naissance, survie } ; renvoie null si le format est faux.
function analyserRegle(texte) {
  const m = /^\s*B([0-8]*)\/S([0-8]*)\s*$/i.exec(texte);
  if (!m) return null;
  return {
    texte: `B${m[1]}/S${m[2]}`,
    naissance: new Set([...m[1]].map(Number)),
    survie: new Set([...m[2]].map(Number)),
  };
}

// Même logique que decision() dans main.py.
function decisionLocale(cellule, nbVoisins, regle) {
  return (cellule === 1 ? regle.survie : regle.naissance).has(nbVoisins) ? 1 : 0;
}

// Même logique que voisins_vivants() dans main.py (avec l'option torique).
function voisinsLocaux(grille, ligne, colonne, torique) {
  const nbL = grille.length, nbC = grille[0].length;
  let compteur = 0;
  for (let dl = -1; dl <= 1; dl++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dl === 0 && dc === 0) continue;
      let l = ligne + dl, c = colonne + dc;
      if (torique) {
        l = (l + nbL) % nbL;           // « enroule » la grille
        c = (c + nbC) % nbC;
      } else if (l < 0 || c < 0 || l >= nbL || c >= nbC) {
        continue;                      // hors de la grille : pas de voisin
      }
      compteur += grille[l][c];
    }
  }
  return compteur;
}

// Même logique que generation_suivante() dans main.py : renvoie une NOUVELLE grille.
function generationLocale(grille, torique, regle) {
  return grille.map((rangee, l) =>
    rangee.map((cellule, c) => decisionLocale(cellule, voisinsLocaux(grille, l, c, torique), regle)));
}
