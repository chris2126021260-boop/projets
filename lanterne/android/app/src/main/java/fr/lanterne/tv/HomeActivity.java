package fr.lanterne.tv;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.media.tv.TvContract;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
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

import java.text.SimpleDateFormat;
import java.util.ArrayList;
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
    private static final int COLUMNS = 7, BIG = 236;

    private float u;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService work = Executors.newSingleThreadExecutor(), paint = Executors.newSingleThreadExecutor();

    private FrameLayout root;
    private Beam beam;
    private Scroller scroll;
    private LinearLayout page, shelves, top;
    private View hero;
    private TextView clock, net, title, detail;
    private ImageView art;
    private View burst;
    private String shownFavs = "";
    private boolean entered, away;

    private List<Entry> apps = new ArrayList<>();
    private final List<List<Tile>> rows = new ArrayList<>();   // rows[0] = barre du haut
    private Tile hot;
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

    /** Vrai tant que l'accueil est à l'écran (lu par BootReceiver). */
    static volatile boolean shown;

    @Override protected void onResume() {
        super.onResume();
        beam.move(true);
        if (burst != null) { root.removeView(burst); burst = null; }
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        status();
        // le statut "accueil par défaut" a pu changer dans les réglages
        beam.reload();
        if (loaded && (ownsHome() == hasSetupPill() || !Favs.raw(this).equals(shownFavs))) render(hot == null ? null : hot.entry.key, -1);
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        goHome();
    }

    @Override protected void onStop() { shown = false; beam.move(false); super.onStop(); }
    @Override protected void onStart() { super.onStart(); shown = true; beam.move(true); }

    @Override protected void onDestroy() {
        alive = false;
        ui.removeCallbacksAndMessages(null);
        unregisterReceiver(ticks);
        unregisterReceiver(packages);
        work.shutdownNow();
        paint.shutdownNow();
        super.onDestroy();
    }

    @Override public void onBackPressed() {   // un accueil ne se ferme pas
        goHome();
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
        FrameLayout.LayoutParams al = new FrameLayout.LayoutParams(px(BIG * Icons.ROOM), px(BIG * Icons.ROOM), Gravity.END | Gravity.TOP);
        al.topMargin = px(26);
        al.rightMargin = px(14);
        root.addView(art, al);   // derrière les rangées : il peut déborder
        LinearLayout words = new LinearLayout(this);
        words.setOrientation(LinearLayout.VERTICAL);
        title = text(46, 0xFFFFFFFF, "sans-serif-medium");
        title.setMaxLines(2);
        title.setEllipsize(TextUtils.TruncateAt.END);
        words.addView(title);
        detail = text(16, 0xFFD5D2CC, "sans-serif");
        detail.setPadding(0, px(10), 0, 0);
        words.addView(detail);
        FrameLayout.LayoutParams wl = new FrameLayout.LayoutParams(px(500), -2, Gravity.BOTTOM);
        wl.leftMargin = px(48);
        wl.bottomMargin = px(24);
        hero.addView(words, wl);
        page.addView(hero, new LinearLayout.LayoutParams(-1, px(188)));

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
        final int ic = px(Tile.ROUND * 1.2f);
        work.execute(() -> {
            List<Entry> got = Apps.load(getApplicationContext(), ic);
            ui.post(() -> {
                if (!alive) return;
                apps = got;
                Apps.cache = got;
                boolean first = !loaded;
                loaded = true;
                if (!Favs.prefs(this).contains("favoris") && !got.isEmpty()) Favs.save(this, Apps.firstFavorites(got));
                render(first || hot == null ? null : hot.entry.key, first || hot == null ? -1 : hot.row);
            });
        });
    }

    /** Reconstruit les rangées, puis redonne la sélection à la carte "key". */
    private void render(String key, int preferredRow) {
        shownFavs = Favs.raw(this);
        // sans ça, Android choisirait lui-même une carte pendant la reconstruction
        root.setDescendantFocusability(ViewGroup.FOCUS_BLOCK_DESCENDANTS);
        shelves.removeAllViews();
        top.removeAllViews();
        rows.clear();
        hot = null;

        List<Tile> bar = new ArrayList<>();
        rows.add(bar);
        if (!ownsHome()) bar.add(pill(top, shortcut("accueil-defaut", "Mettre Lanterne en accueil",
                "Pour l'ouvrir avec le bouton Accueil", R.drawable.ic_home, SettingsActivity.open(this, "accueil")), 0));
        bar.add(pill(top, shortcut("reglages", "Réglages", "Wi-Fi, son, couleurs, applis",
                R.drawable.ic_settings, SettingsActivity.open(this, "menu")), 0));

        List<Entry> favs = new ArrayList<>();
        for (String k : Favs.get(this)) for (Entry e : apps) if (e.key.equals(k)) favs.add(e);
        if (!favs.isEmpty()) {
            LinearLayout line = shelf("Tes applis");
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
        shelves.post(() -> {
            root.setDescendantFocusability(ViewGroup.FOCUS_AFTER_DESCENDANTS);
            if (target != null && target.isAttachedToWindow()) focus(target); else goHome();
        });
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
        paint.execute(() -> {
            Bitmap b = null;
            try { b = Icons.big(this, t.entry, px(BIG)); }
            catch (PackageManager.NameNotFoundException | RuntimeException ignored) { }
            final Bitmap got = b != null ? b : t.entry.logo;
            ui.post(() -> {
                if (!alive || hot != t) return;
                art.setImageBitmap(got);
                art.setScaleX(.9f);
                art.setScaleY(.9f);
                art.setTranslationX(px(46));
                art.animate().alpha(away ? .16f : 1f).scaleX(1f).scaleY(1f).translationX(0).setDuration(380)
                        .setInterpolator(new android.view.animation.DecelerateInterpolator(2.2f)).start();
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
        away = y > 0;
        art.animate().alpha(away ? .16f : 1f).setDuration(220).start();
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
        if (k >= KeyEvent.KEYCODE_DPAD_UP && k <= KeyEvent.KEYCODE_DPAD_RIGHT) {
            if (e.getAction() == KeyEvent.ACTION_DOWN) move(k);
            return true;
        }
        if (k == KeyEvent.KEYCODE_MENU) {
            if (e.getAction() == KeyEvent.ACTION_UP && hot != null && hot.entry.component != null) options(hot);
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    // ---------- actions ----------

    private void open(Tile t) {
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
        ui.postDelayed(() -> { if (burst == v && !Sys.start(this, t.entry.intent)) { Sys.no(this); dropBurst(v); } }, 260);
        ui.postDelayed(() -> dropBurst(v), 2500);   // jamais bloqué sur un écran uni
    }

    private void dropBurst(View v) {
        root.removeView(v);
        if (burst == v) burst = null;
    }

    private boolean isDefaultHome() {
        ResolveInfo r = getPackageManager().resolveActivity(
                new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo != null && getPackageName().equals(r.activityInfo.packageName);
    }

    /** Le bouton Accueil mène-t-il ici, d'une façon ou d'une autre ? */
    private boolean ownsHome() { return isDefaultHome() || HomeKeyService.on; }

    private boolean hasSetupPill() { return !rows.isEmpty() && rows.get(0).size() > 1; }

    private static Entry shortcut(String key, String label, String detail, int icon, Intent i) {
        Entry e = new Entry();
        // une couleur par raccourci, réparties sur le cercle chromatique
        int n = icon == R.drawable.ic_wifi ? 205 : icon == R.drawable.ic_bluetooth ? 235 : icon == R.drawable.ic_cast ? 170
                : icon == R.drawable.ic_display ? 285 : icon == R.drawable.ic_sound ? 330 : icon == R.drawable.ic_storage ? 130
                : icon == R.drawable.ic_palette ? 300 : icon == R.drawable.ic_apps ? 12 : icon == R.drawable.ic_hdmi ? 60 : icon == R.drawable.ic_settings ? 262 : 36;
        e.color = android.graphics.Color.HSVToColor(new float[]{n, .55f, 1f});
        e.key = key; e.label = label; e.detail = detail; e.iconRes = icon; e.intent = i;
        return e;
    }

    private void offer(List<Entry> out, String key, String label, String detail, int icon, String action) {
        Intent i = new Intent(action);
        if (Sys.works(this, i)) out.add(shortcut(key, label, detail, icon, i));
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
        out.add(shortcut("couleurs", "Couleurs", "Change l'ambiance de Lanterne", R.drawable.ic_palette, SettingsActivity.open(this, "couleurs")));
        out.add(shortcut("wifi", "Wi-Fi", "État et choix du réseau", R.drawable.ic_wifi, SettingsActivity.open(this, "wifi")));
        out.add(shortcut("son", "Son", "Régler le volume", R.drawable.ic_sound, SettingsActivity.open(this, "son")));
        offer(out, "bluetooth", "Bluetooth", "Associer une enceinte ou un casque", R.drawable.ic_bluetooth, Settings.ACTION_BLUETOOTH_SETTINGS);
        offer(out, "partage", "Partage d'écran", "Afficher l'écran d'un téléphone", R.drawable.ic_cast, "android.settings.CAST_SETTINGS");
        out.add(shortcut("applis", "Applis", "Ranger ou désinstaller", R.drawable.ic_apps, SettingsActivity.open(this, "applis")));
        out.add(shortcut("stockage", "Stockage", "Espace libre", R.drawable.ic_storage, SettingsActivity.open(this, "stockage")));
        // l'accueil du fabricant reste toujours accessible
        for (ActivityInfo a : HomeKeyService.stockHomes(this)) {
            Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                    .setComponent(new ComponentName(a.packageName, a.name)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            out.add(shortcut("origine-" + a.packageName, "Accueil d'origine", "Revenir à l'écran du fabricant", R.drawable.ic_home, i));
        }
        return out;
    }

    private void options(Tile t) {
        Sys.start(this, SettingsActivity.open(this, "app").putExtra(SettingsActivity.APP, t.entry.key));
    }

    /** ScrollView qui laisse l'accueil décider du défilement. */
    private static final class Scroller extends ScrollView {
        Scroller(Context c) { super(c); }
        @Override protected int computeScrollDeltaToGetChildRectOnScreen(Rect r) { return 0; }
    }
}
