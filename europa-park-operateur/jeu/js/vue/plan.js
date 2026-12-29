// Plan du parc : on déplace au doigt, on pince pour zoomer, on touche une attraction pour la choisir.
// Les circuits y sont à l'échelle, et leurs trains roulent vraiment.
import { ATTRACTIONS } from '../donnees/attractions.js';
import { QUARTIERS, LACS } from '../donnees/parc.js';
import { positionVoiture } from '../moteur/trace.js';
import { cadrer } from './synoptique.js';
import { cellules, contour, implanter, semerDecor, PARKINGS } from './terrain.js';

const PROFONDEUR = 0.74; // écrasement vertical de la vue plongeante
const HAUTEUR = 0.85;
const MONDE = { x0: -60, x1: 1260, y0: -70, y1: 900 };
const ZOOM_MAX = 3.2;

const C = {
  champ: '#b9cf97', champ2: '#aec68b', parking: '#c9c8bf', parc: '#cfe0ae', allee: '#f2e8d3', bord: '#e0d2b4',
  eau: '#8cc6da', rive: '#e7dcc0', arbre: ['#6f9c58', '#7fab62', '#5f8c4f', '#8bb06b'], mur: '#f6efe0', murOmbre: '#dfd5c0',
};

export class Plan {
  /** @param parc  Map id → { attraction, trace, automate } */
  constructor(canvas, parc, { choisir }) {
    this.canvas = canvas;
    this.parc = parc;
    this.choisir = choisir;
    this.cam = { x: 600, y: 330, zoom: 0 };
    this.but = null;
    this.choix = null;
    this.margeBas = 0; // place prise par le volet : en bas (hauteur) ou à droite (largeur)
    this.margeDroite = 0;
    this.cache = { canvas: document.createElement('canvas'), zoom: 0 };
    this.circuits = ATTRACTIONS.map((a) => this.preparerCircuit(a));
    this.objets = semerDecor(this.circuits);
    this.contour = new Path2D();
    contour.forEach(([x, y], i) => (i ? this.contour.lineTo(x, y * PROFONDEUR) : this.contour.moveTo(x, y * PROFONDEUR)));
    this.contour.closePath();
    this.ecouter();
  }

  // --- Préparation ----------------------------------------------------------------------------

  /** Coordonnées du plan (avant caméra) d'un point du circuit. */
  projeter(k, p, sortie) {
    const x = (p[0] - k.cx) * k.ech; const y = (p[1] - k.cy) * k.ech;
    sortie[0] = k.x + x * k.cos - y * k.sin;
    const yy = k.y + x * k.sin + y * k.cos;
    sortie[1] = yy * PROFONDEUR - p[2] * k.ech * HAUTEUR;
    sortie[2] = yy * PROFONDEUR;
    return sortie;
  }

  preparerCircuit(att) {
    const { trace } = this.parc.get(att.id);
    const k = { ...implanter(att, trace), pts: [] };
    for (let i = 0; i <= trace.N; i += 4) k.pts.push(this.projeter(k, [trace.X[i], trace.Y[i], trace.Z[i]], [0, 0, 0]));
    k.pts.push(k.pts[0]);
    k.haut = Math.min(...k.pts.map((p) => p[1]));
    k.bas = Math.max(...k.pts.map((p) => p[2]));
    k.gauche = Math.min(...k.pts.map((p) => p[0]));
    k.droite = Math.max(...k.pts.map((p) => p[0]));
    k.milieu = [(k.gauche + k.droite) / 2, (k.haut + k.bas) / 2];
    return k;
  }

  // --- Gestes ---------------------------------------------------------------------------------

  ecouter() {
    const doigts = new Map();
    let bouge = 0;
    let ecart = 0;
    const el = this.canvas;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      doigts.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (doigts.size === 1) bouge = 0;
      ecart = 0;
      this.but = null;
    });
    el.addEventListener('pointermove', (e) => {
      const avant = doigts.get(e.pointerId);
      if (!avant) return;
      const [dx, dy] = [e.offsetX - avant[0], e.offsetY - avant[1]];
      doigts.set(e.pointerId, [e.offsetX, e.offsetY]);
      bouge += Math.abs(dx) + Math.abs(dy);
      this.cam.x -= dx / this.cam.zoom / doigts.size;
      this.cam.y -= dy / this.cam.zoom / doigts.size;
      if (doigts.size === 2) {
        const [a, b] = [...doigts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (ecart) this.zoomer(d / ecart, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        ecart = d;
        bouge += 20;
      }
      this.borner();
    });
    const fin = (e) => {
      if (!doigts.delete(e.pointerId)) return;
      ecart = 0;
      if (e.type === 'pointerup' && bouge < 12) this.toucher(e.offsetX, e.offsetY);
    };
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
    el.addEventListener('wheel', (e) => { this.but = null; this.zoomer(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); this.borner(); e.preventDefault(); }, { passive: false });
  }

  zoomer(facteur, x, y) {
    const z = Math.max(this.zoomMin, Math.min(ZOOM_MAX, this.cam.zoom * facteur));
    const wx = this.cam.x + (x - this.l / 2) / this.cam.zoom;
    const wy = this.cam.y + (y - this.h / 2) / this.cam.zoom;
    this.cam.x = wx - (x - this.l / 2) / z;
    this.cam.y = wy - (y - this.h / 2) / z;
    this.cam.zoom = z;
  }

  borner() {
    const lx = this.l / 2 / this.cam.zoom;
    const ly = this.h / 2 / this.cam.zoom;
    const entre = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
    // On peut dépasser un peu, pour dégager ce que cachent les barres du haut, du bas et le volet.
    const px = 1 / this.cam.zoom;
    this.cam.x = entre(this.cam.x, MONDE.x0 + lx, MONDE.x1 - lx + this.margeDroite * px);
    this.cam.y = entre(this.cam.y, MONDE.y0 * PROFONDEUR + ly - 60 * px, MONDE.y1 * PROFONDEUR - ly + (this.margeBas + 60) * px);
  }

  toucher(x, y) {
    let choix = null;
    let mieux = 1e9;
    for (const k of this.circuits) {
      const e = k.etiquette;
      if (e && x > e.x - 6 && x < e.x + e.l + 6 && y > e.y - 8 && y < e.y + e.h + 8) { choix = k; mieux = 0; break; }
      for (let i = 0; i < k.pts.length; i += 3) {
        const d = Math.hypot(this.sx(k.pts[i][0]) - x, this.sy(k.pts[i][1]) - y);
        if (d < mieux && d < 26) { mieux = d; choix = k; }
      }
    }
    this.choisir(choix ? choix.att.id : null);
  }

  /** Amène la caméra sur une ou plusieurs attractions. */
  viser(ids) {
    const ks = this.circuits.filter((k) => ids.includes(k.att.id));
    const x0 = Math.min(...ks.map((k) => k.gauche)); const x1 = Math.max(...ks.map((k) => k.droite));
    const y0 = Math.min(...ks.map((k) => k.haut)); const y1 = Math.max(...ks.map((k) => k.bas));
    const libre = this.h - this.margeBas - 150;
    const zoom = Math.max(this.zoomMin, Math.min(2.4, ((this.l - this.margeDroite) * 0.84) / (x1 - x0), (libre * 0.8) / (y1 - y0)));
    this.but = { x: (x0 + x1) / 2 + this.margeDroite / 2 / zoom, y: (y0 + y1) / 2 + (this.margeBas - 10) / 2 / zoom, zoom };
  }

  // --- Dessin ---------------------------------------------------------------------------------

  sx(x) { return (x - this.cam.x) * this.cam.zoom + this.l / 2; }

  sy(y) { return (y - this.cam.y) * this.cam.zoom + this.h / 2; }

  dessiner(dt) {
    const [l, h, c] = cadrer(this.canvas);
    if (l < 10 || h < 10) return;
    if (l !== this.l || h !== this.h) {
      this.l = l; this.h = h;
      // En hauteur, on laisse voir la campagne autour du parc plutôt que de n'en montrer qu'un quart.
      this.zoomMin = Math.max(l / (MONDE.x1 - MONDE.x0), h / ((MONDE.y1 - MONDE.y0) * PROFONDEUR) / (h > l ? 1.5 : 1));
      if (!this.cam.zoom) this.cam.zoom = this.zoomMin * 1.02;
      this.cam.zoom = Math.max(this.zoomMin, this.cam.zoom);
      this.borner();
      this.cache.zoom = 0;
    }
    if (this.but) {
      const k = 1 - Math.exp(-dt * 6);
      this.cam.x += (this.but.x - this.cam.x) * k;
      this.cam.y += (this.but.y - this.cam.y) * k;
      this.cam.zoom *= (this.but.zoom / this.cam.zoom) ** k;
      this.borner();
      if (Math.abs(this.but.x - this.cam.x) + Math.abs(this.but.y - this.cam.y) < 0.5) this.but = null;
    }
    this.poserFond(c, l, h);
    this.dessinerTrains(c);
    this.dessinerEtiquettes(c);
  }

  /** Le décor est peint une fois un peu plus large que l'écran, puis simplement déplacé. */
  poserFond(c, l, h) {
    const k = this.cache;
    const { x, y, zoom } = this.cam;
    const r = this.canvas.width / l;
    const lm = l / 2 / zoom; const hm = h / 2 / zoom;
    const dedans = k.zoom && x - lm >= k.x0 - 1 && x + lm <= k.x1 + 1 && y - hm >= k.y0 - 1 && y + hm <= k.y1 + 1;
    const rapport = k.zoom ? zoom / k.zoom : 9;
    const stable = !this.but && Math.abs(rapport - 1) < 0.001;
    this.immobile = this.dernierZoom === zoom ? (this.immobile || 0) + 1 : 0;
    this.dernierZoom = zoom;
    if (!dedans || rapport > 1.6 || rapport < 0.6 || (!stable && this.immobile > 5)) {
      const marge = 0.22;
      k.x0 = x - lm * (1 + marge * 2); k.x1 = x + lm * (1 + marge * 2);
      k.y0 = y - hm * (1 + marge * 2); k.y1 = y + hm * (1 + marge * 2);
      k.zoom = zoom;
      k.canvas.width = Math.round((k.x1 - k.x0) * zoom * r);
      k.canvas.height = Math.round((k.y1 - k.y0) * zoom * r);
      const f = k.canvas.getContext('2d');
      f.setTransform(zoom * r, 0, 0, zoom * r, -k.x0 * zoom * r, -k.y0 * zoom * r);
      this.peindre(f, zoom, k);
    }
    c.drawImage(k.canvas, this.sx(k.x0), this.sy(k.y0), (k.x1 - k.x0) * zoom, (k.y1 - k.y0) * zoom);
  }

  peindre(c, zoom, vue) {
    const P = PROFONDEUR;
    c.fillStyle = C.champ;
    c.fillRect(vue.x0, vue.y0, vue.x1 - vue.x0, vue.y1 - vue.y0);
    c.fillStyle = C.champ2;
    for (let i = 0; i < 9; i++) c.fillRect(-300 + i * 190, -900, 95, 2600);
    c.fillStyle = C.parking; // parkings, au nord, le long de Silver Star
    for (const [x, y, w, h] of PARKINGS) {
      c.beginPath(); c.roundRect(x, y * P, w, h * P, 5); c.fill();
      c.fillStyle = '#e8e6dc';
      for (let i = 8; i < w - 6; i += 7) for (const j of [6, 20, 32]) if ((i * 7 + j) % 5) c.fillRect(x + i, (y + j) * P, 4.4, 4);
      c.fillStyle = C.parking;
    }

    c.save();
    c.lineJoin = 'round';
    c.strokeStyle = C.bord; c.lineWidth = 9; c.stroke(this.contour);
    c.clip(this.contour);
    c.fillStyle = C.parc;
    c.fillRect(-100, -100, 1500, 1200);
    for (const q of cellules) {
      c.beginPath();
      q.poly.forEach((p, i) => (i ? c.lineTo(p[0], p[1] * P) : c.moveTo(p[0], p[1] * P)));
      c.closePath();
      c.globalAlpha = 0.2; c.fillStyle = QUARTIERS[q.id].couleur; c.fill(); c.globalAlpha = 1;
    }
    c.lineCap = 'round';
    for (const [style, large] of [[C.bord, 17], [C.allee, 13]]) { // allées entre quartiers
      c.strokeStyle = style; c.lineWidth = large;
      c.beginPath();
      for (const q of cellules) {
        q.poly.forEach((p, i) => {
          if (!p[2] || p[2] === q.id) return;
          const s = q.poly[(i + 1) % q.poly.length];
          c.moveTo(p[0], p[1] * P); c.lineTo(s[0], s[1] * P);
        });
      }
      c.stroke();
    }
    for (const [x, y, rx, ry] of LACS) {
      c.beginPath(); c.ellipse(x, y * P, rx + 3, (ry + 4) * P, 0.08, 0, 7); c.fillStyle = C.rive; c.fill();
      c.beginPath(); c.ellipse(x, y * P, rx, ry * P, 0.08, 0, 7); c.fillStyle = C.eau; c.fill();
    }
    c.restore();
    c.strokeStyle = '#8fa870'; c.lineWidth = 2; c.stroke(this.contour);

    for (const o of this.objets) {
      const y = o.y * P;
      if (o.x < vue.x0 - 20 || o.x > vue.x1 + 20 || y < vue.y0 - 20 || y > vue.y1 + 20) continue;
      if (o.t === 'arbre') {
        c.fillStyle = '#4b6b3a40';
        c.beginPath(); c.ellipse(o.x + 1.5, y + 1, o.r, o.r * 0.5, 0, 0, 7); c.fill();
        c.fillStyle = C.arbre[o.ton];
        c.beginPath(); c.arc(o.x, y - o.r * 0.9, o.r, 0, 7); c.fill();
      } else this.peindreMaison(c, o, y);
    }
    for (const k of this.circuits) this.peindreCircuit(c, k, zoom);
    this.nommerQuartiers(c, zoom);
  }

  peindreMaison(c, o, y) {
    const { x, l, h } = o;
    c.fillStyle = '#4b5b3a33'; c.fillRect(x - l / 2 + 2, y - 1, l + 3, 4);
    c.fillStyle = C.mur; c.fillRect(x - l / 2, y - h, l, h);
    c.fillStyle = C.murOmbre; c.fillRect(x - l / 2, y - 2, l, 2);
    c.fillStyle = o.toit;
    c.beginPath();
    c.moveTo(x - l / 2 - 1.5, y - h + 0.5); c.lineTo(x - l / 2 + 2.5, y - h - 6); c.lineTo(x + l / 2 - 2.5, y - h - 6); c.lineTo(x + l / 2 + 1.5, y - h + 0.5);
    c.fill();
  }

  peindreCircuit(c, k, zoom) {
    const { pts, att } = k;
    const trait = Math.max(1.5, 2.2 / Math.sqrt(zoom));
    const chemin = (j) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[j]) : c.moveTo(p[0], p[j]))); };
    c.lineJoin = 'round'; c.lineCap = 'round';
    if (k.halle) { // le bâtiment des Pirates, toit ouvert sur le canal
      c.fillStyle = '#8f4a34'; c.beginPath(); c.roundRect(k.gauche - 9, k.haut - 12, k.droite - k.gauche + 18, k.bas - k.haut + 26, 4); c.fill();
      c.fillStyle = '#5e463b'; c.beginPath(); c.roundRect(k.gauche - 5, k.haut - 8, k.droite - k.gauche + 10, k.bas - k.haut + 16, 3); c.fill();
    }
    chemin(2); c.strokeStyle = '#3d4a3038'; c.lineWidth = 3; c.stroke(); // ombre
    for (const z of k.trace.zones) { // canaux
      if (z.t !== 'eau') continue;
      c.beginPath();
      for (let s = z.s0; ; s = Math.min(z.s1, s + 2)) {
        const p = pts[Math.min(pts.length - 1, Math.round(s / k.trace.pas / 4))];
        if (s === z.s0) c.moveTo(p[0], p[2]); else c.lineTo(p[0], p[2]);
        if (s >= z.s1) break;
      }
      c.strokeStyle = C.rive; c.lineWidth = 11; c.stroke();
      c.strokeStyle = C.eau; c.lineWidth = 8; c.stroke();
    }
    c.strokeStyle = att.id === 'wodan' ? '#b08a5a' : '#8d968a'; // poteaux
    c.lineWidth = att.id === 'wodan' ? 0.9 : 0.8;
    c.beginPath();
    const pas = att.id === 'wodan' ? 2 : 6;
    for (let i = 0; i < pts.length; i += pas) {
      if (pts[i][2] - pts[i][1] < 3) continue;
      c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i][0], pts[i][2]);
    }
    c.stroke();
    if (k.tour) { // tours en miroir d'Euro-Mir
      for (const [x, y, h] of [[-16, 6, 52], [26, 12, 40], [44, -8, 34]]) {
        const X = k.x + x; const Y = (k.y + y) * PROFONDEUR;
        const g = c.createLinearGradient(X - 9, 0, X + 9, 0);
        g.addColorStop(0, '#8fa3b5'); g.addColorStop(0.45, '#e4edf2'); g.addColorStop(1, '#7c90a3');
        c.fillStyle = g; c.beginPath(); c.roundRect(X - 9, Y - h, 18, h, 6); c.fill();
      }
    }
    chemin(1); c.strokeStyle = '#ffffffa0'; c.lineWidth = trait + 1.6; c.stroke();
    chemin(1); c.strokeStyle = att.rail; c.lineWidth = trait; c.stroke();
    if (k.dome) this.peindreDome(c, k);
  }

  peindreDome(c, k) {
    const s = k.att.sphere;
    const p = this.projeter(k, [s.x, s.y, s.z], [0, 0, 0]);
    const r = s.r * k.trace.echelle * k.ech * 0.92;
    const g = c.createRadialGradient(p[0] - r * 0.35, p[1] - r * 0.45, r * 0.1, p[0], p[1], r);
    g.addColorStop(0, '#ffffffe8'); g.addColorStop(0.6, '#cfd8ddd0'); g.addColorStop(1, '#93a3adc8');
    c.fillStyle = g;
    c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill();
    c.strokeStyle = '#7f909a90'; c.lineWidth = 0.6;
    for (const a of [0.25, 0.62, 0.92]) { c.beginPath(); c.ellipse(p[0], p[1], r * a, r, 0, 0, 7); c.stroke(); }
    for (const a of [-0.6, -0.2, 0.2, 0.6]) {
      const w = Math.sqrt(1 - a * a) * r;
      c.beginPath(); c.ellipse(p[0], p[1] + r * a, w, w * 0.22, 0, 0, Math.PI); c.stroke();
    }
  }

  nommerQuartiers(c, zoom) {
    const taille = Math.max(9, 11.5 / Math.sqrt(zoom));
    c.font = `600 ${taille}px "Barlow Condensed", sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round';
    for (const [, q] of Object.entries(QUARTIERS)) {
      const [x, y] = q.etiquette ?? q.graines[q.graines.length - 1];
      const nom = q.nom.toUpperCase();
      const ty = (y + (q.graines.length > 1 ? 46 : 52)) * PROFONDEUR;
      c.strokeStyle = '#eef4dfd8'; c.lineWidth = 3; c.strokeText(nom, x, ty);
      c.fillStyle = '#4a5a3a'; c.fillText(nom, x, ty);
    }
  }

  dessinerTrains(c) {
    const p = [0, 0, 0]; const a = [0, 0, 0]; const b = [0, 0, 0];
    const large = Math.max(2.4, Math.min(6, 2.6 * this.cam.zoom));
    c.lineCap = 'round';
    for (const k of this.circuits) {
      if (this.sx(k.droite) < 0 || this.sx(k.gauche) > this.l || this.sy(k.bas) < 0 || this.sy(k.haut) > this.h) continue;
      const { automate } = this.parc.get(k.att.id);
      c.globalAlpha = k.dome ? 0.45 : 1;
      c.beginPath();
      for (const t of automate.trains) {
        const demi = k.att.longueurTrain * 0.45;
        for (const [d0, d1] of [[-demi, 0], [0, demi]]) {
          this.projeter(k, positionVoiture(k.trace, t.s, d0, t.pivot, p), a);
          this.projeter(k, positionVoiture(k.trace, t.s, d1, t.pivot, p), b);
          c.moveTo(this.sx(a[0]), this.sy(a[1])); c.lineTo(this.sx(b[0]), this.sy(b[1]));
        }
      }
      c.strokeStyle = '#20302c'; c.lineWidth = large + 2.2; c.stroke();
      c.strokeStyle = k.att.couleur; c.lineWidth = large; c.stroke();
      c.globalAlpha = 1;
    }
  }

  dessinerEtiquettes(c) {
    c.textBaseline = 'middle'; c.textAlign = 'left';
    const poses = [];
    const ordre = [...this.circuits].sort((a, b) => (b.att.id === this.choix) - (a.att.id === this.choix));
    for (const k of ordre) {
      const choisi = k.att.id === this.choix;
      c.font = `600 ${choisi ? 17 : 15}px "Barlow Condensed", sans-serif`;
      const nom = k.att.nomCourt ?? k.att.nom;
      const l = c.measureText(nom).width + 28;
      const h = choisi ? 30 : 25;
      const e = { x: this.sx(k.milieu[0]) - l / 2, y: this.sy(k.haut) - h - 8, l, h };
      // Deux étiquettes ne se recouvrent pas : la seconde descend sous son circuit.
      if (poses.some((p) => e.x < p.x + p.l + 4 && p.x < e.x + e.l + 4 && e.y < p.y + p.h + 3 && p.y < e.y + e.h + 3)) e.y = this.sy(k.bas) + 6;
      k.etiquette = e;
      poses.push(e);
      c.fillStyle = '#1d252830';
      c.beginPath(); c.roundRect(e.x, e.y + 2, l, h, 4); c.fill();
      c.fillStyle = choisi ? '#1d2528' : '#ffffff';
      c.beginPath(); c.roundRect(e.x, e.y, l, h, 4); c.fill();
      c.fillStyle = QUARTIERS[k.att.quartier].couleur;
      c.beginPath(); c.arc(e.x + 13, e.y + h / 2, 5, 0, 7); c.fill();
      c.fillStyle = choisi ? '#ffffff' : '#1d2528';
      c.fillText(nom, e.x + 22, e.y + h / 2 + 0.5);
    }
  }
}
