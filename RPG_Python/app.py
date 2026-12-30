from flask import Flask, render_template, request, jsonify, session
from threading import RLock, Timer
import secrets
import sys
import webbrowser
from jeu import Partie, nouvelle_partie, valider_sauvegarde, sauvegarder, charger, configuration

app = Flask(__name__)
app.secret_key = secrets.token_hex(32)
app.config["MAX_CONTENT_LENGTH"] = 2200000
parties = {}
verrou = RLock()


@app.get("/")
def accueil():
    return render_template("index.html", configuration=configuration())


@app.post("/api/partie")
def action_partie():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"erreur": "Requête invalide."}), 400
    action = data.get("action")
    if not isinstance(action, str):
        return jsonify({"erreur": "Action invalide."}), 400

    with verrou:
        identifiant = session.get("partie_id")
        if not identifiant:
            identifiant = secrets.token_hex(16)
            session["partie_id"] = identifiant

        partie = parties.get(identifiant)
        resultat = {}

        try:
            if action == "nouvelle":
                partie = nouvelle_partie(data.get("nom", "Bob"))
            elif action == "charger":
                partie = charger()
            elif action == "importer":
                partie = Partie(valider_sauvegarde(data.get("sauvegarde")))
                partie.ecrire("Sauvegarde importée.", "gain")
            elif action == "quitter":
                parties.pop(identifiant, None)
                return jsonify({"partie": None})
            elif partie is None:
                return jsonify({"erreur": "Aucune partie active. Retourne au menu pour commencer."}), 409
            elif action == "deplacer":
                direction = data.get("direction")
                if not isinstance(direction, str):
                    raise ValueError("Direction invalide.")
                partie.deplacer(direction)
            elif action == "attaquer":
                resultat["degats"] = partie.attaquer(data.get("arme"))
            elif action == "objet":
                partie.utiliser_objet(data.get("objet"))
            elif action == "fuir":
                partie.fuir()
            elif action == "repos":
                partie.repos()
            elif action == "sauvegarder":
                sauvegarder(partie)
            elif action == "exporter":
                resultat["sauvegarde"] = partie.sauvegarde()
                partie.ecrire("Sauvegarde JSON exportée.", "gain")
            else:
                raise ValueError("Action inconnue.")

            parties[identifiant] = partie
            resultat["partie"] = partie.etat_json()
            return jsonify(resultat)

        except FileNotFoundError:
            return jsonify({"erreur": "Aucune sauvegarde disponible."}), 404
        except ValueError as erreur:
            return jsonify({"erreur": str(erreur)}), 400
        except OSError:
            return jsonify({"erreur": "Impossible de lire ou écrire la sauvegarde."}), 500


@app.errorhandler(413)
def fichier_trop_grand(erreur):
    return jsonify({"erreur": "Sauvegarde trop volumineuse."}), 413


if __name__ == "__main__":
    if "--ouvrir" in sys.argv:
        Timer(1.0, lambda: webbrowser.open("http://127.0.0.1:5000")).start()
    app.run(host="127.0.0.1", port=5000, debug=False)
