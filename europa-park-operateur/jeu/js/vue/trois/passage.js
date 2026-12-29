// Le contrôle du passage : aucun volume ajouté au décor ne peut entrer dans le chemin d'un train.
//
// Chaque accessoire est construit « à l'essai » : si un seul de ses triangles touche le gabarit d'un
// circuit (celui qu'on voit ou l'un de ses voisins), il est retiré aussitôt.
import { Gabarit } from '../../moteur/gabarit.js';

/** Repères simplifiés d'un circuit voisin : la voie telle que les alentours la dessinent, sans dévers. */
function reperesSimples(trace) {
  const { N, X, Y, Z } = trace;
  const P = new Float32Array((N + 1) * 3); const T = new Float32Array((N + 1) * 3); const U = new Float32Array((N + 1) * 3);
  for (let i = 0; i <= N; i++) { P[i * 3] = X[i]; P[i * 3 + 1] = Z[i]; P[i * 3 + 2] = Y[i]; }
  for (let i = 0; i <= N; i++) {
    const a = Math.max(0, i - 1) * 3; const b = Math.min(N, i + 1) * 3;
    const d = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]]; const l = Math.hypot(...d) || 1;
    const t = d.map((v) => v / l); const h = Math.hypot(t[0], t[2]) || 1;
    T.set(t, i * 3); U.set([(-t[0] * t[1]) / h, h, (-t[2] * t[1]) / h], i * 3);
  }
  return { P, T, U, trace };
}

export class Passage {
  /** @param sol  altitude du sol du circuit affiché : ses voisins sont décalés d'autant */
  constructor(att, reperes, circuits = []) {
    this.gabarit = new Gabarit(reperes, att.gabarit);
    const b = reperes.trace.boite; const m = 30;
    this.voisins = circuits.filter(({ att: a, trace: { boite: c } }) => a !== att && a.id !== 'batavia' && c.x1 > b.x0 - m && c.x0 < b.x1 + m && c.y1 > b.y0 - m && c.y0 < b.y1 + m)
      .map(({ att: a, trace }) => new Gabarit(reperesSimples(trace), a.gabarit));
  }

  /** Vrai si (x, y, z) est à moins de « marge » mètres du passage d'un train. */
  touche(x, y, z, marge = 0) {
    return this.gabarit.touche(x, y, z, marge) >= 0 || this.voisins.some((g) => g.touche(x, y, z, marge) >= 0);
  }

  coupe(a, b, r, marge = 0) { return this.gabarit.coupe(a, b, r, marge) || this.voisins.some((g) => g.coupe(a, b, r, marge)); }

  /**
   * Construit avec « f » dans les modèles donnés ; retire tout si un triangle gêne.
   * marge : distance à garder. « sauf » : test supplémentaire (x, y, z) → vrai si la place est prise.
   */
  essayer(modeles, f, { marge = 0.12, sauf = null } = {}) {
    const avant = modeles.map((m) => [m.pos.length, m.ind.length]);
    f();
    const bon = !modeles.some((m, i) => this.gene(m, avant[i][1], marge, sauf));
    if (!bon) modeles.forEach((m, i) => { const [p, n] = avant[i]; m.pos.length = m.nor.length = m.cou.length = p; m.ind.length = n; });
    return bon;
  }

  /** Un triangle du modèle, à partir de l'indice donné, entre-t-il dans un gabarit ? */
  gene(m, depuis = 0, marge = 0, sauf = null) { return this.fautif(m, depuis, marge, sauf) !== null; }

  fautif(m, depuis, marge, sauf) {
    const { pos, ind } = m;
    for (let i = depuis; i < ind.length; i += 3) {
      const [a, b, c] = [ind[i] * 3, ind[i + 1] * 3, ind[i + 2] * 3];
      const u = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
      const v = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
      const n = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])) / 0.45));
      for (let j = 0; j <= n; j++) {
        for (let k = 0; k <= n - j; k++) {
          const x = pos[a] + (u[0] * j + v[0] * k) / n; const y = pos[a + 1] + (u[1] * j + v[1] * k) / n; const z = pos[a + 2] + (u[2] * j + v[2] * k) / n;
          if (this.touche(x, y, z, marge) || sauf?.(x, y, z)) return [x, y, z];
        }
      }
    }
    return null;
  }
}
