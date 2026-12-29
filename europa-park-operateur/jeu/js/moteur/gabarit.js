// Le gabarit : le volume balayé par un train, où rien d'autre ne doit jamais se trouver.
//
// Sert à poser les poteaux et les décors sans qu'ils traversent la voie, et à vérifier dans les tests
// que ni un rail, ni un poteau, ni un mur ne passe dans un train.

const MAILLE = 4; // taille des cases de recherche, en mètres
const cle = (x, z) => (Math.floor(x / MAILLE) + 500) * 1000 + Math.floor(z / MAILLE) + 500;

export class Gabarit {
  /**
   * @param reperes  position et orientation de la voie en chaque point
   * @param volume   { l, bas, haut } : demi-largeur, puis hauteurs par rapport au plan des rails
   */
  constructor(reperes, volume) {
    this.r = reperes;
    this.v = volume;
    this.N = reperes.trace.N;
    this.pas = reperes.trace.pas;
    this.cases = new Map();
    const { P } = reperes;
    this.rayon = Math.hypot(volume.l, Math.max(-volume.bas, volume.haut)) + 1;
    for (let i = 0; i < this.N; i++) {
      const c = cle(P[i * 3], P[i * 3 + 2]);
      if (!this.cases.has(c)) this.cases.set(c, []);
      this.cases.get(c).push(i);
    }
  }

  /**
   * Indice du premier point de voie dont le gabarit contient (x, y, z), ou -1.
   * marge : distance à garder autour ; sauf(i) : vrai pour ignorer ce point de voie ;
   * bas : remplace la limite basse (0 pour ne regarder qu'au-dessus des rails).
   */
  touche(x, y, z, marge = 0, sauf = null, bas = this.v.bas) {
    const { P, T, U } = this.r;
    const { l, haut } = this.v;
    const R = this.rayon + marge;
    const n = Math.ceil(R / MAILLE);
    const long = this.pas * 0.5 + 0.18 + marge * 0.4;
    for (let a = -n; a <= n; a++) {
      for (let b = -n; b <= n; b++) {
        const liste = this.cases.get(cle(x + a * MAILLE, z + b * MAILLE));
        if (!liste) continue;
        for (const i of liste) {
          const k = i * 3;
          const dx = x - P[k]; const dy = y - P[k + 1]; const dz = z - P[k + 2];
          if (Math.abs(dy) > R || Math.abs(dx) > R || Math.abs(dz) > R) continue;
          const t = dx * T[k] + dy * T[k + 1] + dz * T[k + 2];
          if (t > long || t < -long) continue;
          const h = dx * U[k] + dy * U[k + 1] + dz * U[k + 2];
          if (h < bas - marge || h > haut + marge) continue;
          const d2 = dx * dx + dy * dy + dz * dz - t * t - h * h;
          if (d2 > (l + marge) * (l + marge)) continue;
          if (sauf && sauf(i)) continue;
          return i;
        }
      }
    }
    return -1;
  }

  /** Vrai si une barre de rayon r, de a à b, traverse le gabarit. */
  coupe(a, b, r, marge = 0, sauf = null, bas = this.v.bas) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const n = Math.max(1, Math.ceil(Math.hypot(...d) / 0.4));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      if (this.touche(a[0] + d[0] * u, a[1] + d[1] * u, a[2] + d[2] * u, r + marge, sauf, bas) >= 0) return true;
    }
    return false;
  }

  /**
   * Endroits où la voie passe trop près d'elle-même. Les deux passages d'une même voie
   * (aller et retour devant un plateau) ne comptent pas : ils sont exactement superposés.
   */
  croisements(pasLong = 14, demiVoie = 0.75) {
    const { P, trace: { plateaux } } = this.r;
    const trouves = [];
    const surPlateau = (k) => plateaux.some((p) => Math.hypot(P[k] - p.x, P[k + 2] - p.y) < p.rayon + 0.4);
    const ecart = Math.round(pasLong / this.pas);
    for (let i = 0; i < this.N; i += 2) {
      const k = i * 3;
      if (surPlateau(k)) continue;
      const loin = (j) => Math.abs(i - j) < ecart || Math.abs(i - j) > this.N - ecart || this.confondus(i, j);
      const j = this.touche(P[k], P[k + 1], P[k + 2], demiVoie, loin);
      if (j < 0) continue;
      const d = trouves[trouves.length - 1];
      if (d && Math.abs(d.i1 - i) < 12 && Math.abs(d.j - j) < 60) { d.i1 = i; continue; }
      trouves.push({ i0: i, i1: i, j, p: [P[k], P[k + 1], P[k + 2]], q: [P[j * 3], P[j * 3 + 1], P[j * 3 + 2]] });
    }
    return trouves;
  }

  /** Même morceau de voie parcouru deux fois : positions et directions identiques. */
  confondus(i, j) {
    const { P, T } = this.r;
    const a = i * 3;
    for (let q = Math.max(0, j - 2); q <= Math.min(this.N - 1, j + 2); q++) {
      const b = q * 3;
      const e = Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]);
      if (e < 0.45 && Math.abs(T[a] * T[b] + T[a + 1] * T[b + 1] + T[a + 2] * T[b + 2]) > 0.97) return true;
    }
    return false;
  }
}
