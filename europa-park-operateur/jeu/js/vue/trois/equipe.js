// Les imprévus vus en 3D : le visiteur égaré ou souffrant, l'objet tombé, les équipes en gilet, l'orage.
import { InstancedMesh, Matrix4, Vector3, Quaternion, Color, DynamicDrawUsage, Mesh, MeshBasicMaterial, BufferGeometry, BufferAttribute, AdditiveBlending } from '../../../lib/three.js';
import { Modele } from './geo.js';
import { modeleDebout, modelesPassager, PEAUX } from './vehicules.js';
import { nouveauRepere } from '../../moteur/reperes.js';
import { SORTIE, PROFONDEUR } from './gare.js';
import { FICHES } from '../../moteur/imprevus.js';

const N = 3; // le visiteur, puis deux équipiers
const HAUT = new Vector3(0, 1, 0);
const M = new Matrix4(); const Q = new Quaternion(); const P = new Vector3(); const E = new Vector3();
const f = nouveauRepere();
const GILETS = { securite: '#e8d23a', secours: '#d63a34', technique: '#ef7d1f', nettoyage: '#2f9c84' };
const lisse = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

export class Equipe {
  constructor(monde) {
    this.monde = monde;
    this.lieu = null; // { cible, camera } de l'imprévu en cours
    this.type = null;
    const pieces = modeleDebout();
    const assis = modelesPassager();
    const { mat, lueur } = monde.matieres;
    this.corps = {};
    for (const nom of ['corps', 'jambes', 'tete', 'cheveux']) {
      const im = new InstancedMesh(pieces[nom].geometrie(), mat, N);
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.frustumCulled = false; im.visible = false;
      for (let i = 0; i < N; i++) im.setColorAt(i, new Color('#ffffff'));
      monde.scene.add(im);
      this.corps[nom] = im;
    }
    // La même personne, assise par terre pendant qu'on s'occupe d'elle.
    this.assis = Object.entries({ corps: '#6f9cc4', jambes: '#3d4a63', tete: PEAUX[0], cheveux: '#4a3020', bras: PEAUX[0] }).map(([nom, c]) => {
      const o = new Mesh(assis[nom].geometrie(), mat.clone());
      o.material.color.set(c); o.visible = false; o.matrixAutoUpdate = false;
      monde.scene.add(o);
      return [nom, o];
    });
    const objet = new Modele().couleur('#c8302c').boite(0, 0.09, 0, 0.5, 0.18, 0.36).couleur('#2c2f31').boite(0.12, 0.2, 0, 0.16, 0.04, 0.3).couleur('#f0c04a').boite(-0.2, 0.1, 0, 0.06, 0.2, 0.38);
    this.objet = new Mesh(objet.geometrie(), mat); // un sac à dos
    this.repere = new Mesh(new Modele().couleur('#ffb52e').cylindre(0, 0, 0, 0.9, 0.9, 0.02, 20).geometrie(), lueur);
    this.repere.material = new MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: 0.4, depthWrite: false });
    for (const o of [this.objet, this.repere]) { o.visible = false; monde.scene.add(o); }
    this.pluie();
  }

  pluie() {
    const n = 900;
    this.gouttes = Array.from({ length: n }, () => [Math.random() * 44 - 22, Math.random() * 26, Math.random() * 44 - 22, 17 + Math.random() * 8]);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 9), 3).setUsage(DynamicDrawUsage));
    this.averse = new Mesh(g, new MeshBasicMaterial({ color: '#9fb4c0', transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, fog: false, side: 2 }));
    this.averse.frustumCulled = false; this.averse.visible = false;
    this.monde.scene.add(this.averse);
    this.ciel = 0; // 0 beau temps, 1 orage
    this.eclair = 0;
  }

  poser(i, p, vers, dy = 0) {
    M.compose(P.set(p[0], p[1] + dy, p[2]), Q.setFromAxisAngle(HAUT, Math.atan2(p[0] - vers[0], p[2] - vers[2])), E.set(1, 1, 1));
    for (const im of Object.values(this.corps)) im.setMatrixAt(i, M);
  }

  cacher(i) { M.makeScale(0, 0, 0); for (const im of Object.values(this.corps)) im.setMatrixAt(i, M); }

  habiller(type) {
    const gilet = GILETS[FICHES[type]?.equipe] ?? '#e8d23a';
    const c = (im, i, v) => im.setColorAt(i, new Color(v));
    c(this.corps.corps, 0, '#6f9cc4'); c(this.corps.jambes, 0, '#3d4a63'); c(this.corps.tete, 0, PEAUX[0]); c(this.corps.cheveux, 0, '#4a3020');
    for (const i of [1, 2]) { c(this.corps.corps, i, gilet); c(this.corps.jambes, i, '#2b3136'); c(this.corps.tete, i, PEAUX[i]); c(this.corps.cheveux, i, type === 'panne' || type === 'objet' ? '#f4f1e4' : '#22282b'); }
    for (const im of Object.values(this.corps)) im.instanceColor.needsUpdate = true;
  }

  /** Endroit où l'imprévu se passe. */
  situer(i) {
    const { monde } = this; const { rq, trace, a } = monde;
    const d = rq.longueur / 2; const h = rq.plancher;
    const vue = (cible, camera) => { this.lieu = { cible, camera }; return cible; };
    if (i.type === 'intrusion') return vue(rq.vers3D(d - 0.3, h, rq.bord + 0.36), rq.vers3D(d + 3.6, h + 2.1, -(rq.bord + 0.5)));
    // Le véhicule peut être bien plus court que le quai : on se repère sur lui.
    const t = a.quai.train;
    if (t) monde.reperes.point(t.s, 0, 0, f);
    const u = t ? (f.p[0] - rq.centre[0]) * rq.dir[0] + (f.p[2] - rq.centre[1]) * rq.dir[1] : 0;
    this.u = u;
    // Nacelles suspendues : leur toit de feuilles boucherait la vue, la caméra passe devant le train, ou dessous.
    const suspendu = monde.att.id === 'arthur';
    if (i.type === 'malaise' && suspendu) return vue(rq.vers3D(u + 1, h, rq.bord + 1.35), rq.vers3D(u + monde.att.longueurTrain / 2 + 1.4, h + 2.3, rq.bord - 0.2));
    if (i.type === 'malaise') return vue(rq.vers3D(u + 1, h, rq.bord + 1.35), rq.vers3D(u - 3.4, h + 2.5, -(rq.bord + 0.8)));
    if (i.type === 'salissure') return vue(rq.vers3D(u, h, rq.bord * 0.5), rq.vers3D(u - 6, h + (suspendu ? 1.5 : 2.9), -(rq.bord + 1.1)));
    if (i.type === 'orage') { this.lieu = null; return null; }
    // Sur la voie : la fin du bloc, là où passe la passerelle ; ou à côté du train arrêté sur son lift.
    const z = a.blocs[i.bloc].fin;
    const s = i.train ? i.train.s : z.s0 + (z.s1 - z.s0) * 0.55;
    monde.reperes.point(s, i.train ? monde.att.longueurTrain / 2 + 2.2 : 0, 0, f);
    const n = Math.hypot(f.t[0], f.t[2]) || 1;
    this.cote = [-f.t[2] / n, f.t[0] / n]; this.sens = [f.t[0] / n, f.t[2] / n];
    this.pente = f.t[1];
    // Près du quai, la caméra se met du côté de la sortie : la cabine et la file boucheraient la vue.
    if (Math.hypot(f.p[0] - rq.centre[0], f.p[2] - rq.centre[1]) < d + 45 && this.cote[0] * rq.vers[0] + this.cote[1] * rq.vers[1] > 0) this.cote = this.cote.map((v) => -v);
    const c = [...f.p];
    const dedans = monde.lumiere(((s % trace.L) + trace.L) % trace.L) !== null;
    const r = dedans ? 5 : 9;
    return vue([c[0], c[1] + 0.5, c[2]], [c[0] + this.cote[0] * r * 0.8 - this.sens[0] * r * 0.7, c[1] + (dedans ? 2.4 : 4.2), c[2] + this.cote[1] * r * 0.8 - this.sens[1] * r * 0.7]);
  }

  animer(dt) {
    const { monde } = this;
    const i = monde.a.imprevus.actif;
    this.temps(i, dt);
    if (!i || i.type === 'orage') {
      if (this.type) this.ranger();
      if (i) this.type = 'orage';
      return;
    }
    if (this.type !== i.type) { this.ranger(); this.type = i.type; this.habiller(i.type); this.ou = this.situer(i); for (const im of Object.values(this.corps)) im.visible = true; }
    const t = monde.temps; const { rq } = monde;
    const u = i.phase === 'signale' ? 0 : monde.a.imprevus.avancement;
    const arrive = i.phase === 'route' ? lisse(u) : i.phase === 'travail' ? 1 : 0;
    const repart = i.phase === 'travail' ? lisse((u - 0.72) / 0.28) : 0;
    const surQuai = i.type === 'intrusion' || i.type === 'malaise' || i.type === 'salissure';
    const lieu = this.ou;

    // Le visiteur
    if (i.type === 'intrusion') {
      const p = [...lieu];
      const pas = Math.sin(t * 0.9) * 1.1 * (1 - arrive);
      p[0] += rq.dir[0] * pas; p[2] += rq.dir[1] * pas;
      const sortie = rq.vers3D(0, rq.plancher, rq.bord + PROFONDEUR + 1);
      const q = p.map((v, c) => v + (sortie[c] - v) * repart);
      this.poser(0, q, repart ? sortie : rq.vers3D(rq.longueur, 0, 0), Math.abs(Math.sin(t * 5)) * 0.03);
    } else this.cacher(0);
    const malade = i.type === 'malaise' && repart < 0.5;
    for (const [nom, o] of this.assis) {
      o.visible = malade;
      if (!malade) continue;
      o.matrix.compose(P.set(lieu[0], lieu[1] + 0.06, lieu[2]), Q.setFromAxisAngle(HAUT, Math.atan2(rq.vers[0], rq.vers[1])), E.set(1, 1, 1));
      if (nom === 'bras') o.matrix.multiply(M.makeTranslation(0, 0.53, 0.05));
      o.matrixWorldNeedsUpdate = true;
    }

    // L'équipe : elle monte par l'escalier, ou suit la passerelle le long de la voie.
    for (const k of [1, 2]) {
      if (!arrive) { this.cacher(k); continue; }
      let depart; let place;
      if (surQuai) {
        const v = i.type === 'salissure' ? -(rq.bord + SORTIE - 0.4) : rq.bord + PROFONDEUR - 0.2;
        depart = rq.vers3D(k * 0.8 - 1.2, rq.plancher, v);
        place = rq.vers3D(0, rq.plancher, i.type === 'salissure' ? -(rq.bord + 0.55) : 0);
        if (i.type === 'salissure') place = rq.vers3D(this.u + (k - 1.5) * 2.6 + Math.sin(t * 0.7 + k) * 0.7, rq.plancher, -(rq.bord + 0.55));
        else place = [lieu[0] + rq.dir[0] * (k === 1 ? 0.85 : -0.85) + rq.vers[0] * 0.25, lieu[1], lieu[2] + rq.dir[1] * (k === 1 ? 0.85 : -0.85) + rq.vers[1] * 0.25];
      } else {
        const d = k === 1 ? 1.5 : -0.6; const e = monde.att.vehicule === 'bateau' && Math.abs(this.pente) < 0.05 ? 2.4 : 1.35;
        place = [lieu[0] - this.sens[0] * d + this.cote[0] * e, lieu[1] - 0.5 - this.pente * d + 0.05, lieu[2] - this.sens[1] * d + this.cote[1] * e];
        const loin = 11 + k * 1.3;
        depart = [place[0] - this.sens[0] * loin, place[1] - this.pente * loin, place[2] - this.sens[1] * loin];
      }
      const w = arrive * (1 - repart);
      const q = depart.map((v, c) => v + (place[c] - v) * w);
      const marche = w > 0.02 && w < 0.98;
      this.poser(k, q, marche && repart === 0 ? place : repart ? depart : [lieu[0], 0, lieu[2]], marche ? Math.abs(Math.sin(t * 8 + k)) * 0.06 : i.phase === 'travail' ? -0.06 + Math.sin(t * 3 + k * 2) * 0.05 : 0);
    }
    for (const im of Object.values(this.corps)) im.instanceMatrix.needsUpdate = true;

    this.objet.visible = i.type === 'objet' && !(i.phase === 'travail' && u > 0.6);
    if (this.objet.visible) { this.objet.position.set(lieu[0], lieu[1] - 0.3, lieu[2]); this.objet.rotation.set(0.1, 0.7, 0.16); }
    this.repere.visible = i.phase === 'signale' && i.type !== 'panne';
    if (this.repere.visible) {
      const k = 0.7 + ((t * 0.9) % 1) * 0.8;
      this.repere.position.set(lieu[0], surQuai ? lieu[1] + 0.03 : lieu[1] - 0.32, lieu[2]); this.repere.scale.set(k, 1, k);
      this.repere.material.opacity = 0.55 * (1 - ((t * 0.9) % 1));
    }
    if (i.type === 'panne' && Math.random() < dt * (i.phase === 'travail' ? 26 : 9)) {
      for (let n = 0; n < 5; n++) monde.particules.lancer('etincelle', lieu[0], lieu[1] - 0.3, lieu[2], (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.09);
    }
  }

  ranger() {
    this.type = null; this.lieu = null;
    for (const im of Object.values(this.corps)) im.visible = false;
    for (const [, o] of this.assis) o.visible = false;
    this.objet.visible = this.repere.visible = false;
  }

  /** Le temps qu'il fait : le ciel s'assombrit, il pleut, un éclair passe. */
  temps(i, dt) {
    const cible = i?.type === 'orage' ? 1 : 0;
    if (!cible && this.ciel === 0) return;
    this.ciel = cible ? Math.min(1, this.ciel + dt / 4) : Math.max(0, this.ciel - dt / 5);
    if (cible && Math.random() < dt / 7) this.eclair = 1;
    this.eclair = Math.max(0, this.eclair - dt * 4);
    this.monde.assombrir(this.ciel, this.eclair);
    const c = this.monde.camera;
    this.averse.visible = this.ciel > 0.2 && !!c && !this.monde.aCouvert(c.position);
    if (!this.averse.visible) return;
    this.averse.position.copy(c.position);
    this.averse.material.opacity = 0.34 * this.ciel;
    const p = this.averse.geometry.attributes.position.array;
    this.gouttes.forEach((g, n) => {
      g[1] -= g[3] * dt;
      if (g[1] < -13) g[1] += 26;
      p.set([g[0], g[1], g[2], g[0] + 0.022, g[1], g[2] + 0.022, g[0] + 0.05, g[1] + 0.75, g[2]], n * 9);
    });
    this.averse.geometry.attributes.position.needsUpdate = true;
  }
}
