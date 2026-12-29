// Le terrain du parc, commun au plan et à la vue 3D : quartiers, maisons, arbres, quais.
import { QUARTIERS, CONTOUR, EMPLACEMENTS, LACS } from '../donnees/parc.js';

export function hasard(graine) {
  return () => {
    graine = (graine * 1664525 + 1013904223) >>> 0;
    return graine / 4294967296;
  };
}

/** Le plan est découpé en cellules : chaque point appartient au quartier dont la graine est la plus proche. */
function decouperQuartiers() {
  const graines = Object.entries(QUARTIERS).flatMap(([id, q]) => q.graines.map(([x, y]) => ({ id, x, y })));
  return graines.map((g) => {
    let poly = [[-200, -200, null], [1400, -200, null], [1400, 1100, null], [-200, 1100, null]];
    for (const h of graines) {
      if (h === g) continue;
      const nx = h.x - g.x; const ny = h.y - g.y;
      const m = (nx * (h.x + g.x) + ny * (h.y + g.y)) / 2;
      const cote = (p) => nx * p[0] + ny * p[1] - m;
      const suite = [];
      poly.forEach((p, i) => { // p[2] : quartier voisin le long du côté qui part de p
        const q = poly[(i + 1) % poly.length];
        const a = cote(p); const b = cote(q);
        if (a <= 0) suite.push(p);
        if ((a <= 0) !== (b <= 0)) {
          const k = a / (a - b);
          suite.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, a <= 0 ? h.id : p[2]]);
        }
      });
      poly = suite;
    }
    return { ...g, poly };
  });
}

export const cellules = decouperQuartiers();

/** Quartier d'un point, et distance approximative à l'allée la plus proche. */
export function quartierEn(x, y) {
  let d0 = 1e9; let d1 = 1e9; let id = null;
  for (const c of cellules) {
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < d0) { if (id !== c.id) d1 = d0; d0 = d; id = c.id; } else if (d < d1 && c.id !== id) d1 = d;
  }
  return [id, Math.sqrt(d1) - Math.sqrt(d0)];
}

/** Contour du parc arrondi, en une centaine de points. */
export const contour = CONTOUR.flatMap((p, i) => {
  const n = CONTOUR.length;
  const a = CONTOUR[(i - 1 + n) % n]; const b = CONTOUR[(i + 1) % n];
  const m0 = [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2]; const m1 = [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2];
  return [0, 0.17, 0.33, 0.5, 0.67, 0.83].map((u) => [0, 1].map((c) => (1 - u) ** 2 * m0[c] + 2 * u * (1 - u) * p[c] + u * u * m1[c]));
});

export function dansParc(x, y) {
  let dedans = false;
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    const [xi, yi] = contour[i]; const [xj, yj] = contour[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}

export const dansLac = (x, y, r = 0) => LACS.some(([a, b, rx, ry]) => ((x - a) / (rx + r)) ** 2 + ((y - b) / (ry + r)) ** 2 < 1);

/** Parkings, au nord, le long de Silver Star : [x, y, largeur, profondeur]. */
export const PARKINGS = [[40, -52, 250, 40], [305, -60, 300, 42]];

/**
 * Pose un circuit sur le plan : passage des coordonnées du circuit (mètres) à celles du plan, et
 * retour. Le quai y est aussi implanté : côté d'embarquement, entrée des visiteurs.
 */
export function implanter(att, trace) {
  const e = EMPLACEMENTS[att.id];
  const b = trace.boite;
  const k = { att, trace, ...e, ech: e.echelle, cos: Math.cos(e.rotation), sin: Math.sin(e.rotation), cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 };
  k.versPlan = (x, y) => {
    const dx = (x - k.cx) * k.ech; const dy = (y - k.cy) * k.ech;
    return [k.x + dx * k.cos - dy * k.sin, k.y + dx * k.sin + dy * k.cos];
  };
  k.versCircuit = (px, py) => {
    const dx = (px - k.x) / k.ech; const dy = (py - k.y) / k.ech;
    return [k.cx + dx * k.cos + dy * k.sin, k.cy - dx * k.sin + dy * k.cos];
  };
  k.quai = implanterQuai(trace, e.cote);
  return k;
}

/** Choisit le côté du quai où aucune autre partie du circuit ne passe. */
function implanterQuai(trace, impose) {
  const z = trace.zones.find((x) => x.t === 'gare');
  const { X, Y, Z, pas, N } = trace;
  const i0 = Math.round(z.s0 / pas) % N; const i1 = Math.min(N, Math.round(z.s1 / pas));
  const l = Math.hypot(X[i1] - X[i0], Y[i1] - Y[i0]);
  const t = [(X[i1] - X[i0]) / l, (Y[i1] - Y[i0]) / l];
  const c = [(X[i0] + X[i1]) / 2, (Y[i0] + Y[i1]) / 2];
  const d = [-t[1], t[0]]; // droite du train
  const gene = { 1: 0, '-1': 0 };
  for (let i = 0; i < N; i += 2) {
    const dx = X[i] - c[0]; const dy = Y[i] - c[1];
    const u = dx * t[0] + dy * t[1]; const v = dx * d[0] + dy * d[1];
    const cote = Math.sign(v);
    const a = Math.abs(v);
    if (!cote || Math.abs(u) > l / 2 + 4 || a < 1.5 || a > 34) continue;
    gene[cote] += a < 11 ? 10 : Z[i] < Z[i0] + 7 ? 1 : 0.1;
  }
  const cote = impose ?? (gene[1] <= gene[-1] ? 1 : -1);
  const vers = [d[0] * cote, d[1] * cote];
  return { s0: z.s0, s1: z.s1, longueur: l, centre: c, dir: t, cote, vers, z: Z[i0], gene: gene[cote], entree: [c[0] + vers[0] * 30, c[1] + vers[1] * 30] };
}

/** Maisons et arbres, jamais sur un circuit, un quai, une allée ou un lac. */
export function semerDecor(circuits) {
  const h = hasard(7);
  const sols = circuits.flatMap((k) => {
    const pts = [];
    for (let i = 0; i <= k.trace.N; i += 12) pts.push(k.versPlan(k.trace.X[i], k.trace.Y[i]));
    return pts;
  });
  const presCircuit = (x, y, r) => sols.some((p) => Math.abs(p[0] - x) < r && Math.abs(p[1] - y) < r);
  const presQuai = (x, y, r) => circuits.some((k) => { // le quai et le chemin qui y mène
    const q = k.quai;
    const [cx, cy] = k.versCircuit(x, y);
    const dx = cx - q.centre[0]; const dy = cy - q.centre[1];
    const u = Math.abs(dx * q.dir[0] + dy * q.dir[1]); const v = dx * q.vers[0] + dy * q.vers[1];
    return (u < q.longueur / 2 + 9 + r && v > -12 - r && v < 15 + r) || (u < 7 + r && v > 0 && v < 44 + r);
  });
  const occupe = [];
  const libre = (x, y, r) => occupe.every((o) => Math.abs(o[0] - x) > r + o[2] || Math.abs(o[1] - y) > (r + o[2]) * 0.8);
  const lisiere = (x, y) => { // dense autour du parc, puis des champs
    const d = Math.min(...CONTOUR.map((p) => Math.hypot(p[0] - x, p[1] - y)));
    return d < 120 ? 0.75 : Math.sin(x / 90) * Math.sin(y / 70) > 0.35 ? 0.7 : 0.02;
  };

  const objets = [];
  for (let i = 0; i < 2600 && objets.length < 260; i++) {
    const x = h() * 1200; const y = h() * 860;
    const [id, marge] = quartierEn(x, y);
    const q = QUARTIERS[id];
    if (!dansParc(x, y) || marge < 26 || q.boisee || presCircuit(x, y, 17) || dansLac(x, y, 10) || presQuai(x, y, 8) || !libre(x, y, 11)) continue;
    occupe.push([x, y, 10]);
    objets.push({ t: 'maison', x, y, l: 12 + h() * 9, h: 6 + h() * 5, toit: q.toit, quartier: id });
  }
  for (let i = 0; i < 9000; i++) {
    const x = -80 + h() * 1360; const y = -420 + h() * 1700;
    const interieur = dansParc(x, y);
    const [id, marge] = quartierEn(x, y);
    const densite = interieur ? (QUARTIERS[id].boisee ? 1 : 0.26) : lisiere(x, y);
    if (h() > densite || (interieur && marge < 13) || presCircuit(x, y, interieur ? 7 : 12) || dansLac(x, y, 4)) continue;
    if (!libre(x, y, 2) || presQuai(x, y, 3)) continue;
    if (!interieur && y < 30 && y > -72 && x > 20 && x < 640) continue; // parkings
    objets.push({ t: 'arbre', x, y, r: 3.2 + h() * 3, ton: Math.floor(h() * 4), quartier: id });
  }
  return objets.sort((a, b) => a.y - b.y);
}
