// Le quai : barrières, harnais, passagers et file d'attente.

const DUREE_BARRIERES = 1.4;
const DUREE_HARNAIS = 2.0;

export class Quai {
  constructor(automate) {
    this.a = automate;
    const att = automate.att;
    this.places = att.placesParTrain;
    this.tMontee = att.temps?.montee ?? 12;
    this.tDescente = att.temps?.descente ?? 7;
    this.separe = automate.trace.zones.some((z) => z.t === 'debarquement');

    this.cmdBarrieres = false; // vrai : ouvertes
    this.barrieres = 0; // 0 fermées, 1 ouvertes
    this.cmdHarnais = false; // vrai : verrouillés
    this.harnais = 0; // 0 ouverts, 1 verrouillés
    this.siegeDefaut = 0; // siège dont le harnais n'est pas confirmé

    this.train = automate.trains[0];
    this.train.k = this.train.kMax; // le premier train est à quai
    this.descente = 0; // passagers qui restent à descendre
    this.montes = 0;
    this.fractionPassager = 0;

    this.file = Math.round(att.demande * (0.2 + automate.hasard() * 0.15));
    this.arrivees = 0;
    this.departs = []; // [instant, passagers] des cinq dernières minutes
    this.debut = automate.temps;
  }

  get aQuai() { return !!this.train; }

  /** Harnais confirmés sur tous les sièges (toujours vrai pour les bateaux sans harnais). */
  get harnaisSurs() {
    return !this.a.att.harnais || (this.cmdHarnais && this.harnais === 1 && !this.siegeDefaut);
  }

  /** Le joueur s'installe aux commandes : son débit se mesure à partir de maintenant. */
  prendrePoste() {
    this.departs = [];
    this.debut = this.a.temps;
  }

  // --- Commandes de l'opérateur : renvoient null, ou la raison du refus ------------------------

  ouvrirBarrieres() {
    if (!this.train) return 'pas-de-train';
    if (this.a.imprevus.gelBarrieres) return this.a.imprevus.gelBarrieres;
    if (this.a.att.harnais && (this.cmdHarnais || this.harnais > 0)) return 'harnais-verrouilles';
    if (this.cmdBarrieres) return 'deja';
    this.cmdBarrieres = true;
    this.a.signaler('barrieres', { ouvertes: true });
    return null;
  }

  fermerBarrieres() {
    if (!this.cmdBarrieres) return 'deja';
    this.cmdBarrieres = false;
    this.a.signaler('barrieres', { ouvertes: false });
    return null;
  }

  deverrouiller() {
    if (!this.a.att.harnais) return 'sans-harnais';
    if (!this.train) return 'pas-de-train';
    if (!this.cmdHarnais) return 'deja';
    this.cmdHarnais = false;
    this.siegeDefaut = 0;
    this.a.signaler('harnais', { verrouilles: false });
    return null;
  }

  verrouiller() {
    if (!this.a.att.harnais) return 'sans-harnais';
    if (!this.train) return 'pas-de-train';
    if (this.cmdBarrieres || this.barrieres > 0) return 'barrieres-ouvertes';
    if (this.descente > 0) return 'descente';
    if (this.cmdHarnais) return 'deja';
    this.cmdHarnais = true;
    // De temps en temps, un harnais mal enclenché n'est pas confirmé : il faut recommencer.
    this.prochainDefaut = this.a.incidents && this.montes > 0 && this.a.hasard() < 0.05
      ? 1 + Math.floor(this.a.hasard() * this.montes) : 0;
    this.a.signaler('harnais', { verrouilles: true });
    return null;
  }

  /** Ce qui manque pour partir, hors état du bloc suivant ; null si le train est prêt. */
  manque() {
    if (!this.a.marche) return 'arret';
    if (!this.train) return 'pas-de-train';
    if (this.a.imprevus.gelDepart) return this.a.imprevus.gelDepart;
    if (this.cmdBarrieres || this.barrieres > 0) return 'barrieres-ouvertes';
    if (this.descente > 0) return 'descente';
    if (!this.harnaisSurs) return this.siegeDefaut ? 'siege' : 'harnais-ouverts';
    return null;
  }

  get blocSuivant() { return this.a.indice(this.a.iGare + 1); }

  get voieLibre() { return this.a.libre(this.blocSuivant) && this.a.lancementPret(this.blocSuivant); }

  depart() {
    const manque = this.manque();
    if (manque) return manque;
    if (this.a.imprevus.actif?.type === 'orage') {
      this.a.imprevus.fauter();
      this.a.arretSecurite('orage', this.blocSuivant);
      return 'bloc-occupe';
    }
    if (!this.a.libre(this.blocSuivant)) {
      // Départ forcé vers un bloc occupé : le train ne bouge pas et l'automate arrête tout.
      this.a.arretSecurite('depart-force', this.blocSuivant);
      return 'bloc-occupe';
    }
    if (!this.voieLibre) return 'charge';
    const t = this.train;
    t.passagers = this.montes;
    t.aBord = true;
    this.a.accorder(t);
    this.departs.push([this.a.temps, this.montes]);
    this.a.signaler('depart', { passagers: this.montes, train: t });
    this.train = null;
    this.montes = 0;
    return null;
  }

  // --- Évolution ------------------------------------------------------------------------------

  pas(dt) {
    this.accueillir();
    this.barrieres = vers(this.barrieres, this.cmdBarrieres ? 1 : 0, dt / DUREE_BARRIERES);
    const avant = this.harnais;
    this.harnais = vers(this.harnais, this.cmdHarnais ? 1 : 0, dt / DUREE_HARNAIS);
    if (this.cmdHarnais && avant < 1 && this.harnais === 1) {
      this.siegeDefaut = this.prochainDefaut || 0;
      this.prochainDefaut = 0;
      this.a.signaler(this.siegeDefaut ? 'siege' : 'harnais-surs', { siege: this.siegeDefaut });
    }
    this.echanger(dt);
    this.alimenterFile(dt);
    while (this.departs.length && this.departs[0][0] < this.a.temps - 300) this.departs.shift();
  }

  /** Repère l'arrivée d'un train à quai. */
  accueillir() {
    if (this.train) return;
    const zone = this.a.blocs[this.a.iGare].fin;
    for (const t of this.a.trains) {
      if (this.a.indice(t.k) !== this.a.iGare || t.k !== t.kMax) continue;
      const s = ((t.s % this.a.trace.L) + this.a.trace.L) % this.a.trace.L;
      const arrete = t.v < 0.02 && zone.s1 - s < this.a.lt / 2 + 1;
      const surTapis = zone.tapis && s - this.a.lt / 2 > zone.s0;
      if (!arrete && !surTapis) continue;
      this.train = t;
      this.descente = t.aBord ? t.passagers : 0;
      if (!t.aBord) t.passagers = 0;
      this.montes = 0;
      this.fractionPassager = 0;
      this.siegeDefaut = 0;
      // Après un quai de débarquement, le train arrive vide, harnais déjà ouverts.
      this.cmdHarnais = this.a.att.harnais && !this.separe;
      this.harnais = this.cmdHarnais ? 1 : 0;
      this.a.signaler('a-quai', { train: t });
    }
  }

  echanger(dt) {
    if (!this.train) return;
    if (this.descente > 0 && this.harnais === 0) {
      this.fractionPassager += (this.places / this.tDescente) * dt;
      const n = Math.min(this.descente, Math.floor(this.fractionPassager));
      this.descente -= n;
      this.fractionPassager -= n;
      if (this.descente === 0) {
        this.train.passagers = 0;
        this.train.aBord = false;
        this.a.signaler('vide');
      }
    } else if (this.descente === 0 && this.barrieres === 1 && this.montes < this.places && !this.a.imprevus.gelDepart && this.file >= 1) {
      this.fractionPassager += (this.places / this.tMontee) * dt;
      const n = Math.min(this.places - this.montes, Math.floor(this.file), Math.floor(this.fractionPassager));
      if (n > 0) {
        this.montes += n;
        this.file -= n;
        this.fractionPassager -= n;
        if (this.montes === this.places) this.a.signaler('plein');
      }
    }
  }

  /** Les visiteurs arrivent en continu, et renoncent quand l'attente affichée devient trop longue. */
  alimenterFile(dt) {
    const vague = 1 + 0.3 * Math.sin(this.a.temps / 210) + 0.15 * Math.sin(this.a.temps / 57);
    const renoncement = Math.max(0, 1 - this.attente() / 75);
    this.arrivees += (this.a.att.demande / 3600) * vague * renoncement * 1.6 * dt * (0.5 + this.a.hasard());
    const n = Math.floor(this.arrivees);
    this.arrivees -= n;
    this.file += n;
  }

  /** Débit sur les cinq dernières minutes, en passagers par heure. */
  debit() {
    const duree = Math.min(300, this.a.temps - this.debut);
    if (duree < 30) return 0;
    let total = 0;
    for (const d of this.departs) total += d[1];
    return Math.round((total * 3600) / Math.max(120, duree));
  }

  /** Le record n'est retenu qu'après cinq minutes pleines : un seul départ ne fait pas un débit. */
  get debitFiable() { return this.a.temps - this.debut >= 300; }

  /** Attente estimée en minutes, à partir du débit réel et du débit visé. */
  attente() {
    const d = this.debit();
    const debit = this.debitFiable ? Math.max(d, this.a.att.demande * 0.25) : this.a.att.demande;
    return (this.file / debit) * 60;
  }
}

function vers(x, cible, pas) {
  return x < cible ? Math.min(cible, x + pas) : Math.max(cible, x - pas);
}
