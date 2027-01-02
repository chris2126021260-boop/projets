# Plein Ciel

Simulateur de vol pour téléphone Android, jouable aussi dans un navigateur. Il marche sans connexion.

- 85 avions : toutes les familles d'avions de transport Airbus (A220 à A400M, A380 et Beluga compris) et Boeing (377 à 787, 747, 777X, C-17 et B-52).
- 30 084 aéroports et 35 466 pistes, avec relief et images satellite du monde entier. Dix ont plus de détail : Paris-CDG, Nice, Toulouse, Innsbruck, Londres-Heathrow, New York-JFK, Seattle, Dubaï, Hong Kong et Saint-Martin.
- 1 252 compagnies, avec leurs noms et leurs couleurs. Les dessins de dérive sont originaux ; ce ne sont pas les logos officiels.
- Voix du poste de pilotage : STALL, SINK RATE, PULL UP, TOO LOW GEAR, MINIMUMS, 100, 50, RETARD…
- Écrans PFD, ND, moteurs et systèmes, dans le style Airbus ou Boeing.
- Balade à pied ou en voiture : rues, bâtiments et relief réels de La Réunion, de Maurice et du Haut-Rhin, et intérieur des terminaux partout dans le monde.
- Train, volets, aérofreins, inverseurs, ILS, pilote automatique, atterrissage automatique, pannes, météo, nuit, atterrissage d'urgence au plus près (eau, champ ou piste), évacuation, et un personnage à contrôler à pied.

## Installer sur Android

Télécharge `plein-ciel.apk` (environ 1,6 Go) dans la [page des versions](https://github.com/chris2126021260-boop/projets/releases/tag/plein-ciel), ouvre-le et accepte l'installation. Il faut Android 8.1 ou plus récent.

## Jouer dans un navigateur

```sh
cd simu-avion/outils
pip install -r requirements.txt
python monde.py && python grands.py   # relief et images du monde, environ 1 Go, plusieurs heures
python villes.py                      # facultatif : rues et bâtiments des trois régions
python terrains.py reunion && python terrains.py hautrhin      # facultatif : murs, portails, arbres et relief fin
python photos.py reunion 0/1 && python photos.py hautrhin 0/1   # facultatif : leurs photos aériennes, environ 400 Mo
python paquets.py ../jeu/donnees/paquets   # facultatif : version en ligne allégée
cd ../jeu && python -m http.server
```

Puis ouvre `http://localhost:8000`.

## Jouer sur la télé

La télé montre le jeu sans les touches. Le téléphone devient la télécommande : joysticks, gaz, boutons, menus, marche à pied. Les deux appareils doivent être sur le même Wi-Fi ; Internet n'est pas utilisé.

- **Vidéoprojecteur ou télé, rien à installer (1 Go de RAM suffit)** : dans Plein Ciel sur le téléphone, touche « Télé, projecteur ». Une adresse s'affiche, par exemple `192.168.1.20:8080` : tape-la dans le navigateur du projecteur. Le jeu s'y affiche sans les boutons ; appuie sur OK pour le son et le plein écran. Le téléphone calcule le jeu et envoie l'image et le son par le Wi-Fi. Ce n'est pas une copie de l'écran du téléphone. Si la liaison est lente, la qualité baisse toute seule pour garder l'image en direct. Le menu du téléphone montre le retard mesuré. Si la page se ferme, le jeu se met en pause ; rouvre-la et la partie reprend.
- **Si ce navigateur est trop ancien pour la vidéo** : ajoute `/e` à l'adresse pour installer « Plein Ciel Écran », une application minuscule, puis vise son QR code avec le téléphone.
- **Câble HDMI ou Miracast** : « Télé, projecteur », puis « Choisir l'écran ». Le jeu s'y affiche aussi sans les boutons.
- **Télé Android, Google TV ou Fire TV** : installe la même application sur la télé et ouvre-la. Elle affiche un QR code. Vise-le avec l'appareil photo du téléphone : la télécommande s'ouvre dans le navigateur, rien à installer (iPhone compris).
- **Autre télé, ou ordinateur branché à la télé** : dans l'application du téléphone, touche « Télé, projecteur », puis tape l'adresse affichée suivie de `/3d` dans son navigateur : c'est lui qui fait alors tourner le jeu. Le navigateur doit savoir afficher la 3D (WebGL 2), ce que beaucoup de télés ne font pas ou font lentement.

Pour installer l'application sur la télé sans clé USB : « Télé, projecteur » sur le téléphone, puis ouvre sur la télé l'adresse affichée suivie de `/appli`.

Si le téléphone se coupe, le jeu se met en pause et le QR code revient. Le code change à chaque ouverture du jeu, et une télécommande sans le bon code est refusée. Le serveur ne tourne que pendant le mode télé.

## Se balader

Onglet « Balade » du menu : choisis un lieu, cherche une rue ou une adresse avec son numéro (« 12 rue de Paris, Saint-Denis » : tu arrives devant la maison, avec un repère au-dessus), colle une position « latitude, longitude », ou entre dans le terminal de l'aéroport choisi. À côté d'une maison, « Modifier la maison » (bouton MAISON, ou menu pause) règle ses fenêtres, sa porte, sa terrasse, son toit, ses couleurs, son portail (à barreaux, plein, ou grand portail coulissant en tôle) et ses portillons ; les réglages restent sur l'appareil. Les portails s'ouvrent quand on approche, à pied ou en voiture. Le bouton VOITURE en fait venir une ; on peut aussi monter dans une voiture garée. Devant une porte d'embarquement, EMBARQUER lance le vol.

Pour ménager le téléphone, la balade tourne à 30 images par seconde (réglable : « Images par seconde »), et le jeu allège tout seul l'image puis la distance de vue quand il peine ou que la mémoire manque. S'il a quand même été arrêté, il propose au retour de reprendre la balade au même endroit.

L'emplacement, la forme au sol et le nom des rues viennent des cartes. Les hauteurs sont mesurées quand la source les donne, estimées sinon. La couleur des murs est relevée sur des photos de rue libres là où il en existe (surtout le long des grandes rues de La Réunion et du Haut-Rhin) ; ailleurs, les murs restent dans des tons neutres plutôt que d'inventer une couleur. Les fenêtres et les détails sont dessinés, ce ne sont pas des photos. L'intérieur des terminaux suit leur contour réel, mais son aménagement est imaginé.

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
| Temps ×1 à ×300 | X | Accélérer le temps en vol |
| DÉCOLLAGE, ATTERRISSAGE auto, SE GARER | H, J | Vol et roulage automatiques |
| DÉCOLLAGE, ATTERRISSAGE assisté | U | Tu pilotes, le jeu gère le reste |
| ÉVACUER L'AVION | | Évacuation, à l'arrêt au sol ou après un amerrissage |

Pose le pouce sur le joystick : son socle reste en place tant que le doigt est dedans, puis le suit au-delà. Partout ailleurs, le doigt tourne la caméra. La réponse des commandes (douce, normale, vive) se règle dans le menu pause. Le jeu s'affiche toujours en largeur. Un réglage permet de tout piloter avec un seul joystick. Les instruments complets sont dans la vue cockpit.

**Premier atterrissage :** choisis « En approche, 25 km », puis « Voler » et « ATTERRISSAGE AUTO ». Pour te poser toi-même, choisis « En finale ».

## Vol automatique

- **DÉCOLLAGE AUTO** (touche H) : volets, gaz, rotation, train et volets rentrés, puis montée. Depuis une porte, l'avion est d'abord amené au début de la piste. Le frein ou les gaz arrêtent le décollage.
- **ATTERRISSAGE AUTO** (touche H) : choisit la piste, contourne le relief, sort volets et train, se pose et freine. Avec une destination choisie dans le menu pause, l'avion y va et s'y pose. Si le relief bloque, il s'approche, cherche encore, puis rejoint l'aéroport suivant s'il n'y a pas d'approche sûre.
- **DÉCOLLAGE ASSISTÉ, ATTERRISSAGE ASSISTÉ** (touche U) : tu gardes les joysticks, le jeu règle les gaz, le train, les volets, les aérofreins, les inverseurs et les freins. À l'atterrissage, pilote vers le rond vert : il montre le chemin jusqu'à la piste. Si l'approche est ratée, le jeu remet les gaz et prépare un nouvel essai. ARRÊTER rend toutes les commandes.
- **SE GARER** (touche J), après l'atterrissage : l'avion roule par les voies de circulation jusqu'à une porte. « Passer » l'y amène tout de suite.

- **Temps ×1** (touche X), en vol : ×2, ×4, ×8, ×20, ×40, ×80 puis ×300 (Paris–New York en 80 secondes environ). Il garde la vitesse choisie pendant toute l'approche et redevient normal quand l'avion est aligné sur la piste (ou l'endroit choisi en urgence), à 200 m du sol. Avant cela, il attend seulement une carte pas encore chargée ou le calcul d'un chemin, une seconde ou deux ; le bouton montre alors ×1 à côté. Bouger un joystick coupe le pilote automatique et l'accélération. Le soleil suit l'heure du vol.

Avant de se poser, il compare toutes les approches possibles vers les pistes proches (directe, en S, virage court, petit tour), puis vole les plus courtes « en imagination » avec un double de l'avion : même poids, même vitesse, même vent, même relief, mêmes alarmes. Il garde la première qui se pose bien sans alarme. Tout se calcule sur le téléphone, sans Internet : c'est une recherche par simulation, pas un réseau de neurones.

Le calcul tourne à part (`js/tete.js`), sans ralentir l'image. L'approche choisie est revérifiée avec plus de vent, puis toutes les 12 secondes pendant le vol. Sans aucun moteur, il calcule un vol plané, avec des spirales s'il est trop haut, vers une piste, un champ ou l'eau. Si l'avion est sur le dos ou en piqué, il le redresse d'abord. Si le carburant ne suffit pas, il prévoit une escale.

En mode assisté, lâcher le joystick suffit pour que l'avion suive doucement le chemin et arrondisse. L'assistance choisit un chemin assez long pour perdre sa hauteur et sa vitesse, et remonte l'avion si une montagne arrive.

Le pilote automatique surveille son plan : trop haut, trop vite, mal aligné, piste dépassée ou trop courte devant, il remet les gaz, dit pourquoi et prépare un nouvel atterrissage. Sans place à portée, il monte, s'éloigne et continue de chercher. En cas de panne, si le joueur ne réagit pas en 9 secondes, il choisit un endroit et s'y pose.

Bouger un joystick rend toujours la main.

## Atterrissage d'urgence au plus près

Choisis une panne dans « Conditions », ou coupe un moteur dans le menu pause. Dès qu'il y a un problème en vol (panne, feu, carburant presque vide), le jeu cherche dans toutes les directions l'endroit le plus proche : l'eau, un champ plat sans maison ni arbre, ou une piste. Il le marque en orange. « Y aller » confie l'avion au pilote automatique, qui règle aussi les volets et le train ; « Autre endroit » passe au suivant. Cela marche aussi sans aucun moteur, en planant, et sans panne depuis le menu pause.

L'avion flotte et glisse sur l'eau : pose-le train rentré, doucement et bien à plat. S'il touche trop fort, c'est l'accident. Sur la terre, si le contact est trop fort, le train casse et l'avion glisse sur le ventre.

## À pied

Une fois l'avion arrêté, « Sortir à pied » fait descendre le commandant de bord : par un escalier après un atterrissage normal, par un toboggan ou un radeau après une urgence. Joystick gauche pour marcher (à fond pour courir), un doigt ailleurs pour regarder, « Sauter » ; au clavier, flèches ou ZQSD, Maj, Espace, E pour remonter à bord. Il nage dans l'eau, peut monter sur l'aile et éclaire devant lui la nuit. Près de l'escalier, « Remonter à bord » permet de repartir.

## Évacuation

Le signal sonne, l'équipage donne ses consignes, les portes s'ouvrent et les toboggans se gonflent, sur les deux ponts pour l'A380 et le 747. Chaque porte a son toboggan ; aux portes situées au-dessus de l'aile, on marche sur l'aile et on glisse derrière. Chaque passager glisse puis court au point de rassemblement, et les pompiers arrivent. Si un moteur brûle, personne ne sort de ce côté. Après un amerrissage, les passagers montent sur les radeaux et sur les ailes.

## Aéroports

Les 30 084 aéroports sont dans le jeu. Terminaux, hangars, portes et voies viennent d'OpenStreetMap : 4 104 aéroports ont un terminal, avec son nom quand il est connu. La tour de contrôle est à sa vraie place quand la carte la donne ; sinon elle est posée près du terminal.

## Alarmes

Chaque avion n'a que les alarmes de son modèle réel, avec les vrais seuils de l'alarme de proximité du sol.

- **Airbus à commandes électriques :** en loi normale, l'avion ne peut pas décrocher et STALL ne sonne pas. En loi alternée (Réglages), elle peut sonner.
- **Boeing :** le décrochage fait vibrer le manche, sans voix.
- **Répétition :** une voix se dit une fois, puis se tait tant que la situation ne s'aggrave pas. PULL UP, STALL et RETARD se répètent.
- **« Butter landing ! » :** une voix le dit quand les roues touchent la piste à moins de 0,6 m/s (environ 120 pieds par minute), sans rebond. Ce n'est pas une alarme réelle, juste un clin d'œil.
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
- Rues et bâtiments de La Réunion et du Haut-Rhin, relief fin et photos aériennes : IGN (BD TOPO, RGE ALTI, LiDAR HD, BD ORTHO), Licence Ouverte 2.0.
- Limites des terrains à La Réunion et dans le Haut-Rhin : cadastre (Parcellaire Express, IGN et DGFiP), Licence Ouverte 2.0. Les murs suivent ces limites ; la place exacte et le modèle des portails sont estimés.
- Couleur des façades : relevée sur les photos de rue de [Panoramax](https://panoramax.fr) (IGN et contributeurs), Licence Ouverte 2.0 et CC BY-SA 4.0. Aucune photo n'est reprise dans le jeu.
- Hauteur des bâtiments à Maurice : Google Open Buildings 2.5D Temporal, CC BY 4.0.
- Compagnies : [OpenFlights](https://openflights.org/data), ODbL.
- Voix : modèle [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0.
- Rendu : [three.js](https://threejs.org), MIT.

Projet amateur, sans lien avec Airbus, Boeing ni les compagnies citées. Les marques appartiennent à leurs propriétaires.
