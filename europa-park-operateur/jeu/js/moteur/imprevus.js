// Les imprévus : ce que l'opérateur doit repérer, sécuriser, puis confier à la bonne équipe par radio.
//
// Déroulé commun : « signale » (à l'opérateur d'agir), « route » (l'équipe arrive), « travail »
// (elle intervient), puis l'imprévu est clos. Un seul à la fois. Aucun ne peut provoquer d'accident :
// les départs sont verrouillés, et l'automate arrête tout lui-même si l'opérateur ne réagit pas.

/** Équipe attendue, puis durées en secondes : délai de réaction, trajet de l'équipe, intervention. */
export const FICHES = {
  intrusion: { equipe: 'securite', delai: 14, trajet: 6, travail: 9 },
  malaise: { equipe: 'secours', delai: 28, trajet: 7, travail: 12 },
  objet: { equipe: 'technique', delai: 45, trajet: 7, travail: 9 },
  panne: { equipe: 'technique', delai: 45, trajet: 7, travail: 13 },
  salissure: { equipe: 'nettoyage', delai: 30, trajet: 6, travail: 11 },
  orage: { equipe: 'annonce', delai: 20, duree: 48 },
};

const PREMIER = [50, 90]; // attente avant le premier imprévu d'un poste, puis entre deux imprévus
const ENTRE = [80, 190];

export class Imprevus {
  constructor(automate) {
    this.a = automate;
    this.actif = null;
    this.dernier = null; // évite deux fois le même de suite
    this.prochain = Infinity;
    this.voulu = null; // le suivant, tiré à l'avance : il attend le bon moment
  }

  /** Le joueur s'installe : le compte à rebours du premier imprévu commence. */
  commencer() { this.annuler(); this.programmer(PREMIER); }

  programmer([min, max]) {
    this.prochain = this.a.temps + min + this.a.hasard() * (max - min);
    const types = Object.keys(FICHES).filter((t) => t !== this.dernier && !(t === 'orage' && this.a.att.interieur));
    this.voulu = types[Math.floor(this.a.hasard() * types.length)];
  }

  /** Le joueur quitte son poste : l'imprévu disparaît avec lui. */
  annuler() { this.actif = null; this.prochain = Infinity; }

  // --- Déclenchement -----------------------------------------------------------------------------

  /** Imprévus possibles à cet instant, selon l'attraction et ce qui se passe à quai. */
  possibles() {
    const { a } = this;
    const q = a.quai;
    const r = [];
    if (q.train && q.descente === 0) r.push('intrusion');
    if (q.train && q.descente === 0 && q.montes >= 3 && !q.siegeDefaut) r.push('malaise');
    if (this.blocPourObjet() >= 0) r.push('objet');
    if (this.lieuPanne()) r.push('panne');
    if (q.train && q.descente === 0 && q.montes === 0) r.push('salissure');
    if (!a.att.interieur) r.push('orage');
    return r;
  }

  blocPourObjet() {
    const { a } = this;
    // De préférence le bloc qui suit la gare : c'est lui qui retient le prochain départ.
    const i = a.quai.blocSuivant;
    if (a.libre(i)) return i;
    for (let k = 2; k < a.n - 1; k++) { const j = a.indice(a.iGare + k); if (a.libre(j)) return j; }
    return -1;
  }

  /** Une panne touche un lift avec un train dessus, ou à défaut la propulsion de l'attraction. */
  lieuPanne() {
    const { a } = this;
    const lifts = a.trace.zones.some((z) => z.t === 'lift');
    if (lifts) {
      const t = a.trains.find((x) => x.zone?.t === 'lift' && x.v > 0.5);
      return t ? { genre: 'lift', bloc: a.indice(t.k), train: t } : null;
    }
    const z = a.trace.zones.find((x) => x.t === 'lsm') ?? a.trace.zones.find((x) => x.t === 'motorise');
    if (!z) return null;
    const s = (z.s0 + z.s1) / 2;
    return { genre: z.t === 'lsm' ? 'lancement' : 'traction', bloc: a.blocs.findIndex((b) => s >= b.s0 && s < b.s1), train: null };
  }

  /** Lance un imprévu. Sans type, il est tiré au sort. Renvoie faux si ce n'est pas le moment. */
  declencher(type = null) {
    const { a } = this;
    if (this.actif || a.arret || a.essai > 0) return false;
    const choix = this.possibles();
    if (!type) {
      const autres = choix.filter((t) => t !== this.dernier);
      if (!autres.length) return false;
      type = autres[Math.floor(a.hasard() * autres.length)];
    } else if (!choix.includes(type)) return false;
    const i = { type, debut: a.temps, phase: 'signale', depuis: a.temps, faute: false, bloc: a.quai.blocSuivant, train: a.quai.train };
    if (type === 'objet') i.bloc = this.blocPourObjet();
    if (type === 'panne') Object.assign(i, this.lieuPanne());
    if (type === 'malaise' || type === 'intrusion') i.place = Math.floor(a.hasard() * 1000);
    this.actif = i;
    this.dernier = type;
    if (type === 'panne') a.arretSecurite('panne', i.bloc);
    if (type === 'salissure') a.quai.cmdBarrieres = false; // l'agent de quai retient la file
    a.signaler('imprevu', i);
    return true;
  }

  // --- Ce que l'imprévu interdit ------------------------------------------------------------------

  /** Bloc fermé à la circulation, ou -1. */
  get blocInterdit() { return this.actif?.type === 'objet' ? this.actif.bloc : -1; }

  /** Raison qui empêche d'ouvrir les barrières, ou null. */
  get gelBarrieres() { return this.actif?.type === 'salissure' ? 'salissure' : this.actif?.type === 'intrusion' ? 'intrusion' : null; }

  /** Raison qui empêche un départ, ou null. */
  get gelDepart() {
    const t = this.actif?.type;
    return t === 'malaise' || t === 'salissure' || t === 'intrusion' ? t : null;
  }

  /** Raison qui empêche le Reset, ou null : personne ne redémarre avec quelqu'un sur la voie. */
  get gelReset() {
    const i = this.actif;
    if (!i || (i.type !== 'panne' && i.type !== 'intrusion')) return null;
    return i.phase === 'signale' ? 'appel' : 'equipe';
  }

  // --- Radio ---------------------------------------------------------------------------------------

  /** Appelle une équipe. Renvoie null si elle part, ou la raison du refus. */
  appeler(equipe) {
    const i = this.actif;
    if (!i) return 'rien-a-signaler';
    if (i.phase !== 'signale') return 'deja-en-route';
    if (equipe !== FICHES[i.type].equipe) return 'mauvaise-equipe';
    if (i.type === 'intrusion' && !this.a.arret) return 'arret-dabord'; // personne n'entre dans la zone tant que ça roule
    this.passer('route');
    return null;
  }

  passer(phase) {
    this.actif.phase = phase;
    this.actif.depuis = this.a.temps;
    this.a.signaler('imprevu-phase', this.actif);
  }

  fauter() {
    if (this.actif.faute) return;
    this.actif.faute = true;
    this.a.signaler('imprevu-faute', this.actif);
  }

  /** Avancement de la phase en cours, de 0 à 1. */
  get avancement() {
    const i = this.actif;
    if (!i) return 0;
    const f = FICHES[i.type];
    const duree = i.type === 'orage' ? f.duree : i.phase === 'signale' ? f.delai : f[i.phase];
    return Math.min(1, (this.a.temps - (i.type === 'orage' ? i.debut : i.depuis)) / duree);
  }

  // --- Évolution -------------------------------------------------------------------------------------

  pas() {
    const { a } = this;
    const i = this.actif;
    if (!i) {
      if (!a.incidents || a.temps < this.prochain || !a.marche) return;
      if (!this.declencher(this.voulu) && a.temps > this.prochain + 50) this.declencher(); // il tarde trop : un autre
      return;
    }
    const f = FICHES[i.type];
    const ecoule = a.temps - i.depuis;
    if (i.type === 'orage') {
      if (i.phase === 'signale' && ecoule > f.delai) this.fauter();
      if (a.temps - i.debut > f.duree) this.clore();
      return;
    }
    if (i.phase === 'signale') {
      if (ecoule > f.delai) {
        // La cellule de fin de quai coupe d'elle-même si l'opérateur n'a pas réagi.
        if (i.type === 'intrusion') { if (!a.arret) { this.fauter(); a.arretSecurite('intrusion', i.bloc); } } else this.fauter();
      }
    } else if (i.phase === 'route') {
      if (ecoule < f.trajet) return;
      const q = a.quai;
      if (i.type === 'malaise' && a.att.harnais && (q.cmdHarnais || q.harnais > 0)) return; // les secours attendent l'ouverture
      if (i.type === 'objet' && a.occupant(i.bloc)) return;
      this.passer('travail');
    } else if (ecoule >= f.travail) this.clore();
  }

  clore() {
    const i = this.actif;
    const q = this.a.quai;
    if (i.type === 'malaise' && q.train === i.train && q.montes > 0) q.montes--; // le visiteur descend avec les secours
    this.actif = null;
    this.programmer(ENTRE);
    this.a.signaler('imprevu-fin', i);
  }
}
