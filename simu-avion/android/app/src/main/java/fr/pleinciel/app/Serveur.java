package fr.pleinciel.app;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Petit serveur local du mode télé : il donne le jeu à la télé, la télécommande au téléphone, et relaie les messages
 * entre les deux. Tout reste sur le Wi-Fi de la maison. Ne dépend pas d'Android, pour pouvoir être essayé ailleurs.
 */
final class Serveur {
    interface Fichiers {
        InputStream ouvrir(String chemin) throws IOException;
    }

    /** Reçoit le son du jeu (16 bits stéréo) quand un projecteur est relié. */
    interface Son {
        void recevoir(int hz, byte[] c);
    }

    /** Le navigateur d'un projecteur veut l'image du jeu (page /v). */
    interface Flux {
        void arrive(Vue v);

        void parti(Vue v);
    }

    private static final String LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int MAX_MESSAGE = 1 << 20, MAX_LIENS = 24;

    private final Fichiers fichiers;
    private final File appli;
    /** vrai : le téléphone partage le jeu, et une télé du réseau peut l'ouvrir dans son navigateur. */
    private final boolean partage;
    private final ServerSocket ecoute;
    final String code;
    private final Map<Integer, Lien> manettes = new ConcurrentHashMap<>();
    private final AtomicInteger suivant = new AtomicInteger(), ouverts = new AtomicInteger();
    private Lien tele;
    volatile Son son;
    volatile Flux flux;

    Serveur(Fichiers fichiers, File appli, boolean partage, int... ports) throws IOException {
        this.fichiers = fichiers;
        this.appli = appli;
        this.partage = partage;
        SecureRandom h = new SecureRandom();
        StringBuilder c = new StringBuilder();
        for (int i = 0; i < 6; i++) c.append(LETTRES.charAt(h.nextInt(LETTRES.length())));
        code = c.toString();
        ServerSocket s = null;
        for (int p : ports) {
            try {
                s = new ServerSocket();
                s.setReuseAddress(true);
                s.bind(new InetSocketAddress(p), 50);
                break;
            } catch (IOException e) {
                s.close();
                s = null;
            }
        }
        if (s == null) throw new IOException("aucun port libre");
        ecoute = s;
        fil("accueil", () -> {
            while (!ecoute.isClosed()) {
                try {
                    Socket q = ecoute.accept();
                    fil("client", () -> servir(q));
                } catch (IOException e) {
                    if (!ecoute.isClosed()) attendre(50);
                }
            }
        });
    }

    int port() {
        return ecoute.getLocalPort();
    }

    void fermer() {
        try {
            ecoute.close();
        } catch (IOException ignore) {
        }
        for (Lien l : manettes.values()) l.fermer();
        synchronized (this) {
            if (tele != null) tele.fermer();
        }
    }

    private static void attendre(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException ignore) {
        }
    }

    private static void fil(String nom, Runnable r) {
        Thread t = new Thread(r, "pleinciel-" + nom);
        t.setDaemon(true);
        t.start();
    }

    /** Adresses de cet appareil sur le réseau de la maison, le Wi-Fi d'abord. */
    static List<String> adresses() {
        List<String> bien = new ArrayList<>(), autres = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                String nom = n.getName();
                if (!n.isUp() || n.isLoopback() || nom.startsWith("rmnet") || nom.startsWith("tun") || nom.startsWith("ccmni") || nom.startsWith("dummy")) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses()))
                    if (a instanceof Inet4Address && a.isSiteLocalAddress())
                        (nom.startsWith("wlan") || nom.startsWith("eth") || nom.startsWith("ap") || nom.startsWith("swlan") ? bien : autres).add(a.getHostAddress());
            }
        } catch (IOException ignore) {
        }
        bien.addAll(autres);
        return bien;
    }

    /* ---------- HTTP ---------- */

    private void servir(Socket s) {
        boolean lien = false;
        try {
            s.setSoTimeout(20000);
            s.setTcpNoDelay(true);
            InputStream e = new BufferedInputStream(s.getInputStream());
            OutputStream o = new BufferedOutputStream(s.getOutputStream(), 1 << 16);
            String tete = ligne(e);
            String[] m = tete.split(" ");
            Map<String, String> h = new HashMap<>();
            for (String l; !(l = ligne(e)).isEmpty(); ) {
                int i = l.indexOf(':');
                if (i > 0 && h.size() < 80) h.put(l.substring(0, i).trim().toLowerCase(java.util.Locale.ROOT), l.substring(i + 1).trim());
            }
            if (m.length < 2 || !m[0].equals("GET") && !m[0].equals("HEAD")) {
                tete(o, "405 Method Not Allowed", "text/plain", 0, null);
                return;
            }
            int q = m[1].indexOf('?');
            String chemin = URLDecoder.decode(q < 0 ? m[1] : m[1].substring(0, q), "UTF-8"), args = q < 0 ? "" : m[1].substring(q + 1);
            boolean local = s.getInetAddress().isLoopbackAddress(), corps = m[0].equals("GET");
            if (chemin.equals("/ws")) {
                lien = true;
                brancher(s, e, o, h, args, local);
            } else if (chemin.equals("/son") && local && son != null) {
                if (!accepter(o, h)) return;
                int hz = Integer.parseInt(args.replaceAll("\\D", ""));
                DataInputStream d = new DataInputStream(e);
                s.setSoTimeout(0);
                Lien l = new Lien(s, o, 10);
                for (byte[] c; (c = lireOctets(d, l)) != null; ) {
                    Son r = son;
                    if (r != null && c.length > 0) r.recevoir(hz, c);
                }
            } else if (chemin.equals("/flux")) {
                Flux f = partage && args.startsWith("v=3&p=") ? flux : null; // une page restée ouverte depuis une ancienne version est refusée
                if (f == null) h.clear();
                if (!accepter(o, h)) return;
                s.setSendBufferSize(64 * 1024); // petit : ce qui n'est pas encore parti peut être jeté si la liaison traîne
                s.setSoTimeout(15000); // la page donne un signe de vie chaque seconde
                Vue v = new Vue(s, o, args.charAt(args.length() - 1) - '0');
                f.arrive(v);
                try {
                    DataInputStream d = new DataInputStream(e);
                    for (String x; (x = lire(d, null)) != null; ) {
                        java.util.function.Consumer<String> r = v.retour;
                        if (r != null && !x.isEmpty()) r.accept(x);
                    }
                } finally {
                    f.parti(v);
                }
            } else if (chemin.equals("/e") || chemin.equals("/plein-ciel-ecran.apk")) { // la petite application du projecteur
                if (chemin.equals("/e")) tete(o, "302 Found", "text/plain", 0, "/plein-ciel-ecran.apk");
                else {
                    java.io.ByteArrayOutputStream t = new java.io.ByteArrayOutputStream();
                    try (InputStream f = fichiers.ouvrir("/plein-ciel-ecran.apk")) {
                        copier(f, t);
                    }
                    tete(o, "200 OK", "application/vnd.android.package-archive", t.size(), null);
                    if (corps) t.writeTo(o);
                }
            } else if (chemin.equals("/infos")) {
                StringBuilder j = new StringBuilder("{\"port\":" + port() + ",\"local\":" + local + ",\"partage\":" + partage + ",\"ip\":[");
                List<String> l = adresses();
                for (int i = 0; i < l.size(); i++) j.append(i > 0 ? "," : "").append('"').append(l.get(i)).append('"');
                j.append(']');
                // le code n'est montré qu'à l'écran de jeu : celui de cet appareil, ou la télé qui a ouvert le jeu partagé
                if (local || partage) j.append(",\"code\":\"").append(code).append('"');
                byte[] b = j.append('}').toString().getBytes(StandardCharsets.UTF_8);
                tete(o, "200 OK", "application/json", b.length, null);
                if (corps) o.write(b);
            } else if (chemin.equals("/") && args.isEmpty()) {
                tete(o, "302 Found", "text/plain", 0, local ? "/?tele=1" : partage ? "/v" : "/m");
            } else if (chemin.equals("/3d")) {
                tete(o, "302 Found", "text/plain", 0, "/?tele=1");
            } else if ((chemin.equals("/appli") || chemin.equals("/plein-ciel.apk")) && appli != null) {
                if (chemin.equals("/appli")) tete(o, "302 Found", "text/plain", 0, "/plein-ciel.apk");
                else {
                    tete(o, "200 OK", "application/vnd.android.package-archive", appli.length(), null);
                    if (corps) try (InputStream f = new FileInputStream(appli)) {
                        copier(f, o);
                    }
                }
            } else {
                String p = chemin.equals("/") ? "/index.html" : chemin.equals("/m") ? "/manette.html" : chemin.equals("/v") ? "/ecran.html" : chemin;
                if (p.contains("..") || p.indexOf('\0') >= 0) throw new IOException("chemin refusé");
                try (InputStream f = fichiers.ouvrir(p)) {
                    tete(o, "200 OK", type(p), -1, null);
                    if (corps) copier(f, o);
                } catch (java.io.FileNotFoundException x) {
                    tete(o, "404 Not Found", "text/plain", 0, null);
                }
            }
            o.flush();
        } catch (IOException | RuntimeException ignore) {
            // client parti ou demande invalide
        } finally {
            if (!lien) fermer(s);
        }
    }

    private static void fermer(Socket s) {
        try {
            s.close();
        } catch (IOException ignore) {
        }
    }

    private static String ligne(InputStream e) throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = e.read()) != '\n'; ) {
            if (c < 0 || b.length() > 8000) throw new IOException("ligne coupée");
            if (c != '\r') b.append((char) c);
        }
        return b.toString();
    }

    private static void tete(OutputStream o, String etat, String type, long taille, String vers) throws IOException {
        String t = "HTTP/1.1 " + etat + "\r\nContent-Type: " + type + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n"
                + (taille >= 0 ? "Content-Length: " + taille + "\r\n" : "") + (vers != null ? "Location: " + vers + "\r\n" : "") + "\r\n";
        o.write(t.getBytes(StandardCharsets.US_ASCII));
    }

    private static void copier(InputStream f, OutputStream o) throws IOException {
        byte[] b = new byte[1 << 16];
        for (int n; (n = f.read(b)) > 0; ) o.write(b, 0, n);
    }

    static String type(String p) {
        if (p.endsWith(".js")) return "text/javascript; charset=utf-8";
        if (p.endsWith(".json")) return "application/json; charset=utf-8";
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    /* ---------- liaison télé / télécommande (WebSocket) ---------- */

    /** Répond à une demande de WebSocket. Une page d'un autre site ne peut pas s'inviter. */
    private static boolean accepter(OutputStream o, Map<String, String> h) throws IOException {
        String cle = h.get("sec-websocket-key"), origine = h.get("origin"), hote = h.get("host");
        if (cle == null || hote == null || !("http://" + hote).equalsIgnoreCase(origine)) {
            tete(o, "403 Forbidden", "text/plain", 0, null);
            o.flush();
            return false;
        }
        String accepte;
        try {
            accepte = Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-1").digest((cle + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII)));
        } catch (java.security.NoSuchAlgorithmException x) {
            throw new IOException(x);
        }
        o.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accepte + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        o.flush();
        return true;
    }

    private void brancher(Socket s, InputStream e, OutputStream o, Map<String, String> h, String args, boolean local) throws IOException {
        boolean ecran = args.equals("r=tele");
        // la télécommande doit connaître le code du QR
        boolean ok = (ecran ? local || partage : args.equals("r=m&c=" + code)) && ouverts.get() < MAX_LIENS;
        if (!ok) h.clear();
        if (!accepter(o, h)) {
            fermer(s);
            return;
        }
        // chaque côté envoie un signe de vie toutes les secondes, mais une télé qui charge le décor peut se taire longtemps,
        // et avec elle la télécommande quand les deux tournent sur le même appareil
        boolean patient = ecran || local;
        s.setSoTimeout(patient ? 90000 : 15000);
        Lien l = new Lien(s, o, patient ? 8000 : 400);
        ouverts.incrementAndGet();
        int id = 0;
        try {
            if (ecran) {
                Lien avant;
                synchronized (this) {
                    avant = tele;
                    tele = l;
                }
                if (avant != null) avant.fermer();
                for (int k : manettes.keySet()) l.envoyer("+" + k);
                for (Lien k : manettes.values()) k.envoyer("{\"tele\":1}");
            } else {
                id = suivant.incrementAndGet();
                manettes.put(id, l);
                Lien t = ecran();
                l.envoyer("{\"tele\":" + (t != null ? 1 : 0) + "}");
                if (t != null) t.envoyer("+" + id);
            }
            DataInputStream d = new DataInputStream(e);
            for (String x; (x = lire(d, l)) != null; ) {
                if (x.isEmpty()) continue;
                if (ecran) { // « 3|message » pour une télécommande, « *|message » pour toutes
                    int i = x.indexOf('|');
                    if (i < 0) continue;
                    String a = x.substring(0, i), m = x.substring(i + 1);
                    if (a.equals("*")) for (Lien k : manettes.values()) k.envoyer(m);
                    else {
                        Lien k = manettes.get(Integer.parseInt(a));
                        if (k != null) k.envoyer(m);
                    }
                } else {
                    Lien t = ecran();
                    if (t != null) t.envoyer(id + "|" + x);
                }
            }
        } catch (IOException | RuntimeException ignore) {
            // liaison coupée
        } finally {
            ouverts.decrementAndGet();
            l.fermer();
            if (ecran) {
                boolean moi;
                synchronized (this) {
                    moi = tele == l;
                    if (moi) tele = null;
                }
                if (moi) for (Lien k : manettes.values()) k.envoyer("{\"tele\":0}");
            } else {
                manettes.remove(id);
                Lien t = ecran();
                if (t != null) t.envoyer("-" + id);
            }
        }
    }

    private synchronized Lien ecran() {
        return tele;
    }

    /** Un message texte entier, "" pour un signe de vie, null à la fermeture. */
    private static String lire(DataInputStream d, Lien l) throws IOException {
        byte[] c = lireOctets(d, l);
        return c == null ? null : new String(c, StandardCharsets.UTF_8);
    }

    private static byte[] lireOctets(DataInputStream d, Lien l) throws IOException {
        byte[] tout = null;
        while (true) {
            int a = d.readUnsignedByte(), b = d.readUnsignedByte(), op = a & 15;
            long n = b & 127;
            if (n == 126) n = d.readUnsignedShort();
            else if (n == 127) n = d.readLong();
            if ((b & 128) == 0 || n < 0 || n + (tout == null ? 0 : tout.length) > MAX_MESSAGE) throw new IOException("trame refusée");
            byte[] k = new byte[4], c = new byte[(int) n];
            d.readFully(k);
            d.readFully(c);
            for (int i = 0; i < c.length; i++) c[i] ^= k[i & 3];
            if (op == 8) return null;
            if (op == 9) {
                if (l != null) l.file(10, c);
                continue;
            }
            if (op == 10) continue;
            if (tout != null) {
                byte[] t = java.util.Arrays.copyOf(tout, tout.length + c.length);
                System.arraycopy(c, 0, t, tout.length, c.length);
                c = t;
            }
            if ((a & 128) != 0) return c;
            tout = c;
        }
    }

    /** La page d'un projecteur, qui reçoit l'image et le son : un octet pour la nature du message, puis son contenu. */
    static final class Vue {
        private final Socket s;
        private final OutputStream o;
        /** 0 : vidéo ; 1 ou 2 : vidéo plus petite, pour un appareil trop lent ; 3 : images fixes, sans lecteur vidéo. */
        final int petit;
        /** Reçoit ce que dit la page : « r » et l'heure (ou le numéro) de l'image reçue, ou « k » pour demander une image complète. */
        volatile java.util.function.Consumer<String> retour;

        Vue(Socket s, OutputStream o, int petit) {
            this.s = s;
            this.o = o;
            this.petit = petit;
        }

        synchronized void ecrire(int type, byte[] c) throws IOException {
            int n = c.length + 1;
            o.write(130);
            if (n < 126) o.write(n);
            else if (n < 65536) {
                o.write(126);
                o.write(n >>> 8);
                o.write(n);
            } else {
                o.write(127);
                for (int i = 7; i >= 0; i--) o.write(i > 3 ? 0 : n >>> 8 * i);
            }
            o.write(type);
            o.write(c);
        }

        synchronized void vider() throws IOException {
            o.flush();
        }

        void fermer() {
            Serveur.fermer(s);
        }
    }

    /** Une liaison ouverte. Un fil à part écrit, pour qu'un téléphone lent ne bloque pas les autres. */
    private static final class Lien {
        private final Socket s;
        private final BlockingQueue<byte[]> aEcrire;

        Lien(Socket s, OutputStream o, int retard) {
            this.s = s;
            aEcrire = new ArrayBlockingQueue<>(retard);
            fil("envoi", () -> {
                try {
                    while (!s.isClosed()) {
                        byte[] t = aEcrire.poll(2, java.util.concurrent.TimeUnit.SECONDS);
                        if (t == null) continue;
                        o.write(t);
                        if (aEcrire.isEmpty()) o.flush();
                    }
                } catch (IOException | InterruptedException e) {
                    fermer();
                }
            });
        }

        void envoyer(String m) {
            file(1, m.getBytes(StandardCharsets.UTF_8));
        }

        void file(int op, byte[] c) {
            int n = c.length, t = n < 126 ? 2 : n < 65536 ? 4 : 10;
            byte[] f = new byte[t + n];
            f[0] = (byte) (128 | op);
            f[1] = (byte) (t == 2 ? n : t == 4 ? 126 : 127);
            for (int i = t - 1, k = n; t > 2 && i > 1; i--, k >>>= 8) f[i] = (byte) k;
            System.arraycopy(c, 0, f, t, n);
            if (!aEcrire.offer(f)) fermer(); // trop en retard : il se reconnectera
        }

        void fermer() {
            Serveur.fermer(s);
        }
    }
}
