// L'automate de sécurité et la physique des trains.
//
// Règle unique, valable partout : un bloc n'appartient qu'à un seul train à la fois. Un train ne
// reçoit l'autorisation d'entrer dans le bloc suivant que s'il est libre ; sinon il est arrêté par
// l'équipement placé en fin de bloc (frein, lift, roues de transport, gare). Une collision est donc
// impossible, quoi que fasse l'opérateur.
import { altitude, zoneEn } from './trace.js';
import { Quai } from './quai.js';
import { Imprevus } from './imprevus.js';

export const PAS_TEMPS = 1 / 40; // pas fixe de la simulation, en secondes
const G = 9.81;
const MARGE = 0.6; // distance entre le nez du train arrêté et la fin du bloc

/** Réglages par défaut de chaque type de tronçon. v : m/s ; acc et dec : m/s². */
export const TYPES = {
  gare: { v: 1.6, acc: 0.9, dec: 1.2, pilote: true },
  debarquement: { v: 1.6, acc: 0.9, dec: 1.2, pilote: true },
  transport: { v: 2.4, acc: 1.0, dec: 1.6, pilote: true },
  lift: { v: 2.4, acc: 1.4, dec: 2.0, pilote: true },
  frein: { v: 3.0, acc: 1.5, dec: 6.0, pilote: true },
  eau: { v: 1.6, acc: 0.5, dec: 5.0, pilote: true },
  motorise: { v: 4.0, acc: 1.2, dec: 1.6, pilote: true },
  plateau: { v: 1.8, acc: 0.8, dec: 1.5, pilote: true },
  lsm: { pilote: false },
  libre: { pilote: false },
};

export class Automate {
  /**
   * @param attraction fiche issue de donnees/attractions.js
   * @param trace      circuit construit par construireTrace
   * @param signaler   fonction(type, détails) appelée à chaque événement (son, message, statistique)
   */
  constructor(attraction, trace, { signaler = () => {}, hasard = Math.random, incidents = false } = {}) {
    this.att = attraction;
    this.trace = trace;
    this.blocs = trace.blocs;
    this.n = trace.blocs.length;
    this.lt = attraction.longueurTrain;
    this.signaler = signaler;
    this.hasard = hasard;
    this.incidents = incidents;

    this.temps = 0;
    this.reste = 0;
    this.arret = null; // null, 'urgence' ou 'securite'
    this.finArret = 0; // instant où un arrêt de sécurité peut être réarmé
    this.urgenceEnfoncee = false;
    this.essai = 0; // durée restante de l'essai des blocs après un Reset
    this.defaut = -1; // numéro du bloc dont le capteur est en défaut
    this.consigne = 1; // consigne de vitesse (trains motorisés)
    this.rotation = true; // rotation des nacelles (Euro-Mir)
    this.charge = {}; // instant où chaque lancement LSM est de nouveau chargé
    this.compteurLift = 0;
    this.freinageMax = 0; // plus fort freinage demandé, et où (contrôle des données)
    this.freinageZone = '';
    this.ecartMin = Infinity; // plus petit écart observé entre deux trains (contrôle)

    this.iGare = this.blocs.findIndex((b) => b.fin.t === 'gare');
    if (attraction.trains >= this.n) {
      throw new Error(`${attraction.nom} : ${attraction.trains} trains pour ${this.n} blocs, il faut au moins un bloc libre`);
    }
    // Plateaux tournants : « tour » va de 0 (face à la voie d'arrivée) à 1 (face à la voie de départ).
    // « fin » : point à partir duquel plus aucun train ne repassera sur le plateau.
    this.plateaux = trace.plateaux.map((p) => ({
      ...p, tour: 0, fin: p.degage, bloc: this.blocs.findIndex((b) => p.s > b.s0 && p.s < b.s1),
    }));
    // Ouverture du matin : un train à quai, les autres garés un par bloc derrière lui.
    this.trains = [];
    for (let i = 0; i < attraction.trains; i++) {
      const k = this.iGare - i;
      this.trains.push({
        no: i + 1,
        k, // bloc où se trouve le nez du train (numérotation continue, tour après tour)
        kMax: k, // dernier bloc réservé
        s: this.finBloc(k) - MARGE - this.lt / 2, // centre du train
        v: 0,
        attente: 0, // temps passé à l'arrêt en fin de bloc
        pivot: 0, // rotation sur un plateau, de 0 à 1
        angle: 0, // angle des nacelles, en degrés
        passagers: 0,
        aBord: false, // vrai si les passagers reviennent d'un tour
        freine: false,
      });
    }
    this.imprevus = new Imprevus(this);
    this.quai = new Quai(this);
    if (incidents) this.imprevus.commencer();
  }

  // --- Repères -------------------------------------------------------------------------------

  finBloc(k) {
    const tour = Math.floor(k / this.n);
    return tour * this.trace.L + this.blocs[k - tour * this.n].s1;
  }

  indice(k) { return ((k % this.n) + this.n) % this.n; }

  blocDe(s, k) { // bloc contenant s, en partant d'une estimation k
    while (this.finBloc(k) <= s) k++;
    while (this.finBloc(k - 1) > s) k--;
    return k;
  }

  queue(t) { return this.blocDe(t.s - this.lt / 2, t.k); }

  /** Train présent dans le bloc i, ou null. */
  occupant(i) {
    for (const t of this.trains) {
      for (let k = this.queue(t); k <= t.k; k++) if (this.indice(k) === i) return t;
    }
    return null;
  }

  /** Vrai si aucun train n'occupe ni n'a réservé le bloc i. */
  libre(i) {
    if (i === this.defaut || i === this.imprevus.blocInterdit) return false;
    // Un plateau n'accepte un train que dégagé et revenu face à la voie d'arrivée.
    if (this.plateaux.some((p) => p.bloc === i && (p.tour > 0 || this.surPlateau(p)))) return false;
    for (const t of this.trains) {
      for (let k = this.queue(t); k <= t.kMax; k++) if (this.indice(k) === i) return false;
    }
    return true;
  }

  /** Vrai si un train est sur le plateau, ou doit encore repasser dessus en revenant de la rampe. */
  surPlateau(p) {
    return this.trains.some((t) => {
      const s = ((t.s % this.trace.L) + this.trace.L) % this.trace.L;
      return s > p.s - 0.1 && s < p.fin + this.lt / 2 + 0.5;
    });
  }

  /** 'libre' (vert), 'occupe' (rouge), 'attente' (orange) ou 'defaut'. */
  etatBloc(i) {
    if (i === this.defaut) return 'defaut';
    if (i === this.imprevus.blocInterdit) return 'defaut';
    const t = this.occupant(i);
    if (!t) return 'libre';
    const retenu = this.indice(t.k) === i && t.k === t.kMax && (t.v < 0.05 || t.freine);
    return retenu ? 'attente' : 'occupe';
  }

  get marche() { return !this.arret && this.essai <= 0; }

  // --- Commandes de sécurité -----------------------------------------------------------------

  arretUrgence() {
    this.urgenceEnfoncee = true;
    if (this.arret !== 'urgence') {
      this.arret = 'urgence';
      this.retirerAutorisations();
      this.signaler('urgence');
    }
  }

  leverUrgence() {
    if (!this.urgenceEnfoncee) return;
    this.urgenceEnfoncee = false;
    this.signaler('urgence-levee');
  }

  arretSecurite(cause, bloc) {
    if (this.arret) return;
    this.arret = 'securite';
    this.finArret = this.temps + 10;
    this.retirerAutorisations();
    this.signaler('securite', { cause, bloc });
  }

  /** Raison pour laquelle le Reset est refusé, ou null s'il est possible. */
  blocageReset() {
    if (!this.arret) return 'rien';
    if (this.urgenceEnfoncee) return 'urgence';
    if (this.trains.some((t) => t.v > 0.05)) return 'mouvement';
    if (this.arret === 'securite' && this.temps < this.finArret) return 'delai';
    if (this.imprevus.gelReset) return this.imprevus.gelReset;
    return null;
  }

  reset() {
    const cause = this.blocageReset();
    if (cause) return cause;
    this.arret = null;
    this.defaut = -1;
    this.essai = 2.5; // les blocs sont testés un par un avant la remise en marche
    this.signaler('reset');
    return null;
  }

  /** Reprend l'autorisation des trains qui peuvent encore s'arrêter avant la fin de leur bloc. */
  retirerAutorisations() {
    for (const t of this.trains) {
      if (t.kMax === t.k) continue;
      const bloc = this.blocs[this.indice(t.k)];
      const fin = this.finBloc(t.k) - MARGE - this.lt / 2;
      const zone = zoneEn(this.trace, t.s);
      const dansFin = zone.s0 === bloc.fin.s0;
      const distance = fin - t.s;
      const dec = zone.dec ?? TYPES[zone.t].dec;
      // Pas encore dans la zone d'arrêt : l'équipement est devant lui, il l'arrêtera.
      // Déjà dedans : seulement s'il reste la distance de freinage.
      if (!dansFin ? distance > 0 : dec && distance > (t.v * t.v) / (2 * dec)) t.kMax = t.k;
    }
  }

  // --- Simulation ----------------------------------------------------------------------------

  avancer(duree) {
    this.reste += duree;
    while (this.reste >= PAS_TEMPS) {
      this.reste -= PAS_TEMPS;
      this.pas(PAS_TEMPS);
    }
  }

  pas(dt) {
    this.temps += dt;
    if (this.essai > 0) {
      this.essai -= dt;
      if (this.essai <= 0) this.signaler('pret');
    }
    this.surveillerCapteurs(dt);
    this.imprevus.pas();
    for (const t of this.trains) this.autoriser(t, dt);
    for (const t of this.trains) this.deplacer(t, dt);
    for (const p of this.plateaux) { // le plateau revient à vide chercher le train suivant
      if (p.tour > 0 && this.marche && !this.surPlateau(p)) p.tour = Math.max(0, p.tour - dt / (p.zone.duree ?? 6));
    }
    this.quai.pas(dt);
    this.controler();
  }

  /** Incident rare : le capteur d'un bloc ne répond plus. L'automate arrête tout, par prudence. */
  surveillerCapteurs(dt) {
    if (!this.incidents || !this.marche || this.imprevus.actif) return;
    if (this.hasard() < dt / 900) {
      const i = Math.floor(this.hasard() * this.n);
      if (this.occupant(i)) return;
      this.defaut = i;
      this.arretSecurite('capteur', i);
    }
  }

  autoriser(t, dt) {
    const fin = this.finBloc(t.k) - MARGE - this.lt / 2;
    const arrete = t.v < 0.02 && fin - t.s < 0.15;
    if (arrete && this.marche) t.attente += dt;
    if (t.kMax !== t.k || !this.marche) return;

    const bloc = this.blocs[this.indice(t.k)];
    const zone = bloc.fin;
    if (zone.t === 'gare') return; // départ donné par l'opérateur, voir Quai.depart()
    if (zone.pause && t.attente < zone.pause) return;
    const suivant = this.indice(t.k + 1);
    if (!this.libre(suivant) || !this.lancementPret(suivant)) return;
    if (zone.t === 'debarquement') { t.passagers = 0; t.aBord = false; } // tout le monde est descendu
    this.accorder(t);
  }

  /** Réserve le bloc suivant pour le train. Appelée seulement quand ce bloc est libre. */
  accorder(t) {
    t.kMax = t.k + 1;
    t.attente = 0;
  }

  /** Un lancement LSM doit recharger ses condensateurs entre deux trains. */
  lancementPret(i) { return (this.charge[i] ?? 0) <= this.temps; }

  niveauCharge() { // 0 à 1, pour le voyant du pupitre ; null si l'attraction n'a pas de LSM
    const z = this.trace.zones.find((x) => x.t === 'lsm');
    if (!z) return null;
    const i = this.blocs.findIndex((b) => z.s0 >= b.s0 - 0.01 && z.s0 < b.s1 - 0.01);
    const reste = (this.charge[i] ?? 0) - this.temps;
    return Math.max(0, Math.min(1, 1 - reste / (z.recharge ?? 8)));
  }

  deplacer(t, dt) {
    const zone = zoneEn(this.trace, t.s);
    const type = TYPES[zone.t];
    const limite = this.finBloc(t.kMax) - MARGE - this.lt / 2; // centre du train au point d'arrêt
    const sAvant = t.s;
    t.freine = false;

    if (type.pilote) {
      let limiteCentre = limite;
      if (zone.t === 'plateau') limiteCentre = Math.min(limiteCentre, this.pivoter(t, zone, dt));
      this.piloter(t, zone, type, limiteCentre, dt);
    } else if (zone.t === 'lsm') {
      this.lancer(t, zone, dt);
    } else {
      // Roue libre : la pente moyenne sous le train, les frottements et l'air.
      const demi = this.lt / 2;
      const denivele = altitude(this.trace, t.s + demi) - altitude(this.trace, t.s - demi);
      const f = this.att.frottement ?? 0.018;
      const air = this.att.air ?? 0.00012;
      t.v += (-G * (denivele / this.lt) - G * f - air * t.v * t.v) * dt;
      if (t.v < 0.8) t.v = 0.8;
      t.s += t.v * dt;
    }

    // Dernier rempart : quoi qu'il arrive, un train ne dépasse jamais son autorisation.
    if (t.s > limite) { t.s = Math.max(sAvant, limite); t.v = 0; }

    const k = this.blocDe(t.s + this.lt / 2, t.k);
    if (k !== t.k) {
      t.k = k;
      t.attente = 0;
      this.signaler('bloc', { bloc: this.indice(k), train: t });
    }
    if (zone.rotation && this.rotation && t.v > 0.1) t.angle = (t.angle + zone.rotation * dt) % 360;
    else if (t.angle && !zone.rotation) t.angle = rapprocher(t.angle, dt * 60);

    const apres = zoneEn(this.trace, t.s);
    if (apres.s0 !== zone.s0) {
      t.zone = apres;
      this.signaler('zone', { zone: apres, train: t });
    }
  }

  piloter(t, zone, type, limite, dt) {
    const acc = zone.acc ?? type.acc;
    const dec = zone.dec ?? type.dec;
    let v = zone.v ?? type.v;
    if (zone.t === 'motorise') v *= this.consigne;
    // Tapis d'embarquement : le train avance au pas à quai, puis reprend sa vitesse au départ.
    if (zone.tapis && t.kMax === t.k && t.s - this.lt / 2 > Math.floor(t.s / this.trace.L) * this.trace.L + zone.s0) v = zone.tapis;
    const distance = limite - t.s;
    if (!this.marche) v = 0;
    if (distance < 0.02) { t.v = 0; return; }
    const vMax = Math.sqrt(2 * dec * 0.85 * distance);
    if (v > vMax) v = Math.max(vMax, 0.25);
    // S'il faut freiner plus fort que la normale pour respecter l'autorisation, l'automate le fait.
    const imperatif = Math.max(dec, (t.v * t.v) / (2 * distance));
    if (t.v > v) {
      t.freine = t.v - v > 0.3;
      if (t.v > 3 && imperatif > this.freinageMax) { this.freinageMax = imperatif; this.freinageZone = zone.nom; }
      t.v = Math.max(v, t.v - imperatif * dt);
    } else {
      t.v = Math.min(v, t.v + acc * dt);
    }
    t.s = Math.min(limite, t.s + t.v * dt);
  }

  lancer(t, zone, dt) {
    const s1 = Math.floor(t.s / this.trace.L) * this.trace.L + zone.s1;
    const reste = Math.max(0.5, s1 - t.s);
    const a = Math.max(0, Math.min(16, (zone.vFin * zone.vFin - t.v * t.v) / (2 * reste)));
    if (!t.lance) {
      t.lance = true;
      this.charge[this.indice(this.blocDe(t.s, t.k))] = this.temps + (zone.recharge ?? 8);
      this.signaler('lancement', { zone, train: t });
    }
    t.v += a * dt;
    t.s += t.v * dt;
    if (t.s >= s1) t.lance = false;
  }

  /** Plateau tournant : arrêt au centre, rotation, puis sortie. Renvoie la limite à respecter. */
  pivoter(t, zone, dt) {
    const base = Math.floor(t.s / this.trace.L) * this.trace.L;
    const centre = base + this.trace.ruptures.find((r) => r > zone.s0 && r < zone.s1);
    if (t.s > centre + 0.05) { t.pivot = 0; return Infinity; }
    if (centre - t.s > 0.03) return centre;
    t.s = centre;
    if (this.marche) {
      if (t.pivot === 0) this.signaler('plateau', { train: t });
      t.pivot = Math.min(1, t.pivot + dt / (zone.duree ?? 6));
      this.plateaux.find((p) => p.zone.s0 === zone.s0).tour = t.pivot;
    }
    if (t.pivot < 1) return centre;
    t.s = centre + 0.06;
    return Infinity;
  }

  /** Mesure en continu le plus petit écart entre deux trains : sert de preuve dans les essais. */
  controler() {
    const L = this.trace.L;
    for (let i = 0; i < this.trains.length; i++) {
      const a = this.trains[i]; // devant
      const b = this.trains[(i + 1) % this.trains.length]; // derrière
      if (a === b) return;
      const ecart = (((a.s - b.s) % L) + L) % L - this.lt;
      if (ecart < this.ecartMin) this.ecartMin = ecart;
    }
  }
}

function rapprocher(angle, pas) {
  if (angle > 180) return angle + pas >= 360 ? 0 : angle + pas;
  return Math.max(0, angle - pas);
}
