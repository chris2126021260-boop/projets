package fr.pleinciel.ecran;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.MediaCodec;
import android.media.MediaFormat;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Html;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/** L'écran : un QR code, puis l'image et le son envoyés par le téléphone. Aucun calcul de jeu ici : 1 Go de RAM suffit. */
public class EcranActivity extends Activity implements SurfaceHolder.Callback {
    private static final String LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final Handler h = new Handler(Looper.getMainLooper());
    private LinearLayout attente;
    private TextView texte;
    private ImageView qr;
    private SurfaceView image;
    private volatile Surface surface;
    private volatile boolean recu;
    private Accueil accueil;
    private String code, montre = "";
    private WifiManager.WifiLock wifi;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // le code reste le même d'une fois sur l'autre : le téléphone retrouve le projecteur sans scanner à nouveau
        SharedPreferences p = getSharedPreferences("ecran", MODE_PRIVATE);
        code = p.getString("code", null);
        if (code == null) {
            SecureRandom r = new SecureRandom();
            StringBuilder c = new StringBuilder();
            for (int i = 0; i < 8; i++) c.append(LETTRES.charAt(r.nextInt(LETTRES.length())));
            code = c.toString();
            p.edit().putString("code", code).apply();
        }
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundColor(Color.BLACK);
        image = new SurfaceView(this);
        image.getHolder().addCallback(this);
        f.addView(image, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        attente = new LinearLayout(this);
        attente.setBackgroundColor(0xFF0B1118);
        attente.setGravity(Gravity.CENTER);
        texte = new TextView(this);
        texte.setTextColor(0xFFEAF0F5);
        texte.setLineSpacing(0, 1.25f);
        qr = new ImageView(this);
        attente.addView(texte, new LinearLayout.LayoutParams(0, -2, 1));
        attente.addView(qr);
        f.addView(attente, new FrameLayout.LayoutParams(-1, -1));
        f.addOnLayoutChangeListener((v, l, t, r, bas, a, c, d, e) -> h.post(this::proportions));
        setContentView(f);
        plein();
    }

    @SuppressWarnings("deprecation")
    private void plein() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    /** Image en 16/9 au milieu de l'écran, et tailles du texte d'après la hauteur, quelle que soit la densité annoncée. */
    private void proportions() {
        View f = (View) image.getParent();
        int l = f.getWidth(), t = f.getHeight(), li = Math.min(l, t * 16 / 9), hi = Math.min(t, l * 9 / 16);
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) image.getLayoutParams();
        if (l == 0 || p.width == li && p.height == hi) return;
        p.width = li;
        p.height = hi;
        image.setLayoutParams(p);
        texte.setTextSize(TypedValue.COMPLEX_UNIT_PX, hi * .038f);
        texte.setPadding(0, 0, hi / 12, 0);
        attente.setPadding(l / 14, t / 14, l / 14, t / 14);
        qr.setLayoutParams(new LinearLayout.LayoutParams(hi * 6 / 10, hi * 6 / 10));
    }

    @Override
    protected void onStart() {
        super.onStart();
        new Thread(() -> { // pas de réseau sur le fil de l'affichage
            try {
                Accueil a = new Accueil(code, this::recevoir, 8095, 8096, 8097, 0);
                h.post(() -> {
                    if (accueil != null) accueil.fermer();
                    accueil = a;
                    Log.i("PleinCielEcran", "écran prêt, port " + a.port() + " code " + code);
                });
            } catch (IOException e) {
                Log.e("PleinCielEcran", "accueil", e);
            }
        }).start();
        WifiManager w = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (w != null) {
            wifi = w.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "pleinciel");
            wifi.acquire();
        }
        h.post(veille);
    }

    @Override
    protected void onStop() {
        h.removeCallbacks(veille);
        if (accueil != null) accueil.fermer();
        accueil = null;
        if (wifi != null && wifi.isHeld()) wifi.release();
        super.onStop();
    }

    private final Runnable veille = new Runnable() {
        @Override
        public void run() {
            h.postDelayed(this, 1000);
            attente.setVisibility(recu ? View.GONE : View.VISIBLE);
            if (recu || accueil == null) return;
            String a = Accueil.adresse(), lien = a == null ? "" : "http://" + a + ":" + accueil.port() + "/?c=" + code;
            if (lien.equals(montre) && qr.getDrawable() != null) return;
            montre = lien;
            String titre = "<big><big><b>%s</b></big></big><br><br>";
            if (a == null) {
                qr.setVisibility(View.GONE);
                texte.setText(Html.fromHtml(String.format(titre, "Le projecteur n’est pas sur le réseau") + "Connecte-le au Wi-Fi de la maison. Le QR code apparaîtra tout seul."));
                return;
            }
            texte.setText(Html.fromHtml(String.format(titre, "Ton téléphone est la télécommande") + "1. Mets le téléphone sur le même Wi-Fi.<br>2. Vise ce QR code avec l’appareil photo.<br>3. Touche « Ouvrir Plein Ciel »."));
            int[][] q = Qr.coder(lien);
            int n = q.length + 8;
            Bitmap m = Bitmap.createBitmap(n * 8, n * 8, Bitmap.Config.RGB_565);
            m.eraseColor(Color.WHITE);
            for (int y = 0; y < n * 8; y++)
                for (int x = 0; x < n * 8; x++) {
                    int r = y / 8 - 4, c = x / 8 - 4;
                    if (r >= 0 && c >= 0 && r < q.length && c < q.length && q[r][c] == 1) m.setPixel(x, y, Color.BLACK);
                }
            qr.setImageBitmap(m);
            qr.setVisibility(View.VISIBLE);
        }
    };

    @Override
    public void surfaceCreated(SurfaceHolder s) {
        surface = s.getSurface();
    }

    @Override
    public void surfaceChanged(SurfaceHolder s, int f, int l, int t) {
        surface = s.getSurface();
    }

    @Override
    public void surfaceDestroyed(SurfaceHolder s) {
        surface = null;
        if (accueil != null) accueil.couper();
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) plein();
    }

    /* ---------- image et son : [type][taille sur 4 octets][contenu] ---------- */

    private void recevoir(InputStream e, OutputStream o, Socket s) throws IOException {
        BlockingQueue<byte[]> images = new ArrayBlockingQueue<>(30), sons = new ArrayBlockingQueue<>(12);
        AtomicBoolean fini = new AtomicBoolean();
        Accueil.fil("vie", () -> {
            try {
                while (!fini.get()) {
                    o.write(1);
                    Thread.sleep(1000);
                }
            } catch (IOException | InterruptedException ignore) {
            }
        });
        DataInputStream d = new DataInputStream(e);
        try {
            while (true) {
                int type = d.readUnsignedByte(), n = d.readInt();
                if (n < 0 || n > 6 << 20) throw new IOException("message refusé");
                byte[] c = new byte[n];
                d.readFully(c);
                if (type == 0) {
                    ByteBuffer t = ByteBuffer.wrap(c);
                    int l = t.getShort(), hau = t.getShort();
                    byte[] csd = new byte[n - 4];
                    t.get(csd);
                    Accueil.fil("image", () -> decoder(l, hau, csd, images, fini, s));
                } else if (type == 1) {
                    // projecteur en retard : on attend ici, le téléphone le voit et saute des images
                    while (!images.offer(c, 500, TimeUnit.MILLISECONDS)) if (fini.get()) return;
                } else if (type == 2) {
                    while (!sons.offer(c)) sons.poll(); // le son en retard est jeté
                } else if (type == 3) {
                    int hz = ByteBuffer.wrap(c).getInt();
                    if (hz >= 8000 && hz <= 192000) Accueil.fil("son", () -> jouer(hz, sons, fini));
                }
            }
        } catch (InterruptedException ignore) {
        } finally {
            fini.set(true);
            recu = false;
            Log.i("PleinCielEcran", "liaison finie");
        }
    }

    private void decoder(int l, int t, byte[] csd, BlockingQueue<byte[]> images, AtomicBoolean fini, Socket s) {
        MediaCodec m = null;
        int vues = 0;
        try {
            for (int i = 0; surface == null && i < 50; i++) Thread.sleep(100);
            // SPS et PPS, séparés par 00 00 00 01
            int k = 4;
            while (k + 4 < csd.length && !(csd[k] == 0 && csd[k + 1] == 0 && csd[k + 2] == 0 && csd[k + 3] == 1)) k++;
            MediaFormat f = MediaFormat.createVideoFormat("video/avc", l, t);
            if (k + 4 < csd.length) {
                // deux tableaux à part : Android ignore le décalage d'un morceau de tableau et relirait le début
                f.setByteBuffer("csd-0", ByteBuffer.wrap(Arrays.copyOfRange(csd, 0, k)));
                f.setByteBuffer("csd-1", ByteBuffer.wrap(Arrays.copyOfRange(csd, k, csd.length)));
            } else f.setByteBuffer("csd-0", ByteBuffer.wrap(csd));
            if (Build.VERSION.SDK_INT >= 30) f.setInteger(MediaFormat.KEY_LOW_LATENCY, 1);
            m = MediaCodec.createDecoderByType("video/avc");
            m.configure(f, surface, null, 0);
            m.start();
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            byte[] c = null;
            while (!fini.get()) {
                if (c == null) c = images.poll(4, TimeUnit.MILLISECONDS);
                if (c != null) {
                    int i = m.dequeueInputBuffer(4000);
                    if (i >= 0) {
                        ByteBuffer b = m.getInputBuffer(i);
                        b.clear();
                        b.put(c);
                        m.queueInputBuffer(i, 0, c.length, System.nanoTime() / 1000, 0);
                        c = null;
                    }
                }
                int garde = -1; // seule la plus récente est montrée
                for (int i; (i = m.dequeueOutputBuffer(info, 0)) != MediaCodec.INFO_TRY_AGAIN_LATER; )
                    if (i >= 0) {
                        if (garde >= 0) m.releaseOutputBuffer(garde, false);
                        garde = i;
                    }
                if (garde >= 0) {
                    m.releaseOutputBuffer(garde, true);
                    if (vues++ == 0) recu = true;
                    if (vues % 100 == 1) Log.i("PleinCielEcran", "images affichées : " + vues);
                }
            }
        } catch (IOException | InterruptedException | RuntimeException e) {
            Log.e("PleinCielEcran", "image", e);
            try {
                s.close(); // le téléphone recommencera
            } catch (IOException ignore) {
            }
        } finally {
            if (m != null) m.release();
        }
    }

    @SuppressWarnings("deprecation")
    private void jouer(int hz, BlockingQueue<byte[]> sons, AtomicBoolean fini) {
        int min = AudioTrack.getMinBufferSize(hz, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_16BIT);
        AudioTrack a = null;
        try {
            a = new AudioTrack(AudioManager.STREAM_MUSIC, hz, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, hz * 4 / 16), AudioTrack.MODE_STREAM);
            a.play();
            while (!fini.get()) {
                byte[] c = sons.poll(500, TimeUnit.MILLISECONDS);
                if (c != null) a.write(c, 0, c.length);
            }
        } catch (InterruptedException | RuntimeException e) {
            Log.e("PleinCielEcran", "son", e);
        } finally {
            if (a != null) a.release();
        }
    }
}
