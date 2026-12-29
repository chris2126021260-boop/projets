// Blue Fire Megacoaster, quartier islandais : la grange rouge, la chaufferie de l'Artemis et ses arcs électriques,
// la piste le long du dôme de verre, puis les rochers, la bruyère et les geysers.
import { batimentsDe, halle, tunnel, reserver, lampesNeons, eclairs, geyser, rocher, repereEn, decaler, plat, alea } from '../blocs-decor.js';
import { u, facadeBois, suspension, chaudiere, enseigneMur, semer, semerRochers, personnage } from './accessoires.js';

const ROCHES = ['#7f8180', '#6d6f6e', '#92938f', '#757a72']; const MOUSSE = '#7c8f4a';

export default {
  ambiante: '#6f6a72',
  preparer(ctx) {
    const [grange, ...annexes] = batimentsDe('blue-fire');
    this.grange = ctx.salle(grange.p, grange.h);
    // Les deux premières halles sont rehaussées : la voie y entre à la hauteur du quai.
    this.annexes = annexes.map((b, i) => ctx.salle(b.p, Math.max(b.h, [9.4, 10.4][i] ?? 0)));
    const q = ctx.rq; this.lampes = [-6.5, -2.2, 2.2, 6.5].flatMap((x) => [[x, q.bord + 2.4], [x, -(q.bord + 1.8)]]).map(([x, v]) => q.vers3D(x, q.plancher + 3.9, v));
    for (const [x, y, z] of this.lampes) ctx.lampe(x, y - 0.4, z, '#ffd9a8', 0.95, 4.6);
    const c = ctx.zone("Chaufferie de l'Artemis"); const s = ctx.zone('Sas de lancement');
    lampesNeons(ctx, c.s0 + 2, c.s1, 7, ['#ff4a24', '#ff7a34', '#4a7cff'], 1.5);
    lampesNeons(ctx, s.s0, s.s1, 5, ['#4a8cff', '#7fb0ff'], 1.6);
    const t = ctx.zone('Tunnel dans les rochers'); const b = ctx.zone('Bosse et tunnel');
    this.tunnels = [[u(t, 0.4), u(t, 0.85)], [u(b, 0.62), u(b, 0.86)]];
    for (const [a, z] of this.tunnels) { reserver(ctx, a, z); lampesNeons(ctx, a, z, 5, ['#e8e4da'], 1.3); }
  },
  batir(ctx) {
    const { peint } = ctx; const q = ctx.rq; const { p, h } = this.grange;
    const bois = facadeBois({ h });
    halle(ctx, { p, h, mur: '#8d2a24', toit: '#4d5052', dedans: '#5d3a2a', sol: '#4a4038', plafond: '#2b221e', cadre: '#f1ede4', rebord: 0.4, facade: (mur) => { bois(mur); if (mur.L > 14) enseigneMur(ctx, mur, 'blue fire', h - 2, 8, 2, { couleur: '#5fb4ff' }); } });
    for (const a of this.annexes) halle(ctx, { ...a, mur: '#8d2a24', toit: '#5a5d5c', dedans: '#4d2f26', sol: '#33302e', plafond: '#1d1a1c', cadre: '#5a4030', rebord: 0.3, facade: facadeBois({ h: a.h, pas: 4 }) });
    for (const [x, y, z] of this.lampes) suspension(ctx, x, y, z, h - 0.3, { couleur: '#2f4a3a' });
    for (let x = -8; x <= 8; x += 4) ctx.essai(() => peint.couleur('#4a2f20').poutre(q.vers3D(x, h - 1.5, -5.6), q.vers3D(x, h - 1.5, 7.6), 0.18, 4).poutre(q.vers3D(x, h - 3.4, 7.4), q.vers3D(x, h - 1.6, 5.4), 0.13, 4)); // fermes de la charpente
    this.chaufferie(ctx);
    this.piste(ctx);
    this.rochers(ctx);
  },

  /** Chaudières, tuyaux, soudeurs et arcs électriques avant le lancement. */
  chaufferie(ctx) {
    const { peint, lueur } = ctx; const h = alea(8);
    const c = "Chaufferie de l'Artemis"; const s = 'Sas de lancement';
    const o = { dist: ctx.att.gabarit.l + 1.3, plus: 2.4, marge: 0.12 };
    for (const [nom, k, cote] of [[c, 0.12, 1], [c, 0.24, -1], [c, 0.36, 1], [c, 0.5, -1], [c, 0.62, 1], [c, 0.76, -1], [c, 0.9, 1], [s, 0.25, -1], [s, 0.6, 1]]) ctx.bord(nom, k, cote, () => chaudiere(ctx, 0.75 + h() * 0.35, 2.7 + h() * 1.4, ['#8a5a38', '#6d6a60', '#9a6a3a'][Math.floor(h() * 3)]), o);
    for (const [nom, k, cote] of [[c, 0.3, 1], [c, 0.68, -1], [s, 0.45, -1]]) ctx.bord(nom, k, cote, () => { peint.couleur('#6b4a2e').pose(0, 0, 0, 1.6, 0.7, 1.2); peint.dans(0, 0.7, 0, 0, () => { personnage(peint, 0, 0, '#d8e23a'); peint.couleur('#f4f4f0').boule(0, 1.78, 0, 0.18, 0.12, 0.2, { seg: 8 }); }); }, o); // mécanicien en gilet jaune, casque blanc
    for (const [nom, k, cote] of [[c, 0.43, -1], [c, 0.83, 1], [s, 0.8, -1], [s, 0.1, 1]]) ctx.bord(nom, k, cote, () => { peint.couleur('#4a5058').pose(0, 0, 0, 1.4, 2.5, 0.7); for (let i = 0; i < 8; i++) lueur.couleur(['#ff3a30', '#ffc65a', '#7fffb0', '#5fb4ff'][i % 4]).boite(-0.45 + (i % 4) * 0.3, 1.7 + Math.floor(i / 4) * 0.35, 0.37, 0.13, 0.13, 0.03); }, o);
    for (const z of [ctx.zone(c), ctx.zone(s)]) for (let a = z.s0 + 2; a < z.s1 - 3; a += 3) { // gros tuyaux au plafond
      const [f, g] = [repereEn(ctx.reperes, a), repereEn(ctx.reperes, a + 3)].map(plat);
      for (const [d, y, r, col] of [[-1.6, 4.1, 0.28, '#7a7d80'], [1.7, 4.3, 0.2, '#8a5a38']]) ctx.essai(() => peint.couleur(col).poutre(decaler(f, d, y - f.p[1] + 3.2), decaler(g, d, y - g.p[1] + 3.2), r, 10), 0.05);
    }
    const z = ctx.zone(s); const pt = (k, d, y) => decaler(plat(repereEn(ctx.reperes, u(z, k))), d, y);
    eclairs(ctx, [[pt(0.45, -2.3, 0.4), pt(0.5, -2.1, 3.4)], [pt(0.62, 2.3, 0.4), pt(0.68, 2.1, 3.4)], [pt(0.75, -2.2, 3.5), pt(0.78, 2.2, 3.5)]], [1, 2, 4.5]);
    geyser(ctx, ...pt(0.7, 2.4, 0), { periode: 5, duree: 1.8, force: 3 });
    // Cadre de bois et porte grande ouverte vers la piste
    const f = plat(repereEn(ctx.reperes, z.s1 - 2)); ctx.essai(() => { peint.couleur('#5a4a3a'); for (const d of [-2.3, 2.3]) peint.poutre(decaler(f, d, -0.9), decaler(f, d, 3.6), 0.2, 4); peint.poutre(decaler(f, -2.5, 3.6), decaler(f, 2.5, 3.6), 0.22, 4); });
  },

  /** La piste de lancement : clôture basse et rampes de lumière bleue. */
  piste(ctx) {
    const { m, lueur } = ctx; const z = ctx.zone('Piste de lancement');
    for (let s = z.s0 + 2; s < z.s1 - 8; s += 3) for (const c of [-1, 1]) {
      const [f, g] = [repereEn(ctx.reperes, s), repereEn(ctx.reperes, s + 3)].map(plat); const b = -f.p[1];
      ctx.essai(() => { m.couleur('#3f6a4a'); for (const y of [0.4, 1.2]) m.poutre(decaler(f, 3.4 * c, b + y), decaler(g, 3.4 * c, b + y), 0.03, 4); m.poutre(decaler(f, 3.4 * c, b), decaler(f, 3.4 * c, b + 1.4), 0.05, 4); });
      ctx.essai(() => lueur.couleur('#5fb4ff').poutre(decaler(f, 1.75 * c, -0.75), decaler(g, 1.75 * c, -0.75), 0.03, 4), 0.05);
    }
  },

  /** Falaises autour du looping, deux tunnels dans la roche, bruyère rose et geysers. */
  rochers(ctx) {
    const { m } = ctx; const h = alea(29);
    this.tunnels.forEach(([a, b], k) => {
      tunnel(ctx, a, b, { l: 2.6, haut: 3.9, bas: -1.6, dedans: '#55524e', dehors: '#74766f', entree: '#83847e', epais: 0.9 });
      for (let s = a; s <= b; s += 1.6) for (const [d, y] of [[-4.4, 0], [4.4, 0], [-3.6, 3.6], [3.6, 3.6], [0, 5.4], [-6, -1], [6, -1]]) { const f = plat(repereEn(ctx.reperes, s)); const p = decaler(f, d + (h() - 0.5), y + (h() - 0.5)); ctx.essai(() => rocher(m, ...p, 1.5 + h() * 1.1, ROCHES[Math.floor(h() * 4)], Math.floor(h() * 90) + k), 0.35); }
    });
    for (const [nom, k, c, d] of [['Looping', 0.05, 1, 6], ['Looping', 0.95, -1, 6], ['Passage dans le looping', 0.3, 1, 8], ['Hélice du volcan', 0.5, 1, 6], ['Hélice du volcan', 0.8, -1, 7], ['Tunnel dans les rochers', 0.2, -1, 8], ['Fer à cheval à double vrille', 0.1, 1, 9], ['Vrille finale', 0.5, 1, 7]]) { // pitons
      const q = ctx.aCote(nom, k, c, d);
      for (let i = 0; i < 26; i++) { const a = h() * 6.283; const r = h() * 4.6; const y = h() * h() * 7 * (1 - r / 7); const x = q.x + Math.cos(a) * r; const z = q.z + Math.sin(a) * r; if (ctx.dehors(x, z)) ctx.essai(() => rocher(m, x, y, z, 1.3 + h() * 1.3, i % 6 === 0 ? MOUSSE : ROCHES[i % 4], i), 0.4); }
    }
    semerRochers(ctx, 46, ROCHES, 29, { taille: 2.4, max: 15, zones: ['Looping', 'Tunnel dans les rochers', 'Hélice du volcan', 'Bosse et tunnel', 'Vrille finale', 'Grand virage relevé'] });
    semer(ctx, 90, 31, (x, z, a, i) => { for (let k = 0; k < 3; k++) m.couleur(['#b0588f', '#8f4a86', '#c7788f', '#7c8f4a'][(i + k) % 4]).boule(x + (a() - 0.5) * 1.6, 0.2, z + (a() - 0.5) * 1.6, 0.55, 0.36, 0.55, { seg: 6 }); }, { max: 14 }); // bruyère
    for (const [nom, k, c] of [['Looping', 0.3, 1], ['Hélice du volcan', 0.4, -1], ['Grand virage relevé', 0.8, 1]]) { const p = ctx.bord(nom, k, c, () => rocher(m, 0, 0.1, 0, 1.3, '#6b6f70', 3), { dist: 6, plus: 6, marge: 1 }); if (p) geyser(ctx, p.x, 1, p.z); }
  },
};
