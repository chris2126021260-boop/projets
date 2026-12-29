package fr.operateurparc.app;

import android.app.Activity;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.MimeTypeMap;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.util.Map;

/** Affiche le jeu, embarqué dans l'application, en plein écran. */
public class MainActivity extends Activity {
    /** Adresse fictive : tout ce qui commence ainsi est lu dans l'application, jamais sur Internet. */
    private static final String ORIGINE = "https://jeu.operateurparc.invalid/";

    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html", "js", "text/javascript", "css", "text/css", "woff2", "font/woff2");

    private WebView web;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        creerVue();
        pleinEcran();
    }

    private void creerVue() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fond));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // réglages et statistiques
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setWebViewClient(new Client());
        setContentView(web);
        web.loadUrl(ORIGINE + "index.html");
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView vue, WebResourceRequest demande) {
            Uri adresse = demande.getUrl();
            if (!adresse.toString().startsWith(ORIGINE)) return null;
            String chemin = adresse.getPath();
            String extension = MimeTypeMap.getFileExtensionFromUrl(chemin);
            String type = TYPES.getOrDefault(extension, "application/octet-stream");
            String codage = type.startsWith("text/") ? "utf-8" : null;
            try {
                return new WebResourceResponse(type, codage, getAssets().open("jeu" + chemin));
            } catch (IOException absent) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Absent", null, null);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView vue, WebResourceRequest demande) {
            return true; // aucun lien ne sort du jeu
        }

        /** Android peut fermer le moteur d'affichage s'il manque de mémoire : on le relance. */
        @Override
        public boolean onRenderProcessGone(WebView vue, RenderProcessGoneDetail detail) {
            vue.destroy();
            creerVue();
            return true;
        }
    }

    private void pleinEcran() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.hide(WindowInsets.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean actif) {
        super.onWindowFocusChanged(actif);
        if (actif) pleinEcran();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.operateurRetour && window.operateurRetour()", reponse -> {
            if (!"true".equals(reponse)) finish();
        });
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.operateurPause && window.operateurPause()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.operateurReprise && window.operateurReprise()", null);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
