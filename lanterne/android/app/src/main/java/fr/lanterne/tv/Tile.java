package fr.lanterne.tv;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.graphics.Typeface;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;

/** Un jeton en relief : une appli avec son nom, ou un petit bouton de la barre du haut. */
final class Tile extends View {
    static final int W = 150, H = 152, ROUND = 96, SMALL = 38;   // en "u"
    final Entry entry;
    final int row;
    private final float u, d;
    private final boolean small;
    private final Paint side = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG), halo = new Paint(),
            pic = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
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
        setCameraDistance(getResources().getDisplayMetrics().density * 5000);
        text.setTextSize(14 * u);
        text.setTextAlign(Paint.Align.CENTER);
        text.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        text.setShadowLayer(3 * u, 0, u, 0xB3000000);
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeWidth((small ? 2.5f : 4) * u);
    }

    float centerY() { return small ? getHeight() / 2f - u : 12 * u + d / 2; }

    void setHot(boolean on) {
        if (hot == on) return;
        hot = on;
        setZ(on ? 1 : 0);
        animate().cancel();
        if (on) {   // le jeton pivote et se soulève
            setRotationY(-38);
            setRotationX(12);
            animate().scaleX(1.13f).scaleY(1.13f).rotationY(0).rotationX(0).setStartDelay(0).setDuration(430)
                    .setInterpolator(new OvershootInterpolator(2.6f)).start();
        } else animate().scaleX(1).scaleY(1).rotationY(0).rotationX(0).alpha(1).setStartDelay(0).setDuration(170)
                .setInterpolator(new DecelerateInterpolator()).start();
        invalidate();
    }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        float x = w / 2f, y = centerY();
        setPivotX(x);
        setPivotY(y);
        float a = Icons.hue(entry.color);
        ring.setShader(new SweepGradient(x, y, new int[]{Icons.hsv(a, .35f, 1), Icons.hsv(a + 80, .5f, 1),
                Icons.hsv(a - 80, .5f, 1), Icons.hsv(a, .35f, 1)}, null));
        halo.setShader(new RadialGradient(x, y, d * .68f, new int[]{entry.color, entry.color, entry.color & 0xFFFFFF},
                new float[]{0, .68f, 1}, Shader.TileMode.CLAMP));
    }

    @Override protected void onDraw(Canvas c) {
        float x = getWidth() / 2f, y = centerY(), r = d / 2, a = Icons.hue(entry.color);
        int deep = Math.max(2, Math.round((small ? 3 : hot ? 9 : 6.5f) * u));
        side.setColor(0x24000000);   // ombre portée
        for (int i = 1; i <= 4; i++) c.drawCircle(x, y + deep + i * u, r + i * .8f * u, side);
        if (hot) c.drawCircle(x, y, d * .68f, halo);
        for (int i = deep; i >= 1; i--) {   // tranche
            side.setColor(Icons.hsv(a - 10, .88f, .62f - .28f * i / deep));
            c.drawCircle(x, y + i, r, side);
        }
        box.set(x - r, y - r, x + r, y + r);
        c.drawBitmap(entry.icon, null, box, pic);
        if (hot) c.drawCircle(x, y, r + (small ? 2.5f : 4) * u, ring);
        if (small) return;
        text.setColor(0xFFFFFFFF);
        c.drawText(TextUtils.ellipsize(entry.label, text, getWidth() - 8 * u, TextUtils.TruncateAt.END).toString(),
                x, y + r + 25 * u, text);
    }
}
