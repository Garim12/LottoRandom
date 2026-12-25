package io.github.garim12.lottorandom;

import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;

final class ReleaseAlerts {
    static final String URL = "https://api.github.com/repos/Garim12/LottoRandom/releases/latest";
    static final String TAG = "release";
    private static final long INTERVAL = 24*60*60*1000L;

    static synchronized void enable(Context c,boolean on) {
        RefreshJob.prefs(c).edit().putBoolean("updates",on).remove("releaseCheck").apply();
        if (!on) c.getSystemService(NotificationManager.class).cancel(TAG,1);
    }
    static boolean due(SharedPreferences p,long now) {
        long last = p.getLong("releaseCheck",0);
        return p.getBoolean("updates",false) && (last==0 || last>now || now-last>=INTERVAL);
    }
    static void check(Context c) {
        if (!due(RefreshJob.prefs(c),System.currentTimeMillis()) || !RefreshJob.permitted(c)) return;
        try {
            String current = c.getPackageManager().getPackageInfo(c.getPackageName(),0).versionName;
            accept(c,Release.parse(RefreshJob.fetch(URL),current));
        } catch (Exception ignored) { /* retry next periodic sync */ }
    }
    static synchronized void accept(Context c,Release release) {
        SharedPreferences p=RefreshJob.prefs(c);
        if (!p.getBoolean("updates",false) || !RefreshJob.permitted(c)) return;
        SharedPreferences.Editor edit=p.edit();
        if (release!=null && !release.version.equals(p.getString("announced",""))) {
            RefreshJob.notify(c,TAG,"행운번호 v"+release.version+" 업데이트","앱의 전체 메뉴에서 새 버전을 확인하세요.");
            edit.putString("announced",release.version);
        }
        edit.putLong("releaseCheck",System.currentTimeMillis()).apply();
    }
}
