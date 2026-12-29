// Le terrain du parc, commun au plan et à la vue 3D : vrais bâtiments, chemins, lacs, arbres, et les quais.
import { QUARTIERS } from '../donnees/parc.js';
import * as PLAN from '../donnees/plan-parc.js';

/** Limites de la carte, en mètres. */
export const MONDE = { x0: -560, x1: 400, y0: -590, y1: 620 };

/** [x, y, x, y, …] → [[x, y], …] */
const points = (l) => { const p = []; for (let i = 0; i < l.length; i += 2) p.push([l[i], l[i + 1]]); return p; };

export const contour = points(PLAN.CONTOUR);
export const eaux = PLAN.EAUX.map(points);
export const places = PLAN.PLACES.map(points);
export const parkings = PLAN.PARKINGS.map(points);
export const chemins = PLAN.CHEMINS.map(([large, route, p]) => ({ large, route: !!route, p: points(p) }));
export const batiments = PLAN.BATIMENTS.map((b) => {
  const p = points(b.p);
  return { ...b, p, x: moyenne(p, 0), y: moyenne(p, 1), bas: Math.max(...p.map((q) => q[1])) };
});

function moyenne(p, c) { return p.reduce((s, q) => s + q[c], 0) / p.length; }

export function hasard(graine) {
  return () => {
    graine = (graine * 1664525 + 1013904223) >>> 0;
    return graine / 4294967296;
  };
}

// --- Ce qu'il y a à chaque endroit ---------------------------------------------------------------

export const EAU = 1; export const BATI = 2; export const CHEMIN = 4; export const PARKING = 8; export const BOIS = 16;
export const PARC = 32; export const VOIE = 64; export const QUAI = 128;

const LARGE = MONDE.x1 - MONDE.x0; const PROFOND = MONDE.y1 - MONDE.y0;

/** Une case par mètre carré, remplie une fois pour toutes : savoir ce qu'il y a ici devient immédiat. */
class Masque {
  constructor() { this.t = new Uint8Array(LARGE * PROFOND); }

  poser(x, y, bit) {
    const a = Math.round(x) - MONDE.x0; const b = Math.round(y) - MONDE.y0;
    if (a >= 0 && b >= 0 && a < LARGE && b < PROFOND) this.t[b * LARGE + a] |= bit;
  }

  lire(x, y) {
    const a = Math.round(x) - MONDE.x0; const b = Math.round(y) - MONDE.y0;
    return a >= 0 && b >= 0 && a < LARGE && b < PROFOND ? this.t[b * LARGE + a] : 0;
  }

  polygone(p, bit) {
    const y0 = Math.max(MONDE.y0, Math.floor(Math.min(...p.map((q) => q[1])))); const y1 = Math.min(MONDE.y1, Math.ceil(Math.max(...p.map((q) => q[1]))));
    for (let y = y0; y <= y1; y++) {
      const xs = [];
      p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(MONDE.x0, Math.ceil(xs[i])); x <= Math.min(MONDE.x1, xs[i + 1]); x++) this.poser(x, y, bit);
    }
  }

  trait(p, r, bit) {
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = [p[i], p[i + 1]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.ceil(l) || 1;
      for (let k = 0; k <= n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n; const y = a[1] + ((b[1] - a[1]) * k) / n;
        for (let u = -Math.ceil(r); u <= r; u++) for (let v = -Math.ceil(r); v <= r; v++) if (u * u + v * v <= r * r + 0.5) this.poser(x + u, y + v, bit);
      }
    }
  }
}

const masque = new Masque();
masque.polygone(contour, PARC);
for (const p of eaux) masque.polygone(p, EAU);
for (const p of places) masque.polygone(p, CHEMIN);
for (const p of parkings) masque.polygone(p, PARKING);
for (const p of PLAN.BOIS) masque.polygone(points(p), BOIS);
for (const b of batiments) masque.polygone(b.p, BATI);
for (const c of chemins) masque.trait(c.p, c.large / 2, CHEMIN);

/** Ce qu'il y a au point (x, y) : une somme de EAU, BATI, CHEMIN, PARKING, BOIS, PARC, VOIE, QUAI. */
export const ici = (x, y) => masque.lire(x, y);

/** Vrai si l'une de ces choses se trouve à moins de r mètres. */
export function autour(x, y, r, bits) {
  if (masque.lire(x, y) & bits) return true;
  const n = Math.max(6, Math.round(r * 2));
  for (let k = 1; k <= Math.ceil(r / 2); k++) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; const d = (r * k) / Math.ceil(r / 2); if (masque.lire(x + Math.cos(a) * d, y + Math.sin(a) * d) & bits) return true; }
  return false;
}

// --- Quartiers -----------------------------------------------------------------------------------

/** Le plan est découpé en cellules : chaque point appartient au quartier dont la graine est la plus proche. */
export const cellules = (() => {
  const graines = Object.entries(QUARTIERS).flatMap(([id, q]) => q.graines.map(([x, y]) => ({ id, x, y })));
  return graines.map((g) => {
    let poly = [[-900, -900], [900, -900], [900, 1000], [-900, 1000]];
    for (const h of graines) {
      if (h === g) continue;
      const nx = h.x - g.x; const ny = h.y - g.y;
      const m = (nx * (h.x + g.x) + ny * (h.y + g.y)) / 2;
      const cote = (p) => nx * p[0] + ny * p[1] - m;
      const suite = [];
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length];
        const a = cote(p); const b = cote(q);
        if (a <= 0) suite.push(p);
        if ((a <= 0) !== (b <= 0)) { const k = a / (a - b); suite.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
      });
      poly = suite;
    }
    return { ...g, poly };
  });
})();

export function quartierEn(x, y) {
  let d0 = 1e9; let id = null;
  for (const c of cellules) { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < d0) { d0 = d; id = c.id; } }
  return id;
}

// --- Circuits ------------------------------------------------------------------------------------

/** Un circuit et son quai. Les tracés sont déjà dans le repère du plan, à l'échelle un. */
export function implanter(att, trace) {
  const k = { att, trace, quai: implanterQuai(trace, att.coteQuai) };
  for (let i = 0; i < trace.N; i += 2) for (const [a, b] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) masque.poser(trace.X[i] + a, trace.Y[i] + b, VOIE);
  const q = k.quai;
  for (let u = -q.longueur / 2 - 5; u <= q.longueur / 2 + 5; u++) for (let v = -9; v <= 12; v++) masque.poser(q.centre[0] + q.dir[0] * u + q.vers[0] * v, q.centre[1] + q.dir[1] * u + q.vers[1] * v, QUAI);
  for (let u = -6; u <= 6; u++) for (let v = 10; v <= q.allee; v++) masque.poser(q.centre[0] + q.dir[0] * u + q.vers[0] * v, q.centre[1] + q.dir[1] * u + q.vers[1] * v, QUAI);
  return k;
}

/** Le quai : côté d'embarquement (« coteQuai » dans la fiche : 1 à droite du train, -1 à gauche). */
function implanterQuai(trace, cote = 1) {
  const z = trace.zones.find((x) => x.t === 'gare');
  const { X, Y, Z, pas, N } = trace;
  const i0 = Math.round(z.s0 / pas) % N; const i1 = Math.min(N, Math.round(z.s1 / pas));
  const l = Math.hypot(X[i1] - X[i0], Y[i1] - Y[i0]);
  const t = [(X[i1] - X[i0]) / l, (Y[i1] - Y[i0]) / l];
  const c = [(X[i0] + X[i1]) / 2, (Y[i0] + Y[i1]) / 2];
  const vers = [-t[1] * cote, t[0] * cote];
  return { s0: z.s0, s1: z.s1, longueur: l, centre: c, dir: t, cote, vers, z: Z[i0], allee: 20 };
}

// --- Arbres --------------------------------------------------------------------------------------

/** Les arbres relevés sur le plan, plus ceux des bois et des jardins, semés là où il n'y a rien d'autre. */
export function semerDecor() {
  const h = hasard(7);
  const arbres = [];
  const pris = new Map(); // un arbre par case de 4 m
  const poser = (x, y, r, sauf) => {
    if (ici(x, y) & sauf || autour(x, y, r * 0.75, VOIE | QUAI | BATI)) return;
    const c = `${Math.round(x / 4)},${Math.round(y / 4)}`;
    if (pris.has(c)) return;
    pris.set(c, 1);
    arbres.push({ x, y, r, ton: Math.floor(h() * 4), quartier: quartierEn(x, y) });
  };
  for (const [x, y] of points(PLAN.ARBRES)) poser(x, y, ici(x, y) & PARKING ? 2.6 + h() : 3.4 + h() * 1.8, EAU);
  for (let i = 0; i < 26000; i++) {
    const x = MONDE.x0 + h() * LARGE; const y = MONDE.y0 + h() * PROFOND;
    const c = ici(x, y);
    const densite = c & BOIS ? 0.75 : c & PARC ? 0.2 : Math.sin(x / 60) * Math.sin(y / 48) > 0.55 ? 0.35 : 0.012;
    if (h() < densite) poser(x, y, 3 + h() * 2.4, EAU | CHEMIN | PARKING | BATI);
  }
  return arbres.sort((a, b) => a.y - b.y);
}

// --- Parkings ------------------------------------------------------------------------------------

export const TEINTES_VOITURE = ['#d9dcde', '#3c4146', '#8d1f26', '#27496d', '#a9b0b4', '#1c1f22', '#5f7f5a', '#e8e4d8'];

let voitures = null;
/** Voitures garées de part et d'autre des allées goudronnées des parkings ; a : direction de la voiture. */
export function stationnement() {
  if (voitures) return voitures;
  const h = hasard(3);
  voitures = [];
  for (const v of chemins) {
    if (!v.route || v.large > 5) continue;
    for (let i = 0; i + 1 < v.p.length; i++) {
      const [a, b] = [v.p[i], v.p[i + 1]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      for (let u = 4; u < l - 4; u += 2.7) {
        for (const s of [-1, 1]) {
          const ton = Math.floor(h() * 8);
          if (h() > 0.66) continue;
          const x = a[0] + t[0] * u - t[1] * 5.4 * s; const y = a[1] + t[1] * u + t[0] * 5.4 * s;
          if (!(ici(x, y) & PARKING) || autour(x, y, 1.6, CHEMIN | EAU | BATI)) continue;
          voitures.push({ x, y, a: Math.atan2(t[0] * s, -t[1] * s), ton });
        }
      }
    }
  }
  return voitures;
}
