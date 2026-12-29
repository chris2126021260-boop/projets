// La voie en 3D : rails, traverses, poteaux, charpente en bois, chaîne de lift, moteurs et canaux.
import { Modele, rgb, assombrir, alea, eclairer } from './geo.js';
import { nouveauRepere } from '../../moteur/reperes.js';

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

/** Forme de la voie selon l'attraction. */
const VOIES = {
  acier: { ecart: 0.55, rail: 0.075, epine: { y: -0.62, r: 0.2 }, traverse: 1.1, poteau: 0.34, portee: 11 },
  geant: { ecart: 0.62, rail: 0.1, epine: { y: -0.72, r: 0.36, carre: true }, traverse: 1.5, poteau: 0.5, portee: 17 },
  bois: { ecart: 0.6, rail: 0, traverse: 0.95, bois: true },
  suspendu: { ecart: 0.35, rail: 0.07, epine: { y: 0.48, r: 0.26 }, traverse: 1.2, poteau: 0.3, portee: 9, potence: true },
  bateau: { ecart: 0.85, rail: 0.09, epine: { y: -0.6, r: 0.18 }, traverse: 1.3, poteau: 0.38, portee: 10 },
};
export const voieDe = (att) => VOIES[{ 'silver-star': 'geant', wodan: 'bois', arthur: 'suspendu' }[att.id] ?? (att.vehicule === 'bateau' ? 'bateau' : 'acier')];

/**
 * Construit la voie dans « m » (acier mat), « b » (acier brillant) et « eau ».
 * lumiere(s) : éclairage du décor intérieur au point s, ou null en plein air.
 */
export function construireVoie({ att, trace, reperes, m, b, eau, lumiere, sansPoteau, allee, styleCanal }) {
  const v = voieDe(att);
  const fr = [];
  for (const z of trace.zones) {
    if (z.t === 'eau' || (att.vehicule === 'bateau' && z.t === 'gare')) { canal({ att, reperes, z, m, eau, lumiere, style: styleCanal }); continue; }
    fr.push(z);
  }
  for (const z of fr) {
    for (const suite of jalons(reperes, z.s0, z.s1, 1)) {
      if (v.bois) railsBois(suite, v, m, b, lumiere);
      else railsAcier(suite, v, att, m, b, lumiere);
    }
    equiper(z, v, att, reperes, m, b, lumiere);
  }
  if (v.bois) charpente({ att, trace, reperes, m, sansPoteau });
  else poteaux({ att, trace, reperes, v, m, sansPoteau, allee, lumiere, zones: fr });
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

function railsAcier(suite, v, att, m, b, lumiere) {
  const cRail = teinter(att.rail, lumiere, suite);
  for (const d of [-v.ecart, v.ecart]) tube(b, suite, d, -0.08, v.rail, 5, cRail);
  if (v.epine) {
    const { y, r, carre } = v.epine;
    if (carre) {
      const an = suite.map((f) => [[r, y - r], [r, y + r], [-r, y + r], [-r, y - r]].map(([d, h]) => decaler(f, d, h)));
      m.nappe(an, { ferme: true, couleurs: cRail });
    } else tube(m, suite, 0, y, r, 6, cRail);
  }
  // Traverses : un V qui relie les deux rails à la poutre.
  const long = suite[suite.length - 1].s - suite[0].s;
  const n = Math.max(1, Math.round(long / v.traverse));
  for (let i = 0; i < n; i++) {
    const k = Math.min(suite.length - 1, Math.round(((i + 0.5) / n) * (suite.length - 1)));
    const f = suite[k];
    m.c = cRail[k];
    const y = v.epine ? v.epine.y : -0.3;
    m.poutre(decaler(f, -v.ecart, -0.1), decaler(f, 0, y * 0.72), 0.055, 3);
    m.poutre(decaler(f, 0, y * 0.72), decaler(f, v.ecart, -0.1), 0.055, 3);
    m.poutre(decaler(f, -v.ecart, -0.12), decaler(f, v.ecart, -0.12), 0.045, 3);
  }
}

/** Voie en bois : longrines empilées, bande d'acier, passerelle et garde-corps. */
function railsBois(suite, v, m, b, lumiere) {
  const c1 = teinter('#b08a58', lumiere, suite); const c2 = teinter('#8f6c42', lumiere, suite); const acier = teinter('#9aa3a6', lumiere, suite);
  for (const s of [-1, 1]) {
    const d = v.ecart * s;
    const profil = (x0, x1, y0, y1) => suite.map((f) => [[x1, y0], [x1, y1], [x0, y1], [x0, y0]].map(([x, y]) => decaler(f, d + x, y)));
    m.nappe(profil(-0.12, 0.12, -0.5, -0.12), { ferme: true, couleurs: c2 });
    m.nappe(profil(-0.2, 0.2, -0.14, -0.05), { ferme: true, couleurs: c1 });
    b.nappe(profil(-0.09, 0.09, -0.05, -0.02), { ferme: true, couleurs: acier });
    const dp = 1.25 * s; // passerelle
    m.nappe(suite.map((f) => [[dp + 0.3, -0.62], [dp + 0.3, -0.55], [dp - 0.3, -0.55], [dp - 0.3, -0.62]].map(([x, y]) => decaler(f, x, y))), { ferme: true, couleurs: c1 });
    m.nappe(suite.map((f) => [[dp + 0.34, 0.42], [dp + 0.34, 0.5], [dp + 0.28, 0.5], [dp + 0.28, 0.42]].map(([x, y]) => decaler(f, x, y))), { ferme: true, couleurs: c1 });
  }
  suite.forEach((f, i) => {
    m.c = c2[i];
    m.poutre(decaler(f, -1.7, -0.58), decaler(f, 1.7, -0.58), 0.1, 4);
    if (i % 2 === 0) for (const s of [-1, 1]) m.poutre(decaler(f, 1.56 * s, -0.6), decaler(f, 1.56 * s, 0.5), 0.05, 4);
  });
}

/** Chaîne de lift, moteurs de lancement, freins, roues de transport. */
function equiper(z, v, att, reperes, m, b, lumiere) {
  const ajouter = (pas, f) => { for (const suite of jalons(reperes, z.s0 + 0.4, z.s1 - 0.4, pas)) suite.forEach((q, i) => f(q, i, suite)); };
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
  if (z.t === 'lift') {
    for (const suite of jalons(reperes, z.s0, z.s1, 1)) {
      m.nappe(suite.map((f) => [[0.11, y0 - 0.06], [0.11, y0 + 0.02], [-0.11, y0 + 0.02], [-0.11, y0 - 0.06]].map(([d, h]) => decaler(f, d, h))), { ferme: true, couleurs: teinter('#4a4f50', lumiere, suite) });
    }
    if (!v.bois) ajouter(1.6, (q, i, suite) => { // escalier d'évacuation et garde-corps
      if (Math.abs(q.t[1]) > 0.97 || att.id === 'eurosat' || att.id === 'euro-mir') return;
      pave(q, 1.35, -0.45, 0.7, 0.06, 1.5, '#a9b1b2');
      const suivant = suite[i + 1];
      m.poutre(decaler(q, 1.68, -0.45), decaler(q, 1.68, 0.55), 0.03, 3);
      if (suivant) m.poutre(decaler(q, 1.68, 0.55), decaler(suivant, 1.68, 0.55), 0.035, 3);
      m.poutre(decaler(q, 0.4, -0.5), decaler(q, 1.6, -0.5), 0.05, 3);
    });
  } else if (z.t === 'lsm') {
    ajouter(1.5, (q, i) => { for (const s of [-1, 1]) pave(q, 0.2 * s, y0 + 0.06, 0.1, 0.3, 1.25, i % 2 ? '#d8dcdc' : '#c3c9ca'); });
  } else if (z.t === 'frein') {
    ajouter(1.4, (q) => { for (const s of [-1, 1]) pave(q, 0.16 * s, y0 + 0.05, 0.07, 0.22, 1.1, '#b8893a'); });
    if (!v.bois && !v.potence) ajouter(2, (q, i, suite) => { // passerelle de contrôle le long des freins
      if (lumiere(q.s) && att.id === 'eurosat') return;
      pave(q, 1.45, -0.35, 0.8, 0.06, 2, '#a3abac');
      m.poutre(decaler(q, 1.82, -0.35), decaler(q, 1.82, 0.7), 0.03, 3);
      if (suite[i + 1]) m.poutre(decaler(q, 1.82, 0.7), decaler(suite[i + 1], 1.82, 0.7), 0.035, 3);
    });
  } else if (['transport', 'gare', 'debarquement'].includes(z.t) && !v.potence) {
    ajouter(2.2, (q) => pave(q, 0, y0 - 0.02, 0.24, 0.2, 0.5, '#2b2f31'));
  }
}

/** Poteaux : une colonne sous la voie, déportée quand la voie est à l'envers ou que la place est prise. Jamais dans l'allée d'entrée. */
function poteaux({ att, trace, reperes, v, m, sansPoteau, allee, lumiere, zones }) {
  const { P, trace: { N, pas } } = reperes;
  const gene = (x, z, y, i0) => { // une autre partie du circuit passe-t-elle ici, plus bas ?
    if (allee?.(x, z)) return true;
    for (let i = 0; i < N; i += 3) {
      if (Math.abs(i - i0) < 7 || Math.abs(i - i0) > N - 7) continue;
      const dx = P[i * 3] - x; const dz = P[i * 3 + 2] - z;
      if (dx * dx + dz * dz < 6.2 && P[i * 3 + 1] < y + 3) return true;
    }
    return false;
  };
  const gris = '#c3cbcd';
  for (const z of zones) {
    const n = Math.max(1, Math.round((z.s1 - z.s0) / v.portee));
    for (let j = 0; j < n; j++) {
      const s = z.s0 + ((j + 0.5) / n) * (z.s1 - z.s0);
      const f = repereEn(reperes, s);
      if (sansPoteau && sansPoteau(f)) continue;
      const bas = v.epine ? v.epine.y : -0.4;
      const attache = decaler(f, 0, bas);
      if (attache[1] < 0.6) continue;
      const envers = v.potence || f.u[1] < 0.45;
      const lateraux = envers ? [2.6, -2.6, 3.6, -3.6, 5, -5] : [0, 1.8, -1.8, 3, -3, 4.4, -4.4];
      const hz = Math.hypot(f.t[0], f.t[2]);
      const cote = hz > 0.15 ? [-f.t[2] / hz, f.t[0] / hz] : [f.u[0], f.u[2]];
      for (const l of lateraux) {
        const x = attache[0] + cote[0] * l; const zz = attache[2] + cote[1] * l;
        if (gene(x, zz, attache[1], Math.round(s / pas))) continue;
        const haut = envers ? attache[1] + 0.4 : attache[1] - Math.abs(l) * 0.35;
        const r = v.poteau * (haut > 22 ? 1.3 : 1);
        const lu = lumiere(f.s);
        const teinte = rgb(att.id === 'arthur' ? '#6d7f4a' : gris);
        m.c = lu ? teinte.map((c, i) => c * lu[i]) : teinte;
        m.poutre([x, 0, zz], [x, haut, zz], r * 1.1, 8, r * 0.85);
        if (l) m.poutre([x, haut - 0.1, zz], attache, r * 0.75, 6);
        else m.poutre([x, haut - 0.05, zz], decaler(f, 0, bas * 0.5), r * 0.7, 6);
        if (haut > 26 && !l) { // jambe de force des très grands poteaux
          m.poutre([x + cote[0] * haut * 0.22, 0, zz + cote[1] * haut * 0.22], [x, haut * 0.86, zz], r * 0.8, 6);
        }
        m.couleur('#a8a294', lu ? 0.12 : 1).pose(x, 0, zz, r * 4.4, 0.35, r * 4.4);
        break;
      }
    }
  }
}

/** La charpente de Wodan : chevalets tous les trois mètres, lisses et croix de Saint-André. */
function charpente({ trace, reperes, m, sansPoteau }) {
  const { P, trace: { N } } = reperes;
  const h = alea(2);
  const c1 = '#a9854f'; const c2 = '#8d6c40'; const c3 = '#bd9861';
  const passe = (x, z, y0, y1, i0) => { // vrai si un train passe à cet endroit
    for (let i = 0; i < N; i += 3) {
      if (Math.abs(i - i0) < 9 || Math.abs(i - i0) > N - 9) continue;
      const y = P[i * 3 + 1];
      if (y1 < y - 1.1 || y0 > y + 2.9) continue;
      const dx = P[i * 3] - x; const dz = P[i * 3 + 2] - z;
      if (dx * dx + dz * dz < 5.2) return true;
    }
    return false;
  };
  let avant = null;
  for (let s = 0; s < trace.L - 1; s += 3.1) {
    const f = repereEn(reperes, s);
    const i0 = Math.round(s / trace.pas);
    const hautG = decaler(f, -1.7, -0.62); const hautD = decaler(f, 1.7, -0.62);
    if (Math.min(hautG[1], hautD[1]) < 0.8 || (sansPoteau && sansPoteau(f))) { avant = null; continue; }
    const hz = Math.hypot(f.t[0], f.t[2]) || 1;
    const cote = [-f.t[2] / hz, f.t[0] / hz];
    const pied = (p, sens, y) => { const e = (p[1] - y) * 0.085 * sens; return [p[0] + cote[0] * e, y, p[2] + cote[1] * e]; };
    const pas = 3.6;
    const chevalet = { g: [], d: [] };
    for (const [nom, p, sens] of [['g', hautG, -1], ['d', hautD, 1]]) {
      m.couleur(h() < 0.5 ? c1 : c3);
      for (let y = p[1]; y > 0.05; y -= pas) { // montant, interrompu là où passe une autre voie
        const a = pied(p, sens, y); const b = pied(p, sens, Math.max(0, y - pas));
        chevalet[nom].push(a);
        if (!passe((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, b[1], a[1], i0)) m.poutre(a, b, 0.13, 4);
      }
    }
    const n = Math.min(chevalet.g.length, chevalet.d.length);
    m.couleur(c2);
    for (let i = 0; i < n; i++) {
      const a = chevalet.g[i]; const b = chevalet.d[i];
      const mx = (a[0] + b[0]) / 2; const mz = (a[2] + b[2]) / 2;
      if (i && !passe(mx, mz, a[1] - 0.5, a[1] + 0.5, i0)) m.poutre(a, b, 0.09, 4);
      if (i + 1 < n && !passe(mx, mz, chevalet.g[i + 1][1], a[1], i0)) {
        if (i % 2) m.poutre(a, chevalet.d[i + 1], 0.07, 3); else m.poutre(b, chevalet.g[i + 1], 0.07, 3);
      }
      if (avant && i && avant.g[i] && avant.d[i]) { // lisses d'un chevalet à l'autre
        for (const [p, q] of [[avant.g[i], a], [avant.d[i], b]]) if (!passe((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, q[1] - 0.6, q[1] + 0.6, i0)) m.poutre(p, q, 0.08, 4);
        const bas = chevalet.g[i + 1];
        if (bas && avant.d[i] && i % 2 === Math.round(s / 3.1) % 2 && !passe((avant.g[i][0] + bas[0]) / 2, (avant.g[i][2] + bas[2]) / 2, bas[1], a[1], i0)) m.poutre(avant.g[i], bas, 0.065, 3);
      }
    }
    avant = chevalet;
  }
}

/** Canal : deux murets et la surface de l'eau. */
function canal({ att, reperes, z, m, eau, lumiere, style }) {
  const st = { mur: '#a99a80', bord: '#c4b699', large: att.id === 'atlantica' ? 2.7 : 2.1, haut: 0.5, ...style };
  const L = z.bassin ?? st.large; // « bassin » : demi-largeur d'un bassin d'amerrissage
  for (const suite of jalons(reperes, z.s0, z.s1, 1.5)) {
    const n = suite.length;
    const large = (i) => { // le canal s'évase et se resserre aux deux bouts d'un bassin
      if (!z.bassin) return st.large;
      const u = Math.min(1, i / 2.5, (n - 1 - i) / 3);
      return st.large + (L - st.large) * u;
    };
    const plat = suite.map((f) => { const h = Math.hypot(f.t[0], f.t[2]) || 1; return { ...f, u: [0, 1, 0], d: [-f.t[2] / h, 0, f.t[0] / h] }; });
    eau.nappe(plat.map((f, i) => [decaler(f, large(i), 0), decaler(f, -large(i), 0)]), { retourner: false });
    const cMur = teinter(st.mur, lumiere, suite); const cBord = teinter(st.bord, lumiere, suite);
    for (const s of [-1, 1]) {
      const coupe = (points) => plat.map((f, i) => points.map(([d, y]) => { const p = decaler(f, (large(i) + d) * s, 0); return [p[0], y === null ? -0.05 : p[1] + y, p[2]]; }));
      const sens = s > 0;
      m.nappe(coupe([[0, -0.9], [0, st.haut]]), { couleurs: cMur, retourner: !sens });
      m.nappe(coupe([[0, st.haut], [0.45, st.haut]]), { couleurs: cBord, retourner: !sens });
      m.nappe(coupe([[0.45, st.haut], [0.5, null]]), { couleurs: cMur, retourner: !sens });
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
