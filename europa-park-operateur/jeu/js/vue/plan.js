// Plan du parc : on déplace au doigt, on pince pour zoomer, on touche une attraction pour la choisir.
// Les circuits y sont à l'échelle, et leurs trains roulent vraiment.
import { ATTRACTIONS } from '../donnees/attractions.js';
import { QUARTIERS } from '../donnees/parc.js';
import { positionVoiture } from '../moteur/trace.js';
import { cadrer } from './synoptique.js';
import { MONDE, cellules, contour, eaux, places, parkings, chemins, batiments, implanter, semerDecor, stationnement, TEINTES_VOITURE } from './terrain.js';

const PROFONDEUR = 0.74; // écrasement vertical de la vue plongeante
const HAUTEUR = 0.85;
const ZOOM_MAX = 4;

const C = {
  champ: '#b9cf97', champ2: '#aec68b', parking: '#bfc0ba', parc: '#cfe0ae', allee: '#f2e8d3', bord: '#e0d2b4', route: '#d3d2ca', routeBord: '#bdbcb2',
  eau: '#8cc6da', rive: '#e7dcc0', arbre: ['#6f9c58', '#7fab62', '#5f8c4f', '#8bb06b'], mur: '#f6efe0', murOmbre: '#dfd5c0', plat: '#c8cbc7', halle: '#b4b9b8',
};

export class Plan {
  /** @param parc  Map id → { attraction, trace, automate } */
  constructor(canvas, parc, { choisir }) {
    this.canvas = canvas;
    this.parc = parc;
    this.choisir = choisir;
    this.cam = { x: -20, y: 20, zoom: 0 };
    this.but = null;
    this.choix = null;
    this.margeBas = 0; // place prise par le volet : en bas (hauteur) ou à droite (largeur)
    this.margeDroite = 0;
    this.cache = { canvas: document.createElement('canvas'), zoom: 0 };
    this.circuits = ATTRACTIONS.map((a) => this.preparerCircuit(a));
    this.objets = semerDecor();
    this.contour = new Path2D();
    contour.forEach(([x, y], i) => (i ? this.contour.lineTo(x, y * PROFONDEUR) : this.contour.moveTo(x, y * PROFONDEUR)));
    this.contour.closePath();
    this.ecouter();
  }

  // --- Préparation ----------------------------------------------------------------------------

  /** Coordonnées du plan (avant caméra) d'un point du circuit ; la troisième est son pied au sol. */
  projeter(p, sortie) {
    sortie[0] = p[0];
    sortie[1] = p[1] * PROFONDEUR - p[2] * HAUTEUR;
    sortie[2] = p[1] * PROFONDEUR;
    return sortie;
  }

  preparerCircuit(att) {
    const { trace } = this.parc.get(att.id);
    const k = { ...implanter(att, trace), pts: [] };
    for (let i = 0; i <= trace.N; i += 4) k.pts.push(this.projeter([trace.X[i], trace.Y[i], trace.Z[i]], [0, 0, 0]));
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
      if (!this.cam.zoom) this.cam.zoom = Math.max(this.zoomMin * 1.02, l / 640); // au premier affichage : le cœur du parc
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
    const visible = (p, marge = 10) => p.some((q) => q[0] > vue.x0 - marge && q[0] < vue.x1 + marge && q[1] * P > vue.y0 - marge && q[1] * P < vue.y1 + marge) || p.length > 40;
    const tracer = (p, fermer = true) => { p.forEach((q, i) => (i ? c.lineTo(q[0], q[1] * P) : c.moveTo(q[0], q[1] * P))); if (fermer) c.closePath(); };
    const remplir = (p, couleur) => { c.beginPath(); tracer(p); c.fillStyle = couleur; c.fill(); };
    c.fillStyle = C.champ;
    c.fillRect(vue.x0, vue.y0, vue.x1 - vue.x0, vue.y1 - vue.y0);
    c.fillStyle = C.champ2;
    for (let i = 0; i < 10; i++) c.fillRect(-900 + i * 190, -900, 95, 2600);

    c.save(); // le parc, teinté par quartier
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.clip(this.contour);
    c.fillStyle = C.parc;
    c.fillRect(MONDE.x0, MONDE.y0, MONDE.x1 - MONDE.x0, 1400);
    c.globalAlpha = 0.2;
    for (const q of cellules) remplir(q.poly, QUARTIERS[q.id].couleur);
    c.globalAlpha = 1;
    c.restore();
    c.strokeStyle = '#8fa870'; c.lineWidth = 2; c.stroke(this.contour);

    for (const p of parkings) remplir(p, C.parking);
    this.peindreVoitures(c, vue);
    for (const p of eaux) {
      if (!visible(p)) continue;
      c.beginPath(); tracer(p); c.strokeStyle = C.rive; c.lineWidth = 3; c.stroke(); c.fillStyle = C.eau; c.fill();
    }
    c.lineJoin = 'round'; c.lineCap = 'round';
    for (const [route, bord, fond] of [[true, C.routeBord, C.route], [false, C.bord, C.allee]]) {
      for (const passe of [0, 1]) {
        c.strokeStyle = passe ? fond : bord;
        for (const v of chemins) {
          if (v.route !== route || !visible(v.p)) continue;
          c.lineWidth = v.large + (passe ? 0 : 1.6);
          c.beginPath(); tracer(v.p, false); c.stroke();
        }
      }
      if (!route) for (const p of places) if (visible(p)) remplir(p, C.allee);
    }

    const file = [...this.objets.map((o) => ({ y: o.y, arbre: o })), ...batiments.map((b) => ({ y: b.bas, b }))].sort((a, b) => a.y - b.y);
    for (const { arbre: o, b } of file) {
      if (b) { if (visible(b.p, 24)) this.peindreBatiment(c, b); continue; }
      const y = o.y * P;
      if (o.x < vue.x0 - 20 || o.x > vue.x1 + 20 || y < vue.y0 - 20 || y > vue.y1 + 20) continue;
      c.fillStyle = '#4b6b3a40';
      c.beginPath(); c.ellipse(o.x + 1.5, y + 1, o.r, o.r * 0.5, 0, 0, 7); c.fill();
      c.fillStyle = C.arbre[o.ton];
      c.beginPath(); c.arc(o.x, y - o.r * 0.9, o.r, 0, 7); c.fill();
    }
    for (const k of this.circuits) this.peindreCircuit(c, k, zoom);
    this.nommerQuartiers(c, zoom);
  }

  /** Les voitures du parking, en petits rectangles. */
  peindreVoitures(c, vue) {
    for (const { x, y, a, ton } of stationnement()) {
      if (x < vue.x0 || x > vue.x1 || y * PROFONDEUR < vue.y0 || y * PROFONDEUR > vue.y1) continue;
      c.fillStyle = TEINTES_VOITURE[ton];
      const [l, p] = Math.abs(Math.cos(a)) > 0.7 ? [4, 1.7] : [1.8, 3.8];
      c.fillRect(x - l / 2, y * PROFONDEUR - p / 2, l, p * PROFONDEUR);
    }
  }

  /** Un bâtiment en volume : les murs tournés vers nous, puis le toit. */
  peindreBatiment(c, b) {
    const P = PROFONDEUR; const { p } = b; const dy = b.h * HAUTEUR;
    const n = p.length; const nom = b.nom ?? '';
    const verre = nom === 'blue fire Dome';
    const petit = b.t === 'pignon';
    const mur = verre ? '#7fb0cc' : petit || b.q === undefined ? C.mur : C.halle;
    const toit = verre ? '#5b95bd' : petit ? (QUARTIERS[b.q]?.toit ?? '#a5653f') : b.t === 'auvent' ? '#e8eef0' : b.t === 'rond' ? (QUARTIERS[b.q]?.toit ?? C.plat) : C.plat;
    c.fillStyle = '#4b5b3a2e'; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0] + 2, q[1] * P + 1.5) : c.moveTo(q[0] + 2, q[1] * P + 1.5))); c.fill();
    if (b.t !== 'auvent') {
      for (let i = 0; i < n; i++) {
        const a = p[i]; const d = p[(i + 1) % n];
        if (d[0] >= a[0]) continue; // mur tourné vers le nord : caché
        c.fillStyle = Math.abs(d[1] - a[1]) > Math.abs(d[0] - a[0]) ? C.murOmbre : mur;
        c.beginPath(); c.moveTo(a[0], a[1] * P); c.lineTo(d[0], d[1] * P); c.lineTo(d[0], d[1] * P - dy); c.lineTo(a[0], a[1] * P - dy); c.fill();
      }
    }
    const haut = (q, z = 0) => [q[0], q[1] * P - dy - z * HAUTEUR];
    const face = (couleur, ...q) => { c.fillStyle = couleur; c.beginPath(); q.forEach((r, i) => (i ? c.lineTo(...r) : c.moveTo(...r))); c.closePath(); c.fill(); };
    if (petit) { // deux pans, faîte parallèle au grand côté
      const f = Math.min(4, Math.hypot(p[1][0] - p[2][0], p[1][1] - p[2][1]) * 0.32);
      const m0 = haut([(p[0][0] + p[3][0]) / 2, (p[0][1] + p[3][1]) / 2], f); const m1 = haut([(p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2], f);
      face(toit, haut(p[0]), haut(p[1]), m1, m0);
      face(toit, haut(p[3]), haut(p[2]), m1, m0);
      c.fillStyle = '#00000018'; const s = p[0][1] + p[1][1] < p[2][1] + p[3][1]; c.beginPath(); (s ? [haut(p[0]), haut(p[1]), m1, m0] : [haut(p[3]), haut(p[2]), m1, m0]).forEach((r, i) => (i ? c.lineTo(...r) : c.moveTo(...r))); c.fill();
      return;
    }
    face(toit, ...p.map((q) => haut(q)));
    c.strokeStyle = '#00000020'; c.lineWidth = 0.6; c.stroke();
    if (b.t === 'rond') { const o = haut([b.x, b.y], Math.min(7, b.h * 0.5)); p.forEach((q, i) => { const d = p[(i + 1) % n]; face(d[0] < q[0] ? toit : '#00000014', haut(q), haut(d), o); }); }
  }

  peindreCircuit(c, k, zoom) {
    const { pts, att } = k;
    const trait = Math.max(1.3, 2.2 / Math.sqrt(zoom));
    const chemin = (j) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[j]) : c.moveTo(p[0], p[j]))); };
    c.lineJoin = 'round'; c.lineCap = 'round';
    chemin(2); c.strokeStyle = '#3d4a3030'; c.lineWidth = 2.6; c.stroke(); // ombre
    for (const z of k.trace.zones) { // canaux
      if (z.t !== 'eau') continue;
      c.beginPath();
      for (let s = z.s0; ; s = Math.min(z.s1, s + 2)) {
        const p = pts[Math.min(pts.length - 1, Math.round(s / k.trace.pas / 4))];
        if (s === z.s0) c.moveTo(p[0], p[2]); else c.lineTo(p[0], p[2]);
        if (s >= z.s1) break;
      }
      c.strokeStyle = C.eau; c.lineWidth = 5; c.stroke();
    }
    const bois = att.id === 'wodan';
    c.strokeStyle = bois ? '#b0a08a' : '#8d968a'; // poteaux
    c.lineWidth = bois ? 0.7 : 0.6;
    c.beginPath();
    const pas = bois ? 2 : 5;
    for (let i = 0; i < pts.length; i += pas) {
      if (pts[i][2] - pts[i][1] < 3) continue;
      c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[i][0], pts[i][2]);
    }
    c.stroke();
    chemin(1); c.strokeStyle = '#ffffff90'; c.lineWidth = trait + 1.4; c.stroke();
    chemin(1); c.strokeStyle = att.rail; c.lineWidth = trait; c.stroke();
    for (const [x, y, r, h] of att.tours ?? []) { // tours de verre d'Euro-Mir
      const Y = y * PROFONDEUR; const H = h * HAUTEUR;
      const g = c.createLinearGradient(x - r, 0, x + r, 0);
      g.addColorStop(0, '#6f93b5'); g.addColorStop(0.4, '#d6e8f2'); g.addColorStop(1, '#5f82a3');
      c.fillStyle = g; c.beginPath(); c.roundRect(x - r, Y - H, 2 * r, H + r * 0.4, [2, 2, r, r]); c.fill();
      c.fillStyle = '#e4edf2'; c.beginPath(); c.ellipse(x, Y - H, r, r * PROFONDEUR, 0, 0, 7); c.fill();
    }
    if (att.sphere) this.peindreDome(c, k);
  }

  peindreDome(c, k) {
    const s = k.att.sphere;
    const p = this.projeter([s.x, s.y, s.z], [0, 0, 0]);
    const { r } = s;
    const g = c.createRadialGradient(p[0] - r * 0.35, p[1] - r * 0.45, r * 0.1, p[0], p[1], r);
    g.addColorStop(0, '#ffffffe8'); g.addColorStop(0.6, '#cfd8ddd8'); g.addColorStop(1, '#93a3add0');
    c.fillStyle = g;
    c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill();
    c.strokeStyle = '#7f909a90'; c.lineWidth = 0.4;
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
      const [x, y] = q.nomEn;
      const nom = q.nom.toUpperCase();
      const ty = y * PROFONDEUR;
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
      c.globalAlpha = k.att.sphere || k.att.id === 'batavia' ? 0.6 : 1;
      c.beginPath();
      for (const t of automate.trains) {
        const demi = k.att.longueurTrain * 0.45;
        for (const [d0, d1] of [[-demi, 0], [0, demi]]) {
          this.projeter(positionVoiture(k.trace, t.s, d0, t.pivot, p), a);
          this.projeter(positionVoiture(k.trace, t.s, d1, t.pivot, p), b);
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
      // Deux étiquettes ne se recouvrent pas : au-dessus du circuit, sinon dessous, sinon à droite ou à gauche.
      const milieu = (this.sy(k.haut) + this.sy(k.bas) - h) / 2;
      const places = [[e.x, e.y], [e.x, this.sy(k.bas) + 6], [this.sx(k.droite) + 6, milieu], [this.sx(k.gauche) - l - 6, milieu], [e.x, milieu]];
      const pris = ([x, y]) => poses.some((p) => x < p.x + p.l + 4 && p.x < x + l + 4 && y < p.y + p.h + 3 && p.y < y + h + 3);
      const cache = ([x, y]) => this.circuits.some((q) => q !== k && x < this.sx(q.droite) && this.sx(q.gauche) < x + l && y < this.sy(q.bas) && this.sy(q.haut) < y + h);
      const libres = places.filter((q) => !pris(q));
      [e.x, e.y] = libres[0] === places[0] ? places[0] : libres.find((q) => !cache(q)) ?? libres[0] ?? places[0];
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
