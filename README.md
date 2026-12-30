# Les Brumes de la Forêt

Un RPG fantasy au tour par tour, jouable dans le navigateur. Le moteur du jeu est en Python, l'interface en HTML, CSS et JavaScript, et Flask relie les deux.

![La forêt enchantée](RPG_Python/static/assets/foret.webp)

## Le jeu

Tu te réveilles dans une forêt enchantée avec un simple couteau. Explore les 25 lieux de la carte, gagne de l'expérience, trouve de meilleures armes, puis bats le Dragon gardien qui bloque la sortie.

- **Exploration :** une carte de 5 × 5 cases. Chaque déplacement peut déclencher un combat, une trouvaille ou rien du tout.
- **Combat au tour par tour :** attaquer, utiliser un objet ou fuir. Une attaque peut échouer ou faire un coup critique (dégâts doublés).
- **5 monstres :** Champignon luminescent, Araignée des lianes, Golem des mousses, Cerf spectral et Dragon gardien.
- **4 armes :** Couteau, Hache, Épée et Lame runique.
- **3 objets :** Potion (+30 HP), Boost attaque (+6) et Boost défense (+5). Les boosts durent un combat.
- **Niveaux :** chaque niveau restaure la vie et augmente la vie maximale, l'attaque et la défense.
- **Sauvegarde :** sur l'ordinateur, ou par export et import d'un fichier JSON.
- **Ambiance sonore :** musiques d'exploration et de combat, effets sonores.

## Installation

Il faut Python 3 (3.10 ou plus récent recommandé).

```bash
git clone https://github.com/adnane-y/projet_jeu_rpg.git
cd projet_jeu_rpg
python -m pip install "Flask>=3.0,<4.0"
```

## Lancer le jeu

```bash
python RPG_Python/app.py --ouvrir
```

Le navigateur s'ouvre sur http://127.0.0.1:5000. Garde le terminal ouvert pendant la partie, et fais `Ctrl+C` pour arrêter le jeu.

Sous Windows, si `python` n'est pas reconnu, utilise `py -3`. Sous macOS ou Linux, utilise `python3`.

## Commandes

| Action | Commande |
|---|---|
| Se déplacer | Clic sur une case voisine, flèches, `ZQSD` ou `WASD` |
| Revenir au menu | `Échap` |

**Conseils :** la Clairière du réveil, au centre de la carte, est le seul endroit où se reposer. La sauvegarde n'est possible que hors combat.

## Organisation du code

```text
RPG_Python/
├── app.py                 Serveur Flask : reçoit les actions du navigateur
├── jeu.py                 Moteur : carte, combats, niveaux, sauvegardes
├── templates/index.html   Structure de la page
└── static/
    ├── script.js          Affichage, interactions et sons
    ├── style.css          Apparence
    ├── assets/            Illustrations
    └── audio/             Musiques et effets sonores
```

Toutes les règles sont calculées côté Python, dans `jeu.py`. Le navigateur envoie chaque action à `POST /api/partie`, puis affiche l'état de la partie que le serveur lui renvoie en JSON.

## Technologies

Python, Flask, HTML, CSS, JavaScript

## Auteur

[adnane-y](https://github.com/adnane-y)
