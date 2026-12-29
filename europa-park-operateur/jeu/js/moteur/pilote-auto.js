// Un opérateur automatique : il fait vivre les attractions sur le plan du parc quand le joueur n'est
// pas dans la cabine, et sert de référence dans les essais.

import { FICHES } from './imprevus.js';

export class PiloteAuto {
  /** @param reflexe délai entre deux gestes, en secondes */
  constructor(automate, reflexe = 1) {
    this.a = automate;
    this.reflexe = reflexe;
    this.attente = reflexe;
    this.retenir = false; // vrai : garde les barrières ouvertes, le temps que le joueur monte à bord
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
    const imprevu = a.imprevus.actif;
    if (imprevu?.phase === 'signale') {
      if (imprevu.type === 'intrusion' && !a.arret) { a.arretUrgence(); return true; }
      return a.imprevus.appeler(FICHES[imprevu.type].equipe) === null;
    }
    if (imprevu?.type === 'malaise') return a.att.harnais && q.cmdHarnais && q.deverrouiller() === null; // puis on attend les secours
    if (a.arret) {
      if (a.urgenceEnfoncee) { a.leverUrgence(); return true; }
      return a.reset() === null;
    }
    if (!q.train || !a.marche) return false;
    if (q.siegeDefaut) return q.deverrouiller() === null;
    const plein = q.montes >= q.places || (q.montes > 0 && q.file < 1);
    if (plein) {
      if (q.cmdBarrieres) return !this.retenir && q.fermerBarrieres() === null;
      if (a.att.harnais && !q.cmdHarnais) return q.verrouiller() === null;
      if (!q.manque() && q.voieLibre && imprevu?.type !== 'orage') return q.depart() === null;
      return false;
    }
    if (a.att.harnais && q.cmdHarnais) return q.deverrouiller() === null;
    if (!q.cmdBarrieres) return q.ouvrirBarrieres() === null;
    return false;
  }
}
