// Le gabarit : sur les dix parcours, la voie ne passe jamais dans un train d'une autre portion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTRACTIONS } from '../jeu/js/donnees/attractions.js';
import { Reperes } from '../jeu/js/moteur/reperes.js';
import { Gabarit } from '../jeu/js/moteur/gabarit.js';
import { Modele } from '../jeu/js/vue/trois/geo.js';
import { TRACES } from './outils.js';

for (const att of ATTRACTIONS) {
  test(`${att.nom} : aucun rail ne traverse un autre rail ni le passage d'un train`, () => {
    const trace = TRACES.get(att.id);
    const croisements = new Gabarit(new Reperes(att, trace, 0), att.gabarit).croisements();
    assert.deepEqual(croisements.map((c) => `${(c.i0 * trace.pas).toFixed(0)} m et ${(c.j * trace.pas).toFixed(0)} m`), []);
  });
}

test('un quadrilatère à deux coins confondus garde une face bien éclairée', () => {
  for (const q of [[[0, 0, 0], [0, 0, 0], [1, 0, 1], [1, 0, 0]], [[0, 0, 0], [0, 0, 1], [1, 0, 0], [1, 0, 0]]]) {
    const m = new Modele(); m.couleur('#ffffff').quad(...q);
    assert.ok(Math.abs(Math.hypot(m.nor[0], m.nor[1], m.nor[2]) - 1) < 1e-6);
  }
});
