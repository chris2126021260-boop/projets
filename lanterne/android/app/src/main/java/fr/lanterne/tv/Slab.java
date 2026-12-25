package fr.lanterne.tv;

import android.animation.ArgbEvaluator;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.view.View;
import android.view.animation.OvershootInterpolator;

/** Le grand panneau de droite, découpé en vague dans l'image, aux couleurs de l'appli. */
final class Slab extends View {
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), line = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path cut = new Path();
    private int color = 0xFFFFA63D;
    private float wave = 1;
    private ValueAnimator anim;

    Slab(Context c) {
        super(c);
        line.setStyle(Paint.Style.STROKE);
    }

    void to(int target, boolean still) {
        if (anim != null) anim.cancel();
        if (target == color) return;
        if (still) { color = target; wave = 1; invalidate(); return; }
        final int from = color;
        final ArgbEvaluator mix = new ArgbEvaluator();
        final OvershootInterpolator spring = new OvershootInterpolator(3.2f);
        anim = ValueAnimator.ofFloat(0, 1);
        anim.setDuration(460);
        anim.addUpdateListener(a -> {
            float p = a.getAnimatedFraction();
            color = (int) mix.evaluate(p, from, target);
            wave = .35f + .65f * spring.getInterpolation(p);
            invalidate();
        });
        anim.start();
    }

    /** Le bord découpé, décalé vers la gauche de "by". */
    private void edge(float by) {
        float w = getWidth(), h = getHeight();
        cut.reset();
        cut.moveTo(w * .655f - by, 0);
        cut.cubicTo(w * (.655f - .115f * wave) - by, h * .30f, w * (.575f + .055f * wave) - by, h * .62f, w * .565f - by, h);
        cut.lineTo(w + 9, h);
        cut.lineTo(w + 9, 0);
        cut.close();
    }

    private void layer(Canvas c, float by, int from, int to) {
        edge(by);
        fill.setShader(new LinearGradient(getWidth() * .55f, 0, getWidth(), getHeight(), from, to, Shader.TileMode.CLAMP));
        c.drawPath(cut, fill);
    }

    @Override protected void onDraw(Canvas c) {
        float w = getWidth(), h = getHeight(), u = w / 960f, hue = Icons.hue(color);
        // ombre, puis trois épaisseurs de papier
        for (int i = 4; i >= 1; i--) layer(c, (26 + i * 4) * u, 0x1F000000, 0x1F000000);
        layer(c, 26 * u, Icons.hsv(hue + 70, .72f, 1f), Icons.hsv(hue + 40, .85f, .9f));
        layer(c, 13 * u, Icons.hsv(hue + 34, .55f, 1f), Icons.hsv(hue + 12, .75f, 1f));
        layer(c, 0, Card.deep(color, -12), Card.deep(color, 44));
        c.save();
        c.clipPath(cut);
        float x = w * .80f, y = h * .39f;
        for (int i = 0; i < 5; i++) {   // ondes autour du logo
            line.setStrokeWidth((20 - i * 2.5f) * u);
            line.setColor(((44 - i * 8) << 24) | 0xFFFFFF);
            c.drawCircle(x, y, (138 + i * 44) * u, line);
        }
        c.restore();
    }
}
