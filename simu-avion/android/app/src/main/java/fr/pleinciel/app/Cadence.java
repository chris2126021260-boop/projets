package fr.pleinciel.app;

import java.util.ArrayDeque;

/**
 * Règle l'envoi d'images fixes (JPEG) à un projecteur lent. Jamais plus de deux images en route : la suivante attend que
 * la page ait affiché les précédentes, donc le retard ne peut pas s'accumuler. La taille s'adapte au temps mesuré.
 * Ne dépend pas d'Android, pour pouvoir être essayé ailleurs.
 */
final class Cadence {
    /** Largeur, hauteur, qualité. */
    static final int[][] NIVEAUX = {{416, 234, 40}, {512, 288, 45}, {640, 360, 50}, {800, 450, 55}, {960, 540, 60}, {960, 540, 75}, {1280, 720, 70}};
    private static final int PAS = 31;

    private final ArrayDeque<long[]> route = new ArrayDeque<>();
    private int niveau = 2, suivante, vues;
    private long partie = -1000, change, seconde, attente = 4000;
    private double moyenne = 80, rythme;

    /** Temps à attendre avant d'envoyer une image, en millisecondes ; -1 : attendre que la page réponde. */
    synchronized long attendre(long t) {
        // une réponse perdue ne doit pas tout bloquer
        if (!route.isEmpty() && t - route.peek()[1] > 3000) {
            route.clear();
            baisser(t);
        }
        return route.size() >= 2 ? -1 : Math.max(0, partie + PAS - t);
    }

    synchronized int[] taille() {
        return NIVEAUX[niveau];
    }

    synchronized int envoyer(long t) {
        partie = t;
        route.add(new long[]{++suivante, t});
        return suivante;
    }

    synchronized void affichee(int image, long t) {
        long d = -1;
        while (!route.isEmpty() && route.peek()[0] <= image) d = t - route.poll()[1];
        if (d < 0) return;
        vues++;
        if (t - seconde > 1000) {
            rythme = vues * 1000. / (t - seconde);
            seconde = t;
            vues = 0;
        }
        moyenne += (d - moyenne) * .15;
        if (moyenne > 100 && t - change > 500) baisser(t);
        else if (moyenne < 60 && t - change > attente && niveau < NIVEAUX.length - 1) {
            niveau++;
            change = t;
        }
    }

    private void baisser(long t) {
        if (niveau > 0) {
            niveau--;
            if (t - change < attente * 2) attente = Math.min(60000, attente * 2); // ce niveau est trop lourd : on n'y revient pas de sitôt
        }
        change = t;
        moyenne = 80;
    }

    /** Entre le départ d'une image et son affichage confirmé, en millisecondes. */
    synchronized int retard() {
        return (int) moyenne;
    }

    synchronized int rythme() {
        return (int) Math.round(rythme);
    }
}
