# Lanterne

Écran d'accueil Android pour petits vidéoprojecteurs, pensé pour la télécommande. Codé pour un Wowlink W210.

![Accueil](images/accueil.png)

- Vos applis, des raccourcis (Wi-Fi, Bluetooth, partage d'écran, son...) et toutes les applis installées
- Icônes rondes, façon téléphone Pixel
- Un fond animé qui prend les couleurs de l'appli sélectionnée
- Maintenir OK sur une appli : la ranger, la déplacer, la désinstaller
- L'accueil d'origine reste accessible dans les raccourcis
- APK d'environ 50 Ko, sans publicité ni accès à Internet

Ce n'est pas un système complet : Lanterne remplace l'écran d'accueil, Android reste en dessous. Rien n'est effacé.

## Installer
1. Dans le navigateur du projecteur, ou avec une clé USB, récupérer
   [lanterne.apk](https://github.com/chris2126021260-boop/projets/releases/download/lanterne/lanterne.apk).
2. Ouvrir le fichier et autoriser l'installation depuis cette source.
3. Ouvrir Lanterne, puis **Mettre Lanterne en accueil** > **Choisir comme accueil**.

### Si l'ancien écran revient au démarrage
Certains appareils imposent leur accueil. Ouvrir **Mettre Lanterne en accueil** > **Forcer Lanterne**, puis,
dans Accessibilité, activer « Lanterne : forcer l'accueil ». Ce service ouvre Lanterne au démarrage et à la
place de l'accueil du fabricant. Il regarde seulement quel écran s'ouvre et le bouton Accueil ; il n'enregistre
et n'envoie rien. Vérifié sur émulateur Android TV 11, redémarrage compris.

### Revenir en arrière
Désinstaller Lanterne : l'accueil d'origine revient.

## Compiler
Le projet est dans `android/`. GitHub Actions compile l'APK et l'essaie sur un émulateur Android TV 11 à chaque changement.
La clé de signature `lanterne-debug.keystore` est une clé de test publique : n'installer que les APK de ce dépôt, et utiliser sa propre clé pour distribuer l'appli.

## Licence
MIT (fichier `LICENSE` à la racine).
