package fr.lanterne.tv;

import android.content.Context;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;

/**
 * Remet toutes les icônes au même style : à plat, un rond plein, un logo centré à la
 * même taille. Un logo d'une seule couleur sur fond blanc passe en blanc sur sa couleur.
 */
final class Icons {
    static int hsv(float h, float s, float v) { return Color.HSVToColor(new float[]{(h + 720) % 360, s, v}); }

    static float hue(int color) {
        float[] v = new float[3];
        Color.colorToHSV(color, v);
        return v[0];
    }

    /** Une teinte voisine, en évitant le kaki et le moutarde. */
    static float near(float h, float by) {
        float x = (h + by + 720) % 360;
        return x > 28 && x < 104 && !(h > 28 && h < 104) ? h - by : x;
    }

    /** L'icône dans sa version la plus fine. */
    static Drawable load(PackageManager pm, ActivityInfo ai) {
        try {
            int id = ai.getIconResource();
            Drawable d = id == 0 ? null : pm.getResourcesForApplication(ai.applicationInfo).getDrawableForDensity(id, 640, null);
            if (d != null) return d;
        } catch (PackageManager.NameNotFoundException | RuntimeException ignored) { }
        return ai.loadIcon(pm);
    }

    /** Le rond d'une entrée à la taille voulue. Hors du fil principal. */
    static Bitmap of(Context c, Entry e, int size) {
        if (e.component == null) return glyph(c.getDrawable(e.iconRes).mutate(), size, e.color);
        try {
            PackageManager pm = c.getPackageManager();
            return round(load(pm, pm.getActivityInfo(e.component, 0)), size, new int[]{e.color});
        } catch (PackageManager.NameNotFoundException x) {
            return e.icon;
        }
    }

    static Bitmap glyph(Drawable d, int size, int color) {
        Bitmap b = layer(size);
        Canvas c = new Canvas(b);
        disc(c, size, Card.deep(color, 0), Card.deep(color, near(hue(color), 28) - hue(color)));
        int o = Math.round(size * .27f);
        d.setTint(0xFFFFFFFF);
        d.setBounds(o, o, size - o, size - o);
        d.draw(c);
        return b;
    }

    /** color[0] : teinte de l'icône en entrée, couleur retenue pour le décor en sortie. */
    static Bitmap round(Drawable d, int size, int[] color) {
        Bitmap out = layer(size);
        Canvas c = new Canvas(out);
        if (Build.VERSION.SDK_INT >= 26 && d instanceof AdaptiveIconDrawable) {
            AdaptiveIconDrawable a = (AdaptiveIconDrawable) d;
            Drawable back = a.getBackground(), front = a.getForeground();
            int big = size * 3 / 2;   // les couches débordent d'un quart de chaque côté
            Bitmap logo = front == null ? null : trim(Apps.draw(front, big, big));   // les images de travail sont rendues tout de suite
            if (logo != null && logo.getWidth() < big * .76f && logo.getHeight() < big * .76f) {
                int m = back == null ? 0 : mean(Apps.draw(back, 24, 24));
                if (m == 0 || pale(m)) { onPale(c, logo, size, color); return edge(out, size); }
                float[] v = new float[3];
                Color.colorToHSV(m, v);
                if (v[1] > .3f && v[2] > .3f) color[0] = hsv(v[0], .75f, .98f);
                if (v[2] < .16f) disc(c, size, 0xFF2A2B36, 0xFF15151C);   // noir : à peine relevé pour se voir
                else {
                    Bitmap b = layer(size);
                    int o = size / 4;
                    back.setBounds(-o, -o, size + o, size + o);
                    back.draw(new Canvas(b));
                    cover(c, b, size, 1);
                    b.recycle();
                }
                place(c, logo, size, null);
                return edge(out, size);
            }
            Bitmap all = layer(size);
            Canvas k = new Canvas(all);
            int o = size / 4;
            for (Drawable l : new Drawable[]{back, front}) if (l != null) { l.setBounds(-o, -o, size + o, size + o); l.draw(k); }
            cover(c, all, size, 1);
            return edge(out, size);
        }
        Bitmap t = trim(Apps.draw(d, size, size));
        if (t == null) { disc(c, size, Card.deep(color[0], 0), Card.deep(color[0], 20)); return out; }
        int w = t.getWidth(), h = t.getHeight(), k = Math.max(2, w / 16);
        float q = .5f - .5f * .7071f * .93f;   // un point juste à l'intérieur du cercle, en diagonale
        boolean full = Math.abs(w - h) < w * .07f && solid(t, k, h / 2) && solid(t, w - 1 - k, h / 2) && solid(t, w / 2, k) && solid(t, w / 2, h - 1 - k)
                && solid(t, (int) (w * q), (int) (h * q)) && solid(t, (int) (w * (1 - q)), (int) (h * q))
                && solid(t, (int) (w * q), (int) (h * (1 - q))) && solid(t, (int) (w * (1 - q)), (int) (h * (1 - q)));
        if (full) cover(c, t, size, 1.05f);   // déjà une tuile ou un rond : elle remplit tout
        else onPale(c, t, size, color);
        return edge(out, size);
    }

    /** Un logo sans fond, ou sur fond blanc. */
    private static void onPale(Canvas c, Bitmap logo, int size, int[] color) {
        Bitmap s = Bitmap.createScaledBitmap(logo, 40, 40, true);
        float[] v = new float[3];
        double x = 0, y = 0, sum = 0, n = 0, bright = 0, vivid = 0;
        for (int i = 0; i < 1600; i++) {
            int p = s.getPixel(i % 40, i / 40);
            if (Color.alpha(p) < 160) continue;
            Color.colorToHSV(p, v);
            n++;
            if (v[1] < .15f && v[2] > .85f) bright++;
            if (v[1] > .35f && v[2] > .25f) {
                vivid++;
                x += v[1] * Math.cos(Math.toRadians(v[0]));
                y += v[1] * Math.sin(Math.toRadians(v[0]));
                sum += v[1];
            }
        }
        n = Math.max(1, n);
        if (bright / n > .8) {   // logo blanc
            disc(c, size, Card.deep(color[0], 0), Card.deep(color[0], 24));
            place(c, logo, size, null);
        } else if (vivid / n > .3 && Math.hypot(x, y) / sum > .955 && (vivid + bright) / n > .7) {   // une seule couleur
            float h = (float) Math.toDegrees(Math.atan2(y, x));
            h = (h + 360) % 360;
            color[0] = hsv(h, .82f, 1f);
            boolean light = h > 42 && h < 72;
            disc(c, size, hsv(h + 6, .82f, 1f), hsv(h - 10, .95f, light ? .95f : .80f));
            place(c, stencil(logo, light ? 0xFF1B1B22 : 0xFFFFFFFF), size, null);
        } else {
            disc(c, size, 0xFFFFFFFF, 0xFFE8EAF3);
            place(c, logo, size, null);
        }
    }

    /** Ce qui est coloré devient "ink" ; ce qui est blanc devient transparent. */
    private static Bitmap stencil(Bitmap b, int ink) {
        int w = b.getWidth(), h = b.getHeight();
        int[] px = new int[w * h];
        b.getPixels(px, 0, w, 0, 0, w, h);
        for (int i = 0; i < px.length; i++) {
            int p = px[i], a = p >>> 24;
            if (a == 0) continue;
            int low = Math.min(Color.red(p), Math.min(Color.green(p), Color.blue(p)));   // 255 pour du blanc
            float keep = 1 - Math.max(0, Math.min(1, (low - 110) / 120f));
            px[i] = Math.round(a * keep) << 24 | ink & 0xFFFFFF;
        }
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        out.setPixels(px, 0, w, 0, 0, w, h);
        return out;
    }

    private static void place(Canvas c, Bitmap logo, int size, Paint how) {
        float w = logo.getWidth(), h = logo.getHeight(), ratio = Math.min(w, h) / Math.max(w, h);
        float k = size * (.70f - .14f * ratio) / Math.max(w, h);   // un logo allongé peut être plus large
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        c.drawBitmap(logo, null, new RectF((size - w * k) / 2, (size - h * k) / 2, (size + w * k) / 2, (size + h * k) / 2), p);
    }

    private static void disc(Canvas c, int size, int from, int to) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
        p.setShader(new LinearGradient(size * .2f, 0, size * .8f, size, from, to, Shader.TileMode.CLAMP));
        c.drawCircle(size / 2f, size / 2f, size / 2f - .5f, p);
    }

    private static void cover(Canvas c, Bitmap b, int size, float zoom) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        BitmapShader s = new BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        android.graphics.Matrix m = new android.graphics.Matrix();
        float k = size * zoom / Math.min(b.getWidth(), b.getHeight());
        m.setScale(k, k);
        m.postTranslate((size - b.getWidth() * k) / 2, (size - b.getHeight() * k) / 2);
        s.setLocalMatrix(m);
        p.setShader(s);
        c.drawCircle(size / 2f, size / 2f, size / 2f - .5f, p);
    }

    /** Un filet presque invisible, pour que les ronds noirs se détachent du fond noir. */
    private static Bitmap edge(Bitmap b, int size) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(Math.max(1, size * .012f));
        p.setColor(0x24FFFFFF);
        new Canvas(b).drawCircle(size / 2f, size / 2f, size / 2f - size * .008f, p);
        return b;
    }

    private static Bitmap layer(int size) { return Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888); }

    private static boolean solid(Bitmap b, int x, int y) { return Color.alpha(b.getPixel(x, y)) > 200; }

    private static boolean pale(int c) {
        float[] v = new float[3];
        Color.colorToHSV(c, v);
        return v[1] < .12f && v[2] > .85f;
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
        Bitmap out = r - l < 4 || m - t < 4 ? null : Bitmap.createBitmap(b, l, t, r - l + 1, m - t + 1);
        if (out != b) b.recycle();
        return out;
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
}
