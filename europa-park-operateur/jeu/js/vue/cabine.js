// La cabine : relie le pupitre à l'automate, affiche la supervision et tient les statistiques.
import { QUARTIERS } from '../donnees/parc.js';
import { stats, reglages, enregistrer } from '../sauvegarde.js';
import * as son from '../son.js';
import { Synoptique, Profil } from './synoptique.js';
import { Camera } from './camera.js';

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
};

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
    $('#vitesse').addEventListener('click', () => { this.vitesse = { 1: 2, 2: 4, 4: 1 }[this.vitesse]; $('#vitesse').textContent = `×${this.vitesse}`; son.jouer.touche(); });
    $('#muet').addEventListener('click', () => { son.reveiller(); son.couper(!reglages.muet); enregistrer(); this.afficherMuet(); });
  }

  afficherMuet() {
    $('#muet').setAttribute('aria-pressed', reglages.muet);
    $('#muet').textContent = reglages.muet ? 'Muet' : 'Son';
  }

  // --- Prise et fin de poste --------------------------------------------------------------------

  ouvrir({ attraction, trace, automate }) {
    this.att = attraction;
    this.a = automate;
    this.engin = attraction.vehicule; // « train » ou « bateau », pour les messages
    this.stats = stats(attraction.id);
    this.poste = { visiteurs: 0, departs: 0, debut: automate.temps };
    this.annonce = null;
    this.vitesse = 1;
    $('#vitesse').textContent = '×1';
    automate.incidents = reglages.incidents;
    automate.signaler = (type, d) => this.evenement(type, d || {});
    automate.quai.prendrePoste();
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
  }

  /** Quitte le poste et renvoie le bilan à afficher sur le plan, ou null si rien n'a été fait. */
  fermer() {
    if (!this.a) return null;
    this.a.signaler = () => {};
    this.a.incidents = false;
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
        enregistrer();
        break;
      case 'urgence':
        s.urgences++; s.serie = 0;
        enregistrer();
        break;
      case 'securite':
        // Une panne de capteur n'est pas la faute de l'opérateur : sa série continue.
        if (d.cause === 'depart-force') { s.securites++; s.serie = 0; this.vibrer([60, 40, 60, 40, 60]); }
        this.causeArret = d;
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

  /** L'étape en cours : [texte, classe, commande à faire clignoter]. */
  etape() {
    const { a } = this;
    const q = a.quai;
    const b = this.engin === 'bateau';
    const immobile = a.trains.every((t) => t.v < 0.05);
    if (a.arret === 'urgence') {
      if (!immobile) return [`Arrêt d’urgence. Les ${this.engin}${b ? 'x' : 's'} s’arrêtent dans leurs blocs.`, 'alarme', null];
      if (a.urgenceEnfoncee) return ['Tout est immobile. Toucher le coup-de-poing pour le relever.', 'alarme', null];
      return ['Coup-de-poing relevé. Appuyer sur Reset.', 'attention', 'reset'];
    }
    if (a.arret === 'securite') {
      const n = this.causeArret ? this.causeArret.bloc + 1 : '';
      const cause = this.causeArret?.cause === 'capteur' ? `Capteur du bloc ${n} en défaut` : `Départ forcé, bloc ${n} occupé`;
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
      if (!q.cmdBarrieres) return ['Quai prêt. Ouvrir les barrières.', '', 'ouvrirBarrieres'];
      return [`Embarquement : ${q.montes} sur ${q.places}.`, '', null];
    }
    if (q.cmdBarrieres) return ['Complet. Fermer les barrières.', '', 'fermerBarrieres'];
    if (q.barrieres > 0) return ['Fermeture des barrières.', '', null];
    if (this.att.harnais && !q.cmdHarnais) return [`${q.montes} à bord. Verrouiller les harnais.`, '', 'verrouiller'];
    if (!q.harnaisSurs) return ['Contrôle des harnais.', '', null];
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
    this.camera.dessiner(dt * this.vitesse);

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
