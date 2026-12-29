// Caméra du quai : le train vu de côté, les barrières, les harnais et les visiteurs qui montent.
import { cadrer } from './synoptique.js';
import { QUARTIERS } from '../donnees/parc.js';

const VETEMENTS = ['#c8553d', '#3d6f8e', '#e0a93b', '#5a7d4f', '#8a4f7d', '#d9d4c7', '#39424a', '#b5654a', '#4c8c8a'];
const PEAUX = ['#f0c9a4', '#d9a578', '#a9714b', '#7a4c31', '#f5d7bb'];

export class Camera {
  constructor(canvas, automate) {
    this.canvas = canvas;
    this.a = automate;
    const { att } = automate;
    this.att = att;
    this.teinte = QUARTIERS[att.quartier].couleur;
    // Places visibles : la moitié du train, l'autre est cachée derrière.
    this.parVoiture = Math.max(1, Math.min(6, Math.round(att.placesParTrain / att.voitures / 2)));
    this.nPlaces = this.parVoiture * att.voitures;
    this.sieges = Array.from({ length: this.nPlaces }, (_, i) => ({ p: 0, sortie: false, no: i * 7 + 3 }));
    const gare = automate.trace.zones.find((z) => z.t === 'gare');
    this.sQuai = gare.s1 - 0.6 - att.longueurTrain / 2;
    this.no = 0;
  }

  /** Fait avancer les visiteurs vers leur siège, ou vers la sortie. */
  animer(dt) {
    const q = this.a.quai;
    if (!q.train) { // le train est parti avec ses passagers : la rangée suivante se présente
      if (this.sieges.some((x) => x.p)) {
        this.no += 5;
        this.sieges.forEach((x, i) => { x.p = 0; x.sortie = false; x.no = i * 7 + 3 + this.no; });
      }
      return;
    }
    const descente = q.descente > 0 || (q.train.aBord && q.train.passagers > 0);
    const n = descente ? q.descente : q.montes;
    const cible = Math.round((n / q.places) * this.nPlaces);
    this.sieges.forEach((x, i) => {
      if (descente && i < cible) { x.p = 1; x.sortie = false; } else if (i < cible) { x.sortie = false; x.p = Math.min(1, x.p + dt * 1.6); } else if (x.p > 0) { x.sortie = true; x.p = Math.max(0, x.p - dt * 1.8); }
    });
  }

  dessiner(dt) {
    this.animer(dt);
    const [l, h, c] = cadrer(this.canvas);
    if (l < 10 || h < 10) return;
    const { a, att } = this;
    const ech = l / (att.longueurTrain * 1.55 + 2); // pixels par mètre
    const sol = h * 0.6; // bord du quai
    const u = Math.min(h / 118, 1.35); // taille des personnages
    this.dessinerDecor(c, l, h, sol, u);
    this.dessinerFile(c, l, sol, u, ech);
    this.dessinerBarrieres(c, l, sol, u);
    c.fillStyle = '#0000003a';
    c.fillRect(0, sol + 4 * u, l, h);
    this.dessinerVoie(c, l, h, sol, u);
    const L = a.trace.L;
    for (const t of a.trains) {
      const d = ((((t.s - this.sQuai) % L) + L * 1.5) % L) - L / 2;
      const cx = l / 2 + d * ech;
      const demi = (att.longueurTrain / 2 + 1) * ech;
      if (cx + demi < 0 || cx - demi > l) continue;
      this.dessinerTrain(c, t, cx, h, sol, u, ech);
    }
    // Mention de caméra, dans le coin.
    c.font = `${10}px "B612 Mono", monospace`;
    c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillStyle = '#ffffffb0';
    c.fillText('CAM 1 · QUAI', 8, 7);
  }

  dessinerDecor(c, l, h, sol, u) {
    c.fillStyle = '#2b3336';
    c.fillRect(0, 0, l, h);
    c.fillStyle = this.teinte;
    c.globalAlpha = 0.28;
    c.fillRect(0, 0, l, sol - 30 * u);
    c.globalAlpha = 0.5;
    c.fillRect(0, sol - 31 * u, l, 2);
    c.globalAlpha = 1;
    c.fillStyle = '#1b2224';
    const n = Math.max(3, Math.round(l / 130));
    for (let i = 0; i <= n; i++) c.fillRect((i * l) / n - 4, 0, 8, sol - 4 * u);
    c.fillStyle = '#6d7672'; // dalle du quai
    c.fillRect(0, sol - 12 * u, l, 16 * u);
    c.fillStyle = '#f6b60f';
    c.fillRect(0, sol + 1.5 * u, l, 2.5 * u);
  }

  /** Les prochains visiteurs, sur trois rangs derrière les barrières. */
  dessinerFile(c, l, sol, u, ech) {
    const total = Math.min(this.nPlaces * 3, Math.floor(this.a.quai.file));
    for (let rang = 2; rang >= 0; rang--) {
      for (let i = 0; i < this.nPlaces; i++) {
        if (rang * this.nPlaces + i >= total) continue;
        const x = this.xSiege(i, l / 2, ech) + (rang % 2 ? 5 : 0) + ((i * 13 + rang * 7) % 5) - 2;
        this.dessinerPersonne(c, x, sol - (9 + rang * 6) * u, u * (0.98 - rang * 0.07), i * 7 + 8 + this.no + rang * 11);
      }
    }
  }

  xSiege(i, cx, ech) {
    const { att } = this;
    const pas = (att.longueurTrain / att.voitures) * ech;
    const v = Math.floor(i / this.parVoiture);
    const j = i % this.parVoiture;
    const large = pas * 0.74;
    return cx + ((att.voitures - 1) / 2 - v) * pas + (this.parVoiture > 1 ? (0.5 - j / (this.parVoiture - 1)) * large * 0.72 : 0);
  }

  dessinerPersonne(c, x, y, u, no) {
    c.fillStyle = VETEMENTS[no % VETEMENTS.length];
    c.beginPath(); c.roundRect(x - 4 * u, y - 13 * u, 8 * u, 13 * u, 3 * u); c.fill();
    c.fillStyle = PEAUX[(no * 3) % PEAUX.length];
    c.beginPath(); c.arc(x, y - 16.5 * u, 3.6 * u, 0, 7); c.fill();
  }

  dessinerBarrieres(c, l, sol, u) {
    const o = this.a.quai.barrieres;
    const n = this.att.voitures * (this.parVoiture > 3 ? 3 : 1) + 2;
    const pas = l / n;
    const haut = 15 * u;
    const y = sol - 4 * u;
    c.lineWidth = o === 1 ? 3 : 2;
    c.strokeStyle = o === 1 ? COULEUR_OUVERT : o === 0 ? '#dfe5e3' : '#f2921d';
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const x = i * pas;
      c.moveTo(x, y); c.lineTo(x, y - haut);
      // Le portillon pivote : vu de côté, il se raccourcit en s'ouvrant.
      const long = pas * 0.9 * (1 - o);
      for (const k of [1, 0.62, 0.24]) { c.moveTo(x, y - haut * k); c.lineTo(x + long, y - haut * k); }
    }
    c.stroke();
  }

  dessinerVoie(c, l, h, sol, u) {
    if (this.att.vehicule === 'bateau') {
      const y = h - 17 * u;
      c.fillStyle = '#1d5a70';
      c.fillRect(0, y, l, h - y);
      c.strokeStyle = '#7fc4d6';
      c.globalAlpha = 0.5; c.lineWidth = 1.4;
      c.beginPath();
      const t = this.a.temps * 9;
      for (let x = -20 + (t % 22); x < l; x += 22) { c.moveTo(x, y + 6 * u); c.quadraticCurveTo(x + 5, y + 3 * u, x + 10, y + 6 * u); }
      c.stroke(); c.globalAlpha = 1;
    } else if (this.att.id !== 'arthur') {
      c.fillStyle = '#11181a'; c.fillRect(0, h - 9 * u, l, 9 * u);
      c.fillStyle = this.att.rail; c.fillRect(0, h - 9 * u, l, 3.5 * u);
      c.fillStyle = '#4c5558';
      for (let x = 6; x < l; x += 18) c.fillRect(x, h - 5.5 * u, 4, 5 * u);
    } else { // rail au-dessus du train
      c.fillStyle = this.att.rail; c.fillRect(0, 22 * u, l, 5 * u);
    }
  }

  dessinerTrain(c, t, cx, h, sol, u, ech) {
    const { att, a } = this;
    const q = a.quai;
    const quai = q.train === t;
    const pas = (att.longueurTrain / att.voitures) * ech;
    const large = pas * (att.voitures > 1 ? 0.86 : 0.98);
    const suspendu = att.id === 'arthur';
    const bas = suspendu ? h - 13 * u : h - 11 * u;
    const haut = bas - 17 * u; // rebord de la voiture
    const plein = quai ? null : Math.round((t.passagers / att.placesParTrain) * this.nPlaces);
    // 0 : harnais levés, 1 : baissés. Hors du quai, ils sont toujours verrouillés.
    const ferme = !att.harnais ? 0 : quai ? q.harnais : t.v < 0.1 && this.a.quai.separe && !t.aBord ? 0 : 1;

    for (let i = 0; i < this.nPlaces; i++) {
      const x = this.xSiege(i, cx, ech);
      const siege = this.sieges[i];
      const y = haut + 10 * u;
      if (quai) {
        if (siege.p > 0) {
          const k = siege.p * siege.p * (3 - 2 * siege.p);
          const depuis = siege.sortie ? y + 26 * u : sol - 9 * u;
          c.globalAlpha = siege.sortie ? k : 1;
          this.dessinerPersonne(c, x, depuis + (y - depuis) * k, u, siege.no);
          c.globalAlpha = 1;
        }
      } else if (i < plein) this.dessinerPersonne(c, x, y, u, i * 7 + t.no * 5);
      if (att.harnais) this.dessinerHarnais(c, x, haut, u, ferme, quai && q.siegeDefaut && Math.floor(((q.siegeDefaut - 1) / q.places) * this.nPlaces) === i);
    }

    for (let v = 0; v < att.voitures; v++) {
      const x = cx + ((att.voitures - 1) / 2 - v) * pas - large / 2;
      if (suspendu) {
        c.strokeStyle = '#9aa49a'; c.lineWidth = 3 * u;
        c.beginPath(); c.moveTo(x + large / 2, 26 * u); c.lineTo(x + large / 2, haut + 4 * u); c.stroke();
      }
      c.fillStyle = att.couleur;
      c.beginPath();
      if (att.vehicule === 'bateau') {
        c.moveTo(x - 4, haut); c.lineTo(x + large + 10, haut - 3 * u);
        c.quadraticCurveTo(x + large, bas + 4 * u, x + large - 14, bas + 4 * u);
        c.lineTo(x + 8, bas + 4 * u); c.quadraticCurveTo(x, bas, x - 4, haut);
      } else if (att.rondes) c.roundRect(x, haut, large, bas - haut, [3 * u, 3 * u, 9 * u, 9 * u]);
      else c.roundRect(x, haut, large, bas - haut, [2 * u, (v === 0 ? 10 : 2) * u, 3 * u, 3 * u]);
      c.fill();
      c.fillStyle = '#00000030';
      c.fillRect(x + 1, bas - 6 * u, large - 2, 3 * u);
      if (!suspendu && att.vehicule !== 'bateau') {
        c.fillStyle = '#20282a';
        for (const k of [0.22, 0.78]) { c.beginPath(); c.arc(x + large * k, bas + 1 * u, 3 * u, 0, 7); c.fill(); }
      }
    }
    // Témoin de verrouillage sur la voiture de tête.
    if (att.harnais) {
      const sur = quai ? q.harnaisSurs : ferme === 1;
      c.fillStyle = sur ? '#35d07a' : q.siegeDefaut && quai ? '#ff3b3b' : '#f2921d';
      c.beginPath(); c.arc(cx + ((att.voitures - 1) / 2) * pas + large * 0.3, haut + 5 * u, 2.6 * u, 0, 7); c.fill();
    }
    c.font = `700 ${11 * u}px "Barlow Condensed", sans-serif`;
    c.fillStyle = '#1b2224'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(t.no, cx - ((att.voitures - 1) / 2) * pas, haut + 7 * u);
  }

  /** Une barre qui bascule du dessus de la tête (ouverte) aux genoux (fermée). */
  dessinerHarnais(c, x, haut, u, ferme, defaut) {
    const ax = x - 6 * u;
    const ay = haut + 1 * u;
    const angle = -1.75 + ferme * 1.55;
    c.strokeStyle = defaut ? '#ff3b3b' : '#11181a';
    c.lineWidth = 2.6 * u;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(ax + Math.cos(angle) * 12 * u, ay + Math.sin(angle) * 12 * u);
    c.stroke();
    c.lineCap = 'butt';
  }
}

const COULEUR_OUVERT = '#35d07a';
