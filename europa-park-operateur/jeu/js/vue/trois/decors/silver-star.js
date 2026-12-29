// Silver Star, quartier français : gare en stand de course dans le Monaco Grand-Prix Hall, au-dessus du parking,
// avec ses murs antibruit le long des descentes.
import { batimentsDe, halle, repereEn, decaler, jalons, alea } from '../blocs-decor.js';
import { u, travees, bandeau, baie, banniere, enseigne, enseigneMur } from './accessoires.js';

export default {
  ambiante: '#9a9da2',
  preparer(ctx) {
    const [hall, petit] = batimentsDe('silver-star');
    this.hall = ctx.salle(hall.p, hall.h); this.petit = ctx.salle(petit.p, Math.max(petit.h, ctx.rq.plancher + 3.4)); // plus haut que la cabine
    const q = ctx.rq;
    for (const x of [-10, -5, 0, 5, 10]) for (const v of [-2.8, 4]) { const p = q.vers3D(x, q.plancher + 4.3, v); ctx.lampe(...p, '#fff4e6', 0.7, 4.5); }
    ctx.lampe(...q.vers3D(13, q.plancher + 3, 0), '#ff3a30', 1.1, 4);
  },
  batir(ctx) {
    this.stand(ctx);
    halle(ctx, { ...this.petit, mur: '#8a9095', toit: '#6d7479', dedans: '#33373c' });
    this.antibruit(ctx);
    this.sommet(ctx);
  },

  /** La gare : un garage de course noir, blanc et rouge. */
  stand(ctx) {
    const { p, h } = this.hall; const { peint, lueur } = ctx; const q = ctx.rq;
    halle(ctx, { p, h, mur: '#dcb491', toit: '#6f9a8c', dedans: '#2b2d31', sol: '#46494d', plafond: '#121315', cadre: '#c9a27f', facade: (mur) => {
      travees(mur, 5.2, 1, h - 2.4, (m, x) => baie(m, x, 1.2, 2.2, h * 0.5, { cadre: '#ecd2b4', vitre: '#4a4f55', meneau: true }), 3.4);
      travees(mur, 5.2, h * 0.62, h - 1, (m, x, i) => banniere(m, x + 2.6, h - 1.6, 0.25, 1.1, 2.8, i % 2 ? '#27406f' : '#a32a34', '#e2b84a'), 6.4);
      bandeau(mur, h - 0.6, 0.6, 0.5, '#ecd2b4'); bandeau(mur, h * 0.62, 0.3, 0.3, '#ecd2b4');
      if (mur.L > 40 && mur.a[1] > -243) enseigneMur(ctx, mur, 'SILVER STAR', h + 1.4, 12, 2.2, { couleur: '#e9edf0' });
    } });
    const pose = (f, marge = 0.1) => ctx.essai(() => peint.dans(q.centre[0], q.plancher, q.centre[1], q.lacet, () => lueur.dans(q.centre[0], q.plancher, q.centre[1], q.lacet, f)), marge);
    const z = (v) => v * q.cote;
    const demi = q.longueur / 2 + 1.4;
    for (const v of [-(q.bord + 3.5), q.bord + 6.1]) for (let x = -demi; x < demi - 1.9; x += 2) { // panneaux des stands, hauts de 4 m
      const i = Math.round((x + demi) / 2); const s = Math.sign(v);
      pose(() => { peint.couleur(i % 3 ? '#1d1f22' : '#b3202a').boite(x + 1, 2.3, z(v), 1.96, 4, 0.08); peint.couleur('#e8e9ea').boite(x + 1, 3.3, z(v - s * 0.06), 1.96, 0.36, 0.04); lueur.couleur('#ff2f2a').boite(x + 1, 3.62, z(v - s * 0.07), 1.96, 0.06, 0.03); });
      for (let k = 0; k < 8; k++) pose(() => peint.couleur((k + i) % 2 ? '#f2f2ee' : '#121315').boite(x + 0.125 + k * 0.25, 4.02, z(v - s * 0.07), 0.25, 0.25, 0.04).couleur((k + i) % 2 ? '#121315' : '#f2f2ee').boite(x + 0.125 + k * 0.25, 4.27, z(v - s * 0.07), 0.25, 0.25, 0.04));
    }
    for (const v of [-3.4, -1.1, 1.1, 3.4, 5.6]) for (let x = -demi; x < demi - 2; x += 2.5) pose(() => lueur.couleur(Math.abs(v) < 2 ? '#ff3b34' : '#f6f4ee').boite(x + 1.25, 4.9, z(v), 2.5, 0.06, 0.08)); // tubes lumineux
    pose(() => { peint.couleur('#3c4045'); for (const v of [-2.2, 4.4]) peint.poutre([-demi, 5.6, z(v)], [demi, 5.6, z(v)], 0.34, 12); });
    pose(() => { peint.couleur('#101113').boite(demi - 0.4, 4.1, 0, 0.3, 1.1, 2.5); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) lueur.couleur(j < 2 ? '#5a1512' : '#3dff84').boule(demi - 0.58, 4.45 - j * 0.34, -0.84 + i * 0.42, 0.05, 0.13, 0.13, { seg: 8 }); }); // feux de départ
    const e = q.vers3D(-2, q.plancher + 4.3, -(q.bord + 3.38));
    enseigne(ctx, 'RACING ACADEMY', e[0], q.plancher + 1.2, e[2], q.lacet + (q.cote > 0 ? 0 : Math.PI), 7, 0.9, { couleur: '#f4f4f0' });
  },

  /** Grands panneaux clairs sur le côté des descentes. */
  antibruit(ctx) {
    const { m } = ctx; const h = alea(2);
    for (const [nom, a, b, c] of [['Grande descente', 0.1, 0.8, 1], ['Bosses de l’aller', 0.24, 0.42, 1], ['Bosses de l’aller', 0.62, 0.8, 1], ['Fer à cheval et retour', 0.62, 0.76, 1]]) {
      const z = ctx.zone(nom); const suite = jalons(ctx.reperes, u(z, a), u(z, b), 2.4)[0];
      for (let i = 0; i + 1 < suite.length; i++) {
        const [f, g] = [suite[i], suite[i + 1]]; const p = [decaler(f, 2.3 * c, -1.1), decaler(g, 2.3 * c, -1.1), decaler(g, 3 * c, 3.9), decaler(f, 3 * c, 3.9)];
        ctx.essai(() => { m.couleur('#e3e7e9', 0.94 + h() * 0.06).quad(...p).quad(p[3], p[2], p[1], p[0]); m.couleur('#9ba4a9').poutre(p[0], p[3], 0.05, 4).poutre(decaler(f, 0.7 * c, -0.8), decaler(f, 2.35 * c, -0.9), 0.07, 4); });
      }
    }
  },

  /** Fanions au sommet du lift. */
  sommet(ctx) {
    const { m } = ctx; const f = repereEn(ctx.reperes, u(ctx.zone('Lift à chaîne'), 0.985));
    for (const s of [-1, 1]) ctx.essai(() => { const a = decaler(f, 2.7 * s, -0.8); m.couleur('#e4e8ea').poutre(a, [a[0], a[1] + 7, a[2]], 0.08, 5).couleur(s > 0 ? '#c8302c' : '#2b62ab').quad([a[0], a[1] + 5.4, a[2]], [a[0] + 2.4, a[1] + 5.7, a[2] + 0.5], [a[0] + 2.4, a[1] + 6.8, a[2] + 0.5], [a[0], a[1] + 6.9, a[2]]).quad([a[0], a[1] + 6.9, a[2]], [a[0] + 2.4, a[1] + 6.8, a[2] + 0.5], [a[0] + 2.4, a[1] + 5.7, a[2] + 0.5], [a[0], a[1] + 5.4, a[2]]); }, 0.4);
  },
};
