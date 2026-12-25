package fr.lanterne.tv;

import android.accessibilityservice.AccessibilityService;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ResolveInfo;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.accessibility.AccessibilityEvent;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Mode forcé, facultatif, pour les appareils qui imposent leur propre accueil :
 * ouvre Lanterne au démarrage, au bouton Accueil, et dès que l'accueil du
 * fabricant s'affiche. Seul le nom de l'écran ouvert est regardé ; rien n'est
 * enregistré ni envoyé.
 */
public final class HomeKeyService extends AccessibilityService {
    static volatile boolean on;
    /** Vrai après "Accueil d'origine" : l'utilisateur veut vraiment y aller. */
    static volatile boolean allowStock;
    private final Set<String> stockScreens = new HashSet<>(), stockPackages = new HashSet<>();

    /** Les autres accueils installés (sans l'écran de secours des réglages). */
    static List<ActivityInfo> stockHomes(Context c) {
        List<ActivityInfo> out = new ArrayList<>();
        for (ResolveInfo r : c.getPackageManager().queryIntentActivities(
                new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)) {
            String p = r.activityInfo.packageName;
            if (!p.equals(c.getPackageName()) && !p.equals("com.android.settings") && !p.equals("com.android.tv.settings"))
                out.add(r.activityInfo);
        }
        return out;
    }

    @Override protected void onServiceConnected() {
        on = true;
        for (ActivityInfo a : stockHomes(this)) {
            // l'écran d'accueil exact, pas toute l'appli : elle peut contenir
            // aussi les réglages d'image ou le choix de la source HDMI
            stockPackages.add(a.packageName);
            stockScreens.add(a.packageName + "/" + a.name);
            if (a.targetActivity != null) stockScreens.add(a.packageName + "/" + a.targetActivity);
        }
        if (SystemClock.elapsedRealtime() < 180_000) openHome();   // l'appareil vient de démarrer
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
                || e.getPackageName() == null || e.getClassName() == null) return;
        String p = e.getPackageName().toString();
        if (stockScreens.contains(p + "/" + e.getClassName())) {
            if (!allowStock) openHome();
        } else if (!stockPackages.contains(p) && !p.equals("com.android.systemui") && !p.equals("android")) {
            allowStock = false;   // une autre appli est ouverte : la permission s'arrête là
        }
    }

    @Override protected boolean onKeyEvent(KeyEvent e) {
        if (e.getKeyCode() != KeyEvent.KEYCODE_HOME) return false;
        if (e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled()) openHome();
        return true;
    }

    private void openHome() {
        allowStock = false;
        startActivity(new Intent(this, HomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    @Override public void onInterrupt() { }
    @Override public void onDestroy() { on = false; super.onDestroy(); }
}
