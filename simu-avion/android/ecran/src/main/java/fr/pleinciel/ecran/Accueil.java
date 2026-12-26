package fr.pleinciel.ecran;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/**
 * Attend le téléphone. Un navigateur (QR code) reçoit la page qui ouvre Plein Ciel ; l'application, elle, se présente
 * avec « PLEINCIEL code » puis envoie l'image et le son. Ne dépend pas d'Android, pour pouvoir être essayé ailleurs.
 */
final class Accueil {
    interface Liaison {
        /** Le téléphone est là, avec le bon code. Rend la main quand la liaison est finie. */
        void recevoir(InputStream e, OutputStream o, Socket s) throws IOException;
    }

    private final ServerSocket ecoute;
    private final String code;
    private final Liaison liaison;
    private Socket enCours;
    private int essaisRates;

    Accueil(String code, Liaison liaison, int... ports) throws IOException {
        this.code = code;
        this.liaison = liaison;
        ServerSocket s = null;
        for (int p : ports) {
            try {
                s = new ServerSocket();
                s.setReuseAddress(true);
                s.bind(new InetSocketAddress(p), 20);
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
                    if (ecoute.isClosed()) return;
                }
            }
        });
    }

    static void fil(String nom, Runnable r) {
        Thread t = new Thread(r, "ecran-" + nom);
        t.setDaemon(true);
        t.start();
    }

    int port() {
        return ecoute.getLocalPort();
    }

    void fermer() {
        fermer(ecoute);
        couper();
    }

    synchronized void couper() {
        if (enCours != null) fermer(enCours);
    }

    private static void fermer(java.io.Closeable c) {
        try {
            c.close();
        } catch (IOException ignore) {
        }
    }

    private static String ligne(InputStream e) throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = e.read()) != '\n'; ) {
            if (c < 0 || b.length() > 4000) throw new IOException("ligne coupée");
            if (c != '\r') b.append((char) c);
        }
        return b.toString();
    }

    private void servir(Socket s) {
        try {
            s.setSoTimeout(8000);
            s.setTcpNoDelay(true);
            InputStream e = new BufferedInputStream(s.getInputStream(), 1 << 16);
            OutputStream o = s.getOutputStream();
            String l = ligne(e);
            if (l.startsWith("PLEINCIEL ")) {
                boolean ok;
                synchronized (this) {
                    ok = essaisRates < 30 && l.substring(10).equals(code);
                    if (!ok) essaisRates++;
                }
                if (!ok) {
                    o.write("NON\n".getBytes(StandardCharsets.US_ASCII));
                    return;
                }
                synchronized (this) {
                    if (enCours != null) fermer(enCours);
                    enCours = s;
                }
                o.write("OK\n".getBytes(StandardCharsets.US_ASCII));
                liaison.recevoir(e, o, s);
                return;
            }
            String[] m = l.split(" ");
            while (!ligne(e).isEmpty()) ;
            boolean page = m.length > 1 && m[0].equals("GET") && (m[1].equals("/") || m[1].startsWith("/?"));
            byte[] b = page ? page(s.getLocalAddress().getHostAddress(), m[1]).getBytes(StandardCharsets.UTF_8) : new byte[0];
            o.write(("HTTP/1.1 " + (page ? "200 OK" : "404 Not Found") + "\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: "
                    + b.length + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            o.write(b);
        } catch (IOException | RuntimeException ignore) {
            // parti
        } finally {
            fermer(s);
            synchronized (this) {
                if (enCours == s) enCours = null;
            }
        }
    }

    /** La page ouverte par le QR code. Le code vient de l'adresse scannée : la page ne le révèle à personne d'autre. */
    private String page(String ici, String demande) {
        int i = demande.indexOf("c=");
        String c = i < 0 ? "" : demande.substring(i + 2).replaceAll("[^A-Z0-9]", "");
        String lien = "intent://ecran?h=" + ici + "&amp;p=" + port() + "&amp;c=" + c + "#Intent;scheme=pleinciel;package=fr.pleinciel.app;end";
        return "<!DOCTYPE html><html lang=\"fr\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Plein Ciel</title>"
                + "<style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:18px;padding:24px;box-sizing:border-box;background:#0b1118;color:#eaf0f5;font:17px/1.45 Roboto,system-ui,sans-serif}"
                + "h1{font-size:25px;line-height:1.2;margin:0}p{margin:0;color:#9fb0c0}a{background:#ffb53d;color:#1a1204;font-weight:700;font-size:19px;text-align:center;text-decoration:none;padding:17px;border-radius:10px}</style>"
                + "<h1>Le projecteur t’attend</h1><a href=\"" + lien + "\">Ouvrir Plein Ciel</a>"
                + "<p>Le jeu s’affichera sur le projecteur et les boutons resteront sur ce téléphone.</p>"
                + "<p>Rien ne se passe ? Installe d’abord la dernière version de Plein Ciel sur ce téléphone Android, puis scanne à nouveau.</p></html>";
    }

    /** L'adresse de cet appareil sur le réseau de la maison, ou null. */
    static String adresse() {
        String autre = null;
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses()))
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) {
                        if (n.getName().startsWith("wlan") || n.getName().startsWith("eth")) return a.getHostAddress();
                        autre = a.getHostAddress();
                    }
            }
        } catch (IOException | RuntimeException ignore) {
        }
        return autre;
    }
}
