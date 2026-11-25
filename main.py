import random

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


def verif_case(grille, ligne, colonne):
    """Renvoie True si la case (ligne, colonne) existe dans la grille."""
    return 0 <= ligne < len(grille) and 0 <= colonne < len(grille[0])