// Les trains et les bateaux : une voiture type par attraction, dessinée une fois et répétée.
// Repère d'une voiture : x à droite, y vers le haut, -z vers l'avant ; origine sur la voie.
// Silhouettes, sièges et couleurs d'après des photos et vidéos des vrais véhicules.
import { Modele, rgb } from './geo.js';

/** Positions de n sièges côte à côte, espacés de « pas » mètres. */
const front = (n, pas) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * pas);

/**
 * Fiche 3D de chaque engin. rangs : positions z des rangées ; places : positions x dans un rang ;
 * assise : hauteur du siège ; plancher : hauteur du sol de la voiture, aussi celle du quai ;
 * livrees : couleur de la partie peinte de chaque train, à tour de rôle ; barre : forme du harnais.
 */
export const ENGINS = {
  // Voltron : quatre de front, hauts sièges noirs, guidons de cuivre.
  voltron: { rangs: [0.15], places: front(4, 0.74), assise: 0.66, plancher: 0.3, large: 2.9, forme: trainVoltron, siege: '#17181b', barre: 'guidon', cuivre: '#b5713f', livrees: ['#2a2624'] },
  // Silver Star : quatre de front, sans plancher ni portes, capot argenté à liseré rouge ou bleu.
  'silver-star': { rangs: [0.15], places: front(4, 0.76), assise: 0.8, plancher: 0.42, large: 3.05, forme: trainSilverStar, siege: '#1b1d20', barre: 'pince', livrees: ['#c4262e', '#c4262e', '#2b62ab'] },
  eurosat: { rangs: [0.05], places: front(2, 0.62), assise: 0.52, plancher: 0.26, large: 1.5, forme: trainCanCan, siege: '#8a1a26', barre: 'barre', livrees: ['#b3202c'] },
  // Blue Fire : deux de front, coques gris clair, coussins rouges et blancs.
  'blue-fire': { rangs: [-0.62, 0.66], places: front(2, 0.86), assise: 0.64, plancher: 0.3, large: 1.95, forme: trainBlueFire, siege: '#b52a26', barre: 'pince', livrees: ['#1f6fc4'] },
  wodan: { rangs: [0.05], places: front(2, 0.62), assise: 0.58, plancher: 0.28, large: 1.5, forme: trainWodan, siege: '#6d1420', barre: 'barre', livrees: ['#7c1f26'] },
  arthur: { rangs: [0.1], places: front(4, 0.6), assise: -2.5, plancher: -2.95, large: 2.6, forme: nacelleArthur, siege: '#5f8a2c', barre: 'barreVerte', livrees: ['#6f9a35'] },
  'euro-mir': { rangs: [-0.42, 0.42], places: front(2, 0.74), assise: 0.66, plancher: 0.34, large: 2.1, forme: nacelleRonde, siege: '#a3242a', barre: 'barreRouge', dosADos: true, livrees: ['#c23a34', '#2f9c8c', '#2f62b0', '#6d4aa0'] },
  // Poseidon : bateaux de plusieurs couleurs, deux de front.
  poseidon: { rangs: [-1.35, -0.45, 0.45, 1.35], places: front(2, 0.72), assise: 0.42, plancher: 0.05, large: 1.9, forme: bateauPoseidon, siege: '#1d2023', barre: 'barre', livrees: ['#e8b820', '#c8302c', '#2f6fc0', '#e8b820', '#2f9c8c', '#c8302c'] },
  // Atlantica : grands bateaux d'acajou à proue enroulée, une lanterne à l'avant.
  atlantica: { rangs: [-1.5, -0.45, 0.6, 1.65], places: front(4, 0.7), assise: 0.5, plancher: 0.1, large: 3.3, forme: bateauAtlantica, siege: '#1f1c1a', barre: 'barre', livrees: ['#6d2f1a'] },
  batavia: { rangs: [-1.4, -0.45, 0.5, 1.45], places: front(4, 0.56), assise: 0.36, plancher: 0.05, large: 2.5, forme: bateauBatavia, siege: '#5a3a22', barre: null, livrees: ['#7a4e2c'] },
};

/** Place d'un siège dans la voiture : [x, y, z, sens], sens -1 pour un siège tourné vers l'arrière. */
export function sieges(e) {
  return e.rangs.flatMap((z, r) => e.places.map((x) => [x, e.assise, z, e.dosADos && r === 1 ? -1 : 1]));
}

/**
 * Modèle de la caisse, en deux parties : « fixe » a ses couleurs définitives ; « livree » est blanche,
 * et prend la couleur propre à chaque train. « tete » : voiture de tête, avec son avant.
 */
export function modeleVoiture(att, tete) {
  const e = ENGINS[att.id];
  const m = new Modele(); const liv = new Modele().couleur([1, 1, 1]);
  const pas = att.longueurTrain / att.voitures;
  e.forme(m, liv, { e, att, pas, tete });
  return { fixe: m, livree: liv };
}

const OR = '#c89a3a';

function chassis(m, pas, voie = 0.55) {
  m.couleur('#2a2f32').boite(0, 0.12, 0, voie * 1.25, 0.16, pas * 0.96);
  for (const z of [-pas * 0.32, pas * 0.32]) {
    for (const s of [-1, 1]) {
      m.couleur('#3a4043').boite((voie + 0.02) * s, 0.05, z, 0.14, 0.26, 0.44);
      m.couleur('#15181a');
      for (const d of [-0.13, 0.13]) m.poutre([(voie - 0.05) * s, 0.05, z + d], [(voie + 0.07) * s, 0.05, z + d], 0.1, 8);
      m.poutre([(voie + 0.13) * s, -0.09, z - 0.05], [(voie + 0.13) * s, -0.09, z + 0.05], 0.06, 6);
    }
  }
}

/** Siège enveloppant à haut dossier. Le haut est étroit : on voit entre les sièges depuis les rangs arrière. */
function coqueHaute(m, e, x, z, { coque = '#25272b', haut = 0.98, large = 0.56, tete = 0.32 } = {}) {
  const y = e.assise;
  m.couleur(e.siege).boite(x, y - 0.05, z, large - 0.06, 0.14, 0.5);
  m.boite(x, y + 0.36, z + 0.27, large - 0.08, 0.72, 0.1, 0.8, 1);
  m.boite(x, y + haut - 0.16, z + 0.25, tete - 0.04, 0.26, 0.1, 0.86, 1);
  m.couleur(coque).boite(x, y + 0.34, z + 0.37, large, 0.84, 0.13, 0.78, 0.8);
  m.boite(x, y + haut - 0.15, z + 0.35, tete, 0.32, 0.12, 0.8, 0.9);
  m.boite(x, y - 0.17, z + 0.04, large, 0.12, 0.62);
  for (const s of [-1, 1]) m.boite(x + (large / 2 - 0.02) * s, y + 0.12, z + 0.1, 0.05, 0.34, 0.5, 1, 0.5);
}

/** Banquette ou baquet bas, à dossier arrondi. */
function baquetBas(m, e, x, z, { large = 0.56, haut = 0.7, bord = null } = {}) {
  const y = e.assise;
  m.couleur(e.siege).boite(x, y - 0.06, z, large, 0.16, 0.5);
  m.boite(x, y + haut / 2 - 0.05, z + 0.29, large, haut, 0.12, 0.9, 1);
  m.boule(x, y + haut - 0.08, z + 0.29, large * 0.42, 0.12, 0.07, { seg: 10 });
  if (bord) m.couleur(bord).boite(x, y + haut * 0.5 - 0.05, z + 0.37, large + 0.05, haut + 0.02, 0.04, 0.9, 1);
}

/** Voltron Nevera : châssis noir, tôles de bronze ajourées, arceaux et guidons de cuivre. */
function trainVoltron(m, liv, { e, pas, tete }) {
  chassis(m, pas);
  liv.boite(0, 0.3, 0.1, 1.5, 0.18, pas * 0.82);
  liv.boite(0, 0.44, 0.42, e.large - 0.16, 0.1, 0.34);
  m.couleur('#3a3330');
  for (const s of [-1, 1]) { m.poutre([0.5 * s, 0.3, 0.5], [1.38 * s, 0.5, 0.5], 0.05, 6); m.boite(1.42 * s, 0.6, 0.2, 0.05, 0.34, 0.8, 1, 0.6); }
  for (const [x, , z] of sieges(e)) {
    coqueHaute(m, e, x, z, { coque: '#2b2724', haut: 1.02, large: 0.6, tete: 0.34 });
    m.couleur(e.cuivre).boite(x, e.assise + 0.42, z + 0.445, 0.16, 0.42, 0.02).boite(x, e.assise + 0.78, z + 0.42, 0.24, 0.05, 0.02);
    for (const s of [-1, 1]) m.couleur('#4a3a30').poutre([x + 0.24 * s, e.assise + 0.1, z + 0.42], [x + 0.2 * s, e.assise + 0.7, z + 0.42], 0.022, 5);
  }
  if (!tete) return;
  const z0 = -pas / 2 - 0.12; // pare-chocs de bronze ajouré, coiffé d'un gros arceau de cuivre
  m.couleur('#4a3a2e');
  for (let i = -5; i <= 5; i++) m.boite(i * 0.24, 0.5, z0 - 0.16 + Math.abs(i) * 0.03, 0.07, 0.42, 0.05);
  for (const y of [0.3, 0.5, 0.7]) m.poutre([-1.24, y, z0], [0, y, z0 - 0.18], 0.03, 4).poutre([0, y, z0 - 0.18], [1.24, y, z0], 0.03, 4);
  m.couleur('#6d4a30').boite(0, 0.48, z0 - 0.2, 0.5, 0.36, 0.05);
  m.couleur(OR).boite(0, 0.5, z0 - 0.235, 0.3, 0.07, 0.02).boite(0, 0.42, z0 - 0.235, 0.2, 0.03, 0.02);
  m.couleur(e.cuivre);
  const arc = [[-1.42, 0.52, z0 + 0.34], [-1.3, 0.8, z0 + 0.06], [-0.7, 0.86, z0 - 0.16], [0, 0.88, z0 - 0.22], [0.7, 0.86, z0 - 0.16], [1.3, 0.8, z0 + 0.06], [1.42, 0.52, z0 + 0.34]];
  for (let i = 0; i + 1 < arc.length; i++) m.poutre(arc[i], arc[i + 1], 0.05, 8);
  for (const s of [-1, 1]) m.couleur('#fff1cf').boule(1.05 * s, 0.6, z0 - 0.06, 0.07, 0.07, 0.05, { seg: 8 });
}

/** Silver Star : capot argenté très large, bordé d'un liseré peint, sièges noirs portés par des ailes. */
function trainSilverStar(m, liv, { e, pas, tete }) {
  chassis(m, pas, 0.62);
  const l = e.large / 2;
  m.couleur('#4a5055').boite(0, 0.36, 0.1, 1.0, 0.2, pas * 0.86);
  for (const s of [-1, 1]) {
    m.couleur('#8f979c').boite(l * 0.56 * s, 0.5, 0.3, l * 0.86, 0.1, 0.4);
    m.couleur('#c9cfd3').boite((l - 0.04) * s, 0.74, 0.15, 0.06, 0.42, 0.66, 1, 0.6);
    liv.boite((l - 0.015) * s, 0.78, 0.15, 0.03, 0.08, 0.6);
  }
  for (const [x, , z] of sieges(e)) {
    coqueHaute(m, e, x, z, { coque: '#26292c', haut: 1.0, large: 0.6, tete: 0.36 });
    m.couleur('#e9ecee').boite(x, e.assise + 0.62, z + 0.44, 0.22, 0.12, 0.02);
    m.couleur('#2b62ab').boite(x, e.assise + 0.48, z + 0.44, 0.1, 0.08, 0.02);
  }
  if (!tete) return;
  // Le capot : une coque basse et large, comme un avant de voiture de course.
  const z0 = -pas / 2 + 0.42;
  const s = [[z0, 1.5, 0.98, 0.62], [z0 - 0.3, 1.52, 1.0, 0.56], [z0 - 0.7, 1.4, 0.94, 0.5], [z0 - 1.05, 1.08, 0.82, 0.46], [z0 - 1.28, 0.6, 0.68, 0.46]];
  const an = s.map(([z, x, h, b]) => [[x, b], [x, h - 0.16], [x * 0.72, h - 0.03], [0, h + 0.03], [-x * 0.72, h - 0.03], [-x, h - 0.16], [-x, b]].map(([a, y]) => [a, y, z]));
  m.couleur('#d3d9dd').nappe(an, { ferme: true, lisse: true });
  const f = an[an.length - 1]; m.quad(f[0], f[1], f[5], f[6]).tri(f[1], f[3], f[5]);
  m.couleur('#9aa2a8').nappe(s.map(([z, x, h]) => [[x * 0.3, h + 0.018], [0, h + 0.042], [-x * 0.3, h + 0.018]].map(([a, y]) => [a, y, z])), {});
  for (const c of [-1, 1]) liv.nappe(s.map(([z, x, h]) => [[x * 1.005, h - 0.13], [x * 0.8, h - 0.015]].map(([a, y]) => [a * c, y + 0.012, z])), { retourner: c < 0 });
  m.couleur('#33383c').boite(0, 0.985, z0 - 0.62, 0.62, 0.012, 0.09).boite(0, 0.965, z0 - 0.8, 0.44, 0.012, 0.08); // le nom, en relief sombre
  for (const c of [-1, 1]) for (let i = 0; i < 3; i++) m.couleur(['#fff7df', '#ff5a3c', '#8fc0ff'][i]).boite((0.42 + i * 0.13) * c, 0.6, z0 - 1.2 + i * 0.045, 0.08, 0.05, 0.05);
}

/** Eurosat CanCan : petites voitures rouge et or, dossiers en soleil. */
function trainCanCan(m, liv, { e, pas, tete }) {
  chassis(m, pas, 0.5);
  const l = e.large / 2; const d = pas / 2 - 0.05;
  m.couleur('#33262b').boite(0, e.plancher, 0, e.large - 0.1, 0.08, pas - 0.1);
  for (const s of [-1, 1]) {
    liv.boite((l - 0.05) * s, 0.5, 0, 0.08, 0.46, pas - 0.12, 1, 0.86);
    m.couleur(OR).boite((l - 0.05) * s, 0.75, 0, 0.11, 0.05, (pas - 0.1) * 0.86);
    m.boule((l - 0.005) * s, 0.5, 0, 0.02, 0.15, 0.24, { seg: 10 });
    for (const z of [-0.5, 0.5]) m.boite((l + 0.002) * s, 0.5, z, 0.015, 0.3, 0.05);
  }
  for (const [x, , z] of sieges(e)) baquetBas(m, e, x, z, { large: 0.58, haut: 0.72 });
  // Au dos des sièges, un soleil doré
  const zd = e.rangs[0] + 0.375; const y = e.assise + 0.36;
  liv.boite(0, y, zd, e.large - 0.24, 0.78, 0.04, 0.92, 1);
  m.couleur(OR).boule(0, y - 0.1, zd + 0.02, 0.11, 0.11, 0.025, { seg: 10 });
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; m.poutre([Math.cos(a) * 0.16, y - 0.1 + Math.sin(a) * 0.16, zd + 0.02], [Math.cos(a) * 0.52, y - 0.1 + Math.sin(a) * 0.42, zd + 0.02], 0.013, 4); }
  if (!tete) return;
  const nez = [[-d, 0.7, 0.8], [-d - 0.3, 0.66, 0.78], [-d - 0.55, 0.46, 0.66], [-d - 0.68, 0.14, 0.52]];
  liv.nappe(nez.map(([z, x, h]) => [[x, 0.2], [x, h - 0.12], [x * 0.5, h], [-x * 0.5, h], [-x, h - 0.12], [-x, 0.2]].map(([a, b]) => [a, b, z])), { ferme: true, lisse: true });
  m.couleur(OR); // volutes et médaillon
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i * 0.8; const b = a + 0.8; const r = 0.2 - i * 0.028; m.poutre([(0.34 + Math.cos(a) * r) * s, 0.5 + Math.sin(a) * r * 0.7, -d - 0.6], [(0.34 + Math.cos(b) * (r - 0.02)) * s, 0.5 + Math.sin(b) * r * 0.7, -d - 0.6], 0.02, 4); }
  m.boule(0, 0.52, -d - 0.7, 0.13, 0.13, 0.05, { seg: 12 }).boite(0, 0.8, -d - 0.12, e.large - 0.14, 0.04, 0.1);
  m.couleur('#fff0c0').boule(0, 0.52, -d - 0.74, 0.06, 0.06, 0.03, { seg: 8 });
}

/** Blue Fire : avant bleu bordé de tubes gris et de grillage, coques claires, coussins rouges et blancs. */
function trainBlueFire(m, liv, { e, pas, tete }) {
  chassis(m, pas);
  liv.boite(0, 0.3, 0, 1.2, 0.2, pas * 0.88);
  m.couleur('#2b3036').boite(0, 0.42, 0, 1.75, 0.05, pas * 0.86);
  for (const s of [-1, 1]) liv.boite(0.86 * s, 0.42, 0, 0.06, 0.2, pas * 0.8, 1, 0.9);
  for (const [x, , z] of sieges(e)) {
    coqueHaute(m, e, x, z, { coque: '#c9ccca', haut: 1.0, large: 0.62, tete: 0.38 });
    m.couleur('#f0f0ec'); for (const d of [-0.1, 0, 0.1]) m.boite(x + d, e.assise + 0.42, z + 0.215, 0.035, 0.5, 0.02);
    m.couleur('#8f9694').boite(x, e.assise + 0.3, z + 0.445, 0.34, 0.3, 0.02);
    m.couleur('#b52a26'); for (const s of [-1, 1]) m.boule(x + 0.2 * s, e.assise + 0.82, z + 0.22, 0.05, 0.09, 0.09, { seg: 7 });
  }
  if (!tete) return;
  const z0 = -pas / 2 + 0.12;
  const nez = [[z0, 0.94, 0.62], [z0 - 0.4, 0.9, 0.62], [z0 - 0.75, 0.66, 0.56], [z0 - 0.98, 0.26, 0.46]];
  liv.nappe(nez.map(([z, x, h]) => [[x, 0.26], [x, h - 0.08], [x * 0.55, h], [-x * 0.55, h], [-x, h - 0.08], [-x, 0.26]].map(([a, y]) => [a, y, z])), { ferme: true, lisse: true });
  m.couleur('#e9eef2').boite(0, 0.632, z0 - 0.5, 0.62, 0.01, 0.1); // le nom
  m.couleur('#c3c9cb'); // arceau tubulaire et grillage
  const t = [[-0.95, 0.6, z0 + 0.1], [-0.93, 0.86, z0 - 0.12], [-0.5, 0.9, z0 - 0.38], [0.5, 0.9, z0 - 0.38], [0.93, 0.86, z0 - 0.12], [0.95, 0.6, z0 + 0.1]];
  for (let i = 0; i + 1 < t.length; i++) m.poutre(t[i], t[i + 1], 0.035, 7);
  m.couleur('#4a5156'); for (let i = -7; i <= 7; i++) m.poutre([i * 0.12, 0.62, z0 - 0.42 + Math.abs(i) * 0.02], [i * 0.12, 0.88, z0 - 0.37 + Math.max(0, Math.abs(i) - 4) * 0.08], 0.008, 3);
  for (const y of [0.7, 0.79]) m.poutre([-0.86, y, z0 - 0.28], [0.86, y, z0 - 0.28], 0.008, 3);
  for (const s of [-1, 1]) m.couleur('#d9dcdc').cylindre(0.78 * s, 0.56, z0 - 0.42, 0.07, 0.07, 0.12, 8);
}

/** Wodan : trains en bois et cuir rouge, façade de cuivre et d'or martelé. */
function trainWodan(m, liv, { e, pas, tete }) {
  chassis(m, pas, 0.58);
  const l = e.large / 2; const d = pas / 2 - 0.04;
  m.couleur('#3b2a1d').boite(0, e.plancher, 0, e.large - 0.12, 0.09, pas - 0.1);
  for (const s of [-1, 1]) {
    liv.boite((l - 0.05) * s, 0.54, 0, 0.08, 0.48, pas - 0.08, 1, 0.9);
    m.couleur('#b5823a').boite((l - 0.05) * s, 0.8, 0, 0.11, 0.05, (pas - 0.06) * 0.9);
    m.poutre([(l + 0.01) * s, 0.42, -0.4], [(l + 0.01) * s, 0.66, 0.4], 0.016, 4).poutre([(l + 0.01) * s, 0.66, -0.4], [(l + 0.01) * s, 0.42, 0.4], 0.016, 4);
  }
  for (const [x, , z] of sieges(e)) baquetBas(m, e, x, z, { large: 0.6, haut: 0.74, bord: '#4a2018' });
  if (!tete) return;
  const z0 = -d - 0.08; // tablier de cuivre martelé, trois panneaux bordés
  m.couleur('#b07a34').boite(-0.42, 0.66, z0 + 0.05, 0.46, 0.66, 0.06).boite(0.42, 0.66, z0 + 0.05, 0.46, 0.66, 0.06).boite(0, 0.68, z0, 0.5, 0.7, 0.06);
  m.couleur('#8a5a26'); for (const x of [-0.42, 0, 0.42]) m.boite(x, 0.68, z0 - (x ? -0.015 : 0.035), 0.34, 0.46, 0.02);
  m.couleur('#d9a84a').poutre([-0.68, 1.0, z0 + 0.06], [0.68, 1.0, z0 + 0.06], 0.045, 7);
  for (const s of [-1, 1]) m.poutre([0.68 * s, 0.3, z0 + 0.06], [0.68 * s, 1.0, z0 + 0.06], 0.045, 7);
  m.boule(0, 0.7, z0 - 0.06, 0.12, 0.14, 0.05, { seg: 10 });
  for (const s of [-1, 1]) m.poutre([0.05 * s, 0.8, z0 - 0.06], [0.16 * s, 0.94, z0 - 0.05], 0.022, 4); // tête de loup
}

/** Arthur : nacelle suspendue, quatre de front sous une grande feuille nervurée. */
function nacelleArthur(m, liv, { e, pas }) {
  m.couleur('#2b3a2c').boite(0, 0.02, 0, 0.62, 0.24, pas * 0.5);
  m.couleur('#2f4a30').poutre([0, 0, 0.1], [0, -1.05, 0.1], 0.12, 8);
  // La feuille : bombée, pointue devant et derrière, avec sa nervure et ses veines.
  const n = 9; const an = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n; const z = -pas * 0.27 + u * pas * 0.73; const w = Math.sin(Math.PI * (0.1 + u * 0.8)) ** 0.7 * 1.42;
    an.push([-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((k) => [k * w, -0.84 - k * k * 0.22 - (u - 0.45) ** 2 * 0.5, z]));
  }
  const inverse = an.map((r) => [...r].reverse());
  liv.nappe(inverse, { lisse: false }); liv.couleur([0.55, 0.6, 0.5]).nappe(an, {}); liv.couleur([1, 1, 1]);
  m.couleur('#c8d98a');
  for (let i = 0; i < n; i++) {
    const haut = (q) => [q[0], q[1] + 0.02, q[2]];
    m.poutre(haut(an[i][3]), haut(an[i + 1][3]), 0.03, 4);
    if (i && i < n - 1) for (const k of [1, 5]) m.poutre(haut(an[i][3]), haut(an[i + 1][k]), 0.014, 3);
  }
  m.couleur('#4a3a26').boite(0, e.assise - 0.16, 0.2, 2.42, 0.1, 0.6); // banc de bois et d'écorce
  m.couleur('#3f5f2a').poutre([0, -1.1, 0.5], [0, e.assise + 0.1, 0.52], 0.1, 8);
  for (const s of [-1, 1]) m.poutre([1.18 * s, -1.4, 0.36], [1.22 * s, e.assise, 0.36], 0.05, 6);
  for (const [x, , z] of sieges(e)) baquetBas(m, e, x, z, { large: 0.54, haut: 0.76, bord: '#3f5f2a' });
}

/** Euro-Mir : nacelle ronde, passagers dos à dos. La caisse tourne, le châssis non. */
function nacelleRonde(m, liv, { e }) {
  const r = e.large / 2;
  liv.cylindre(0, 0.28, 0, 0.72, r - 0.02, 0.24, 24, { dessus: false, fond: true });
  liv.cylindre(0, 0.52, 0, r - 0.02, r, 0.36, 24, { dessus: false });
  m.couleur('#4a4f58').cylindre(0, 0.52, 0, r - 0.1, r - 0.08, 0.34, 24, { dessus: false, interieur: true });
  m.couleur('#e4e8ea').cylindre(0, 0.86, 0, r + 0.01, r - 0.02, 0.06, 24, { dessus: false }).cylindre(0, 0.62, 0, r + 0.008, r + 0.008, 0.1, 24, { dessus: false }); // bande claire avec le nom du parc
  m.couleur('#39424a').disque(0, 0.4, 0, r - 0.09, 24);
  for (const [x, , z, s] of sieges(e)) { // les deux dossiers se touchent au centre
    m.couleur(e.siege).boite(x, e.assise - 0.06, z, 0.62, 0.16, 0.5);
    m.boite(x, e.assise + 0.4, 0.1 * -s, 0.62, 0.9, 0.1, 0.86, 1);
    m.boite(x, e.assise + 0.86, 0.09 * -s, 0.34, 0.2, 0.1);
  }
  liv.boite(0, e.assise + 0.3, 0, 0.1, 1.15, 0.12);
  m.couleur('#c9d2d8').boule(0, e.assise + 0.95, 0, 0.13, 0.13, 0.13, { seg: 10 });
}

export function chassisEuromir(pas) {
  const m = new Modele();
  chassis(m, pas, 0.5);
  m.couleur('#454d53').cylindre(0, 0.18, 0, 0.5, 0.5, 0.12, 16);
  return m;
}

/**
 * Coque de bateau. Sections de la poupe à la proue : [z, demi-largeur, fond, bord].
 * « dehors » et « dedans » : modèle et couleur de chaque face.
 */
function coque(m, dehors, s, { couleur = null, dedans = '#94704a', liston = OR, pont = '#b98a5a' }) {
  const an = s.map(([z, x, f, b]) => [[x, b], [x * 0.98, (b + f) / 2], [x * 0.6, f], [-x * 0.6, f], [-x * 0.98, (b + f) / 2], [-x, b]].map(([a, y]) => [a, y, z]));
  if (couleur) dehors.couleur(couleur); else dehors.couleur([1, 1, 1]);
  dehors.nappe(an.map((r) => [...r].reverse()), {});
  m.couleur(dedans).nappe(s.map(([z, x, , b]) => [[x * 0.93, b], [x * 0.9, 0.06], [-x * 0.9, 0.06], [-x * 0.93, b]].map(([a, y]) => [a, y, z])), {});
  for (const k of [-1, 1]) {
    m.couleur(liston).nappe(s.map(([z, x, , b]) => [[(x + 0.02) * k, b + 0.05], [(x * 0.92) * k, b + 0.05]].map(([a, y]) => [a, y, z])), { retourner: k < 0 });
    m.nappe(s.map(([z, x, , b]) => [[(x + 0.02) * k, b - 0.05], [(x + 0.02) * k, b + 0.05]].map(([a, y]) => [a, y, z])), { retourner: k < 0 });
  }
  const p = s.length - 2; // pont avant
  const pl = s.slice(p).map(([z, x, , b]) => [[x * 0.93, b - 0.03], [0, b + 0.05], [-x * 0.93, b - 0.03]].map(([a, y]) => [a, y, z]));
  m.couleur(pont).nappe(pl, {});
  { const [z, x, , b] = s[p]; m.couleur(pont, 0.75).quad([-x * 0.93, 0.06, z], [x * 0.93, 0.06, z], [x * 0.93, b - 0.03, z], [-x * 0.93, b - 0.03, z]).tri([-x * 0.93, b - 0.03, z], [x * 0.93, b - 0.03, z], [0, b + 0.05, z]); }
  const [z, x, f, b] = s[0]; // tableau arrière
  if (couleur) dehors.couleur(couleur); else dehors.couleur([1, 1, 1]);
  dehors.quad([-x, f, z], [x, f, z], [x, b, z], [-x, b, z]);
}

function banquettes(m, e, large, dossier) {
  for (const z of e.rangs) {
    m.couleur(e.siege).boite(0, e.assise - 0.08, z, large, 0.16, 0.44);
    m.boite(0, e.assise + dossier / 2 - 0.02, z + 0.3, large, dossier, 0.09);
  }
}

/** Poseidon : coque bleu clair, avant et liston de la couleur du bateau. */
function bateauPoseidon(m, liv, { e, att }) {
  const l = e.large / 2; const d = att.longueurTrain / 2 - 0.1;
  const s = [[d, l * 0.82, -0.14, 0.7], [d * 0.5, l, -0.2, 0.6], [0, l, -0.22, 0.58], [-d * 0.6, l * 0.96, -0.2, 0.62], [-d * 0.92, l * 0.74, -0.12, 0.8], [-d - 0.6, l * 0.16, 0.06, 0.92]];
  coque(m, m, s, { couleur: '#7fb6dc', dedans: '#5f9fd0', liston: '#e9eef0', pont: '#7fb6dc' });
  // L'avant peint : une demi-coque de couleur par-dessus la proue.
  const nez = s.slice(3).map(([z, x, f, b]) => [z - 0.02, x + 0.025, f - 0.01, b + 0.06]);
  liv.nappe(nez.map(([z, x, f, b]) => [[-x, b], [-x * 0.98, (b + f) / 2], [-x * 0.6, f]].map(([a, y]) => [a, y, z])), {}).nappe(nez.map(([z, x, f, b]) => [[x * 0.6, f], [x * 0.98, (b + f) / 2], [x, b]].map(([a, y]) => [a, y, z])), {});
  liv.nappe(nez.slice(1).map(([z, x, , b]) => [[x, b], [0, b + 0.06], [-x, b]].map(([a, y]) => [a, y, z])), {});
  banquettes(m, e, 1.46, 0.56);
  m.couleur('#c9d2d6').poutre([-0.66, 0.92, -d * 0.86], [0.66, 0.92, -d * 0.86], 0.03, 6);
}

/** Atlantica : acajou, dorures, proue en crosse portant une lanterne. */
function bateauAtlantica(m, liv, { e, att }) {
  const l = e.large / 2; const d = att.longueurTrain / 2 - 0.2;
  const s = [[d, l * 0.86, -0.14, 0.86], [d * 0.5, l, -0.2, 0.7], [0, l, -0.22, 0.66], [-d * 0.6, l * 0.95, -0.2, 0.72], [-d * 0.9, l * 0.66, -0.12, 0.92], [-d - 0.7, l * 0.08, 0.12, 1.08]];
  coque(m, liv, s, { dedans: '#4a2a18', liston: OR, pont: '#7a4326' });
  for (const k of [-1, 1]) for (let i = 1; i < 4; i++) { const [z, x, f, b] = s[i]; m.couleur(OR).boule((x + 0.01) * k, (f + b) / 2 + 0.06, z, 0.03, 0.12, 0.2, { seg: 8 }); }
  banquettes(m, e, e.large * 0.84, 0.54);
  // La crosse : une spirale de bois, puis la lanterne.
  m.couleur('#5a2a16');
  let av = [0, 1.02, -d - 0.62];
  for (let i = 1; i <= 9; i++) { const a = -0.6 + i * 0.62; const r = 0.34 - i * 0.026; const p = [0, 1.42 + Math.sin(a) * r, -d - 0.62 - Math.cos(a) * r * 0.9 + 0.1]; m.poutre(av, p, 0.075 - i * 0.003, 6); av = p; }
  m.couleur(OR).cylindre(0, 1.02, -d - 0.38, 0.09, 0.09, 0.05, 8).cylindre(0, 1.34, -d - 0.38, 0.11, 0.02, 0.1, 8);
  m.couleur('#ffdf8a').cylindre(0, 1.07, -d - 0.38, 0.07, 0.07, 0.27, 8);
}

/** Batavia : barque de bois sombre, une lanterne jaune à la proue. */
function bateauBatavia(m, liv, { e, att }) {
  const l = e.large / 2; const d = att.longueurTrain / 2 - 0.2;
  const s = [[d, l * 0.84, -0.14, 0.72], [d * 0.5, l, -0.2, 0.58], [0, l, -0.22, 0.56], [-d * 0.6, l * 0.95, -0.2, 0.6], [-d * 0.9, l * 0.64, -0.12, 0.76], [-d - 0.6, l * 0.08, 0.12, 0.96]];
  coque(m, liv, s, { dedans: '#6b4a2c', liston: '#4a2f1a', pont: '#8a6238' });
  banquettes(m, e, e.large * 0.86, 0.5);
  m.couleur('#3a2a1c').poutre([0, 0.9, -d - 0.4], [0, 1.4, -d - 0.5], 0.04, 6).poutre([0, 1.4, -d - 0.5], [0, 1.42, -d - 0.72], 0.03, 5);
  m.couleur('#ffc83a').boule(0, 1.24, -d - 0.72, 0.09, 0.12, 0.09, { seg: 9 });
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

/**
 * Le harnais, articulé au plancher devant le siège. Origine : l'articulation ; angle 0 : verrouillé.
 * Le coussin repose sur les cuisses ; chaque attraction a sa propre barre.
 */
export function modeleHarnais(id) {
  const m = new Modele();
  const { barre, cuivre } = ENGINS[id];
  if (barre === 'guidon') { // Voltron : deux gros tubes de cuivre recourbés
    m.couleur('#17181b').boite(0, 0.37, 0.2, 0.4, 0.13, 0.2).poutre([0, 0, 0], [0, 0.34, 0.18], 0.05, 6);
    for (const s of [-1, 1]) { m.couleur(cuivre).poutre([0.24 * s, 0.1, 0.02], [0.24 * s, 0.5, 0.02], 0.032, 7).poutre([0.24 * s, 0.5, 0.02], [0.17 * s, 0.6, 0.12], 0.032, 7); m.boule(0.17 * s, 0.6, 0.12, 0.034, 0.034, 0.034, { seg: 7 }); m.poutre([0.24 * s, 0.1, 0.02], [0, 0.1, 0.03], 0.026, 6); }
  } else if (barre === 'pince') { // coussin noir enveloppant, poignées grises
    m.couleur('#1b1d20').boite(0, 0.4, 0.17, 0.42, 0.18, 0.22, 0.82, 0.8).poutre([0, 0, 0], [0, 0.36, 0.12], 0.06, 6).boite(0, 0.54, 0.12, 0.3, 0.12, 0.12, 0.8);
    for (const s of [-1, 1]) m.couleur('#b9bfc1').poutre([0.17 * s, 0.4, 0.06], [0.2 * s, 0.6, 0.04], 0.022, 6).poutre([0.2 * s, 0.6, 0.04], [0.12 * s, 0.66, 0.06], 0.022, 6);
  } else {
    const c = { barreVerte: '#4f7a2c', barreRouge: '#b8282c' }[barre] ?? '#1b1d20';
    m.couleur('#8f9698').poutre([-0.2, 0, 0], [-0.2, 0.38, 0.2], 0.024, 6).poutre([0.2, 0, 0], [0.2, 0.38, 0.2], 0.024, 6);
    m.couleur(c).poutre([-0.25, 0.39, 0.21], [0.25, 0.39, 0.21], 0.055, 8);
  }
  return m;
}

/** Vos propres mains sur la barre, en vue subjective. */
export function modeleMains(id) {
  const m = new Modele();
  const { barre, cuivre } = ENGINS[id];
  const teinte = { guidon: cuivre, pince: '#b9bfc1', barreVerte: '#4f7a2c', barreRouge: '#b8282c' }[barre] ?? '#22282b';
  m.couleur(teinte).poutre([-0.27, 0.225, -0.385], [0.27, 0.225, -0.385], barre ? 0.026 : 0.022, 8);
  if (barre) {
    for (const s of [-1, 1]) m.poutre([0.26 * s, 0.225, -0.385], [0.24 * s, 0.02, -0.3], 0.022, 6);
    m.couleur(barre === 'barreVerte' || barre === 'barreRouge' ? teinte : '#1b1d20').boite(0, 0.02, -0.3, 0.5, 0.13, 0.14, 0.9);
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
