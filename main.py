import random
import re
from collections import Counter


# ---------------------------------------------------------------
# Règles du jeu (notation « B/S » : Born / Survive)
# ---------------------------------------------------------------
# Conway = B3/S23 : une cellule naît avec 3 voisins, survit avec 2 ou 3.
REGLE_CONWAY = (frozenset({3}), frozenset({2, 3}))

# Variantes proposées dans l'interface.
REGLES_PREDEFINIES = {
    "conway": "B3/S23",
    "highlife": "B36/S23",
    "day-night": "B3678/S34678",
    "seeds": "B2/S",
}


def parse_regle(texte):
    """Transforme un texte comme 'B3/S23' en (naissances, survies).

    Renvoie deux ensembles de nombres de voisins.
    Lève ValueError si le format n'est pas respecté.
    """
    correspondance = re.fullmatch(r"\s*B([0-8]*)/S([0-8]*)\s*", str(texte), re.IGNORECASE)
    if correspondance is None:
        raise ValueError("Règle invalide : utilisez le format B3/S23")
    naissance = frozenset(int(c) for c in correspondance.group(1))
    survie = frozenset(int(c) for c in correspondance.group(2))
    return naissance, survie

# ... (le reste du fichier ne change pas : creer_grille, creer_grille_alea,
#      verif_case, voisins_vivants, decision, jeu, generation_suivante)

# ---------------------------------------------------------------
# Version « creuse » : grille illimitée
# ---------------------------------------------------------------

def generation_suivante_creuse(vivantes, regle):
    """vivantes : set de (ligne, colonne). regle : (naissance, survie), deux ensembles d'entiers."""
    naissance, survie = regle
    voisins = Counter(
        (l + dl, c + dc)
        for (l, c) in vivantes
        for dl in (-1, 0, 1) for dc in (-1, 0, 1)
        if (dl, dc) != (0, 0)
    )
    return {
        cellule for cellule, n in voisins.items()
        if (cellule in vivantes and n in survie) or (cellule not in vivantes and n in naissance)
    }