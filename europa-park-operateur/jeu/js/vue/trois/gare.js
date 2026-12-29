// Le quai : dalles, toit, portillons, cabine de l'opérateur, et les visiteurs qui attendent.
import { alea } from './geo.js';
import { ENGINS } from './vehicules.js';

/**
 * Habillage du quai par attraction. « halle » : le quai est dans un bâtiment dessiné par le décor,
 * il n'a donc pas de toit à lui. Les autres formes sont celles du toit.
 */
const STYLES = {
  voltron: { sol: '#5a5a5e', mur: '#d9cbb0', poutre: '#4a4440', toit: '#a8543a', bande: '#f0b51f', forme: 'halle' },
  'silver-star': { sol: '#5c6166', mur: '#22262b', poutre: '#c8302c', toit: '#c8302c', bande: '#c8302c', forme: 'halle' },
  eurosat: { sol: '#6a3a40', mur: '#8f1f2c', poutre: '#d9b24a', toit: '#8f1f2c', bande: '#e8c14a', forme: 'halle' },
  'blue-fire': { sol: '#6b5a4a', mur: '#a5342c', poutre: '#f1ede4', toit: '#4a4038', bande: '#f0b51f', forme: 'halle' },
  wodan: { sol: '#6b4c30', mur: '#6d2a20', poutre: '#8a3a28', toit: '#3c3128', bande: '#c8a13a', forme: 'halle' },
  arthur: { sol: '#6a5a38', mur: '#5a6d30', poutre: '#7a5a36', toit: '#7f9a3c', bande: '#c8a13a', forme: 'halle' },
  'euro-mir': { sol: '#565070', mur: '#3a3652', poutre: '#7f93a8', toit: '#e9edf0', bande: '#e8b23a', forme: 'halle' },
  poseidon: { sol: '#cfc5ae', mur: '#d98a4a', poutre: '#f2ede0', toit: '#c98a5c', bande: '#3f6fb0', forme: 'halle' },
  atlantica: { sol: '#8a6f4c', mur: '#d9c49a', poutre: '#6a4a2c', toit: '#b5653a', bande: '#c8a13a', forme: 'halle' },
  batavia: { sol: '#5d432e', mur: '#7a5a3a', poutre: '#5a3f28', toit: '#6d4636', bande: '#c8a13a', forme: 'halle' },
};

/** Repère du quai : u le long de la voie dans le sens de la marche, v vers le côté des visiteurs. */
export function repereQuai(k, sol, reperes) {
  const q = k.quai;
  const e = ENGINS[k.att.id];
  const y = q.z - sol;
  const plancher = y + e.plancher;
  const bord = e.large / 2 + 0.22; // du milieu de la voie au bord du quai
  const v1 = bord + PROFONDEUR; // haut de l'escalier
  const pied = v1 + marches(plancher) * 0.36; // bas de l'escalier
  return {
    ...q,
    y,
    plancher,
    bord,
    pied,
    allee: Math.max(q.allee, pied + 6),
    facade: 0, // distance du mur extérieur, côté visiteurs ; calculée avec le décor
    vers3D: (u, h, v) => [q.centre[0] + q.dir[0] * u + q.vers[0] * v, h, q.centre[1] + q.dir[1] * u + q.vers[1] * v],
    lacet: Math.atan2(-q.dir[1], q.dir[0]), // rotation qui amène x sur la voie
    /** Position (u, v) d'un point du sol dans le repère du quai. */
    local(x, z) { const dx = x - q.centre[0]; const dz = z - q.centre[1]; return [dx * q.dir[0] + dz * q.dir[1], dx * q.vers[0] + dz * q.vers[1]]; },
    /** Distance d'un point (u, v) du quai à l'axe de la voie, à l'horizontale. */
    ecart(u, v) {
      const [x, , z] = this.vers3D(u, 0, v); const { P, trace: { pas, N } } = reperes; let mieux = 1e9;
      for (let i = Math.floor((q.s0 - 8) / pas); i <= (q.s1 + 8) / pas; i++) { const k3 = (((i % N) + N) % N) * 3; mieux = Math.min(mieux, Math.hypot(P[k3] - x, P[k3 + 2] - z)); }
      return mieux;
    },
    /** Vrai si ce point est réservé aux visiteurs : dalles du quai, escaliers, chemin d'entrée. */
    occupe(x, h, z) {
      const [u, v] = this.local(x, z);
      const demi = q.longueur / 2 + 1.7;
      if (Math.abs(u) < demi && v > bord - 0.05 && v < v1 && h < plancher + 2.6) return true;
      if (Math.abs(u) < demi && v < -bord + 0.05 && v > -(bord + SORTIE) && h < plancher + 2.6) return true;
      if (Math.abs(u) < 3 && v >= v1 && v < this.allee) { const sol = Math.max(0, plancher * (1 - (v - v1) / (pied - v1))); return h > sol - 0.6 && h < sol + 3; }
      if (Math.abs(u) < 2 && v <= -(bord + SORTIE) && v > -(bord + SORTIE + marches(plancher) * 0.36 + 2)) return h < Math.max(0, plancher * (1 + (v + bord + SORTIE) / (marches(plancher) * 0.36))) + 2.6;
      return u > demi - 1.4 && u < demi + 2.4 && v > bord + 1.4 && v < bord + 5 && h < plancher + 2.8; // cabine
    },
  };
}

const marches = (h) => Math.max(1, Math.round(h / 0.2));

const PROFONDEUR = 6.2; // quai d'embarquement
const SORTIE = 3.6; // quai opposé

/**
 * Construit le quai. Dans son repère : x le long de la voie, z = v × cote.
 * Renvoie les emplacements des portillons.
 */
export function construireQuai({ k, rq, m, b, verre, lueur, rangees, passage, plafond = 99 }) {
  const st = STYLES[k.att.id];
  const { plancher: h, bord, longueur, cote } = rq;
  const demi = longueur / 2;
  const z = (v) => v * cote;
  const boite = (mm, x, y, v, lx, ly, lv) => mm.boite(x, y, z(v), lx, ly, lv);
  const base = [rq.centre[0], 0, rq.centre[1]];
  /** Bord du quai, tranche par tranche : il recule là où la voie s'incurve. Rend [milieu, longueur, distance à l'axe]. */
  const bords = (cotes, fin) => {
    const n = Math.round((fin * 2) / 0.5); const pas = (fin * 2) / n; const suite = [];
    for (let i = 0; i < n; i++) {
      const x = -fin + (i + 0.5) * pas; let v = bord;
      while (v < bord + 2 && [-pas / 2, 0, pas / 2].some((d) => rq.ecart(x + d, v * cotes) < bord - 0.02)) v += 0.05;
      const d = suite[suite.length - 1];
      if (d && Math.abs(d[2] - v) < 0.001) { d[0] += pas / 2; d[1] += pas; } else suite.push([x, pas, v]);
    }
    return suite;
  };
  const dalle = (cotes, fond, haut) => { for (const [x, l, v] of bords(cotes, demi + 1.5)) boite(m, x, haut / 2, (cotes * (v + fond)) / 2, l, haut, fond - v); };

  m.dans(base[0], base[1], base[2], rq.lacet, () => {
    // Dalles et murs de soutènement
    m.couleur(st.sol);
    dalle(1, bord + PROFONDEUR, h);
    dalle(-1, bord + SORTIE, h);
    m.couleur(st.bande);
    for (const [x, l, v] of bords(1, demi)) boite(m, x, h + 0.006, v + 0.12, l, 0.012, 0.16);
    if (k.att.id === 'voltron') { // rayures jaunes et noires le long du tapis roulant
      m.couleur('#17191b'); for (let x = -demi; x < demi; x += 0.5) boite(m, x, h + 0.008, bord + 0.12, 0.22, 0.012, 0.17);
      m.couleur('#2a2c2f'); boite(m, 0, h + 0.007, bord + 0.5, longueur, 0.012, 0.55);
    }
    m.couleur(st.sol, 0.8); // dallage
    for (let x = -demi; x < demi; x += 1.5) boite(m, x, h + 0.004, bord + PROFONDEUR / 2, 0.04, 0.008, PROFONDEUR - 0.5);
    escalier(m, st, h, bord + PROFONDEUR, z, 5);
    const degage = (x) => { const v = bord + SORTIE; return !passage.coupe(rq.vers3D(x, h + 1.3, -v), rq.vers3D(x, 1.3, -v - marches(h) * 0.36), 1.2); }; // de quoi passer debout
    for (const x of [0, 3, -3, 5, -5, 7, -7, 9, -9]) if (Math.abs(x) < demi && degage(x) && passage.essayer([m], () => escalier(m, st, h, -(bord + SORTIE), z, 3, x), { marge: 0.1 })) break;
    toiture(m, st, { h, demi, bord, z, boite, haut: Math.min(4.6, plafond - h) });
    if (st.forme !== 'halle') {
      // Fond du quai : muret, puis ouverture au milieu pour l'entrée
      m.couleur(st.mur);
      for (const s of [-1, 1]) boite(m, s * (demi / 2 + 1.7), h + 0.55, bord + PROFONDEUR - 0.15, demi - 1.6, 1.1, 0.3);
      for (const s of [-1, 1]) boite(m, s * (demi / 2 + 1.2), h + 0.55, -(bord + SORTIE - 0.15), demi - 0.8, 1.1, 0.3);
    }
    // Barrières fixes entre les portillons
    b.dans(base[0], base[1], base[2], rq.lacet, () => {
      b.couleur('#c9d0d2');
      const v = bord + 0.75;
      const ouvertures = [...rangees].sort((p, q) => p - q);
      let x0 = -demi - 0.6;
      for (const x of [...ouvertures, demi + 1.4]) {
        const x1 = x - 0.42;
        if (x1 - x0 > 0.12) {
          for (const y of [0.95, 0.5]) b.poutre([x0, h + y, z(v)], [x1, h + y, z(v)], 0.028, 5);
        }
        for (const p of [x0, x1]) b.poutre([p, h, z(v)], [p, h + 1.05, z(v)], 0.035, 5);
        x0 = x + 0.42;
      }
      b.couleur('#a9b2b5'); // garde-corps du quai de sortie
      const vs = -(bord + 0.5);
      for (const s of [-1, 1]) for (const y of [0.95, 0.5]) b.poutre([s * 2, h + y, z(vs)], [s * (demi + 0.5), h + y, z(vs)], 0.028, 5);
    });
    cabine(m, verre, lueur, { h, x: demi + 0.4, v: bord + 3.2, z, st, base, lacet: rq.lacet });
  });
}

function escalier(m, st, h, v, z, large, x = 0) {
  const n = marches(h);
  const sens = Math.sign(v);
  m.couleur(st.sol, 1.12);
  for (let i = 0; i < n; i++) m.pose(x, 0, z(v + sens * (i + 0.5) * 0.36), large, h * (1 - (i + 1) / (n + 1)), 0.36);
  m.couleur(st.poutre);
  const fin = v + sens * n * 0.36;
  for (const s of [-1, 1]) {
    const c = x + (s * large) / 2;
    m.poutre([c, h + 0.95, z(v)], [c, 0.95, z(fin)], 0.045, 5);
    m.poutre([c, h, z(v)], [c, h + 0.95, z(v)], 0.05, 5).poutre([c, 0, z(fin)], [c, 0.95, z(fin)], 0.05, 5);
  }
}

function toiture(m, st, { h, demi, bord, z, boite, haut }) {
  if (st.forme === 'halle') return;
  const y = h + haut;
  const v0 = -(bord + SORTIE); const v1 = bord + PROFONDEUR;
  const n = Math.max(1, Math.round((demi * 2) / 13)) * 2 + 1; // nombre impair : pas de poteau dans l'axe de l'escalier
  const vm = (v0 + v1) / 2; const lv = v1 - v0;
  for (let i = 0; i <= n; i++) {
    const x = -demi + (i * demi * 2) / n;
    for (const v of [v0 + 0.5, v1 - 0.5]) {
      m.couleur(st.poutre);
      m.poutre([x, h, z(v)], [x, y, z(v)], 0.16, 8);
    }
    m.couleur(st.poutre, 0.9);
    boite(m, x, y - 0.12, vm, 0.22, 0.3, lv - 0.6);
  }
  m.couleur(st.toit);
  if (st.forme === 'aile') { // auvent relevé vers les visiteurs
    const x0 = -demi - 1.8; const x1 = demi + 1.8;
    const p = (x, v, dy) => [x, y + dy, z(v)];
    const dessus = [p(x0, v0 - 1, 0.35), p(x1, v0 - 1, 0.35), p(x1, v1 + 1.6, 1.6), p(x0, v1 + 1.6, 1.6)];
    const dessous = dessus.map(([a, c, d]) => [a, c - 0.28, d]);
    volume(m, dessous, dessus);
  } else if (st.forme === 'nappe') { // charpente spatiale : deux nappes de tubes blancs et une toile claire
    const x0 = -demi - 1.6; const x1 = demi + 1.6; const p = 1.9;
    for (let x = x0; x <= x1 + 0.01; x += p) for (let v = v0; v <= v1 + 0.01; v += p) {
      const a = [x, y, z(v)]; const c = [x + p / 2, y + 1, z(v + p / 2)];
      if (x + p <= x1 + 0.01) m.poutre(a, [x + p, y, z(v)], 0.045, 4);
      if (v + p <= v1 + 0.01) m.poutre(a, [x, y, z(v + p)], 0.045, 4);
      if (x + p > x1 || v + p > v1) continue;
      for (const q of [a, [x + p, y, z(v)], [x, y, z(v + p)], [x + p, y, z(v + p)]]) m.poutre(q, c, 0.03, 3);
      if (x + 1.5 * p < x1) m.poutre(c, [c[0] + p, c[1], c[2]], 0.045, 4);
      if (v + 1.5 * p < v1) m.poutre(c, [c[0], c[1], z(v + 1.5 * p)], 0.045, 4);
    }
    m.couleur('#dfe7ec'); boite(m, 0, y + 1.12, vm, x1 - x0, 0.1, lv + 0.6);
  } else if (st.forme === 'arc') {
    const an = [-demi - 1.2, demi + 1.2].map((x) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [x, y + Math.sin(a) * 1.8, z(vm + Math.cos(a) * (lv / 2 + 0.5))]; }));
    m.nappe(an, {}).nappe(an, { retourner: true });
    for (const x of [-demi - 1.2, demi + 1.2]) for (let i = 0; i < 10; i++) { const q = an[x < 0 ? 0 : 1]; m.couleur(st.mur).tri([x, y, z(vm)], q[i], q[i + 1]).tri([x, y, z(vm)], q[i + 1], q[i]); }
  }
}

function volume(m, bas, haut) {
  const n = bas.length;
  // Le sens de parcours dépend du côté du quai : on trace chaque face des deux côtés.
  const f = (a, b, c, d) => m.quad(a, b, c, d).quad(d, c, b, a);
  f(...haut); f(...bas);
  for (let i = 0; i < n; i++) f(bas[i], bas[(i + 1) % n], haut[(i + 1) % n], haut[i]);
}

/** La cabine vitrée de l'opérateur, au bout du quai, côté départ. */
function cabine(m, verre, lueur, { h, x, v, z, st, base, lacet }) {
  m.couleur('#59646a').pose(x, 0, z(v), 3.2, h, 3);
  m.couleur(st.mur).pose(x, h, z(v), 3, 0.95, 2.8);
  m.couleur('#3a4246').pose(x, h + 2.5, z(v), 3.3, 0.2, 3.1);
  for (const a of [-1.45, 1.45]) for (const c of [-1.35, 1.35]) m.couleur('#3a4246').pose(x + a, h + 0.95, z(v + c), 0.1, 1.6, 0.1);
  m.couleur('#8b9698').pose(x - 0.7, h + 0.95, z(v), 0.6, 0.12, 2);
  verre.dans(base[0], base[1], base[2], lacet, () => verre.couleur([1, 1, 1]).pose(x, h + 0.96, z(v), 2.86, 1.5, 2.66));
  lueur.dans(base[0], base[1], base[2], lacet, () => {
    lueur.couleur('#5fd39a').boite(x - 0.72, h + 1.1, z(v - 0.4), 0.1, 0.03, 0.1);
    lueur.couleur('#e04a4a').boite(x - 0.72, h + 1.1, z(v), 0.12, 0.05, 0.12);
    lueur.couleur('#f0c04a').boite(x - 0.72, h + 1.1, z(v + 0.4), 0.1, 0.03, 0.1);
  });
}

/**
 * Portique d'entrée, au bout du chemin : posé au premier endroit libre après l'escalier. Le panneau portant
 * le nom est ajouté par la scène. Renvoie sa distance à la voie, ou null s'il n'y a pas de place.
 */
export function construirePortique({ k, rq, m, libre }) {
  const st = STYLES[k.att.id];
  for (const v of [5, 4, 6, 7, 8, 3, 9, 10, 12, 14].map((d) => (rq.facade > rq.pied ? rq.facade : rq.pied) + d - (rq.facade > rq.pied ? 1.2 : 0))) {
    if (v > rq.allee - 1) continue;
    const pose = libre(() => m.dans(rq.centre[0], 0, rq.centre[1], rq.lacet, () => {
      const z = v * rq.cote;
      m.couleur(st.mur);
      for (const s of [-1, 1]) m.pose(s * 3.9, 0, z, 0.8, 4.6, 0.8, 0.88);
      m.couleur(st.toit).pose(0, 4.5, z, 9.2, 0.4, 1.2);
      m.couleur(st.poutre).pose(0, 3.2, z, 7, 1.3, 0.24);
    }));
    if (!pose) continue;
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) libre(() => m.dans(rq.centre[0], 0, rq.centre[1], rq.lacet, () => { // file d'attente
      const x = s * (3.4 + i * 1.5); const z = (d) => (v - d) * rq.cote; const l = Math.max(2, Math.min(8, v - rq.pied + 2));
      m.couleur('#a9b2b5').poutre([x, 1, z(1)], [x, 1, z(l)], 0.04, 5);
      for (let j = 0; j <= 4; j++) m.poutre([x, 0, z(1 + ((l - 1) * j) / 4)], [x, 1, z(1 + ((l - 1) * j) / 4)], 0.04, 5);
    }));
    return v;
  }
  return null;
}

/** Positions de repos des visiteurs sur le quai : une petite file derrière chaque portillon. */
export function placesAttente(rq, rangees, parRangee) {
  const places = [];
  const h = alea(6);
  for (let r = 0; r < 3; r++) {
    for (const x of rangees) {
      for (let j = 0; j < parRangee; j++) {
        places.push([x + (parRangee > 1 ? (j - (parRangee - 1) / 2) * 0.5 : 0) + (h() - 0.5) * 0.16, rq.bord + 1.5 + r * 0.95 + (h() - 0.5) * 0.3]);
      }
    }
  }
  return places;
}

export const styleQuai = (id) => STYLES[id];
export { PROFONDEUR, SORTIE };
