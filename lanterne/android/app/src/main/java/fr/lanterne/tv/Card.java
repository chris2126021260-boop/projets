package fr.lanterne.tv;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import android.view.animation.OvershootInterpolator;

/** Une carte des réglages : dégradé vif, icône, titre et état. */
final class Card extends View {
    final String key;
    final int color;
    private final String title, sub;
    private final Drawable glyph;
    private final Bitmap round;
    private final float u;
    private final boolean on;
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG),
            pic = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final TextPaint big = new TextPaint(Paint.ANTI_ALIAS_FLAG), small = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private final android.graphics.Path clip = new android.graphics.Path();
    private boolean hot;

    Card(Context c, float u, String key, int icon, Bitmap round, String title, String sub, int color, boolean on) {
        super(c);
        this.u = u; this.key = key; this.round = round; this.title = title; this.sub = sub; this.color = color; this.on = on;
        glyph = icon == 0 ? null : c.getDrawable(icon).mutate();
        if (glyph != null) glyph.setTint(0xFFFFFFFF);
        setFocusable(true);
        setClickable(true);
        if (android.os.Build.VERSION.SDK_INT >= 26) setDefaultFocusHighlightEnabled(false);
        setContentDescription(title + (sub.isEmpty() ? "" : ", " + sub) + (on ? ", actif" : ""));
        big.setColor(0xFFFFFFFF);
        big.setTextSize(17 * u);
        big.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        small.setColor(0xF2FFFFFF);
        small.setTextSize(12.5f * u);
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeWidth(3 * u);
        ring.setColor(0xFFFFFFFF);
    }

    /** La même teinte, assez foncée pour porter du texte blanc. */
    static int deep(int color, float turn) {
        float[] v = new float[3];
        Color.colorToHSV(color, v);
        v[0] = (v[0] + turn + 360) % 360;
        v[1] = Math.max(v[1], .82f);
        v[2] = .95f;
        int c = Color.HSVToColor(v);
        while (light(c) > .19 && v[2] > .3f) { v[2] -= .03f; c = Color.HSVToColor(v); }
        return c;
    }

    private static double light(int c) {
        double[] k = {.2126, .7152, .0722};
        int[] p = {Color.red(c), Color.green(c), Color.blue(c)};
        double s = 0;
        for (int i = 0; i < 3; i++) {
            double x = p[i] / 255.0;
            s += k[i] * (x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4));
        }
        return s;
    }

    void setHot(boolean h) {
        if (hot == h) return;
        hot = h;
        float s = h ? 1.05f : 1f;
        animate().scaleX(s).scaleY(s).setDuration(h ? 280 : 150).setInterpolator(h ? new OvershootInterpolator(3f) : null).start();
        setZ(h ? 1 : 0);
        invalidate();
    }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        fill.setShader(new LinearGradient(0, 0, w, h, deep(color, 0), deep(color, Icons.near(Icons.hue(color), 34) - Icons.hue(color)), Shader.TileMode.CLAMP));
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight(), r = 22 * u;
        box.set(0, 0, w, h);
        c.drawRoundRect(box, r, r, fill);
        boolean tall = h > 90 * u;
        if (glyph != null) {   // l'icône en géant, coupée par le coin de la carte
            c.save();
            clip.reset();
            clip.addRoundRect(box, r, r, android.graphics.Path.Direction.CW);
            c.clipPath(clip);
            int g = Math.round(h * (tall ? .98f : 1.25f)), gx = Math.round(w - g * .72f), gy = Math.round(h - g * .78f);
            glyph.setBounds(gx, gy, gx + g, gy + g);
            glyph.setTint(hot ? 0x59FFFFFF : 0x30FFFFFF);
            glyph.draw(c);
            glyph.setTint(0xFFFFFFFF);
            c.restore();
        }
        float s = (tall ? 40 : 36) * u, x = 16 * u, y = tall ? 16 * u : (h - s) / 2;
        if (round != null) {
            box.set(x, y, x + s, y + s);
            c.drawBitmap(round, null, box, pic);
        } else if (glyph != null) {
            int o = Math.round(s * .10f);
            glyph.setBounds(Math.round(x) + o, Math.round(y) + o, Math.round(x + s) - o, Math.round(y + s) - o);
            glyph.draw(c);
        }
        float tx = tall ? x : x + s + 12 * u, room = w - tx - (on && !tall ? 34 : 12) * u;
        float line = tall ? h - (sub.isEmpty() ? 18 : 34) * u : h / 2 + (sub.isEmpty() ? 6 : -2) * u;
        c.drawText(TextUtils.ellipsize(title, big, room, TextUtils.TruncateAt.END).toString(), tx, line, big);
        if (!sub.isEmpty())
            c.drawText(TextUtils.ellipsize(sub, small, room, TextUtils.TruncateAt.END).toString(), tx, line + 18 * u, small);
        if (on) {   // coche
            float cx = w - 24 * u, cy = tall ? 28 * u : h / 2;
            ring.setStrokeWidth(2.6f * u);
            c.drawLine(cx - 7 * u, cy, cx - 2 * u, cy + 5 * u, ring);
            c.drawLine(cx - 2 * u, cy + 5 * u, cx + 7 * u, cy - 6 * u, ring);
            ring.setStrokeWidth(3 * u);
        }
        if (hot) {
            float o = 4 * u;
            c.drawRoundRect(-o, -o, w + o, h + o, r + o, r + o, ring);
        }
    }
}
