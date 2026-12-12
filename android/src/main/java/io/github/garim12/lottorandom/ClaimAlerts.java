package io.github.garim12.lottorandom;

import android.app.*;
import android.content.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.json.*;

final class ClaimAlerts {
    static final String TAG="claim";
    static final ZoneId KST=ZoneId.of("Asia/Seoul");
    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c,723,new Intent(c,DeliveryReceiver.class)
            .setAction("io.github.garim12.lottorandom.CLAIMS"),PendingIntent.FLAG_IMMUTABLE);
    }
    static synchronized void save(Context c,boolean enable,String data) {
        SharedPreferences p=RefreshJob.prefs(c);
        boolean paused=data==null || data.isEmpty() || data.length()>350000;
        SharedPreferences.Editor edit=p.edit().putBoolean("claims",enable);
        if(!enable) {
            edit.remove("claimRows").remove("claimSent").remove("claimPaused");
            c.getSystemService(AlarmManager.class).cancel(alarm(c));
        } else {
            edit.putBoolean("claimPaused",paused);
            if(!paused) edit.putString("claimRows",data);
        }
        if(!enable || paused || "[]".equals(data)) {
            c.getSystemService(NotificationManager.class).cancel(TAG,1);
        }
        edit.apply();
        if(enable) RefreshJob.worker.execute(()->check(c));
    }
    static synchronized void mirror(Context c,String data) {
        if(RefreshJob.prefs(c).getBoolean("claims",false)) save(c,true,data);
    }
    static void check(Context c) {
        if(!RefreshJob.prefs(c).getBoolean("claims",false)) return;
        try { deliver(c,RefreshJob.current(c),ZonedDateTime.now(KST)); }
        catch(Exception ignored) { /* retry on refresh or application resume */ }
    }
    static int stage(long left) {
        return left<0 || left>30 ? -1 : left==0?0:left<=1?1:left<=7?7:30;
    }
    static synchronized void deliver(Context c,Draws draws,ZonedDateTime now) throws JSONException {
        SharedPreferences p=RefreshJob.prefs(c);
        if(!p.getBoolean("claims",false)) return;
        ZonedDateTime next=now.toLocalDate().atTime(9,0).atZone(KST);
        if(!next.isAfter(now)) next=next.plusDays(1);
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,
            next.toInstant().toEpochMilli(),alarm(c));
        if(p.getBoolean("claimPaused",false) || !RefreshJob.permitted(c)) return;
        JSONArray tickets=new JSONArray(p.getString("claimRows","[]"));
        Set<String> sent=p.getStringSet("claimSent",Collections.emptySet());
        Set<String> current=new HashSet<>();
        boolean changed=false;
        for(int i=0;i<tickets.length();i++) {
            JSONArray t=tickets.getJSONArray(i);
            String game=t.getString(0);
            int round=t.getInt(1);
            JSONObject row=draws.rows(game).optJSONObject(round-1);
            if(row==null) continue;
            String explicit=t.getString(3);
            LocalDate due=explicit.isEmpty()?LocalDate.parse(row.getString("date")).plusYears(1):LocalDate.parse(explicit);
            int level=stage(ChronoUnit.DAYS.between(now.toLocalDate(),due));
            if(level<0 || !Draws.wins(row,t.getString(2))) continue;
            String key=game+"-"+round+"-"+due+"-"+level;
            current.add(key);
            if(!sent.contains(key)) changed=true;
        }
        if(changed) {
            boolean locked=p.getBoolean("appLock",false)||p.getInt("conceal",0)>=2;
            RefreshJob.notify(c,TAG,locked?"행운번호":"당첨금 수령일을 확인하세요",
                locked?"앱에서 새 소식을 확인하세요.":"내 복권에서 임시 알림일과 실제 지급기한을 확인하세요.");
        } else if(current.isEmpty()) c.getSystemService(NotificationManager.class).cancel(TAG,1);
        if(!current.equals(sent)) p.edit().putStringSet("claimSent",current).apply();
    }
}
