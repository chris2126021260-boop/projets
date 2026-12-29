// Accessoires communs aux décors : façades, couloirs, lampes, enseignes, rochers, plantes et petits personnages.
import { Mesh, PlaneGeometry, MeshBasicMaterial, Matrix4 } from '../../../../lib/three.js';
import { alea } from '../geo.js';
import { texturePeinte } from '../matieres.js';
import { jalons, decaler, plat, rocher, repereEn } from '../blocs-decor.js';

/** Point d'une zone : k de 0 (début) à 1 (fin). */
export const u = (z, k) => z.s0 + (z.s1 - z.s0) * k;

/** Contour dont certains murs sont poussés vers l'extérieur : murs = [[numéro, mètres]…]. */
export function pousser(p, murs) {
  const q = p.map((a) => [...a]); const n = p.length;
  const sens = Math.sign(p.reduce((s, a, i) => { const b = p[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0));
  for (const [i, d] of murs) { const a = p[i]; const b = p[(i + 1) % n]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const j of [i, (i + 1) % n]) { q[j][0] += ((b[1] - a[1]) / l) * sens * d; q[j][1] -= ((b[0] - a[0]) / l) * sens * d; } }
  return q;
}

/** Contour agrandi de d mètres tout autour. */
export function elargir(p, d) {
  const sens = Math.sign(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0));
  const n = p.length;
  return p.map((b, i) => {
    const a = p[(i + n - 1) % n]; const c = p[(i + 1) % n];
    const nor = (q, r) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [((r[1] - q[1]) / l) * sens, (-(r[0] - q[0]) / l) * sens]; };
    const [m, o] = [nor(a, b), nor(b, c)]; const k = d / Math.max(0.35, 1 + m[0] * o[0] + m[1] * o[1]);
    return [b[0] + (m[0] + o[0]) * k, b[1] + (m[1] + o[1]) * k];
  });
}

export const centreDe = (p) => [p.reduce((s, a) => s + a[0], 0) / p.length, p.reduce((s, a) => s + a[1], 0) / p.length];

// --- Façades : à donner à « halle » ----------------------------------------------------------------

/** Fenêtre ou porte en arc, encadrée, à plat contre un mur (z = 0). */
export function baie(m, x, y, l, h, { cadre = '#f0e8d4', vitre = '#2b3440', arc = true, epais = 0.18, bord = 0.22, meneau = false } = {}) {
  const r = l / 2; const droit = arc ? h - r : h;
  m.couleur(cadre);
  for (const s of [-1, 1]) m.boite(x + s * (r + bord / 2), y + droit / 2, epais / 2, bord, droit, epais);
  if (arc) for (let i = 0; i < 8; i++) { const [a, b] = [i, i + 1].map((k) => (k / 8) * Math.PI); m.poutre([x + Math.cos(a) * (r + bord / 2), y + droit + Math.sin(a) * (r + bord / 2), epais / 2], [x + Math.cos(b) * (r + bord / 2), y + droit + Math.sin(b) * (r + bord / 2), epais / 2], bord * 0.62, 4); }
  else m.boite(x, y + h + bord / 2, epais / 2, l + bord * 2, bord, epais);
  m.boite(x, y - bord / 3, epais * 0.7, l + bord * 2.6, bord * 0.7, epais * 1.4);
  m.couleur(vitre).quad([x - r, y, 0.05], [x + r, y, 0.05], [x + r, y + droit, 0.05], [x - r, y + droit, 0.05]);
  if (arc) for (let i = 0; i < 8; i++) { const [a, b] = [i, i + 1].map((k) => (k / 8) * Math.PI); m.tri([x, y + droit, 0.05], [x + Math.cos(a) * r, y + droit + Math.sin(a) * r, 0.05], [x + Math.cos(b) * r, y + droit + Math.sin(b) * r, 0.05]); }
  if (meneau) { m.couleur(cadre).boite(x, y + droit / 2, 0.08, 0.1, droit, 0.1); for (let k = 1; k < 3; k++) m.boite(x, y + (droit * k) / 3, 0.08, l, 0.08, 0.1); }
}

/** Répète un motif le long d'un mur, là où il n'y a ni train ni passage. */
export function travees(mur, pas, y0, y1, f, large = pas) {
  const n = Math.floor((mur.L - 0.6) / pas);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * pas;
    if (mur.libre(x - large / 2, x + large / 2, y0, y1)) mur.dessiner((m) => f(m, x, i));
  }
}

/** Pierre claire de Dalmatie : pilastres, arcades, corniche et créneaux. */
export function facadePierre({ h, pierre = '#d9c9a8', clair = '#efe4cb', vitre = '#3a3d44', pas = 4.6, creneaux = true, socle = true }) {
  return (mur) => {
    const etage = h > 9 ? 2 : 1;
    travees(mur, pas, 0.6, h - 1.4, (m, x) => baie(m, x, 0.9, pas * 0.42, h / etage - 2.2, { cadre: clair, vitre, arc: true, bord: 0.28 }), pas * 0.7);
    if (etage > 1) travees(mur, pas, h * 0.52, h - 1, (m, x) => baie(m, x, h * 0.56, pas * 0.3, h * 0.28, { cadre: clair, vitre, arc: true }), pas * 0.6);
    const n = Math.floor((mur.L - 0.6) / pas) + 1;
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * pas; if (mur.libre(x - 0.35, x + 0.35, 0, h)) mur.dessiner((m) => m.couleur(pierre, 1.05).boite(x, h / 2, 0.14, 0.62, h, 0.3)); }
    bandeau(mur, h - 0.7, 0.36, 0.42, clair);
    if (etage > 1) bandeau(mur, h * 0.5, 0.28, 0.3, clair);
    if (socle) bandeau(mur, 0.35, 0.7, 0.26, pierre);
    if (creneaux) travees(mur, 1.5, h - 0.5, h, (m, x) => m.couleur(pierre).boite(x, h + 0.75, -0.1, 0.85, 1, 0.6), 0.9);
  };
}

/** Moulure horizontale, coupée par morceaux de deux mètres là où passe un train. */
export function bandeau(mur, y, haut, saillie, couleur) {
  const n = Math.max(1, Math.round(mur.L / 2)); const l = mur.L / n;
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * l - mur.L / 2; if (mur.libre(x - l / 2, x + l / 2, y - haut / 2, y + haut / 2)) mur.dessiner((m) => m.couleur(couleur).boite(x, y, saillie / 2, l + 0.02, haut, saillie)); }
}

/** Planches de bois peintes, fenêtres blanches à petits carreaux, soubassement de pierre. */
export function facadeBois({ h, planche = '#7f241f', blanc = '#f1ede4', pierre = '#7d7a72', pas = 5, vitre = '#39434c' }) {
  return (mur) => {
    travees(mur, 1.1, 0, h, (m, x) => m.couleur(planche).boite(x, h / 2, 0.05, 0.1, h, 0.1), 0.2);
    travees(mur, pas, 1.4, 3.6, (m, x) => baie(m, x, 1.7, 1.3, 1.7, { cadre: blanc, vitre, arc: false, meneau: true }), 1.9);
    bandeau(mur, 0.55, 1.1, 0.22, pierre); bandeau(mur, h - 0.25, 0.5, 0.2, blanc);
    for (const s of [-1, 1]) if (mur.libre(s * (mur.L / 2 - 0.3) - 0.2, s * (mur.L / 2 - 0.3) + 0.2, 0, h)) mur.dessiner((m) => m.couleur(blanc).boite(s * (mur.L / 2 - 0.12), h / 2, 0.08, 0.3, h, 0.2));
  };
}

/** Bardage métallique à joints verticaux, avec un bandeau de couleur. */
export function facadeMetal({ h, y0 = 0, joint = '#5d666c', bande = null, pas = 2 }) {
  return (mur) => {
    travees(mur, pas, y0, h, (m, x) => m.couleur(joint).boite(x, (h + y0) / 2, 0.03, 0.07, h - y0, 0.07), 0.2);
    if (bande) bandeau(mur, h - 0.6, 0.5, 0.08, bande);
  };
}

/** Enseigne peinte, vue de face depuis z+ dans le repère (x, y, z, lacet). */
export function enseigne(ctx, texte, x, y, z, lacet, l, h, { fond = null, couleur = '#f4d58a', bord = null, police = '700', lueur = false } = {}) {
  const t = texturePeinte(1024, Math.round((1024 * h) / l), (c, w, H) => {
    if (fond) { c.fillStyle = fond; c.fillRect(0, 0, w, H); } else c.clearRect(0, 0, w, H);
    if (bord) { c.strokeStyle = bord; c.lineWidth = 14; c.strokeRect(9, 9, w - 18, H - 18); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    let taille = Math.round(H * 0.74);
    do { c.font = `${police} ${taille}px "Barlow Condensed", sans-serif`; taille -= 4; } while (c.measureText(texte).width > w * 0.9 && taille > 20);
    c.lineWidth = taille * 0.09; c.strokeStyle = 'rgba(20,14,8,.75)'; if (!fond) c.strokeText(texte, w / 2, H / 2 + 4);
    c.fillStyle = couleur; c.fillText(texte, w / 2, H / 2 + 4);
  });
  const o = new Mesh(new PlaneGeometry(l, h), new MeshBasicMaterial({ map: t, transparent: !fond, alphaTest: fond ? 0 : 0.35, toneMapped: !lueur }));
  o.position.set(x, y, z); o.rotation.y = lacet;
  const coin = (s, u) => [x + Math.cos(lacet) * s * l / 2, y + u * h / 2, z - Math.sin(lacet) * s * l / 2]; // jamais dans le passage d'un train
  if (ctx.passage.coupe(coin(-1, -1), coin(1, -1), 0.1) || ctx.passage.coupe(coin(-1, 1), coin(1, 1), 0.1) || ctx.passage.coupe(coin(-1, 0), coin(1, 0), 0.1)) return null;
  ctx.scene.add(o);
  return o;
}

/** Enseigne posée sur un mur (voir « facade » dans halle), au milieu, à la hauteur y. */
export function enseigneMur(ctx, { a, b, L }, texte, y, l, h, options) {
  const t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  for (const d of [0, 3, -3, 6, -6, 9, -9]) { // au milieu du mur, ou décalée si une voie en sort
    if (Math.abs(d) + l / 2 > L / 2 && d) continue;
    const o = enseigne(ctx, texte, (a[0] + b[0]) / 2 + t[0] * d - t[1] * 0.45, y, (a[1] + b[1]) / 2 + t[1] * d + t[0] * 0.45, -Math.atan2(t[1], t[0]), l, h, options);
    if (o) return o;
  }
  return null;
}

/** Suspension industrielle : câble, abat-jour et ampoule. La lampe elle-même est déclarée avant (« lampe »). */
export function suspension(ctx, x, y, z, plafond, { couleur = '#2b2d30', ampoule = '#ffd9a0', r = 0.34 } = {}) {
  return ctx.essai(() => {
    ctx.peint.couleur('#15171a').poutre([x, y + 0.3, z], [x, plafond, z], 0.02, 3).couleur(couleur).cylindre(x, y, z, r, r * 0.3, 0.32, 12);
    ctx.lueur.couleur(ampoule).disque(x, y - 0.01, z, r * 0.8, 10, -1);
  }, 0.15);
}

/**
 * Couloir autour de la voie, vu de l'intérieur : deux murs, un plafond, et de quoi les décorer.
 * mur(f, cote, i) et plafond(f, i) dessinent un morceau ; sinon ce sont des panneaux unis.
 */
export function couloir(ctx, s0, s1, { l = 2.6, haut = 4.2, bas = -0.6, mur = '#3a3542', toit = '#2a2734', sol = '#2a2a2e', pas = 1.4, relief = 0, graine = 3 } = {}) {
  const { peint } = ctx;
  const suite = jalons(ctx.reperes, s0, s1, pas)[0].map(plat);
  const h = alea(graine);
  const nv = 4; const bosses = suite.map(() => [-1, 1].map(() => Array.from({ length: nv + 1 }, (_, j) => (j && j < nv ? relief * h() : 0))));
  const pt = (i, c, j) => decaler(suite[i], c * (l + 0.35 - bosses[i][c < 0 ? 0 : 1][j]), bas + ((haut - bas) * j) / nv);
  for (let i = 0; i + 1 < suite.length; i++) {
    for (const c of [-1, 1]) ctx.essai(() => {
      for (let j = 0; j < nv; j++) {
        peint.couleur(mur, relief ? 0.75 + 0.5 * h() : 1);
        const [a, b, d, e] = [pt(i, c, j), pt(i + 1, c, j), pt(i + 1, c, j + 1), pt(i, c, j + 1)];
        if (c > 0) peint.tri(a, e, d).tri(a, d, b); else peint.tri(a, b, d).tri(a, d, e);
      }
    }, 0.02);
    if (toit) ctx.essai(() => { const [a, b, d, e] = [pt(i, -1, nv), pt(i + 1, -1, nv), pt(i + 1, 1, nv), pt(i, 1, nv)]; peint.couleur(toit).quad(a, b, d, e); }, 0.02);
    if (sol) ctx.essai(() => { const [a, b, d, e] = [pt(i, -1, 0), pt(i + 1, -1, 0), pt(i + 1, 1, 0), pt(i, 1, 0)]; peint.couleur(sol).quad(e, d, b, a); }, 0.02);
  }
  return suite;
}

/** Éclairs dessinés au néon sur un panneau : une ligne brisée entre deux points. */
export function trait(m, a, b, amp, r, h, n = 6) {
  let q = a;
  for (let i = 1; i <= n; i++) {
    const p = i === n ? b : [0, 1, 2].map((c) => a[c] + ((b[c] - a[c]) * i) / n + (h() - 0.5) * amp[c]);
    m.poutre(q, p, r, 3); q = p;
  }
}

/** Vrai si un volume peut se tenir ici sans barrer un chemin ni un bâtiment : pour semer au hasard. */
export function semer(ctx, n, graine, f, { min = 3, max = 12, zones = null, essais = 4 } = {}) {
  const h = alea(graine); const { P, trace: { N, pas } } = ctx.reperes;
  let poses = 0;
  for (let i = 0; i < n * essais && poses < n; i++) {
    let j = Math.floor(h() * N);
    if (zones) { const z = ctx.zone(zones[i % zones.length]); j = Math.min(N, Math.floor(u(z, h()) / pas)); }
    const a = h() * 6.283; const d = min + h() * (max - min);
    const x = P[j * 3] + Math.cos(a) * d; const z = P[j * 3 + 2] + Math.sin(a) * d;
    if (ctx.dehors(x, z) && ctx.essai(() => f(x, z, h, poses), 0.3)) poses++;
  }
  return poses;
}

export function semerRochers(ctx, n, couleurs, graine, { taille = 1.8, ...o } = {}) {
  return semer(ctx, n, graine, (x, z, h, i) => {
    const r = 0.6 + h() * h() * taille;
    rocher(ctx.m, x, r * 0.25, z, r, couleurs[i % couleurs.length], i);
    if (h() < 0.5) rocher(ctx.m, x + r, r * 0.1, z + r * 0.4, r * 0.55, couleurs[(i + 1) % couleurs.length], i + 5);
  }, o);
}

/** Drapeau ou bannière verticale, visible des deux côtés. */
export function banniere(m, x, y, z, l, h, couleur, motif = null) {
  m.couleur(couleur).boite(x, y - h / 2, z, l, h, 0.05).couleur('#e9e4d8').boite(x, y + 0.04, z, l + 0.3, 0.08, 0.1);
  if (motif) m.couleur(motif).boite(x, y - h * 0.4, z + 0.03, l * 0.5, l * 0.5, 0.03);
}

/** Étoile à cinq branches, à plat dans le plan (x, y). */
export function etoile(m, x, y, z, r, couleur) {
  m.couleur(couleur);
  const p = (i) => { const a = (i / 10) * 6.283 + 1.571; const q = i % 2 ? r * 0.42 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q, z]; };
  for (let i = 0; i < 10; i++) for (const s of [1, -1]) { const c = [x, y, z + 0.14 * r * s]; if (s > 0) m.tri(c, p(i), p(i + 1)); else m.tri(c, p(i + 1), p(i)); }
}

/** Chaudière rivetée, avec son foyer rougeoyant et sa cheminée. */
export function chaudiere(ctx, r = 0.95, h = 3.4, couleur = '#8a5a38') {
  const { peint, lueur } = ctx;
  peint.couleur('#3a3230').cylindre(0, 0, 0, r * 1.15, r * 1.15, 0.35, 16).couleur(couleur).cylindre(0, 0.35, 0, r, r, h, 18).boule(0, h + 0.35, 0, r, r * 0.45, r, { seg: 14, bas: Math.PI / 2 });
  peint.couleur('#5a3a26'); for (const y of [0.7, h * 0.5, h * 0.95]) peint.cylindre(0, y, 0, r + 0.05, r + 0.05, 0.16, 18);
  peint.couleur('#4a4a4c').cylindre(0, h + 0.7, 0, 0.24, 0.24, 1.9, 10).boite(0, 1.25, r * 0.93, 0.8, 0.7, 0.18);
  lueur.couleur('#ff6a24').boite(0, 1.25, r * 0.93 + 0.1, 0.52, 0.4, 0.03).couleur('#ffd27a').cylindre(0.45, 2.15, r * 0.86, 0.13, 0.13, 0.04, 10);
}

/**
 * Pose une scène au bord de la voie. « dy » : hauteur par rapport au rail (sinon au sol) ; un socle descend jusqu'au sol.
 * Renvoie la place trouvée, ou null.
 */
export function scene(ctx, nom, k, cote, f, { dist = ctx.att.gabarit.l + 1.4, dy = null, plus = 5, marge = 0.15, socle = '#5a4a38', r = 1.7 } = {}) {
  return ctx.bord(nom, k, cote, (q) => { const y = dy === null ? 0 : q.y + dy; if (y > 0.4) ctx.peint.couleur(socle).cylindre(0, -y, 0, r * 1.25, r, y, 9); f(q); }, { dist, sol: dy === null ? true : dy, plus, marge });
}

/** Lampes de scène, de part et d'autre de la voie. */
export function lampesDeScene(ctx, s0, s1, pas, couleurs, { d = 2.6, y = 1.8, force = 1.1, rayon = 4.2 } = {}) {
  const n = Math.max(1, Math.round((s1 - s0) / pas));
  for (let i = 0; i < n; i++) { const f = plat(repereEn(ctx.reperes, s0 + ((i + 0.5) / n) * (s1 - s0))); ctx.lampe(...decaler(f, d * (i % 2 ? 1 : -1), y), couleurs[i % couleurs.length], force, rayon); }
}

export { repereEn, Matrix4 };

// --- Plantes, objets et personnages ---------------------------------------------------------------------

export function brin(m, x, z, h, a) {
  const c = ['#7fae3c', '#93c24a', '#6a9a3a', '#a5cc5c'][Math.floor(a() * 4)];
  const t = a() * 6.283; const pl = 0.15 + a() * 0.3; const l = 0.13 + h * 0.022;
  const dx = Math.cos(t); const dz = Math.sin(t);
  let avant = null;
  for (let i = 0; i <= 4; i++) {
    const u2 = i / 4; const k = l * (1 - u2 * 0.92); const o = pl * h * u2 * u2;
    const p = [[x + dx * o - dz * k, h * u2 * (1 - pl * u2 * 0.3), z + dz * o + dx * k], [x + dx * o + dz * k, h * u2 * (1 - pl * u2 * 0.3), z + dz * o - dx * k]];
    if (avant) { m.couleur(c, 0.6 + 0.4 * u2); m.quad(avant[0], avant[1], p[1], p[0]).quad(p[0], p[1], avant[1], avant[0]); }
    avant = p;
  }
}

export function champignon(m, lueur, t, c, h, i) {
  m.couleur('#e9dfc8').cylindre(0, 0, 0, t * 0.26, t * 0.2, t * 1.3, 10);
  m.couleur(i % 2 ? '#d2452f' : '#d9873a').boule(0, t * 1.25, 0, t, t * 0.62, t, { seg: 14, bas: Math.PI / 2 });
  m.couleur('#f1e8d2').disque(0, t * 1.26, 0, t, 14, -1);
  for (let k = 0; k < 7; k++) { const a = h() * 6.283; const p = 0.3 + h() * 0.8; m.couleur('#fff6e2').boule(Math.sin(p) * Math.cos(a) * t * 0.98, t * 1.25 + Math.cos(p) * t * 0.61, Math.sin(p) * Math.sin(a) * t * 0.98, t * 0.12, t * 0.06, t * 0.12, { seg: 6 }); }
}

export function maisonFeuille(m, lueur, c, h) {
  const t = 1.5 + h() * 0.5;
  m.couleur('#b98a52').cylindre(0, 0, 0, t, t * 0.85, 2.4, 10);
  m.couleur('#7fae3c').cylindre(0, 2.2, 0, t * 1.5, 0.05, 2.1, 9);
  m.couleur('#4a3020').boite(0, 0.8, t * 0.96, 0.8, 1.6, 0.12);
  m.couleur('#ffe9a8').boite(-0.95, 1.5, t * 0.72, 0.4, 0.45, 0.3).boite(0.95, 1.5, t * 0.72, 0.4, 0.45, 0.3);
}

export function cristal(m, lueur, c, h) {
  for (let i = 0; i < 6; i++) {
    const a = h() * 6.283; const r = h() * 1.3; const t = 1.2 + h() * 3; const x = Math.cos(a) * r; const z = Math.sin(a) * r;
    m.couleur(i % 2 ? '#b28adf' : '#8a5a9a').poutre([x, 0, z], [x + (h() - 0.5) * t * 0.5, t, z + (h() - 0.5) * t * 0.5], 0.36, 5, 0.03);
  }
  m.couleur('#4a3a44').boule(0, 0.1, 0, 2, 0.7, 1.7, { seg: 8 });
}

export function tulipe(m, x, z, h, c, a) {
  m.couleur('#5f9a3a').poutre([x, 0, z], [x, h, z], 0.13, 6);
  m.couleur(c).boule(x, h + 0.7, z, 0.85, 1.15, 0.85, { seg: 10, forme: (nx, ny, nz) => 0.88 + 0.12 * Math.cos(Math.atan2(nz, nx) * 3), teinte: (y) => 0.72 + 0.28 * y });
  for (const s of [-1, 1]) { const t = a() * 3; brin(m, x + s * 0.15, z, h * 0.6, a); void t; }
}

export function colonne(m, x, z, h, entier) {
  m.couleur('#e9e0cb').pose(x, 0, z, 1.7, 0.4, 1.7);
  m.couleur('#f1ead8').cylindre(x, 0.4, z, 0.62, 0.52, h, 12);
  if (entier) m.couleur('#e9e0cb').pose(x, h + 0.4, z, 1.5, 0.35, 1.5);
}

export function statue(m, x, z, lacet) {
  m.dans(x, 0, z, lacet, () => {
    m.couleur('#d8ccb2').pose(0, 0, 0, 3.4, 1.8, 3.4, 0.9);
    m.couleur('#efe8d8');
    m.cylindre(0, 1.8, 0, 1.3, 0.95, 2.6, 12); // drapé
    m.boule(0, 5.3, 0, 1.15, 1.35, 0.75, { seg: 12 });
    m.boule(0, 7.2, 0.05, 0.52, 0.64, 0.56, { seg: 12 });
    m.couleur('#e2d8c2').boule(0, 6.85, 0.34, 0.42, 0.6, 0.3, { seg: 9 }); // barbe
    m.couleur('#efe8d8').poutre([1, 5.9, 0], [2, 5.2, 0.5], 0.27, 8).poutre([2, 5.2, 0.5], [2.1, 6.4, 0.9], 0.22, 8);
    m.poutre([-1, 5.9, 0], [-1.5, 4.6, 0.3], 0.27, 8).poutre([-1.5, 4.6, 0.3], [-0.8, 3.9, 0.7], 0.22, 8);
    m.couleur('#c9a13b').poutre([2.1, 1.8, 0.9], [2.1, 9.6, 0.9], 0.09, 6).poutre([1.5, 9.4, 0.9], [2.7, 9.4, 0.9], 0.08, 5);
    for (const d of [-0.6, 0, 0.6]) m.poutre([2.1 + d, 9.4, 0.9], [2.1 + d, 10.6, 0.9], 0.08, 5, 0.02);
    for (let i = 0; i < 5; i++) m.poutre([Math.cos(i * 1.25) * 0.42, 7.65, Math.sin(i * 1.25) * 0.42], [Math.cos(i * 1.25) * 0.55, 8.15, Math.sin(i * 1.25) * 0.55], 0.07, 4, 0.02);
  });
}

export function caravelle(m, x, z, lacet) {
  m.dans(x, 0, z, lacet, () => {
    const s = [[-8.6, 1.4, 1.2, 4.4], [-6.5, 2.3, 0.2, 3.7], [-2, 2.7, 0, 2.6], [3.5, 2.4, 0, 2.7], [7, 1.2, 0.5, 3.4], [9, 0.1, 1.8, 4.1]];
    const an = s.map(([a, l, f, b]) => [[a, b, l], [a, (f + b) / 2, l * 0.95], [a, f, l * 0.35], [a, f, -l * 0.35], [a, (f + b) / 2, -l * 0.95], [a, b, -l]]);
    m.couleur('#7a4a2a').nappe(an, {}).nappe(an, { retourner: true });
    m.couleur('#b98a52'); for (let i = 0; i + 1 < s.length; i++) { const [a, l, , b] = s[i]; const [c, l2, , d] = s[i + 1]; m.quad([a, b - 0.8, l], [c, d - 0.8, l2], [c, d - 0.8, -l2], [a, b - 0.8, -l]); }
    m.couleur('#e9d9b4').boite(-7.6, 3.4, 0, 0.3, 0.9, 2.4);
    for (const [a, h] of [[-4.8, 11], [0, 15], [5, 12]]) {
      m.couleur('#6d4a2c').poutre([a, 1, 0], [a, h, 0], 0.16, 6);
      for (const [y0, y1, l] of h > 12.5 ? [[4.2, 9, 3.6], [9.6, 13.4, 2.6]] : [[4.2, 9.6, 3.1]]) {
        m.couleur('#6d4a2c').poutre([a, y1, -l], [a, y1, l], 0.09, 5);
        const g = Array.from({ length: 6 }, (_, i) => { const t = i / 5; const b = Math.sin(t * Math.PI) * 0.9 + 0.1; return [[a + b, y0 + (y1 - y0) * t, l * 0.94], [a + b, y0 + (y1 - y0) * t, -l * 0.94]]; });
        m.couleur('#f1e9d4').nappe(g, {}).nappe(g, { retourner: true });
      }
      m.couleur('#c2433f').quad([a, h, 0], [a - 1.6, h - 0.2, 0], [a - 1.6, h - 0.9, 0], [a, h - 1, 0]).quad([a, h - 1, 0], [a - 1.6, h - 0.9, 0], [a - 1.6, h - 0.2, 0], [a, h, 0]);
    }
    m.couleur('#6d4a2c').poutre([8.4, 3.6, 0], [13, 5.8, 0], 0.13, 5);
    m.couleur('#cbbf9f'); for (const c of [1, -1]) for (const [a, y, b] of [[0, 14, 3], [0, 14, -3], [5, 11, 7.5]]) m.poutre([a, y, 0], [b, 2.6, c * 2.3], 0.03, 3);
  });
  for (let i = 0; i < 9; i++) rocher(m, x + Math.cos(i) * 9.5, 0, z + Math.sin(i) * 5, 0.8, '#a8937a', i);
}

export function caisses(m, x, z, h) {
  if (h() < 0.5) { m.couleur('#9a7146').pose(x, 0, z, 1.1, 1.1, 1.1).pose(x + 1.2, 0, z + 0.2, 1, 1, 1).couleur('#b08252').pose(x + 0.5, 1.1, z + 0.1, 0.9, 0.9, 0.9); return; }
  for (const [a, b] of [[0, 0], [0.95, 0.3], [0.35, 0.95]]) { m.couleur('#8a5a34').cylindre(x + a, 0, z + b, 0.38, 0.45, 0.6, 10, { dessus: false }).cylindre(x + a, 0.6, z + b, 0.45, 0.38, 0.6, 10); m.couleur('#4a4a4a').cylindre(x + a, 0.3, z + b, 0.445, 0.455, 0.08, 10, { dessus: false }).cylindre(x + a, 0.85, z + b, 0.445, 0.43, 0.08, 10, { dessus: false }); }
}

export function personnage(m, x, z, c, assis = false) {
  const y = assis ? -0.42 : 0;
  m.couleur('#3a3440').cylindre(x, 0, z, 0.2, 0.18, 0.85 + y * 0.6, 7);
  m.couleur(c).cylindre(x, 0.82 + y, z, 0.26, 0.2, 0.65, 8);
  m.couleur('#c99468').boule(x, 1.64 + y, z, 0.14, 0.17, 0.15, { seg: 8 });
  m.couleur('#2a2230').cylindre(x, 1.7 + y, z, 0.26, 0.05, 0.16, 10); // chapeau
  m.couleur(c).poutre([x + 0.24, 1.38 + y, z], [x + 0.38, 1.05 + y, z + 0.3], 0.06, 5).poutre([x - 0.24, 1.38 + y, z], [x - 0.4, 1.25 + y, z + 0.32], 0.06, 5);
}

export function caseSurPilotis(m, lueur, c, h) {
  for (const x of [-1.6, 1.6]) for (const z of [-1.2, 1.2]) m.couleur('#6b4a2e').poutre([x, 0, z], [x, 3.6, z], 0.1, 5);
  m.couleur('#9a7146').boite(0, 0.9, 0, 3.8, 0.14, 3.2);
  m.couleur('#b98a52').boite(0, 2.1, -0.5, 3.1, 2.2, 1.9);
  m.couleur('#4a3020').boite(-0.7, 1.8, 0.47, 0.8, 1.6, 0.06);
  lueur.couleur('#ffb75a').boite(0.75, 2.2, 0.47, 0.8, 0.7, 0.06);
  m.couleur('#c9a45c').pignon(0, 3.2, -0.2, 4.6, 1.7, 3.9);
  lanterne(lueur, m, 1.6, 2.2, 1.5);
  personnage(m, 0.6, 1.1, ['#a63a30', '#3f6d8c', '#c8a13a'][Math.floor(h() * 3)]);
}

export function stele(m, lueur, c, h, i) {
  m.couleur('#8b8a78').pose(0, 0, 0, 2.6, 0.7, 2.2).pose(0, 0.7, 0, 2, 0.6, 1.7);
  if (i % 2) { // gardien de pierre aux yeux verts
    m.couleur('#9a9884').boule(0, 2, 0, 0.85, 0.9, 0.75, { seg: 10 }).boule(0, 3.3, 0.1, 0.65, 0.62, 0.6, { seg: 10 });
    m.pose(0, 3.75, 0, 1, 0.8, 0.8, 0.4);
    lueur.couleur('#7affa0').boule(-0.24, 3.4, 0.64, 0.09, 0.07, 0.05, { seg: 6 }).boule(0.24, 3.4, 0.64, 0.09, 0.07, 0.05, { seg: 6 });
  } else {
    for (let k = 0; k < 4; k++) m.couleur(k % 2 ? '#a5a28c' : '#8f8d79').pose(0, 1.3 + k * 0.75, 0, 1.9 - k * 0.38, 0.72, 1.5 - k * 0.28);
    lueur.couleur('#ffb050').boule(-0.9, 1.6, 0.9, 0.1, 0.17, 0.1, { seg: 5 }).boule(0.9, 1.6, 0.9, 0.1, 0.17, 0.1, { seg: 5 });
  }
}

export function jungle(m, lueur, c, h, i) {
  const x = (h() - 0.5) * 0.8;
  let p = [x, 0, -0.5];
  for (let k = 0; k < 5; k++) { const q = [p[0] + 0.14, p[1] + 1.1, p[2] + 0.05]; m.couleur(k % 2 ? '#7a5a3a' : '#8a6844').poutre(p, q, 0.17, 6, 0.15); p = q; }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; m.couleur(k % 2 ? '#4f9a4a' : '#3f8444'); const e = [p[0] + Math.cos(a) * 1.2, p[1] + 0.35, p[2] + Math.sin(a) * 1.2]; const f = [p[0] + Math.cos(a) * 2.3, p[1] - 0.6, p[2] + Math.sin(a) * 2.3]; m.poutre(p, e, 0.12, 3, 0.2).poutre(e, f, 0.2, 3, 0.03); }
  for (let k = 0; k < 9; k++) brin(m, (h() - 0.5) * 3.2, (h() - 0.5) * 2, 0.8 + h() * 1.6, h);
  if (i % 2) { // crocodile au bord de l'eau
    m.couleur('#5a7a3f').boule(0.3, 0.35, 1.2, 0.95, 0.24, 0.34, { seg: 9 }).poutre([-0.5, 0.35, 1.2], [-1.9, 0.2, 0.9], 0.2, 6, 0.04);
    m.boite(1.5, 0.42, 1.25, 0.9, 0.14, 0.34, 0.9).boite(1.5, 0.62, 1.25, 0.86, 0.1, 0.32);
    lueur.couleur('#ffe45a').boule(1.15, 0.74, 1.12, 0.05, 0.05, 0.05, { seg: 5 }).boule(1.15, 0.74, 1.38, 0.05, 0.05, 0.05, { seg: 5 });
  }
}

export function murFort(m, lueur, c, h) {
  m.couleur('#8a7a68').pose(0, 0, -0.6, 4, 3.6, 0.9);
  for (let k = -1; k <= 1; k++) m.pose(k * 1.4, 3.6, -0.6, 0.8, 0.7, 0.9);
  m.couleur('#3a3230').boite(0, 1.6, -0.12, 0.9, 1, 0.1); // embrasure
  m.couleur('#2e3134').poutre([0, 1.5, -0.2], [0, 1.65, 1.1], 0.2, 9, 0.16);
  personnage(m, -1.3, 0.7, '#a63a30'); personnage(m, 1.3, 0.8, '#2f4a6b');
  lueur.couleur('#ff9a3a').boule(0, 1.7, 1.25, 0.14, 0.14, 0.14, { seg: 6 });
}

export function prison(m, lueur, c, h) {
  m.couleur('#6f6f7a').pose(0, 0, -0.9, 3.8, 3.8, 0.7).pose(-1.75, 0, 0, 0.5, 3.8, 1.4).pose(1.75, 0, 0, 0.5, 3.8, 1.4).pose(0, 3.4, 0, 3.8, 0.6, 1.6);
  m.couleur('#2e3134'); for (let k = -3; k <= 3; k++) m.poutre([k * 0.42, 0, 0.6], [k * 0.42, 3.4, 0.6], 0.045, 5);
  m.poutre([-1.5, 1.7, 0.6], [1.5, 1.7, 0.6], 0.05, 5);
  personnage(m, -0.5, 0.05, '#8a7a5c'); personnage(m, 0.6, -0.1, '#5a5a6a');
  lanterne(lueur, m, 1.9, 2.4, 1);
}

export function table(m, lueur, c, h) {
  m.couleur('#7a5236').boite(0, 0.22, 0, 4.2, 0.44, 3.4);
  m.couleur('#a4744a').cylindre(0, 1.1, 0.1, 0.85, 0.85, 0.07, 14).cylindre(0, 0.44, 0.1, 0.1, 0.1, 0.66, 6);
  m.couleur('#f4efe2').cylindre(0.3, 1.17, 0.2, 0.16, 0.18, 0.03, 10).cylindre(-0.35, 1.17, -0.05, 0.16, 0.18, 0.03, 10);
  lueur.couleur('#ffd98a').cylindre(0, 1.17, 0.1, 0.05, 0.05, 0.22, 6);
  m.avec(new Matrix4().makeTranslation(0, 0.44, 0), () => { personnage(m, -1.15, 0.1, ['#c8553d', '#e0a93b', '#5a7d4f'][Math.floor(h() * 3)], true); personnage(m, 1.15, 0.1, ['#3d6f8e', '#8a4f7d', '#d9d4c7'][Math.floor(h() * 3)], true); });
  for (const x of [-1.9, 1.9]) m.couleur('#6b4a2e').poutre([x, 0.4, -1.5], [x, 3.6, -1.5], 0.07, 5);
  m.poutre([-1.9, 3.5, -1.5], [1.9, 3.5, -1.5], 0.05, 5);
  for (const x of [-1.2, 0, 1.2]) lanterne(lueur, m, x, 2.6, -1.5, ['#ff8a5a', '#ffd06a', '#ff6a7a'][Math.floor(h() * 3)]);
}

export function lanterne(lueur, m, x, y, z, c = '#ffc46a') { m.couleur('#3a2c20').poutre([x, y + 0.4, z], [x, y + 0.9, z], 0.025, 4); lueur.couleur(c).boule(x, y + 0.18, z, 0.17, 0.22, 0.17, { seg: 8 }); }
