# Plein Ciel

Simulateur de vol pour téléphone Android, jouable aussi dans un navigateur. Il marche sans connexion.

- 85 avions : toutes les familles d'avions de transport Airbus (A220 à A400M, A380 et Beluga compris) et Boeing (377 à 787, 747, 777X, C-17 et B-52).
- 30 084 aéroports et 35 466 pistes, avec relief et images satellite du monde entier. Dix ont plus de détail : Paris-CDG, Nice, Toulouse, Innsbruck, Londres-Heathrow, New York-JFK, Seattle, Dubaï, Hong Kong et Saint-Martin.
- 1 252 compagnies, avec leurs noms et leurs couleurs. Les dessins de dérive sont originaux ; ce ne sont pas les logos officiels.
- Voix du poste de pilotage : STALL, SINK RATE, PULL UP, TOO LOW GEAR, MINIMUMS, 100, 50, RETARD…
- Écrans PFD, ND, moteurs et systèmes, dans le style Airbus ou Boeing.
- Train, volets, aérofreins, inverseurs, ILS, pilote automatique, atterrissage automatique, pannes, météo, nuit, atterrissage dans un champ et évacuation.

## Installer sur Android

Télécharge `plein-ciel.apk` (environ 1 Go) dans la [page des versions](https://github.com/chris2126021260-boop/projets/releases/tag/plein-ciel), ouvre-le et accepte l'installation. Il faut Android 8.1 ou plus récent.

## Jouer dans un navigateur

```sh
cd simu-avion/outils
pip install -r requirements.txt
python monde.py && python grands.py   # relief et images du monde, environ 1 Go, plusieurs heures
python paquets.py ../jeu/donnees/paquets   # facultatif : version en ligne allégée
cd ../jeu && python -m http.server
```

Puis ouvre `http://localhost:8000`.

## Commandes

| Au doigt | Au clavier | Effet |
|---|---|---|
| Joystick gauche | Flèches haut et bas | Monter, descendre (au clavier, flèche bas pour monter ; sens réaliste au doigt dans les réglages) |
| Joystick droit | Flèches gauche et droite | Tourner, en vol comme au sol |
| | Q, E | Palonnier |
| Manette en haut à droite | Page haut, Page bas | Gaz ; tout en bas, inverseurs (R au clavier) |
| VOLET − et + | V, F | Volets |
| TRAIN | G | Train d'atterrissage |
| AÉROF. | / | Aérofreins : armer, puis sortir |
| FREIN, PARC | B, Espace | Freins, frein de parc |
| Pilote auto | Z, T, I, N | Pilote auto, automanette, approche, navigation |
| Vue, glisser, pincer | C | Changer de vue, regarder autour, zoomer |
| Recentrer, ou deux touches rapides | | Remettre la caméra derrière l'avion |
| ÉVACUER L'AVION | | Évacuation, à l'arrêt au sol ou après un amerrissage |

Pose le pouce sur le joystick : son socle reste en place tant que le doigt est dedans, puis le suit au-delà. Partout ailleurs, le doigt tourne la caméra. La réponse des commandes (douce, normale, vive) se règle dans le menu pause. Le jeu s'affiche toujours en largeur. Un réglage permet de tout piloter avec un seul joystick. Les instruments complets sont dans la vue cockpit.

**Premier atterrissage :** choisis « En approche, 25 km », puis « Voler ». Le pilote automatique capte la piste et se pose ; sors les volets et le train en chemin. Pour te poser toi-même, choisis « En finale ».

## Panne moteur et atterrissage dans un champ

Choisis une panne dans « Conditions », ou coupe un moteur dans le menu pause. Un bouton rouge propose alors de se poser dans un champ : le jeu cherche un terrain plat sans maison, arbre ni eau, le marque en orange et guide l'avion comme vers une piste. Le pilote automatique sait s'y poser. Le même bouton est dans le menu pause, sans panne. Si le contact est trop fort, le train casse et l'avion glisse sur le ventre.

## Évacuation

Le signal sonne, l'équipage donne ses consignes, les portes s'ouvrent et les toboggans se gonflent, sur les deux ponts pour l'A380 et le 747. Chaque passager glisse puis court au point de rassemblement, et les pompiers arrivent. Si un moteur brûle, personne ne sort de ce côté. Après un amerrissage, les passagers montent sur les radeaux et sur les ailes.

## Aéroports

Les 30 084 aéroports sont dans le jeu. Terminaux, hangars, portes et voies viennent d'OpenStreetMap : 4 104 aéroports ont un terminal, avec son nom quand il est connu. La tour de contrôle est à sa vraie place quand la carte la donne ; sinon elle est posée près du terminal.

## Alarmes

Chaque avion n'a que les alarmes de son modèle réel, avec les vrais seuils de l'alarme de proximité du sol.

- **Airbus à commandes électriques :** en loi normale, l'avion ne peut pas décrocher et STALL ne sonne pas. En loi alternée (Réglages), elle peut sonner.
- **Boeing :** le décrochage fait vibrer le manche, sans voix.
- **Répétition :** une voix se dit une fois, puis se tait tant que la situation ne s'aggrave pas. PULL UP, STALL et RETARD se répètent.
- **Sonnerie rouge :** toucher l'alarme à l'écran la coupe pour un feu moteur ou une erreur de configuration.
- **Écouter les alarmes :** toutes sont dans Réglages.

Les voix sont de synthèse et les sonneries recréées : aucun enregistrement d'Airbus ou de Boeing n'est inclus. Les seuils et la liste ont été vérifiés avec le projet libre [FlyByWire](https://github.com/flybywiresim/aircraft), sans reprendre son code.

## Limites

- Les chasseurs, les hélicoptères et les avions Boeing d'avant 1947 n'y sont pas.
- Les vieux avions ont un cockpit à écrans, alors que les vrais avaient des cadrans.
- Loin des grands aéroports, les villes sont inventées à partir de la carte d'occupation du sol.
- Les performances sont calculées à partir des dimensions publiques. Ce n'est pas un outil d'entraînement ni de navigation.

## Sources et licences

Code sous licence MIT. Données et composants :

- Images et occupation du sol : ESA WorldCover 2021, CC BY 4.0, contient des données Copernicus Sentinel modifiées.
- Relief : [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen ; SRTM, GMTED2010, ETOPO1 et autres).
- Aéroports et pistes : [OurAirports](https://ourairports.com/data/), domaine public.
- Voies de circulation et bâtiments : © les contributeurs d'OpenStreetMap et Overture Maps Foundation, ODbL.
- Compagnies : [OpenFlights](https://openflights.org/data), ODbL.
- Voix : modèle [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0.
- Rendu : [three.js](https://threejs.org), MIT.

Projet amateur, sans lien avec Airbus, Boeing ni les compagnies citées. Les marques appartiennent à leurs propriétaires.
