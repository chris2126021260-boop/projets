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
import android.graphics.Color;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.tv.TvContract;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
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
 * L'écran d'accueil : les applis en 3x3 à gauche, une grande image à leurs couleurs à droite.
 * Toutes les tailles sont en "u" = largeur d'écran / 960 : les petits projecteurs
 * déclarent souvent une densité fantaisiste.
 */
public final class HomeActivity extends Activity {
    private static final int COLUMNS = 3, LINES = 3, BIG = 176;

    private float u;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService work = Executors.newSingleThreadExecutor(), draw = Executors.newSingleThreadExecutor();

    private FrameLayout root;
    private Scene scene;
    private ImageView art;
    private Scroller scroll;
    private LinearLayout page, top, dots, words;
    private TextView clock, net, title, detail;
    private View burst;

    private List<Entry> apps = new ArrayList<>();
    private final List<List<Tile>> rows = new ArrayList<>();   // rows[0] = barre du haut
    private volatile Tile hot;
    private String shownFavs = "", shownLook = "";
    private boolean loaded, entered, alive = true;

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
    private final Runnable showLogo = this::loadLogo;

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

    private boolean still() { return Favs.prefs(this).getBoolean("fixe", false); }

    private void animate(boolean on) {
        scene.move(on, still());
    }

    /** Vrai tant que l'accueil est à l'écran (lu par BootReceiver). */
    static volatile boolean shown;

    @Override protected void onStart() { super.onStart(); shown = true; animate(true); }
    @Override protected void onStop() { shown = false; animate(false); super.onStop(); }

    @Override protected void onResume() {
        super.onResume();
        if (burst != null) { root.removeView(burst); burst = null; }
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        status();
        animate(true);
        String look = Beam.theme(this) + "/" + Beam.force(this);   // les couleurs ont pu changer dans les réglages
        if (!look.equals(shownLook) && hot != null) loadScene();
        shownLook = look;
        if (loaded && (ownsHome() == hasSetup() || !Favs.raw(this).equals(shownFavs)))
            render(hot == null ? null : hot.entry.key);
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        goHome();
    }

    @Override protected void onDestroy() {
        alive = false;
        ui.removeCallbacksAndMessages(null);
        unregisterReceiver(ticks);
        unregisterReceiver(packages);
        work.shutdownNow();
        draw.shutdownNow();
        super.onDestroy();
    }

    @Override public void onBackPressed() { goHome(); }   // un accueil ne se ferme pas

    // ---------- construction de l'écran ----------

    private int px(float v) { return Math.round(v * u); }

    private TextView text(float size, String face) {
        TextView v = new TextView(this);
        v.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, size * u);
        v.setTextColor(0xFFFFFFFF);
        v.setTypeface(Typeface.create(face, Typeface.NORMAL));
        v.setIncludeFontPadding(false);
        return v;
    }

    private FrameLayout.LayoutParams at(int w, int h, int gravity, float left, float topM, float right, float bottom) {
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(w, h, gravity);
        lp.setMargins(px(left), px(topM), px(right), px(bottom));
        return lp;
    }

    private void build() {
        root = new FrameLayout(this);
        scene = new Scene(this);
        root.addView(scene);

        art = new ImageView(this);
        root.addView(art, at(px(BIG), px(BIG), Gravity.TOP | Gravity.LEFT, 752 - BIG / 2, 132, 0, 0));

        words = new LinearLayout(this);
        words.setOrientation(LinearLayout.VERTICAL);
        words.setGravity(Gravity.CENTER_HORIZONTAL);
        title = text(38, "sans-serif-medium");
        title.setGravity(Gravity.CENTER);
        title.setMaxLines(2);
        title.setEllipsize(TextUtils.TruncateAt.END);
        title.setShadowLayer(px(4), 0, px(3), 0x80000000);
        words.addView(title);
        detail = text(15, "sans-serif-medium");
        detail.setGravity(Gravity.CENTER);
        detail.setPadding(0, px(8), 0, 0);
        words.addView(detail);
        root.addView(words, at(px(330), -2, Gravity.TOP | Gravity.LEFT, 587, 344, 0, 0));

        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setClipChildren(false);
        page.setClipToPadding(false);
        page.setPadding(px(36), px(14), 0, 0);
        scroll = new Scroller(this);
        scroll.setVerticalScrollBarEnabled(false);
        scroll.setOverScrollMode(View.OVER_SCROLL_NEVER);
        scroll.setFocusable(false);
        scroll.addView(page);
        root.addView(scroll, at(px(500), px(482), Gravity.TOP | Gravity.LEFT, 0, 58, 0, 0));

        dots = new LinearLayout(this);
        dots.setOrientation(LinearLayout.VERTICAL);
        root.addView(dots, at(px(26), -2, Gravity.CENTER_VERTICAL | Gravity.LEFT, 8, 34, 0, 0));

        top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.setClipChildren(false);
        root.addView(top, at(-2, px(60), Gravity.TOP | Gravity.LEFT, 40, 8, 0, 0));

        LinearLayout state = new LinearLayout(this);
        state.setGravity(Gravity.CENTER_VERTICAL);
        net = text(14, "sans-serif-medium");
        net.setPadding(0, 0, px(14), 0);
        state.addView(net);
        clock = text(20, "sans-serif-medium");
        state.addView(clock);
        for (TextView v : new TextView[]{net, clock, detail}) v.setShadowLayer(px(4), 0, px(1), 0x99000000);
        root.addView(state, at(-2, px(60), Gravity.TOP | Gravity.RIGHT, 0, 8, 36, 0));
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
        final int ic = px(Tile.ROUND * 1.1f);
        work.execute(() -> {
            long from = SystemClock.uptimeMillis();
            List<Entry> got = Apps.load(getApplicationContext(), ic);
            Log.i("Lanterne", got.size() + " applis en " + (SystemClock.uptimeMillis() - from) + " ms");
            ui.post(() -> {
                if (!alive) return;
                apps = got;
                Apps.cache = got;
                Runtime.getRuntime().gc();   // libère les grandes icônes de travail : le projecteur a peu de mémoire
                boolean first = !loaded;
                loaded = true;
                if (!Favs.prefs(this).contains("favoris") && !got.isEmpty()) Favs.save(this, Apps.firstFavorites(got));
                render(first || hot == null ? null : hot.entry.key);
            });
        });
    }

    /** Reconstruit la barre et la grille, puis redonne la sélection à "key". */
    private void render(String key) {
        shownFavs = Favs.raw(this);
        // sans ça, Android choisirait lui-même une carte pendant la reconstruction
        root.setDescendantFocusability(ViewGroup.FOCUS_BLOCK_DESCENDANTS);
        page.removeAllViews();
        top.removeAllViews();
        dots.removeAllViews();
        rows.clear();
        hot = null;

        List<Tile> bar = new ArrayList<>();
        rows.add(bar);
        for (Entry e : shortcuts()) {
            e.icon = Icons.glyph(getDrawable(e.iconRes).mutate(), px(Tile.SMALL * 1.1f), e.color);
            bar.add(add(top, new Tile(this, e, 0, u), Tile.SMALL + 11, Tile.SMALL + 12));
        }

        // les applis mises en premier, puis toutes les autres
        List<Entry> order = new ArrayList<>();
        for (String k : Favs.get(this)) for (Entry e : apps) if (e.key.equals(k)) order.add(e);
        for (Entry e : apps) if (!order.contains(e)) order.add(e);

        LinearLayout line = null;
        List<Tile> r = null;
        for (int i = 0; i < order.size(); i++) {
            if (i % COLUMNS == 0) {
                line = new LinearLayout(this);
                line.setClipChildren(false);
                page.addView(line);
                r = new ArrayList<>();
                rows.add(r);
            }
            r.add(add(line, new Tile(this, order.get(i), rows.size() - 1, u), Tile.W, Tile.H));
        }
        int lines = rows.size() - 1, pages = (lines + LINES - 1) / LINES;
        page.setMinimumHeight(px(14) + pages * LINES * px(Tile.H) + px(12));   // la dernière page se cale en haut
        if (pages > 1) for (int i = 0; i < pages; i++) dot(i);
        showDot();

        if (!entered && !order.isEmpty()) {   // les applis arrivent une par une, une seule fois
            entered = true;
            for (int i = 1; i < rows.size() && i <= LINES; i++) for (int j = 0; j < rows.get(i).size(); j++) {
                Tile t = rows.get(i).get(j);
                t.setTranslationY(px(40));
                t.setAlpha(0f);
                t.animate().alpha(1).translationY(0).setStartDelay(35L * ((i - 1) * COLUMNS + j)).setDuration(420)
                        .setInterpolator(new DecelerateInterpolator(2f)).start();
            }
        }

        Tile back = null;
        if (key != null) for (List<Tile> x : rows) for (Tile t : x) if (t.entry.key.equals(key)) back = t;
        final Tile target = back;
        page.post(() -> {
            root.setDescendantFocusability(ViewGroup.FOCUS_AFTER_DESCENDANTS);
            if (target != null && target.isAttachedToWindow()) focus(target); else goHome();
        });
    }

    private void dot(int n) {
        View v = new View(this);
        GradientDrawable g = new GradientDrawable();
        g.setColor(0xFFFFFFFF);
        g.setCornerRadius(px(5));
        v.setBackground(new android.graphics.drawable.InsetDrawable(g, px(8), px(4), px(8), px(4)));
        v.setOnClickListener(x -> scroll.smoothScrollTo(0, n * LINES * px(Tile.H)));
        dots.addView(v, new LinearLayout.LayoutParams(px(26), px(34)));
    }

    private void showDot() {
        int now = Math.round(scroll.getScrollY() / (float) (LINES * px(Tile.H)));
        for (int i = 0; i < dots.getChildCount(); i++) dots.getChildAt(i).setAlpha(i == now ? 1f : .35f);
    }

    private Tile add(LinearLayout into, Tile t, int w, int h) {
        into.addView(t, new LinearLayout.LayoutParams(px(w), px(h)));
        t.setOnClickListener(v -> open(t));
        t.setOnLongClickListener(v -> { if (t.entry.component == null) return false; options(t); return true; });
        t.setOnFocusChangeListener((v, on) -> { if (on) select(t); });
        t.setOnHoverListener((v, e) -> {          // souris : on choisit sans faire défiler
            if (e.getAction() == MotionEvent.ACTION_HOVER_ENTER) select(t);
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
        words.animate().cancel();
        words.setAlpha(0f);
        words.setTranslationY(px(22));
        words.animate().alpha(1f).translationY(0).setDuration(320).setInterpolator(new DecelerateInterpolator(2f)).start();
        art.animate().cancel();
        art.setImageBitmap(t.entry.icon);   // la petite icône tout de suite, la fine juste après
        art.setAlpha(0f);
        art.setScaleX(.86f);
        art.setScaleY(.86f);
        art.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(320).setInterpolator(new DecelerateInterpolator(2f)).start();
        ui.removeCallbacks(showLogo);
        ui.postDelayed(showLogo, 120);
    }

    private void loadLogo() {
        final Tile t = hot;
        if (t == null) return;
        draw.execute(() -> {
            if (hot != t) return;
            Bitmap b;
            try { b = Icons.of(this, t.entry, px(BIG)); } catch (RuntimeException x) { b = t.entry.icon; }
            final Bitmap got = b;
            ui.post(() -> { if (alive && hot == t) art.setImageBitmap(got); });
        });
        loadScene();
    }

    private void loadScene() {
        final Tile t = hot;
        if (t == null) return;
        draw.execute(() -> {
            if (hot != t) return;
            long from = SystemClock.uptimeMillis();
            final Bitmap b = Scene.paint(this, t.entry);
            Log.i("Lanterne", "décor en " + (SystemClock.uptimeMillis() - from) + " ms");
            ui.post(() -> { if (alive && hot == t) scene.show(b); });
        });
    }

    private void focus(Tile t) {
        if (!t.requestFocus()) select(t);
        if (t.row > 0) scroll.smoothScrollTo(0, (t.row - 1) / LINES * LINES * px(Tile.H));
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
        int x = middle(hot);   // la plus proche à l'horizontale
        Tile best = null;
        for (Tile t : rows.get(next))
            if (best == null || Math.abs(middle(t) - x) < Math.abs(middle(best) - x)) best = t;
        focus(best);
    }

    private static int middle(View v) {
        Rect r = new Rect(0, 0, v.getWidth(), 0);
        ((ViewGroup) v.getRootView()).offsetDescendantRectToMyCoords(v, r);
        return r.centerX();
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
        int[] o = new int[2];
        root.getLocationOnScreen(o);
        Rect p = new Rect(0, 0, t.getWidth(), t.getHeight());
        root.offsetDescendantRectToMyCoords(t, p);
        int x = p.centerX(), y = p.top + Math.round(t.centerY());
        final View v = new View(this);
        v.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{Card.deep(t.entry.color, -12), Card.deep(t.entry.color, Icons.near(Icons.hue(t.entry.color), 34) - Icons.hue(t.entry.color))}));
        v.setClickable(true);
        v.setZ(2);
        v.setOutlineProvider(null);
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

    private boolean hasSetup() {
        if (!rows.isEmpty()) for (Tile t : rows.get(0)) if (t.entry.key.equals("accueil-defaut")) return true;
        return false;
    }

    private static Entry shortcut(String key, String label, String detail, int icon, Intent i) {
        Entry e = new Entry();
        // une couleur par raccourci, réparties sur le cercle chromatique
        int n = icon == R.drawable.ic_wifi ? 205 : icon == R.drawable.ic_bluetooth ? 232 : icon == R.drawable.ic_cast ? 170
                : icon == R.drawable.ic_sound ? 330 : icon == R.drawable.ic_storage ? 135 : icon == R.drawable.ic_palette ? 295
                : icon == R.drawable.ic_apps ? 14 : icon == R.drawable.ic_hdmi ? 60 : icon == R.drawable.ic_settings ? 262 : icon == R.drawable.ic_star ? 350 : 186;
        e.color = Color.HSVToColor(new float[]{n, .75f, 1f});
        e.key = key; e.label = label; e.detail = detail; e.iconRes = icon; e.intent = i;
        return e;
    }

    private void offer(List<Entry> out, String key, String label, String detail, int icon, String action) {
        Intent i = new Intent(action);
        if (Sys.works(this, i)) out.add(shortcut(key, label, detail, icon, i));
    }

    private List<Entry> shortcuts() {
        List<Entry> out = new ArrayList<>();
        out.add(shortcut("reglages", "Réglages", "Wi-Fi, son, couleurs, applis", R.drawable.ic_settings, SettingsActivity.open(this, "menu")));
        if (!ownsHome()) out.add(shortcut("accueil-defaut", "Écran d'accueil", "Ouvrir Lanterne avec le bouton Accueil",
                R.drawable.ic_star, SettingsActivity.open(this, "accueil")));
        out.add(shortcut("couleurs", "Couleurs", "Change l'ambiance de Lanterne", R.drawable.ic_palette, SettingsActivity.open(this, "couleurs")));
        out.add(shortcut("wifi", "Wi-Fi", "État et choix du réseau", R.drawable.ic_wifi, SettingsActivity.open(this, "wifi")));
        out.add(shortcut("son", "Son", "Régler le volume", R.drawable.ic_sound, SettingsActivity.open(this, "son")));
        offer(out, "bluetooth", "Bluetooth", "Associer une enceinte ou un casque", R.drawable.ic_bluetooth, Settings.ACTION_BLUETOOTH_SETTINGS);
        offer(out, "partage", "Partage d'écran", "Afficher l'écran d'un téléphone", R.drawable.ic_cast, "android.settings.CAST_SETTINGS");
        out.add(shortcut("applis", "Applis", "Ranger ou désinstaller", R.drawable.ic_apps, SettingsActivity.open(this, "applis")));
        try {   // entrées HDMI, quand le fabricant les déclare à Android
            TvInputManager tv = (TvInputManager) getSystemService(TV_INPUT_SERVICE);
            if (tv != null) for (TvInputInfo in : tv.getTvInputList()) if (in.isPassthroughInput() && out.size() < 9) {
                Intent i = new Intent(Intent.ACTION_VIEW, TvContract.buildChannelUriForPassthroughInput(in.getId()));
                if (i.resolveActivity(getPackageManager()) != null)
                    out.add(shortcut("source-" + in.getId(), String.valueOf(in.loadLabel(this)),
                            "Afficher l'appareil branché", R.drawable.ic_hdmi, i));
            }
        } catch (RuntimeException ignored) { }
        // l'accueil du fabricant reste toujours accessible
        for (ActivityInfo a : HomeKeyService.stockHomes(this)) {
            Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                    .setComponent(new ComponentName(a.packageName, a.name)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            out.add(shortcut("origine-" + a.packageName, "Accueil d'origine", "Revenir à l'écran du fabricant", R.drawable.ic_home, i));
            break;
        }
        return out;
    }

    private void options(Tile t) {
        Sys.start(this, SettingsActivity.open(this, "app").putExtra(SettingsActivity.APP, t.entry.key));
    }

    /** ScrollView qui laisse l'accueil décider du défilement. */
    private final class Scroller extends ScrollView {
        Scroller(Context c) { super(c); }
        @Override protected int computeScrollDeltaToGetChildRectOnScreen(Rect r) { return 0; }
        @Override protected void onScrollChanged(int l, int t, int ol, int ot) { super.onScrollChanged(l, t, ol, ot); showDot(); }
    }
}
