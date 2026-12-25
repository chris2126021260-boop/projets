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
    static final String[] THEMES = {"Selon l'appli", "Arc-en-ciel", "Coucher de soleil", "Océan", "Forêt", "Bonbon"};
    static final String[] ABOUT = {"Suit l'icône choisie", "Change à chaque appli", "Orange et rose", "Bleu et turquoise", "Vert et doré", "Rose et violet"};
    private static final float[][] HUES = {null, null, {16, 334, 44}, {200, 232, 172}, {140, 92, 170}, {322, 276, 350}};
    static int theme(Context c) { return Math.min(THEMES.length - 1, Math.max(0, Favs.prefs(c).getInt("theme", 0))); }
    static int force(Context c) { return Math.min(2, Math.max(0, Favs.prefs(c).getInt("force", 1))); }

    /** La couleur d'une appli, vue à travers l'ambiance choisie. */
    static int tinted(Context c, int color) {
        float[] h = HUES[theme(c)];
        return h == null ? color : Icons.hsv(h[0] + (Icons.hue(color) - 180) * .14f, .8f, 1f);
    }

    static final int NIGHT = 0xFF08080C;
    private final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG), shade = new Paint(), left = new Paint();
    private final Bitmap blob = Bitmap.createBitmap(128, 128, Bitmap.Config.ARGB_8888);
    private final RectF at = new RectF();
    private final float[] hsv = new float[3];
    private int color = 0xFFFF9A3C;
    boolean full = true;   // le bas s'éteint sous les rangées d'applis
    private boolean moving, still;
    private int theme, force;
    private ValueAnimator anim;

    Beam(Context c) {
        super(c);
        reload();
        Paint p = new Paint();
        p.setShader(new RadialGradient(64, 64, 64, new int[]{0xFFFFFFFF, 0x8CFFFFFF, 0x2EFFFFFF, 0x00FFFFFF},
                new float[]{0f, .38f, .7f, 1f}, Shader.TileMode.CLAMP));
        new Canvas(blob).drawRect(0, 0, 128, 128, p);
    }

    /** Relit les choix de la page Couleurs. */
    void reload() {
        theme = theme(getContext());
        force = force(getContext());
        still = Favs.prefs(getContext()).getBoolean("fixe", false);
        if (getWidth() > 0) onSizeChanged(getWidth(), getHeight(), 0, 0);
        invalidate();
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

    /** Couleur de la lueur n (0 : principale). */
    private int hue(int n, double t) {
        Color.colorToHSV(color, hsv);
        if (HUES[theme] != null) hsv[0] = HUES[theme][n];
        else {
            if (theme == 1) hsv[0] = (float) (t * 14 % 360);
            hsv[0] = (Icons.near(hsv[0], new float[]{0, -34, hsv[0] > 60 && hsv[0] < 285 ? 50 : -62}[n] * (theme == 1 ? 1.6f : 1)) + 720) % 360;
        }
        hsv[1] = Math.max(hsv[1], .78f);
        if (n == 2) hsv[2] = .8f;   // sous le texte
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
        left.setShader(new LinearGradient(w * .08f, 0, w * .62f, 0, force == 2 ? 0x9908080C : 0xE008080C, NIGHT & 0xFFFFFF, Shader.TileMode.CLAMP));
        shade.setShader(new LinearGradient(0, h * .30f, 0, h * .82f, NIGHT & 0xFFFFFF, NIGHT, Shader.TileMode.CLAMP));
    }

    @Override protected void onDraw(Canvas c) {
        double t = still ? 3 : SystemClock.uptimeMillis() / 1000.0;
        float k = new float[]{.55f, .85f, 1f}[force];
        c.drawColor(NIGHT);
        glow(c, hue(2, t), (int) (215 * k), (float) (.48 + .06 * Math.sin(t * .23)), (float) (.02 + .06 * Math.cos(t * .31)), .34f);
        glow(c, hue(1, t), (int) (235 * k), (float) (.98 + .04 * Math.cos(t * .19)), (float) (.62 + .06 * Math.sin(t * .27)), .44f);
        glow(c, hue(0, t), (int) (255 * k), (float) (.80 + .04 * Math.sin(t * .37)), (float) (.16 + .05 * Math.cos(t * .29)), .50f);
        if (force == 2) glow(c, hue(0, t), 150, (float) (.30 + .08 * Math.sin(t * .17)), 1.02f, .42f);
        c.drawRect(0, 0, getWidth(), getHeight(), left);
        if (full) c.drawRect(0, 0, getWidth(), getHeight(), shade);
        if (moving && !still) postInvalidateDelayed(33);
    }
}
