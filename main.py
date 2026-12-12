import random
import re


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


# ---------------------------------------------------------------
# Création des grilles
# ---------------------------------------------------------------
def creer_grille(longueur, largeur):
    """Crée une grille vide (que des 0). Minimum 3 x 3."""
    if longueur < 3 or largeur < 3:
        raise ValueError("La grille doit faire au minimum 3 x 3")

    grille = []
    for _ in range(largeur):          # une ligne par "largeur"
        ligne = [0] * longueur        # chaque ligne contient "longueur" cellules mortes
        grille.append(ligne)
    return grille


def creer_grille_alea(longueur=10, largeur=10):
    """Crée une grille 10 x 10 (par défaut) avec des cellules au hasard."""
    grille = creer_grille(longueur, largeur)
    for ligne in range(largeur):
        for colonne in range(longueur):
            grille[ligne][colonne] = random.randint(0, 1)
    return grille


# ---------------------------------------------------------------
# Calcul d'une génération
# ---------------------------------------------------------------
def verif_case(grille, ligne, colonne):
    """Renvoie True si la case (ligne, colonne) existe dans la grille."""
    return 0 <= ligne < len(grille) and 0 <= colonne < len(grille[0])


def voisins_vivants(grille, ligne, colonne, torique=False):
    """Compte les voisins vivants autour d'une cellule (8 voisins maximum).

    Si torique vaut True, les bords se rejoignent : la colonne de droite
    est voisine de la colonne de gauche, et la ligne du bas de la ligne du haut.
    """
    nb_lignes = len(grille)
    nb_colonnes = len(grille[0])
    compteur = 0
    for d_ligne in (-1, 0, 1):
        for d_colonne in (-1, 0, 1):
            if d_ligne == 0 and d_colonne == 0:
                continue                      # on ne compte pas la cellule elle-même
            l = ligne + d_ligne
            c = colonne + d_colonne
            if torique:
                # Le modulo « enroule » la grille : -1 devient la dernière case.
                l %= nb_lignes
                c %= nb_colonnes
                compteur += grille[l][c]
            elif verif_case(grille, l, c):    # on vérifie que le voisin existe
                compteur += grille[l][c]      # 1 si vivant, 0 si mort
    return compteur


def decision(cellule, nb_voisins, naissance=(3,), survie=(2, 3)):
    """Renvoie 1 si la cellule est vivante à la prochaine génération, sinon 0.

    Par défaut ce sont les règles de Conway (naissance à 3 voisins,
    survie à 2 ou 3 voisins). Les deux derniers arguments permettent
    d'utiliser une autre règle.
    """
    if cellule == 1:                          # cellule vivante
        if nb_voisins in survie:
            return 1                          # survie
        return 0                              # mort (isolement ou surpopulation)
    else:                                     # cellule morte
        if nb_voisins in naissance:
            return 1                          # naissance
        return 0


def jeu(grille):
    """Renvoie False s'il n'y a plus de cellules vivantes, True sinon."""
    for ligne in grille:
        if 1 in ligne:
            return True
    return False


def generation_suivante(grille, torique=False, regle=REGLE_CONWAY):
    """Calcule la nouvelle grille à partir de l'ancienne.

    torique : True pour que les bords de la grille se rejoignent.
    regle   : couple (naissances, survies), voir parse_regle.
    """
    naissance, survie = regle
    # On crée une NOUVELLE grille : toutes les cellules doivent changer
    # "en même temps", donc on ne modifie pas l'ancienne pendant le calcul.
    nouvelle = creer_grille(len(grille[0]), len(grille))
    for ligne in range(len(grille)):
        for colonne in range(len(grille[0])):
            nb = voisins_vivants(grille, ligne, colonne, torique)
            nouvelle[ligne][colonne] = decision(grille[ligne][colonne], nb, naissance, survie)
    return nouvelle


# ---------------------------------------------------------------
# Version « creuse » : grille illimitée
# ---------------------------------------------------------------
def generation_suivante_creuse(vivantes, regle=REGLE_CONWAY):
    """Génération suivante pour une grille sans limite.

    Au lieu d'une liste de listes, on ne garde que l'ensemble des
    coordonnées (ligne, colonne) des cellules vivantes. Les coordonnées
    peuvent être négatives et il n'y a pas de bord.
    On ne regarde que les cases voisines d'une cellule vivante, car
    toute autre case a 0 voisin vivant.
    """
    naissance, survie = regle
    compteurs = {}                            # case -> nombre de voisins vivants
    for (ligne, colonne) in vivantes:
        for d_ligne in (-1, 0, 1):
            for d_colonne in (-1, 0, 1):
                if d_ligne == 0 and d_colonne == 0:
                    continue
                case = (ligne + d_ligne, colonne + d_colonne)
                compteurs[case] = compteurs.get(case, 0) + 1

    nouvelles = set()
    for case, nb in compteurs.items():
        vivante = 1 if case in vivantes else 0
        if decision(vivante, nb, naissance, survie) == 1:
            nouvelles.add(case)
    # Une cellule vivante sans aucun voisin n'est pas dans compteurs :
    # elle ne peut survivre que si 0 fait partie des survies (cas rare).
    if 0 in survie:
        for case in vivantes:
            if case not in compteurs:
                nouvelles.add(case)
    return nouvelles
