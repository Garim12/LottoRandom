package io.github.garim12.lottorandom;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.*;
import org.json.*;
import java.io.*;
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
    static boolean refresh(Context c) {
        try {
            Draws old = current(c);
            String text = fetch(DATA);
            Draws next = new Draws(text,old);
            synchronized (lock) {
                if (!prefs(c).edit().putString("snapshot",text)
                        .putInt("latestlotto",next.rows("lotto").length())
                        .putInt("latestpension",next.rows("pension").length()).commit()) throw new IOException();
                sendResults(c, next);
            }
            DrawWidget.render(c,next);
            sync = "공개 이력 확인 완료";
            return true;
        } catch (Exception e) {
            sync = e instanceof IOException ? "연결 및 저장 공간 확인 필요 · 저장된 이력 사용 중" : "이력 검증 실패 · 앱 업데이트 확인 필요";
            return false;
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
            if (!wins) edit.remove("tickets").remove("paused");
            else setTickets(edit,tickets);
            edit.apply();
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
                SharedPreferences.Editor edit = p.edit();
                setTickets(edit,text);
                edit.apply();
            }
        }
    }
    static boolean permitted(Context c) {
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled() && channel != null && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }
    private static void sendResults(Context c, Draws next) throws JSONException {
        SharedPreferences p = prefs(c);
        if (!permitted(c)) return;
        JSONArray tickets = new JSONArray(p.getString("tickets","[]"));
        for (String game : Draws.GAMES) {
            JSONArray rows = next.rows(game);
            int round = rows.length();
            for (String type : new String[]{"draw","wins"}) {
                String key = type+game;
                int after = p.getInt(key,round);
                if (!p.getBoolean(type,false) || after >= round) continue;
                if (type.equals("draw")) {
                    notify(c,key,Draws.label(game)+" "+round+"회 추첨 결과",Draws.numbers(rows.getJSONObject(round-1)));
                } else {
                    if (p.getBoolean("paused",false)) continue;
                    int wins = next.countWins(game,after,tickets);
                    if (wins > 0) notify(c,key,Draws.label(game)+" 당첨 "+wins+"장","내 복권에서 당첨 내역을 확인하세요.");
                }
                p.edit().putInt(key,round).apply();
            }
        }
    }
    static PendingIntent open(Context c) {
        return PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE);
    }
    @android.annotation.SuppressLint("MissingPermission")
    static void notify(Context c,String key,String title,String text) {
        if (!permitted(c)) return;
        Notification n = new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.notice)
                .setContentTitle(title).setContentText(text).setContentIntent(open(c)).setOnlyAlertOnce(false)
                .setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build();
        c.getSystemService(NotificationManager.class).notify(key,1,n);
    }
}
