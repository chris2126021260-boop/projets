// Le moteur de rendu 3D : un seul pour tout le jeu, avec un seul monde en mémoire à la fois.
import { WebGLRenderer, PerspectiveCamera, PCFShadowMap, ACESFilmicToneMapping } from '../../../lib/three.js';
import { Monde } from './monde.js';

export class Rendu {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'vue3d';
    this.r = new WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = PCFShadowMap;
    this.r.toneMapping = ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1;
    this.camera = new PerspectiveCamera(65, 1, 0.08, 4000);
    this.monde = null;
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.plafond = this.ratio;
    this.durees = 0; this.images = 0;
    this.l = 0; this.h = 0;
    this.perdu = false;
    // Android peut reprendre la carte graphique à une application en arrière-plan : on attend qu'il la rende.
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.perdu = true; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.perdu = false; if (this.monde) this.monde.soleil.shadow.needsUpdate = true; });
  }

  /** Construit le monde de l'attraction, s'il n'est pas déjà là. */
  charger(entree, terrain) {
    if (this.monde?.a === entree.automate) return this.monde;
    this.liberer();
    this.monde = new Monde(entree, terrain);
    this.recalibrer();
    return this.monde;
  }

  liberer() {
    if (!this.monde) return;
    this.monde.detruire();
    this.monde = null;
  }

  /** Place l'image dans un élément de la page. */
  installer(hote) { if (this.canvas.parentNode !== hote) hote.prepend(this.canvas); this.recalibrer(); }

  recalibrer() { this.images = -20; this.durees = 0; this.l = 0; } // ignore les premières images, plus lentes

  /** Dessine une image. dt : temps écoulé, en secondes ; sert aussi à régler la finesse de l'image. */
  dessiner(dt, dtMonde = dt) {
    if (!this.monde || this.perdu) return;
    const hote = this.canvas.parentNode;
    const l = hote.clientWidth; const h = hote.clientHeight;
    if (l < 8 || h < 8) return;
    this.ajuster(dt);
    if (l !== this.l || h !== this.h) {
      this.l = l; this.h = h;
      this.r.setPixelRatio(this.ratio);
      this.r.setSize(l, h, false);
      this.camera.aspect = l / h;
    }
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.monde.particules.hauteur = h * this.ratio;
    this.monde.animer(dtMonde, this.camera);
    this.r.render(this.monde.scene, this.camera);
  }

  /** Baisse la finesse si le téléphone peine, la remonte s'il est à l'aise. */
  ajuster(dt) {
    this.images++;
    if (this.images <= 0) return;
    this.durees += dt;
    if (this.images < 45) return;
    const moyenne = this.durees / this.images;
    this.images = 0; this.durees = 0;
    let r = this.ratio;
    if (moyenne > 1 / 40 && r > 0.7) { r = Math.max(0.7, r * 0.84); this.plafond = r; } else if (moyenne < 1 / 57 && r < this.plafond) r = Math.min(this.plafond, r * 1.1);
    if (r !== this.ratio) { this.ratio = r; this.l = 0; }
  }
}
