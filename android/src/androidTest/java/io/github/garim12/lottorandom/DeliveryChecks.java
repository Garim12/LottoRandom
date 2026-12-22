package io.github.garim12.lottorandom;

import android.app.*;
import android.content.*;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import java.time.*;
import java.util.*;

public final class DeliveryChecks extends Instrumentation {
    private boolean lockTest, mutedTest;
    @Override public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        lockTest = arguments != null && "true".equals(arguments.getString("lockTest"));
        mutedTest = arguments != null && "true".equals(arguments.getString("mutedTest"));
        start();
    }
    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            Context c = getTargetContext();
            if (!c.getPackageName().endsWith(".debug")) throw new IllegalStateException("Debug only");
            if (lockTest) {
                RefreshJob.prefs(c).edit().putBoolean("appLock",false).commit();
                MainActivity activity = (MainActivity)startActivitySync(new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                Dialog[] picker = new Dialog[1];
                runOnMainSync(() -> {
                    activity.appLock.ask("1, 2, 3, 4, 5, 6",null,true,null);
                    picker[0] = new DatePickerDialog(activity,null,2026,11,19);
                    picker[0].show();
                });
                waitForIdleSync();
                android.net.Uri file = ShareImage.save(c,"iVBORw0KGgo=");
                runOnMainSync(() -> {
                    check(activity.appLock.dialogs.get(0).getWindow().getDecorView().getVisibility()==android.view.View.VISIBLE,"Dialog missing while unlocked");
                    RefreshJob.prefs(c).edit().putBoolean("appLock",true).commit();
                    activity.appLock.stop();
                    check(activity.appLock.dialogs.get(0).getWindow().getDecorView().getVisibility()!=android.view.View.VISIBLE,"Dialog shown before authentication");
                    check(android.os.Build.VERSION.SDK_INT<29 || picker[0].getWindow().getDecorView().getVisibility()!=android.view.View.VISIBLE,"Picker shown before authentication");
                    activity.workbook = new byte[]{1};
                    activity.onActivityResult(MainActivity.EXCEL,Activity.RESULT_OK,new Intent().setData(file));
                    check(activity.workbook!=null,"Document written before authentication");
                    picker[0].dismiss();
                    activity.appLock.dialogs.get(0).dismiss();
                });
                result.putString("stream","PASS dialog (and picker on API 29+) hidden and document held while locked. Debug app lock enabled. Launch the activity and authenticate.\n");
                finish(Activity.RESULT_OK,result);
                return;
            }
            if (mutedTest) {
                RefreshJob.schedule(c);
                check(!RefreshJob.permitted(c),"Revoke POST_NOTIFICATIONS from the debug APK first");
                SharedPreferences p = RefreshJob.prefs(c);
                p.edit().clear().putBoolean("draw",true).putBoolean("wins",true).putInt("latestlotto",1253)
                    .putString("paper-lotto","{\"1253\":2}").putInt("reminded-lotto",1253).putLong("repeatDue-lotto",1L).commit();
                PaperAlerts.receive(c,new Intent("io.github.garim12.lottorandom.PAPER")
                    .putExtra("game","lotto").putExtra("round",1253).putExtra("delay",0));
                check(!p.contains("repeated-lotto") && p.getLong("repeatDue-lotto",0)==1L,"Muted reminder marked as sent");
                check(PaperAlerts.restore(c)==1,"Muted reminder not pending");
                result.putString("stream","PASS muted reminder kept\n");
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
            check(MainActivity.destination(new Intent().putExtra("papers",true)).equals("papers"),"Paper destination");
            PaperAlerts.store(c,"{\"lotto-1253\":2,\"lotto-1254\":1}");
            check(PaperAlerts.description(p,"lotto",1253).contains("2장"),"Pending papers");
            p.edit().putInt("conceal",3).apply();
            check(!PaperAlerts.description(p,"lotto",1253).contains("2장"),"Conceal");
            for(String mode:new String[]{"mine","wins"})check(DrawWidget.detail(p,mode,"lotto",RefreshJob.current(c).rows("lotto")).equals("앱에서 확인"),"Widget conceal "+mode);
            p.edit().remove("conceal").apply();
            int latest=p.getInt("latestlotto",0);
            p.edit().putInt("latestlotto",1253).putInt("reminded-lotto",1253).putLong("repeatDue-lotto",System.currentTimeMillis()+60000L).apply();
            check(!PaperAlerts.reschedule(c,"lotto",7),"Reject invalid delay");
            check(PaperAlerts.reschedule(c,"lotto",1),"Replace reminder");
            long first=p.getLong("repeatDue-lotto",0);
            check(PaperAlerts.reschedule(c,"lotto",24)&&p.getLong("repeatDue-lotto",0)>first,"Later reminder");
            long later=p.getLong("repeatDue-lotto",0);
            check(PaperAlerts.restore(c)==1&&p.getLong("repeatDue-lotto",0)==later,"Rearm same deadline at boot");
            PaperAlerts.store(c,"{}");
            check(PaperAlerts.restore(c)==0,"Skip confirmed tickets at boot");
            check(!p.contains("repeatDue-lotto")&&!PaperAlerts.reschedule(c,"lotto",1),"No pending reminder");
            p.edit().putInt("latestlotto",latest).remove("reminded-lotto").apply();
            PaperAlerts.store(c,"{\"lotto-1253\":2,\"lotto-1254\":1}");
            int cachedRound=RefreshJob.current(c).rows("lotto").length();
            check(p.getInt("latestlotto",0)==cachedRound,"Missing cached round for reminders");
            p.edit().putInt("reminded-lotto",cachedRound).putLong("repeatDue-lotto",System.currentTimeMillis()+3600000L).apply();
            long savedDue=p.getLong("repeatDue-lotto",0);
            check(PaperAlerts.restore(c)==1&&p.getLong("repeatDue-lotto",0)==savedDue,"Restore reminder deadline");
            Intent repeat=new Intent("io.github.garim12.lottorandom.PAPER")
                    .putExtra("game","lotto").putExtra("round",cachedRound).putExtra("delay",0);
            PaperAlerts.receive(c,repeat);
            check(p.getLong("repeatDue-lotto",0)==savedDue&&!p.contains("repeated-lotto"),"Early reminder lost");
            p.edit().putBoolean("paused",true).apply();
            check(PaperAlerts.restore(c)==0&&p.getLong("repeatDue-lotto",0)==savedDue,"Keep paused deadline");
            p.edit().remove("paused").apply();
            PaperAlerts.store(c,"{}");
            check(!p.contains("repeatDue-lotto")&&PaperAlerts.restore(c)==0,"Cancel restored reminder");
            PaperAlerts.store(c,"{\"lotto-1253\":2}");
            PaperAlerts.receive(c,repeat);
            check(!p.contains("repeated-lotto"),"Cancelled reminder fired");
            p.edit().putLong("repeatDue-lotto",1L).apply();
            PaperAlerts.receive(c,repeat);
            check(p.getInt("repeated-lotto",0)==cachedRound&&!p.contains("repeatDue-lotto"),"Overdue reminder lost");
            for(int i=0;i<25&&!records(manager).containsKey("paperlotto");i++)Thread.sleep(80);
            check(records(manager).containsKey("paperlotto"),"Missing overdue notification");
            PaperAlerts.store(c,"{}");
            for(int i=0;i<25&&records(manager).containsKey("paperlotto");i++)Thread.sleep(80);
            check(!records(manager).containsKey("paperlotto"),"Reminder not withdrawn");
            p.edit().remove("reminded-lotto").remove("repeated-lotto").apply();
            check(PaperAlerts.description(p,"lotto",1253).contains("없음"),"Confirmed papers");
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
            RefreshJob.prefs(c).edit().putString("layout-42","lotto-center").apply();
            Draws widgetData=RefreshJob.current(c);
            for(int size:new int[]{12,14,16,17}){
                android.widget.RemoteViews widget=DrawWidget.views(c,widgetData,"night",size,42);
                runOnMainSync(()->{
                    android.view.View root=widget.apply(c,new android.widget.FrameLayout(c));
                    check(((android.widget.TextView)root.findViewById(R.id.lotto)).getGravity()==android.view.Gravity.CENTER,"Centered widget");
                    check(root.findViewById(R.id.pick_lotto)!=null && root.findViewById(R.id.pick_pension)!=null,"Missing widget control");
                    check(root.findViewById(R.id.pension_row).getVisibility()==android.view.View.GONE &&
                        root.findViewById(R.id.lotto_row).getVisibility()==android.view.View.VISIBLE,"Widget layout");
                });
            }
            for(int i=0;i<100;i++){
                String[] parts=DrawWidget.generate("lotto").split(" ");
                check(parts.length==6,"Widget count");
                int prev=0;
                for(String part:parts){
                    int value=Integer.parseInt(part);
                    check(value>prev && value<=45,"Widget duplicate");
                    prev=value;
                }
                check(DrawWidget.generate("pension").matches("[1-5]조 [0-9]{6}"),"Widget format");
            }
            check(!DrawWidget.action(c,3,"lotto").equals(DrawWidget.action(c,3,"pension")),"Widget actions");
            String month=YearMonth.now(ZoneId.of("Asia/Seoul")).toString();
            BudgetNotice.update(c,month,80);
            Thread.sleep(350);
            Long stamp=records(manager).get("budget");
            check(stamp!=null,"Missing budget");
            BudgetNotice.update(c,month,80);
            Thread.sleep(350);
            check(stamp.equals(records(manager).get("budget")),"Duplicate budget");
            BudgetNotice.update(c,month,100);
            Thread.sleep(350);
            check(!stamp.equals(records(manager).get("budget")) && records(manager).containsKey("budget"),"Missing limit notice");
            BudgetNotice.update(c,month,0);
            Thread.sleep(350);
            check(!records(manager).containsKey("budget"),"Stale budget");
            android.net.Uri image=ShareImage.save(c,"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");
            check("content".equals(image.getScheme())&&"image/png".equals(c.getContentResolver().getType(image)),"Share image");
            check(Archive.read(c,Archive.ALERTS).contains("budget"),"Missing archived notification");
            check(!DrawWidget.action(c,1,"save-pension","1조 000000").equals(DrawWidget.action(c,1,"save-pension","2조 000000")),"Stale widget action");
            Archive.append(c,Archive.PICKS,"pension","1조 000000");
            Archive.append(c,Archive.PICKS,"pension","1조 000000");
            check(new org.json.JSONArray(Archive.read(c,Archive.PICKS)).length()==1,"Duplicate pick");
            Archive.clear(c,Archive.PICKS);
            check(Archive.read(c,Archive.PICKS).equals("[]")&&!Archive.read(c,Archive.ALERTS).equals("[]"),"Independent clearing");
            Archive.clear(c,Archive.ALERTS);
            RefreshJob.selectChannels(c,9,1253,345,"[]");
            check(RefreshJob.channels(p)==9,"Channel selection");
            p.edit().putInt("drawpension",344).putInt("winslotto",1252).commit();
            RefreshJob.deliverCached(c,false);
            check(!p.contains("duedrawpension")&&!p.contains("duewinslotto")&&p.getInt("drawpension",0)==344,"Muted channel");
            RefreshJob.selectChannels(c,15,1253,345,"[]");
            check(p.getInt("drawpension",0)>=345 && p.getInt("winslotto",0)>=1253,"Channel baseline");
            RefreshJob.selectChannels(c,0,1253,345,"[]");
            check(!p.contains("tickets")&&RefreshJob.channels(p)==0,"Disable channels");
            check(DrawWidget.custom("#ffeeAA")&&!DrawWidget.custom("#XYZ")&&DrawWidget.contrast(0xffffffff)==0xff000000,"Custom widget");
            p.edit().putString("mode-42","private").apply();
            android.widget.RemoteViews masked=DrawWidget.views(c,widgetData,"night",14,42);
            runOnMainSync(()->{
                android.view.View root=masked.apply(c,new android.widget.FrameLayout(c));
                android.widget.TextView label=root.findViewById(R.id.lotto);
                check(label.getText().toString().endsWith("정보 숨김"),"Privacy mode");
                check(((android.widget.TextView)root.findViewById(R.id.lotto)).getGravity()==android.view.Gravity.CENTER,"Centered widget");
                    check(root.findViewById(R.id.pick_lotto).getVisibility()==android.view.View.GONE,"Privacy controls");
            });
            check(DrawWidget.detail(p,"mine","lotto",widgetData.rows("lotto")).contains("설정"),"Missing opt-in");
            p.edit().remove("layout-42").remove("mode-42").apply();
            android.widget.RemoteViews colored=DrawWidget.views(c,widgetData,"#0a1736",14,42);
            runOnMainSync(()->{
                android.view.View root=colored.apply(c,new android.widget.FrameLayout(c));
                android.widget.TextView label=root.findViewById(R.id.lotto);
                check(label.getCurrentTextColor()==0xffffffff,"Custom contrast");
            });
            for(String kind:new String[]{"draw","win"}) {
                int request="draw".equals(kind)?7626:7627;
                PendingIntent probe=PendingIntent.getBroadcast(c,request,new Intent(c,ProbeReceiver.class).putExtra("kind",kind),
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                RefreshJob.notify(c,"probe"+kind,"test","check",probe);
                // Publication and receiver delivery are separate asynchronous operations.
                PendingIntent posted=null;
                for(int retry=0;retry<60 && posted==null;retry++){
                    for(StatusBarNotification test:manager.getActiveNotifications()){
                        if(("probe"+kind).equals(test.getTag()))posted=test.getNotification().contentIntent;
                    }
                    if(posted==null)Thread.sleep(50);
                }
                check(posted!=null,"Test notification publication "+kind);
                posted.send();
                for(int retry=0;retry<60&&!p.contains("probe26"+kind);retry++)Thread.sleep(50);
                check(p.getLong("probe26"+kind,0)>0,"Test notification acknowledgement "+kind);
                manager.cancel("probe"+kind,1);
            }
            result.putString("stream","PASS probe acknowledgements, paper status and privacy, channels, custom color, notification archive, widget storage, budget thresholds, image URI, widget combinations, widget scales, claim delivery and withdrawal, opt-in release alerts, duplicate suppression, disable, deferred, cached offline delivery, paused ledger, resume, no duplicate\n");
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
