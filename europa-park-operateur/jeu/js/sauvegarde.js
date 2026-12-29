// Sauvegarde locale : réglages et statistiques, dans le stockage du téléphone. Rien n'est envoyé.
const CLE = 'operateur-parc.v1';

const REGLAGES = { muet: false, vibrations: true, incidents: true, aide: true };
const STATS = {
  visiteurs: 0, departs: 0, record: 0, serie: 0, meilleureSerie: 0, urgences: 0, securites: 0, secondes: 0, imprevus: 0, tours: 0,
};

function lire() {
  try {
    const d = JSON.parse(localStorage.getItem(CLE)) || {};
    return { reglages: { ...REGLAGES, ...d.reglages }, stats: d.stats || {} };
  } catch {
    return { reglages: { ...REGLAGES }, stats: {} };
  }
}

const donnees = lire();
export const reglages = donnees.reglages;

export function stats(id) {
  donnees.stats[id] = { ...STATS, ...donnees.stats[id] };
  return donnees.stats[id];
}

export function totaux() {
  const t = { visiteurs: 0, departs: 0, meilleureSerie: 0, imprevus: 0, tours: 0 };
  for (const s of Object.values(donnees.stats)) {
    t.visiteurs += s.visiteurs || 0;
    t.departs += s.departs || 0;
    t.imprevus += s.imprevus || 0;
    t.tours += s.tours || 0;
    t.meilleureSerie = Math.max(t.meilleureSerie, s.meilleureSerie || 0);
  }
  return t;
}

export function enregistrer() {
  try { localStorage.setItem(CLE, JSON.stringify(donnees)); } catch { /* stockage plein ou désactivé */ }
}

export function effacerStats() {
  donnees.stats = {};
  enregistrer();
}
