package io.github.garim12.lottorandom;

import android.appwidget.*;
import android.app.PendingIntent;
import android.content.*;
import android.widget.RemoteViews;
import org.json.*;

public final class DrawWidget extends AppWidgetProvider {
    private static final String PICK="io.github.garim12.lottorandom.PICK";
    private static final java.security.SecureRandom random=new java.security.SecureRandom();
    static String generate(String game) {
        if ("pension".equals(game))
            return String.format(java.util.Locale.ROOT,"%d조 %06d",1+random.nextInt(5),random.nextInt(1000000));
        java.util.Set<Integer> numbers=new java.util.TreeSet<>();
        while(numbers.size()<6)numbers.add(1+random.nextInt(45));
        return numbers.toString().replace(",","").replace("[","").replace("]","");
    }
    static android.app.PendingIntent action(Context c,int id,String game) {
        return action(c,id,game,"");
    }
    static android.app.PendingIntent action(Context c,int id,String game,String value) {
        Intent intent=new Intent(c,DrawWidget.class).setAction(PICK)
            .setData(android.net.Uri.parse("lucky://widget/"+id+"/"+game+"/"+android.net.Uri.encode(value)))
            .putExtra("number",value).putExtra("widget",id).putExtra("game",game);
        return android.app.PendingIntent.getBroadcast(c,0,intent,android.app.PendingIntent.FLAG_IMMUTABLE);
    }
    @Override public void onReceive(Context c,Intent intent) {
        if(!PICK.equals(intent.getAction())){super.onReceive(c,intent);return;}
        int id=intent.getIntExtra("widget",-1);
        String game=intent.getStringExtra("game");
        if("reset".equals(game)){onUpdate(c,AppWidgetManager.getInstance(c),new int[]{id});return;}
        if("save-lotto".equals(game)||"save-pension".equals(game)){
            String value=intent.getStringExtra("number");
            if(value==null||value.length()>24)return;
            for(int active:ids(c))if(active==id){
                boolean ok=Archive.append(c,Archive.PICKS,game.substring(5),value);
                android.widget.Toast.makeText(c,ok?"위젯 보관함에 저장했어요.":"저장하지 못했어요.",android.widget.Toast.LENGTH_SHORT).show();
                return;
            }
        }
        if(!"lotto".equals(game)&&!"pension".equals(game))return;
        for(int active:ids(c)) if(active==id) {
            SharedPreferences options=RefreshJob.prefs(c);
            String style=options.getString("widget-"+id,options.getString("style","green"));
            RemoteViews update=new RemoteViews(c.getPackageName(),layout(size(c,id),centered(c,id,style)));
            String value=generate(game);
            int save="lotto".equals(game)?R.id.save_lotto:R.id.save_pension;
            update.setViewVisibility(save,android.view.View.VISIBLE);
            update.setOnClickPendingIntent(save,action(c,id,"save-"+game,value));
            update.setTextViewText("lotto".equals(game)?R.id.lotto:R.id.pension,
                Draws.label(game)+" 무작위\n"+value);
            update.setOnClickPendingIntent("lotto".equals(game)?R.id.lotto:R.id.pension,action(c,id,"reset"));
            AppWidgetManager.getInstance(c).partiallyUpdateAppWidget(id,update);
            return;
        }
    }
    @Override public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        RefreshJob.schedule(c);
        PendingResult token = goAsync();
        new Thread(() -> {
            try { render(c,RefreshJob.current(c)); }
            catch (Exception ignored) { /* next scheduled update */ }
            finally { token.finish(); }
        }).start();
    }
    static void update(Context c) {
        RefreshJob.worker.execute(() -> {
            try { render(c,RefreshJob.current(c)); } catch (Exception ignored) { /* next sync */ }
        });
    }
    private static int[] ids(Context c) {
        return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c,DrawWidget.class));
    }
    static JSONArray styles(Context c) throws JSONException {
        JSONArray list = new JSONArray();
        android.content.SharedPreferences p=RefreshJob.prefs(c);
        for (int id : ids(c)) {
            String style=p.getString("widget-"+id,p.getString("style","green"));
            list.put(new JSONObject().put("id",id)
            .put("mode",p.getString("mode-"+id,"draw"))
            .put("layout",p.getString("layout-"+id,"night".equals(style)?"both-center":"both"))
            .put("size",RefreshJob.prefs(c).getString("size-"+id,"auto"))
            .put("style",RefreshJob.prefs(c).getString("widget-"+id,"")));
        }
        return list;
    }
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,android.os.Bundle options) {
        onUpdate(c,m,new int[]{id});
    }
    static void setMode(Context c,int id,String mode) {
        if(mode==null||!mode.matches("draw|private|status|mine|wins|next|papers"))return;
        for(int active:ids(c))if(active==id){
            RefreshJob.prefs(c).edit().putString("mode-"+id,mode).apply();
            update(c);
            return;
        }
    }
    static String detail(SharedPreferences p,String mode,String game,JSONArray rows) throws JSONException {
        boolean lotto="lotto".equals(game);
        int n=rows.length();
        JSONObject latest=rows.getJSONObject(n-1);
        if("papers".equals(mode))return PaperAlerts.description(p,game,n);
        if("draw".equals(mode)&&p.getInt("conceal",0)>0)return "앱에서 확인";
        if("draw".equals(mode))return Draws.numbers(latest).replace(" · 보너스 "," + ");
        if("status".equals(mode)){
            long stamp=p.getLong("checkedAt",0);
            return stamp==0?"갱신 대기":"갱신 "+stampText(java.time.Instant.ofEpochMilli(stamp));
        }
        if("next".equals(mode)){
            java.time.LocalDate day=java.time.LocalDate.parse(latest.getString("date")).plusWeeks(1);
            java.time.Instant due=day.atTime(lotto?20:19,lotto?35:5).atZone(java.time.ZoneId.of("Asia/Seoul")).toInstant();
            return due.isAfter(java.time.Instant.now())?stampText(due)+" 예정":"결과 대기";
        }
        if("private".equals(mode)||p.getBoolean("appLock",false))return "정보 숨김";
        if(p.getInt("conceal",0)>=2)return "앱에서 확인";
        if((RefreshJob.channels(p)&(lotto?4:8))==0||p.getBoolean("paused",false))return "당첨 알림 설정 확인";
        boolean mine="mine".equals(mode);
        int count=0;
        JSONArray list=new JSONArray(p.getString("tickets","[]"));
        for(int i=0;i<list.length();i++){
            JSONArray ticket=list.getJSONArray(i);
            if(game.equals(ticket.getString(0))&&ticket.getInt(1)==(mine?n+1:n)
                &&(mine||Draws.wins(latest,ticket.getString(2))))count++;
        }
        return (mine?"내 복권 ":"당첨 ")+count+"장";
    }
    private static String stampText(java.time.Instant instant){
        return java.time.format.DateTimeFormatter.ofPattern("MM.dd HH:mm",java.util.Locale.KOREA)
                .withZone(java.time.ZoneId.of("Asia/Seoul")).format(instant);
    }
    static void setLayout(Context c,int id,String layout) {
        if(layout==null || !layout.matches("(both|lotto|pension)(-center)?"))return;
        for(int active:ids(c))if(active==id){
            RefreshJob.prefs(c).edit().putString("layout-"+id,layout).apply();
            update(c);
            return;
        }
    }
    static void setSize(Context c,int id,String size) {
        if (!"auto".equals(size) && !"small".equals(size) && !"normal".equals(size) && !"large".equals(size)) return;
        for (int active : ids(c)) if(active==id) {
            RefreshJob.prefs(c).edit().putString("size-"+id,size).apply();
            update(c);
            return;
        }
    }
    static int scale(String size,int height,int width) {
        if ("small".equals(size) || (height>0 && height<106) || (width>0 && width<230)) return 12;
        if (!"normal".equals(size) && height>=154 && width>=255) return 17;
        return "large".equals(size)?16:14;
    }
    static boolean custom(String style) {
        return style!=null && style.matches("#[0-9a-fA-F]{6}");
    }
    static int contrast(int color){
        return android.graphics.Color.luminance(color)>0.179f?0xff000000:0xffffffff;
    }
    static void setStyle(Context c,int id,String style) {
        if (!custom(style) && !"".equals(style) && !"green".equals(style) && !"paper".equals(style) && !"night".equals(style)) return;
        for (int active : ids(c)) if (active == id) {
            RefreshJob.prefs(c).edit().putString("widget-"+id,style.isEmpty()?null:style).apply();
            update(c);
            return;
        }
    }
    @Override public void onDeleted(Context c,int[] removed) {
        SharedPreferences.Editor editor = RefreshJob.prefs(c).edit();
        for (int id : removed) editor.remove("widget-"+id).remove("size-"+id).remove("layout-"+id).remove("mode-"+id);
        editor.apply();
    }
    static void render(Context c, Draws draws) throws JSONException {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        SharedPreferences p = RefreshJob.prefs(c);
        int[] active=ids(c);
        for (int id : active) {
            String style = p.getString("widget-"+id,p.getString("style","green"));
            manager.updateAppWidget(id,views(c,draws,style,size(c,id),id));
        }
        if(active.length>0)p.edit().putLong("widgetAt",System.currentTimeMillis()).apply();
    }
    private static int size(Context c,int id) {
        android.os.Bundle bounds=AppWidgetManager.getInstance(c).getAppWidgetOptions(id);
        boolean wide=c.getResources().getConfiguration().orientation==android.content.res.Configuration.ORIENTATION_LANDSCAPE;
        int height=bounds.getInt(wide?AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT:AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        int width=bounds.getInt(wide?AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH:AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH);
        return scale(RefreshJob.prefs(c).getString("size-"+id,"auto"),height,width);
    }
    private static boolean centered(Context c,int id,String style) {
        String alignment=RefreshJob.prefs(c).getString("layout-"+id,"");
        return alignment.isEmpty()?"night".equals(style):alignment.endsWith("-center");
    }
    private static int layout(int size,boolean centered) {
        // API 29 rejects TextView.setGravity in RemoteViews. Keep both variants in XML.
        if(centered)return size==12?R.layout.widget_12_center:size==14?R.layout.widget_14_center:size==16?R.layout.widget_16_center:R.layout.widget_17_center;
        return size==12?R.layout.widget_12:size==14?R.layout.widget_14:size==16?R.layout.widget_16:R.layout.widget_17;
    }
    static RemoteViews views(Context c,Draws draws,String style,int size,int id) throws JSONException {
        RemoteViews views = new RemoteViews(c.getPackageName(),layout(size,centered(c,id,style)));
        int pad=Math.round((size==12?4:9)*c.getResources().getDisplayMetrics().density);
        views.setViewPadding(R.id.widget,pad,pad,pad,pad);
        boolean paper = "paper".equals(style), night = "night".equals(style);
        views.setInt(R.id.widget,"setBackgroundResource",paper ? R.drawable.light : night ? R.drawable.night : R.drawable.paper);
        views.setTextColor(R.id.lotto, paper ? 0xff15312a : 0xffffffff);
        views.setTextColor(R.id.pension, paper ? 0xff5b21b6 : night ? 0xfffde68a : 0xffacf8d6);
        String arrangement=RefreshJob.prefs(c).getString("layout-"+id,"");
        views.setViewVisibility(R.id.lotto_row,arrangement.startsWith("pension")?android.view.View.GONE:android.view.View.VISIBLE);
        views.setViewVisibility(R.id.pension_row,arrangement.startsWith("lotto")?android.view.View.GONE:android.view.View.VISIBLE);
        SharedPreferences p=RefreshJob.prefs(c);
        String mode=p.getString("mode-"+id,"draw");
        boolean future="next".equals(mode)||"mine".equals(mode);
        int pick="draw".equals(mode)?android.view.View.VISIBLE:android.view.View.GONE;
        views.setViewVisibility(R.id.pick_lotto,pick);
        views.setViewVisibility(R.id.pick_pension,pick);
        for (String game : Draws.GAMES) {
            JSONArray rows = draws.rows(game);
            JSONObject latest=rows.getJSONObject(rows.length()-1);
            String date=!future&&size==17?" · "+latest.getString("date").substring(5).replace('-','.'):"";
            views.setTextViewText(game.equals("lotto") ? R.id.lotto : R.id.pension,
                    (paper ? "▸ " : "")+Draws.label(game)+" "+(future?rows.length()+1:rows.length())+"회"+date+"\n"+detail(p,mode,game,rows));
        }
        views.setViewVisibility(R.id.save_lotto,android.view.View.GONE);
        views.setViewVisibility(R.id.save_pension,android.view.View.GONE);
        views.setTextColor(R.id.save_lotto,paper?0xff065f46:0xffacf8d6);
        views.setTextColor(R.id.save_pension,paper?0xff5b21b6:0xfffde68a);
        views.setTextColor(R.id.pick_lotto,paper?0xff065f46:0xffacf8d6);
        views.setTextColor(R.id.pick_pension,paper?0xff5b21b6:0xfffde68a);
        if(custom(style)){
            int bg=android.graphics.Color.parseColor(style);
            views.setInt(R.id.widget,"setBackgroundColor",bg);
            for(int view:new int[]{R.id.lotto,R.id.pension,R.id.save_lotto,R.id.save_pension,R.id.pick_lotto,R.id.pick_pension})
                views.setTextColor(view,contrast(bg));
        }
        views.setOnClickPendingIntent(R.id.pick_lotto,action(c,id,"lotto"));
        views.setOnClickPendingIntent(R.id.pick_pension,action(c,id,"pension"));
        PendingIntent open="papers".equals(mode)?PaperAlerts.open(c):RefreshJob.open(c);
        views.setOnClickPendingIntent(R.id.lotto,open);
        views.setOnClickPendingIntent(R.id.pension,open);
        views.setOnClickPendingIntent(R.id.widget,open);
        return views;
    }
}
