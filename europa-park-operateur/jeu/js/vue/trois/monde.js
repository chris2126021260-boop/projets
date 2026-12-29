// Le monde 3D d'une attraction : assemble décor, voie, quai et trains, et les fait vivre d'après l'automate.
import {
  Scene, Fog, Color, Group, Mesh, InstancedMesh, HemisphereLight, DirectionalLight, Matrix4, Vector3, Quaternion,
  InstancedBufferAttribute, DynamicDrawUsage, PlaneGeometry, MeshBasicMaterial, Euler,
} from '../../../lib/three.js';
import { Reperes, nouveauRepere } from '../../moteur/reperes.js';
import { Modele, alea, rgb } from './geo.js';
import { creerMatieres, animerEaux, texturePeinte } from './matieres.js';
import { construireEnvirons, HORIZON } from './environs.js';
import { construireVoie, tableLumiere } from './voie.js';
import { Passage } from './passage.js';
import { construireQuai, construirePortique, repereQuai, placesAttente, PROFONDEUR, SORTIE } from './gare.js';
import {
  ENGINS, sieges, modeleVoiture, chassisEuromir, modelesPassager, modeleDebout, modeleHarnais, modeleMains,
  VETEMENTS, PANTALONS, PEAUX, CHEVEUX,
} from './vehicules.js';
import { decorDe } from './decors.js';
import { morceler } from './morceaux.js';
import { Particules } from './particules.js';
import { Equipe } from './equipe.js';

const ZERO = new Matrix4().makeScale(0, 0, 0);
const X = new Vector3(); const Y = new Vector3(); const Z = new Vector3(); const P = new Vector3();
const M = new Matrix4(); const M2 = new Matrix4(); const Q = new Quaternion(); const E = new Euler();
const UN = new Vector3(1, 1, 1);
const HAUT = new Vector3(0, 1, 0);
const f1 = nouveauRepere(); const f2 = nouveauRepere();

const SOLEIL = 2.5; const LUEUR_CIEL = 2.15; // force des deux lumières du décor
const lisse = (x) => x * x * (3 - 2 * x);

export class Monde {
  /**
   * @param entree    { attraction, trace, automate }
   * @param terrain   { circuits, objets } communs au plan
   */
  constructor(entree, terrain) {
    this.att = entree.attraction;
    this.trace = entree.trace;
    this.a = entree.automate;
    this.k = terrain.circuits.find((c) => c.att === this.att);
    this.temps = 0;
    const { att, trace } = this;
    const decor = decorDe(att);
    this.decor = decor;
    this.sol = decor.sol ?? 0;
    this.reperes = new Reperes(att, trace, this.sol);
    this.rq = repereQuai(this.k, this.sol, this.reperes);
    this.engin = ENGINS[att.id];
    this.passage = new Passage(att, this.reperes, terrain.circuits); // rien ne sera posé sur le chemin des trains
    this.sieges = sieges(this.engin);
    this.pas = att.longueurTrain / att.voitures;
    this.uTrain = (trace.zones.find((z) => z.t === 'gare').s1 - 0.6 - att.longueurTrain / 2) - (this.rq.s0 + this.rq.s1) / 2;

    this.scene = new Scene();
    this.scene.fog = new Fog(new Color(HORIZON), 180, 2300);
    this.scene.background = new Color(HORIZON);
    this.matieres = creerMatieres();
    this.eclairer();

    const ctx = {
      att, trace, reperes: this.reperes, rq: this.rq, k: this.k, sol: this.sol, matieres: this.matieres, scene: this.scene, passage: this.passage, pieds: [],
      m: new Modele(), b: new Modele(), peint: new Modele(), lueur: new Modele(), halo: new Modele(), verre: new Modele(), eau: new Modele(),
      lampes: [], animations: [],
    };
    decor.preparer?.(ctx);
    for (let v = 0; v < 24; v += 0.25) { const [x, , z] = this.rq.vers3D(0, 1, v); if (decor.interieur?.(x, 1, z, -1, ctx)) this.rq.facade = v; }
    this.rq.allee = Math.max(this.rq.allee, this.rq.facade + 5.5); // l'entrée se fait depuis l'extérieur du bâtiment
    ctx.lumiere = decor.interieur ? tableLumiere(this.reperes, (x, y, z, s) => decor.interieur(x, y, z, s, ctx), ctx.lampes, decor.ambiante ?? '#1a1c20') : () => null;
    this.lumiere = ctx.lumiere;
    this.ctx = ctx;

    this.environs = construireEnvirons({
      k: this.k, circuits: terrain.circuits, objets: terrain.objets, matieres: this.matieres, reperes: this.reperes, gabarit: this.passage.gabarit,
      couvert: decor.interieur && ((x, z) => decor.interieur(x, 1, z, -1, ctx)),
    });
    this.scene.add(this.environs);
    this.rangees = this.calculerRangees();
    construireQuai({ k: this.k, rq: this.rq, m: ctx.m, b: ctx.b, verre: ctx.verre, lueur: ctx.lueur, rangees: this.rangees, passage: this.passage });
    this.manques = construireVoie({
      att, trace, reperes: this.reperes, m: ctx.m, b: ctx.b, eau: ctx.eau, lumiere: ctx.lumiere, passage: this.passage, styleCanal: decor.canal, pieds: ctx.pieds,
      occupe: (x, y, z) => this.rq.occupe(x, y, z), sansPoteau: decor.sansPoteau && ((f) => decor.sansPoteau(f, ctx)), interdit: decor.interdit && ((x, y, z) => decor.interdit(x, y, z, ctx)),
    });
    ctx.manques = this.manques; decor.batir?.(ctx);
    const portique = construirePortique({ k: this.k, rq: this.rq, m: ctx.m, libre: (f) => ctx.essai(f) });
    this.assembler(ctx);
    this.construirePortillons();
    this.construireTrains();
    this.construireFoule();
    if (portique !== null) this.panneau(portique);
    this.particules = new Particules(this.scene); this.particules.clarte = decor.embruns ?? 1;
    this.equipe = new Equipe(this);
    this.visiteur = null; // { train, siege } quand le joueur est à bord
    this.figer();
  }

  eclairer() {
    const z = new HemisphereLight(0xdcebf7, 0xb9ae93, LUEUR_CIEL);
    const s = new DirectionalLight(0xfff1d6, SOLEIL);
    const b = this.trace.boite;
    const cx = (b.x0 + b.x1) / 2; const cz = (b.y0 + b.y1) / 2;
    const r = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2 + 26;
    s.position.set(cx + r * 0.62, r * 1.1, cz + r * 0.72);
    s.target.position.set(cx, 0, cz);
    s.castShadow = true;
    const c = s.shadow.camera;
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = r * 3.2;
    s.shadow.mapSize.set(r > 180 ? 4096 : 2048, r > 180 ? 4096 : 2048);
    s.shadow.bias = -0.0006; s.shadow.normalBias = 0.12;
    s.shadow.autoUpdate = false; s.shadow.needsUpdate = true; // le décor ne bouge pas : une seule fois suffit
    this.soleil = s;
    this.ambiance = z;
    this.scene.add(z, s, s.target);
  }

  /** Lumière d'orage : de 0 (beau temps) à 1 ; « eclair » ajoute un bref coup de blanc. */
  assombrir(orage, eclair) {
    this.soleil.intensity = SOLEIL * (1 - orage * 0.88);
    this.ambiance.intensity = LUEUR_CIEL * (1 - orage * 0.42) + eclair * 2.4;
    const c = this.environs.getObjectByName('ciel');
    const g = 1 - orage * 0.62 + eclair * 0.5;
    c.material.color.setRGB(g * (1 - orage * 0.12), g * (1 - orage * 0.05), g);
    this.scene.fog.color.set(HORIZON).multiplyScalar(Math.min(1, 1 - orage * 0.7 + eclair * 0.4));
    this.scene.fog.far = 2300 - orage * 1700;
    this.scene.fog.near = 180 - orage * 140;
  }

  /** Vrai si ce point est sous un toit : bâtiment, tunnel ou quai couvert. */
  aCouvert(p) {
    const { rq } = this;
    const dx = p.x - rq.centre[0]; const dz = p.z - rq.centre[1];
    const u = Math.abs(dx * rq.dir[0] + dz * rq.dir[1]); const v = dx * rq.vers[0] + dz * rq.vers[1];
    if (u < rq.longueur / 2 + 1.8 && v < rq.bord + PROFONDEUR + 1 && v > -(rq.bord + SORTIE + 1) && p.y < rq.plancher + 6) return true;
    return !!this.decor.interieur?.(p.x, p.y, p.z, -1, this.ctx);
  }

  assembler(ctx) {
    const { matieres: t } = this;
    const fixes = [];
    const poser = (modele, mat, ombre) => {
      if (modele.vide) return null;
      const o = new Mesh(modele.geometrie(), mat);
      o.castShadow = ombre; o.receiveShadow = ombre;
      this.scene.add(o);
      fixes.push(o);
      return o;
    };
    poser(ctx.m, t.mat, true);
    poser(ctx.b, t.brillant, true);
    poser(ctx.peint, t.peint, false);
    poser(ctx.lueur, t.lueur, false);
    poser(ctx.verre, t.verre, false);
    poser(ctx.halo, t.halo, false);
    const canal = poser(ctx.eau, t.eau(this.decor.eau ?? { fond: '#2a7f92' }), false); if (canal) canal.name = 'canal';
    this.environs.traverse((o) => { if (o.isMesh && o.name !== 'ciel') fixes.push(o); });
    fixes.forEach(morceler);
    for (const n of ['m', 'b', 'peint', 'lueur', 'verre', 'halo', 'eau']) ctx[n] = null; // libère la mémoire
  }

  /** Le décor ne bouge plus : inutile de recalculer ses positions à chaque image. */
  figer() {
    this.scene.updateMatrixWorld(true);
    this.environs.traverse((o) => { o.matrixAutoUpdate = false; });
  }

  // --- Quai ------------------------------------------------------------------------------------------------

  /** Abscisse de chaque rang sur le quai quand le train est à sa place. */
  calculerRangees() {
    const u = [];
    for (let v = 0; v < this.att.voitures; v++) {
      const c = this.uTrain + ((this.att.voitures - 1) / 2 - v) * this.pas;
      if (this.engin.dosADos) u.push(c); else for (const z of this.engin.rangs) u.push(c - z);
    }
    return u.filter((x) => Math.abs(x) < this.rq.longueur / 2 + 0.8);
  }

  construirePortillons() {
    const m = new Modele().couleur('#f0b51f');
    for (const y of [0.95, 0.72, 0.5]) m.poutre([0, y, 0], [0.78, y, 0], 0.022, 5);
    m.poutre([0.78, 0.46, 0], [0.78, 0.99, 0], 0.024, 5);
    const im = new InstancedMesh(m.geometrie(), this.matieres.brillant, Math.max(1, this.rangees.length));
    im.frustumCulled = false;
    this.portillons = im;
    this.scene.add(im);
    const v = new Modele(); // voyant au bout du quai : rouge, puis vert quand le départ est donné
    v.couleur([1, 1, 1]).boule(0, 0, 0, 0.13, 0.13, 0.13, { seg: 10 });
    this.feu = new InstancedMesh(v.geometrie(), this.matieres.lueur, 2);
    const demi = this.rq.longueur / 2 + 0.6;
    [0, 1].forEach((i) => { const p = this.rq.vers3D(demi, this.rq.plancher + 2.6 - i * 0.36, this.rq.bord + 0.4); this.feu.setMatrixAt(i, M.makeTranslation(...p)); this.feu.setColorAt(i, new Color('#200')); });
    this.scene.add(this.feu);
  }

  /** Le nom de l'attraction, des deux côtés du portique d'entrée. */
  panneau(v) {
    const { rq, att } = this;
    const t = texturePeinte(1024, 180, (c, w, h) => {
      c.fillStyle = '#1d2528'; c.fillRect(0, 0, w, h);
      c.strokeStyle = att.couleur === '#20222a' ? '#c98a4a' : att.couleur; c.lineWidth = 12; c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#fbf6e6'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let taille = 112;
      do { c.font = `700 ${taille}px "Barlow Condensed", sans-serif`; taille -= 4; } while (c.measureText(att.nom).width > w - 90);
      c.fillText(att.nom, w / 2, h / 2 + 6);
    });
    const g = new PlaneGeometry(6.7, 1.18);
    const mat = new MeshBasicMaterial({ map: t });
    for (const s of [1, -1]) {
      const o = new Mesh(g, mat);
      o.position.set(...rq.vers3D(0, 3.85, v + 0.14 * s));
      o.lookAt(...rq.vers3D(0, 3.85, v + 2 * s));
      this.scene.add(o);
    }
  }

  // --- Trains ------------------------------------------------------------------------------------------------

  construireTrains() {
    const { att, a } = this;
    const nT = a.trains.length; const nV = att.voitures;
    const mat = this.matieres.train;
    const instancier = (geo, n, materiau = mat) => {
      const im = new InstancedMesh(geo, materiau, n);
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.frustumCulled = false;
      im.receiveShadow = true;
      for (let i = 0; i < n; i++) { im.setMatrixAt(i, ZERO); im.setColorAt(i, new Color(1, 1, 1)); }
      im.instanceColor.setUsage(DynamicDrawUsage);
      this.scene.add(im);
      return im;
    };
    // Une voiture = une partie fixe et une partie peinte, qui prend la couleur de son train.
    const tete = modeleVoiture(att, true); const suite = modeleVoiture(att, false);
    const poser = (m, n) => (n && !m.vide ? instancier(m.geometrie(), n) : null);
    this.tetes = [poser(tete.fixe, nT), poser(tete.livree, nT)];
    this.suites = [poser(suite.fixe, nT * (nV - 1)), poser(suite.livree, nT * (nV - 1))];
    this.livrees = a.trains.map((_, i) => rgb(this.engin.livrees[i % this.engin.livrees.length]));
    this.chassis = att.rondes ? instancier(chassisEuromir(this.pas).geometrie(), nT * nV) : null;

    // Passagers : mêmes positions pour le corps, les jambes, la tête et les cheveux.
    const n = nT * nV * this.sieges.length;
    const pieces = modelesPassager();
    this.pMat = new InstancedBufferAttribute(new Float32Array(n * 16), 16).setUsage(DynamicDrawUsage);
    this.passagers = {};
    this.teintes = {};
    const h = alea(31);
    for (const [nom, palette] of [['corps', VETEMENTS], ['jambes', PANTALONS], ['tete', PEAUX], ['cheveux', CHEVEUX]]) {
      const im = instancier(pieces[nom].geometrie(), n);
      im.instanceMatrix = this.pMat;
      const t = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) t.set(rgb(palette[Math.floor(h() * palette.length)]), i * 3);
      im.instanceColor.array.set(t);
      this.passagers[nom] = im; this.teintes[nom] = t;
    }
    this.bras = instancier(pieces.bras.geometrie(), n);
    for (let i = 0; i < n; i++) this.bras.instanceColor.array.set(h() < 0.6 ? this.teintes.tete.subarray(i * 3, i * 3 + 3) : this.teintes.corps.subarray(i * 3, i * 3 + 3), i * 3);
    this.teintes.bras = this.bras.instanceColor.array.slice();
    this.enthousiasme = Array.from({ length: n }, h); // certains lèvent les bras, d'autres non
    this.barres = att.harnais ? instancier(modeleHarnais(att.id).geometrie(), n) : null;

    // Ombre portée des voitures : une tache au sol, sans recalculer les ombres du décor.
    const o = new Modele().couleur('#26301c').disque(0, 0, 0, 0.5, 10);
    this.ombres = instancier(o.geometrie(), nT * nV, new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.33, depthWrite: false }));
    this.poses = Array.from({ length: nT * nV }, () => new Matrix4());

    this.mains = new Mesh(modeleMains(att.id).geometrie(), mat);
    this.mains.visible = false; this.mains.matrixAutoUpdate = false; this.mains.frustumCulled = false;
    this.scene.add(this.mains);
  }

  /** Repère d'une voiture : deux points de la voie, à l'avant et à l'arrière. */
  poseVoiture(t, v, sortie) {
    const d = ((this.att.voitures - 1) / 2 - v) * this.pas;
    const e = this.pas * 0.36;
    const s = t.s + t.v * (this.a.marche || t.v > 0.05 ? this.a.reste : 0); // entre deux pas de calcul
    this.reperes.point(s, d + e, t.pivot, f1);
    this.reperes.point(s, d - e, t.pivot, f2);
    Z.set(f2.p[0] - f1.p[0], f2.p[1] - f1.p[1], f2.p[2] - f1.p[2]);
    if (Z.lengthSq() < 1e-6) Z.set(-f1.t[0], -f1.t[1], -f1.t[2]);
    Z.normalize();
    Y.set(f1.u[0] + f2.u[0], f1.u[1] + f2.u[1], f1.u[2] + f2.u[2]);
    X.crossVectors(Y, Z).normalize();
    Y.crossVectors(Z, X);
    P.set((f1.p[0] + f2.p[0]) / 2, (f1.p[1] + f2.p[1]) / 2, (f1.p[2] + f2.p[2]) / 2);
    sortie.makeBasis(X, Y, Z).setPosition(P);
    if (this.att.vehicule === 'bateau') { // le bateau roule un peu sur l'eau
      const w = this.temps * 1.7 + t.no * 2.1; const k = Math.min(1, 1.6 / (1 + t.v));
      sortie.multiply(M2.makeRotationFromEuler(E.set(Math.sin(w * 0.8) * 0.012 * k, 0, Math.sin(w) * 0.022 * k)));
    }
    return sortie;
  }

  /** Combien de passagers dans ce train, et position de son harnais (1 : verrouillé). */
  etatTrain(t) {
    const q = this.a.quai;
    if (q.train === t) return { n: 0, harnais: this.att.harnais ? lisse(q.harnais) : 0, quai: true };
    const zone = t.zone ?? null;
    if (zone?.t === 'debarquement' && t.kMax === t.k && t.v < 0.05) { // descente, gérée par l'équipe
      const u = Math.min(1, t.attente / (zone.pause * 0.75));
      return { n: Math.round(t.passagers * (1 - Math.max(0, (u - 0.25) / 0.75))), harnais: 1 - Math.min(1, u * 4) };
    }
    return { n: t.passagers, harnais: t.passagers || !q.separe ? 1 : 0 };
  }

  placerTrains(camera) {
    const { a, att, sieges: places, engin: e } = this;
    const nV = att.voitures; const nS = places.length;
    const cx = camera.position.x; const cy = camera.position.y; const cz = camera.position.z;
    let bouge = false;
    a.trains.forEach((t, i) => {
      const et = this.etatTrain(t);
      const levee = t.v > 7 ? Math.min(1, (t.v - 7) / 5) : 0;
      for (let v = 0; v < nV; v++) {
        const iv = i * nV + v;
        const pose = this.poseVoiture(t, v, this.poses[iv]);
        let caisse = pose;
        if (this.chassis) { // Euro-Mir : la nacelle tourne sur son châssis
          this.chassis.setMatrixAt(iv, pose);
          caisse = M2.copy(pose).multiply(M.makeRotationY((t.angle * Math.PI) / 180));
        }
        const [rames, ir] = v === 0 ? [this.tetes, i] : [this.suites, i * (nV - 1) + v - 1];
        for (const im of rames) im?.setMatrixAt(ir, caisse);
        const s = t.s + ((nV - 1) / 2 - v) * this.pas;
        const lu = this.lumiere(((s % this.trace.L) + this.trace.L) % this.trace.L);
        const [lr, lg, lb] = lu ?? [1, 1, 1];
        const teinter = (im, j, c = BLANC) => { im.instanceColor.array[j * 3] = c[0] * lr; im.instanceColor.array[j * 3 + 1] = c[1] * lg; im.instanceColor.array[j * 3 + 2] = c[2] * lb; };
        if (rames[0]) teinter(rames[0], ir);
        if (rames[1]) teinter(rames[1], ir, this.livrees[i]);
        if (this.chassis) teinter(this.chassis, iv);
        // Ombre au sol
        const px = caisse.elements[12]; const py = caisse.elements[13]; const pz = caisse.elements[14];
        const l = this.soleil.position; const lt = this.soleil.target.position;
        const kx = (l.x - lt.x) / l.y; const kz = (l.z - lt.z) / l.y;
        if (lu || py > 45 || att.vehicule === 'bateau') this.ombres.setMatrixAt(iv, ZERO);
        else this.ombres.setMatrixAt(iv, M.compose(P.set(px - kx * py, 0.05, pz - kz * py), Q.setFromAxisAngle(HAUT, Math.atan2(caisse.elements[8], caisse.elements[10])), X.set(e.large * (1 + py * 0.02), 1, this.pas * (1.05 + py * 0.02))));

        const loin = (px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2 > 210 * 210;
        const ici = M2 === caisse ? M2.clone() : caisse;
        for (let j = 0; j < nS; j++) {
          const k = iv * nS + j;
          const [x, y, z, sens] = places[j];
          const rang = v * nS + j;
          const occupe = !loin && (et.quai ? this.assis[rang] === 1 : rang < et.n) && !(this.visiteur && this.visiteur.train === t && this.visiteur.siege === rang);
          if (occupe) {
            M.makeTranslation(x, y, z);
            if (sens < 0) M.multiply(RETOURNE);
            M.premultiply(ici);
            M.toArray(this.pMat.array, k * 16);
            const leve = Math.max(0, levee - this.enthousiasme[k] * 0.9) * (this.enthousiasme[k] < 0.55 ? 1 : 0);
            BR.makeRotationX(leve * 2.5 + (leve > 0 ? Math.sin(this.temps * 9 + k) * 0.08 : 0)).setPosition(0, 0.53, 0.05);
            this.bras.setMatrixAt(k, BR.premultiply(M));
            if (lu || this.etaitDedans) for (const nom of ['corps', 'jambes', 'tete', 'cheveux', 'bras']) {
              const c = (nom === 'bras' ? this.bras : this.passagers[nom]).instanceColor.array; const t0 = this.teintes[nom];
              c[k * 3] = t0[k * 3] * lr; c[k * 3 + 1] = t0[k * 3 + 1] * lg; c[k * 3 + 2] = t0[k * 3 + 2] * lb;
            }
          } else {
            ZERO.toArray(this.pMat.array, k * 16);
            this.bras.setMatrixAt(k, ZERO);
          }
          if (this.barres) {
            if (loin) this.barres.setMatrixAt(k, ZERO);
            else if (this.visiteur && this.visiteur.train === t && this.visiteur.siege === rang) this.barres.setMatrixAt(k, ZERO); // la vôtre est dessinée avec vos mains
            else {
              M.makeRotationX(-(1 - et.harnais) * 1.15).setPosition(x, y - 0.32, z - 0.46 * sens);
              if (sens < 0) M.multiply(RETOURNE);
              this.barres.setMatrixAt(k, M.premultiply(ici));
              if (lu || this.etaitDedans) teinter(this.barres, k);
            }
          }
        }
        bouge = true;
      }
    });
    if (!bouge) return;
    this.etaitDedans = !!this.decor.interieur;
    this.pMat.needsUpdate = true;
    for (const im of [...this.tetes, ...this.suites, this.chassis, this.bras, this.barres, this.ombres, ...Object.values(this.passagers)]) {
      if (!im) continue;
      im.instanceMatrix.needsUpdate = true;
      if (this.etaitDedans || !this.peints) im.instanceColor.needsUpdate = true;
    }
    this.peints = true; // en plein air, la couleur des trains ne change plus
  }

  // --- Foule ---------------------------------------------------------------------------------------------------

  construireFoule() {
    const parRangee = this.engin.dosADos ? 2 : this.engin.places.length > 2 ? 3 : 2;
    this.places = placesAttente(this.rq, this.rangees, parRangee);
    const nS = this.sieges.length * this.att.voitures;
    this.assis = new Float32Array(nS); // 0 : siège vide, 1 : passager assis, entre les deux : il marche
    this.sortant = new Uint8Array(nS);
    const n = Math.min(140, this.places.length) + nS;
    this.nFile = n - nS;
    this.fMat = new InstancedBufferAttribute(new Float32Array(n * 16), 16).setUsage(DynamicDrawUsage);
    const pieces = modeleDebout();
    const h = alea(77);
    this.debout = [];
    for (const [nom, palette] of [['corps', VETEMENTS], ['jambes', PANTALONS], ['tete', PEAUX], ['cheveux', CHEVEUX]]) {
      const im = new InstancedMesh(pieces[nom].geometrie(), this.matieres.mat, n);
      im.instanceMatrix = this.fMat;
      im.frustumCulled = false; im.receiveShadow = true;
      for (let i = 0; i < n; i++) im.setColorAt(i, new Color(palette[Math.floor(h() * palette.length)]));
      this.debout.push(im);
      this.scene.add(im);
    }
    this.humeur = Array.from({ length: n }, () => [h(), h(), h()]);
  }

  /** Fait monter et descendre les visiteurs, et bouger ceux qui attendent. */
  animerQuai(dt) {
    const { a, rq } = this;
    const q = a.quai;
    const nS = this.assis.length;
    if (q.train) {
      const descente = q.descente > 0 || (q.train.aBord && q.train.passagers > 0);
      const cible = descente ? q.descente : q.montes;
      for (let i = 0; i < nS; i++) {
        if (descente && i < cible) { this.assis[i] = 1; this.sortant[i] = 0; } else if (i < cible) { this.sortant[i] = 0; this.assis[i] = Math.min(1, this.assis[i] + dt * 0.55); } else if (this.assis[i] > 0) { this.sortant[i] = 1; this.assis[i] = Math.max(0, this.assis[i] - dt * 0.5); }
      }
    } else this.assis.fill(0);

    const poser = (i, p, lacet, dy = 0, taille = 1) => {
      M.compose(P.set(p[0], p[1] + dy, p[2]), Q.setFromAxisAngle(HAUT, lacet), X.set(taille, taille, taille));
      M.toArray(this.fMat.array, i * 16);
    };
    const versVoie = Math.atan2(rq.vers[0], rq.vers[1]); // regard vers la voie : -z local = vers la voie
    const total = Math.min(this.nFile, Math.floor(q.file));
    for (let i = 0; i < this.nFile; i++) {
      if (i >= total) { ZERO.toArray(this.fMat.array, i * 16); continue; }
      const [h0, h1, h2] = this.humeur[i];
      const [u, v] = this.places[i];
      const w = this.temps * (0.4 + h0 * 0.5) + h1 * 20;
      const ici = rq.vers3D(u, rq.plancher, v);
      if (this.camera && (ici[0] - this.camera.position.x) ** 2 + (ici[2] - this.camera.position.z) ** 2 < 0.8 && Math.abs(this.camera.position.y - ici[1] - 1.6) < 1) { ZERO.toArray(this.fMat.array, i * 16); continue; } // on ne traverse personne
      poser(i, rq.vers3D(u + Math.sin(w) * 0.03, rq.plancher, v), versVoie + Math.sin(w * 0.7) * 0.35 + (h2 - 0.5) * 0.9, 0, 0.92 + h2 * 0.14);
    }
    // Ceux qui marchent entre le portillon et leur siège
    const iTrain = q.train ? a.trains.indexOf(q.train) : -1;
    for (let i = 0; i < nS; i++) {
      const j = this.nFile + i;
      const p = this.assis[i];
      if (p <= 0 || p >= 1 || iTrain < 0 || (this.visiteur && this.visiteur.siege === i && this.visiteur.train === q.train)) { ZERO.toArray(this.fMat.array, j * 16); continue; }
      const v = Math.floor(i / this.sieges.length); const s = this.sieges[i % this.sieges.length];
      P.set(s[0], this.engin.plancher, s[2]).applyMatrix4(this.poses[iTrain * this.att.voitures + v]);
      const u = (P.x - rq.centre[0]) * rq.dir[0] + (P.z - rq.centre[1]) * rq.dir[1];
      const depart = this.sortant[i] ? rq.vers3D(u, rq.plancher, -(rq.bord + SORTIE - 0.6)) : rq.vers3D(u, rq.plancher, rq.bord + 1.5);
      const x = depart[0] + (P.x - depart[0]) * p; const y = depart[1] + (P.y - depart[1]) * p * p; const z = depart[2] + (P.z - depart[2]) * p;
      poser(j, [x, y + Math.abs(Math.sin(p * 14)) * 0.05, z], this.sortant[i] ? versVoie : versVoie, 0, 0.96);
    }
    this.fMat.needsUpdate = true;

    // Portillons : ils pivotent vers la voie en s'ouvrant.
    const angle = lisse(q.barrieres) * 1.45 * rq.cote;
    this.rangees.forEach((u, i) => {
      const p = rq.vers3D(u - 0.39, rq.plancher, rq.bord + 0.75);
      this.portillons.setMatrixAt(i, M.compose(P.set(...p), Q.setFromAxisAngle(HAUT, rq.lacet + angle), UN));
    });
    this.portillons.instanceMatrix.needsUpdate = true;
    const vert = !q.train || (q.manque() === null && q.voieLibre);
    if (vert !== this.feuVert) {
      this.feuVert = vert;
      this.feu.setColorAt(0, new Color(vert ? '#2a0a0a' : '#ff3b30')); this.feu.setColorAt(1, new Color(vert ? '#3dff84' : '#0a2a14'));
      this.feu.instanceColor.needsUpdate = true;
    }
  }

  // --- Boucle ----------------------------------------------------------------------------------------------------

  animer(dt, camera) {
    this.temps += dt;
    this.camera = camera;
    this.placerTrains(camera);
    this.animerQuai(dt);
    this.equipe.animer(dt);
    animerEaux(this.matieres, this.temps);
    for (const f of this.ctx.animations) f(this.temps, dt, this);
    this.gerbes();
    this.particules.animer(dt, camera);
    if (this.decor.ferme) { // au fond d'un bâtiment sans fenêtre, le parc ne se voit pas : inutile de le dessiner
      const { x, y, z } = camera.position; const [u, v] = this.rq.local(x, z);
      this.environs.visible = !this.decor.interieur(x, y, z, -1, this.ctx) || Math.hypot(u, v - this.rq.facade) < 24;
    }
    const c = this.environs.getObjectByName('ciel');
    if (c) { c.position.set(camera.position.x, 0, camera.position.z); c.updateMatrix(); c.updateMatrixWorld(); }
  }

  /** Éclaboussures à chaque amerrissage. */
  gerbes() {
    if (this.att.vehicule !== 'bateau') return;
    for (const t of this.a.trains) {
      if (t.v < 3.4 || t.zone?.t !== 'eau') continue;
      const force = Math.min(1, t.v / 16);
      this.reperes.point(t.s, this.att.longueurTrain * 0.45, 0, f1);
      const d = [f1.t[1] * f1.u[2] - f1.t[2] * f1.u[1], 0, f1.t[0] * f1.u[1] - f1.t[1] * f1.u[0]];
      const n = Math.ceil(force * 9);
      for (let i = 0; i < n; i++) {
        const s = Math.random() < 0.5 ? -1 : 1;
        const l = this.engin.large * (0.35 + Math.random() * 0.25) * s;
        const e = (2 + Math.random() * 7.5) * force * s;
        this.particules.lancer('eau', f1.p[0] + d[0] * l, f1.p[1] + 0.1, f1.p[2] + d[2] * l, d[0] * e + f1.t[0] * t.v * 0.55, (2.5 + Math.random() * 7) * force, d[2] * e + f1.t[2] * t.v * 0.55, 0.3 + Math.random() * 0.55 * force);
      }
    }
  }

  // --- Caméras -----------------------------------------------------------------------------------------------------

  /** Matrice de l'œil du passager assis à la place « siege » du train. */
  oeil(t, siege, sortie) {
    const nS = this.sieges.length;
    const v = Math.floor(siege / nS); const [x, y, z, sens] = this.sieges[siege % nS];
    this.poseVoiture(t, v, sortie);
    if (this.chassis) sortie.multiply(M.makeRotationY((t.angle * Math.PI) / 180));
    M.makeTranslation(x, y + 0.86, z - 0.03 * sens);
    if (sens < 0) M.multiply(RETOURNE);
    return sortie.multiply(M);
  }

  /** Les mains du joueur, posées sur sa barre. */
  poserMains(t, siege, visibles, ferme = 1) {
    this.mains.visible = visibles;
    if (!visibles) return;
    this.oeil(t, siege, this.mains.matrix);
    this.mains.matrix.multiply(M.makeTranslation(0, -0.66 - (1 - ferme) * 0.3, -0.14)).multiply(M.makeRotationX(-(1 - ferme) * 0.9));
    this.mains.matrixWorldNeedsUpdate = true;
  }

  detruire() {
    this.scene.traverse((o) => {
      o.geometry?.dispose();
      o.dispose?.();
      for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); }
    });
    this.matieres.bruit.dispose();
    this.soleil.shadow.map?.dispose();
  }
}

const RETOURNE = new Matrix4().makeRotationY(Math.PI);
const BR = new Matrix4();
const BLANC = [1, 1, 1];
