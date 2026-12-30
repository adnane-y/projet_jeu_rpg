const CONFIG = JSON.parse(document.getElementById("config-jeu").textContent);
const ARMES = CONFIG.armes;
const OBJETS = CONFIG.objets;
const CARTE = CONFIG.carte;
const DEPART = CONFIG.depart;
const BOSS = CONFIG.boss;
const DIRECTIONS = CONFIG.directions;
const NOMS_OBJETS = {"Potion":"Potion (+30 HP)","Boost attaque":"Boost ATQ (+6)","Boost défense":"Boost DÉF (+5)"};

function memePosition(a,b) {
  return a[0] === b[0] && a[1] === b[1];
}

const IMAGES = {heros:"/static/assets/heros.webp",champignon:"/static/assets/champignon.webp",araignee:"/static/assets/araignee.webp",golem:"/static/assets/golem.webp",cerf:"/static/assets/cerf.webp",dragon:"/static/assets/dragon.webp"};
const AUDIO = {exploration:"/static/audio/exploration.mp3",combat:"/static/audio/combat.mp3",pas:"/static/audio/pas.mp3",attaque:"/static/audio/attaque.mp3",objet:"/static/audio/objet.mp3",victoire:"/static/audio/victoire.mp3"};
const MONSTER_IMAGE = {1:"champignon",2:"araignee",3:"golem",4:"cerf",5:"dragon"};
const ITEM_ICON = {"Potion":"🧪","Boost attaque":"⚔️","Boost défense":"🛡️"};
const ITEM_SHORT = {"Potion":"Potion","Boost attaque":"Attaque","Boost défense":"Défense"};
const $ = id => document.getElementById(id);
let partie = null;
let enCours = false;
let armeChoisie = "Couteau";
let actionDialogue = null;
let musique = null;
let modeMusique = null;
let sonActive = true;
let volumeMusique = .55;
let volumeEffets = .75;
let audioDebloque = false;
let effetsEnCours = [];
let animationTimer = null;

function lirePreferences() {
  try {
    const p = JSON.parse(localStorage.getItem("brumes_son_v2") || "{}");
    if (typeof p.active === "boolean") sonActive = p.active;
    if (typeof p.musique === "number") volumeMusique = Math.max(0,Math.min(1,p.musique));
    if (typeof p.effets === "number") volumeEffets = Math.max(0,Math.min(1,p.effets));
  } catch(e) {}
}

function garderPreferences() {
  try {localStorage.setItem("brumes_son_v2",JSON.stringify({active:sonActive,musique:volumeMusique,effets:volumeEffets}));} catch(e) {}
}

function actualiserSon() {
  $("sound-toggle").textContent=sonActive?"♪ Son activé":"♪ Son coupé";
  $("sound-toggle").setAttribute("aria-pressed",String(sonActive));
  $("music-volume").value=Math.round(volumeMusique*100);
  $("effects-volume").value=Math.round(volumeEffets*100);
  $("music-val").textContent=Math.round(volumeMusique*100)+" %";
  $("effects-val").textContent=Math.round(volumeEffets*100)+" %";
  if(musique) {
    musique.volume=volumeMusique;
    if(!sonActive) musique.pause();
    else if(audioDebloque && modeMusique) musique.play().catch(()=>{});
  }
  for(const effet of effetsEnCours) {effet.volume=volumeEffets;if(!sonActive)effet.pause();}
  if(!sonActive)effetsEnCours=[];
}

function debloquerAudio() {
  if(!audioDebloque) {
    audioDebloque=true;
    jouerMusique(partie&&partie.etat==="combat"?"combat":"exploration");
  }
}

function jouerMusique(mode) {
  if(mode!==modeMusique || !musique) {
    if(musique){musique.pause();musique.currentTime=0;}
    modeMusique=mode;
    musique=new Audio(AUDIO[mode]);
    musique.loop=true;
    musique.preload="auto";
    musique.volume=volumeMusique;
  }
  if(sonActive&&audioDebloque) musique.play().catch(()=>{});
}

function arreterMusique() {
  if(musique){musique.pause();musique.currentTime=0;}
  musique=null;
  modeMusique=null;
}

function effet(nom) {
  if(!sonActive||!audioDebloque||!AUDIO[nom]) return;
  const audio=new Audio(AUDIO[nom]);
  audio.volume=volumeEffets;
  effetsEnCours.push(audio);
  const nettoyer=()=>{effetsEnCours=effetsEnCours.filter(a=>a!==audio);};
  audio.addEventListener("ended",nettoyer,{once:true});
  audio.addEventListener("error",nettoyer,{once:true});
  audio.play().catch(nettoyer);
}

function afficherEcran(nom) {
  for(const ecran of ["menu","game","end"]) $(ecran+"-screen").hidden=ecran!==nom;
}

async function requete(action, donnees = {}) {
  if(enCours) return null;
  enCours = true;
  try {
    const reponse = await fetch("/api/partie", {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action,...donnees})
    });
    const data = await reponse.json();
    if(!reponse.ok) throw new Error(data.erreur || "Action impossible.");
    return data;
  } catch(e) {
    const message = e instanceof SyntaxError
      ? "Impossible de communiquer avec Python. Vérifie que le serveur fonctionne."
      : e.message === "Failed to fetch"
        ? "Le serveur Python ne répond pas. Relance app.py."
        : e.message;
    if(partie) $("scene-toast").textContent = message;
    else if(!$("menu-screen").hidden) $("menu-feedback").textContent = message;
    else dialogue("Erreur",message,"Fermer");
    return null;
  } finally {
    enCours = false;
  }
}

async function nouvellePartie(nom) {
  const reponse = await requete("nouvelle",{nom});
  if(!reponse) return;
  partie = reponse.partie;
  commencerPartie();
}

function commencerPartie() {
  armeChoisie=partie.joueur.armes.at(-1);
  $("menu-feedback").textContent="";
  afficherEcran("game");
  debloquerAudio();
  jouerMusique("exploration");
  actualiser();
  window.scrollTo(0,0);
}

async function chargerPartie() {
  const reponse = await requete("charger");
  if(!reponse) return;
  partie = reponse.partie;
  commencerPartie();
}

async function sauvegarder() {
  if(!partie || partie.etat!=="exploration") return;
  const reponse = await requete("sauvegarder");
  if(!reponse) return;
  partie = reponse.partie;
  effet("objet");
  actualiser();
}

async function exporterSauvegarde() {
  if(!partie || partie.etat!=="exploration") return;
  const reponse = await requete("exporter");
  if(!reponse) return;
  const fichier=new Blob([JSON.stringify(reponse.sauvegarde,null,4)],{type:"application/json"});
  const url=URL.createObjectURL(fichier),a=document.createElement("a");
  a.href=url;
  a.download="sauvegarde_rpg.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  partie = reponse.partie;
  actualiser();
}

async function importerSauvegarde(event) {
  const fichier=event.target.files[0];
  if(!fichier) return;
  try {
    if(fichier.size>2000000) throw new Error("Fichier trop volumineux.");
    const sauvegarde=JSON.parse(await fichier.text());
    const reponse=await requete("importer",{sauvegarde});
    if(reponse){partie=reponse.partie;commencerPartie();}
  }catch(e){$("menu-feedback").textContent="Fichier de sauvegarde invalide.";}
  event.target.value="";
}

async function deplacement(direction) {
  if(!partie||partie.etat!=="exploration")return;
  const avant=partie.joueur.position.join(",");
  const nb=partie.joueur.inventaire.length+partie.joueur.armes.length;
  const reponse=await requete("deplacer",{direction});
  if(!reponse)return;
  partie=reponse.partie;
  if(partie.joueur.position.join(",")!==avant)effet("pas");
  if(partie.joueur.inventaire.length+partie.joueur.armes.length>nb)effet("objet");
  actualiser();
}

async function attaquer() {
  if(!partie||partie.etat!=="combat")return;
  const niveau=partie.joueur.niveau;
  const reponse=await requete("attaquer",{arme:armeChoisie});
  if(!reponse)return;
  partie=reponse.partie;
  effet("attaque");
  const gagne=partie.etat!=="combat"&&partie.etat!=="defaite";
  if(gagne||partie.joueur.niveau>niveau)effet("victoire");
  actualiser();
  if(partie&&partie.etat==="combat")animerAttaque(reponse.degats);
}

function animerAttaque(degats) {
  const scene=$("scene"),pop=$("damage-pop");
  clearTimeout(animationTimer);
  scene.classList.remove("hit");
  pop.classList.remove("show");
  void scene.offsetWidth;
  pop.textContent=degats>0?"−"+degats:"Manqué !";
  scene.classList.add("hit");
  pop.classList.add("show");
  animationTimer=setTimeout(()=>{scene.classList.remove("hit");pop.classList.remove("show");},800);
}

async function utiliser(nom) {
  if(!partie||partie.etat!=="combat")return;
  const reponse=await requete("objet",{objet:nom});
  if(!reponse)return;
  partie=reponse.partie;
  effet("objet");
  actualiser();
}

async function fuir() {
  if(!partie||partie.etat!=="combat")return;
  const reponse=await requete("fuir");
  if(!reponse)return;
  partie=reponse.partie;
  effet("pas");
  actualiser();
}

async function seReposer() {
  if(!partie||partie.etat!=="exploration")return;
  const reponse=await requete("repos");
  if(!reponse)return;
  partie=reponse.partie;
  effet("objet");
  actualiser();
}

function actualiser() {
  if(!partie)return;
  if(partie.etat==="victoire"){
    afficherFin("Victoire !","Tu as vaincu le dragon gardien et retrouvé la sortie de la forêt ! Niveau atteint : "+partie.joueur.niveau+".","✦");
    return;
  }
  if(partie.etat==="defaite"){
    afficherFin("Game over","Tu n'as plus de vie. La forêt t'a vaincu.","×");
    return;
  }
  const j=partie.joueur,m=partie.monstre;
  const combat=partie.etat==="combat";
  jouerMusique(combat?"combat":"exploration");
  $("hero-name").textContent=j.nom;
  $("hero-level").textContent="Niv. "+j.niveau;
  $("attack-stat").textContent=partie.attaque_totale;
  $("defense-stat").textContent=partie.defense_totale;
  afficherBarre("hp",j.hp,j.hp_max);
  afficherBarre("xp",j.xp,partie.xp_necessaire);
  $("area-name").textContent=CARTE[j.position.join(",")][0];
  $("save-button").disabled=combat;
  $("export-button").disabled=combat;
  $("explore-panel").hidden=combat;
  $("combat-panel").hidden=!combat;
  $("explore-caption").hidden=combat;
  $("enemy-card").hidden=!combat;
  $("monster-stage").hidden=!combat;
  $("scene").classList.toggle("combat",combat);
  $("status-text").textContent=combat?"Combat":"Exploration";
  $("objective-title").textContent=combat?"Vaincre "+m.nom:"Vaincre le dragon gardien";
  $("objective-detail").textContent=combat?"Choisis une arme ou utilise un objet.":"Gagne de l'expérience et trouve des armes.";
  const rec=partie.journal.at(-1);
  $("scene-toast").textContent=rec?rec.message:"";
  afficherCarte();
  afficherInventaire();
  if(combat)afficherCombat();
  else afficherExploration();
  afficherJournal();
}

function afficherBarre(prefix,valeur,max) {
  $(prefix+"-text").textContent=valeur+" / "+max;
  $(prefix+"-fill").style.width=Math.min(100,Math.max(0,valeur/max*100))+"%";
  const meter=prefix==="enemy-hp"?$("enemy-meter"):$(prefix+"-meter");
  meter.setAttribute("aria-valuemax",max);
  meter.setAttribute("aria-valuenow",valeur);
}

function symboleTerrain(nom,position) {
  if(memePosition(position,DEPART))return "⛺";
  if(memePosition(position,BOSS))return "🐉";
  nom=nom.toLowerCase();
  if(["ruisseau","marais","cascade","étang","pont"].some(m=>nom.includes(m)))return "💧";
  if(["grotte","rocher","mine","ruine","caverne","arche","tour"].some(m=>nom.includes(m)))return "🪨";
  if(["jardin","fougère","chemin","sentier"].some(m=>nom.includes(m)))return "🌿";
  return "🌳";
}

function afficherCarte() {
  const map=$("map-grid"),j=partie.joueur;
  const combat=partie.etat==="combat";
  map.replaceChildren();
  $("map-hint").textContent=CARTE[j.position.join(",")][0]+(combat?" — combat en cours":" — clique sur une case voisine.");
  for(let y=0;y<5;y++)for(let x=0;x<5;x++){
    const pos=[x,y],[nom,niveau]=CARTE[pos.join(",")];
    const actuel=memePosition(pos,j.position);
    const dx=x-j.position[0],dy=y-j.position[1];
    const direction=Object.keys(DIRECTIONS).find(k=>DIRECTIONS[k][0]===dx&&DIRECTIONS[k][1]===dy);
    const adjacent=partie.deplacements.includes(direction);
    const button=document.createElement("button");
    button.type="button";
    button.className="tile level-"+niveau+(actuel?" current":"")+(!combat&&adjacent?" adjacent":"")+(combat&&actuel?" combat-current":"");
    button.title=nom+(niveau===0?" — repos":niveau===5?" — boss":" — niveau "+niveau);
    button.setAttribute("aria-label",button.title+(actuel?" — position du joueur":adjacent&&!combat?" — déplacer":""));
    button.disabled=combat||!adjacent;
    if(actuel)button.setAttribute("aria-current","location");
    const level=document.createElement("span"),icone=document.createElement("span");
    level.className="tile-level";
    level.textContent=niveau===0?"R":niveau===5?"B":niveau;
    icone.className="tile-icon";
    icone.textContent=symboleTerrain(nom,pos);
    icone.setAttribute("aria-hidden","true");
    button.append(level,icone);
    if(actuel){
      const pin=document.createElement("span");
      pin.className="player-pin";pin.textContent="J";pin.setAttribute("aria-hidden","true");button.append(pin);
    }
    const hint=()=>{$("map-hint").textContent=button.title;};
    button.addEventListener("mouseenter",hint);
    button.addEventListener("focus",hint);
    button.addEventListener("mouseleave",()=>{$("map-hint").textContent=CARTE[j.position.join(",")][0];});
    button.addEventListener("click",()=>{
      if(direction)deplacement(direction);
    });
    map.append(button);
  }
}

function afficherInventaire() {
  const j=partie.joueur;
  $("inventory-list").replaceChildren();
  for(const nom of Object.keys(OBJETS)){
    const slot=document.createElement("div");
    slot.className="inventory-slot";
    slot.title=NOMS_OBJETS[nom];
    const icone=document.createElement("span"),nomEl=document.createElement("span"),nb=document.createElement("strong");
    icone.className="item-icon";icone.textContent=ITEM_ICON[nom];
    nomEl.textContent=ITEM_SHORT[nom];nb.textContent="×"+j.inventaire.filter(o=>o===nom).length;
    slot.append(icone,nomEl,nb);$("inventory-list").append(slot);
  }
  $("weapons-list").replaceChildren();
  for(const arme of j.armes){
    const chip=document.createElement("span");
    chip.className="weapon-chip";
    chip.textContent=arme+" (+"+ARMES[arme]+")";
    $("weapons-list").append(chip);
  }
}

function afficherExploration() {
  const j=partie.joueur;
  const niv=CARTE[j.position.join(",")][1];
  $("scene-description").textContent=niv===0?"Lieu sûr — tu peux restaurer ta vie.":"Zone de danger "+niv+" sur 4.";
  document.querySelectorAll("[data-dir]").forEach(b=>{
    b.disabled=!partie.deplacements.includes(b.dataset.dir);
  });
  $("rest-button").disabled=!partie.repos_disponible;
}

function afficherCombat() {
  const j=partie.joueur,m=partie.monstre;
  $("enemy-name").textContent=m.nom;
  $("enemy-level").textContent="Niv. "+m.niveau;
  $("enemy-image").src=IMAGES[MONSTER_IMAGE[m.niveau]];
  $("enemy-image").alt=m.nom;
  afficherBarre("enemy-hp",m.hp,m.hp_max);
  $("enemy-stats").textContent="Attaque "+m.attaque+"  ·  Défense "+m.defense;
  const select=$("weapon-select");
  select.replaceChildren();
  if(!j.armes.includes(armeChoisie))armeChoisie=j.armes.at(-1);
  for(const arme of j.armes){
    const option=document.createElement("option");option.value=arme;option.textContent=arme+" (+"+ARMES[arme]+")";select.append(option);
  }
  select.value=armeChoisie;
  $("combat-items").replaceChildren();
  for(const nom of Object.keys(OBJETS)){
    const nombre=j.inventaire.filter(o=>o===nom).length;
    const b=document.createElement("button");
    b.type="button";b.className="button cream combat-item";b.disabled=nombre===0;
    const texte=document.createElement("span"),ico=document.createElement("span"),nb=document.createElement("strong");
    ico.className="item-icon";ico.textContent=ITEM_ICON[nom];
    texte.append(ico,NOMS_OBJETS[nom]);nb.textContent="×"+nombre;
    b.append(texte,nb);b.addEventListener("click",()=>utiliser(nom));
    $("combat-items").append(b);
  }
}

function afficherJournal() {
  const journal=$("journal");
  journal.replaceChildren();
  for(const entree of partie.journal){
    const p=document.createElement("p");p.className="journal-entry "+entree.categorie;p.textContent=entree.message;journal.append(p);
  }
  journal.scrollTop=journal.scrollHeight;
}

function afficherFin(titre,message,icone) {
  $("end-title").textContent=titre;
  $("end-message").textContent=message;
  $("end-icon").textContent=icone;
  arreterMusique();
  partie=null;
  afficherEcran("end");
  window.scrollTo(0,0);
}

async function menuPrincipal() {
  const reponse=await requete("quitter");
  if(!reponse)return;
  partie=null;
  $("menu-feedback").textContent="";
  afficherEcran("menu");
  jouerMusique("exploration");
  window.scrollTo(0,0);
}

function dialogue(titre,message,confirmer,action=null) {
  $("dialog-title").textContent=titre;
  $("dialog-message").textContent=message;
  $("dialog-confirm").textContent=confirmer;
  $("dialog-cancel").hidden=!action;
  actionDialogue=action;
  $("dialog").showModal();
}

function demanderRetour() {
  if(!partie||enCours)return;
  dialogue("Retour au menu","Les progrès non sauvegardés seront perdus. Revenir au menu principal ?","Revenir au menu",menuPrincipal);
}

function initialiserInterface() {
  document.querySelectorAll("[data-image]").forEach(image=>image.src=IMAGES[image.dataset.image]);
  lirePreferences();
  actualiserSon();
  document.addEventListener("pointerdown",debloquerAudio,{once:true});
  document.addEventListener("keydown",debloquerAudio,{once:true});
  $("sound-toggle").addEventListener("click",()=>{
    sonActive=!sonActive;garderPreferences();
    if(sonActive){debloquerAudio();jouerMusique(partie&&partie.etat==="combat"?"combat":"exploration");}
    actualiserSon();
  });
  $("volume-toggle").addEventListener("click",()=>{
    $("volume-panel").hidden=!$("volume-panel").hidden;
    $("volume-toggle").setAttribute("aria-expanded",String(!$("volume-panel").hidden));
  });
  $("music-volume").addEventListener("input",()=>{volumeMusique=Number($("music-volume").value)/100;garderPreferences();actualiserSon();});
  $("effects-volume").addEventListener("input",()=>{volumeEffets=Number($("effects-volume").value)/100;garderPreferences();actualiserSon();});
  $("new-game-form").addEventListener("submit",event=>{event.preventDefault();nouvellePartie($("player-name").value);});
  $("load-button").addEventListener("click",chargerPartie);
  $("import-button").addEventListener("click",()=>$("save-file").click());
  $("save-file").addEventListener("change",importerSauvegarde);
  $("save-button").addEventListener("click",sauvegarder);
  $("export-button").addEventListener("click",exporterSauvegarde);
  $("back-button").addEventListener("click",demanderRetour);
  $("rest-button").addEventListener("click",seReposer);
  $("weapon-select").addEventListener("change",()=>{armeChoisie=$("weapon-select").value;});
  $("attack-button").addEventListener("click",attaquer);
  $("flee-button").addEventListener("click",fuir);
  $("end-back-button").addEventListener("click",menuPrincipal);
  $("about-button").addEventListener("click",()=>dialogue("À propos","Les Brumes de la Forêt : RPG Fantasy illustrée : moteur Python avec Flask, interface HTML, CSS et JavaScript.\n\nDéplace-toi sur les cases voisines au clic ou avec les flèches. Gagne de l'XP et des objets ; chaque attaque ou objet utilisé consomme un tour.\n\nLa musique d'exploration S1 et les sons de combat sont intégrés. Les modes console et graphique utilisent le même moteur Python et la même sauvegarde JSON.","Fermer"));
  $("quit-button").addEventListener("click",()=>dialogue("Quitter le jeu","Terminer cette session ? Tu pourras revenir au menu ou fermer cet onglet.","Quitter",async()=>{if(await requete("quitter"))afficherFin("À bientôt !","Tu peux fermer cet onglet ou revenir au menu.","✦");}));
  $("dialog-cancel").addEventListener("click",()=>{$("dialog").close();actionDialogue=null;});
  $("dialog-confirm").addEventListener("click",()=>{const action=actionDialogue;$("dialog").close();actionDialogue=null;if(action)action();});
  $("dialog").addEventListener("cancel",()=>{actionDialogue=null;});
  document.querySelectorAll("[data-dir]").forEach(button=>button.addEventListener("click",()=>deplacement(button.dataset.dir)));
  document.addEventListener("keydown",event=>{
    if(!partie||$("dialog").open||["INPUT","SELECT","TEXTAREA"].includes(event.target.tagName))return;
    if(event.key==="Escape"){demanderRetour();return;}
    const direction={ArrowUp:"n",ArrowDown:"s",ArrowLeft:"o",ArrowRight:"e",z:"n",s:"s",q:"o",d:"e",w:"n",a:"o"}[event.key];
    if(direction&&partie.etat==="exploration"){event.preventDefault();deplacement(direction);}
  });
}

initialiserInterface();
