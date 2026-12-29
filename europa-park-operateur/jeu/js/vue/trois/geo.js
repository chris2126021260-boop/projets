// Fabrique de volumes : on empile boîtes, poutres, tubes et surfaces colorées dans un seul maillage,
// pour que tout un décor ne coûte qu'un seul appel de dessin.
import { BufferGeometry, BufferAttribute, Color, Matrix4, Vector3 } from '../../../lib/three.js';

export function alea(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cacheCouleur = new Map();
/** Couleur '#rrggbb' en valeurs linéaires, comme l'attend la carte graphique. */
export function rgb(c) {
  if (Array.isArray(c)) return c;
  let v = cacheCouleur.get(c);
  if (!v) { const k = new Color(c); v = [k.r, k.g, k.b]; cacheCouleur.set(c, v); }
  return v;
}
export const melanger = (a, b, k) => { a = rgb(a); b = rgb(b); return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k); };
export const assombrir = (c, k) => rgb(c).map((x) => x * k);

const V = new Vector3();
const FACES = [ // normale, puis quatre coins dans le sens direct
  [[1, 0, 0], [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]],
  [[-1, 0, 0], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
  [[0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]],
  [[0, -1, 0], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
  [[0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
  [[0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
];

export class Modele {
  constructor() {
    this.pos = []; this.nor = []; this.cou = []; this.ind = [];
    this.m = null; // transformation appliquée à ce qu'on ajoute
    this.c = [1, 1, 1];
  }

  get vide() { return !this.ind.length; }

  couleur(c, k = 1) { const v = rgb(c); this.c = k === 1 ? v : [v[0] * k, v[1] * k, v[2] * k]; return this; }

  /** Exécute « f » dans un repère déplacé ; lacet : rotation autour de la verticale. */
  dans(x, y, z, lacet, f) {
    const avant = this.m;
    const m = new Matrix4().makeRotationY(lacet).setPosition(x, y, z);
    this.m = avant ? new Matrix4().multiplyMatrices(avant, m) : m;
    f(this);
    this.m = avant;
    return this;
  }

  avec(matrice, f) {
    const avant = this.m;
    this.m = avant ? new Matrix4().multiplyMatrices(avant, matrice) : matrice;
    f(this);
    this.m = avant;
    return this;
  }

  sommet(x, y, z, nx, ny, nz, c = this.c) {
    if (this.m) {
      V.set(x, y, z).applyMatrix4(this.m); x = V.x; y = V.y; z = V.z;
      V.set(nx, ny, nz).transformDirection(this.m); nx = V.x; ny = V.y; nz = V.z;
    }
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.cou.push(c[0], c[1], c[2]);
    return this.pos.length / 3 - 1;
  }

  /** Quadrilatère plat a-b-c-d, vu de face dans le sens direct. « couleurs » : une par coin. */
  quad(a, b, c, d, couleurs) {
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = d[0] - a[0]; const vy = d[1] - a[1]; const vz = d[2] - a[2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
    if (Math.hypot(nx, ny, nz) < 1e-6) { // deux coins confondus : les diagonales donnent la bonne orientation
      const p = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const q = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
      nx = p[1] * q[2] - p[2] * q[1]; ny = p[2] * q[0] - p[0] * q[2]; nz = p[0] * q[1] - p[1] * q[0];
    }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.sommet(...a, nx, ny, nz, couleurs?.[0]);
    this.sommet(...b, nx, ny, nz, couleurs?.[1]);
    this.sommet(...c, nx, ny, nz, couleurs?.[2]);
    this.sommet(...d, nx, ny, nz, couleurs?.[3]);
    this.ind.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }

  tri(a, b, c) {
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.sommet(...a, nx, ny, nz); this.sommet(...b, nx, ny, nz); this.sommet(...c, nx, ny, nz);
    this.ind.push(i, i + 1, i + 2);
    return this;
  }

  /** Boîte centrée en (x, y, z). « haut » : facteur d'échelle de la face du dessus (toits, troncs de pyramide). */
  boite(x, y, z, lx, ly, lz, haut = 1, hautZ = haut) {
    const p = (k) => { const h = k[1] > 0; return [x + (k[0] * lx * (h ? haut : 1)) / 2, y + (k[1] * ly) / 2, z + (k[2] * lz * (h ? hautZ : 1)) / 2]; };
    for (const f of FACES) this.quad(p(f[1]), p(f[2]), p(f[3]), p(f[4]));
    return this;
  }

  /** Boîte posée sur y. */
  pose(x, y, z, lx, ly, lz, haut = 1, hautZ = haut) { return this.boite(x, y + ly / 2, z, lx, ly, lz, haut, hautZ); }

  /** Toit à deux pans posé sur y, faîte le long de x. */
  pignon(x, y, z, lx, h, lz) {
    const a = x - lx / 2; const b = x + lx / 2; const c = z - lz / 2; const d = z + lz / 2;
    this.quad([a, y, d], [b, y, d], [b, y + h, z], [a, y + h, z]);
    this.quad([b, y, c], [a, y, c], [a, y + h, z], [b, y + h, z]);
    this.tri([b, y, d], [b, y, c], [b, y + h, z]);
    this.tri([a, y, c], [a, y, d], [a, y + h, z]);
    this.quad([a, y, c], [b, y, c], [b, y, d], [a, y, d]);
    return this;
  }

  /** Poutre ou tube de a à b. */
  poutre(a, b, r, cotes = 4, r2 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d);
    if (l < 1e-4) return this;
    const t = d.map((v) => v / l);
    const ref = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let e = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]];
    const le = Math.hypot(...e); e = e.map((v) => v / le);
    const f = [e[1] * t[2] - e[2] * t[1], e[2] * t[0] - e[0] * t[2], e[0] * t[1] - e[1] * t[0]];
    const base = this.pos.length / 3;
    for (let i = 0; i <= cotes; i++) {
      const an = (i / cotes) * Math.PI * 2 + Math.PI / 4;
      const c = Math.cos(an); const s = Math.sin(an);
      const n = [e[0] * c + f[0] * s, e[1] * c + f[1] * s, e[2] * c + f[2] * s];
      this.sommet(a[0] + n[0] * r, a[1] + n[1] * r, a[2] + n[2] * r, ...n);
      this.sommet(b[0] + n[0] * r2, b[1] + n[1] * r2, b[2] + n[2] * r2, ...n);
    }
    for (let i = 0; i < cotes; i++) {
      const k = base + i * 2;
      this.ind.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    return this;
  }

  /** Cylindre ou cône vertical posé sur y. */
  cylindre(x, y, z, r0, r1, h, cotes = 10, { fond = false, dessus = true, interieur = false } = {}) {
    const base = this.pos.length / 3;
    const ny = (r0 - r1) / h; const l = Math.hypot(1, ny);
    const sens = interieur ? -1 : 1;
    for (let i = 0; i <= cotes; i++) {
      const a = (i / cotes) * Math.PI * 2; const c = Math.cos(a); const s = Math.sin(a);
      this.sommet(x + c * r0, y, z + s * r0, (sens * c) / l, (sens * ny) / l, (sens * s) / l);
      this.sommet(x + c * r1, y + h, z + s * r1, (sens * c) / l, (sens * ny) / l, (sens * s) / l);
    }
    for (let i = 0; i < cotes; i++) {
      const k = base + i * 2;
      if (interieur) this.ind.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      else this.ind.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    if (dessus && r1 > 0.001) this.disque(x, y + h, z, r1, cotes, 1);
    if (fond) this.disque(x, y, z, r0, cotes, -1);
    return this;
  }

  disque(x, y, z, r, cotes = 12, sens = 1, rz = r) {
    const c0 = this.sommet(x, y, z, 0, sens, 0);
    for (let i = 0; i <= cotes; i++) { const a = (i / cotes) * Math.PI * 2; this.sommet(x + Math.cos(a) * r, y, z + Math.sin(a) * rz, 0, sens, 0); }
    for (let i = 1; i <= cotes; i++) if (sens > 0) this.ind.push(c0, c0 + i + 1, c0 + i); else this.ind.push(c0, c0 + i, c0 + i + 1);
    return this;
  }

  /** Ellipsoïde. « forme(nx, ny, nz) » peut moduler le rayon ; « teinte(ny) » assombrit le bas. */
  boule(x, y, z, rx, ry = rx, rz = rx, { seg = 8, haut = 0, bas = Math.PI, forme, teinte, interieur = false } = {}) {
    const n = Math.max(3, Math.round(seg * 0.6));
    const base = this.pos.length / 3;
    const s = interieur ? -1 : 1;
    for (let j = 0; j <= n; j++) {
      const p = haut + ((bas - haut) * j) / n;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const nx = Math.sin(p) * Math.cos(a); const ny = Math.cos(p); const nz = Math.sin(p) * Math.sin(a);
        const k = forme ? forme(nx, ny, nz) : 1;
        const l = Math.hypot(nx / rx, ny / ry, nz / rz);
        const t = teinte ? teinte(ny) : 1;
        this.sommet(x + nx * rx * k, y + ny * ry * k, z + nz * rz * k, (s * nx) / rx / l, (s * ny) / ry / l, (s * nz) / rz / l, t === 1 ? this.c : this.c.map((v) => v * t));
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < seg; i++) {
        const k = base + j * (seg + 1) + i; const m = k + seg + 1;
        if (interieur) this.ind.push(k, m, k + 1, k + 1, m, m + 1);
        else this.ind.push(k, k + 1, m, k + 1, m + 1, m);
      }
    }
    return this;
  }

  /**
   * Étire un profil le long d'une suite d'anneaux de points : anneaux[i][j] = [x, y, z].
   * Le profil tourne dans le sens direct quand on regarde vers l'avant ; « retourner » : vu du dedans.
   * « lisse » : normales arrondies ; sinon chaque facette est plate. « couleurs[i] » par anneau.
   */
  nappe(anneaux, { ferme = false, lisse = false, couleurs = null, retourner = false } = {}) {
    const m = anneaux[0].length;
    const nj = ferme ? m : m - 1;
    if (!lisse) {
      for (let i = 0; i + 1 < anneaux.length; i++) {
        for (let j = 0; j < nj; j++) {
          const a = anneaux[i][j]; const b = anneaux[i][(j + 1) % m]; const c = anneaux[i + 1][(j + 1) % m]; const d = anneaux[i + 1][j];
          const co = couleurs && [couleurs[i], couleurs[i], couleurs[i + 1], couleurs[i + 1]];
          if (retourner) this.quad(a, b, c, d, co); else this.quad(a, d, c, b, co && [co[0], co[3], co[2], co[1]]);
        }
      }
      return this;
    }
    const base = this.pos.length / 3;
    anneaux.forEach((an, i) => {
      const cx = an.reduce((q, p) => q + p[0], 0) / m; const cy = an.reduce((q, p) => q + p[1], 0) / m; const cz = an.reduce((q, p) => q + p[2], 0) / m;
      for (let j = 0; j <= nj; j++) {
        const p = an[j % m];
        const n = [p[0] - cx, p[1] - cy, p[2] - cz]; const l = (Math.hypot(...n) || 1) * (retourner ? -1 : 1);
        this.sommet(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, couleurs?.[i]);
      }
    });
    for (let i = 0; i + 1 < anneaux.length; i++) {
      for (let j = 0; j < nj; j++) {
        const k = base + i * (nj + 1) + j; const q = k + nj + 1;
        if (retourner) this.ind.push(k, k + 1, q, k + 1, q + 1, q); else this.ind.push(k, q, k + 1, k + 1, q, q + 1);
      }
    }
    return this;
  }

  /** Grille plane subdivisée (murs de décor) : origine, deux côtés, pas ; « garder(centre) » pour percer. */
  grille(o, u, v, pas, garder = null) {
    const nu = Math.max(1, Math.round(Math.hypot(...u) / pas)); const nv = Math.max(1, Math.round(Math.hypot(...v) / pas));
    const pt = (i, j) => [0, 1, 2].map((c) => o[c] + (u[c] * i) / nu + (v[c] * j) / nv);
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        if (garder && !garder(pt(i + 0.5, j + 0.5))) continue;
        this.quad(pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1));
      }
    }
    return this;
  }

  /** Polygone horizontal à la hauteur y, vu du dessus (ou du dessous). Points : [x, z]. */
  dalle(p, y, dessous = false) {
    const t = trianguler(p);
    const base = this.pos.length / 3;
    for (const q of p) this.sommet(q[0], y, q[1], 0, dessous ? -1 : 1, 0);
    for (let i = 0; i < t.length; i += 3) if (dessous) this.ind.push(base + t[i], base + t[i + 1], base + t[i + 2]); else this.ind.push(base + t[i], base + t[i + 2], base + t[i + 1]);
    return this;
  }

  /** Éclairage peint une fois pour toutes : multiplie chaque couleur par la lumière des lampes. */
  cuire(lampes, ambiante) {
    const amb = rgb(ambiante);
    const { pos, nor, cou } = this;
    for (let i = 0; i < pos.length; i += 3) {
      const l = eclairer(lampes, amb, pos[i], pos[i + 1], pos[i + 2], nor[i], nor[i + 1], nor[i + 2]);
      cou[i] *= l[0]; cou[i + 1] *= l[1]; cou[i + 2] *= l[2];
    }
    return this;
  }

  geometrie() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.cou), 3));
    const n = this.pos.length / 3;
    g.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(this.ind) : new Uint16Array(this.ind), 1));
    return g;
  }
}

/** Découpe un polygone simple en triangles : liste d'indices, trois par trois. */
export function trianguler(p) {
  const aire = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
  const reste = p.map((_, i) => i);
  if (aire < 0) reste.reverse();
  const croix = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const tri = [];
  for (let garde = 0; reste.length > 2 && garde < 20000; garde++) {
    let coupe = false;
    for (let i = 0; i < reste.length; i++) {
      const [ia, ib, ic] = [reste[(i + reste.length - 1) % reste.length], reste[i], reste[(i + 1) % reste.length]];
      const [a, b, c] = [p[ia], p[ib], p[ic]];
      if (croix(a, b, c) <= 1e-9) continue;
      if (reste.some((j) => j !== ia && j !== ib && j !== ic && croix(a, b, p[j]) >= 0 && croix(b, c, p[j]) >= 0 && croix(c, a, p[j]) >= 0)) continue;
      tri.push(ia, ib, ic);
      reste.splice(i, 1);
      coupe = true;
      break;
    }
    if (!coupe) reste.splice(0, 1); // points alignés ou doubles : on passe
  }
  return tri;
}

/** Lumière reçue en un point. Une lampe : { p: [x, y, z], c: couleur, f: force, r: portée en mètres }. */
export function eclairer(lampes, amb, x, y, z, nx = 0, ny = 0, nz = 0) {
  const s = [amb[0], amb[1], amb[2]];
  const oriente = nx || ny || nz;
  for (const l of lampes) {
    const dx = l.p[0] - x; const dy = l.p[1] - y; const dz = l.p[2] - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const r2 = l.r * l.r;
    if (d2 > r2 * 16) continue;
    const d = Math.sqrt(d2) || 1;
    const inc = oriente ? Math.max(0, 0.25 + (0.75 * (nx * dx + ny * dy + nz * dz)) / d) : 0.7;
    const k = (l.f * inc) / (1 + (6 * d2) / r2);
    const c = rgb(l.c);
    s[0] += c[0] * k; s[1] += c[1] * k; s[2] += c[2] * k;
  }
  return s;
}
