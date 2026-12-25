package fr.lanterne.tv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

/**
 * Ouvre Lanterne quand l'appareil a fini de démarrer, sans service
 * d'accessibilité. Depuis Android 10, il faut pour cela l'autorisation
 * « Afficher par-dessus les autres applis » : l'accorder active cette option.
 */
public final class BootReceiver extends BroadcastReceiver {
    static boolean allowed(Context c) {
        return Build.VERSION.SDK_INT >= 23 && Settings.canDrawOverlays(c);
    }

    @Override public void onReceive(Context context, Intent intent) {
        Context c = context.getApplicationContext();
        if (!allowed(c)) return;
        open(c);
        // l'accueil du fabricant peut s'afficher juste après : un second essai
        PendingResult result = goAsync();
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (!HomeActivity.shown && !HomeKeyService.allowStock) open(c);
            result.finish();
        }, 5000);
    }

    private static void open(Context c) {
        try {
            c.startActivity(new Intent(c, HomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException ignored) { }   // refusé par cet appareil
    }
}
