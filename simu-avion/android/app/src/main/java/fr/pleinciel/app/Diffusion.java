package fr.pleinciel.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Display;
import android.view.Surface;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Relie le jeu à l'application « Plein Ciel Écran » d'un projecteur, ou à la page /v de son navigateur : un écran virtuel, propre au jeu, est filmé puis
 * envoyé par le Wi-Fi. L'écran du téléphone n'est jamais copié. Messages : [type][taille][contenu], voir EcranActivity.
 */
final class Diffusion {
    interface Suivi {
        void pret(Diffusion d);

        /** refus : le projecteur ne reconnaît pas le code. */
        void fini(Diffusion d, boolean refus);
    }

    private interface Sortie {
        void ecrire(int type, byte[] c) throws IOException;

        void vider() throws IOException;
    }

    private static final int[][] TAILLES = {{1280, 720}, {1024, 576}, {640, 360}};
    private static final int MAX_ATTENTE = 14;

    private static final class Message {
        final int type;
        final byte[] c;

        Message(int type, byte[] c) {
            this.type = type;
            this.c = c;
        }
    }

    private final Handler principal = new Handler(Looper.getMainLooper());
    private final Suivi suivi;
    private final Socket s = new Socket();
    /** La page du projecteur, sinon null. Elle a besoin de l'heure de chaque image. */
    private final Serveur.Vue page;
    private final Regulateur regle = new Regulateur();
    /** Images fixes au lieu de la vidéo ; null pour la vidéo. */
    private final Cadence cadence;
    private ImageReader photos;
    private Image derniere;
    private Bitmap brute, reduite;
    private volatile Handler atelier;
    private final int l, h;
    private volatile boolean coupe, veutCle;
    private long debut = -1, compte;
    private volatile long depart;
    private int debit;
    private final LinkedBlockingQueue<Message> file = new LinkedBlockingQueue<>(400);
    private final AtomicInteger images = new AtomicInteger();
    private HandlerThread fil;
    private MediaCodec codec;
    private Surface surface;
    private VirtualDisplay ecran;
    private boolean fini, sauter;
    private long demande;
    private volatile int hz;

    Diffusion(Context x, String hote, int port, String code, Suivi suivi) {
        this.suivi = suivi;
        page = null;
        cadence = null;
        l = TAILLES[0][0];
        h = TAILLES[0][1];
        Thread t = new Thread(() -> {
            boolean refus = false;
            try {
                s.setTcpNoDelay(true);
                s.setSendBufferSize(192 * 1024); // petit : le retard se voit tout de suite, au lieu de s'accumuler
                s.connect(new InetSocketAddress(InetAddress.getByName(hote), port), 4000);
                s.setSoTimeout(8000);
                DataOutputStream o = new DataOutputStream(new BufferedOutputStream(s.getOutputStream(), 1 << 16));
                InputStream e = s.getInputStream();
                o.write(("PLEINCIEL " + code + "\n").getBytes(StandardCharsets.US_ASCII));
                o.flush();
                StringBuilder r = new StringBuilder();
                for (int c; (c = e.read()) != '\n'; ) {
                    if (c < 0 || r.length() > 20) throw new IOException("réponse inconnue");
                    r.append((char) c);
                }
                if (!r.toString().equals("OK")) {
                    refus = true;
                    throw new IOException("code refusé");
                }
                envoyer(new Sortie() {
                    @Override
                    public void ecrire(int type, byte[] c) throws IOException {
                        o.writeByte(type);
                        o.writeInt(c.length);
                        o.write(c);
                    }

                    @Override
                    public void vider() throws IOException {
                        o.flush();
                    }
                });
                principal.post(() -> demarrer(x));
                while (e.read() >= 0) ; // le projecteur donne un signe de vie chaque seconde
            } catch (IOException | RuntimeException e) {
                Log.i("PleinCiel", "projecteur : " + e);
            }
            boolean non = refus;
            principal.post(() -> finir(non));
        }, "pleinciel-projecteur");
        t.setDaemon(true);
        t.start();
    }

    /** Vers le navigateur du projecteur, qui vient d'ouvrir la page. */
    Diffusion(Context x, Serveur.Vue page, Suivi suivi) {
        this.suivi = suivi;
        this.page = page;
        cadence = page.petit == 3 ? new Cadence() : null;
        int[] d = TAILLES[page.petit == 1 || page.petit == 2 ? page.petit : 0];
        l = d[0];
        h = d[1];
        debit = regle.debit();
        page.retour = m -> {
            if (cadence != null) {
                Handler a = atelier;
                if (a == null || !m.matches("r\\d{1,9}")) return;
                cadence.affichee(Integer.parseInt(m.substring(1)), SystemClock.uptimeMillis());
                a.post(this::photo);
            } else if (m.equals("k")) veutCle = true;
            else if (depart != 0 && m.matches("r\\d{1,9}")) regle.recue(Integer.parseInt(m.substring(1)), maintenant());
        };
        envoyer(new Sortie() {
            @Override
            public void ecrire(int type, byte[] c) throws IOException {
                page.ecrire(type, c);
            }

            @Override
            public void vider() throws IOException {
                page.vider();
            }
        });
        principal.post(() -> demarrer(x));
    }

    private void envoyer(Sortie o) {
        Thread t = new Thread(() -> ecrire(o), "pleinciel-diffusion");
        t.setDaemon(true);
        t.start();
    }

    Display ecran() {
        return ecran == null ? null : ecran.getDisplay();
    }

    private MediaCodec encodeur(boolean fin) throws IOException {
        MediaFormat f = MediaFormat.createVideoFormat("video/avc", l, h);
        f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
        f.setInteger(MediaFormat.KEY_BIT_RATE, page == null ? 9_000_000 : regle.debit());
        f.setInteger(MediaFormat.KEY_FRAME_RATE, page == null ? 60 : 30);
        f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, page == null ? 4 : 2);
        f.setInteger(MediaFormat.KEY_PRIORITY, 0);
        f.setLong(MediaFormat.KEY_REPEAT_PREVIOUS_FRAME_AFTER, 100_000);
        if (page != null) f.setFloat("max-fps-to-encoder", 30); // un navigateur de projecteur ne suit pas à 60
        if (page != null && fin) f.setInteger(MediaFormat.KEY_BITRATE_MODE, MediaCodecInfo.EncoderCapabilities.BITRATE_MODE_CBR);
        MediaCodec codec = MediaCodec.createEncoderByType("video/avc");
        try {
            codec.setCallback(new MediaCodec.Callback() {
                @Override
                public void onInputBufferAvailable(MediaCodec m, int i) {
                }

                @Override
                public void onOutputBufferAvailable(MediaCodec m, int i, MediaCodec.BufferInfo b) {
                    try {
                        ByteBuffer t = m.getOutputBuffer(i);
                        t.position(b.offset).limit(b.offset + b.size);
                        image(m, t, b.flags, b.presentationTimeUs);
                        m.releaseOutputBuffer(i, false);
                    } catch (IllegalStateException e) {
                        Log.i("PleinCiel", "image tardive"); // en cours d'arrêt
                    }
                }

                @Override
                public void onError(MediaCodec m, MediaCodec.CodecException e) {
                    Log.e("PleinCiel", "encodeur", e);
                    principal.post(() -> finir(false));
                }

                @Override
                public void onOutputFormatChanged(MediaCodec m, MediaFormat f) {
                }
            }, new Handler(fil.getLooper()));
            codec.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
            return codec;
        } catch (RuntimeException e) {
            codec.release();
            throw e;
        }
    }

    private void demarrer(Context x) {
        if (fini) return;
        try {
            fil = new HandlerThread("pleinciel-image");
            fil.start();
            if (cadence != null) {
                atelier = new Handler(fil.getLooper());
                photos = ImageReader.newInstance(l, h, PixelFormat.RGBA_8888, 3);
                photos.setOnImageAvailableListener(r -> {
                    if (coupe) return;
                    Image n = r.acquireLatestImage();
                    if (n == null) return;
                    if (derniere != null) derniere.close();
                    derniere = n;
                    photo();
                }, atelier);
                surface = photos.getSurface();
            } else {
                try {
                    codec = encodeur(true);
                } catch (IOException | RuntimeException e) { // réglage fin refusé par ce téléphone
                    Log.i("PleinCiel", "encodeur simple : " + e);
                    codec = encodeur(false);
                }
                surface = codec.createInputSurface();
                codec.start();
            }
            // écran privé : seul le jeu peut s'y afficher, et rien d'autre du téléphone n'y paraît
            ecran = ((DisplayManager) x.getSystemService(Context.DISPLAY_SERVICE)).createVirtualDisplay("Projecteur", l, h, 213 * h / 720, surface,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION | DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY);
            if (hz > 0) file.offer(new Message(3, ByteBuffer.allocate(4).putInt(hz).array()));
            suivi.pret(this);
        } catch (IOException | RuntimeException e) {
            Log.e("PleinCiel", "image du projecteur", e);
            finir(false);
        }
    }

    private void image(MediaCodec m, ByteBuffer t, int drapeaux, long us) {
        if ((drapeaux & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0) {
            byte[] c = new byte[t.remaining() + 4];
            ByteBuffer.wrap(c).putShort((short) l).putShort((short) h).put(t);
            file.offer(new Message(0, c));
            return;
        }
        boolean cle = (drapeaux & MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0;
        if (page != null) {
            image(m, t, cle, us);
            return;
        }
        // Wi-Fi ou projecteur en retard : on saute des images jusqu'à la prochaine image complète, pour rester en direct
        if (images.get() > MAX_ATTENTE) sauter = true;
        if (sauter && cle && images.get() < 4) sauter = false;
        if (sauter) {
            if (images.get() < 4) demander(m);
            return;
        }
        byte[] c = new byte[t.remaining()];
        t.get(c);
        images.incrementAndGet();
        if (!file.offer(new Message(1, c))) images.decrementAndGet();
    }

    /** Envoie l'image la plus récente si la page a fini d'afficher les précédentes. Sur le fil « pleinciel-image ». */
    private void photo() {
        if (coupe || derniere == null) return;
        long t = SystemClock.uptimeMillis(), a = cadence.attendre(t);
        atelier.removeCallbacks(plusTard);
        if (a != 0) {
            atelier.postDelayed(plusTard, a < 0 ? 500 : a);
            return;
        }
        int[] n = cadence.taille();
        Image.Plane p = derniere.getPlanes()[0];
        ByteBuffer b = p.getBuffer();
        // selon les téléphones, les lignes sont plus larges que l'image et la dernière peut être incomplète
        int large = p.getRowStride() / p.getPixelStride(), haut = Math.min(h, b.remaining() / p.getRowStride());
        if (brute == null || brute.getWidth() != large || brute.getHeight() != haut) brute = Bitmap.createBitmap(large, haut, Bitmap.Config.ARGB_8888);
        brute.copyPixelsFromBuffer(b);
        derniere.close();
        derniere = null;
        if (reduite == null || reduite.getWidth() != n[0]) {
            reduite = Bitmap.createBitmap(n[0], n[1], Bitmap.Config.ARGB_8888);
            reduite.setHasAlpha(false);
        }
        new Canvas(reduite).drawBitmap(brute, new Rect(0, 0, l, haut), new Rect(0, 0, n[0], n[1]), new Paint(Paint.FILTER_BITMAP_FLAG));
        ByteArrayOutputStream o = new ByteArrayOutputStream(60000);
        int numero = cadence.envoyer(t);
        o.write(numero >>> 24);
        o.write(numero >>> 16);
        o.write(numero >>> 8);
        o.write(numero);
        reduite.compress(Bitmap.CompressFormat.JPEG, n[2], o);
        file.offer(new Message(6, o.toByteArray()));
        if (++compte % 300 == 0) Log.i("PleinCiel", "page : " + mesure());
    }

    private final Runnable plusTard = this::photo;

    /** Ce que mesure la liaison, pour l'afficher sur le téléphone. */
    String mesure() {
        if (page == null) return "";
        if (cadence == null) return "vidéo, retard " + regle.retard() + " ms";
        return "retard " + cadence.retard() + " ms, " + cadence.rythme() + " images/s, " + cadence.taille()[0] + "x" + cadence.taille()[1];
    }

    private int maintenant() {
        return (int) ((System.nanoTime() - depart) / 100_000);
    }

    /** Image pour la page : elle porte son heure, et la page répond en la recevant. */
    private void image(MediaCodec m, ByteBuffer t, boolean cle, long us) {
        if (debut < 0) {
            debut = us;
            depart = System.nanoTime();
        }
        int heure = (int) ((us - debut) / 100);
        if (regle.deborde(maintenant()))
            for (Message v : file)
                if ((v.type == 1 || v.type == 2 || v.type == 5) && file.remove(v) && v.type == 1) regle.jetee(ByteBuffer.wrap(v.c).getInt());
        if (regle.garder(cle, heure)) {
            byte[] c = new byte[t.remaining() + 4];
            ByteBuffer.wrap(c).putInt(heure).put(t);
            if (!file.offer(new Message(1, c))) regle.jetee(heure);
        }
        if (cle) veutCle = false;
        if (veutCle || regle.attendCle()) demander(m);
        int d = regle.debit();
        if (Math.abs(d - debit) > debit / 20) {
            debit = d;
            Bundle b = new Bundle();
            b.putInt(MediaCodec.PARAMETER_KEY_VIDEO_BITRATE, d);
            m.setParameters(b);
        }
        if (++compte % 300 == 0) Log.i("PleinCiel", "page : retard " + regle.retard() + " ms, " + d / 1000 + " kbit/s, " + l + "x" + h);
    }

    /** Demande une image complète à l'encodeur. */
    private void demander(MediaCodec m) {
        long d = SystemClock.uptimeMillis();
        if (d - demande < 250) return;
        demande = d;
        Bundle b = new Bundle();
        b.putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0);
        m.setParameters(b);
    }

    /** Son du jeu, 16 bits stéréo, depuis la page. */
    void son(int hz, byte[] c) {
        if (this.hz != hz) {
            this.hz = hz;
            file.offer(new Message(3, ByteBuffer.allocate(4).putInt(hz).array()));
        }
        if (page == null) {
            if (images.get() <= MAX_ATTENTE) file.offer(new Message(2, c));
        } else if (file.size() < 12) file.offer(cadence != null || regle.debit() < 2_000_000 ? new Message(5, Regulateur.alleger(c)) : new Message(2, c));
    }

    private void ecrire(Sortie o) {
        try {
            while (!coupe) {
                Message m = file.poll(1, TimeUnit.SECONDS);
                if (m == null) m = new Message(4, new byte[0]);
                o.ecrire(m.type, m.c);
                if (m.type == 1 && page == null) images.decrementAndGet();
                if (file.isEmpty()) o.vider();
            }
        } catch (IOException | InterruptedException e) {
            fermer();
        }
    }

    private void fermer() {
        coupe = true;
        if (page != null) page.fermer();
        try {
            s.close();
        } catch (IOException ignore) {
        }
    }

    /** Sur le fil principal. */
    void finir(boolean refus) {
        if (fini) return;
        fini = true;
        fermer();
        if (ecran != null) ecran.release();
        if (codec != null) codec.release();
        if (photos != null) atelier.post(() -> {
            if (derniere != null) derniere.close();
            derniere = null;
            photos.close();
        });
        if (surface != null) surface.release();
        if (fil != null) fil.quitSafely();
        suivi.fini(this, refus);
    }
}
