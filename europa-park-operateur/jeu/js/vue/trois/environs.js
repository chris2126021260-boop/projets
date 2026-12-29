// Autour de l'attraction : le sol, le ciel, les collines, les maisons, les arbres et les autres circuits.
// Tout vient du même terrain que le plan du parc : ce qu'on voit au loin est bien ce qu'il y a sur la carte.
import {
  Group, Mesh, InstancedMesh, SphereGeometry, BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, Matrix4,
  Quaternion, Vector3, Color, BackSide,
} from '../../../lib/three.js';
import { QUARTIERS, LACS } from '../../donnees/parc.js';
import { cellules, contour, dansParc, dansLac, quartierEn, PARKINGS } from '../terrain.js';
import { Modele, alea, rgb, melanger } from './geo.js';
import { matiereSol, texturePeinte } from './matieres.js';

export const HORIZON = '#cfe1ea';
const LOIN = 1150; // demi-côté du sol lointain, en mètres

const HERBE = '#739a48'; const HERBE_2 = '#6a8f42'; const PAVES = '#d8c6a6'; const PAVES_BORD = '#b9a684';
const TEINTES_ARBRE = ['#6b9a3f', '#7fab48', '#5a8b3e', '#94b04c'];

/** Style des maisons par quartier : murs, toit, forme. */
const MAISONS = {
  grece: { murs: ['#f7f7f2', '#eef2f4'], forme: 'plat', volets: '#2f6fae' },
  scandinavie: { murs: ['#a63a30', '#d9b13f', '#3f6d8c'], forme: 'raide', volets: '#f4f1e8' },
  islande: { murs: ['#e9ecec', '#b84b3f', '#4f7a93'], forme: 'raide', volets: '#f4f4f0' },
  hollande: { murs: ['#a4553d', '#8d4433', '#c27a52'], forme: 'gradins', volets: '#f1e9da' },
  espagne: { murs: ['#f3e6cf', '#eac99a'], forme: 'pignon', volets: '#8a4f2c' },
  portugal: { murs: ['#f6f2e6', '#f0d9a4', '#9cc3d6'], forme: 'pignon', volets: '#2f7f9c' },
  italie: { murs: ['#e8b67c', '#d9925c', '#f0d2a0'], forme: 'pignon', volets: '#4f6f4a' },
  croatie: { murs: ['#e6dbc6', '#d6c8ae', '#efe6d4'], forme: 'pignon', volets: '#4f7a5a' },
  russie: { murs: ['#d9c9a4', '#8f6a48', '#e9e3d2'], forme: 'raide', volets: '#3f7fa0' },
  france: { murs: ['#f0ead9', '#e2d7c0', '#d9dfe2'], forme: 'raide', volets: '#6a86a6' },
  defaut: { murs: ['#f3ead6', '#e9d8b8', '#f6f1e6'], forme: 'pignon', volets: '#6f4a34' },
};
const CONIFERES = new Set(['islande', 'scandinavie', 'russie', 'foret', 'autriche']);

export function construireEnvirons({ k, circuits, objets, matieres, reperes, sol, tranchee, couvert }) {
  const groupe = new Group();
  const local = (px, py) => k.versCircuit(px, py);

  // Zone proche : le rectangle du circuit, avec une marge.
  const b = k.trace.boite;
  const q = k.quai;
  const marge = 48;
  const z = {
    x0: Math.min(b.x0, q.entree[0]) - marge, x1: Math.max(b.x1, q.entree[0]) + marge,
    y0: Math.min(b.y0, q.entree[1]) - marge, y1: Math.max(b.y1, q.entree[1]) + marge,
  };

  groupe.add(sols(k, z, matieres, reperes, tranchee));
  groupe.add(ciel(), collines(k));

  const m = new Modele();
  const pres = { feuillu: [], conifere: [] }; const loin = { feuillu: [], conifere: [] };
  const h = alea(11);
  const eauLacs = new Modele();
  for (const o of objets) {
    const [x, y] = local(o.x, o.y);
    if (Math.abs(x) > LOIN || Math.abs(y) > LOIN) continue;
    if (o.t === 'maison') { maison(m, o, x, y, -k.rotation, h); continue; }
    const proche = x > z.x0 - 25 && x < z.x1 + 25 && y > z.y0 - 25 && y < z.y1 + 25;
    const espece = CONIFERES.has(o.quartier) ? (h() < 0.75 ? 'conifere' : 'feuillu') : h() < 0.12 ? 'conifere' : 'feuillu';
    (proche ? pres : loin)[espece].push([x, y, o.r * (0.85 + h() * 0.4), o.ton, h()]);
  }
  for (const [lx, ly, rx, ry] of LACS) lac(m, eauLacs, local, lx, ly, rx, ry, 1 / k.ech, k.rotation);
  for (const autre of circuits) if (autre !== k) circuitLointain(m, autre, local, k);
  const decor = new Mesh(m.geometrie(), matieres.mat);
  decor.castShadow = true; decor.receiveShadow = true;
  groupe.add(decor);
  if (!eauLacs.vide) groupe.add(new Mesh(eauLacs.geometrie(), matieres.eau({ fond: '#2c6b78', vagues: 0.7 })));

  for (const [espece, liste] of Object.entries(pres)) groupe.add(foret(espece, true, liste, matieres));
  groupe.add(...sousBois(k, reperes, matieres, couvert));
  for (const [espece, liste] of Object.entries(loin)) groupe.add(foret(espece, false, liste, matieres));
  groupe.userData.zone = z;
  groupe.userData.sol = sol;
  return groupe;
}

// --- Sol --------------------------------------------------------------------------------------------

/** Peint le sol en coordonnées du plan ; le contexte est déjà orienté. */
function peindreSol(c, proche) {
  c.fillStyle = HERBE_2;
  c.fillRect(-2000, -2000, 5000, 5000);
  const h = alea(5);
  for (let i = 0; i < 260; i++) { // champs du bord du Rhin
    const x = -900 + h() * 3000; const y = -900 + h() * 2700;
    if (dansParc(x, y)) continue;
    c.fillStyle = ['#93b266', '#c2b873', '#86a559', '#a9bd74', '#7c9c50'][Math.floor(h() * 5)];
    c.save(); c.translate(x, y); c.rotate(0.35); c.fillRect(0, 0, 60 + h() * 120, 40 + h() * 70); c.restore();
  }
  c.beginPath(); contour.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = PAVES_BORD; c.lineWidth = 7; c.stroke();
  c.save();
  c.clip();
  c.fillStyle = HERBE;
  c.fillRect(-100, -100, 1500, 1200);
  for (const q of cellules) {
    c.beginPath();
    q.poly.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.globalAlpha = 0.1; c.fillStyle = QUARTIERS[q.id].couleur; c.fill(); c.globalAlpha = 1;
  }
  for (const [style, large] of [[PAVES_BORD, 15.5], [PAVES, 13]]) {
    c.strokeStyle = style; c.lineWidth = large;
    c.beginPath();
    for (const q of cellules) {
      q.poly.forEach((p, i) => {
        if (!p[2] || p[2] === q.id) return;
        const s = q.poly[(i + 1) % q.poly.length];
        c.moveTo(p[0], p[1]); c.lineTo(s[0], s[1]);
      });
    }
    c.stroke();
  }
  c.restore();
  for (const [x, y, w, hh] of PARKINGS) {
    c.fillStyle = '#8d8f8c'; c.fillRect(x, y, w, hh);
    c.strokeStyle = '#e9e9e2'; c.lineWidth = 0.25;
    if (!proche) continue;
    c.beginPath();
    for (let i = 4; i < w - 4; i += 3) for (const j of [3, 17, 27]) { c.moveTo(x + i, y + j); c.lineTo(x + i, y + j + 5.5); }
    c.stroke();
  }
}

/** Le circuit marque aussi le sol : gravier sous les rails, place devant le quai. */
function peindreAbords(c, k) {
  const { trace, quai } = k;
  const p = (x, y) => k.versPlan(x, y);
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i <= trace.N; i += 4) { const [x, y] = p(trace.X[i], trace.Y[i]); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
  c.strokeStyle = '#a7a58455'; c.lineWidth = 7; c.stroke();
  c.strokeStyle = '#a19c84aa'; c.lineWidth = 3.4; c.stroke();
  // Place d'entrée, puis chemin jusqu'à l'allée la plus proche.
  const e = p(...quai.entree);
  let mieux = null;
  for (let a = 0; a < 6.28; a += 0.13) {
    for (let r = 4; r < 170; r += 4) {
      const x = e[0] + Math.cos(a) * r; const y = e[1] + Math.sin(a) * r;
      if (!dansParc(x, y)) break;
      if (quartierEn(x, y)[1] < 10) { if (!mieux || r < mieux[2]) mieux = [x, y, r]; break; }
    }
  }
  const bord = p(quai.centre[0] + quai.vers[0] * 7, quai.centre[1] + quai.vers[1] * 7);
  for (const [style, plus] of [[PAVES_BORD, 1.4], [PAVES, 0]]) {
    c.strokeStyle = style; c.lineWidth = (9 + plus) * k.ech;
    c.beginPath(); c.moveTo(...bord); c.lineTo(...e); if (mieux) c.lineTo(mieux[0], mieux[1]); c.stroke();
    c.fillStyle = style; c.beginPath(); c.arc(e[0], e[1], (9 + plus) * k.ech, 0, 7); c.fill();
  }
}

function sols(k, z, matieres, reperes, tranchee) {
  const g = new Group();
  // Texture proche : la plus fine possible, orientée comme le circuit.
  const l = z.x1 - z.x0; const p = z.y1 - z.y0;
  const parMetre = Math.min(8, 2048 / Math.max(l, p));
  const proche = texturePeinte(Math.round(l * parMetre), Math.round(p * parMetre), (c, w, h) => {
    c.setTransform(w / l, 0, 0, h / p, (-z.x0 * w) / l, (-z.y0 * h) / p);
    versPlan(c, k);
    peindreSol(c, true);
    peindreAbords(c, k);
    c.setTransform(w / l, 0, 0, h / p, (-z.x0 * w) / l, (-z.y0 * h) / p);
    c.strokeStyle = '#5c4d3a18'; c.lineWidth = 0.07; // joints des pavés
    c.beginPath();
    for (let x = Math.ceil(z.x0); x < z.x1; x += 1) { c.moveTo(x, z.y0); c.lineTo(x, z.y1); }
    for (let y = Math.ceil(z.y0); y < z.y1; y += 1) { c.moveTo(z.x0, y); c.lineTo(z.x1, y); }
    c.stroke();
  });
  const trous = tranchee ? tranchee(reperes) : null;
  const n = trous ? 3 : Math.max(l, p);
  const sp = new Mesh(plaque([[z.x0, z.y0, z.x1, z.y1]], n, trous, (x, y) => [(x - z.x0) / l, 1 - (y - z.y0) / p]), matiereSol(proche, matieres.bruit));
  sp.receiveShadow = true;
  g.add(sp);

  const lointaine = texturePeinte(1024, 1024, (c, w) => {
    const e = w / (2 * LOIN);
    c.setTransform(e, 0, 0, e, w / 2, w / 2);
    versPlan(c, k);
    peindreSol(c, false);
  });
  const L = LOIN;
  const cadres = [[-L, -L, L, z.y0], [-L, z.y1, L, L], [-L, z.y0, z.x0, z.y1], [z.x1, z.y0, L, z.y1]];
  const sl = new Mesh(plaque(cadres, 1e9, null, (x, y) => [(x + L) / (2 * L), 1 - (y + L) / (2 * L)]), matiereSol(lointaine, matieres.bruit));
  g.add(sl);
  const plaine = new Modele().couleur(HERBE_2, 0.95); // au-delà, une plaine unie qui se perd dans la brume
  for (const [x0, y0, x1, y1] of [[-3000, -3000, 3000, -L], [-3000, L, 3000, 3000], [-3000, -L, -L, L], [L, -L, 3000, L]]) {
    plaine.quad([x0, -0.05, y1], [x1, -0.05, y1], [x1, -0.05, y0], [x0, -0.05, y0]);
  }
  g.add(new Mesh(plaine.geometrie(), matieres.mat));
  return g;
}

/** Passe le contexte des coordonnées du circuit à celles du plan. */
function versPlan(c, k) {
  c.translate(k.cx, k.cy);
  c.rotate(-k.rotation);
  c.scale(1 / k.ech, 1 / k.ech);
  c.translate(-k.x, -k.y);
}

function plaque(rects, pas, trou, uv) {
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
        if (trou && trou(x0 + ((x1 - x0) * (i + 0.5)) / nx, y0 + ((y1 - y0) * (j + 0.5)) / ny)) continue;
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
function collines(k) {
  const m = new Modele();
  const crete = (rayon, haut, couleur, graine) => {
    const c = rgb(couleur); const bas = melanger(couleur, HORIZON, 0.75);
    const h = alea(graine); const ph = [h() * 6, h() * 6, h() * 6, h() * 6];
    const n = 120;
    const pt = (i) => {
      const a = (i / n) * Math.PI * 2;
      const plan = a - k.rotation;
      const relief = 0.25 + 0.75 * Math.abs(Math.cos(plan)); // hautes à l'est et à l'ouest, basses au nord et au sud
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
function sousBois(k, reperes, matieres, couvert) {
  const { P, trace: { N } } = reperes;
  const { quai } = k;
  const h = alea(63);
  const listes = { buisson: [], rocher: [], fleurs: [] };
  const nordique = ['islande', 'russie', 'croatie'].includes(k.att.quartier);
  const n = Math.min(520, Math.round(k.trace.L / 2.4));
  const bassins = k.trace.zones.filter((z) => z.bassin);
  for (let i = 0; i < n; i++) {
    const j = Math.floor(h() * N) * 3;
    const a = h() * 6.28; const d = 3.4 + h() * h() * 15;
    const x = P[j] + Math.cos(a) * d; const z = P[j + 2] + Math.sin(a) * d;
    const s = (j / 3) * reperes.trace.pas;
    if (bassins.some((b) => s > b.s0 - 8 && s < b.s1 + 8 && d < b.bassin + 3)) continue;
    let libre = !couvert?.(x, z) && !dansLac(...k.versPlan(x, z), 2);
    for (let q = 0; q < N * 3 && libre; q += 9) if ((P[q] - x) ** 2 + (P[q + 2] - z) ** 2 < 8 && P[q + 1] < 5.5) libre = false;
    const dx = x - quai.centre[0]; const dz = z - quai.centre[1];
    const u = Math.abs(dx * quai.dir[0] + dz * quai.dir[1]); const v = dx * quai.vers[0] + dz * quai.vers[1];
    if (!libre || (u < quai.longueur / 2 + 5 && v > -11 && v < 11) || (u < 8 && v > 0 && v < 42)) continue;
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

// --- Maisons, lacs, circuits voisins ----------------------------------------------------------------------

export function maison(m, o, x, z, lacet, h) {
  const st = MAISONS[o.quartier] ?? MAISONS.defaut;
  const mur = st.murs[Math.floor(h() * st.murs.length)];
  const l = o.l * 0.95; const p = 7.5 + h() * 3; const etage = o.h > 8.5 ? 2 : 1;
  const haut = 3.1 * (etage + 0.35);
  m.dans(x, 0, z, lacet + (h() < 0.35 ? Math.PI / 2 : 0), () => {
    m.couleur('#8b8175').pose(0, 0, 0, l + 0.3, 0.5, p + 0.3);
    m.couleur(mur).pose(0, 0.5, 0, l, haut, p);
    // Fenêtres et porte : de simples panneaux, posés à un centimètre du mur.
    const n = Math.max(2, Math.round(l / 3.2));
    for (const cote of [1, -1]) {
      const zf = (p / 2 + 0.03) * cote;
      for (let e = 0; e < etage; e++) {
        for (let i = 0; i < n; i++) {
          const fx = ((i + 0.5) / n - 0.5) * l; const y = 1.4 + e * 3.1;
          if (e === 0 && i === (n >> 1)) { panneau(m, fx, 0.5, zf, 1.2, 2.2, cote, '#4a3527'); continue; }
          panneau(m, fx, y - 0.1, zf, 1.9, 1.5, cote, st.volets);
          panneau(m, fx, y, zf + 0.02 * cote, 1, 1.3, cote, '#33464f');
        }
      }
    }
    const y = haut + 0.5;
    if (st.forme === 'plat') {
      m.couleur('#e6eaea').pose(0, y, 0, l + 0.4, 0.35, p + 0.4);
      if (h() < 0.45) m.couleur('#2f6fae').boule(0, y + 0.3, 0, p * 0.32, p * 0.34, p * 0.32, { seg: 12, bas: Math.PI / 2 });
    } else if (st.forme === 'gradins') {
      m.couleur(o.toit).pignon(0, y, 0, l, p * 0.5, p);
      for (const cote of [1, -1]) { // pignons à redents, à la hollandaise
        m.couleur(mur);
        for (let i = 0; i < 4; i++) m.pose((l / 2) * cote, y + i * p * 0.135, 0, 0.5, p * 0.16, p * (1 - i * 0.24));
      }
    } else {
      const pente = st.forme === 'raide' ? 0.62 : 0.4;
      m.couleur(o.toit, 0.85 + h() * 0.3).pignon(0, y - 0.05, 0, l + 1.1, p * pente, p + 1.3);
      if (h() < 0.6) m.couleur('#8a6a58').pose(l * 0.28, y + p * pente * 0.35, p * 0.12, 0.8, p * pente * 0.85, 0.8);
    }
  });
}

export function panneau(m, x, y, z, l, h, sens, couleur) {
  m.couleur(couleur);
  if (sens > 0) m.quad([x - l / 2, y, z], [x + l / 2, y, z], [x + l / 2, y + h, z], [x - l / 2, y + h, z]);
  else m.quad([x + l / 2, y, z], [x - l / 2, y, z], [x - l / 2, y + h, z], [x + l / 2, y + h, z]);
}

function lac(m, eau, local, lx, ly, rx, ry, ech, rot) {
  const n = 40;
  const pt = (a, k) => { const [x, z] = local(lx + Math.cos(a) * rx * k, ly + Math.sin(a) * ry * k); return [x, z]; };
  const [cx, cz] = local(lx, ly);
  const h = alea(Math.round(lx));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2; const b = ((i + 1) / n) * Math.PI * 2;
    const p = pt(a, 1); const q = pt(b, 1); const po = pt(a, 1.06); const qo = pt(b, 1.06);
    m.couleur('#b7ab8d').quad([po[0], 0.02, po[1]], [p[0], 0.42, p[1]], [q[0], 0.42, q[1]], [qo[0], 0.02, qo[1]]);
    eau.tri([cx, 0.3, cz], [q[0], 0.3, q[1]], [p[0], 0.3, p[1]]);
    if (h() < 0.5) m.couleur('#9a9282', 0.7 + h() * 0.4).boule(p[0], 0.35, p[1], 0.7 + h() * 0.8, 0.5, 0.7 + h(), { seg: 6 });
  }
}

/** Un circuit voisin, simplifié : la voie, quelques poteaux, et sa silhouette connue. */
function circuitLointain(m, a, local, k) {
  const { trace, att } = a;
  const pts = [];
  for (let i = 0; i <= trace.N; i += 5) {
    const [px, py] = a.versPlan(trace.X[i], trace.Y[i]);
    const [x, z] = local(px, py);
    pts.push([x, Math.max(0.5, trace.Z[i]) * (a.ech / k.ech), z]);
  }
  const r = 0.55;
  const anneaux = pts.map((p, i) => {
    const q = pts[Math.min(pts.length - 1, i + 1)]; const o = pts[Math.max(0, i - 1)];
    const dx = q[0] - o[0]; const dz = q[2] - o[2]; const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l; const nz = dx / l;
    return [[p[0] + nx * r, p[1] + 0.3, p[2] + nz * r], [p[0] - nx * r, p[1] + 0.3, p[2] - nz * r], [p[0], p[1] - 0.5, p[2]]];
  });
  m.couleur(att.rail);
  if (!a.halle) m.nappe(anneaux, { ferme: true });
  const bois = att.id === 'wodan';
  if (!a.halle) {
    m.couleur(bois ? '#a8875a' : '#c4ccce');
    for (let i = 0; i < pts.length; i += bois ? 2 : 6) {
      const p = pts[i];
      if (p[1] < 2) continue;
      m.poutre([p[0], 0, p[2]], [p[0], p[1] - 0.3, p[2]], bois ? 0.35 : 0.4, 4);
      if (bois && i + 2 < pts.length) {
        for (let y = 3; y < p[1]; y += 5) m.poutre([p[0], y, p[2]], [pts[i + 2][0], Math.min(y + 4, pts[i + 2][1]), pts[i + 2][2]], 0.18, 3);
      }
    }
  }
  const e = a.ech / k.ech;
  if (a.dome) {
    const [x, z] = local(...a.versPlan(0, 0));
    m.couleur('#dfe5e8').boule(x, 14 * e, z, 38 * e, 38 * e, 38 * e, { seg: 28 });
  }
  if (a.tour) for (const [tx, ty, r2, h2] of TOURS_EUROMIR) { const [x, z] = local(...a.versPlan(tx, ty)); m.couleur('#b9c9d6').cylindre(x, 0, z, r2 * e, r2 * e, h2 * e, 14); }
  if (a.halle) {
    const b = trace.boite;
    const [x, z] = local(...a.versPlan((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2));
    m.dans(x, 0, z, -(k.rotation - a.rotation), () => {
      m.couleur('#a4553d').pose(0, 0, 0, (b.x1 - b.x0 + 14) * e, 9 * e, (b.y1 - b.y0 + 14) * e);
      m.couleur('#6d4636').pignon(0, 9 * e, 0, (b.x1 - b.x0 + 17) * e, 8 * e, (b.y1 - b.y0 + 17) * e);
    });
  }
}

/** Les tours en miroir d'Euro-Mir : [x, y, rayon, hauteur] dans le repère du circuit. */
export const TOURS_EUROMIR = [[0, 0, 14, 34]];
