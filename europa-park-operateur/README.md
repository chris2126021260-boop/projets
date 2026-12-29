# Europa-Park Operator Simulator

Prends le poste d'opérateur de dix grandes attractions d'Europa-Park, ou monte à bord en 3D. Sans pub, sans pop-up, sans connexion.

![Cabine de Voltron Nevera](images/cabine.jpg)
![À bord de Silver Star](images/bord.jpg)

| Plan du parc | Entrée d'une station | Imprévu à gérer |
|---|---|---|
| ![Plan](images/plan.jpg) | ![Station](images/quai.jpg) | ![Imprévu](images/imprevu.jpg) |

## Dans la cabine
Barrières, harnais, départ, arrêt d'urgence, reset. Les trains suivent de vraies règles de blocs : deux trains ne peuvent jamais se trouver dans le même. Forcer un départ sur un bloc occupé déclenche un arrêt de sécurité.

Cinq caméras 3D : quai, circuit, train suivi, à bord, et le lieu de l'incident.

Six imprévus arrivent en cours de poste. Il faut les repérer et appeler la bonne équipe par radio :

| Imprévu | À faire |
|---|---|
| Visiteur dans la zone interdite | Arrêt d'urgence, puis Sécurité |
| Malaise à quai | Retenir le train, Secours |
| Sac tombé sur la voie | Technique ; le bloc reste fermé |
| Panne du lift ou du lancement | Technique, puis reset |
| Siège sale | Nettoyage |
| Orage | Annonce, puis attendre |

Ils se coupent dans les Réglages.

## En visiteur
« Monter à bord » : à pied jusqu'au quai, choix du rang, puis le tour entier en vue du siège ou en vue extérieure. Glisser le doigt pour tourner la tête.

## Les attractions
| Attraction | Trains ou bateaux |
|---|---|
| Voltron Nevera | 7 |
| Silver Star | 3 |
| Blue Fire | 5 |
| Wodan | 3 |
| Eurosat CanCan | 7 |
| Arthur | 6 |
| Euro-Mir | 9 |
| Poseidon | 6 |
| Atlantica SuperSplash | 6 |
| Pirates en Batavia | 22 |

Les sources publiques donnent plus de véhicules pour Arthur (7 à 9) et Poseidon (20). Blue Fire tourne avec 4 trains et 1 en réserve.

### Ce qui est réel, ce qui est reconstitué
- **Réel** : le plan du parc (bâtiments, chemins, lacs), l'emprise des circuits au sol, les nombres de trains, les hauteurs, les vitesses, l'ordre des figures.
- **Reconstitué** d'après des photos et des vidéos filmées à bord : le détail des hauteurs, les façades, les scènes, les trains. Le parcours intérieur d'Eurosat et de Pirates en Batavia n'est cartographié nulle part ; celui de Voltron ne l'est que grossièrement.

Un contrôle automatique construit les dix mondes 3D et refuse le moindre poteau, rail ou décor dans le passage d'un train.

## Modifier
- `jeu/js/donnees/attractions.js` : trains, blocs, vitesses, tracés. Tout est expliqué en tête du fichier.
- `jeu/js/donnees/plan-parc.js` : plan réel du parc.
- `jeu/js/donnees/parc.js` : quartiers.
- `jeu/js/vue/trois/decors/` : le décor de chaque attraction, un fichier par attraction.
- `jeu/js/moteur/` : simulation, sans aucun affichage.
- `jeu/js/vue/` : écrans ; `jeu/js/vue/trois/` : la 3D.

```
npm run jouer      # http://localhost:8000
npm test           # règles de blocs, urgence, imprévus, passage des trains
npm run verifier   # contrôle des données après une modification
```

## Application Android
Le projet est dans `android/`. GitHub Actions lance les tests et compile un APK à chaque changement :
onglet **Actions** > dernier lancement > **operateur-apk**. Android 8 ou plus récent.

## Crédits
Jeu de fan, sans lien avec Europa-Park ni Mack Rides. Aucun logo, son ou plan officiel n'est repris. Les noms appartiennent à leurs propriétaires.

- Plan et tracés au sol : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright), via [Overture Maps](https://overturemaps.org). Les données qui en sont tirées (`plan-parc.js` et les tracés d'`attractions.js`) sont sous licence [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)
- 3D : [three.js](https://threejs.org), licence MIT (`jeu/lib/LICENCE-three.txt`)
- Polices : licence OFL (`jeu/polices/OFL.txt`)
- Chiffres : Mack Rides, europapark.de, Wikipédia, RCDB, coaster.cloud
