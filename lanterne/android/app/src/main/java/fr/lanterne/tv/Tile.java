package fr.lanterne.tv;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import android.view.animation.OvershootInterpolator;

/** Une appli (icône ronde et nom dessous) ou un raccourci (pastille). */
final class Tile extends View {
    static final int W = 108, H = 116, ROUND = 84;   // en "u"
    final Entry entry;
    final int row;
    private final float u;
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint halo = new Paint();
    private final Paint pic = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final TextPaint text = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private final Drawable glyph;
    private boolean hot;

    Tile(Context c, Entry e, int row, float u) {
        super(c);
        entry = e; this.row = row; this.u = u;
        setFocusable(true);
        setClickable(true);
        if (android.os.Build.VERSION.SDK_INT >= 26) setDefaultFocusHighlightEnabled(false);
        setContentDescription(e.label);
        text.setTextSize(13 * u);
        text.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeWidth(3.5f * u);
        glyph = e.iconRes != 0 ? c.getDrawable(e.iconRes).mutate() : null;
    }

    void setHot(boolean on) {
        if (hot == on) return;
        hot = on;
        float s = on ? (glyph != null ? 1.08f : 1.13f) : 1f;
        animate().scaleX(s).scaleY(s).setDuration(on ? 320 : 160)
                .setInterpolator(on ? new OvershootInterpolator(3f) : null).start();
        invalidate();
    }

    /** Milieu de l'icône : point fixe du zoom, départ de l'ouverture. */
    float centerY() { return glyph != null ? getHeight() / 2f : ROUND * u / 2; }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        box.set(0, 0, w, h);
        setPivotX(w / 2f);
        setPivotY(centerY());
        if (glyph != null) return;
        float x = w / 2f, y = centerY(), r = ROUND * u / 2;
        float[] v = new float[3];
        Color.colorToHSV(entry.color, v);
        float base = v[0];
        int[] c = new int[4];
        float[] turn = {0, 60, -60, 0};
        for (int i = 0; i < 4; i++) c[i] = Color.HSVToColor(new float[]{(base + turn[i] + 360) % 360, .45f, 1f});
        ring.setShader(new SweepGradient(x, y, c, null));
        halo.setShader(new RadialGradient(x, y, r * 1.32f, new int[]{entry.color, entry.color, entry.color & 0xFFFFFF},
                new float[]{0, .68f, 1}, Shader.TileMode.CLAMP));
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight();
        if (glyph != null) {
            fill.setColor(hot ? 0xFFFFFFFF : Card.deep(entry.color, 0));
            c.drawRoundRect(box, h / 2, h / 2, fill);
            int g = Math.round(19 * u), x = Math.round(16 * u), y = Math.round((h - g) / 2);
            glyph.setTint(hot ? Card.deep(entry.color, 0) : 0xFFFFFFFF);
            glyph.setBounds(x, y, x + g, y + g);
            glyph.draw(c);
            text.setColor(hot ? 0xFF14121C : 0xFFFFFFFF);
            text.setTextAlign(Paint.Align.LEFT);
            c.drawText(fit(entry.label, w - x - g - 24 * u), x + g + 10 * u,
                    h / 2 - (text.ascent() + text.descent()) / 2, text);
            return;
        }
        float x = w / 2, y = centerY(), r = ROUND * u / 2;
        if (hot) c.drawCircle(x, y, r * 1.32f, halo);
        box.set(x - r, y - r, x + r, y + r);
        c.drawBitmap(entry.icon, null, box, pic);
        if (hot) c.drawCircle(x, y, r + 4.5f * u, ring);
        text.setColor(hot ? 0xFFFFFFFF : 0xFFDCD8E6);
        text.setTextAlign(Paint.Align.CENTER);
        c.drawText(fit(entry.label, w), x, 2 * r + 22 * u, text);
    }

    private String fit(String s, float room) {
        return TextUtils.ellipsize(s, text, room, TextUtils.TruncateAt.END).toString();
    }

    /** Largeur d'un raccourci, selon son texte. */
    int pillWidth() { return Math.round(Math.min(text.measureText(entry.label), 170 * u) + 63 * u); }
}
