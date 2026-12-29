// Quoi que fasse l'opérateur, deux trains ne partagent jamais un bloc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTRACTIONS } from '../jeu/js/donnees/attractions.js';
import { Automate, PAS_TEMPS } from '../jeu/js/moteur/automate.js';
import { PiloteAuto } from '../jeu/js/moteur/pilote-auto.js';
import { alea, verifierPositions, TRACES } from './outils.js';

for (const att of ATTRACTIONS) {
  const trace = TRACES.get(att.id);

  test(`${att.nom} : opérateur imprévisible pendant une heure et demie`, () => {
    const hasard = alea(att.id.length * 977 + 5);
    let departs = 0;
    let cales = 0;
    const a = new Automate(att, trace, { hasard, incidents: true, signaler: (t) => { if (t === 'depart') departs++; } });
    const auto = new PiloteAuto(a, 0.7);
    const gestes = [
      () => a.quai.ouvrirBarrieres(), () => a.quai.fermerBarrieres(), () => a.quai.verrouiller(),
      () => a.quai.deverrouiller(), () => a.quai.depart(), () => a.quai.depart(), () => a.reset(),
      () => a.arretUrgence(), () => a.leverUrgence(), () => { a.consigne = 0.5 + hasard() * 0.6; },
    ];
    for (let i = 0; i < 5400 / PAS_TEMPS; i++) {
      a.pas(PAS_TEMPS);
      // Par périodes : tantôt un opérateur normal, tantôt n'importe quoi.
      if (Math.floor(a.temps / 90) % 2) auto.pas(PAS_TEMPS);
      else if (hasard() < 0.02) gestes[Math.floor(hasard() * gestes.length)]();
      if (i % 10 === 0) verifierPositions(a);
      for (const t of a.trains) if (t.v === 0.8 && t.zone?.t === 'libre') cales++;
    }
    assert.ok(a.ecartMin > 0.5, `écart minimal ${a.ecartMin}`);
    assert.ok(departs > 20, `${departs} départs seulement : circuit bloqué ?`);
    assert.ok(cales * PAS_TEMPS < 20, `trains poussés à la main pendant ${(cales * PAS_TEMPS).toFixed(0)} s`);
  });
}
