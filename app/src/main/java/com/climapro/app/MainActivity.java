package com.climapro.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends AppCompatActivity {

    private static final int REQ_LOCATION = 1001;
    private WebView webView;
    private String pendingGeoOrigin;
    private GeolocationPermissions.Callback pendingGeoCallback;
    private long downloadId = -1L;
    private String downloadApkName = null;
    private BroadcastReceiver downloadReceiver;
    private boolean updateCheckRunning = false;
    private String lastPromptedTag = null;
    private String pendingLocationPayload = null;
    private boolean pageLoaded = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webview);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setGeolocationEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.addJavascriptInterface(new AppBridge(), "AndroidApp");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null) {
                    String scheme = uri.getScheme();
                    // Keep app asset URLs inside webview
                    if ("https".equalsIgnoreCase(scheme) && "appassets.androidplatform.net".equalsIgnoreCase(uri.getHost())) {
                        return false;
                    }
                    // Let geo: / external map links open in matching apps (Maps, Waze etc.)
                    if ("geo".equalsIgnoreCase(scheme) || "tel".equalsIgnoreCase(scheme) || "mailto".equalsIgnoreCase(scheme)) {
                        openExternalUri(uri);
                        return true;
                    }
                }
                return false; // keep navigation inside WebView
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pageLoaded = true;
                dispatchPendingLocationToWeb();
                checkForUpdate();
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (hasLocationPermission()) {
                    callback.invoke(origin, true, false);
                } else {
                    pendingGeoOrigin = origin;
                    pendingGeoCallback = callback;
                    ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION},
                            REQ_LOCATION
                    );
                }
            }
        });

        downloadReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                if (id == downloadId && downloadApkName != null) {
                    openDownloadedApk(downloadApkName);
                }
            }
        };
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(downloadReceiver, new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(downloadReceiver, new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE));
        }

        handleIncomingIntent(getIntent());
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
        dispatchPendingLocationToWeb();
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String raw = null;
        String label = null;

        if (Intent.ACTION_VIEW.equals(action)) {
            Uri data = intent.getData();
            if (data != null) {
                raw = data.toString();
            }
        } else if (Intent.ACTION_SEND.equals(action)) {
            String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
            String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
            if (sharedText != null && !sharedText.trim().isEmpty()) {
                raw = sharedText.trim();
            }
            if ((raw == null || raw.isEmpty()) && subject != null && !subject.trim().isEmpty()) {
                raw = subject.trim();
            }
            if (label == null) label = subject;
        }

        if (raw == null || raw.trim().isEmpty()) return;
        String payload = buildLocationPayloadJson(raw, label);
        if (payload != null) {
            pendingLocationPayload = payload;
            // Move to route screen intent marker
            intent.putExtra("location_handled", true);
        }
    }

    private String buildLocationPayloadJson(String raw, String label) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("raw", raw);
            if (label != null) obj.put("label", label);

            // Try to extract coordinates directly (geo:, q=, @lat,lng, !3d!4d, plain)
            double[] coords = extractLatLng(raw);
            if (coords != null) {
                obj.put("lat", coords[0]);
                obj.put("lng", coords[1]);
            } else {
                // If it's a plain "lat,lng" with spaces
                double[] coords2 = extractLatLng(raw.replace("%2C", ",").replace("%20", " "));
                if (coords2 != null) {
                    obj.put("lat", coords2[0]);
                    obj.put("lng", coords2[1]);
                }
            }

            // Try to extract a label from geo:0,0?q=lat,lng(Label)
            if (label == null) {
                Matcher m = Pattern.compile("[?&]q=[^()]*\\(([^)]+)\\)").matcher(raw);
                if (m.find()) {
                    String l = Uri.decode(m.group(1));
                    if (l != null && !l.trim().isEmpty()) obj.put("label", l.trim());
                }
            }

            obj.put("source", "android_intent");
            return obj.toString();
        } catch (Exception e) {
            return null;
        }
    }

    private double[] extractLatLng(String raw) {
        if (raw == null) return null;
        String s = raw.trim();

        // geo:lat,lng
        Matcher m = Pattern.compile("geo\\s*:\\s*(-?\\d+(?:\\.\\d+)?)\\s*,\\s*(-?\\d+(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE).matcher(s);
        if (m.find()) return validLatLng(m.group(1), m.group(2));

        // @lat,lng
        m = Pattern.compile("@(-?\\d+(?:\\.\\d+)?)\\s*,\\s*(-?\\d+(?:\\.\\d+)?)").matcher(s);
        if (m.find()) return validLatLng(m.group(1), m.group(2));

        // !3dLAT!4dLNG
        m = Pattern.compile("!3d(-?\\d+(?:\\.\\d+)?)!4d(-?\\d+(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE).matcher(s);
        if (m.find()) return validLatLng(m.group(1), m.group(2));

        // q=lat,lng or query=lat,lng or ll=lat,lng (also encoded)
        m = Pattern.compile("[?&](?:q|query|ll|center|destination|saddr|daddr)=(-?\\d+(?:\\.\\d+)?)%2C\\s*(-?\\d+(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE).matcher(s);
        if (m.find()) return validLatLng(m.group(1), m.group(2));
        m = Pattern.compile("[?&](?:q|query|ll|center|destination|saddr|daddr)=(-?\\d+(?:\\.\\d+)?)\\s*,\\s*(-?\\d+(?:\\.\\d+)?)", Pattern.CASE_INSENSITIVE).matcher(s);
        if (m.find()) return validLatLng(m.group(1), m.group(2));

        // plain lat,lng
        m = Pattern.compile("^\\s*(-?\\d{1,2}\\.\\d+)\\s*[,;\\s]+\\s*(-?\\d{1,3}\\.\\d+)\\s*$").matcher(s);
        if (m.find()) return validLatLng(m.group(1), m.group(2));

        // any coords in text
        m = Pattern.compile("(-?\\d{1,2}\\.\\d{4,})\\s*[, ]\\s*(-?\\d{1,3}\\.\\d{4,})").matcher(s);
        if (m.find()) return validLatLng(m.group(1), m.group(2));

        return null;
    }

    private double[] validLatLng(String latS, String lngS) {
        try {
            double lat = Double.parseDouble(latS);
            double lng = Double.parseDouble(lngS);
            if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return new double[]{lat, lng};
        } catch (Exception ignored) {}
        return null;
    }

    private void dispatchPendingLocationToWeb() {
        if (!pageLoaded || webView == null || pendingLocationPayload == null) return;
        final String payload = pendingLocationPayload;
        pendingLocationPayload = null;
        webView.post(() -> {
            try {
                String js = "window.handleIncomingLocation && window.handleIncomingLocation(" + JSONObject.quote(payload) + ");";
                webView.evaluateJavascript(js, null);
                Toast.makeText(MainActivity.this, "Localização recebida - abrindo no GPS...", Toast.LENGTH_SHORT).show();
            } catch (Exception ignored) {
                pendingLocationPayload = payload; // retry later
            }
        });
    }

    private void openExternalUri(Uri uri) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, uri);
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(this, "Não foi possível abrir o link.", Toast.LENGTH_SHORT).show();
        }
    }

    private boolean hasLocationPermission() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_LOCATION && pendingGeoCallback != null) {
            boolean granted = hasLocationPermission();
            pendingGeoCallback.invoke(pendingGeoOrigin, granted, false);
            pendingGeoCallback = null;
            pendingGeoOrigin = null;
        }
    }

    private void checkForUpdate() {
        if (updateCheckRunning) return;
        updateCheckRunning = true;
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL("https://api.github.com/repos/" + BuildConfig.REPO_OWNER + "/" + BuildConfig.REPO_NAME + "/releases/latest");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setRequestProperty("Accept", "application/vnd.github+json");
                conn.setRequestProperty("User-Agent", "VictorRefrigeracoes-Android");
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);

                int code = conn.getResponseCode();
                if (code != 200) return;

                BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream()));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
                br.close();

                JSONObject json = new JSONObject(sb.toString());
                String latestTag = json.optString("tag_name", "").trim();
                String body = json.optString("body", "");
                if (latestTag.isEmpty()) return;

                int latestCode = parseVersionCode(latestTag);
                if (latestCode <= BuildConfig.VERSION_CODE) return;

                String apkUrl = "";
                org.json.JSONArray assets = json.optJSONArray("assets");
                if (assets != null) {
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject a = assets.optJSONObject(i);
                        if (a == null) continue;
                        String name = a.optString("name", "");
                        String dl = a.optString("browser_download_url", "");
                        if (name.endsWith(".apk") && !dl.isEmpty()) {
                            apkUrl = dl;
                            break;
                        }
                    }
                }
                if (apkUrl.isEmpty()) return;

                                final String finalApkUrl = apkUrl;
                final String finalTag = latestTag;
                final String finalBody = body;
                runOnUiThread(() -> {
                    if (finalTag.equals(lastPromptedTag)) return;
                    lastPromptedTag = finalTag;
                    Toast.makeText(MainActivity.this, "Nova vers?o " + finalTag + " dispon?vel.", Toast.LENGTH_LONG).show();
                    showUpdatePrompt(finalTag, finalBody, finalApkUrl);
                });
            } catch (Exception ignored) {
            } finally {
                updateCheckRunning = false;
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    private int parseVersionCode(String tag) {
        try {
            String digits = tag.replaceAll("[^0-9]", "");
            if (digits.isEmpty()) return -1;
            return Integer.parseInt(digits);
        } catch (Exception e) {
            return -1;
        }
    }

        private void showUpdatePrompt(String tag, String body, String apkUrl) {
        if (isFinishing() || webView == null) return;
        String msg = "Nova vers?o dispon?vel (" + tag + ").\n\nVers?o atual: " + BuildConfig.VERSION_NAME + ".\nDeseja baixar e instalar agora?";
        new androidx.appcompat.app.AlertDialog.Builder(this)
                .setTitle("Atualiza??o dispon?vel")
                .setMessage(msg)
                .setPositiveButton("Baixar atualiza??o", (d, w) -> startApkDownload(apkUrl, tag))
                .setNegativeButton("Depois", null)
                .show();
    }

    private void startApkDownload(String apkUrl, String tag) {
        try {
            String safeTag = tag.replaceAll("[^a-zA-Z0-9._-]", "_");
            String fileName = "VictorRefrigeracoes-" + safeTag + ".apk";
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(apkUrl));
            req.setTitle("Atualizando Victor Refrigera??es " + tag);
            req.setDescription("Baixando nova versão...");
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
            req.setMimeType("application/vnd.android.package-archive");

            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm == null) {
                Toast.makeText(this, "Não foi possível iniciar o download.", Toast.LENGTH_SHORT).show();
                return;
            }
            downloadApkName = fileName;
            downloadId = dm.enqueue(req);
            Toast.makeText(this, "Baixando atualização... quando terminar, confirme a instalação.", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "Falha ao baixar atualização: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void openDownloadedApk(String fileName) {
        try {
            java.io.File file = new java.io.File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), fileName);
            Uri uri = androidx.core.content.FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "APK baixado em Downloads. Abra o arquivo para instalar.", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (downloadReceiver != null) {
            try { unregisterReceiver(downloadReceiver); } catch (Exception ignored) {}
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    class AppBridge {
        @JavascriptInterface
        public String getAppVersion() {
            return BuildConfig.VERSION_NAME;
        }

        @JavascriptInterface
        public int getVersionCode() {
            return BuildConfig.VERSION_CODE;
        }

        @JavascriptInterface
        public void checkUpdate() {
            runOnUiThread(() -> {
                // Permite que o toque manual no bot?o dispare o download mesmo que a checagem autom?tica j? tenha rodado nesta sess?o.
                lastPromptedTag = "";
                checkForUpdate();
            });
        }

        @JavascriptInterface
        public String getPendingLocationPayload() {
            String p = pendingLocationPayload;
            pendingLocationPayload = null;
            return p;
        }

        @JavascriptInterface
        public boolean isNativeApp() {
            return true;
        }
    }
}
