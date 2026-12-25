package fr.lanterne.tv;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;

/** Une jauge arc-en-ciel : volume ou stockage. */
final class Gauge extends View {
    private final Paint back = new Paint(Paint.ANTI_ALIAS_FLAG), fill = new Paint(Paint.ANTI_ALIAS_FLAG), ring = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path shape = new Path();
    private final RectF box = new RectF();
    private final float u;
    private float value;

    Gauge(Context c, float u, float value) {
        super(c);
        this.u = u;
        this.value = value;
        back.setColor(0x40FFFFFF);
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeWidth(3 * u);
        ring.setColor(0xFFFFFFFF);
        if (android.os.Build.VERSION.SDK_INT >= 26) setDefaultFocusHighlightEnabled(false);
    }

    void set(float v) { value = v; invalidate(); }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        fill.setShader(new LinearGradient(0, 0, w, 0,
                new int[]{0xFF3DDCFF, 0xFF5B7CFF, 0xFFB45CFF, 0xFFFF4FA3, 0xFFFF8A3D, 0xFFFFD23D}, null, Shader.TileMode.CLAMP));
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight(), o = 6 * u, r = (h - 2 * o) / 2;
        box.set(o, o, w - o, h - o);
        shape.reset();
        shape.addRoundRect(box, r, r, Path.Direction.CW);
        c.save();
        c.clipPath(shape);
        c.drawRect(box, back);
        c.drawRect(o, o, o + (w - 2 * o) * value, h - o, fill);
        c.restore();
        if (isFocused()) {
            box.inset(-4 * u, -4 * u);
            c.drawRoundRect(box, r + 4 * u, r + 4 * u, ring);
        }
    }
}
