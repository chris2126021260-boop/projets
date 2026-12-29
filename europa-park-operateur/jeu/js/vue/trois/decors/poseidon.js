// Poseidon, quartier grec : le grand temple aux colonnes blanches, la salle bleue et sa porte aux dragons,
// les murailles de pierre au bord de l'eau, l'épave de bois et le dieu de la mer.
import { batimentsDe, halle, flamme, rocher, repereEn, decaler, plat, alea } from '../blocs-decor.js';
import { ici, EAU } from '../../terrain.js';
import { u, travees, bandeau, lampesDeScene, scene, semer, semerRochers, colonne, statue, caisses } from './accessoires.js';

const MARBRE = '#ece4d0'; const PIERRES = ['#c9b48c', '#b8a279', '#d6c49e', '#a8946e'];

export default {
  sol: 0.65,
  ambiante: '#5a5a78',
  eau: { fond: '#2f7f9a' },
  canal: { mur: '#3a63a8', bord: '#c2b08a' },
  preparer(ctx) {
    const [...b] = batimentsDe('poseidon'); const q = ctx.rq;
    const temple = b.find((k) => k.h > 10); this.ruines = b.filter((k) => k !== temple);
    this.temple = ctx.salle(temple.p, temple.h - 0.65);
    for (const x of [-5, -1.7, 1.7, 5]) for (const v of [-2.8, 4.2]) ctx.lampe(...q.vers3D(x, q.plancher + 3.8, v), v > 0 ? '#ffb45a' : '#ff9a4a', 1.2, 4.8);
    const z = ctx.zone('Temple sombre'); this.sortie = 35;
    lampesDeScene(ctx, z.s0 + 1, this.sortie, 4, ['#3a5aff', '#6a4aff', '#3a7aff', '#ff8a3a'], { force: 1.4 });
  },
  batir(ctx) {
    this.batirTemple(ctx);
    this.salle(ctx);
    for (const r of this.ruines) murailles(ctx, r.p, r.h - 0.65);
    this.portes(ctx);
    this.bassin(ctx);
  },

  /** Le temple : colonnade sur les quatre faces, frontons et toit à deux pans. */
  batirTemple(ctx) {
    const { m } = ctx; const { p, h } = this.temple;
    const frontons = [];
    halle(ctx, { p, h, rebord: 0, mur: '#d9cdb2', toit: '#cbbfa4', dedans: '#8a7a78', sol: '#6a5c50', plafond: '#2a2430', cadre: '#cfc2a4', facade: (mur) => {
      travees(mur, 2.7, 0, h, (k, x) => { k.couleur(MARBRE).pose(x, 0, 1.7, 1.5, 0.5, 1.5).cylindre(x, 0.5, 1.7, 0.56, 0.46, h - 2.1, 14).couleur('#ded4bc').cylindre(x, h - 1.75, 1.7, 0.46, 0.78, 0.35, 14).boite(x, h - 1.25, 1.7, 1.5, 0.3, 1.5); }, 1.5);
      bandeau(mur, h - 0.6, 1, 2.5, MARBRE); bandeau(mur, h - 0.05, 0.25, 2.8, '#ded4bc'); bandeau(mur, 0.15, 0.3, 2.9, '#cfc2a4');
      if (mur.L > 9 && mur.L < 16) frontons.push(mur);
    } });
    frontons.forEach((mur, k) => { // pans du toit derrière chaque fronton
      const { a, b, L } = mur; const t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; const n = [-t[1], t[0]]; const long = [13.6, 14.6, 22, 22][k] ?? 13; const H = L * 0.2;
      const q = (x, y, z) => [(a[0] + b[0]) / 2 + t[0] * x + n[0] * z, y, (a[1] + b[1]) / 2 + t[1] * x + n[1] * z];
      if (Math.abs(L - 13.4) < 0.5 || Math.abs(L - 13.6) < 0.4) return; // côtés longs du second corps
      const D = L / 2 + 2.7; const [g, d, s] = [q(-D, h, 2.7), q(D, h, 2.7), q(0, h + H, 2.7)]; const [g2, d2, s2] = [q(-D, h, -long), q(D, h, -long), q(0, h + H, -long)];
      ctx.essai(() => { m.couleur('#c4886a').quad(g, s, s2, g2).quad(g2, s2, s, g).quad(d, d2, s2, s).quad(s, s2, d2, d); m.couleur('#e2d8c0').tri(g, d, s).tri(s, d, g).tri(d2, g2, s2).tri(s2, g2, d2).couleur(MARBRE).poutre(g, s, 0.28, 4).poutre(s, d, 0.28, 4); });
      ctx.essai(() => { for (let i = -3; i <= 3; i++) { const y = h + 0.35; const haut = (1 - Math.abs(i) / 4.2) * H * 0.72; m.couleur('#f4eedd').poutre(q(i * D * 0.2, y, 2.85), q(i * D * 0.2, y + haut * 0.7, 2.85), 0.2, 6).boule(...q(i * D * 0.2, y + haut * 0.8, 2.85), 0.18, 0.22, 0.18, { seg: 7 }); } }); // figures sculptées
    });
  },

  /** Dedans : porte ronde sculptée, masque doré, vasques et jarres. */
  salle(ctx) {
    const { peint, lueur } = ctx; const q = ctx.rq; const h = alea(5);
    const f = plat(repereEn(ctx.reperes, this.sortie - 4.5)); const w = (a, r, d = 0) => { const p = decaler(f, Math.cos(a) * r, 1.2 + Math.sin(a) * r); return [p[0] - f.t[0] * d, p[1] - f.t[1] * d, p[2] - f.t[2] * d]; };
    const de = -0.55; const a1 = Math.PI + 0.55; const n = 26;
    for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((k) => de + ((a1 - de) * k) / n);
      ctx.essai(() => { peint.couleur(i % 2 ? '#b89ac8' : '#a585ba'); for (const d of [0, 1]) { const l = [w(a, 2.9), w(b, 2.9), w(b, 5.4), w(a, 5.4)]; peint.quad(...(d ? l : l.reverse())); } peint.couleur('#d9a04a').poutre(w(a, 2.95, 0.12), w(b, 2.95, 0.12), 0.16, 5).poutre(w(a, 5.3, 0.12), w(b, 5.3, 0.12), 0.18, 5).poutre(w(a, 4.6, 0.12), w(b, 4.6, 0.12), 0.08, 4); }, 0.05); }
    for (let i = 0; i < 9; i++) { const c = de + 0.25 + ((a1 - de - 0.5) * i) / 8; let av = null; ctx.essai(() => { for (let k = 0; k <= 14; k++) { const t = k / 14; const p = w(c + Math.sin(t * 9) * 0.13 * (1 - t * 0.4), 3.2 + t * 1.2, 0.16); if (av) peint.couleur('#e0a850').poutre(av, p, 0.11 * (1 - t * 0.5), 5); av = p; } }, 0.05); }
    ctx.essai(() => { for (const s of [-1, 1]) { peint.couleur('#e8d0a8').boule(...w(1.571 - s * 0.24, 3.95, 0.15), 0.42, 0.26, 0.2, { seg: 9 }); lueur.couleur('#ffb23a').boule(...w(1.571 - s * 0.24, 3.95, 0.34), 0.16, 0.16, 0.1, { seg: 7 }); } }, 0.05);
    scene(ctx, 'Temple sombre', 0.08, 1, () => { // masque du dieu derrière son vitrail
      lueur.couleur('#c99a1c').boule(0, 2.4, 0, 1.15, 1.5, 0.4, { seg: 16 }); peint.couleur('#3a2a08').boule(-0.42, 2.75, 0.33, 0.25, 0.11, 0.1, { seg: 8 }).boule(0.42, 2.75, 0.33, 0.25, 0.11, 0.1, { seg: 8 }).boule(0, 1.95, 0.4, 0.3, 0.1, 0.08, { seg: 8 });
      lueur.couleur('#f0c23a').poutre([0, 2.8, 0.36], [0, 2.25, 0.5], 0.12, 6); for (let k = -3; k <= 3; k++) lueur.poutre([k * 0.18, 1.75, 0.36], [k * 0.26, 0.7, 0.25], 0.12, 5, 0.03); peint.couleur('#2a2430').pose(0, 0, -0.5, 3.2, 4.4, 0.4); for (let k = -1; k <= 1; k++) peint.boite(k, 2.4, 0.62, 0.05, 3.6, 0.05).boite(0, 1.4 + (k + 1), 0.62, 2.6, 0.05, 0.05);
    });
    for (const [k, c] of [[0.05, -1], [0.14, 1], [0.2, -1], [0.27, 1]]) scene(ctx, 'Temple sombre', k, c, () => { for (let i = 0; i < 3; i++) peint.couleur(['#4a6a9a', '#b86a3a', '#7a4a6a'][i]).boule((i - 1) * 0.8, 0.6, (h() - 0.5) * 0.5, 0.36, 0.55, 0.36, { seg: 10 }).cylindre((i - 1) * 0.8, 1.05, (h() - 0.5) * 0.1, 0.16, 0.22, 0.25, 10); });
    for (let x = -5.6; x <= 5.7; x += 3.7) for (const v of [-(q.bord + 2.7), q.bord + 5.3]) { const p = q.vers3D(x, 0, v); ctx.essai(() => { peint.couleur('#b09a86').cylindre(p[0], 0, p[2], 0.6, 0.5, 9.6, 10).couleur('#8a7466').cylindre(p[0], q.plancher + 1.2, p[2], 0.62, 0.62, 0.3, 10); }, 0.2); const g = q.vers3D(x + 1.8, q.plancher + 2.6, v * 0.97); if (ctx.essai(() => peint.couleur('#3a3030').cylindre(g[0], g[1] - 0.4, g[2], 0.12, 0.32, 0.4, 8))) flamme(ctx, g[0], g[1], g[2], 0.7); }
    for (let x = -7; x <= 7; x += 2.4) ctx.essai(() => peint.couleur('#5a4030').poutre(q.vers3D(x, 9.4, -5.6), q.vers3D(x, 9.4, 7.8), 0.24, 4));
  },

  /** Arches de pierre au-dessus du canal, et le nom sur le temple. */
  portes(ctx) {
    const { m } = ctx; const h = alea(9);
    for (const [nom, k] of [['Temple sombre', 0.62], ['Bassin des ruines', 0.3], ['Retour par le lac', 0.22]]) {
      const f = plat(repereEn(ctx.reperes, u(ctx.zone(nom), k))); const base = -f.p[1];
      for (const s of [-1, 1]) for (let y = 0; y < 6; y += 0.75) for (let e = 0; e < 2; e++) ctx.essai(() => bloc(m, f, s * (3 + e * 1.1 + (y % 1.5 ? 0.2 : 0)), base + y + 0.37, 1.08, 0.72, 1.3, h), 0.1);
      for (let i = -4; i <= 4; i++) { ctx.essai(() => bloc(m, f, i * 1.0, base + 6.4, 0.98, 0.95, 1.5, h), 0.1); if (Math.abs(i) > 1 || h() < 0.4) ctx.essai(() => bloc(m, f, i * 1.0, base + 7.3, 0.98, 0.8, 1.2, h), 0.1); }
    }
   
  },

  bassin(ctx) {
    const { m } = ctx; const h = alea(14);
    for (const [nom, k, c, d] of [['Bassin des ruines', 0.42, 1, 5], ['Bassin des ruines', 0.62, -1, 5], ['Temple sombre', 0.8, 1, 4.6]]) for (let e = d; e < d + 9; e += 1) { const g = ctx.aCote(nom, k, c, e); if (ctx.essai(() => m.dans(g.x, 0, g.z, g.lacet + 0.5 * c, () => epave(m, h)), 0.3)) break; }
    for (const [nom, k, c] of [['Retour par le lac', 0.35, 1], ['Grande vague', 0.9, -1], ['Retour par le lac', 0.5, -1]]) { const g = ctx.premier([6, 7, 8, 9, 10, 12].map((d) => ctx.aCote(nom, k, c, d)), (p) => { statue(m, p.x, p.z, p.lacet); for (let i = 0; i < 8; i++) rocher(m, p.x + Math.cos(i * 0.785) * 2.6, 0.1, p.z + Math.sin(i * 0.785) * 2.6, 0.9 + h() * 0.5, PIERRES[i % 4], i); }, 0.5); if (g) break; }
    for (let i = 0; i < 26; i++) { const nom = ['Bassin des ruines', 'Premier amerrissage', 'Retour par le lac', 'Temple sombre'][i % 4]; const g = ctx.aCote(nom, h(), h() < 0.5 ? 1 : -1, 4 + h() * 5); if (ctx.dehors(g.x, g.z, EAU)) ctx.essai(() => colonne(m, g.x, g.z, 1.5 + h() * 4.5, h() < 0.4), 0.4); }
    semer(ctx, 12, 33, (x, z, a) => caisses(m, x, z, a), { max: 9, zones: ['Bassin des ruines', 'Retour par le lac'] });
    for (let i = 0; i < 46; i++) { const nom = ['Bassin des ruines', 'Premier amerrissage', 'Grande vague', 'Retour par le lac', 'Virage au-dessus des ruines'][i % 5]; const g = ctx.aCote(nom, h(), h() < 0.5 ? 1 : -1, 4.5 + h() * 8); if (ctx.dehors(g.x, g.z, EAU)) ctx.essai(() => rocher(m, g.x, ici(g.x, g.z) & EAU ? 0.2 : 0.3, g.z, 0.7 + h() * 1.5, PIERRES[i % 4], i), 0.4); }
    semerRochers(ctx, 24, PIERRES, 35, { zones: ['Montagne russe du temple', 'Virage au-dessus des ruines', 'Second lift'] });
  },
};

/** Un bloc taillé, à la distance d de la voie et à la hauteur y. */
function bloc(m, f, d, y, l, h, p, a) {
  const c = decaler(f, d, y); m.couleur(PIERRES[Math.floor(a() * 4)], 0.88 + a() * 0.16);
  m.dans(c[0], c[1], c[2], -Math.atan2(f.d[2], f.d[0]), () => m.boite(0, 0, 0, l * (0.96 + a() * 0.04), h, p * (0.92 + a() * 0.12)));
}

/** Murailles en blocs, au contour réel ; le haut est ruiné, et elles s'interrompent devant la voie. */
function murailles(ctx, p, H) {
  const { m } = ctx; const h = alea(3);
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.round(L / 1.5)); const lacet = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let k = 0; k < n; k++) {
      const haut = H - Math.max(0, Math.sin(k * 0.7 + i * 2) * 1.6) - h() * 0.8; const [x, z] = [0, 1].map((c) => a[c] + ((b[c] - a[c]) * (k + 0.5)) / n);
      for (let y = 0, j = 0; y < haut; y += 0.95, j++) if (!ctx.essai(() => m.dans(x, y + 0.47, z, lacet, () => m.couleur(PIERRES[Math.floor(h() * 4)], 0.88 + h() * 0.16).boite((j % 2 ? 0.2 : -0.2) * (L > 4 ? 1 : 0), 0, 0, L / n + 0.02, 0.94, 0.85 + h() * 0.16)), 0.25)) break; // sous un train, le mur s'arrête
    }
  });
}

/** Épave de galère : une demi-coque de bois couchée, ses membrures à nu. */
function epave(m, h) {
  const p = (x, a) => { const l = 2.2 * Math.sqrt(Math.max(0.05, 1 - (x / 5) ** 2)); return [x, 1.9 + x * 0.3 - Math.cos(a) * l * 0.95, Math.sin(a) * l]; };
  for (let x = -4.4; x <= 4.5; x += 0.98) { let av = null; const fin = 1.5 + h() * 0.5; for (let i = 0; i <= 8; i++) { const w = p(x, -0.35 + (fin * i) / 8); if (av) m.couleur('#6a5540').poutre(av, w, 0.1, 4); av = w; } }
  for (let j = 0; j < 7; j++) { const a = -0.3 + j * 0.24; let av = null; for (let x = -4.6; x <= 4.7; x += 1.16) { const w = p(x, a); if (av && h() > 0.14) m.couleur(['#7a6248', '#68533c', '#85705a'][j % 3]).poutre(av, w, 0.16, 4); av = w; } }
  m.couleur('#5e4a36').poutre([-1, 0.6, 0], [0.8, 6.4, 1.2], 0.17, 6, 0.1).poutre([-0.6, 4.3, -1.2], [1.2, 5, 2.4], 0.08, 5).poutre([-4.9, 0.2, 0], [5.2, 3.5, 0], 0.2, 5);
}
