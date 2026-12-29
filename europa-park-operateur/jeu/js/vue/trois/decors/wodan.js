// Wodan – Timburcoaster, quartier islandais : halles de bois rouge sombre aux pignons à têtes de dragon, tunnel
// cramoisi et jaune, deux loups dorés au sommet du lift, tunnels de roche, torches et runes.
import { batimentsDe, halle, tunnel, reserver, lampesNeons, flamme, rocher, repereEn, decaler, plat, alea, dansPolygone } from '../blocs-decor.js';
import { Gabarit } from '../../../moteur/gabarit.js';
import { u, suspension, facadeBois, enseigneMur, semer, semerRochers } from './accessoires.js';

const ROUGE = '#6f2219'; const OR = '#d9a53a';

export default {
  ambiante: '#7d6654',
  preparer(ctx) {
    const [a, b, petit] = batimentsDe('wodan');
    this.halles = [a, b].map((k) => ctx.salle(k.p, k.h)); this.petit = ctx.salle(petit.p, petit.h);
    const q = ctx.rq; this.lampes = [-11, -5.5, 0, 5.5, 11].flatMap((x) => [[x, q.bord + 2.6], [x, -(q.bord + 1.9)]]).map(([x, v]) => q.vers3D(x, q.plancher + 3.7, v));
    for (const [x, y, z] of this.lampes) ctx.lampe(x, y - 0.4, z, '#ffc07a', 1, 4.6);
    const t = ctx.zone('Tunnel de la gare'); this.cramoisi = [t.s0 + 54, t.s1 - 4];
    lampesNeons(ctx, t.s0, this.cramoisi[0], 9, ['#ffb060'], 0.9); lampesNeons(ctx, ...this.cramoisi, 6, ['#ffe0a8'], 1.1);
    const d = ctx.zone('Première descente en virage'); const s = ctx.zone('Boucle sous Blue Fire');
    this.roches = [[d.s1 - 14, d.s1 + 5], [u(s, 0.42), u(s, 0.56)]];
    for (const r of [this.cramoisi, ...this.roches]) reserver(ctx, ...r);
    for (const r of this.roches) lampesNeons(ctx, ...r, 8, ['#ff9a4a'], 0.7);
    const g = ctx.zone('Traversée de la gare'); lampesNeons(ctx, g.s0, g.s1, 7, ['#ffb060'], 0.9);
    this.creux = new Gabarit(ctx.reperes, { l: 2.8, bas: -0.5, haut: 4 });
  },
  /** La charpente s'arrête aux toits des halles et contourne les tunnels. */
  interdit(x, y, z, ctx) {
    const { pas } = ctx.trace; const hors = (i) => ![this.cramoisi, ...this.roches].some(([a, b]) => i * pas > a - 0.5 && i * pas < b + 0.5);
    return (y > ctx.rq.y - 0.3 && this.halles.some(({ p, h }) => y < h && dansPolygone(p, x, z))) || this.creux.touche(x, y, z, 0.1, hors) >= 0;
  },
  batir(ctx) {
    this.batirHalles(ctx);
    this.tunnels(ctx);
    this.loups(ctx);
    this.village(ctx);
  },

  batirHalles(ctx) {
    const { m, peint, lueur } = ctx; const q = ctx.rq;
    this.halles.forEach(({ p, h }, i) => {
      const bois = facadeBois({ h, planche: '#571a13', blanc: '#a8742c', pierre: '#6d6a62', vitre: '#2a2018', pas: 5.4 });
      const { faite } = halle(ctx, { p, h, pentes: 5.5, mur: ROUGE, toit: '#3b352e', dedans: '#6b2a1e', sol: '#5b4230', plafond: '#33241a', cadre: '#8a6a3c', facade: (mur) => { bois(mur); if (i === 0 && mur.L > 20) enseigneMur(ctx, mur, 'WODAN', h - 2.2, 7, 2, { couleur: '#f0c050' }); } });
      if (!faite) return;
      const [a, b] = faite; const l = Math.hypot(b[0] - a[0], b[2] - a[2]); const v = [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
      for (const [e, s] of [[a, -1], [b, 1]]) dragon(ctx, e, [v[0] * s, v[1] * s]);
      for (let k = 1; k < 5; k++) ctx.essai(() => m.couleur('#2f2a25').boite(a[0] + v[0] * l * k / 5, h + 5.6, a[2] + v[1] * l * k / 5, 0.5, 0.5, 0.5));
    });
    halle(ctx, { ...this.petit, mur: ROUGE, toit: '#3b352e', dedans: '#4a2a1e', cadre: '#8a6a3c', facade: facadeBois({ h: this.petit.h, planche: '#571a13', blanc: '#a8742c' }) });
    const { h } = this.halles[0];
    for (const [x, y, z] of this.lampes) suspension(ctx, x, y, z, h - 0.3, { couleur: '#5a3a1c', ampoule: '#ffd08a' });
    const a = alea(3);
    for (let x = -13; x <= 13; x += 4.33) for (const v of [q.bord + 5.9, -(q.bord + 3.2)]) ctx.essai(() => { // colonnes sculptées et poutres
      const c = q.vers3D(x, 0, v); peint.couleur('#6b4326').cylindre(c[0], 0, c[2], 0.26, 0.24, h - 0.4, 8).couleur(OR); for (const y of [1.6, 2.2, 3.6]) peint.cylindre(c[0], q.plancher + y, c[2], 0.31, 0.31, 0.14, 8);
    });
    for (let x = -13; x <= 13; x += 4.33) ctx.essai(() => peint.couleur('#5a3820').poutre(q.vers3D(x, h - 1.2, -(q.bord + 3.4)), q.vers3D(x, h - 1.2, q.bord + 6), 0.2, 4));
    for (const v of [q.bord + 1, -(q.bord + 1)]) for (let i = 0; i < 40; i++) { const x = -13 + i * 0.66; ctx.essai(() => lueur.couleur('#ffd890').boule(...q.vers3D(x, q.plancher + 4.4 - Math.sin(((i % 7) / 7) * Math.PI) * 0.5, v), 0.06, 0.06, 0.06, { seg: 4 }), 0.05); } // guirlandes
    for (let i = 0; i < 7; i++) { const c = q.vers3D(-12 + i * 4, 0, q.bord + 6); ctx.essai(() => peint.dans(c[0], q.plancher + 2.1, c[2], q.lacet, () => { peint.couleur(['#a8742c', '#7d1f1a', '#2f4a5a'][i % 3]).poutre([0, 0, -0.06], [0, 0, 0.06], 0.52, 14).couleur('#c8b07a').poutre([0, 0, -0.1], [0, 0, 0.1], 0.14, 8); })); } // boucliers
    void a;
  },

  tunnels(ctx) {
    const { peint, m, lueur } = ctx; const h = alea(6);
    tunnel(ctx, ...this.cramoisi, { l: 2.7, haut: 4, dedans: '#a01f3c', dehors: '#5b4a38', entree: '#7a5a34' });
    for (let s = this.cramoisi[0] + 0.6; s < this.cramoisi[1]; s += 1) { const f = plat(repereEn(ctx.reperes, s)); ctx.essai(() => peint.couleur('#c98f1e', 0.9).poutre(decaler(f, 2.58, -0.8), decaler(f, 2.58, 1.7), 0.14, 6), 0.02); if (Math.round(s) % 6 === 0) ctx.essai(() => lueur.couleur('#fff0cf').boule(...decaler(f, 0, 3.8), 0.4, 0.1, 0.4, { seg: 8 }), 0.05); if (Math.round(s) % 5 === 0) ctx.essai(() => peint.couleur('#8fb4e0').boite(...decaler(f, -2.56, 0.9), 0.06, 1, 0.5)); }
    for (const [a, b] of this.roches) {
      tunnel(ctx, a, b, { l: 2.7, haut: 3.95, bas: -1.4, dedans: '#4d4842', dehors: '#6f6e66', entree: '#82817a', epais: 0.7 });
      for (let s = a; s <= b; s += 1.5) for (const [d, y] of [[-4, 0.2], [4, 0.2], [-3, 3.4], [3, 3.4], [0, 4.9]]) { const p = decaler(plat(repereEn(ctx.reperes, s)), d + (h() - 0.5), y); ctx.essai(() => rocher(m, ...p, 1.3 + h() * 0.8, ['#8b8a82', '#77766f', '#9a9990'][Math.floor(h() * 3)], Math.floor(h() * 90)), 0.35); }
    }
  },

  /** Les deux loups dorés, casqués d'argent, qui se font face au sommet. */
  loups(ctx) {
    const { m, b } = ctx; const z = ctx.zone('Lift à chaîne'); const f = plat(repereEn(ctx.reperes, z.s1 - 4));
    for (const c of [-1, 1]) for (const e of [2.6, 3.1, 3.6]) if (ctx.essai(() => {
      const cou = [[e + 0.6, -1.4, 1], [e + 0.5, 0.2, 0.95], [e + 0.2, 1.7, 0.85], [e, 3.1, 0.75], [e + 0.1, 4.2, 0.7]];
      for (let i = 0; i + 1 < cou.length; i++) { const [p, q] = [cou[i], cou[i + 1]]; m.couleur(i % 2 ? '#e0b03a' : '#c8902a').poutre(decaler(f, p[0] * c, p[1]), decaler(f, q[0] * c, q[1]), p[2] * 0.72, 9, q[2] * 0.72); }
      for (let i = 0; i < 11; i++) { const y = -0.9 + i * 0.46; m.couleur(i % 2 ? '#a63a24' : '#5d4a1a').boule(...decaler(f, (e + 0.35 - y * 0.05) * c - 0.62 * c, y), 0.12, 0.17, 0.3, { seg: 6 }); }
      m.couleur('#e0b03a').boule(...decaler(f, (e + 0.05) * c, 4.6), 0.75, 0.62, 0.75, { seg: 10 });
      b.couleur('#e4e8ea').poutre(decaler(f, (e + 0.3) * c, 4.9), decaler(f, (e - 0.45) * c, 5.9), 0.62, 6, 0.4); // museau dressé
      m.couleur('#7d1f1a').boule(...decaler(f, (e - 0.35) * c, 4.75), 0.12, 0.14, 0.14, { seg: 6 });
    }, 0.12)) break;
  },

  village(ctx) {
    const { m } = ctx; const h = alea(8);
    for (let i = 0; i < 22; i++) {
      const nom = ['Première descente en virage', 'Bosse au-dessus du village', 'Bosses du retour', 'Boucle sous Blue Fire'][i % 4];
      const q = ctx.aCote(nom, h(), h() < 0.5 ? 1 : -1, 4.5 + h() * 6);
      if (!ctx.dehors(q.x, q.z)) continue;
      if (i % 3) ctx.essai(() => m.dans(q.x, 0, q.z, q.lacet, () => { m.couleur('#8b8a84').pose(0, 0, 0, 1.3, 3.2 + h(), 0.6, 0.62, 0.7).couleur('#4a3a34'); for (let j = 0; j < 4; j++) m.poutre([-0.2, 0.9 + j * 0.5, 0.29 - j * 0.02], [0.2, 1.15 + j * 0.5, 0.28 - j * 0.02], 0.035, 3); }), 0.3); // pierres à runes
      else if (ctx.essai(() => m.couleur('#5b3f28').poutre([q.x, 0, q.z], [q.x, 2.7, q.z], 0.1, 5).couleur('#3a3634').cylindre(q.x, 2.6, q.z, 0.2, 0.34, 0.35, 8), 0.4)) flamme(ctx, q.x, 3, q.z, 1);
    }
    semerRochers(ctx, 40, ['#7d7b74', '#6b6a64', '#8f8c82'], 41, { max: 13 });
    ctx.premier([5, 6, 7, 8].flatMap((d) => [[9, d], [-9, d], [11, d], [-11, d]]).map(([x, d]) => ctx.rq.vers3D(x, 0, ctx.rq.pied + d + 1)), ([x, , z]) => gardien(m, x, z, Math.atan2(ctx.rq.vers[0], ctx.rq.vers[1])), 0.3);
    void semer;
  },
};

/** Tête de dragon au bout d'un faîtage. d : direction vers l'extérieur. */
function dragon(ctx, [x, y, z], d) {
  const { m } = ctx; const p = (a, b) => [x + d[0] * a, y + b, z + d[1] * a];
  ctx.essai(() => {
    m.couleur('#4a3826').poutre(p(-0.6, 0), p(0.8, 0.9), 0.26, 6).poutre(p(0.8, 0.9), p(1.1, 1.9), 0.22, 6).poutre(p(1.1, 1.9), p(1.9, 2.2), 0.24, 6, 0.12);
    m.couleur(OR).poutre(p(1, 2), p(0.6, 2.5), 0.07, 4, 0.02).poutre(p(1.2, 2.1), p(0.9, 2.7), 0.07, 4, 0.02).boule(...p(1.3, 2.18), 0.27, 0.08, 0.27, { seg: 6 });
  });
}

/** Statue de guerrier devant l'entrée. */
function gardien(m, x, z, lacet) {
  m.dans(x, 0, z, lacet, () => {
    m.couleur('#6d6a62').pose(0, 0, 0, 2.2, 1, 2.2, 0.9); m.couleur('#4a4d52').cylindre(0, 1, 0, 0.72, 0.5, 2.2, 10).boule(0, 3.5, 0, 0.72, 0.8, 0.5, { seg: 10 }).boule(0, 4.7, 0, 0.32, 0.4, 0.34, { seg: 10 });
    m.couleur('#6d6a62').boule(0, 4.35, 0.25, 0.28, 0.46, 0.2, { seg: 8 }).cylindre(0, 4.85, 0, 0.36, 0.1, 0.45, 9);
    m.couleur(OR).poutre([0.95, 1, 0.5], [0.95, 6.2, 0.5], 0.06, 6).poutre([0.95, 6.2, 0.5], [0.95, 6.9, 0.5], 0.16, 4, 0.01); m.couleur('#4a4d52').poutre([0.55, 4, 0], [0.95, 3.6, 0.45], 0.17, 7).poutre([-0.55, 4, 0], [-0.9, 3, 0.3], 0.17, 7);
  });
}
