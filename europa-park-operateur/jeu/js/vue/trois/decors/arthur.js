// Arthur, au royaume des Minimoys : collines de mousse, portail de bois sculpté, village aux toits dorés, bar aux
// néons roses, Maltazard, cristaux rouges dans les alvéoles, racines géantes, puis le jardin aux herbes immenses.
import { halle, etoiles, alea } from '../blocs-decor.js';
import { u, travees, enseigne, scene, lampesDeScene, semer, semerRochers, brin, champignon, tulipe, lanterne } from './accessoires.js';

const LUNE = 'Rayon de lune'; const SPIRALE = 'Spirale vers les Minimoys'; const VILLAGE = 'Le village des Minimoys';
const REPAIRE = 'Le repaire de Maltazard'; const RACINES = 'Les racines géantes';

// Le grand bâtiment et ses trois annexes accolées ne font qu'un seul volume : la voie passe de l'un à l'autre sans ressortir.
const ROYAUME = [[245.4, 142.4], [262.5, 138.2], [284.1, 151.6], [300.6, 162.8], [304.6, 165.7], [287.6, 188.7], [288.2, 193.9], [280.7, 214.6], [276.4, 215], [275.4, 239.1], [280, 241.6], [280, 249.6], [241.6, 249.9], [238.6, 243.8], [262.4, 225.7], [255.9, 194.6], [262.9, 184.9], [254.8, 178.5], [253.3, 175.3], [252.9, 170], [253.6, 161.8], [248, 158.2]];

export default {
  ambiante: '#5d5244',
  preparer(ctx) {
    this.royaume = ctx.salle(ROYAUME, 16); // la spirale monte jusque sous le toit
    const q = ctx.rq; const z = (n) => ctx.zone(n);
    for (const x of [-6, -2, 2, 6]) for (const v of [-2.6, 4]) ctx.lampe(...q.vers3D(x, q.plancher + 3.6, v), '#ffc77a', 1.05, 4.6);
    const bas = { d: 2.2, y: -2, force: 1.35, rayon: 4.6 };
    lampesDeScene(ctx, z(LUNE).s0 + 4, z(LUNE).s1, 6, ['#5a7aff', '#6fe08a', '#a06aff'], bas);
    lampesDeScene(ctx, z(SPIRALE).s0, z(SPIRALE).s1, 7, ['#5a6cff', '#ffb45a', '#6fe08a'], bas);
    lampesDeScene(ctx, z(VILLAGE).s0, z(VILLAGE).s1, 5, ['#ffb24a', '#ffd07a'], bas);
    this.bar = [z(REPAIRE).s0, u(z(REPAIRE), 0.42)];
    lampesDeScene(ctx, ...this.bar, 5, ['#ff3a9a', '#8a5aff', '#ff4a5a'], bas);
    lampesDeScene(ctx, this.bar[1], z(REPAIRE).s1, 5, ['#ff3a34', '#ff7a34'], bas);
    lampesDeScene(ctx, z(RACINES).s0, z(RACINES).s1, 7, ['#ff9a4a', '#7fe07a', '#ffb45a'], bas);
    lampesDeScene(ctx, z('Retour à la gare').s0, z('Retour à la gare').s1, 8, ['#ffb45a'], bas);
  },
  batir(ctx) {
    const royaume = this.royaume; const h = alea(12);
    const lierre = (H) => (mur) => { // mousse et lierre sur tous les murs
      travees(mur, 1.5, 0, H, (m, x) => { for (let k = 0; k < 4; k++) m.couleur(['#5f8a34', '#76a042', '#4d7430', '#8ab04c'][Math.floor(h() * 4)]).boule(x + (h() - 0.5) * 1.4, h() * H, 0.05, 0.55 + h() * 0.7, 0.5 + h() * 0.7, 0.28, { seg: 6 }); }, 1.4);
      travees(mur, 4.5, 0, H, (m, x) => m.couleur('#6a4a2e').poutre([x, 0, 0.2], [x + 0.6, H * 0.5, 0.35], 0.2, 5, 0.15).poutre([x + 0.6, H * 0.5, 0.35], [x - 0.2, H, 0.2], 0.15, 5, 0.08), 1.6);
    };
    halle(ctx, { ...royaume, mur: '#5e7238', toit: '#7d9f45', dedans: '#6a5034', sol: '#4a3a28', plafond: '#241d16', cadre: '#5a3f26', facade: lierre(royaume.h) });
    this.colline(ctx, royaume, h);
    this.portail(ctx);
    this.gare(ctx, h);
    this.scenes(ctx, h);
    this.jardin(ctx);
  },

  /** Dômes de mousse sur les toits. */
  colline(ctx, { p, h: H }, h) {
    const { m } = ctx; const xs = p.map((q) => q[0]); const zs = p.map((q) => q[1]);
    for (let i = 0; i < 60; i++) {
      const x = Math.min(...xs) + h() * (Math.max(...xs) - Math.min(...xs)); const z = Math.min(...zs) + h() * (Math.max(...zs) - Math.min(...zs)); const r = 3 + h() * 5;
      if (!ctx.salles[0] || !ctx.dedans(x, 1, z, -1)) continue;
      ctx.essai(() => m.couleur(['#7fa345', '#6d933c', '#8fb350'][i % 3]).boule(x, H - 0.8, z, r, r * 0.55, r, { seg: 12, bas: Math.PI / 2, teinte: (y) => 0.78 + 0.22 * y }), 0.4);
    }
  },

  /** Le grand portail de bois aux volutes peintes. */
  portail(ctx) {
    const { m, lueur } = ctx; const q = ctx.rq; const lacet = Math.atan2(q.vers[0], q.vers[1]);
    ctx.premier([0.8, 1.2, 1.8, 2.6].map((d) => q.facade + d), (v) => {
      const [x, , z] = q.vers3D(0, 0, v);
      m.dans(x, 0, z, lacet, () => lueur.dans(x, 0, z, lacet, () => {
        for (const s of [-1, 1]) {
          m.couleur('#5b3b22').pose(s * 3.9, 0, 0, 1, 6, 0.9, 0.85).couleur('#6b4829').boite(s * 5.7, 2.6, 0, 2.8, 5.2, 0.35).couleur('#4a2f1b').poutre([s * 7.1, 0, 0], [s * 7.2, 5.6, 0], 0.3, 7);
          for (const [cx, cy, r, c] of [[5.3, 3.7, 0.85, '#d9b45a'], [6.1, 2.1, 0.7, '#4fa39a'], [5, 1.4, 0.5, '#d9b45a'], [6.3, 4.4, 0.45, '#4fa39a']]) { let av = null; for (let i = 0; i <= 18; i++) { const a = i * 0.6; const k = r * (1 - i / 21); const w = [s * (cx + Math.cos(a) * k), cy + Math.sin(a) * k, 0.24]; if (av) m.couleur(c).poutre(av, w, 0.07, 4); av = w; } }
        }
        let av = null; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; const w = [Math.cos(a) * 4, 5.6 + Math.sin(a) * 1.9, 0]; if (av) m.couleur('#5b3b22').poutre(av, w, 0.55, 7); av = w; if (i % 2) m.couleur('#6f4c2c').poutre([w[0], w[1], 0], [w[0] * 1.14, w[1] + 1.1, 0], 0.26, 5, 0.04); }
        m.couleur('#7a5632').boule(0, 7.9, 0.3, 1.05, 0.95, 0.6, { seg: 12 }).couleur('#c99a5a').boule(0, 7.6, 0.85, 0.3, 0.24, 0.2, { seg: 8 });
        for (const s of [-1, 1]) { m.couleur('#5b3b22').poutre([s * 0.7, 8.5, 0.2], [s * 1.3, 9.4, 0.2], 0.24, 5, 0.04); lueur.couleur('#ffe08a').boule(s * 0.4, 8.05, 0.8, 0.17, 0.2, 0.1, { seg: 7 }); }
      }));
    }, 0.25);
  },

  gare(ctx, h) {
    const { peint, lueur } = ctx; const q = ctx.rq;
    for (let x = -9; x <= 9; x += 3) for (const v of [-(q.bord + 2.6), q.bord + 5.4]) { // racines qui portent le plafond
      const p = q.vers3D(x, 0, v); ctx.essai(() => { racine(peint, p, 0.32, 15.6, h); }, 0.2);
      const l = q.vers3D(x + 1.5, q.plancher + 2.7, v * 0.92); ctx.essai(() => { peint.couleur('#8a5a2e').boule(l[0], l[1] + 0.32, l[2], 0.34, 0.14, 0.34, { seg: 8 }); lueur.couleur('#ffc05a').boule(l[0], l[1], l[2], 0.2, 0.26, 0.2, { seg: 8 }); });
    }
    for (const [x, v] of [[-7, -(q.bord + 2)], [7, -(q.bord + 2)], [0, -(q.bord + 2.2)]]) { const p = q.vers3D(x, q.plancher, v); ctx.essai(() => peint.dans(p[0], 0, p[2], q.lacet, () => champignon(peint, lueur, 1.2 + h() * 0.5, null, h, 1))); }
  },

  scenes(ctx, h) {
    const { peint, lueur } = ctx;
    const plein = (nom, k, c, f, o) => scene(ctx, nom, k, c, () => f(), { dy: -4.1, ...o });
    // Forêt de bambous, au clair de lune
    for (const [nom, n] of [[LUNE, 46], [SPIRALE, 40], [RACINES, 34]]) for (let i = 0; i < n; i++) {
      const g = ctx.aCote(nom, h(), h() < 0.5 ? 1 : -1, 2.4 + h() * 4.5); if (!ctx.dedans(g.x, 1, g.z, -1)) continue;
      const H = 6 + h() * 6; const inc = (h() - 0.5) * 1.6;
      ctx.essai(() => { peint.couleur(['#7faa4a', '#94bd55', '#6a9440'][i % 3]).poutre([g.x, 0, g.z], [g.x + inc, H, g.z + inc * 0.6], 0.14, 6, 0.1); for (let k = 1; k < 5; k++) peint.couleur('#5c7f38').boule(g.x + (inc * k) / 5, (H * k) / 5, g.z + (inc * 0.6 * k) / 5, 0.18, 0.06, 0.18, { seg: 6 }); }, 0.12);
    }
    const baies = () => { for (let i = 0; i < 9; i++) (i % 3 ? peint : lueur).couleur(['#7a8cff', '#c23a3a', '#d8564a'][i % 3]).boule((h() - 0.5) * 2, 0.3 + h() * 0.7, (h() - 0.5) * 1.4, 0.3 + h() * 0.22, 0.3 + h() * 0.2, 0.3, { seg: 9 }); };
    for (const [nom, k, c] of [[LUNE, 0.3, 1], [LUNE, 0.55, -1], [LUNE, 0.8, 1], [SPIRALE, 0.15, 1], [SPIRALE, 0.4, -1]]) { plein(nom, k, c, () => champignon(peint, lueur, 1.3 + h(), null, h, h() < 0.5 ? 0 : 1)); plein(nom, k + 0.1, -c, baies); }
    const pts = []; for (let i = 0; i < 150; i++) { const g = ctx.aCote(SPIRALE, h(), h() < 0.5 ? 1 : -1, 2.5 + h() * 5); if (ctx.dedans(g.x, 1, g.z, -1)) pts.push([g.x, 3 + h() * 9, g.z]); }
    pts.filter((p) => !ctx.passage.touche(...p, 0.3)).forEach((p, i) => etoiles(lueur, [p], ['#9ab0ff', '#ffe0a0', '#8affb0'][i % 3]));
    // Le village : huttes dorées, lanternes et habitants
    for (let i = 0; i < 11; i++) plein(VILLAGE, 0.04 + i * 0.09, i % 2 ? 1 : -1, () => (i % 3 === 2 ? habitants(peint, lueur, h) : hutte(peint, lueur, h)), { r: 2.1 });
    for (let i = 0; i < 9; i++) { const g = ctx.aCote(VILLAGE, i / 9 + 0.05, i % 2 ? -1 : 1, 2.5); ctx.essai(() => lanterne(lueur, peint, g.x, g.y - 0.7, g.z, '#ffc04a')); }
    // Le bar : façades roses et violettes, moulin rouge et néons
    const [b0, b1] = this.bar; const zr = ctx.zone(REPAIRE); const kb = (t) => (b0 + (b1 - b0) * t - zr.s0) / (zr.s1 - zr.s0);
    const signes = [['Magic M', '#6f8aff'], ['PARADISE MILL', '#ff5a7a'], ['FUN-MILL', '#ff9a4a'], ['Max-MIX', '#5aff8a'], ['ZIGZAG', '#ff5ad0']];
    for (let i = 0; i < 7; i++) {
      const g = plein(REPAIRE, kb(0.06 + i * 0.145), i % 2 ? 1 : -1, () => (i === 1 ? moulin(peint, lueur) : facadeBar(peint, lueur, h, i)), { r: 2 });
      if (g && i < 5) enseigne(ctx, signes[i][0], g.x + Math.sin(g.lacet) * 0.75, g.sol + 3, g.z + Math.cos(g.lacet) * 0.75, g.lacet, 2.6, 0.7, { couleur: signes[i][1], lueur: true });
    }
    plein(REPAIRE, kb(0.95), 1, () => araignee(peint, lueur));
    // Maltazard, puis les cristaux rouges au milieu des alvéoles
    plein(REPAIRE, 0.5, -1, () => maltazard(peint, lueur), { r: 2.2 });
    for (const [k, c] of [[0.58, 1], [0.72, 1], [0.86, 1], [0.66, -1], [0.8, -1], [0.94, -1]]) { plein(REPAIRE, k, c, () => { alveoles(peint, lueur, h); for (let i = 0; i < 6; i++) { const [x, z, t] = [(h() - 0.5) * 2.6, h() * 1.1, 0.7 + h() * 1.6]; (i % 2 ? lueur : peint).couleur(i % 2 ? '#e0283a' : '#ff5a5a').poutre([x, 0, z], [x + (h() - 0.5) * 0.7, t, z], 0.36, 5, 0.04); } }, { r: 2 }); }
    // Les racines
    for (let i = 0; i < 26; i++) { const g = ctx.aCote(RACINES, h(), h() < 0.5 ? 1 : -1, 2.6 + h() * 4); if (ctx.dedans(g.x, 1, g.z, -1)) ctx.essai(() => racine(peint, [g.x, 0, g.z], 0.35 + h() * 0.35, 6 + h() * 5, h), 0.15); }
    for (const [k, c] of [[0.2, 1], [0.45, -1], [0.7, 1]]) { plein(RACINES, k, c, () => champignon(peint, lueur, 1.4 + h() * 0.8, null, h, 0)); plein(RACINES, k + 0.1, -c, () => habitants(peint, lueur, h)); }
  },

  /** Le jardin : des herbes hautes comme des arbres. */
  jardin(ctx) {
    const { m } = ctx; const zones = ['Envol au-dessus du jardin', 'Hélice du jardin'];
    semer(ctx, 150, 21, (x, z, h) => { for (let k = 0; k < 4; k++) brin(m, x + (h() - 0.5) * 1.6, z + (h() - 0.5) * 1.6, 2 + h() * 4, h); }, { min: 2.4, max: 13, zones });
    semer(ctx, 14, 22, (x, z, h, i) => tulipe(m, x, z, 3 + h() * 2.4, ['#d8483a', '#e8b23a', '#c85a9a', '#e07a3a'][i % 4], h), { min: 3, max: 11, zones });
    semer(ctx, 9, 23, (x, z, h, i) => m.dans(x, 0, z, 0, () => champignon(m, null, 1 + h() * 1.2, null, h, i)), { min: 3.4, max: 11, zones });
    semerRochers(ctx, 14, ['#8b8a7a', '#77806a', '#9a9686'], 24, { zones });
    semer(ctx, 5, 26, (x, z) => { m.couleur('#c8302c').boule(x, 0.15, z, 0.9, 0.75, 1.1, { seg: 10, bas: Math.PI / 2 }).couleur('#1c1c1e').boule(x, 0.4, z + 1.05, 0.42, 0.36, 0.36, { seg: 8 }); for (const [a, b] of [[0.4, 0.3], [-0.4, 0.3], [0.35, -0.4], [-0.35, -0.4]]) m.boule(x + a, 0.72, z + b, 0.17, 0.1, 0.17, { seg: 6 }); }, { min: 3, max: 9, zones }); // coccinelles
  },
};

function racine(m, [x, y, z], r, haut, h) {
  let p = [x, y, z]; const n = 6;
  for (let i = 0; i < n; i++) { const q = [x + (h() - 0.5) * 0.9, y + (haut * (i + 1)) / n, z + (h() - 0.5) * 0.9]; m.couleur(i % 2 ? '#7a5634' : '#6b4a2c').poutre(p, q, r * (1 + 0.5 * Math.abs(i - 2.5) / 2.5), 7, r * (1 + 0.5 * Math.abs(i - 1.5) / 2.5)); p = q; }
}

function hutte(m, lueur, h) {
  const t = 1.25 + h() * 0.35;
  m.couleur('#b9793a').cylindre(0, 0, 0, t, t * 0.9, 2, 12).couleur('#e0a43a').boule(0, 1.9, 0, t * 1.3, t * 1.05, t * 1.3, { seg: 12, bas: Math.PI / 2, teinte: (y) => 0.7 + 0.3 * y }).poutre([0, 1.9 + t, 0], [0.12, 2.7 + t, 0], 0.16, 6, 0.02);
  m.couleur('#5a3820').boite(0, 0.75, t * 0.95, 0.8, 1.5, 0.14); lueur.couleur('#ffd87a').boule(-t * 0.62, 1.25, t * 0.74, 0.2, 0.24, 0.1, { seg: 8 }).boule(t * 0.62, 1.25, t * 0.74, 0.2, 0.24, 0.1, { seg: 8 });
}

function minimoy(m, x, z, c, h) {
  m.couleur('#4a3a2c').cylindre(x, 0, z, 0.14, 0.13, 0.5, 6).couleur(c).cylindre(x, 0.48, z, 0.2, 0.15, 0.45, 7).couleur('#e8b088').boule(x, 1.12, z, 0.2, 0.22, 0.19, { seg: 8 });
  for (let i = 0; i < 7; i++) { const a = h() * 6.283; m.couleur(i % 2 ? '#f0ead8' : '#d8702a').poutre([x, 1.22, z - 0.03], [x + Math.cos(a) * 0.3, 1.5 + h() * 0.22, z - 0.05 + Math.sin(a) * 0.22], 0.09, 4, 0.01); }
  m.couleur('#e8b088').poutre([x - 0.2, 1.14, z], [x - 0.46, 1.32, z - 0.05], 0.06, 4, 0.01).poutre([x + 0.2, 1.14, z], [x + 0.46, 1.32, z - 0.05], 0.06, 4, 0.01);
}

function habitants(m, lueur, h) {
  minimoy(m, -0.7, 0.3, '#a63a30', h); minimoy(m, 0.4, 0.5, '#4f7a3f', h); minimoy(m, 1.2, -0.1, '#3f6d8c', h);
  m.couleur('#8a5a34').cylindre(-1.4, 0, -0.5, 0.4, 0.46, 0.8, 10); lueur.couleur('#ffb84a').boule(-1.4, 1, -0.5, 0.26, 0.3, 0.26, { seg: 8 });
}

function facadeBar(m, lueur, h, i) {
  m.couleur(['#8a5a8a', '#a5486a', '#6a5aa0'][i % 3]).pose(0, 0, -0.5, 3.4, 4, 1).couleur('#5a3a4a'); for (let k = -3; k <= 3; k++) m.boite(k * 0.5, 2, 0.03, 0.07, 4, 0.08);
  m.couleur('#3a2430').boite(-0.7, 1, 0.05, 1, 2, 0.12);
  lueur.couleur(['#ff4a9a', '#5affc0', '#ffb04a'][i % 3]).boite(0.85, 1.4, 0.05, 0.9, 0.9, 0.08);
  let av = null; for (let k = 0; k <= 12; k++) { const a = (k / 12) * 6.283; const w = [0.85 + Math.cos(a) * 0.72, 1.4 + Math.sin(a) * 0.72, 0.14]; if (av) lueur.couleur('#ff5ad0').poutre(av, w, 0.035, 4); av = w; }
  for (let k = 0; k < 7; k++) lueur.couleur('#ffd87a').boule(-1.5 + k * 0.5, 3.75, 0.1, 0.07, 0.07, 0.07, { seg: 5 });
  minimoy(m, 0, 0.9, '#c8a13a', h);
}

function moulin(m, lueur) {
  m.couleur('#b5303a').cylindre(0, 0, -0.4, 1.3, 0.95, 3.2, 12).couleur('#7a1f2a').cylindre(0, 3.2, -0.4, 1.15, 0.1, 1, 12);
  for (let i = 0; i < 4; i++) { const a = 0.5 + i * 1.571; const w = (l, d) => [Math.cos(a) * l - Math.sin(a) * d, 2.5 + Math.sin(a) * l + Math.cos(a) * d, 0.75]; lueur.couleur('#ff4a5a').poutre(w(0.1, 0), w(1.7, 0), 0.05, 4).poutre(w(0.4, 0.4), w(1.7, 0.4), 0.035, 4); for (let k = 0; k < 4; k++) lueur.poutre(w(0.4 + k * 0.43, 0), w(0.4 + k * 0.43, 0.4), 0.03, 3); }
}

function araignee(m, lueur) {
  m.couleur('#4a3a4a').boule(0, 2, 0, 0.9, 0.8, 0.8, { seg: 12 }).boule(0, 2.1, 0.75, 0.5, 0.45, 0.4, { seg: 10 });
  for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; const k = Math.floor(i / 2) - 1.5; const g = [s * 1.5, 2.9, k * 0.7]; m.couleur('#5a4658').poutre([s * 0.5, 2, k * 0.3], g, 0.12, 5).poutre(g, [s * 2, 0.6, k * 1], 0.1, 5, 0.03); }
  for (const [x, y] of [[-0.2, 2.25], [0.2, 2.25], [-0.09, 2.05], [0.09, 2.05]]) lueur.couleur('#ff3a5a').boule(x, y, 1.13, 0.08, 0.08, 0.05, { seg: 6 });
  lueur.couleur('#5aff7a'); let av = null; for (let k = 0; k <= 16; k++) { const a = (k / 16) * 6.283; const w = [Math.cos(a) * 2, 2.1 + Math.sin(a) * 2, -0.9]; if (av) lueur.poutre(av, w, 0.05, 4); av = w; }
}

/** La tête du méchant : gueule ouverte pleine de dents, yeux rouges, griffes. */
function maltazard(m, lueur) {
  m.couleur('#7f9aa8').boule(0, 1.9, -0.3, 1.9, 1.5, 1.2, { seg: 16 }).couleur('#1c1418').boule(0, 1.3, 0.35, 1.35, 0.62, 0.72, { seg: 14 }).couleur('#8fa9b5').boule(0, 0.6, 0.2, 1.5, 0.42, 0.9, { seg: 12 });
  for (let i = 0; i < 9; i++) { const x = -1.05 + i * 0.26; const z = 1.02 - Math.abs(x) * 0.4; lueur.couleur('#f4eed8').poutre([x, 1.75 - Math.abs(x) * 0.12, z], [x, 1.35, z + 0.03], 0.1, 4, 0.01).poutre([x + 0.12, 0.88, z], [x + 0.12, 1.25, z + 0.03], 0.09, 4, 0.01); }
  for (const s of [-1, 1]) { lueur.couleur('#ff3a2a').boule(s * 0.62, 2.35, 0.66, 0.24, 0.14, 0.14, { seg: 8 }); m.couleur('#6a8492').poutre([s * 0.3, 2.45, 0.75], [s * 1.05, 2.8, 0.5], 0.13, 5).poutre([s * 1.5, 2.6, -0.4], [s * 2.1, 3.6, -0.6], 0.25, 6, 0.03).boule(s * 1.7, 0.35, 0.9, 0.5, 0.35, 0.5, { seg: 8 }); for (let k = -1; k <= 1; k++) m.couleur('#d8d2bc').poutre([s * 1.7 + k * 0.25, 0.25, 1.25], [s * 1.7 + k * 0.28, 0.05, 1.7], 0.09, 4, 0.01); }
}

/** Pan de ruche couleur miel. */
function alveoles(m, lueur, h) {
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const x = -1.9 + i * 0.95; const y = 0.5 + j * 1.1 + (i % 2) * 0.55; const p = (k) => { const a = (k / 6) * 6.283; return [x + Math.cos(a) * 0.62, y + Math.sin(a) * 0.62, -0.9]; };
    m.couleur('#c98a3a', 0.8 + h() * 0.3); for (let k = 0; k < 6; k++) m.poutre(p(k), p(k + 1), 0.12, 4);
    const fond = h() < 0.25 ? lueur.couleur('#a83a1c') : m.couleur('#8a5220', 0.6 + h() * 0.6); for (let k = 0; k < 6; k++) fond.tri([x, y, -1.05], [p(k)[0], p(k)[1], -1], [p(k + 1)[0], p(k + 1)[1], -1]);
  }
}
