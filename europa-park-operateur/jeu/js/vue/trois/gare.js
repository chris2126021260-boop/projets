// Le quai : dalles, toit, portillons, cabine de l'opérateur, et les visiteurs qui attendent.
import { Modele, alea } from './geo.js';
import { ENGINS } from './vehicules.js';

/** Habillage du quai par attraction. */
const STYLES = {
  voltron: { sol: '#8d8478', mur: '#cdbfa6', poutre: '#6b5a48', toit: '#a8543a', forme: 'pignon' },
  'silver-star': { sol: '#8b9296', mur: '#c9d0d4', poutre: '#e4e8ea', toit: '#5f7388', forme: 'aile' },
  eurosat: { sol: '#6f5a5e', mur: '#8c2f43', poutre: '#d9b24a', toit: '#7a2337', forme: 'arc' },
  'blue-fire': { sol: '#6f7a80', mur: '#a9b7be', poutre: '#2b6ea6', toit: '#3f5866', forme: 'aile' },
  wodan: { sol: '#7a5a3a', mur: '#5f4128', poutre: '#6d4a2c', toit: '#3c3128', forme: 'raide', dragons: true },
  arthur: { sol: '#7a6a44', mur: '#6a7d3a', poutre: '#8a6a42', toit: '#7f9a3c', forme: 'arc' },
  'euro-mir': { sol: '#7b838a', mur: '#aab6c0', poutre: '#c3ced6', toit: '#5f7fae', forme: 'aile' },
  poseidon: { sol: '#d8d2c2', mur: '#efe9da', poutre: '#f2ede0', toit: '#c98a5c', forme: 'temple' },
  atlantica: { sol: '#b9a583', mur: '#cdb78f', poutre: '#8a6a42', toit: '#b5653a', forme: 'creneaux' },
  batavia: { sol: '#6d5138', mur: '#7a5a3a', poutre: '#5a3f28', toit: '#6d4636', forme: 'halle' },
};

/** Repère du quai : u le long de la voie dans le sens de la marche, v vers le côté des visiteurs. */
export function repereQuai(k, sol) {
  const q = k.quai;
  const e = ENGINS[k.att.id];
  const y = q.z - sol;
  return {
    ...q,
    y,
    plancher: y + e.plancher,
    bord: e.large / 2 + 0.22, // du milieu de la voie au bord du quai
    vers3D: (u, h, v) => [q.centre[0] + q.dir[0] * u + q.vers[0] * v, h, q.centre[1] + q.dir[1] * u + q.vers[1] * v],
    lacet: Math.atan2(-q.dir[1], q.dir[0]), // rotation qui amène x sur la voie
  };
}

const PROFONDEUR = 6.2; // quai d'embarquement
const SORTIE = 3.6; // quai opposé

/**
 * Construit le quai. Dans son repère : x le long de la voie, z = v × cote.
 * Renvoie les emplacements des portillons.
 */
export function construireQuai({ k, rq, m, b, verre, lueur, rangees }) {
  const st = STYLES[k.att.id];
  const { plancher: h, bord, longueur, cote } = rq;
  const demi = longueur / 2;
  const z = (v) => v * cote;
  const boite = (mm, x, y, v, lx, ly, lv) => mm.boite(x, y, z(v), lx, ly, lv);
  const base = [rq.centre[0], 0, rq.centre[1]];

  m.dans(base[0], base[1], base[2], rq.lacet, () => {
    // Dalles et murs de soutènement
    m.couleur(st.sol);
    boite(m, 0, h / 2, bord + PROFONDEUR / 2, longueur + 3, h, PROFONDEUR);
    boite(m, 0, h / 2, -(bord + SORTIE / 2), longueur + 3, h, SORTIE);
    m.couleur('#f0b51f');
    boite(m, 0, h + 0.006, bord + 0.12, longueur, 0.012, 0.16);
    m.couleur(st.sol, 0.8); // dallage
    for (let x = -demi; x < demi; x += 1.5) boite(m, x, h + 0.004, bord + PROFONDEUR / 2, 0.04, 0.008, PROFONDEUR - 0.5);
    escalier(m, st, h, bord + PROFONDEUR, z, 5);
    escalier(m, st, h, -(bord + SORTIE), z, 3);
    toiture(m, b, st, k.att, { h, demi, bord, z, boite });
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
    if (st.forme !== 'halle') portique(m, lueur, st, k, { v: bord + PROFONDEUR + 14, z, base, lacet: rq.lacet });
  });
}

function escalier(m, st, h, v, z, large) {
  const n = Math.max(1, Math.round(h / 0.2));
  const sens = Math.sign(v);
  m.couleur(st.sol, 1.12);
  for (let i = 0; i < n; i++) m.pose(0, 0, z(v + sens * (i + 0.5) * 0.36), large, h * (1 - (i + 1) / (n + 1)), 0.36);
  m.couleur(st.poutre);
  const fin = v + sens * n * 0.36;
  for (const s of [-1, 1]) {
    m.poutre([s * large / 2, h + 0.95, z(v)], [s * large / 2, 0.95, z(fin)], 0.045, 5);
    m.poutre([s * large / 2, h, z(v)], [s * large / 2, h + 0.95, z(v)], 0.05, 5).poutre([s * large / 2, 0, z(fin)], [s * large / 2, 0.95, z(fin)], 0.05, 5);
  }
}

function toiture(m, b, st, att, { h, demi, bord, z, boite }) {
  if (st.forme === 'halle') return;
  const y = h + (att.id === 'arthur' ? 5.6 : 4.6);
  const v0 = -(bord + SORTIE); const v1 = bord + PROFONDEUR;
  const n = Math.max(1, Math.round((demi * 2) / 13)) * 2 + 1; // nombre impair : pas de poteau dans l'axe de l'escalier
  const vm = (v0 + v1) / 2; const lv = v1 - v0;
  const temple = st.forme === 'temple';
  for (let i = 0; i <= n; i++) {
    const x = -demi + (i * demi * 2) / n;
    for (const v of [v0 + 0.5, v1 - 0.5]) {
      m.couleur(st.poutre);
      if (temple) { // colonnes doriques
        m.cylindre(x, h, z(v), 0.42, 0.34, y - h - 0.4, 12).couleur(st.mur);
        boite(m, x, y - 0.25, v, 1.05, 0.3, 1.05);
      } else if (st.forme === 'raide') m.pose(x, h, z(v), 0.42, y - h, 0.42);
      else m.poutre([x, h, z(v)], [x, y, z(v)], 0.16, 8);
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
  } else if (st.forme === 'arc') {
    const an = [-demi - 1.6, demi + 1.6].map((x) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [x, y + Math.sin(a) * 2.3, z(vm + Math.cos(a) * (lv / 2 + 0.8))]; }));
    m.nappe(an, {}).nappe(an, { retourner: true });
    for (const x of [-demi - 1.6, demi + 1.6]) for (let i = 0; i < 10; i++) { const q = an[x < 0 ? 0 : 1]; m.couleur(st.mur).tri([x, y, z(vm)], q[i], q[i + 1]).tri([x, y, z(vm)], q[i + 1], q[i]); }
  } else if (st.forme === 'creneaux') {
    boite(m, 0, y + 0.2, vm, demi * 2 + 2, 0.4, lv + 1);
    m.couleur(st.mur);
    for (const v of [v0 - 0.3, v1 + 0.3]) { boite(m, 0, y + 0.7, v, demi * 2 + 2, 0.7, 0.5); for (let x = -demi - 0.6; x < demi + 1; x += 1.5) boite(m, x, y + 1.35, v, 0.8, 0.6, 0.5); }
  } else {
    const pente = st.forme === 'raide' ? 5.6 : st.forme === 'temple' ? 2.4 : 3;
    m.pignon(0, y, z(vm), demi * 2 + 3, pente, lv + 2.2);
    if (temple) m.couleur(st.mur).boite(0, y + 0.05, z(vm), demi * 2 + 2.4, 0.5, lv + 1.4);
    if (st.dragons) for (const s of [-1, 1]) { // têtes sculptées au bout du faîtage
      m.couleur('#7a5230').poutre([s * (demi + 1.4), y + pente, z(vm)], [s * (demi + 3.2), y + pente + 1.6, z(vm)], 0.18, 5);
      m.poutre([s * (demi + 3.2), y + pente + 1.6, z(vm)], [s * (demi + 4.1), y + pente + 1.3, z(vm)], 0.22, 5, 0.1);
    }
  }
  // Luminaires sous le toit
  b.couleur('#f4f1e2');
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

/** Portique d'entrée, au bout du chemin. Le panneau portant le nom est ajouté par la scène. */
function portique(m, lueur, st, k, { v, z }) {
  m.couleur(st.mur);
  for (const s of [-1, 1]) m.pose(s * 4.2, 0, z(v), 1.1, 5.2, 1.1, 0.85);
  m.couleur(st.toit).pose(0, 5.0, z(v), 10.4, 0.5, 1.5);
  m.couleur(st.poutre).pose(0, 3.6, z(v), 7.6, 1.4, 0.3);
  // File d'attente : quelques rangées de barrières
  m.couleur('#a9b2b5');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (3.4 + i * 1.6);
      m.poutre([x, 1, z(v - 2)], [x, 1, z(v - 10)], 0.04, 5);
      for (let j = 0; j <= 4; j++) m.poutre([x, 0, z(v - 2 - j * 2)], [x, 1, z(v - 2 - j * 2)], 0.04, 5);
    }
  }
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
export { Modele, PROFONDEUR, SORTIE };
