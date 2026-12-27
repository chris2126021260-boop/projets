package fr.pleinciel.app;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;
import java.util.ArrayDeque;

/**
 * Garde l'image du projecteur en direct. La page dit quelle image elle vient de recevoir : si le retard monte, on baisse
 * le débit ; s'il dépasse la limite, on saute des images jusqu'à la prochaine image complète. Sans cela, le retard
 * s'accumule dans le Wi-Fi et dans le navigateur, et ne se rattrape jamais. Heures en dixièmes de milliseconde, depuis
 * la première image. Ne dépend pas d'Android, pour pouvoir être essayé ailleurs.
 */
final class Regulateur {
    private static final int MIN = 400_000, MAX = 6_000_000, LIMITE = 3500, GENE = 1300;

    /** Images envoyées dont la page n'a pas encore accusé réception. */
    private final ArrayDeque<Integer> route = new ArrayDeque<>();
    private int debit = 1_500_000, plafond = MAX, base = 1500, retard;
    private long calme, baisse = -100000;
    private boolean saute, gene;

    synchronized int debit() {
        return debit;
    }

    /** Dernier retard mesuré, en millisecondes. */
    synchronized int retard() {
        return retard / 10;
    }

    /** Vrai quand la liaison vient de prendre trop de retard : les images qui attendent encore sont à jeter. */
    synchronized boolean deborde(int t) {
        if (saute || route.isEmpty() || t - route.peek() < base + LIMITE) return false;
        saute = true;
        baisser(t, .55);
        return true;
    }

    /** Faut-il envoyer cette image ? */
    synchronized boolean garder(boolean cle, int t) {
        if (saute) {
            if (!cle || !route.isEmpty()) return false;
            saute = false;
            calme = t;
        }
        route.add(t);
        return true;
    }

    /** La liaison est vidée et n'attend plus qu'une image complète. */
    synchronized boolean attendCle() {
        return saute && route.isEmpty();
    }

    synchronized void jetee(int t) {
        route.remove(t);
    }

    synchronized void recue(int image, int t) {
        while (!route.isEmpty() && route.peek() <= image) route.poll();
        retard = Math.max(0, t - image);
        base = Math.min(base + 1, Math.max(50, retard)); // le retard normal de cette liaison
        if (saute) return;
        if (retard > base + GENE) baisser(t, .8);
        else if (t - calme > (gene ? 30000 : 12000)) { // au début, on cherche vite ce que la liaison permet
            calme = t;
            plafond = Math.min(MAX, (int) (plafond * 1.04));
            debit = Math.min(plafond, (int) (debit * (gene ? 1.15 : 1.3)));
        }
    }

    /** Son quatre fois plus léger : une seule voie, deux fois moins d'échantillons. */
    static byte[] alleger(byte[] c) {
        ShortBuffer e = ByteBuffer.wrap(c).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer();
        ByteBuffer r = ByteBuffer.allocate(e.remaining() / 4 * 2).order(ByteOrder.LITTLE_ENDIAN);
        while (e.remaining() >= 4) r.putShort((short) ((e.get() + e.get() + e.get() + e.get()) / 4));
        return r.array();
    }

    private void baisser(int t, double f) {
        calme = t;
        if (t - baisse < 7000) return;
        baisse = t;
        gene = true;
        plafond = Math.max(MIN, (int) (debit * .9));
        debit = Math.max(MIN, (int) (debit * f));
    }
}
