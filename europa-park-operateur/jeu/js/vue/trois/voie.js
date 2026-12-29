// La voie en 3D : rails, traverses, poteaux, charpente en bois, chaîne de lift, moteurs et canaux.
//
// Chaque poteau, chaque poutre et chaque passerelle est vérifié avant d'être posé (voir passage.js) :
// s'il gêne un train, on le déplace, et sinon on s'en passe.
import { Modele, rgb, assombrir, alea, eclairer } from './geo.js';
import { nouveauRepere } from '../../moteur/reperes.js';
import { ici, BATI, CHEMIN, EAU } from '../terrain.js';

const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Point placé à (droite, haut) d'un repère de voie. */
export function decaler(f, d, h) {
  return [f.p[0] + f.d[0] * d + f.u[0] * h, f.p[1] + f.d[1] * d + f.u[1] * h, f.p[2] + f.d[2] * d + f.u[2] * h];
}

/** Repères réguliers le long de la voie, de s0 à s1. Une rupture en termine la suite. */
export function jalons(reperes, s0, s1, pas) {
  const suites = [[]];
  const bornes = [s0, ...reperes.trace.ruptures.filter((r) => r > s0 && r < s1), s1];
  for (let j = 0; j + 1 < bornes.length; j++) {
    const a = bornes[j] + (j ? 0.02 : 0); const b = bornes[j + 1] - (j + 2 < bornes.length ? 0.02 : 0);
    const n = Math.max(1, Math.round((b - a) / pas));
    const suite = j ? [] : suites[0];
    if (j) suites.push(suite);
    for (let i = 0; i <= n; i++) suite.push(repereEn(reperes, a + ((b - a) * i) / n));
  }
  return suites;
}

export function repereEn(reperes, s) {
  const f = nouveauRepere();
  const L = reperes.trace.L;
  const q = Math.max(0, Math.min(L - 1e-4, s));
  reperes.lire(reperes.P, q, f.p); reperes.lire(reperes.T, q, f.t); reperes.lire(reperes.U, q, f.u);
  f.d = croix(f.t, f.u);
  f.s = q;
  return f;
}

/** Forme de la voie, d'après le constructeur de chaque circuit. Hauteurs par rapport au plan des rails. */
const VOIES = {
  acier: { ecart: 0.55, rail: 0.075, epine: { y: -0.6, r: 0.2 }, traverse: 1.1, poteau: 0.32, portee: 9 }, // Mack récent : deux rails et une poutre
  treillis: { ecart: 0.55, rail: 0.075, epine: { y: -0.66, r: 0.12 }, traverse: 0.9, treillis: true, poteau: 0.3, portee: 11 }, // Blue Fire : trois tubes reliés en zigzag
  geant: { ecart: 0.62, rail: 0.1, epine: { y: -0.72, r: 0.34, carre: true }, traverse: 1.5, poteau: 0.46, portee: 17 }, // B&M : poutre caisson
  echelle: { ecart: 0.5, rail: 0.085, traverse: 0.85, poteau: 0.24, portee: 7 }, // Mack ancien : deux tubes et des traverses, comme une échelle
  bois: { ecart: 0.6, rail: 0, traverse: 0.95, bois: true },
  suspendu: { ecart: 0.35, rail: 0.07, epine: { y: 0.48, r: 0.24 }, traverse: 1.2, poteau: 0.24, portee: 8, potence: true },
  bateau: { ecart: 0.8, rail: 0.1, traverse: 1.1, poteau: 0.3, portee: 8 },
};
const TYPE_VOIE = {
  voltron: 'acier', 'silver-star': 'geant', eurosat: 'echelle', 'blue-fire': 'treillis', wodan: 'bois', arthur: 'suspendu', 'euro-mir': 'echelle',
};
export const voieDe = (att) => VOIES[TYPE_VOIE[att.id] ?? (att.vehicule === 'bateau' ? 'bateau' : 'acier')];

/** Longueur de rail au-delà du sommet d'une rampe : la moitié avant du train y monte. */
const DEPASSEMENT = 2;

/**
 * Morceaux de voie fixe d'une zone. On retire ce qui serait dessiné deux fois (le retour d'une rampe)
 * et ce qui tourne avec un plateau.
 */
function morceaux(reperes, z) {
  const { P, replis, trace: { pas, plateaux } } = reperes;
  const cache = (i) => replis.some(({ x, n }) => i > x + 0.01 && i <= x + n - 1)
    || plateaux.some((p) => Math.hypot(P[i * 3] - p.x, P[i * 3 + 2] - p.y) < p.rayon);
  const liste = [];
  let s0 = null;
  const fin = Math.floor(z.s1 / pas);
  for (let i = Math.ceil(z.s0 / pas); i <= fin; i++) {
    if (cache(i)) { if (s0 !== null && i * pas - pas - s0 > 0.3) liste.push([s0, (i - 1) * pas]); s0 = null; } else if (s0 === null) s0 = i === Math.ceil(z.s0 / pas) ? z.s0 : i * pas;
  }
  if (s0 !== null && z.s1 - s0 > 0.3) liste.push([s0, z.s1]);
  for (const { s } of replis) for (const m of liste) if (m[0] < s && m[1] > s) m[1] = s - 0.01;
  return liste;
}

/** Suite de repères réguliers sur un morceau, prolongée tout droit au sommet d'une rampe. */
function suiteEn(reperes, [s0, s1], pas, att) {
  const n = Math.max(1, Math.round((s1 - s0) / pas));
  const suite = [];
  for (let i = 0; i <= n; i++) suite.push(repereEn(reperes, s0 + ((s1 - s0) * i) / n));
  if (reperes.replis.some(({ s }) => Math.abs(s - s1) < 0.1)) {
    const f = suite[suite.length - 1];
    for (let d = pas; d <= att.longueurTrain / 2 + DEPASSEMENT; d += pas) suite.push({ ...f, p: f.p.map((v, c) => v + f.t[c] * d) });
  }
  return suite;
}

/**
 * Construit la voie dans « m » (acier mat), « b » (acier brillant) et « eau ».
 * lumiere(s) : éclairage du décor intérieur au point s, ou null en plein air.
 * passage : contrôle du passage des trains ; occupe(x, y, z) : vrai sur le quai et sur le chemin des visiteurs.
 */
export function construireVoie({ att, reperes, m, b, eau, lumiere, passage, occupe = () => false, sansPoteau = () => false, interdit = () => false, styleCanal, pieds = [] }) {
  const v = voieDe(att);
  const { trace } = reperes;
  const o = { att, reperes, v, m, b, eau, lumiere, passage, occupe, sansPoteau, interdit, pieds };
  const seches = [];
  for (const z of trace.zones) {
    if (z.t === 'eau' || (att.vehicule === 'bateau' && ['gare', 'debarquement'].includes(z.t))) { canal(o, z, styleCanal); continue; }
    for (const mo of morceaux(reperes, z)) {
      const suite = suiteEn(reperes, mo, 1, att);
      if (v.bois) railsBois(o, suite, z); else railsAcier(o, suite);
      equiper(o, z, mo);
      seches.push([z, mo]);
    }
  }
  if (v.bois) return charpente(o, seches);
  return poteaux(o, seches);
}

function teinter(couleur, lumiere, suite) {
  const c = rgb(couleur);
  return suite.map((f) => { const l = lumiere(f.s); return l ? [c[0] * l[0], c[1] * l[1], c[2] * l[2]] : c; });
}

function tube(m, suite, d, h, r, cotes, couleurs) {
  const anneaux = suite.map((f) => Array.from({ length: cotes }, (_, i) => {
    const a = (i / cotes) * Math.PI * 2 + Math.PI / cotes;
    return decaler(f, d + Math.cos(a) * r, h + Math.sin(a) * r);
  }));
  m.nappe(anneaux, { ferme: true, lisse: true, couleurs });
}

/** Deux rails, leur poutre et leurs traverses, le long d'une suite de repères. Sert aussi aux plateaux tournants. */
export function railsAcier({ att, v, m, b, lumiere }, suite) {
  const cRail = teinter(att.rail, lumiere, suite);
  const cEpine = teinter(att.couleur, lumiere, suite);
  for (const d of [-v.ecart, v.ecart]) tube(b, suite, d, -0.08, v.rail, 6, cRail);
  if (v.epine) {
    const { y, r, carre } = v.epine;
    if (carre) {
      const an = suite.map((f) => [[r, y - r], [r, y + r], [-r, y + r], [-r, y - r]].map(([d, h]) => decaler(f, d, h)));
      m.nappe(an, { ferme: true, couleurs: cEpine });
      const f = suite[suite.length - 1]; m.c = cEpine[suite.length - 1]; const c = an[suite.length - 1]; m.quad(c[0], c[1], c[2], c[3]).quad(c[3], c[2], c[1], c[0]); void f;
    } else tube(m, suite, 0, y, r, 8, cEpine);
  }
  const long = suite.length - 1;
  const n = Math.max(1, Math.round(long / v.traverse));
  const en = (u) => { const k = Math.min(suite.length - 1, Math.max(0, u * long)); const i = Math.min(suite.length - 2, Math.floor(k)); const q = k - i; const a = suite[i]; const c = suite[i + 1] ?? a; const mel = (x, y) => x.map((w, j) => w + (y[j] - w) * q); return { p: mel(a.p, c.p), d: mel(a.d, c.d), u: mel(a.u, c.u), t: a.t, i }; };
  for (let i = 0; i < n; i++) {
    const f = en((i + 0.5) / n);
    m.c = cRail[f.i];
    if (v.treillis) { // zigzag : chaque rail est relié à la poutre par des diagonales
      const g = en((i + 1) / n); const e = en(i / n);
      for (const s of [-1, 1]) {
        m.poutre(decaler(e, v.ecart * s, -0.1), decaler(f, 0, v.epine.y), 0.04, 4);
        m.poutre(decaler(f, 0, v.epine.y), decaler(g, v.ecart * s, -0.1), 0.04, 4);
      }
      m.poutre(decaler(e, -v.ecart, -0.1), decaler(e, v.ecart, -0.1), 0.04, 4);
      continue;
    }
    if (!v.epine) { // échelle : une traverse sous les deux tubes
      m.poutre(decaler(f, -v.ecart - 0.06, -0.2), decaler(f, v.ecart + 0.06, -0.2), 0.055, 4);
      for (const s of [-1, 1]) m.poutre(decaler(f, v.ecart * s, -0.2), decaler(f, v.ecart * s, -0.08), 0.045, 4);
      continue;
    }
    const { y } = v.epine;
    m.poutre(decaler(f, -v.ecart, -0.1), decaler(f, 0, y * 0.78), 0.055, 4);
    m.poutre(decaler(f, 0, y * 0.78), decaler(f, v.ecart, -0.1), 0.055, 4);
    m.poutre(decaler(f, -v.ecart, -0.12), decaler(f, v.ecart, -0.12), 0.045, 4);
  }
}

/** Voie en bois : longrines empilées, bande d'acier, passerelle et garde-corps. */
function railsBois({ att, v, m, b, lumiere, passage }, suite, z) {
  const c1 = teinter('#8d8070', lumiere, suite); const c2 = teinter('#6f6354', lumiere, suite); const acier = teinter('#9aa3a6', lumiere, suite);
  for (const s of [-1, 1]) {
    const d = v.ecart * s;
    const profil = (x0, x1, y0, y1) => suite.map((f) => [[x1, y0], [x1, y1], [x0, y1], [x0, y0]].map(([x, y]) => decaler(f, d + x, y)));
    m.nappe(profil(-0.12, 0.12, -0.5, -0.12), { ferme: true, couleurs: c2 });
    m.nappe(profil(-0.2, 0.2, -0.14, -0.05), { ferme: true, couleurs: c1 });
    b.nappe(profil(-0.09, 0.09, -0.05, -0.02), { ferme: true, couleurs: acier });
  }
  suite.forEach((f, i) => { m.c = c2[i]; m.poutre(decaler(f, -0.95, -0.56), decaler(f, 0.95, -0.56), 0.09, 4); });
  if (z.t === 'gare') return;
  // Passerelles d'entretien, juste en dehors du passage des trains.
  const d0 = att.gabarit.l + 0.2;
  const propre = (i) => (j) => Math.abs(j * passage.gabarit.pas - suite[i].s) < 9;
  for (const s of [-1, 1]) {
    for (let i = 0; i + 1 < suite.length; i++) {
      const [f, g] = [suite[i], suite[i + 1]];
      const pt = (q, d, h) => decaler(q, (d0 + d) * s, h);
      if (passage.gabarit.coupe(pt(f, 0.3, 0), pt(g, 0.3, 0), 0.5, 0.1, propre(i)) || passage.voisins.some((a) => a.coupe(pt(f, 0.3, 0), pt(g, 0.3, 0), 0.5, 0.1))) continue;
      m.c = c2[i];
      m.poutre(decaler(f, 0.9 * s, -0.56), pt(f, 0.62, -0.56), 0.08, 4);
      m.c = c1[i];
      const [a, b2, c, e] = [pt(f, 0, -0.5), pt(f, 0.55, -0.5), pt(g, 0.55, -0.5), pt(g, 0, -0.5)];
      m.quad(a, b2, c, e).quad(e, c, b2, a);
      m.poutre(pt(f, 0.6, 0.45), pt(g, 0.6, 0.45), 0.05, 4);
      if (i % 2 === 0) m.poutre(pt(f, 0.6, -0.56), pt(f, 0.6, 0.45), 0.05, 4);
    }
  }
}

/** Chaîne de lift, moteurs de lancement, freins, roues de transport, et passerelles le long des lifts et des freins. */
function equiper({ att, reperes, v, m, b, lumiere, passage, occupe }, z, mo) {
  const ajouter = (pas, f) => { const suite = suiteEn(reperes, [mo[0] + 0.3, Math.max(mo[0] + 0.5, mo[1] - 0.3)], pas, { longueurTrain: -9 }); suite.forEach((q, i) => f(q, i, suite)); };
  const pave = (q, d, h, l, e, p, couleur) => { // petite boîte dans le repère de la voie
    const c = rgb(couleur); const lu = lumiere(q.s);
    m.c = lu ? [c[0] * lu[0], c[1] * lu[1], c[2] * lu[2]] : c;
    const o = decaler(q, d, h);
    const a = [o[0] - (q.t[0] * p) / 2, o[1] - (q.t[1] * p) / 2, o[2] - (q.t[2] * p) / 2];
    const an = [0, 1].map((k) => [[l / 2, -e / 2], [l / 2, e / 2], [-l / 2, e / 2], [-l / 2, -e / 2]].map(([x, y]) => [0, 1, 2].map((i) => a[i] + q.t[i] * p * k + q.d[i] * x + q.u[i] * y)));
    m.nappe(an, { ferme: true });
    m.quad(an[0][0], an[0][3], an[0][2], an[0][1]);
    m.quad(an[1][0], an[1][1], an[1][2], an[1][3]);
  };
  const y0 = v.potence ? 0.2 : -0.12;
  /** Passerelle le long de la voie, en dehors du passage des trains ; interrompue là où elle gênerait. */
  const passerelle = (couleur, garde) => {
    const suite = suiteEn(reperes, mo, 1.5, { longueurTrain: -9 });
    const teintes = teinter(couleur, lumiere, suite); const gardes = teinter(garde, lumiere, suite);
    const cote = [1, -1].find((s) => !suite.some((f, i) => i + 1 < suite.length && gene(f, suite[i + 1], s))) ?? 1;
    function gene(f, g, s) {
      const d = (att.gabarit.l + 0.6) * s;
      for (const h of [-0.4, 0.7]) {
        const [a, c] = [decaler(f, d, h), decaler(g, d, h)];
        if (passage.gabarit.coupe(a, c, 0.45, 0.1, (j) => Math.abs(j * passage.gabarit.pas - f.s) < 9) || passage.voisins.some((q) => q.coupe(a, c, 0.45, 0.1)) || occupe(...a) || occupe(...c)) return true;
      }
      return false;
    }
    for (let i = 0; i + 1 < suite.length; i++) {
      const [f, g] = [suite[i], suite[i + 1]];
      if (Math.abs(f.t[1]) > 0.92 || f.u[1] < 0.3 || gene(f, g, cote)) continue;
      const pt = (q, d, h) => decaler(q, (att.gabarit.l + 0.12 + d) * cote, h);
      m.c = teintes[i];
      const c = [pt(f, 0, -0.4), pt(f, 0.8, -0.4), pt(g, 0.8, -0.4), pt(g, 0, -0.4)];
      m.quad(...c).quad(c[3], c[2], c[1], c[0]);
      m.poutre(decaler(f, 0.3 * cote, -0.5), pt(f, 0.8, -0.45), 0.05, 4);
      m.c = gardes[i];
      m.poutre(pt(f, 0.8, -0.45), pt(f, 0.8, 0.65), 0.03, 4).poutre(pt(f, 0.8, 0.65), pt(g, 0.8, 0.65), 0.035, 4).poutre(pt(f, 0.8, 0.15), pt(g, 0.8, 0.15), 0.025, 4);
    }
  };
  if (z.t === 'lift') {
    const suite = suiteEn(reperes, mo, 1, { longueurTrain: -9 });
    m.nappe(suite.map((f) => [[0.11, y0 - 0.06], [0.11, y0 + 0.02], [-0.11, y0 + 0.02], [-0.11, y0 - 0.06]].map(([d, h]) => decaler(f, d, h))), { ferme: true, couleurs: teinter('#4a4f50', lumiere, suite) });
    if (!v.bois && !v.potence) passerelle(...({ atlantica: ['#3fb0ad', '#2f9c9a'], poseidon: ['#4a6fa8', '#2f4f86'] }[att.id] ?? ['#a9b1b2', '#8f999b']));
  } else if (z.t === 'lsm') {
    ajouter(1.5, (q, i) => { for (const s of [-1, 1]) pave(q, 0.2 * s, y0 + 0.04, 0.1, 0.26, 1.25, i % 2 ? '#d8dcdc' : '#c3c9ca'); });
  } else if (z.t === 'frein') {
    ajouter(1.4, (q) => { for (const s of [-1, 1]) pave(q, 0.16 * s, y0 + 0.03, 0.07, 0.2, 1.1, '#b8893a'); });
    if (!v.bois && !v.potence) passerelle(...({ 'blue-fire': ['#5f9fd0', '#3f86c4'], atlantica: ['#3fb0ad', '#2f9c9a'] }[att.id] ?? ['#a3abac', '#8f999b']));
  } else if (['transport', 'gare', 'debarquement'].includes(z.t) && !v.potence) {
    ajouter(2.2, (q) => pave(q, 0, y0 - 0.04, 0.24, 0.2, 0.5, '#2b2f31'));
  }
}

/** Couleur des poteaux de chaque circuit. */
const POTEAUX = {
  voltron: '#7a4a31', 'silver-star': '#cfd5d8', eurosat: '#3a3440', 'blue-fire': '#dfe3e4', arthur: '#2f5236', 'euro-mir': '#d5dee6',
  poseidon: '#dcdfda', atlantica: '#2f9c9a',
};

/**
 * Les poteaux. Pour chacun, on essaie d'abord la colonne droite sous la voie, puis de part et d'autre avec
 * un bras, puis un peu plus loin le long de la voie. On garde la première solution qui ne gêne personne.
 * Renvoie la liste des endroits restés sans appui.
 */
function poteaux({ att, reperes, v, m, lumiere, passage, occupe, sansPoteau, interdit, pieds }, seches) {
  const { gabarit, voisins } = passage;
  const manques = [];
  const L = reperes.trace.L;
  /** Vrai si cette barre gêne : le reste du circuit, un voisin, ou au-dessus des rails de cet endroit-ci. */
  const gene = (a, b, r, s) => {
    const pres = (i) => { const d = Math.abs(i * gabarit.pas - s); return Math.min(d, L - d) < 5; };
    return gabarit.coupe(a, b, r, 0.2, pres) || (v.potence ? gabarit.coupe(a, b, 0, 0.06, (i) => !pres(i)) : gabarit.coupe(a, b, 0, 0.06 + r * 0.7, (i) => !pres(i), (v.epine ? -0.1 : -0.12) + r * 0.7))
      || voisins.some((g) => g.coupe(a, b, r, 0.2)) || barre(a, b);
  };
  const barre = (a, b) => { const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.8)); for (let k = 0; k <= n; k++) if (interdit(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n)) return true; return false; };
  /** Le pied : ni sur le quai, ni sur le chemin des visiteurs ; de préférence hors des allées et des maisons. */
  const pied = (x, z, haut, strict) => {
    for (let y = 0.2; y < Math.min(haut, 12); y += 1.2) for (const [a, b] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (occupe(x + a, y, z + b)) return false;
    return !strict || !(ici(x, z) & (BATI | CHEMIN));
  };
  for (const [zone, [s0, s1]] of seches) {
    const n = Math.max(1, Math.round((s1 - s0) / v.portee));
    if (s1 - s0 < 2) continue;
    for (let j = 0; j < n; j++) {
      const s = s0 + ((j + 0.5) / n) * (s1 - s0);
      let pose = null;
      const large = (s1 - s0) / n / 2;
      const glisser = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9].map((k) => k * large);
      let bas = false;
      for (const strict of [true, false]) {
        for (const d of glisser) {
          const f = repereEn(reperes, Math.max(s0 + 0.2, Math.min(s1 - 0.2, s + d)));
          if (sansPoteau(f)) { bas = true; break; }
          const r = solution(f, strict);
          if (r === 'sol') { bas = true; break; }
          if (r) { pose = [f, r]; break; }
        }
        if (pose || bas) break;
      }
      if (bas) continue;
      if (!pose) { manques.push({ s, zone: zone.nom }); continue; }
      dessiner(...pose);
    }
  }
  return manques;

  /** Barres qui portent la voie à cet endroit : [a, b, rayon], ou null si rien ne convient. */
  function solution(f, strict) {
    const yAttache = v.epine ? v.epine.y : -0.24;
    const attache = decaler(f, 0, yAttache);
    if (attache[1] < 0.5) return 'sol';
    const hz = Math.hypot(f.t[0], f.t[2]);
    const cote = hz > 0.2 ? [-f.t[2] / hz, f.t[0] / hz] : (() => { const l = Math.hypot(f.u[0], f.u[2]) || 1; return [-f.u[0] / l, -f.u[2] / l]; })();
    const droite = f.u[1] > 0.5 && !v.potence;
    const g = att.gabarit.l + 0.5;
    const r = v.poteau * (attache[1] > 24 ? 1.35 : attache[1] > 12 ? 1.1 : 0.9);
    const essais = [];
    const H = attache[1];
    if (droite) {
      const tete = decaler(f, 0, yAttache - (v.epine ? v.epine.r * 0.5 : 0));
      const traverse = v.epine ? [] : [[decaler(f, -v.ecart, -0.26), decaler(f, v.ecart, -0.26), 0.09]];
      const pt = (k) => [tete[0] + cote[0] * k, 0, tete[2] + cote[1] * k];
      if (H > (v === VOIES.geant ? 14 : 18)) { // chevalet en A
        const e = Math.min(H * 0.2, 9);
        for (const [a, b] of [[e, -e], [e * 0.6, -e * 0.6], [e, -e * 0.4], [e * 0.4, -e]]) essais.push([[pt(a), tete, r], [pt(b), tete, r], ...traverse]);
      }
      if (H > 7 && v === VOIES.treillis) for (const e of [H * 0.16, -H * 0.16]) essais.push([[pt(0), tete, r], [pt(e), decaler(f, 0, yAttache - 0.4), r * 0.8]]); // jambe inclinée
      essais.push([[pt(0), tete, r], ...traverse]);
      for (const e of [0.12, -0.12, 0.25, -0.25]) essais.push([[pt(H * e), tete, r], ...traverse]); // colonne penchée
    }
    for (const l of [g + 0.3, -(g + 0.3), g + 1.2, -(g + 1.2), g + 2.6, -(g + 2.6), g + 4.4, -(g + 4.4)]) { // colonne à côté, avec un bras
      const haut = Math.max(0.6, droite ? H - Math.min(H * 0.5, Math.abs(l) * 0.5) : H + (v.potence ? 0.25 : 0));
      const x = attache[0] + cote[0] * l; const z = attache[2] + cote[1] * l;
      essais.push([[[x, 0, z], [x, haut, z], r], [[x, haut - r * 0.4, z], attache, r * 0.8], ...(v.epine ? [] : [[decaler(f, -v.ecart, -0.26), decaler(f, v.ecart, -0.26), 0.09]])]);
    }
    return essais.find((barres) => barres.every(([a, b, q]) => (a[1] > 0.01 || pied(a[0], a[2], Math.max(a[1], b[1]), strict)) && !gene(a, b, q, f.s))) ?? null;
  }

  function dessiner(f, barres) {
    const lu = lumiere(f.s);
    const teinte = rgb(POTEAUX[att.id] ?? '#c3cbcd');
    m.c = lu ? teinte.map((c, i) => c * lu[i]) : teinte;
    for (const [a, b, r] of barres) m.poutre(a, b, r, r > 0.2 ? 10 : 6, a[1] < 0.01 ? r * 0.86 : r);
    for (const [a, , r] of barres) if (a[1] < 0.01) pieds.push([a[0], a[2], r]);
    for (const [a, , r] of barres) if (a[1] < 0.01 && !(ici(a[0], a[2]) & EAU)) m.couleur('#a8a294', lu ? 0.12 : 1).cylindre(a[0], 0, a[2], r * 2, r * 1.8, 0.25, 10);
    // Entretoises des grands chevalets
    const jambes = barres.filter(([a]) => a[1] < 0.01);
    if (jambes.length === 2 && f.p[1] > 16) {
      m.c = lu ? teinte.map((c, i) => c * lu[i]) : teinte;
      for (const k of [0.35, 0.68]) {
        const [a, b] = jambes.map(([p, q]) => p.map((w, c) => w + (q[c] - w) * k));
        if (!gene(a, b, 0.14, f.s)) m.poutre(a, b, 0.14, 6);
      }
    }
  }
}

/** La charpente de Wodan : chevalets de bois tous les trois mètres, lisses et croix de Saint-André. */
function charpente({ att, reperes, m, passage, occupe, sansPoteau, interdit, lumiere, pieds }, seches) {
  const { gabarit, voisins } = passage;
  const h = alea(2);
  const c1 = '#857766'; const c2 = '#6d6152'; const c3 = '#978a78';
  const L = reperes.trace.L;
  const manques = [];
  const gene = (a, b, s) => {
    const pres = (i) => { const d = Math.abs(i * gabarit.pas - s); return Math.min(d, L - d) < 5; };
    if (gabarit.coupe(a, b, 0.15, 0.18, pres) || gabarit.coupe(a, b, 0.05, 0.02, (i) => !pres(i), -0.3) || voisins.some((g) => g.coupe(a, b, 0.15, 0.18))) return true;
    for (let k = 0; k <= 6; k++) if (interdit(a[0] + ((b[0] - a[0]) * k) / 6, a[1] + ((b[1] - a[1]) * k) / 6, a[2] + ((b[2] - a[2]) * k) / 6)) return true;
    for (let k = 0; k <= 4; k++) if (occupe(a[0] + ((b[0] - a[0]) * k) / 4, a[1] + ((b[1] - a[1]) * k) / 4, a[2] + ((b[2] - a[2]) * k) / 4)) return true;
    return false;
  };
  const poser = (a, b, r, cotes, s, couleur) => {
    if (gene(a, b, s)) return false;
    const lu = lumiere(s); const c = rgb(couleur);
    m.c = lu ? c.map((x, i) => x * lu[i]) : c;
    m.poutre(a, b, r, cotes);
    return true;
  };
  const demi = att.gabarit.l + 0.5;
  for (const [, [s0, s1]] of seches) {
    let avant = null;
    const n = Math.max(1, Math.round((s1 - s0) / 3.1));
    for (let j = 0; j <= n; j++) {
      const s = Math.min(s1, s0 + ((s1 - s0) * j) / n);
      const f = repereEn(reperes, s);
      const hautG = decaler(f, -demi, -0.6); const hautD = decaler(f, demi, -0.6);
      if (Math.min(hautG[1], hautD[1]) < 0.5 || sansPoteau(f)) { avant = null; continue; }
      const hz = Math.hypot(f.t[0], f.t[2]) || 1;
      const cote = [-f.t[2] / hz, f.t[0] / hz];
      const pied = (p, sens, y) => { const e = (p[1] - y) * 0.085 * sens; return [p[0] + cote[0] * e, y, p[2] + cote[1] * e]; };
      const etage = 3.4;
      const chevalet = { g: [], d: [] };
      let porte = 0;
      for (const [nom, p, sens] of [['g', hautG, -1], ['d', hautD, 1]]) {
        const couleur = h() < 0.5 ? c1 : c3;
        for (let y = p[1]; y > 0.05; y -= etage) { // montant, interrompu là où passe une autre voie
          const a = pied(p, sens, y); const b = pied(p, sens, Math.max(0, y - etage));
          chevalet[nom].push(a);
          if (poser(b, a, 0.13, 4, s, couleur)) porte++;
        }
        chevalet[nom].push(pied(p, sens, 0));
        const bas = pied(p, sens, 0); pieds.push([bas[0], bas[2], 0.15]);
      }
      if (!poser(hautG, hautD, 0.11, 4, s, c2)) m.couleur(c2);
      if (!porte) manques.push({ s });
      const k = Math.min(chevalet.g.length, chevalet.d.length);
      for (let i = 0; i < k; i++) {
        const a = chevalet.g[i]; const b = chevalet.d[i];
        if (i && a[1] > 0.5) poser(a, b, 0.085, 4, s, c2);
        if (i + 1 < k) { if (i % 2) poser(a, chevalet.d[i + 1], 0.07, 4, s, c2); else poser(b, chevalet.g[i + 1], 0.07, 4, s, c2); }
        if (!avant || !i || !avant.g[i] || !avant.d[i]) continue;
        if (a[1] > 0.5) for (const [p, q] of [[avant.g[i], a], [avant.d[i], b]]) poser(p, q, 0.075, 4, s, c1); // lisses d'un chevalet à l'autre
        const plus = [chevalet.g[i + 1], chevalet.d[i + 1]];
        if (plus[0] && i % 2 === j % 2) { poser(avant.g[i], plus[0], 0.062, 4, s, c2); if (plus[1]) poser(avant.d[i], plus[1], 0.062, 4, s, c2); }
      }
      avant = chevalet;
    }
  }
  return manques;
}

/** Canal : deux murets et la surface de l'eau. Au milieu d'un lac, ils s'effacent : on navigue sur le lac. */
function canal({ att, reperes, m, eau, lumiere, passage, sol = reperes.sol }, z, style) {
  const st = { mur: '#a99a80', bord: '#c4b699', large: att.id === 'atlantica' ? 2.6 : att.gabarit.l + 0.45, haut: 0.4, ...style };
  const L = z.bassin ?? st.large; // « bassin » : demi-largeur d'un bassin d'amerrissage
  const quai = z.t !== 'eau'; // le long du quai, les dalles servent de murs
  const { gabarit } = passage;
  for (const suite of jalons(reperes, z.s0, z.s1, 1.5)) {
    const n = suite.length;
    const large = (i) => { // le canal s'évase et se resserre aux deux bouts d'un bassin
      if (!z.bassin) return st.large;
      const u = Math.min(1, i / 2.5, (n - 1 - i) / 3);
      return st.large + (L - st.large) * u;
    };
    const plat = suite.map((f) => { const h = Math.hypot(f.t[0], f.t[2]) || 1; return { ...f, u: [0, 1, 0], d: [-f.t[2] / h, 0, f.t[0] / h] }; });
    const cMur = teinter(st.mur, lumiere, suite); const cBord = teinter(st.bord, lumiere, suite);
    const surLac = (p) => (ici(p[0], p[2]) & EAU) !== 0;
    const point = (i, d, s, y) => { const p = decaler(plat[i], (large(i) + d) * s, 0); return [p[0], y === null ? -0.05 : p[1] + y, p[2]]; };
    for (let i = 0; i + 1 < n; i++) {
      const bords = [point(i, 0, 1, 0), point(i, 0, -1, 0), point(i + 1, 0, 1, 0), point(i + 1, 0, -1, 0)];
      if (!(bords.every(surLac) && Math.abs(bords[0][1] + sol - 1) < 0.35)) eau.nappe([[bords[0], bords[1]], [bords[2], bords[3]]], {});
      if (quai) continue;
      for (const s of [-1, 1]) {
        const milieu = point(i, 1.4, s, 0); const autre = point(i + 1, 1.4, s, 0);
        if (surLac(milieu) || surLac(autre)) continue;
        // Une autre partie du circuit passe-t-elle à cet endroit ?
        const pres = (k) => Math.abs(k * gabarit.pas - plat[i].s) < 8;
        if (gabarit.coupe(point(i, 0, s, 0.2), point(i + 1, 0, s, 0.2), 0.3, 0.1, pres) || gabarit.coupe(point(i, 0.5, s, 0.2), point(i + 1, 0.5, s, 0.2), 0.3, 0.1, pres)) continue;
        const sens = s > 0;
        const bande = (a, b, couleurs) => m.nappe([i, i + 1].map((k) => [point(k, a[0], s, a[1]), point(k, b[0], s, b[1])]), { couleurs: [couleurs[i], couleurs[i + 1]], retourner: !sens });
        bande([0, -0.9], [0, st.haut], cMur);
        bande([0, st.haut], [0.45, st.haut], cBord);
        bande([0.45, st.haut], [0.5, null], cMur);
      }
    }
  }
}

/** Lumière du décor intérieur en chaque point de la voie. */
export function tableLumiere(reperes, interieur, lampes, ambiante) {
  const { P, trace: { N, pas } } = reperes;
  const t = new Array(N + 1).fill(null);
  for (let i = 0; i <= N; i++) {
    const [x, y, z] = [P[i * 3], P[i * 3 + 1] + 0.6, P[i * 3 + 2]];
    if (interieur(x, y, z, i * pas)) t[i] = eclairer(lampes, rgb(ambiante), x, y, z);
  }
  return (s) => t[Math.max(0, Math.min(N, Math.round(s / pas)))];
}

export { assombrir };
