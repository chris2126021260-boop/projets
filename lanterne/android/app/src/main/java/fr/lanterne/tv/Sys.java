package fr.lanterne.tv;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.provider.Settings;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;

/** Les pages du système, dont l'adresse change d'un fabricant à l'autre. */
final class Sys {
    /** Android TV répond à certaines demandes par une page vide : elles ne comptent pas. */
    static boolean works(Context c, Intent i) {
        ResolveInfo r = c.getPackageManager().resolveActivity(i, 0);
        return r != null && r.activityInfo != null && r.activityInfo.exported
                && !r.activityInfo.packageName.contains("frameworkpackagestubs");
    }

    static boolean start(Activity a, Intent i) {
        try {
            a.startActivity(i);
            return true;
        } catch (RuntimeException x) {   // absent ou interdit sur cet appareil
            return false;
        }
    }

    static void no(Context c) {
        Toast.makeText(c, "Impossible à ouvrir sur cet appareil", Toast.LENGTH_SHORT).show();
    }

    /** Une page de l'accueil du fabricant dont le nom contient ce mot, ou null. */
    static Intent stockPage(Context c, String word) {
        ActivityInfo best = null;
        for (ActivityInfo home : HomeKeyService.stockHomes(c)) {
            try {
                ActivityInfo[] all = c.getPackageManager().getPackageInfo(home.packageName, PackageManager.GET_ACTIVITIES).activities;
                if (all != null) for (ActivityInfo a : all) {
                    String n = a.name.substring(a.name.lastIndexOf('.') + 1);
                    if (a.exported && a.permission == null && n.contains(word)
                            && (best == null || a.name.length() < best.name.length())) best = a;
                }
            } catch (PackageManager.NameNotFoundException | RuntimeException ignored) { }
        }
        return best == null ? null : new Intent().setComponent(new ComponentName(best.packageName, best.name));
    }

    /** Les réglages complets : on essaie chaque porte jusqu'à ce qu'une s'ouvre. */
    static void settings(Activity a) {
        List<Intent> doors = new ArrayList<>();
        Intent main = new Intent(Settings.ACTION_SETTINGS);
        if (works(a, main)) doors.add(main);
        doors.add(stockPage(a, "Setting"));
        doors.add(new Intent().setClassName("com.android.tv.settings", "com.android.tv.settings.MainSettings"));
        doors.add(new Intent().setClassName("com.android.settings", "com.android.settings.Settings"));
        for (Intent i : doors) if (i != null && start(a, i)) return;
        no(a);
    }

    static void page(Activity a, String action) {
        Intent i = new Intent(action);
        if (!works(a, i) || !start(a, i)) settings(a);
    }
}
