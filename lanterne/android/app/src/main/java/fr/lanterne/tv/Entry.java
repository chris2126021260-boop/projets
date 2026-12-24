package fr.lanterne.tv;

import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Bitmap;

/** Une appli ou un raccourci affichable à l'accueil. */
final class Entry {
    String key, label, detail;
    Intent intent;
    ComponentName component;   // null pour un raccourci
    boolean system;
    Bitmap banner, icon;       // un seul des deux pour une appli
    int iconRes;               // pour un raccourci
    int color = 0xFF5A4020;    // teinte sombre pour le fond
}
