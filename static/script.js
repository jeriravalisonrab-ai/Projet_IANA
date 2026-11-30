// ---------------------------------------------------------------
// Dessin
// ---------------------------------------------------------------
function calculerTaille() {
  const lignes = grille.length, colonnes = grille[0].length;
  const dispoL = $("grille").parentElement.clientWidth - 48;
  const dispoH = window.innerHeight - 80;
  tailleCase = Math.max(8, Math.min(32, Math.floor(Math.min(dispoL / colonnes, dispoH / lignes))));
}

function redessiner() {
  const lignes = grille.length, colonnes = grille[0].length;
  calculerTaille();
  const dpr = window.devicePixelRatio || 1;
  const w = colonnes * tailleCase, h = lignes * tailleCase;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = COULEURS.morte;
  ctx.fillRect(0, 0, w, h);

  let vivantes = 0;
  for (let l = 0; l < lignes; l++) {
    for (let c = 0; c < colonnes; c++) {
      if (grille[l][c] === 1) {
        vivantes++;
        const nee = precedente && precedente[l][c] === 0;
        ctx.fillStyle = nee ? COULEURS.nee : COULEURS.vivante;
        ctx.fillRect(c * tailleCase + 1, l * tailleCase + 1, tailleCase - 2, tailleCase - 2);
      }
    }
  }

  ctx.strokeStyle = COULEURS.trait;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < colonnes; c++) { ctx.moveTo(c * tailleCase + .5, 0); ctx.lineTo(c * tailleCase + .5, h); }
  for (let l = 1; l < lignes; l++) { ctx.moveTo(0, l * tailleCase + .5); ctx.lineTo(w, l * tailleCase + .5); }
  ctx.stroke();

  $("stat-gen").textContent = generation;
  $("stat-vivantes").textContent = vivantes;
}

function message(texte, erreur = false) {
  const m = $("message");
  m.textContent = texte;
  m.classList.toggle("erreur", erreur);
}