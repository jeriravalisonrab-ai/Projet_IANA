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