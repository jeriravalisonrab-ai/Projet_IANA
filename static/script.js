// ---------------------------------------------------------------
// État de l'application
// ---------------------------------------------------------------
let grille = [];
let precedente = null;    // grille de la génération d'avant (pour repérer les naissances)
let generation = 0;
let enMarche = false;
let minuteur = null;
let requeteEnCours = false;
let valeurPinceau = 1;
let tailleCase = 20;
let signatures = new Map();   // états déjà vus -> numéro de génération (4.8)
const MAX_SIGNATURES = 400;   // on garde les 400 dernières générations
let populations = [];         // nombre de cellules vivantes, une valeur par génération (4.9)
const MAX_POINTS = 200;       // valeurs gardées pour la courbe
let historique = [];          // états passés (pour « Annuler »)
let futur = [];               // états annulés (pour « Rétablir »)
const MAX_HISTORIQUE = 300;
let defi = null;              // défi en cours, ou null
let motifPose = null;
const TAILLE_MIN = 3, TAILLE_MAX = 80;

const $ = (id) => document.getElementById(id);
const copier = (g) => g.map((ligne) => ligne.slice());
const grilleVide = (colonnes, lignes) => Array.from({ length: lignes }, () => new Array(colonnes).fill(0));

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

// Stockage dans le navigateur. Si le navigateur le bloque (navigation privée, réglages stricts),
// on garde la valeur en mémoire : elle dure tant que la page reste ouverte.
const stockageMemoire = new Map();
function stockageLire(cle) {
  try { const v = localStorage.getItem(cle); if (v !== null) return v; } catch (e) { /Boutons bloqué */ }
  return stockageMemoire.has(cle) ? stockageMemoire.get(cle) : null;
}
// Renvoie true si la valeur est gardée durablement, false si elle n'est gardée qu'en mémoire.
function stockageEcrire(cle, valeur) {
  try { localStorage.setItem(cle, valeur); stockageMemoire.delete(cle); return true; }
  catch (e) { stockageMemoire.set(cle, valeur); return false; }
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

function telecharger(contenu, nomFichier, type) {
  const blob = contenu instanceof Blob ? contenu : new Blob([contenu], { type });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(blob);
  lien.download = nomFichier;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 1000);
}

// Vérifie une grille reçue d'un fichier (mêmes règles que grille_valide dans app.py).
function grilleValide(g) {
  if (!Array.isArray(g) || g.length < TAILLE_MIN || g.length > TAILLE_MAX) return false;
  if (!g.every(Array.isArray)) return false;
  const largeur = g[0].length;
  if (largeur < TAILLE_MIN || largeur > TAILLE_MAX) return false;
  return g.every((l) => l.length === largeur && l.every((c) => c === 0 || c === 1));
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
  majReconnaissance();
}

// ---------------------------------------------------------------
// Reconnaissance de motifs (4.14) : règle de Conway seulement
// ---------------------------------------------------------------
function pluriel(n, singulier, plur) { return n > 1 ? plur : singulier; }

function majReconnaissance() {
  const zone = $("motifs-reconnus");
  if (!zone) return;
  const regle = regleCourante();
  if (!regle || regle.texte.toUpperCase() !== REGLE_CONWAY_TEXTE) {
    zone.textContent = "Reconnaissance des motifs : règle de Conway (B3/S23) uniquement.";
    return;
  }
  if (!compter(grille)) { zone.textContent = "Aucun motif : la grille est vide."; return; }
  const { comptes, autres } = reconnaitreMotifs(grille);
  const parties = BIBLIOTHEQUE.filter((m) => comptes[m.id])
    .map((m) => `${comptes[m.id]} ${pluriel(comptes[m.id], m.nom.toLowerCase(), m.pluriel)}`);
  if (autres) parties.push(`${autres} ${pluriel(autres, "groupe non reconnu", "groupes non reconnus")}`);
  zone.textContent = "Motifs : " + parties.join(", ") + ".";
}

// ---------------------------------------------------------------
// Règles du jeu (liste #regle et champ #regle-texte)
// ---------------------------------------------------------------
const NOMS_REGLES = { conway: "Conway", highlife: "HighLife", "day-night": "Day & Night", seeds: "Seeds" };
let reglesConnues = { conway: "B3/S23" };   // complété par /api/regles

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

// analyserRegle vient de calcul.js
function regleCourante() { return analyserRegle($("regle-texte").value); }

function changerRegleDepuisListe() {
  const id = $("regle").value;
  if (id !== "perso") $("regle-texte").value = reglesConnues[id];
  $("regle-texte").setAttribute("aria-invalid", "false");
  message("");
  if (grille.length) majReconnaissance();
}

function changerRegleDepuisTexte() {
  const regle = regleCourante();
  $("regle-texte").setAttribute("aria-invalid", regle ? "false" : "true");
  if (!regle) {
    message("Règle invalide : utilisez le format B3/S23.", true);
    if (grille.length) majReconnaissance();
    return;
  }
  const trouve = Object.entries(reglesConnues).find(([, t]) => t.toUpperCase() === regle.texte.toUpperCase());
  $("regle").value = trouve ? trouve[0] : "perso";
  message("");
  if (grille.length) majReconnaissance();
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

// Remplace toute la grille (utilisé par « Au hasard », « Vider », l'import, le chargement…).
function remplacerGrille(g, { regle, torique } = {}) {
  arreter();
  sauverEtat();
  grille = copier(g);
  precedente = null;
  generation = 0;
  populations = [compter(grille)];
  $("colonnes").value = grille[0].length;
  $("lignes").value = grille.length;
  if (regle) { $("regle-texte").value = regle; changerRegleDepuisTexte(); }
  if (torique !== undefined) $("bords").value = torique ? "torique" : "murs";
  reinitialiserSignatures();
  redessiner();
}

async function nouvelleGrille(mode) {
  arreter();
  const colonnes = $("colonnes").value;
  const lignes = $("lignes").value;
  try {
    const d = await api(`/api/grille?longueur=${colonnes}&largeur=${lignes}&mode=${mode}`);
    remplacerGrille(d.grille);
    message(mode === "aleatoire" ? "" : "Cliquez sur la grille pour dessiner.");
  } catch (e) {
    message(e.message, true);
  }
}

// ---------------------------------------------------------------
// Fichiers et partage
// ---------------------------------------------------------------
function etatEnJSON() {
  return JSON.stringify({
    version: 1, colonnes: grille[0].length, lignes: grille.length,
    regle: regleCourante() ? regleCourante().texte : REGLE_CONWAY_TEXTE,
    torique: estTorique(), generation, grille,
  });
}

function appliquerJSON(texte) {
  const d = JSON.parse(texte);
  if (!grilleValide(d.grille)) throw new Error("Fichier invalide : grille rectangulaire de 0 et de 1, de 3 x 3 à 80 x 80.");
  const regle = typeof d.regle === "string" && analyserRegle(d.regle) ? d.regle.toUpperCase() : undefined;
  remplacerGrille(d.grille, { regle, torique: d.torique === true });
  generation = Number.isInteger(d.generation) && d.generation >= 0 ? d.generation : 0;
  reinitialiserSignatures();
  redessiner();
}

// Importe un motif RLE : il est placé au centre d'une grille au moins aussi grande que l'actuelle.
function appliquerRLE(texte) {
  const d = decoderRLE(texte);
  const lignes = rendreRectangulaire(d.lignes);
  const w = Math.max(lignes[0].length, d.entete ? d.entete.x : 0);
  const h = Math.max(lignes.length, d.entete ? d.entete.y : 0);
  if (w > TAILLE_MAX || h > TAILLE_MAX) throw new Error(`Motif trop grand (${TAILLE_MAX} x ${TAILLE_MAX} au maximum).`);
  const colonnes = Math.min(TAILLE_MAX, Math.max(+$("colonnes").value, w, TAILLE_MIN));
  const nbLignes = Math.min(TAILLE_MAX, Math.max(+$("lignes").value, h, TAILLE_MIN));
  const g = grilleVide(colonnes, nbLignes);
  const l0 = Math.floor((nbLignes - h) / 2), c0 = Math.floor((colonnes - w) / 2);
  lignes.forEach((ligne, i) => ligne.forEach((v, j) => { if (v) g[l0 + i][c0 + j] = 1; }));
  remplacerGrille(g, { regle: d.regle || undefined });
}

function importerTexte(texte, texteReussite = "Import réussi.") {
  try {
    if (texte.trim().startsWith("{")) appliquerJSON(texte);
    else appliquerRLE(texte);
    message(texteReussite);
    return true;
  } catch (e) {
    message(e instanceof SyntaxError ? "Fichier illisible." : e.message, true);
    return false;
  }
}

function genererLien() {
  const rle = encoderRLE(grille, regleCourante() ? regleCourante().texte : REGLE_CONWAY_TEXTE);
  const params = new URLSearchParams({
    rle, c: grille[0].length, l: grille.length, b: estTorique() ? "1" : "0",
  });
  return `${location.origin}${location.pathname}#${params.toString()}`;
}

async function copierLien() {
  const lien = genererLien();
  try {
    await navigator.clipboard.writeText(lien);
    message(lien.length > 6000 ? "Lien copié (il est très long : il peut ne pas fonctionner partout)." : "Lien copié.");
  } catch (e) {
    $("zone-rle").value = lien;
    $("zone-rle").select();
    message("Copie automatique impossible : le lien est dans la zone de texte, copiez-le à la main.");
  }
}

// Charge une grille partagée par lien (#rle=...). Renvoie true si le lien était valide.
function chargerDepuisLien() {
  if (!location.hash.includes("rle=")) return false;
  try {
    const p = new URLSearchParams(location.hash.slice(1));
    const d = decoderRLE(p.get("rle"));
    const colonnes = parseInt(p.get("c"), 10), lignes = parseInt(p.get("l"), 10);
    if (!(colonnes >= TAILLE_MIN && colonnes <= TAILLE_MAX && lignes >= TAILLE_MIN && lignes <= TAILLE_MAX)) return false;
    const g = grilleVide(colonnes, lignes);
    rendreRectangulaire(d.lignes).forEach((ligne, i) => ligne.forEach((v, j) => {
      if (v && i < lignes && j < colonnes) g[i][j] = 1;
    }));
    remplacerGrille(g, { regle: d.regle || undefined, torique: p.get("b") === "1" });
    message("Grille chargée depuis le lien.");
    return true;
  } catch (e) {
    return false;
  }
}

function sauvegarderIci() {
  const durable = stockageEcrire("iana-sauvegarde", etatEnJSON());
  if (durable) {
    message(`Grille sauvegardée dans ce navigateur (${grille[0].length} x ${grille.length}, génération ${generation}).`);
  } else {
    message("Le navigateur bloque la sauvegarde durable : la grille n'est gardée que tant que cette page reste ouverte.", true);
  }
}

function chargerSauvegarde() {
  const texte = stockageLire("iana-sauvegarde");
  if (!texte) { message("Aucune sauvegarde : cliquez d'abord sur « Sauvegarder ici ».", true); return; }
  importerTexte(texte, "Sauvegarde chargée.");
}

// ---------------------------------------------------------------
// Lecture : lancer, pas à pas, boucle
// ---------------------------------------------------------------
function lancer() {
  if (enMarche) return;
  if (!grille.some((l) => l.includes(1))) {
    message("La grille est vide : dessinez des cellules ou cliquez sur « Au hasard ».");
    return;
  }
  if (defi && defi.phase === "fini") { message("Le défi est terminé : quittez-le pour rejouer."); return; }
  commencerCourse();
  enMarche = true;
  message("");
  reinitialiserSignatures();
  $("btn-lecture").textContent = "Pause";
  boucle();
}

async function pasSuivant() {
  if (requeteEnCours) return false;
  if (defi && defi.phase === "fini") { message("Le défi est terminé : quittez-le pour rejouer."); return false; }
  if (defi && !compter(grille)) { message("Placez au moins une cellule."); return false; }
  commencerCourse();
  requeteEnCours = true;
  try {
    const d = await calculerSuivante();
    sauverEtat();
    precedente = grille;
    grille = d.grille;
    generation += 1;
    populations.push(d.vivantes);
    if (populations.length > MAX_POINTS) populations.shift();
    redessiner();
    if (!d.en_vie) {
      message(`Plus aucune cellule vivante à la génération ${generation}.`);
      finDeDefi(defi && { gagne: false, texte: "Plus aucune cellule vivante." });
      arreter();
      return false;
    }
    const periode = verifierRepetition();
    if (defi && defi.phase === "course") {
      const verdict = evaluerDefi(d.vivantes, periode);
      if (verdict) { finDeDefi(verdict); arreter(); return false; }
    }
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

// ---------------------------------------------------------------
// Dessiner à la souris / au doigt
// ---------------------------------------------------------------
// Case (ligne, colonne) sous la souris ou le doigt, ou null si on est en dehors.
function caseSousPointeur(e) {
  const r = canvas.getBoundingClientRect();
  const c = Math.floor((e.clientX - r.left) / tailleCase);
  const l = Math.floor((e.clientY - r.top) / tailleCase);
  if (l < 0 || c < 0 || l >= grille.length || c >= grille[0].length) return null;
  return [l, c];
}

let traitSauve = false;
function peindre(e) {
  const pos = caseSousPointeur(e);
  if (!pos) return;
  const [l, c] = pos;
  if (grille[l][c] === valeurPinceau) return;
    if (defi) {
    if (defi.phase !== "placement") { message("Le défi est en cours : on ne peut plus modifier la grille."); return; }
    if (valeurPinceau === 1 && compter(grille) >= DEFIS[defi.id].maxCellules) {
      message(`Limite atteinte : ${DEFIS[defi.id].maxCellules} cellules au maximum pour ce défi.`, true);
      return;
    }
  }
  if (!traitSauve) { sauverEtat(); traitSauve = true; }
  grille[l][c] = valeurPinceau;
  modifie();                  // une modification manuelle efface la surbrillance
  redessiner();
}

let enTrainDePeindre = false;
canvas.addEventListener("pointerdown", (e) => {
  const pos = caseSousPointeur(e);
  if (!pos) return;
  enTrainDePeindre = true;
  traitSauve = false;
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
    generation, populations: populations.slice(),
  };
}

function restaurer(e) {
  grille = copier(e.grille);
  precedente = e.precedente ? copier(e.precedente) : null;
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
// Défis
// ---------------------------------------------------------------
const DEFIS = {
  "longue-vie": {
    titre: "Longue vie", maxCellules: 8,
    texte: "Avec 8 cellules au plus, la grille doit encore évoluer à la génération 100 (ni éteinte, ni stable, ni en boucle).",
    evalue: (vivantes, periode, g) => {
      if (periode !== null) return { gagne: false, texte: periode === 1 ? "La grille s'est stabilisée." : `La grille tourne en boucle (période ${periode}).` };
      if (g >= 100) return { gagne: true, texte: "La grille évolue encore à la génération 100." };
      return null;
    },
  },
  explosion: {
    titre: "Explosion", maxCellules: 10,
    texte: "Avec 10 cellules au plus, atteignez 60 cellules vivantes en 100 générations.",
    evalue: (vivantes, periode, g) => {
      if (vivantes >= 60) return { gagne: true, texte: `${vivantes} cellules vivantes atteintes.` };
      if (periode !== null) return { gagne: false, texte: "La grille s'est figée avant d'atteindre 60 cellules." };
      if (g >= 100) return { gagne: false, texte: `Seulement ${vivantes} cellules à la génération 100.` };
      return null;
    },
  },
  oscillateur: {
    titre: "Oscillateur", maxCellules: 10,
    texte: "Avec 10 cellules au plus, obtenez une oscillation de période 3 ou plus en 150 générations.",
    evalue: (vivantes, periode, g) => {
      if (periode !== null) {
        return periode >= 3
          ? { gagne: true, texte: `Oscillation de période ${periode} obtenue.` }
          : { gagne: false, texte: periode === 1 ? "La grille s'est stabilisée (période 1)." : "Période 2 seulement : il en faut au moins 3." };
      }
      if (g >= 150) return { gagne: false, texte: "Aucune oscillation en 150 générations." };
      return null;
    },
  },
};

const VERROUILLES_PENDANT_DEFI = [
  "btn-alea", "btn-taille", "colonnes", "lignes", "bords", "regle", "regle-texte",
  "btn-importer", "btn-charger",
];

function majVerrous() {
  for (const id of VERROUILLES_PENDANT_DEFI) { const el = $(id); if (el) el.disabled = defi !== null; }
  $("btn-defi").textContent = defi ? "Quitter le défi" : "Démarrer le défi";
  $("defi-choix").disabled = defi !== null;
  majBoutonsHistorique();
}

function meilleurs() { try { return JSON.parse(stockageLire("iana-defis")) || {}; } catch (e) { return {}; } }

function majDefiInfo() {
  const id = defi ? defi.id : $("defi-choix").value;
  const def = DEFIS[id];
  if (!def) return;
  let texte = def.texte;
  if (defi) texte += ` Cellules placées : ${compter(grille)} / ${def.maxCellules}.`;
  const m = meilleurs()[id];
  if (m) texte += ` Meilleur résultat : ${m.cellules} ${pluriel(m.cellules, "cellule", "cellules")}, ${m.generations} générations.`;
  $("defi-info").textContent = texte;
}

async function demarrerDefi() {
  if (defi) { quitterDefi(); return; }
  const id = $("defi-choix").value;
  arreter();
  $("colonnes").value = 30;
  $("lignes").value = 20;
  $("bords").value = "murs";
  $("regle").value = "conway";
  $("regle-texte").value = REGLE_CONWAY_TEXTE;
  await nouvelleGrille("vide");
  defi = { id, phase: "placement", genDepart: 0, cellulesDepart: 0 };
  historique = [];
  futur = [];
  majVerrous();
  message(`Défi « ${DEFIS[id].titre} » : placez au plus ${DEFIS[id].maxCellules} cellules, puis cliquez sur Lancer.`);
  redessiner();
}

function quitterDefi() {
  arreter();
  defi = null;
  majVerrous();
  message("");
  redessiner();
}

function commencerCourse() {
  if (defi && defi.phase === "placement") {
    defi.phase = "course";
    defi.genDepart = generation;
    defi.cellulesDepart = compter(grille);
    majDefiInfo();
  }
}

function evaluerDefi(vivantes, periode) {
  return DEFIS[defi.id].evalue(vivantes, periode, generation - defi.genDepart);
}

function finDeDefi(verdict) {
  if (!defi || !verdict || defi.phase === "fini") return;
  defi.phase = "fini";
  const g = generation - defi.genDepart;
  if (verdict.gagne) {
    const tous = meilleurs();
    const actuel = tous[defi.id];
    const meilleur = !actuel || defi.cellulesDepart < actuel.cellules ||
      (defi.cellulesDepart === actuel.cellules && g < actuel.generations);
    if (meilleur) { tous[defi.id] = { cellules: defi.cellulesDepart, generations: g }; stockageEcrire("iana-defis", JSON.stringify(tous)); }
    message(`Défi réussi ! ${verdict.texte} (${defi.cellulesDepart} cellules, ${g} générations)${meilleur ? " : nouveau meilleur résultat." : "."}`);
  } else {
    message(`Défi manqué : ${verdict.texte} Cliquez sur « Quitter le défi » puis relancez-le pour réessayer.`, true);
  }
  majDefiInfo();
}

// ---------------------------------------------------------------
// Boutons
// ---------------------------------------------------------------
$("btn-lecture").addEventListener("click", () => (enMarche ? arreter() : lancer()));
$("btn-pas").addEventListener("click", () => { arreter(); pasSuivant(); });
$("btn-alea").addEventListener("click", () => nouvelleGrille("aleatoire"));
$("btn-annuler").addEventListener("click", annulerAction);
$("btn-refaire").addEventListener("click", refaireAction);
$("btn-vider").addEventListener("click", () => {
  if (defi && defi.phase !== "placement") { message("Le défi est en cours : quittez-le pour vider la grille."); return; }
  nouvelleGrille("vide");
});
$("btn-taille").addEventListener("click", () => nouvelleGrille("vide"));
$("btn-lien").addEventListener("click", copierLien);
$("btn-png").addEventListener("click", () => canvas.toBlob((b) => telecharger(b, "jeu-de-la-vie.png")));
$("btn-export-json").addEventListener("click", () => telecharger(etatEnJSON(), "jeu-de-la-vie.json", "application/json"));
$("btn-sauver").addEventListener("click", sauvegarderIci);
$("btn-charger").addEventListener("click", chargerSauvegarde);
$("btn-importer").addEventListener("click", () => $("fichier").click());
$("btn-defi").addEventListener("click", demarrerDefi);
$("defi-choix").addEventListener("change", majDefiInfo);
$("fichier").addEventListener("change", async (e) => {
  const fichier = e.target.files[0];
  e.target.value = "";
  if (fichier) importerTexte(await fichier.text());
});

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
  const essai = copier(grille);
  lignes.forEach((ligne, i) => ligne.forEach((v, j) => { if (v) essai[l0 + i][c0 + j] = 1; }));
  if (defi) {
    if (defi.phase !== "placement") { message("Le défi est en cours : on ne peut plus modifier la grille."); return; }
    if (compter(essai) > DEFIS[defi.id].maxCellules) {
      message(`Ce motif dépasse la limite de ${DEFIS[defi.id].maxCellules} cellules du défi.`, true);
      return;
    }
  }
  sauverEtat();
  grille = essai;
  modifie();
  message("");
  redessiner();
}

$("motif").addEventListener("change", (e) => {
  const id = e.target.value;
  e.target.value = "";
  if (id) poserMotif(id);
});

// Coller un lien de partage dans l'onglet déjà ouvert : seul le « # » change, la page ne se recharge pas.
window.addEventListener("hashchange", () => { if (grille.length && !defi) chargerDepuisLien(); });

window.addEventListener("resize", () => grille.length && redessiner());

$("zoom").addEventListener("input", redessiner);
$("regle").addEventListener("change", changerRegleDepuisListe);
$("regle-texte").addEventListener("input", changerRegleDepuisTexte);

// Démarrage : on charge les règles du serveur, puis une grille au hasard.
async function demarrer() {
  for (const [id, d] of Object.entries(DEFIS)) $("defi-choix").add(new Option(d.titre, id));
  await chargerRegles();
  await nouvelleGrille("aleatoire");
  historique = [];
  majBoutonsHistorique();
}

demarrer();