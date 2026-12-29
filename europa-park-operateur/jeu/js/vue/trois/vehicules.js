// Les trains et les bateaux : une voiture type par attraction, dessinée une fois et répétée.
// Repère d'une voiture : x à droite, y vers le haut, -z vers l'avant ; origine sur la voie.
import { Modele, rgb } from './geo.js';

/**
 * Fiche 3D de chaque engin. rangs : positions z des rangées ; places : positions x dans un rang ;
 * assise : hauteur du siège ; plancher : hauteur du sol de la voiture, aussi celle du quai.
 */
export const ENGINS = {
  voltron: { rangs: [-0.55, 0.62], places: [-0.36, 0.36], assise: 0.62, plancher: 0.3, large: 1.5, forme: caisseLancee, accent: '#c2433f', siege: '#22282b' },
  'silver-star': { rangs: [0], places: [-1.35, -0.48, 0.48, 1.35], assise: 0.78, plancher: 0.42, large: 3.3, forme: caisseLarge, accent: '#2d4f7c', siege: '#1f2a38' },
  eurosat: { rangs: [0.05], places: [-0.33, 0.33], assise: 0.55, plancher: 0.28, large: 1.35, forme: caisseRetro, accent: '#a3324a', siege: '#7c1f33' },
  'blue-fire': { rangs: [-0.58, 0.62], places: [-0.38, 0.38], assise: 0.62, plancher: 0.3, large: 1.55, forme: caisseLancee, accent: '#2b6ea6', siege: '#1d2a33' },
  wodan: { rangs: [0], places: [-0.32, 0.32], assise: 0.62, plancher: 0.3, large: 1.4, forme: caisseBois, accent: '#7a2f22', siege: '#5b2a1e' },
  arthur: { rangs: [-0.55, 0.65], places: [-0.42, 0.42], assise: -2.35, plancher: -2.8, large: 1.8, forme: nacelle, accent: '#c9a13b', siege: '#6b4a2b' },
  'euro-mir': { rangs: [-0.42, 0.42], places: [-0.36, 0.36], assise: 0.66, plancher: 0.34, large: 2.1, forme: nacelleRonde, accent: '#c8553d', siege: '#33435c', dosADos: true },
  poseidon: { rangs: [-1.35, -0.45, 0.45, 1.35], places: [-0.34, 0.34], assise: 0.42, plancher: 0.05, large: 1.9, forme: barque, accent: '#2f88b8', siege: '#1f5c80' },
  atlantica: { rangs: [-1.5, -0.45, 0.6, 1.65], places: [-1.05, -0.36, 0.36, 1.05], assise: 0.5, plancher: 0.1, large: 3.3, forme: chaloupe, accent: '#2f9c84', siege: '#5a3a22' },
  batavia: { rangs: [-1.4, -0.45, 0.5, 1.45], places: [-0.84, -0.28, 0.28, 0.84], assise: 0.36, plancher: 0.05, large: 2.5, forme: chaloupe, accent: '#7a2f22', siege: '#4f3420' },
};

/** Place d'un siège dans la voiture : [x, y, z, sens], sens -1 pour un siège tourné vers l'arrière. */
export function sieges(e) {
  return e.rangs.flatMap((z, r) => e.places.map((x) => [x, e.assise, z, e.dosADos && r === 1 ? -1 : 1]));
}

/** Modèle de la caisse. « tete » : voiture de tête, avec son nez. */
export function modeleVoiture(att, tete) {
  const e = ENGINS[att.id];
  const m = new Modele();
  const pas = att.longueurTrain / att.voitures;
  e.forme(m, { e, att, pas, tete, corps: att.couleur, accent: e.accent });
  return m;
}

/** Un siège. Le dossier reste sous la hauteur des yeux, pour voir devant depuis tous les rangs. */
function baquet(m, e, x, z, sens, dossier = 0.72) {
  const y = e.assise;
  m.couleur(e.siege).boite(x, y - 0.06, z, 0.5, 0.16, 0.5);
  m.boite(x, y + dossier / 2 - 0.05, z + 0.28 * sens, 0.52, dossier, 0.13, 0.86, 1);
  m.couleur(e.siege, 1.5).boite(x, y + dossier * 0.92, z + 0.25 * sens, 0.28, 0.2, 0.12);
}

function chassis(m, pas, large = 1.1) {
  m.couleur('#2a2f32').boite(0, 0.12, 0, large * 0.62, 0.16, pas * 0.96);
  for (const z of [-pas * 0.34, pas * 0.34]) {
    for (const s of [-1, 1]) {
      m.couleur('#3a4043').boite(0.56 * s, 0.05, z, 0.12, 0.26, 0.42);
      m.couleur('#15181a').poutre([0.5 * s, 0.05, z - 0.13], [0.62 * s, 0.05, z - 0.13], 0.1, 8);
      m.poutre([0.5 * s, 0.05, z + 0.13], [0.62 * s, 0.05, z + 0.13], 0.1, 8);
    }
  }
}

/** Trains lancés de Mack : caisse basse, flancs ouverts, long nez profilé. */
function caisseLancee(m, { e, pas, tete, corps, accent }) {
  chassis(m, pas);
  const l = e.large / 2; const d = pas / 2 - 0.08;
  m.couleur('#3c4447').boite(0, e.plancher - 0.04, 0, e.large - 0.1, 0.1, pas - 0.16);
  for (const s of [-1, 1]) { // flancs galbés
    m.couleur(corps);
    const p = [[-d, 0.62], [-d * 0.4, 0.5], [d * 0.1, 0.62], [d * 0.55, 0.5], [d, 0.66]];
    m.nappe(p.map(([z, h]) => [[l * s, h], [(l - 0.1) * s, h + 0.05], [(l - 0.12) * s, 0.24], [(l - 0.02) * s, 0.2]].map(([x, y]) => [x, y, z])), { ferme: true, retourner: s > 0 });
    m.couleur(accent).boite((l + 0.005) * s, 0.4, 0, 0.02, 0.07, pas * 0.8);
  }
  for (const [x, , z] of sieges(e)) baquet(m, e, x, z, 1, 0.74);
  if (tete) {
    m.couleur(corps);
    const nez = [[-d, 0.72, 0.68, 0.16], [-d - 0.3, 0.66, 0.66, 0.16], [-d - 0.65, 0.5, 0.56, 0.18], [-d - 0.95, 0.26, 0.42, 0.22], [-d - 1.08, 0.08, 0.33, 0.27]];
    m.nappe(nez.map(([z, x, h, b]) => [[x, b], [x, (h + b) / 2 + 0.05], [x * 0.55, h], [-x * 0.55, h], [-x, (h + b) / 2 + 0.05], [-x, b]].map(([a, y]) => [a, y, z])), { ferme: true, lisse: true });
    m.couleur(accent).nappe(nez.slice(0, 4).map(([z, x, h]) => [[x * 0.2, h + 0.012], [-x * 0.2, h + 0.012]].map(([a, y]) => [a, y, z])));
    for (const s of [-1, 1]) m.couleur('#fdfbe8').boite(0.3 * s, 0.4, -d - 0.92, 0.14, 0.05, 0.1);
  }
}

/** Silver Star : quatre places de front, pas de flancs, une étoile de lignes à l'avant. */
function caisseLarge(m, { e, pas, tete, corps, accent }) {
  chassis(m, pas, 1.5);
  const l = e.large / 2;
  m.couleur(corps).boite(0, 0.36, 0.1, 1.15, 0.2, pas * 0.86);
  for (const s of [-1, 1]) { // ailes qui portent les places extérieures
    m.couleur(corps).boite((l * 0.56) * s, 0.46, 0.12, l * 0.92, 0.12, 0.62);
    m.couleur(accent).boite((l * 0.56) * s, 0.4, -0.22, l * 0.92, 0.06, 0.1);
    m.couleur(corps).boite(l * s, 0.72, 0.05, 0.08, 0.5, 0.7, 1, 0.6);
  }
  for (const [x, , z] of sieges(e)) baquet(m, e, x, z, 1, 0.76);
  if (tete) {
    m.couleur(corps);
    const z0 = -pas / 2 + 0.1;
    m.nappe([[z0, 1.45, 0.72, 0.3], [z0 - 0.45, 1.15, 0.7, 0.3], [z0 - 0.9, 0.62, 0.56, 0.3], [z0 - 1.15, 0.2, 0.42, 0.32]].map(([z, x, h, b]) => [[x, b], [x, h - 0.1], [x * 0.6, h], [-x * 0.6, h], [-x, h - 0.1], [-x, b]].map(([a, y]) => [a, y, z])), { ferme: true, lisse: true });
    m.couleur(accent).boite(0, 0.6, z0 - 0.62, 0.9, 0.08, 0.5);
    for (const s of [-1, 1]) m.couleur('#fffbe6').boite(0.62 * s, 0.5, z0 - 0.72, 0.3, 0.1, 0.1);
  }
}

/** Eurosat : petites voitures à dorures, comme un train de cabaret. */
function caisseRetro(m, { e, pas, tete, corps, accent }) {
  chassis(m, pas, 0.95);
  const l = e.large / 2; const d = pas / 2 - 0.05;
  m.couleur('#33262b').boite(0, e.plancher, 0, e.large - 0.1, 0.08, pas - 0.1);
  for (const s of [-1, 1]) {
    m.couleur(accent).boite(l * s, 0.48, 0, 0.1, 0.46, pas - 0.12);
    m.couleur(corps).boite(l * s, 0.74, 0, 0.13, 0.07, pas - 0.1);
    m.couleur(corps).boite((l + 0.03) * s, 0.42, 0, 0.09, 0.22, pas * 0.4);
  }
  for (const [x, , z] of sieges(e)) baquet(m, e, x, z, 1, 0.7);
  if (tete) {
    m.couleur(accent).nappe([[-d, 0.68, 0.78], [-d - 0.35, 0.6, 0.72], [-d - 0.62, 0.36, 0.56], [-d - 0.72, 0.1, 0.42]].map(([z, x, h]) => [[x, 0.2], [x, h - 0.12], [x * 0.5, h], [-x * 0.5, h], [-x, h - 0.12], [-x, 0.2]].map(([a, y]) => [a, y, z])), { ferme: true, lisse: true });
    m.couleur('#ffe9a8').boule(0, 0.6, -d - 0.6, 0.15, 0.15, 0.1, { seg: 10 });
    m.couleur(corps).boite(0, 0.8, -d - 0.05, e.large * 0.9, 0.05, 0.08);
  }
}

/** Wodan : trains de type Millennium Flyer, bois sombre, tête de dragon à la proue. */
function caisseBois(m, { e, pas, tete, corps, accent }) {
  chassis(m, pas, 1);
  const l = e.large / 2; const d = pas / 2 - 0.04;
  m.couleur('#3b2a1d').boite(0, e.plancher, 0, e.large - 0.12, 0.09, pas - 0.1);
  for (const s of [-1, 1]) {
    m.couleur(accent).boite((l - 0.03) * s, 0.55, 0, 0.09, 0.5, pas - 0.08, 1, 0.92);
    m.couleur(corps).boite((l - 0.02) * s, 0.82, 0, 0.12, 0.07, pas - 0.06);
    m.couleur(corps).boite((l + 0.02) * s, 0.5, 0, 0.05, 0.2, 0.2);
  }
  for (const [x, , z] of sieges(e)) baquet(m, e, x, z, 1, 0.7);
  if (tete) {
    m.couleur(accent).nappe([[-d, 0.62, 0.84], [-d - 0.3, 0.5, 0.86], [-d - 0.55, 0.28, 0.8]].map(([z, x, h]) => [[x, 0.24], [x, h], [-x, h], [-x, 0.24]].map(([a, y]) => [a, y, z])), { ferme: true });
    m.couleur(corps); // cou et tête du dragon, tournés vers la voie
    m.poutre([0, 0.8, -d - 0.45], [0, 1.02, -d - 0.75], 0.13, 6);
    m.boite(0, 1.03, -d - 0.92, 0.2, 0.18, 0.36);
    m.boite(0, 0.96, -d - 1.14, 0.14, 0.1, 0.2);
    for (const s of [-1, 1]) { m.poutre([0.08 * s, 1.1, -d - 0.8], [0.18 * s, 1.24, -d - 0.62], 0.035, 4); m.couleur('#ffd75a').boite(0.105 * s, 1.07, -d - 0.98, 0.02, 0.05, 0.06); m.couleur(corps); }
  }
}

/** Arthur : nacelle suspendue sous le rail, bois et cordages. */
function nacelle(m, { e, pas, tete, corps, accent }) {
  m.couleur('#30363a').boite(0, 0.02, 0, 0.62, 0.24, pas * 0.5);
  m.couleur('#6a7352').poutre([0, 0, 0.1], [0, -1.35, 0.1], 0.11, 6);
  m.couleur(accent).boite(0, -1.38, 0.1, 1.5, 0.1, 1.5);
  for (const x of [-0.78, 0.78]) for (const z of [-0.55, 0.85]) m.couleur('#8a6a42').poutre([x * 0.9, -1.4, z], [x, e.plancher, z], 0.045, 5);
  m.couleur('#7a5a36').boite(0, e.plancher - 0.02, 0.05, e.large, 0.1, pas * 0.86);
  for (const s of [-1, 1]) m.couleur(corps).boite(e.large * 0.5 * s, e.plancher + 0.3, 0.05, 0.08, 0.5, pas * 0.8, 1, 0.9);
  for (const [x, , z] of sieges(e)) baquet(m, e, x, z, 1, 0.72);
  m.couleur(corps).boule(0, -1.3, 0.1, 1.05, 0.34, 1.15, { seg: 12, bas: Math.PI / 2 }); // calotte en feuille
  if (tete) m.couleur(accent).boite(0, e.plancher + 0.25, -pas * 0.46, 1.4, 0.36, 0.1, 0.7, 1);
}

/** Euro-Mir : nacelle ronde, passagers dos à dos. La caisse tourne, le châssis non. */
function nacelleRonde(m, { e, corps, accent }) {
  m.couleur(accent).cylindre(0, 0.3, 0, 0.7, e.large / 2, 0.22, 18, { dessus: false, fond: true });
  m.couleur(corps).cylindre(0, 0.52, 0, e.large / 2, e.large / 2 + 0.03, 0.34, 18, { dessus: false });
  m.couleur('#59636a').cylindre(0, 0.52, 0, e.large / 2 - 0.09, e.large / 2 - 0.07, 0.34, 18, { dessus: false, interieur: true });
  m.couleur(accent).cylindre(0, 0.86, 0, e.large / 2 + 0.04, e.large / 2, 0.06, 18, { dessus: false });
  m.couleur('#39424a').disque(0, 0.4, 0, e.large / 2 - 0.08, 18);
  for (const [x, , z, s] of sieges(e)) { // les deux dossiers se touchent au centre
    m.couleur(e.siege).boite(x, e.assise - 0.06, z * 1.0 , 0.5, 0.16, 0.5);
    m.boite(x, e.assise + 0.42, 0.1 * -s, 0.52, 0.95, 0.1);
  }
  m.couleur('#c9d2d8').boule(0, e.assise + 0.95, 0, 0.2, 0.2, 0.2, { seg: 10 });
}

export function chassisEuromir(pas) {
  const m = new Modele();
  chassis(m, pas, 1.2);
  m.couleur('#454d53').cylindre(0, 0.18, 0, 0.5, 0.5, 0.14, 12);
  return m;
}

function coque(m, { l, d, h0, h1, corps, accent, proue }) {
  // Section du bateau, de la poupe à la proue : [z, demi-largeur, fond, bord].
  const s = [[d, l * 0.82, -0.14, h0 + 0.1], [d * 0.5, l, -0.2, h0], [0, l, -0.22, h0], [-d * 0.55, l * 0.94, -0.2, h0 + 0.04], [-d * 0.85, l * 0.6, -0.12, h1 - 0.12], [-d - proue, l * 0.08, 0.12, h1]];
  const an = s.map(([z, x, f, b]) => [[x, b], [x * 0.98, (b + f) / 2], [x * 0.55, f], [-x * 0.55, f], [-x * 0.98, (b + f) / 2], [-x, b]].map(([a, y]) => [a, y, z]));
  // Les sections vont de la poupe vers la proue : même sens que la marche.
  m.couleur(corps).nappe(an.map((r) => [...r].reverse()), {});
  m.couleur('#94704a').nappe(s.map(([z, x, , b]) => [[x * 0.93, b], [x * 0.9, 0.06], [-x * 0.9, 0.06], [-x * 0.93, b]].map(([a, y]) => [a, y, z])), {});
  for (const k of [-1, 1]) m.couleur(accent).nappe(s.map(([z, x, , b]) => [[(x + 0.03) * k, b + 0.05], [(x * 0.92) * k, b + 0.05]].map(([a, y]) => [a, y, z])), { retourner: k < 0 });
  for (const k of [-1, 1]) m.nappe(s.map(([z, x, , b]) => [[(x + 0.03) * k, b - 0.05], [(x + 0.03) * k, b + 0.05]].map(([a, y]) => [a, y, z])), { retourner: k < 0 });
  // Pont avant en planches : il ferme la proue.
  const pont = s.slice(4).map(([z, x, , b]) => [[x * 0.93, b - 0.03], [0, b + 0.05], [-x * 0.93, b - 0.03]].map(([a, y]) => [a, y, z]));
  m.couleur('#b98a5a').nappe(pont, {});
  { const [z, x, , b] = s[4]; m.couleur('#8a6440').quad([-x * 0.93, 0.06, z], [x * 0.93, 0.06, z], [x * 0.93, b - 0.03, z], [-x * 0.93, b - 0.03, z]).tri([-x * 0.93, b - 0.03, z], [x * 0.93, b - 0.03, z], [0, b + 0.05, z]); }
  const [z, x, f, b] = s[0]; // tableau arrière
  m.couleur(corps).quad([-x, f, z], [x, f, z], [x, b, z], [-x, b, z]);
}

function barque(m, { e, att, corps, accent }) {
  coque(m, { l: e.large / 2, d: att.longueurTrain / 2 - 0.1, h0: 0.6, h1: 0.92, corps, accent, proue: 0.75 });
  for (const z of e.rangs) { m.couleur(e.siege).boite(0, e.assise - 0.08, z, 1.4, 0.16, 0.42); m.boite(0, e.assise + 0.26, z + 0.28, 1.4, 0.56, 0.1); }
  const z = -att.longueurTrain / 2 - 0.62;
  m.couleur('#c9a13b').boule(0, 1.0, z, 0.08, 0.13, 0.08, { seg: 8 });
}

function chaloupe(m, { e, att, corps, accent }) {
  coque(m, { l: e.large / 2, d: att.longueurTrain / 2 - 0.2, h0: 0.66, h1: 0.98, corps, accent, proue: 0.8 });
  for (const z of e.rangs) { m.couleur(e.siege).boite(0, e.assise - 0.08, z, e.large * 0.84, 0.16, 0.44); m.boite(0, e.assise + 0.26, z + 0.3, e.large * 0.84, 0.54, 0.09); }
  const z = -att.longueurTrain / 2 - 0.5;
  m.couleur('#c9a13b').boule(0, 1.08, z, 0.09, 0.16, 0.11, { seg: 8 });
}

// --- Passagers ----------------------------------------------------------------------------------------------

/** Deux yeux et un nez : de près, une tête lisse ferait mannequin. */
function visage(m, y, z) {
  for (const s of [-1, 1]) m.couleur([0.05, 0.04, 0.04]).boule(0.036 * s, y + 0.012, z - 0.1, 0.013, 0.017, 0.013, { seg: 6 });
  m.couleur([0.92, 0.86, 0.84]).boule(0, y - 0.02, z - 0.113, 0.016, 0.024, 0.02, { seg: 6 });
  m.couleur([0.62, 0.36, 0.34]).boite(0, y - 0.062, z - 0.094, 0.044, 0.009, 0.01);
}

/** Un passager assis, en quatre pièces colorées séparément. Origine : l'assise ; regard vers -z. */
export function modelesPassager() {
  const blanc = [1, 1, 1];
  const corps = new Modele().couleur(blanc);
  corps.boite(0, 0.3, 0.06, 0.38, 0.52, 0.22, 1.08, 1);
  corps.boule(0, 0.53, 0.06, 0.225, 0.1, 0.125, { seg: 8 });
  const jambes = new Modele().couleur(blanc);
  for (const s of [-1, 1]) {
    jambes.poutre([0.1 * s, 0.07, 0.05], [0.11 * s, 0.09, -0.38], 0.085, 6, 0.07);
    jambes.poutre([0.11 * s, 0.09, -0.36], [0.11 * s, -0.3, -0.46], 0.065, 6, 0.05);
    jambes.boite(0.11 * s, -0.33, -0.52, 0.1, 0.08, 0.24);
  }
  const tete = new Modele().couleur(blanc);
  tete.poutre([0, 0.56, 0.05], [0, 0.68, 0.04], 0.05, 6);
  tete.boule(0, 0.77, 0.02, 0.1, 0.125, 0.115, { seg: 10 });
  visage(tete, 0.77, 0.02);
  const cheveux = new Modele().couleur(blanc);
  cheveux.boule(0, 0.8, 0.047, 0.112, 0.122, 0.12, { seg: 10, bas: Math.PI * 0.53 });
  const bras = new Modele().couleur(blanc); // repliés vers la barre ; ils pivotent autour des épaules
  for (const s of [-1, 1]) {
    bras.poutre([0.23 * s, 0, 0], [0.25 * s, -0.22, -0.13], 0.05, 5);
    bras.poutre([0.25 * s, -0.22, -0.13], [0.15 * s, -0.19, -0.37], 0.042, 5);
    bras.boule(0.15 * s, -0.19, -0.4, 0.05, 0.05, 0.05, { seg: 6 });
  }
  return { corps, jambes, tete, cheveux, bras };
}

/** Un visiteur debout, pieds à l'origine, tourné vers -z. */
export function modeleDebout() {
  const m = { corps: new Modele(), jambes: new Modele(), tete: new Modele(), cheveux: new Modele() };
  for (const p of Object.values(m)) p.couleur([1, 1, 1]);
  m.corps.boite(0, 1.15, 0, 0.38, 0.56, 0.22, 1.12, 1).boule(0, 1.42, 0, 0.225, 0.09, 0.12, { seg: 8 });
  for (const s of [-1, 1]) {
    m.corps.poutre([0.245 * s, 1.4, 0], [0.28 * s, 0.86, -0.04], 0.052, 5, 0.04);
    m.jambes.poutre([0.1 * s, 0.9, 0], [0.11 * s, 0.05, 0], 0.09, 6, 0.06);
    m.jambes.boite(0.11 * s, 0.04, -0.04, 0.1, 0.08, 0.26);
  }
  m.tete.poutre([0, 1.44, 0], [0, 1.54, 0], 0.05, 6).boule(0, 1.65, -0.01, 0.1, 0.125, 0.115, { seg: 10 });
  visage(m.tete, 1.65, -0.01);
  m.cheveux.boule(0, 1.68, 0.02, 0.112, 0.122, 0.12, { seg: 10, bas: Math.PI * 0.53 });
  return m;
}

/** Harnais : une barre en U, articulée au plancher devant le siège. Angle 0 : verrouillé. */
export function modeleHarnais() {
  const m = new Modele();
  m.couleur('#d9dcdc').poutre([0, 0, 0], [0, 0.36, 0.2], 0.028, 6);
  m.couleur('#22282b').poutre([-0.23, 0.38, 0.21], [0.23, 0.38, 0.21], 0.05, 7);
  m.couleur('#d9dcdc').poutre([-0.2, 0.38, 0.21], [-0.2, 0.5, 0.1], 0.02, 5).poutre([0.2, 0.38, 0.21], [0.2, 0.5, 0.1], 0.02, 5);
  m.couleur('#22282b').poutre([-0.2, 0.5, 0.1], [0.2, 0.5, 0.1], 0.026, 6);
  return m;
}

/** Vos propres mains sur la barre, en vue subjective. */
export function modeleMains(harnais) {
  const m = new Modele();
  m.couleur('#22282b').poutre([-0.27, 0.225, -0.385], [0.27, 0.225, -0.385], harnais ? 0.028 : 0.022, 8);
  if (harnais) {
    m.couleur('#d9dcdc').poutre([-0.26, 0.225, -0.385], [-0.24, 0.02, -0.3], 0.022, 6).poutre([0.26, 0.225, -0.385], [0.24, 0.02, -0.3], 0.022, 6);
    m.couleur('#22282b').boite(0, 0.02, -0.3, 0.56, 0.12, 0.12);
  }
  for (const s of [-1, 1]) {
    m.couleur('#3f6f8e').poutre([0.3 * s, 0.3, 0.12], [0.2 * s, 0.24, -0.24], 0.055, 8, 0.045);
    m.couleur('#e0ac85').poutre([0.2 * s, 0.24, -0.24], [0.16 * s, 0.235, -0.33], 0.034, 8);
    m.boule(0.155 * s, 0.24, -0.38, 0.048, 0.034, 0.055, { seg: 8 });
    for (let i = 0; i < 4; i++) m.boule((0.118 + i * 0.024) * s, 0.25, -0.415, 0.0135, 0.026, 0.026, { seg: 7 }); // doigts repliés sur la barre
  }
  return m;
}

export const VETEMENTS = ['#c8553d', '#3d6f8e', '#e0a93b', '#5a7d4f', '#8a4f7d', '#d9d4c7', '#39424a', '#b5654a', '#4c8c8a', '#f0efe9'];
export const PANTALONS = ['#2f3b52', '#3d4a63', '#4a4038', '#6b6f73', '#22282c', '#8a7a5c'];
export const PEAUX = ['#f0c9a4', '#d9a578', '#a9714b', '#7a4c31', '#f5d7bb'];
export const CHEVEUX = ['#2b1d14', '#4a3020', '#7a5230', '#b98a4a', '#1a1614', '#8c8580', '#6b2f1c'];
export { rgb };
