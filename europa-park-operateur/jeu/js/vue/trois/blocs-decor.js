// Briques de décor : salles, tunnels, lampes, rochers, torches, plateaux tournants…
import { Mesh, InstancedMesh, BufferGeometry, BufferAttribute, DynamicDrawUsage, MeshBasicMaterial, DoubleSide, AdditiveBlending } from '../../../lib/three.js';
import { Modele, alea } from './geo.js';
import { jalons, repereEn, decaler } from './voie.js';

/** Complète le contexte de construction avec de quoi mesurer et placer les décors. */
export function outiller(ctx) {
  const { reperes: { P, trace: { N } }, trace } = ctx;
  const suspendu = ctx.att.id === 'arthur' ? -1.6 : 1.1; // milieu du gabarit d'un train par rapport au rail
  /** Coordonnées du fichier de données → mètres de la scène. */
  ctx.pt = (x, y) => [x * trace.echelle, y * trace.echelle];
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
  /** Vrai si rien ne passe à moins de r mètres de cette verticale, sous la hauteur h. */
  ctx.libre = (x, z, r, h = 99) => {
    for (let i = 0; i < N; i += 2) {
      if (P[i * 3 + 1] - 3 > h) continue;
      const dx = P[i * 3] - x; const dz = P[i * 3 + 2] - z;
      if (dx * dx + dz * dz < r * r) return false;
    }
    const q = ctx.rq; // ni sur le quai, ni sur le chemin des visiteurs
    const dx = x - q.centre[0]; const dz = z - q.centre[1];
    const u = Math.abs(dx * q.dir[0] + dz * q.dir[1]); const v = dx * q.vers[0] + dz * q.vers[1];
    return !(u < q.longueur / 2 + 3 + r && v > -7 - r && v < 9 + r) && !(u < 5.5 + r && v > 0 && v < 36 + r);
  };
  ctx.zone = (nom) => trace.zones.find((z) => z.nom === nom);
  /** Emplacement au bord de la voie : u de 0 à 1 dans la zone, à « dist » mètres, tourné vers la voie. */
  ctx.aCote = (nom, u, cote, dist) => {
    const z = ctx.zone(nom);
    const f = repereEn(ctx.reperes, z.s0 + (z.s1 - z.s0) * u);
    const h = Math.hypot(f.t[0], f.t[2]) || 1;
    const d = [-f.t[2] / h, f.t[0] / h];
    return { x: f.p[0] + d[0] * dist * cote, z: f.p[2] + d[1] * dist * cote, y: f.p[1], lacet: Math.atan2(-d[0] * cote, -d[1] * cote), f };
  };
  ctx.lampe = (x, y, z, c, f = 1, r = 6) => { ctx.lampes.push({ p: [x, y, z], c, f: f * 1.7, r: r * 1.5 }); };
  /** Ajoute un objet animé à la scène. */
  ctx.mobile = (modele, matiere = ctx.matieres.mat) => {
    const o = new Mesh(modele.geometrie(), matiere);
    ctx.scene.add(o);
    return o;
  };
  ctx.salles = [];
  ctx.tunnels = [];
  ctx.dedans = (x, y, z, s) => ctx.salles.some((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y < q.h)
    || ctx.tunnels.some((t) => s > t.s0 && s < t.s1);
}

/** Bâtiment : murs percés là où passe la voie, dehors en plein jour, dedans éclairé par ses lampes. */
export function salle(ctx, { x0, x1, z0, z1, h, mur = '#8d9498', toit = '#4a5258', dedans = '#4a4f58', sol = '#3a3c40', plafond = '#1c1f24', trou = 2.7, portes = [], pignon = 0 }) {
  const { m, peint } = ctx;
  const garder = (p) => !ctx.surVoie(p, trou) && !portes.some((d) => Math.hypot(p[0] - d[0], p[2] - d[1]) < d[2] && p[1] < d[3]);
  const lx = x1 - x0; const lz = z1 - z0; const pas = 1.6;
  const murs = [ // origine, côté : normale vers l'extérieur
    [[x0, 0, z1], [lx, 0, 0]], [[x1, 0, z0], [-lx, 0, 0]], [[x1, 0, z1], [0, 0, -lz]], [[x0, 0, z0], [0, 0, lz]],
  ];
  for (const [o, u] of murs) {
    m.couleur(mur).grille(o, u, [0, h, 0], pas, garder);
    const e = 0.35; // l'intérieur, un peu en retrait
    const n = [u[2], 0, -u[0]].map((v) => v / Math.hypot(...u)); // vers l'intérieur
    const oi = [o[0] + u[0] + n[0] * e, 0, o[2] + u[2] + n[2] * e];
    peint.couleur(dedans).grille(oi, [-u[0], 0, -u[2]], [0, h - 0.3, 0], pas, garder);
  }
  peint.couleur(sol).grille([x0, 0.03, z1], [lx, 0, 0], [0, 0, -lz], 2);
  peint.couleur(plafond).grille([x0, h - 0.32, z0], [lx, 0, 0], [0, 0, lz], 3, (p) => !ctx.surVoie(p, trou));
  m.couleur(toit);
  if (pignon) m.pignon((x0 + x1) / 2, h, (z0 + z1) / 2, lx + 2, pignon, lz + 2);
  else m.grille([x0 - 0.5, h, z1 + 0.5], [lx + 1, 0, 0], [0, 0, -lz - 1], 2.4, (p) => !ctx.surVoie(p, trou));
  m.couleur(toit, 0.8);
  for (const [x, z, a, b] of [[(x0 + x1) / 2, z0 - 0.3, lx + 1, 0.4], [(x0 + x1) / 2, z1 + 0.3, lx + 1, 0.4], [x0 - 0.3, (z0 + z1) / 2, 0.4, lz + 1], [x1 + 0.3, (z0 + z1) / 2, 0.4, lz + 1]]) m.boite(x, h, z, a, 0.7, b);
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
  ctx.tunnels.push({ s0, s1 });
}

/** Déclare les lampes et l'emprise d'un tunnel avant de le bâtir (la lumière de la voie en dépend). */
export function reserver(ctx, s0, s1) { ctx.tunnels.push({ s0, s1 }); }

/** Anneaux de néon qui entourent la voie, inclinés comme elle. */
export function neons(ctx, s0, s1, pas, couleurs, r = 2.5) {
  const n = Math.max(1, Math.round((s1 - s0) / pas));
  for (let i = 0; i < n; i++) {
    const f = repereEn(ctx.reperes, s0 + ((i + 0.5) / n) * (s1 - s0));
    const c = couleurs[i % couleurs.length];
    ctx.lueur.couleur(c);
    const k = 14;
    let avant = null;
    for (let j = 0; j <= k; j++) {
      const a = -0.9 + (j / k) * (Math.PI + 1.8);
      const p = decaler(f, Math.cos(a) * r, 1.0 + Math.sin(a) * r);
      if (avant) ctx.lueur.poutre(avant, p, 0.055, 4);
      avant = p;
    }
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

/** Disque tournant sous un plateau ; il suit la rotation du train. */
export function plateaux(ctx, { rayon = 7, couleur = '#8b9498' } = {}) {
  ctx.trace.ruptures.forEach((r, j) => {
    const z = ctx.trace.zones.find((q) => q.t === 'plateau' && r > q.s0 && r < q.s1);
    if (!z) return;
    const f = repereEn(ctx.reperes, r - 0.05);
    const [x, y, zz] = f.p;
    ctx.m.couleur('#9aa2a4');
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { // tour porteuse
      ctx.m.poutre([x + a * rayon * 0.62, 0, zz + b * rayon * 0.62], [x + a * rayon * 0.62, y - 0.9, zz + b * rayon * 0.62], 0.32, 6);
      for (let h = 4; h < y - 1; h += 5) {
        ctx.m.poutre([x + a * rayon * 0.62, h, zz + b * rayon * 0.62], [x + a * rayon * 0.62, Math.min(y - 1, h + 5), zz - b * rayon * 0.62], 0.11, 4);
        ctx.m.poutre([x + a * rayon * 0.62, h, zz + b * rayon * 0.62], [x - a * rayon * 0.62, Math.min(y - 1, h + 5), zz + b * rayon * 0.62], 0.11, 4);
      }
    }
    ctx.m.couleur('#6d767a').cylindre(x, y - 1.15, zz, rayon + 0.7, rayon + 0.7, 0.25, 26, { fond: true });
    const d = new Modele().couleur(couleur).cylindre(0, -0.85, 0, rayon, rayon, 0.4, 26);
    d.couleur('#f0b51f');
    for (let i = 0; i < 26; i += 2) { const a = (i / 26) * 6.283; d.boite(Math.cos(a) * (rayon - 0.3), -0.43, Math.sin(a) * (rayon - 0.3), 0.3, 0.02, 0.3); }
    d.couleur('#3a4043').boite(0, -0.3, 0, rayon * 1.8, 0.22, 0.2).boite(0, -0.3, 0.9, rayon * 1.8, 0.12, 0.16).boite(0, -0.3, -0.9, rayon * 1.8, 0.12, 0.16);
    const o = ctx.mobile(d);
    o.position.set(x, y, zz);
    // Même rotation que dans Reperes.point : de la direction d'arrivée à celle de départ, nez compris.
    const g = repereEn(ctx.reperes, r + 0.05); const { faces } = ctx.reperes;
    const f0 = j ? faces[j - 1] : 1; const f1 = faces[j];
    const base = Math.atan2(f.t[2] * f0, f.t[0] * f0);
    let da = Math.atan2(g.t[2] * f1, g.t[0] * f1) - base;
    if (da > Math.PI) da -= 2 * Math.PI;
    if (da < -Math.PI) da += 2 * Math.PI;
    let angle = 0;
    ctx.animations.push((t, dt, monde) => {
      const ecart = (q) => Math.abs((((q.s % ctx.trace.L) + ctx.trace.L) % ctx.trace.L) - r);
      const train = monde.a.trains.find((q) => ecart(q) < 1 && q.pivot > 0);
      if (train) { const u = train.pivot; angle = da * u * u * (3 - 2 * u); } else if (!monde.a.trains.some((q) => ecart(q) < rayon * 2)) angle -= Math.sign(angle) * Math.min(Math.abs(angle), dt * 0.4); // retour à vide
      o.rotation.y = -(base + angle);
    });
    for (let i = 0; i < 20; i++) { // garde-corps, ouvert devant la voie
      const a = (i / 20) * 6.283; const b = ((i + 1) / 20) * 6.283;
      const p = [x + Math.cos(a) * (rayon + 0.5), y - 0.9, zz + Math.sin(a) * (rayon + 0.5)]; const q = [x + Math.cos(b) * (rayon + 0.5), y - 0.9, zz + Math.sin(b) * (rayon + 0.5)];
      if (ctx.surVoie([(p[0] + q[0]) / 2, y + 1, (p[2] + q[2]) / 2], 2.4)) continue;
      ctx.m.couleur('#c9d0d2').poutre(p, [p[0], y + 0.25, p[2]], 0.04, 4).poutre([p[0], y + 0.25, p[2]], [q[0], y + 0.25, q[2]], 0.04, 4);
    }
  });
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

export { InstancedMesh, repereEn, jalons, decaler, plat };
