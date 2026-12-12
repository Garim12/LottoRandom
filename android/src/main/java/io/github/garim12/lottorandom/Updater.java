package io.github.garim12.lottorandom;

import android.app.AlertDialog;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import java.io.*;
import java.security.MessageDigest;
import java.util.*;
import javax.net.ssl.HttpsURLConnection;

final class Updater {
    private final MainActivity activity;
    private final PackageInfo current;
    private boolean busy;
    volatile String status = "";
    Updater(MainActivity activity) {
        this.activity = activity;
        try {
            current = activity.getPackageManager().getPackageInfo(activity.getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
        } catch (PackageManager.NameNotFoundException e) { throw new IllegalStateException(e); }
    }
    String version() { return current.versionName; }
    private void show(String message) {
        status = message;
        activity.changed();
    }
    private void finish(String message) {
        busy = false;
        show(message);
    }
    private boolean active() { return !activity.isFinishing() && !activity.isDestroyed(); }
    void check() {
        if (busy) return;
        busy = true;
        show("GitHub에서 확인 중…");
        new Thread(() -> {
            try {
                String json = RefreshJob.fetch("https://api.github.com/repos/Garim12/LottoRandom/releases/latest");
                Release r = Release.parse(json,version());
                activity.runOnUiThread(() -> {
                    if (!active()) return;
                    if (r == null) { finish("설치 가능한 새 버전이 없어요."); return; }
                    show("새 버전 v"+r.version);
                    new AlertDialog.Builder(activity).setTitle("행운번호 v"+r.version)
                        .setMessage("GitHub에서 새 APK를 내려받고 설치 화면을 열까요? 구매 기록은 유지됩니다.")
                        .setOnCancelListener(d -> finish("업데이트 취소"))
                        .setNegativeButton("취소",(d,i) -> finish("업데이트 취소"))
                        .setPositiveButton("다운로드",(d,i) -> download(r)).show();
                });
            } catch (Exception e) {
                activity.runOnUiThread(() -> finish("버전을 확인하지 못했어요. 연결과 GitHub 릴리스를 확인하세요."));
            }
        }).start();
    }
    private void download(Release r) {
        show("업데이트 다운로드 중…");
        new Thread(() -> {
            File dir = new File(activity.getCacheDir(),"updates");
            File staged = null;
            try {
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException();
                File[] old = dir.listFiles((d,name) -> name.startsWith("lucky-") && name.endsWith(".apk"));
                if (old != null) for (File previous : old) previous.delete();
                File file = staged = File.createTempFile("lucky-", ".apk",dir);
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                HttpsURLConnection con = RefreshJob.connection(r.url);
                try (InputStream in = con.getInputStream();
                     OutputStream out = new java.security.DigestOutputStream(new FileOutputStream(file),digest)) {
                    RefreshJob.copy(in,out,50000000);
                } finally { con.disconnect(); }
                StringBuilder hash = new StringBuilder();
                for (byte b : digest.digest()) hash.append(String.format(Locale.ROOT,"%02x",b));
                if (!r.digest.contentEquals(hash)) throw new IOException();
                PackageInfo next = activity.getPackageManager().getPackageArchiveInfo(file.getPath(),PackageManager.GET_SIGNING_CERTIFICATES);
                if (next == null || !current.packageName.equals(next.packageName) || next.getLongVersionCode() <= current.getLongVersionCode()
                    || current.signingInfo == null || next.signingInfo == null
                    || !r.version.equals(next.versionName) || !Arrays.equals(current.signingInfo.getApkContentsSigners(),
                    next.signingInfo.getApkContentsSigners())) throw new IOException();
                activity.runOnUiThread(() -> install(file));
            } catch (Exception e) {
                if (staged != null) staged.delete();
                activity.runOnUiThread(() -> finish("다운로드 또는 서명 확인에 실패해 설치를 중단했어요."));
            }
        }).start();
    }
    private File pending;
    void resumeInstall() {
        File file = pending;
        pending = null;
        if (file == null) { finish("새 버전 확인을 다시 눌러 주세요."); return; }
        if (activity.getPackageManager().canRequestPackageInstalls()) install(file);
        else finish("설치 권한이 없어 중단했어요.");
    }
    private void install(File file) {
        if (!active()) return;
        try {
            if (!activity.getPackageManager().canRequestPackageInstalls()) {
                pending = file;
                show("이 앱의 업데이트 설치를 허용하면 계속합니다.");
                activity.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:"+current.packageName)),5);
                return;
            }
            Uri uri = FileProvider.getUriForFile(activity,current.packageName+".updates",file);
            activity.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            finish("Android에서 설치를 확인하세요.");
        } catch (RuntimeException e) { pending = null; finish("설치 화면을 열지 못했어요."); }
    }
}
