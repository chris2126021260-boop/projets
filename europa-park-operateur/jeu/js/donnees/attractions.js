// ================================================================================================
//  LES ATTRACTIONS — le seul fichier à modifier pour régler un parcours
// ================================================================================================
//
//  Changer le nombre de trains : champ « trains ». Il faut toujours au moins un bloc de plus que de
//  trains, sinon rien ne peut avancer ; le jeu refuse de démarrer et le dit.
//
//  Changer les blocs : dans « zones », chaque tronçon qui porte « bloc: 'Nom' » ouvre un nouveau
//  bloc. « decoupe: 3 » coupe ce tronçon en trois blocs de même longueur. Un bloc doit se terminer
//  sur un tronçon capable d'arrêter un train (tout sauf 'libre' et 'lsm').
//
//  Types de tronçon (t) :
//    gare          quai d'embarquement ; tapis: 0.3 → le train avance au pas pendant l'embarquement
//    debarquement  quai de descente, géré par l'équipe ; pause: durée d'arrêt en secondes
//    transport     roues de friction, vitesse v
//    lift          montée à chaîne ou à tambour, vitesse v
//    frein         frein de bloc ; v : vitesse à laquelle il laisse passer un train si la voie est libre
//    lsm           lancement magnétique ; vFin : vitesse atteinte ; recharge : secondes entre deux tirs
//    libre         roue libre, seule la gravité agit
//    motorise      train motorisé, vitesse v (multipliée par la consigne de l'opérateur)
//    plateau       plateau tournant ; duree : temps de rotation
//    eau           canal, vitesse v du courant
//
//  Points (pts) : [x, y, altitude] en mètres. L'échelle horizontale est recalculée pour que la
//  longueur totale soit exactement « longueur ». 'X' en 4e position : demi-tour ou plateau.
//
//  Pour la vue 3D : « suivi: true » dans une boucle (le train garde la tête vers le centre), et
//  « vrille: [[début, fin, degrés], …] » pour les tonneaux, début et fin entre 0 et 1 dans le
//  tronçon. « faceApres » donne le sens du train après chaque 'X' ; « devers », l'inclinaison
//  maximale en virage ; « bassin », la demi-largeur d'un bassin d'amerrissage.
//
//  « gabarit » : la place que prend un train autour de la voie, en mètres (l : demi-largeur ; bas et
//  haut : par rapport aux rails). Rien d'autre ne doit y entrer : ni poteau, ni mur, ni autre rail.
//
//  « coteQuai » : côté où l'on embarque, 1 à droite du train et -1 à gauche.
//
//  Vérifier après une modification : « npm test » (collisions, blocages, vitesses, débit, gabarit).
//
//  D'où viennent les données :
//    - les chiffres (trains, longueurs, hauteurs, vitesses) : Europa-Park, Wikipédia, RCDB, coaster.cloud ;
//    - le tracé au sol : plans d'OpenStreetMap via Overture Maps, © les contributeurs d'OpenStreetMap,
//      licence ODbL. x vers l'est et y vers le sud, en mètres, avec la même origine pour tout le parc ;
//    - l'ordre des figures et les hauteurs : reconstitués d'après des descriptions publiques et les
//      images de vidéos filmées à bord. Aucun plan d'usine n'est public ;
//    - Eurosat et Pirates en Batavia sont en intérieur : seul le bâtiment est réel, le parcours est
//      reconstitué. Voltron, trop récent, n'est cartographié que de façon approximative.
// ================================================================================================

export const ATTRACTIONS = [
  // ---------------------------------------------------------------------------------- CROATIE ----
  {
    id: 'voltron',
    nom: 'Voltron Nevera',
    quartier: 'croatie',
    annee: 2024,
    type: 'Multi-launch Stryker Coaster',
    constructeur: 'Mack Rides',
    propulsion: 'Quatre lancements LSM, dont un en marche arrière',
    trains: 7,
    vehicule: 'train',
    placesParTrain: 16,
    capaciteHeure: 1600,
    hauteur: 32.5,
    vitesse: 100,
    longueur: 1385,
    duree: '3 min',
    inversions: 7,
    faceApres: [-1, 1], // après le plateau : marche arrière ; après la rampe : marche avant
    harnais: true,
    demande: 1650, // visiteurs par heure qui viennent faire la queue
    longueurTrain: 10,
    voitures: 4,
    couleur: '#20222a',
    rail: '#4a423d',
    coteQuai: 1,
    gabarit: { l: 1.55, bas: -0.9, haut: 2.2 },
    frottement: 0.012,
    air: 0.0001,
    temps: { montee: 11, descente: 6 },
    resume: 'Montée lancée à 105°, au-delà de la verticale, puis le long parcours vers le hall du plateau. Là, la voie tourne d’un '
      + 'demi-tour avec le train, qui part en marche arrière dans une rampe verticale et revient à fond vers l’avant.',
    securite: [
      'Le quai est un tapis : le train avance au pas pendant l’embarquement et s’arrête tout seul au bout.',
      'Chaque lancement attend que ses condensateurs soient rechargés et que tout le bloc devant soit libre.',
      'Le train repasse sur le plateau en revenant de la rampe. Le suivant n’est donc admis qu’une fois le plateau dégagé, puis revenu face à la voie d’arrivée.',
    ],
    depart: [-17.5, -13, 3],
    zones: [
      { t: 'debarquement', nom: 'Quai de descente', bloc: 'Descente', pause: 10, v: 3, pts: [[-18.2, -14.5, 3], [-22.5, -24.1, 3], [-23.2, -25.6, 3]] },
      { t: 'gare', nom: 'Quai d’embarquement', bloc: 'Embarquement', tapis: 0.3, v: 3, acc: 1.3, pts: [[-23.9, -27.1, 3], [-28.3, -36.7, 3], [-29, -38.2, 3]] },
      { t: 'transport', nom: 'Laboratoire de Tesla', bloc: 'Laboratoire', v: 3.2, pts: [[-31, -42.3, 3], [-34.5, -44.8, 3], [-38.6, -43.8, 3], [-41.5, -40.6, 3]] },
      { t: 'lsm', nom: 'Lancement 1', bloc: 'Lancement 1', vFin: 27.5, recharge: 33, pts: [[-58.8, -21.2, 3]] },
      { t: 'libre', nom: 'Montée à 105° et plongée', suivi: true, pts: [
        [-63.5, -16, 4], [-67.5, -11.5, 9], [-68.5, -10.4, 16], [-67.4, -12.1, 24], [-65.7, -15.3, 30.5], [-63.1, -21, 32.5], [-60.4, -26.6, 30],
        [-59.6, -29.3, 23], [-60.9, -29.1, 13.5], [-64.7, -25.1, 6.5], [-70.7, -18.4, 3.5],
      ] },
      { t: 'libre', nom: 'Bosse sous la tour', pts: [[-77, -13, 4], [-81, -2, 7.5], [-82.5, 8, 12], [-83, 17, 13], [-84.5, 26, 9], [-90, 34, 4], [-99, 40.5, 3.5]] },
      { t: 'libre', nom: 'Immelmann', suivi: true, pts: [[-111, 48, 4.5], [-121.5, 54, 9.5], [-123.5, 54.5, 16], [-118, 51, 22], [-108, 45, 22.5]] },
      { t: 'libre', nom: 'Demi-tour plongeant', suivi: true, vrille: [[0.03, 0.27, 180], [0.27, 0.52, 180]], pts: [
        [-97, 36.5, 20], [-86, 28, 21], [-76, 21, 22.5], [-67, 15, 20], [-63.5, 12.5, 14.5], [-66, 14, 9.8], [-74, 18.5, 6.4], [-85, 24, 5.4],
      ] },
      { t: 'frein', nom: 'Frein de bloc 1', v: 14, pts: [[-101, 32, 5.4], [-118, 40.6, 5.4]] },
      { t: 'lsm', nom: 'Lancement 2', bloc: 'Lancement 2', vFin: 21, recharge: 8, pts: [[-147, 55.1, 5.4]] },
      { t: 'libre', nom: 'Bosses du sud', pts: [
        [-158, 60.4, 6.5], [-171, 66, 11], [-187, 72, 16], [-201, 77, 14], [-215, 79, 7], [-229, 75.5, 4], [-240, 69.5, 6.5], [-251, 67.5, 10], [-260, 72.5, 9],
        [-263.5, 83, 6], [-265, 94, 4], [-270, 102, 3.5], [-280, 105, 3.5],
      ] },
      { t: 'libre', nom: 'Immelmann du plateau', suivi: true, pts: [[-290, 106, 5], [-296, 106.3, 10], [-294.5, 106, 16], [-289, 105.5, 18.5]] },
      { t: 'libre', nom: 'Sortie d’Immelmann', suivi: true, vrille: [[0, 0.95, 180]], pts: [[-281, 104.2, 16.5], [-273, 102.8, 13.5]] },
      { t: 'frein', nom: 'Frein du plateau', v: 3, pts: [[-250.4, 98.8, 12]] },
      { t: 'plateau', nom: 'Plateau tournant', bloc: 'Plateau', duree: 5, v: 2.6, rayon: 5.9, pts: [[-243, 97.5, 12, 'X'], [-237.5, 98.9, 12]] },
      { t: 'lsm', nom: 'Lancement 3, marche arrière', bloc: 'Rampe', vFin: 15.6, recharge: 8, pts: [[-225.6, 102.1, 12]] },
      { t: 'libre', nom: 'Rampe verticale', pts: [
        [-221.7, 103.1, 12.4], [-217.9, 104.1, 15], [-215.7, 104.7, 19], [-215.2, 104.8, 23], [-215, 104.9, 26.5, 'X'], [-215.2, 104.8, 23],
        [-215.7, 104.7, 19], [-217.9, 104.1, 15], [-221.7, 103.1, 12.4], [-225.6, 102.1, 12],
      ] },
      { t: 'lsm', nom: 'Lancement 4, marche avant', vFin: 22.5, recharge: 8, pts: [[-243, 97.5, 12], [-283.6, 86.8, 12]] },
      { t: 'libre', nom: 'Virage au-dessus du plateau', pts: [
        [-294, 84.5, 13.5], [-303, 87.5, 18], [-308.5, 96, 22], [-306, 107, 24.5], [-296, 114, 24.5], [-282, 115.5, 22.5], [-269, 111, 21], [-259, 103, 22],
      ] },
      { t: 'libre', nom: 'Apesanteur tête en bas', vrille: [[0.08, 0.36, 180], [0.55, 0.85, 180]], pts: [
        [-251, 95, 23], [-243, 86.5, 24], [-235, 79, 21.5], [-226, 72.5, 15.5], [-216, 68, 9], [-204, 65, 7],
      ] },
      { t: 'libre', nom: 'Double montée', pts: [[-193, 63.5, 10], [-183, 63, 15.5], [-175, 63, 18.5]] },
      { t: 'frein', nom: 'Frein de bloc 2', v: 8, pts: [[-157, 63.5, 19]] },
      { t: 'libre', nom: 'Tonneau plongeant', bloc: 'Final', vrille: [[0.12, 0.72, 360]], pts: [[-149, 58.5, 17.5], [-142, 48.5, 13], [-135, 38, 7.5], [-126, 29, 5]] },
      { t: 'libre', nom: 'Virages des étangs', pts: [
        [-117, 20, 8], [-112, 9, 12.5], [-111, -3, 11], [-111, -15, 6], [-104, -24.5, 4.5], [-93, -27, 6], [-84.5, -20, 8.5], [-85.5, -8.5, 7.5],
        [-95, -1.5, 4], [-108, -2.5, 4], [-120, -7.5, 7.5], [-131, -4, 9], [-134.5, 7, 6.5], [-127.5, 17, 4], [-115, 20, 4],
      ] },
      { t: 'libre', nom: 'Tire-bouchon final', vrille: [[0.1, 0.9, 360]], pts: [[-103, 17, 5.5], [-92, 10.5, 5], [-81, 5, 4]] },
      { t: 'frein', nom: 'Frein final 1', v: 5, pts: [[-53, 3.5, 4]] },
      { t: 'frein', nom: 'Frein final 2', bloc: 'Frein final', v: 4, pts: [[-37, 3.5, 3.5]] },
      { t: 'transport', nom: 'Retour au quai', bloc: 'Retour', decoupe: 2, v: 3, pts: [[-22, 3.5, 3], [-15, 1.5, 3], [-13, -4, 3], [-17.5, -13, 3]] },
    ],
  },

  // ----------------------------------------------------------------------------------- FRANCE ----
  {
    id: 'silver-star',
    nom: 'Silver Star',
    quartier: 'france',
    annee: 2002,
    type: 'Hypercoaster',
    constructeur: 'Bolliger & Mabillard (B&M)',
    propulsion: 'Lift à chaîne',
    trains: 3,
    vehicule: 'train',
    placesParTrain: 36,
    capaciteHeure: 1750,
    hauteur: 73,
    vitesse: 127,
    longueur: 1620,
    duree: null,
    inversions: 0,
    harnais: true,
    demande: 1800,
    longueurTrain: 17,
    voitures: 9,
    couleur: '#d9dee2',
    rail: '#98a1a7',
    coteQuai: -1,
    gabarit: { l: 1.6, bas: -1.1, haut: 2.3 },
    frottement: 0.0145,
    air: 0.00007,
    temps: { montee: 18, descente: 10 },
    resume: 'Le plus haut du parc : 73 mètres de lift, 67 mètres de descente, puis une série de bosses au-dessus du parking. '
      + 'Trois trains de 36 places, à quatre de front.',
    securite: [
      'Le lift ne démarre un train que si toute la première moitié du parcours est libre.',
      'Le frein de mi-parcours peut immobiliser un train ; s’il est libre, il ne fait que ralentir le passage.',
      'Deux freins de bloc se suivent avant la gare : un train peut attendre pendant que le quai se vide.',
    ],
    depart: [-24.3, -257, 5.5],
    zones: [
      { t: 'gare', nom: 'Gare', bloc: 'Gare', v: 2.2, pts: [[-25.9, -257.3, 5.5], [-43.3, -260.8, 5.5], [-44.8, -261.1, 5.5]] },
      { t: 'transport', nom: 'Virage du lift', bloc: 'Lift', v: 4, pts: [[-48.1, -262.8, 5.5], [-50.1, -266.9, 5.5], [-50.9, -269.5, 5.5], [-51.6, -271.4, 5.6]] },
      { t: 'lift', nom: 'Lift à chaîne', v: 2.3, pts: [
        [-52.7, -275, 6.5], [-54.6, -281, 9], [-57.9, -291.4, 15.2], [-61.2, -301.9, 23.9], [-64.1, -311.4, 33.1], [-67.1, -320.9, 42.7], [-70.1, -330.6, 52.3],
        [-73.2, -340.3, 60.9], [-76.7, -351.6, 68.5], [-79.3, -359.8, 72.5], [-80.6, -364, 73],
      ] },
      { t: 'libre', nom: 'Grande descente', bloc: 'Première moitié', pts: [
        [-83, -371.6, 71.5], [-85.8, -380.6, 66.4], [-88.7, -389.6, 57.6], [-91.5, -398.6, 46.5], [-94.3, -407.6, 34.6], [-97.2, -416.6, 23.4],
        [-100, -425.6, 14.3], [-102.8, -434.6, 9], [-105.3, -442.5, 6.7], [-107.8, -450.4, 5.2], [-110.8, -453.6, 5], [-113.3, -456.2, 5.1],
        [-120.8, -460, 5.9],
      ] },
      { t: 'libre', nom: 'Bosses de l’aller', pts: [
        [-132.7, -461.2, 8], [-134.9, -461.4, 8.5], [-143.1, -461.2, 10.8], [-150.6, -460.3, 13.6], [-158.2, -459.4, 17.1], [-165.9, -458.5, 21],
        [-173.7, -457.6, 25.1], [-183.2, -456.5, 30.2], [-192.8, -455.4, 35], [-202.4, -454.3, 39.3], [-210.3, -453.4, 42.1], [-218.2, -452.5, 44],
        [-228.4, -451.3, 45], [-239.8, -450, 43.6], [-251.3, -448.7, 40], [-260.2, -447.6, 35.9], [-269.1, -446.6, 31.3], [-281.4, -445.2, 24.4],
        [-293.6, -443.8, 17.6], [-304, -442.6, 12.6], [-314.4, -441.4, 8.8], [-322, -440.5, 7.1], [-329.6, -439.6, 6.5], [-337.9, -438.7, 7.3],
        [-346.2, -437.7, 9.6], [-356.5, -436.5, 13.9], [-366.9, -435.3, 19.1], [-381.3, -433.7, 26.5], [-392, -432.4, 30.9], [-404.1, -431.1, 33.8],
        [-408.5, -430.6, 34], [-412.3, -430.1, 33.8], [-421.2, -429, 31.7], [-430.2, -428, 28.1], [-438.5, -427.5, 23.8], [-446.8, -427, 19.3],
        [-453.9, -427.7, 15.7], [-461.5, -429.2, 12.3], [-468.6, -432.6, 9.9], [-475.7, -436, 9],
      ] },
      { t: 'libre', nom: 'Fer à cheval et retour', pts: [
        [-478.2, -437.2, 9.1], [-488.3, -443.1, 11.8], [-498.8, -448.2, 16.9], [-507.9, -449.3, 21.5], [-517.1, -448.1, 25.9], [-525, -444.1, 29.2],
        [-528.6, -440.1, 30.5], [-530.4, -434.9, 31], [-530.4, -432, 30.9], [-528.8, -425.9, 30.4], [-523.3, -422.1, 29.2], [-517.9, -419.4, 27.6],
        [-509.7, -416.7, 24.9], [-495.6, -415, 19.5], [-488.1, -415.9, 16.5], [-480.6, -416.8, 13.7], [-470.1, -418, 10.3], [-459.6, -419.3, 7.9],
        [-449.1, -420.5, 7], [-438.7, -421.7, 8], [-428.3, -423, 10.6], [-417.8, -424.2, 14.3], [-408.4, -425.3, 18], [-399, -426.4, 21.7],
        [-389.6, -427.6, 24.8], [-380.2, -428.7, 27.1], [-370.3, -429.8, 28], [-360.8, -430.8, 27.4], [-351.3, -431.8, 25.7], [-341.8, -432.8, 23.3],
        [-332.2, -433.8, 20.5], [-322.7, -434.8, 17.5], [-313.2, -435.8, 14.7], [-303.7, -436.8, 12.3], [-294.2, -437.8, 10.6], [-284.7, -438.9, 10],
        [-275.5, -439.8, 10.6], [-266.3, -440.8, 12.1], [-257.2, -441.8, 14.2], [-248, -442.8, 16.4], [-238.8, -443.7, 18.6], [-229.6, -444.7, 20.2],
        [-218.8, -445.8, 21],
      ] },
      { t: 'frein', nom: 'Frein de mi-parcours', v: 14, pts: [
        [-208.1, -446.9, 21], [-197.4, -448.1, 21], [-186.7, -449.2, 21], [-176, -450.4, 21], [-164.8, -451.3, 21], [-153.6, -452.1, 21], [-142.4, -453, 21],
      ] },
      { t: 'libre', nom: 'Hélice', bloc: 'Seconde moitié', pts: [
        [-131, -454.7, 20.5], [-119.6, -456.4, 19.1], [-110.1, -459.3, 17.6], [-104.4, -463.5, 16.5], [-99.5, -469, 15.5], [-98.6, -473.6, 15],
        [-98, -476.4, 14.7], [-98.3, -484.7, 13.8], [-100.5, -489, 13.2], [-105.7, -493.3, 12.4], [-111.3, -494.9, 11.7], [-117.3, -494.1, 11.2],
        [-121.8, -491.6, 10.8], [-125.4, -487.4, 10.6], [-126.9, -482.9, 10.5], [-126, -474, 10.6], [-123, -469.5, 10.7], [-117.3, -464.3, 10.8],
        [-111.3, -460.3, 11], [-107.6, -456, 11],
      ] },
      { t: 'libre', nom: 'Bosses du retour', pts: [
        [-104.7, -452.8, 10.6], [-99.1, -439.1, 6.7], [-97.4, -433.5, 6], [-94.4, -423.4, 7.5], [-91.5, -413.8, 10.7], [-88.6, -404.1, 14],
        [-85.7, -394.5, 15.9], [-85, -392.3, 16], [-82.1, -382.5, 14.3], [-79.1, -372.7, 10.5], [-76.2, -362.9, 6.6], [-72.9, -352.1, 4.5],
        [-70.3, -343.4, 5.7], [-70.9, -337.2, 7.4], [-73.3, -330.8, 9.5], [-75.5, -326, 10.9], [-77, -319.9, 11.9], [-76.7, -317.6, 12], [-76.2, -314.1, 11.9],
        [-73.8, -309.6, 11.2], [-70.1, -304.5, 10.1], [-63.6, -297.8, 8.4], [-58.7, -294.9, 8],
      ] },
      { t: 'frein', nom: 'Frein final 1', v: 3.4, pts: [
        [-55.2, -292.9, 7.9], [-47.5, -289.8, 7.9], [-39.9, -286.8, 7.8], [-29.2, -282.7, 7.7], [-18.6, -278.6, 7.7], [-11.3, -275.8, 7.6], [-4, -273, 7.5],
      ] },
      { t: 'frein', nom: 'Frein final 2', bloc: 'Avant-gare', v: 2.2, pts: [
        [4.5, -269.7, 7.2], [13.4, -266, 6.7], [15.3, -263.1, 6.4], [15.8, -258.8, 6.2], [14.8, -255.2, 6], [13, -253.2, 5.8], [8.5, -252.3, 5.6],
        [1.1, -253.4, 5.5], [-7.2, -254.6, 5.5], [-15.4, -255.7, 5.5], [-24.3, -257, 5.5],
      ] },
    ],
  },

  {
    id: 'eurosat',
    interieur: true,
    nom: 'Eurosat – CanCan Coaster',
    nomCourt: 'Eurosat',
    quartier: 'france',
    annee: 2018,
    type: 'Montagnes russes en intérieur, dans la sphère',
    constructeur: 'Mack Rides',
    propulsion: 'Lift en spirale',
    trains: 7,
    vehicule: 'train',
    placesParTrain: 14,
    capaciteHeure: 1280,
    hauteur: 25.5,
    vitesse: 60,
    longueur: 922,
    duree: '3 min 20',
    inversions: 0,
    harnais: true,
    demande: 1300,
    longueurTrain: 11,
    voitures: 7,
    couleur: '#b3202c',
    rail: '#c22b35',
    coteQuai: 1,
    gabarit: { l: 1.25, bas: -0.8, haut: 2.1 },
    frottement: 0.02,
    air: 0.0002,
    sphere: { x: 24.4, y: -213.3, z: 15, r: 24.2 },
    temps: { montee: 9, descente: 6 },
    resume: 'Tout se passe dans le noir, au Moulin Rouge. Le train grimpe en spirale au centre de la sphère, puis redescend autour. '
      + 'Sept trains tournent dans un volume minuscule : c’est l’attraction où les blocs sont les plus serrés.',
    securite: [
      'Le lift en spirale contient trois blocs à lui seul : les trains y montent l’un derrière l’autre.',
      'Dans la descente, un frein de bloc tous les cent mètres environ. Un retard au quai remonte donc très vite jusqu’au lift.',
      'La sphère d’origine date de 1989 ; le parcours a été entièrement refait en 2018.',
    ],
    depart: [4.5, -195.5, 2.4],
    zones: [
      { t: 'gare', nom: 'Gare', bloc: 'Gare', v: 2.2, pts: [[5.9, -194.8, 2.4], [19.1, -187.9, 2.4], [20.5, -187.2, 2.4]] },
      { t: 'transport', nom: 'Entrée du tambour', bloc: 'Lift 1', v: 3, pts: [
        [28, -184, 2.4], [34, -185, 2.4], [35.8, -191, 2.3], [32.8, -198.5, 2.1], [30.4, -207, 2.1],
      ] },
      { t: 'lift', nom: 'Lift en spirale, bas', bloc: 'Lift 2', v: 2.8, pts: [
        [28.7, -217, 2.9], [26.1, -218.8, 3.3], [22.9, -219.1, 3.6], [20, -217.7, 4], [18.2, -215.1, 4.3], [17.9, -211.9, 4.7], [19.3, -209, 5],
        [21.9, -207.2, 5.4], [25.1, -206.9, 5.7], [28, -208.3, 6.1], [29.8, -210.9, 6.4], [30.1, -214.1, 6.7], [28.7, -217, 7.1], [26.1, -218.8, 7.4],
        [22.9, -219.1, 7.8], [20, -217.7, 8.1], [18.2, -215.1, 8.5], [17.9, -211.9, 8.8], [19.3, -209, 9.2], [21.9, -207.2, 9.5], [25.1, -206.9, 9.9],
        [28, -208.3, 10.2],
      ] },
      { t: 'lift', nom: 'Lift en spirale, milieu', bloc: 'Lift 3', v: 2.8, pts: [
        [29.8, -210.9, 10.5], [30.1, -214.1, 10.9], [28.7, -217, 11.2], [26.1, -218.8, 11.6], [22.9, -219.1, 11.9], [20, -217.7, 12.3], [18.2, -215.1, 12.6],
        [17.9, -211.9, 13], [19.3, -209, 13.3], [21.9, -207.2, 13.7], [25.1, -206.9, 14], [28, -208.3, 14.4], [29.8, -210.9, 14.7], [30.1, -214.1, 15],
        [28.7, -217, 15.4], [26.1, -218.8, 15.7], [22.9, -219.1, 16.1], [20, -217.7, 16.4], [18.2, -215.1, 16.8], [17.9, -211.9, 17.1], [19.3, -209, 17.5],
        [21.9, -207.2, 17.8], [25.1, -206.9, 18.2], [28, -208.3, 18.5],
      ] },
      { t: 'lift', nom: 'Lift en spirale, haut', bloc: 'Lift 4', v: 2.8, pts: [
        [29.8, -210.9, 18.9], [30.1, -214.2, 19.2], [28.6, -217.1, 19.6], [25.9, -218.9, 19.9], [22.7, -219.1, 20.3], [19.8, -217.5, 20.6], [18.1, -214.8, 21],
        [18, -211.5, 21.3], [19.6, -208.7, 21.7], [22.4, -207, 22], [25.7, -207, 22.4], [28.5, -208.7, 22.7], [30, -211.6, 23.1], [29.9, -214.8, 23.4],
        [28.2, -217.6, 23.8], [25.3, -219.1, 24.1], [22, -218.9, 24.5], [19.3, -217.1, 24.8], [17.9, -214.1, 25.2], [18.2, -210.9, 25.5],
      ] },
      { t: 'libre', nom: 'Plongée vers la ville lumière', bloc: 'Descente 1', pts: [
        [17.4, -208.4, 25.2], [17.1, -202, 25], [20.9, -195.3, 24.4], [28, -194, 23], [35.1, -197.1, 18.5], [40.5, -202.7, 12.9], [43.1, -209.6, 10.6],
        [43, -217, 10.8], [39.9, -224.1, 14.5], [34.3, -229.5, 17.3], [27.4, -232.1, 18.6],
      ] },
      { t: 'frein', nom: 'Frein de bloc 1', v: 5, pts: [[19, -231.7, 19], [11.5, -227.9, 18.9], [6, -220.3, 18.7]] },
      { t: 'libre', nom: 'Danseuses du cancan', bloc: 'Descente 2', pts: [
        [4.9, -209.6, 18.2], [6.7, -206.8, 17.8], [9.9, -206.1, 17.3], [12.7, -207.9, 16.8], [13.5, -211.1, 16.4], [14.3, -217.5, 14.8], [19.5, -222.7, 12.8],
        [26.8, -223.3, 13.4], [32.8, -219.1, 15.2], [34.7, -212.1, 15.7], [31.6, -205.4, 15.4], [24.4, -202.3, 15.1], [17.4, -204.6, 14.6],
        [14.2, -205.5, 14.4], [11.3, -203.8, 14.3], [10.4, -200.6, 14.1], [12.1, -197.7, 13.9], [20, -194, 13.1], [28, -194, 11.6], [35.1, -197.1, 9.8],
        [40.5, -202.7, 8.2], [43.1, -209.6, 7.2], [43, -217, 7.4], [39.9, -224.1, 9.6], [34.3, -229.5, 11.4], [27.4, -232.1, 12.6],
      ] },
      { t: 'frein', nom: 'Frein de bloc 2', v: 5, pts: [[19, -231.7, 13], [11.5, -227.9, 12.9], [6, -220.3, 12.7]] },
      { t: 'libre', nom: 'Lune, étoiles et moulin', bloc: 'Descente 3', pts: [
        [4.9, -209.6, 12.3], [6.7, -206.8, 12], [9.9, -206.1, 11.7], [12.7, -207.9, 11.3], [13.5, -211.1, 11], [14.3, -217.5, 9.8], [19.5, -222.7, 8.4],
        [26.8, -223.3, 8.7], [32.8, -219.1, 9.7], [34.7, -212.1, 9.9], [31.6, -205.4, 9.6], [24.4, -202.3, 9.2], [17.4, -204.6, 8.8], [14.2, -205.5, 8.7],
        [11.3, -203.8, 8.5], [10.4, -200.6, 8.4], [12.1, -197.7, 8.2], [20, -194, 7.4], [28, -194, 6.4], [35.1, -197.1, 5.4], [40.5, -202.7, 4.5],
        [43.1, -209.6, 3.9], [43, -217, 4.1], [39.9, -224.1, 5.8], [34.3, -229.5, 7.2], [27.4, -232.1, 8.2],
      ] },
      { t: 'frein', nom: 'Frein de bloc 3', v: 5, pts: [[19, -231.7, 8.4], [11.5, -227.9, 8.3], [6, -220.3, 8.1]] },
      { t: 'libre', nom: 'Tunnel enchanté', bloc: 'Descente 4', pts: [
        [4.9, -209.6, 7.8], [6.7, -206.8, 7.6], [9.9, -206.1, 7.5], [12.7, -207.9, 7.3], [13.5, -211.1, 7.1], [14.3, -217.5, 6.4], [19.5, -222.7, 5.4],
        [26.8, -223.3, 4.7], [32.8, -219.1, 4.9], [34.7, -212.1, 5.3],
      ] },
      { t: 'frein', nom: 'Frein final', v: 4, pts: [[31.6, -205.4, 5.6], [24.4, -202.3, 5.4], [18.7, -203.7, 4.8], [14.8, -204.4, 4.3], [9.9, -203.5, 3.7]] },
      { t: 'transport', nom: 'Sortie du dôme', bloc: 'Avant-gare', decoupe: 2, v: 3.2, pts: [
        [5.1, -201.7, 3.1], [-1.5, -202.5, 2.8], [-6.5, -203, 2.6], [-8.5, -199.5, 2.5], [-4, -198.2, 2.4], [4.5, -195.5, 2.4],
      ] },
    ],
  },

  // ---------------------------------------------------------------------------------- ISLANDE ----
  {
    id: 'blue-fire',
    nom: 'Blue Fire Megacoaster',
    nomCourt: 'Blue Fire',
    quartier: 'islande',
    annee: 2009,
    type: 'Launch coaster',
    constructeur: 'Mack Rides',
    propulsion: 'Lancement LSM, de 0 à 100 km/h en 2,5 s',
    trains: 5,
    vehicule: 'train',
    placesParTrain: 20,
    capaciteHeure: 1450,
    hauteur: 38,
    vitesse: 100,
    longueur: 1056,
    duree: '2 min 20',
    inversions: 4,
    harnais: true,
    demande: 1500,
    longueurTrain: 13,
    voitures: 5,
    couleur: '#1f6fc4',
    rail: '#1c74c9',
    coteQuai: 1,
    gabarit: { l: 1.35, bas: -0.9, haut: 2.2 },
    frottement: 0.0105,
    air: 0.00006,
    temps: { montee: 23, descente: 7 },
    resume: 'Une scène en intérieur, une porte qui s’ouvre, puis 100 km/h en deux secondes et demie. '
      + 'La boucle verticale de 32 mètres est suivie de deux vrilles en fer à cheval et d’un tonneau.',
    securite: [
      'Le train attend dans un sas devant la piste de lancement : c’est ce bloc qui absorbe les écarts entre trains.',
      'Le lancement n’est autorisé que si le frein de mi-parcours est libre et les condensateurs chargés.',
      'Dans le vrai parc, quatre trains roulent en même temps et le cinquième sert de réserve, selon Wikipédia. Ici, les cinq tournent.',
    ],
    depart: [-122.5, 361.8, 7],
    zones: [
      { t: 'debarquement', nom: 'Quai de descente', bloc: 'Descente', pause: 9, v: 2, pts: [[-121.8, 363.2, 7], [-116.6, 373.8, 7], [-115.9, 375.3, 7]] },
      { t: 'gare', nom: 'Quai d’embarquement', bloc: 'Embarquement', v: 2, pts: [[-115.2, 376.7, 7], [-110, 387.3, 7], [-109.3, 388.7, 7]] },
      { t: 'transport', nom: 'Chaufferie de l’Artemis', bloc: 'Chaufferie', v: 2.8, pts: [
        [-107.3, 392.2, 7], [-104.4, 397.2, 5.9], [-102.5, 398.3, 5.5], [-100, 398.9, 5.3], [-97.6, 397.7, 5.1], [-95.6, 395.7, 4.9], [-90.9, 388.4, 4.4],
        [-90.3, 385.5, 4.2], [-91.5, 382.6, 4], [-97.2, 374.9, 3.5], [-102.9, 367.2, 3.2],
      ] },
      { t: 'transport', nom: 'Sas de lancement', bloc: 'Sas', pause: 2, v: 2.8, pts: [[-107, 361.5, 3.1], [-111.2, 355.9, 3], [-115.4, 350.2, 3], [-117.1, 347.9, 3]] },
      { t: 'lsm', nom: 'Piste de lancement', bloc: 'Lancement', vFin: 27.8, recharge: 12, pts: [
        [-122.4, 340.8, 3], [-127.7, 333.7, 3], [-133, 326.6, 3], [-138.3, 319.5, 3], [-143.6, 312.5, 3], [-148.9, 305.4, 3], [-154.2, 298.3, 3],
        [-162, 289, 3],
      ] },
      { t: 'libre', nom: 'Grand virage relevé', pts: [
        [-167.4, 282.9, 5.6], [-170.6, 279.9, 8.4], [-175, 276.8, 12], [-182.3, 273.6, 19], [-185.2, 272.9, 22.2], [-189.6, 272.6, 27.1], [-194.7, 273.6, 32.3],
        [-200.5, 276.1, 36.6], [-203.1, 277.9, 37.5], [-204.9, 279.1, 37.7], [-208.9, 283.2, 38], [-211.7, 288.3, 37.1], [-212.7, 290.3, 36.5],
        [-214, 294.6, 34], [-214, 298.7, 30.2], [-213.2, 302.9, 25.4], [-211.4, 307.5, 19.2], [-208.4, 311.8, 13.1], [-204.1, 316.3, 7.9], [-202.8, 317.4, 7],
      ] },
      { t: 'libre', nom: 'Tunnel dans les rochers', pts: [[-200.1, 319.6, 5.6], [-191.1, 326.8, 3], [-189.2, 328.4, 3], [-182.8, 333.1, 3], [-176.5, 337.8, 3]] },
      { t: 'libre', nom: 'Looping', suivi: true, pts: [
        [-171, 341.8, 3], [-164, 346.7, 6.5], [-159.7, 349.3, 15], [-161.4, 347.3, 25], [-166.7, 342.7, 31.5], [-170.5, 339.4, 32.5], [-174.3, 336.2, 31],
        [-178.7, 332.1, 24], [-179.6, 330.7, 15], [-174.8, 333.6, 6.5], [-163, 341.5, 3.2],
      ] },
      { t: 'libre', nom: 'Virage après le looping', pts: [
        [-156.2, 349.3, 3.3], [-151.1, 354.9, 3.4], [-147.9, 358.6, 3.5], [-144.6, 364, 4.7], [-142.8, 369.7, 7], [-140.8, 377.1, 10], [-139.8, 386.7, 13.5],
        [-140.7, 392.3, 15.5], [-142.9, 397.2, 17.1], [-148.3, 402.1, 18],
      ] },
      { t: 'frein', nom: 'Frein de mi-parcours', v: 14, pts: [
        [-154.1, 405.2, 18], [-159.6, 406.7, 17.9], [-164.6, 406.8, 17.9], [-170.5, 405.3, 17.8], [-176.4, 401, 17.6], [-180.5, 395, 17.5],
        [-182.9, 391.8, 17.2],
      ] },
      { t: 'libre', nom: 'Bosse et tunnel', bloc: 'Seconde moitié', pts: [
        [-189, 383.8, 13.8], [-193.6, 377, 9.6], [-196.2, 371.5, 6.6], [-197.4, 365.6, 4.8], [-197.7, 363, 4.5], [-197.9, 360.7, 4.4], [-197.6, 356, 4.2],
        [-196.7, 347.2, 3.9], [-196.3, 341.7, 3.8], [-196.5, 337.1, 3.7], [-197.1, 333.9, 3.6], [-198.3, 330.8, 3.6], [-199.6, 328.1, 3.5],
        [-201.3, 325.9, 3.5], [-202.8, 323.7, 3.5],
      ] },
      { t: 'libre', nom: 'Fer à cheval à double vrille', vrille: [[0.1, 0.36, 360], [0.68, 0.94, 360]], pts: [
        [-205, 321.7, 3.5], [-208, 319.7, 3.8], [-212.5, 317.8, 4.7], [-216.7, 315.9, 5.8], [-219.6, 313.9, 6.9], [-222.3, 311.4, 8.1], [-224.7, 307.9, 9.4],
        [-227.7, 302.1, 11.1], [-228.9, 297.8, 11.9], [-229.3, 292.7, 12.6], [-228.3, 287.6, 13.2], [-226.8, 284.8, 13.5], [-224.8, 282.1, 13.8],
        [-222.2, 279.4, 14.1], [-218.4, 277.8, 14.4], [-213.9, 277, 14.5], [-209.3, 277.3, 14.5], [-205.1, 278.9, 14.3], [-202, 281.3, 14],
        [-199.8, 284.8, 13.6], [-198, 288.7, 13.1], [-197.3, 291.4, 12.8], [-196.8, 296.3, 11.6], [-197, 299.6, 10.2], [-197, 302.4, 9], [-195.9, 306.7, 7],
        [-190.3, 313.1, 5], [-184.7, 317.6, 5.1], [-180.2, 319.2, 5.3],
      ] },
      { t: 'libre', nom: 'Passage dans le looping', pts: [
        [-177, 320.4, 5.5], [-170.7, 322.3, 6], [-165.4, 326, 8.6], [-163.5, 331.5, 12.4], [-164.2, 336.7, 14.9], [-165.3, 338.8, 15.2], [-167.3, 342.5, 13.2],
        [-171.3, 348, 8], [-175.3, 356, 6], [-177.4, 361.6, 6],
      ] },
      { t: 'libre', nom: 'Hélice du volcan', pts: [
        [-179.1, 366.3, 5.9], [-181, 372.1, 5.9], [-181.5, 378.2, 5.9], [-179.9, 382.7, 5.9], [-178.6, 385.2, 5.9], [-177.1, 387.2, 6], [-174.2, 388.6, 6.1],
        [-171.1, 388.7, 6.3], [-168.4, 387.6, 6.5], [-165.1, 385.5, 6.8], [-161.9, 381.6, 7.2], [-160, 375.5, 7.7], [-160.7, 372.4, 8], [-161.4, 369.2, 8.3],
        [-164.2, 364.1, 9.2], [-165.6, 362.4, 9.5], [-174.3, 353.8, 11.1], [-176.7, 351.3, 11.2], [-180.2, 346.5, 11.2],
      ] },
      { t: 'libre', nom: 'Vrille finale', vrille: [[0.2, 0.85, 360]], pts: [
        [-184, 340.1, 11], [-187.3, 336.2, 10.9], [-192.2, 332, 10.7], [-194.8, 327, 10.6], [-195.6, 323.7, 10.6], [-196.7, 319.3, 10.7], [-195.4, 314.9, 10.9],
        [-193.9, 312.1, 11], [-191.3, 309.5, 11.1],
      ] },
      { t: 'libre', nom: 'Dernier virage', pts: [[-188, 307.3, 11.2], [-185.2, 305.8, 11.2], [-179.6, 305.2, 11.1], [-173.3, 307.1, 11], [-168.6, 310.2, 10.8]] },
      { t: 'frein', nom: 'Frein final 1', v: 5, pts: [[-164.2, 314.2, 10.6], [-156.5, 321.4, 10.1], [-148.8, 328.6, 9.4]] },
      { t: 'frein', nom: 'Frein final 2', bloc: 'Frein final', v: 3.5, pts: [[-147.1, 330.2, 9.2], [-141.9, 335.4, 8.6], [-136.8, 340.5, 8.1]] },
      { t: 'transport', nom: 'Retour au quai', bloc: 'Retour', v: 3, pts: [[-129.5, 347.8, 7.5], [-127.4, 350.7, 7.3], [-122.5, 361.8, 7]] },
    ],
  },

  {
    id: 'wodan',
    nom: 'Wodan – Timburcoaster',
    nomCourt: 'Wodan',
    quartier: 'islande',
    annee: 2012,
    type: 'Montagnes russes en bois',
    constructeur: 'Great Coasters International (GCI)',
    propulsion: 'Lift à chaîne rapide',
    trains: 3,
    vehicule: 'train',
    placesParTrain: 24,
    capaciteHeure: 1250,
    hauteur: 40,
    vitesse: 100,
    longueur: 1050,
    duree: '3 min 25',
    inversions: 0,
    harnais: true,
    demande: 1300,
    longueurTrain: 18,
    voitures: 12,
    couleur: '#7c2a22',
    rail: '#8d8478',
    devers: 48,
    coteQuai: 1,
    gabarit: { l: 1.35, bas: -0.7, haut: 2.3 },
    frottement: 0.0095,
    air: 0.0002,
    temps: { montee: 23, descente: 12 },
    resume: 'Le grand huit en bois du parc. Première descente en virage, passage à travers la gare, '
      + 'et des croisements avec Blue Fire et Atlantica.',
    securite: [
      'Le bois ne permet aucun frein au milieu du parcours : du sommet au frein final, il n’y a qu’un seul bloc.',
      'Le train qui suit attend donc en haut du lift, chaîne arrêtée, tant que le précédent n’est pas au frein.',
      'Trains Millennium Flyer de 12 voitures à deux places.',
    ],
    depart: [-126.5, 466.6, 5],
    zones: [
      { t: 'gare', nom: 'Gare', bloc: 'Gare', v: 2.2, pts: [[-125.2, 467.5, 5], [-108.3, 479.7, 5], [-107, 480.6, 5]] },
      { t: 'transport', nom: 'Tunnel de la gare', bloc: 'Lift', v: 5, pts: [
        [-103.4, 481.5, 5], [-101.3, 481, 5], [-98.8, 476.4, 4.9], [-99.7, 472.8, 4.8], [-103.4, 470.1, 4.6], [-109.1, 467.4, 4.5], [-116, 464.1, 4.5],
        [-122.8, 460.8, 4.5], [-129.7, 457.5, 4.5], [-134.1, 454.6, 4.5], [-136.1, 451.3, 4.5], [-138.3, 448.5, 4.5], [-142.1, 445.3, 4.5],
        [-146.5, 442.2, 4.5], [-154, 437.1, 4.5], [-157.9, 436.4, 4.5], [-160.4, 438.3, 4.5], [-161.1, 441.4, 4.5], [-160.1, 444, 4.5], [-158, 446.1, 4.8],
      ] },
      { t: 'lift', nom: 'Lift à chaîne', v: 4.2, pts: [
        [-152, 449.7, 7], [-144.3, 454.1, 10.7], [-136.7, 458.6, 15.4], [-129, 463, 20.8], [-121.3, 467.4, 26.2], [-113.7, 471.9, 31.3], [-106, 476.3, 35.5],
        [-97.6, 481.2, 38.6], [-93.2, 483.8, 39.5],
      ] },
      { t: 'libre', nom: 'Première descente en virage', bloc: 'Parcours', pts: [
        [-87.1, 487.3, 40], [-83.1, 489.6, 39.5], [-78.5, 492.3, 38], [-75.7, 494.6, 36], [-74.4, 498, 32.5], [-74.7, 502.5, 26.8], [-76.8, 505.8, 21.3],
        [-80.6, 507.8, 15.1], [-83.8, 507.9, 10.8], [-86.6, 507.1, 7.5], [-88.8, 505.3, 4.9], [-90.2, 503.1, 3.2], [-90.6, 500.8, 2.3], [-90.1, 496.7, 1.5],
        [-89.6, 492.2, 1.5], [-89.7, 485.7, 1.6],
      ] },
      { t: 'libre', nom: 'Bosse au-dessus du village', pts: [
        [-90.6, 481.2, 3.1], [-92.7, 475.8, 7.3], [-94.4, 471.6, 10.6], [-95.8, 468.9, 12], [-96.8, 466.8, 12.7], [-98.5, 463.1, 13.9], [-101.4, 459.6, 15.1],
        [-106.8, 455.8, 16.4], [-113.3, 452.2, 17], [-122.1, 448.5, 16.6], [-132.8, 444.5, 15.3], [-142, 440.4, 14], [-152.1, 434, 12.2], [-157.2, 430.7, 11],
        [-161.4, 426.5, 9.5],
      ] },
      { t: 'libre', nom: 'Boucle sous Blue Fire', pts: [
        [-165.1, 422.7, 7.9], [-170.5, 416, 5.2], [-175, 410.6, 3.5], [-177.3, 407.2, 3], [-178.4, 401.9, 2.6], [-177.3, 398, 2.3], [-174.6, 394, 2],
        [-170.4, 390.9, 1.8], [-166, 389.3, 1.7], [-160.4, 389, 1.6], [-152.1, 391.6, 1.6], [-149.8, 393.5, 1.6], [-143.6, 399.7, 1.6], [-140.8, 403.2, 1.6],
        [-138.7, 405.8, 2.2], [-136.2, 409.8, 4.3], [-135, 413.5, 6.3], [-135, 417.5, 7.8], [-135.8, 423.8, 7.4], [-137.3, 431.3, 5], [-136.6, 437.3, 4],
        [-135.7, 442.2, 4], [-133.9, 446.6, 4], [-128.4, 452.7, 4],
      ] },
      { t: 'libre', nom: 'Traversée de la gare', pts: [[-125.4, 454.7, 4], [-116.8, 458.8, 4], [-108.2, 462.8, 4], [-105.1, 464.3, 4], [-99.8, 467.1, 4.2]] },
      { t: 'libre', nom: 'Grand virage au-dessus d’Atlantica', pts: [
        [-92.3, 470.9, 4.9], [-84.5, 474.8, 7.1], [-72.8, 480.7, 12.7], [-69.4, 481.7, 14], [-65.6, 481.5, 15], [-61.5, 480, 15.5], [-54.4, 477, 14.5],
        [-47.5, 473.9, 12.2], [-43.3, 473.1, 10.7], [-35.1, 474.2, 7.9], [-27.2, 476, 6.1], [-24.5, 476.9, 6], [-22, 477.7, 6.1], [-10.1, 482.4, 8.5],
        [0.1, 488.2, 12.2], [6.1, 490.3, 14.2], [14.8, 491.9, 16.3], [22.3, 493.2, 17], [30.5, 493.1, 15.8], [35.6, 491.3, 14.3], [38.5, 488.6, 13],
        [40.3, 484, 11.5], [38.9, 478.5, 10.3], [36.3, 475.6, 10], [33.5, 472.4, 10.2], [27.9, 467.8, 11], [20.7, 463.7, 12.2], [15.1, 461.4, 12.5],
        [6.5, 458.2, 12.5], [-2.1, 455.1, 12.4], [-10.7, 452, 12.2], [-14.4, 450.9, 12],
      ] },
      { t: 'libre', nom: 'Bosses du retour', pts: [
        [-17.6, 450, 11.5], [-24.4, 449.8, 9.7], [-30.3, 451.4, 7.7], [-33.5, 452.5, 6.6], [-37.2, 454.2, 5.4], [-44.5, 460.3, 4], [-49.4, 466.4, 4.1],
        [-52.1, 471.3, 4.4], [-53.8, 474.2, 4.6], [-56.1, 479.1, 5], [-57.8, 482.6, 5.7], [-61.9, 487.6, 8], [-65, 492.7, 10.1], [-67, 498, 11],
        [-68.9, 506.6, 9], [-69.9, 514.6, 6.1], [-71.5, 518.8, 5.1], [-74.8, 522.5, 5.1], [-78.8, 524.3, 5.6], [-84.4, 524.4, 6.5], [-88.2, 522.4, 7.3],
        [-91.2, 519.3, 8.1], [-95.3, 511.3, 9], [-99.7, 507.1, 8.9],
      ] },
      { t: 'frein', nom: 'Frein final 1', v: 6, pts: [[-103.7, 504.8, 8.6], [-110.6, 500, 8], [-115.6, 495.4, 7.6], [-120.5, 490.6, 7.2], [-126.2, 484.5, 6.7]] },
      { t: 'frein', nom: 'Frein final 2', bloc: 'Frein final', v: 4, pts: [[-130.5, 479.8, 6.4], [-135.2, 474.2, 6], [-140, 468.7, 5.6]] },
      { t: 'transport', nom: 'Avant-gare', bloc: 'Avant-gare', v: 3, pts: [
        [-141.4, 465.4, 5.4], [-141.2, 463.2, 5.4], [-139.8, 461.4, 5.3], [-137.3, 460.4, 5.2], [-134.4, 460.8, 5.1], [-126.5, 466.6, 5],
      ] },
    ],
  },

  // ------------------------------------------------------------------- ROYAUME DES MINIMOYS ----
  {
    id: 'arthur',
    nom: 'Arthur',
    quartier: 'minimoys',
    annee: 2014,
    type: 'Montagnes russes inversées motorisées',
    constructeur: 'Mack Rides',
    propulsion: 'Moteurs embarqués, vitesse réglée scène par scène',
    trains: 6,
    trainsParc: 'Les sources publiques donnent plus de trains que les 6 du jeu : 7, 8 ou 9 selon l’époque (RCDB, Coasterpedia, Wikipédia).',
    vehicule: 'train',
    placesParTrain: 12,
    capaciteHeure: 1500,
    hauteur: 13.5,
    vitesse: 31,
    longueur: 550,
    duree: '4 min 30',
    inversions: 0,
    harnais: true,
    demande: 1450,
    longueurTrain: 8,
    voitures: 3,
    couleur: '#6f9a35',
    rail: '#2f5236',
    coteQuai: -1,
    gabarit: { l: 1.6, bas: -2.95, haut: 0.35 },
    temps: { montee: 6, descente: 4 },
    resume: 'Les nacelles pendent sous le rail et volent à travers les scènes du film. Pas de lift ni de lancement : '
      + 'ce sont les moteurs qui règlent la vitesse, lente devant les décors, vive dans la sortie en plein air.',
    securite: [
      'Le train est motorisé : l’automate peut le ralentir ou l’arrêter partout, pas seulement dans les freins.',
      'Un bloc par scène. Si la scène suivante est occupée, le train attend devant le décor.',
      'Le curseur de consigne règle la vitesse de tout le circuit. L’automate garde le dernier mot.',
    ],
    depart: [267.6, 200.3, 4.2],
    zones: [
      { t: 'gare', nom: 'Gare des Minimoys', bloc: 'Gare', v: 1.8, pts: [[267.9, 201.9, 4.2], [270.2, 212.4, 4.2], [270.5, 214, 4.2]] },
      { t: 'motorise', nom: 'Rayon de lune', bloc: 'Spirale 1', v: 2.6, pts: [
        [271.1, 217.2, 4.2], [271.4, 219.8, 4.3], [272.3, 226.2, 4.5], [272.6, 230, 4.8], [272.3, 233.3, 5.1], [270.6, 235.6, 5.4], [267.9, 236.7, 5.8],
        [264.5, 235.8, 6.2], [262.5, 233.2, 6.7], [262.5, 230, 7.1], [264.4, 227.3, 7.6], [267.9, 226.4, 8.2],
      ] },
      { t: 'motorise', nom: 'Spirale vers les Minimoys', bloc: 'Spirale 2', decoupe: 2, v: 2.6, pts: [
        [270.6, 227.4, 8.6], [272.2, 229.3, 9], [271.6, 234.9, 9.9], [269.6, 236.4, 10.3], [265.4, 236.4, 10.9], [262.9, 234, 11.4], [262.4, 231.2, 11.8],
        [263.3, 228.6, 12.1], [265.3, 226.3, 12.4], [268, 221.1, 13], [268.9, 217.7, 13.2], [269, 214.9, 13.3], [268.3, 211.2, 13.5], [265.1, 208.9, 13.5],
        [262.6, 208.7, 13.5], [259.2, 209.2, 13.4],
      ] },
      { t: 'motorise', nom: 'Le village des Minimoys', bloc: 'Village', decoupe: 2, v: 2.6, pts: [
        [257, 210.1, 13.2], [254.6, 213.7, 12.2], [255.5, 217.8, 11], [257.1, 219.4, 10.4], [260.9, 220.2, 9.6], [264.6, 219.7, 9.1], [267.6, 218.6, 8.9],
        [269.2, 216.5, 8.9], [269.9, 213.5, 8.9], [270, 207.9, 8.8], [270.6, 202.1, 8.8], [272, 199.6, 8.8], [274, 198.3, 8.8], [277.1, 196, 8.8],
      ] },
      { t: 'motorise', nom: 'Le repaire de Maltazard', bloc: 'Repaire', decoupe: 2, v: 2.6, pts: [
        [279, 193.5, 8.8], [280.1, 190.8, 8.8], [281.9, 186.8, 8.8], [283.9, 182, 8.7], [285.9, 177.2, 8.7], [287.3, 173.5, 8.7], [287.6, 171.1, 8.7],
        [287.2, 168.7, 8.7], [285.6, 166.2, 8.7], [283, 164.4, 8.7], [280.2, 163.9, 8.6], [277.8, 165.2, 8.6], [276.6, 167.2, 8.6], [274.2, 169.3, 8.4],
        [270.9, 171, 7.9], [269.4, 174, 7.4], [269.7, 177, 6.8], [271.4, 179.3, 6.2], [275.2, 180.6, 5.5], [279, 179, 5],
      ] },
      { t: 'motorise', nom: 'Les racines géantes', bloc: 'Racines', decoupe: 2, v: 2.8, pts: [
        [280.7, 175, 4.6], [280.5, 172.4, 4.4], [278.4, 169.6, 4.3], [275.9, 168, 4.2], [271.8, 167, 4.2], [266.3, 168.1, 4.2], [260.9, 169.1, 4.2],
        [258.6, 170.9, 4.3], [258, 174.9, 4.3], [259.5, 177, 4.3], [263, 179.9, 4.4], [268, 182.6, 4.5], [269.7, 184.9, 4.6], [270, 187.9, 4.8],
        [266.8, 190.9, 5], [264.4, 190.7, 5.2], [260, 188.1, 5.5],
      ] },
      { t: 'motorise', nom: 'Envol au-dessus du jardin', bloc: 'Plein air 1', v: 8.6, acc: 2.4, dec: 2.6, pts: [
        [257.8, 186.8, 5.8], [255.2, 186, 6.2], [252.8, 186, 6.7], [249.8, 186.7, 7.3], [248, 188.1, 7.7], [245.8, 190, 8], [243.2, 192.2, 8.2],
        [241, 194, 8.4], [238.9, 195, 8.6], [234.1, 194.7, 8.8], [229.4, 193.8, 9.1], [226.6, 193.3, 9.2], [223.7, 192.8, 9.3], [221, 192.5, 9.3],
        [218.3, 192.5, 9.4], [216.1, 192.9, 9.4], [213.4, 196.1, 9.4], [215.6, 200.2, 9.4],
      ] },
      { t: 'motorise', nom: 'Hélice du jardin', bloc: 'Plein air 2', v: 7, acc: 2, dec: 2.6, pts: [
        [217.9, 202.9, 9.3], [220.1, 205.8, 9.3], [222.2, 208.9, 9.2], [223.6, 211.9, 9.1], [223.6, 214.7, 9], [221.8, 217.2, 8.7], [217.9, 219.3, 8.3],
        [213.1, 220.5, 7.7], [208.9, 220.6, 7.3], [206.1, 220, 7], [203.1, 218.5, 6.7], [201.5, 216.7, 6.5], [200.9, 214.5, 6.3], [201.2, 212.3, 6.2],
        [202.9, 210.2, 6], [205.4, 208.4, 5.7], [209, 206.9, 5.4], [213.2, 205.8, 5], [217, 205.6, 4.7], [221, 206, 4.6], [223.7, 206.6, 4.5],
        [226.4, 207.2, 4.5], [228.8, 207.7, 4.5], [232.1, 207.9, 4.5], [235, 207.9, 4.4], [239.5, 207.1, 4.4], [241.9, 206.9, 4.4],
      ] },
      { t: 'motorise', nom: 'Retour à la gare', bloc: 'Retour', v: 3, dec: 2.6, pts: [
        [244.3, 206.6, 4.4], [247.1, 206.6, 4.4], [250.1, 207, 4.3], [253.6, 208.5, 4.3], [255.9, 209, 4.3], [258.8, 208.6, 4.3], [261.7, 207, 4.3],
        [261.6, 201.9, 4.2], [261.1, 198.6, 4.2], [263.5, 196, 4.2], [266.4, 196.7, 4.2], [267.6, 200.3, 4.2], [267.6, 200.3, 4.2],
      ] },
    ],
  },

  // ----------------------------------------------------------------------------------- RUSSIE ----
  {
    id: 'euro-mir',
    nom: 'Euro-Mir',
    quartier: 'russie',
    annee: 1997,
    type: 'Spinning coaster',
    constructeur: 'Mack Rides',
    propulsion: 'Lift en spirale (tambour rotatif)',
    trains: 9,
    vehicule: 'train',
    placesParTrain: 16,
    capaciteHeure: 1600,
    hauteur: 28.3,
    vitesse: 80,
    longueur: 980,
    duree: null,
    inversions: 0,
    harnais: true,
    demande: 1600,
    longueurTrain: 11,
    voitures: 4,
    rondes: true, // nacelles circulaires
    couleur: '#c23a34',
    rail: '#7fb2d8',
    tours: [[-79, 62, 6.7, 33], [-64.7, 64.4, 3.3, 27], [-52.5, 72, 2.7, 26], [-66.2, 80.2, 2.5, 26], [-48.8, 88.2, 4.6, 21]], // tours de verre : x, y, rayon, hauteur
    coteQuai: 1,
    gabarit: { l: 1.2, bas: -0.8, haut: 2.1 },
    frottement: 0.015,
    air: 0.00012,
    temps: { montee: 8, descente: 6 },
    resume: 'Quatre nacelles rondes par train, dos à dos. Le tambour les monte en spirale dans la tour, puis des moteurs les font '
      + 'pivoter à des endroits précis : une partie du parcours se fait en marche arrière.',
    securite: [
      'Le tambour porte quatre trains à la fois, chacun dans son bloc.',
      'La rotation des nacelles n’est permise que dans les zones lentes ; elles sont ramenées dans l’axe avant la gare.',
      'Le parc a annoncé la fermeture d’Euro-Mir en janvier 2027.',
    ],
    depart: [-41.8, 77.4, 3],
    zones: [
      { t: 'gare', nom: 'Gare', bloc: 'Gare', v: 2.4, pts: [[-42.8, 76.1, 3], [-51, 65.1, 3], [-52, 63.8, 3]] },
      { t: 'transport', nom: 'Couloir vers le tambour', bloc: 'Accès', v: 3.4, pts: [
        [-53.8, 61.6, 3], [-58.2, 56.4, 3], [-62.7, 51.1, 3], [-65.5, 48.8, 3], [-69.9, 48.9, 3], [-72.9, 50.1, 3], [-78, 52.2, 3.2], [-85.7, 56.3, 3.9],
        [-86.6, 58.6, 4.2], [-86.4, 61.5, 4.4], [-85.7, 63.9, 4.7], [-83.9, 66.1, 4.9], [-81.2, 66.9, 5], [-79.1, 66.9, 5],
      ] },
      { t: 'lift', nom: 'Tambour, bas', bloc: 'Tambour bas', v: 3, pts: [
        [-76.5, 66, 5.4], [-74.8, 63.9, 5.8], [-74.3, 61.2, 6.1], [-75.3, 58.6, 6.5], [-77.4, 56.9, 6.9], [-80.1, 56.4, 7.3], [-82.6, 57.4, 7.6],
        [-84.4, 59.5, 8], [-84.9, 62.1, 8.4], [-84, 64.7, 8.8], [-81.9, 66.5, 9.1], [-79.2, 67, 9.5], [-76.6, 66.1, 9.9], [-74.8, 64, 10.3],
        [-74.3, 61.3, 10.6], [-75.2, 58.7, 11],
      ] },
      { t: 'lift', nom: 'Tambour', bloc: 'Tambour', decoupe: 2, v: 3, pts: [
        [-77.3, 56.9, 11.4], [-80, 56.4, 11.8], [-82.6, 57.3, 12.1], [-84.4, 59.4, 12.5], [-84.9, 62.1, 12.9], [-84, 64.7, 13.3], [-81.9, 66.5, 13.6],
        [-79.3, 67, 14], [-76.7, 66.1, 14.4], [-74.9, 64.1, 14.8], [-74.3, 61.4, 15.1], [-75.2, 58.8, 15.5], [-77.2, 57, 15.9], [-79.9, 56.4, 16.3],
        [-82.5, 57.3, 16.7], [-84.3, 59.3, 17], [-84.9, 62, 17.4], [-84, 64.6, 17.8], [-82, 66.4, 18.2], [-79.3, 67, 18.5], [-76.7, 66.2, 18.9],
        [-74.9, 64.1, 19.3], [-74.3, 61.5, 19.7], [-75.1, 58.8, 20], [-77.2, 57, 20.4], [-79.8, 56.4, 20.8], [-82.4, 57.2, 21.2], [-84.3, 59.2, 21.5],
        [-84.9, 61.9, 21.9], [-84.1, 64.5, 22.3],
      ] },
      { t: 'lift', nom: 'Tambour, haut', bloc: 'Tambour haut', v: 3, pts: [
        [-82.1, 66.4, 22.7], [-79.4, 67, 23], [-76.8, 66.2, 23.4], [-74.9, 64.2, 23.8], [-74.3, 61.5, 24.2], [-75.1, 58.9, 24.5], [-77.1, 57, 24.9],
        [-79.7, 56.4, 25.3], [-82.4, 57.2, 25.7], [-84.3, 59.2, 26], [-84.9, 61.8, 26.4], [-84.1, 64.5, 26.8], [-82.2, 66.3, 27.2], [-79.5, 67, 27.5],
        [-76.9, 66.2, 27.9], [-75, 64.3, 28.3],
      ] },
      { t: 'motorise', nom: 'Promenade entre les tours', bloc: 'Promenade 1', v: 4.5, rotation: 40, pts: [
        [-73.8, 61.6, 28.3], [-73, 59.5, 28.3], [-72.9, 56.3, 28.3], [-75.1, 53.8, 28.3], [-77.4, 52.7, 28.3], [-81.2, 52.5, 28.3], [-83.9, 53.7, 28.2],
        [-86, 55.2, 28.2], [-88.6, 58, 28.2], [-90.2, 61.5, 28.2], [-89.7, 65.9, 28.2], [-88.5, 68.8, 28.1], [-85.4, 72.8, 28.1], [-83.3, 75.1, 28.1],
        [-80.7, 76.6, 28.1], [-77.6, 77, 28], [-75.2, 75.8, 28], [-73, 73.4, 28], [-70.5, 65.1, 28], [-68.3, 59.3, 27.9], [-65.6, 57.1, 27.9],
        [-61.4, 57.2, 27.9], [-59.7, 59.3, 27.9], [-58.8, 62.1, 27.9], [-59.2, 64.9, 27.8], [-60.1, 66.4, 27.8],
      ] },
      { t: 'motorise', nom: 'Demi-tour des nacelles', bloc: 'Promenade 2', v: 4.5, rotation: 60, pts: [
        [-65.8, 72.2, 27.8], [-71.6, 77.8, 27.8], [-73.3, 80.1, 27.7], [-73.8, 83.3, 27.7], [-71.7, 86.3, 27.7], [-69.2, 87.4, 27.7], [-66.9, 87.4, 27.7],
        [-64.7, 86, 27.7], [-63, 83.9, 27.6], [-60.4, 77.4, 27.6], [-57.3, 69.5, 27.5], [-55.6, 67.1, 27.5], [-52.7, 66.4, 27.5], [-49.1, 68.3, 27.5],
        [-47.5, 70.9, 27.5], [-47.8, 73.9, 27.4], [-51, 77.5, 27.4], [-55.4, 82.6, 27.3],
      ] },
      { t: 'libre', nom: 'Grande descente', bloc: 'Descente', pts: [
        [-59.1, 86.9, 27.1], [-61.6, 89.1, 26.8], [-62.9, 90.9, 26.7], [-63.4, 94.6, 26.3], [-62.2, 96.9, 26], [-59.7, 98.3, 25.7], [-57.3, 98, 25.5],
        [-54.4, 95.2, 25], [-52.6, 89.5, 24.5], [-49.9, 80.3, 23.8], [-47.7, 76.5, 23.5], [-45.3, 74.1, 23.3], [-43, 72.6, 23.2], [-37.5, 72.5, 22.9],
        [-35.1, 73.7, 22.7], [-33, 75.1, 22.5], [-29.1, 77.7, 21.5], [-25.4, 80.5, 19.5], [-21.9, 84.9, 16.5], [-20, 88.7, 14.2], [-17.8, 95.1, 11],
        [-17.3, 99.8, 9.2], [-18.1, 102.8, 7.9], [-19.8, 105.3, 6.6], [-22.3, 107.4, 5.3], [-24.9, 109, 4.2], [-28.1, 110.1, 3.2], [-31.5, 110.8, 2.5],
        [-35.6, 110.7, 2.2], [-42.5, 109.2, 2.7], [-46.8, 107.5, 3.4], [-51.2, 105.1, 4.3], [-55.1, 102.7, 5.1], [-62.4, 96.8, 7], [-69.8, 88.3, 9.5],
        [-74.3, 83, 11.2], [-78.9, 77.7, 13], [-83.8, 72.2, 15.6], [-88.6, 66.6, 18.2], [-90.3, 62.8, 19.3], [-90.4, 59.7, 19.6],
      ] },
      { t: 'frein', nom: 'Frein de bloc 1', v: 7, rotation: 90, pts: [
        [-89.1, 56, 19.7], [-87.3, 54.2, 19.8], [-84.6, 52.9, 19.9], [-77, 49.9, 20], [-72.8, 49, 20], [-65.7, 48.9, 19.9], [-59.5, 51.9, 19.6],
      ] },
      { t: 'libre', nom: 'Virages des tours', bloc: 'Virages 1', pts: [
        [-56.8, 54.2, 19.5], [-53.7, 57.3, 19.2], [-53, 59.4, 19.1], [-53.7, 63.5, 18.8], [-57.2, 67.9, 18.5], [-62.6, 72, 18], [-68, 76.1, 17.4],
        [-71.7, 78.5, 17.2], [-73.6, 79.8, 17.2], [-73.1, 83.8, 17.1], [-69.3, 86.9, 17.1], [-66.9, 86.8, 17], [-65.1, 85.4, 17], [-61.6, 82.8, 16.8],
        [-53.2, 77.9, 15.6], [-45.1, 73.4, 14], [-44, 71, 13.6],
      ] },
      { t: 'frein', nom: 'Frein de bloc 2', v: 6, rotation: 90, pts: [
        [-45, 66.8, 13.3], [-47.2, 64.4, 13.2], [-50, 63.7, 13.1], [-52.5, 64.2, 13], [-56.1, 65.4, 13], [-58, 68.2, 12.9], [-57.9, 71.5, 12.8],
        [-57.2, 75, 12.6], [-55.9, 76.4, 12.5],
      ] },
      { t: 'libre', nom: 'Retour au sol', bloc: 'Virages 2', pts: [
        [-53.6, 77.4, 12.3], [-50.6, 77.2, 11.9], [-46.5, 78.8, 11.2], [-41.5, 79.5, 10.6], [-34.5, 79.9, 10.2], [-32.3, 80.2, 10.1], [-29.8, 81.2, 9.9],
        [-27.7, 82, 9.6], [-25.4, 84.1, 8.9], [-22.7, 89.4, 7.3], [-20.9, 94.3, 5.8], [-20.6, 99, 5.1], [-22.6, 101.4, 5], [-26.8, 103.8, 5.4],
        [-32.1, 104.7, 6], [-35.6, 104.7, 6.5], [-45.8, 100.9, 9], [-53.7, 96.7, 10.4], [-55.7, 95.7, 10.4], [-58.2, 93.4, 10.5], [-59.3, 89.8, 10.5],
        [-58.9, 87.3, 10.5], [-57.3, 84.6, 10.5], [-55, 82.5, 10.6], [-51.4, 81.3, 10.6], [-47.9, 81.5, 10.6], [-44.3, 82.2, 10.6], [-41, 85.5, 10.6],
        [-40.4, 89.3, 10.3], [-41.2, 92.1, 9.9], [-43.7, 94.8, 9.3], [-48.2, 95.8, 7.9], [-52.6, 95.2, 7], [-56, 93.4, 7], [-57.1, 91.3, 6.9],
        [-57.5, 89.2, 6.9],
      ] },
      { t: 'frein', nom: 'Frein final', v: 5, pts: [
        [-57.5, 85.6, 6.9], [-56.5, 83.3, 6.9], [-54.6, 81.2, 6.9], [-51.8, 79.7, 6.8], [-49, 79.5, 6.8], [-45.6, 79.7, 6.8], [-40.8, 80.5, 6.8],
        [-36.2, 82.1, 6.7],
      ] },
      { t: 'transport', nom: 'Frein de parking', bloc: 'Parking', v: 4, pts: [
        [-35.1, 81.6, 6.7], [-29.5, 85.2, 6.4], [-27.5, 87.7, 6.1], [-26.2, 90.2, 5.9], [-25.7, 93.2, 5.6], [-26.7, 96, 5.4],
      ] },
      { t: 'transport', nom: 'Retour au quai', bloc: 'Retour', v: 3.2, pts: [
        [-28.5, 98, 5.1], [-31.5, 99.1, 4.9], [-34.1, 98.3, 4.6], [-36.6, 95, 4.2], [-38.4, 89, 3.6], [-39.3, 85.8, 3.3], [-40.1, 83.4, 3.2], [-41.8, 77.4, 3],
        [-41.8, 77.4, 3],
      ] },
    ],
  },

  // ------------------------------------------------------------------------------------ GRECE ----
  {
    id: 'poseidon',
    nom: 'Poseidon',
    quartier: 'grece',
    annee: 2000,
    type: 'Water coaster',
    constructeur: 'Mack Rides',
    propulsion: 'Deux lifts à chaîne, puis le courant dans les canaux',
    trains: 6,
    trainsParc: 'Les sources publiques donnent 20 bateaux (22 à l’ouverture), contre 6 ici. Le tracé a 22 blocs : '
      + '« trains: 20 » dans le fichier de données suffit pour en mettre 20.',
    vehicule: 'bateau',
    placesParTrain: 8,
    capaciteHeure: 1600,
    debitCible: 640, // ce que 6 bateaux permettent réellement
    hauteur: 23,
    vitesse: 70,
    longueur: 836,
    duree: '5 min 50',
    inversions: 0,
    harnais: true,
    demande: 660,
    longueurTrain: 5,
    voitures: 1,
    couleur: '#4d9fd6',
    rail: '#23447e',
    coteQuai: -1,
    gabarit: { l: 1.7, bas: -0.7, haut: 2.2 },
    frottement: 0.016,
    air: 0.0002,
    temps: { montee: 10, descente: 7 },
    resume: 'Un bateau qui devient wagon. Il flotte hors du temple, s’accroche au premier lift, descend sur des rails, '
      + 'replonge, puis recommence plus haut pour la grande vague finale.',
    securite: [
      'Sur l’eau, des butées pneumatiques retiennent les bateaux entre deux blocs : le courant seul ne suffit pas à garder les distances.',
      'Un bateau ne quitte le sommet d’un lift que si le bassin d’amerrissage est vide.',
      'En cas d’arrêt d’urgence, les bateaux sur les rails finissent leur descente et s’arrêtent dans le canal.',
    ],
    depart: [-80.1, -116.1, 3],
    zones: [
      { t: 'gare', nom: 'Temple, embarquement', bloc: 'Temple', v: 1.4, pts: [[-81.1, -117.3, 3], [-86.7, -124.2, 2.9], [-87.7, -125.4, 2.9]] },
      { t: 'eau', nom: 'Temple sombre', bloc: 'Canal A', decoupe: 3, v: 1.8, pts: [
        [-91.1, -129.6, 2.9], [-96.7, -136.5, 2.7], [-102.4, -143.5, 2.5], [-107, -152.5, 2.3], [-108.7, -158.7, 2.2], [-110.5, -165, 2.1], [-110.5, -176, 2],
        [-110.2, -179.6, 2], [-110, -181.6, 2.2],
      ] },
      { t: 'lift', nom: 'Premier lift', bloc: 'Lift 1', decoupe: 2, v: 1.9, pts: [
        [-109.4, -185.5, 3], [-108, -193.9, 5.8], [-106.7, -201.8, 9.4], [-105.2, -210.7, 13.7], [-103.7, -217.1, 16.5], [-102.2, -223.6, 18.6],
        [-101.3, -227.6, 19.6], [-100.1, -231.3, 20],
      ] },
      { t: 'libre', nom: 'Montagne russe du temple', bloc: 'Descente 1', pts: [
        [-98.3, -237, 19.6], [-97.6, -239.2, 19.3], [-96.3, -246.5, 18.2], [-98, -250, 17.5], [-101.9, -253.6, 16.4], [-107.4, -255.2, 15.3],
        [-112, -254.7, 14.5], [-114.7, -254.4, 14.1], [-118.3, -251.9, 13.3], [-123.1, -245.8, 12], [-128.1, -236.4, 10.7], [-129, -232, 10.5],
        [-129.7, -228.7, 10.6], [-129.3, -225.1, 10.7], [-126.8, -221.3, 11], [-123.3, -218.3, 11.3], [-115.8, -217, 11.6], [-108.4, -218.7, 11.3],
        [-104.3, -221, 11], [-101.5, -223.4, 10.6], [-97.4, -227.1, 9.7], [-94.2, -233.1, 8.3], [-91.7, -239.9, 6.7], [-90.6, -246.7, 5.4],
        [-91.9, -253.9, 4.6], [-93, -256.4, 4.5], [-94.4, -259.4, 4.5], [-97.6, -262.8, 4.7], [-101.3, -264.5, 4.8], [-105.2, -263.6, 5], [-108.8, -261.1, 5.2],
        [-111, -258.4, 5.4], [-111.9, -255, 5.5], [-112.9, -251.3, 5.6], [-114.7, -245.8, 5.7], [-115.6, -239.5, 5.8], [-114.5, -231.5, 6],
        [-111.4, -224.7, 6.3], [-105.7, -220.1, 6.8], [-99.9, -216.4, 7.2], [-97.3, -214.8, 7.3], [-93.9, -211.2, 7.5], [-92.7, -209.3, 7.5],
        [-90.6, -206.1, 7.1], [-88.6, -201, 5.6], [-87.9, -194.7, 3.4], [-87.3, -188.3, 2], [-87, -185.4, 1.8],
      ] },
      { t: 'eau', nom: 'Premier amerrissage', v: 2.2, bassin: 5, pts: [[-86, -174.4, 1.3], [-85.6, -168.4, 1.3], [-85.2, -162.4, 1.3]] },
      { t: 'eau', nom: 'Bassin des ruines', bloc: 'Bassin', decoupe: 5, v: 2, pts: [
        [-85, -160, 1.3], [-82.5, -153.5, 1.3], [-80, -147, 1.3], [-70, -141, 1.3], [-61, -145, 1.3], [-58.5, -156, 1.3], [-60.7, -162, 1.3], [-63, -168, 1.4],
        [-67, -174, 1.4], [-71, -180, 1.4], [-71.8, -186.5, 1.4], [-72.6, -193, 1.4], [-72.9, -195, 1.6],
      ] },
      { t: 'lift', nom: 'Second lift', bloc: 'Lift 2', decoupe: 2, v: 1.9, pts: [
        [-73.5, -199, 2.6], [-74.4, -205.5, 5], [-75.6, -213.5, 8.9], [-76.7, -221.4, 13.3], [-77.9, -229.4, 17.5], [-78.7, -235.6, 20.2], [-79.4, -240, 21.6],
        [-80.1, -245, 22.7], [-80.8, -247.9, 23],
      ] },
      { t: 'libre', nom: 'Virage au-dessus des ruines', bloc: 'Descente 2', pts: [
        [-81.5, -251.1, 22.7], [-82.5, -254.7, 22], [-82.7, -259.2, 20.4], [-80.9, -262.9, 18.2], [-77.6, -265.3, 16.4], [-73.5, -266, 15.5],
        [-69.7, -264.7, 16.2], [-66.8, -261.8, 17.8], [-65.9, -257.9, 18.9], [-65.1, -253.2, 19.1],
      ] },
      { t: 'frein', nom: 'Frein de bloc', v: 6, pts: [[-64.5, -250.1, 19.2], [-62.2, -242, 19.3], [-59.9, -233.9, 19.4], [-58.8, -230.1, 19.2]] },
      { t: 'libre', nom: 'Grande descente', bloc: 'Splash', pts: [
        [-57.9, -226.2, 18.6], [-55.9, -218, 16.1], [-54.3, -210.6, 12.4], [-52.6, -203.1, 8.5], [-51, -195.7, 5.2], [-50.5, -191.7, 4], [-49.4, -183.8, 2.3],
        [-48.3, -175.9, 1.4], [-47.9, -172.9, 1.3],
      ] },
      { t: 'eau', nom: 'Grande vague', v: 2.4, bassin: 6, pts: [[-46.5, -162, 1], [-46, -158, 1], [-43.7, -150.4, 1]] },
      { t: 'eau', nom: 'Retour par le lac', bloc: 'Canal B', decoupe: 6, v: 2, pts: [
        [-42, -145, 1], [-41.7, -138.5, 1], [-41.5, -132, 1], [-46, -121, 1], [-55, -115.5, 1], [-61, -109, 1], [-60.5, -101, 1], [-67, -99.5, 1],
        [-71.7, -105.2, 1], [-77.3, -112.5, 2.8], [-80.1, -116.1, 3], [-80.1, -116.1, 3],
      ] },
    ],
  },

  // --------------------------------------------------------------------------------- PORTUGAL ----
  {
    id: 'atlantica',
    nom: 'Atlantica SuperSplash',
    nomCourt: 'Atlantica',
    quartier: 'portugal',
    annee: 2005,
    faceApres: [-1, 1], // entre les deux plateaux, le bateau descend en marche arrière
    type: 'Super splash',
    constructeur: 'Mack Rides',
    propulsion: 'Lift à chaîne, deux plateaux tournants',
    trains: 6,
    vehicule: 'bateau',
    placesParTrain: 16,
    capaciteHeure: 1400,
    hauteur: 30,
    vitesse: 80,
    longueur: 390,
    duree: null,
    inversions: 0,
    harnais: true,
    demande: 1450,
    longueurTrain: 6,
    voitures: 1,
    couleur: '#7a3a22',
    rail: '#1f9aa6',
    coteQuai: -1,
    gabarit: { l: 1.9, bas: -0.9, haut: 2.3 },
    frottement: 0.02,
    air: 0.0001,
    temps: { montee: 11, descente: 7 },
    resume: 'Au sommet, un plateau retourne le bateau : la première descente se fait en marche arrière. '
      + 'Un second plateau le remet dans le bon sens avant le grand plongeon à 80 km/h.',
    securite: [
      'Chaque plateau tournant est un bloc : le bateau suivant attend sur le lift, chaîne arrêtée.',
      'Le second plateau ne libère un bateau que si le bassin d’arrivée est vide.',
      'Un verrou mécanique empêche le plateau de tourner tant que le bateau n’est pas centré.',
    ],
    depart: [48.5, 411, 2],
    zones: [
      { t: 'gare', nom: 'Fort, embarquement', bloc: 'Fort', v: 1.8, pts: [[48.2, 412.6, 2], [44.6, 432.4, 2], [44.3, 434, 2]] },
      { t: 'transport', nom: 'Sortie du fort', bloc: 'Lift 1', v: 2.3, pts: [[43.4, 439.2, 2.1], [42.5, 444.1, 3.6]] },
      { t: 'lift', nom: 'Lift, bas', v: 2.3, pts: [[38.1, 466.7, 14.3]] },
      { t: 'lift', nom: 'Lift, haut', bloc: 'Lift 2', v: 2.3, pts: [[33.4, 491.2, 26.2], [32.8, 494.7, 28.6], [32.3, 497.1, 29.7], [31.9, 499.3, 30]] },
      { t: 'plateau', nom: 'Plateau tournant 1', bloc: 'Plateau 1', duree: 5, v: 1.8, rayon: 4.3, pts: [[31, 504, 30, 'X'], [26.6, 503.1, 30]] },
      { t: 'libre', nom: 'Descente en marche arrière', bloc: 'Plateau 2', pts: [
        [22.2, 502.2, 29.2], [15.3, 500.7, 26.6], [3.6, 498.3, 17], [-4.2, 496.6, 14.8], [-12.1, 495, 18], [-20.4, 493.2, 25.6],
      ] },
      { t: 'transport', nom: 'Reprise', v: 3, dec: 7, pts: [[-23.4, 492.6, 28.9], [-25.7, 492.1, 30], [-26.7, 491.9, 30]] },
      { t: 'plateau', nom: 'Plateau tournant 2', duree: 5, v: 1.8, rayon: 4.3, pts: [[-31, 491, 30, 'X'], [-28.8, 487.1, 30]] },
      { t: 'transport', nom: 'Sortie du plateau', v: 1.8, pts: [[-26.4, 482.7, 30]] },
      { t: 'libre', nom: 'Grand plongeon', bloc: 'Plongeon', pts: [
        [-24.2, 478.8, 28], [-21.3, 473.5, 21.5], [-16.4, 464.8, 7], [-13, 458.7, 3.2], [-8.1, 449.9, 7.5], [-4.7, 443.8, 9], [-1.3, 437.7, 7], [3.5, 429, 1.3],
      ] },
      { t: 'eau', nom: 'Bassin d’arrivée', v: 2.4, dec: 9, bassin: 7, pts: [[12.8, 412.4, 0.9], [19.6, 400.1, 0.9]] },
      { t: 'eau', nom: 'Canal du retour', bloc: 'Retour', decoupe: 2, v: 2.2, pts: [
        [26, 379, 0.9], [32, 369, 0.9], [41, 366, 0.9], [48, 372, 0.9], [51, 383, 1.2], [50.5, 397, 1.8], [48.5, 411, 2],
      ] },
    ],
  },

  // ---------------------------------------------------------------------------------- HOLLANDE ----
  {
    id: 'batavia',
    interieur: true,
    nom: 'Pirates en Batavia',
    nomCourt: 'Batavia',
    quartier: 'hollande',
    annee: 1987,
    reouverture: 2020,
    type: 'Dark ride en bateaux',
    constructeur: 'Mack Rides',
    propulsion: 'Courant dans le canal, un lift à bande',
    trains: 22,
    vehicule: 'bateau',
    placesParTrain: 16,
    capaciteHeure: 1800,
    hauteur: null,
    vitesse: null,
    longueur: 400,
    duree: '8 min',
    inversions: 0,
    harnais: false,
    demande: 1800,
    longueurTrain: 5.5,
    voitures: 1,
    couleur: '#8a5a34',
    rail: '#3f7f86',
    coteQuai: 1,
    gabarit: { l: 1.5, bas: -0.6, haut: 2.6 },
    frottement: 0.02,
    air: 0.0005,
    temps: { montee: 8, descente: 6 },
    resume: 'Bartholomeus van Robbemond cherche le Tigre de feu, la dague magique de Batavia. Vingt-deux bateaux se suivent '
      + 'dans la pénombre. Reconstruite après l’incendie de 2018, rouverte le 28 juillet 2020.',
    securite: [
      'Flux continu : les bateaux dérivent avec le courant, et une suite de blocs très courts les empêche de se rattraper.',
      'Pas de harnais : c’est la fermeture des barrières qui autorise le départ.',
      'Avec 22 bateaux dans le canal, un quai trop lent crée un bouchon qui remonte scène après scène.',
    ],
    depart: [-5.9, 227.3, 2],
    zones: [
      { t: 'gare', nom: 'Quai de Batavia', bloc: 'Quai', v: 1.4, pts: [[-7, 226.2, 2], [-12.5, 220.7, 2], [-13.7, 219.5, 2]] },
      { t: 'eau', nom: 'Village de pêcheurs', bloc: 'Village', decoupe: 7, v: 1.2, pts: [
        [-21.1, 212.8, 2], [-28.2, 204.3, 2], [-36.6, 197.3, 2], [-44.1, 189.1, 2], [-50.8, 185.9, 2], [-54.7, 189.8, 2], [-51.1, 196.2, 2], [-43.4, 202.6, 2],
      ] },
      { t: 'eau', nom: 'Temple caché', bloc: 'Temple', decoupe: 7, v: 1.2, pts: [
        [-37, 210.3, 2], [-28.5, 217.4, 2], [-22.1, 225.2, 2], [-20.7, 230.8, 2], [-25, 233.7, 2], [-30.6, 229.4, 2], [-37.7, 220.9, 2], [-46.2, 213.9, 2],
        [-53.6, 205.7, 2],
      ] },
      { t: 'eau', nom: 'Jungle et crocodiles', bloc: 'Jungle', decoupe: 6, v: 1.2, pts: [
        [-60.7, 200.1, 2], [-66.3, 200.1, 2], [-66.3, 205.7, 2], [-59.6, 213.2, 2], [-51.5, 219.2, 2], [-44.4, 227.7, 2], [-37.3, 234.7, 2],
      ] },
      { t: 'lift', nom: 'Lift à bande', bloc: 'Lift', decoupe: 2, v: 1.2, pts: [
        [-33.8, 241.1, 2], [-35.6, 245, 2.8], [-41.6, 243.2, 4], [-47.6, 237.9, 5.4], [-50.4, 235.1, 5.5],
      ] },
      { t: 'libre', nom: 'Chute devant le fort en feu', bloc: 'Fort', pts: [[-52.5, 233, 4.8], [-56.8, 228.7, 2.6]] },
      { t: 'eau', nom: 'Fort en feu', v: 1.6, dec: 4, pts: [[-60.7, 224.1, 2], [-64.2, 220.6, 2]] },
      { t: 'eau', nom: 'Remparts', bloc: 'Remparts', v: 1.2, pts: [[-70.2, 215.3, 2], [-75.5, 213.5, 2]] },
      { t: 'eau', nom: 'La prison', bloc: 'Prison', decoupe: 4, v: 1.2, pts: [[-78, 217.4, 2], [-73.4, 224.1, 2], [-66, 230.8, 2], [-59.3, 238.3, 2], [-51.8, 245, 2]] },
      { t: 'eau', nom: 'Restaurant Bamboe Baai', bloc: 'Bamboe Baai', decoupe: 8, v: 1.2, pts: [
        [-45.1, 252.4, 2], [-38.1, 256.6, 2], [-31, 253.8, 2], [-24.6, 246, 2], [-16.8, 239.7, 2], [-9.8, 238.3, 2], [-4.5, 235.1, 2], [-3.2, 231, 2],
        [-5.9, 227.3, 2],
      ] },
    ],
  },
];

export const trouver = (id) => ATTRACTIONS.find((a) => a.id === id);
