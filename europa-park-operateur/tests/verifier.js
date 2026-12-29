// Tableau de contrôle : fait tourner chaque attraction une heure et compare aux chiffres officiels.
// Usage : node tests/verifier.js [id] [--detail]
import { ATTRACTIONS } from '../jeu/js/donnees/attractions.js';
import { construireTrace } from '../jeu/js/moteur/trace.js';
import { Automate, PAS_TEMPS } from '../jeu/js/moteur/automate.js';
import { PiloteAuto } from '../jeu/js/moteur/pilote-auto.js';

const options = process.argv.slice(2).filter((x) => x.startsWith('--'));
const id = process.argv.slice(2).find((x) => !x.startsWith('--'));
for (const att of ATTRACTIONS.filter((a) => !id || a.id === id)) {
  const trace = construireTrace(att);
  const zones = new Map(trace.zones.map((z) => [z.s0, { nom: z.nom, t: z.t, long: z.s1 - z.s0, vmin: 99, vmax: 0, entree: null }]));
  let embarques = 0;
  const tours = [];
  const debutTour = new Map();
  const a = new Automate(att, trace, {
    signaler: (type, d) => {
      if (type === 'depart') { embarques += d.passagers; debutTour.set(d.train.no, a.temps); }
      if (type === 'a-quai' && debutTour.has(d.train.no)) tours.push(a.temps - debutTour.get(d.train.no));
      if (type === 'zone') { const z = zones.get(d.zone.s0); z.entree = Math.max(z.entree ?? 0, d.train.v); }
    },
  });
  const auto = new PiloteAuto(a, 0.7);
  let max = 0;
  for (let i = 0; i < 3600 / PAS_TEMPS; i++) {
    a.pas(PAS_TEMPS);
    auto.pas(PAS_TEMPS);
    for (const t of a.trains) {
      if (t.v > max) max = t.v;
      const z = zones.get((t.zone ?? trace.zones[0]).s0);
      if (z.t === 'libre' || z.t === 'lsm') { z.vmin = Math.min(z.vmin, t.v); z.vmax = Math.max(z.vmax, t.v); }
    }
  }
  const moy = tours.reduce((x, y) => x + y, 0) / tours.length;
  console.log(`${att.id.padEnd(12)} blocs ${String(a.n).padStart(2)}  trains ${String(att.trains).padStart(2)}  échelle ${trace.echelle.toFixed(2)}  haut ${trace.boite.z1.toFixed(1)}/${att.hauteur ?? '-'} m  vmax ${(max * 3.6).toFixed(0)}/${att.vitesse ?? '-'} km/h  débit ${embarques}/${att.debitCible ?? att.capaciteHeure}  tour ${(moy / 60).toFixed(1)} min (${att.duree ?? '-'})  écart min ${a.ecartMin.toFixed(1)} m  frein max ${a.freinageMax.toFixed(1)} (${a.freinageZone})`);
  if (options.includes('--detail') || id) {
    for (const z of zones.values()) console.log(`   ${z.t.padEnd(12)} ${z.nom.padEnd(32)} ${z.long.toFixed(0).padStart(4)} m  entrée ${(z.entree ?? 0).toFixed(1).padStart(5)}  min ${z.vmin === 99 ? '   -' : z.vmin.toFixed(1)}  max ${z.vmax.toFixed(1)}`);
    console.log('   blocs :', a.blocs.map((b) => `${b.nom} ${(b.s1 - b.s0).toFixed(0)}m`).join(' | '));
  }
}
