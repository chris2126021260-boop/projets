package fr.lanterne.tv;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Camera;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.os.SystemClock;
import android.view.View;

/** Le grand jeton en 3D : il se balance, suit la souris et se retourne quand on change d'appli. */
final class Logo extends View {
    private static final int LAYERS = 9;
    private static final long FLIP = 520;
    private final Camera cam = new Camera();
    private final Matrix m = new Matrix();
    private final Paint side = new Paint(Paint.ANTI_ALIAS_FLAG), face = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG),
            shine = new Paint(Paint.ANTI_ALIAS_FLAG), shadow = new Paint();
    private final Matrix sweep = new Matrix();
    private final float size, density;
    private Bitmap now, next;
    private int color = 0xFFFFA63D, nextColor;
    private long flipAt;
    private float aimX, aimY, tiltX, tiltY;
    private boolean moving, still;

    Logo(Context c, float size) {
        super(c);
        this.size = size;
        density = getResources().getDisplayMetrics().density;
        shine.setShader(new LinearGradient(0, 0, size * .34f, size * .12f,
                new int[]{0x00FFFFFF, 0x66FFFFFF, 0x00FFFFFF}, null, Shader.TileMode.CLAMP));
    }

    /** Le jeton tourne et montre le nouveau logo au milieu du tour. */
    void show(Bitmap b, int c) {
        if (now == null || still) { now = b; color = c; next = null; }
        else { next = b; nextColor = c; if (SystemClock.uptimeMillis() - flipAt > FLIP / 2) flipAt = SystemClock.uptimeMillis(); }
        invalidate();
    }

    /** Remplace l'image en cours par sa version nette, sans refaire le tour. */
    void sharpen(Bitmap b) {
        if (next != null) next = b; else now = b;
        invalidate();
    }

    /** Position de la souris, de -1 à 1. */
    void aim(float x, float y) { aimX = x; aimY = y; if (still) invalidate(); }

    void move(boolean on, boolean fixed) { moving = on; still = fixed; invalidate(); }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        shadow.setShader(new RadialGradient(0, 0, size * .5f, new int[]{0x8C000000, 0x59000000, 0}, new float[]{0, .5f, 1}, Shader.TileMode.CLAMP));
    }

    @Override protected void onDraw(Canvas c) {
        long ms = SystemClock.uptimeMillis();
        double t = ms / 1000.0;
        float p = Math.min(1, (ms - flipAt) / (float) FLIP);
        boolean flipping = p < 1 && !still;
        float ease = p < .5f ? 2 * p * p : 1 - (2 - 2 * p) * (2 - 2 * p) / 2;
        float turn = flipping ? ease * 180 : 0;
        if (next != null && (turn >= 90 || !flipping)) { now = next; color = nextColor; next = null; }
        if (turn >= 90) turn -= 180;
        if (now == null) return;

        tiltX += (aimX - tiltX) * .14f;
        tiltY += (aimY - tiltY) * .14f;
        float ry = turn + (still ? -16 : (float) Math.sin(t * 1.1) * 15) + tiltX * 20;
        float rx = (still ? 8 : 7 + (float) Math.sin(t * .8 + 1) * 6) - tiltY * 16;
        float bob = still ? 0 : (float) Math.sin(t * 1.4) * size * .02f;
        float pop = flipping ? 1 + .10f * (float) Math.sin(Math.PI * p) : 1;
        float cx = getWidth() / 2f, cy = getHeight() * .46f + bob, r = size / 2 * pop;

        c.save();   // ombre au sol
        c.translate(cx, getHeight() * .95f);
        c.scale(1f - bob / size, .17f);
        c.drawCircle(0, 0, size * .5f, shadow);
        c.restore();

        float thick = size * .105f;
        for (int i = 0; i <= LAYERS; i++) {
            float z = thick * (1 - i / (float) LAYERS) - thick / 2;   // du fond vers l'avant
            cam.save();
            cam.setLocation(0, 0, -size * 3.2f / 72f);
            cam.rotateX(rx);
            cam.rotateY(ry);
            cam.translate(0, 0, z);
            cam.getMatrix(m);
            cam.restore();
            c.save();
            c.translate(cx, cy);
            c.concat(m);
            if (i < LAYERS) {
                side.setColor(Icons.hsv(Icons.hue(color) - 10, .88f, .34f + .36f * i / LAYERS));
                c.drawCircle(0, 0, r, side);
            } else {
                c.save();
                float k = 2 * r / now.getWidth();
                c.scale(k, k);
                c.drawBitmap(now, -now.getWidth() / 2f, -now.getHeight() / 2f, face);
                c.restore();
                if (!still) {   // un reflet passe de temps en temps
                    float s = (float) (t % 4.5) / 1.1f;
                    if (s < 1) {
                        sweep.setTranslate(-size * .9f + s * size * 1.6f, 0);
                        shine.getShader().setLocalMatrix(sweep);
                        c.drawCircle(0, 0, r * .985f, shine);
                    }
                }
            }
            c.restore();
        }
        if (moving && !still) postInvalidateDelayed(flipping ? 0 : 25);
        else if (Math.abs(aimX - tiltX) + Math.abs(aimY - tiltY) > .02f) postInvalidateDelayed(25);
    }
}
