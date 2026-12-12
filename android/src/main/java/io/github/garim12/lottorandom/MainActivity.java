package io.github.garim12.lottorandom;

import android.Manifest;
import android.app.*;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String HOME = ORIGIN + "/LottoRandom/index.html";
    private static final String DATA = "https://garim12.github.io/LottoRandom/results-v1.json";
    private static final int CAMERA = 1, FILE = 2, EXPORT = 3;
    private WebView web;
    private PermissionRequest camera;
    private ValueCallback<Uri[]> picker;
    private String pendingExport;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(0xff064e3b);
        root.addView(web);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Backup(), "Lucky");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (req.isForMainFrame() && HOME.equals(uri.buildUpon().fragment(null).build().toString())) return false;
                if (req.isForMainFrame() && "https".equals(uri.getScheme()) && "www.dhlottery.co.kr".equals(uri.getHost())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (android.content.ActivityNotFoundException ignored) { notifyUser("브라우저를 찾지 못했어요."); }
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (!req.isForMainFrame() && DATA.equals(url)) return null;
                if (url.startsWith(ORIGIN + "/LottoRandom/")) {
                    String path = url.substring(ORIGIN.length() + 1);
                    if (path.matches("LottoRandom/(assets/)?[a-zA-Z0-9_.-]+")) {
                        String type = path.endsWith(".js") ? "application/javascript" :
                                path.endsWith(".css") ? "text/css" : path.endsWith(".html") ? "text/html" :
                                path.endsWith(".png") ? "image/png" : "application/manifest+json";
                        try {
                            WebResourceResponse res = new WebResourceResponse(type, "UTF-8", getAssets().open(path));
                            res.setResponseHeaders(Collections.singletonMap("Content-Security-Policy",
                                    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
                                    "connect-src " + DATA + "; frame-src 'none'; object-src 'none'; base-uri 'none'"));
                            return res;
                        } catch (IOException ignored) { }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest req) {
                if (camera != null || !(ORIGIN + "/").equals(req.getOrigin().toString()) ||
                    req.getResources().length != 1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(req.getResources()[0])) {
                    req.deny();
                } else if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    req.grant(req.getResources());
                } else {
                    camera = req;
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest req) {
                if (camera == req) camera = null;
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (picker != null) return false;
                picker = cb;
                String mime = String.join(",", params.getAcceptTypes()).contains("image") ? "image/*" : "*/*";
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime), FILE); }
                catch (android.content.ActivityNotFoundException e) { picker = null; return false; }
                return true;
            }
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        web.loadUrl(HOME);
    }

    // Legacy fallback for API 28–32. API 33+ uses the platform dispatcher above.
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed() { handleBack(); }
    private void handleBack() {
        web.evaluateJavascript("window.dispatchEvent(new Event('lucky-back', {cancelable:true}))", result -> {
            if (!"false".equals(result) && !isFinishing()) moveTaskToBack(true);
        });
    }

    private void notifyUser(String message) { Toast.makeText(this, message, Toast.LENGTH_LONG).show(); }

    private final class Backup {
        @JavascriptInterface public void exportJson(String json) {
            runOnUiThread(() -> {
                if (pendingExport != null || json == null || json.length() > 3000000 || isFinishing()) return;
                pendingExport = json;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/json").putExtra(Intent.EXTRA_TITLE, "lucky-backup.json"), EXPORT);
                } catch (android.content.ActivityNotFoundException e) {
                    pendingExport = null;
                    notifyUser("파일 선택기를 찾지 못했어요.");
                }
            });
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == CAMERA && camera != null) {
            if (results.length == 1 && results[0] == PackageManager.PERMISSION_GRANTED) camera.grant(camera.getResources());
            else camera.deny();
            camera = null;
        }
    }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (code == FILE && picker != null) {
            picker.onReceiveValue(uri == null ? null : new Uri[]{uri});
            picker = null;
        }
        if (code == EXPORT) {
            String json = pendingExport;
            pendingExport = null;
            if (uri == null || json == null) return;
            Uri target = uri;
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(json.getBytes(StandardCharsets.UTF_8));
                } catch (IOException | RuntimeException e) {
                    runOnUiThread(() -> notifyUser("백업 저장 실패"));
                    return;
                }
                runOnUiThread(() -> notifyUser("구매 기록을 백업했어요."));
            }).start();
        }
    }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() {
        if (picker != null) picker.onReceiveValue(null);
        web.destroy();
        super.onDestroy();
    }
}
