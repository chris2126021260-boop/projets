// Atlantica SuperSplash, quartier portugais : la forteresse aux échauguettes, les deux plateaux tournants,
// le lagon turquoise, le grand galion amarré et les mâts des épaves au bord du plongeon.
import { batimentsDe, halle, plateaux, rocher, alea } from '../blocs-decor.js';
import { ici, EAU } from '../../terrain.js';
import { elargir, travees, bandeau, baie, enseigneMur, banniere, suspension, caravelle, caisses, semerRochers } from './accessoires.js';

const PIERRE = '#cdb27c';

export default {
  sol: 0.5,
  ambiante: '#a09a8c',
  eau: { fond: '#35bdb6' },
  canal: { mur: '#c9bd98', bord: '#ddd2b0' },
  preparer(ctx) {
    const [fort] = batimentsDe('atlantica'); this.fort = ctx.salle(fort.p, fort.h - 0.5);
    const q = ctx.rq; this.lampes = [-9, -4.5, 0, 4.5, 9].flatMap((x) => [[x, q.bord + 2.4], [x, -(q.bord + 1.8)]]).map(([x, v]) => q.vers3D(x, q.plancher + 3.9, v));
    for (const [x, y, z] of this.lampes) ctx.lampe(x, y - 0.4, z, '#ffe2b4', 1, 4.8);
  },
  batir(ctx) {
    this.batirFort(ctx);
    plateaux(ctx, { couleur: '#2f9c9e', pont: '#1f7f84', garde: '#5fc8c6' });
    this.lagon(ctx);
  },

  batirFort(ctx) {
    const { m, peint } = ctx; const { p, h } = this.fort; const q = ctx.rq; const a = alea(4);
    halle(ctx, { p, h, mur: PIERRE, toit: '#a89672', dedans: '#c2c5b2', sol: '#8a6c48', plafond: '#7a5c3a', cadre: '#dcc89a', facade: (mur) => {
      for (let y = 0.5; y < h - 0.6; y += 0.9) travees(mur, 1.5, y - 0.45, y + 0.45, (k, x) => { if (a() < 0.5) k.couleur(['#bfa26a', '#d8c08c', '#b3975f'][Math.floor(a() * 3)]).boite(x + (a() - 0.5) * 0.4, y, 0.02, 0.9 + a() * 0.4, 0.62, 0.1); }, 1.4);
      travees(mur, 5.4, 4, h - 2, (k, x) => baie(k, x, 4.6, 0.7, 1.5, { cadre: '#e2d2a8', vitre: '#2f2a24' }), 1.6);
      bandeau(mur, h - 0.5, 0.45, 0.45, '#e2d2a8'); bandeau(mur, 1.2, 0.35, 0.3, '#dcc89a');
      travees(mur, 1.7, h - 0.4, h, (k, x) => k.couleur(PIERRE).pose(x, h - 0.1, -0.15, 1, 1.1, 0.7), 1);
      const v = [(mur.b[0] - mur.a[0]) / mur.L, (mur.b[1] - mur.a[1]) / mur.L];
      if (mur.L > 8 && -v[1] * q.vers[0] + v[0] * q.vers[1] > 0.9) { enseigneMur(ctx, mur, 'ATLANTICA', h - 2, 7, 1.7, { couleur: '#7a4a1c' }); travees(mur, 3.8, h * 0.4, h - 3, (k, x, i) => banniere(k, x, h - 3, 0.3, 0.9, 2.6, i % 2 ? '#1f7a3f' : '#c8302c', '#e9c24a'), 1); }
    } });
    elargir(p, 1.05).forEach((b, i) => { // échauguettes rondes aux angles
      const o = p[(i + p.length - 1) % p.length]; const c = p[(i + 1) % p.length]; if (Math.hypot(b[0] - o[0], b[1] - o[1]) < 4.5 && Math.hypot(c[0] - b[0], c[1] - b[1]) < 4.5) return;
      ctx.essai(() => { m.couleur(PIERRE).cylindre(b[0], h - 4.4, b[1], 0.3, 1.2, 1.6, 14).cylindre(b[0], h - 2.8, b[1], 1.2, 1.2, 4.6, 14).couleur('#e2d2a8').cylindre(b[0], h + 1.6, b[1], 1.5, 1.5, 0.35, 14).couleur('#c4a870').boule(b[0], h + 1.9, b[1], 1.3, 1.5, 1.3, { seg: 14, bas: Math.PI / 2 }).cylindre(b[0], h + 3.3, b[1], 0.16, 0.05, 0.8, 6).couleur('#2f2a24'); for (let k = 0; k < 5; k++) m.boite(b[0] + Math.cos(k * 1.257) * 1.22, h + 0.4, b[1] + Math.sin(k * 1.257) * 1.22, 0.3, 0.8, 0.3); }, 0.5);
    });
    for (const [x, y, z] of this.lampes) suspension(ctx, x, y, z, h - 0.6, { couleur: '#4a3a26', ampoule: '#ffe0a0' });
    for (let x = -13; x <= 13; x += 1.9) ctx.essai(() => peint.couleur('#8a6236').poutre(q.vers3D(x, h - 0.75, -4.6), q.vers3D(x, h - 0.75, 7), 0.19, 4)); // poutres du plafond
    for (let i = 0; i < 18; i++) { const c = q.vers3D(-11 + a() * 22, 0, i % 2 ? q.bord + 4.4 + a() : -(q.bord + 1.6 + a())); ctx.essai(() => peint.dans(c[0], q.plancher, c[2], a() * 3, () => caisses(peint, 0, 0, a)), 0.1); }
    for (let i = 0; i < 6; i++) { const c = q.vers3D(-10 + i * 4, q.plancher + 2.1, -(q.bord + 2.6)); ctx.essai(() => peint.dans(c[0], c[1], c[2], q.lacet, () => { peint.couleur(['#b5903a', '#6a4a2c', '#8a2f2a'][i % 3]).boite(0, 0, 0, 1.7, 1.1, 0.08).couleur('#e9dcb4').boite(0, 0, 0, 1.4, 0.8, 0.14); })); } // cartes marines
  },

  lagon(ctx) {
    const { m } = ctx; const a = alea(17);
    // Le galion : dans l'eau, le long du canal, assez près pour qu'on passe sous sa poupe
    const places = [];
    for (const nom of ['Canal du retour', 'Bassin d’arrivée']) for (let k = 0.05; k < 1; k += 0.06) for (const c of [-1, 1]) for (const d of [7, 8.5, 10, 12, 14, 17]) { const g = ctx.aCote(nom, k, c, d); if (ici(g.x, g.z) & EAU) places.push({ ...g, d }); }
    places.sort((x, y) => x.d - y.d);
    const g = ctx.premier(places, (p) => m.dans(p.x, 0.4, p.z, p.lacet, () => { caravelle(m, 0, 0, 0); m.couleur('#4a3222').nappe([[-9.4, 5.4, 2.4], [-6, 5, 3.3]].map(([x, y, l]) => [[x, y + 1.6, l], [x, y - 1.2, l * 1.05], [x, y - 1.2, -l * 1.05], [x, y + 1.6, -l]]), {}).couleur('#d8b24a'); for (let i = -2; i <= 2; i++) m.boite(-9.5, 4.6, i * 0.85, 0.12, 0.8, 0.5); m.couleur('#1f7a3f').quad([-9.4, 9, 0], [-10.6, 8.8, 0], [-10.6, 7.6, 0], [-9.4, 7.7, 0]).couleur('#c8302c').quad([-10.6, 8.8, 0], [-12.4, 8.7, 0], [-12.4, 7.4, 0], [-10.6, 7.6, 0]).couleur('#c8302c').quad([-10.6, 7.6, 0], [-12.4, 7.4, 0], [-12.4, 8.7, 0], [-10.6, 8.8, 0]).couleur('#5a4028').poutre([-9.2, 5, 0], [-9.5, 9.2, 0], 0.07, 5); }), 0.5);
    this.galion = g;
    for (const [nom, k, c] of [['Grand plongeon', 0.8, 1], ['Grand plongeon', 0.92, -1], ['Bassin d’arrivée', 0.12, 1], ['Bassin d’arrivée', 0.3, -1]]) ctx.premier([5, 6, 7, 8, 9].map((d) => ctx.aCote(nom, k, c, d)), (p) => m.dans(p.x, 0, p.z, p.lacet, () => { // mât d'épave penché, ses haubans et ses rochers
      const s = a() < 0.5 ? 1 : -1; m.couleur('#6a4e34').poutre([0, 0, 0], [2.6 * s, 9.5, -1.2], 0.2, 6, 0.1).poutre([-0.6 * s, 6.1, -2.2], [4 * s, 7.4, 0.6], 0.09, 5).poutre([-0.4 * s, 3.6, -1.6], [2.8 * s, 4.4, 0.6], 0.08, 5); m.couleur('#a8987a'); for (const [x, z] of [[-1.6, 0.8], [1.8, 1.2], [-0.8, -2]]) m.poutre([2.5 * s, 9.1, -1.1], [x, 0.4, z], 0.025, 3);
      for (let i = 0; i < 6; i++) rocher(m, Math.cos(i) * 1.7, 0.1, Math.sin(i) * 1.5, 0.8 + a() * 0.7, ['#a08c74', '#8a7a66', '#b8a68c'][i % 3], i);
    }), 0.4);
    for (let i = 0; i < 34; i++) { const nom = ['Bassin d’arrivée', 'Canal du retour', 'Grand plongeon'][i % 3]; const p = ctx.aCote(nom, i % 3 === 2 ? 0.7 + a() * 0.3 : a(), a() < 0.5 ? 1 : -1, 5 + a() * 9); if (ctx.dehors(p.x, p.z, EAU)) ctx.essai(() => (i % 4 ? rocher(m, p.x, 0.2, p.z, 0.7 + a() * 1.3, ['#a08c74', '#8a7a66', '#b8a68c'][i % 3], i) : caisses(m, p.x, p.z, a)), 0.4); }
    semerRochers(ctx, 14, ['#a08c74', '#b8a68c'], 19, { max: 10 });
  },
};
