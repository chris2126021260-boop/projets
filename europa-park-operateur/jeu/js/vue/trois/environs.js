// Autour de l'attraction : le sol, le ciel, les collines, les bâtiments, les arbres et les autres circuits.
// Tout vient du même terrain que le plan du parc : ce qu'on voit au loin est bien ce qu'il y a sur la carte.
// Repère : x vers l'est, y vers le haut, z vers le sud, en mètres, avec la même origine que le plan.
import {
  Group, Mesh, InstancedMesh, SphereGeometry, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, Matrix4,
  Quaternion, Vector3, Color, BackSide,
} from '../../../lib/three.js';
import { QUARTIERS } from '../../donnees/parc.js';
import {
  MONDE, cellules, contour, eaux, places, parkings, chemins, batiments, stationnement, TEINTES_VOITURE, hasard, ici, autour,
  EAU, BATI, CHEMIN, PARKING, QUAI,
} from '../terrain.js';
import { Modele, alea, rgb, melanger } from './geo.js';
import { matiereSol, texturePeinte } from './matieres.js';

export const HORIZON = '#cfe1ea';
/** Niveau des lacs : juste au-dessus du sol, qui est plat. */
export const NIVEAU_EAU = 0.3;
const LOIN = 1150; // demi-côté du sol lointain, en mètres

const HERBE = '#739a48'; const HERBE_2 = '#6a8f42'; const PAVES = '#d8c6a6'; const PAVES_BORD = '#b9a684';
const GOUDRON = '#8d8f8c'; const GOUDRON_BORD = '#a3a49e';
const TEINTES_ARBRE = ['#6b9a3f', '#7fab48', '#5a8b3e', '#94b04c'];

/** Style des maisons par quartier : murs, volets, forme du toit. */
const MAISONS = {
  grece: { murs: ['#f7f7f2', '#eef2f4'], forme: 'plat', volets: '#2f6fae' },
  scandinavie: { murs: ['#a63a30', '#d9b13f', '#3f6d8c'], forme: 'raide', volets: '#f4f1e8' },
  islande: { murs: ['#a5342c', '#e9ecec', '#8d2f28', '#4f7a93'], forme: 'raide', volets: '#f4f4f0' },
  hollande: { murs: ['#a4553d', '#8d4433', '#c27a52'], forme: 'gradins', volets: '#f1e9da' },
  espagne: { murs: ['#f3e6cf', '#eac99a'], forme: 'pignon', volets: '#8a4f2c' },
  portugal: { murs: ['#f6f2e6', '#f0d9a4', '#9cc3d6'], forme: 'pignon', volets: '#2f7f9c' },
  italie: { murs: ['#e8b67c', '#d9925c', '#f0d2a0'], forme: 'pignon', volets: '#4f6f4a' },
  croatie: { murs: ['#e6dbc6', '#d6c8ae', '#efe6d4'], forme: 'pignon', volets: '#4f7a5a' },
  russie: { murs: ['#d9c9a4', '#8f6a48', '#e9e3d2'], forme: 'raide', volets: '#3f7fa0' },
  france: { murs: ['#f0ead9', '#e2d7c0', '#d9dfe2'], forme: 'raide', volets: '#6a86a6' },
  angleterre: { murs: ['#8d4a3c', '#a35a45', '#e9e2d2'], forme: 'raide', volets: '#f1ece0' },
  irlande: { murs: ['#e9e4d4', '#7fa06a', '#c9a25a'], forme: 'raide', volets: '#3f6a4a' },
  suisse: { murs: ['#8a5f3c', '#a87a4c'], forme: 'pignon', volets: '#b8433c' },
  autriche: { murs: ['#efe6d2', '#8a6844'], forme: 'pignon', volets: '#5f7a3a' },
  defaut: { murs: ['#f3ead6', '#e9d8b8', '#f6f1e6'], forme: 'pignon', volets: '#6f4a34' },
};
/** Murs et toits des grands bâtiments à toit plat ; certains ont leur propre allure. */
const HALLES = {
  'blue fire Dome': { mur: '#6fa3c4', toit: '#4f86ad', bandes: '#a9cde0' },
  'Europa-Park Logistikzentrum': { mur: '#c9ced0', toit: '#9ba1a3' },
};
const CONIFERES = new Set(['islande', 'scandinavie', 'russie', 'foret', 'autriche']);

/**
 * @param k        circuit affiché, avec son quai
 * @param gabarit  passage des trains de ce circuit : rien de ce qui est posé ici n'y entre
 * @param couvert  (x, z) → vrai dans un bâtiment dessiné par le décor de l'attraction
 */
export function construireEnvirons({ k, circuits, objets, matieres, reperes, gabarit, couvert }) {
  const groupe = new Group();
  // Zone proche : le rectangle du circuit, avec une marge.
  const b = k.trace.boite;
  const marge = 48;
  const z = { x0: b.x0 - marge, x1: b.x1 + marge, y0: b.y0 - marge, y1: b.y1 + marge };
  const proche = (x, y, m = 0) => x > z.x0 - m && x < z.x1 + m && y > z.y0 - m && y < z.y1 + m;

  groupe.add(sols(k, z, matieres));
  groupe.add(ciel(), collines());

  const m = new Modele();
  const h = alea(11);
  for (const b of batiments) {
    if (b.pour === k.att.id || Math.abs(b.x) > LOIN || surQuai(k, b)) continue;
    const o = couvert ? degager(b, couvert) : b;
    if (!o) continue;
    if (proche(o.x, o.y, 40) && traverse(gabarit, o)) continue; // un tracé modifié passe ici
    batiment(m, o, h, proche(o.x, o.y, 90));
  }
  const eau = new Modele();
  for (const p of eaux) lac(m, eau, p, h, gabarit);
  for (const autre of circuits) if (autre !== k) circuitLointain(m, autre, gabarit);
  const decor = new Mesh(m.geometrie(), matieres.mat);
  decor.castShadow = true; decor.receiveShadow = true;
  groupe.add(decor);
  if (!eau.vide) { const lacs = new Mesh(eau.geometrie(), matieres.eau({ fond: '#2c7b86', vagues: 0.7 })); lacs.name = 'lac'; groupe.add(lacs); }

  // Arbres : détaillés près de la voie, simplifiés ailleurs.
  const listes = { feuillu: [[], []], conifere: [[], []] };
  const { P, trace: { N } } = reperes;
  const presVoie = (x, y) => { for (let i = 0; i < N; i += 24) if ((P[i * 3] - x) ** 2 + (P[i * 3 + 2] - y) ** 2 < 1700) return true; return false; };
  for (const { x, y, r, ton, quartier } of objets) {
    const espece = CONIFERES.has(quartier) ? (h() < 0.7 ? 'conifere' : 'feuillu') : h() < 0.12 ? 'conifere' : 'feuillu';
    const taille = r * (0.85 + h() * 0.4); const a = h();
    if (couvert?.(x, y) || gabarit.coupe([x, 0, y], [x, taille * 2.8, y], taille * 0.95, 0.4)) continue;
    listes[espece][proche(x, y) && presVoie(x, y) ? 0 : 1].push([x, y, taille, ton, a]);
  }
  for (const [espece, [pres, loin]] of Object.entries(listes)) groupe.add(foret(espece, true, pres, matieres), foret(espece, false, loin, matieres));
  for (const o of sousBois(k, reperes, matieres, gabarit, couvert)) groupe.add(o);
  const autos = voitures(k, z, matieres, gabarit);
  if (autos) groupe.add(autos);
  groupe.userData.zone = z;
  return groupe;
}

/** Ce bâtiment empiète-t-il sur le quai ou sur le chemin qui y mène ? */
/** Une maison mitoyenne ne doit pas dépasser à l'intérieur du bâtiment de l'attraction : on la recule. */
function degager(o, couvert) {
  const dedans = (p) => bordure(p, 1).some(([x, y]) => couvert(x, y));
  if (!dedans(o.p)) return o;
  const vers = (q, k) => [o.x + (q[0] - o.x) * k, o.y + (q[1] - o.y) * k];
  for (let k = 0.96; k > 0.4; k -= 0.04) {
    const p = o.t === 'pignon' ? o.p.map((q) => vers(q, k)) : o.p.map((q) => { let e = 1; while (e > k && (couvert(...vers(q, e)) || couvert(...vers(q, e - 0.03)))) e -= 0.02; return vers(q, e); });
    if (!dedans(p)) return { ...o, p };
  }
  return null;
}

function surQuai(k, o) {
  const q = k.quai;
  const dans = (x, y) => {
    const dx = x - q.centre[0]; const dy = y - q.centre[1];
    const u = Math.abs(dx * q.dir[0] + dy * q.dir[1]); const v = dx * q.vers[0] + dy * q.vers[1];
    return (u < q.longueur / 2 + 4 && v > -7 && v < 11) || (u < 6.5 && v > 0 && v < q.allee + 2);
  };
  return bordure(o.p, 1.5).some(([x, y]) => dans(x, y));
}

/** Points réguliers sur le pourtour d'un polygone. */
function bordure(p, pas) {
  return p.flatMap((a, i) => {
    const b = p[(i + 1) % p.length]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas));
    return Array.from({ length: n }, (_, j) => [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]);
  });
}

function traverse(gabarit, o) {
  const haut = o.h + (o.t === 'pignon' || o.t === 'rond' ? 3.5 : 0.6);
  return bordure(o.p, 1).some(([x, y]) => { for (let a = 0; a <= haut; a += 1) if (gabarit.touche(x, a, y, 0.5) >= 0) return true; return false; });
}

// --- Sol --------------------------------------------------------------------------------------------

/** Peint le sol en coordonnées du plan. « fin » : avec les détails visibles de près. */
function peindreSol(c, fin) {
  const tracer = (p, fermer = true) => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); if (fermer) c.closePath(); };
  const remplir = (p, couleur) => { tracer(p); c.fillStyle = couleur; c.fill(); };
  c.fillStyle = HERBE_2;
  c.fillRect(-3000, -3000, 6000, 6000);
  const h = alea(5);
  for (let i = 0; i < 320; i++) { // champs du bord du Rhin
    const x = -1300 + h() * 2600; const y = -1300 + h() * 2600;
    c.fillStyle = ['#93b266', '#c2b873', '#86a559', '#a9bd74', '#7c9c50'][Math.floor(h() * 5)];
    c.save(); c.translate(x, y); c.rotate(0.35); c.fillRect(0, 0, 60 + h() * 120, 40 + h() * 70); c.restore();
  }
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.save();
  tracer(contour); c.clip();
  c.fillStyle = HERBE;
  c.fillRect(MONDE.x0, MONDE.y0, MONDE.x1 - MONDE.x0, 1500);
  c.globalAlpha = 0.09;
  for (const q of cellules) remplir(q.poly, QUARTIERS[q.id].couleur);
  c.globalAlpha = 1;
  c.restore();
  for (const p of parkings) remplir(p, GOUDRON);
  for (const p of eaux) { tracer(p); c.strokeStyle = '#a89b7c'; c.lineWidth = 2.4; c.stroke(); c.fillStyle = '#4b5b48'; c.fill(); }
  for (const [route, bord, fond] of [[true, GOUDRON_BORD, GOUDRON], [false, PAVES_BORD, PAVES]]) {
    for (const passe of [0, 1]) {
      c.strokeStyle = passe ? fond : bord;
      for (const v of chemins) if (v.route === route) { c.lineWidth = v.large + (passe ? 0 : 1); tracer(v.p, false); c.stroke(); }
    }
    if (!route) for (const p of places) remplir(p, PAVES);
  }
  c.strokeStyle = '#e9e9e2'; c.lineWidth = 0.22;
  if (fin) { // marquage des places de parking
    c.beginPath();
    for (const { x, y, a } of stationnement()) for (const s of [-1.3, 1.3]) { const dx = -Math.sin(a) * s; const dy = Math.cos(a) * s; c.moveTo(x + dx - Math.cos(a) * 2.4, y + dy - Math.sin(a) * 2.4); c.lineTo(x + dx + Math.cos(a) * 2.4, y + dy + Math.sin(a) * 2.4); }
    c.stroke();
  } else {
    for (const { x, y, a, ton } of stationnement()) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = TEINTES_VOITURE[ton]; c.fillRect(-2.1, -0.9, 4.2, 1.8); c.restore(); }
  }
}

/** Le circuit marque aussi le sol : gravier sous les rails, place devant le quai. */
function peindreAbords(c, k) {
  const { trace, quai } = k;
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath();
  let leve = true;
  for (let i = 0; i <= trace.N; i += 4) { // pas de gravier sur l'eau, les chemins et les parkings
    const x = trace.X[i]; const y = trace.Y[i];
    if (ici(x, y) & (EAU | CHEMIN | PARKING)) { leve = true; continue; }
    if (leve) c.moveTo(x, y); else c.lineTo(x, y);
    leve = false;
  }
  c.strokeStyle = '#a7a58455'; c.lineWidth = 7; c.stroke();
  c.strokeStyle = '#a19c84aa'; c.lineWidth = 3.4; c.stroke();
  // Place d'entrée, puis chemin jusqu'à l'allée la plus proche.
  const e = [quai.centre[0] + quai.vers[0] * (quai.allee - 4), quai.centre[1] + quai.vers[1] * (quai.allee - 4)];
  let mieux = null;
  for (let a = 0; a < 6.28; a += 0.13) {
    for (let r = 2; r < 60 && (!mieux || r < mieux[2]); r += 2) {
      const x = e[0] + Math.cos(a) * r; const y = e[1] + Math.sin(a) * r;
      const q = ici(x, y);
      if (q & (EAU | BATI)) break;
      if (q & CHEMIN && !(q & QUAI)) { mieux = [x, y, r]; break; }
    }
  }
  const bord = [quai.centre[0] + quai.vers[0] * 7, quai.centre[1] + quai.vers[1] * 7];
  for (const [style, plus] of [[PAVES_BORD, 1], [PAVES, 0]]) {
    c.strokeStyle = style; c.lineWidth = 8 + plus;
    c.beginPath(); c.moveTo(...bord); c.lineTo(...e); if (mieux) c.lineTo(mieux[0], mieux[1]); c.stroke();
    c.fillStyle = style; c.beginPath(); c.arc(e[0], e[1], 6.5 + plus / 2, 0, 7); c.fill();
  }
}

function sols(k, z, matieres) {
  const g = new Group();
  // Texture proche : la plus fine possible.
  const l = z.x1 - z.x0; const p = z.y1 - z.y0;
  const parMetre = Math.min(8, 2048 / Math.max(l, p));
  const proche = texturePeinte(Math.round(l * parMetre), Math.round(p * parMetre), (c, w, h) => {
    c.setTransform(w / l, 0, 0, h / p, (-z.x0 * w) / l, (-z.y0 * h) / p);
    peindreSol(c, true);
    peindreAbords(c, k);
    c.strokeStyle = '#5c4d3a14'; c.lineWidth = 0.07; // joints des pavés
    c.beginPath();
    for (let x = Math.ceil(z.x0); x < z.x1; x += 1) { c.moveTo(x, z.y0); c.lineTo(x, z.y1); }
    for (let y = Math.ceil(z.y0); y < z.y1; y += 1) { c.moveTo(z.x0, y); c.lineTo(z.x1, y); }
    c.stroke();
  });
  const sp = new Mesh(plaque([[z.x0, z.y0, z.x1, z.y1]], Math.max(l, p), (x, y) => [(x - z.x0) / l, 1 - (y - z.y0) / p]), matiereSol(proche, matieres.bruit));
  sp.receiveShadow = true;
  g.add(sp);

  const lointaine = texturePeinte(2048, 2048, (c, w) => {
    const e = w / (2 * LOIN);
    c.setTransform(e, 0, 0, e, w / 2, w / 2);
    peindreSol(c, false);
  });
  const L = LOIN;
  const cadres = [[-L, -L, L, z.y0], [-L, z.y1, L, L], [-L, z.y0, z.x0, z.y1], [z.x1, z.y0, L, z.y1]];
  g.add(new Mesh(plaque(cadres, 1e9, (x, y) => [(x + L) / (2 * L), 1 - (y + L) / (2 * L)]), matiereSol(lointaine, matieres.bruit)));
  const plaine = new Modele().couleur(HERBE_2, 0.95); // au-delà, une plaine unie qui se perd dans la brume
  for (const [x0, y0, x1, y1] of [[-3000, -3000, 3000, -L], [-3000, L, 3000, 3000], [-3000, -L, -L, L], [L, -L, 3000, L]]) {
    plaine.quad([x0, -0.05, y1], [x1, -0.05, y1], [x1, -0.05, y0], [x0, -0.05, y0]);
  }
  g.add(new Mesh(plaine.geometrie(), matieres.mat));
  return g;
}

function plaque(rects, pas, uv) {
  const pos = []; const nor = []; const tuv = []; const ind = [];
  for (const [x0, y0, x1, y1] of rects) {
    if (x1 <= x0 || y1 <= y0) continue;
    const nx = Math.max(1, Math.round((x1 - x0) / pas)); const ny = Math.max(1, Math.round((y1 - y0) / pas));
    const base = pos.length / 3;
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx; const y = y0 + ((y1 - y0) * j) / ny;
        pos.push(x, 0, y); nor.push(0, 1, 0); tuv.push(...uv(x, y));
      }
    }
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i;
        ind.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(tuv, 2));
  g.setIndex(ind);
  return g;
}

// --- Ciel et horizon ----------------------------------------------------------------------------------

function ciel() {
  const t = texturePeinte(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3f83c4'); g.addColorStop(0.45, '#7fb4dc'); g.addColorStop(0.8, '#bcd9e8'); g.addColorStop(0.92, HORIZON); g.addColorStop(1, HORIZON);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const a = alea(23);
    for (let n = 0; n < 26; n++) {
      const x = a() * w; const y = h * (0.42 + a() * 0.42); const taille = (h * 0.95 - y) * (0.12 + a() * 0.2);
      for (let i = 0; i < 26; i++) {
        const u = (a() - 0.5) * 2;
        const px = x + u * taille * 1.9; const py = y - Math.abs(a() * (1 - u * u)) * taille * 0.62;
        const r = taille * (0.2 + a() * 0.32) * (1 - Math.abs(u) * 0.5);
        for (const d of [-w, 0, w]) {
          const f = c.createRadialGradient(px + d, py, 0, px + d, py, r);
          const clair = py < y - taille * 0.16;
          f.addColorStop(0, clair ? '#ffffff48' : '#dfe9f040'); f.addColorStop(1, '#ffffff00');
          c.fillStyle = f; c.fillRect(px + d - r, py - r, 2 * r, 2 * r);
        }
      }
    }
  });
  const s = new Mesh(new SphereGeometry(2900, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.53), new MeshBasicMaterial({ map: t, side: BackSide, fog: false, depthWrite: false, toneMapped: false }));
  s.renderOrder = -10;
  s.name = 'ciel';
  return s;
}

/** À l'est la Forêt-Noire, à l'ouest les Vosges : deux lignes de crêtes bleutées. */
function collines() {
  const m = new Modele();
  const crete = (rayon, haut, couleur, graine) => {
    const c = rgb(couleur); const bas = melanger(couleur, HORIZON, 0.75);
    const h = alea(graine); const ph = [h() * 6, h() * 6, h() * 6, h() * 6];
    const n = 120;
    const pt = (i) => {
      const a = (i / n) * Math.PI * 2;
      const relief = 0.25 + 0.75 * Math.abs(Math.cos(a)); // hautes à l'est et à l'ouest, basses au nord et au sud
      const y = haut * relief * (0.62 + 0.2 * Math.sin(a * 7 + ph[0]) + 0.12 * Math.sin(a * 13 + ph[1]) + 0.07 * Math.sin(a * 29 + ph[2]));
      return [Math.cos(a) * rayon, Math.max(4, y), Math.sin(a) * rayon];
    };
    for (let i = 0; i < n; i++) {
      const p = pt(i); const q = pt((i + 1) % n);
      m.quad([q[0], -2, q[2]], [p[0], -2, p[2]], p, q, [bas, bas, c, c]);
      m.quad([p[0], -2, p[2]], [q[0], -2, q[2]], q, p, [bas, bas, c, c]);
    }
  };
  crete(2700, 175, '#94b3c6', 3);
  crete(2300, 105, '#7fa0a6', 9);
  crete(1900, 26, '#7d9b7c', 14);
  const mat = new MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false });
  return new Mesh(m.geometrie(), mat);
}

// --- Végétation -----------------------------------------------------------------------------------------

function geometrieArbre(espece, detail) {
  const m = new Modele();
  const h = alea(espece === 'conifere' ? 4 : 8);
  if (espece === 'conifere') {
    m.couleur('#5b4632').cylindre(0, 0, 0, 0.09, 0.05, 0.6, 5, { dessus: false });
    // Étages de branches irréguliers : un bord dentelé, qui retombe.
    const n = detail ? 6 : 3; const cotes = detail ? 14 : 7;
    for (let i = 0; i < n; i++) {
      const y = 0.32 + (i * 2.2) / n; const r = 0.8 * (1 - i / (n + 0.4)) ** 0.85; const haut = 1.5 / n + 0.42;
      const clair = 0.6 + (0.4 * (i + 1)) / n;
      const bord = Array.from({ length: cotes }, (_, j) => { const a = (j / cotes) * Math.PI * 2 + i; const k = r * (j % 2 ? 0.66 : 1) * (0.88 + h() * 0.24); return [Math.cos(a) * k, y - (j % 2 ? 0 : 0.1) + h() * 0.05, Math.sin(a) * k]; });
      const sommet = [0, y + haut, 0];
      bord.forEach((q, j) => {
        const e = bord[(j + 1) % cotes];
        const nx = (q[0] + e[0]) / 2; const nz = (q[2] + e[2]) / 2; const l = Math.hypot(nx, nz, r * 0.8);
        const c = [clair, clair, clair]; const o = [clair * 0.72, clair * 0.72, clair * 0.72];
        const k = m.sommet(...q, q[0] / l, 0.55, q[2] / l, c); m.sommet(...e, e[0] / l, 0.55, e[2] / l, c); m.sommet(...sommet, nx / l, 0.7, nz / l, o);
        m.ind.push(k, k + 2, k + 1);
      });
    }
    return m.geometrie();
  }
  m.couleur('#6a5038').cylindre(0, 0, 0, 0.13, 0.08, 1.1, detail ? 6 : 4, { dessus: false });
  const bosse = (nx, ny, nz) => 0.9 + 0.16 * Math.sin(nx * 6 + nz * 4) * Math.cos(ny * 5 + nx * 3);
  const teinte = (ny) => 0.62 + 0.38 * Math.max(0, ny * 0.5 + 0.5);
  if (!detail) return m.couleur([1, 1, 1]).boule(0, 1.65, 0, 0.98, 0.95, 0.98, { seg: 6, teinte }).geometrie();
  for (const [x, y, z, r] of [[0, 1.9, 0, 0.78], [0.48, 1.5, 0.2, 0.55], [-0.42, 1.55, 0.3, 0.55], [0.05, 1.45, -0.5, 0.56], [-0.2, 1.25, 0.05, 0.6]]) {
    m.couleur([1, 1, 1], 0.92 + h() * 0.12).boule(x, y, z, r, r * 0.88, r, { seg: 9, forme: bosse, teinte });
  }
  return m.geometrie();
}

function foret(espece, detail, liste, matieres) {
  const im = new InstancedMesh(geometrieArbre(espece, detail), matieres.mat, Math.max(1, liste.length));
  im.count = liste.length;
  const m = new Matrix4(); const q = new Quaternion(); const p = new Vector3(); const e = new Vector3(); const c = new Color();
  const haut = new Vector3(0, 1, 0);
  liste.forEach(([x, z, r, ton, a], i) => {
    q.setFromAxisAngle(haut, a * 6.28);
    const y = espece === 'conifere' ? r * (1.5 + a * 0.7) : r * (0.95 + a * 0.4);
    m.compose(p.set(x, 0, z), q, e.set(r, y, r));
    im.setMatrixAt(i, m);
    c.set(espece === 'conifere' ? ['#4f7f52', '#5d8c58', '#47744c', '#6b9560'][ton] : TEINTES_ARBRE[ton]);
    c.offsetHSL((a - 0.5) * 0.03, 0, (a - 0.5) * 0.05);
    im.setColorAt(i, c);
  });
  im.castShadow = detail; im.receiveShadow = detail;
  im.frustumCulled = false;
  return im;
}

/** Buissons, fleurs et rochers semés tout près de la voie : c'est ce qui défile au ras du train. */
function sousBois(k, reperes, matieres, gabarit, couvert) {
  const { P, trace: { N } } = reperes;
  const h = alea(63);
  const listes = { buisson: [], rocher: [], fleurs: [] };
  const nordique = ['islande', 'russie'].includes(k.att.quartier);
  const n = Math.min(620, Math.round(k.trace.L / 2));
  for (let i = 0; i < n; i++) {
    const j = Math.floor(h() * N) * 3;
    const a = h() * 6.28; const d = 3 + h() * h() * 15;
    const x = P[j] + Math.cos(a) * d; const z = P[j + 2] + Math.sin(a) * d;
    if (couvert?.(x, z) || autour(x, z, 1.6, EAU | BATI | CHEMIN | PARKING | QUAI) || gabarit.touche(x, 0.8, z, 1.4) >= 0) continue;
    const t = h();
    listes[t < (nordique ? 0.4 : 0.12) ? 'rocher' : t < 0.8 ? 'buisson' : 'fleurs'].push([x, z, h()]);
  }
  const modeles = {
    buisson: () => { const m = new Modele(); for (const [x, z, r] of [[0, 0, 0.7], [0.55, 0.2, 0.5], [-0.45, 0.35, 0.52], [0.1, -0.5, 0.5]]) m.couleur([1, 1, 1], 0.86 + h() * 0.2).boule(x, r * 0.62, z, r, r * 0.8, r, { seg: 7, teinte: (y) => 0.55 + 0.45 * Math.max(0, y) }); return m; },
    rocher: () => new Modele().couleur([1, 1, 1]).boule(0, 0.25, 0, 0.9, 0.62, 0.7, { seg: 7, forme: (x, y, z) => 0.85 + 0.25 * Math.sin(x * 9 + y * 4) * Math.cos(z * 7) }),
    fleurs: () => { const m = new Modele(); for (let i = 0; i < 16; i++) { const x = (h() - 0.5) * 1.8; const z = (h() - 0.5) * 1.8; const y = 0.2 + h() * 0.25; m.couleur('#5d8a3f').poutre([x, 0, z], [x, y, z], 0.03, 3); m.couleur([1, 1, 1]).boule(x, y, z, 0.1, 0.07, 0.1, { seg: 5 }); } return m; },
  };
  const teintes = { buisson: ['#5f8f3a', '#74a044', '#4f7f3a', '#8fa348'], rocher: ['#8d8a84', '#77756f', '#a19c90'], fleurs: ['#e8d24a', '#f3efe6', '#d2567c', '#e07b3a', '#8f6fc0'] };
  return Object.entries(listes).filter(([, l]) => l.length).map(([nom, liste]) => {
    const im = new InstancedMesh(modeles[nom]().geometrie(), matieres.mat, liste.length);
    const m = new Matrix4(); const q = new Quaternion(); const c = new Color();
    liste.forEach(([x, z, a], i) => {
      const e = nom === 'rocher' ? 0.5 + a * 1.5 : 0.7 + a * 0.8;
      im.setMatrixAt(i, m.compose(new Vector3(x, -0.04, z), q.setFromAxisAngle(new Vector3(0, 1, 0), a * 40), new Vector3(e, e * (0.8 + ((a * 7) % 1) * 0.5), e)));
      im.setColorAt(i, c.set(teintes[nom][Math.floor(((a * 13) % 1) * teintes[nom].length)]));
    });
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    return im;
  });
}

// --- Voitures -----------------------------------------------------------------------------------------------

/** Les voitures garées près de la voie, en volume ; les autres sont peintes au sol. */
function voitures(k, z, matieres, gabarit) {
  const { X, Y, N } = k.trace;
  const pres = []; const loin = []; // détaillées à moins de 26 mètres de la voie, simplifiées au-delà
  for (const v of stationnement()) {
    if (v.x < z.x0 || v.x > z.x1 || v.y < z.y0 || v.y > z.y1) continue;
    let d = 1e9; for (let i = 0; i < N; i += 24) d = Math.min(d, (X[i] - v.x) ** 2 + (Y[i] - v.y) ** 2);
    if (d < 6400 && gabarit.touche(v.x, 1, v.y, 2.6) < 0 && !(ici(v.x, v.y) & QUAI)) (d < 676 ? pres : loin).push(v);
  }
  const groupe = new Group();
  for (const [liste, fine] of [[pres, true], [loin, false]]) if (liste.length) groupe.add(garer(liste, fine, matieres));
  return groupe;
}

function garer(pres, fine, matieres) {
  const v = new Modele().couleur([1, 1, 1]).boite(0, 0.62, 0, 4.2, 0.55, 1.75, 0.97, 0.96);
  v.boite(-0.25, 1.12, 0, 2.3, 0.5, 1.6, 0.68, 0.86);
  if (fine) v.couleur([0.05, 0.06, 0.07]).boite(-0.25, 1.13, 0, 2.05, 0.34, 1.63, 0.74, 0.9);
  if (fine) for (const a of [-0.8, 0.8]) for (const b of [-1.3, 1.35]) v.poutre([b, 0.33, a - 0.1], [b, 0.33, a + 0.1], 0.33, 6);
  const im = new InstancedMesh(v.geometrie(), matieres.brillant, pres.length);
  const q = new Quaternion(); const t = new Matrix4(); const c = new Color(); const un = new Vector3(1, 1, 1);
  pres.forEach(({ x, y, a, ton }, i) => {
    im.setMatrixAt(i, t.compose(new Vector3(x, 0, y), q.setFromAxisAngle(new Vector3(0, 1, 0), -a), un));
    im.setColorAt(i, c.set(TEINTES_VOITURE[ton]));
  });
  im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
  return im;
}

// --- Bâtiments, lacs, circuits voisins ----------------------------------------------------------------------

/** Un bâtiment du plan : maison à pignon, halle à toit plat, rotonde ou auvent. */
export function batiment(m, o, h, fin = true) {
  const { p } = o;
  if (o.t === 'pignon') {
    const l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]); const pr = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]);
    maison(m, { x: (p[0][0] + p[2][0]) / 2, z: (p[0][1] + p[2][1]) / 2, lacet: -Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), l, p: pr, h: o.h, quartier: o.q, fin }, h);
    return;
  }
  const st = HALLES[o.nom] ?? {};
  const maisonnette = o.h < 9.6 && o.q;
  const style = MAISONS[o.q] ?? MAISONS.defaut;
  if (o.t === 'auvent') {
    const long = Math.hypot(...[0, 1].map((c) => Math.max(...p.map((q) => q[c])) - Math.min(...p.map((q) => q[c])))) > 200; // le passage du parking : parois jaunes, toit bleu
    m.couleur(long ? '#6f9fcb' : '#dfe8ec').dalle(p, o.h).couleur('#b9c6cc').dalle(p, o.h - 0.25, true);
    murs(m, p, o.h - 0.25, o.h, '#e8eef0');
    m.couleur('#c9b23a');
    for (const [x, y] of bordure(p, 6)) m.poutre([x, 0, y], [x, o.h - 0.2, y], 0.1, 4);
    if (long) { const b = bordure(p, 6); b.forEach(([x, y], i) => { const [x2, y2] = b[(i + 1) % b.length]; if (i % 9 && Math.hypot(x2 - x, y2 - y) < 9) { const q = [[x, 0.5, y], [x2, 0.5, y2], [x2, 2.5, y2], [x, 2.5, y]]; m.couleur('#e9b21c').quad(...q).quad(...q.reverse()); } }); }
    return;
  }
  const mur = st.mur ?? (maisonnette ? style.murs[Math.floor(h() * style.murs.length)] : ['#cfd2cf', '#c2c6c4', '#d8d5cb'][Math.floor(h() * 3)]);
  murs(m, p, 0, o.h, mur);
  murs(m, p, 0, 0.6, '#8b8175', 0.06);
  if (fin) fenetres(m, p, o, st, maisonnette ? style.volets : null);
  if (o.t === 'rond') { // toit conique
    const c = [o.x, o.h + Math.min(6, o.h * 0.45), o.y]; const debord = p.map(([x, y]) => [o.x + (x - o.x) * 1.05, o.h, o.y + (y - o.y) * 1.05]);
    m.couleur(st.toit ?? QUARTIERS[o.q]?.toit ?? '#8d9497');
    debord.forEach((a, i) => { const b = debord[(i + 1) % p.length]; m.tri(a, b, c).tri(a, c, b); });
    return;
  }
  m.couleur(st.toit ?? ['#a9adab', '#9ca1a0', '#b4b2a8'][Math.floor(h() * 3)]).dalle(p, o.h - 0.05);
  murs(m, p, o.h - 0.4, o.h + 0.35, '#e3e4e0', 0.12); // acrotère
}

/** Murs verticaux d'un polygone, vus du dehors ; « ecart » : de combien les pousser vers l'extérieur. */
function murs(m, p, y0, y1, couleur, ecart = 0) {
  m.couleur(couleur);
  const aire = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
  p.forEach((a, i) => {
    let b = p[(i + 1) % p.length];
    if (aire > 0) [a, b] = [b, a];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n = [(-(b[1] - a[1]) / l) * ecart, ((b[0] - a[0]) / l) * ecart];
    m.quad([a[0] + n[0], y0, a[1] + n[1]], [b[0] + n[0], y0, b[1] + n[1]], [b[0] + n[0], y1, b[1] + n[1]], [a[0] + n[0], y1, a[1] + n[1]]);
  });
}

/** Rangées de fenêtres, ou bandeaux vitrés, posés à deux centimètres du mur. */
function fenetres(m, p, o, st, volets) {
  const aire = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
  p.forEach((a, i) => {
    let b = p[(i + 1) % p.length];
    if (aire > 0) [a, b] = [b, a];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 3) return;
    m.dans((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), () => {
      if (st.bandes) { // façade de verre quadrillée
        for (let y = 0.6; y < o.h; y += 1.8) panneau(m, 0, y, 0.03, l, 0.1, 1, st.bandes);
        for (let x = -l / 2; x <= l / 2; x += 2.2) panneau(m, x, 0.6, 0.04, 0.1, o.h - 0.6, 1, st.bandes);
        return;
      }
      if (!volets) { for (let x = -l / 2 + 3; x < l / 2; x += 6) panneau(m, x, 0.6, 0.03, 0.25, o.h - 1, 1, '#aeb3b2'); return; }
      const n = Math.max(1, Math.round(l / 3.4)); const etages = Math.max(1, Math.floor((o.h - 0.6) / 3.1));
      for (let e = 0; e < etages; e++) for (let j = 0; j < n; j++) {
        const x = ((j + 0.5) / n - 0.5) * l; const y = 1.4 + e * 3.1;
        if (e === 0 && j === (n >> 1) && l > 6) { panneau(m, x, 0.6, 0.03, 1.4, 2.2, 1, '#4a3527'); continue; }
        panneau(m, x, y - 0.1, 0.03, 1.9, 1.5, 1, volets);
        panneau(m, x, y, 0.05, 1, 1.3, 1, '#33464f');
      }
    });
  });
}

/** Maison à deux pans ; faîte le long du grand côté l. */
export function maison(m, { x, z, lacet, l, p, h: haut0, quartier, fin }, h) {
  const st = MAISONS[quartier] ?? MAISONS.defaut;
  const toit = QUARTIERS[quartier]?.toit ?? '#a5653f';
  const mur = st.murs[Math.floor(h() * st.murs.length)];
  const haut = haut0 - 0.5; const etage = Math.max(1, Math.floor(haut / 3));
  m.dans(x, 0, z, lacet, () => {
    m.couleur('#8b8175').pose(0, 0, 0, l + 0.2, 0.5, p + 0.2);
    m.couleur(mur).pose(0, 0.5, 0, l, haut, p);
    if (fin) {
      const n = Math.max(1, Math.round(l / 3.2));
      for (const cote of [1, -1]) {
        const zf = (p / 2 + 0.03) * cote;
        for (let e = 0; e < etage; e++) {
          for (let i = 0; i < n; i++) {
            const fx = ((i + 0.5) / n - 0.5) * l; const y = 1.4 + e * 3;
            if (e === 0 && i === (n >> 1)) { panneau(m, fx, 0.5, zf, 1.2, 2.2, cote, '#4a3527'); continue; }
            panneau(m, fx, y - 0.1, zf, 1.9, 1.5, cote, st.volets);
            panneau(m, fx, y, zf + 0.02 * cote, 1, 1.3, cote, '#33464f');
          }
        }
      }
    }
    const y = haut + 0.5;
    if (st.forme === 'plat') {
      m.couleur('#e6eaea').pose(0, y, 0, l + 0.4, 0.35, p + 0.4);
      if (h() < 0.45) m.couleur('#2f6fae').boule(0, y + 0.3, 0, Math.min(l, p) * 0.32, p * 0.34, Math.min(l, p) * 0.32, { seg: 12, bas: Math.PI / 2 });
    } else if (st.forme === 'gradins') {
      m.couleur(toit).pignon(0, y, 0, l, p * 0.5, p);
      for (const cote of [1, -1]) { // pignons à redents, à la hollandaise
        m.couleur(mur);
        for (let i = 0; i < 4; i++) m.pose((l / 2) * cote, y + i * p * 0.135, 0, 0.5, p * 0.16, p * (1 - i * 0.24));
      }
    } else {
      const pente = Math.min(5, p * (st.forme === 'raide' ? 0.62 : 0.4));
      m.couleur(toit, 0.85 + h() * 0.3).pignon(0, y - 0.05, 0, l + 1, pente, p + 1.1);
      if (h() < 0.6 && l > 6) m.couleur('#8a6a58').pose(l * 0.28, y + pente * 0.35, p * 0.12, 0.8, pente * 0.85, 0.8);
    }
  });
}

export function panneau(m, x, y, z, l, h, sens, couleur) {
  m.couleur(couleur);
  if (sens > 0) m.quad([x - l / 2, y, z], [x + l / 2, y, z], [x + l / 2, y + h, z], [x - l / 2, y + h, z]);
  else m.quad([x + l / 2, y, z], [x - l / 2, y, z], [x - l / 2, y + h, z], [x + l / 2, y + h, z]);
}

/** Un lac : la surface, et une berge de pierres là où aucun train ne passe. */
function lac(m, eau, p, h, gabarit) {
  eau.dalle(p, NIVEAU_EAU);
  const n = p.length;
  const cx = p.reduce((s, q) => s + q[0], 0) / n; const cy = p.reduce((s, q) => s + q[1], 0) / n;
  p.forEach((a, i) => {
    const b = p[(i + 1) % n]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let d = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    if (d[0] * ((a[0] + b[0]) / 2 - cx) + d[1] * ((a[1] + b[1]) / 2 - cy) < 0) d = [-d[0], -d[1]];
    m.couleur('#b7ab8d');
    const o = 0.9; const q = [[a[0] + d[0] * o, 0.02, a[1] + d[1] * o], [a[0], NIVEAU_EAU + 0.1, a[1]], [b[0], NIVEAU_EAU + 0.1, b[1]], [b[0] + d[0] * o, 0.02, b[1] + d[1] * o]];
    m.quad(...q).quad(q[3], q[2], q[1], q[0]);
    for (let u = 0; u < l; u += 2.4) {
      const x = a[0] + ((b[0] - a[0]) * u) / l; const y = a[1] + ((b[1] - a[1]) * u) / l; const r = 0.5 + h() * 0.6;
      if (h() < 0.45 && gabarit.touche(x, 0.4, y, r + 0.3) < 0) m.couleur('#9a9282', 0.7 + h() * 0.4).boule(x, 0.3, y, r, 0.42, r, { seg: 5 });
    }
  });
}

/** Un circuit voisin, simplifié : la voie, quelques poteaux, et sa silhouette connue. */
function circuitLointain(m, a, gabarit) {
  const { trace, att } = a;
  if (att.id === 'batavia') return; // entièrement dans son bâtiment
  const { X, Y, Z, N, pas } = trace;
  const pts = [];
  for (let i = 0; i <= N; i += 5) pts.push([X[i], Math.max(0.5, Z[i]), Y[i]]);
  const r = 0.55;
  const anneaux = pts.map((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)]; const o = pts[Math.max(0, i - 1)];
    const dx = q[0] - o[0]; const dz = q[2] - o[2]; const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l; const nz = dx / l;
    return [[p[0] + nx * r, p[1] + 0.05, p[2] + nz * r], [p[0] - nx * r, p[1] + 0.05, p[2] - nz * r], [p[0], p[1] - 0.6, p[2]]];
  });
  m.couleur(att.rail).nappe(anneaux, { ferme: true });
  const bois = att.id === 'wodan'; const suspendu = att.id === 'arthur';
  const sousVoie = (i) => { // une autre partie de ce circuit passe-t-elle juste en dessous ?
    for (let j = 0; j < N; j += 3) if (Math.abs(j - i) * pas > 8 && Z[j] < Z[i] - 2 && (X[j] - X[i]) ** 2 + (Y[j] - Y[i]) ** 2 < 4.5) return true;
    return false;
  };
  m.couleur(bois ? '#9c9282' : suspendu ? '#2f5236' : '#c4ccce');
  for (let i = 0; i < pts.length; i += bois ? 2 : 6) {
    const p = pts[i];
    if (p[1] < 2 || att.tours?.some(([x, y, r, h]) => p[1] < h && Math.hypot(p[0] - x, p[2] - y) < r + 0.5) || sousVoie(i * 5)) continue;
    const [x, z] = suspendu ? [p[0] + 2.2, p[2]] : [p[0], p[2]];
    if (gabarit.coupe([x, 0, z], [x, p[1] - 0.3, z], 0.35, 0.2)) continue;
    m.poutre([x, 0, z], [x, p[1] - 0.3, z], bois ? 0.2 : 0.32, 4);
    if (suspendu) m.poutre([x, p[1] - 0.3, z], p, 0.25, 4);
    if (bois && i + 2 < pts.length) {
      const q = pts[i + 2];
      for (let y = 3; y < p[1] - 1; y += 4) if (!gabarit.coupe([p[0], y, p[2]], [q[0], Math.min(y + 3, q[1] - 0.6), q[2]], 0.2, 0.2)) m.poutre([p[0], y, p[2]], [q[0], Math.max(0, Math.min(y + 3, q[1] - 0.6)), q[2]], 0.12, 3);
    }
  }
  if (att.sphere) m.couleur('#dfe5e8').boule(att.sphere.x, att.sphere.z, att.sphere.y, att.sphere.r, att.sphere.r, att.sphere.r, { seg: 28 });
  for (const [x, y, rayon, haut] of att.tours ?? []) m.couleur('#9fbcd2').cylindre(x, 0, y, rayon, rayon, haut, 18);
}
