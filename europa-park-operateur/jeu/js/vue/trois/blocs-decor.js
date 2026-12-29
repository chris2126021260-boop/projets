// Briques de décor : bâtiments percés, tunnels, lampes, rochers, plateaux tournants, flammes, éclairs…
import { Mesh, InstancedMesh, BufferGeometry, BufferAttribute, DynamicDrawUsage, MeshBasicMaterial, DoubleSide, AdditiveBlending } from '../../../lib/three.js';
import { Modele, alea } from './geo.js';
import { jalons, repereEn, decaler, voieDe, railsAcier } from './voie.js';
import { batiments, ici, EAU, BATI, CHEMIN, PARKING, QUAI } from '../terrain.js';

/** Vrai si (x, y) est dans le polygone p. */
export function dansPolygone(p, x, y) {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r;
  return r;
}

/** Bâtiments réels de cette attraction, du plus grand au plus petit. */
export const batimentsDe = (id) => batiments.filter((b) => b.pour === id).sort((a, b) => etendue(b.p) - etendue(a.p));
const etendue = (p) => Math.abs(aire(p));
const aire = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

/** Complète le contexte de construction avec de quoi mesurer et placer les décors. */
export function outiller(ctx) {
  const { reperes: { P, trace: { N } }, trace, passage, rq } = ctx;
  const suspendu = ctx.att.id === 'arthur' ? -1.6 : 1.1; // milieu du gabarit d'un train par rapport au rail
  /** Vrai si le point est à moins de r mètres du passage d'un train. */
  ctx.surVoie = (p, r) => {
    const r2 = r * r;
    for (let i = 0; i < N; i += 2) {
      const dy = P[i * 3 + 1] + suspendu - p[1];
      if (dy > r + 1 || dy < -r - 1) continue;
      const dx = P[i * 3] - p[0]; const dz = P[i * 3 + 2] - p[2];
      if (dx * dx + dz * dz + dy * dy * 0.7 < r2) return true;
    }
    return false;
  };
  /**
   * Construit « à l'essai » : f ajoute des volumes à ctx.m, ctx.b, ctx.peint, ctx.lueur ou ctx.verre ;
   * s'ils gênent un train ou les visiteurs, tout est retiré. Renvoie vrai si c'est resté.
   */
  ctx.essai = (f, marge = 0.15) => passage.essayer([ctx.m, ctx.b, ctx.peint, ctx.lueur, ctx.verre], f, { marge, sauf: (x, y, z) => rq.occupe(x, y, z) });
  /** Essaie les emplacements un par un jusqu'à ce que l'un convienne ; renvoie celui-ci, ou null. */
  ctx.premier = (places, f, marge) => places.find((q) => ctx.essai(() => f(q), marge)) ?? null;
  const droit = (nom) => nom.replaceAll('’', "'");
  ctx.zone = (nom) => { const z = trace.zones.find((q) => droit(q.nom) === droit(nom)); if (!z) throw new Error(`Zone inconnue : ${nom}`); return z; };
  /** Emplacement au bord de la voie : u de 0 à 1 dans la zone, à « dist » mètres, tourné vers la voie. */
  ctx.aCote = (nom, u, cote, dist) => {
    const z = ctx.zone(nom);
    const f = repereEn(ctx.reperes, z.s0 + (z.s1 - z.s0) * u);
    const h = Math.hypot(f.t[0], f.t[2]) || 1;
    const d = [-f.t[2] / h, f.t[0] / h];
    return { x: f.p[0] + d[0] * dist * cote, z: f.p[2] + d[1] * dist * cote, y: f.p[1], lacet: Math.atan2(-d[0] * cote, -d[1] * cote), f };
  };
  /** Essaie de poser un accessoire au bord de la voie, de plus en plus loin. f(place) le dessine face à la voie. */
  ctx.bord = (nom, u, cote, f, { dist = ctx.att.gabarit.l + 1.2, plus = 3, sol = true, marge } = {}) => {
    for (const c of [cote, -cote]) for (let d = 0; d <= plus; d += 0.6) {
      const q = ctx.aCote(nom, u, c, dist + d);
      const y = sol === true ? 0 : q.y + (sol || 0);
      if (ctx.essai(() => { dansTous(ctx, q.x, y, q.z, q.lacet, () => f(q)); }, marge)) return { ...q, sol: y };
    }
    return null;
  };
  /** Vrai si ce point du sol est libre : ni bâtiment, ni chemin, ni eau, ni quai. */
  ctx.dehors = (x, z, sauf = 0) => !(ici(x, z) & (EAU | BATI | CHEMIN | PARKING | QUAI) & ~sauf) && !ctx.dedans(x, 1, z, -1);
  ctx.lampe = (x, y, z, c, f = 1, r = 6) => { ctx.lampes.push({ p: [x, y, z], c, f: f * 1.7, r: r * 1.5 }); };
  /** Ajoute un objet animé à la scène. */
  ctx.mobile = (modele, matiere = ctx.matieres.mat) => {
    const o = new Mesh(modele.geometrie(), matiere);
    ctx.scene.add(o);
    return o;
  };
  ctx.salles = [];
  ctx.tunnels = [];
  ctx.dedans = (x, y, z, s) => ctx.salles.some((q) => y < q.h && y > (q.solY ?? 0) - 2 && dansPolygone(q.p, x, z))
    || ctx.tunnels.some((t) => s > t.s0 && s < t.s1);
  /** Déclare un bâtiment : ce qui s'y trouve est éclairé par les lampes, pas par le soleil. */
  ctx.salle = (p, h, plus = {}) => { const q = { p, h, ...plus }; ctx.salles.push(q); return q; };
}

/** Exécute f avec le même repère local dans tous les modèles du décor. */
export function dansTous(ctx, x, y, z, lacet, f) {
  const l = [ctx.m, ctx.b, ctx.peint, ctx.lueur, ctx.verre];
  const suite = (i) => (i === l.length ? f() : l[i].dans(x, y, z, lacet, () => suite(i + 1)));
  suite(0);
}

// --- Bâtiments percés ----------------------------------------------------------------------------

/** Rectangles qui couvrent les cases marquées d'une grille : [i0, j0, i1, j1], sans recouvrement. */
function rectangles(marque, ni, nj) {
  const vu = new Set(); let liste = [];
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    if (!marque[i][j] || vu.has(i * nj + j)) continue;
    const r = [i, j, i, j]; const pile = [[i, j]]; vu.add(i * nj + j);
    while (pile.length) {
      const [a, b] = pile.pop();
      r[0] = Math.min(r[0], a); r[1] = Math.min(r[1], b); r[2] = Math.max(r[2], a); r[3] = Math.max(r[3], b);
      for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (marque[c]?.[d] && !vu.has(c * nj + d)) { vu.add(c * nj + d); pile.push([c, d]); }
    }
    liste.push(r);
  }
  for (let change = true; change;) { // fusionne ceux qui se touchent
    change = false;
    for (let a = 0; a < liste.length && !change; a++) for (let b = a + 1; b < liste.length; b++) {
      const [p, q] = [liste[a], liste[b]];
      if (p[0] > q[2] + 2 || q[0] > p[2] + 2 || p[1] > q[3] + 2 || q[1] > p[3] + 2) continue;
      liste = liste.filter((_, k) => k !== a && k !== b);
      liste.push([Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]);
      change = true; break;
    }
  }
  return liste;
}

/** Ce qui reste du rectangle L × [y0, h] quand on retire les trous [u0, v0, u1, v1]. */
function restes(L, y0, h, trous) {
  const us = [...new Set([0, L, ...trous.flatMap((t) => [t[0], t[2]])])].sort((a, b) => a - b);
  const pieces = [];
  for (let i = 0; i + 1 < us.length; i++) {
    const [a, b] = [us[i], us[i + 1]]; const c = (a + b) / 2;
    const ici = trous.filter((t) => t[0] < c && t[2] > c).sort((p, q) => p[1] - q[1]);
    let y = y0;
    for (const t of ici) { if (t[1] > y + 0.01) pieces.push([a, y, b, t[1]]); y = Math.max(y, t[3]); }
    if (y < h - 0.01) pieces.push([a, y, b, h]);
  }
  return pieces;
}

/** Dalle horizontale d'un polygone, percée de trous rectangulaires [x0, z0, x1, z1] et découpée assez fin pour l'éclairage. */
export function dalleTrouee(m, p, y, trous = [], { dessous = false, pas = 2.5 } = {}) {
  const zs = [...p.map((q) => q[1]), ...trous.flatMap((t) => [t[1], t[3]])];
  const [z0, z1] = [Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))];
  for (let z = z0; z < z1; z += pas) zs.push(z);
  const niveaux = [...new Set(zs.map((z) => Math.round(z * 100) / 100))].sort((a, b) => a - b).filter((z) => z >= z0 - 0.01 && z <= z1 + 0.01);
  for (let i = 0; i + 1 < niveaux.length; i++) {
    const [a, b] = [niveaux[i], niveaux[i + 1]]; const c = (a + b) / 2;
    if (b - a < 0.02) continue;
    const cotes = [];
    p.forEach((q, k) => { const r = p[(k + 1) % p.length]; if ((q[1] > c) !== (r[1] > c)) { const x = (z) => q[0] + ((r[0] - q[0]) * (z - q[1])) / (r[1] - q[1]); cotes.push(x); } });
    cotes.sort((u, v) => u(c) - v(c));
    for (let k = 0; k + 1 < cotes.length; k += 2) {
      let bouts = [[cotes[k], cotes[k + 1]]];
      for (const t of trous) {
        if (t[1] > c || t[3] < c) continue;
        bouts = bouts.flatMap(([g, d]) => [[g, (z) => Math.min(d(z), t[0])], [(z) => Math.max(g(z), t[2]), d]].filter(([g2, d2]) => d2(c) - g2(c) > 0.02));
      }
      for (const [g, d] of bouts) {
        // Découpe sur une grille commune à toutes les rangées : pas de fente entre elles.
        const [mi, ma] = [Math.max(g(a), g(b)), Math.min(d(a), d(b))];
        const cotesX = [g]; for (let x = Math.ceil((mi + 0.05) / pas) * pas; x < ma - 0.05; x += pas) cotesX.push(() => x);
        cotesX.push(d);
        for (let j = 0; j + 1 < cotesX.length; j++) {
          const [e, f] = [cotesX[j], cotesX[j + 1]];
          const q = [[e(b), y, b], [f(b), y, b], [f(a), y, a], [e(a), y, a]];
          if (dessous) m.quad(q[3], q[2], q[1], q[0]); else m.quad(...q);
        }
      }
    }
  }
}

/**
 * Bâtiment au contour réel. Ses murs et son toit sont percés exactement là où passent les trains et les
 * visiteurs. Dehors il est au soleil, dedans il est éclairé par ses propres lampes.
 *   p, h      contour [[x, z], …] et hauteur ; solY : hauteur du plancher intérieur
 *   facade    f(mur) pour décorer chaque mur : voir « mur » plus bas
 *   pentes    vrai pour un toit à deux pans (quatre coins, grand côté d'abord)
 *   clair     (x, z) → vrai là où le soleil entre par le toit ouvert : pierre claire au lieu du mur sombre
 *   vide      (x, y, z) → vrai là où le toit et les murs doivent s'interrompre
 */
export function halle(ctx, { p: contour, h, solY = 0, mur = '#8d9498', toit = '#6a7074', dedans = '#4a4f58', sol = '#3a3c40', plafond = '#1c1f24', cadre = '#4a4640', facade = null, pentes = 0, rebord = 0.5, vide = null, clair = null, sansSol = false, sansToit = false, marge = 0.5 }) {
  const { m, peint, passage, rq } = ctx;
  const p = aire(contour) > 0 ? [...contour].reverse() : contour; // on tourne avec le dehors à droite du regard
  const E = 0.4; // épaisseur des murs
  const pris = (x, y, z) => passage.touche(x, y, z, marge) || rq.occupe(x, y, z) || vide?.(x, y, z);
  /** Raccord d'onglet de la face intérieure à l'angle b, entre les murs a-b et b-c : sans lui, un angle rentrant laisserait voir le ciel. */
  const onglet = (a, b, c) => {
    const v = [b[0] - a[0], b[1] - a[1]]; const w = [c[0] - b[0], c[1] - b[1]];
    const angle = Math.atan2(v[0] * w[1] - v[1] * w[0], v[0] * w[0] + v[1] * w[1]);
    return E * Math.max(-3, Math.min(3, Math.tan(angle / 2)));
  };
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.2) return;
    const debut = -onglet(p[(i + p.length - 1) % p.length], a, b); const fin = L + onglet(a, b, p[(i + 2) % p.length]);
    const t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; const n = [-t[1], t[0]]; // n : vers l'extérieur
    const e = 0.4; const nu = Math.max(1, Math.round(L / e)); const nv = Math.round(h / e);
    const marque = Array.from({ length: nu }, (_, u) => Array.from({ length: nv }, (_v, v) => {
      const x = a[0] + (t[0] * L * (u + 0.5)) / nu; const y = (h * (v + 0.5)) / nv; const z = a[1] + (t[1] * L * (u + 0.5)) / nu;
      return y > solY - 0.5 && [-0.05, 0.35].some((k) => pris(x - n[0] * k, y, z - n[1] * k));
    }));
    const trous = rectangles(marque, nu, nv).map(([u0, v0, u1, v1]) => {
      const r = [(u0 * L) / nu, (v0 * h) / nv, ((u1 + 1) * L) / nu, ((v1 + 1) * h) / nv];
      if (r[1] < 1) r[1] = 0; // pas de seuil : l'ouverture descend jusqu'au sol
      if (r[3] > h - 1.2) r[3] = h;
      if (r[0] < 0.6) r[0] = 0;
      if (r[2] > L - 0.6) r[2] = L;
      return r;
    });
    const pt = (u, y, k = 0) => [a[0] + t[0] * u + n[0] * k, y, a[1] + t[1] * u + n[1] * k];
    const pieces = restes(L, 0, h, trous);
    m.couleur(mur);
    for (const [u0, v0, u1, v1] of pieces) m.quad(pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1));
    peint.couleur(dedans);
    for (const [ua, v0, ub, v1] of pieces) {
      const u0 = ua < 0.01 ? debut : ua; const u1 = ub > L - 0.01 ? fin : ub;
      if (u1 - u0 < 0.02) continue;
      const y0 = Math.max(v0, solY); const y1 = Math.min(v1, h - 0.3);
      if (y1 <= y0) continue;
      const n2 = clair ? Math.max(1, Math.round((u1 - u0) / 1.7)) : 1;
      for (let c = 0; c < n2; c++) {
        const [g, d] = [u0 + ((u1 - u0) * c) / n2, u0 + ((u1 - u0) * (c + 1)) / n2];
        const p0 = pt(d, y0, -E); const p1 = pt(g, y0, -E); const v = [p1[0] - p0[0], 0, p1[2] - p0[2]];
        if (clair?.((p0[0] + p1[0]) / 2, (p0[2] + p1[2]) / 2)) {
          for (let y = y0, k = 0; y < y1 - 0.05; y += 0.9, k++) m.couleur(mur, 0.94 + ((c * 3 + k * 5) % 4) * 0.035).quad([p0[0], y, p0[2]], [p1[0], y, p1[2]], [p1[0], Math.min(y1, y + 0.9), p1[2]], [p0[0], Math.min(y1, y + 0.9), p0[2]]);
        } else peint.grille(p0, v, [0, y1 - y0, 0], 1.7);
      }
    }
    m.couleur(cadre); // tableaux des ouvertures
    for (const [u0, v0, u1, v1] of trous) {
      const f = (c, d, y0, y1, y2, y3) => { const q = [pt(c, y0, 0.06), pt(d, y1, 0.06), pt(d, y2, -E), pt(c, y3, -E)]; m.quad(...q).quad(q[3], q[2], q[1], q[0]); };
      if (u0 > 0) f(u0, u0, v0, v1, v1, v0);
      if (u1 < L) f(u1, u1, v0, v1, v1, v0);
      if (v1 < h) f(u0, u1, v1, v1, v1, v1);
      if (v0 > 0.1) f(u0, u1, v0, v0, v0, v0);
    }
    /** Repère local d'un mur : x le long du mur depuis son milieu, z vers l'extérieur. */
    facade?.({
      L, i, a, b,
      libre: (x0, x1, y0, y1) => !trous.some((q) => q[0] < x1 + L / 2 && q[2] > x0 + L / 2 && q[1] < y1 && q[3] > y0) && x0 >= -L / 2 && x1 <= L / 2,
      dessiner: (f, marge2 = 0.1) => ctx.essai(() => m.dans((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, -Math.atan2(t[1], t[0]), () => f(m)), marge2),
      trous,
    });
  });

  if (sansToit) { peint.couleur(sol); dalleTrouee(peint, p, solY + 0.03, [], { pas: 2.2 }); return { trous: [] }; }
  // Toit et plafond, percés eux aussi.
  const x0 = Math.min(...p.map((q) => q[0])); const x1 = Math.max(...p.map((q) => q[0])); const z0 = Math.min(...p.map((q) => q[1])); const z1 = Math.max(...p.map((q) => q[1]));
  const percer = (y0, y1) => {
    const nx = Math.ceil(x1 - x0); const nz = Math.ceil(z1 - z0);
    const marque = Array.from({ length: nx }, (_, i) => Array.from({ length: nz }, (_v, j) => { const x = x0 + i + 0.5; const z = z0 + j + 0.5; for (let y = y0; y <= y1; y += 0.5) if (pris(x, y, z)) return true; return false; }));
    const vers = ([a, b, c, d]) => [x0 + a, z0 + b, x0 + c + 1, z0 + d + 1];
    const simples = rectangles(marque, nx, nz);
    const pleins = marque.reduce((s, r) => s + r.filter(Boolean).length, 0); const aires = simples.reduce((s, [a, b, c, d]) => s + (c - a + 1) * (d - b + 1), 0);
    if (aires < pleins * 4) return simples.map(vers);
    // Voie en biais : un seul rectangle ouvrirait la moitié du toit. On suit le passage, bande par bande.
    return marque.flatMap((r, i) => { const j = r.indexOf(true); return j < 0 ? [] : [vers([i, j, i, r.lastIndexOf(true)])]; });
  };
  const enPente = pentes && p.length === 4 && !percer(h - 0.5, h + pentes).length; // un train passe trop près du faîte : le toit sera plat
  const trous = enPente ? [] : percer(h - 0.5, h + 0.2);
  if (!sansSol) { peint.couleur(sol); dalleTrouee(peint, p, solY + 0.03, [], { pas: 2.2 }); }
  peint.couleur(plafond); dalleTrouee(peint, p, h - 0.32, trous, { dessous: true });
  m.couleur(toit);
  if (enPente) {
    const [a, b, c, d] = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) >= Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) ? p : [p[1], p[2], p[3], p[0]];
    const m1 = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2]; const m2 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    const l = Math.hypot(m2[0] - m1[0], m2[1] - m1[1]); const v = [(m2[0] - m1[0]) / l, (m2[1] - m1[1]) / l];
    const w = [(d[0] - a[0]), (d[1] - a[1])]; const lw = Math.hypot(...w); w[0] /= lw; w[1] /= lw;
    const D = 0.9; const q = (o, s, r, y) => [o[0] + v[0] * s * D + w[0] * r * D, y, o[1] + v[1] * s * D + w[1] * r * D];
    const bas = h - (D * pentes * 2) / lw;
    const [A, B, C, F, G, H] = [q(a, -1, -1, bas), q(b, 1, -1, bas), q(c, 1, 1, bas), q(d, -1, 1, bas), q(m1, -1, 0, h + pentes), q(m2, 1, 0, h + pentes)];
    m.quad(A, B, H, G).quad(G, H, B, A).quad(C, F, G, H).quad(H, G, F, C);
    const pig = (e, f, s) => { m.tri([e[0], h, e[1]], [f[0], h, f[1]], s).tri(s, [f[0], h, f[1]], [e[0], h, e[1]]); };
    m.couleur(mur); pig(a, d, [m1[0], h + pentes, m1[1]]); pig(b, c, [m2[0], h + pentes, m2[1]]);
    return { trous, faite: [[m1[0] - v[0] * D, h + pentes, m1[1] - v[1] * D], [m2[0] + v[0] * D, h + pentes, m2[1] + v[1] * D]] };
  }
  dalleTrouee(m, p, h, trous, { pas: 12 }); dalleTrouee(m, p, h - 0.02, trous, { pas: 13, dessous: true });
  if (rebord) {
    m.couleur(cadre);
    p.forEach((a, i) => { // acrotère, interrompu devant les ouvertures
      const b = p[(i + 1) % p.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.round(L / 2));
      for (let k = 0; k < n; k++) {
        const [q, r] = [k / n, (k + 1) / n].map((u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
        ctx.essai(() => m.dans((q[0] + r[0]) / 2, h + rebord / 2 - 0.15, (q[1] + r[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), () => m.boite(0, 0, 0, L / n + 0.02, rebord + 0.3, 0.45)), 0.2);
      }
    });
  }
  return { trous };
}

const plat = (f) => { const h = Math.hypot(f.t[0], f.t[2]) || 1; return { ...f, u: [0, 1, 0], d: [-f.t[2] / h, 0, f.t[0] / h] }; };

function arche(l, bas, haut, n = 9) { // section en berceau, dans le sens direct
  const pts = [[l, bas], [l, haut - l * 0.9]];
  for (let i = 1; i < n; i++) { const a = (i / n) * Math.PI; pts.push([Math.cos(a) * l, haut - l * 0.9 + Math.sin(a) * l * 0.9]); }
  pts.push([-l, haut - l * 0.9], [-l, bas]);
  return pts;
}

/** Tunnel autour de la voie, de s0 à s1. « cerceaux » : { pas, couleurs } d'anneaux lumineux. */
export function tunnel(ctx, s0, s1, { l = 2.3, haut = 3.6, bas = -1.3, dedans = '#3c3a38', dehors = '#7c766a', cerceaux = null, entree = '#5d574d', epais = 0.5, lampes = true, terre = false } = {}) {
  const { m, peint, lueur, reperes } = ctx;
  const suite = jalons(reperes, s0, s1, 1.5)[0].map(plat);
  const section = (f, l2, h2, b2) => arche(l2, b2, h2).map(([x, y]) => decaler(f, x, y));
  peint.couleur(dedans).nappe(suite.map((f) => section(f, l, haut, bas)), { retourner: true });
  peint.couleur(dedans, 0.6).nappe(suite.map((f) => [decaler(f, l, bas), decaler(f, -l, bas)]), {});
  const e = terre ? 2.6 : epais;
  m.couleur(dehors).nappe(suite.map((f) => arche(l + e, 0, haut + epais).map(([x, y]) => { const p = decaler(f, x, y); if (y === 0) p[1] = -0.2; return [p[0], Math.max(-0.2, p[1]), p[2]]; })), {});
  for (const [f, sens] of [[suite[0], -1], [suite[suite.length - 1], 1]]) { // encadrement des deux bouches
    const a = section(f, l, haut, bas); const b = arche(l + 0.8, bas, haut + 0.7).map(([x, y]) => decaler(f, x, y));
    const o = [0, 1, 2].map((c) => f.t[c] * 0.25 * sens);
    const av = (p) => [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
    m.couleur(entree);
    for (let i = 0; i + 1 < a.length; i++) { m.quad(av(a[i]), av(b[i]), av(b[i + 1]), av(a[i + 1])).quad(av(a[i + 1]), av(b[i + 1]), av(b[i]), av(a[i])); }
    m.nappe([b, b.map(av)], { retourner: sens < 0 });
  }
  if (cerceaux) {
    const n = Math.max(1, Math.round((s1 - s0) / cerceaux.pas));
    for (let i = 0; i < n; i++) {
      const s = s0 + ((i + 0.5) / n) * (s1 - s0);
      const f = plat(repereEn(reperes, s));
      const c = cerceaux.couleurs[i % cerceaux.couleurs.length];
      const a = section(f, l - 0.04, haut - 0.04, bas); const b = section(f, l - 0.16, haut - 0.16, bas);
      lueur.couleur(c);
      for (let j = 0; j + 1 < a.length; j++) lueur.quad(a[j], b[j], b[j + 1], a[j + 1]).quad(a[j + 1], b[j + 1], b[j], a[j]);
      if (lampes) { const p = decaler(f, 0, haut * 0.6); ctx.lampe(...p, c, cerceaux.force ?? 1.1, 3.4); }
    }
  }
}

/** Déclare l'emprise d'un tunnel, avant de le bâtir : la lumière de la voie en dépend. */
export function reserver(ctx, s0, s1) { ctx.tunnels.push({ s0, s1 }); }

/** Anneaux de néon qui entourent la voie, inclinés comme elle. */
export function neons(ctx, s0, s1, pas, couleurs, r = 2.5) {
  const n = Math.max(1, Math.round((s1 - s0) / pas));
  for (let i = 0; i < n; i++) {
    const f = repereEn(ctx.reperes, s0 + ((i + 0.5) / n) * (s1 - s0));
    const c = couleurs[i % couleurs.length];
    const k = 14;
    ctx.essai(() => {
      ctx.lueur.couleur(c);
      let avant = null;
      for (let j = 0; j <= k; j++) {
        const a = -0.9 + (j / k) * (Math.PI + 1.8);
        const p = decaler(f, Math.cos(a) * r, 1.0 + Math.sin(a) * r);
        if (avant) ctx.lueur.poutre(avant, p, 0.055, 4);
        avant = p;
      }
    }, 0.02);
  }
}
export function lampesNeons(ctx, s0, s1, pas, couleurs, force = 1.2) {
  const n = Math.max(1, Math.round((s1 - s0) / pas));
  for (let i = 0; i < n; i++) { const f = repereEn(ctx.reperes, s0 + ((i + 0.5) / n) * (s1 - s0)); const p = decaler(f, 0, 2.6); ctx.lampe(...p, couleurs[i % couleurs.length], force, 4); }
}

export function rocher(m, x, y, z, r, couleur, graine = 1) {
  const g = graine * 3.7;
  m.couleur(couleur).boule(x, y, z, r, r * 0.78, r * 0.92, { seg: 9, forme: (a, b, c) => 0.82 + 0.2 * Math.sin(a * 5 + g) * Math.cos(c * 6 + g * 2) + 0.1 * Math.sin(b * 9 + g), teinte: (b) => 0.72 + 0.28 * b });
}

/** Les plateaux tournants : un disque qui porte un vrai morceau de voie, et qui tourne avec le train. */
export function plateaux(ctx, { couleur = '#6d767a', pont = '#565d61', garde = '#c9d0d2', porteurs = 8, interieur = false } = {}) {
  const { att, trace, reperes, m } = ctx;
  trace.plateaux.forEach((p, j) => {
    const f = repereEn(reperes, p.s - 0.05); const g = repereEn(reperes, p.s + 0.05);
    const [x, y, z] = f.p; const R = p.rayon;
    const v = voieDe(att);
    const d = new Modele();
    const fond = (v.epine ? v.epine.y - v.epine.r : -0.3) - 0.08;
    d.couleur(couleur).cylindre(0, fond - 0.35, 0, R - 0.12, R - 0.12, 0.35, 32, { fond: true });
    d.couleur('#f0b51f');
    for (let i = 0; i < 32; i += 2) { const a = (i / 32) * 6.283; d.boite(Math.cos(a) * (R - 0.4), fond + 0.01, Math.sin(a) * (R - 0.4), 0.34, 0.02, 0.34); }
    const suite = []; for (let u = -R + 0.15; u <= R - 0.14; u += (2 * R - 0.3) / Math.round(2 * R)) suite.push({ p: [u, 0, 0], t: [1, 0, 0], u: [0, 1, 0], d: [0, 0, 1], s: 0 });
    railsAcier({ att, v, m: d, b: d, lumiere: () => null }, suite);
    d.couleur(pont).boite(0, fond + 0.12, 0, 2 * R - 0.5, 0.2, 0.7);
    const lu = ctx.lumiere(p.s);
    if (lu) for (let i = 0; i < d.cou.length; i++) d.cou[i] *= lu[i % 3];
    const o = ctx.mobile(d, ctx.matieres.brillant);
    o.position.set(x, y, z);
    const { faces } = reperes; const rang = trace.ruptures.indexOf(p.s);
    const f0 = rang ? faces[rang - 1] : 1; const f1 = faces[rang];
    const base = Math.atan2(f.t[2] * f0, f.t[0] * f0);
    let da = Math.atan2(g.t[2] * f1, g.t[0] * f1) - base;
    if (da > Math.PI) da -= 2 * Math.PI;
    if (da < -Math.PI) da += 2 * Math.PI;
    // Même mouvement que le train : voir Reperes.point.
    ctx.animations.push((t, dt, monde) => { const u = monde.a.plateaux[j].tour; o.rotation.y = -(base + da * u * u * (3 - 2 * u)); });

    if (interieur) return; // dans un bâtiment, le plancher suffit
    // Couronne fixe, garde-corps et colonnes qui la portent.
    const bas = y + fond - 0.4; const n = 32;
    m.couleur('#8b9396');
    for (let i = 0; i < n; i++) {
      const q = [i, i + 1].map((k) => { const a = (k / n) * 6.283; return [Math.cos(a), Math.sin(a)]; });
      const c = (k, r, h) => [x + q[k][0] * r, h, z + q[k][1] * r];
      ctx.essai(() => {
        m.couleur('#8b9396').quad(c(1, R, bas + 0.42), c(0, R, bas + 0.42), c(0, R + 1.5, bas + 0.42), c(1, R + 1.5, bas + 0.42)).quad(c(1, R + 1.5, bas), c(0, R + 1.5, bas), c(0, R, bas), c(1, R, bas));
        m.quad(c(1, R + 1.5, bas + 0.42), c(0, R + 1.5, bas + 0.42), c(0, R + 1.5, bas), c(1, R + 1.5, bas));
      }, 0.05);
      ctx.essai(() => m.couleur(garde).poutre(c(0, R + 1.45, bas + 0.4), c(0, R + 1.45, bas + 1.5), 0.035, 5).poutre(c(0, R + 1.45, bas + 1.5), c(1, R + 1.45, bas + 1.5), 0.035, 5).poutre(c(0, R + 1.45, bas + 0.95), c(1, R + 1.45, bas + 0.95), 0.025, 4), 0.25);
    }
    if (bas < 1.5) return;
    let poses = 0;
    for (let i = 0; i < porteurs * 3 && poses < porteurs; i++) {
      const a = (((i * 7) % (porteurs * 3)) / (porteurs * 3)) * 6.283;
      for (const r of [R + 0.9, R * 0.6]) {
        const q = [x + Math.cos(a) * r, z + Math.sin(a) * r];
        if (ctx.essai(() => m.couleur(couleur).poutre([q[0], 0, q[1]], [q[0], bas, q[1]], 0.3, 8), 0.3)) { poses++; break; }
      }
    }
    ctx.essai(() => m.couleur(couleur).cylindre(x, bas - 0.7, z, 1.2, R * 0.8, 0.7, 18, { fond: true }), 0.2);
  });
}

/** Berceau en treillis sous une voie très raide : deux membrures et des diagonales. */
export function berceau(ctx, s0, s1, { creux = 2.4, large = 1.1, couleur = '#7a4a31', pas = 2 } = {}) {
  const { m } = ctx;
  const suite = jalons(ctx.reperes, s0, s1, pas)[0];
  for (let i = 0; i + 1 < suite.length; i++) {
    const [f, g] = [suite[i], suite[i + 1]];
    for (const s of [-1, 1]) {
      ctx.essai(() => m.couleur(couleur).poutre(decaler(f, large * s, -creux), decaler(g, large * s, -creux), 0.15, 6), 0.1);
      ctx.essai(() => m.poutre(decaler(f, large * s, -creux), decaler(f, 0, -0.62), 0.08, 4).poutre(decaler(f, 0, -0.62), decaler(g, large * s, -creux), 0.08, 4), 0);
    }
    ctx.essai(() => m.couleur(couleur).poutre(decaler(f, -large, -creux), decaler(f, large, -creux), 0.08, 4).poutre(decaler(f, -large, -creux), decaler(g, large, -creux), 0.06, 4), 0.1);
  }
}

/** Torche ou feu de camp : une flamme de particules, visible seulement de près. */
export function flamme(ctx, x, y, z, force = 1) {
  const h = alea(Math.round(x * 13 + z * 7));
  let reste = 0;
  ctx.animations.push((t, dt, monde) => {
    const c = monde.camera;
    if (!c || (c.position.x - x) ** 2 + (c.position.z - z) ** 2 > 2600) return;
    reste += dt * 11 * Math.min(2.2, force);
    while (reste > 1) { reste -= 1; monde.particules.lancer('feu', x + (h() - 0.5) * 0.25 * force, y, z + (h() - 0.5) * 0.25 * force, (h() - 0.5) * 0.3, 0.8 + h() * force, (h() - 0.5) * 0.3, 0.34 * force); }
  });
}

/** Jet de vapeur : geysers et souffleries. */
export function geyser(ctx, x, y, z, { periode = 7, duree = 1.6, force = 8 } = {}) {
  const phase = (x * 1.7 + z) % periode;
  ctx.animations.push((t, dt, monde) => {
    const c = monde.camera;
    if (!c || (c.position.x - x) ** 2 + (c.position.z - z) ** 2 > 14000) return;
    const u = (t + phase + periode) % periode;
    if (u > duree || Math.random() > dt * 50) return;
    for (let i = 0; i < 2; i++) monde.particules.lancer('vapeur', x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.2, force * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * 1.2, 1.1);
  });
}

/** Arcs électriques qui sautent entre des paires de points. */
export function eclairs(ctx, paires, couleur = [2.2, 2.8, 4]) {
  const seg = 9; const n = paires.length * seg * 2;
  const g = new BufferGeometry();
  const p = new Float32Array(n * 12); const c = new Float32Array(n * 12);
  for (let i = 0; i < n * 4; i++) c.set(couleur, i * 3);
  g.setAttribute('position', new BufferAttribute(p, 3).setUsage(DynamicDrawUsage));
  g.setAttribute('color', new BufferAttribute(c, 3));
  const ind = [];
  for (let i = 0; i < n; i++) ind.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  g.setIndex(ind);
  const o = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  o.frustumCulled = false;
  ctx.scene.add(o);
  let prochain = 0;
  ctx.animations.push((t) => {
    if (t < prochain) return;
    prochain = t + 0.05 + Math.random() * 0.05;
    let k = 0;
    for (const [a, b] of paires) {
      const actif = Math.random() < 0.55;
      let q = a;
      for (let i = 1; i <= seg; i++) {
        const u = i / seg; const amp = Math.sin(u * Math.PI) * 0.9;
        const r = i === seg ? b : [0, 1, 2].map((d) => a[d] + (b[d] - a[d]) * u + (Math.random() - 0.5) * amp);
        for (const [ex, ey] of [[0.028, 0], [0, 0.028]]) {
          if (actif) p.set([q[0] - ex, q[1] - ey, q[2] - ex, q[0] + ex, q[1] + ey, q[2] + ex, r[0] + ex, r[1] + ey, r[2] + ex, r[0] - ex, r[1] - ey, r[2] - ex], k);
          else p.fill(0, k, k + 12);
          k += 12;
        }
        q = r;
      }
    }
    g.attributes.position.needsUpdate = true;
  });
}

/** Étoiles : petits losanges lumineux posés sur une surface. */
export function etoiles(m, points, couleur = '#cfd8ff') {
  points.forEach(([x, y, z], i) => {
    const r = 0.05 + ((i * 37) % 10) * 0.009;
    m.couleur(couleur, 0.35 + ((i * 53) % 10) / 14).boule(x, y, z, r, r, r, { seg: 4 });
  });
}

export { InstancedMesh, repereEn, jalons, decaler, plat, alea };
