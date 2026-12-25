package fr.lanterne.tv;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.role.RoleManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.graphics.Typeface;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.StatFs;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

/** Les réglages de Lanterne, en plein écran. Une seule activité, une page à la fois. */
public final class SettingsActivity extends Activity {
    static final String PAGE = "page", APP = "app";
    private static final int ROLE = 7;

    private float u;
    private FrameLayout root;
    private Beam beam;
    private String page, first, app, menuFocus = "";
    private LinearLayout body, line;
    private int columns, inLine;
    private String wanted;
    private View focus;
    private Card hot;
    private long roleAsked;
    private boolean alive = true;

    static Intent open(Context c, String page) { return new Intent(c, SettingsActivity.class).putExtra(PAGE, page); }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        android.util.DisplayMetrics dm = new android.util.DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(dm);
        u = Math.max(dm.widthPixels, dm.heightPixels) / 960f;
        root = new FrameLayout(this);
        beam = new Beam(this);
        beam.full = false;
        root.addView(beam);
        setContentView(root);
        first = getIntent().getStringExtra(PAGE);
        if (first == null) first = "menu";
        app = getIntent().getStringExtra(APP);
        if (state != null && state.getString(PAGE) != null) { page = state.getString(PAGE); app = state.getString(APP); }
        else page = first;
        if (Apps.cache.isEmpty()) {   // relancé seul par Android, sans l'accueil
            new Thread(() -> {
                List<Entry> got = Apps.load(getApplicationContext(), px(Tile.ROUND * 1.2f));
                runOnUiThread(() -> { if (alive) { Apps.cache = got; show(page, null, 0); } });
            }).start();
        }
    }

    @Override protected void onSaveInstanceState(Bundle o) {
        super.onSaveInstanceState(o);
        o.putString(PAGE, page);
        o.putString(APP, app);
    }

    @Override protected void onResume() {
        super.onResume();
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        beam.move(true);
        show(page, hot == null ? null : hot.key, 0);   // l'état a pu changer dehors
    }

    @Override protected void onPause() { beam.move(false); super.onPause(); }
    @Override protected void onDestroy() { alive = false; super.onDestroy(); }

    @Override public void onBackPressed() {
        if (page.equals(first)) { finish(); overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out); return; }
        if (page.equals("app")) show("applis", app, -1); else show("menu", menuFocus, -1);
    }

    // ---------- construction ----------

    private int px(float v) { return Math.round(v * u); }

    private TextView text(String s, float size, int color, boolean bold) {
        TextView v = new TextView(this);
        v.setText(s);
        v.setTextSize(TypedValue.COMPLEX_UNIT_PX, size * u);
        v.setTextColor(color);
        v.setTypeface(Typeface.create(bold ? "sans-serif-medium" : "sans-serif", Typeface.NORMAL));
        v.setIncludeFontPadding(false);
        return v;
    }

    /** Affiche une page. "way" : 1 on entre, -1 on revient, 0 sur place. */
    private void show(String name, String key, int way) {
        if (name.equals("app") && find(app) == null) name = "applis";
        page = name;
        wanted = key;
        focus = null;
        hot = null;
        line = null;
        ScrollView sv = new ScrollView(this);
        sv.setVerticalScrollBarEnabled(false);
        sv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        sv.setFocusable(false);
        sv.setClipToPadding(false);
        sv.setPadding(0, 0, 0, px(24));
        body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(px(48), px(34), px(48), px(20));
        body.setClipChildren(false);
        body.setClipToPadding(false);
        sv.addView(body);
        switch (page) {
            case "wifi": wifi(); break;
            case "son": sound(); break;
            case "couleurs": colors(); break;
            case "applis": apps(); break;
            case "app": app(); break;
            case "stockage": storage(); break;
            case "accueil": home(); break;
            case "appareil": device(); break;
            default: menu();
        }
        final View old = root.getChildCount() > 1 ? root.getChildAt(root.getChildCount() - 1) : null;
        while (root.getChildCount() > 1) root.removeViewAt(1);
        root.addView(sv);
        if (way != 0 || old == null) {
            sv.setAlpha(0f);
            sv.setTranslationX(px(70) * (way < 0 ? -1 : 1));
            sv.animate().alpha(1f).translationX(0).setDuration(300)
                    .setInterpolator(new android.view.animation.DecelerateInterpolator(2f)).start();
        }
        final View f = focus;
        if (f != null) f.post(() -> { if (f.isAttachedToWindow()) f.requestFocus(); });
    }

    private void head(String title, String sub) {
        body.addView(text(title, 38, 0xFFFFFFFF, true));
        TextView s = text(sub, 16, 0xFFEDEAF5, false);
        s.setPadding(0, px(8), 0, px(18));
        s.setLineSpacing(px(3), 1);
        body.addView(s);
    }

    private void label(String s) {
        TextView t = text(s, 16, 0xFFFFFFFF, true);
        t.setPadding(0, px(14), 0, px(8));
        body.addView(t);
        line = null;
    }

    private void grid(int n) { columns = n; line = null; }

    private Card card(String key, int icon, android.graphics.Bitmap round, String title, String sub, int color, boolean on, int height, Runnable act) {
        if (line == null || inLine == columns) {
            line = new LinearLayout(this);
            line.setClipChildren(false);
            line.setClipToPadding(false);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
            lp.bottomMargin = px(14);
            body.addView(line, lp);
            inLine = 0;
        }
        int gap = px(14), w = (px(864) - gap * (columns - 1)) / columns;
        Card c = new Card(this, u, key, icon, round, title, sub, color, on);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(w, px(height));
        if (inLine++ > 0) lp.leftMargin = gap;
        line.addView(c, lp);
        c.setOnClickListener(v -> act.run());
        c.setOnFocusChangeListener((v, f) -> { if (f) select(c); });
        c.setOnHoverListener((v, e) -> { if (e.getAction() == MotionEvent.ACTION_HOVER_ENTER) select(c); return false; });
        if (focus == null || key.equals(wanted)) focus = c;
        return c;
    }

    private void select(Card c) {
        if (hot != null) hot.setHot(false);
        hot = c;
        c.setHot(true);
        beam.to(c.color);
    }

    private static int hue(float h) { return Color.HSVToColor(new float[]{h, .8f, 1f}); }

    private void go(String p) { menuFocus = p; show(p, null, 1); }

    // ---------- pages ----------

    private void menu() {
        head("Réglages", "Tout pour ton projecteur");
        grid(4);
        card("wifi", R.drawable.ic_wifi, null, "Wi-Fi", network(), hue(205), false, 116, () -> go("wifi"));
        card("bluetooth", R.drawable.ic_bluetooth, null, "Bluetooth", "Enceinte, casque", hue(232), false, 116, () -> Sys.page(this, Settings.ACTION_BLUETOOTH_SETTINGS));
        card("son", R.drawable.ic_sound, null, "Son", Math.round(volume() * 100) + " %", hue(328), false, 116, () -> go("son"));
        card("couleurs", R.drawable.ic_palette, null, "Couleurs", Beam.THEMES[Beam.theme(this)], hue(285), false, 116, () -> go("couleurs"));
        card("applis", R.drawable.ic_apps, null, "Applis", Apps.cache.size() + " installées", hue(14), false, 116, () -> go("applis"));
        card("stockage", R.drawable.ic_storage, null, "Stockage", size(disk().getAvailableBytes()) + " libres", hue(145), false, 116, () -> go("stockage"));
        card("accueil", R.drawable.ic_home, null, "Écran d'accueil", isDefault() ? "Lanterne" : "À choisir", hue(36), false, 116, () -> go("accueil"));
        card("appareil", R.drawable.ic_info, null, "Appareil", "Android " + Build.VERSION.RELEASE, hue(185), false, 116, () -> go("appareil"));
        Intent d = new Intent(Settings.ACTION_DISPLAY_SETTINGS), p = Sys.stockPage(this, "Project");
        final Intent image = p != null ? p : Sys.works(this, d) ? d : null;
        if (image != null) card("image", R.drawable.ic_display, null, "Image", "Projection", hue(265), false, 116, () -> { if (!Sys.start(this, image)) Sys.no(this); });
        if (Sys.works(this, new Intent("android.settings.CAST_SETTINGS")))
            card("partage", R.drawable.ic_cast, null, "Partage d'écran", "Depuis un téléphone", hue(168), false, 116, () -> Sys.page(this, "android.settings.CAST_SETTINGS"));
        card("systeme", R.drawable.ic_settings, null, "Réglages système", "Ceux du fabricant", hue(350), false, 116, () -> Sys.settings(this));
    }

    private String network() {
        NetworkInfo n = ((ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).getActiveNetworkInfo();
        return n == null || !n.isConnected() ? "Hors ligne" : n.getType() == ConnectivityManager.TYPE_ETHERNET ? "Connecté par câble" : "Connecté";
    }

    private void wifi() {
        String state = network();
        float strength = 0;
        try {
            WifiInfo w = ((WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE)).getConnectionInfo();
            if (state.equals("Connecté") && w != null && w.getFrequency() > 0) {
                strength = WifiManager.calculateSignalLevel(w.getRssi(), 101) / 100f;
                state = "Connecté en " + (w.getFrequency() < 3000 ? "2,4 GHz" : w.getFrequency() < 5925 ? "5 GHz" : "6 GHz")
                        + ", signal à " + Math.round(strength * 100) + " %";
            }
        } catch (RuntimeException ignored) { }
        head("Wi-Fi", state);
        if (strength > 0) gauge(strength, false);
        grid(2);
        card("reseau", R.drawable.ic_wifi, null, "Choisir un réseau", "Ouvre la page du projecteur", hue(205), false, 76, () -> Sys.page(this, Settings.ACTION_WIFI_SETTINGS));
        card("actualiser", R.drawable.ic_right, null, "Actualiser", "Vérifier la connexion", hue(178), false, 76, () -> show("wifi", "actualiser", 0));
    }

    private AudioManager audio() { return (AudioManager) getSystemService(AUDIO_SERVICE); }

    private float volume() {
        AudioManager a = audio();
        return a.getStreamVolume(AudioManager.STREAM_MUSIC) / (float) Math.max(1, a.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
    }

    private Gauge gauge(float v, boolean focusable) {
        Gauge g = new Gauge(this, u, v);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(px(864), px(46));
        lp.bottomMargin = px(20);
        body.addView(g, lp);
        g.setFocusable(focusable);
        line = null;
        return g;
    }

    private void sound() {
        head("Son", audio().isVolumeFixed() ? "Le volume se règle sur l'appareil audio" : "Gauche et droite pour changer le volume");
        final TextView n = text(Math.round(volume() * 100) + " %", 72, 0xFFFFFFFF, true);
        n.setPadding(0, 0, 0, px(12));
        body.addView(n);
        final Gauge g = gauge(volume(), true);
        final Runnable now = () -> { g.set(volume()); n.setText(Math.round(volume() * 100) + " %"); beam.to(hue(200 + 180 * volume())); };
        g.setOnFocusChangeListener((v, f) -> { if (f) { if (hot != null) hot.setHot(false); hot = null; } g.invalidate(); });
        g.setOnKeyListener((v, k, e) -> {
            if (k != KeyEvent.KEYCODE_DPAD_LEFT && k != KeyEvent.KEYCODE_DPAD_RIGHT) return false;
            if (e.getAction() == KeyEvent.ACTION_DOWN) {
                change(k == KeyEvent.KEYCODE_DPAD_RIGHT ? AudioManager.ADJUST_RAISE : AudioManager.ADJUST_LOWER);
                now.run();
            }
            return true;
        });
        if (wanted == null) focus = g;
        grid(3);
        card("moins", R.drawable.ic_left, null, "Moins fort", "", hue(210), false, 64, () -> { change(AudioManager.ADJUST_LOWER); now.run(); });
        card("plus", R.drawable.ic_right, null, "Plus fort", "", hue(328), false, 64, () -> { change(AudioManager.ADJUST_RAISE); now.run(); });
        card("sortie", R.drawable.ic_bluetooth, null, "Enceinte Bluetooth", "", hue(232), false, 64, () -> Sys.page(this, Settings.ACTION_BLUETOOTH_SETTINGS));
    }

    private void change(int way) {
        try { audio().adjustStreamVolume(AudioManager.STREAM_MUSIC, way, 0); } catch (RuntimeException ignored) { }
    }

    private void colors() {
        head("Couleurs", "Choisis l'ambiance de tout Lanterne");
        final SharedPreferences p = Favs.prefs(this);
        grid(3);
        float[] tint = {328, 55, 18, 200, 145, 300};
        for (int i = 0; i < Beam.THEMES.length; i++) {
            final int n = i;
            card("theme" + i, R.drawable.ic_palette, null, Beam.THEMES[i], Beam.ABOUT[i], hue(tint[i]), Beam.theme(this) == i, 70,
                    () -> { p.edit().putInt("theme", n).apply(); repaint("theme" + n); });
        }
        label("Intensité");
        grid(3);
        String[] force = {"Douce", "Vive", "Maximum"};
        for (int i = 0; i < 3; i++) {
            final int n = i;
            card("force" + i, R.drawable.ic_display, null, force[i], "", hue(262 + 34 * i), Beam.force(this) == i, 60,
                    () -> { p.edit().putInt("force", n).apply(); repaint("force" + n); });
        }
        label("Fond animé");
        grid(2);
        boolean still = p.getBoolean("fixe", false);
        card("anime", R.drawable.ic_play, null, "Animé", "Les lueurs bougent", hue(168), !still, 64, () -> { p.edit().putBoolean("fixe", false).apply(); repaint("anime"); });
        card("fixe", R.drawable.ic_display, null, "Fixe", "Si l'image saccade", hue(205), still, 64, () -> { p.edit().putBoolean("fixe", true).apply(); repaint("fixe"); });
    }

    private void repaint(String key) { beam.reload(); show("couleurs", key, 0); }

    private void apps() {
        head("Applis", "OK pour gérer une appli");
        grid(3);
        for (Entry e : Apps.cache)
            card(e.key, 0, e.icon, e.label, Favs.get(this).contains(e.key) ? "Dans tes applis" : "", e.color, false, 66,
                    () -> { app = e.key; show("app", null, 1); });
    }

    private static Entry find(String key) {
        for (Entry e : Apps.cache) if (e.key.equals(key)) return e;
        return null;
    }

    private void app() {
        final Entry e = find(app);
        final Uri pkg = Uri.fromParts("package", e.component.getPackageName(), null);
        final boolean fav = Favs.get(this).contains(e.key);
        android.widget.ImageView i = new android.widget.ImageView(this);
        i.setImageBitmap(e.icon);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(px(112), px(112));
        lp.bottomMargin = px(14);
        body.addView(i, lp);
        head(e.label, fav ? "Dans tes applis" : e.system ? "Appli du système" : "Appli installée");
        grid(3);
        card("ouvrir", R.drawable.ic_play, null, "Ouvrir", "", e.color, false, 76, () -> { if (!Sys.start(this, e.intent)) Sys.no(this); });
        card("favori", R.drawable.ic_star, null, fav ? "Retirer de tes applis" : "Ajouter à tes applis", "", hue(45), fav, 76,
                () -> { Favs.toggle(this, e.key); show("app", "favori", 0); });
        if (fav) {
            card("gauche", R.drawable.ic_left, null, "Vers la gauche", place(e, 0), hue(205), false, 76, () -> { Favs.shift(this, Apps.cache, e.key, -1); show("app", "gauche", 0); });
            card("droite", R.drawable.ic_right, null, "Vers la droite", place(e, 0), hue(168), false, 76, () -> { Favs.shift(this, Apps.cache, e.key, 1); show("app", "droite", 0); });
        }
        card("infos", R.drawable.ic_info, null, "Stockage et arrêt", "Page du système", hue(265), false, 76, () -> {
            if (!Sys.start(this, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg))) Sys.page(this, Settings.ACTION_MANAGE_APPLICATIONS_SETTINGS);
        });
        if (!e.system) card("supprimer", R.drawable.ic_trash, null, "Désinstaller", "Android demandera confirmation", hue(355), false, 76,
                () -> { if (!Sys.start(this, new Intent(Intent.ACTION_DELETE, pkg))) Sys.no(this); });
    }

    private String place(Entry e, int from) {
        List<String> shown = new ArrayList<>();
        for (String k : Favs.get(this)) if (find(k) != null) shown.add(k);
        return "Place " + (shown.indexOf(e.key) + 1) + " sur " + shown.size();
    }

    private static StatFs disk() { return new StatFs(Environment.getDataDirectory().getPath()); }

    private static String size(long b) {
        double g = b / 1e9;
        return g >= 1 ? String.format(java.util.Locale.FRANCE, "%.1f Go", g) : Math.round(b / 1e6) + " Mo";
    }

    private void storage() {
        StatFs s = disk();
        long all = s.getTotalBytes(), free = s.getAvailableBytes();
        head("Stockage", size(free) + " libres sur " + size(all));
        gauge(all > 0 ? 1 - free / (float) all : 0, false);
        grid(2);
        card("ranger", R.drawable.ic_apps, null, "Gérer les applis", "Désinstaller pour faire de la place", hue(14), false, 76, () -> { menuFocus = "applis"; show("applis", null, 1); });
        card("detail", R.drawable.ic_storage, null, "Détail du stockage", "Page du système", hue(145), false, 76, () -> Sys.page(this, Settings.ACTION_INTERNAL_STORAGE_SETTINGS));
    }

    private boolean isDefault() {
        android.content.pm.ResolveInfo r = getPackageManager().resolveActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME),
                android.content.pm.PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo != null && getPackageName().equals(r.activityInfo.packageName);
    }

    private void home() {
        boolean normal = isDefault(), forced = HomeKeyService.on;
        head("Écran d'accueil", normal ? "Le bouton Accueil ouvre Lanterne. Si le projecteur s'allume sur son propre écran, active « Ouvrir au démarrage »."
                : "Choisis Lanterne pour l'ouvrir avec le bouton Accueil.");
        grid(2);
        card("defaut", R.drawable.ic_home, null, normal ? "Lanterne est l'accueil" : "Choisir Lanterne", "", hue(36), normal, 76, this::askDefault);
        card("force", R.drawable.ic_star, null, "Mode forcé", forced ? "Actif" : "Par Accessibilité, bloqué sur certains modèles", hue(328), forced, 76, () -> {
            if (!Sys.works(this, new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)))
                android.widget.Toast.makeText(this, "Cherche « Accessibilité » dans Système ou Préférences de l'appareil", android.widget.Toast.LENGTH_LONG).show();
            Sys.page(this, Settings.ACTION_ACCESSIBILITY_SETTINGS);
        });
        if (Build.VERSION.SDK_INT >= 23) {
            boolean boot = BootReceiver.allowed(this);
            card("demarrage", R.drawable.ic_play, null, "Ouvrir au démarrage", boot ? "Actif" : "Autorise Lanterne par-dessus les autres applis", hue(145), boot, 76,
                    () -> Sys.page(this, Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
        }
        for (ActivityInfo a : HomeKeyService.stockHomes(this))
            card("origine-" + a.packageName, R.drawable.ic_left, null, "Accueil d'origine", String.valueOf(a.loadLabel(getPackageManager())), hue(205), false, 76, () -> {
                HomeKeyService.allowStock = true;
                if (!Sys.start(this, new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                        .setComponent(new ComponentName(a.packageName, a.name)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))) Sys.no(this);
            });
    }

    private void askDefault() {
        if (Build.VERSION.SDK_INT >= 29 && !isDefault()) {
            RoleManager rm = getSystemService(RoleManager.class);
            if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_HOME)) {
                try {
                    roleAsked = SystemClock.elapsedRealtime();
                    startActivityForResult(rm.createRequestRoleIntent(RoleManager.ROLE_HOME), ROLE);
                    return;
                } catch (RuntimeException ignored) { }
            }
        }
        Sys.page(this, Settings.ACTION_HOME_SETTINGS);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        // refus immédiat = le système n'a rien affiché : on passe par ses réglages
        if (req == ROLE && res != RESULT_OK && SystemClock.elapsedRealtime() - roleAsked < 900) Sys.page(this, Settings.ACTION_HOME_SETTINGS);
    }

    private void device() {
        ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
        ((ActivityManager) getSystemService(ACTIVITY_SERVICE)).getMemoryInfo(m);
        String v = "";
        try { v = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception ignored) { }
        long min = SystemClock.elapsedRealtime() / 60000;
        android.util.DisplayMetrics dm = new android.util.DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(dm);
        head("Appareil", Build.MANUFACTURER + " " + Build.MODEL);
        grid(3);
        Runnable none = () -> { };
        card("android", R.drawable.ic_info, null, "Android " + Build.VERSION.RELEASE, "Système", hue(145), false, 104, none);
        card("lanterne", R.drawable.ic_star, null, "Lanterne " + v, "Version installée", hue(36), false, 104, none);
        card("memoire", R.drawable.ic_apps, null, size(m.totalMem), size(m.availMem) + " de mémoire libre", hue(285), false, 104, none);
        card("ecran", R.drawable.ic_display, null, dm.widthPixels + " × " + dm.heightPixels, "Affichage", hue(205), false, 104, none);
        card("allume", R.drawable.ic_play, null, min < 60 ? min + " min" : min / 60 + " h " + min % 60 + " min", "Depuis l'allumage", hue(328), false, 104, none);
    }
}
