"""
Serveur web du jeu de la vie (Flask).

Il réutilise le "backend" de main.py :
creer_grille, creer_grille_alea, generation_suivante (avec bords toriques
et règle B/S au choix), jeu.

Lancer :  python app.py   puis ouvrir http://127.0.0.1:5000
"""

from flask import Flask, jsonify, request

import os

from main import (REGLES_PREDEFINIES, creer_grille, creer_grille_alea,
                  generation_suivante, jeu, parse_regle)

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

@app.get("/")
def accueil():
    return app.send_static_file("index.html")

@app.get("/api/grille")
def nouvelle_grille():
    """?longueur=20&largeur=20&mode=vide|aleatoire"""
    try:
        longueur = lire_taille("longueur")
        largeur = lire_taille("largeur")
    except ValueError as e:
        return erreur(str(e))

    if request.args.get("mode") == "aleatoire":
        grille = creer_grille_alea(longueur, largeur)
    else:
        grille = creer_grille(longueur, largeur)
    return reponse(grille)


@app.get("/api/regles")
def liste_regles():
    """Règles proposées dans l'interface : {nom: 'B3/S23', ...}"""
    return jsonify(regles=REGLES_PREDEFINIES)


@app.post("/api/suivante")
def suivante():
    """Corps JSON : {"grille": [[0,1,...], ...], "torique": false, "regle": "B3/S23"}
    -> génération suivante. "torique" et "regle" sont facultatifs."""
    donnees = request.get_json(silent=True) or {}
    grille = donnees.get("grille")
    if not grille_valide(grille):
        return erreur("Grille invalide (rectangulaire, de 0 et de 1, minimum 3 x 3)")
    torique = donnees.get("torique", False)
    if not isinstance(torique, bool):
        return erreur("« torique » doit être true ou false")
    try:
        regle = parse_regle(donnees.get("regle", "B3/S23"))
    except ValueError as e:
        return erreur(str(e))
    return reponse(generation_suivante(grille, torique, regle))


if __name__ == "__main__":
    # En local : python app.py. Sur un hébergeur, le port est donné par la variable PORT.
    port = int(os.environ.get("PORT", 5000))
    app.run(debug=os.environ.get("PORT") is None, host="0.0.0.0" if os.environ.get("PORT") else "127.0.0.1", port=port)
