// La visite : entrer dans la station, choisir son rang, s'asseoir et faire le tour en vue subjective.
// L'attraction tourne avec l'opérateur automatique, sous les mêmes règles de blocs que dans la cabine.
import { QUARTIERS } from '../donnees/parc.js';
import { stats, reglages, enregistrer } from '../sauvegarde.js';
import * as son from '../son.js';
import { ouvrirStudio, prises, respirer } from './studio.js';

const $ = (s) => document.querySelector(s);
const TAILLE = 1.68; // hauteur des yeux, debout
const lisse = (x) => x * x * (3 - 2 * x);
const vers = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const minutes = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')}`);

export class Visiteur {
  constructor() {
    this.etat = null;
    this.exterieur = false;
    $('#choix').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      son.reveiller(); son.jouer.touche();
      if (b.dataset.rang) this.choisirRang(Number(b.dataset.rang));
      if (b.dataset.encore !== undefined) this.recommencer();
      if (b.dataset.vite !== undefined) { this.vite = !this.vite; b.classList.toggle('actif', this.vite); }
      if (b.dataset.sortir !== undefined) document.querySelector('#visite [data-retour]').click();
    });
    $('#vue-visite').addEventListener('click', () => { this.exterieur = !this.exterieur; this.afficherVue(); son.jouer.touche(); });
    $('#muet-visite').addEventListener('click', () => { son.reveiller(); son.couper(!reglages.muet); enregistrer(); this.afficherVue(); });
    this.regarder();
  }

  /** Glisser le doigt pour tourner la tête. */
  regarder() {
    const h = $('#hublot');
    this.lacet = 0; this.tangage = 0; this.repos = 9;
    const doigts = new Map();
    h.addEventListener('pointerdown', (e) => { doigts.set(e.pointerId, [e.clientX, e.clientY]); h.setPointerCapture?.(e.pointerId); });
    h.addEventListener('pointermove', (e) => {
      const p = doigts.get(e.pointerId);
      if (!p || doigts.size > 1) return;
      const k = 0.0052;
      this.lacet = Math.max(-2.6, Math.min(2.6, this.lacet + (e.clientX - p[0]) * k));
      this.tangage = Math.max(-1.1, Math.min(1.2, this.tangage + (e.clientY - p[1]) * k));
      this.repos = 0;
      doigts.set(e.pointerId, [e.clientX, e.clientY]);
    });
    for (const t of ['pointerup', 'pointercancel']) h.addEventListener(t, (e) => doigts.delete(e.pointerId));
    this.doigts = doigts;
  }

  afficherVue() {
    $('#vue-visite').textContent = this.exterieur ? 'Vue du siège' : 'Vue extérieure';
    $('#vue-visite').hidden = this.etat !== 'trajet' && this.etat !== 'assis';
    $('#muet-visite').textContent = reglages.muet ? 'Muet' : 'Son';
    $('#muet-visite').setAttribute('aria-pressed', reglages.muet);
  }

  // --- Entrée et sortie ------------------------------------------------------------------------------

  async ouvrir(entree, terrain) {
    const visite = {}; // si le joueur ressort pendant la préparation, la suite est abandonnée
    this.visite = visite;
    this.e = entree;
    this.a = entree.automate;
    this.att = entree.attraction;
    this.etat = 'preparation';
    this.exterieur = false;
    const bateau = this.att.vehicule === 'bateau';
    this.engin = bateau ? 'bateau' : 'train';
    $('#nom-visite').textContent = this.att.nom;
    $('#quartier-visite').textContent = QUARTIERS[this.att.quartier].nom;
    $('#compteur').hidden = true;
    this.dire('');
    this.proposer('');
    this.voiler(true, 'Préparation de la visite');
    this.afficherVue();
    await respirer();
    const [studio, vues] = await Promise.all([ouvrirStudio(entree, terrain), prises().catch(() => null)]);
    if (this.visite !== visite) return;
    if (!studio || !vues) {
      this.voiler(true, 'La vue 3D n’est pas disponible sur ce téléphone.');
      return;
    }
    this.studio = studio;
    this.vues = vues;
    this.monde = studio.monde;
    studio.installer($('#hublot'));
    this.a.signaler = (type, d) => this.evenement(type, d || {});
    this.arriver();
  }

  fermer() {
    this.visite = null;
    this.etat = null;
    son.ambiance({}); son.trajet({});
    if (!this.a) return;
    this.a.signaler = () => {};
    this.e.auto.retenir = false;
    if (this.monde) { this.monde.visiteur = null; this.monde.mains.visible = false; }
    this.a = null;
  }

  voiler(oui, texte = '') {
    $('#voile').classList.toggle('mis', oui);
    if (texte || !oui) $('#voile').textContent = texte;
  }

  // --- Déroulé ------------------------------------------------------------------------------------------

  /** Fait passer le temps jusqu'à l'ouverture des barrières, puis place le visiteur devant l'entrée. */
  arriver() {
    const { a, monde } = this;
    const { auto } = this.e;
    const q = a.quai;
    auto.retenir = true;
    const muet = a.signaler;
    a.signaler = () => {};
    q.file = Math.max(q.file, q.places + 20);
    for (let t = 0; t < 600 && !(q.train && q.barrieres === 1 && q.descente === 0); t += 0.1) { a.avancer(0.1); auto.pas(0.1); }
    a.signaler = muet;
    monde.visiteur = null;
    monde.mains.visible = false;
    this.exterieur = false;
    this.vite = false;
    this.lacet = this.tangage = 0;
    const { rq } = monde;
    const h = rq.plancher;
    const v1 = rq.bord + 6.2; // haut de l'escalier
    const marches = Math.max(1, Math.round(h / 0.2)) * 0.36;
    this.chemin = this.tracer([
      rq.vers3D(1.2, TAILLE, v1 + marches + 21), rq.vers3D(0, TAILLE, v1 + marches + 5), rq.vers3D(0, TAILLE, v1 + marches + 0.4),
      rq.vers3D(0, h + TAILLE, v1 - 0.1), rq.vers3D(0, h + TAILLE, v1 - 0.8),
    ]);
    this.marche = 0;
    this.regard = null;
    this.rang = null;
    this.maxi = 0; this.duree = 0; this.immobile = 0;
    this.etat = 'marche';
    $('#compteur').hidden = true;
    this.studio.recalibrer();
    const t = this.att.voitures * monde.engin.rangs.length;
    this.rangs = t;
    this.dire('Choisissez votre rang.');
    this.proposer(t < 3 ? '<button class="principal" data-rang="0">Monter à bord</button>'
      : '<button data-rang="0">Avant</button><button data-rang="1">Milieu</button><button data-rang="2">Arrière</button>');
    this.afficherVue();
    this.voiler(false);
  }

  recommencer() {
    this.proposer('');
    this.voiler(true);
    const { visite } = this;
    setTimeout(() => { if (this.visite === visite) this.arriver(); }, 420);
  }

  tracer(points) {
    let l = 0;
    return points.map((p, i) => { if (i) l += Math.hypot(...p.map((v, c) => v - points[i - 1][c])); return { p, l }; });
  }

  surChemin(d) {
    const c = this.chemin;
    let i = 1;
    while (i < c.length - 1 && c[i].l < d) i++;
    const u = Math.max(0, Math.min(1, (d - c[i - 1].l) / (c[i].l - c[i - 1].l || 1)));
    return vers(c[i - 1].p, c[i].p, u);
  }

  choisirRang(n) {
    if (this.etat !== 'marche') return;
    const { monde } = this;
    const nP = monde.engin.places.length;
    const rang = n === 0 ? 0 : n === 1 ? this.rangs >> 1 : this.rangs - 1;
    // Au bord sur les trains, pour la vue ; à l'intérieur sur les larges bateaux.
    const place = nP === 4 && this.att.vehicule === 'bateau' ? 1 : 0;
    this.siege = rang * nP + place;
    this.proposer('');
    this.dire('');
    // Du point où il se trouve jusqu'au portillon de son rang.
    const { rq } = monde;
    const nR = monde.engin.dosADos ? 1 : monde.engin.rangs.length;
    const u = monde.rangees[Math.min(monde.rangees.length - 1, Math.floor(rang / (monde.engin.rangs.length / nR)))] ?? 0;
    const ici = this.surChemin(this.marche);
    const reste = this.chemin.filter((c) => c.l > this.marche + 0.3).map((c) => c.p);
    this.chemin = this.tracer([ici, ...reste, rq.vers3D(u * 0.8, rq.plancher + TAILLE, rq.bord + 2.1), rq.vers3D(u, rq.plancher + TAILLE, rq.bord + 1.1)]);
    this.marche = 0;
    this.etat = 'portillon';
  }

  // --- Événements, sons -------------------------------------------------------------------------------------

  evenement(type, d) {
    const mien = d.train && d.train === this.monde?.visiteur?.train;
    if (type === 'barrieres' && this.etat !== 'trajet') son.jouer.barrieres();
    if (type === 'harnais' && this.etat !== 'trajet') son.jouer.harnais(d.verrouilles);
    if (type === 'depart' && mien) son.jouer.depart();
    if (!mien) return;
    if (type === 'lancement') { son.jouer.lancement(); this.vibrer(60); }
    if (type === 'plateau') son.jouer.plateau();
    if (type === 'zone') {
      if (d.zone.t === 'frein' && d.train.v > 6) { son.jouer.frein(); this.vibrer(40); }
      if (d.zone.t === 'eau' && d.train.v > 6) { son.jouer.plongeon(); this.vibrer([60, 30, 60]); }
    }
  }

  vibrer(m) { if (reglages.vibrations) navigator.vibrate?.(m); }

  dire(texte) { const c = $('#consigne'); if (c.textContent !== texte) c.textContent = texte; c.hidden = !texte; }

  proposer(html) { if (this.boutons !== html) { this.boutons = html; $('#choix').innerHTML = html; } }

  // --- Boucle ---------------------------------------------------------------------------------------------------

  image(dt) {
    if (!this.a || !this.monde || !this.etat || this.etat === 'preparation') return;
    const { a, monde, studio } = this;
    const { camera } = studio;
    const t = monde.visiteur?.train;
    if (this.vite && t && t.v > 5) { this.vite = false; this.boutons = null; }
    const k = this.vite ? 4 : 1;
    a.avancer(dt * k);
    this.e.auto.pas(dt * k);

    this.repos += dt;
    if (this.repos > 3.5 && !this.doigts.size) { const r = Math.exp(-dt * 1.6); this.lacet *= r; this.tangage *= r; }

    if (this.etat === 'marche' || this.etat === 'portillon') this.marcher(dt, camera);
    else if (this.etat === 'monter') this.monter(dt, camera);
    else this.suivre(dt, dt * k, camera, t);
    studio.dessiner(dt, dt * k);
  }

  /** À pied, de l'allée jusqu'au portillon. */
  marcher(dt, camera) {
    const total = this.chemin[this.chemin.length - 1].l;
    const allure = this.etat === 'portillon' ? 5.4 : 2.6;
    const avant = this.marche;
    this.marche = Math.min(total, this.marche + allure * dt);
    const p = this.surChemin(this.marche);
    const enMarche = this.marche > avant;
    const pas = enMarche ? Math.sin(this.marche * 4.4) * 0.028 : 0;
    // Regarde devant soi, puis vers la voie une fois sur le quai.
    const { rq } = this.monde;
    const loin = this.surChemin(this.marche + 3.5);
    const voie = rq.vers3D((p[0] - rq.centre[0]) * rq.dir[0] + (p[2] - rq.centre[1]) * rq.dir[1], rq.plancher + 0.9, 0);
    const proche = Math.max(0, 1 - (total - this.marche) / 4);
    const cible = vers(this.marche + 3.5 >= total ? voie : loin, voie, proche);
    this.regard = this.regard ? vers(this.regard, cible, 1 - Math.exp(-dt * 4)) : cible;
    camera.position.set(p[0], p[1] + pas, p[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(this.regard[0], this.regard[1], this.regard[2]);
    camera.rotateY(this.lacet);
    camera.rotateX(this.tangage);
    camera.fov = this.vues.ouverture(camera, 60, 58);
    if (this.etat !== 'portillon' || this.marche < total) return;
    const q = this.a.quai;
    if (!q.train || q.barrieres < 1 || q.descente > 0) { this.dire('Le prochain départ arrive.'); return; }
    this.dire('');
    this.etat = 'monter';
    this.pose = 0;
    this.monde.visiteur = { train: q.train, siege: this.siege };
    this.depart = { p: camera.position.clone(), q: camera.quaternion.clone() };
  }

  /** Le pas vers le siège, puis s'asseoir. */
  monter(dt, camera) {
    const { monde } = this;
    this.pose = Math.min(1, this.pose + dt / 1.8);
    const u = lisse(this.pose);
    this.vues.passager(monde, camera, monde.visiteur.train, this.siege, this.lacet, this.tangage);
    const p = camera.position.clone(); const q = camera.quaternion.clone();
    camera.position.copy(this.depart.p).lerp(p, u);
    camera.position.y += Math.sin(u * Math.PI) * 0.22;
    camera.quaternion.copy(this.depart.q).slerp(q, u);
    if (this.pose < 1) return;
    this.etat = 'assis';
    this.e.auto.retenir = false;
    this.afficherVue();
  }

  suivre(dt, dtMonde, camera, t) {
    const { monde, a } = this;
    const q = a.quai;
    const aQuai = q.train === t;
    const { harnais } = monde.etatTrain(t);
    if (this.exterieur && this.etat !== 'arrive') {
      this.vues.train(monde, camera, t, dt, this.direct);
      this.direct = false;
      monde.mains.visible = false;
      monde.visiteur.siege = -1; // le siège du joueur se remplit : on se voit de loin
    } else {
      monde.visiteur.siege = this.siege;
      this.vues.passager(monde, camera, t, this.siege, this.lacet, this.tangage);
      monde.poserMains(t, this.siege, this.att.harnais, harnais);
      this.direct = true;
    }

    if (this.etat === 'assis') {
      this.dire(q.cmdBarrieres ? `Installé au rang ${Math.floor(this.siege / monde.engin.places.length) + 1}.` : this.att.harnais && harnais < 1 ? 'Le harnais se verrouille.' : q.voieLibre ? 'Départ.' : 'Le bloc suivant se libère.');
      if (!aQuai) {
        this.etat = 'trajet';
        $('#compteur').hidden = false;
        this.dire('');
      }
    } else if (this.etat === 'trajet') {
      this.duree += dtMonde;
      this.maxi = Math.max(this.maxi, t.v * 3.6);
      this.immobile = t.v < 0.05 && t.zone?.t !== 'plateau' ? this.immobile + dtMonde : 0;
      this.dire(this.immobile > 1.5 && t.zone?.t !== 'debarquement' ? `Arrêt de bloc : le ${this.engin} de devant n’est pas encore passé.` : '');
      this.proposer(t.v < 4.2 ? `<button data-vite${this.vite ? ' class="actif"' : ''}>Avance rapide</button>` : '');
      const descente = t.zone?.t === 'debarquement' && t.v < 0.05 && t.attente > 0.6;
      if (descente || (aQuai && t.aBord)) this.finir();
      this.compter(t, camera);
    } else if (this.etat === 'arrive') this.compter(t, camera);

    const lift = t.zone?.t === 'lift' && t.v > 0.2 && a.marche ? t.zone.v ?? 2.4 : 0;
    son.ambiance({ lift });
    son.trajet({ v: t.v, bois: this.att.id === 'wodan', eau: t.zone?.t === 'eau', abri: monde.lumiere(((t.s % a.trace.L) + a.trace.L) % a.trace.L) !== null });
  }

  compter(t, camera) {
    const maintenant = performance.now();
    if (maintenant < (this.prochainCompte ?? 0)) return;
    this.prochainCompte = maintenant + 120;
    $('#v-vitesse').textContent = Math.round(t.v * 3.6);
    $('#v-hauteur').textContent = Math.max(0, Math.round(camera.position.y));
  }

  finir() {
    this.etat = 'arrive';
    this.vite = false;
    this.e.auto.retenir = true;
    this.lacet = 0;
    const s = stats(this.att.id);
    s.tours++;
    enregistrer();
    this.afficherVue();
    this.dire(`Tour terminé en ${minutes(this.duree)}. Pointe à ${Math.round(this.maxi)} km/h.`);
    this.proposer('<button class="principal" data-encore>Refaire un tour</button><button data-sortir>Sortir</button>');
  }
}
