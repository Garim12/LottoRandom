package io.github.garim12.lottorandom;

import android.app.*;
import android.content.*;
import org.json.*;
import java.util.Iterator;

final class PaperAlerts {
    private static final String ACTION="io.github.garim12.lottorandom.PAPER";
    static PendingIntent open(Context c){
        return PendingIntent.getActivity(c,823,new Intent(c,MainActivity.class).putExtra("papers",true)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
    }
    private static boolean enabled(SharedPreferences p,String game){
        return (RefreshJob.channels(p)&("lotto".equals(game)?4:8))!=0&&!p.getBoolean("paused",false);
    }
    private static int count(SharedPreferences p,String game,int end){
        if(!enabled(p,game)||!p.contains("paper-"+game))return -1;
        try{
            JSONObject data=new JSONObject(p.getString("paper-"+game,"{}"));
            int total=0;
            for(Iterator<String> it=data.keys();it.hasNext();){
                String k=it.next();
                if(Integer.parseInt(k)<=end)total+=data.getInt(k);
            }
            return total;
        }catch(Exception e){return -1;}
    }
    static String description(SharedPreferences p,String game,int round){
        if(p.getBoolean("appLock",false)||p.getInt("conceal",0)>=2)return "앱에서 확인";
        int n=count(p,game,round);
        return n<0?"앱·알림 설정 확인":n==0?"미확인 용지 없음":"미확인 용지 "+n+"장";
    }
    private static PendingIntent action(Context c,String game,int delay,int round,String source){
        Intent i=new Intent(c,DeliveryReceiver.class).setAction(ACTION).putExtra("game",game)
                .putExtra("source",source).putExtra("delay",delay).putExtra("round",round);
        return PendingIntent.getBroadcast(c,("lotto".equals(game)?850:900)+delay+(source.startsWith("wins")?100:0),i,
              PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static void disable(Context c,String game){
        RefreshJob.prefs(c).edit().remove("paper-"+game).apply();
        cancel(c,game);
    }
    private static void cancel(Context c,String game){
        RefreshJob.prefs(c).edit().remove("repeatDue-"+game).apply();
        c.getSystemService(AlarmManager.class).cancel(action(c,game,0,0,""));
        c.getSystemService(NotificationManager.class).cancel("paper"+game,1);
    }
    static synchronized void store(Context c,String text){
        if(text==null||text.isEmpty()||text.length()>140000)return;
        SharedPreferences p=RefreshJob.prefs(c);
        try{
            JSONObject data=new JSONObject(text);
            for(String game:Draws.GAMES){
                if(!enabled(p,game))continue;
                JSONObject items=new JSONObject();
                for(Iterator<String> it=data.keys();it.hasNext();){
                    String key=it.next();
                    if(key.startsWith(game+"-")&&key.matches("[a-z]+-[1-9][0-9]{0,3}"))
                        items.put(key.substring(game.length()+1),data.getInt(key));
                }
                String raw=items.toString();
                if(raw.equals(p.getString("paper-"+game,null)))continue;
                p.edit().putString("paper-"+game,raw).apply();
                if(count(p,game,p.getInt("reminded-"+game,0))==0)cancel(c,game);
                DrawWidget.update(c);
            }
            restore(c);
        }catch(JSONException ignored){}
    }
    static void actions(Context c,Notification.Builder b,String key){
        String game=key.endsWith("lotto")?"lotto":"pension";
        SharedPreferences p=RefreshJob.prefs(c);
        int round=p.getInt("latest"+game,0);
        if(count(p,game,round)<=0||p.getInt("reminded-"+game,0)>=round)return;
        for(int delay:new int[]{1,24})b.addAction(new Notification.Action.Builder(
            android.graphics.drawable.Icon.createWithResource(c,R.drawable.notice),
            delay==1?"1시간 후":"하루 후",action(c,game,delay,round,key)).build());
    }
    static synchronized boolean reschedule(Context c,String game,int delay){
        if(!("lotto".equals(game)||"pension".equals(game))||(delay!=1&&delay!=24))return false;
        SharedPreferences p=RefreshJob.prefs(c);
        int round=p.getInt("reminded-"+game,0);
        if(round<1||p.getInt("latest"+game,0)!=round||count(p,game,round)<=0
                ||p.getLong("repeatDue-"+game,0)<=System.currentTimeMillis())return false;
        schedule(c,game,delay,round);
        return true;
    }
    static synchronized int restore(Context c){
        SharedPreferences p=RefreshJob.prefs(c);
        int armed=0;
        for(String game:Draws.GAMES){
            long time=p.getLong("repeatDue-"+game,0);
            int round=p.getInt("reminded-"+game,0);
            if(time<=0||round<=0||p.getInt("repeated-"+game,0)>=round)continue;
            int remaining=count(p,game,round);
            if(remaining<0)continue;
            if(remaining==0){cancel(c,game);continue;}
            arm(c,game,round,time);
            armed++;
        }
        return armed;
    }
    private static void arm(Context c,String game,int round,long time){
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,
                time,action(c,game,0,round,""));
    }
    private static void schedule(Context c,String game,int delay,int round){
        long time=System.currentTimeMillis()+delay*3600000L;
        arm(c,game,round,time);
        RefreshJob.prefs(c).edit().putInt("reminded-"+game,round).putLong("repeatDue-"+game,time).apply();
    }
    static synchronized boolean receive(Context c,Intent i){
        if(!ACTION.equals(i.getAction()))return false;
        SharedPreferences p=RefreshJob.prefs(c);
        String game=i.getStringExtra("game");
        int delay=i.getIntExtra("delay",-1),round=i.getIntExtra("round",0);
        if(!("lotto".equals(game)||"pension".equals(game))||round<1||count(p,game,round)<=0)return true;
        if(delay==1||delay==24){
            String key=i.getStringExtra("source");
            if(!("wins"+game).equals(key)&&!("draw"+game).equals(key))return true;
            if(p.getInt("latest"+game,0)!=round)return true;
            if(p.getInt("reminded-"+game,0)>=round){
                c.getSystemService(NotificationManager.class).cancel(key,1);
                long due=p.getLong("repeatDue-"+game,0);
                String status=due>System.currentTimeMillis()?"기존 예약 유지 · "+java.text.DateFormat.getDateTimeInstance(3,3).format(new java.util.Date(due)):"이미 처리한 회차예요.";
                new android.os.Handler(android.os.Looper.getMainLooper()).post(()->android.widget.Toast.makeText(c,status,android.widget.Toast.LENGTH_LONG).show());
                return true;
            }
            schedule(c,game,delay,round);
            NotificationManager manager=c.getSystemService(NotificationManager.class);
            manager.cancel(key,1);
            android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
            handler.post(()->android.widget.Toast.makeText(c,delay==1?"1시간 후 다시 알려드려요":"하루 후 다시 알려드려요",android.widget.Toast.LENGTH_SHORT).show());
        }else if(delay==0&&p.getInt("reminded-"+game,0)==round&&p.getInt("repeated-"+game,0)<round){
            long due=p.getLong("repeatDue-"+game,0);
            if(due<=0)return true;
            if(due>System.currentTimeMillis()){
                arm(c,game,round,due);
                return true;
            }
            // Keep the deadline while notifications are off. restore() rearms it.
            if(RefreshJob.notify(c,"paper"+game,"행운번호","앱에서 새 소식을 확인하세요.",open(c)))
                p.edit().putInt("repeated-"+game,round).remove("repeatDue-"+game).apply();
        }
        return true;
    }
}
