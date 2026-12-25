package fr.lanterne.tv;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;

/**
 * Sépare le logo de son fond, pour le poser en grand sur un rond de couleur dont il dépasse.
 * À plat : pas de reflet ni de biseau, seulement une ombre douce.
 */
final class Icons {
    /** Le logo occupe BOX fois le diamètre du rond ; son image a de la marge pour l'ombre. */
    static final float ROOM = 1.36f;

    static int hsv(float h, float s, float v) { return Color.HSVToColor(new float[]{(h + 720) % 360, s, v}); }

    static float hue(int color) {
        float[] v = new float[3];
        Color.colorToHSV(color, v);
        return v[0];
    }

    /** Une teinte voisine, en évitant le kaki et le moutarde. */
    static float near(float h, float by) {
        float x = (h + by + 720) % 360;
        return x > 48 && x < 100 && !(h > 48 && h < 100) ? h - by : x;
    }

    /** Remplit logo et couleurs du rond. "size" : diamètre du rond en pixels. */
    static void dress(Entry e, Drawable d, int size) {
        Object[] cut = cut(d, size * 2);
        Bitmap logo = (Bitmap) cut[0];
        int back = (int) cut[1];
        float h = hue(e.color);
        float[] v = new float[3];
        Color.colorToHSV(back, v);
        if (back != 0 && v[2] > .25f && v[1] > .25f) {   // l'icône a déjà sa couleur de fond : on la rend plus vive
            e.color = hsv(v[0], .8f, 1f);
            e.discA = hsv(v[0], Math.min(1, v[1] * 1.1f), Math.min(1, v[2] * 1.15f + .08f));
            e.discB = hsv(near(v[0], 24), Math.min(1, v[1] * 1.15f), Math.max(.35f, v[2] * .72f));
        } else if (dark(logo)) {   // logo noir : rond clair
            e.discA = hsv(h, .10f, 1f);
            e.discB = hsv(near(h, 20), .30f, .95f);
        } else {   // logo coloré : rond sombre de la même famille
            e.discA = hsv(h, .86f, .66f);
            e.discB = hsv(near(h, -34), .90f, .30f);
        }
        e.logo = lift(logo, (boolean) cut[2], size);
        e.icon = compose(e, size);
    }

    /** Le grand logo de la présentation. */
    static Bitmap big(Context c, Entry e, int size) throws android.content.pm.PackageManager.NameNotFoundException {
        if (e.component == null) {
            Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Drawable g = c.getDrawable(e.iconRes).mutate();
            g.setTint(0xFFFFFFFF);
            g.setBounds(0, 0, size, size);
            g.draw(new Canvas(b));
            return lift(b, false, Math.round(size * .8f));
        }
        Drawable d = null;
        try {   // la version la plus fine de l'icône
            android.content.pm.PackageManager pm = c.getPackageManager();
            android.content.pm.ActivityInfo ai = pm.getActivityInfo(e.component, 0);
            int id = ai.getIconResource();
            if (id != 0) d = pm.getResourcesForApplication(ai.applicationInfo).getDrawableForDensity(id, 640, null);
        } catch (RuntimeException ignored) { }
        if (d == null) d = c.getPackageManager().getActivityIcon(e.component);
        Object[] cut = cut(d, size);
        return lift((Bitmap) cut[0], (boolean) cut[2], size);
    }

    /** {logo détouré, couleur du fond ou 0, vrai si c'est une tuile pleine} */
    private static Object[] cut(Drawable d, int size) {
        if (Build.VERSION.SDK_INT >= 26 && d instanceof AdaptiveIconDrawable) {
            AdaptiveIconDrawable a = (AdaptiveIconDrawable) d;
            Drawable back = a.getBackground(), front = a.getForeground();
            Bitmap f = null;
            if (front != null) {
                f = Apps.draw(front, size, size);
                Bitmap t = trim(f);
                if (t != null && t.getWidth() < size * .86f && t.getHeight() < size * .86f)
                    return new Object[]{t, back == null ? 0 : mean(Apps.draw(back, 24, 24)), false};
            }
            // dessin sur tout le fond : on garde une tuile aux coins ronds
            int s = Math.round(size * 2 / 3f), o = -Math.round(s / 4f);
            Bitmap all = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(all);
            for (Drawable l : new Drawable[]{back, front}) if (l != null) { l.setBounds(o, o, s - o, s - o); l.draw(c); }
            return new Object[]{tile(all), 0, true};
        }
        Bitmap raw = Apps.draw(d, size, size), t = trim(raw);
        if (t == null) return new Object[]{raw, 0, false};
        int w = t.getWidth(), h = t.getHeight(), k = Math.max(2, w / 9);
        boolean full = Math.abs(w - h) < w * .08f && solid(t, k, h / 2) && solid(t, w - 1 - k, h / 2) && solid(t, w / 2, k)
                && solid(t, w / 2, h - 1 - k) && solid(t, k, k) && solid(t, w - 1 - k, h - 1 - k);
        return new Object[]{full ? tile(t) : t, 0, full};
    }

    private static boolean solid(Bitmap b, int x, int y) { return Color.alpha(b.getPixel(x, y)) > 200; }

    private static Bitmap tile(Bitmap b) {
        int w = b.getWidth(), h = b.getHeight();
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        new Canvas(out).drawRoundRect(new RectF(0, 0, w, h), w * .25f, w * .25f, p);
        return out;
    }

    /** Enlève les marges transparentes. */
    private static Bitmap trim(Bitmap b) {
        int w = b.getWidth(), h = b.getHeight(), l = w, t = h, r = -1, m = -1;
        int[] px = new int[w * h];
        b.getPixels(px, 0, w, 0, 0, w, h);
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) if (px[y * w + x] >>> 24 > 90) {
            if (x < l) l = x;
            if (x > r) r = x;
            if (y < t) t = y;
            if (y > m) m = y;
        }
        return r - l < 4 || m - t < 4 ? null : Bitmap.createBitmap(b, l, t, r - l + 1, m - t + 1);
    }

    private static int mean(Bitmap b) {
        long r = 0, g = 0, bl = 0, n = 0;
        for (int y = 0; y < b.getHeight(); y++) for (int x = 0; x < b.getWidth(); x++) {
            int c = b.getPixel(x, y);
            if (Color.alpha(c) < 128) continue;
            r += Color.red(c); g += Color.green(c); bl += Color.blue(c); n++;
        }
        return n == 0 ? 0 : Color.rgb((int) (r / n), (int) (g / n), (int) (bl / n));
    }

    private static boolean dark(Bitmap logo) {
        int c = mean(Bitmap.createScaledBitmap(logo, 20, 20, true));
        return c != 0 && Color.red(c) * .3 + Color.green(c) * .59 + Color.blue(c) * .11 < 62 && hsvMax(c) < 90;
    }

    private static int hsvMax(int c) { return Math.max(Color.red(c), Math.max(Color.green(c), Color.blue(c))); }

    /** Le logo aux couleurs ravivées, avec une ombre douce, dans une image de ROOM fois "size". */
    private static Bitmap lift(Bitmap logo, boolean tile, int size) {
        int full = Math.round(size * ROOM);
        Bitmap out = Bitmap.createBitmap(full, full, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        float box = size * (tile ? .74f : 1f), k = box / Math.max(logo.getWidth(), logo.getHeight());
        // un logo presque carré paraît plus gros qu'un logo allongé
        float ratio = Math.min(logo.getWidth(), logo.getHeight()) / (float) Math.max(logo.getWidth(), logo.getHeight());
        if (!tile) k *= 1.04f - .16f * ratio;
        Matrix m = new Matrix();
        m.postTranslate(-logo.getWidth() / 2f, -logo.getHeight() / 2f);
        m.postScale(k, k);
        if (tile) m.postRotate(-7);
        m.postTranslate(full / 2f, full / 2f);
        Bitmap placed = Bitmap.createBitmap(full, full, Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        ColorMatrix pep = new ColorMatrix();
        pep.setSaturation(1.22f);
        p.setColorFilter(new ColorMatrixColorFilter(pep));
        new Canvas(placed).drawBitmap(logo, m, p);
        Paint blur = new Paint();
        blur.setMaskFilter(new BlurMaskFilter(Math.max(1, size * .055f), BlurMaskFilter.Blur.NORMAL));
        int[] off = new int[2];
        Bitmap soft = placed.extractAlpha(blur, off);
        Paint s = new Paint();
        s.setColor(0x8C000000);
        c.drawBitmap(soft, off[0], off[1] + size * .06f, s);
        c.drawBitmap(placed, 0, 0, null);
        return out;
    }

    static Shader disc(Entry e, float x, float y, float r) {
        return new LinearGradient(x - r * .6f, y - r, x + r * .6f, y + r, e.discA, e.discB, Shader.TileMode.CLAMP);
    }

    /** Rond et logo en une seule image, pour les listes des réglages. */
    private static Bitmap compose(Entry e, int size) {
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        float k = .84f, r = size * k / 2, x = size / 2f, y = size - r - 1;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        p.setShader(disc(e, x, y, r));
        c.drawCircle(x, y, r, p);
        p.setShader(null);
        float w = size * k * ROOM / 2, cy = y - r * .16f;
        c.drawBitmap(e.logo, null, new RectF(x - w, cy - w, x + w, cy + w), p);
        return out;
    }
}
