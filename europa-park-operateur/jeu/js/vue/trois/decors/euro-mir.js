// Euro-Mir, quartier russe : la gare spatiale violette, le tube bleu vers le grand tambour où l'on monte dans le noir,
// les cinq tours de verre miroir, le module МИР et ses panneaux solaires, les rochers.
import { halle, tunnel, reserver, etoiles, alea } from '../blocs-decor.js';
import { repereEn, decaler } from '../voie.js';
import { facadeMetal, enseigne, enseigneMur, lampesDeScene, semerRochers, scene } from './accessoires.js';

const TUBE = 'Couloir vers le tambour';

export default {
  ambiante: '#454060',
  preparer(ctx) {
    const q = ctx.rq; const l = q.longueur / 2 + 2.2; const c = (a, v) => { const p = q.vers3D(a, 0, v); return [p[0], p[2]]; };
    this.gare = ctx.salle([c(-l, -(q.bord + 3.9)), c(l, -(q.bord + 3.9)), c(l, q.bord + 6.4), c(-l, q.bord + 6.4)], q.y + 6);
    const [[x, y, r, h]] = ctx.att.tours; this.tambour = { x, z: y, r, h };
    const { P, trace: { pas } } = ctx.reperes; const z = ctx.zone(TUBE);
    const loin = (s) => { const i = Math.round(s / pas) * 3; return Math.hypot(P[i] - x, P[i + 2] - y); };
    let s1 = z.s0; while (loin(s1) > r + 0.6 && s1 < z.s1) s1 += 0.5;
    this.tube = [z.s0 + 3.2, s1]; reserver(ctx, ...this.tube);
    const avant = ctx.dedans; ctx.dedans = (a, b, d, s) => avant(a, b, d, s) || (b < h && Math.hypot(a - x, d - y) < r);
    for (const a of [-6, -2, 2, 6]) { ctx.lampe(...q.vers3D(a, q.plancher + 3.7, 3.8), '#b79aff', 1.25, 4.8); ctx.lampe(...q.vers3D(a, q.plancher + 3.7, -2.6), a % 4 ? '#6a8aff' : '#ff9ad0', 1.1, 4.4); }
    lampesDeScene(ctx, ctx.zone('Tambour, bas').s0 - 6, ctx.zone('Tambour, haut').s1 - 4, 6, ['#5a5aff', '#ff4a6a', '#ffb84a', '#4aa0ff'], { d: 1.7, y: 2.2, force: 1.1, rayon: 4.4 });
  },
  sansPoteau(f) { const t = this.tambour; return f.p[1] < t.h && Math.hypot(f.p[0] - t.x, f.p[2] - t.z) < t.r + 0.4; },
  /** Aucun poteau ne traverse une tour ni la gare. */
  interdit(x, y, z, ctx) { return ctx.att.tours.some(([a, b, r, h]) => y < h && Math.hypot(x - a, z - b) < r + 0.3) || (y > ctx.rq.y - 0.5 && y < this.gare.h && ctx.dedans(x, y, z, -1)); },
  batir(ctx) {
    const { peint, lueur } = ctx; const q = ctx.rq; const h = alea(77);
    const bardage = facadeMetal({ h: this.gare.h, joint: '#b9c3c9', bande: '#2f62b0', pas: 1.6 });
    halle(ctx, { ...this.gare, mur: '#e6eaec', toit: '#cfd6da', dedans: '#8474b8', sol: '#565070', plafond: '#262038', cadre: '#7f93a8', facade: (mur) => { bardage(mur); const v = [(mur.b[0] - mur.a[0]) / mur.L, (mur.b[1] - mur.a[1]) / mur.L]; if (-v[1] * q.vers[0] + v[0] * q.vers[1] > 0.9) enseigneMur(ctx, mur, 'EURO-MIR', this.gare.h - 1.1, 9, 1.8, { couleur: '#f4f6f8', fond: '#17213a', bord: '#c8d2da' }); } });
    const pose = (f) => ctx.essai(() => peint.dans(q.centre[0], q.plancher, q.centre[1], q.lacet, () => lueur.dans(q.centre[0], q.plancher, q.centre[1], q.lacet, f)), 0.12);
    const z = (v) => v * q.cote; const l = q.longueur / 2 + 1.6;
    for (const v of [-(q.bord + 3.4), q.bord + 5.9]) for (let x = -l; x < l - 2.4; x += 2.6) { const s = Math.sign(v); pose(() => { peint.couleur('#3a3652').boite(x + 1.3, 1, z(v), 2.5, 2, 0.1); lueur.couleur(h() < 0.5 ? '#7fd6ff' : '#5a8cff').boite(x + 1.3, 2.7, z(v - s * 0.02), 2.1, 1.1, 0.06); peint.couleur('#262038').boite(x + 1.3, 2.7, z(v - s * 0.06), 0.06, 1.1, 0.04).boite(x + 1.3, 2.7, z(v - s * 0.06), 2.1, 0.06, 0.04); }); } // écrans de la salle de contrôle
    for (const v of [-1.5, 1.5, 4]) for (let x = -l; x < l - 2; x += 2.2) pose(() => lueur.couleur('#4a7cff').boite(x + 1.1, 4.7, z(v), 2.2, 0.07, 0.1));
    tunnel(ctx, ...this.tube, { l: 2.1, haut: 3.2, dedans: '#4a5078', dehors: '#e4e9ec', entree: '#4a7cd8', cerceaux: { pas: 4.5, couleurs: ['#3f74ff', '#7fa6ff'], force: 0.9 } });
    ctx.att.tours.forEach((t, i) => tour(ctx, t, i === 0));
    this.consoles(ctx);
    this.dedans(ctx, h);
    this.mir(ctx);
    semerRochers(ctx, 55, ['#9b8b74', '#86795f', '#aa9b82', '#7f8a62'], 61, { taille: 2.6, max: 12 });
  },

  /** Là où un poteau traverserait une tour, la voie est accrochée à la tour elle-même. */
  consoles(ctx) {
    const { gabarit } = ctx.passage; const L = ctx.trace.L;
    for (const { s } of ctx.manques) for (const d of [0, 2, -2, 4, -4, 6, -6]) {
      const f = repereEn(ctx.reperes, s + d); const a = decaler(f, 0, -0.42);
      const pres = (i) => { const e = Math.abs(i * gabarit.pas - f.s); return Math.min(e, L - e) < 6; };
      const [x, z, r] = ctx.att.tours.filter((t) => t[3] > a[1] + 0.6).sort((t, u) => Math.hypot(t[0] - a[0], t[1] - a[2]) - t[2] - Math.hypot(u[0] - a[0], u[1] - a[2]) + u[2])[0] ?? [0, 0, 0];
      const e = Math.hypot(x - a[0], z - a[2]); if (!r || e > r + 7) continue;
      const b = [a[0] + ((x - a[0]) * (e - r)) / e, a[1] - 0.25, a[2] + ((z - a[2]) * (e - r)) / e]; const c = [b[0], b[1] - 1.7, b[2]];
      if ([[a, b], [a, c]].some(([p, q]) => gabarit.coupe(p, q, 0.16, 0.1, pres) || gabarit.coupe(p, q, 0, 0.05, (i) => !pres(i), -0.12))) continue;
      ctx.m.couleur('#dfe5e8').poutre(a, b, 0.17, 7).poutre(a, c, 0.13, 7);
      break;
    }
  },

  /** L'intérieur du tambour : la fusée à damier, les guirlandes tournantes et les étoiles. */
  dedans(ctx, h) {
    const { peint, lueur } = ctx; const { x, z, r, h: H } = this.tambour;
    for (let y = 0; y < H - 3; y += 1.5) for (const k of [2.6, 2, 1.5, 1.1, 0.7]) if (ctx.essai(() => {
      const n = 14; const damier = Math.floor(y / 1.5) % 5 === 3;
      for (let i = 0; i < n; i++) { const p = [i, i + 1].map((j) => [x + Math.cos((j / n) * 6.2832) * k, z + Math.sin((j / n) * 6.2832) * k]); const c = damier ? (i % 2 ? '#fff0c0' : '#1a1410') : ['#d9a53a', '#a8762a', '#8a5a26'][Math.floor(y / 1.5) % 3]; (damier ? lueur : peint).couleur(c).quad([p[1][0], y, p[1][1]], [p[0][0], y, p[0][1]], [p[0][0], y + 1.5, p[0][1]], [p[1][0], y + 1.5, p[1][1]]); }
    }, 0.1)) break;
    const pts = []; for (let i = 0; i < 420; i++) { const a = h() * 6.283; pts.push([x + Math.cos(a) * (r - 0.35), 1 + h() * (H - 3), z + Math.sin(a) * (r - 0.35)]); }
    pts.filter((p) => !ctx.passage.touche(...p, 0.15)).forEach((p, i) => etoiles(lueur, [p], ['#ffb45a', '#ff5a7a', '#6a8aff', '#e8ecff'][i % 4]));
    for (let i = 0; i < 12; i++) for (let y = 1; y < H - 4; y += 3) ctx.essai(() => { const a = (i / 12) * 6.283; const p = [x + Math.cos(a) * (r - 0.4), z + Math.sin(a) * (r - 0.4)]; lueur.couleur(['#3a5aff', '#ff3a5a'][i % 2], 0.9).poutre([p[0], y, p[1]], [p[0], y + 1.6, p[1]], 0.04, 4); }, 0.05);
    scene(ctx, 'Tambour, bas', 0.1, 1, () => cosmonaute(peint, lueur), { plus: 3, dist: 2 });
  },

  /** Un module de la station Mir et ses panneaux solaires. */
  mir(ctx) {
    const { m } = ctx; const q = ctx.rq; const places = [];
    for (const v of [9, 11, 13, 15, 17]) for (const a of [-13, 13, -16, 16, -19, 19]) places.push([a, v]);
    let lieu = null;
    ctx.premier(places, ([a, v]) => {
      const [x, , z] = q.vers3D(a, 0, v); lieu = [x, z];
      m.dans(x, 0, z, q.lacet, () => {
        m.couleur('#e9edef').poutre([-4.6, 5, 0], [3.4, 5, 0], 1.65, 18).couleur('#c9d1d6').poutre([3.4, 5, 0], [4.6, 5, 0], 1.65, 18, 1.1).poutre([-4.6, 5, 0], [-5.4, 5, 0], 1.65, 18, 0.9).boule(5.6, 5, 0, 1.3, 1.3, 1.3, { seg: 14 });
        m.couleur('#c8553d'); for (const s of [-3, 1.4]) m.poutre([s - 0.12, 5, 0], [s + 0.12, 5, 0], 1.72, 18);
        m.couleur('#2f3a44'); for (const s of [-1, 1]) for (const w of [-2, 0, 2.4]) m.boule(w, 5.5, 1.55 * s, 0.3, 0.3, 0.14, { seg: 8 });
        m.couleur('#7f8a92'); for (const s of [-3.4, 2.4]) m.poutre([s, 0, 0], [s, 3.5, 0], 0.22, 8).pose(s, 0, 0, 1.4, 0.3, 1.4);
        m.poutre([0, 6.6, 0], [0, 8, 0], 0.12, 6).poutre([-7, 8, 0], [7, 8, 0], 0.08, 5);
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const a0 = s * (1.2 + k * 2); const a1 = s * (3.05 + k * 2); const w = [[Math.min(a0, a1), 7.4, 0.9], [Math.max(a0, a1), 7.4, 0.9], [Math.max(a0, a1), 8.6, -0.9], [Math.min(a0, a1), 8.6, -0.9]]; m.couleur('#2b4a8c').quad(...w).couleur('#7f8a92').quad(...[...w].reverse()); }
      });
    }, 0.4);
    if (lieu) for (const s of [0, Math.PI]) { const n = [Math.sin(q.lacet + s), Math.cos(q.lacet + s)]; enseigne(ctx, 'МИР', lieu[0] + n[0] * 1.72, 4.9, lieu[1] + n[1] * 1.72, q.lacet + s, 3, 1.3, { couleur: '#d8452f' }); }
  },
};

/** Tour de verre miroir. La première est creuse : c'est là que montent les trains. */
function tour(ctx, [x, z, r, H], creuse) {
  const { m, b, peint } = ctx; const na = Math.round((r * 6.283) / 1.5); const ny = Math.round(H / 2.2); const e = H / ny;
  const p = (i, y, k) => { const a = (i / na) * 6.2832; return [x + Math.cos(a) * k, y, z + Math.sin(a) * k]; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) {
    const [y0, y1] = [j * e, (j + 1) * e]; const a = (i / na) * 6.283;
    const ciel = 0.62 + 0.26 * (j / ny) + 0.14 * Math.sin(a * 2 + 0.7) + 0.08 * Math.sin(a * 7 + j * 1.3);
    ctx.essai(() => {
      m.couleur('#33424f').quad(p(i + 1, y0, r - 0.06), p(i, y0, r - 0.06), p(i, y1, r - 0.06), p(i + 1, y1, r - 0.06));
      b.couleur('#8fb9de', ciel).quad(p(i + 0.95, y0 + 0.07, r), p(i + 0.05, y0 + 0.07, r), p(i + 0.05, y1 - 0.07, r), p(i + 0.95, y1 - 0.07, r));
      if (creuse) peint.couleur('#3a4052', 0.85 + 0.3 * (i % 2)).quad(p(i, y0, r - 0.1), p(i + 1, y0, r - 0.1), p(i + 1, y1, r - 0.1), p(i, y1, r - 0.1));
    }, 0.04);
  }
  ctx.essai(() => m.couleur('#5f93b8').cylindre(x, H - 0.1, z, r + 0.35, r + 0.35, 0.5, na, { fond: true }).couleur('#8fa9ba').cylindre(x, H + 0.4, z, r * 0.7, r * 0.6, 0.9, 16), 0.15);
  for (let k = 1; k < 4; k++) ctx.essai(() => { for (let i = 0; i < na; i++) m.couleur('#4f7f9f').poutre(p(i, (H * k) / 4, r + 0.1), p(i + 1, (H * k) / 4, r + 0.1), 0.1, 4); }, 0.1);
  if (creuse) peint.couleur('#1c1a26').cylindre(x, 0.02, z, r - 0.2, r - 0.2, 0.03, 24);
}

function cosmonaute(m, lueur) {
  m.couleur('#dfe4ea').cylindre(-0.2, 0, 0, 0.2, 0.19, 0.95, 8).cylindre(0.2, 0, 0, 0.2, 0.19, 0.95, 8).boule(0, 1.35, 0, 0.45, 0.55, 0.36, { seg: 10 }).boule(0, 2.1, 0, 0.36, 0.36, 0.36, { seg: 12 }).poutre([0.4, 1.6, 0], [0.85, 2.1, 0.2], 0.14, 7).poutre([-0.4, 1.6, 0], [-0.7, 1.1, 0.3], 0.14, 7).boite(0, 1.4, -0.45, 0.7, 0.9, 0.35);
  lueur.couleur('#5a9aff').boule(0, 2.1, 0.17, 0.26, 0.24, 0.22, { seg: 9 });
}
