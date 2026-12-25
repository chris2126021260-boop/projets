package fr.lanterne.tv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

/** Ouvre Lanterne à l'allumage, si l'utilisateur l'a autorisée. */
public final class BootReceiver extends BroadcastReceiver {
    static boolean allowed(Context c) {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c);
    }

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !"android.intent.action.QUICKBOOT_POWERON".equals(a)) return;
        if (!allowed(c)) return;
        final Context app = c.getApplicationContext();
        open(app);
        // l'accueil du fabricant peut arriver après nous : un second essai, puis on laisse tranquille
        final PendingResult wait = goAsync();
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (!HomeActivity.visible) open(app);
            wait.finish();
        }, 5000);
    }

    private static void open(Context c) {
        try {
            c.startActivity(new Intent(c, HomeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException ignored) { }
    }
}
