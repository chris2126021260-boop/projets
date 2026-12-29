// Un opérateur automatique : il fait vivre les attractions sur le plan du parc quand le joueur n'est
// pas dans la cabine, et sert de référence dans les essais.

export class PiloteAuto {
  /** @param reflexe délai entre deux gestes, en secondes */
  constructor(automate, reflexe = 1) {
    this.a = automate;
    this.reflexe = reflexe;
    this.attente = reflexe;
  }

  pas(dt) {
    this.attente -= dt;
    if (this.attente > 0) return;
    if (this.agir()) this.attente = this.reflexe;
  }

  /** Fait le prochain geste utile. Renvoie vrai si un geste a été fait. */
  agir() {
    const { a } = this;
    const q = a.quai;
    if (a.arret) {
      if (a.urgenceEnfoncee) { a.leverUrgence(); return true; }
      return a.reset() === null;
    }
    if (!q.train || !a.marche) return false;
    if (q.siegeDefaut) return q.deverrouiller() === null;
    const plein = q.montes >= q.places || (q.montes > 0 && q.file < 1);
    if (plein) {
      if (q.cmdBarrieres) return q.fermerBarrieres() === null;
      if (a.att.harnais && !q.cmdHarnais) return q.verrouiller() === null;
      if (!q.manque() && q.voieLibre) return q.depart() === null;
      return false;
    }
    if (a.att.harnais && q.cmdHarnais) return q.deverrouiller() === null;
    if (!q.cmdBarrieres) return q.ouvrirBarrieres() === null;
    return false;
  }
}
