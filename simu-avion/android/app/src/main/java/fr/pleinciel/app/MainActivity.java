package fr.pleinciel.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.Presentation;
import android.app.UiModeManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.content.pm.ApplicationInfo;
import android.hardware.display.DisplayManager;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.view.Display;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;

/**
 * Affiche le jeu, servi depuis les fichiers de l'application, sans Internet.
 * Sur une télé, ou avec « Jouer sur la télé », un petit serveur local relie la télé et le téléphone par le Wi-Fi de la maison.
 * Avec un vidéoprojecteur (application « Plein Ciel Écran », câble HDMI ou Miracast), le téléphone calcule le jeu, l'affiche là-bas
 * sans les touches, et garde les touches.
 */
public class MainActivity extends Activity {
    private static final String HOTE = "appassets.androidplatform.net";
    private static final String ICI = "127.0.0.1";
    private WebView web;
    private Serveur serveur;
    /** Le jeu affiché sur un écran relié au téléphone ; gardé si l'écran se coupe, pour reprendre où on en était. */
    private WebView dehors;
    private Presentation ecran;
    private DisplayManager ecrans;
    private DisplayManager.DisplayListener guet;
    private boolean partage;
    /** Liaison directe avec l'application du projecteur. */
    private Diffusion diffusion;
    private boolean vers;
    /** Le navigateur du projecteur, quand il a ouvert la page. */
    private Serveur.Vue page;
    private boolean parPage;
    private int rates;
    /** Dernier état dit à la page du téléphone, redit quand elle finit de s'ouvrir après la liaison. */
    private String dit;
    private WifiManager.WifiLock wifi;
    private boolean tele;
    private int arrets;
    private long dernierArret;
    private final Handler h = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        ecrans = (DisplayManager) getSystemService(DISPLAY_SERVICE);
        guet = new DisplayManager.DisplayListener() {
            @Override
            public void onDisplayAdded(int id) {
                projeter();
            }

            @Override
            public void onDisplayRemoved(int id) {
            }

            @Override
            public void onDisplayChanged(int id) {
                projeter();
            }
        };
        ecrans.registerDisplayListener(guet, null);
        web = vue();
        setContentView(web);
        plein();
        UiModeManager ui = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        tele = ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION || getPackageManager().hasSystemFeature("android.software.leanback") || getIntent().getBooleanExtra("tele", false);
        h.postDelayed(memoire, 5000);
        if (tele) {
            relier(false, "/?tele=1");
            return;
        }
        if (scanne(getIntent())) return;
        if (getIntent().getBooleanExtra("projeter", false)) {
            relier(true, "/m");
            return;
        }
        String essai = getIntent().getStringExtra("essai");
        web.loadUrl("https://" + HOTE + "/index.html" + (essai == null ? "" : "?essai=" + Uri.encode(essai)));
    }

    /** Le moteur du jeu s'est arrêté, le plus souvent faute de mémoire : on le relance au lieu de laisser Android fermer l'application. */
    private void relancer() {
        long t = SystemClock.elapsedRealtime();
        arrets = t - dernierArret < 60000 ? arrets + 1 : 1;
        dernierArret = t;
        couper();
        if (web.getParent() != null) ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        if (arrets > 3) {
            finish();
            return;
        }
        web = vue();
        setContentView(web);
        plein();
        if (tele) relier(false, "/?tele=1");
        else web.loadUrl("https://" + HOTE + "/index.html");
    }

    /** Toutes les 5 secondes : si Android manque de mémoire, le jeu garde moins de choses avant d'être arrêté. */
    private final Runnable memoire = new Runnable() {
        @Override
        public void run() {
            ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
            ((ActivityManager) getSystemService(ACTIVITY_SERVICE)).getMemoryInfo(m);
            boolean peu = m.lowMemory || m.availMem < m.threshold * 3 / 2;
            if (peu) {
                Log.i("PleinCiel", "peu de mémoire : " + (m.availMem >> 20) + " Mo libres");
                for (WebView w : new WebView[]{web, dehors}) if (w != null) w.evaluateJavascript("window.simuLeger && window.simuLeger()", null);
            }
            h.postDelayed(this, peu ? 20000 : 5000);
        }
    };

    private WebView vue() {
        WebView w = new WebView(this);
        w.setBackgroundColor(0xFF0B1118);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " PleinCiel");
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                Log.w("PleinCiel", d.didCrash() ? "le moteur du jeu a planté" : "moteur du jeu arrêté par Android, faute de mémoire");
                h.post(() -> {
                    if (!isDestroyed() && (v == web || v == dehors)) relancer();
                });
                return true;
            }

            @Override
            public void onPageFinished(WebView v, String u) {
                if (v == web && dit != null && u.contains("/m") && u.contains(ICI)) dire(dit);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
                return ICI.equals(q.getUrl().getHost()) && serveur != null ? null : servir(q.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                String h = q.getUrl().getHost(), p = q.getUrl().getPath();
                if (HOTE.equals(h) && "/tele".equals(p)) {
                    vers = false;
                    relier(true, page());
                    return true;
                }
                if (ICI.equals(h) && "/quitter".equals(p)) {
                    couper();
                    web.loadUrl("https://" + HOTE + "/index.html");
                    return true;
                }
                if (ICI.equals(h) && "/projecteur".equals(p)) { // celui de la dernière fois
                    rates = 0;
                    vers = true;
                    ailleurs();
                    diffuser();
                    return true;
                }
                if (ICI.equals(h) && "/ecran".equals(p)) {
                    for (String r : new String[]{Settings.ACTION_CAST_SETTINGS, Settings.ACTION_SETTINGS})
                        try {
                            startActivity(new Intent(r));
                            break;
                        } catch (ActivityNotFoundException e) {
                            Log.i("PleinCiel", "réglage absent : " + r);
                        }
                    return true;
                }
                return !HOTE.equals(h) && !ICI.equals(h);
            }
        });
        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i("PleinCiel", m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        return w;
    }

    /** Démarre le serveur local puis ouvre la page. partage : la télé ouvrira le jeu dans son navigateur. */
    private void relier(boolean partage, String page) {
        new Thread(() -> {
            try {
                Serveur s = new Serveur(p -> getAssets().open(p.equals("/plein-ciel-ecran.apk") ? p.substring(1) : "jeu" + p), new File(getPackageCodePath()), partage, 8080, 8081, 8082, 0);
                runOnUiThread(() -> {
                    couper();
                    if (isDestroyed()) {
                        s.fermer();
                        return;
                    }
                    serveur = s;
                    this.partage = partage;
                    Log.i("PleinCiel", "serveur local, port " + s.port());
                    web.loadUrl("http://" + ICI + ":" + s.port() + page);
                    s.son = (hz, c) -> {
                        Diffusion d = diffusion;
                        if (d != null) d.son(hz, c);
                    };
                    s.flux = new Serveur.Flux() {
                        @Override
                        public void arrive(Serveur.Vue v) {
                            runOnUiThread(() -> {
                                if (serveur != s || isDestroyed()) {
                                    v.fermer();
                                    return;
                                }
                                ailleurs();
                                MainActivity.this.page = v;
                                vers = parPage = true;
                                diffuser();
                            });
                        }

                        @Override
                        public void parti(Serveur.Vue v) {
                            runOnUiThread(() -> {
                                if (MainActivity.this.page != v) return;
                                MainActivity.this.page = null;
                                if (diffusion != null) diffusion.finir(false);
                            });
                        }
                    };
                    if (vers) diffuser();
                    else projeter();
                });
            } catch (IOException e) {
                Log.e("PleinCiel", "serveur local", e);
            }
        }).start();
    }

    /** Le QR code du projecteur a été scanné : pleinciel://ecran?h=adresse&p=port&c=code */
    private boolean scanne(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"pleinciel".equals(u.getScheme())) return false;
        String a = u.getQueryParameter("h"), p = u.getQueryParameter("p"), c = u.getQueryParameter("c");
        // seulement un appareil de la maison
        if (a == null || !a.matches("(10|192\\.168|172\\.(1[6-9]|2\\d|3[01]))(\\.\\d{1,3}){2,3}") || p == null || !p.matches("\\d{2,5}") || c == null || !c.matches("[A-Z0-9]{4,16}")) return false;
        projecteur().edit().putString("h", a).putInt("p", Integer.parseInt(p)).putString("c", c).apply();
        rates = 0;
        vers = true;
        ailleurs();
        if (serveur == null || !partage) relier(true, page());
        else diffuser();
        return true;
    }

    private SharedPreferences projecteur() {
        return getSharedPreferences("projecteur", MODE_PRIVATE);
    }

    private String page() {
        return vers ? "/m?v=1" : projecteur().contains("c") ? "/m?p=1" : "/m";
    }

    private void dire(String etat) {
        dit = etat;
        web.evaluateJavascript("window.simuEcran && window.simuEcran('" + etat + "')", null);
    }

    /** Un autre écran prend la suite : la page qui montrait le jeu le dit et n'insiste pas. */
    private void ailleurs() {
        Serveur.Vue v = page;
        page = null;
        parPage = false;
        if (v == null) return;
        new Thread(() -> {
            try {
                v.ecrire(9, new byte[0]);
                v.vider();
                Thread.sleep(300);
            } catch (IOException | InterruptedException ignore) {
            }
            v.fermer();
        }).start();
    }

    /** Envoie le jeu au projecteur, et recommence un moment si la liaison se coupe. */
    private void diffuser() {
        h.removeCallbacks(encore);
        if (serveur == null || !vers || isDestroyed()) return;
        if (diffusion != null) {
            Diffusion d = diffusion;
            diffusion = null;
            d.finir(false);
        }
        SharedPreferences p = projecteur();
        dire("essai");
        boolean web = page != null;
        Diffusion.Suivi suivi = new Diffusion.Suivi() {
            @Override
            public void pret(Diffusion d) {
                if (d != diffusion) return;
                rates = 0;
                if (ecran != null) ecran.dismiss();
                else projeter();
                Log.i("PleinCiel", "projecteur relié");
                mesurer.run();
            }

            @Override
            public void fini(Diffusion d, boolean refus) {
                if (d != diffusion) return;
                diffusion = null;
                son(false);
                if (web) { // la page se reliera d'elle-même si elle est encore ouverte
                    page = null;
                    vers = false;
                    dire("page");
                    return;
                }
                if (refus) vers = false;
                dire(refus ? "refus" : ++rates > 4 && dehors == null || rates > 60 ? "absent" : "essai");
                if (!refus && rates <= 60) h.postDelayed(encore, 2000);
            }
        };
        diffusion = web ? new Diffusion(this, page, suivi) : new Diffusion(this, p.getString("h", ""), p.getInt("p", 0), p.getString("c", ""), suivi);
        if (wifi == null) {
            WifiManager w = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
            if (w != null) wifi = w.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "pleinciel");
        }
        if (wifi != null && !wifi.isHeld()) wifi.acquire();
    }

    private final Runnable encore = this::diffuser;

    /** Montre au menu du téléphone la version et le retard mesuré avec la page du projecteur. */
    private final Runnable mesurer = new Runnable() {
        @Override
        public void run() {
            h.removeCallbacks(this);
            if (diffusion == null || page == null) return;
            String v = "";
            try {
                v = "Version " + getPackageManager().getPackageInfo(getPackageName(), 0).versionCode + " · ";
            } catch (android.content.pm.PackageManager.NameNotFoundException ignore) {
            }
            web.evaluateJavascript("window.simuMesure && window.simuMesure('" + v + "projecteur : " + diffusion.mesure() + "')", null);
            h.postDelayed(this, 2000);
        }
    };

    /** Son du jeu : vers le projecteur, ou par la sortie habituelle. */
    private void son(boolean loin) {
        if (dehors != null) dehors.evaluateJavascript("window.simuSon && window.simuSon(" + loin + ")", null);
    }

    private void couper() {
        dit = null;
        page = null;
        parPage = false;
        h.removeCallbacks(encore);
        if (diffusion != null) {
            Diffusion d = diffusion;
            diffusion = null;
            d.finir(false);
        }
        if (wifi != null && wifi.isHeld()) wifi.release();
        if (ecran != null) ecran.dismiss();
        if (dehors != null) dehors.destroy();
        dehors = null;
        if (serveur != null) serveur.fermer();
        serveur = null;
    }

    /** Un vidéoprojecteur ou une télé est relié au téléphone : le jeu s'y affiche, le téléphone garde les touches. */
    private void projeter() {
        if (serveur == null || !partage || ecran != null || isDestroyed()) return;
        Display direct = diffusion == null ? null : diffusion.ecran();
        Display[] l = vers ? direct == null ? new Display[0] : new Display[]{direct} : ecrans.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        if (l.length == 0) return;
        boolean neuf = dehors == null;
        if (neuf) dehors = vue();
        Presentation p = new Presentation(this, l[0]);
        p.getWindow().addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE);
        p.setContentView(dehors);
        p.setOnDismissListener(d -> {
            if (ecran == p) ecran = null;
            if (dehors == null) return;
            if (dehors.getParent() != null) ((ViewGroup) dehors.getParent()).removeView(dehors);
            pause(dehors);
            if (!vers) dire(parPage ? "page" : "perdu");
            projeter();
        });
        try {
            p.show();
        } catch (WindowManager.InvalidDisplayException e) { // l'écran vient de partir
            ((ViewGroup) dehors.getParent()).removeView(dehors);
            if (neuf) {
                dehors.destroy();
                dehors = null;
            }
            return;
        }
        ecran = p;
        Log.i("PleinCiel", "jeu sur l'écran relié : " + l[0].getName());
        dehors.onResume();
        if (neuf) dehors.loadUrl("http://" + ICI + ":" + serveur.port() + "/?tele=1" + (vers ? "&son=1" : ""));
        else son(vers);
        dire("ok");
    }

    private static void pause(WebView w) {
        w.evaluateJavascript("window.simuPause && window.simuPause()", null);
        w.onPause();
    }

    @Override
    protected void onDestroy() {
        ecrans.unregisterDisplayListener(guet);
        h.removeCallbacks(memoire);
        couper();
        // Android peut recréer l'écran : sans ceci, l'ancien jeu continuerait de tourner derrière le nouveau
        if (web.getParent() != null) ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }

    private WebResourceResponse servir(Uri u) {
        String p = u.getPath();
        if (HOTE.equals(u.getHost()) && p != null && !p.contains("..")) {
            try {
                WebResourceResponse r = new WebResourceResponse(type(p), texte(p) ? "utf-8" : null, getAssets().open("jeu" + p));
                return r;
            } catch (IOException e) {
                Log.i("PleinCiel", "absent : " + p);
            }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Absent", null, new ByteArrayInputStream(new byte[0]));
    }

    private static boolean texte(String p) {
        return p.endsWith(".js") || p.endsWith(".json") || p.endsWith(".html") || p.endsWith(".css");
    }

    private static String type(String p) {
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    @SuppressWarnings("deprecation")
    private void plein() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) plein();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.simuRetour && window.simuRetour()", r -> {
            if (!"true".equals(r)) finish();
        });
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        scanne(i);
    }

    @Override
    protected void onPause() {
        pause(web);
        if (dehors != null) pause(dehors);
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        if (dehors != null && ecran != null) dehors.onResume();
        projeter();
    }
}
