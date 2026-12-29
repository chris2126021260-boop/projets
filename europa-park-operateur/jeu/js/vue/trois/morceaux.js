// Découpe le décor fixe en carrés. Le moteur 3D saute les carrés hors du champ : le téléphone ne dessine
// que ce qui est devant, au lieu du parc entier à chaque image.
import { Mesh, InstancedMesh, BufferGeometry, BufferAttribute, Matrix4, Vector3, Color } from '../../../lib/three.js';

const SEUIL = 9000; // en triangles : plus petit, découper ne rapporte rien
const M = new Matrix4(); const C = new Color(); const V = new Vector3();

/** Remplace un objet trop lourd par ses morceaux, au même endroit dans la scène. */
export function morceler(objet) {
  const g = objet.geometry; const triangles = (g.index?.count ?? 0) / 3;
  const morceaux = objet.isInstancedMesh
    ? objet.count > 3 && triangles * objet.count > SEUIL && parExemplaire(objet)
    : triangles > SEUIL && parTriangle(objet);
  if (!morceaux) return;
  const parent = objet.parent;
  for (const o of morceaux) {
    o.name = objet.name; o.castShadow = objet.castShadow; o.receiveShadow = objet.receiveShadow; o.renderOrder = objet.renderOrder;
    parent.add(o);
  }
  parent.remove(objet);
}

/** Côté des carrés : environ quatre par longueur de décor, sans descendre sous 45 mètres. */
const cote = (x0, x1, z0, z1) => Math.max(45, Math.min(160, Math.max(x1 - x0, z1 - z0) / 4));

function parExemplaire(im) {
  const lieux = Array.from({ length: im.count }, (_, i) => { im.getMatrixAt(i, M); return [M.elements[12], M.elements[14]]; });
  const cases = ranger(lieux);
  if (cases.length < 2) { im.computeBoundingSphere(); im.frustumCulled = true; return null; }
  return cases.map((liste) => {
    const o = new InstancedMesh(im.geometry, im.material, liste.length);
    liste.forEach((i, k) => {
      im.getMatrixAt(i, M); o.setMatrixAt(k, M);
      if (im.instanceColor) { im.getColorAt(i, C); o.setColorAt(k, C); }
    });
    o.computeBoundingSphere();
    return o;
  });
}

function parTriangle(mesh) {
  mesh.geometry.computeBoundingSphere();
  const { index, attributes, boundingSphere } = mesh.geometry; const p = attributes.position.array; const t = index.array;
  const n = index.count / 3; const lieux = new Array(n);
  for (let i = 0; i < n; i++) { const [a, b, c] = [t[i * 3] * 3, t[i * 3 + 1] * 3, t[i * 3 + 2] * 3]; lieux[i] = [(p[a] + p[b] + p[c]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3]; }
  const cases = ranger(lieux);
  if (cases.length < 2) return null;
  return cases.map((liste) => {
    const suite = new t.constructor(liste.length * 3);
    const min = [1e9, 1e9, 1e9]; const max = [-1e9, -1e9, -1e9];
    liste.forEach((i, k) => {
      for (let j = 0; j < 3; j++) {
        const s = t[i * 3 + j]; suite[k * 3 + j] = s;
        for (let a = 0; a < 3; a++) { const v = p[s * 3 + a]; if (v < min[a]) min[a] = v; if (v > max[a]) max[a] = v; }
      }
    });
    // Les sommets restent communs à tous les morceaux : seule la liste des triangles est découpée.
    const g = new BufferGeometry();
    for (const nom of Object.keys(attributes)) g.setAttribute(nom, attributes[nom]);
    g.setIndex(new BufferAttribute(suite, 1));
    const centre = new Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
    g.boundingSphere = boundingSphere.clone().set(centre, V.set(max[0], max[1], max[2]).distanceTo(centre));
    return new Mesh(g, mesh.material);
  });
}

/** Répartit des points [x, z] dans des carrés ; renvoie la liste des numéros de chaque carré. */
function ranger(lieux) {
  let x0 = 1e9; let x1 = -1e9; let z0 = 1e9; let z1 = -1e9;
  for (const [x, z] of lieux) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const c = cote(x0, x1, z0, z1); const cases = new Map();
  lieux.forEach(([x, z], i) => {
    const cle = Math.floor((x - x0) / c) * 1000 + Math.floor((z - z0) / c);
    if (!cases.has(cle)) cases.set(cle, []);
    cases.get(cle).push(i);
  });
  return [...cases.values()];
}
