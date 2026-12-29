// Le décor propre à chaque attraction. Tout est inventé d'après le thème : ce ne sont pas les vraies scènes.
//
//  sol          altitude du sol, retirée de toutes les hauteurs
//  preparer     déclare salles, tunnels et lampes (la lumière de la voie en dépend)
//  batir        pose les volumes
import { Modele, alea } from './geo.js';
import {
  outiller, salle, tunnel, neons, lampesNeons, rocher, plateaux, flamme, geyser, eclairs, etoiles, repereEn, decaler, reserver, jalons,
} from './blocs-decor.js';
import { texturePeinte } from './matieres.js';
import { Mesh, PlaneGeometry, MeshBasicMaterial, InstancedMesh, Matrix4, Color, Quaternion, Vector3 } from '../../../lib/three.js';
import { PARKINGS } from '../terrain.js';

export function decorDe(att) {
  const d = DECORS[att.id];
  return {
    ...d,
    preparer(ctx) { outiller(ctx); d.preparer?.(ctx); },
    interieur: d.preparer ? (x, y, z, s, ctx) => ctx.dedans(x, y, z, s) : null,
    batir(ctx) { ctx.tunnels = []; d.batir(ctx); ctx.peint.cuire(ctx.lampes, d.ambiante ?? '#1a1c20'); },
  };
}

const u = (z, k) => z.s0 + (z.s1 - z.s0) * k;

/** Salle définie dans les coordonnées du fichier de données. */
function rect(ctx, x0, x1, y0, y1, h) {
  const [a, c] = ctx.pt(x0, y0); const [b, d] = ctx.pt(x1, y1);
  const q = { x0: a, x1: b, z0: c, z1: d, h };
  ctx.salles.push(q);
  return q;
}

const DECORS = {
  // ------------------------------------------------------------------------------------------------ Voltron
  voltron: {
    ambiante: '#82869a',
    preparer(ctx) {
      this.labo = rect(ctx, -48, -2, -6, 26, 12);
      const l = ctx.zone('Lancement 1');
      this.bobines = [[0.2, -1], [0.38, 1], [0.6, -1], [0.82, 1]].map(([k, c]) => ctx.aCote('Laboratoire de Tesla', k, c, 6.2));
      for (const b of this.bobines) ctx.lampe(b.x, 6.4, b.z, '#8fb8ff', 2.6, 6);
      ctx.lampe(...[ctx.pt(-25, 3)].map(([x, z]) => [x, 9, z])[0], '#ff9a5a', 1.4, 8);
      ctx.lampe(...[ctx.pt(-10, 2)].map(([x, z]) => [x, 9, z])[0], '#ff9a5a', 1.2, 8);
      reserver(ctx, l.s0, u(l, 0.62));
      lampesNeons(ctx, l.s0, u(l, 0.62), 4, ['#5fc8ff', '#7f9cff'], 1.6);
    },
    batir(ctx) {
      const { m, peint, lueur } = ctx;
      salle(ctx, { ...this.labo, mur: '#b9a88c', toit: '#9c4f38', dedans: '#8a6a52', sol: '#5a4a40', plafond: '#3a3230', pignon: 6 });
      const l = ctx.zone('Lancement 1');
      tunnel(ctx, l.s0, u(l, 0.62), { l: 2.4, haut: 3.8, dedans: '#59626c', dehors: '#8d7f68', cerceaux: { pas: 4, couleurs: ['#5fc8ff', '#7f9cff'] }, lampes: false });
      // Bobines de Tesla : colonne de cuivre coiffée d'un tore, reliées par des arcs.
      const tetes = this.bobines.map((b) => {
        peint.couleur('#6b5844').cylindre(b.x, 0, b.z, 1.2, 1, 1.1, 14);
        peint.couleur('#c97a42').cylindre(b.x, 1.1, b.z, 0.42, 0.42, 4.4, 14);
        peint.couleur('#7a4426'); for (let i = 0; i < 14; i++) peint.cylindre(b.x, 1.3 + i * 0.3, b.z, 0.46, 0.46, 0.07, 12, { dessus: false });
        peint.couleur('#e4e8ee').boule(b.x, 5.9, b.z, 1.15, 0.42, 1.15, { seg: 16 });
        lueur.couleur('#bcd4ff').boule(b.x, 6.35, b.z, 0.16, 0.16, 0.16, { seg: 8 });
        return [b.x, 6.2, b.z];
      });
      eclairs(ctx, [[tetes[0], tetes[1]], [tetes[1], tetes[2]], [tetes[2], tetes[3]], [tetes[1], [tetes[1][0] + 3, 11, tetes[1][2]]], [tetes[2], [tetes[2][0] - 3, 11, tetes[2][2]]]]);
      const h = alea(9);
      for (let i = 0; i < 16; i++) { // armoires électriques le long des murs
        const x = this.labo.x0 + 3 + h() * (this.labo.x1 - this.labo.x0 - 6);
        const z = h() < 0.5 ? this.labo.z0 + 1.1 : this.labo.z1 - 1.1;
        if (ctx.surVoie([x, 1.5, z], 3)) continue;
        peint.couleur(['#6f7a72', '#7d6a52', '#59626c'][i % 3]).pose(x, 0, z, 1.8, 2.6 + h(), 1);
        for (let j = 0; j < 5; j++) lueur.couleur(['#7fffb0', '#ffc65a', '#ff6a5a'][Math.floor(h() * 3)]).boite(x - 0.6 + j * 0.3, 2.1, z + (z < 0 ? 0.52 : -0.52), 0.1, 0.1, 0.05);
      }
      plateaux(ctx, { rayon: 6.6 });
      tourTesla(ctx, m, lueur);
      const f = repereEn(ctx.reperes, ctx.trace.ruptures[1] - 0.1); // butée en haut de la rampe
      m.couleur('#c2433f').boite(f.p[0], f.p[1] + 1.2, f.p[2] + 1.4, 2.4, 0.5, 0.5);
      semerRochers(ctx, 46, ['#b8ad98', '#a49a86', '#c9bfa9'], 17);
    },
  },

  // -------------------------------------------------------------------------------------------- Silver Star
  'silver-star': {
    batir(ctx) {
      const { m, k } = ctx;
      // Le parking sous les bosses, rempli de voitures.
      const h = alea(12);
      const places = [];
      for (const [x, y, w] of PARKINGS) for (let i = 5.5; i < w - 5; i += 3) for (const j of [5.7, 19.7, 29.7]) {
        if (h() > 0.72) continue;
        const [a, b] = k.versCircuit(x + i, y + j);
        if (ctx.libre(a, b, 1.9, 5)) places.push([a, b, h() < 0.5]);
      }
      const v = new Modele().couleur([1, 1, 1]).boite(0, 0.62, 0, 1.75, 0.55, 4.2, 0.96, 0.97);
      v.boite(0, 1.12, 0.25, 1.6, 0.5, 2.3, 0.86, 0.68);
      v.couleur([0.05, 0.06, 0.07]).boite(0, 1.13, 0.25, 1.63, 0.34, 2.05, 0.9, 0.74);
      for (const a of [-0.8, 0.8]) for (const b of [-1.3, 1.35]) v.poutre([a - 0.1, 0.33, b], [a + 0.1, 0.33, b], 0.33, 8);
      const im = new InstancedMesh(v.geometrie(), ctx.matieres.brillant, places.length);
      const q = new Quaternion(); const t = new Matrix4(); const c = new Color();
      places.forEach(([x, z, r], i) => {
        im.setMatrixAt(i, t.compose(new Vector3(x, 0, z), q.setFromAxisAngle(new Vector3(0, 1, 0), -k.rotation + (r ? Math.PI : 0)), new Vector3(1, 1, 1)));
        im.setColorAt(i, c.set(['#d9dcde', '#3c4146', '#8d1f26', '#27496d', '#a9b0b4', '#1c1f22', '#5f7f5a', '#e8e4d8'][Math.floor(h() * 8)]));
      });
      im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
      ctx.scene.add(im);
      // Portique à damier au sommet, drapeaux au pied, tribune.
      const f = repereEn(ctx.reperes, u(ctx.zone('Lift à chaîne'), 0.965));
      m.couleur('#e8ecee');
      for (const s of [-1, 1]) m.poutre(decaler(f, 2.6 * s, -0.8), decaler(f, 2.6 * s, 4.2), 0.12, 6);
      for (let i = 0; i < 13; i++) for (let j = 0; j < 2; j++) { m.couleur((i + j) % 2 ? '#f4f4f0' : '#17191b'); const p = decaler(f, -2.6 + i * 0.43, 3.7 + j * 0.43); m.boite(...p, 0.12, 0.43, 0.43); }
      for (let i = 0; i < 12; i++) { // mâts à fanions le long du retour
        const p = ctx.aCote('Frein final 1', i / 12, i % 2 ? 1 : -1, 7);
        if (!ctx.libre(p.x, p.z, 3)) continue;
        m.couleur('#e4e8ea').poutre([p.x, 0, p.z], [p.x, 9, p.z], 0.08, 5);
        m.couleur(['#c8302c', '#2d4f7c', '#e9e9e4'][i % 3]).quad([p.x, 7.2, p.z], [p.x + 1.7, 7.4, p.z + 0.4], [p.x + 1.7, 8.8, p.z + 0.4], [p.x, 8.9, p.z]).quad([p.x, 8.9, p.z], [p.x + 1.7, 8.8, p.z + 0.4], [p.x + 1.7, 7.4, p.z + 0.4], [p.x, 7.2, p.z]);
      }
    },
  },

  // ------------------------------------------------------------------------------------------------ Eurosat
  eurosat: {
    ambiante: '#5c4a7c',
    sphere: { y: 14, r: 38.5 },
    preparer(ctx) {
      const { y, r } = this.sphere;
      const avant = ctx.dedans;
      ctx.dedans = (a, b, c, s) => Math.hypot(a, b - y, c) < r || avant(a, b, c, s);
      const z = ctx.trace.zones;
      lampesNeons(ctx, z[1].s0, z[13].s0, 13, ['#ff4f8a', '#ffb347', '#7f6bff', '#ff5a3c'], 1.5);
      ctx.lampe(0, 12, 0, '#ff9a4a', 2, 9); ctx.lampe(0, 24, 0, '#ff5a8a', 2, 9);
    },
    batir(ctx) {
      const { m, peint, lueur } = ctx;
      const { y, r } = this.sphere;
      const z = ctx.trace.zones;
      sphere(ctx, y, r);
      peint.couleur('#2a2030').disque(0, 0.04, 0, r * 0.93, 40);
      const h = alea(4);
      const pts = [];
      for (let i = 0; i < 520; i++) { const a = h() * 6.283; const p = Math.acos(1 - h() * 1.25); pts.push([Math.sin(p) * Math.cos(a) * (r - 1), y + Math.cos(p) * (r - 1), Math.sin(p) * Math.sin(a) * (r - 1)]); }
      etoiles(lueur, pts);
      neons(ctx, z[1].s0 + 14, z[13].s0, 13, ['#ff4f8a', '#ffb347', '#7f6bff', '#ff5a3c'], 2.7);
      // Le tambour central et ses rampes d'ampoules
      const rt = 6.5 * ctx.trace.echelle - 3.4;
      peint.couleur('#7a2337').cylindre(0, 0, 0, rt, rt, 30, 28);
      for (let j = 0; j < 9; j++) for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283 + j * 0.13; lueur.couleur(j % 2 ? '#ffd98a' : '#ff9ab8').boule(Math.cos(a) * rt, 2 + j * 3.2, Math.sin(a) * rt, 0.13, 0.13, 0.13, { seg: 5 }); }
      moulin(ctx);
      silhouettes(ctx, ['Virages du cabaret', 'Plongée vers la scène', 'Dernière hélice']);
      m.couleur('#e4e8ea').cylindre(0, 0, 0, r * 0.94, r * 0.97, 1.4, 40, { dessus: false });
    },
  },

  // ---------------------------------------------------------------------------------------------- Blue Fire
  'blue-fire': {
    ambiante: '#7a8a98',
    preparer(ctx) {
      this.halle = rect(ctx, -38, 21, -6, 35, 10.5);
      const ps = [[-30, 10], [-20, 12], [-6, 6], [-2, 20], [12, 23]];
      this.lampes = ps.map(([x, y], i) => { const [a, b] = ctx.pt(x, y); return [a, b, i % 2 ? '#4fb4ff' : '#8fe0ff']; });
      for (const [a, b, c] of this.lampes) ctx.lampe(a, 6.5, b, c, 2, 6.5);
      const [a, b] = ctx.pt(-14, 14); ctx.lampe(a, 4, b, '#ff7a3c', 2.6, 6);
    },
    batir(ctx) {
      const { m, peint, lueur } = ctx;
      salle(ctx, { ...this.halle, mur: '#7e8d97', toit: '#3d4f5c', dedans: '#5b6b78', sol: '#3c4750', plafond: '#20282f' });
      // Réservoirs d'énergie qui rougeoient, tuyaux et passerelles
      for (const [x, y, c] of [[-14, 14, '#ff8a42'], [-27, 16, '#5fc4ff'], [6, 14, '#5fc4ff'], [-20, -1, '#5fc4ff']]) {
        const [a, b] = ctx.pt(x, y);
        if (ctx.surVoie([a, 2, b], 3.4)) continue;
        peint.couleur('#4c5964').cylindre(a, 0, b, 1.9, 1.9, 1, 16).cylindre(a, 5.2, b, 1.9, 1.5, 0.9, 16);
        lueur.couleur(c).cylindre(a, 1, b, 1.45, 1.45, 4.2, 16, { dessus: false });
        peint.couleur('#39434c'); for (let i = 0; i < 8; i++) { const q = (i / 8) * 6.283; peint.poutre([a + Math.cos(q) * 1.6, 1, b + Math.sin(q) * 1.6], [a + Math.cos(q) * 1.6, 5.2, b + Math.sin(q) * 1.6], 0.09, 4); }
      }
      const q = this.halle;
      peint.couleur('#7d8a94');
      for (let i = 0; i < 4; i++) peint.poutre([q.x0 + 1, 7.4 + i * 0.5, q.z0 + 0.9], [q.x1 - 1, 7.4 + i * 0.5, q.z0 + 0.9], 0.18, 8);
      for (let x = q.x0 + 4; x < q.x1 - 2; x += 7) for (const z of [q.z0 + 0.5, q.z1 - 0.5]) if (!ctx.surVoie([x, 3, z], 2.8)) { peint.couleur('#36424c').pose(x, 0, z, 0.6, 10, 0.5); lueur.couleur('#6fd0ff').boite(x, 4.6, z + (z === q.z0 + 0.5 ? 0.3 : -0.3), 0.14, 3, 0.05); }
      // Sortie de la halle : portique lumineux au-dessus de la piste
      const l = ctx.zone('Piste de lancement');
      for (let i = 0; i < 6; i++) {
        const f = repereEn(ctx.reperes, u(l, 0.06 + i * 0.16));
        m.couleur('#3a4a56');
        for (const s of [-1, 1]) m.poutre(decaler(f, 2.7 * s, -2.8), decaler(f, 2.7 * s, 4.2), 0.16, 5);
        m.poutre(decaler(f, -2.7, 4.2), decaler(f, 2.7, 4.2), 0.18, 5);
        lueur.couleur('#5fc8ff').poutre(decaler(f, -2.4, 3.95), decaler(f, 2.4, 3.95), 0.05, 4);
      }
      semerRochers(ctx, 60, ['#4a4f54', '#5a5f63', '#3c4145'], 29);
      for (const [x, y] of [[62, 12], [30, 5], [-30, -70], [100, 12]]) { const [a, b] = ctx.pt(x, y); if (ctx.libre(a, b, 4)) { rocher(m, a, 0.1, b, 1.6, '#6b6f70', 3); geyser(ctx, a, 1.1, b); } }
    },
  },

  // -------------------------------------------------------------------------------------------------- Wodan
  wodan: {
    ambiante: '#6b4e38',
    canal: null,
    tranchee(reperes) { // le sol s'ouvre là où la voie passe sous terre
      const { P, trace: { N } } = reperes;
      const bas = [];
      for (let i = 0; i < N; i++) if (P[i * 3 + 1] < 1.5) bas.push([P[i * 3], P[i * 3 + 2]]);
      return (x, y) => bas.some((p) => (p[0] - x) ** 2 + (p[1] - y) ** 2 < 5.3);
    },
    sousTerre(ctx) { // les portions de voie sous le niveau du sol, avec une marge
      const { P, trace: { N, pas } } = ctx.reperes;
      const r = [];
      for (let i = 0; i < N; i++) {
        if (P[i * 3 + 1] > 2.2) continue;
        const s = i * pas;
        const d = r[r.length - 1];
        if (d && s - d[1] < 12) d[1] = s; else r.push([s, s]);
      }
      return r.filter(([a, b]) => b - a > 3).map(([a, b]) => [a - 2, b + 2]);
    },
    preparer(ctx) {
      const d = ctx.zone('Tunnel de départ');
      this.tunnels = [[u(d, 0.12), u(d, 0.8)], ...this.sousTerre(ctx)];
      for (const [a, b] of this.tunnels) { reserver(ctx, a, b); lampesNeons(ctx, a, b, 8, ['#ffb46a', '#ff9a4a'], 0.6); }
    },
    batir(ctx) {
      const { m, lueur } = ctx;
      for (const [a, b] of this.tunnels) {
        tunnel(ctx, a, b, { l: 2.3, haut: 3.5, dedans: '#7a5636', dehors: '#5d7a3c', entree: '#6d5a45', terre: true, lampes: false });
        for (let s = a + 4; s < b; s += 8) { // braseros aux murs
          const f = repereEn(ctx.reperes, s);
          const p = decaler({ ...f, u: [0, 1, 0] }, 1.95, 1.7);
          lueur.couleur('#ffb050').boule(...p, 0.12, 0.22, 0.12, { seg: 6 });
        }
      }
      // Pierres levées gravées de runes, torches et drakkar échoué
      const h = alea(8);
      for (let i = 0; i < 26; i++) {
        const z = ['Virages du nord', 'Traversée de la charpente', 'Première descente'][i % 3];
        const p = ctx.aCote(z, h(), h() < 0.5 ? 1 : -1, 5 + h() * 5);
        if (!ctx.libre(p.x, p.z, 3.2, 6)) continue;
        if (i % 3) {
          m.dans(p.x, 0, p.z, p.lacet, () => {
            m.couleur('#8b8a84').pose(0, 0, 0, 1.3, 3.2 + h(), 0.6, 0.62, 0.7);
            m.couleur('#4a3a34'); for (let j = 0; j < 4; j++) m.poutre([-0.2, 0.9 + j * 0.5, 0.29 - j * 0.02], [0.2, 1.15 + j * 0.5, 0.28 - j * 0.02], 0.035, 3);
          });
        } else {
          m.couleur('#5b3f28').poutre([p.x, 0, p.z], [p.x, 2.7, p.z], 0.1, 5); m.couleur('#3a3634').cylindre(p.x, 2.6, p.z, 0.2, 0.34, 0.35, 8);
          flamme(ctx, p.x, 3.0, p.z, 1);
        }
      }
      drakkar(ctx, m);
      semerRochers(ctx, 40, ['#7d7b74', '#6b6a64', '#8f8c82'], 41);
    },
  },

  // ------------------------------------------------------------------------------------------------- Arthur
  arthur: {
    ambiante: '#7f9c8a',
    preparer(ctx) {
      this.grotte = rect(ctx, -44, 13.6, -40, 17.5, 17);
      const h = alea(3);
      const couleurs = { 'Le jardin géant': ['#8fe08a', '#ffe08a'], 'La cité des Minimoys': ['#ffc46a', '#ff9ad0'], 'Le tunnel': ['#7fd0ff'], 'Le repaire de Maltazard': ['#c04fff', '#ff4f4f'] };
      this.points = [];
      for (const [nom, cs] of Object.entries(couleurs)) {
        for (let i = 0; i < 9; i++) {
          const p = ctx.aCote(nom, (i + 0.5) / 9, i % 2 ? 1 : -1, 5 + h() * 2.5);
          const c = cs[i % cs.length];
          if (!this.dans(p.x, p.z, 1.5) || ctx.surVoie([p.x, 3, p.z], 3.2)) continue;
          this.points.push({ ...p, c, nom, i });
          ctx.lampe(p.x, 3.4, p.z, c, 2.2, 5.5);
        }
      }
    },
    dans(x, z, r) { const q = this.grotte; return x > q.x0 + r && x < q.x1 - r && z > q.z0 + r && z < q.z1 - r; },
    batir(ctx) {
      const { m, peint, lueur } = ctx;
      salle(ctx, { ...this.grotte, mur: '#7a6a4a', toit: '#6d8a3c', dedans: '#5f7a4a', sol: '#4a5a34', plafond: '#26382c', pignon: 7, trou: 3.6 });
      const h = alea(14);
      for (const p of this.points) {
        peint.dans(p.x, 0, p.z, p.lacet, () => {
          if (p.nom === 'La cité des Minimoys') maisonFeuille(peint, lueur, p.c, h);
          else if (p.nom === 'Le repaire de Maltazard') cristal(peint, lueur, p.c, h);
          else champignon(peint, lueur, 1.6 + h() * 1.6, p.c, h, p.i);
        });
      }
      // Herbes géantes : le visiteur a la taille d'une fourmi
      for (let i = 0; i < 330; i++) {
        const q = this.grotte;
        const x = q.x0 + 1 + h() * (q.x1 - q.x0 - 2); const z = q.z0 + 1 + h() * (q.z1 - q.z0 - 2);
        const haut = 4 + h() * 9;
        if (ctx.surVoie([x, Math.min(haut, 6), z], 3.1) || ctx.surVoie([x, 1.5, z], 3.1)) continue;
        brin(peint, x, z, haut, h);
      }
      for (let i = 0; i < 60; i++) { // et dehors, fleurs et brins au-dessus du jardin
        const nom = ['Accélération en plein air', 'Hélice au-dessus du jardin', 'Retour sous les tulipes', 'Avant-gare'][i % 4];
        const p = ctx.aCote(nom, h(), h() < 0.5 ? 1 : -1, 4.5 + h() * 8);
        if (!ctx.libre(p.x, p.z, 3.4) || this.dans(p.x, p.z, -2)) continue;
        if (i % 2) tulipe(m, p.x, p.z, 4.5 + h() * 5, ['#e0453a', '#f0b83a', '#e86aa0', '#f4efe2', '#8f5ac0'][i % 5], h);
        else for (let j = 0; j < 4; j++) brin(m, p.x + (h() - 0.5) * 2, p.z + (h() - 0.5) * 2, 3 + h() * 5, h);
      }
      for (let i = 0; i < 90; i++) { const q = this.grotte; lueur.couleur(i % 3 ? '#d8ff9a' : '#ffe9a0').boule(q.x0 + 2 + h() * (q.x1 - q.x0 - 4), 2 + h() * 12, q.z0 + 2 + h() * (q.z1 - q.z0 - 4), 0.06, 0.06, 0.06, { seg: 4 }); }
    },
  },

  // ----------------------------------------------------------------------------------------------- Euro-Mir
  'euro-mir': {
    ambiante: '#6876a6',
    sansPoteau: (f) => Math.hypot(f.p[0], f.p[2]) < 14.5, // dans la tour, la voie est portée par le tambour
    preparer(ctx) {
      this.r = 14; this.h = 33;
      const avant = ctx.dedans;
      ctx.dedans = (x, y, z, s) => (Math.hypot(x, z) < this.r && y < this.h) || avant(x, y, z, s);
      const a = ctx.zone('Accès au tambour');
      this.acces = [u(a, 0.3), u(a, 0.62)];
      reserver(ctx, ...this.acces);
      const c = ['#4f7fff', '#ff4fb0', '#4fffc0', '#ffb04f'];
      for (let i = 0; i < 16; i++) { const t = i * 1.9; ctx.lampe(Math.cos(t) * 5.2, 2 + i * 2, Math.sin(t) * 5.2, c[i % 4], 2, 5); }
      lampesNeons(ctx, ...this.acces, 5, ['#6f9cff'], 1);
    },
    batir(ctx) {
      const { m, b, peint } = ctx;
      cylindrePerce(ctx, b, this.r, this.h, false, ['#b4c6d6', '#9db2c6', '#c6d5e0']);
      cylindrePerce(ctx, peint, this.r - 0.35, this.h - 0.3, true, ['#4f5a8c', '#465082', '#59659c']);
      m.couleur('#6d7fa0').cylindre(0, this.h, 0, this.r + 0.5, 2.5, 4.5, 28);
      m.couleur('#c8553d').poutre([0, this.h + 4, 0], [0, this.h + 13, 0], 0.25, 6, 0.06);
      peint.couleur('#2a3048').disque(0, 0.05, 0, this.r - 0.4, 28);
      tunnel(ctx, ...this.acces, { l: 2.5, haut: 3.6, dedans: '#4a546c', dehors: '#8d9cad', entree: '#6d7fa0', cerceaux: { pas: 5, couleurs: ['#6f9cff'] }, lampes: false });
      const neons = ['#4f7fff', '#ff4fb0', '#4fffc0', '#ffb04f']; // rubans de lumière qui montent en spirale sur le mur
      for (let k = 0; k < 4; k++) {
        let avant = null;
        for (let i = 0; i <= 44; i++) {
          const an = k * 1.571 + i * 0.13; const p = [Math.cos(an) * (this.r - 0.5), 0.6 + i * 0.72, Math.sin(an) * (this.r - 0.5)];
          if (avant && !ctx.surVoie(p, 2.9)) ctx.lueur.couleur(neons[k]).poutre(avant, p, 0.07, 4);
          avant = p;
        }
      }
      // Le tambour central tourne, couvert de rampes lumineuses
      const t = new Modele();
      const rt = 5.6; const c = ['#4f7fff', '#ff4fb0', '#4fffc0', '#ffb04f'];
      t.couleur('#1d2236').cylindre(0, 0, 0, rt, rt, this.h - 1.5, 26);
      for (let k = 0; k < 4; k++) for (let i = 0; i < 46; i++) { const a = k * 1.57 + i * 0.21; const y = 0.8 + i * 0.68; t.couleur(c[k]).boule(Math.cos(a) * rt, y, Math.sin(a) * rt, 0.14, 0.2, 0.14, { seg: 4 }); }
      const o = ctx.mobile(t, ctx.matieres.lueur);
      ctx.animations.push((temps) => { o.rotation.y = temps * 0.32; });
      // Tours en miroir, entre les virages
      const h = alea(21);
      let n = 0;
      for (let i = 0; i < 400 && n < 6; i++) {
        const x = -55 + h() * 125; const z = -44 + h() * 82; const r = 4.2 + h() * 2;
        if (!ctx.libre(x, z, r + 3.4) || Math.hypot(x, z) < this.r + r + 5 || (this.tours ?? []).some((q) => Math.hypot(q[0] - x, q[1] - z) < 17)) continue;
        this.tours = [...(this.tours ?? []), [x, z]];
        n++;
        const haut = 19 + h() * 13;
        for (let j = 0; j < 5; j++) b.couleur(j % 2 ? '#a9bfd2' : '#c3d4e0').cylindre(x, (j * haut) / 5, z, r, r, haut / 5 - 0.12, 20, { dessus: j === 4 });
        m.couleur('#6d7fa0').cylindre(x, haut - 0.1, z, r + 0.3, r * 0.2, 2.4, 20);
      }
      this.tours = null;
      stationSpatiale(ctx, m, b);
    },
  },

  // ----------------------------------------------------------------------------------------------- Poseidon
  poseidon: {
    sol: 1.2,
    canal: { mur: '#cfc4ab', bord: '#e6dec9' },
    eau: { fond: '#1b8fa8', vagues: 1 },
    batir(ctx) {
      const { m } = ctx;
      const h = alea(5);
      for (const nom of ['Bassin des ruines', 'Canal du temple', 'Canal du retour']) {
        for (let i = 0; i < 11; i++) {
          const p = ctx.aCote(nom, (i + 0.5) / 11, i % 2 ? 1 : -1, 5.2 + h() * 3);
          if (!ctx.libre(p.x, p.z, 4.4, 12)) continue;
          const entier = h() < 0.45;
          colonne(m, p.x, p.z, entier ? 6.5 : 1.6 + h() * 3, entier);
          if (h() < 0.4) { m.couleur('#e2d8c2'); m.poutre([p.x + 1.2, 0.45, p.z + 1], [p.x + 3.2, 0.45, p.z + 2.4], 0.45, 10); }
        }
      }
      const s = this.poser(ctx, 'Bassin des ruines', 9);
      if (s) statue(m, s.x, s.z, s.lacet);
      temple(ctx, m);
      semerRochers(ctx, 40, ['#d8cdb4', '#c4b89c', '#e2dac6'], 53);
    },
    poser(ctx, nom, dist) {
      for (const k of [0.5, 0.35, 0.65, 0.2, 0.8]) for (const c of [1, -1]) { const p = ctx.aCote(nom, k, c, dist); if (ctx.libre(p.x, p.z, dist - 1.5, 14)) return p; }
      return null;
    },
  },

  // ---------------------------------------------------------------------------------------------- Atlantica
  atlantica: {
    sol: 0.9,
    canal: { mur: '#b39a72', bord: '#cbb489' },
    eau: { fond: '#1c7c92', vagues: 1.1 },
    batir(ctx) {
      const { m } = ctx;
      plateaux(ctx, { rayon: 4.6, couleur: '#8a6a42' });
      // Tours du fort et murs crénelés
      const [ax, az] = ctx.pt(12, 8);
      for (const [dx, dz] of [[0, 0], [17, 0]]) {
        const x = ax + dx - 2; const z = az + dz + 2;
        if (!ctx.libre(x, z, 3.6, 14)) continue;
        m.couleur('#c9b288').cylindre(x, 0, z, 2.9, 2.6, 11, 16);
        m.couleur('#b89f74').cylindre(x, 10.6, z, 3.1, 3.1, 1, 16);
        for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; m.boite(x + Math.cos(a) * 2.8, 12, z + Math.sin(a) * 2.8, 0.8, 0.9, 0.8); }
        m.couleur('#8a5a34').poutre([x, 11, z], [x, 16.5, z], 0.09, 5);
        m.couleur('#2f9c84').quad([x, 14.6, z], [x + 2.4, 14.8, z], [x + 2.4, 16.2, z], [x, 16.4, z]).quad([x, 16.4, z], [x + 2.4, 16.2, z], [x + 2.4, 14.8, z], [x, 14.6, z]);
      }
      const p = this.poser(ctx);
      if (p) caravelle(m, p.x, p.z, p.lacet + Math.PI / 2);
      const h = alea(33);
      for (let i = 0; i < 22; i++) { const q = ctx.aCote(['Canal du retour', 'Canal du fort'][i % 2], h(), h() < 0.5 ? 1 : -1, 4.4 + h() * 2.4); if (ctx.libre(q.x, q.z, 3.7, 8)) caisses(m, q.x, q.z, h); }
      semerRochers(ctx, 30, ['#a8937a', '#8f7d66', '#bba98c'], 61);
    },
    poser(ctx) {
      for (const d of [17, 20, 14]) for (const k of [0.4, 0.6, 0.2, 0.8]) for (const c of [1, -1]) { const p = ctx.aCote('Bassin d’arrivée', k, c, d); if (ctx.libre(p.x, p.z, 9, 14)) return p; }
      return null;
    },
  },

  // ------------------------------------------------------------------------------------------------ Batavia
  batavia: {
    sol: 1.5,
    ambiante: '#6272aa',
    canal: { mur: '#6b5a45', bord: '#8a7556' },
    eau: { fond: '#0c2f3d', ciel: '#3a4a78', soleil: '#ffb35a', clarte: 0.5, vagues: 0.7 },
    preparer(ctx) {
      const b = ctx.trace.boite;
      this.halle = { x0: b.x0 - 9, x1: b.x1 + 9, z0: b.y0 - 9, z1: ctx.rq.centre[1] + 9.2, h: 13 };
      ctx.salles.push(this.halle);
      const h = alea(19);
      this.sites = [];
      const scenes = [
        ['Village de pêcheurs', 9, ['#ffb35a', '#ffcf7a']], ['Temple caché', 8, ['#ff9a4a', '#7affa0']], ['Jungle et crocodiles', 8, ['#5fd08a', '#4fb0c0']],
        ['Fort en feu', 3, ['#ff6a2a', '#ff8a3a']], ['Remparts', 3, ['#ff7a3a']], ['La prison', 5, ['#7a9aff', '#ffb35a']], ['Restaurant Bamboe Baai', 9, ['#ffc46a', '#ff8a6a']],
      ];
      for (const [nom, n, cs] of scenes) {
        for (let i = 0; i < n; i++) {
          for (const cote of [1, -1]) {
            const p = ctx.aCote(nom, (i + 0.5) / n, cote, 4.6 + h() * 0.8);
            const q = this.halle;
            if (p.x < q.x0 + 2.5 || p.x > q.x1 - 2.5 || p.z < q.z0 + 2.5 || p.z > q.z1 - 2.5 || !ctx.libre(p.x, p.z, 4.1)) continue;
            if (this.sites.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 3.6)) continue;
            const c = cs[i % cs.length];
            this.sites.push({ ...p, nom, c, i });
            ctx.lampe(p.x + Math.sin(p.lacet) * 1.6, 3.1, p.z + Math.cos(p.lacet) * 1.6, c, 2.4, 4.6);
          }
        }
      }
      const q = ctx.rq;
      for (const k of [-4, 0, 4]) { const p = q.vers3D(k, 4.6, 4); ctx.lampe(...p, '#ffcf8a', 2.4, 6); }
      ctx.lampe(b.x0 + 20, 12, b.y0 + 8, '#5f7ad0', 2.2, 16); ctx.lampe(b.x1 - 20, 12, b.y1 - 12, '#5f7ad0', 2.2, 16);
    },
    batir(ctx) {
      const { m, peint, lueur } = ctx;
      const q = this.halle; const c = ctx.rq.centre;
      salle(ctx, { ...q, mur: '#a4553d', toit: '#6d4636', dedans: '#2b3358', sol: '#3a3a2c', plafond: '#161b35', pignon: 9, portes: [[c[0], q.z1, 3.2, 5]] });
      for (let x = q.x0 + 5; x < q.x1; x += 9) { if (Math.abs(x - c[0]) > 3.6) m.couleur('#e9dcc4').pose(x, 0, q.z1 + 0.35, 0.5, 13, 0.3); for (const y of [3, 7.5]) if (Math.abs(x + 4.5 - c[0]) > 6) m.couleur('#4a3527').boite(x + 4.5, y + 1, q.z1 + 0.2, 1.9, 2.4, 0.2).couleur('#e9dcc4').boite(x + 4.5, y + 1, q.z1 + 0.24, 1.5, 2, 0.2); }
      const h = alea(26);
      const pts = []; for (let i = 0; i < 260; i++) pts.push([q.x0 + 2 + h() * (q.x1 - q.x0 - 4), q.h - 0.7, q.z0 + 2 + h() * (q.z1 - q.z0 - 4)]);
      etoiles(lueur, pts);
      lueur.couleur('#f4efd0').boule(q.x0 + 18, q.h - 1.6, q.z0 + 12, 1.2, 1.2, 1.2, { seg: 14 });
      for (const p of this.sites) {
        const f = { 'Village de pêcheurs': caseSurPilotis, 'Temple caché': stele, 'Jungle et crocodiles': jungle, 'Fort en feu': murFort, Remparts: murFort, 'La prison': prison, 'Restaurant Bamboe Baai': table }[p.nom];
        const enFeu = p.nom === 'Fort en feu' || p.nom === 'Remparts';
        const repere = new Matrix4().makeRotationY(p.lacet).setPosition(p.x, 0, p.z);
        peint.avec(repere, () => lueur.avec(repere, () => f(peint, lueur, p.c, h, p.i)));
        if (enFeu) { flamme(ctx, p.x + Math.sin(p.lacet) * 0.6, 3.5, p.z + Math.cos(p.lacet) * 0.6, 2.2); flamme(ctx, p.x, 0.6, p.z, 1.6); }
      }
    },
  },
};

// ==================================================================================================== Accessoires

function semerRochers(ctx, n, couleurs, graine) {
  const h = alea(graine); const { P, trace: { N } } = ctx.reperes;
  for (let i = 0; i < n; i++) {
    const j = Math.floor(h() * N) * 3; const a = h() * 6.283; const r = 0.8 + h() * h() * 2.6; const d = 4 + r + h() * 9;
    const x = P[j] + Math.cos(a) * d; const z = P[j + 2] + Math.sin(a) * d;
    if (!ctx.libre(x, z, r + 2.4, 6) || ctx.dedans(x, 1, z, -1)) continue;
    rocher(ctx.m, x, r * 0.25, z, r, couleurs[i % couleurs.length], i);
    if (h() < 0.5) rocher(ctx.m, x + r, r * 0.1, z + r * 0.4, r * 0.55, couleurs[(i + 1) % couleurs.length], i + 5);
  }
}

function tourTesla(ctx, m, lueur) {
  const h = alea(6);
  for (let i = 0; i < 300; i++) {
    const [x, z] = ctx.pt(-60 + h() * 110, -20 - h() * 30);
    if (!ctx.libre(x, z, 9.5)) continue;
    for (let k = 0; k < 8; k++) { // charpente octogonale, coiffée d'un champignon de métal
      const a = (k / 8) * 6.283; const b = ((k + 1) / 8) * 6.283;
      m.couleur('#7a5a3c');
      for (let e = 0; e < 5; e++) {
        const r0 = 5 - e * 0.62; const r1 = r0 - 0.62; const y0 = e * 5; const y1 = y0 + 5;
        m.poutre([x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1], 0.17, 4);
        m.poutre([x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1], [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1], 0.11, 4);
        m.poutre([x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1], 0.08, 3);
      }
    }
    m.couleur('#b9794a').boule(x, 26, z, 6, 3.4, 6, { seg: 20 });
    lueur.couleur('#a8c8ff').boule(x, 29.8, z, 0.5, 0.5, 0.5, { seg: 8 });
    eclairs(ctx, [[[x, 29.8, z], [x + 5, 33, z + 2]], [[x, 29.8, z], [x - 4, 34, z - 3]]]);
    return;
  }
}

/** La sphère d'Eurosat : facettes claires dehors, nuit étoilée dedans, percée là où passe la voie. */
function sphere(ctx, y, r) {
  const { m, peint } = ctx;
  const na = 64; const np = 30;
  const pt = (i, j, k) => { const a = (i / na) * 6.2832; const p = (j / np) * Math.PI * 0.68; return [Math.sin(p) * Math.cos(a) * k, y + Math.cos(p) * k, Math.sin(p) * Math.sin(a) * k]; };
  const h = alea(15);
  for (let j = 0; j < np; j++) {
    for (let i = 0; i < na; i++) {
      const c = pt(i + 0.5, j + 0.5, r);
      if (c[1] < 7 && ctx.surVoie(c, 3.3)) continue;
      const a = pt(i, j, r); const b = pt(i + 1, j, r); const d = pt(i + 1, j + 1, r); const e = pt(i, j + 1, r);
      if (Math.max(a[1], e[1]) < -0.5) continue;
      const g = 0.86 + h() * 0.14; // chaque panneau en deux triangles, à peine différents : l'effet « balle de golf »
      if (j) m.couleur('#e2e8eb', g).tri(a, b, d);
      m.couleur('#d3dbe0', g).tri(a, d, e);
      const [a2, b2, d2, e2] = [pt(i, j, r - 0.5), pt(i + 1, j, r - 0.5), pt(i + 1, j + 1, r - 0.5), pt(i, j + 1, r - 0.5)];
      peint.couleur('#3a2f55').quad(a2, e2, d2, b2);
    }
  }
}

/** Le moulin du cabaret : une façade rouge, et des ailes lumineuses qui tournent. */
function moulin(ctx) {
  const { peint, lueur } = ctx;
  for (const [x, z] of [[24, 6], [-24, 8], [6, 25], [-8, -25], [18, -18], [-20, -16]]) {
    if (!ctx.libre(x, z, 5.2, 14)) continue;
    const lacet = Math.atan2(-x, -z);
    peint.dans(x, 0, z, lacet, () => {
      peint.couleur('#c22b3c').cylindre(0, 0, 0, 3.2, 2, 8, 10).couleur('#7a1c2c').cylindre(0, 8, 0, 2.5, 0.2, 2.4, 10);
      peint.couleur('#e8c14a').boite(0, 1.6, 2.9, 1.4, 3.2, 0.4);
    });
    const a = new Modele();
    for (let i = 0; i < 4; i++) {
      const t = (i / 4) * 6.283; const c = Math.cos(t); const s = Math.sin(t);
      a.couleur('#ffd98a').poutre([0, 0, 0], [c * 5.4, s * 5.4, 0], 0.08, 4);
      for (let k = 1; k <= 7; k++) { a.couleur(k % 2 ? '#ff5a6a' : '#fff0c0').boule(c * k * 0.74 - s * 0.55, s * k * 0.74 + c * 0.55, 0, 0.12, 0.12, 0.12, { seg: 5 }); a.poutre([c * k * 0.74, s * k * 0.74, 0], [c * k * 0.74 - s * 0.55, s * k * 0.74 + c * 0.55, 0], 0.03, 3); }
    }
    const o = ctx.mobile(a, ctx.matieres.lueur);
    o.position.set(x + Math.sin(lacet) * 2.9, 7.2, z + Math.cos(lacet) * 2.9);
    ctx.animations.push((t) => { o.rotation.set(0, lacet, t * 0.55, 'YXZ'); });
    lueur.couleur('#ffb04a').boule(x + Math.sin(lacet) * 3.1, 3.6, z + Math.cos(lacet) * 3.1, 0.2, 0.2, 0.2, { seg: 6 });
    return;
  }
}

/** Danseuses de cancan en tubes de néon. */
function silhouettes(ctx, zones) {
  const { lueur } = ctx;
  let n = 0;
  for (const nom of zones) {
    for (const k of [0.15, 0.4, 0.65, 0.9]) {
      const p = ctx.aCote(nom, k, n % 2 ? 1 : -1, 4.6);
      n++;
      if (ctx.surVoie([p.x, p.y + 1.5, p.z], 3.6)) continue;
      const y = p.y - 1; const lx = Math.cos(p.lacet); const lz = -Math.sin(p.lacet);
      const q = (a, b) => [p.x + lx * a, y + b, p.z + lz * a];
      const c = ['#ff6aa0', '#ffd05a', '#8f8aff'][n % 3];
      lueur.couleur(c);
      const trait = (...pts) => { for (let i = 0; i + 1 < pts.length; i++) lueur.poutre(q(...pts[i]), q(...pts[i + 1]), 0.045, 4); };
      trait([0, 0], [0.05, 1.2], [0, 1.7]); // jambe d'appui
      trait([0, 1.7], [0.9, 2.5], [1.5, 3.4]); // jambe lancée
      trait([-0.9, 1.3], [-0.4, 1.9], [0, 2.1], [0.5, 1.7], [1, 1.5], [0.4, 1.2], [-0.2, 1.4], [-0.9, 1.3]); // jupon
      trait([0, 2.1], [0, 2.8]); trait([-0.8, 2.2], [0, 2.7], [0.7, 2.1]);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; const b = ((i + 1) / 8) * 6.283; lueur.poutre(q(Math.cos(a) * 0.24, 3.1 + Math.sin(a) * 0.26), q(Math.cos(b) * 0.24, 3.1 + Math.sin(b) * 0.26), 0.045, 4); }
    }
  }
}

function drakkar(ctx, m) {
  for (const [nom, k, c, d] of [['Première descente', 0.2, 1, 14], ['Virages du nord', 0.85, 1, 13], ['Virages du nord', 0.5, 1, 14], ['Virages du nord', 0.25, -1, 14], ['Première descente', 0.1, -1, 16]]) {
    const p = ctx.aCote(nom, k, c, d);
    if (!ctx.libre(p.x, p.z, 8.5, 10)) continue;
    m.dans(p.x, 0, p.z, p.lacet, () => {
      m.couleur('#6d4a2c');
      const s = [[-7.5, 0.1, 2.6, 3.9], [-5.5, 1, 0.8, 2], [-2.5, 1.7, 0.2, 1.4], [2.5, 1.7, 0.2, 1.4], [5.5, 1, 0.8, 2], [7.5, 0.1, 2.6, 3.9]];
      const an = s.map(([x, l, f, b]) => [[x, b, l], [x, f, l * 0.3], [x, f, -l * 0.3], [x, b, -l]]);
      m.nappe(an, {}).nappe(an, { retourner: true });
      m.couleur('#8a5a34').poutre([0, 0.4, 0], [0, 8.5, 0], 0.14, 6).poutre([0, 7.8, -3.2], [0, 7.8, 3.2], 0.1, 5);
      for (let i = 0; i < 6; i++) m.couleur(i % 2 ? '#efe6d2' : '#b5392f').quad([0.05, 3, -3 + i], [0.05, 3, -2 + i], [0.05, 7.7, -2 + i], [0.05, 7.7, -3 + i]).quad([-0.05, 7.7, -3 + i], [-0.05, 7.7, -2 + i], [-0.05, 3, -2 + i], [-0.05, 3, -3 + i]);
      for (let i = 0; i < 6; i++) for (const z of [1.75, -1.75]) m.couleur(['#c8a13a', '#a63a30', '#3f6d8c'][i % 3]).poutre([-3 + i * 1.2, 1.3, z], [-3 + i * 1.2, 1.3, z * 1.06], 0.5, 12);
      m.couleur('#6d4a2c').poutre([7.4, 3.6, 0], [8.3, 5.2, 0], 0.2, 6).boite(8.7, 5.3, 0, 1, 0.4, 0.35);
    });
    return;
  }
}

// --- Arthur

function brin(m, x, z, h, a) {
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

function champignon(m, lueur, t, c, h, i) {
  m.couleur('#e9dfc8').cylindre(0, 0, 0, t * 0.26, t * 0.2, t * 1.3, 10);
  m.couleur(i % 2 ? '#d2452f' : '#d9873a').boule(0, t * 1.25, 0, t, t * 0.62, t, { seg: 14, bas: Math.PI / 2 });
  m.couleur('#f1e8d2').disque(0, t * 1.26, 0, t, 14, -1);
  for (let k = 0; k < 7; k++) { const a = h() * 6.283; const p = 0.3 + h() * 0.8; m.couleur('#fff6e2').boule(Math.sin(p) * Math.cos(a) * t * 0.98, t * 1.25 + Math.cos(p) * t * 0.61, Math.sin(p) * Math.sin(a) * t * 0.98, t * 0.12, t * 0.06, t * 0.12, { seg: 6 }); }
}

function maisonFeuille(m, lueur, c, h) {
  const t = 1.5 + h() * 0.5;
  m.couleur('#b98a52').cylindre(0, 0, 0, t, t * 0.85, 2.4, 10);
  m.couleur('#7fae3c').cylindre(0, 2.2, 0, t * 1.5, 0.05, 2.1, 9);
  m.couleur('#4a3020').boite(0, 0.8, t * 0.96, 0.8, 1.6, 0.12);
  m.couleur('#ffe9a8').boite(-0.95, 1.5, t * 0.72, 0.4, 0.45, 0.3).boite(0.95, 1.5, t * 0.72, 0.4, 0.45, 0.3);
}

function cristal(m, lueur, c, h) {
  for (let i = 0; i < 6; i++) {
    const a = h() * 6.283; const r = h() * 1.3; const t = 1.2 + h() * 3; const x = Math.cos(a) * r; const z = Math.sin(a) * r;
    m.couleur(i % 2 ? '#b28adf' : '#8a5a9a').poutre([x, 0, z], [x + (h() - 0.5) * t * 0.5, t, z + (h() - 0.5) * t * 0.5], 0.36, 5, 0.03);
  }
  m.couleur('#4a3a44').boule(0, 0.1, 0, 2, 0.7, 1.7, { seg: 8 });
}

function tulipe(m, x, z, h, c, a) {
  m.couleur('#5f9a3a').poutre([x, 0, z], [x, h, z], 0.13, 6);
  m.couleur(c).boule(x, h + 0.7, z, 0.85, 1.15, 0.85, { seg: 10, forme: (nx, ny, nz) => 0.88 + 0.12 * Math.cos(Math.atan2(nz, nx) * 3), teinte: (y) => 0.72 + 0.28 * y });
  for (const s of [-1, 1]) { const t = a() * 3; brin(m, x + s * 0.15, z, h * 0.6, a); void t; }
}

// --- Euro-Mir

function cylindrePerce(ctx, m, r, h, interieur, couleurs) {
  const n = 44; const e = 2.2; const nv = Math.round(h / e);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832; const b = ((i + 1) / n) * 6.2832; const c = (a + b) / 2;
      const y0 = (j / nv) * h; const y1 = ((j + 1) / nv) * h;
      if (ctx.surVoie([Math.cos(c) * r, (y0 + y1) / 2, Math.sin(c) * r], 2.9)) continue;
      m.couleur(couleurs[(i + j) % couleurs.length]);
      const p = [Math.cos(a) * r, y0, Math.sin(a) * r]; const q = [Math.cos(b) * r, y0, Math.sin(b) * r];
      const p1 = [p[0], y1, p[2]]; const q1 = [q[0], y1, q[2]];
      if (interieur) m.quad(p, q, q1, p1); else m.quad(q, p, p1, q1);
    }
  }
}

function stationSpatiale(ctx, m, b) {
  const h = alea(44);
  for (let i = 0; i < 300; i++) {
    const [x, z] = ctx.pt(-50 + h() * 100, -30 + h() * 55);
    if (!ctx.libre(x, z, 10, 14) || Math.hypot(x, z) < 26) continue;
    m.couleur('#8b979f').poutre([x, 0, z], [x, 5, z], 0.35, 8);
    b.couleur('#e6eaec').poutre([x - 6, 6, z], [x + 6, 6, z], 1.2, 14).poutre([x, 6, z - 4.5], [x, 6, z + 4.5], 0.9, 12);
    for (const s of [-1, 1]) { b.couleur('#c8553d').poutre([x + s * 6, 6, z], [x + s * 6.8, 6, z], 1.25, 14, 0.7); m.couleur('#2f4f8c').boite(x + s * 3, 6.2, z + 5.5 * s, 1.6, 0.08, 6).boite(x + s * 3, 6.2, z - 5.5 * s, 1.6, 0.08, 6); }
    return;
  }
}

// --- Poseidon et Atlantica

function colonne(m, x, z, h, entier) {
  m.couleur('#e9e0cb').pose(x, 0, z, 1.7, 0.4, 1.7);
  m.couleur('#f1ead8').cylindre(x, 0.4, z, 0.62, 0.52, h, 12);
  if (entier) m.couleur('#e9e0cb').pose(x, h + 0.4, z, 1.5, 0.35, 1.5);
}

function statue(m, x, z, lacet) {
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

function temple(ctx, m) {
  const h = alea(17);
  for (let i = 0; i < 300; i++) {
    const [x, z] = ctx.pt(-30 + h() * 90, -40 + h() * 60);
    if (!ctx.libre(x, z, 10.5, 14)) continue;
    m.couleur('#ddd3bd'); for (let k = 0; k < 3; k++) m.pose(x, k * 0.4, z, 15 - k, 0.4, 10 - k);
    for (let a = 0; a < 6; a++) for (const s of [-1, 1]) m.couleur('#f1ead8').cylindre(x - 5.5 + a * 2.2, 1.2, z + s * 3.4, 0.5, 0.42, 5.2, 10);
    m.couleur('#e9e0cb').pose(x, 6.4, z, 13, 0.9, 8.6);
    m.couleur('#c98a5c').pignon(x, 7.3, z, 13.6, 2.4, 9.4);
    m.couleur('#c9bda2').pose(x, 1.2, z, 8, 5.2, 4.4);
    return;
  }
}

function caravelle(m, x, z, lacet) {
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

function caisses(m, x, z, h) {
  if (h() < 0.5) { m.couleur('#9a7146').pose(x, 0, z, 1.1, 1.1, 1.1).pose(x + 1.2, 0, z + 0.2, 1, 1, 1).couleur('#b08252').pose(x + 0.5, 1.1, z + 0.1, 0.9, 0.9, 0.9); return; }
  for (const [a, b] of [[0, 0], [0.95, 0.3], [0.35, 0.95]]) { m.couleur('#8a5a34').cylindre(x + a, 0, z + b, 0.38, 0.45, 0.6, 10, { dessus: false }).cylindre(x + a, 0.6, z + b, 0.45, 0.38, 0.6, 10); m.couleur('#4a4a4a').cylindre(x + a, 0.3, z + b, 0.445, 0.455, 0.08, 10, { dessus: false }).cylindre(x + a, 0.85, z + b, 0.445, 0.43, 0.08, 10, { dessus: false }); }
}

// --- Batavia : scènes nocturnes, tournées vers le canal (+z local)

function personnage(m, x, z, c, assis = false) {
  const y = assis ? -0.42 : 0;
  m.couleur('#3a3440').cylindre(x, 0, z, 0.2, 0.18, 0.85 + y * 0.6, 7);
  m.couleur(c).cylindre(x, 0.82 + y, z, 0.26, 0.2, 0.65, 8);
  m.couleur('#c99468').boule(x, 1.64 + y, z, 0.14, 0.17, 0.15, { seg: 8 });
  m.couleur('#2a2230').cylindre(x, 1.7 + y, z, 0.26, 0.05, 0.16, 10); // chapeau
  m.couleur(c).poutre([x + 0.24, 1.38 + y, z], [x + 0.38, 1.05 + y, z + 0.3], 0.06, 5).poutre([x - 0.24, 1.38 + y, z], [x - 0.4, 1.25 + y, z + 0.32], 0.06, 5);
}

function lanterne(lueur, m, x, y, z, c = '#ffc46a') { m.couleur('#3a2c20').poutre([x, y + 0.4, z], [x, y + 0.9, z], 0.025, 4); lueur.couleur(c).boule(x, y + 0.18, z, 0.17, 0.22, 0.17, { seg: 8 }); }

function caseSurPilotis(m, lueur, c, h) {
  for (const x of [-1.6, 1.6]) for (const z of [-1.2, 1.2]) m.couleur('#6b4a2e').poutre([x, 0, z], [x, 3.6, z], 0.1, 5);
  m.couleur('#9a7146').boite(0, 0.9, 0, 3.8, 0.14, 3.2);
  m.couleur('#b98a52').boite(0, 2.1, -0.5, 3.1, 2.2, 1.9);
  m.couleur('#4a3020').boite(-0.7, 1.8, 0.47, 0.8, 1.6, 0.06);
  lueur.couleur('#ffb75a').boite(0.75, 2.2, 0.47, 0.8, 0.7, 0.06);
  m.couleur('#c9a45c').pignon(0, 3.2, -0.2, 4.6, 1.7, 3.9);
  lanterne(lueur, m, 1.6, 2.2, 1.5);
  personnage(m, 0.6, 1.1, ['#a63a30', '#3f6d8c', '#c8a13a'][Math.floor(h() * 3)]);
}

function stele(m, lueur, c, h, i) {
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

function jungle(m, lueur, c, h, i) {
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

function murFort(m, lueur, c, h) {
  m.couleur('#8a7a68').pose(0, 0, -0.6, 4, 3.6, 0.9);
  for (let k = -1; k <= 1; k++) m.pose(k * 1.4, 3.6, -0.6, 0.8, 0.7, 0.9);
  m.couleur('#3a3230').boite(0, 1.6, -0.12, 0.9, 1, 0.1); // embrasure
  m.couleur('#2e3134').poutre([0, 1.5, -0.2], [0, 1.65, 1.1], 0.2, 9, 0.16);
  personnage(m, -1.3, 0.7, '#a63a30'); personnage(m, 1.3, 0.8, '#2f4a6b');
  lueur.couleur('#ff9a3a').boule(0, 1.7, 1.25, 0.14, 0.14, 0.14, { seg: 6 });
}

function prison(m, lueur, c, h) {
  m.couleur('#6f6f7a').pose(0, 0, -0.9, 3.8, 3.8, 0.7).pose(-1.75, 0, 0, 0.5, 3.8, 1.4).pose(1.75, 0, 0, 0.5, 3.8, 1.4).pose(0, 3.4, 0, 3.8, 0.6, 1.6);
  m.couleur('#2e3134'); for (let k = -3; k <= 3; k++) m.poutre([k * 0.42, 0, 0.6], [k * 0.42, 3.4, 0.6], 0.045, 5);
  m.poutre([-1.5, 1.7, 0.6], [1.5, 1.7, 0.6], 0.05, 5);
  personnage(m, -0.5, 0.05, '#8a7a5c'); personnage(m, 0.6, -0.1, '#5a5a6a');
  lanterne(lueur, m, 1.9, 2.4, 1);
}

function table(m, lueur, c, h) {
  m.couleur('#7a5236').boite(0, 0.22, 0, 4.2, 0.44, 3.4);
  m.couleur('#a4744a').cylindre(0, 1.1, 0.1, 0.85, 0.85, 0.07, 14).cylindre(0, 0.44, 0.1, 0.1, 0.1, 0.66, 6);
  m.couleur('#f4efe2').cylindre(0.3, 1.17, 0.2, 0.16, 0.18, 0.03, 10).cylindre(-0.35, 1.17, -0.05, 0.16, 0.18, 0.03, 10);
  lueur.couleur('#ffd98a').cylindre(0, 1.17, 0.1, 0.05, 0.05, 0.22, 6);
  m.avec(new Matrix4().makeTranslation(0, 0.44, 0), () => { personnage(m, -1.15, 0.1, ['#c8553d', '#e0a93b', '#5a7d4f'][Math.floor(h() * 3)], true); personnage(m, 1.15, 0.1, ['#3d6f8e', '#8a4f7d', '#d9d4c7'][Math.floor(h() * 3)], true); });
  for (const x of [-1.9, 1.9]) m.couleur('#6b4a2e').poutre([x, 0.4, -1.5], [x, 3.6, -1.5], 0.07, 5);
  m.poutre([-1.9, 3.5, -1.5], [1.9, 3.5, -1.5], 0.05, 5);
  for (const x of [-1.2, 0, 1.2]) lanterne(lueur, m, x, 2.6, -1.5, ['#ff8a5a', '#ffd06a', '#ff6a7a'][Math.floor(h() * 3)]);
}

export { texturePeinte, Mesh, PlaneGeometry, MeshBasicMaterial, jalons };
