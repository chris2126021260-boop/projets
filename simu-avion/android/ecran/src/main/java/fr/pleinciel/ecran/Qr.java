package fr.pleinciel.ecran;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/** QR code calculé sur place (octets, correction M, versions 1 à 6). Même calcul que jeu/js/qr.js. */
final class Qr {
    /** octets de données par bloc, blocs, octets de correction par bloc */
    private static final int[][] TAILLES = {{16, 1, 10}, {28, 1, 16}, {44, 1, 26}, {32, 2, 18}, {43, 2, 24}, {27, 4, 16}};
    private static final int[] EXP = new int[255], LOG = new int[256];

    static {
        for (int i = 0, x = 1; i < 255; i++) {
            EXP[i] = x;
            LOG[x] = i;
            x <<= 1;
            if (x > 255) x ^= 285;
        }
    }

    private Qr() {
    }

    private static int fois(int a, int b) {
        return a == 0 || b == 0 ? 0 : EXP[(LOG[a] + LOG[b]) % 255];
    }

    private static int[] correction(int[] d, int n) {
        int[] g = {1};
        for (int i = 0; i < n; i++) {
            int[] h = Arrays.copyOf(g, g.length + 1);
            for (int j = 0; j < g.length; j++) h[j + 1] ^= fois(g[j], EXP[i]);
            g = h;
        }
        int[] r = Arrays.copyOf(d, d.length + n);
        for (int i = 0; i < d.length; i++) {
            int k = r[i];
            if (k != 0) for (int j = 0; j < g.length; j++) r[i + j] ^= fois(g[j], k);
        }
        return Arrays.copyOfRange(r, d.length, r.length);
    }

    private static boolean masque(int m, int r, int c) {
        switch (m) {
            case 0: return (r + c) % 2 == 0;
            case 1: return r % 2 == 0;
            case 2: return c % 3 == 0;
            case 3: return (r + c) % 3 == 0;
            case 4: return (r / 2 + c / 3) % 2 == 0;
            case 5: return r * c % 2 + r * c % 3 == 0;
            case 6: return (r * c % 2 + r * c % 3) % 2 == 0;
            default: return ((r + c) % 2 + r * c % 3) % 2 == 0;
        }
    }

    private static void forme(int m, int[][] q) {
        int n = q.length, x = m << 10;
        for (int i = 4; i >= 0; i--) if ((x >> (i + 10) & 1) == 1) x ^= 0x537 << i;
        int b = (m << 10 | x) ^ 0x5412;
        for (int i = 0; i < 6; i++) q[i][8] = b >> i & 1;
        q[7][8] = b >> 6 & 1;
        q[8][8] = b >> 7 & 1;
        q[8][7] = b >> 8 & 1;
        for (int i = 9; i < 15; i++) q[8][14 - i] = b >> i & 1;
        for (int i = 0; i < 8; i++) q[8][n - 1 - i] = b >> i & 1;
        for (int i = 8; i < 15; i++) q[n - 15 + i][8] = b >> i & 1;
        q[n - 8][8] = 1;
    }

    private static int defauts(int[][] q) {
        int n = q.length, p = 0, noirs = 0;
        for (int sens = 0; sens < 2; sens++)
            for (int r = 0; r < n; r++) {
                int suite = 0, avant = -1, motif = 0;
                for (int c = 0; c < n; c++) {
                    int x = sens == 0 ? q[r][c] : q[c][r];
                    suite = x == avant ? suite + 1 : 1;
                    if (suite == 5) p += 3;
                    else if (suite > 5) p++;
                    avant = x;
                    motif = (motif << 1 | x) & 2047;
                    if (c >= 10 && (motif == 0b10111010000 || motif == 0b00001011101)) p += 40;
                    if (sens == 0) noirs += x;
                }
            }
        for (int r = 0; r < n - 1; r++)
            for (int c = 0; c < n - 1; c++)
                if (q[r][c] == q[r][c + 1] && q[r][c] == q[r + 1][c] && q[r][c] == q[r + 1][c + 1]) p += 3;
        return p + (int) (Math.abs(noirs * 100.0 / n / n - 50) / 5) * 10;
    }

    /** Lignes de 0 (blanc) et de 1 (noir), sans la marge. */
    static int[][] coder(String texte) {
        byte[] t = texte.getBytes(StandardCharsets.UTF_8);
        int v = 0;
        while (v < 6 && t.length > TAILLES[v][0] * TAILLES[v][1] - 2) v++;
        if (v == 6) throw new IllegalArgumentException("texte trop long");
        int nd = TAILLES[v][0], nb = TAILLES[v][1], ne = TAILLES[v][2], total = nd * nb, n = 21 + 4 * v;
        int[] d = new int[total];
        d[0] = 4 << 4 | t.length >> 4;
        d[1] = (t.length & 15) << 4;
        for (int i = 0; i < t.length; i++) {
            d[i + 1] |= (t[i] & 255) >> 4;
            d[i + 2] = (t[i] & 15) << 4;
        }
        for (int i = t.length + 2, k = 0; i < total; i++, k++) d[i] = k % 2 == 0 ? 236 : 17;
        int[] flux = new int[(nd + ne) * nb];
        for (int b = 0; b < nb; b++) {
            int[] bloc = Arrays.copyOfRange(d, b * nd, (b + 1) * nd), e = correction(bloc, ne);
            for (int i = 0; i < nd; i++) flux[i * nb + b] = bloc[i];
            for (int i = 0; i < ne; i++) flux[(nd + i) * nb + b] = e[i];
        }
        int[][] m = new int[n][n];
        for (int[] l : m) Arrays.fill(l, -1);
        int[][] coins = {{0, 0}, {0, n - 7}, {n - 7, 0}};
        for (int[] o : coins)
            for (int i = -1; i < 8; i++)
                for (int j = -1; j < 8; j++) {
                    int r = o[0] + i, c = o[1] + j, k = Math.max(Math.abs(i - 3), Math.abs(j - 3));
                    if (r >= 0 && c >= 0 && r < n && c < n) m[r][c] = k != 2 && k < 4 ? 1 : 0;
                }
        for (int i = 8; i < n - 8; i++) m[6][i] = m[i][6] = 1 - i % 2;
        if (v > 0)
            for (int i = -2; i < 3; i++)
                for (int j = -2; j < 3; j++) m[n - 7 + i][n - 7 + j] = Math.max(Math.abs(i), Math.abs(j)) == 1 ? 0 : 1;
        forme(0, m);
        boolean[][] libre = new boolean[n][n];
        for (int r = 0; r < n; r++) for (int c = 0; c < n; c++) libre[r][c] = m[r][c] < 0;
        int bit = 0;
        boolean haut = true;
        for (int c = n - 1; c > 0; c -= 2, haut = !haut) {
            if (c == 6) c--;
            for (int i = 0; i < n; i++) {
                int r = haut ? n - 1 - i : i;
                for (int q = c; q > c - 2; q--)
                    if (libre[r][q]) {
                        m[r][q] = bit < flux.length * 8 ? flux[bit / 8] >> (7 - bit % 8) & 1 : 0;
                        bit++;
                    }
            }
        }
        int[][] mieux = null;
        int moins = Integer.MAX_VALUE;
        for (int k = 0; k < 8; k++) {
            int[][] q = new int[n][];
            for (int r = 0; r < n; r++) {
                q[r] = m[r].clone();
                for (int c = 0; c < n; c++) if (libre[r][c] && masque(k, r, c)) q[r][c] ^= 1;
            }
            forme(k, q);
            int p = defauts(q);
            if (p < moins) {
                moins = p;
                mieux = q;
            }
        }
        return mieux;
    }
}
