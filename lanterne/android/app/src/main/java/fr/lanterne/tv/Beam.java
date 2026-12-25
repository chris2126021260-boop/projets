package fr.lanterne.tv;

import android.animation.ArgbEvaluator;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffColorFilter;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.SystemClock;
import android.view.View;

/**
 * Le fond : trois lueurs qui dérivent lentement, teintées par l'appli choisie.
 * Une seule petite image étirée, pour rester fluide sur un projecteur modeste.
 */
final class Beam extends View {
    static final int NIGHT = 0xFF0B0A14;
    private final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG), shade = new Paint();
    private final Bitmap blob = Bitmap.createBitmap(128, 128, Bitmap.Config.ARGB_8888);
    private final RectF at = new RectF();
    private final float[] hsv = new float[3];
    private int color = 0xFFFF9A3C;
    private boolean moving;
    private ValueAnimator anim;

    Beam(Context c) {
        super(c);
        Paint p = new Paint();
        p.setShader(new RadialGradient(64, 64, 64, new int[]{0xFFFFFFFF, 0x8CFFFFFF, 0x2EFFFFFF, 0x00FFFFFF},
                new float[]{0f, .38f, .7f, 1f}, Shader.TileMode.CLAMP));
        new Canvas(blob).drawRect(0, 0, 128, 128, p);
    }

    void to(int target) {
        if (anim != null) anim.cancel();
        if (target == color) return;
        anim = ValueAnimator.ofObject(new ArgbEvaluator(), color, target);
        anim.setDuration(500);
        anim.addUpdateListener(a -> { color = (int) a.getAnimatedValue(); invalidate(); });
        anim.start();
    }

    /** À l'arrêt quand une autre appli est à l'écran. */
    void move(boolean on) { moving = on; if (on) invalidate(); }

    private int hue(float by) {
        Color.colorToHSV(color, hsv);
        hsv[0] = (hsv[0] + by + 360) % 360;
        return Color.HSVToColor(hsv);
    }

    private void glow(Canvas c, int tint, int alpha, float x, float y, float r) {
        float w = getWidth();
        paint.setColorFilter(new PorterDuffColorFilter(tint, PorterDuff.Mode.SRC_IN));
        paint.setAlpha(alpha);
        at.set((x - r) * w, y * w - r * w, (x + r) * w, y * w + r * w);
        c.drawBitmap(blob, null, at, paint);
    }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        shade.setShader(new LinearGradient(0, h * .38f, 0, h, NIGHT & 0xFFFFFF, 0xD90B0A14, Shader.TileMode.CLAMP));
    }

    @Override protected void onDraw(Canvas c) {
        double t = SystemClock.uptimeMillis() / 1000.0;
        c.drawColor(NIGHT);
        glow(c, hue(48), 120, (float) (.22 + .10 * Math.sin(t * .23)), (float) (.52 + .05 * Math.cos(t * .31)), .46f);
        glow(c, hue(-42), 175, (float) (.62 + .12 * Math.cos(t * .19)), (float) (.02 + .06 * Math.sin(t * .27)), .44f);
        glow(c, color, 235, (float) (.86 + .05 * Math.sin(t * .37)), (float) (.20 + .05 * Math.cos(t * .29)), .48f);
        c.drawRect(0, 0, getWidth(), getHeight(), shade);
        if (moving) postInvalidateDelayed(33);
    }
}
