[10 Novembre 2026](#10-novembre-2026)

Projet jeu de la vie via les règles de Conway (classique) implémenté en python.
Rendu en page web(html/css/javascript?)

Azir : éditeur
Amour : coordinateur
Elking : Distributeur
Jérémie : producteur



# 10 Novembre 2026
Amour et Jérémie  Implémentation en utilisant des classes ou classique (ie uniquement des fonctions) ?

Création d'un dépôt sur GitHub : https://github.com/jeriravalisonrab-ai/Projet_IANA
Analyse du problème :
## 4 règles : 
- mort par surpopulation (vivant et + de 3 voisins vivant)
- naissance (mort et exactement 3 voisins vivant)
- mort par isolement (vivant et moins de 2 voisins vivants)
- survie par voisins (vivants et 2 ou 3 voisins vivants)
## Variables : 
- voisins_vivants (pour compter le nbr de voisins vivants autour d'une cellule pour ainsi prendre des décisions)
## Fonctions : 
- verif_case (qui prends les coordonnées et vérifient si elles existent et renvoie un booléen)
- décision (si la cellule vit ou pas à la prochaine génération)
- creer_grille(arguments : longueur, largeur) / creer_grille_alea(10 x 10)
- jeu (fonction qui retourne false si il n'y a plus de cellules vivantes, true dans le cas contraire)                             - voisins_vivants (prends en entrée une cellule et renvoie le nombre de voisins_vivants)

## Autres idées ?
- Implémentation de la grille en python: Une liste de liste ?
- Implémentation sur les cellules : 0 quand la cellule est morte, 1 quand la cellule est vivante ?
