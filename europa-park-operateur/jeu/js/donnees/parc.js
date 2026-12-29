// Les quartiers du parc. Les bâtiments, chemins, lacs et arbres sont dans plan-parc.js.

/**
 * « graines » : points réels du quartier, en mètres (x vers l'est, y vers le sud) ; chaque endroit du
 * parc appartient au quartier dont une graine est la plus proche. « nomEn » : où écrire son nom.
 * « toit » et « murs » : couleurs des maisons.
 */
export const QUARTIERS = {
  allemagne: { nom: 'Allemagne', couleur: '#c9a227', toit: '#a5482f', graines: [[200, -335], [120, -330], [70, -350]], nomEn: [205, -345] },
  italie: { nom: 'Italie', couleur: '#c77b3b', toit: '#c96f45', graines: [[125, -245], [85, -280]], nomEn: [150, -240] },
  france: { nom: 'France', couleur: '#3f6fb5', toit: '#56708f', graines: [[25, -195], [62, -165], [-25, -262], [40, -215], [-200, -400], [-400, -430]], nomEn: [70, -190] },
  suisse: { nom: 'Suisse', couleur: '#b8433c', toit: '#7d5a43', graines: [[72, -112]], nomEn: [68, -110] },
  grece: { nom: 'Grèce', couleur: '#2f88b8', toit: '#3f86b0', graines: [[-90, -140], [-58, -92], [-125, -210]], nomEn: [-110, -100] },
  irlande: { nom: 'Irlande', couleur: '#4f9a4a', toit: '#6b5a48', graines: [[198, -92]], nomEn: [200, -95] },
  croatie: { nom: 'Croatie', couleur: '#c2433f', toit: '#c25a3c', graines: [[-55, -25], [-150, 30], [-250, 80]], nomEn: [-175, 105] },
  russie: { nom: 'Russie', couleur: '#5f7fae', toit: '#4d8f7d', graines: [[-45, 70], [-25, 25]], nomEn: [-5, 95] },
  hollande: { nom: 'Hollande', couleur: '#d9772b', toit: '#8f4a34', graines: [[-20, 205], [40, 180]], nomEn: [55, 200] },
  angleterre: { nom: 'Angleterre', couleur: '#8b2f4b', toit: '#6d4b50', graines: [[85, 45], [60, 5]], nomEn: [92, 45] },
  scandinavie: { nom: 'Scandinavie', couleur: '#a33a33', toit: '#9c3d33', graines: [[5, 285], [-35, 300]], nomEn: [-20, 300] },
  autriche: { nom: 'Autriche', couleur: '#6f8f3e', toit: '#8a6844', graines: [[165, 375], [140, 300]], nomEn: [165, 330] },
  espagne: { nom: 'Espagne', couleur: '#d1a02c', toit: '#c9834a', graines: [[95, 460], [140, 520]], nomEn: [105, 505] },
  portugal: { nom: 'Portugal', couleur: '#2f9c84', toit: '#cc7a4a', graines: [[50, 405]], nomEn: [85, 415] },
  islande: { nom: 'Islande', couleur: '#3a7ca5', toit: '#44586a', graines: [[-140, 345], [-120, 460], [-140, 285]], nomEn: [-75, 330] },
  minimoys: { nom: 'Royaume des Minimoys', couleur: '#6f9a34', toit: '#7d9440', graines: [[268, 200]], nomEn: [270, 262] },
  foret: { nom: 'Forêt enchantée', couleur: '#5c7f4c', toit: '#6b5a48', graines: [[190, 165], [195, 240]], nomEn: [205, 160] },
};
