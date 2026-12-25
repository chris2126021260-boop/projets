package fr.lanterne.tv;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Shader;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;

import java.text.Collator;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Lecture des applis installées. À appeler hors du fil principal. */
final class Apps {
    /** La dernière liste lue, partagée avec les réglages. */
    static volatile List<Entry> cache = new ArrayList<>();

    private static final String[] USUAL = {
            "com.netflix.ninja", "com.netflix.mediaclient",
            "com.google.android.youtube.tv", "com.google.android.youtube",
            "com.amazon.amazonvideo.livingroom", "com.amazon.avod.thirdpartyclient",
            "com.disney.disneyplus", "tv.molotov.app", "com.canal.android.canal",
            "fr.francetv.pluzz", "fr.m6.m6replay", "com.spotify.tv.android",
            "com.spotify.music", "com.plexapp.android", "org.videolan.vlc", "org.xbmc.kodi"};

    static List<Entry> load(Context ctx, int iconSize) {
        PackageManager pm = ctx.getPackageManager();
        Map<String, ResolveInfo> found = new LinkedHashMap<>();
        // la version TV d'une appli passe avant sa version téléphone
        for (String cat : new String[]{Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER}) {
            Intent q = new Intent(Intent.ACTION_MAIN).addCategory(cat);
            List<String> earlier = new ArrayList<>(found.keySet());
            for (ResolveInfo r : pm.queryIntentActivities(q, 0)) {
                String pkg = r.activityInfo.packageName;
                if (pkg.equals(ctx.getPackageName())) continue;
                boolean tv = false;
                for (String k : earlier) if (k.startsWith(pkg + "/")) { tv = true; break; }
                if (!tv) found.put(pkg + "/" + r.activityInfo.name, r);
            }
        }
        List<Entry> out = new ArrayList<>();
        for (Map.Entry<String, ResolveInfo> f : found.entrySet()) {
            try {
                out.add(read(pm, f.getKey(), f.getValue().activityInfo, iconSize));
            } catch (RuntimeException ignored) {
                // une appli aux ressources abîmées ne doit pas casser l'accueil
            }
        }
        final Collator order = Collator.getInstance();
        Collections.sort(out, (a, b) -> order.compare(a.label, b.label));
        return out;
    }

    private static Entry read(PackageManager pm, String key, ActivityInfo ai, int ic) {
        Entry e = new Entry();
        e.key = key;
        e.component = new ComponentName(ai.packageName, ai.name);
        e.label = String.valueOf(ai.loadLabel(pm));
        e.system = (ai.applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0;
        e.detail = kind(ai.applicationInfo);
        e.intent = new Intent(Intent.ACTION_MAIN).setComponent(e.component)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        Drawable d = ai.loadIcon(pm);
        e.color = tint(draw(d, 32, 32), key);
        e.icon = round(d, ic, e.color);
        return e;
    }

    private static String kind(ApplicationInfo a) {
        if (Build.VERSION.SDK_INT >= 26) {
            switch (a.category) {
                case ApplicationInfo.CATEGORY_VIDEO: return "Films et vidéos";
                case ApplicationInfo.CATEGORY_AUDIO: return "Musique et audio";
                case ApplicationInfo.CATEGORY_GAME: return "Jeu";
                case ApplicationInfo.CATEGORY_IMAGE: return "Photos";
                case ApplicationInfo.CATEGORY_NEWS: return "Actualités";
                default:
            }
        }
        return (a.flags & ApplicationInfo.FLAG_IS_GAME) != 0 ? "Jeu" : "Maintenir OK pour les options";
    }

    static Bitmap draw(Drawable d, int w, int h) {
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        d.setBounds(0, 0, w, h);
        d.draw(new Canvas(b));
        return b;
    }

    /** L'icône dans un rond plein, comme sur les téléphones Pixel. */
    static Bitmap round(Drawable d, int size, int color) {
        Bitmap flat = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(flat);
        if (Build.VERSION.SDK_INT >= 26 && d instanceof AdaptiveIconDrawable) {
            // les deux couches débordent d'un quart de chaque côté, par convention Android
            AdaptiveIconDrawable a = (AdaptiveIconDrawable) d;
            int o = size / 4;
            for (Drawable layer : new Drawable[]{a.getBackground(), a.getForeground()}) if (layer != null) {
                layer.setBounds(-o, -o, size + o, size + o);
                layer.draw(c);
            }
        } else {
            float[] v = new float[3];
            Color.colorToHSV(color, v);
            c.drawColor(Color.HSVToColor(new float[]{v[0], .16f, 1f}));
            int o = Math.round(size * .19f);
            d.setBounds(o, o, size - o, size - o);
            d.draw(c);
        }
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new BitmapShader(flat, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        new Canvas(out).drawCircle(size / 2f, size / 2f, size / 2f, p);
        return out;
    }

    /** Teinte dominante, rendue vive ; une icône grise reçoit une couleur à elle. */
    private static int tint(Bitmap src, String key) {
        Bitmap s = Bitmap.createScaledBitmap(src, 16, 16, true);
        float[] hsv = new float[3];
        double r = 0, g = 0, b = 0, total = 0;
        for (int y = 0; y < 16; y++) for (int x = 0; x < 16; x++) {
            int c = s.getPixel(x, y);
            if (Color.alpha(c) < 128) continue;
            Color.colorToHSV(c, hsv);
            double k = .02 + hsv[1] * hsv[2];
            r += k * Color.red(c); g += k * Color.green(c); b += k * Color.blue(c);
            total += k;
        }
        if (total > 0) Color.RGBToHSV((int) (r / total), (int) (g / total), (int) (b / total), hsv);
        if (total == 0 || hsv[1] < .2f) hsv[0] = (key.hashCode() & 0x7fffffff) % 360;
        hsv[1] = .72f;
        hsv[2] = .95f;
        return Color.HSVToColor(hsv);
    }

    /** Favoris du premier démarrage : les applis vidéo connues, puis les autres. */
    static List<String> firstFavorites(List<Entry> apps) {
        List<String> out = new ArrayList<>();
        for (String p : USUAL)
            for (Entry e : apps)
                if (e.component.getPackageName().equals(p) && !out.contains(e.key)) out.add(e.key);
        for (Entry e : apps) {
            if (out.size() >= 6) break;
            if (!out.contains(e.key)) out.add(e.key);
        }
        return out;
    }
}
