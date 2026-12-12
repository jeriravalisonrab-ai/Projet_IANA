"""Tests du moteur du jeu de la vie (main.py). Lancer : python -m pytest"""

import pytest

from main import (REGLE_CONWAY, creer_grille, creer_grille_alea, decision,
                  generation_suivante, generation_suivante_creuse, jeu,
                  parse_regle, verif_case, voisins_vivants)


def grille_avec(lignes, colonnes, vivantes):
    """Petit outil : grille vide avec les cellules (ligne, colonne) vivantes."""
    g = creer_grille(colonnes, lignes)
    for (l, c) in vivantes:
        g[l][c] = 1
    return g


def vivantes_de(grille):
    return {(l, c) for l, ligne in enumerate(grille) for c, v in enumerate(ligne) if v}


PLANEUR = {(0, 1), (1, 2), (2, 0), (2, 1), (2, 2)}


# --- création des grilles ------------------------------------------------
def test_creer_grille_dimensions():
    g = creer_grille(5, 4)                       # longueur 5 = colonnes, largeur 4 = lignes
    assert len(g) == 4 and all(len(ligne) == 5 for ligne in g)
    assert sum(map(sum, g)) == 0


@pytest.mark.parametrize("longueur, largeur", [(2, 5), (5, 2), (0, 0)])
def test_creer_grille_trop_petite(longueur, largeur):
    with pytest.raises(ValueError):
        creer_grille(longueur, largeur)


def test_creer_grille_alea_ne_contient_que_0_et_1():
    g = creer_grille_alea(12, 8)
    assert len(g) == 8 and len(g[0]) == 12
    assert all(v in (0, 1) for ligne in g for v in ligne)


# --- voisins -------------------------------------------------------------
def test_verif_case():
    g = creer_grille(4, 3)
    assert verif_case(g, 0, 0) and verif_case(g, 2, 3)
    assert not verif_case(g, -1, 0) and not verif_case(g, 3, 0) and not verif_case(g, 0, 4)


def test_voisins_dans_un_coin_avec_murs():
    g = grille_avec(5, 5, [(0, 1), (1, 0), (1, 1), (4, 4)])
    assert voisins_vivants(g, 0, 0) == 3         # (4, 4) est trop loin avec des murs


def test_voisins_dans_un_coin_torique():
    g = grille_avec(5, 5, [(0, 1), (1, 0), (1, 1), (4, 4)])
    assert voisins_vivants(g, 0, 0, torique=True) == 4   # (4, 4) est voisin en diagonale


def test_voisins_ne_comptent_pas_la_cellule_elle_meme():
    g = grille_avec(3, 3, [(1, 1)])
    assert voisins_vivants(g, 1, 1) == 0


# --- règles ---------------------------------------------------------------
@pytest.mark.parametrize("cellule, voisins, attendu", [
    (1, 0, 0), (1, 1, 0),                         # isolement
    (1, 2, 1), (1, 3, 1),                         # survie
    (1, 4, 0), (1, 8, 0),                         # surpopulation
    (0, 2, 0), (0, 3, 1), (0, 4, 0),              # naissance
])
def test_decision_conway(cellule, voisins, attendu):
    assert decision(cellule, voisins) == attendu


def test_decision_regle_personnalisee():
    naissance, survie = parse_regle("B36/S23")    # HighLife
    assert decision(0, 6, naissance, survie) == 1
    assert decision(0, 6) == 0                    # Conway : pas de naissance à 6


def test_parse_regle():
    assert parse_regle("B3/S23") == REGLE_CONWAY
    assert parse_regle(" b36/s23 ") == (frozenset({3, 6}), frozenset({2, 3}))
    assert parse_regle("B2/S") == (frozenset({2}), frozenset())


@pytest.mark.parametrize("texte", ["", "23/3", "B3S23", "B9/S23", "B3/S2a", "hello"])
def test_parse_regle_invalide(texte):
    with pytest.raises(ValueError):
        parse_regle(texte)


def test_seeds_toutes_les_cellules_meurent():
    g = grille_avec(6, 6, [(2, 2), (2, 3)])
    suivante = generation_suivante(g, regle=parse_regle("B2/S"))
    assert not ({(2, 2), (2, 3)} & vivantes_de(suivante))   # S vide : personne ne survit
    assert jeu(suivante)                                    # mais des cellules naissent autour


# --- générations ----------------------------------------------------------
def test_jeu():
    assert jeu(grille_avec(3, 3, [(1, 1)]))
    assert not jeu(creer_grille(3, 3))


def test_generation_suivante_ne_modifie_pas_l_ancienne_grille():
    g = grille_avec(5, 5, PLANEUR)
    copie = [ligne[:] for ligne in g]
    generation_suivante(g)
    assert g == copie


def test_bloc_est_stable():
    g = grille_avec(6, 6, [(2, 2), (2, 3), (3, 2), (3, 3)])
    assert generation_suivante(g) == g


def test_clignotant_a_une_periode_de_2():
    g = grille_avec(5, 5, [(2, 1), (2, 2), (2, 3)])
    g1 = generation_suivante(g)
    assert vivantes_de(g1) == {(1, 2), (2, 2), (3, 2)}
    assert generation_suivante(g1) == g


def test_planeur_avance_d_une_case_en_diagonale_tous_les_4_pas():
    g = grille_avec(10, 10, PLANEUR)
    for _ in range(4):
        g = generation_suivante(g)
    assert vivantes_de(g) == {(l + 1, c + 1) for (l, c) in PLANEUR}


def test_planeur_contre_un_mur_finit_en_bloc():
    g = grille_avec(8, 8, PLANEUR)
    for _ in range(40):
        g = generation_suivante(g)
    assert sum(map(sum, g)) == 4


def test_planeur_torique_revient_a_sa_place():
    # Sur une grille torique 6 x 6, le planeur fait le tour en 6 x 4 = 24 générations.
    g = grille_avec(6, 6, PLANEUR)
    depart = [ligne[:] for ligne in g]
    for _ in range(24):
        g = generation_suivante(g, torique=True)
    assert g == depart


# --- version creuse (grille illimitée) ------------------------------------
def test_creuse_equivaut_a_la_grille_normale():
    # R-pentomino au milieu d'une grande grille : il n'atteint pas les bords en 60 générations.
    depart = {(50, 51), (50, 52), (51, 50), (51, 51), (52, 51)}
    dense = grille_avec(100, 100, depart)
    creuse = set(depart)
    for _ in range(60):
        dense = generation_suivante(dense)
        creuse = generation_suivante_creuse(creuse)
    assert vivantes_de(dense) == creuse


def test_creuse_accepte_les_coordonnees_negatives():
    creuse = set(PLANEUR)
    for _ in range(40):
        creuse = generation_suivante_creuse(creuse)
    assert creuse == {(l + 10, c + 10) for (l, c) in PLANEUR}     # 40 générations = 10 cases
    clignotant = {(-1, -1), (-1, 0), (-1, 1)}
    assert generation_suivante_creuse(clignotant) == {(-2, 0), (-1, 0), (0, 0)}


def test_creuse_avec_une_regle_personnalisee():
    assert generation_suivante_creuse({(0, 0), (0, 1)}, parse_regle("B2/S")) != set()
