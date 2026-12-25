package fr.lanterne.tv;

import android.content.Context;
import android.content.SharedPreferences;
import android.text.TextUtils;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Les applis de la première rangée, dans l'ordre choisi. */
final class Favs {
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("accueil", Context.MODE_PRIVATE); }

    static String raw(Context c) { return prefs(c).getString("favoris", ""); }

    static List<String> get(Context c) {
        String s = raw(c);
        return s.isEmpty() ? new ArrayList<>() : new ArrayList<>(Arrays.asList(s.split("\n")));
    }

    static void save(Context c, List<String> f) {
        prefs(c).edit().putString("favoris", TextUtils.join("\n", f)).apply();
    }

    static void toggle(Context c, String key) {
        List<String> f = get(c);
        if (!f.remove(key)) f.add(key);
        save(c, f);
    }

    /** Déplace parmi les favoris encore installés. */
    static void shift(Context c, List<Entry> apps, String key, int by) {
        List<String> shown = new ArrayList<>();
        for (String k : get(c)) for (Entry a : apps) if (a.key.equals(k)) shown.add(k);
        int i = shown.indexOf(key), j = i + by;
        if (i < 0 || j < 0 || j >= shown.size()) return;
        shown.set(i, shown.get(j));
        shown.set(j, key);
        save(c, shown);
    }
}
