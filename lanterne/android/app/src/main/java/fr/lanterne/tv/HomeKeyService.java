package fr.lanterne.tv;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.accessibility.AccessibilityEvent;

/**
 * Secours facultatif, pour les appareils qui imposent leur propre accueil :
 * ouvre Lanterne au bouton Accueil et au démarrage. Aucune autre touche n'est
 * modifiée, et rien n'est lu, enregistré ni envoyé.
 */
public final class HomeKeyService extends AccessibilityService {
    static volatile boolean on;

    @Override protected void onServiceConnected() {
        on = true;
        if (SystemClock.elapsedRealtime() < 180_000) openHome();   // l'appareil vient de démarrer
    }

    @Override protected boolean onKeyEvent(KeyEvent e) {
        if (e.getKeyCode() != KeyEvent.KEYCODE_HOME) return false;
        if (e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled()) {
            android.util.Log.i("Lanterne", "bouton Accueil");
            openHome();
        }
        return true;
    }

    private void openHome() {
        startActivity(new Intent(this, HomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent e) { }
    @Override public void onInterrupt() { }
    @Override public void onDestroy() { on = false; super.onDestroy(); }
}
