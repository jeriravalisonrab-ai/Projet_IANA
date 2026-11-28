// Variables globales partagées avec script.js (Membre 4)
let grille = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0, 0, 0, 0],
  [0, 1, 1, 1, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
];
let grillePrecedente = null;
let generation = 0;

/**
 * Calcule la taille optimale d'une case (en pixels) selon l'écran et la grille.
 */
function calculerTaille() {
  if (!grille || grille.length === 0) return 24;

  const nbLignes = grille.length;
  const nbColonnes = grille[0].length;
  const zone = document.querySelector(".zone-canvas");

  const largeurDispo = zone ? zone.clientWidth - 48 : window.innerWidth - 40;
  const hauteurDispo = Math.max(360, window.innerHeight - 180);

  const tailleMax = Math.floor(Math.min(largeurDispo / nbColonnes, hauteurDispo / nbLignes));
  return Math.max(10, Math.min(tailleMax, 44));
}

/**
 * Dessine la grille sur le canvas (cellules nées en orange, quadrillage) et met à jour les compteurs.
 */
function redessiner() {
  const canvas = document.getElementById("canvas");
  if (!canvas || !grille || grille.length === 0) return;

  const ctx = canvas.getContext("2d");
  const nbLignes = grille.length;
  const nbColonnes = grille[0].length;
  const taille = calculerTaille();

  const estModeClair = document.body.classList.contains("theme-clair");
  const couleurMorte = estModeClair ? "#ffffff" : "#0f172a";
  const couleurQuadrillage = estModeClair ? "#cbd5e1" : "#1e293b";

  // Récupérer la couleur choisie par l'utilisateur
  const selecteurCouleur = document.getElementById("couleur-cellules");
  const couleurVivante = selecteurCouleur ? selecteurCouleur.value : "#38bdf8";

  // Synchroniser la couleur de la pastille dans la légende
  const pastilleVivante = document.getElementById("pastille-vivante");
  if (pastilleVivante) pastilleVivante.style.backgroundColor = couleurVivante;

  canvas.width = nbColonnes * taille;
  canvas.height = nbLignes * taille;

  let vivantes = 0;

  for (let l = 0; l < nbLignes; l++) {
    for (let c = 0; c < nbColonnes; c++) {
      const estVivante = grille[l][c] === 1;
      const etaitMorte = grillePrecedente && grillePrecedente[l] && grillePrecedente[l][c] === 0;

      if (estVivante) {
        vivantes++;
        ctx.fillStyle = etaitMorte ? "#f97316" : couleurVivante;
      } else {
        ctx.fillStyle = couleurMorte;
      }

      ctx.fillRect(c * taille, l * taille, taille, taille);

      // Quadrillage
      ctx.strokeStyle = couleurQuadrillage;
      ctx.lineWidth = 1;
      ctx.strokeRect(c * taille, l * taille, taille, taille);
    }
  }

  // Mise à jour des compteurs
  const statGen = document.getElementById("stat-gen");
  const statVivantes = document.getElementById("stat-vivantes");
  if (statGen) statGen.textContent = generation;
  if (statVivantes) statVivantes.textContent = vivantes;
}

/**
 * Affiche un message utilisateur (en rouge si erreur = true).
 */
function message(texte, erreur = false) {
  const zoneMsg = document.getElementById("message");
  if (!zoneMsg) return;

  zoneMsg.textContent = texte;
  if (erreur) {
    zoneMsg.classList.add("erreur");
  } else {
    zoneMsg.classList.remove("erreur");
  }
}

window.addEventListener("resize", redessiner);

window.addEventListener("DOMContentLoaded", () => {
  // Écoute du sélecteur de couleur
  const selecteurCouleur = document.getElementById("couleur-cellules");
  if (selecteurCouleur) {
    selecteurCouleur.addEventListener("input", redessiner);
  }

  // Écoute du bouton thème sombre / clair
  const btnTheme = document.getElementById("btn-theme");
  if (btnTheme) {
    btnTheme.addEventListener("click", () => {
      document.body.classList.toggle("theme-clair");
      const estClair = document.body.classList.contains("theme-clair");
      btnTheme.textContent = estClair ? "🌙 Mode sombre" : "☀️ Mode clair";
      redessiner();
    });
  }

  redessiner();
  message("Interface prête.");
});