// Piraten in Batavia, quartier hollandais : dehors, les pignons à redents en brique et la rose des vents ; dedans,
// une nuit tropicale : le port colonial, le temple caché, la jungle, le fort en feu, la prison et le restaurant.
import { batimentsDe, halle, etoiles, flamme, rocher, alea } from '../blocs-decor.js';
import { pousser, travees, bandeau, baie, enseigneMur, lampesDeScene, scene, personnage, caisses, stele, jungle, murFort, prison, table, lanterne, caseSurPilotis } from './accessoires.js';

const V = 'Village de pêcheurs'; const T = 'Temple caché'; const J = 'Jungle et crocodiles'; const F = 'Fort en feu'; const R = 'Remparts'; const P = 'La prison'; const B = 'Restaurant Bamboe Baai';

export default {
  sol: 1.5,
  ferme: true,
  vue: { de: [-40, 8.4, 255], vers: [-40, 1, 205] },
  ambiante: '#34344e',
  eau: { fond: '#0f2438', ciel: '#2c3c66', soleil: '#ffb070', clarte: 0.9 },
  embruns: 0.34, // clarté des éclaboussures, de nuit
  canal: { mur: '#5a4c44', bord: '#6f5f50', haut: 0.3 },
  preparer(ctx) {
    const [b] = batimentsDe('batavia'); this.halle = ctx.salle(pousser(b.p, [[5, 0.45], [6, 0.45], [12, 0.85]]), b.h - 1.5); // trois murs un peu écartés : aucun canal ne les entame
    const q = ctx.rq; for (const x of [-5, -1.7, 1.7, 5]) for (const v of [-2.6, 4.2]) ctx.lampe(...q.vers3D(x, q.plancher + 3.2, v), v > 0 ? '#ffc070' : '#6a8aff', 1.1, 4.6);
    const s = (n, c, o) => lampesDeScene(ctx, ctx.zone(n).s0, ctx.zone(n).s1, 4.5, c, { d: 3.6, y: 2.2, force: 1.25, rayon: 4.4, ...o });
    s(V, ['#ff5a7a', '#ffa04a', '#ff7ac0', '#4ad0b0', '#ffb45a']); s(T, ['#ff4ac0', '#4aff8a', '#8a5aff', '#4affc0']); s(J, ['#4ad07a', '#ffb04a', '#3ad0c0']);
    s('Lift à bande', ['#ff8a3a']); s('Chute devant le fort en feu', ['#ff5a24']); s(F, ['#ff6a24', '#ff4a2a']); s(R, ['#ff7a34', '#ffb45a']); s(P, ['#ffa04a', '#5a7aff', '#ff6a3a']); s(B, ['#ffc46a', '#ff9a5a', '#6a8aff']);
  },
  batir(ctx) {
    this.batirHalle(ctx);
    this.nuit(ctx);
    this.scenes(ctx);
  },

  /** Brique et pignons à redents, à la hollandaise. */
  batirHalle(ctx) {
    const { p, h } = this.halle; const q = ctx.rq; const BRIQUE = '#97503c'; const BLANC = '#efe6d4';
    halle(ctx, { p, h, mur: BRIQUE, toit: '#6a6f74', dedans: '#33365e', sol: '#2c2a30', plafond: '#0e1024', cadre: BLANC, facade: (mur) => {
      travees(mur, 3.1, 0.8, h - 1.2, (k, x) => { baie(k, x, 1, 1.2, 1.9, { cadre: BLANC, vitre: '#33424f', arc: false, meneau: true }); baie(k, x, 4.2, 1.2, 1.9, { cadre: BLANC, vitre: '#33424f', arc: false, meneau: true }); k.couleur('#2f5a42').boite(x - 0.95, 5.1, 0.1, 0.45, 1.9, 0.1).boite(x + 0.95, 5.1, 0.1, 0.45, 1.9, 0.1); }, 2.6);
      bandeau(mur, 3.6, 0.22, 0.14, BLANC); bandeau(mur, h - 0.4, 0.4, 0.3, BLANC); bandeau(mur, 0.3, 0.6, 0.2, '#6f6a64');
      const n = Math.floor(mur.L / 7); const v = [(mur.b[0] - mur.a[0]) / mur.L, (mur.b[1] - mur.a[1]) / mur.L]; const entree = -v[1] * q.vers[0] + v[0] * q.vers[1] > 0.95 && Math.abs((mur.a[0] + mur.b[0]) / 2 - 4) < 6;
      for (let i = 0; i < n; i++) { // un pignon tous les sept mètres
        const x = (i - (n - 1) / 2) * (mur.L / n);
        mur.dessiner((k) => { const L = mur.L / n - 0.6; for (let j = 0; j < 5; j++) k.couleur([BRIQUE, '#8a4636', '#a3583f'][(i + j) % 3]).boite(x, h + 0.5 + j * 0.95, -0.35, L * (1 - j * 0.19), 0.96, 0.7).couleur(BLANC).boite(x, h + 1.02 + j * 0.95, -0.3, L * (1 - j * 0.19) + 0.16, 0.14, 0.86); if (!entree) baie(k, x, h + 1, 1, 1.5, { cadre: BLANC, vitre: '#33424f' }); });
      }
      if (entree) {
        mur.dessiner((k) => { const y = h - 2.3; k.couleur('#d8dcd8'); for (let i = 0; i < 24; i++) { const [a, b] = [i, i + 1].map((j) => (j / 24) * 6.2832); k.poutre([Math.cos(a) * 1.7, y + Math.sin(a) * 1.7, 0.2], [Math.cos(b) * 1.7, y + Math.sin(b) * 1.7, 0.2], 0.14, 5).couleur(i % 6 < 3 ? '#4a5f78' : '#5a7088').tri([0, y, 0.14], [Math.cos(a) * 1.6, y + Math.sin(a) * 1.6, 0.14], [Math.cos(b) * 1.6, y + Math.sin(b) * 1.6, 0.14]).couleur('#d8dcd8'); } for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; const r = i % 2 ? 0.85 : 1.5; for (const s of [-1, 1]) k.couleur(s > 0 ? '#f2efe4' : '#c8b88a').tri([0, y, 0.26], ...(s > 0 ? [[Math.cos(a) * r, y + Math.sin(a) * r, 0.2], [Math.cos(a + 0.4) * 0.35, y + Math.sin(a + 0.4) * 0.35, 0.22]] : [[Math.cos(a - 0.4) * 0.35, y + Math.sin(a - 0.4) * 0.35, 0.22], [Math.cos(a) * r, y + Math.sin(a) * r, 0.2]])); } }); // rose des vents
        enseigneMur(ctx, mur, 'Piraten in Batavia', h - 5, 7.4, 1.2, { couleur: '#e8d9a0', fond: '#2f4a3a', bord: '#c8a85a' });
      }
    } });
  },

  /** Le ciel : étoiles et lampions. */
  nuit(ctx) {
    const { peint, lueur } = ctx; const { p, h } = this.halle; const a = alea(2);
    const xs = p.map((q) => q[0]); const zs = p.map((q) => q[1]); const hasard = () => [Math.min(...xs) + a() * (Math.max(...xs) - Math.min(...xs)), Math.min(...zs) + a() * (Math.max(...zs) - Math.min(...zs))];
    const pts = []; while (pts.length < 420) { const [x, z] = hasard(); if (ctx.dedans(x, 1, z, -1)) pts.push([x, h - 0.45, z]); }
    etoiles(lueur, pts, '#dfe4ff');
    for (let i = 0; i < 90; i++) { const [x, z] = hasard(); if (!ctx.dedans(x, 1, z, -1)) continue; const y = 5.2 + a() * 3; ctx.essai(() => { peint.couleur('#2a2230').poutre([x, y + 0.3, z], [x, h - 0.4, z], 0.015, 3); lueur.couleur(['#ffb07a', '#ff8aa0', '#ffe0a0', '#9ad0ff', '#fff4e0'][i % 5], 0.85).boule(x, y, z, 0.27, 0.32, 0.27, { seg: 9 }); }); }
  },

  scenes(ctx) {
    const { peint, lueur } = ctx; const h = alea(6);
    const pose = (nom, n, f, o = {}) => { for (let i = 0; i < n; i++) for (const c of [1, -1]) scene(ctx, nom, (i + (c > 0 ? 0.3 : 0.7)) / n, c, () => f(i, c), { dist: 4, plus: 4, marge: 0.2, ...o }); };
    pose(V, 8, (i, c) => (i % 4 === 3 && c < 0 ? caseSurPilotis(peint, lueur, null, h) : maisonColoniale(peint, lueur, h, i * 2 + (c > 0 ? 1 : 0))));
    for (let i = 0; i < 9; i++) scene(ctx, V, i / 9 + 0.04, i % 2 ? 1 : -1, () => { personnage(peint, 0, 0, ['#a63a30', '#c8a13a', '#3f6d8c', '#f0e8d8'][i % 4]); caisses(peint, 1, -0.4, h); lanterne(lueur, peint, -0.7, 1.3, 0); }, { dist: 3.1, plus: 1.5, marge: 0.1 });
    pose(T, 7, (i, c) => (i % 3 === 0 ? pilier(peint, h, i) : i % 3 === 1 ? stele(peint, lueur, null, h, i + (c > 0 ? 1 : 0)) : demon(peint, lueur)));
    pose(T, 8, (i) => pilier(peint, h, i + 1), { dist: 5.4, plus: 3 });
    pose(J, 7, (i) => (i % 3 === 1 ? crocodile(peint, lueur) : jungle(peint, lueur, null, h, 0)));
    pose('Lift à bande', 3, () => { for (let k = 0; k < 7; k++) rocher(peint, (h() - 0.5) * 3, k * 0.6, -0.4 + h() * 0.5, 0.9 + h() * 0.6, ['#6a5a54', '#5a4c48', '#7a6a60'][k % 3], k); });
    for (const [n, k] of [['Chute devant le fort en feu', 1], [F, 2], [R, 3]]) pose(n, k, () => murFort(peint, lueur, null, h));
    for (const [n, k, c] of [[F, 0.2, 1], [F, 0.7, -1], [R, 0.2, -1], [R, 0.5, 1], [R, 0.8, -1], ['Chute devant le fort en feu', 0.5, 1], ['Chute devant le fort en feu', 0.6, -1]]) { const g = ctx.bord(n, k, c, () => { peint.couleur('#3a2a20').poutre([-0.8, 0, 0], [0.8, 0.5, 0.2], 0.16, 5).poutre([0.7, 0, -0.3], [-0.6, 0.7, 0.2], 0.16, 5); lueur.couleur('#ff7a24').boule(0, 0.5, 0, 0.45, 0.4, 0.45, { seg: 7 }); }, { dist: 3, plus: 4 }); if (g) flamme(ctx, g.x, 0.9, g.z, 1.8); }
    pose(P, 5, (i, c) => ((i + (c > 0 ? 1 : 0)) % 2 ? prison(peint, lueur, null, h) : murFort(peint, lueur, null, h)));
    pose(B, 6, () => table(peint, lueur, null, h));
    for (let i = 0; i < 8; i++) scene(ctx, B, i / 8 + 0.05, i % 2 ? 1 : -1, () => paillote(peint, lueur), { dist: 7, plus: 3 });
    galion(ctx);
  },
};

/** Maison du port : arcades, balcon et tuiles, sous les projecteurs de couleur. */
function maisonColoniale(m, lueur, h, i) {
  const c = ['#e6cdb8', '#d8b8a0', '#c8d4cc', '#e8d8b0', '#d0b8c8'][i % 5]; const l = 4.4;
  m.couleur(c).pose(0, 0, -1.2, l, 5, 1.8).couleur('#8a7a70').pose(0, 0, -0.2, l + 0.3, 0.3, 1.2);
  for (const x of [-1.4, 0, 1.4]) { baie(m, x, 0.3, 0.95, 2.1, { cadre: '#f2e8da', vitre: '#4a2a34' }); lueur.couleur(['#ffb45a', '#ff8a5a', '#ffd07a'][(i + x * 5 + 14 | 0) % 3]).boite(x, 1.2, -0.27, 0.8, 1.5, 0.03); }
  m.dans(0, 0, -0.3, 0, () => { for (const x of [-1.4, 0, 1.4]) baie(m, x, 0.3, 0.95, 2.1, { cadre: '#f2e8da', vitre: '#ffb85a' }); for (const x of [-1.1, 1.1]) { baie(m, x, 3.2, 0.8, 1.3, { cadre: '#f2e8da', vitre: '#ffd48a', arc: false, meneau: true }); m.couleur(i % 2 ? '#3f7a72' : '#7a3f4a').boite(x - 0.66, 3.85, 0.08, 0.34, 1.3, 0.07).boite(x + 0.66, 3.85, 0.08, 0.34, 1.3, 0.07); } });
  m.couleur('#e9dccb').boite(0, 2.85, 0.1, l, 0.12, 0.8); for (let k = -5; k <= 5; k++) m.boite(k * 0.42, 3.15, 0.45, 0.07, 0.5, 0.07); m.boite(0, 3.42, 0.45, l, 0.08, 0.1);
  m.couleur('#8a4a3a').pignon(0, 5, -1.2, l + 0.5, 1.3, 2.4);
  personnage(m, h() * 2 - 1, 0.55, ['#b03a4a', '#d8a83a', '#3f6d8c'][i % 3]); lanterne(lueur, m, 1.9, 2.1, 0.2);
}

function pilier(m, h, i) { for (let y = 0; y < 8.4; y += 0.5) m.couleur(['#b8a8a0', '#a59890', '#c8b8ac'][Math.floor(h() * 3)]).boite((h() - 0.5) * 0.14, y + 0.25, (h() - 0.5) * 0.14, 1.1 + h() * 0.22, 0.46, 1.1 + h() * 0.22); if (i % 2) m.couleur('#5a9a4a').poutre([0.6, 8, 0.4], [0.7, 4 + h() * 2, 0.62], 0.08, 4, 0.02).poutre([-0.4, 8, 0.6], [-0.5, 5, 0.68], 0.08, 4, 0.02); }

/** Masque de pierre géant, aux yeux exorbités. */
function demon(m, lueur) {
  m.couleur('#9a8478').boule(0, 1.9, -0.2, 1.5, 1.7, 0.9, { seg: 14 }).couleur('#7a665c').boule(0, 1.55, 0.65, 0.42, 0.34, 0.36, { seg: 9 }).pose(0, 3.2, -0.2, 2, 0.8, 0.9, 0.5);
  for (const s of [-1, 1]) { m.couleur('#c8b8a0').boule(s * 0.6, 2.35, 0.55, 0.38, 0.34, 0.24, { seg: 10 }).couleur('#7a665c').boule(s * 1.45, 1.9, -0.2, 0.32, 0.8, 0.3, { seg: 8 }).poutre([s * 0.55, 0.9, 0.6], [s * 0.68, 1.45, 0.8], 0.1, 5, 0.02); lueur.couleur('#ff4a3a').boule(s * 0.6, 2.33, 0.76, 0.14, 0.14, 0.08, { seg: 7 }); }
  m.couleur('#2a1c1c').boule(0, 0.95, 0.42, 0.85, 0.3, 0.4, { seg: 10 }); for (let k = -3; k <= 3; k++) m.couleur('#e8dcc0').boite(k * 0.2, 1.1, 0.74 - Math.abs(k) * 0.05, 0.16, 0.2, 0.08);
}

function crocodile(m, lueur) {
  m.couleur('#6f7f3f').boule(-0.8, 0.45, 0, 1.4, 0.42, 0.6, { seg: 12 }).poutre([-2, 0.45, 0], [-3.4, 0.2, 0.5], 0.36, 7, 0.05).boite(1.35, 0.55, 0, 1.7, 0.2, 0.66, 0.8); m.poutre([0.4, 0.75, 0], [2.1, 1.35, 0], 0.26, 6, 0.16); m.couleur('#c8584a').boite(1.2, 0.67, 0, 1.2, 0.05, 0.42);
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) m.couleur('#f4eed8').poutre([0.7 + k * 0.2, 0.62, s * 0.27], [0.7 + k * 0.2, 0.84, s * 0.27], 0.05, 4, 0.01).poutre([0.75 + k * 0.19, 0.82 + k * 0.07, s * 0.17], [0.75 + k * 0.19, 0.64 + k * 0.07, s * 0.2], 0.05, 4, 0.01);
  for (let k = 0; k < 6; k++) m.couleur('#54622f').poutre([-1.9 + k * 0.4, 0.7, 0], [-1.95 + k * 0.4, 1.02, 0], 0.12, 4, 0.01);
  for (const s of [-1, 1]) lueur.couleur('#ffe45a').boule(0.5, 1.02, s * 0.2, 0.08, 0.08, 0.07, { seg: 6 });
  m.couleur('#4f9a4a'); for (let k = 0; k < 6; k++) m.poutre([-2 + k * 0.7, 0, -1.2], [-2.3 + k * 0.8, 2 + (k % 3) * 0.7, -1.4], 0.16, 3, 0.01);
}

function paillote(m, lueur) { for (const x of [-1.8, 1.8]) m.couleur('#7a5a3a').poutre([x, 0, 0], [x, 3, 0], 0.12, 6); m.couleur('#a8854a').pignon(0, 2.9, 0, 5, 1.7, 2.6); for (const x of [-1, 0, 1]) lanterne(lueur, m, x, 2.1, 0.4, '#ffb45a'); }

/** Le galion pirate, dans la baie, devant le fort. */
function galion(ctx) {
  const { peint: m, lueur } = ctx; const places = [];
  for (const [n, ks] of [['Lift à bande', [0.3, 0.6, 0.9]], [P, [0.1, 0.3, 0.5, 0.7, 0.9]], [B, [0.1, 0.3]], [J, [0.6, 0.8]]]) for (const k of ks) for (const c of [1, -1]) for (const d of [5.5, 6.5, 8]) places.push(ctx.aCote(n, k, c, d));
  ctx.premier(places, (g) => m.dans(g.x, 0, g.z, g.lacet, () => lueur.dans(g.x, 0, g.z, g.lacet, () => {
    const s = [[-4, 0.7, 0.8, 3.4], [-2.4, 1.3, 0, 2.8], [0.6, 1.4, 0, 2], [3, 0.9, 0.2, 2.4], [4.4, 0.08, 1, 3]]; const an = s.map(([a, l, f, b]) => [[a, b, l], [a, (f + b) / 2, l * 0.95], [a, f, l * 0.3], [a, f, -l * 0.3], [a, (f + b) / 2, -l * 0.95], [a, b, -l]]);
    m.couleur('#6a4a34').nappe(an, {}).nappe(an, { retourner: true }).couleur('#8a6a48'); for (let i = 0; i + 1 < s.length; i++) m.quad([s[i][0], s[i][3] - 0.4, s[i][1]], [s[i + 1][0], s[i + 1][3] - 0.4, s[i + 1][1]], [s[i + 1][0], s[i + 1][3] - 0.4, -s[i + 1][1]], [s[i][0], s[i][3] - 0.4, -s[i][1]]);
    m.couleur('#5a4030').poutre([-1.6, 1, 0], [-1.6, 8, 0], 0.1, 6).poutre([1.6, 1, 0], [1.6, 7.4, 0], 0.1, 6).couleur('#8a3a34'); for (const x of [-1.6, 1.6]) for (const d of [0, 1]) { const q = [[x + 0.2, 3.6, -1.7], [x + 0.2, 3.6, 1.7], [x + 0.2, 6.6, 1.4], [x + 0.2, 6.6, -1.4]]; m.quad(...(d ? q : q.reverse())); }
    for (const x of [-2, 0, 1.8]) { m.couleur('#2e3134').poutre([x, 1.5, 1], [x, 1.6, 1.8], 0.14, 7, 0.11); lueur.couleur('#ffb45a').boule(x, 2.9, 1.2, 0.12, 0.15, 0.12, { seg: 6 }); } personnage(m, 0, 0, '#a63a30');
  })), 0.3);
}
