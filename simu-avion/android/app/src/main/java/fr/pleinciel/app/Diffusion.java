package fr.pleinciel.app;

import android.content.Context;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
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

    private static final int L = 1280, H = 720, MAX_ATTENTE = 14;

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
    private volatile boolean coupe;
    private long debut = -1;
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

    private void demarrer(Context x) {
        if (fini) return;
        try {
            MediaFormat f = MediaFormat.createVideoFormat("video/avc", L, H);
            f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
            f.setInteger(MediaFormat.KEY_BIT_RATE, 9_000_000);
            f.setInteger(MediaFormat.KEY_FRAME_RATE, 60);
            f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 4);
            f.setInteger(MediaFormat.KEY_PRIORITY, 0);
            f.setLong(MediaFormat.KEY_REPEAT_PREVIOUS_FRAME_AFTER, 100_000);
            codec = MediaCodec.createEncoderByType("video/avc");
            fil = new HandlerThread("pleinciel-image");
            fil.start();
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
            surface = codec.createInputSurface();
            codec.start();
            // écran privé : seul le jeu peut s'y afficher, et rien d'autre du téléphone n'y paraît
            ecran = ((DisplayManager) x.getSystemService(Context.DISPLAY_SERVICE)).createVirtualDisplay("Projecteur", L, H, 213, surface,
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
            ByteBuffer.wrap(c).putShort((short) L).putShort((short) H).put(t);
            file.offer(new Message(0, c));
            return;
        }
        // Wi-Fi ou projecteur en retard : on saute des images jusqu'à la prochaine image complète, pour rester en direct
        boolean cle = (drapeaux & MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0;
        if (images.get() > MAX_ATTENTE) sauter = true;
        if (sauter && cle && images.get() < 4) sauter = false;
        if (sauter) {
            long d = SystemClock.uptimeMillis();
            if (images.get() < 4 && d - demande > 250) {
                demande = d;
                Bundle b = new Bundle();
                b.putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0);
                m.setParameters(b);
            }
            return;
        }
        int e = page == null ? 0 : 4;
        byte[] c = new byte[t.remaining() + e];
        if (debut < 0) debut = us;
        if (e > 0) ByteBuffer.wrap(c).putInt((int) ((us - debut) / 100)); // en dixièmes de milliseconde
        t.get(c, e, c.length - e);
        images.incrementAndGet();
        if (!file.offer(new Message(1, c))) images.decrementAndGet();
    }

    /** Son du jeu, 16 bits stéréo, depuis la page. */
    void son(int hz, byte[] c) {
        if (this.hz != hz) {
            this.hz = hz;
            file.offer(new Message(3, ByteBuffer.allocate(4).putInt(hz).array()));
        }
        if (images.get() <= MAX_ATTENTE) file.offer(new Message(2, c));
    }

    private void ecrire(Sortie o) {
        try {
            while (!coupe) {
                Message m = file.poll(1, TimeUnit.SECONDS);
                if (m == null) m = new Message(4, new byte[0]);
                o.ecrire(m.type, m.c);
                if (m.type == 1) images.decrementAndGet();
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
        if (surface != null) surface.release();
        if (fil != null) fil.quitSafely();
        suivi.fini(this, refus);
    }
}
