# Lanterne

Écran d'accueil Android pour petits vidéoprojecteurs, pensé pour la télécommande. Codé pour un Wowlink W210.

![Accueil](images/accueil.png)

- Les applis en grille 3x3, page par page, avec des icônes en relief
- À droite, le logo de l'appli choisie en grand et en 3D : il se retourne quand on change d'appli et suit la souris
- Une barre de raccourcis : réglages, couleurs, Wi-Fi, son, applis, accueil d'origine
- Maintenir OK (ou le clic) sur une appli : la mettre en premier, la déplacer, la désinstaller
- Des réglages en plein écran : Wi-Fi, son, couleurs, applis, stockage, appareil
- Six ambiances de couleurs, trois intensités, fond animé ou fixe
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
Appuyer sur le bouton Accueil de la télécommande ouvre Lanterne. Sur certains appareils, le **Mode forcé**
(**Réglages** > **Écran d'accueil**) l'ouvre aussi à l'allumage, grâce à un service d'accessibilité qui regarde
seulement quel écran s'ouvre et le bouton Accueil ; il n'enregistre et n'envoie rien. Il fonctionne sur
l'émulateur Android TV 11, mais le Wowlink W210 le désactive tout seul.

### Revenir en arrière
Désinstaller Lanterne : l'accueil d'origine revient.

## Compiler
Le projet est dans `android/`. GitHub Actions compile l'APK et l'essaie sur un émulateur Android TV 11 à chaque changement.
La clé de signature `lanterne-debug.keystore` est une clé de test publique : n'installer que les APK de ce dépôt, et utiliser sa propre clé pour distribuer l'appli.

## Licence
MIT (fichier `LICENSE` à la racine).
