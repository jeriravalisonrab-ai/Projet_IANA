"""
Serveur web du jeu de la vie (Flask).

Il réutilise tel quel le "backend" de main.py :
creer_grille, creer_grille_alea, generation_suivante, jeu.

Lancer :  python app.py   puis ouvrir http://127.0.0.1:5000
"""

from flask import Flask, jsonify, request

from main import creer_grille, creer_grille_alea, generation_suivante, jeu

app = Flask(__name__, static_folder="static", static_url_path="/static")

TAILLE_MIN = 3
TAILLE_MAX = 80

def grille_valide(grille):
    """Vérifie que la grille reçue du navigateur est correcte."""
    if not isinstance(grille, list) or len(grille) < TAILLE_MIN:
        return False
    if len(grille) > TAILLE_MAX:
        return False
    if not all(isinstance(ligne, list) for ligne in grille):
        return False
    largeur = len(grille[0])
    if not TAILLE_MIN <= largeur <= TAILLE_MAX:
        return False
    return all(
        len(ligne) == largeur and all(c in (0, 1) for c in ligne)
        for ligne in grille)


def reponse(grille):
    """Format de réponse commun à toutes les routes."""
    vivantes = sum(sum(ligne) for ligne in grille)
    return jsonify(grille=grille, vivantes=vivantes, en_vie=jeu(grille))

def lire_taille(nom):
    """Lit un entier dans l'URL et vérifie qu'il est dans les bornes."""
    try:
        valeur = int(request.args.get(nom, 20))
    except ValueError:
        raise ValueError(f"« {nom} » doit être un nombre entier")
    if not TAILLE_MIN <= valeur <= TAILLE_MAX:
        raise ValueError(f"« {nom} » doit être entre {TAILLE_MIN} et {TAILLE_MAX}")
    return valeur

def erreur(message, code=400):
    return jsonify(erreur=message), code