// Les repères de la voie en 3D : bien orthonormés, sans à-coup, avec le bon nombre d'inversions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTRACTIONS } from '../jeu/js/donnees/attractions.js';
import { Reperes } from '../jeu/js/moteur/reperes.js';
import { TRACES } from './outils.js';

for (const att of ATTRACTIONS) {
  test(`${att.nom} : ${att.inversions ?? 0} inversion(s), voie continue`, () => {
    const trace = TRACES.get(att.id);
    const { T, U, P } = new Reperes(att, trace, 0);
    const N = trace.N;
    let envers = false; let inversions = 0; let pire = 0;
    for (let i = 0; i < N; i++) {
      const t = T.subarray(i * 3, i * 3 + 3); const u = U.subarray(i * 3, i * 3 + 3);
      assert.ok(Math.abs(Math.hypot(...t) - 1) < 1e-3 && Math.abs(Math.hypot(...u) - 1) < 1e-3);
      assert.ok(Math.abs(t[0] * u[0] + t[1] * u[1] + t[2] * u[2]) < 1e-3);
      assert.ok(Number.isFinite(P[i * 3 + 1]));
      if (!envers && u[1] < -0.4) { envers = true; inversions++; } else if (envers && u[1] > 0.2) envers = false;
      if (i && !trace.ruptures.some((r) => Math.abs(r / trace.pas - i) < 3)) {
        const v = U.subarray(i * 3 - 3, i * 3);
        pire = Math.max(pire, Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
      }
    }
    assert.equal(inversions, att.inversions ?? 0);
    assert.ok((pire * 180) / Math.PI < 12, `rotation de ${((pire * 180) / Math.PI).toFixed(1)}° d’un pas à l’autre`);
  });
}
