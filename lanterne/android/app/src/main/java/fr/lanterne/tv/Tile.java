package fr.lanterne.tv;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;

/** Une appli (rond de couleur, logo qui en sort, nom dessous) ou un raccourci (pastille). */
final class Tile extends View {
    static final int W = 108, H = 122, ROUND = 86;   // en "u"
    final Entry entry;
    final int row;
    private final float u;
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG), halo = new Paint(),
            pic = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final TextPaint text = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private final Drawable glyph;
    private boolean hot;
    private float pop;   // 0 au repos, 1 sélectionné
    private ValueAnimator anim;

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
        ring.setStrokeWidth(2.5f * u);
        ring.setColor(0xFFFFFFFF);
        glyph = e.iconRes != 0 ? c.getDrawable(e.iconRes).mutate() : null;
    }

    void setHot(boolean on) {
        if (hot == on) return;
        hot = on;
        if (anim != null) anim.cancel();
        anim = ValueAnimator.ofFloat(pop, on ? 1 : 0);
        anim.setDuration(on ? 300 : 160);
        anim.setInterpolator(on ? new OvershootInterpolator(2f) : new DecelerateInterpolator());
        anim.addUpdateListener(a -> { pop = (float) a.getAnimatedValue(); invalidate(); });
        anim.start();
        float s = on ? (glyph != null ? 1.06f : 1.08f) : 1f;
        animate().scaleX(s).scaleY(s).setDuration(on ? 260 : 160).setInterpolator(new DecelerateInterpolator()).start();
    }

    float centerY() { return glyph != null ? getHeight() / 2f : (8 + ROUND / 2f) * u; }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        setPivotX(w / 2f);
        setPivotY(centerY());
        if (glyph != null) return;
        float x = w / 2f, y = centerY(), r = ROUND * u / 2;
        fill.setShader(Icons.disc(entry, x, y, r));
        halo.setShader(new RadialGradient(x, y, r * 1.42f, new int[]{entry.color, entry.color, entry.color & 0xFFFFFF},
                new float[]{0, .62f, 1}, Shader.TileMode.CLAMP));
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight();
        if (glyph != null) {
            box.set(0, 0, w, h);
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
        float x = w / 2, y = centerY(), r = ROUND * u / 2, on = Math.max(0, Math.min(1, pop));
        if (on > 0) {
            halo.setAlpha(Math.round(150 * on));
            c.drawCircle(x, y, r * 1.42f, halo);
        }
        c.drawCircle(x, y, r, fill);
        if (on > 0) {
            ring.setAlpha(Math.round(255 * on));
            c.drawCircle(x, y, r + 5 * u, ring);
        }
        // le logo dépasse du rond, et en sort encore plus une fois sélectionné
        float k = r * Icons.ROOM * (.86f + .16f * pop), cy = y - r * (.07f + .13f * pop);
        box.set(x - k, cy - k, x + k, cy + k);
        c.drawBitmap(entry.logo, null, box, pic);
        text.setColor(hot ? 0xFFFFFFFF : 0xFFC9C7D1);
        text.setTextAlign(Paint.Align.CENTER);
        c.drawText(fit(entry.label, w), x, y + r + 23 * u, text);
    }

    private String fit(String s, float room) {
        return TextUtils.ellipsize(s, text, room, TextUtils.TruncateAt.END).toString();
    }

    /** Largeur d'un raccourci, selon son texte. */
    int pillWidth() { return Math.round(Math.min(text.measureText(entry.label), 170 * u) + 63 * u); }
}
