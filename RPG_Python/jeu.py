import random
import json
from pathlib import Path
from tempfile import NamedTemporaryFile


ARMES = {"Couteau": 3, "Hache": 7, "Épée": 12, "Lame runique": 18}

OBJETS = {
    "Potion": {"effet": "vie", "valeur": 30},
    "Boost attaque": {"effet": "attaque", "valeur": 6},
    "Boost défense": {"effet": "defense", "valeur": 5},
}


DEPART = (2, 2)
BOSS = (4, 0)
CARTE = {
    (0, 0): ("Marais des roseaux", 3),
    (1, 0): ("Pont délabré", 3),
    (2, 0): ("Vieux chêne", 2),
    (3, 0): ("Arche de pierre", 4),
    (4, 0): ("Sanctuaire du gardien", 5),
    (0, 1): ("Grotte humide", 3),
    (1, 1): ("Sentier de mousse", 2),
    (2, 1): ("Ruisseau argenté", 1),
    (3, 1): ("Rochers noirs", 2),
    (4, 1): ("Ruines silencieuses", 4),
    (0, 2): ("Forêt des sapins", 2),
    (1, 2): ("Champ de fougères", 1),
    (2, 2): ("Clairière du réveil", 0),
    (3, 2): ("Allée de bouleaux", 1),
    (4, 2): ("Colline brumeuse", 3),
    (0, 3): ("Étang couvert de nénuphars", 2),
    (1, 3): ("Tronc renversé", 2),
    (2, 3): ("Chemin de terre", 1),
    (3, 3): ("Jardin sauvage", 2),
    (4, 3): ("Mine abandonnée", 3),
    (0, 4): ("Tour de guet", 3),
    (1, 4): ("Vallon sombre", 3),
    (2, 4): ("Cascade froide", 2),
    (3, 4): ("Labyrinthe de ronces", 3),
    (4, 4): ("Caverne des cristaux", 4),
}

DIRECTIONS = {
    "n": (0, -1), "nord": (0, -1), "go north": (0, -1),
    "s": (0, 1), "sud": (0, 1), "go south": (0, 1),
    "e": (1, 0), "est": (1, 0), "go east": (1, 0),
    "o": (-1, 0), "w": (-1, 0), "ouest": (-1, 0), "go west": (-1, 0),
}

MONSTRES = {
    1: "Champignon luminescent",
    2: "Araignée des lianes",
    3: "Golem des mousses",
    4: "Cerf spectral",
    5: "Dragon gardien",
}

FICHIER_SAUVEGARDE = Path(__file__).with_name("sauvegarde_rpg.json")

class Personnage:
    def __init__(self, nom):
        self.nom = nom.strip()[:28] or "Bob"
        self.niveau = 1
        self.xp = 0
        self.hp_max = 60
        self.hp = 60
        self.attaque = 9
        self.defense = 3
        self.armes = ["Couteau"]
        self.inventaire = []
        self.position = DEPART

    def xp_necessaire(self):
        return 50 * self.niveau


class Monstre:
    def __init__(self, niveau):
        self.nom = MONSTRES[niveau]
        self.niveau = niveau
        self.hp_max = 14 + 12 * niveau
        self.hp = self.hp_max
        self.attaque = 5 + 4 * niveau
        self.defense = 2 * niveau
        self.xp = 30 * niveau
        if niveau == 5:
            self.hp = self.hp_max = 135
            self.attaque = 27
            self.defense = 11


def calculer_degats(attaque, defense):
    hasard = random.randint(1, 100)
    if hasard <= 10:
        return 0, "Attaque manquée !"
    degats = max(1, attaque - defense + random.randint(-2, 2))
    if hasard <= 20:
        return degats * 2, "Coup critique !"
    return degats, ""


class Partie:
    def __init__(self, joueur):
        self.joueur = joueur
        self.monstre = None
        self.etat = "exploration"
        self.ancienne_position = joueur.position
        self.bonus = {"attaque": 0, "defense": 0}
        self.journal = []
        self.ecrire("Tu es à " + CARTE[joueur.position][0] + ".", "lieu")

    def ecrire(self, message, categorie="normal"):
        self.journal.append({"message": message, "categorie": categorie})
        if len(self.journal) > 150:
            self.journal.pop(0)

    def deplacements_possibles(self):
        if self.etat != "exploration":
            return []
        x, y = self.joueur.position
        possibles = []
        for direction in ["n", "s", "e", "o"]:
            dx, dy = DIRECTIONS[direction]
            if (x + dx, y + dy) in CARTE:
                possibles.append(direction)
        return possibles

    def deplacer(self, direction):
        if self.etat != "exploration" or direction not in DIRECTIONS:
            raise ValueError("Déplacement impossible.")
        x, y = self.joueur.position
        dx, dy = DIRECTIONS[direction]
        destination = (x + dx, y + dy)
        if destination not in CARTE:
            self.ecrire("Tu ne peux pas aller plus loin.", "alerte")
            return
        self.ancienne_position = self.joueur.position
        self.joueur.position = destination
        nom, niveau = CARTE[destination]
        self.ecrire("Tu arrives : " + nom + ".", "lieu")
        if destination == DEPART:
            self.ecrire("La clairière est sûre. Tu peux te reposer.", "gain")
        elif destination == BOSS:
            self.ecrire("Le gardien bloque la sortie de la forêt !", "alerte")
            self.commencer_combat(5)
        else:
            evenement = random.randint(1, 100)
            if evenement <= 50:
                self.commencer_combat(niveau)
            elif evenement <= 90:
                self.trouver_objet(niveau)
            else:
                self.ecrire("Le lieu est calme. Tu ne trouves rien.")

    def trouver_objet(self, niveau):
        armes_zones = {
            1: ["Hache"],
            2: ["Hache", "Épée"],
            3: ["Épée", "Lame runique"],
            4: ["Lame runique"]
        }
        possibles = ["Potion", "Potion", "Boost attaque", "Boost défense"]
        for arme in armes_zones[niveau]:
            if arme not in self.joueur.armes:
                possibles.append(arme)
        objet = random.choice(possibles)
        if objet in ARMES:
            self.joueur.armes.append(objet)
            self.ecrire("Nouvelle arme : " + objet + " !", "gain")
        else:
            self.joueur.inventaire.append(objet)
            self.ecrire("Objet trouvé : " + objet + " !", "gain")

    def commencer_combat(self, niveau):
        self.monstre = Monstre(niveau)
        self.bonus = {"attaque": 0, "defense": 0}
        self.etat = "combat"
        self.ecrire(self.monstre.nom + " apparaît ! Niveau " + str(niveau) + ".", "alerte")

    def frapper(self, cible, attaque, defense, nom):
        degats, message = calculer_degats(attaque, defense)
        ancienne_vie = cible.hp
        cible.hp = max(0, cible.hp - degats)
        categorie = "alerte" if cible is self.joueur else "gain"
        if message:
            self.ecrire(message, categorie)
        self.ecrire(nom + " inflige " + str(degats) + " dégâts à " + cible.nom + ".", categorie)
        return ancienne_vie - cible.hp

    def attaquer(self, arme):
        if self.etat != "combat" or arme not in self.joueur.armes:
            raise ValueError("Cette attaque est impossible.")
        attaque = self.joueur.attaque + ARMES[arme] + self.bonus["attaque"]
        degats = self.frapper(self.monstre, attaque, self.monstre.defense, self.joueur.nom)
        self.fin_du_tour()
        return degats

    def utiliser_objet(self, nom):
        if self.etat != "combat" or nom not in self.joueur.inventaire:
            raise ValueError("Cet objet ne peut pas être utilisé.")
        self.joueur.inventaire.remove(nom)
        objet = OBJETS[nom]
        if objet["effet"] == "vie":
            avant = self.joueur.hp
            self.joueur.hp = min(self.joueur.hp_max, avant + objet["valeur"])
            self.ecrire("Potion : +" + str(self.joueur.hp - avant) + " HP.", "gain")
        else:
            self.bonus[objet["effet"]] += objet["valeur"]
            self.ecrire(nom + " : +" + str(objet["valeur"]) + " pour ce combat.", "gain")
        self.fin_du_tour()

    def fin_du_tour(self):
        if self.monstre.hp <= 0:
            self.ecrire(self.monstre.nom + " est vaincu !", "gain")
            self.gagner_xp(self.monstre.xp)
            if self.joueur.position == BOSS:
                self.etat = "victoire"
            else:
                self.etat = "exploration"
            self.monstre = None
            self.bonus = {"attaque": 0, "defense": 0}
        else:
            self.frapper(
                self.joueur,
                self.monstre.attaque,
                self.joueur.defense + self.bonus["defense"],
                self.monstre.nom
            )
            if self.joueur.hp <= 0:
                self.etat = "defaite"
                self.bonus = {"attaque": 0, "defense": 0}

    def gagner_xp(self, quantite):
        j = self.joueur
        j.xp += quantite
        self.ecrire("+" + str(quantite) + " XP.", "gain")
        while j.xp >= j.xp_necessaire():
            j.xp -= j.xp_necessaire()
            j.niveau += 1
            j.hp_max += 14
            j.attaque += 3
            j.defense += 2
            j.hp = j.hp_max
            self.ecrire("NIVEAU " + str(j.niveau) + " ! Vie restaurée, attaque et défense augmentées.", "gain")

    def fuir(self):
        if self.etat != "combat":
            raise ValueError("Aucun combat en cours.")
        self.joueur.position = self.ancienne_position
        self.monstre = None
        self.bonus = {"attaque": 0, "defense": 0}
        self.etat = "exploration"
        self.ecrire("Tu as fui le combat. Aucun XP ni objet gagné.", "lieu")

    def repos_disponible(self):
        return self.etat == "exploration" and self.joueur.position == DEPART

    def repos(self):
        if not self.repos_disponible():
            raise ValueError("Tu dois retourner à la clairière pour te reposer.")
        self.joueur.hp = self.joueur.hp_max
        self.ecrire("Tu te reposes. Ta vie est entièrement restaurée.", "gain")

    def sauvegarde(self):
        if self.etat != "exploration":
            raise ValueError("Sauvegarde possible uniquement hors combat.")
        return dict(vars(self.joueur))

    def etat_json(self):
        return {
            "joueur": dict(vars(self.joueur)),
            "monstre": dict(vars(self.monstre)) if self.monstre else None,
            "etat": self.etat,
            "bonus": self.bonus,
            "journal": self.journal,
            "xp_necessaire": self.joueur.xp_necessaire(),
            "attaque_totale": self.joueur.attaque + self.bonus["attaque"],
            "defense_totale": self.joueur.defense + self.bonus["defense"],
            "deplacements": self.deplacements_possibles(),
            "repos_disponible": self.repos_disponible()
        }


def nouvelle_partie(nom):
    if not isinstance(nom, str):
        raise ValueError("Nom invalide.")
    partie = Partie(Personnage(nom))
    partie.ecrire(partie.joueur.nom + ", tu te réveilles avec seulement un couteau.")
    return partie


def valider_sauvegarde(data):
    if not isinstance(data, dict) or not isinstance(data.get("nom"), str) or not data["nom"].strip():
        raise ValueError("Nom invalide.")
    j = Personnage(data["nom"])
    for cle in ["niveau", "xp", "hp_max", "hp", "attaque", "defense"]:
        valeur = data.get(cle)
        if type(valeur) != int or not 0 <= valeur <= 1000000000:
            raise ValueError("Statistique invalide.")
        setattr(j, cle, valeur)
    if not 1 <= j.niveau <= 10000 or not 0 < j.hp <= j.hp_max or j.xp >= j.xp_necessaire():
        raise ValueError("Progression invalide.")
    armes = data.get("armes")
    objets = data.get("inventaire")
    position = data.get("position")
    if not isinstance(armes, list) or not armes or any(not isinstance(a, str) or a not in ARMES for a in armes):
        raise ValueError("Armes invalides.")
    if not isinstance(objets, list) or any(not isinstance(o, str) or o not in OBJETS for o in objets):
        raise ValueError("Inventaire invalide.")
    if not isinstance(position, (list, tuple)) or len(position) != 2 or any(type(c) != int for c in position):
        raise ValueError("Position invalide.")
    if tuple(position) not in CARTE or tuple(position) == BOSS:
        raise ValueError("Position invalide.")
    j.armes = list(dict.fromkeys(armes))
    j.inventaire = list(objets)
    j.position = tuple(position)
    return j


def sauvegarder(partie, chemin=FICHIER_SAUVEGARDE):
    chemin = Path(chemin)
    donnees = partie.sauvegarde()
    temporaire = None
    try:
        with NamedTemporaryFile(mode="w", encoding="utf-8", dir=chemin.parent, delete=False) as fichier:
            temporaire = Path(fichier.name)
            json.dump(donnees, fichier, ensure_ascii=False, indent=4)
        temporaire.replace(chemin)
    finally:
        if temporaire and temporaire.exists():
            temporaire.unlink()
    partie.ecrire("Partie sauvegardée sur cet ordinateur.", "gain")


def charger(chemin=FICHIER_SAUVEGARDE):
    with open(chemin, encoding="utf-8") as fichier:
        data = json.load(fichier)
    partie = Partie(valider_sauvegarde(data))
    partie.ecrire("Partie chargée.", "gain")
    return partie


def configuration():
    return {
        "armes": ARMES,
        "objets": OBJETS,
        "carte": {str(x) + "," + str(y): valeur for (x, y), valeur in CARTE.items()},
        "depart": DEPART,
        "boss": BOSS,
        "directions": {cle: DIRECTIONS[cle] for cle in ["n", "s", "e", "o"]}
    }
