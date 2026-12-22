package io.github.garim12.lottorandom;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.*;
import org.json.*;
import java.io.*;
import java.time.ZoneId;
import java.net.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

public final class RefreshJob extends JobService {
    static final int ID = 721;
    static final String DATA = "https://garim12.github.io/LottoRandom/results-v1.json";
    static final ExecutorService worker = Executors.newSingleThreadExecutor();
    static volatile String sync = "저장된 이력 사용 중";
    private static final String CHANNEL = "results";
    private static final Object lock = new Object();
    private Future<?> task;
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("draws", MODE_PRIVATE); }
    static void schedule(Context c) {
        JobScheduler scheduler = c.getSystemService(JobScheduler.class);
        if (scheduler.getPendingJob(ID) == null) {
            scheduler.schedule(new JobInfo.Builder(ID,new ComponentName(c, RefreshJob.class))
                .setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(3600000).build());
        }
        c.getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL,"추첨 결과와 당첨",NotificationManager.IMPORTANCE_DEFAULT));
    }
    @Override public boolean onStartJob(JobParameters p) {
        task = worker.submit(() -> {
            boolean success = refresh(getApplicationContext());
            if (!Thread.currentThread().isInterrupted()) ReleaseAlerts.check(getApplicationContext());
            if (!Thread.currentThread().isInterrupted()) jobFinished(p,!success);
        });
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) {
        if (task != null) task.cancel(true);
        return true;
    }
    static String read(InputStream stream, int limit) throws IOException {
        try (InputStream in = stream; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            copy(in,out,limit);
            return out.toString("UTF-8");
        }
    }
    static void copy(InputStream in, OutputStream out, int limit) throws IOException {
        byte[] buf = new byte[16384];
        int count;
        while ((count = in.read(buf)) != -1) {
            if ((limit -= count) < 0 || Thread.currentThread().isInterrupted()) throw new IOException();
            out.write(buf,0,count);
        }
    }
    static HttpsURLConnection connection(String url) throws IOException {
        HttpsURLConnection con = (HttpsURLConnection)new URL(url).openConnection();
        con.setConnectTimeout(10000);
        con.setReadTimeout(15000);
        con.setUseCaches(false);
        con.setRequestProperty("User-Agent","LottoRandom-Android");
        return con;
    }
    static String fetch(String url) throws IOException {
        HttpsURLConnection con = connection(url);
        try { return read(con.getInputStream(), 3000000); }
        finally { con.disconnect(); }
    }
    static Draws current(Context c) throws Exception {
        Draws bundled = new Draws(read(c.getAssets().open("LottoRandom/results-v1.json"),3000000),null);
        String cached = prefs(c).getString("snapshot","");
        if (!cached.isEmpty()) {
            try { return new Draws(cached,bundled); }
            catch (Exception ignored) { /* stale after upgrade */ }
        }
        return bundled;
    }
    private static void record(Context c,String message,boolean ok){
        SharedPreferences p=prefs(c);
        long stamp=System.currentTimeMillis();
        String line=java.time.Instant.ofEpochMilli(stamp).atZone(ZoneId.of("Asia/Seoul"))
            .format(java.time.format.DateTimeFormatter.ofPattern("MM-dd HH:mm:ss"))+" · "+message;
        JSONArray events=new JSONArray().put(line);
        try{
            JSONArray old=new JSONArray(p.getString("events21","[]"));
            for(int i=0;i<Math.min(9,old.length());i++)events.put(old.getString(i));
        }catch(JSONException ignored){}
        SharedPreferences.Editor edit=p.edit().putString("events21",events.toString()).putString("reason",message);
        if(ok)edit.putLong("success",stamp);
        edit.apply();
    }
    static boolean refresh(Context c) {
        prefs(c).edit().putLong("attempt",System.currentTimeMillis()).apply();
        String stage="저장된 이력 확인";
        try {
            Draws old = current(c);
            stage="네트워크 요청";
            String text = fetch(DATA);
            stage="이력 검증";
            Draws next = new Draws(text,old);
            synchronized (lock) {
                stage="이력 저장";
                if (!prefs(c).edit().putString("snapshot",text).putLong("checkedAt",System.currentTimeMillis())
                        .putInt("latestlotto",next.rows("lotto").length())
                        .putInt("latestpension",next.rows("pension").length()).commit()) throw new IOException();
                stage="알림 처리";
                pending(c,next,false);
            }
            stage="위젯 갱신";
            DrawWidget.render(c,next);
            stage="기한 확인";
            ClaimAlerts.check(c);
            sync = "공개 이력 확인 완료";
            record(c,sync,true);
            return true;
        } catch (Exception e) {
            record(c,stage+" 실패 · 다음 갱신 때 재확인",false);
            sync = e instanceof IOException ? "연결 및 저장 공간 확인 필요 · 저장된 이력 사용 중" : "이력 검증 실패 · 앱 업데이트 확인 필요";
            return false;
        }
    }
    static final String[] ALERT_KEYS={"drawlotto","drawpension","winslotto","winspension"};
    static int channels(SharedPreferences p) {
        int mask=0;
        for(int i=0;i<4;i++)if(p.getBoolean(i<2?"draw":"wins",false)&&!p.getBoolean("mute"+ALERT_KEYS[i],false))mask|=1<<i;
        return mask;
    }
    static void selectChannels(Context c,int mask,int lotto,int pension,String tickets) {
        if(mask<0||mask>15)return;
        synchronized(lock){
            SharedPreferences p=prefs(c);
            int before=channels(p);
            configure(c,(mask&3)!=0,(mask&12)!=0,lotto,pension,tickets);
            SharedPreferences.Editor edit=p.edit();
            for(int i=0;i<4;i++){
                String k=ALERT_KEYS[i];
                boolean on=(mask&(1<<i))!=0;
                edit.putBoolean("mute"+k,!on);
                if(!on || (before&(1<<i))==0){
                    edit.remove("due"+k);
                    edit.putInt(k,Math.max(i%2==0?lotto:pension,p.getInt(i%2==0?"latestlotto":"latestpension",0)));
                }
                if(!on)c.getSystemService(NotificationManager.class).cancel(k,1);
                if(i>=2&&!on)PaperAlerts.disable(c,Draws.GAMES[i-2]);
            }
            edit.apply();
            DrawWidget.update(c);
        }
    }
    static void configure(Context c, boolean draw, boolean wins, int lotto, int pension, String tickets) {
        synchronized (lock) {
            SharedPreferences p = prefs(c);
            SharedPreferences.Editor edit = p.edit();
            for (String type : new String[]{"draw","wins"}) {
                boolean enabled = type.equals("draw") ? draw : wins;
                if (enabled && !p.getBoolean(type,false)) {
                    edit.putInt(type+"lotto",Math.max(lotto,p.getInt("latestlotto",0)))
                        .putInt(type+"pension",Math.max(pension,p.getInt("latestpension",0)));
                }
                edit.putBoolean(type,enabled);
            }
            if (!wins) edit.remove("duewinslotto").remove("duewinspension");
            if (!draw) edit.remove("duedrawlotto").remove("duedrawpension");
            if (!wins && !draw) {
                c.getSystemService(AlarmManager.class).cancel(alarm(c));
            }
            if (!wins) edit.remove("tickets").remove("paused");
            else setTickets(edit,tickets);
            edit.apply();
            DrawWidget.update(c);
        }
    }
    // Empty string means the ledger could not be read. Only [] means a confirmed deletion.
    private static void setTickets(SharedPreferences.Editor edit,String text) {
        boolean paused = text == null || text.isEmpty() || text.length() > 300000;
        edit.putBoolean("paused",paused);
        if (!paused) edit.putString("tickets",text);
    }
    static void mirror(Context c,String text) {
        synchronized (lock) {
            SharedPreferences p = prefs(c);
            if (p.getBoolean("wins",false)) {
                boolean retry = p.getBoolean("paused",false) && text != null && !text.isEmpty();
                SharedPreferences.Editor edit = p.edit();
                setTickets(edit,text);
                edit.apply();
                DrawWidget.update(c);
                if (retry) worker.execute(() -> deliverCached(c.getApplicationContext(),false));
            }
        }
    }
    static boolean permitted(Context c) {
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled() && channel != null && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }
    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c,722,new Intent(c,DeliveryReceiver.class),PendingIntent.FLAG_IMMUTABLE);
    }
    static void clearPersonal(Context c) {
        c.getSystemService(NotificationManager.class).cancel(ClaimAlerts.TAG,1);
        for (String game : Draws.GAMES) c.getSystemService(NotificationManager.class).cancel("wins"+game,1);
    }
    static void setTime(Context c,String time) {
        synchronized (lock) {
            SharedPreferences.Editor editor = prefs(c).edit().putString("time",time);
            for (String game : Draws.GAMES) editor.remove("duedraw"+game).remove("duewins"+game);
            editor.apply();
            c.getSystemService(AlarmManager.class).cancel(alarm(c));
        }
        worker.execute(() -> deliverCached(c,false));
    }
    static void deliverCached(Context c,boolean changed) {
        try {
            synchronized (lock) { pending(c,current(c),changed); }
        } catch (Exception ignored) { /* retry with next sync */ }
    }
    private static void pending(Context c,Draws next,boolean changed) throws JSONException {
        SharedPreferences p = prefs(c);
        long now = System.currentTimeMillis();
        String time = p.getString("time","");
        long earliest = Long.MAX_VALUE;
        JSONArray tickets = new JSONArray(p.getString("tickets","[]"));
        for (String game : Draws.GAMES) {
            JSONArray rows = next.rows(game);
            int round = rows.length();
            if(round>p.getInt("latest"+game,0))p.edit().putInt("latest"+game,round).apply();
            for (String type : new String[]{"draw","wins"}) {
                String key = type+game;
                int after = p.getInt(key,round);
                if (!p.getBoolean(type,false) || p.getBoolean("mute"+key,false) || after >= round) continue;
                // Deadlines are per channel and game. A paused win must not release another result early.
                String deadline = "due"+key;
                long due = p.getLong(deadline,0);
                if (due == 0 || (changed && due > now)) {
                    due = Delivery.due(time,now,ZoneId.systemDefault());
                    p.edit().putLong(deadline,due).apply();
                }
                if (due > now) {
                    earliest = Math.min(earliest,due);
                    continue;
                }
                if (!permitted(c)) continue;
                if (type.equals("draw")) {
                    notify(c,key,Draws.label(game)+" "+round+"회 추첨 결과",Draws.numbers(rows.getJSONObject(round-1)),openDraw(c,game,round));
                } else {
                    if (p.getBoolean("paused",false)) continue;
                    int wins = next.countWins(game,after,tickets);
                    if (wins > 0) {
                        PendingIntent link=openDraw(c,game,next.latestWin(game,after,tickets));
                        if (p.getBoolean("appLock",false)) notify(c,key,"행운번호","앱에서 새 소식을 확인하세요.",link);
                        else notify(c,key,Draws.label(game)+" 당첨 "+wins+"장","최근 당첨 회차를 확인하세요.",link);
                    }
                }
                if (!p.edit().putInt(key,round).remove(deadline).commit()) throw new JSONException("Unable to save notification progress");
            }
        }
        AlarmManager manager = c.getSystemService(AlarmManager.class);
        if (earliest == Long.MAX_VALUE) manager.cancel(alarm(c));
        else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,earliest,alarm(c));
    }
    static PendingIntent open(Context c) {
        return PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE);
    }
    static PendingIntent openDraw(Context c,String game,int round) {
        return PendingIntent.getActivity(c,("lotto".equals(game)?10000:20000)+round,
            new Intent(c,MainActivity.class).putExtra("drawGame",game).putExtra("drawRound",round)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
    }
    static void notify(Context c,String key,String title,String text) {
        notify(c,key,title,text,open(c));
    }
    @android.annotation.SuppressLint("MissingPermission")
    static boolean notify(Context c,String key,String title,String text,PendingIntent link) {
        if (!permitted(c)) return false;
        SharedPreferences options=prefs(c);
        int hide=options.getBoolean("appLock",false)?3:options.getInt("conceal",0);
        boolean draw=key.startsWith("draw"),win=key.startsWith("wins");
        if((draw||win)&&hide>0){
            title=hide>=3?"행운번호":hide==1&&win?"당첨 내역이 있어요":"새 추첨 결과";
            text="앱에서 확인하세요.";
        }
        Notification.Builder builder = new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.notice)
                .setContentTitle(title).setContentText(text).setContentIntent(link).setOnlyAlertOnce(false)
                .setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE);
        if(draw||win)PaperAlerts.actions(c,builder,key);
        Notification n=builder.build();
        c.getSystemService(NotificationManager.class).notify(key,1,n);
        for(String k:ALERT_KEYS)if(k.equals(key))prefs(c).edit().putLong("posted",System.currentTimeMillis()).apply();
        Archive.append(c,Archive.ALERTS,key,title+" · "+text);
        return true;
    }
}
