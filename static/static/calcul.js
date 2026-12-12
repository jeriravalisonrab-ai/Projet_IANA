const REGLE_CONWAY_TEXTE = "B3/S23";

function analyserRegle(texte) {
  const m = /^\s*B([0-8]*)\/S([0-8]*)\s*$/i.exec(texte || "");
  if (!m) return null;
  return { texte: `B${m[1]}/S${m[2]}`, naissance: [...m[1]].map(Number), survie: [...m[2]].map(Number) };
}

// Sert uniquement à trouver les phases des motifs (jamais à faire avancer la grille affichée).
function generationLocale(grille, torique, regle) {
  const h = grille.length, w = grille[0].length;
  return grille.map((ligne, l) => ligne.map((v, c) => {
    let n = 0;
    for (let dl = -1; dl <= 1; dl++) for (let dc = -1; dc <= 1; dc++) {
      if (!dl && !dc) continue;
      let x = l + dl, y = c + dc;
      if (torique) { x = (x + h) % h; y = (y + w) % w; }
      else if (x < 0 || y < 0 || x >= h || y >= w) continue;
      n += grille[x][y];
    }
    return (v ? regle.survie.includes(n) : regle.naissance.includes(n)) ? 1 : 0;
  }));
}