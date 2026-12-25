package fr.lanterne.tv;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;

/** Une appli (rond plat et nom dessous) ou un petit bouton rond de la barre du haut. */
final class Tile extends View {
    static final int W = 150, H = 152, ROUND = 94, SMALL = 36;   // en "u"
    final Entry entry;
    final int row;
    private final float u, d;
    private final boolean small;
    private final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG), pic = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final TextPaint text = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private boolean hot;

    Tile(Context c, Entry e, int row, float u) {
        super(c);
        entry = e; this.row = row; this.u = u;
        small = e.component == null;
        d = (small ? SMALL : ROUND) * u;
        setFocusable(true);
        setClickable(true);
        if (android.os.Build.VERSION.SDK_INT >= 26) setDefaultFocusHighlightEnabled(false);
        setContentDescription(e.label);
        text.setTextSize(14 * u);
        text.setTextAlign(Paint.Align.CENTER);
        text.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        text.setShadowLayer(4 * u, 0, 0, 0xCC08080C);
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeWidth((small ? 2 : 3) * u);
        ring.setColor(0xFFFFFFFF);
    }

    float centerY() { return small ? getHeight() / 2f : 12 * u + d / 2; }

    void setHot(boolean on) {
        if (hot == on) return;
        hot = on;
        setZ(on ? 1 : 0);
        animate().cancel();
        animate().scaleX(on ? 1.09f : 1).scaleY(on ? 1.09f : 1).alpha(1).translationY(0).setStartDelay(0).setDuration(on ? 280 : 160)
                .setInterpolator(on ? new OvershootInterpolator(2f) : new DecelerateInterpolator()).start();
        invalidate();
    }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        setPivotX(w / 2f);
        setPivotY(centerY());
    }

    @Override protected void onDraw(Canvas c) {
        float x = getWidth() / 2f, y = centerY(), r = d / 2;
        box.set(x - r, y - r, x + r, y + r);
        c.drawBitmap(entry.icon, null, box, pic);
        if (hot) c.drawCircle(x, y, r + (small ? 3.5f : 6) * u, ring);
        if (small) return;
        text.setColor(hot ? 0xFFFFFFFF : 0xFFD8D6E0);
        c.drawText(TextUtils.ellipsize(entry.label, text, getWidth() - 10 * u, TextUtils.TruncateAt.END).toString(),
                x, y + r + 26 * u, text);
    }
}
