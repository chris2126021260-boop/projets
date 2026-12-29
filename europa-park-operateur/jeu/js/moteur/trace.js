// Géométrie : transforme les points d'une attraction en circuit fermé mesuré en mètres.
//
// Le circuit est « déplié » : l'abscisse s augmente toujours, même quand le train repart en sens
// inverse (plateau tournant, rampe de rebroussement). Le moteur n'a donc qu'une seule dimension à
// gérer, et deux trains ne peuvent jamais se croiser.

const PAS = 0.5; // un échantillon tous les 50 cm

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Points de tous les tronçons mis bout à bout. Le 4e élément 'X' marque une rupture de direction. */
function rassembler(attraction) {
  const points = [attraction.depart];
  const zones = attraction.zones.map((z) => {
    const i0 = points.length - 1;
    points.push(...z.pts);
    return { ...z, i0, i1: points.length - 1 };
  });
  points.pop(); // le dernier point est le point de départ
  return { points, zones };
}

/** Pentes de l'altitude aux points : interpolation monotone, donc aucune bosse parasite. */
function pentes(P, corde) {
  const n = P.length;
  return P.map((p, i) => {
    const a = (i - 1 + n) % n;
    const avant = (p[2] - P[a][2]) / corde[a];
    const apres = (P[(i + 1) % n][2] - p[2]) / corde[i];
    if (p[3] === 'X') return { avant, apres };
    const m = avant * apres <= 0 ? 0 : (2 * avant * apres) / (avant + apres);
    return { avant: m, apres: m };
  });
}

/** Un point de la spline de Catmull-Rom (à nœuds centripètes) entre p1 et p2, en plan. */
function plan(p0, p1, p2, p3, u) {
  const noeud = (a, b) => Math.max(1e-3, Math.sqrt(distance(a, b)));
  const t1 = noeud(p0, p1);
  const t2 = t1 + noeud(p1, p2);
  const t3 = t2 + noeud(p2, p3);
  const t = t1 + u * (t2 - t1);
  const mel = (a, b, ta, tb) => {
    const k = (t - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const A1 = mel(p0, p1, 0, t1);
  const A2 = mel(p1, p2, t1, t2);
  const A3 = mel(p2, p3, t2, t3);
  return mel(mel(A1, A2, 0, t2), mel(A2, A3, t1, t3), t1, t2);
}

const miroir = (centre, p) => [2 * centre[0] - p[0], 2 * centre[1] - p[1], 2 * centre[2] - p[2]];

/** Échantillonne le circuit pour une échelle horizontale donnée ; le quai, lui, ne bouge pas. */
function echantillonner(points, echelle) {
  const [ox, oy] = points[0];
  const P = points.map((p) => [ox + (p[0] - ox) * echelle, oy + (p[1] - oy) * echelle, p[2], p[3]]);
  const n = P.length;
  const corde = P.map((p, i) => Math.max(1e-3, distance(p, P[(i + 1) % n])));
  const m = pentes(P, corde);
  const ech = []; // [x, y, z]
  const debut = []; // indice de l'échantillon de chaque point
  for (let i = 0; i < n; i++) {
    const p1 = P[i];
    const p2 = P[(i + 1) % n];
    const p0 = p1[3] === 'X' ? miroir(p1, p2) : P[(i - 1 + n) % n];
    const p3 = p2[3] === 'X' ? miroir(p2, p1) : P[(i + 2) % n];
    const N = Math.max(4, Math.ceil(corde[i] / 0.4));
    debut.push(ech.length);
    for (let j = 0; j < N; j++) {
      const u = j / N;
      const [x, y] = plan(p0, p1, p2, p3, u);
      const u2 = u * u;
      const u3 = u2 * u;
      const z = (2 * u3 - 3 * u2 + 1) * p1[2] + (u3 - 2 * u2 + u) * corde[i] * m[i].apres
        + (3 * u2 - 2 * u3) * p2[2] + (u3 - u2) * corde[i] * m[(i + 1) % n].avant;
      ech.push([x, y, z]);
    }
  }
  const cumul = [0];
  for (let k = 0; k < ech.length; k++) cumul.push(cumul[k] + distance(ech[k], ech[(k + 1) % ech.length]));
  return { ech, debut, cumul, longueur: cumul[ech.length] };
}

/**
 * Construit le circuit. L'échelle horizontale est ajustée pour que la longueur soit la vraie ;
 * les altitudes, elles, ne bougent pas.
 */
export function construireTrace(attraction) {
  const { points, zones } = rassembler(attraction);
  let bas = 0.4;
  let haut = 2.5;
  let r;
  for (let k = 0; k < 18; k++) {
    const milieu = (bas + haut) / 2;
    r = echantillonner(points, milieu);
    if (r.longueur > attraction.longueur) haut = milieu; else bas = milieu;
  }
  const { ech, debut, cumul } = r;
  const L = r.longueur;

  // Échantillonnage régulier : la position se lit ensuite directement par indice.
  const N = Math.round(L / PAS);
  const pas = L / N;
  const X = new Float32Array(N + 1);
  const Y = new Float32Array(N + 1);
  const Z = new Float32Array(N + 1);
  for (let i = 0, k = 0; i <= N; i++) {
    const s = Math.min(i * pas, L - 1e-6);
    while (cumul[k + 1] <= s) k++;
    const a = ech[k];
    const b = ech[(k + 1) % ech.length];
    const f = (s - cumul[k]) / (cumul[k + 1] - cumul[k]);
    X[i] = a[0] + (b[0] - a[0]) * f;
    Y[i] = a[1] + (b[1] - a[1]) * f;
    Z[i] = a[2] + (b[2] - a[2]) * f;
  }

  const sPoint = (i) => (i >= points.length ? L : cumul[debut[i]]);
  const ruptures = points.flatMap((p, i) => (p[3] === 'X' ? [sPoint(i)] : []));

  const trace = {
    L, N, pas, X, Y, Z, ruptures, echelle: bas, origine: points[0],
    zones: zones.map(({ pts, i0, i1, ...z }) => ({ ...z, s0: sPoint(i0), s1: sPoint(i1) })),
  };
  // Les plateaux tournants : leur centre, et le rayon de la voie qui tourne avec le train.
  trace.plateaux = trace.zones.filter((z) => z.t === 'plateau').map((z) => {
    const s = ruptures.find((r) => r > z.s0 && r < z.s1);
    const [x, y, h] = position(trace, s);
    const rayon = z.rayon ?? 7;
    let degage = s + rayon; // dernier passage sur le plateau : le train peut y revenir après une rampe
    for (let q = s; q < Math.min(L, s + 250); q += pas) {
      const k = Math.round(q / pas);
      if (Math.hypot(X[k] - x, Y[k] - y) < rayon + 0.5 && Math.abs(Z[k] - h) < 2) degage = q;
    }
    return { zone: z, s, x, y, h, rayon, degage };
  });
  trace.blocs = decouperBlocs(trace);
  trace.boite = boite(trace);
  return trace;
}

/** Une zone qui porte un nom de bloc en ouvre un nouveau ; « decoupe: n » la coupe en n blocs égaux. */
function decouperBlocs(trace) {
  const blocs = [];
  for (const z of trace.zones) {
    if (z.bloc) {
      const n = z.decoupe || 1;
      for (let i = 0; i < n; i++) {
        if (blocs.length) blocs[blocs.length - 1].s1 = z.s0 + ((z.s1 - z.s0) * i) / n;
        blocs.push({ nom: n > 1 ? `${z.bloc} ${i + 1}` : z.bloc, decoupe: n > 1, s0: z.s0 + ((z.s1 - z.s0) * i) / n });
      }
    }
    // La dernière zone d'un bloc est celle où un train peut y être retenu.
    blocs[blocs.length - 1].fin = z;
  }
  blocs[blocs.length - 1].s1 = trace.L;
  // Un bloc issu d'une découpe se termine dans la zone découpée elle-même.
  for (const b of blocs) b.fin = zoneEn(trace, b.s1 - 0.01);
  return blocs.map((b, i) => ({ ...b, i }));
}

export function zoneEn(trace, s) {
  s = ((s % trace.L) + trace.L) % trace.L;
  for (const z of trace.zones) if (s < z.s1) return z;
  return trace.zones[trace.zones.length - 1];
}

/** Position au point s (circuit fermé). Écrit dans « sortie » pour ne rien allouer à chaque image. */
export function position(trace, s, sortie = [0, 0, 0]) {
  s = ((s % trace.L) + trace.L) % trace.L;
  const f = s / trace.pas;
  const i = Math.min(trace.N - 1, f | 0);
  const k = f - i;
  sortie[0] = trace.X[i] + (trace.X[i + 1] - trace.X[i]) * k;
  sortie[1] = trace.Y[i] + (trace.Y[i + 1] - trace.Y[i]) * k;
  sortie[2] = trace.Z[i] + (trace.Z[i + 1] - trace.Z[i]) * k;
  return sortie;
}

export function altitude(trace, s) {
  s = ((s % trace.L) + trace.L) % trace.L;
  const f = s / trace.pas;
  const i = Math.min(trace.N - 1, f | 0);
  return trace.Z[i] + (trace.Z[i + 1] - trace.Z[i]) * (f - i);
}

const A = [0, 0, 0];
const B = [0, 0, 0];

/**
 * Position d'une voiture placée à « decalage » mètres du centre du train.
 * Près d'une rupture (plateau, bout de rampe), la voiture reste dans le prolongement du train :
 * elle ne tourne pas le coin avant lui. « rotation » (0 à 1) fait pivoter le train sur le plateau.
 */
export function positionVoiture(trace, s, decalage, rotation, sortie = [0, 0, 0]) {
  const sm = ((s % trace.L) + trace.L) % trace.L;
  for (const r of trace.ruptures) {
    const versAvant = r - sm;
    if (Math.abs(versAvant) > Math.abs(decalage) + 0.01) continue;
    const avantRupture = sm <= r + 0.001;
    const pivote = Math.abs(versAvant) < 0.3 && rotation > 0;
    // Direction du tronçon où se trouve le centre du train.
    direction(trace, r, avantRupture ? -1 : 1, A);
    if (pivote) {
      direction(trace, r, 1, B);
      const a0 = Math.atan2(A[1], A[0]);
      let da = Math.atan2(B[1], B[0]) - a0;
      if (da > Math.PI) da -= 2 * Math.PI;
      if (da < -Math.PI) da += 2 * Math.PI;
      const a = a0 + da * rotation;
      A[0] = Math.cos(a); A[1] = Math.sin(a); A[2] = 0;
    }
    if (!pivote && Math.sign(decalage) !== Math.sign(versAvant || 1)) continue;
    position(trace, r, sortie);
    const reste = decalage - versAvant;
    sortie[0] += A[0] * reste; sortie[1] += A[1] * reste; sortie[2] += A[2] * reste;
    return sortie;
  }
  return position(trace, sm + decalage, sortie);
}

/** Tangente (dans le sens de la marche) juste avant (cote = -1) ou juste après (cote = 1) le point s. */
function direction(trace, s, cote, sortie) {
  const p = position(trace, cote < 0 ? s - 2.2 : s + 0.2, [0, 0, 0]);
  const q = position(trace, cote < 0 ? s - 0.2 : s + 2.2, [0, 0, 0]);
  const d = distance(p, q) || 1;
  for (let i = 0; i < 3; i++) sortie[i] = (q[i] - p[i]) / d;
}

function boite({ X, Y, Z }) {
  const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
  for (let i = 0; i < X.length; i++) {
    b.x0 = Math.min(b.x0, X[i]); b.x1 = Math.max(b.x1, X[i]);
    b.y0 = Math.min(b.y0, Y[i]); b.y1 = Math.max(b.y1, Y[i]);
    b.z0 = Math.min(b.z0, Z[i]); b.z1 = Math.max(b.z1, Z[i]);
  }
  return b;
}
