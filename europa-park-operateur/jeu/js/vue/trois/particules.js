// Gouttes d'eau, vapeur et étincelles : un seul nuage de points, recyclé en permanence.
import { Points, BufferGeometry, BufferAttribute, ShaderMaterial, DynamicDrawUsage } from '../../../lib/three.js';

const MAX = 1400;
const TYPES = {
  eau: { g: 9.8, vie: 1.3, c: [0.9, 0.96, 1], a: 0.75, croit: 0.6 },
  vapeur: { g: -0.5, vie: 3.2, c: [0.95, 0.96, 0.97], a: 0.28, croit: 1.6 },
  feu: { g: -2.6, vie: 0.9, c: [1, 0.55, 0.14], a: 0.8, croit: -0.9 },
  etincelle: { g: 3, vie: 0.5, c: [0.75, 0.85, 1], a: 1, croit: -0.5 },
};

export class Particules {
  constructor(scene) {
    this.p = new Float32Array(MAX * 3); this.v = new Float32Array(MAX * 3);
    this.c = new Float32Array(MAX * 4); this.t = new Float32Array(MAX); // taille affichée
    this.vie = new Float32Array(MAX); this.base = new Float32Array(MAX); this.type = new Array(MAX).fill(TYPES.eau);
    this.n = 0; this.actives = 0; this.clarte = 1; // moins vive dans les décors de nuit
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.p, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('teinte', new BufferAttribute(this.c, 4).setUsage(DynamicDrawUsage));
    g.setAttribute('taille', new BufferAttribute(this.t, 1).setUsage(DynamicDrawUsage));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uEchelle: { value: 600 } },
      vertexShader: `attribute vec4 teinte; attribute float taille; uniform float uEchelle; varying vec4 vC;
        void main() { vC = teinte; vec4 q = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = min(260.0, taille * uEchelle / max(0.4, -q.z)); }`,
      fragmentShader: `varying vec4 vC; void main() { vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - r));
        #include <colorspace_fragment>
        }`,
    });
    this.points = new Points(g, m);
    this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
  }

  lancer(type, x, y, z, vx, vy, vz, taille) {
    const i = this.n; this.n = (this.n + 1) % MAX;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3);
    this.type[i] = TYPES[type]; this.vie[i] = 1; this.base[i] = taille;
    this.actives = 5;
  }

  animer(dt, camera) {
    this.points.visible = this.actives > 0;
    if (this.actives <= 0) return;
    this.actives -= dt;
    this.points.material.uniforms.uEchelle.value = this.hauteur / (2 * Math.tan((camera.fov * Math.PI) / 360));
    for (let i = 0; i < MAX; i++) {
      if (this.vie[i] <= 0) { this.t[i] = 0; continue; }
      const t = this.type[i]; const e = t === TYPES.eau ? this.clarte : 1;
      this.vie[i] -= dt / t.vie;
      this.v[i * 3 + 1] -= t.g * dt;
      for (let c = 0; c < 3; c++) this.p[i * 3 + c] += this.v[i * 3 + c] * dt;
      this.t[i] = Math.max(0, this.base[i] * (1 + t.croit * (1 - this.vie[i])));
      this.c.set([t.c[0] * e, t.c[1] * e, t.c[2] * e, t.a * Math.max(0, Math.min(1, this.vie[i] * 2))], i * 4);
    }
    const g = this.points.geometry.attributes;
    g.position.needsUpdate = g.teinte.needsUpdate = g.taille.needsUpdate = true;
  }
}
Particules.prototype.hauteur = 800;
