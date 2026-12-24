package fr.lanterne.tv;

import android.animation.ArgbEvaluator;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.view.View;

/** Le fond : une lueur de projecteur qui prend la couleur de l'appli sélectionnée. */
final class Beam extends View {
    static final int NIGHT = 0xFF0C0D11;
    private final Paint glow = new Paint(), shade = new Paint();
    private int color = 0xFF5A4020;
    private ValueAnimator anim;

    Beam(Context c) { super(c); }

    void to(int target) {
        if (anim != null) anim.cancel();
        if (target == color) return;
        anim = ValueAnimator.ofObject(new ArgbEvaluator(), color, target);
        anim.setDuration(420);
        anim.addUpdateListener(a -> { color = (int) a.getAnimatedValue(); build(); invalidate(); });
        anim.start();
    }

    private void build() {
        int w = getWidth(), h = getHeight();
        if (w == 0) return;
        glow.setShader(new RadialGradient(w * .80f, h * .20f, w * .72f,
                new int[]{color, alpha(color, 0x8C), alpha(color, 0)},
                new float[]{0f, .42f, 1f}, Shader.TileMode.CLAMP));
    }

    private static int alpha(int c, int a) {
        return Color.argb(a, Color.red(c), Color.green(c), Color.blue(c));
    }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        shade.setShader(new LinearGradient(0, h * .30f, 0, h * .80f,
                alpha(NIGHT, 0), NIGHT, Shader.TileMode.CLAMP));
        build();
    }

    @Override protected void onDraw(Canvas c) {
        c.drawColor(NIGHT);
        c.drawRect(0, 0, getWidth(), getHeight(), glow);
        c.drawRect(0, 0, getWidth(), getHeight(), shade);
    }
}
