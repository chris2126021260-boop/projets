package fr.lanterne.tv;

import android.app.Activity;
import android.app.role.RoleManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.media.tv.TvContract;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * L'écran d'accueil. Toutes les tailles sont en "u" = largeur d'écran / 960 :
 * les petits projecteurs déclarent souvent une densité fantaisiste.
 */
public final class HomeActivity extends Activity {
    private static final int COLUMNS = 7, ROLE = 7;

    static volatile boolean visible;

    private float u;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private SharedPreferences prefs;

    private FrameLayout root;
    private Beam beam;
    private Scroller scroll;
    private LinearLayout page, shelves, top;
    private View hero;
    private TextView clock, net, title, detail;
    private ImageView art;
    private View panel, burst;
    private boolean entered;

    private List<Entry> apps = new ArrayList<>();
    private final List<List<Tile>> rows = new ArrayList<>();   // rows[0] = barre du haut
    private Tile hot, panelFrom;
    private long roleAsked;
    private boolean loaded, alive = true;

    private final BroadcastReceiver ticks = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { status(); }
    };
    private final BroadcastReceiver packages = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            ui.removeCallbacks(reload);
            ui.postDelayed(reload, 600);
        }
    };
    private final Runnable reload = this::load;
    private final Runnable showArt = this::loadArt;

    // ---------- cycle de vie ----------

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("accueil", MODE_PRIVATE);
        android.util.DisplayMetrics dm = new android.util.DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(dm);
        u = Math.max(dm.widthPixels, dm.heightPixels) / 960f;
        build();

        IntentFilter t = new IntentFilter(Intent.ACTION_TIME_TICK);
        t.addAction(Intent.ACTION_TIME_CHANGED);
        t.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        t.addAction(ConnectivityManager.CONNECTIVITY_ACTION);
        registerReceiver(ticks, t);
        IntentFilter p = new IntentFilter(Intent.ACTION_PACKAGE_ADDED);
        p.addAction(Intent.ACTION_PACKAGE_REMOVED);
        p.addAction(Intent.ACTION_PACKAGE_CHANGED);
        p.addDataScheme("package");
        registerReceiver(packages, p);
        load();
    }

    @Override protected void onResume() {
        super.onResume();
        visible = true;
        beam.move(true);
        if (burst != null) { root.removeView(burst); burst = null; }
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        status();
        // le statut "accueil par défaut" a pu changer dans les réglages
        if (loaded && ownsHome() == hasSetupPill()) render(hot == null ? null : hot.entry.key, -1);
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        closePanel();
        goHome();
    }

    @Override protected void onPause() { visible = false; super.onPause(); }
    @Override protected void onStop() { beam.move(false); super.onStop(); }
    @Override protected void onStart() { super.onStart(); beam.move(true); }

    @Override protected void onDestroy() {
        alive = false;
        ui.removeCallbacksAndMessages(null);
        unregisterReceiver(ticks);
        unregisterReceiver(packages);
        work.shutdownNow();
        super.onDestroy();
    }

    @Override public void onBackPressed() {   // un accueil ne se ferme pas
        if (panel != null) closePanel(); else goHome();
    }

    // ---------- construction de l'écran ----------

    private int px(float v) { return Math.round(v * u); }

    private TextView text(float size, int color, String face) {
        TextView v = new TextView(this);
        v.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, size * u);
        v.setTextColor(color);
        v.setTypeface(Typeface.create(face, Typeface.NORMAL));
        v.setIncludeFontPadding(false);
        return v;
    }

    private void build() {
        root = new FrameLayout(this);
        beam = new Beam(this);
        root.addView(beam);

        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setClipChildren(false);
        page.setPadding(0, 0, 0, px(60));

        // barre du haut
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(px(48), 0, px(48), 0);
        bar.setClipChildren(false);
        TextView name = text(17, 0xFFFFFFFF, "sans-serif-medium");
        name.setText(R.string.app_name);
        bar.addView(name, new LinearLayout.LayoutParams(0, -2, 1));
        top = new LinearLayout(this);
        top.setClipChildren(false);
        bar.addView(top);
        net = text(13, 0xFFFFC98A, "sans-serif");
        net.setPadding(px(18), 0, 0, 0);
        bar.addView(net);
        clock = text(17, 0xFFFFFFFF, "sans-serif-medium");
        clock.setPadding(px(18), 0, 0, 0);
        bar.addView(clock);
        page.addView(bar, new LinearLayout.LayoutParams(-1, px(72)));

        // zone de présentation
        FrameLayout hero = new FrameLayout(this);
        this.hero = hero;
        art = new ImageView(this);
        FrameLayout.LayoutParams al = new FrameLayout.LayoutParams(px(150), px(150), Gravity.END | Gravity.CENTER_VERTICAL);
        al.rightMargin = px(110);
        hero.addView(art, al);
        LinearLayout words = new LinearLayout(this);
        words.setOrientation(LinearLayout.VERTICAL);
        title = text(42, 0xFFFFFFFF, "sans-serif-medium");
        title.setMaxLines(2);
        title.setEllipsize(TextUtils.TruncateAt.END);
        words.addView(title);
        detail = text(16, 0xFFD5D2CC, "sans-serif");
        detail.setPadding(0, px(10), 0, 0);
        words.addView(detail);
        FrameLayout.LayoutParams wl = new FrameLayout.LayoutParams(px(530), -2, Gravity.BOTTOM);
        wl.leftMargin = px(48);
        wl.bottomMargin = px(30);
        hero.addView(words, wl);
        page.addView(hero, new LinearLayout.LayoutParams(-1, px(194)));

        shelves = new LinearLayout(this);
        shelves.setOrientation(LinearLayout.VERTICAL);
        shelves.setClipChildren(false);
        page.addView(shelves, new LinearLayout.LayoutParams(-1, -2));

        scroll = new Scroller(this);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.setOverScrollMode(View.OVER_SCROLL_NEVER);
        scroll.setFocusable(false);
        scroll.addView(page);
        root.addView(scroll);
        setContentView(root);
    }

    private void status() {
        Date now = new Date();
        clock.setText(android.text.format.DateFormat.getTimeFormat(this).format(now));
        clock.setContentDescription(new SimpleDateFormat("EEEE d MMMM", Locale.getDefault()).format(now));
        NetworkInfo n = ((ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).getActiveNetworkInfo();
        net.setText(n != null && n.isConnected() ? "" : "Hors ligne");
    }

    private void load() {
        if (panel != null) {   // ne pas refermer le menu sous les doigts de l'utilisateur
            ui.removeCallbacks(reload);
            ui.postDelayed(reload, 1500);
            return;
        }
        final int ic = px(Tile.ROUND * 1.15f);
        work.execute(() -> {
            List<Entry> got = Apps.load(getApplicationContext(), ic);
            ui.post(() -> {
                if (!alive) return;
                apps = got;
                boolean first = !loaded;
                loaded = true;
                if (!prefs.contains("favoris") && !got.isEmpty()) saveFavorites(Apps.firstFavorites(got));
                render(first || hot == null ? null : hot.entry.key, first || hot == null ? -1 : hot.row);
            });
        });
    }

    /** Reconstruit les rangées, puis redonne la sélection à la carte "key". */
    private void render(String key, int preferredRow) {
        closePanel();
        shelves.removeAllViews();
        top.removeAllViews();
        rows.clear();
        hot = null;

        List<Tile> bar = new ArrayList<>();
        rows.add(bar);
        if (!ownsHome()) bar.add(pill(top, shortcut("accueil-defaut", "Mettre Lanterne en accueil",
                "Pour l'ouvrir dès l'allumage du projecteur", R.drawable.ic_home, null), 0));
        bar.add(pill(top, shortcut("reglages", "Réglages", "Tous les réglages du projecteur",
                R.drawable.ic_settings, new Intent(Settings.ACTION_SETTINGS)), 0));

        List<Entry> favs = new ArrayList<>();
        for (String k : favorites()) for (Entry e : apps) if (e.key.equals(k)) favs.add(e);
        if (!favs.isEmpty()) {
            LinearLayout line = shelf("Vos applis");
            List<Tile> r = new ArrayList<>();
            for (Entry e : favs) r.add(card(line, e, rows.size()));
            rows.add(r);
        }

        LinearLayout line = shelf("Raccourcis");
        List<Tile> quick = new ArrayList<>();
        for (Entry e : shortcuts()) quick.add(pill(line, e, rows.size()));
        rows.add(quick);

        if (!apps.isEmpty()) {
            heading("Toutes les applis");
            LinearLayout grid = null;
            List<Tile> r = null;
            for (int i = 0; i < apps.size(); i++) {
                if (i % COLUMNS == 0) {
                    grid = new LinearLayout(this);
                    grid.setClipChildren(false);
                    grid.setClipToPadding(false);
                    grid.setPadding(px(48), px(14), px(48), px(6));
                    shelves.addView(grid);
                    r = new ArrayList<>();
                    rows.add(r);
                }
                r.add(card(grid, apps.get(i), rows.size() - 1));
            }
        }

        if (!entered && !apps.isEmpty()) {   // arrivée en vague, une seule fois
            entered = true;
            int k = 0;
            for (int i = 0; i < shelves.getChildCount(); i++) {
                View v = shelves.getChildAt(i);
                v.setAlpha(0f);
                v.setTranslationY(px(50));
                v.animate().alpha(1f).translationY(0).setDuration(480).setStartDelay(70L * k++)
                        .setInterpolator(new android.view.animation.DecelerateInterpolator(2f)).start();
            }
        }

        Tile back = null;
        if (key != null) for (List<Tile> r : rows) for (Tile t : r)
            if (t.entry.key.equals(key) && (back == null || t.row == preferredRow)) back = t;
        final Tile target = back;
        shelves.post(() -> { if (target != null && target.isAttachedToWindow()) focus(target); else goHome(); });
    }

    private void heading(String s) {
        TextView h = text(15, 0xFFE9E7E2, "sans-serif-medium");
        h.setText(s);
        h.setPadding(px(48), px(10), 0, px(2));
        shelves.addView(h);
    }

    private LinearLayout shelf(String s) {
        heading(s);
        HorizontalScrollView hs = new HorizontalScrollView(this) {
            // la mise en page décide seule du défilement
            @Override protected int computeScrollDeltaToGetChildRectOnScreen(Rect r) { return 0; }
        };
        hs.setHorizontalScrollBarEnabled(false);
        hs.setOverScrollMode(View.OVER_SCROLL_NEVER);
        hs.setFocusable(false);
        hs.setClipToPadding(false);
        LinearLayout line = new LinearLayout(this);
        line.setClipChildren(false);
        line.setClipToPadding(false);
        line.setPadding(px(48), px(14), px(48), px(10));
        hs.addView(line);
        shelves.addView(hs);
        return line;
    }

    private Tile card(LinearLayout into, Entry e, int row) {
        return add(into, new Tile(this, e, row, u), px(Tile.W), px(Tile.H), px(17));
    }

    private Tile pill(LinearLayout into, Entry e, int row) {
        Tile t = new Tile(this, e, row, u);
        return add(into, t, t.pillWidth(), px(40), px(12));
    }

    private Tile add(LinearLayout into, Tile t, int w, int h, int gap) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(w, h);
        lp.rightMargin = gap;
        into.addView(t, lp);
        t.setOnClickListener(v -> open(t));
        t.setOnLongClickListener(v -> { if (t.entry.component == null) return false; options(t); return true; });
        t.setOnFocusChangeListener((v, on) -> { if (on) select(t); });
        t.setOnHoverListener((v, ev) -> {          // télécommande "air mouse"
            if (ev.getAction() == MotionEvent.ACTION_HOVER_ENTER) select(t);
            return false;
        });
        return t;
    }

    // ---------- sélection et navigation ----------

    private void select(Tile t) {
        if (hot == t) return;
        if (hot != null) hot.setHot(false);
        hot = t;
        t.setHot(true);
        title.setText(t.entry.label);
        detail.setText(t.entry.detail);
        for (View w : new View[]{title, detail}) {
            w.animate().cancel();
            w.setAlpha(0f);
            w.setTranslationX(-px(18));
            w.animate().alpha(1f).translationX(0).setDuration(260).setStartDelay(w == detail ? 60 : 0).start();
        }
        beam.to(t.entry.color);
        art.animate().cancel();
        art.setAlpha(0f);
        ui.removeCallbacks(showArt);
        ui.postDelayed(showArt, 140);   // rien à charger pendant un défilement rapide
    }

    private void loadArt() {
        final Tile t = hot;
        if (t == null) return;
        work.execute(() -> {
            Drawable d = null;
            try {
                if (t.entry.component != null) {
                    Drawable raw = getPackageManager().getActivityIcon(t.entry.component);
                    d = new android.graphics.drawable.BitmapDrawable(getResources(), Apps.round(raw, px(150), t.entry.color));
                }
                else { d = getDrawable(t.entry.iconRes).mutate(); d.setTint(0xFFFFFFFF); }
            } catch (PackageManager.NameNotFoundException | RuntimeException ignored) { }
            final Drawable got = d;
            ui.post(() -> {
                if (!alive || hot != t) return;
                art.setImageDrawable(got);
                art.setScaleX(.6f);
                art.setScaleY(.6f);
                art.setRotation(-10);
                art.animate().alpha(1f).scaleX(1f).scaleY(1f).rotation(0).setDuration(420)
                        .setInterpolator(new android.view.animation.OvershootInterpolator(2f)).start();
            });
        });
    }

    private void focus(Tile t) {
        if (!t.requestFocus()) select(t);
        // vertical : le haut de page pour les premières rangées, sinon la rangée au milieu
        int y = 0;
        if (t.row > 0) {
            Rect r = new Rect(0, 0, t.getWidth(), t.getHeight());
            page.offsetDescendantRectToMyCoords(t, r);
            if (r.bottom + px(16) > scroll.getHeight()) y = Math.max(0, r.centerY() - scroll.getHeight() / 2);
        }
        hero.animate().alpha(y > 0 ? 0f : 1f).setDuration(180).start();
        scroll.smoothScrollTo(0, y);
        ViewGroup line = (ViewGroup) t.getParent();
        if (line.getParent() instanceof HorizontalScrollView)
            ((HorizontalScrollView) line.getParent()).smoothScrollTo(t.getLeft() - px(48), 0);
    }

    private void goHome() {
        if (rows.isEmpty()) return;
        List<Tile> r = rows.get(rows.size() > 1 ? 1 : 0);
        if (!r.isEmpty()) focus(r.get(0));
    }

    private void move(int key) {
        if (hot == null || !hot.isAttachedToWindow()) { goHome(); return; }
        List<Tile> r = rows.get(hot.row);
        int i = r.indexOf(hot);
        if (key == KeyEvent.KEYCODE_DPAD_LEFT) { if (i > 0) focus(r.get(i - 1)); return; }
        if (key == KeyEvent.KEYCODE_DPAD_RIGHT) { if (i < r.size() - 1) focus(r.get(i + 1)); return; }
        int next = hot.row + (key == KeyEvent.KEYCODE_DPAD_DOWN ? 1 : -1);
        if (next < 0 || next >= rows.size() || rows.get(next).isEmpty()) return;
        // la carte la plus proche à l'horizontale
        int x = middle(hot);
        Tile best = null;
        for (Tile t : rows.get(next))
            if (best == null || Math.abs(middle(t) - x) < Math.abs(middle(best) - x)) best = t;
        focus(best);
    }

    private static int middle(View v) {
        int[] p = new int[2];
        v.getLocationOnScreen(p);
        return p[0] + v.getWidth() / 2;
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (panel == null) {
            if (k >= KeyEvent.KEYCODE_DPAD_UP && k <= KeyEvent.KEYCODE_DPAD_RIGHT) {
                if (e.getAction() == KeyEvent.ACTION_DOWN) move(k);
                return true;
            }
            if (k == KeyEvent.KEYCODE_MENU) {
                if (e.getAction() == KeyEvent.ACTION_UP && hot != null && hot.entry.component != null) options(hot);
                return true;
            }
        }
        return super.dispatchKeyEvent(e);
    }

    // ---------- actions ----------

    private void open(Tile t) {
        if (t.entry.intent == null) { homePanel(t); return; }
        HomeKeyService.allowStock = t.entry.key.startsWith("origine-");
        burst(t);
    }

    /** La couleur de l'appli jaillit de son icône et remplit l'écran, puis l'appli s'ouvre. */
    private void burst(Tile t) {
        if (burst != null) return;
        int[] p = new int[2], o = new int[2];
        t.getLocationOnScreen(p);
        root.getLocationOnScreen(o);
        int x = p[0] - o[0] + Math.round(t.getWidth() * t.getScaleX() / 2);
        int y = p[1] - o[1] + Math.round(t.centerY() * t.getScaleY());
        final View v = new View(this);
        v.setBackgroundColor(t.entry.color);
        v.setClickable(true);
        burst = v;
        root.addView(v);
        v.post(() -> {
            if (burst != v || !v.isAttachedToWindow()) return;
            android.animation.Animator a = android.view.ViewAnimationUtils.createCircularReveal(
                    v, x, y, 0, (float) Math.hypot(root.getWidth(), root.getHeight()));
            a.setDuration(330);
            a.start();
        });
        ui.postDelayed(() -> { if (burst == v && !start(t.entry.intent)) dropBurst(v); }, 260);
        ui.postDelayed(() -> dropBurst(v), 2500);   // jamais bloqué sur un écran uni
    }

    private void dropBurst(View v) {
        root.removeView(v);
        if (burst == v) burst = null;
    }

    private boolean start(Intent i) {
        try {
            startActivity(i);
            return true;
        } catch (RuntimeException x) {   // absent ou interdit sur cet appareil
            Toast.makeText(this, "Impossible à ouvrir sur cet appareil", Toast.LENGTH_SHORT).show();
            return false;
        }
    }

    private boolean isDefaultHome() {
        ResolveInfo r = getPackageManager().resolveActivity(
                new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo != null && getPackageName().equals(r.activityInfo.packageName);
    }

    /** Le bouton Accueil mène-t-il ici, d'une façon ou d'une autre ? */
    private boolean ownsHome() { return isDefaultHome() || HomeKeyService.on || (Build.VERSION.SDK_INT >= 23 && BootReceiver.allowed(this)); }

    /** Le menu "écran d'accueil" : la voie normale, puis le mode forcé. */
    private void homePanel(Tile t) {
        boolean normal = isDefaultHome(), boot = BootReceiver.allowed(this), forced = HomeKeyService.on;
        LinearLayout list = panel(t, normal || boot || forced ? "Lanterne est votre accueil" : "Mettre Lanterne en accueil");
        note(list, "1. Pour le bouton Accueil de la télécommande.");
        option(list, normal ? "Accueil par défaut : actif" : "Choisir comme accueil", () -> { closePanel(); askDefaultHome(); });
        note(list, "2. Pour l'allumage. Autorisez Lanterne à s'afficher par-dessus les autres applis.");
        option(list, boot ? "Ouverture à l'allumage : active" : "Ouvrir à l'allumage", () -> { closePanel(); openOverlay(); });
        note(list, "3. En dernier recours, dans Accessibilité. Android affiche un avertissement sur le texte saisi : Lanterne ne le lit pas.");
        option(list, forced ? "Mode forcé : actif" : "Forcer Lanterne", () -> { closePanel(); openAccessibility(); });
        showPanel(list, normal ? 4 : 2);
    }

    /** Android TV répond à certaines demandes par une page vide : elles ne comptent pas. */
    private boolean works(Intent i) {
        ComponentName c = i.resolveActivity(getPackageManager());
        return c != null && !c.getPackageName().contains("frameworkpackagestubs");
    }

    private void openOverlay() {
        if (Build.VERSION.SDK_INT < 23) return;
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.fromParts("package", getPackageName(), null));
        if (!works(i)) i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION);
        if (works(i)) { start(i); return; }
        Toast.makeText(this, "Cherchez « Accès spécial », puis « Afficher par-dessus les autres applis »", Toast.LENGTH_LONG).show();
        start(new Intent(Settings.ACTION_SETTINGS));
    }

    private void openAccessibility() {
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        if (works(i)) { start(i); return; }
        Toast.makeText(this, "Cherchez « Accessibilité » dans Système ou Préférences de l'appareil", Toast.LENGTH_LONG).show();
        start(new Intent(Settings.ACTION_SETTINGS));
    }

    private void note(LinearLayout into, String s) {
        TextView v = text(13, 0xFFB9B6B0, "sans-serif");
        v.setText(s);
        v.setLineSpacing(px(3), 1);
        v.setPadding(px(16), px(12), px(16), px(8));
        into.addView(v);
    }

    private boolean hasSetupPill() { return !rows.isEmpty() && rows.get(0).size() > 1; }

    private void askDefaultHome() {
        if (Build.VERSION.SDK_INT >= 29) {
            RoleManager rm = getSystemService(RoleManager.class);
            if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_HOME)) {
                try {
                    roleAsked = SystemClock.elapsedRealtime();
                    startActivityForResult(rm.createRequestRoleIntent(RoleManager.ROLE_HOME), ROLE);
                    return;
                } catch (RuntimeException ignored) { }
            }
        }
        openHomeSettings();
    }

    private void openHomeSettings() {
        Intent i = new Intent(Settings.ACTION_HOME_SETTINGS);
        if (!works(i)) i = new Intent(Settings.ACTION_SETTINGS);
        start(i);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        // refus immédiat = le système n'a rien affiché : on passe par les réglages
        if (req == ROLE && res != RESULT_OK && SystemClock.elapsedRealtime() - roleAsked < 900) openHomeSettings();
    }

    private static Entry shortcut(String key, String label, String detail, int icon, Intent i) {
        Entry e = new Entry();
        // une couleur par raccourci, réparties sur le cercle chromatique
        int n = icon == R.drawable.ic_wifi ? 205 : icon == R.drawable.ic_bluetooth ? 235 : icon == R.drawable.ic_cast ? 170
                : icon == R.drawable.ic_display ? 285 : icon == R.drawable.ic_sound ? 330 : icon == R.drawable.ic_storage ? 130
                : icon == R.drawable.ic_apps ? 12 : icon == R.drawable.ic_hdmi ? 60 : icon == R.drawable.ic_settings ? 262 : 36;
        e.color = android.graphics.Color.HSVToColor(new float[]{n, .55f, 1f});
        e.key = key; e.label = label; e.detail = detail; e.iconRes = icon; e.intent = i;
        return e;
    }

    private void offer(List<Entry> out, String key, String label, String detail, int icon, String action) {
        Intent i = new Intent(action);
        if (works(i)) out.add(shortcut(key, label, detail, icon, i));
    }

    private List<Entry> shortcuts() {
        List<Entry> out = new ArrayList<>();
        try {   // entrées HDMI, quand le fabricant les déclare à Android
            TvInputManager tv = (TvInputManager) getSystemService(TV_INPUT_SERVICE);
            if (tv != null) for (TvInputInfo in : tv.getTvInputList()) if (in.isPassthroughInput()) {
                Intent i = new Intent(Intent.ACTION_VIEW, TvContract.buildChannelUriForPassthroughInput(in.getId()));
                if (i.resolveActivity(getPackageManager()) != null)
                    out.add(shortcut("source-" + in.getId(), String.valueOf(in.loadLabel(this)),
                            "Afficher l'appareil branché", R.drawable.ic_hdmi, i));
            }
        } catch (RuntimeException ignored) { }
        offer(out, "wifi", "Wi-Fi", "Choisir un réseau", R.drawable.ic_wifi, Settings.ACTION_WIFI_SETTINGS);
        offer(out, "bluetooth", "Bluetooth", "Associer une enceinte ou un casque", R.drawable.ic_bluetooth, Settings.ACTION_BLUETOOTH_SETTINGS);
        offer(out, "partage", "Partage d'écran", "Afficher l'écran d'un téléphone", R.drawable.ic_cast, "android.settings.CAST_SETTINGS");
        offer(out, "image", "Image", "Réglages d'affichage", R.drawable.ic_display, Settings.ACTION_DISPLAY_SETTINGS);
        offer(out, "son", "Son", "Volume et sortie audio", R.drawable.ic_sound, Settings.ACTION_SOUND_SETTINGS);
        offer(out, "stockage", "Stockage", "Espace libre", R.drawable.ic_storage, Settings.ACTION_INTERNAL_STORAGE_SETTINGS);
        offer(out, "applis", "Gérer les applis", "Désinstaller ou arrêter une appli", R.drawable.ic_apps, Settings.ACTION_MANAGE_APPLICATIONS_SETTINGS);
        // l'accueil du fabricant reste toujours accessible
        for (ActivityInfo a : HomeKeyService.stockHomes(this)) {
            Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                    .setComponent(new ComponentName(a.packageName, a.name)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            out.add(shortcut("origine-" + a.packageName, "Accueil d'origine", "Revenir à l'écran du fabricant", R.drawable.ic_home, i));
        }
        out.add(shortcut("ecran-accueil", "Écran d'accueil", "Ouvrir Lanterne dès l'allumage", R.drawable.ic_home, null));
        return out;
    }

    // ---------- favoris et menu d'options ----------

    private List<String> favorites() {
        String s = prefs.getString("favoris", "");
        return s.isEmpty() ? new ArrayList<>() : new ArrayList<>(Arrays.asList(s.split("\n")));
    }

    private void saveFavorites(List<String> f) { prefs.edit().putString("favoris", TextUtils.join("\n", f)).apply(); }

    private void shift(Entry e, int by) {
        // seulement parmi les favoris affichés : une appli désinstallée peut rester dans la liste
        List<String> shown = new ArrayList<>();
        for (String k : favorites()) for (Entry a : apps) if (a.key.equals(k)) shown.add(k);
        int i = shown.indexOf(e.key), j = i + by;
        if (i < 0 || j < 0 || j >= shown.size()) return;
        shown.set(i, shown.get(j));
        shown.set(j, e.key);
        saveFavorites(shown);
        render(e.key, 1);
    }

    private void options(Tile t) {
        final Entry e = t.entry;
        final List<String> fav = favorites();
        final boolean isFav = fav.contains(e.key);
        LinearLayout list = panel(t, e.label);
        option(list, "Ouvrir", () -> { closePanel(); start(e.intent); });
        option(list, isFav ? "Retirer de vos applis" : "Ajouter à vos applis", () -> {
            if (isFav) fav.remove(e.key); else fav.add(e.key);
            saveFavorites(fav);
            render(e.key, isFav ? -1 : 1);
        });
        if (isFav) {
            option(list, "Déplacer vers la gauche", () -> shift(e, -1));
            option(list, "Déplacer vers la droite", () -> shift(e, 1));
        }
        Uri pkg = Uri.fromParts("package", e.component.getPackageName(), null);
        option(list, "Infos sur l'appli", () -> { closePanel(); start(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg)); });
        if (!e.system) option(list, "Désinstaller", () -> { closePanel(); start(new Intent(Intent.ACTION_DELETE, pkg)); });

        showPanel(list, 1);
    }

    private LinearLayout panel(Tile from, String heading) {
        panelFrom = from;
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setGravity(Gravity.CENTER_VERTICAL);
        list.setPadding(px(24), 0, px(24), 0);
        list.setBackgroundColor(0xFF191B21);
        list.setClickable(true);
        TextView head = text(20, 0xFFFFFFFF, "sans-serif-medium");
        head.setText(heading);
        head.setMaxLines(2);
        head.setPadding(px(16), 0, px(16), px(16));
        list.addView(head);
        return list;
    }

    private void showPanel(LinearLayout list, int focused) {
        FrameLayout shade = new FrameLayout(this);
        shade.setBackgroundColor(0x99000000);
        shade.setOnClickListener(v -> closePanel());
        shade.setFocusable(false);
        shade.addView(list, new FrameLayout.LayoutParams(px(330), -1, Gravity.END));
        scroll.setDescendantFocusability(ViewGroup.FOCUS_BLOCK_DESCENDANTS);
        root.addView(shade);
        panel = shade;
        list.setTranslationX(px(330));
        list.animate().translationX(0).setDuration(180).start();
        list.getChildAt(focused).requestFocus();
    }

    private void option(LinearLayout into, String label, Runnable act) {
        TextView v = text(16, 0xFFE9E7E2, "sans-serif");
        v.setText(label);
        v.setGravity(Gravity.CENTER_VERTICAL);
        v.setPadding(px(16), 0, px(16), 0);
        v.setFocusable(true);
        if (Build.VERSION.SDK_INT >= 26) v.setDefaultFocusHighlightEnabled(false);
        GradientDrawable lit = new GradientDrawable();
        lit.setColor(0xFFF3F1EC);
        lit.setCornerRadius(px(22));
        v.setOnFocusChangeListener((x, on) -> {
            v.setBackground(on ? lit : null);
            v.setTextColor(on ? 0xFF16171C : 0xFFE9E7E2);
        });
        v.setOnClickListener(x -> act.run());
        into.addView(v, new LinearLayout.LayoutParams(-1, px(44)));
    }

    private void closePanel() {
        if (panel == null) return;
        root.removeView(panel);
        panel = null;
        scroll.setDescendantFocusability(ViewGroup.FOCUS_AFTER_DESCENDANTS);
        if (panelFrom != null && panelFrom.isAttachedToWindow()) panelFrom.requestFocus();
        panelFrom = null;
    }

    /** ScrollView qui laisse l'accueil décider du défilement. */
    private static final class Scroller extends ScrollView {
        Scroller(Context c) { super(c); }
        @Override protected int computeScrollDeltaToGetChildRectOnScreen(Rect r) { return 0; }
    }
}
