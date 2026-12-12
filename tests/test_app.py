"""Tests des routes Flask (app.py). Lancer : python -m pytest"""

import pytest

from app import app

PLANEUR = [[0, 1, 0, 0, 0], [0, 0, 1, 0, 0], [1, 1, 1, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]


@pytest.fixture
def client():
    return app.test_client()


def test_accueil_sert_la_page(client):
    r = client.get("/")
    assert r.status_code == 200 and b"Jeu de la vie" in r.data


def test_fichiers_statiques_servis(client):
    for nom in ("script.js", "calcul.js", "motifs.js", "style.css"):
        assert client.get(f"/static/{nom}").status_code == 200


def test_grille_vide(client):
    d = client.get("/api/grille?longueur=7&largeur=4&mode=vide").get_json()
    assert len(d["grille"]) == 4 and len(d["grille"][0]) == 7
    assert d["vivantes"] == 0 and d["en_vie"] is False


def test_grille_aleatoire(client):
    d = client.get("/api/grille?longueur=30&largeur=20&mode=aleatoire").get_json()
    assert len(d["grille"]) == 20 and d["vivantes"] == sum(map(sum, d["grille"]))


@pytest.mark.parametrize("url", [
    "/api/grille?longueur=2&largeur=10", "/api/grille?longueur=10&largeur=81", "/api/grille?longueur=abc&largeur=10",
])
def test_grille_taille_refusee(client, url):
    r = client.get(url)
    assert r.status_code == 400 and "erreur" in r.get_json()


def test_suivante_planeur(client):
    d = client.post("/api/suivante", json={"grille": PLANEUR}).get_json()
    assert d["grille"][1] == [1, 0, 1, 0, 0] and d["en_vie"] is True


def test_suivante_torique_garde_le_planeur_en_vie(client):
    g = PLANEUR
    for _ in range(40):
        g = client.post("/api/suivante", json={"grille": g, "torique": True}).get_json()["grille"]
    assert sum(map(sum, g)) == 5


def test_suivante_avec_une_regle(client):
    seeds = client.post("/api/suivante", json={"grille": PLANEUR, "regle": "B2/S"}).get_json()
    conway = client.post("/api/suivante", json={"grille": PLANEUR}).get_json()
    assert seeds["grille"] != conway["grille"]


@pytest.mark.parametrize("corps", [
    {"grille": PLANEUR, "regle": "n'importe quoi"},
    {"grille": PLANEUR, "torique": "oui"},
    {"grille": [[1, 2], [0, 0]]},
    {"grille": [[0, 1, 0], [0, 1]]},
    {},
])
def test_suivante_refuse_les_requetes_invalides(client, corps):
    assert client.post("/api/suivante", json=corps).status_code == 400


def test_liste_des_regles(client):
    regles = client.get("/api/regles").get_json()["regles"]
    assert regles["conway"] == "B3/S23" and "highlife" in regles
