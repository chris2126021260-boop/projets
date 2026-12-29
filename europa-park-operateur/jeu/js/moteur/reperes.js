// L'attitude des trains dans l'espace : où est « devant », où est « haut », en chaque point du circuit.
//
// Le moteur ne connaît que l'abscisse s ; la vue 3D a besoin en plus de l'inclinaison de la voie.
// Repère 3D : x vers l'est, y vers le haut, z vers le sud (le plan a x vers l'est et y vers le sud).
import { Automate, PAS_TEMPS } from './automate.js';
import { PiloteAuto } from './pilote-auto.js';
import { zoneEn } from './trace.js';

const G = 9.81;
const RAYON_VRILLE = 1.9; // la voie tourne autour d'une ligne placée à cette hauteur au-dessus d'elle

const lisser = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/** Vitesse d'un train seul sur le circuit, échantillon par échantillon. */
export function profilVitesse(att, trace) {
  const a = new Automate({ ...att, trains: 1 }, trace, { hasard: () => 0.5 });
  const auto = new PiloteAuto(a, 0.1);
  const V = new Float32Array(trace.N + 1);
  const t = a.trains[0];
  const depart = t.s;
  a.quai.file = 999;
  for (let i = 0; i < 900 / PAS_TEMPS && t.s < depart + trace.L + 4; i++) {
    const avant = t.s;
    a.pas(PAS_TEMPS);
    auto.pas(PAS_TEMPS);
    for (let k = Math.floor(avant / trace.pas); k <= t.s / trace.pas; k++) {
      const n = ((k % trace.N) + trace.N) % trace.N;
      V[n] = Math.max(V[n], t.v);
    }
  }
  V[trace.N] = V[0];
  return V;
}

function flou(source, demi, N) {
  const sortie = new Float32Array(N + 1);
  let somme = 0;
  for (let k = -demi; k <= demi; k++) somme += source[(k + N) % N];
  for (let i = 0; i < N; i++) {
    sortie[i] = somme / (2 * demi + 1);
    somme += source[(i + demi + 1) % N] - source[(i - demi + N) % N];
  }
  sortie[N] = sortie[0];
  return sortie;
}

/** Angle de vrille au point s de la zone : somme des rotations [début, fin, degrés] déjà faites. */
function angleVrille(zone, s) {
  const u = (s - zone.s0) / (zone.s1 - zone.s0);
  let angle = 0;
  for (const [u0, u1, degres] of zone.vrille) angle += degres * lisser((u - u0) / (u1 - u0));
  return (angle * Math.PI) / 180;
}

/** Ce qui reste d'une vrille en sortie de zone : 0 pour un tour complet, 180 pour une demi-vrille. */
const tournee = (zone) => (zone.vrille ?? []).reduce((a, v) => a + v[2], 0) % 360;

export class Reperes {
  /**
   * @param att   fiche de l'attraction ; « devers » : inclinaison maximale en virage, en degrés ;
   *              « faceApres » : sens de la voiture après chaque rupture (-1 : en marche arrière)
   * @param sol   altitude du sol, retirée des hauteurs
   */
  constructor(att, trace, sol = 0) {
    this.trace = trace;
    this.sol = sol;
    const { N, pas, X, Y, Z, ruptures } = trace;
    this.V = profilVitesse(att, trace);
    this.faces = ruptures.map((r, j) => att.faceApres?.[j] ?? 1);
    // P : position de la voie. T : direction de marche. U : haut de la voiture. K : courbure.
    this.P = new Float32Array((N + 1) * 3);
    this.T = new Float32Array((N + 1) * 3);
    this.U = new Float32Array((N + 1) * 3);
    this.K = new Float32Array((N + 1) * 3);
    const { P, T, U, K } = this;
    for (let i = 0; i <= N; i++) { P[i * 3] = X[i]; P[i * 3 + 1] = Z[i] - sol; P[i * 3 + 2] = Y[i]; }

    // Une rupture coupe la voie : on ne dérive jamais par-dessus.
    this.coupe = new Uint8Array(N + 1); // 1 si l'intervalle i → i+1 contient une rupture
    for (const r of ruptures) this.coupe[Math.min(N - 1, Math.floor(r / pas))] = 1;

    this.replis = this.trouverReplis();
    for (let k = 0; k < 2; k++) this.adoucir();
    this.superposer();

    const voisin = (i, sens) => {
      const j = (i + sens + N) % N;
      return this.coupe[sens > 0 ? i % N : j] ? i % N : j;
    };
    for (let i = 0; i < N; i++) {
      const a = voisin(i, -1); const b = voisin(i, 1);
      const d = [0, 1, 2].map((c) => P[b * 3 + c] - P[a * 3 + c]);
      const l = Math.hypot(...d) || 1;
      for (let c = 0; c < 3; c++) T[i * 3 + c] = d[c] / l;
    }
    const brut = [0, 1, 2].map(() => new Float32Array(N + 1));
    for (let i = 0; i < N; i++) {
      const a = voisin(i, -1); const b = voisin(i, 1);
      const l = a === i || b === i ? pas : 2 * pas;
      for (let c = 0; c < 3; c++) brut[c][i] = (T[b * 3 + c] - T[a * 3 + c]) / l;
    }
    const lisse = brut.map((k) => flou(flou(k, 5, N), 5, N));
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) K[i * 3 + c] = lisse[c][i];

    this.incliner(att);
    for (const tab of [P, T, U, K]) for (let c = 0; c < 3; c++) tab[N * 3 + c] = tab[c];
  }

  /**
   * Arrondit les raccords : moyenne glissante, d'autant plus large que le train passe vite.
   * Le moteur garde le tracé d'origine ; seule la voie affichée en 3D est adoucie.
   */
  adoucir() {
    const { P, V, trace: { N, pas, ruptures } } = this;
    const cumul = [0, 1, 2].map((c) => {
      const s = new Float64Array(3 * N + 1);
      for (let i = 0; i < 3 * N; i++) s[i + 1] = s[i] + P[(i % N) * 3 + c];
      return s;
    });
    for (let i = 0; i < N; i++) {
      let demi = Math.round((1.2 + V[i] * 0.24) / pas);
      for (const r of ruptures) {
        const d = Math.abs(i - r / pas);
        demi = Math.min(demi, Math.max(0, Math.floor(Math.min(d, N - d)) - 1));
      }
      for (let c = 0; c < 3; c++) P[i * 3 + c] = (cumul[c][i + N + demi + 1] - cumul[c][i + N - demi]) / (2 * demi + 1);
    }
    for (let c = 0; c < 3; c++) P[N * 3 + c] = P[c];
  }

  /**
   * Au bout d'une rampe, le train revient par la voie qu'il vient de prendre. Renvoie, pour chaque
   * rampe, le numéro de l'échantillon du sommet et la longueur commune à l'aller et au retour.
   */
  trouverReplis() {
    const { P, trace: { N, pas, ruptures, plateaux } } = this;
    return ruptures.filter((r) => !plateaux.some((p) => p.s === r)).map((r) => {
      let n = 0;
      const x = r / pas;
      const ecart = (k) => { // écart entre l'aller et le retour, à k pas du sommet
        const a = [0, 1, 2].map((c) => this.lire(P, (x - k) * pas, [0, 0, 0])[c]);
        const b = this.lire(P, (x + k) * pas, [0, 0, 0]);
        return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      };
      while (x - n - 1 > 0 && x + n + 1 < N && ecart(n + 1) < 0.35) n++;
      return { s: r, x, n };
    });
  }

  /** Une seule voie pour l'aller et le retour : le retour reprend exactement les points de l'aller. */
  superposer() {
    const { P, trace: { pas } } = this;
    for (const { x, n } of this.replis) {
      for (let i = Math.ceil(x + 0.01); i <= x + n; i++) {
        const a = this.lire(P, (2 * x - i) * pas, [0, 0, 0]);
        const k = Math.min(1, (x + n - i) / 10); // raccord en douceur là où les deux voies se séparent
        for (let c = 0; c < 3; c++) P[i * 3 + c] += (a[c] - P[i * 3 + c]) * k;
      }
    }
  }

  /** Calcule le « haut » de la voiture : vertical, penché dans les virages, transporté dans les boucles. */
  incliner(att) {
    const { trace, P, T, U, K, V } = this;
    const { N, pas } = trace;
    const max = ((att.devers ?? 72) * Math.PI) / 180;
    const ax = new Float32Array(N + 1); const az = new Float32Array(N + 1);
    for (let i = 0; i < N; i++) { const v2 = V[i] * V[i]; ax[i] = K[i * 3] * v2; az[i] = K[i * 3 + 2] * v2; }
    const Ax = flou(ax, 10, N); const Az = flou(az, 10, N);

    const zones = Array.from({ length: N }, (_, i) => zoneEn(trace, i * pas));
    const u = [0, 1, 0];
    const cible = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      const t = [T[i * 3], T[i * 3 + 1], T[i * 3 + 2]];
      redresser(u, t); // transport : le haut suit la voie sans tourner autour d'elle
      const z = zones[i];
      const sortie = i && zones[i - 1];
      // Une demi-vrille laisse le train à l'envers : la suite du parcours part de là.
      if (sortie && sortie !== z && tournee(sortie)) tourner(u, t, (tournee(sortie) * Math.PI) / 180);
      if (!z.suivi) {
        // Dévers : la voiture se penche pour que la force ressentie reste sous le siège.
        const a = Math.hypot(Ax[i], Az[i]);
        const b = Math.min(max, Math.atan((a / G) * 0.92));
        const k = a > 1e-4 ? Math.sin(b) / a : 0;
        cible[0] = Ax[i] * k; cible[1] = Math.cos(b); cible[2] = Az[i] * k;
        redresser(cible, t);
        const vertical = 1 - t[1] * t[1]; // sur une pente verticale, « droit » ne veut plus rien dire
        const poids = Math.min(1, vertical / 0.35);
        const angle = Math.atan2(triple(t, u, cible), u[0] * cible[0] + u[1] * cible[1] + u[2] * cible[2]);
        const roulis = Math.max(-0.075, Math.min(0.075, angle * (1 - Math.exp(-pas / 4.5)))) * poids;
        tourner(u, t, roulis);
      }
      U[i * 3] = u[0]; U[i * 3 + 1] = u[1]; U[i * 3 + 2] = u[2];
    }
    // Vrilles : la voie s'enroule autour de la trajectoire des passagers.
    for (let i = 0; i < N; i++) {
      const z = zones[i];
      if (!z.vrille) continue;
      const t = [T[i * 3], T[i * 3 + 1], T[i * 3 + 2]];
      const h = [U[i * 3], U[i * 3 + 1], U[i * 3 + 2]];
      const avant = [...h];
      tourner(h, t, angleVrille(z, i * pas));
      const rayon = tournee(z) ? 0 : RAYON_VRILLE; // une demi-vrille se fait sur place
      for (let c = 0; c < 3; c++) {
        U[i * 3 + c] = h[c];
        P[i * 3 + c] += (avant[c] - h[c]) * rayon;
      }
    }
  }

  /** Sens de la voiture par rapport à la marche au point s : 1, ou -1 en marche arrière. */
  face(s) {
    let f = 1;
    this.trace.ruptures.forEach((r, j) => { if (s > r + 0.001) f = this.faces[j]; });
    return f;
  }

  lire(tab, s, sortie) {
    const f = s / this.trace.pas;
    const i = Math.min(this.trace.N - 1, f | 0);
    let k = f - i;
    if (this.coupe[i]) { // ne pas mélanger les deux côtés d'une rupture
      const r = this.trace.ruptures.find((x) => Math.min(this.trace.N - 1, Math.floor(x / this.trace.pas)) === i);
      k = s > r ? 1 : 0;
    }
    const a = i * 3; const b = a + 3;
    for (let c = 0; c < 3; c++) sortie[c] = tab[a + c] + (tab[b + c] - tab[a + c]) * k;
    return sortie;
  }

  /**
   * Repère d'un point du train, à « d » mètres du centre vers le nez.
   * Remplit sortie.p (position), sortie.t (vers le nez) et sortie.u (haut).
   */
  point(s, d, pivot, sortie) {
    const { trace } = this;
    const sm = ((s % trace.L) + trace.L) % trace.L;
    const { p, t, u } = sortie;
    const face = this.face(sm);
    for (let j = 0; j < trace.ruptures.length; j++) {
      const r = trace.ruptures[j];
      const versAvant = r - sm;
      if (Math.abs(versAvant) > Math.abs(d) + 0.6) continue;
      const pivote = pivot > 0 && Math.abs(versAvant) < 0.3;
      const marche = d * face; // décalage dans le sens de la marche
      if (!pivote && !(versAvant >= 0 ? marche > versAvant : marche < versAvant)) continue;
      const avant = sm <= r + 0.001;
      this.lire(this.P, avant ? r - 0.01 : r + 0.01, p);
      this.lire(this.T, avant ? r - 0.01 : r + 0.01, t);
      this.lire(this.U, avant ? r - 0.01 : r + 0.01, u);
      if (pivote) { // plateau tournant : le train tourne autour de son centre
        const apres = this.lire(this.T, r + 0.01, [0, 0, 0]);
        const f0 = j ? this.faces[j - 1] : 1; const f1 = this.faces[j];
        const a0 = Math.atan2(t[2] * f0, t[0] * f0);
        let da = Math.atan2(apres[2] * f1, apres[0] * f1) - a0;
        if (da > Math.PI) da -= 2 * Math.PI;
        if (da < -Math.PI) da += 2 * Math.PI;
        const a = a0 + da * lisser(pivot);
        t[0] = Math.cos(a); t[1] = 0; t[2] = Math.sin(a);
        u[0] = 0; u[1] = 1; u[2] = 0;
        for (let c = 0; c < 3; c++) p[c] += t[c] * d;
        return sortie;
      }
      // Au-delà de la rupture, la voiture reste dans le prolongement du train.
      for (let c = 0; c < 3; c++) { p[c] += t[c] * (marche - versAvant); t[c] *= face; }
      return sortie;
    }
    let q = (sm + d * face) % trace.L;
    if (q < 0) q += trace.L;
    this.lire(this.P, q, p); this.lire(this.T, q, t); this.lire(this.U, q, u);
    if (face < 0) for (let c = 0; c < 3; c++) t[c] = -t[c];
    return sortie;
  }

  /** Force ressentie dans l'axe du siège, en g, pour une vitesse donnée. */
  pesanteur(s, v) {
    const sm = ((s % this.trace.L) + this.trace.L) % this.trace.L;
    const u = this.lire(this.U, sm, [0, 0, 0]);
    const k = this.lire(this.K, sm, [0, 0, 0]);
    const v2 = (v * v) / G;
    return u[0] * k[0] * v2 + u[1] * (1 + k[1] * v2) + u[2] * k[2] * v2;
  }
}

export const nouveauRepere = () => ({ p: [0, 0, 0], t: [1, 0, 0], u: [0, 1, 0] });

/** Rend u perpendiculaire à t et de longueur 1. */
function redresser(u, t) {
  const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2];
  for (let c = 0; c < 3; c++) u[c] -= t[c] * d;
  const l = Math.hypot(u[0], u[1], u[2]) || 1;
  for (let c = 0; c < 3; c++) u[c] /= l;
}

/** t · (a × b) */
function triple(t, a, b) {
  return t[0] * (a[1] * b[2] - a[2] * b[1]) + t[1] * (a[2] * b[0] - a[0] * b[2]) + t[2] * (a[0] * b[1] - a[1] * b[0]);
}

/** Fait tourner u, perpendiculaire à t, de « angle » autour de t. */
function tourner(u, t, angle) {
  const c = Math.cos(angle); const s = Math.sin(angle);
  const x = t[1] * u[2] - t[2] * u[1]; const y = t[2] * u[0] - t[0] * u[2]; const z = t[0] * u[1] - t[1] * u[0];
  u[0] = u[0] * c + x * s; u[1] = u[1] * c + y * s; u[2] = u[2] * c + z * s;
}
