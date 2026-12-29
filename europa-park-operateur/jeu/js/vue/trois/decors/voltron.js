// Voltron Nevera, quartier croate : gare en pierre de Dalmatie, tunnel de lancement zébré d'éclairs,
// berceau de treillis sous la montée, grande tour de Tesla et bâtiment du plateau tournant.
import { batimentsDe, halle, plateaux, berceau, eclairs, geyser, reserver, lampesNeons, repereEn, alea } from '../blocs-decor.js';
import { u, elargir, centreDe, facadePierre, facadeMetal, enseigneMur, suspension, couloir, trait, semerRochers } from './accessoires.js';

const ROUILLE = '#7a4a31'; const CUIVRE = '#b06a3c';

export default {
  ambiante: '#857c88',
  preparer(ctx) {
    const [gare, atelier, tour] = batimentsDe('voltron');
    this.gare = ctx.salle(gare.p.filter((q) => !(q[0] < -41.3 && q[0] > -47.6 && q[1] > -41 && q[1] < -31)), gare.h); // sans le renfoncement où passe le tunnel
    this.atelier = ctx.salle(atelier.p, atelier.h);
    this.plateau = ctx.salle(elargir(tour.p, 1.75), tour.h, { solY: 10.95 }); // le plateau et son train y tournent à l'aise
    // Lampes chaudes de la gare, puis lumière violette du tunnel
    const q = ctx.rq;
    this.suspensions = [-6, -2, 2, 6].flatMap((x) => [q.vers3D(x, 0, q.bord + 2.4), q.vers3D(x, 0, -(q.bord + 1.8))]).map(([x, , z]) => [x, q.plancher + 4.2, z]);
    for (const [x, y, z] of this.suspensions) ctx.lampe(x, y - 0.4, z, '#ffb566', 0.95, 4.5);
    const l = ctx.zone('Lancement 1'); const labo = ctx.zone('Laboratoire de Tesla');
    for (const s of [labo.s0 - 1, labo.s0 + 7]) { const f = repereEn(ctx.reperes, s); ctx.lampe(f.p[0], f.p[1] + 3.4, f.p[2], '#ff9a4a', 1, 5); }
    lampesNeons(ctx, labo.s0 + 9, l.s0, 5, ['#5a6cff'], 0.9);
    lampesNeons(ctx, l.s0, l.s1, 4.5, ['#a26bff', '#7f7bff'], 1.6);
    const p = ctx.trace.plateaux[0];
    for (let i = 0; i < 4; i++) ctx.lampe(p.x + Math.cos(i * 1.57) * 4, p.h + 3.8, p.y + Math.sin(i * 1.57) * 4, '#c06bff', 1.2, 4.5);
    ctx.lampe(...repereEn(ctx.reperes, 610).p.map((v, i) => v + (i === 1 ? 2.6 : 0)), '#ffe0b0', 1.4, 6);
  },
  batir(ctx) {
    this.batirGare(ctx);
    this.tunnel(ctx);
    this.batirPlateau(ctx);
    halle(ctx, { ...this.atelier, mur: '#8d9296', toit: '#747a7e', dedans: '#5d6468', sol: '#55585a', plafond: '#33373a', cadre: '#5a6064', facade: facadeMetal({ h: this.atelier.h, bande: CUIVRE }) });
    const m1 = ctx.zone('Montée à 105° et plongée');
    berceau(ctx, m1.s0 + 7, m1.s0 + 40, { creux: 3, large: 1.5, couleur: '#4b3a33' });
    tourTesla(ctx);
    semerRochers(ctx, 34, ['#b8ad98', '#a49a86', '#c9bfa9'], 17, { zones: ['Bosse sous la tour', 'Virages des étangs', 'Tonneau plongeant', 'Immelmann'] });
  },

  batirGare(ctx) {
    const { peint, lueur } = ctx; const { p, h } = this.gare;
    const pierre = facadePierre({ h });
    const ouvert = (x, z) => Math.hypot(x + 63.5, z + 17.5) < 8.5;
    const vide = (x, y, z) => y > 7.5 && Math.hypot(x + 63.5, z + 17.5) < 5.4; // le toit est ouvert au-dessus de la montée
    halle(ctx, { p, h, mur: '#d6c6a4', toit: '#a8543a', dedans: '#54463c', sol: '#3b3734', plafond: '#1d1b1d', cadre: '#c9b893', facade: (mur) => {
      pierre(mur);
      if (mur.a[0] > -26 && mur.L > 18) enseigneMur(ctx, mur, 'VOLTRON', h + 1.6, 9.5, 2, { couleur: '#f2c26a' }); // face au chemin des visiteurs
      if (mur.L > 20 && mur.a[0] < -40) enseigneMur(ctx, mur, 'VOLTRON', h - 2.2, 8, 1.7, { couleur: '#f2c26a' });
    }, vide, clair: ouvert });
    for (const [x, y, z] of this.suspensions) suspension(ctx, x, y, z, h - 0.3);
    // Charpente métallique et câbles au-dessus du quai
    const q = ctx.rq;
    for (let x = -7; x <= 7; x += 3.5) ctx.essai(() => peint.couleur('#2e2a2a').poutre(q.vers3D(x, h - 1.6, -5.2), q.vers3D(x, h - 1.6, 7.6), 0.16, 4));
    for (const v of [-4.6, 3, 7.2]) ctx.essai(() => peint.couleur('#7a5a3a').poutre(q.vers3D(-8, h - 1.2, v), q.vers3D(8, h - 1.2, v), 0.12, 6));
    const a = alea(9); // armoires électriques au fond du quai opposé
    for (let i = 0; i < 6; i++) { const [x, , z] = q.vers3D(-6 + i * 2.3, 0, -(q.bord + 4.6)); ctx.essai(() => peint.dans(x, 0, z, q.lacet, () => { peint.couleur(['#6f6a5c', '#5d4c3a', '#59626c'][i % 3]).pose(0, 0, 0, 1.7, q.plancher + 2 + a(), 0.9); for (let j = 0; j < 4; j++) lueur.dans(x, 0, z, q.lacet, () => lueur.couleur(['#7fffb0', '#ffc65a', '#ff6a5a'][j % 3]).boite(-0.5 + j * 0.33, q.plancher + 1.6, 0.47 * q.cote, 0.1, 0.1, 0.04)); })); }
    clocher(ctx);
  },

  /** Le tunnel : panneaux sombres, puis roche ; au plafond, des dalles bleues parcourues d'éclairs. */
  tunnel(ctx) {
    const { lueur, m } = ctx;
    const l = ctx.zone('Lancement 1'); const h = alea(12);
    couloir(ctx, ctx.zone('Laboratoire de Tesla').s0 + 5, u(l, 0.35), { mur: '#3d3550', toit: '#262236', l: 2.7, haut: 4.1 });
    couloir(ctx, u(l, 0.35), l.s1 - 0.5, { mur: '#6b6272', toit: '#262236', l: 3.1, haut: 4.1, relief: 1.1 });
    for (let s = l.s0; s < l.s1 - 1; s += 2.6) {
      const f = repereEn(ctx.reperes, s); const g = repereEn(ctx.reperes, s + 2.2);
      const pt = (r, d, y) => [r.p[0] + r.d[0] * d, r.p[1] + y, r.p[2] + r.d[2] * d];
      for (const [d0, d1] of [[-2.2, -0.15], [0.15, 2.2]]) ctx.essai(() => {
        lueur.couleur('#2c2a9c').quad(pt(f, d0, 4.02), pt(g, d0, 4.02), pt(g, d1, 4.02), pt(f, d1, 4.02));
        lueur.couleur('#c9d2ff'); trait(lueur, pt(f, d0 + 0.2, 3.99), pt(g, d1 - 0.3, 3.99), [0.7, 0, 0.7], 0.028, h, 7); trait(lueur, pt(f, d1 - 0.3, 3.99), pt(g, d0 + 0.6, 3.99), [0.6, 0, 0.6], 0.018, h, 6);
      }, 0.05);
      ctx.essai(() => { lueur.couleur('#8f5bff'); for (const c of [-1, 1]) lueur.poutre(pt(f, c * 2.35, 0.2), pt(f, c * 2.35, 3.9), 0.04, 4); }, 0.05);
    }
    // Arcs électriques autour de la sortie
    const f = repereEn(ctx.reperes, l.s1 - 3); const c = (d, y) => [f.p[0] + f.d[0] * d, f.p[1] + y, f.p[2] + f.d[2] * d];
    eclairs(ctx, [[c(-2.4, 0.6), c(-2.2, 3.7)], [c(2.4, 0.6), c(2.2, 3.7)], [c(-2.2, 3.8), c(2.2, 3.8)]], [1.7, 1.5, 4]);
    // Au bout, le toit est ouvert : dallage et murs de pierre en pleine lumière
    for (let x = -72; x < -56; x += 1) for (let z = -26; z < -8; z += 1) {
      if (Math.hypot(x + 63.5, z + 17.5) < 7.6 && ctx.dedans(x + 1, 1, z + 1, -1) && ctx.dedans(x - 0.5, 1, z - 0.5, -1) && ctx.dedans(x + 1, 1, z - 0.5, -1) && ctx.dedans(x - 0.5, 1, z + 1, -1)) m.couleur('#cdbf9f', 0.9 + h() * 0.15).quad([x, 0.06, z + 1], [x + 1, 0.06, z + 1], [x + 1, 0.06, z], [x, 0.06, z]);
    }
  },

  /** À douze mètres du sol : la salle où le plateau retourne le train. */
  batirPlateau(ctx) {
    const { lueur, peint } = ctx; const { p, h, solY } = this.plateau;
    const pierre = facadePierre({ h: 9.8, creneaux: false }); const tole = facadeMetal({ h, y0: 10.4, joint: '#4a332a', pas: 1.5, bande: CUIVRE });
    halle(ctx, { p, h, solY, mur: '#8b6a52', toit: '#4d4744', dedans: '#5b5468', sol: '#453f4c', plafond: '#2a2632', cadre: '#5a4338', facade: (mur) => { travers(mur); pierre(mur); tole(mur); } });
    plateaux(ctx, { couleur: '#3b373d', pont: '#2c292e', interieur: true });
    const [cx, cz] = centreDe(p); const a = alea(5);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 26; i++) { // l'anneau de plasma, au plafond
      const [b, c] = [i, i + 1].map((j) => (j / 26) * 6.283); const r = 4.3 + k * 0.42;
      ctx.essai(() => { lueur.couleur(['#b04fff', '#e8c9ff', '#7f3cff'][k]); trait(lueur, [cx + Math.cos(b) * r, h - 0.62 - k * 0.12, cz + Math.sin(b) * r], [cx + Math.cos(c) * r, h - 0.62 - k * 0.12, cz + Math.sin(c) * r], [0.3, 0.2, 0.3], 0.05, a, 3); }, 0.1);
    }
    for (const d of [-3.4, 0, 3.4]) ctx.essai(() => lueur.couleur('#dfe9f2', 0.8).boite(cx + d, h - 0.36, cz, 1.6, 0.03, 3)); // verrières
    for (let i = 0; i < 8; i++) { const t = (i / 8) * 6.283; ctx.essai(() => peint.couleur('#3a3338').poutre([cx, h - 0.6, cz], [cx + Math.cos(t) * 5.6, h - 0.6, cz + Math.sin(t) * 5.6], 0.1, 4)); }
    geyser(ctx, cx - 3.6, solY + 0.2, cz + 4.4, { periode: 6, duree: 2.4, force: 2.2 });
    geyser(ctx, cx + 3.6, solY + 0.2, cz - 4.4, { periode: 7, duree: 2.4, force: 2.2 });
  },
};

/** Le soubassement de pierre, plus clair que la tôle du haut. */
function travers(mur) {
  const n = Math.ceil(mur.L / 1.2);
  for (let j = 0; j < 11; j++) for (let i = 0; i < n; i++) { const l = mur.L / n; const x = (i + 0.5) * l - mur.L / 2; if (mur.libre(x - l / 2, x + l / 2, j * 0.9, j * 0.9 + 0.9)) mur.dessiner((m) => m.couleur('#d2c19c', 0.9 + ((i * 7 + j * 5) % 5) * 0.03).boite(x, j * 0.9 + 0.45, 0.03, l - 0.03, 0.87, 0.06)); }
}

/** Le clocher de pierre, à côté de la gare. */
function clocher(ctx) {
  const { m } = ctx;
  ctx.premier([[-45, -10], [-42, -14], [-48, -5], [-38, -14], [-36, -10], [-30, -5], [-24, -7], [-60, -3]], ([x, z]) => m.dans(x, 0, z, 0.55, () => {
    m.couleur('#d9c9a8').pose(0, 0, 0, 4.2, 15, 4.2, 0.94).couleur('#efe4cb').pose(0, 14.9, 0, 4.6, 0.4, 4.6);
    m.couleur('#d9c9a8'); for (const a of [-1.6, 1.6]) for (const b of [-1.6, 1.6]) m.pose(a, 15.3, b, 0.8, 3.4, 0.8);
    m.pose(0, 18.2, 0, 4, 0.9, 4).couleur('#efe4cb').pose(0, 19.1, 0, 4.7, 0.35, 4.7).couleur('#b9a98a').pose(0, 19.45, 0, 4.4, 4, 4.4, 0.04);
    m.couleur('#8a6a3a').cylindre(0, 15.9, 0, 0.75, 0.4, 1, 10);
    for (const [a, b] of [[0, 2.13], [0, -2.13]]) m.couleur('#4a4038').boite(a, 10, b * 0.97, 0.9, 2, 0.08);
  }), 0.6);
}

/** La tour de Tesla : charpente couleur rouille, coiffée d'un champignon de cuivre. */
function tourTesla(ctx) {
  const { m, b, lueur } = ctx; const H = 24;
  const places = [];
  for (let r = 0; r < 34; r += 1.5) for (let i = 0; i < 24; i++) places.push([-70 + Math.cos(i * 0.262) * r, 3 + Math.sin(i * 0.262) * r]);
  const pose = ctx.premier(places, ([x, z]) => {
    const n = 8; const e = 6; const R = (k) => 5.4 - 3 * Math.sqrt(k / e);
    const pt = (i, k) => { const a = ((i % n) / n) * 6.283 + 0.39; return [x + Math.cos(a) * R(k), (k / e) * H, z + Math.sin(a) * R(k)]; };
    for (let i = 0; i < n; i++) for (let k = 0; k < e; k++) {
      m.couleur(ROUILLE).poutre(pt(i, k), pt(i, k + 1), 0.2, 5).poutre(pt(i, k + 1), pt(i + 1, k + 1), 0.11, 4);
      m.couleur(ROUILLE, 0.85).poutre(pt(i, k), pt(i + 1, k + 1), 0.07, 3).poutre(pt(i + 1, k), pt(i, k + 1), 0.07, 3);
    }
    m.couleur('#5d3c2a').cylindre(x, 0, z, 0.8, 0.8, H, 10);
    m.couleur('#6d4630').cylindre(x, H - 0.4, z, 3.4, 4.4, 0.5, 20).cylindre(x, H + 0.1, z, 4.4, 4.6, 0.5, 20);
    b.couleur(CUIVRE).cylindre(x, H + 0.6, z, 4.6, 5, 0.9, 24, { dessus: false }).boule(x, H + 1.4, z, 5, 3.1, 5, { seg: 24, bas: Math.PI / 2 });
    b.couleur('#7d4a2c'); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; b.poutre([x + Math.cos(a) * 5, H + 1.4, z + Math.sin(a) * 5], [x + Math.cos(a) * 3.3, H + 3.75, z + Math.sin(a) * 3.3], 0.06, 3); }
    m.couleur('#c98a5a').cylindre(x, H + 4.3, z, 1.2, 0.8, 1, 12); lueur.couleur('#a8c8ff').boule(x, H + 5.6, z, 0.45, 0.45, 0.45, { seg: 8 });
  }, 0.5);
  if (!pose) return;
  const [x, z] = pose; const y = H + 5.6;
  eclairs(ctx, [[[x, y, z], [x + 4.4, y + 2.6, z + 2]], [[x, y, z], [x - 4, y + 3, z - 3]], [[x, y, z], [x - 1, y + 4, z + 4]]]);
}
