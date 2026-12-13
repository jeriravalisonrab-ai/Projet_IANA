# Projet_IANA : le jeu de la vie

Projet qui découle de l'UE SAE.

Implémentation du jeu de la vie de Conway : le calcul est écrit en Python
(`main.py`), servi par Flask (`app.py`) et affiché dans une page web
(HTML, CSS, JavaScript dans `static/`).

![Capture en thème clair](docs/capture-clair.png)
![Capture en thème sombre](docs/capture-sombre.png)

## Installation et lancement

```
pip install -r requirements.txt
python app.py
```

Ouvrir ensuite http://127.0.0.1:5000 dans le navigateur.

## Les règles

Chaque cellule est vivante (1) ou morte (0). À chaque génération :

- une cellule vivante avec moins de 2 voisins vivants meurt (isolement) ;
- une cellule vivante avec 2 ou 3 voisins vivants survit ;
- une cellule vivante avec plus de 3 voisins vivants meurt (surpopulation) ;
- une cellule morte avec exactement 3 voisins vivants naît.

## Fonctionnalités

**Lecture** : lancer, pause, pas à pas, vitesse réglable, annuler et rétablir
(jusqu'à 300 actions), arrêt automatique quand la grille est stable ou
oscille (période affichée).

**Grille** : dessin à la souris ou au doigt, grille au hasard, taille de
3 x 3 à 80 x 80, bords en murs ou bords toriques (la grille se « replie »
sur elle-même), bibliothèque de 14 motifs (planeur, clignotant, crapaud,
bloc, ruche, pain, bateau, baignoire, mare, balise, vaisseau léger, pulsar,
R-pentomino, acorn). Choisir un motif le pose au centre ; le bouton
« Pivoter le motif posé de 90° » le fait tourner d'un quart de tour à chaque
clic, tant que la grille n'a pas changé depuis la pose.

**Règles** : Conway (B3/S23), HighLife, Day & Night, Seeds, ou n'importe quelle
règle écrite au format B/S (par exemple `B36/S23`).

**Analyse** : courbe de la population, reconnaissance des motifs présents
dans la grille (règle de Conway).

**Affichage** : couleur selon l'âge des cellules, thème sombre (retenu par le
navigateur), taille des cases réglable.

**Fichiers et partage** : lien de partage, export PNG, export et import JSON,
export et import RLE (le format standard des motifs du jeu de la vie),
sauvegarde dans le navigateur.

**Calcul** : les générations sont toujours calculées par le serveur Python
(`main.py`). Les messages (erreurs, résultats, défis) s'affichent au-dessus de
la grille, toujours visibles.

**Défis** : trois défis avec un nombre limité de cellules de départ
(Longue vie, Explosion, Oscillateur). Le meilleur résultat est gardé dans le
navigateur.

## Raccourcis clavier

| Touche | Action |
| --- | --- |
| Espace | Lancer ou mettre en pause |
| Flèche droite | Pas à pas |
| Flèche gauche ou Ctrl + Z | Annuler |
| Ctrl + Y ou Ctrl + Maj + Z | Rétablir |
| R | Grille au hasard |
| C | Vider la grille |

## Organisation du code

| Fichier | Rôle |
| --- | --- |
| `main.py` | Moteur du jeu : grilles, voisins (murs ou torique), règles B/S, génération suivante, version « creuse » sans limite de taille |
| `app.py` | Serveur Flask : routes `/`, `/api/grille`, `/api/suivante`, `/api/regles` |
| `static/index.html`, `style.css` | Page et styles (thèmes clair et sombre par variables CSS) |
| `static/script.js` | Interface : dessin, lecture, historique, fichiers, défis |
| `static/calcul.js` | Petit calcul JavaScript utilisé seulement par la reconnaissance de motifs (phases des motifs) ; il ne fait jamais avancer la grille |
| `static/motifs.js` | Motifs, format RLE, reconnaissance de motifs |
| `tests/` | Tests automatiques (pytest) |
| `rapport_collectif.md` | Compte rendu de l'équipe |

## Tests

```
python -m pytest
```

Les tests vérifient le moteur (règles, bords toriques, planeur, clignotant,
version creuse) et les routes de l'API.

## Mise en ligne

Ce projet est déployé en ligne et est accessible à l'adresse suivante : https://projet-iana.onrender.com/

Pour en savoir plus sur ce projet, nous vous invitons à lire le rapport se trouvant à l'adresse suivante : https://docs.google.com/document/d/1Vye3WVdxBIf_6MDvKZbuSru95nspFIRGYF1ShdEK_So/edit?usp=sharing