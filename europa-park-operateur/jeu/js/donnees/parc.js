// Plan du parc : quartiers, emplacement des attractions et décor.
// C'est un plan simplifié : les quartiers voisins le sont aussi dans le vrai parc, mais ni les
// distances ni les bâtiments ne sont exacts. Unités : mètres environ, x vers la droite, y vers le bas.

/** Quartiers. « graines » : points autour desquels s'étend le quartier. « toit » : couleur des maisons. */
export const QUARTIERS = {
  allemagne: { nom: 'Allemagne', couleur: '#c9a227', toit: '#a5482f', graines: [[95, 560]], entree: true },
  italie: { nom: 'Italie', couleur: '#c77b3b', toit: '#c96f45', graines: [[230, 470]] },
  france: { nom: 'France', couleur: '#3f6fb5', toit: '#56708f', graines: [[150, 95], [330, 85], [520, 80], [150, 290], [290, 270]] },
  suisse: { nom: 'Suisse', couleur: '#b8433c', toit: '#7d5a43', graines: [[420, 420]] },
  grece: { nom: 'Grèce', couleur: '#2f88b8', toit: '#3f86b0', graines: [[500, 265]] },
  croatie: { nom: 'Croatie', couleur: '#c2433f', toit: '#c25a3c', graines: [[760, 120], [830, 170]] },
  russie: { nom: 'Russie', couleur: '#5f7fae', toit: '#4d8f7d', graines: [[1050, 250]] },
  hollande: { nom: 'Hollande', couleur: '#d9772b', toit: '#8f4a34', graines: [[640, 420]] },
  angleterre: { nom: 'Angleterre', couleur: '#8b2f4b', toit: '#6d4b50', graines: [[480, 590]] },
  scandinavie: { nom: 'Scandinavie', couleur: '#a33a33', toit: '#9c3d33', graines: [[830, 390]] },
  autriche: { nom: 'Autriche', couleur: '#6f8f3e', toit: '#8a6844', graines: [[650, 610]] },
  espagne: { nom: 'Espagne', couleur: '#d1a02c', toit: '#c9834a', graines: [[620, 770]] },
  portugal: { nom: 'Portugal', couleur: '#2f9c84', toit: '#cc7a4a', graines: [[1040, 470]] },
  islande: { nom: 'Islande', couleur: '#3a7ca5', toit: '#44586a', graines: [[900, 610], [1070, 640], [860, 730]] },
  minimoys: { nom: 'Royaume des Minimoys', couleur: '#6f9a34', toit: '#7d9440', graines: [[310, 660]] },
  foret: { nom: 'Forêt enchantée', couleur: '#5c7f4c', toit: '#6b5a48', graines: [[170, 750]], boisee: true },
};

/** Contour du parc. */
export const CONTOUR = [
  [40, 60], [180, 20], [420, 22], [640, 12], [860, 30], [1060, 90], [1170, 210], [1185, 380], [1170, 560], [1140, 720],
  [980, 800], [760, 835], [520, 838], [300, 830], [120, 800], [60, 690], [20, 560], [45, 420], [30, 260],
];

/** Emplacement des circuits : centre, échelle, rotation (radians) ; « cote » impose le côté du quai. */
export const EMPLACEMENTS = {
  'silver-star': { x: 330, y: 100, echelle: 0.78, rotation: 0.02 },
  eurosat: { x: 235, y: 285, echelle: 0.95, rotation: 0.3, dome: true },
  poseidon: { x: 500, y: 268, echelle: 0.85, rotation: 0.1 },
  voltron: { x: 790, y: 150, echelle: 0.86, rotation: 0.05 },
  'euro-mir': { x: 1040, y: 255, echelle: 0.95, rotation: -0.15, tour: true },
  batavia: { x: 640, y: 420, echelle: 0.95, rotation: 0.1, halle: true, cote: -1 },
  arthur: { x: 325, y: 660, echelle: 1, rotation: -0.1 },
  atlantica: { x: 1040, y: 460, echelle: 1.1, rotation: 0.2 },
  wodan: { x: 1000, y: 615, echelle: 0.85, rotation: 0.25 },
  'blue-fire': { x: 880, y: 715, echelle: 0.85, rotation: -0.12 },
};

/** Lacs : [x, y, rayon horizontal, rayon vertical]. */
export const LACS = [[500, 330, 70, 26], [740, 505, 80, 34], [660, 520, 46, 20], [1060, 520, 75, 26], [330, 560, 50, 20], [420, 740, 60, 24]];
