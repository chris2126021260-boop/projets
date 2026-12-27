# Couleur des façades

Relève la vraie couleur des maisons sur les photos de rue libres de [Panoramax](https://panoramax.fr) et écrit `jeu/donnees/facades.bin`.
Il faut d'abord les villes (`outils/villes.py`). Dans un dossier de travail vide, pour chaque zone (`reunion`, `hautrhin`, `maurice`) :

1. `inventaire.py ZONE` : liste des photos disponibles ;
2. `photos.py` : position et cap de chaque photo ;
3. `choix.py ZONE` : pour chaque maison, deux photos à 360° qui voient une façade sans bâtiment devant ;
4. `releve.py ZONE PART NB` : sépare mur, clôture, végétation et ciel (modèle [DeepLab v3 MobileNet v2 Cityscapes](https://storage.googleapis.com/download.tensorflow.org/models/deeplabv3_mnv2_cityscapes_train_2018_02_05.tar.gz), à extraire dans `mod/`) et garde la teinte dominante du mur ;
5. `bilan.py` : palette de 156 teintes et fichier du jeu.

Aucune photo n'est gardée : seulement une teinte par maison. Dépendances : numpy, pillow, requests, shapely, tensorflow-cpu.
