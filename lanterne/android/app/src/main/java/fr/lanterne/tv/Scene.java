package fr.lanterne.tv;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.SystemClock;
import android.view.View;

/**
 * La grande image à droite de la grille. Elle est dessinée en gris une fois pour
 * toutes, puis colorée selon l'appli choisie, et se fond dans le noir à gauche.
 */
final class Scene extends View {
    static final int NIGHT = 0xFF08080C;
    private static final int[] DECOR = {R.drawable.decor_voile, R.drawable.decor_dunes, R.drawable.decor_rubans, R.drawable.decor_aurore};
    private static final byte[][] GREY = new byte[DECOR.length][];
    private static final int W = 900, H = 720;
    private static final long FADE = 420;
    private static int turn;

    private final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG), left = new Paint(), low = new Paint();
    private final RectF at = new RectF();
    private Bitmap now, before;
    private long since;
    private boolean moving, still;

    Scene(Context c) { super(c); }

    /** L'image d'une entrée. À appeler hors du fil principal, un seul fil à la fois. */
    static Bitmap paint(Context c, Entry e) {
        int n = (e.key.hashCode() & 0x7fffffff) % DECOR.length;
        if (GREY[n] == null) {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inScaled = false;
            Bitmap b = BitmapFactory.decodeResource(c.getResources(), DECOR[n], o);
            int[] px = new int[W * H];
            b.getPixels(px, 0, W, 0, 0, W, H);
            b.recycle();
            byte[] g = new byte[px.length];
            for (int i = 0; i < g.length; i++) g[i] = (byte) (px[i] & 255);
            GREY[n] = g;
        }
        float h = Beam.theme(c) == 1 ? (turn++ * 47) % 360 : Icons.hue(Beam.tinted(c, e.color));
        int[] ramp = ramp(h, Beam.force(c));
        byte[] g = GREY[n];
        int[] row = new int[W];
        Bitmap out = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        for (int y = 0, i = 0; y < H; y++) {
            for (int x = 0; x < W; x++, i++) row[x] = ramp[g[i] & 255];
            out.setPixels(row, 0, W, 0, y, W, 1);
        }
        return out;
    }

    /** Du noir teinté au blanc teinté, en passant par la couleur vive. */
    private static int[] ramp(float h, int force) {
        float[] stop = {0, .25f, .52f, .76f, 1};
        float s = force == 0 ? .72f : 1, v = force == 0 ? .72f : 1;
        int[] c = {Icons.hsv(h - 32, .75f * s, .03f), Icons.hsv(h - 32, .92f * s, (force == 2 ? .42f : .30f) * v), Icons.hsv(h - 7, .92f * s, (force == 2 ? .95f : .80f) * v),
                Icons.hsv(h + 18, .62f * s, v), Icons.hsv(h + 36, .12f, v)};
        int[] out = new int[256];
        for (int i = 0, k = 0; i < 256; i++) {
            float t = i / 255f;
            while (k < 3 && t > stop[k + 1]) k++;
            float p = Math.min(1, (t - stop[k]) / (stop[k + 1] - stop[k]));
            out[i] = Color.rgb(mix(Color.red(c[k]), Color.red(c[k + 1]), p), mix(Color.green(c[k]), Color.green(c[k + 1]), p),
                    mix(Color.blue(c[k]), Color.blue(c[k + 1]), p));
        }
        return out;
    }

    private static int mix(int a, int b, float t) { return Math.round(a + (b - a) * t); }

    void show(Bitmap b) {
        if (before != null) before.recycle();
        before = now;
        now = b;
        since = SystemClock.uptimeMillis();
        invalidate();
    }

    void move(boolean on, boolean fixed) { moving = on; still = fixed; invalidate(); }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
        int n = NIGHT & 0xFFFFFF;
        left.setShader(new LinearGradient(w * .20f, 0, w * .66f, 0, new int[]{NIGHT, 0xE6000000 | n, 0x73000000 | n, n},
                new float[]{0, .30f, .66f, 1}, Shader.TileMode.CLAMP));
        low.setShader(new LinearGradient(0, h * .52f, 0, h, n, 0xB3000000 | n, Shader.TileMode.CLAMP));
    }

    private void draw(Canvas c, Bitmap b, int alpha) {
        if (b == null) return;
        float w = getWidth(), h = getHeight(), z = still ? 1.03f : 1.05f + .025f * (float) Math.sin(SystemClock.uptimeMillis() / 6000.0);
        float bw = w * .80f * z, bh = bw * H / W, cx = w * .60f, cy = h * .5f;   // 640 de haut pour 540 : de la marge
        at.set(cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2);
        paint.setAlpha(alpha);
        c.drawBitmap(b, null, at, paint);
    }

    @Override protected void onDraw(Canvas c) {
        c.drawColor(NIGHT);
        float p = Math.min(1, (SystemClock.uptimeMillis() - since) / (float) FADE);
        if (p >= 1 && before != null) { before.recycle(); before = null; }
        draw(c, before, 255);
        draw(c, now, Math.round(255 * p));
        c.drawRect(0, 0, getWidth(), getHeight(), left);
        c.drawRect(0, 0, getWidth(), getHeight(), low);
        if (p < 1) postInvalidateOnAnimation();
        else if (moving && !still) postInvalidateDelayed(33);
    }
}
