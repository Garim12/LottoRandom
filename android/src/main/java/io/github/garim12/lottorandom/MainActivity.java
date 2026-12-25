package io.github.garim12.lottorandom;

import android.content.Context;
import android.Manifest;
import android.app.*;
import android.app.job.JobScheduler;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.SharedPreferences;
import org.json.JSONObject;
import org.json.JSONArray;
import org.json.JSONException;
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
    private static final String STORES = "https://garim12.github.io/LottoRandom/stores-v1.json";
    private static final int CAMERA = 1, FILE = 2, EXPORT = 3;
    private WebView web;
    private Updater updater;
    AppLock appLock;
    private long last;
    private final SharedPreferences.OnSharedPreferenceChangeListener listener = (prefs,key) -> {
        if ("snapshot".equals(key)) syncComplete();
        if ("events21".equals(key)||"widgetAt".equals(key)||"posted".equals(key)) changed();
    };
    void changed() {
        if (isDestroyed()) return;
        web.evaluateJavascript("window.dispatchEvent(new Event('lucky-status'))",null);
        saveDocument(false);
    }
    private void syncComplete() {
        if (!isDestroyed()) web.evaluateJavascript("window.dispatchEvent(new Event('lucky-sync'))",null);
    }
    private PermissionRequest camera;
    private ValueCallback<Uri[]> picker;
    private boolean multiple;
    private final java.util.concurrent.atomic.AtomicReference<String> target=new java.util.concurrent.atomic.AtomicReference<>("");
    static String destination(Intent intent) {
        if(intent.getBooleanExtra("papers",false))return "papers";
        String game=intent.getStringExtra("drawGame");
        int round=intent.getIntExtra("drawRound",0);
        return ("lotto".equals(game)||"pension".equals(game)) && round>0 && round<10000 ? game+":"+round : "";
    }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String draw=destination(intent);
        if(!draw.isEmpty()) { target.set(draw); changed(); }
    }
    private File pendingExport;
    private void exported(boolean ok) {
        if(!isDestroyed())web.evaluateJavascript("window.dispatchEvent(new CustomEvent('lucky-export',{detail:"+ok+"}))",null);
    }
    static final int EXCEL = 6, LOCATION = 7;
    byte[] workbook;
    private Uri document;
    private boolean asking;
    // Anybody can finish the save screen from Recents, so a location chosen behind the lock needs the owner's consent.
    private void saveDocument(boolean agreed) {
        if (document == null || asking || appLock.hidden() || isFinishing()) return;
        if (!agreed && workbook != null) {
            asking = true;
            appLock.show(new android.app.AlertDialog.Builder(this).setTitle("행운번호").setCancelable(false)
                    .setMessage("파일을 저장할 위치가 선택됐어요. 직접 고른 위치가 맞으면 저장하세요.\n\n파일은 암호화되지 않아요.")
                    .setPositiveButton("저장",(d,which) -> { asking = false; saveDocument(true); })
                    .setNegativeButton("저장 안 함",(d,which) -> {
                        asking = false;
                        workbook = null;
                        document = null;
                        notifyUser("저장하지 않았어요. 선택된 위치에 빈 파일이 남을 수 있어요.");
                    }).create());
            return;
        }
        byte[] bytes = workbook;
        Uri target = document;
        workbook = null;
        document = null;
        if (bytes == null) { notifyUser("저장 중 앱이 종료돼 빈 파일이 남을 수 있어요. 구매 기록은 그대로예요. 다시 저장해 주세요."); return; }
        new Thread(() -> {
            try (OutputStream out = getContentResolver().openOutputStream(target,"wt")) {
                if (out==null) throw new IOException();
                out.write(bytes);
            } catch (IOException | RuntimeException e) {
                runOnUiThread(() -> notifyUser("파일 저장 실패"));
                return;
            }
            runOnUiThread(() -> notifyUser("파일을 저장했어요."));
        }).start();
    }
    private android.widget.FrameLayout root;
    private int top = 0xfff2f4f6, bottom = 0xffffffff;
    private boolean dark;
    /** Fills the space behind the system bars: the page colors, or the lock screen's green while covered. */
    @SuppressWarnings("deprecation")
    void paint(boolean locked) {
        int upper = locked ? 0xff064e3b : top, lower = locked ? 0xff064e3b : bottom;
        android.graphics.drawable.LayerDrawable back = new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[]{
                new android.graphics.drawable.ColorDrawable(lower),new android.graphics.drawable.ColorDrawable(upper)});
        back.setLayerInset(1,0,0,0,root.getPaddingBottom());
        root.setBackground(back);
        // Android 15 and later draw edge to edge and ignore these two colors.
        getWindow().setStatusBarColor(upper);
        getWindow().setNavigationBarColor(lower);
        int icons = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(locked || dark ? decor.getSystemUiVisibility() & ~icons : decor.getSystemUiVisibility() | icons);
    }
    private GeolocationPermissions.Callback locationCallback;
    private String locationOrigin;
    private void locationResult(boolean allowed) {
        if (locationCallback != null) locationCallback.invoke(locationOrigin,allowed,false);
        locationCallback = null;
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("drawTarget",target.get());
        if (pendingExport != null) state.putString("exportFile",pendingExport.getName());
        state.putParcelable("document",document);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        target.set(state==null?destination(getIntent()):state.getString("drawTarget",""));
        String saved = state == null ? null : state.getString("exportFile");
        if (saved != null && saved.matches("backup-[-0-9]+[.]json")) pendingExport = new File(getCacheDir(),saved);
        if (state != null) document = state.getParcelable("document");
        updater = new Updater(this);
        RefreshJob.schedule(this);
        RefreshJob.prefs(this).registerOnSharedPreferenceChangeListener(listener);
        web = new WebView(this);
        root = new android.widget.FrameLayout(this);
        root.addView(web);
        android.widget.Button unlock = new android.widget.Button(this);
        root.addView(unlock,new android.widget.FrameLayout.LayoutParams(-2,-2,Gravity.CENTER));
        appLock = new AppLock(this,web,unlock);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            paint(appLock.hidden());
            // The padding already clears the bars. Passing them on would make the page leave the space twice.
            return insets.consumeSystemWindowInsets();
        });
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setUserAgentString(settings.getUserAgentString()+" LottoRandom/"+updater.version()+" (https://github.com/Garim12/LottoRandom)");
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Backup(), "Lucky");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (req.isForMainFrame() && HOME.equals(uri.buildUpon().fragment(null).build().toString())) return false;
                if (req.isForMainFrame() && "https".equals(uri.getScheme()) && ("www.dhlottery.co.kr".equals(uri.getHost()) ||
                    ("www.openstreetmap.org".equals(uri.getHost()) && "/copyright".equals(uri.getPath())) ||
                    ("www.google.com".equals(uri.getHost()) && "/maps/search/".equals(uri.getPath())))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (android.content.ActivityNotFoundException ignored) { notifyUser("브라우저를 찾지 못했어요."); }
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                String url = req.getUrl().toString();
                if (!req.isForMainFrame() && (DATA.equals(url) || STORES.equals(url) ||
                        url.matches("https://tile[.]openstreetmap[.]org/[0-9]+/[0-9]+/[0-9]+[.]png"))) return null;
                if (url.startsWith(ORIGIN + "/LottoRandom/")) {
                    String path = url.substring(ORIGIN.length() + 1);
                    if (path.matches("LottoRandom/((assets|ocr)/)?[a-zA-Z0-9_.-]+")) {
                        String type = path.endsWith(".js") ? "application/javascript" :
                                path.endsWith(".css") ? "text/css" : path.endsWith(".html") ? "text/html" :
                                path.endsWith(".traineddata") ? "application/octet-stream" :
                                path.endsWith(".json") ? "application/json" : path.endsWith(".png") ? "image/png" : "application/manifest+json";
                        try {
                            WebResourceResponse res = new WebResourceResponse(type, path.endsWith(".traineddata") ? null : "UTF-8", getAssets().open(path));
                            res.setResponseHeaders(Collections.singletonMap("Content-Security-Policy",
                                    "default-src 'self'; img-src 'self' blob: data: https://tile.openstreetmap.org; worker-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; " +
                                    "connect-src 'self' " + DATA + " " + STORES + "; frame-src 'none'; object-src 'none'; base-uri 'none'"));
                            return res;
                        } catch (IOException ignored) { }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsAlert(WebView view,String url,String text,JsResult result) { return appLock.ask(text,null,false,result); }
            @Override public boolean onJsConfirm(WebView view,String url,String text,JsResult result) { return appLock.ask(text,null,true,result); }
            @Override public boolean onJsPrompt(WebView view,String url,String text,String value,JsPromptResult result) {
                return appLock.ask(text,value == null ? "" : value,true,result);
            }
            @Override public boolean onJsBeforeUnload(WebView view,String url,String text,JsResult result) {
                return appLock.ask("작성 중인 내용이 사라질 수 있어요. 계속할까요?",null,true,result);
            }
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (locationCallback != null || !(ORIGIN.equals(origin) || (ORIGIN+"/").equals(origin))) {
                    callback.invoke(origin,false,false);
                    return;
                }
                locationOrigin = origin;
                locationCallback = callback;
                if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED)
                    locationResult(true);
                else requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION);
            }
            @Override public void onGeolocationPermissionsHidePrompt() { locationCallback = null; }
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
                multiple=params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE;
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).putExtra(Intent.EXTRA_ALLOW_MULTIPLE,multiple).addCategory(Intent.CATEGORY_OPENABLE).setType(mime), FILE); }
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
        if (appLock.hidden()) { moveTaskToBack(true); return; }
        web.evaluateJavascript("window.dispatchEvent(new Event('lucky-back', {cancelable:true}))", result -> {
            if (!"false".equals(result) && !isFinishing()) moveTaskToBack(true);
        });
    }

    private void notifyUser(String message) { Toast.makeText(this, message, Toast.LENGTH_LONG).show(); }

    private final class Backup {
        @JavascriptInterface public String snapshot() { return RefreshJob.prefs(MainActivity.this).getString("snapshot",""); }
        @JavascriptInterface public void refresh() {
            runOnUiThread(() -> {
                long now = SystemClock.elapsedRealtime();
                if (last > 0 && now-last < 5000) return;
                last = now;
                RefreshJob.worker.execute(() -> {
                    RefreshJob.refresh(getApplicationContext());
                    runOnUiThread(MainActivity.this::syncComplete);
                });
            });
        }
        @JavascriptInterface public String status() {
            SharedPreferences p = RefreshJob.prefs(MainActivity.this);
            try {
                return new JSONObject().put("draw",p.getBoolean("draw",false)).put("wins",p.getBoolean("wins",false))
                    .put("repeatlotto",p.getLong("repeatDue-lotto",0)).put("repeatpension",p.getLong("repeatDue-pension",0))
                    .put("probeDraw",p.getLong("probe26draw",0)).put("probeWin",p.getLong("probe26win",0))
                    .put("privacy",p.getBoolean("privacy26",false))
                    .put("conceal",p.getInt("conceal",0)).put("channels",RefreshJob.channels(p)).put("locked",appLock.enabled()).put("time",p.getString("time",""))
                    .put("style",p.getString("style","green")).put("widgets",DrawWidget.styles(MainActivity.this))
                    .put("granted",RefreshJob.permitted(MainActivity.this)).put("version",updater.version())
                    .put("events",new JSONArray(p.getString("events21","[]")))
                    .put("latest",new JSONArray().put(p.getInt("latestlotto",0)).put(p.getInt("latestpension",0)))
                    .put("attempt",p.getLong("attempt",0)).put("success",p.getLong("success",0))
                    .put("widgetAt",p.getLong("widgetAt",0)).put("posted",p.getLong("posted",0))
                    .put("reason",p.getString("reason",""))
                    .put("scheduled",getSystemService(JobScheduler.class).getPendingJob(RefreshJob.ID) != null)
                    .put("claims",p.getBoolean("claims",false))
                    .put("updates",p.getBoolean("updates",false)).put("update",updater.status).put("sync",RefreshJob.sync).toString();
            } catch (JSONException e) { throw new IllegalStateException(e); }
        }
        @JavascriptInterface public void lock() { runOnUiThread(appLock::toggle); }
        @JavascriptInterface public void delivery(String value) {
            if (!Delivery.valid(value)) return;
            RefreshJob.setTime(getApplicationContext(),value);
            runOnUiThread(MainActivity.this::changed);
        }
        @JavascriptInterface public void widgetStyle(int id,String style) {
            DrawWidget.setStyle(getApplicationContext(),id,style);
            runOnUiThread(MainActivity.this::changed);
        }
        @JavascriptInterface public void design(String style) {
            if (!DrawWidget.custom(style) && !"green".equals(style) && !"paper".equals(style) && !"night".equals(style)) return;
            RefreshJob.prefs(MainActivity.this).edit().putString("style",style).apply();
            DrawWidget.update(getApplicationContext());
            runOnUiThread(MainActivity.this::changed);
        }
        @JavascriptInterface public void claimRows(String text) {
            ClaimAlerts.mirror(getApplicationContext(),text);
        }
        @JavascriptInterface public void claimAlerts(boolean on,String data) {
            ClaimAlerts.save(getApplicationContext(),on,data);
            runOnUiThread(()->{
                changed();
                if(on && Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},9);
            });
        }
        @JavascriptInterface public void widgetSize(int id,String size) {
            DrawWidget.setSize(getApplicationContext(),id,size);
            runOnUiThread(MainActivity.this::changed);
        }
        @JavascriptInterface public String archive(boolean picks) {
            return appLock.hidden()?"[]":Archive.read(MainActivity.this,picks?Archive.PICKS:Archive.ALERTS);
        }
        @JavascriptInterface public void clearArchive(boolean picks) {
            if(!appLock.hidden())Archive.clear(MainActivity.this,picks?Archive.PICKS:Archive.ALERTS);
        }
        @JavascriptInterface public void clearSharedImages() {
            if(appLock.hidden())return;
            File[] files=new File(getCacheDir(),"shared-results").listFiles();
            if(files!=null)for(File f:files)if(f.getName().startsWith("result-")&&f.getName().endsWith(".png"))f.delete();
        }
        @JavascriptInterface public void pendingPapers(String data){
            PaperAlerts.store(MainActivity.this,data);
        }
        @JavascriptInterface public boolean reschedule(String game,int delay){
            return !appLock.hidden()&&PaperAlerts.reschedule(MainActivity.this,game,delay);
        }
        @JavascriptInterface public void conceal(int mode){
            if(mode<0||mode>3)return;
            RefreshJob.prefs(MainActivity.this).edit().putInt("conceal",mode).apply();
            DrawWidget.update(MainActivity.this);
            runOnUiThread(MainActivity.this::changed);
        }
        @JavascriptInterface public String takeDraw() {
            return appLock.hidden()?"":target.getAndSet("");
        }
        @JavascriptInterface public void tickets(String text) { RefreshJob.mirror(MainActivity.this,text); }
        @JavascriptInterface public void restoreOptions(int mask,int lotto,int pension,String tickets,String time,
                boolean claims,String data,boolean updates,String style) {
            if(appLock.hidden()||!Delivery.valid(time)||mask<0||mask>15)throw new IllegalStateException();
            Context c=getApplicationContext();
            RefreshJob.selectChannels(c,mask,lotto,pension,tickets);
            if(!time.equals(RefreshJob.prefs(c).getString("time",""))) RefreshJob.setTime(c,time);
            ClaimAlerts.save(c,claims,data);
            ReleaseAlerts.enable(c,updates);
            design(style);
        }
        @JavascriptInterface public void selectChannels(int mask,int lotto,int pension,String tickets) {
            if(appLock.hidden())return;
            RefreshJob.selectChannels(getApplicationContext(),mask,lotto,pension,tickets);
            if(mask>0)budgetPermission();
            runOnUiThread(MainActivity.this::changed);
        }
        @JavascriptInterface public void alerts(boolean draw, boolean wins, int lotto, int pension, String tickets) {
            RefreshJob.configure(MainActivity.this,draw,wins,lotto,pension,tickets);
            if ((draw || wins) && Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},4));
        }
        @JavascriptInterface public void budgetPermission() {
            runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},10);
                else changed();
            });
        }
        @JavascriptInterface public void budgetAlert(String month,int level) {
            runOnUiThread(()->BudgetNotice.update(MainActivity.this,month,level));
        }
        @JavascriptInterface public void shareImage(String png) {
            if (png==null || png.length()>2000000 || appLock.hidden()) return;
            try {
                Uri uri=ShareImage.save(MainActivity.this,png);
                runOnUiThread(()->{
                    if(isFinishing()||appLock.hidden())return;
                    Intent intent=new Intent(Intent.ACTION_SEND).setType("image/png")
                        .putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    intent.setClipData(android.content.ClipData.newRawUri("행운번호",uri));
                    try {startActivity(Intent.createChooser(intent,"당첨 결과 공유"));}
                    catch (android.content.ActivityNotFoundException e){notifyUser("공유할 앱을 찾을 수 없어요.");}
                });
            } catch(Exception e){runOnUiThread(()->notifyUser("이미지 저장에 실패했어요."));}
        }
        @JavascriptInterface public void backdrop(int upper,int lower,boolean night) {
            runOnUiThread(() -> {
                top = 0xff000000 | upper;
                bottom = 0xff000000 | lower;
                dark = night;
                paint(appLock.hidden());
            });
        }
        @JavascriptInterface public void privacy(boolean on) {
            RefreshJob.prefs(MainActivity.this).edit().putBoolean("privacy26",on).apply();
            runOnUiThread(() -> appLock.render());
        }
        @JavascriptInterface public void official(String game,String lotto,String pension) {
            Intent tab=Official.intent(MainActivity.this,game,lotto,pension);
            runOnUiThread(() -> {
                if (isFinishing() || appLock.hidden()) return;
                try {
                    startActivity(tab);
                    web.evaluateJavascript("window.dispatchEvent(new Event('lucky-official'))",null);
                }
                catch (android.content.ActivityNotFoundException ignored) { notifyUser("브라우저를 찾지 못했어요."); }
            });
        }
        @JavascriptInterface public void probe(String kind) {
            if (!("draw".equals(kind) || "win".equals(kind))) return;
            runOnUiThread(() -> {
                Context c=MainActivity.this;
                if (!RefreshJob.permitted(c)) { notifyUser("기기 알림 권한을 확인하세요.");return; }
                PendingIntent link=PendingIntent.getBroadcast(c,"draw".equals(kind)?7626:7627,
                    new Intent(c,ProbeReceiver.class).putExtra("kind",kind),
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                RefreshJob.notify(c,"probe"+kind,"행운번호 · "+("draw".equals(kind)?"추첨":"당첨")+" 시험","이 알림을 누르면 확인 시각을 기록해요.",link);
            });
        }
        @JavascriptInterface public void preview() {
            runOnUiThread(() -> {
                if (!RefreshJob.permitted(MainActivity.this)) notifyUser("앱 알림 권한을 먼저 허용하세요.");
                else RefreshJob.notify(MainActivity.this,"test","행운번호 · 테스트","추첨 결과 알림을 받을 수 있어요.");
            });
        }
        @JavascriptInterface public void releaseAlerts(boolean enabled) {
            Context c=getApplicationContext();
            ReleaseAlerts.enable(c,enabled);
            runOnUiThread(() -> {
                changed();
                if (!enabled) return;
                if (Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},8);
                else RefreshJob.worker.execute(() -> ReleaseAlerts.check(c));
            });
        }
        @JavascriptInterface public void update() { runOnUiThread(updater::check); }
        @JavascriptInterface public void widget() {
            runOnUiThread(() -> {
                AppWidgetManager manager = AppWidgetManager.getInstance(MainActivity.this);
                if (!manager.isRequestPinAppWidgetSupported() ||
                    !manager.requestPinAppWidget(new ComponentName(MainActivity.this,DrawWidget.class),null,null))
                    notifyUser("홈 화면을 길게 눌러 위젯 목록에서 행운번호를 추가하세요.");
            });
        }
        // Never persist a plain spreadsheet in the backup cache.
        @JavascriptInterface public void exportExcel(String data) { exportDocument(data,false,false); }
        @JavascriptInterface public void exportPdf(String data) { exportDocument(data,true,false); }
        @JavascriptInterface public void widgetMode(int id,String mode){
            DrawWidget.setMode(getApplicationContext(),id,mode);
            runOnUiThread(MainActivity.this::changed);
        }
        @JavascriptInterface public void widgetLayout(int id,String layout) {
            DrawWidget.setLayout(getApplicationContext(),id,layout);
            runOnUiThread(MainActivity.this::changed);
        }
        @JavascriptInterface public void exportStrategy(String data,boolean pdf) { exportDocument(data,pdf,true); }
        private void exportDocument(String data,boolean pdf,boolean strategy) {
            runOnUiThread(() -> {
                if (isFinishing()) return;
                if (workbook != null) { notifyUser("진행 중인 파일 저장을 먼저 마쳐 주세요."); return; }
                try {
                    if (data==null || data.length()>8000000) throw new IllegalArgumentException();
                    workbook = android.util.Base64.decode(data,android.util.Base64.DEFAULT);
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(pdf?"application/pdf":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                        .putExtra(Intent.EXTRA_TITLE,strategy ? (pdf?"행운번호-전략평가.pdf":"행운번호-전략평가.xlsx")
                            : (pdf?"행운번호-리포트.pdf":"행운번호-구매내역.xlsx")),EXCEL);
                } catch (RuntimeException e) {
                    workbook = null;
                    notifyUser("파일을 준비하지 못했어요.");
                }
            });
        }
        @JavascriptInterface public void exportJson(String json) {
            runOnUiThread(() -> {
                if (pendingExport != null || json == null || json.length() > 24000000 || isFinishing()) {exported(false);return;}
                try {
                    // Keep only the encrypted envelope across process recreation in the picker.
                    pendingExport = File.createTempFile("backup-", ".json",getCacheDir());
                    try (FileOutputStream out = new FileOutputStream(pendingExport)) {
                        out.write(json.getBytes(StandardCharsets.UTF_8));
                    }
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType("application/json").putExtra(Intent.EXTRA_TITLE, "lucky-backup-"+System.currentTimeMillis()+".json"), EXPORT);
                } catch (IOException | RuntimeException e) {
                    if (pendingExport != null) pendingExport.delete();
                    pendingExport = null;
                    exported(false);notifyUser("백업 파일을 준비하지 못했어요.");
                }
            });
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 4 || code==8 || code==9 || code==10) {
            changed();
            RefreshJob.worker.execute(()->ClaimAlerts.check(getApplicationContext()));
        }
        if (code==8 && results.length==1 && results[0]==PackageManager.PERMISSION_GRANTED)
            RefreshJob.worker.execute(() -> ReleaseAlerts.check(getApplicationContext()));
        if (code == LOCATION) locationResult(results.length==1 && results[0]==PackageManager.PERMISSION_GRANTED);
        if (code == CAMERA && camera != null) {
            if (results.length == 1 && results[0] == PackageManager.PERMISSION_GRANTED) camera.grant(camera.getResources());
            else camera.deny();
            camera = null;
        }
    }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == AppLock.CREDENTIAL) appLock.credentialResult(result == RESULT_OK);
        if (code == 5) updater.resumeInstall();
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (code == FILE && picker != null) {
            android.content.ClipData clip=result==RESULT_OK && data!=null && multiple?data.getClipData():null;
            if(clip!=null && clip.getItemCount()>10) {
                notifyUser("파일은 최대 10개까지 선택하세요.");
                picker.onReceiveValue(null);
            } else if(clip!=null) {
                java.util.List<Uri> files=new java.util.ArrayList<>();
                for(int i=0;i<clip.getItemCount();i++) {
                    Uri image=clip.getItemAt(i).getUri();
                    if(image!=null && "content".equals(image.getScheme())) files.add(image);
                }
                picker.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));
            } else picker.onReceiveValue(uri == null ? null : new Uri[]{uri});
            multiple=false;
            picker = null;
        }
        if (code == EXCEL) {
            if (uri == null) workbook = null;
            else {
                document = uri;
                saveDocument(true);
                if (document != null && workbook != null) notifyUser("저장하기 전에 한 번 더 물어볼게요.");
            }
        }
        if (code == EXPORT) {
            File file = pendingExport;
            pendingExport = null;
            if (uri == null) {
                if (file != null) file.delete();
                exported(false);return;
            }
            if (file == null || file.length() == 0) {
                exported(false);notifyUser("백업 저장 실패 · 다시 시도해 주세요.");
                return;
            }
            Uri target = uri;
            new Thread(() -> {
                try (InputStream input = new FileInputStream(file);
                     OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                    if (out == null) throw new IOException();
                    RefreshJob.copy(input,out,24000000);
                } catch (IOException | RuntimeException e) {
                    runOnUiThread(() -> {exported(false);notifyUser("백업 저장 실패");});
                    return;
                } finally { file.delete(); }
                runOnUiThread(() -> {exported(true);notifyUser("파일을 저장했어요.");});
            }).start();
        }
    }
    @Override protected void onStop() { appLock.stop(); super.onStop(); }
    @Override protected void onPause() { appLock.pause(); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); appLock.resume(); web.onResume(); changed(); RefreshJob.worker.execute(()->ClaimAlerts.check(getApplicationContext())); }
    @Override protected void onDestroy() {
        locationResult(false);
        if (picker != null) picker.onReceiveValue(null);
        RefreshJob.prefs(this).unregisterOnSharedPreferenceChangeListener(listener);
        appLock.close();
        web.destroy();
        super.onDestroy();
    }
}
