package io.github.garim12.lottorandom;

import android.app.*;
import android.content.*;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import java.time.*;
import java.util.*;

public final class DeliveryChecks extends Instrumentation {
    private boolean lockTest;
    @Override public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        lockTest = arguments != null && "true".equals(arguments.getString("lockTest"));
        start();
    }
    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            Context c = getTargetContext();
            if (!c.getPackageName().endsWith(".debug")) throw new IllegalStateException("Debug only");
            if (lockTest) {
                RefreshJob.prefs(c).edit().putBoolean("appLock",true).commit();
                result.putString("stream","Debug app lock enabled. Launch the activity and authenticate.\n");
                finish(Activity.RESULT_OK,result);
                return;
            }
            NotificationManager manager = c.getSystemService(NotificationManager.class);
            manager.cancelAll();
            RefreshJob.schedule(c);
            check(RefreshJob.permitted(c),"Grant POST_NOTIFICATIONS to the debug APK first");
            SharedPreferences p = RefreshJob.prefs(c);
            String time = LocalTime.now().plusHours(1).toString().substring(0,5);
            p.edit().clear().putBoolean("draw",true).putBoolean("wins",true)
                .putInt("drawlotto",1252).putInt("winslotto",1252)
                .putString("tickets","[[\"lotto\",1253,\"061216203241\"]]").putString("time",time).commit();
            RefreshJob.deliverCached(c,false);
            long due = p.getLong("duedrawlotto",0);
            check(due > System.currentTimeMillis() && p.getInt("drawlotto",0)==1252,"Premature delivery");
            RefreshJob.deliverCached(c,false);
            check(due==p.getLong("duedrawlotto",0) && manager.getActiveNotifications().length==0,"Retry moved the deadline");
            RefreshJob.mirror(c,"");
            p.edit().putLong("duedrawlotto",1).putLong("duewinslotto",1).commit();
            RefreshJob.deliverCached(c,false);
            check(p.getInt("drawlotto",0)>=1253 && p.getInt("winslotto",0)==1252 && p.contains("duewinslotto"),"Paused mirror advanced");
            p.edit().putInt("drawpension",344).commit();
            RefreshJob.deliverCached(c,false);
            check(p.getInt("drawpension",0)==344 && p.getLong("duedrawpension",0)>System.currentTimeMillis(),"Cross-channel early delivery");
            RefreshJob.mirror(c,"[[\"lotto\",1253,\"061216203241\"]]");
            RefreshJob.deliverCached(c,false);
            Thread.sleep(700);
            check(p.getInt("winslotto",0)>=1253 && !p.contains("duewinslotto"),"Missing win");
            for(StatusBarNotification n:manager.getActiveNotifications()) {
                if(n.getTag().equals("winslotto")) check(n.getNotification().contentIntent.equals(RefreshJob.openDraw(c,"lotto",1253)),"Wrong win link");
                if(n.getTag().equals("drawlotto")) check(n.getNotification().contentIntent.equals(RefreshJob.openDraw(c,"lotto",RefreshJob.current(c).rows("lotto").length())),"Wrong draw link");
            }
            check(MainActivity.destination(new Intent().putExtra("drawGame","pension").putExtra("drawRound",345)).equals("pension:345"),"Pension link");
            check(MainActivity.destination(new Intent().putExtra("drawGame","lotto").putExtra("drawRound",0)).isEmpty(),"Invalid link");
            Map<String,Long> before = records(manager);
            check(before.containsKey("drawlotto") && before.containsKey("winslotto"),"Missing notifications");
            RefreshJob.deliverCached(c,false);
            Thread.sleep(500);
            check(before.equals(records(manager)),"Duplicate notification");
            String meta = "{'tag_name':'v9.9.9','draft':false,'prerelease':false,'assets':[{'browser_download_url':"+
                "'https://github.com/Garim12/LottoRandom/releases/download/v9.9.9/LottoRandom-v9.9.9.apk','digest':'sha256:"+new String(new char[64]).replace((char)0,'a')+"'}]}";
            Release release=Release.parse(meta,"1.4.0");
            ReleaseAlerts.enable(c,true);
            check(ReleaseAlerts.due(p,System.currentTimeMillis()),"First check");
            ReleaseAlerts.accept(c,release);
            Thread.sleep(500);
            Map<String,Long> sent=records(manager);
            check(sent.containsKey("release") && !ReleaseAlerts.due(p,System.currentTimeMillis()),"Release alert missing");
            ReleaseAlerts.accept(c,release);
            Thread.sleep(500);
            check(sent.equals(records(manager)),"Duplicate release alert");
            ReleaseAlerts.enable(c,false);
            ReleaseAlerts.accept(c,release);
            Thread.sleep(500);
            check(!records(manager).containsKey("release"),"Disabled release alert");
            check(DrawWidget.scale("large",82,275)==12 && DrawWidget.scale("auto",160,300)==17 &&
                DrawWidget.scale("small",180,300)==12 && DrawWidget.scale("normal",160,300)==14,"Widget scaling");
            String row="[['lotto',1253,'061216203241','"+LocalDate.now(ClaimAlerts.KST).plusDays(7)+"']]";
            ClaimAlerts.save(c,true,row);
            ClaimAlerts.check(c);
            Thread.sleep(600);
            Map<String,Long> reminders=records(manager);
            check(reminders.containsKey("claim"),"Missing claim alert");
            ClaimAlerts.check(c);
            Thread.sleep(400);
            check(reminders.equals(records(manager)),"Duplicate claim alert");
            ClaimAlerts.mirror(c,row.substring(0,row.length()-1)+",['lotto',9999,'010203040506','']]");
            ClaimAlerts.check(c);
            Thread.sleep(500);
            check(reminders.equals(records(manager)),"Unrelated purchase dismissed claim alert");
            ClaimAlerts.mirror(c,"[]");
            Thread.sleep(500);
            check(!records(manager).containsKey("claim"),"Stale claim");
            ClaimAlerts.save(c,false,"");
            check(!p.contains("claimRows") && !p.contains("claimSent"),"Claim data retained");
            result.putString("stream","PASS widget scales, claim delivery and withdrawal, opt-in release alerts, duplicate suppression, disable, deferred, cached offline delivery, paused ledger, resume, no duplicate\n");
            finish(Activity.RESULT_OK,result);
        } catch (Exception e) {
            result.putString("stream","FAIL " + e);
            finish(Activity.RESULT_CANCELED,result);
        }
    }
    private static void check(boolean condition,String text) {
        if (!condition) throw new IllegalStateException(text);
    }
    private static Map<String,Long> records(NotificationManager manager) {
        Map<String,Long> result = new HashMap<>();
        for (StatusBarNotification n : manager.getActiveNotifications()) result.put(n.getTag(),n.getPostTime());
        return result;
    }
}
