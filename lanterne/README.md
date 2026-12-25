# Lanterne

Écran d'accueil Android pour petits vidéoprojecteurs, pensé pour la télécommande. Codé pour un Wowlink W210.

![Accueil](images/accueil.png)

- Vos applis, des raccourcis (Wi-Fi, Bluetooth, partage d'écran, son...) et toutes les applis installées
- Icônes rondes sur fond sombre, avec le logo détouré qui dépasse du rond
- Le logo de l'appli choisie en grand, dans un décor à ses couleurs
- Un fond animé qui prend les couleurs de l'appli sélectionnée
- Maintenir OK sur une appli : la ranger, la déplacer, la désinstaller
- Des réglages en plein écran : Wi-Fi, son, couleurs, applis, stockage, appareil
- Six ambiances de couleurs, trois intensités, fond animé ou fixe
- L'accueil d'origine reste accessible dans les raccourcis
- APK léger (moins de 100 Ko), sans publicité ni accès à Internet

![Réglages](images/reglages.png)

![Couleurs](images/couleurs.png)

Le choix du réseau Wi-Fi, l'association Bluetooth et les réglages d'image restent ceux du fabricant : Android les réserve au système.

Ce n'est pas un système complet : Lanterne remplace l'écran d'accueil, Android reste en dessous. Rien n'est effacé.

## Installer
1. Dans le navigateur du projecteur, ou avec une clé USB, récupérer
   [lanterne.apk](https://github.com/chris2126021260-boop/projets/releases/download/lanterne/lanterne.apk).
2. Ouvrir le fichier et autoriser l'installation depuis cette source.
3. Ouvrir Lanterne, puis **Mettre Lanterne en accueil** > **Choisir Lanterne**.

### Si l'ancien écran revient au démarrage
Activer **Réglages** > **Écran d'accueil** > **Ouvrir au démarrage**, puis autoriser Lanterne à s'afficher
par-dessus les autres applis. Lanterne s'ouvre alors toute seule à la fin du démarrage ; l'écran du fabricant peut
apparaître quelques secondes avant. Méthode testée sur l'émulateur Android TV 11, pas encore sur le Wowlink W210.

Sinon, appuyer sur le bouton Accueil de la télécommande ouvre Lanterne. Sur certains appareils, le **Mode forcé**
(**Réglages** > **Écran d'accueil**) l'ouvre aussi à l'allumage, grâce à un service d'accessibilité qui regarde
seulement quel écran s'ouvre et le bouton Accueil ; il n'enregistre et n'envoie rien. Il fonctionne sur
l'émulateur Android TV 11, mais le Wowlink W210 le désactive tout seul.

### Revenir en arrière
Désinstaller Lanterne : l'accueil d'origine revient.

## Compiler
Le projet est dans `android/`. GitHub Actions compile l'APK à chaque changement ; sur les branches d'essai, il le teste aussi sur un émulateur Android TV 11.
La clé de signature `lanterne-debug.keystore` est une clé de test publique : n'installer que les APK de ce dépôt, et utiliser sa propre clé pour distribuer l'appli.

## Licence
MIT (fichier `LICENSE` à la racine).
