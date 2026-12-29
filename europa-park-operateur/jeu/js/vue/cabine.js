// La cabine : relie le pupitre à l'automate, affiche la supervision et tient les statistiques.
import { QUARTIERS } from '../donnees/parc.js';
import { stats, reglages, enregistrer } from '../sauvegarde.js';
import * as son from '../son.js';
import { FICHES } from '../moteur/imprevus.js';
import { Synoptique, Profil } from './synoptique.js';
import { Camera } from './camera.js';
import { ouvrirStudio, prises, respirer } from './studio.js';

const $ = (s) => document.querySelector(s);
const entier = (n) => Math.round(n).toLocaleString('fr-FR');

/** Réponses du pupitre quand une commande est refusée. */
const REFUS = {
  'pas-de-train': 'Commande refusée : aucun train à quai.',
  'harnais-verrouilles': 'Commande refusée : déverrouiller d’abord les harnais.',
  'barrieres-ouvertes': 'Commande refusée : barrières ouvertes.',
  'harnais-ouverts': 'Départ refusé : harnais non verrouillés.',
  siege: 'Départ refusé : un siège n’est pas confirmé.',
  descente: 'Commande refusée : des passagers descendent encore.',
  charge: 'Départ refusé : le lancement se recharge.',
  arret: 'Commande refusée : attraction à l’arrêt.',
  urgence: 'Reset refusé : le coup-de-poing est encore enfoncé.',
  mouvement: 'Reset refusé : un train roule encore.',
  delai: 'Reset refusé : arrêt de sécurité en cours.',
  rien: 'Aucun défaut à réarmer.',
  intrusion: 'Commande refusée : un visiteur est dans la zone interdite.',
  malaise: 'Départ refusé : malaise à quai.',
  salissure: 'Commande refusée : un siège est à nettoyer.',
  appel: 'Reset refusé : appeler d’abord l’équipe par radio.',
  equipe: 'Reset refusé : l’équipe est encore sur place.',
  'mauvaise-equipe': 'Radio : « Ce n’est pas pour nous. »',
  'arret-dabord': 'Radio : « Coupez d’abord, on n’entre pas tant que ça roule. »',
  'deja-en-route': 'Radio : « On s’en occupe. »',
};

const PANNES = { lift: 'du lift', lancement: 'du lancement', traction: 'de la traction' };
const CAMERAS = ['quai', 'circuit', 'train', 'passager'];

export class Cabine {
  constructor() {
    this.a = null;
    this.vitesse = 1;
    this.derniers = {};
    document.querySelectorAll('[data-geste]').forEach((b) => {
      b.addEventListener('pointerdown', () => this.geste(b.dataset.geste, b));
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.geste(b.dataset.geste, b); } });
    });
    $('#urgence').addEventListener('pointerdown', () => this.urgence());
    $('#urgence').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.urgence(); } });
    document.querySelectorAll('[data-equipe]').forEach((b) => b.addEventListener('pointerdown', () => this.appeler(b.dataset.equipe)));
    $('#cam-suivante').addEventListener('click', () => { if (this.studio) { this.prise = CAMERAS[(CAMERAS.indexOf(this.prise) + 1) % CAMERAS.length]; this.direct = true; son.jouer.touche(); } });
    $('#cam-taille').addEventListener('click', () => { this.agrandir(!this.grand); son.jouer.touche(); });
    $('#vitesse').addEventListener('click', () => { this.vitesse = { 1: 2, 2: 4, 4: 1 }[this.vitesse]; $('#vitesse').textContent = `×${this.vitesse}`; son.jouer.touche(); });
    $('#muet').addEventListener('click', () => { son.reveiller(); son.couper(!reglages.muet); enregistrer(); this.afficherMuet(); });
  }

  afficherMuet() {
    $('#muet').setAttribute('aria-pressed', reglages.muet);
    $('#muet').textContent = reglages.muet ? 'Muet' : 'Son';
  }

  // --- Prise et fin de poste --------------------------------------------------------------------

  ouvrir({ attraction, trace, automate }, terrain) {
    this.att = attraction;
    this.a = automate;
    this.engin = attraction.vehicule; // « train » ou « bateau », pour les messages
    this.stats = stats(attraction.id);
    this.poste = { visiteurs: 0, departs: 0, imprevus: 0, debut: automate.temps };
    this.annonce = null;
    this.vitesse = 1;
    $('#vitesse').textContent = '×1';
    automate.incidents = reglages.incidents;
    automate.signaler = (type, d) => this.evenement(type, d || {});
    automate.quai.prendrePoste();
    if (reglages.incidents) automate.imprevus.commencer();
    $('#nom-poste').textContent = attraction.nom;
    $('#quartier-poste').textContent = QUARTIERS[attraction.quartier].nom;
    document.querySelector('[data-geste=depart]').textContent = `Départ ${this.engin}`;
    for (const g of ['deverrouiller', 'verrouiller']) document.querySelector(`[data-geste=${g}]`).disabled = !attraction.harnais;
    this.preparerSpecial();
    this.preparerVoyants();
    this.afficherMuet();
    // Un nouveau canvas à chaque poste : les gestes de l'ancien circuit disparaissent avec lui.
    const vieux = $('#synoptique');
    const neuf = vieux.cloneNode();
    vieux.replaceWith(neuf);
    this.synoptique = new Synoptique(neuf, attraction, trace);
    this.profil = new Profil($('#profil'), attraction, trace);
    this.camera = new Camera($('#camera'), automate);
    this.prochainTexte = 0;
    this.ouvrirCameras({ attraction, trace, automate }, terrain);
  }

  // --- Caméras ------------------------------------------------------------------------------------

  /** La caméra dessinée sert tout de suite ; les vues 3D prennent le relais dès qu'elles sont prêtes. */
  async ouvrirCameras(entree, terrain) {
    this.studio = null;
    this.prise = 'quai';
    this.suivi = null;
    this.agrandir(false);
    $('#surveillance').classList.remove('en3d');
    $('#cam-taille').hidden = true;
    $('#cam-nom').textContent = 'CAM 1 · QUAI';
    await respirer();
    if (this.a !== entree.automate) return;
    const [studio, vues] = await Promise.all([ouvrirStudio(entree, terrain), prises().catch(() => null)]);
    if (!studio || !vues || this.a !== entree.automate) return;
    this.studio = studio;
    this.vues = vues;
    studio.monde.visiteur = null;
    studio.monde.mains.visible = false;
    studio.installer($('#surveillance'));
    $('#surveillance').classList.add('en3d');
    $('#cam-taille').hidden = false;
    this.pause = 0; this.cumul = 0; this.direct = true;
  }

  /** Grande image à la place du schéma, ou petite image dans la console. */
  agrandir(oui) {
    this.grand = oui;
    $('#cabine').classList.toggle('grande-camera', oui);
    const s = $('#surveillance');
    if (oui) document.querySelector('.ecran').prepend(s); else $('#voyants').before(s);
    $('#cam-taille').textContent = oui ? 'Réduire' : 'Agrandir';
    this.studio?.recalibrer();
  }

  filmer(dt) {
    // Petite image : trente par seconde suffisent, le téléphone chauffe moins.
    this.cumul += dt; this.pause++;
    if (!this.grand && this.pause % 2) return;
    const { a, vues, studio } = this;
    const { monde, camera } = studio;
    const duree = this.cumul; this.cumul = 0;
    const lieu = a.imprevus.actif && monde.equipe.lieu && this.surIncident;
    const t = this.suivi ?? a.trains.find((x) => x !== a.quai.train) ?? a.trains[0];
    monde.visiteur = null;
    let nom;
    if (lieu) { vues.imprevu(monde, camera); nom = 'CAM 5 · INCIDENT'; } else if (this.prise === 'quai') { vues.quai(monde, camera); nom = 'CAM 1 · QUAI'; } else if (this.prise === 'circuit') { vues.circuit(monde, camera); nom = 'CAM 2 · CIRCUIT'; } else if (this.prise === 'train') { vues.train(monde, camera, t, duree * this.vitesse, this.direct); nom = `CAM 3 · ${this.engin.toUpperCase()} ${t.no}`; } else {
      monde.visiteur = { train: t, siege: 0 };
      vues.passager(monde, camera, t, 0);
      nom = `CAM 4 · À BORD DU ${t.no}`;
    }
    this.direct = false;
    ecrire($('#cam-nom'), nom);
    studio.dessiner(duree / (this.grand ? 1 : 2), duree * this.vitesse);
  }

  /** Quitte le poste et renvoie le bilan à afficher sur le plan, ou null si rien n'a été fait. */
  fermer() {
    if (!this.a) return null;
    this.a.signaler = () => {};
    this.a.incidents = false;
    this.a.imprevus.annuler();
    this.studio = null;
    this.agrandir(false);
    this.a.consigne = 1;
    this.a.rotation = true;
    son.ambiance({});
    const duree = this.a.temps - this.poste.debut;
    this.stats.secondes += Math.round(duree);
    enregistrer();
    const bilan = this.poste.departs ? { id: this.att.id, ...this.poste, duree } : null;
    this.a = null;
    return bilan;
  }

  /** Commande propre à certaines attractions. */
  preparerSpecial() {
    const el = $('#special');
    el.hidden = true;
    el.innerHTML = '';
    if (this.att.propulsion.startsWith('Moteurs')) {
      el.hidden = false;
      el.innerHTML = '<span class="gravure">Vitesse</span><input type="range" min="50" max="110" step="5" value="100" aria-label="Consigne de vitesse"><output>100 %</output>';
      const curseur = el.querySelector('input');
      curseur.addEventListener('input', () => { this.a.consigne = curseur.value / 100; el.querySelector('output').textContent = `${curseur.value} %`; });
    } else if (this.att.rondes) {
      el.hidden = false;
      el.innerHTML = '<span class="gravure">Rotation des nacelles</span><span></span><button class="bp blanc allume">En marche</button>';
      const b = el.querySelector('button');
      b.addEventListener('pointerdown', () => {
        this.a.rotation = !this.a.rotation;
        b.classList.toggle('allume', this.a.rotation);
        b.textContent = this.a.rotation ? 'En marche' : 'Arrêtée';
        son.jouer.touche();
      });
    }
    $('#cabine').classList.toggle('avec-special', !el.hidden);
  }

  preparerVoyants() {
    const liste = [`${this.engin === 'bateau' ? 'Bateau' : 'Train'} à quai`, 'Barrières', this.att.harnais ? 'Harnais' : 'Sans harnais', `Bloc ${this.a.quai.blocSuivant + 1}`];
    this.zonesLift = this.a.trace.zones.filter((z) => z.t === 'lift');
    const lsm = this.a.niveauCharge() !== null;
    liste.push(this.zonesLift.length ? 'Lift' : lsm ? 'Lancement' : 'Traction');
    liste.push('Capteurs');
    $('#voyants').innerHTML = liste.map((t) => `<li><i></i><span>${t}</span></li>`).join('');
    this.voyants = [...document.querySelectorAll('#voyants li')].map((li) => [li.firstChild, li.lastChild]);
  }

  // --- Gestes de l'opérateur --------------------------------------------------------------------

  vibrer(motif) { if (reglages.vibrations) navigator.vibrate?.(motif); }

  geste(nom) {
    if (!this.a) return;
    son.reveiller();
    this.vibrer(12);
    const cause = nom === 'reset' ? this.a.reset() : this.a.quai[nom]();
    if (cause === null) { if (nom !== 'depart') son.jouer.touche(); return; }
    if (cause === 'deja') { son.jouer.touche(); return; }
    if (cause === 'bloc-occupe') return; // l'arrêt de sécurité s'annonce lui-même
    son.jouer.refus();
    this.vibrer([30, 40, 30]);
    this.annoncer(REFUS[cause] || 'Commande refusée.', 'attention', 2600);
  }

  appeler(equipe) {
    if (!this.a) return;
    son.reveiller();
    this.vibrer(12);
    const cause = this.a.imprevus.appeler(equipe);
    son.jouer.radio();
    if (cause) this.annoncer(REFUS[cause] ?? '', 'attention', 2600);
  }

  urgence() {
    if (!this.a) return;
    son.reveiller();
    if (this.a.urgenceEnfoncee) { this.a.leverUrgence(); this.vibrer(20); } else { this.vibrer([90, 40, 90]); this.a.arretUrgence(); }
  }

  annoncer(texte, classe, duree) { this.annonce = { texte, classe, fin: performance.now() + duree }; this.prochainTexte = 0; }

  // --- Événements de l'automate -----------------------------------------------------------------

  /** Évite d'empiler le même son quand plusieurs trains passent en même temps. */
  sonner(nom, delai = 900, ...args) {
    const t = performance.now();
    if (t - (this.derniers[nom] || -1e9) < delai) return;
    this.derniers[nom] = t;
    son.jouer[nom](...args);
  }

  evenement(type, d) {
    const s = this.stats;
    switch (type) {
      case 'depart':
        s.visiteurs += d.passagers; s.departs++; s.serie++;
        s.meilleureSerie = Math.max(s.meilleureSerie, s.serie);
        this.poste.visiteurs += d.passagers; this.poste.departs++;
        son.jouer.depart();
        this.suivi = d.train;
        enregistrer();
        break;
      case 'urgence':
        s.urgences++;
        if (this.a.imprevus.actif?.type !== 'intrusion') s.serie = 0; // couper pour une intrusion, c'est le bon geste
        enregistrer();
        break;
      case 'securite':
        // Une panne de capteur n'est pas la faute de l'opérateur : sa série continue.
        if (d.cause === 'depart-force') { s.securites++; s.serie = 0; this.vibrer([60, 40, 60, 40, 60]); }
        this.causeArret = d;
        enregistrer();
        break;
      case 'imprevu':
        son.jouer.radio(); this.vibrer([40, 60, 40]);
        if (d.type === 'orage') setTimeout(() => son.jouer.tonnerre(), 1200);
        this.surIncident = true;
        break;
      case 'imprevu-phase': if (d.phase === 'travail') son.jouer.radio(); break;
      case 'imprevu-faute': s.serie = 0; son.jouer.refus(); enregistrer(); break;
      case 'imprevu-fin':
        son.jouer.confirme();
        if (!d.faute) { s.imprevus++; this.poste.imprevus++; }
        this.direct = true;
        enregistrer();
        break;
      case 'reset': son.jouer.essai(); break;
      case 'pret': son.jouer.confirme(); break;
      case 'harnais': son.jouer.harnais(d.verrouilles); break;
      case 'harnais-surs': son.jouer.confirme(); break;
      case 'siege': son.jouer.refus(); this.vibrer([30, 40, 30]); break;
      case 'barrieres': son.jouer.barrieres(); break;
      case 'a-quai': case 'plein': son.jouer.touche(); break;
      case 'lancement': this.sonner('lancement', 1500); break;
      case 'plateau': this.sonner('plateau'); break;
      case 'zone': {
        const { zone, train } = d;
        if (zone.t === 'frein' && train.v > 6) this.sonner('frein');
        if (zone.t === 'eau' && train.v > 6) this.sonner('plongeon', 1500);
        if (zone.t === 'libre' && train.v < 6 && this.zonesLift.length) this.sonner('descente', 1500);
        break;
      }
      default:
    }
  }

  // --- Affichage --------------------------------------------------------------------------------

  /** Ce que demande l'imprévu en cours, ou null si l'embarquement peut continuer. */
  etapeImprevu() {
    const { a } = this;
    const i = a.imprevus.actif;
    if (!i) return null;
    const n = i.bloc + 1;
    const signale = i.phase === 'signale'; const route = i.phase === 'route';
    switch (i.type) {
      case 'intrusion':
        if (signale) return a.arret ? ['Appeler la Sécurité.', 'alarme', 'securite'] : ['Un visiteur a passé les portillons. Arrêt d’urgence !', 'alarme', 'urgence'];
        return [route ? 'La Sécurité arrive.' : 'La Sécurité raccompagne le visiteur.', 'attention', null];
      case 'malaise':
        if (signale) return [`Malaise à quai. Retenir le ${this.engin}, appeler les Secours.`, 'alarme', 'secours'];
        if (route && this.att.harnais && a.quai.cmdHarnais) return ['Les Secours arrivent. Déverrouiller les harnais.', 'attention', 'deverrouiller'];
        return [route ? 'Les Secours arrivent.' : 'Les Secours s’occupent du visiteur.', 'attention', null];
      case 'salissure':
        if (signale) return [`Un siège du ${this.engin} est sale. Appeler le Nettoyage.`, 'attention', 'nettoyage'];
        return [route ? 'Le Nettoyage arrive.' : 'Nettoyage en cours.', 'attention', null];
      case 'panne':
        if (signale) return [`Panne ${PANNES[i.genre]}, bloc ${n}. Appeler la Technique.`, 'alarme', 'technique'];
        return [route ? 'La Technique arrive sur place.' : `Réparation ${PANNES[i.genre]} en cours.`, 'attention', null];
      case 'objet':
        return signale ? [`Sac tombé sur la voie, bloc ${n}. Appeler la Technique.`, 'attention', 'technique'] : null;
      default:
        return signale ? ['Orage annoncé, aucun départ. Prévenir la file par une Annonce.', 'attention', 'annonce'] : null;
    }
  }

  /** L'étape en cours : [texte, classe, commande à faire clignoter]. */
  etape() {
    const { a } = this;
    const q = a.quai;
    const b = this.engin === 'bateau';
    const immobile = a.trains.every((t) => t.v < 0.05);
    const imprevu = this.etapeImprevu();
    if (imprevu) return imprevu;
    if (a.arret === 'urgence') {
      if (!immobile) return [`Arrêt d’urgence. Les ${this.engin}${b ? 'x' : 's'} s’arrêtent dans leurs blocs.`, 'alarme', null];
      if (a.urgenceEnfoncee) return ['Tout est immobile. Toucher le coup-de-poing pour le relever.', 'alarme', null];
      return ['Coup-de-poing relevé. Appuyer sur Reset.', 'attention', 'reset'];
    }
    if (a.arret === 'securite') {
      const n = this.causeArret ? this.causeArret.bloc + 1 : '';
      const cause = { capteur: `Capteur du bloc ${n} en défaut`, panne: 'Panne réparée', intrusion: 'Voie dégagée', orage: 'Départ donné pendant l’orage' }[this.causeArret?.cause] ?? `Départ forcé, bloc ${n} occupé`;
      const reste = Math.ceil(a.finArret - a.temps);
      if (a.urgenceEnfoncee) return ['Toucher le coup-de-poing pour le relever.', 'alarme', null];
      if (reste > 0) return [`${cause}. Arrêt de sécurité, ${reste} s.`, 'alarme', null];
      return immobile ? [`${cause}. Appuyer sur Reset.`, 'attention', 'reset'] : [`${cause}. Attendre l’arrêt complet.`, 'alarme', null];
    }
    if (a.essai > 0) return ['Essai des blocs en cours.', '', null];
    if (!q.train) return [b ? 'Bateau en approche.' : 'Train en approche.', '', null];
    if (q.siegeDefaut) return [`Siège ${q.siegeDefaut} non confirmé. Déverrouiller, puis verrouiller de nouveau.`, 'attention', 'deverrouiller'];
    if (q.descente > 0) {
      if (q.cmdHarnais) return [b ? 'Bateau à quai. Déverrouiller les harnais.' : 'Train à quai. Déverrouiller les harnais.', '', 'deverrouiller'];
      return [`Descente des passagers : ${q.descente} à bord.`, '', null];
    }
    if (q.montes < q.places && (q.montes === 0 || q.cmdBarrieres)) {
      if (q.cmdHarnais) return ['Déverrouiller les harnais.', '', 'deverrouiller'];
      if (this.att.harnais && q.harnais > 0) return ['Ouverture des harnais.', '', null];
      if (!q.cmdBarrieres) return ['Quai prêt. Ouvrir les barrières.', '', 'ouvrirBarrieres'];
      return [`Embarquement : ${q.montes} sur ${q.places}.`, '', null];
    }
    if (q.cmdBarrieres) return ['Complet. Fermer les barrières.', '', 'fermerBarrieres'];
    if (q.barrieres > 0) return ['Fermeture des barrières.', '', null];
    if (this.att.harnais && !q.cmdHarnais) return [`${q.montes} à bord. Verrouiller les harnais.`, '', 'verrouiller'];
    if (!q.harnaisSurs) return ['Contrôle des harnais.', '', null];
    const actif = a.imprevus.actif;
    if (actif?.type === 'orage') return [`Prêt. Orage : attendre encore ${Math.max(1, Math.ceil((1 - a.imprevus.avancement) * FICHES.orage.duree))} s.`, 'attention', null];
    if (q.blocSuivant === a.imprevus.blocInterdit) return [`Prêt. Bloc ${q.blocSuivant + 1} fermé : la Technique est sur la voie.`, 'attention', null];
    if (!a.libre(q.blocSuivant)) return [`Prêt. Attendre : bloc ${q.blocSuivant + 1} occupé.`, 'attention', null];
    if (!q.voieLibre) return ['Prêt. Attendre la recharge du lancement.', 'attention', null];
    return ['Voie libre. Départ autorisé.', 'pret', 'depart'];
  }

  image(dt) {
    const { a } = this;
    if (!a) return;
    a.avancer(Math.min(dt, 0.1) * this.vitesse);
    this.synoptique.dessiner(a);
    this.profil.dessiner(a);
    if (this.studio) this.filmer(dt); else this.camera.dessiner(dt * this.vitesse);

    const enLift = a.marche && this.zonesLift.some((z) => a.trains.some((t) => t.zone?.s0 === z.s0 && t.v > 0.2));
    son.ambiance({ lift: enLift ? (this.zonesLift[0].v ?? 2.4) : 0, alarme: !!a.arret && (a.urgenceEnfoncee || a.temps < a.finArret) });

    // Les textes changent dix fois par seconde, pas à chaque image.
    const t = performance.now();
    if (t < this.prochainTexte) return;
    this.prochainTexte = t + 100;
    this.afficherTextes(t, enLift);
  }

  afficherTextes(t, enLift) {
    const { a } = this;
    const q = a.quai;
    const [texte, classe, suite] = this.etape();
    const annonce = this.annonce && t < this.annonce.fin && !a.arret ? this.annonce : null;
    ecrire($('#message'), annonce ? annonce.texte : texte);
    $('#message').className = annonce ? annonce.classe : classe;

    const etats = {
      ouvrirBarrieres: q.cmdBarrieres, fermerBarrieres: !q.cmdBarrieres,
      deverrouiller: this.att.harnais && q.aQuai && !q.cmdHarnais, verrouiller: this.att.harnais && q.aQuai && q.cmdHarnais && !q.siegeDefaut,
      depart: suite === 'depart', reset: false,
    };
    document.querySelectorAll('[data-geste]').forEach((b) => {
      const g = b.dataset.geste;
      b.classList.toggle('allume', !!etats[g]);
      b.classList.toggle('suggere', reglages.aide && suite === g && g !== 'depart');
    });
    $('#urgence').setAttribute('aria-pressed', a.urgenceEnfoncee);
    $('#urgence').classList.toggle('suggere', reglages.aide && suite === 'urgence');
    const actif = a.imprevus.actif;
    $('#radio').hidden = !actif;
    $('#mesures').hidden = !!actif;
    if (actif) document.querySelectorAll('[data-equipe]').forEach((b) => { b.classList.toggle('suggere', reglages.aide && suite === b.dataset.equipe); b.classList.toggle('appelee', actif.phase !== 'signale' && FICHES[actif.type].equipe === b.dataset.equipe); });
    ecrire($('#gravure-urgence'), a.urgenceEnfoncee ? 'Toucher pour relever' : 'Arrêt d’urgence');

    // Mesures
    const debit = q.debit();
    const cible = this.att.debitCible ?? this.att.capaciteHeure;
    if (q.debitFiable && debit > this.stats.record) this.stats.record = debit;
    ecrire($('#m-file'), entier(q.file));
    ecrire($('#m-attente'), `${Math.round(q.attente())} min`);
    ecrire($('#m-debit'), `${entier(debit)} / ${entier(cible)}`);
    ecrire($('#m-record'), entier(this.stats.record));
    ecrire($('#m-serie'), entier(this.stats.serie));
    $('#m-jauge').style.transform = `scaleX(${Math.min(1, debit / cible)})`;

    // Capteurs
    const suivant = a.etatBloc(q.blocSuivant);
    const charge = a.niveauCharge();
    const v = this.voyants;
    const regler = (i, couleur, libelle) => { v[i][0].className = couleur; ecrire(v[i][1], libelle); };
    regler(0, q.train ? 'v' : '', this.engin === 'bateau' ? 'Bateau à quai' : 'Train à quai');
    regler(1, q.barrieres === 0 ? 'v' : 'o', q.barrieres === 0 ? 'Barrières fermées' : 'Barrières ouvertes');
    if (this.att.harnais) regler(2, q.siegeDefaut ? 'r' : q.train && q.harnaisSurs ? 'v' : q.train ? 'o' : '', q.siegeDefaut ? `Siège ${q.siegeDefaut} à revoir` : !q.train ? 'Harnais' : q.harnaisSurs ? 'Harnais confirmés' : 'Harnais ouverts');
    regler(3, suivant === 'libre' ? (a.libre(q.blocSuivant) ? 'v' : 'o') : 'r', `Bloc ${q.blocSuivant + 1} ${suivant === 'libre' ? 'libre' : 'occupé'}`);
    if (charge !== null) regler(4, charge === 1 ? 'v' : 'o', charge === 1 ? 'LSM chargé' : `LSM ${Math.round(charge * 100)} %`);
    else if (this.zonesLift.length) regler(4, enLift ? 'v' : a.marche ? '' : 'r', enLift ? 'Lift en marche' : 'Lift à l’arrêt');
    else regler(4, a.marche ? 'v' : 'r', a.marche ? 'Traction en marche' : 'Traction coupée');
    regler(5, a.defaut >= 0 ? 'r' : a.essai > 0 ? 'o' : 'v', a.defaut >= 0 ? `Capteur ${a.defaut + 1} en défaut` : a.essai > 0 ? 'Essai des blocs' : 'Capteurs en service');
  }
}

/** N'écrit que si le texte change : évite des recalculs de mise en page. */
function ecrire(el, texte) { if (el.textContent !== texte) el.textContent = texte; }
