// Les prises de vue : caméras de surveillance de la cabine, et vue extérieure du visiteur.
import { Vector3, Matrix4 } from '../../../lib/three.js';
import { nouveauRepere } from '../../moteur/reperes.js';

const f = nouveauRepere();
const V = new Vector3(); const C = new Vector3(); const M = new Matrix4();
const HAUT = new Vector3(0, 1, 0);

/** Ouverture verticale qui donne au moins « large » degrés à l'horizontale. */
export function ouverture(camera, haut, large) {
  const v = (2 * Math.atan(Math.tan((large * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
  return Math.max(haut, Math.min(96, v));
}

function viser(camera, x, y, z, tx, ty, tz) {
  camera.position.set(x, y, z);
  camera.up.copy(HAUT);
  camera.lookAt(tx, ty, tz);
}

/** Du bout du quai : le train, les portillons et les visiteurs, comme depuis la cabine. */
export function quai(monde, camera) {
  const { rq } = monde;
  const d = rq.longueur / 2;
  viser(camera, ...rq.vers3D(d + 1.4, rq.plancher + 3.1, -(rq.bord + 2.4)), ...rq.vers3D(-d * 0.22, rq.plancher + 0.5, rq.bord * 0.9));
  camera.fov = camera.aspect > 2.2 ? 40 : ouverture(camera, 46, 58);
}

/** Tout le circuit, vu d'un mât à l'extérieur, ou de l'intérieur si le bâtiment est fermé. */
export function circuit(monde, camera) {
  const { vue } = monde.decor;
  if (vue) {
    viser(camera, ...vue.de, vue.vers[0] + Math.sin(monde.temps * 0.05) * 9, vue.vers[1], vue.vers[2]);
    camera.fov = ouverture(camera, camera.aspect > 2 ? 34 : 46, 74);
    return;
  }
  const b = monde.trace.boite;
  const cx = (b.x0 + b.x1) / 2; const cz = (b.y0 + b.y1) / 2;
  const r = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2;
  const { vers } = monde.rq;
  const a = Math.atan2(vers[1], vers[0]) + 0.45 + Math.sin(monde.temps * 0.03) * 0.3;
  viser(camera, cx + Math.cos(a) * r * 1.2, 16 + r * 0.55, cz + Math.sin(a) * r * 1.2, cx, 6, cz);
  camera.fov = ouverture(camera, camera.aspect > 2 ? 23 : 34, 62);
}

/** Derrière un train, un peu au-dessus. Dans un tunnel, la caméra se rapproche du toit du train. */
export function train(monde, camera, t, dt, direct = false) {
  const { reperes, att, trace } = monde;
  const L = trace.L;
  const demi = att.longueurTrain / 2;
  const s = t.s + t.v * (monde.a.marche ? monde.a.reste : 0);
  const tunnel = monde.lumiere((((s - demi - 6) % L) + L) % L) !== null || monde.lumiere(((s % L) + L) % L) !== null;
  reperes.point(s, -demi, t.pivot, f);
  let abrite = tunnel || monde.aCouvert(V.set(f.p[0], f.p[1] + 1, f.p[2]));
  if (!abrite) { reperes.point(s, -(demi + 8), t.pivot, f); abrite = monde.aCouvert(V.set(f.p[0], f.p[1] + 1, f.p[2])); } // la caméra, elle, sort plus tard
  const suspendu = att.id === 'arthur';
  reperes.point(s, -(demi + (abrite ? 3.4 : 7)), t.pivot, f);
  const h = suspendu ? -1.4 : abrite ? 2.3 : 4.4;
  C.set(f.p[0] + f.u[0] * h, f.p[1] + f.u[1] * h + (suspendu || abrite ? 0 : 0.8), f.p[2] + f.u[2] * h);
  C.y = Math.max(C.y, 1.2);
  const k = direct ? 1 : 1 - Math.exp(-dt * 9);
  monde.suivi = monde.suivi && !direct ? monde.suivi.lerp(C, k) : C.clone();
  reperes.point(s, demi * 0.6, t.pivot, f);
  V.set(f.p[0] + f.u[0] * (suspendu ? -2 : 1), f.p[1] + f.u[1] * (suspendu ? -2 : 1), f.p[2] + f.u[2] * (suspendu ? -2 : 1));
  viser(camera, monde.suivi.x, monde.suivi.y, monde.suivi.z, V.x, V.y, V.z);
  camera.fov = ouverture(camera, 56, 60);
}

/** Dans la peau d'un passager : lacet et tangage de la tête, en radians. */
export function passager(monde, camera, t, siege, lacet = 0, tangage = 0) {
  monde.oeil(t, siege, M);
  M.decompose(camera.position, camera.quaternion, V);
  camera.rotateY(lacet);
  camera.rotateX(tangage - 0.09);
  camera.fov = Math.min(92, ouverture(camera, 66, 62) + Math.min(7, t.v * 0.16));
}

/** Sur le lieu d'un imprévu ; faux s'il n'a pas de lieu à montrer. */
export function imprevu(monde, camera) {
  const e = monde.equipe?.lieu;
  if (!e) return false;
  viser(camera, ...e.camera, ...e.cible);
  camera.fov = ouverture(camera, 38, 52);
  return true;
}
