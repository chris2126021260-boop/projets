package fr.lanterne.tv;

import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.graphics.drawable.Drawable;
import android.os.Build;

/**
 * Le dessin des icônes : le logo d'origine, posé en relief sur un jeton brillant.
 * Tout est calculé une fois ; à l'écran, il ne reste que des images à afficher.
 */
final class Icons {
    static int hsv(float h, float s, float v) {
        return Color.HSVToColor(new float[]{(h + 720) % 360, s, v});
    }

    static float hue(int color) {
        float[] v = new float[3];
        Color.colorToHSV(color, v);
        return v[0];
    }

    /** La face du jeton d'une entrée, à la taille voulue. À appeler hors du fil principal. */
    static Bitmap of(Context c, Entry e, int size) {
        if (e.component == null) return glyph(c.getDrawable(e.iconRes).mutate(), size, e.color);
        try {
            return face(c.getPackageManager().getActivityIcon(e.component), size, e.color);
        } catch (PackageManager.NameNotFoundException x) {
            return e.icon;
        }
    }

    static Bitmap glyph(Drawable d, int size, int color) {
        Bitmap flat = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(flat);
        float h = hue(color);
        wash(c, size, hsv(h + 24, .62f, 1f), Card.deep(color, -16));
        Bitmap logo = layer(size);
        int o = Math.round(size * .25f);
        d.setTint(0xFFFFFFFF);
        d.setBounds(o, o, size - o, size - o);
        d.draw(new Canvas(logo));
        relief(c, logo, size, hsv(h - 20, .95f, .32f), false);
        return finish(flat, size);
    }

    static Bitmap face(Drawable d, int size, int color) {
        Bitmap flat = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(flat);
        float h = hue(color);
        Bitmap logo = layer(size);
        Canvas lc = new Canvas(logo);
        boolean done = false;
        if (Build.VERSION.SDK_INT >= 26 && d instanceof AdaptiveIconDrawable) {
            AdaptiveIconDrawable a = (AdaptiveIconDrawable) d;
            // les couches débordent d'un quart de chaque côté, par convention Android
            int o = size / 4;
            Drawable back = a.getBackground(), front = a.getForeground();
            Bitmap b = layer(size);
            if (back != null) { back.setBounds(-o, -o, size + o, size + o); back.draw(new Canvas(b)); }
            if (front != null) { front.setBounds(-o, -o, size + o, size + o); front.draw(lc); }
            if (pale(b)) wash(c, size, hsv(h + 34, .10f, 1f), hsv(h - 6, .48f, 1f));   // un fond blanc prend des couleurs
            else { c.drawBitmap(b, 0, 0, null); light(c, size); }
            if (cover(logo) > .8f) c.drawBitmap(logo, 0, 0, null);
            else relief(c, logo, size, hsv(h, .9f, .3f), false);
            done = true;
        }
        if (!done) {   // ancienne icône : un autocollant sur un dégradé vif
            wash(c, size, hsv(h + 42, .55f, 1f), hsv(h - 14, .86f, .80f));
            int s = Math.round(size * .60f), o = (size - s) / 2;
            Bitmap raw = Apps.draw(d, s, s);
            if (Color.alpha(raw.getPixel(1, 1)) > 200 && Color.alpha(raw.getPixel(s - 2, s - 2)) > 200) {
                Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);   // carré plein : coins arrondis
                BitmapShader sh = new BitmapShader(raw, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
                android.graphics.Matrix m = new android.graphics.Matrix();
                m.setTranslate(o, o);
                sh.setLocalMatrix(m);
                p.setShader(sh);
                lc.drawRoundRect(new RectF(o, o, o + s, o + s), s * .24f, s * .24f, p);
            } else lc.drawBitmap(raw, o, o, null);
            relief(c, logo, size, hsv(h - 14, .9f, .34f), true);
        }
        return finish(flat, size);
    }

    private static Bitmap layer(int size) { return Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888); }

    private static void wash(Canvas c, int size, int from, int to) {
        Paint p = new Paint(Paint.DITHER_FLAG);
        p.setShader(new LinearGradient(size * .15f, 0, size * .85f, size, from, to, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, size, size, p);
    }

    private static void light(Canvas c, int size) {
        Paint p = new Paint();
        p.setShader(new LinearGradient(size * .15f, 0, size * .85f, size, 0x59FFFFFF, 0x40000000, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, size, size, p);
    }

    /** Le logo, avec une épaisseur dessous et, si besoin, un contour blanc. */
    private static void relief(Canvas c, Bitmap logo, int size, int dark, boolean outline) {
        Bitmap sil = logo.extractAlpha();
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        int deep = Math.max(2, Math.round(size * .035f));
        if (outline) sil = wider(sil, size * .022f, size);
        Bitmap soft = wider(sil, size * .016f, size);
        p.setColor(dark & 0xFFFFFF | 0x66000000);   // ombre portée
        c.drawBitmap(soft, 0, deep * 1.7f, p);
        p.setColor(dark);
        for (int i = deep; i >= 1; i--) c.drawBitmap(sil, 0, i, p);
        if (outline) { p.setColor(0xFFFFFFFF); c.drawBitmap(sil, 0, 0, p); }
        c.drawBitmap(logo, 0, 0, null);
    }

    private static Bitmap wider(Bitmap sil, float r, int size) {
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ALPHA_8);
        Canvas c = new Canvas(out);
        for (int k = 0; k < 14; k++) {
            double a = k * Math.PI / 7;
            c.drawBitmap(sil, (float) Math.cos(a) * r, (float) Math.sin(a) * r, null);
        }
        return out;
    }

    private static boolean pale(Bitmap b) {
        Bitmap s = Bitmap.createScaledBitmap(b, 6, 6, true);
        float[] v = new float[3];
        int n = 0;
        for (int i = 0; i < 36; i++) {
            int c = s.getPixel(i % 6, i / 6);
            Color.colorToHSV(c, v);
            if (Color.alpha(c) < 128 || (v[1] < .14f && v[2] > .82f)) n++;
        }
        return n > 24;
    }

    private static float cover(Bitmap b) {
        Bitmap s = Bitmap.createScaledBitmap(b, 12, 12, true);
        int n = 0;
        for (int i = 0; i < 144; i++) if (Color.alpha(s.getPixel(i % 12, i / 12)) > 200) n++;
        return n / 144f;
    }

    /** Découpe en rond, puis reflet du haut et liseré de lumière. */
    private static Bitmap finish(Bitmap flat, int size) {
        Bitmap out = layer(size);
        Canvas c = new Canvas(out);
        float m = size / 2f;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new BitmapShader(flat, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        c.drawCircle(m, m, m - .5f, p);
        flat.recycle();
        Paint g = new Paint(Paint.ANTI_ALIAS_FLAG);
        g.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_ATOP));
        g.setShader(new LinearGradient(0, size * .02f, 0, size * .46f, 0x8CFFFFFF, 0x0AFFFFFF, Shader.TileMode.CLAMP));
        c.drawOval(new RectF(size * .13f, size * .025f, size * .87f, size * .47f), g);
        g.setShader(new RadialGradient(m, m * .9f, m * 1.1f, new int[]{0, 0, 0x59000000}, new float[]{0, .78f, 1}, Shader.TileMode.CLAMP));
        c.drawCircle(m, m, m, g);
        Paint e = new Paint(Paint.ANTI_ALIAS_FLAG);
        e.setStyle(Paint.Style.STROKE);
        e.setStrokeWidth(size * .022f);
        e.setShader(new LinearGradient(0, 0, 0, size, 0xE6FFFFFF, 0x1AFFFFFF, Shader.TileMode.CLAMP));
        c.drawCircle(m, m, m - size * .014f, e);
        return out;
    }
}
