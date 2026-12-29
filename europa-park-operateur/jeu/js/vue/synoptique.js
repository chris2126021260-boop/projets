// Dessin d'un circuit : vue en perspective (on peut la faire tourner du doigt) et profil en long.
// Sert à l'écran de supervision, au livre du parc et au plan.
import { position, positionVoiture } from '../moteur/trace.js';

export const COULEURS = {
  libre: '#35b56a',
  occupe: '#e23b3b',
  attente: '#f2921d',
  defaut: '#c85be0',
};

/** Deux présentations : l'écran de supervision, et le dessin à l'encre du livre. */
const THEMES = {
  ecran: {
    fond: '#0f1719', sol: '#1d2a2e', support: '#26353a', gaine: '#0a1012', texte: '#dfe8e6', repere: '#8fa3a3',
    train: '#ffffff', contour: '#0a1012', eau: '#174a5c', trait: null, epaisseur: 4,
  },
  papier: {
    fond: null, sol: '#d5dcdf', support: '#c3ced4', gaine: null, texte: '#1c3d5c', repere: '#5b7488',
    train: '#1c3d5c', contour: '#ffffff', eau: '#c5e0ea', trait: '#1c4f7c', epaisseur: 2.2,
  },
};

const PAS_DESSIN = 4; // un point tous les deux mètres suffit à l'écran
const p3 = [0, 0, 0];
const q3 = [0, 0, 0];

/** Ajuste un canvas à sa taille affichée. Renvoie [largeur, hauteur, contexte] en pixels CSS. */
export function cadrer(canvas, densiteMax = 2) {
  const r = Math.min(densiteMax, window.devicePixelRatio || 1);
  const l = canvas.clientWidth;
  const h = canvas.clientHeight;
  const change = canvas.width !== Math.round(l * r) || canvas.height !== Math.round(h * r);
  if (change) { canvas.width = Math.round(l * r); canvas.height = Math.round(h * r); }
  const c = canvas.getContext('2d');
  c.setTransform(r, 0, 0, r, 0, 0);
  return [l, h, c, change];
}

export class Synoptique {
  constructor(canvas, attraction, trace, theme = 'ecran') {
    this.canvas = canvas;
    this.att = attraction;
    this.trace = trace;
    this.theme = THEMES[theme];
    this.angle = null; // choisi au premier affichage, voir orienter()
    // Les circuits très étendus sont étirés en hauteur pour que le relief reste lisible.
    const { x0, x1, y0, y1, z1 } = trace.boite;
    this.relief = Math.max(0.9, Math.min(2, (0.3 * Math.max(x1 - x0, y1 - y0)) / z1));
    this.inclinaison = 0.5; // écrasement de la profondeur
    this.fond = document.createElement('canvas');
    this.perime = true;
    this.passages = new Map(); // capteurs de bloc : instant du dernier passage
    if (theme === 'ecran') this.ecouterRotation();
  }

  ecouterRotation() {
    let x0 = null;
    this.canvas.addEventListener('pointerdown', (e) => { x0 = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => {
      if (x0 === null) return;
      this.angle += (e.clientX - x0) * 0.008;
      x0 = e.clientX;
      this.perime = true;
    });
    for (const fin of ['pointerup', 'pointercancel']) this.canvas.addEventListener(fin, () => { x0 = null; });
  }

  /** Projection d'un point du monde (mètres) vers l'écran (pixels). */
  px(x, y) { return this.ox + (x * this.cos - y * this.sin) * this.ech; }

  py(x, y, z) { return this.oy + ((x * this.sin + y * this.cos) * this.inclinaison - z * this.relief) * this.ech; }

  /** Cherche l'angle sous lequel le circuit remplit le mieux l'écran. */
  orienter(l, h) {
    let meilleur = 0;
    let choix = 0;
    for (let i = -6; i < 6; i++) {
      this.angle = (i * Math.PI) / 12 - 0.2;
      this.cadrage(l, h);
      // Une vue de biais montre mieux le relief qu'une vue parfaitement de face.
      if (this.ech > meilleur * 1.02) { meilleur = this.ech; choix = this.angle; }
    }
    this.angle = choix;
  }

  cadrage(l, h) {
    this.cos = Math.cos(this.angle);
    this.sin = Math.sin(this.angle);
    this.ox = 0; this.oy = 0; this.ech = 1;
    const { X, Y, Z } = this.trace;
    let x0 = 1e9; let x1 = -1e9; let y0 = 1e9; let y1 = -1e9;
    for (let i = 0; i < X.length; i += 8) {
      const x = this.px(X[i], Y[i]);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, this.py(X[i], Y[i], Z[i]));
      y1 = Math.max(y1, this.py(X[i], Y[i], 0));
    }
    const marge = Math.min(26, l * 0.07);
    const haut = this.theme.fond ? 14 : 0; // place de la légende
    this.ech = Math.min((l - 2 * marge) / (x1 - x0), (h - 2 * marge - haut) / (y1 - y0));
    this.ox = l / 2 - ((x0 + x1) / 2) * this.ech;
    this.oy = (h + haut) / 2 - ((y0 + y1) / 2) * this.ech;
  }

  chemin(c, s0, s1, auSol = false) {
    const { X, Y, Z, N, pas } = this.trace;
    const i0 = Math.max(0, Math.round(s0 / pas));
    const i1 = Math.min(N, Math.round(s1 / pas));
    c.beginPath();
    for (let i = i0; ; i = Math.min(i1, i + PAS_DESSIN)) {
      const z = auSol ? 0 : Z[i];
      if (i === i0) c.moveTo(this.px(X[i], Y[i]), this.py(X[i], Y[i], z));
      else c.lineTo(this.px(X[i], Y[i]), this.py(X[i], Y[i], z));
      if (i >= i1) break;
    }
  }

  /** Partie immobile : ombre au sol, eau, poteaux. Redessinée seulement quand la vue tourne. */
  dessinerFond(l, h, r) {
    this.fond.width = Math.round(l * r);
    this.fond.height = Math.round(h * r);
    const c = this.fond.getContext('2d');
    c.setTransform(r, 0, 0, r, 0, 0);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const { trace, theme } = this;
    if (this.att.sphere) this.dessinerSphere(c);
    for (const z of trace.zones) {
      this.chemin(c, z.s0, z.s1, true);
      c.strokeStyle = z.t === 'eau' ? theme.eau : theme.sol;
      c.lineWidth = z.t === 'eau' ? Math.max(6, 5 * this.ech) : 3;
      c.stroke();
    }
    c.strokeStyle = theme.support;
    c.lineWidth = 1;
    c.beginPath();
    const ecart = Math.max(6, 9 / this.ech);
    for (let s = 0; s < trace.L; s += ecart) {
      position(trace, s, p3);
      if (p3[2] < 3.5) continue;
      const x = this.px(p3[0], p3[1]);
      c.moveTo(x, this.py(p3[0], p3[1], p3[2]));
      c.lineTo(x, this.py(p3[0], p3[1], 0));
    }
    c.stroke();
  }

  dessinerSphere(c) {
    const { x, y, z, r } = this.att.sphere;
    const R = r * this.trace.echelle * this.ech * 0.9;
    const cx = this.px(x, y);
    const cy = this.py(x, y, z);
    c.strokeStyle = this.theme.support;
    c.lineWidth = 1.2;
    for (const k of [1, 0.62, 0.22]) {
      c.beginPath(); c.ellipse(cx, cy, R * k, R, 0, 0, 7); c.stroke();
    }
    for (const k of [-0.5, 0, 0.5]) {
      const w = Math.sqrt(1 - k * k);
      c.beginPath(); c.ellipse(cx, cy + R * k * 0.86, R * w, R * w * 0.35, 0, 0, 7); c.stroke();
    }
  }

  /** @param automate état à afficher ; sans lui, le circuit est dessiné vide (livre du parc) */
  dessiner(automate) {
    const [l, h, c, change] = cadrer(this.canvas);
    if (l < 10 || h < 10) return;
    const r = this.canvas.width / l;
    if (change || this.perime) {
      if (this.angle === null) this.orienter(l, h);
      this.cadrage(l, h);
      this.dessinerFond(l, h, r);
      this.perime = false;
    }
    if (this.theme.fond) { c.fillStyle = this.theme.fond; c.fillRect(0, 0, l, h); } else c.clearRect(0, 0, l, h);
    c.drawImage(this.fond, 0, 0, l, h);
    c.lineCap = 'butt';
    c.lineJoin = 'round';

    const { trace, theme } = this;
    if (theme.gaine) {
      this.chemin(c, 0, trace.L);
      c.strokeStyle = theme.gaine;
      c.lineWidth = theme.epaisseur + 3;
      c.stroke();
    }
    for (const b of trace.blocs) {
      this.chemin(c, b.s0, b.s1);
      c.strokeStyle = automate ? COULEURS[automate.etatBloc(b.i)] : theme.trait;
      c.lineWidth = theme.epaisseur;
      c.stroke();
    }
    this.dessinerEquipements(c, automate);
    this.dessinerCapteurs(c, automate);
    this.numeroterBlocs(c, l, h);
    if (automate) for (const t of automate.trains) this.dessinerTrain(c, t);
  }

  /** Repères des tronçons : maillons du lift, stators LSM, mâchoires de frein, quai, plateau. */
  dessinerEquipements(c, automate) {
    const { trace } = this;
    c.lineWidth = 1.4;
    for (const z of trace.zones) {
      if (z.t === 'libre' || z.t === 'transport' || z.t === 'eau' || z.t === 'motorise') continue;
      if (z.t === 'plateau') {
        const s = trace.ruptures.find((x) => x > z.s0 && x < z.s1);
        position(trace, s, p3);
        c.strokeStyle = this.theme.repere;
        c.beginPath();
        c.ellipse(this.px(p3[0], p3[1]), this.py(...p3), 9 * this.ech, 9 * this.ech * this.inclinaison, 0, 0, 7);
        c.stroke();
        continue;
      }
      const quai = z.t === 'gare' || z.t === 'debarquement';
      const ecart = { lift: 6, lsm: 3.2, frein: 4.5, gare: 1.2, debarquement: 1.2 }[z.t] * Math.max(1, 1.1 / this.ech);
      const demi = { lift: 3, lsm: 5, frein: 5, gare: 6, debarquement: 6 }[z.t];
      // Le lift défile quand la chaîne tourne.
      const phase = z.t === 'lift' && automate?.marche ? (automate.temps * (z.v ?? 2.4)) % ecart : 0;
      c.strokeStyle = quai ? this.theme.texte : this.theme.repere;
      c.globalAlpha = quai ? 0.55 : 0.8;
      c.beginPath();
      for (let s = z.s0 + phase; s < z.s1; s += ecart) {
        position(trace, s, p3);
        position(trace, s + 0.6, q3);
        const x = this.px(p3[0], p3[1]);
        const y = this.py(...p3);
        let dx = this.px(q3[0], q3[1]) - x;
        let dy = this.py(...q3) - y;
        const d = Math.hypot(dx, dy) || 1;
        dx = (dx / d) * demi; dy = (dy / d) * demi;
        if (z.t === 'lift') { // chevron dans le sens de la montée
          c.moveTo(x - dy - dx, y + dx - dy); c.lineTo(x, y); c.lineTo(x + dy - dx, y - dx - dy);
        } else {
          c.moveTo(x - dy, y + dx); c.lineTo(x + dy, y - dx);
        }
      }
      c.stroke();
      c.globalAlpha = 1;
    }
  }

  /** Un capteur à chaque limite de bloc ; il s'allume quand un train passe dessus. */
  dessinerCapteurs(c, automate) {
    if (!automate) return;
    const demi = automate.lt / 2;
    for (const b of this.trace.blocs) {
      const actif = automate.trains.some((t) => {
        const d = ((((t.s - b.s0) % this.trace.L) + this.trace.L * 1.5) % this.trace.L) - this.trace.L / 2;
        return Math.abs(d) < demi;
      });
      position(this.trace, b.s0, p3);
      const x = this.px(p3[0], p3[1]);
      const y = this.py(...p3);
      c.fillStyle = b.i === automate.defaut ? COULEURS.defaut : actif ? '#ffe14d' : '#4c6066';
      c.strokeStyle = '#0a1012';
      c.lineWidth = 1.5;
      c.beginPath(); c.rect(x - 3, y - 3, 6, 6); c.fill(); c.stroke();
    }
  }

  numeroterBlocs(c, l, h) {
    const dense = this.trace.blocs.length > 24;
    c.font = `${dense ? 9 : 11}px "B612 Mono", monospace`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = this.theme.texte;
    const cx = l / 2;
    const cy = h / 2;
    for (const b of this.trace.blocs) {
      const s = (b.s0 + b.s1) / 2;
      position(this.trace, s, p3);
      position(this.trace, s + 2, q3);
      const x = this.px(p3[0], p3[1]);
      const y = this.py(...p3);
      let nx = -(this.py(...q3) - y);
      let ny = this.px(q3[0], q3[1]) - x;
      const d = Math.hypot(nx, ny) || 1;
      // Le numéro se place du côté extérieur du dessin.
      const sens = nx * (x - cx) + ny * (y - cy) < 0 ? -1 : 1;
      nx = (nx / d) * sens * (dense ? 10 : 13); ny = (ny / d) * sens * (dense ? 10 : 13);
      const tx = Math.max(9, Math.min(l - 9, x + nx));
      const ty = Math.max(8, Math.min(h - 8, y + ny));
      if (this.theme.fond) {
        c.strokeStyle = this.theme.fond; c.lineWidth = 4; c.strokeText(b.i + 1, tx, ty);
      }
      c.fillText(b.i + 1, tx, ty);
    }
  }

  dessinerTrain(c, t) {
    const { voitures, longueurTrain, rondes } = this.att;
    const pasVoiture = longueurTrain / voitures;
    const demi = pasVoiture * 0.42;
    const large = Math.max(5, Math.min(9, 2.4 * this.ech));
    let mx = 0; let my = 0;
    const traits = [];
    for (let i = 0; i < voitures; i++) {
      const d = (i - (voitures - 1) / 2) * pasVoiture;
      if (rondes) {
        positionVoiture(this.trace, t.s, d, t.pivot, p3);
        traits.push([this.px(p3[0], p3[1]), this.py(...p3)]);
      } else {
        positionVoiture(this.trace, t.s, d - demi, t.pivot, p3);
        positionVoiture(this.trace, t.s, d + demi, t.pivot, q3);
        traits.push([this.px(p3[0], p3[1]), this.py(...p3), this.px(q3[0], q3[1]), this.py(...q3)]);
      }
    }
    c.lineCap = 'round';
    for (const [style, epaisseur] of [[this.theme.contour, large + 3], [this.theme.train, large]]) {
      c.strokeStyle = style; c.fillStyle = style; c.lineWidth = epaisseur;
      c.beginPath();
      for (const v of traits) {
        if (rondes) { c.moveTo(v[0], v[1]); c.lineTo(v[0] + 0.01, v[1]); } else { c.moveTo(v[0], v[1]); c.lineTo(v[2], v[3]); }
      }
      c.stroke();
    }
    if (rondes) { // une encoche montre l'orientation de la nacelle
      c.strokeStyle = '#d8232a'; c.lineWidth = 1.8;
      c.beginPath();
      const a = (t.angle * Math.PI) / 180;
      for (const v of traits) { c.moveTo(v[0], v[1]); c.lineTo(v[0] + Math.cos(a) * large * 0.6, v[1] + Math.sin(a) * large * 0.6); }
      c.stroke();
    }
    for (const v of traits) { mx += v[0] / voitures; my += v[1] / voitures; }
    c.font = '700 11px "B612 Mono", monospace';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffe14d'; c.strokeStyle = this.theme.contour; c.lineWidth = 4;
    c.strokeText(`T${t.no}`, mx, my - 15);
    c.fillText(`T${t.no}`, mx, my - 15);
    c.lineCap = 'butt';
  }
}

/** Profil en long : l'altitude tout au long du circuit, bloc par bloc. */
export class Profil {
  constructor(canvas, attraction, trace, theme = 'ecran') {
    this.canvas = canvas;
    this.att = attraction;
    this.trace = trace;
    this.theme = THEMES[theme];
    this.papier = theme === 'papier';
  }

  dessiner(automate) {
    const [l, h, c] = cadrer(this.canvas);
    if (l < 10 || h < 10) return;
    const { trace, theme } = this;
    const { X, Z, N, pas, boite } = trace;
    if (theme.fond) { c.fillStyle = theme.fond; c.fillRect(0, 0, l, h); } else c.clearRect(0, 0, l, h);
    const marge = 8;
    const haut = 14;
    const bas = h - (this.papier ? 16 : 15);
    const zBas = Math.min(0, boite.z0);
    const kx = (l - 2 * marge) / trace.L;
    const kz = (bas - haut) / Math.max(12, boite.z1 - zBas);
    const x = (s) => marge + s * kx;
    const y = (z) => bas - (z - zBas) * kz;

    c.strokeStyle = theme.support;
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(marge, y(0)); c.lineTo(l - marge, y(0)); c.stroke();
    c.textBaseline = 'alphabetic';
    c.textAlign = 'center';
    const dense = trace.blocs.length > 24;
    c.font = `${dense ? 8 : 10}px "B612 Mono", monospace`;
    const pasPx = Math.max(1, Math.floor(X.length / (l * 1.5)));
    for (const b of trace.blocs) {
      const couleur = automate ? COULEURS[automate.etatBloc(b.i)] : theme.trait;
      const i0 = Math.round(b.s0 / pas);
      const i1 = Math.min(N, Math.round(b.s1 / pas));
      c.beginPath();
      c.moveTo(x(b.s0), y(Z[i0]));
      for (let i = i0 + pasPx; i < i1; i += pasPx) c.lineTo(x(i * pas), y(Z[i]));
      c.lineTo(x(b.s1), y(Z[i1]));
      c.strokeStyle = couleur; c.lineWidth = theme.epaisseur * 0.75; c.stroke();
      c.lineTo(x(b.s1), y(zBas)); c.lineTo(x(b.s0), y(zBas)); c.closePath();
      c.globalAlpha = 0.16; c.fillStyle = couleur; c.fill(); c.globalAlpha = 1;
      c.strokeStyle = theme.support; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x(b.s0), haut - 6); c.lineTo(x(b.s0), bas + 3); c.stroke();
      if (!dense || b.i % 2 === 0) { c.fillStyle = theme.repere; c.fillText(b.i + 1, x((b.s0 + b.s1) / 2), h - 4); }
    }
    if (!automate) return;
    c.font = '700 9px "B612 Mono", monospace';
    for (const t of automate.trains) {
      const s = ((t.s % trace.L) + trace.L) % trace.L;
      const tx = x(s);
      const ty = y(Z[Math.min(N, Math.round(s / pas))]);
      c.fillStyle = theme.train; c.strokeStyle = theme.contour; c.lineWidth = 2;
      c.beginPath(); c.arc(tx, ty, 4.2, 0, 7); c.stroke(); c.fill();
      c.fillStyle = '#ffe14d';
      c.fillText(t.no, tx, Math.max(9, ty - 7));
    }
  }
}
