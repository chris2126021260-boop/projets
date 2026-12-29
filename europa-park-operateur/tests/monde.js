// Construit le monde 3D complet d'une attraction sans navigateur, et cherche ce qui dépasse dans le passage des trains.
import { Automate } from '../jeu/js/moteur/automate.js';
import { attraction, TRACES } from './outils.js';

// Un écran factice : les textures peintes ne servent à rien ici, seuls les volumes comptent.
const muet = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : k === 'data' ? new Uint8ClampedArray(4 * 1024 * 1024) : muet), apply: () => muet, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => muet }) };

const { Monde } = await import('../jeu/js/vue/trois/monde.js');
const { implanter, semerDecor } = await import('../jeu/js/vue/terrain.js');
const { ATTRACTIONS } = await import('../jeu/js/donnees/attractions.js');

const circuits = ATTRACTIONS.map((att) => implanter(att, TRACES.get(att.id)));
const objets = semerDecor();

export function construireMonde(id) {
  const att = attraction(id); const trace = TRACES.get(id);
  return new Monde({ attraction: att, trace, automate: new Automate(att, trace) }, { circuits, objets });
}

/**
 * Tout ce qui se trouve dans le passage des trains, sauf la voie elle-même, juste sous les roues
 * (ou juste au-dessus, pour les nacelles suspendues). Rend [mètre, hauteur, écart, numéro du volume].
 */
export function intrusions(monde) {
  const { att, reperes: { P, T, U }, passage: { gabarit }, trace: { pas, zones, L } } = monde;
  const gare = zones.find((z) => z.t === 'gare'); const demi = monde.engin.large / 2 + 0.05;
  const suspendu = att.gabarit.bas < -2;
  const trouves = new Map();
  let volume = 0;
  const essayer = (x, y, z) => {
    const i0 = gabarit.touche(x, y, z, -0.06);
    if (i0 < 0) return;
    const long = (j) => Math.abs((x - P[j * 3]) * T[j * 3] + (y - P[j * 3 + 1]) * T[j * 3 + 1] + (z - P[j * 3 + 2]) * T[j * 3 + 2]);
    let i = i0; for (let j = Math.max(0, i0 - 3); j <= Math.min(gabarit.N - 1, i0 + 3); j++) if (long(j) < long(i)) i = j; // point de voie juste en face
    const k = i * 3; const d = [x - P[k], y - P[k + 1], z - P[k + 2]];
    const t = d[0] * T[k] + d[1] * T[k + 1] + d[2] * T[k + 2]; const h = d[0] * U[k] + d[1] * U[k + 1] + d[2] * U[k + 2];
    const ecart = Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - t * t - h * h)); const s = i * pas;
    if (suspendu ? h > -0.3 : h < 0.2) return;
    if ((s - gare.s0 + 12 + L) % L < gare.s1 - gare.s0 + 24 && ecart > demi) return; // le bord du quai frôle le train
    const cle = `${Math.round(s / 5)}:${volume}`;
    if (!trouves.has(cle)) trouves.set(cle, { s: Math.round(s), h: +h.toFixed(2), ecart: +ecart.toFixed(2), volume, n: 0, p: [x, y, z].map((v) => +v.toFixed(1)) });
    trouves.get(cle).n++;
  };
  // Boîte autour de la voie : inutile de découper finement ce qui en est loin.
  const m = gabarit.rayon; let [x0, x1, y0, y1, z0, z1] = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < gabarit.N; i++) { x0 = Math.min(x0, P[i * 3] - m); x1 = Math.max(x1, P[i * 3] + m); y0 = Math.min(y0, P[i * 3 + 1] - m); y1 = Math.max(y1, P[i * 3 + 1] + m); z0 = Math.min(z0, P[i * 3 + 2] - m); z1 = Math.max(z1, P[i * 3 + 2] + m); }
  const triangle = (a, b, c) => {
    if (Math.max(a[0], b[0], c[0]) < x0 || Math.min(a[0], b[0], c[0]) > x1 || Math.max(a[1], b[1], c[1]) < y0 || Math.min(a[1], b[1], c[1]) > y1 || Math.max(a[2], b[2], c[2]) < z0 || Math.min(a[2], b[2], c[2]) > z1) return;
    const l = [[a, b], [b, c], [c, a]].map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); const g = Math.max(...l);
    if (g < 0.4) { essayer((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3); return; }
    const [p, q, r] = g === l[0] ? [a, b, c] : g === l[1] ? [b, c, a] : [c, a, b]; // on coupe le plus long côté en deux
    const n = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
    triangle(p, n, r); triangle(n, q, r);
  };
  monde.scene.updateMatrixWorld(true);
  monde.scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || ['ciel', 'lac', 'canal'].includes(o.name)) return; // les bateaux, eux, sont dans l'eau
    volume++;
    const pos = o.geometry.attributes.position.array; const ind = o.geometry.index?.array; const e = o.matrixWorld.elements;
    const point = (j) => { const [x, y, z] = [pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]]; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
    const n = ind ? ind.length : pos.length / 3;
    for (let j = 0; j < n; j += 3) triangle(...[j, j + 1, j + 2].map((q) => point(ind ? ind[q] : q)));
  });
  return [...trouves.values()].sort((a, b) => a.s - b.s);
}

/** Endroits du quai, ou de l'escalier d'entrée, où un train d'une autre portion passerait à hauteur de tête. */
export function tetesEnDanger({ rq, att, passage, trace, engin }) {
  const { gabarit } = passage; const gare = trace.zones.find((z) => z.t === 'gare'); const trouves = new Set();
  const auQuai = (i) => (i * trace.pas - gare.s0 + 4 + trace.L) % trace.L < gare.s1 - gare.s0 + 8;
  const debout = (u, sol, v) => { for (let y = 0.3; y < 2; y += 0.4) { const i = gabarit.touche(...rq.vers3D(u, sol + y, v), 0, auQuai); if (i >= 0) trouves.add(Math.round((i * trace.pas) / 4) * 4); } };
  const demi = rq.longueur / 2; const bord = Math.max(engin.large / 2, att.gabarit.l) + 0.3;
  for (let u = -demi; u <= demi; u += 0.8) for (let v = bord; v < rq.bord + 6; v += 0.6) debout(u, rq.plancher, v);
  for (let u = -demi; u <= demi; u += 0.8) for (let v = bord; v < rq.bord + 3.4; v += 0.6) debout(u, rq.plancher, -v);
  for (let u = -2.4; u <= 2.4; u += 0.8) for (let v = rq.bord + 6.2; v < rq.allee; v += 0.5) debout(u, Math.max(0, rq.plancher * (1 - (v - rq.bord - 6.2) / (rq.pied - rq.bord - 6.2))), v);
  return [...trouves];
}

/** Le contrôle complet d'une attraction, tel que l'exécutent les essais. */
export function controler(test, assert, ids) {
  for (const id of ids) {
    test(`${attraction(id).nom} : ni poteau, ni mur, ni décor dans le passage des trains`, () => {
      const monde = construireMonde(id);
      assert.deepEqual(intrusions(monde).map((i) => `à ${i.s} m : ${i.ecart} m de côté, ${i.h} m au-dessus des rails`), []);
      assert.deepEqual(tetesEnDanger(monde), [], 'un train passe à hauteur de tête au-dessus du quai');
    });
  }
}
