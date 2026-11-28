// Variables globales partagées avec script.js (Membre 4)
let grille = [
  [0, 1, 0, 0, 0],
  [0, 0, 1, 0, 0],
  [1, 1, 1, 0, 0],
  [0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0]
];
let grillePrecedente = null;
let generation = 0;

/**
 * Calcule la taille optimale d'une case (en pixels) selon l'écran et la grille.
 */
function calculerTaille() {
  if (!grille || grille.length === 0) return 20;

  const nbLignes = grille.length;
  const nbColonnes = grille[0].length;
  const zone = document.querySelector(".zone-canvas");

  const largeurDispo = zone ? zone.clientWidth - 32 : window.innerWidth - 40;
  const hauteurDispo = Math.max(300, window.innerHeight - 200);

  const tailleMax = Math.floor(Math.min(largeurDispo / nbColonnes, hauteurDispo / nbLignes));
  return Math.max(8, Math.min(tailleMax, 40));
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

  // Récupérer la couleur choisie par l'utilisateur (ou bleu nuit par défaut)
  const selecteurCouleur = document.getElementById("couleur-cellules");
  const couleurVivante = selecteurCouleur ? selecteurCouleur.value : "#1e293b";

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
        // Cellule nouvellement née en orange, sinon couleur choisie
        ctx.fillStyle = etaitMorte ? "#f97316" : couleurVivante;
      } else {
        ctx.fillStyle = "#ffffff";
      }

      ctx.fillRect(c * taille, l * taille, taille, taille);

      // Quadrillage
      ctx.strokeStyle = "#cbd5e1";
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

// Redessiner automatiquement si la fenêtre change de taille
window.addEventListener("resize", redessiner);

// Affichage initial et écoute du sélecteur de couleur
window.addEventListener("DOMContentLoaded", () => {
  const selecteurCouleur = document.getElementById("couleur-cellules");
  if (selecteurCouleur) {
    selecteurCouleur.addEventListener("input", redessiner);
  }

  redessiner();
  message("Interface prête.");
});