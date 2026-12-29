// Les matières de la vue 3D, partagées par tous les décors.
import {
  MeshLambertMaterial, MeshPhongMaterial, MeshBasicMaterial, ShaderMaterial, DataTexture, RepeatWrapping,
  LinearFilter, LinearMipmapLinearFilter, RGBAFormat, Color, Vector3, UniformsLib, UniformsUtils, DoubleSide,
  CanvasTexture, SRGBColorSpace, AdditiveBlending,
} from '../../../lib/three.js';
import { alea } from './geo.js';

/** Bruit répétable à l'infini, un motif différent par canal : grain du sol, vagues, nuages. */
export function grain(n = 128) {
  const canal = (graine, base) => {
    const t = new Float32Array(n * n);
    let force = 1; let total = 0;
    for (let p = base; p <= n / 2; p *= 2) {
      const h = alea(graine + p);
      const g = Array.from({ length: p * p }, h);
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const fx = (x / n) * p; const fy = (y / n) * p;
          const x0 = Math.floor(fx); const y0 = Math.floor(fy);
          const u = fx - x0; const v = fy - y0;
          const a = u * u * (3 - 2 * u); const b = v * v * (3 - 2 * v);
          const q = (i, j) => g[(j % p) * p + (i % p)];
          t[y * n + x] += force * ((q(x0, y0) * (1 - a) + q(x0 + 1, y0) * a) * (1 - b) + (q(x0, y0 + 1) * (1 - a) + q(x0 + 1, y0 + 1) * a) * b);
        }
      }
      total += force; force *= 0.62;
    }
    return t.map((v) => v / total);
  };
  const c = [canal(3, 4), canal(17, 4), canal(29, 16), canal(41, 2)];
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = Math.max(0, Math.min(255, (c[k][i] - 0.5) * 420 + 128));
  const t = new DataTexture(d, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function creerMatieres() {
  const bruit = grain();
  const m = {
    bruit,
    mat: new MeshLambertMaterial({ vertexColors: true }),
    double: new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }),
    brillant: new MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: new Color(0x6a6a6a) }),
    train: new MeshPhongMaterial({ vertexColors: true, shininess: 50, specular: new Color(0x555555) }),
    peint: new MeshBasicMaterial({ vertexColors: true }), // décor intérieur, lumière déjà cuite
    lueur: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    verre: new MeshPhongMaterial({ color: 0x9fc4d4, shininess: 120, specular: new Color(0xffffff), transparent: true, opacity: 0.32 }),
    halo: new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false }),
    eaux: [],
  };
  m.eau = (options = {}) => { const e = matiereEau(bruit, options); m.eaux.push(e); return e; };
  return m;
}

/** Sol : texture peinte, plus un grain fin qui évite l'effet « papier peint » de près. */
export function matiereSol(texture, bruit) {
  const mat = new MeshLambertMaterial({ map: texture });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uBruit = { value: bruit };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSol;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSol;\nuniform sampler2D uBruit;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float g1 = texture2D(uBruit, vSol * 0.45).b;
        float g2 = texture2D(uBruit, vSol * 0.061).r;
        float g3 = texture2D(uBruit, vSol * 0.009).g;
        diffuseColor.rgb *= 0.62 + 0.3 * g1 + 0.26 * g2 + 0.2 * g3;`);
  };
  return mat;
}

/** Eau : deux nappes de vagues qui se croisent, reflet du ciel et éclats de soleil. */
function matiereEau(bruit, { fond = '#1f6f86', ciel = '#bfe0ee', soleil = '#fff4d8', courant = [0.05, 0.03], clarte = 1, vagues = 1 } = {}) {
  return new ShaderMaterial({
    fog: true,
    uniforms: UniformsUtils.merge([UniformsLib.fog, {
      uTemps: { value: 0 }, uFond: { value: new Color(fond) }, uCiel: { value: new Color(ciel) }, uSoleil: { value: new Color(soleil) },
      uCourant: { value: new Vector3(courant[0], courant[1], vagues) }, uClarte: { value: clarte }, uL: { value: new Vector3(0.45, 0.72, 0.5).normalize() },
    }, { uBruit: { value: null } }]),
    vertexShader: `
      varying vec3 vMonde;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vMonde = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTemps, uClarte; uniform vec3 uFond, uCiel, uSoleil, uCourant, uL; uniform sampler2D uBruit;
      varying vec3 vMonde;
      #include <fog_pars_fragment>
      void main() {
        vec2 q = vMonde.xz;
        vec3 a = texture2D(uBruit, q * 0.11 + uCourant.xy * uTemps).rgb;
        vec3 b = texture2D(uBruit, q * 0.19 - uCourant.yx * uTemps * 1.3).gbr;
        vec3 vue = cameraPosition - vMonde;
        float loin = length(vue); vue /= loin;
        float k = 0.55 * uCourant.z / (1.0 + loin * 0.02);
        vec3 n = normalize(vec3((a.r + b.r - 1.0) * k, 1.0, (a.g + b.g - 1.0) * k));
        float f = pow(1.0 - max(dot(vue, n), 0.0), 3.0);
        vec3 c = mix(uFond * (0.75 + 0.5 * a.b), uCiel, 0.12 + 0.75 * f);
        c += uSoleil * pow(max(dot(reflect(-uL, n), vue), 0.0), 90.0) * 0.9;
        c += vec3(0.16) * smoothstep(0.72, 0.95, a.b * b.b * 1.6) * uCourant.z;
        gl_FragColor = vec4(c * uClarte, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** L'eau partage sa texture de vagues ; à appeler une fois la matière créée. */
export function animerEaux(m, temps) {
  for (const e of m.eaux) { e.uniforms.uTemps.value = temps; e.uniforms.uBruit.value = m.bruit; }
}

export function texturePeinte(l, h, peindre) {
  const c = document.createElement('canvas');
  c.width = l; c.height = h;
  peindre(c.getContext('2d'), l, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
