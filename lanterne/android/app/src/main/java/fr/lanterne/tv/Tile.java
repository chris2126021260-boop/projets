package fr.lanterne.tv;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;

/** Une carte : bannière d'appli, icône et nom, ou raccourci. */
final class Tile extends View {
    final Entry entry;
    final int row;
    private final float u;
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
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
        ring.setStrokeWidth(2.5f * u);
        ring.setColor(0xFFFFFFFF);
        glyph = e.iconRes != 0 ? c.getDrawable(e.iconRes).mutate() : null;
        if (e.banner != null) {
            pic.setShader(new BitmapShader(e.banner, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        }
    }

    void setHot(boolean on) {
        if (hot == on) return;
        hot = on;
        animate().scaleX(on ? 1.09f : 1f).scaleY(on ? 1.09f : 1f).setDuration(130).start();
        invalidate();
    }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        box.set(0, 0, w, h);
        if (entry.banner != null) {
            Matrix m = new Matrix();
            m.setScale((float) w / entry.banner.getWidth(), (float) h / entry.banner.getHeight());
            pic.getShader().setLocalMatrix(m);
        }
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight(), r = glyph != null ? h / 2 : 9 * u;
        if (glyph != null) {
            fill.setColor(hot ? 0xFFF3F1EC : 0xFF23252D);
            c.drawRoundRect(box, r, r, fill);
            int g = Math.round(19 * u), x = Math.round(16 * u), y = Math.round((h - g) / 2);
            int ink = hot ? 0xFF16171C : 0xFFE9E7E2;
            glyph.setTint(ink);
            glyph.setBounds(x, y, x + g, y + g);
            glyph.draw(c);
            text.setColor(ink);
            label(c, x + g + 10 * u, w - x - g - 24 * u, h);
            return;
        }
        if (entry.banner != null) {
            c.drawRoundRect(box, r, r, pic);
        } else {
            fill.setColor(entry.color);
            c.drawRoundRect(box, r, r, fill);
            Bitmap i = entry.icon;
            float s = 40 * u, x = 14 * u, y = (h - s) / 2;
            RectF at = new RectF(x, y, x + s, y + s);
            c.drawBitmap(i, null, at, pic);
            text.setColor(0xFFFFFFFF);
            label(c, x + s + 10 * u, w - x - s - 20 * u, h);
        }
        if (hot) {
            float o = 3.5f * u;
            c.drawRoundRect(-o, -o, w + o, h + o, r + o, r + o, ring);
        }
    }

    private void label(Canvas c, float x, float room, float h) {
        String s = entry.label;
        float mid = h / 2 - (text.ascent() + text.descent()) / 2;
        int cut = s.lastIndexOf(' ');
        if (text.measureText(s) <= room || cut < 1 || glyph != null) {
            c.drawText(fit(s, room), x, mid, text);
            return;
        }
        // deux lignes : la première prend autant de mots que possible
        while (cut > 0 && text.measureText(s, 0, cut) > room) cut = s.lastIndexOf(' ', cut - 1);
        if (cut < 1) { c.drawText(fit(s, room), x, mid, text); return; }
        c.drawText(s, 0, cut, x, mid - 8 * u, text);
        c.drawText(fit(s.substring(cut + 1), room), x, mid + 8 * u, text);
    }

    private String fit(String s, float room) {
        return TextUtils.ellipsize(s, text, room, TextUtils.TruncateAt.END).toString();
    }

    /** Largeur d'un raccourci, selon son texte. */
    int pillWidth() { return Math.round(Math.min(text.measureText(entry.label), 170 * u) + 63 * u); }
}
