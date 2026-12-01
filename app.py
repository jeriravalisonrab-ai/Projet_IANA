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