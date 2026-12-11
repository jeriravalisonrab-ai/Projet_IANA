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
let signatures = new Map();   // états déjà vus -> numéro de génération (4.8)
const MAX_SIGNATURES = 400;   // on garde les 400 dernières générations
let populations = [];         // nombre de cellules vivantes, une valeur par génération         // cellules vivantes, une valeur par génération (4.9)
const MAX_POINTS = 200;       // valeurs gardées pour la courbe
let historique = [];          // états passés (pour « Annuler »)
let futur = [];               // états annulés (pour « Rétablir »)
const MAX_HISTORIQUE = 300;

const $ = (id) => document.getElementById(id);
const canvas = $("grille");
const ctx = canvas.getContext("2d");
const canvasCourbe = $("courbe");

const ctxCourbe = canvasCourbe.getContext("2d");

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
// Détection de stabilité et d'oscillation (4.8)
// ---------------------------------------------------------------
const signature = (g) => g.map((ligne) => ligne.join("")).join("|");

function reinitialiserSignatures() {
  signatures = new Map();
  if (grille.length) signatures.set(signature(grille), generation);
}

// Mémorise l'état courant. Renvoie la période si cet état a déjà été vu
// (1 = grille stable, 2 = période 2, etc.), sinon null.
function verifierRepetition() {
  const sig = signature(grille);
  if (signatures.has(sig)) return generation - signatures.get(sig);
  signatures.set(sig, generation);
  if (signatures.size > MAX_SIGNATURES) signatures.delete(signatures.keys().next().value);
  return null;
}

const compter = (g) => g.reduce((s, ligne) => s + ligne.reduce((a, b) => a + b, 0), 0);

// À appeler après chaque modification à la main de la grille.
function modifie() {
  precedente = null;
  reinitialiserSignatures();
  if (populations.length) populations[populations.length - 1] = compter(grille);
  else populations = [compter(grille)];
}

// ---------------------------------------------------------------
// Courbe de population (4.9)
// ---------------------------------------------------------------
function dessinerCourbe() {
  const dpr = window.devicePixelRatio || 1;
  const w = canvasCourbe.clientWidth, h = canvasCourbe.clientHeight;
  if (!w || !h) return;
  canvasCourbe.width = w * dpr;
  canvasCourbe.height = h * dpr;
  ctxCourbe.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctxCourbe.clearRect(0, 0, w, h);

  const n = populations.length;
  const max = Math.max(1, ...populations);
  const x = (i) => (n === 1 ? w / 2 : 4 + (i * (w - 8)) / (n - 1));
  const y = (v) => h - 4 - (v / max) * (h - 18);

  ctxCourbe.strokeStyle = COULEURS.vivante;
  ctxCourbe.fillStyle = COULEURS.vivante;
  ctxCourbe.lineWidth = 2;
  ctxCourbe.beginPath();
  populations.forEach((v, i) => (i === 0 ? ctxCourbe.moveTo(x(i), y(v)) : ctxCourbe.lineTo(x(i), y(v))));
  ctxCourbe.stroke();
  if (n === 1) { ctxCourbe.beginPath(); ctxCourbe.arc(x(0), y(populations[0]), 3, 0, 7); ctxCourbe.fill(); }

  ctxCourbe.fillStyle = "#6b7280";
  ctxCourbe.font = "11px system-ui, sans-serif";
  ctxCourbe.fillText(`max ${max}`, 6, 11);
  // Description accessible, lue par les lecteurs d'écran
  canvasCourbe.setAttribute("aria-label",
    `Courbe de la population : ${populations[n - 1] ?? 0} cellules vivantes, maximum ${max}`);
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
  $("zoom-valeur").textContent = +$("zoom").value > 0 ? `${Math.max(6, +$("zoom").value)} px` : "auto";
  dessinerCourbe();
}

// ---------------------------------------------------------------
// Règles du jeu (liste #regle et champ #regle-texte)
// ---------------------------------------------------------------
const NOMS_REGLES = { conway: "Conway", highlife: "HighLife", "day-night": "Day & Night", seeds: "Seeds" };
let reglesConnues = { conway: "B3/S23" };   // complété par /api/regles

// "B36/S23" -> { texte: "B36/S23", naissance: [3, 6], survie: [2, 3] }, ou null si le format est faux.
function lireRegle(texte) {
  const m = /^\s*B([0-8]*)\/S([0-8]*)\s*$/i.exec(texte || "");
  if (!m) return null;
  return {
    texte: `B${m[1]}/S${m[2]}`,
    naissance: [...m[1]].map(Number),
    survie: [...m[2]].map(Number),
  };
}

async function chargerRegles() {
  try { reglesConnues = (await api("/api/regles")).regles; } catch (e) { /* on garde Conway */ }
  const select = $("regle");
  select.innerHTML = "";
  for (const [id, texte] of Object.entries(reglesConnues)) {
    select.add(new Option(`${NOMS_REGLES[id] || id} (${texte})`, id));
  }
  select.add(new Option("Personnalisée", "perso"));
  select.value = "conway";
  $("regle-texte").value = reglesConnues.conway || "B3/S23";
}

function regleCourante() { return lireRegle($("regle-texte").value); }

function changerRegleDepuisListe() {
  const id = $("regle").value;
  if (id !== "perso") $("regle-texte").value = reglesConnues[id];
  $("regle-texte").setAttribute("aria-invalid", "false");
  message("");
}

function changerRegleDepuisTexte() {
  const regle = regleCourante();
  $("regle-texte").setAttribute("aria-invalid", regle ? "false" : "true");
  if (!regle) { message("Règle invalide : utilisez le format B3/S23.", true); return; }
  const trouve = Object.entries(reglesConnues).find(([, t]) => t.toUpperCase() === regle.texte.toUpperCase());
  $("regle").value = trouve ? trouve[0] : "perso";
  message("");
}

// Demande la génération suivante au serveur, avec les bords et la règle choisis.
async function calculerSuivante() {
  const regle = regleCourante();
  if (!regle) throw new Error("Règle invalide : utilisez le format B3/S23.");
  return api("/api/suivante", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grille, torique: estTorique(), regle: regle.texte }),
  });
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
    populations = [compter(grille)];
    reinitialiserSignatures();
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
  reinitialiserSignatures();     // « Lancer » après un arrêt automatique repart d'un historique vide
  $("btn-lecture").textContent = "Pause";
  boucle();
}

async function pasSuivant() {
  if (requeteEnCours) return false;
  requeteEnCours = true;
  try {
    const d = await calculerSuivante();
    precedente = grille;
    grille = d.grille;
    generation += 1;
    populations.push(d.vivantes);
    if (populations.length > MAX_POINTS) populations.shift();
    redessiner();
    if (!d.en_vie) {
      message(`Plus aucune cellule vivante à la génération ${generation}.`);
      arreter();
      return false;
    }
    const periode = verifierRepetition();
    if (periode !== null) {
      const arret = $("opt-arret").checked;
      message(periode === 1
        ? `Grille stable à la génération ${generation}.`
        : `Oscillation de période ${periode} détectée à la génération ${generation}.`);
      if (arret) { arreter(); return false; }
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

// Case (ligne, colonne) sous la souris ou le doigt, ou null si on est en dehors.
function caseSousPointeur(e) {
  const r = canvas.getBoundingClientRect();
  const c = Math.floor((e.clientX - r.left) / tailleCase);
  const l = Math.floor((e.clientY - r.top) / tailleCase);
  if (l < 0 || c < 0 || l >= grille.length || c >= grille[0].length) return null;
  return [l, c];
}

function peindre(e) {
  const pos = caseSousPointeur(e);
  if (!pos) return;
  const [l, c] = pos;
  if (grille[l][c] !== valeurPinceau) {
    grille[l][c] = valeurPinceau;
    modifie();                  // une modification manuelle efface la surbrillance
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
// Historique (annuler / rétablir)
// ---------------------------------------------------------------
function instantane() {
  return {
    grille: copier(grille), precedente: precedente ? copier(precedente) : null,
    ages: copier(ages), generation, populations: populations.slice(),
  };
}

function restaurer(e) {
  grille = copier(e.grille);
  precedente = e.precedente ? copier(e.precedente) : null;
  ages = copier(e.ages);
  generation = e.generation;
  populations = e.populations.slice();
  $("colonnes").value = grille[0].length;
  $("lignes").value = grille.length;
  reinitialiserSignatures();
}

// À appeler AVANT de modifier la grille : garde l'état actuel pour pouvoir revenir.
function sauverEtat() {
  motifPose = null;
  if (!grille.length) return;
  historique.push(instantane());
  if (historique.length > MAX_HISTORIQUE) historique.shift();
  futur = [];
  majBoutonsHistorique();
}

function annulerAction() {
  if (defi) { message("Annuler est désactivé pendant un défi."); return; }
  if (!historique.length) return;
  arreter();
  futur.push(instantane());
  restaurer(historique.pop());
  motifPose = null;
  message("");
  redessiner();
  majBoutonsHistorique();
}

function refaireAction() {
  if (defi) { message("Rétablir est désactivé pendant un défi."); return; }
  if (!futur.length) return;
  arreter();
  historique.push(instantane());
  restaurer(futur.pop());
  motifPose = null;
  message("");
  redessiner();
  majBoutonsHistorique();
}

function majBoutonsHistorique() {
  $("btn-annuler").disabled = defi !== null || historique.length === 0;
  $("btn-refaire").disabled = defi !== null || futur.length === 0;
}
// ---------------------------------------------------------------
// Boutons
// ---------------------------------------------------------------
$("btn-lecture").addEventListener("click", () => (enMarche ? arreter() : lancer()));
$("btn-pas").addEventListener("click", () => { arreter(); pasSuivant(); });
$("btn-alea").addEventListener("click", () => nouvelleGrille("aleatoire"));
$("btn-annuler").addEventListener("click", annulerAction);
$("btn-refaire").addEventListener("click", refaireAction);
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
  modifie();
  message("");
  redessiner();
}

$("motif").addEventListener("change", (e) => {
  const id = e.target.value;
  e.target.value = "";
  if (id) poserMotif(id);
});

window.addEventListener("resize", () => grille.length && redessiner());

$("zoom").addEventListener("input", redessiner);
$("regle").addEventListener("change", changerRegleDepuisListe);
$("regle-texte").addEventListener("input", changerRegleDepuisTexte);

// Démarrage : on charge les règles du serveur, puis une grille au hasard.
async function demarrer() {
  await chargerRegles();
  await nouvelleGrille("aleatoire");
}

demarrer();