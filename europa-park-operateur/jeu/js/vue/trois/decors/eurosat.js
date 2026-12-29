// Eurosat – CanCan Coaster, quartier français : la grande boule argentée, le Moulin Rouge en façade, et dans le noir
// les danseuses de cancan, les étoiles, la lune, la montgolfière, le moulin en feu et la tour Eiffel verte.
import { batimentsDe, halle, etoiles, neons, lampesNeons, dansPolygone, repereEn, decaler, plat, alea } from '../blocs-decor.js';
import { Modele } from '../geo.js';
import { u, baie, travees, bandeau, enseigne, enseigneMur, etoile } from './accessoires.js';

const ROUGE = '#a8202e'; const OR = '#e2b04a';

export default {
  ambiante: '#4d4263',
  preparer(ctx) {
    const { x, y, z, r } = ctx.att.sphere; // y vers le sud dans les données, z : hauteur
    this.boule = { x, y: z, z: y, r };
    const [avant, dome] = batimentsDe('eurosat');
    // Le bâtiment réel, élargi là où la boule en déborde
    const rayon = (a) => { let k = 23.4; const [i, j] = [Math.cos(a), Math.sin(a)]; dome.p.forEach((p, n) => { const s = dome.p[(n + 1) % dome.p.length]; const [ax, ay, dx, dy] = [p[0] - x, p[1] - y, s[0] - p[0], s[1] - p[1]]; const d = i * dy - j * dx; if (Math.abs(d) < 1e-6) return; const t = (ax * dy - ay * dx) / d; const v = (ax * j - ay * i) / d; if (v >= 0 && v <= 1 && t > 0) k = Math.max(k, t); }); return k; };
    const contour = Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * 6.2832; return [x + Math.cos(a) * rayon(a), y + Math.sin(a) * rayon(a)]; });
    // La maison voisine s'arrête à la paroi de la boule
    const bord = avant.p.flatMap((a, i) => { const b = avant.p[(i + 1) % avant.p.length]; const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6)); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); })
      .map(([a, c]) => { const d = Math.hypot(a - x, c - y); return d < 24.9 ? [x + ((a - x) / d) * 24.9, y + ((c - y) / d) * 24.9] : [a, c]; }).filter((q, i, l) => { const o = l[(i + l.length - 1) % l.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 0.3; });
    this.avant = ctx.salle(bord, avant.h); this.dome = ctx.salle(contour, dome.h);
    const q = ctx.rq; const l = q.longueur / 2 + 3;
    const c = (a, v) => { const p = q.vers3D(a, 0, v); return [p[0], p[2]]; };
    this.gare = ctx.salle([c(-l, -(q.bord + 4.2)), c(l, -(q.bord + 4.2)), c(l, q.bord + 6.6), c(-l, q.bord + 6.6)], 8.6);
    const avantD = ctx.dedans; const b = this.boule;
    this.dansBoule = (a, h, e) => Math.hypot(a - b.x, h - b.y, e - b.z) < b.r;
    ctx.dedans = (a, h, e, s) => (h > 4 && this.dansBoule(a, h, e)) || avantD(a, h, e, s);
    for (const x0 of [-7, -2.4, 2.4, 7]) for (const v of [-2.8, 4]) { const p = q.vers3D(x0, q.plancher + 4.2, v); ctx.lampe(...p, '#ffa45a', 1.15, 4.4); }
    const zs = ctx.trace.zones; const f = zs.find((k) => k.nom === 'Frein final');
    lampesNeons(ctx, zs[1].s0 + 12, zs[2].s0, 7, ['#ff3a4a'], 1.4);
    lampesNeons(ctx, zs[2].s0, f.s0, 26, ['#7a6cff', '#ff5a6a', '#ffb04a'], 0.9);
    lampesNeons(ctx, f.s0, f.s1 + 20, 9, ['#ff8a4a'], 1.1);
    const m = ctx.zone('Lune, étoiles et moulin'); this.moulin = [u(m, 0.44), u(m, 0.6)]; lampesNeons(ctx, ...this.moulin, 6, ['#ff5a24'], 2);
  },
  batir(ctx) {
    this.coque(ctx);
    const { m } = ctx; const b = this.boule;
    halle(ctx, { ...this.avant, mur: '#efe6d2', toit: '#5d7f96', dedans: '#2a2232', cadre: '#d9c9a4', facade: (mur) => { travees(mur, 3.8, 1, 7.5, (k, x) => { baie(k, x, 0.8, 1.5, 2.6, { cadre: '#fbf5e6', vitre: '#3a4652' }); baie(k, x, 4.6, 1.3, 2.2, { cadre: '#fbf5e6', vitre: '#3a4652', arc: false, meneau: true }); }, 2.4); bandeau(mur, 4, 0.3, 0.3, '#d9b04a'); bandeau(mur, 8.7, 0.5, 0.4, '#fbf5e6'); } });
    halle(ctx, { ...this.dome, sansToit: true, vide: (x, y, z) => dansPolygone(this.gare.p, x, z), mur: '#c9ced2', dedans: '#2c2836', sol: '#211d2a', cadre: '#8b9296', facade: (mur) => { travees(mur, 1.8, 0, 6, (k, x) => k.couleur('#b3babf').boite(x, 3, 0.05, 0.12, 6, 0.1), 0.3); bandeau(mur, 5.6, 0.8, 0.2, '#e9edf0'); } });
    // Toit du bâtiment : un anneau entre la boule et les murs
    const h = this.dome.h; const c = this.dome.p; const rb = Math.sqrt(b.r ** 2 - (b.y - h) ** 2) - 0.7;
    c.forEach((p, i) => {
      const q = c[(i + 1) % c.length]; const [d, e] = [p, q].map(([x, z]) => Math.hypot(x - b.x, z - b.z)); const n = Math.max(1, Math.round((Math.max(d, e) - rb) / 1.8));
      const pt = ([x, z], l, k) => { const r = (rb + (l - rb) * k) / l; return [b.x + (x - b.x) * r, h, b.z + (z - b.z) * r]; };
      for (let k = 0; k < n; k++) {
        const w = [pt(p, d, k / n), pt(q, e, k / n), pt(q, e, (k + 1) / n), pt(p, d, (k + 1) / n)];
        if (dansPolygone(this.gare.p, (w[0][0] + w[2][0]) / 2, (w[0][2] + w[2][2]) / 2)) continue;
        ctx.essai(() => { m.couleur('#9aa2a7').quad(...[...w].reverse()); ctx.peint.couleur('#2a2438').quad(...w.map(([x, y, z]) => [x, y - 0.15, z])); }, 0.05);
      }
    });
    this.station(ctx);
    this.nuit(ctx);
  },

  /** La sphère : panneaux en pointe de diamant, argentés dehors, noirs dedans. */
  coque(ctx) {
    const { m, peint } = ctx; const { x, y, z, r } = this.boule; const h = alea(15);
    const na = 52; const np = 24; const pf = Math.acos((this.dome.h - 0.9 - y) / r);
    const pt = (i, j, k) => { const a = ((i + (j % 2) * 0.5) / na) * 6.2832; const p = (j / np) * pf; return [x + Math.sin(p) * Math.cos(a) * k, y + Math.cos(p) * k, z + Math.sin(p) * Math.sin(a) * k]; };
    const pointe = (a, b, c, k) => { const o = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3); const d = [o[0] - x, o[1] - y, o[2] - z]; const l = Math.hypot(...d); return o.map((v, i) => v + (d[i] / l) * k); };
    for (let j = 0; j < np; j++) for (let i = 0; i < na; i++) {
      const tris = j % 2 ? [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]] : [[[i, j], [i + 1, j], [i, j + 1]], [[i + 1, j], [i + 1, j + 1], [i, j + 1]]];
      for (const t of tris) {
        if (!j && t[0][1] === 0 && t[1][1] === 0) continue;
        const [a, b, c] = t.map(([p, q]) => pt(p, q, r)); const s = pointe(a, b, c, 0.42);
        const clair = 0.9 + h() * 0.1; const sombre = 0.8 + h() * 0.4;
        const [d, e, f] = t.map(([p, q]) => pt(p, q, r - 0.25)); const g = pointe(d, e, f, -0.6);
        if (!ctx.essai(() => m.couleur('#dfe5e9', clair).tri(a, b, s).tri(b, c, s).tri(c, a, s), 0.02)) continue;
        if (!ctx.essai(() => peint.couleur('#4a4458', sombre).tri(e, d, g).tri(f, e, g).tri(d, f, g), 0.02)) peint.couleur('#4a4458', sombre).tri(e, d, f);
      }
    }
  },

  /** La gare de brique et de velours rouge, sous les guirlandes d'ampoules. */
  station(ctx) {
    const { p, h } = this.gare; const { m, peint, lueur } = ctx; const q = ctx.rq;
    halle(ctx, { p, h, mur: ROUGE, toit: '#6d1a24', dedans: '#7a3a30', sol: '#5a3a34', plafond: '#2a1418', cadre: OR, facade: (mur) => {
      travees(mur, 3.4, 0.8, h - 1.5, (k, x) => { baie(k, x, 0.9, 1.5, 3.2, { cadre: '#d8374a', vitre: '#3a1a22' }); baie(k, x, 5, 1.1, 1.8, { cadre: '#d8374a', vitre: '#3a1a22' }); }, 2.4);
      bandeau(mur, 4.6, 0.4, 0.5, '#d8374a'); bandeau(mur, h - 0.4, 0.7, 0.6, '#d8374a');
      const n = Math.floor(mur.L / 0.6); for (let i = 0; i < n; i++) { const x = (i + 0.5) * 0.6 - mur.L / 2; const t = [(mur.b[0] - mur.a[0]) / mur.L, (mur.b[1] - mur.a[1]) / mur.L]; if (mur.libre(x - 0.1, x + 0.1, 4.4, 4.8)) lueur.couleur('#ffd27a').boule((mur.a[0] + mur.b[0]) / 2 + t[0] * x - t[1] * 0.55, 4.6, (mur.a[1] + mur.b[1]) / 2 + t[1] * x + t[0] * 0.55, 0.08, 0.08, 0.08, { seg: 5 }); }
    } });
    const face = p[2]; const autre = p[3]; const mur = { a: autre, b: face, L: Math.hypot(face[0] - autre[0], face[1] - autre[1]) };
    const devant = { a: mur.b, b: mur.a, L: mur.L };
    const sens = ((mur.b[0] - mur.a[0]) * q.vers[1] - (mur.b[1] - mur.a[1]) * q.vers[0]) > 0 ? mur : devant; // le mur vu du chemin
    enseigneMur(ctx, sens, 'CAN CAN COASTER', 6.6, 9, 1.7, { couleur: '#ffe3b0', fond: '#1f4c5c', bord: '#e4574f' });
    // Le Moulin Rouge, posé sur le toit
    const [cx, , cz] = q.vers3D(-6.5, 0, 3.6); const lacet = Math.atan2(q.vers[0], q.vers[1]);
    m.dans(cx, h, cz, lacet, () => { m.couleur(ROUGE).cylindre(0, 0, 0, 2.9, 2.3, 4, 14).couleur('#d8374a').cylindre(0, 3.9, 0, 2.7, 2.7, 0.35, 14).couleur('#8f1f2c').boule(0, 4.2, 0, 2.4, 1.9, 2.4, { seg: 14, bas: Math.PI / 2 }).cylindre(0, 6, 0, 0.35, 0.05, 1, 8); for (let i = -1; i <= 1; i++) baie(m, i * 0.95, 1.1, 0.5, 1.6, { cadre: OR, vitre: '#ffcf7a', bord: 0.1 }); });
    enseigne(ctx, 'MOULIN ROUGE', cx + Math.sin(lacet) * 3, h + 0.75, cz + Math.cos(lacet) * 3, lacet, 5.6, 1.1, { couleur: '#fff3e0' });
    const a = new Modele();
    for (let i = 0; i < 4; i++) { const t = (i / 4) * 6.283 + 0.5; const [c, s] = [Math.cos(t), Math.sin(t)]; const w = (l, d) => [c * l - s * d, s * l + c * d, 0];
      a.couleur('#c22b3c').poutre(w(0, 0), w(5.6, 0), 0.1, 4).poutre(w(1.2, 0.95), w(5.6, 0.95), 0.05, 4); for (let k = 1; k <= 8; k++) a.poutre(w(0.6 + k * 0.62, 0), w(0.6 + k * 0.62, 0.95), 0.04, 3); }
    a.couleur(OR).boule(0, 0, 0.1, 0.35, 0.35, 0.25, { seg: 10 });
    const o = ctx.mobile(a); o.position.set(cx + Math.sin(lacet) * 2.9, h + 3.7, cz + Math.cos(lacet) * 2.9); o.castShadow = true;
    ctx.animations.push((t) => o.rotation.set(0, lacet, t * 0.35, 'YXZ'));
    // Dedans : rideaux en feston, guirlandes, briques
    const z = (v) => v * q.cote; const L = q.longueur / 2 + 1.6;
    const pose = (f) => ctx.essai(() => peint.dans(q.centre[0], q.plancher, q.centre[1], q.lacet, () => lueur.dans(q.centre[0], q.plancher, q.centre[1], q.lacet, f)), 0.12);
    for (const v of [-(q.bord + 0.6), q.bord + 0.9, q.bord + 4.6]) for (let x = -L; x < L - 1.5; x += 2.1) pose(() => {
      for (let i = 0; i < 7; i++) { const [a0, a1] = [i, i + 1].map((k) => { const t = k / 7; return [x + t * 2.1, 4.5 - Math.sin(t * Math.PI) * 0.6]; }); const s = i % 2 ? 1 : 0.72; for (const d of [0, 1]) { const w = [[a0[0], a0[1] - 0.55, z(v)], [a1[0], a1[1] - 0.55, z(v)], [a1[0], 5.1, z(v)], [a0[0], 5.1, z(v)]]; peint.couleur('#c22035', s).quad(...(d ? w : [...w].reverse())); } peint.couleur(OR).poutre([a0[0], a0[1] - 0.57, z(v)], [a1[0], a1[1] - 0.57, z(v)], 0.05, 4); }
      for (let i = 0; i < 4; i++) lueur.couleur('#ffd99a').boule(x + 0.26 + i * 0.52, 5.15, z(v), 0.075, 0.075, 0.075, { seg: 5 });
    });
    const f = plat(repereEn(ctx.reperes, ctx.zone('Gare').s1 + 3)); // l'arche du tunnel enchanté
    ctx.essai(() => { peint.couleur('#caa04a'); const r = 2.5; let av = null; for (let i = 0; i <= 14; i++) { const t = (i / 14) * Math.PI; const w = decaler(f, Math.cos(t) * r, 1.5 + Math.sin(t) * r); if (av) peint.poutre(av, w, 0.09, 5); if (i % 2) peint.poutre(w, decaler(f, Math.cos(t) * (r + 0.6), 1.5 + Math.sin(t) * (r + 0.6)), 0.05, 4); av = w; } for (const s of [-1, 1]) peint.poutre(decaler(f, r * s, -1), decaler(f, r * s, 1.5), 0.1, 6); }, 0.1);
    const w = decaler(f, 0, 4.4); enseigne(ctx, 'TUNNEL ENCHANTÉ', ...w, Math.atan2(-f.t[0], -f.t[2]), 3.8, 0.7, { couleur: '#ffe0a0' });
  },

  /** Les scènes lumineuses, suspendues dans le noir. */
  nuit(ctx) {
    const { peint, lueur } = ctx; const { x, y, z, r } = this.boule; const h = alea(4);
    const pts = []; for (let i = 0; i < 260; i++) { const a = h() * 6.283; const p = Math.acos(1 - h() * 1.3); const k = r - 1.6; pts.push([x + Math.sin(p) * Math.cos(a) * k, y + Math.cos(p) * k, z + Math.sin(p) * Math.sin(a) * k]); }
    etoiles(lueur, pts, '#8f94ff');
    // Tambour du lift en spirale
    const l = ctx.zone('Lift en spirale, milieu'); const c = [0, 0]; const { P, trace: { pas } } = ctx.reperes; let n = 0;
    for (let i = Math.round(l.s0 / pas); i < l.s1 / pas; i += 4) { c[0] += P[i * 3]; c[1] += P[i * 3 + 2]; n++; }
    c[0] /= n; c[1] /= n;
    for (const rt of [5, 4, 3, 2.2, 1.4]) if (ctx.essai(() => { peint.couleur('#5a1c2c').cylindre(c[0], 0, c[1], rt, rt, 24, 24); for (let j = 0; j < 8; j++) for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283 + j * 0.16; lueur.couleur(j % 2 ? '#ffd98a' : '#ff6a7a').boule(c[0] + Math.cos(a) * (rt + 0.05), 2 + j * 2.9, c[1] + Math.sin(a) * (rt + 0.05), 0.1, 0.1, 0.1, { seg: 4 }); } }, 0.25)) break;
    neons(ctx, ctx.zone('Entrée du tambour').s0 + 14, ctx.zone('Lift en spirale, bas').s0, 5, ['#ff2f3f'], 2.5);
    neons(ctx, ctx.zone('Tunnel enchanté').s0 + 6, ctx.zone('Tunnel enchanté').s1 - 8, 4, ['#ff2a3a', '#ffe08a', '#ff2a3a', '#6a7cff'], 2.4);
    for (const [nom, k, cote] of [['Plongée vers la ville lumière', 0.3, 1], ['Plongée vers la ville lumière', 0.7, -1], ['Danseuses du cancan', 0.1, 1], ['Danseuses du cancan', 0.3, -1], ['Danseuses du cancan', 0.5, 1], ['Danseuses du cancan', 0.72, -1], ['Danseuses du cancan', 0.9, 1]]) placer(ctx, nom, k, cote, 3, () => danseuse(ctx, h));
    for (let i = 0; i < 26; i++) { const [nom, k] = [['Plongée vers la ville lumière', 'Danseuses du cancan', 'Lune, étoiles et moulin'][i % 3], h()]; placer(ctx, nom, k, h() < 0.5 ? 1 : -1, 2.6, () => etoile(lueur, 0, 1 + h() * 1.4, 0, 0.5 + h() * 0.45, '#d8e04a')); }
    placer(ctx, 'Lune, étoiles et moulin', 0.18, 1, 4, () => { lueur.couleur('#e8cf4a').boule(0, 1.8, 0, 1.6, 1.6, 0.8, { seg: 18 }); peint.couleur('#6b5418'); for (const s of [-1, 1]) peint.boule(0.52 * s, 2.2, 0.72, 0.24, 0.13, 0.12, { seg: 8 }); peint.boule(0, 1.75, 0.8, 0.2, 0.34, 0.2, { seg: 8 }).boule(0, 1.12, 0.72, 0.6, 0.12, 0.12, { seg: 8 }); });
    placer(ctx, 'Plongée vers la ville lumière', 0.5, 1, 4.5, () => { for (let i = 0; i < 12; i++) { const [a, b] = [i, i + 1].map((k) => (k / 12) * 6.283); const an = [0, 1, 2, 3, 4, 5, 6].map((k) => { const p = 0.1 + (k / 6) * 2.4; const q = 2 * Math.sin(p) * (p > 1.6 ? 0.92 : 1); return [q, 3.4 + Math.cos(p) * 2.2]; }); for (let k = 0; k < 6; k++) lueur.couleur(i % 2 ? '#3a62c8' : '#e08a2a').quad([Math.cos(b) * an[k + 1][0], an[k + 1][1], Math.sin(b) * an[k + 1][0]], [Math.cos(a) * an[k + 1][0], an[k + 1][1], Math.sin(a) * an[k + 1][0]], [Math.cos(a) * an[k][0], an[k][1], Math.sin(a) * an[k][0]], [Math.cos(b) * an[k][0], an[k][1], Math.sin(b) * an[k][0]]); } peint.couleur('#a87a44').boite(0, 0.3, 0, 0.9, 0.7, 0.9); for (const a of [-0.4, 0.4]) for (const b of [-0.4, 0.4]) peint.poutre([a, 0.6, b], [a * 1.8, 1.8, b * 1.8], 0.03, 3); });
    for (const k of [0.8, 0.95]) placer(ctx, 'Lune, étoiles et moulin', k, 1, 3, () => { for (const [a, b, q] of [[0, 0, 0.9], [0.9, -0.15, 0.65], [-0.9, -0.12, 0.7], [0.3, 0.4, 0.6]]) lueur.couleur('#3a86c8', 0.8).boule(a, 1.6 + b, 0, q, q * 0.6, 0.25, { seg: 9 }); });
    this.moulinEnFeu(ctx);
    this.tourEiffel(ctx, h);
  },

  /** Le moulin orange dont la porte est un tunnel de néons rouges. */
  moulinEnFeu(ctx) {
    const { lueur } = ctx; const [s0, s1] = this.moulin;
    neons(ctx, s0, s1, 2.4, ['#ff2a20', '#ff5a24'], 2.2);
    const f = plat(repereEn(ctx.reperes, s0 - 0.6)); const p = (a, b) => decaler(f, a, b);
    ctx.essai(() => { // façade percée d'une arche
      const n = 12; const ar = (i, r) => { const t = (i / n) * Math.PI; return p(Math.cos(t) * r, 1.2 + Math.sin(t) * r); };
      for (let i = 0; i < n; i++) for (const d of [0, 1]) { const q = [ar(i, 2.5), ar(i, 3.5), ar(i + 1, 3.5), ar(i + 1, 2.5)]; lueur.couleur('#c2541a').quad(...(d ? q : q.reverse())); }
      for (let i = 0; i <= n; i++) lueur.couleur('#ffe08a').boule(...ar(i, 2.62), 0.1, 0.1, 0.1, { seg: 5 });
    }, 0.05);
    ctx.essai(() => { for (const d of [0, 1]) { const q = [p(-1.5, 4.5), p(1.5, 4.5), p(1, 6.6), p(-1, 6.6)]; lueur.couleur('#e06a1c').quad(...(d ? q : q.reverse())); } }, 0.1);
    for (let i = 0; i < 4; i++) ctx.essai(() => { const t = 0.785 + (i / 4) * 6.283; const w = (l, d) => p(Math.cos(t) * l - Math.sin(t) * d, 5.6 + Math.sin(t) * l + Math.cos(t) * d); lueur.couleur('#ffb82a').poutre(w(0.2, 0), w(3.4, 0), 0.07, 4).poutre(w(0.8, 0.6), w(3.4, 0.6), 0.05, 4); for (let k = 0; k < 6; k++) lueur.poutre(w(0.8 + k * 0.5, 0), w(1.05 + k * 0.5, 0.6), 0.03, 3); }, 0.1);
  },

  tourEiffel(ctx, h) {
    const { x, z } = this.boule; const { lueur } = ctx; const places = [];
    for (let r = 2; r < 17; r += 1.5) for (let i = 0; i < 16; i++) places.push([x + Math.cos(i * 0.3927 + r) * r, z + Math.sin(i * 0.3927 + r) * r]);
    for (const H of [15, 11, 8]) if (ctx.premier(places, ([a, b]) => {
      const R = (k) => 2.1 * (H / 15) * (1 - k) ** 1.9 + 0.12;
      for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) { const pt = (j, q) => { const t = 0.785 + j * 1.571; return [a + Math.cos(t) * R(q / 8), (q / 8) * H, b + Math.sin(t) * R(q / 8)]; }; lueur.couleur('#1f8f5a', 0.7 + h() * 0.4).poutre(pt(i, k), pt(i, k + 1), 0.07, 4).poutre(pt(i, k + 1), pt(i + 1, k + 1), 0.05, 4).poutre(pt(i, k), pt(i + 1, k + 1), 0.03, 3).poutre(pt(i + 1, k), pt(i, k + 1), 0.03, 3); }
    }, 0.25)) return;
  },
};

/** Suspend une scène au bord de la voie, tournée vers le train qui arrive. */
function placer(ctx, nom, k, cote, dist, f) {
  const z = ctx.zone(nom); const g = repereEn(ctx.reperes, u(z, k)); const lacet = Math.atan2(-g.t[0], -g.t[2]);
  for (const c of [cote, -cote]) for (let d = dist; d < dist + 5; d += 0.7) {
    const w = decaler(plat(g), d * c, 0);
    if (Math.hypot(w[0] - ctx.att.sphere.x, w[2] - ctx.att.sphere.y) > 19) continue;
    if (ctx.essai(() => ctx.peint.dans(w[0], w[1] - 0.6, w[2], lacet, () => ctx.lueur.dans(w[0], w[1] - 0.6, w[2], lacet, f)), 0.12)) return true;
  }
  return false;
}

/** Danseuse de cancan : robe bleue et jupons rouges, jambe levée, coiffe à plumes. */
function danseuse({ lueur }, h) {
  const m = lueur; const s = h() < 0.5 ? 1 : -1; const peau = '#f2b8a0';
  m.couleur(peau).poutre([0, 0, 0], [0.02 * s, 0.7, 0], 0.07, 6).poutre([0.02 * s, 0.7, 0], [0, 1.35, 0], 0.09, 6);
  m.poutre([0.05 * s, 1.4, 0.05], [0.75 * s, 1.75, 0.1], 0.1, 6).poutre([0.75 * s, 1.75, 0.1], [1.35 * s, 2.2, 0.1], 0.07, 6);
  m.couleur('#141a5a').poutre([1.35 * s, 2.2, 0.1], [1.45 * s, 2.45, 0.1], 0.08, 5).boite(0, 0.02, 0.05, 0.16, 0.1, 0.3);
  for (let i = 0; i < 9; i++) { // jupons en éventail
    const [a, b] = [i, i + 1].map((k) => -0.5 + (k / 9) * 3.6); const q = (t, r) => [Math.cos(t) * r * s * -0.9 + 0.1 * s, 1.35 + Math.sin(t) * r * 0.8 - 0.25, 0.02 + (i % 2) * 0.05];
    for (const [r0, r1, c] of [[0, 0.62, '#2a48d8'], [0.62, 0.86, '#d8283a'], [0.86, 0.96, '#f4f0ff']]) for (const d of [0, 1]) { const w = [q(a, r0), q(a, r1), q(b, r1), q(b, r0)]; m.couleur(c, i % 2 ? 1 : 0.75).quad(...(d ? w : w.reverse())); }
  }
  m.couleur('#2a48d8').boule(0, 1.75, 0, 0.2, 0.34, 0.16, { seg: 9 });
  m.couleur(peau).boule(0, 2.12, 0, 0.13, 0.1, 0.1, { seg: 7 }).boule(0, 2.36, 0, 0.14, 0.17, 0.14, { seg: 9 }).poutre([-0.18 * s, 1.95, 0], [-0.62 * s, 1.75, 0.1], 0.05, 5).poutre([-0.62 * s, 1.75, 0.1], [-0.72 * s, 1.35, 0.15], 0.045, 5).poutre([0.18 * s, 1.95, 0], [0.55 * s, 2, 0.1], 0.05, 5);
  m.couleur('#7a2418').boule(0, 2.47, -0.04, 0.18, 0.16, 0.18, { seg: 8 }); m.couleur('#4a6cff'); for (const a of [-0.3, 0, 0.3]) m.poutre([0, 2.55, 0], [a, 2.95 - Math.abs(a) * 0.4, 0], 0.05, 4, 0.09);
}
