// ---------------------------------------------------------------
// État de l'application
// ---------------------------------------------------------------
let grille = [];          
let precedente = null;    // grille de la génération d'avant (pour repérer les naissances)
let age = []
let generation = 0;
let enMarche = false;
let minuteur = null;
let requeteEnCours = false;
let valeurPinceau = 1;
let tailleCase = 20;

const $ = (id) => document.getElementById(id);
const canvas = $("grille");
const ctx = canvas.getContext("2d");

const COULEURS = { vivante: "#2b3a9f", nee: "#f0a030", morte: "#f8fafb", trait: "#dde4e8" };


// ---------------------------------------------------------------
// Dialogue avec le serveur Flask
// ---------------------------------------------------------------
async function api(url, options) {
  const r = await fetch(url, options);
  const donnees = await r.json();
  if (!r.ok) throw new Error(donnees.erreur || "Erreur serveur");
  return donnees;
}

// ---------------------------------------------------------------
// Dessin
// ---------------------------------------------------------------
function estTorique() { return $("bords").value === "torique"; }

function calculerTaille() {
  const lignes = grille.length, colonnes = grille[0].length;
  const zoom = +$("zoom").value;
  if (zoom > 0) { tailleCase = Math.max(6, zoom); return; }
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
  canvas.style.maxWidth = +$("zoom").value > 0 ? "none" : "100%";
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

// ---------------------------------------------------------------
// Petits outils
// ---------------------------------------------------------------
const copier = (g) => g.map((ligne) => ligne.slice());
const compter = (g) => g.reduce((total, ligne) => total + ligne.reduce((a, b) => a + b, 0), 0);
const grilleVide = (colonnes, lignes) => Array.from({ length: lignes }, () => new Array(colonnes).fill(0));
const agesPour = (g) => g.map((ligne) => ligne.map((v) => (v ? 1 : 0)));

// Pose un motif au centre de la grille, tourné de « quarts » quarts de tour vers la droite.
// Renvoie true si le motif a été posé.
function poserMotif(id, quarts = 0) {
  const motif = BIBLIOTHEQUE.find((m) => m.id === id);
  if (!motif) return false;
  arreter();
  const lignes = pivoterMotif(lignesDuMotif(motif), quarts);
  const h = lignes.length, w = lignes[0].length;
  if (h > grille.length || w > grille[0].length) {
    message(`Ce motif fait ${w} x ${h} : agrandissez la grille pour le poser.`, true);
    return false;
  }
  const l0 = Math.floor((grille.length - h) / 2);
  const c0 = Math.floor((grille[0].length - w) / 2);
  const essai = copier(grille);
  lignes.forEach((ligne, i) => ligne.forEach((v, j) => { if (v) essai[l0 + i][c0 + j] = 1; }));
  if (defi) {
    if (defi.phase !== "placement") { message("Le défi est en cours : on ne peut plus modifier la grille."); return false; }
    if (compter(essai) > DEFIS[defi.id].maxCellules) {
      message(`Ce motif dépasse la limite de ${DEFIS[defi.id].maxCellules} cellules du défi.`, true);
      return false;
    }
  }
  sauverEtat();
  grille = essai;
  lignes.forEach((ligne, i) => ligne.forEach((v, j) => { if (v) ages[l0 + i][c0 + j] = 1; }));
  modifie();
  motifPose = { id, quarts };      // après modifie() et sauverEtat(), qui l'effacent
  message("");
  redessiner();
  return true;
}

// Bouton « Pivoter » : retire le motif qui vient d'être posé et le repose tourné d'un quart de tour.
// Ça ne marche que tant que la grille n'a pas changé depuis la pose (sinon on ne sait plus quelles cases
// appartiennent au motif).
function pivoterMotifPose() {
  if (!motifPose || !historique.length) {
    message("Posez d'abord un motif avec la liste « Motif », puis cliquez sur « Pivoter ».", true);
    return;
  }
  const { id, quarts } = motifPose;
  restaurer(historique.pop());                       // revient à la grille d'avant la pose
  if (!poserMotif(id, (quarts + 1) % 4)) {
    poserMotif(id, quarts);                          // le motif tourné ne tient pas : on remet l'ancien
    message("Le motif tourné ne tient pas dans la grille : agrandissez-la.", true);
  }
}

// Entrée dans un champ de taille = bouton « Appliquer ».
for (const id of ["colonnes", "lignes"]) {
  $(id).addEventListener("keydown", (e) => { if (e.key === "Enter") $("btn-taille").click(); });
}

// Après une action à la souris, le contrôle perd le focus : sinon la touche Espace ou les flèches
// agiraient sur ce contrôle (cocher une case, bouger un curseur) au lieu des raccourcis du jeu.
let viaSouris = false;
document.addEventListener("pointerdown", () => { viaSouris = true; }, true);
document.addEventListener("keydown", () => { viaSouris = false; }, true);
document.addEventListener("click", (e) => {
  if (e.detail > 0 && e.target.closest("button")) e.target.closest("button").blur();
});
document.addEventListener("change", (e) => {
  if (viaSouris && e.target.matches("select, input[type=checkbox], input[type=range]")) e.target.blur();
});

document.addEventListener("keydown", (e) => {
  if (e.target.closest("input, select, textarea, button")) return;
  const ctrl = e.ctrlKey || e.metaKey;
  const touche = e.key.toLowerCase();
  if (ctrl && touche === "z" && !e.shiftKey) { e.preventDefault(); annulerAction(); }
  else if (ctrl && (touche === "y" || (touche === "z" && e.shiftKey))) { e.preventDefault(); refaireAction(); }
  else if (ctrl || e.altKey) return;
  else if (e.key === " ") { e.preventDefault(); enMarche ? arreter() : lancer(); }
  else if (e.key === "ArrowRight") { e.preventDefault(); arreter(); pasSuivant(); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); annulerAction(); }
  else if (touche === "r" && !defi) nouvelleGrille("aleatoire");
  else if (touche === "c") $("btn-vider").click();
});

// Met à jour les âges : une cellule vivante des deux côtés vieillit, une cellule née vaut 1.
function vieillir(ancienne, nouvelle, agesAvant) {
  return nouvelle.map((ligne, l) => ligne.map((v, c) => (v ? (ancienne[l][c] ? agesAvant[l][c] + 1 : 1) : 0)));
}

// Mélange deux couleurs "#rrggbb" : t = 0 donne a, t = 1 donne b.
function melanger(a, b, t) {
  const lire = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [ra, rb] = [lire(a), lire(b)];
  const m = ra.map((x, i) => Math.round(x + (rb[i] - x) * t));
  return "#" + m.map((x) => x.toString(16).padStart(2, "0")).join("");
}

// Les couleurs viennent des variables CSS (elles changent avec le thème).
let COULEURS = {};
function lireCouleurs() {
  const s = getComputedStyle(document.documentElement);
  const v = (nom) => s.getPropertyValue(nom).trim();
  COULEURS = {
    vivante: v("--vivante"), nee: v("--nee"), morte: v("--morte"),
    trait: v("--trait-grille"), discret: v("--discret"),
    // 21 couleurs, de la plus jeune à la plus ancienne
    rampe: Array.from({ length: 21 }, (_, i) => melanger(v("--age-jeune"), v("--age-vieille"), i / 20)),
  };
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
  canvas.style.maxWidth = +$("zoom").value > 0 ? "none" : "100%";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = COULEURS.morte;
  ctx.fillRect(0, 0, w, h);

  const parAge = $("opt-age").checked;
  let vivantes = 0;
  for (let l = 0; l < lignes; l++) {
    for (let c = 0; c < colonnes; c++) {
      if (grille[l][c] === 1) {
        vivantes++;
        const nee = precedente && precedente[l][c] === 0;
        let couleur = COULEURS.vivante;
        if (nee) couleur = COULEURS.nee;
        else if (parAge) couleur = COULEURS.rampe[Math.max(0, Math.min(20, ages[l][c] - 1))];
        ctx.fillStyle = couleur;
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
  $("legende-age").hidden = !parAge;
  $("zoom-valeur").textContent = +$("zoom").value > 0 ? `${Math.max(6, +$("zoom").value)} px` : "auto";

  dessinerCourbe();
  majReconnaissance();
  majDefiInfo();
}

// ---------------------------------------------------------------
// Dessiner à la souris / au doigt
// ---------------------------------------------------------------
function caseSousPointeur(e) {
  const r = canvas.getBoundingClientRect();
  const c = Math.floor((e.clientX - r.left) / tailleCase);
  const l = Math.floor((e.clientY - r.top) / tailleCase);
  if (l < 0 || c < 0 || l >= grille.length || c >= grille[0].length) return null;
  return [l, c];
}

async function nouvelleGrille(mode) {
  arreter();
  const colonnes = $("colonnes").value;
  const lignes = $("lignes").value;
  try {
    const d = await api(`/api/grille?longueur=${colonnes}&largeur=${lignes}&mode=${mode}`);
    grille = d.grille;
    precedente = null;
    generation = 0;
    message(mode === "aleatoire" ? "" : "Cliquez sur la grille pour dessiner.");
    redessiner();
  } catch (e) {
    message(e.message, true);
  }
}

function lancer() {
  if (enMarche) return;
  if (!grille.some((l) => l.includes(1))) {
    message("La grille est vide : dessinez des cellules ou cliquez sur « Au hasard ».");
    return;
  }
  enMarche = true;
  message("");
  $("btn-lecture").textContent = "Pause";
  boucle();
}

async function pasSuivant() {
  if (requeteEnCours) return false;
  requeteEnCours = true;
  try {
    const d = await api("/api/suivante", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grille }),
    });
    precedente = grille;
    grille = d.grille;
    generation += 1;
    redessiner();
    if (!d.en_vie) {
      message(`Plus aucune cellule vivante à la génération ${generation}.`);
      arreter();
      return false;
    }
    return true;
  } catch (e) {
    message(e.message, true);
    arreter();
    return false;
  } finally {
    requeteEnCours = false;
  }
}


function delai() {
  return 1100 - $("vitesse").value * 100;   // vitesse 1..10 -> 1000..100 ms
}

async function boucle() {
  if (!enMarche) return;
  const ok = await pasSuivant();
  if (ok && enMarche) minuteur = setTimeout(boucle, delai());
}

function arreter() {
  enMarche = false;
  clearTimeout(minuteur);
  $("btn-lecture").textContent = "Lancer";
}

function message(texte, erreur = false) {
  const m = $("message");
  m.textContent = texte;
  m.classList.toggle("erreur", erreur);
}

function peindre(e) {
  const pos = caseSousPointeur(e);
  if (!pos) return;
  const [l, c] = pos;
  if (grille[l][c] !== valeurPinceau) {
    grille[l][c] = valeurPinceau;
    precedente = null;          // une modification manuelle efface la surbrillance
    redessiner();
  }
}

let enTrainDePeindre = false;
canvas.addEventListener("pointerdown", (e) => {
  const pos = caseSousPointeur(e);
  if (!pos) return;
  enTrainDePeindre = true;
  canvas.setPointerCapture(e.pointerId);
  valeurPinceau = grille[pos[0]][pos[1]] === 1 ? 0 : 1;   // inverse la case cliquée
  peindre(e);
});
canvas.addEventListener("pointermove", (e) => { if (enTrainDePeindre) peindre(e); });
canvas.addEventListener("pointerup", () => { enTrainDePeindre = false; });

// ---------------------------------------------------------------
// Boutons
// ---------------------------------------------------------------
$("btn-lecture").addEventListener("click", () => (enMarche ? arreter() : lancer()));
$("btn-pas").addEventListener("click", () => { arreter(); pasSuivant(); });
$("btn-alea").addEventListener("click", () => nouvelleGrille("aleatoire"));
$("btn-vider").addEventListener("click", () => nouvelleGrille("vide"));
$("btn-taille").addEventListener("click", () => nouvelleGrille("vide"));

// Pose un motif de la bibliothèque (motifs.js) au centre de la grille.
function poserMotif(id) {
  const motif = BIBLIOTHEQUE.find((m) => m.id === id);
  if (!motif) return;
  arreter();
  const lignes = lignesDuMotif(motif);
  const h = lignes.length, w = lignes[0].length;
  if (h > grille.length || w > grille[0].length) {
    message(`Ce motif fait ${w} x ${h} : agrandissez la grille pour le poser.`, true);
    return;
  }
  const l0 = Math.floor((grille.length - h) / 2);
  const c0 = Math.floor((grille[0].length - w) / 2);
  lignes.forEach((ligne, i) => ligne.forEach((v, j) => { if (v) grille[l0 + i][c0 + j] = 1; }));
  precedente = null;
  message("");
  redessiner();
}

$("motif").addEventListener("change", (e) => {
  const id = e.target.value;
  e.target.value = "";
  if (id) poserMotif(id);
});

window.addEventListener("resize", () => grille.length && redessiner());

nouvelleGrille("aleatoire");

// Les couleurs viennent des variables CSS (elles changent avec le thème).
let COULEURS = {};
function lireCouleurs() {
  const s = getComputedStyle(document.documentElement);
  const v = (nom) => s.getPropertyValue(nom).trim();
  COULEURS = {
    vivante: v("--vivante"), nee: v("--nee"), morte: v("--morte"),
    trait: v("--trait-grille"), discret: v("--discret"),
    // 21 couleurs, de la plus jeune à la plus ancienne
    rampe: Array.from({ length: 21 }, (_, i) => melanger(v("--age-jeune"), v("--age-vieille"), i / 20)),
  };
}

function appliquerTheme(sombre) {
  document.documentElement.dataset.theme = sombre ? "sombre" : "clair";
  $("opt-sombre").checked = sombre;
  stockageEcrire("iana-theme", sombre ? "sombre" : "clair");
  lireCouleurs();
  if (grille.length) redessiner();
}