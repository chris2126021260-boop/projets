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
    Bitmap logo;               // le logo seul, avec son ombre
    int discA, discB;          // dégradé du rond
    Bitmap icon;               // déjà découpée en rond
    int iconRes;               // pour un raccourci
    int color = 0xFFFFA63D;    // teinte vive pour le fond et le halo
}
