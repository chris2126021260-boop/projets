// Arrêt d'urgence à des instants variés, puis redémarrage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTRACTIONS } from '../jeu/js/donnees/attractions.js';
import { Automate, PAS_TEMPS } from '../jeu/js/moteur/automate.js';
import { PiloteAuto } from '../jeu/js/moteur/pilote-auto.js';
import { alea, verifierPositions, TRACES } from './outils.js';

for (const att of ATTRACTIONS) {
  const trace = TRACES.get(att.id);

  test(`${att.nom} : arrêt d'urgence à tout moment, puis redémarrage`, () => {
    for (let essai = 0; essai < 12; essai++) {
      const a = new Automate(att, trace, { hasard: alea(essai + 1) });
      const auto = new PiloteAuto(a, 0.7);
      const avancer = (s) => { for (let i = 0; i < s / PAS_TEMPS; i++) { a.pas(PAS_TEMPS); if (!a.arret) auto.pas(PAS_TEMPS); } };
      avancer(150 + essai * 13.7);
      a.arretUrgence();
      avancer(90);
      assert.ok(a.trains.every((t) => t.v < 0.05), `essai ${essai} : un train roule encore 90 s après l'arrêt`);
      assert.equal(a.reset(), 'urgence', 'le Reset doit être refusé tant que le coup-de-poing est enfoncé');
      a.leverUrgence();
      assert.equal(a.reset(), null);
      const positions = a.trains.map((t) => t.s);
      avancer(400);
      a.trains.forEach((t, i) => assert.ok(t.s > positions[i] + 20, `essai ${essai} : le train ${t.no} n'est pas reparti`));
      verifierPositions(a);
    }
  });
}
