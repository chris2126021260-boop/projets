// Le gabarit : sur les dix parcours, la voie ne passe jamais dans un train d'une autre portion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTRACTIONS } from '../jeu/js/donnees/attractions.js';
import { Reperes } from '../jeu/js/moteur/reperes.js';
import { Gabarit } from '../jeu/js/moteur/gabarit.js';
import { TRACES } from './outils.js';

for (const att of ATTRACTIONS) {
  test(`${att.nom} : aucun rail ne traverse un autre rail ni le passage d'un train`, () => {
    const trace = TRACES.get(att.id);
    const croisements = new Gabarit(new Reperes(att, trace, 0), att.gabarit).croisements();
    assert.deepEqual(croisements.map((c) => `${(c.i0 * trace.pas).toFixed(0)} m et ${(c.j * trace.pas).toFixed(0)} m`), []);
  });
}
