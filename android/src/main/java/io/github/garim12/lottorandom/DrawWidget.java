package io.github.garim12.lottorandom;

import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import org.json.*;

public final class DrawWidget extends AppWidgetProvider {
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
        for (int id : ids(c)) list.put(new JSONObject().put("id",id)
            .put("size",RefreshJob.prefs(c).getString("size-"+id,"auto"))
            .put("style",RefreshJob.prefs(c).getString("widget-"+id,"")));
        return list;
    }
    @Override public void onAppWidgetOptionsChanged(Context c,AppWidgetManager m,int id,android.os.Bundle options) {
        onUpdate(c,m,new int[]{id});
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
    static void setStyle(Context c,int id,String style) {
        if (!"".equals(style) && !"green".equals(style) && !"paper".equals(style) && !"night".equals(style)) return;
        for (int active : ids(c)) if (active == id) {
            RefreshJob.prefs(c).edit().putString("widget-"+id,style.isEmpty()?null:style).apply();
            update(c);
            return;
        }
    }
    @Override public void onDeleted(Context c,int[] removed) {
        SharedPreferences.Editor editor = RefreshJob.prefs(c).edit();
        for (int id : removed) editor.remove("widget-"+id).remove("size-"+id);
        editor.apply();
    }
    static void render(Context c, Draws draws) throws JSONException {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        SharedPreferences p = RefreshJob.prefs(c);
        for (int id : ids(c)) {
            String style = p.getString("widget-"+id,p.getString("style","green"));
            android.os.Bundle bounds=manager.getAppWidgetOptions(id);
            boolean wide=c.getResources().getConfiguration().orientation==android.content.res.Configuration.ORIENTATION_LANDSCAPE;
            int height=bounds.getInt(wide?AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT:AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
            int width=bounds.getInt(wide?AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH:AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH);
            int size=scale(p.getString("size-"+id,"auto"),height,width);
            manager.updateAppWidget(id,views(c,draws,style,size));
        }
    }
    private static RemoteViews views(Context c,Draws draws,String style,int size) throws JSONException {
        int layout=size==12?R.layout.widget_12:size==14?R.layout.widget_14:size==16?R.layout.widget_16:R.layout.widget_17;
        RemoteViews views = new RemoteViews(c.getPackageName(),layout);
        int pad=Math.round((size==12?4:9)*c.getResources().getDisplayMetrics().density);
        views.setViewPadding(R.id.widget,pad,pad,pad,pad);
        boolean paper = "paper".equals(style), night = "night".equals(style);
        views.setInt(R.id.widget,"setBackgroundResource",paper ? R.drawable.light : night ? R.drawable.night : R.drawable.paper);
        views.setTextColor(R.id.lotto, paper ? 0xff15312a : 0xffffffff);
        views.setTextColor(R.id.pension, paper ? 0xff5b21b6 : night ? 0xfffde68a : 0xffacf8d6);
        int alignment = night ? android.view.Gravity.CENTER : android.view.Gravity.START | android.view.Gravity.CENTER_VERTICAL;
        views.setInt(R.id.lotto,"setGravity",alignment);
        views.setInt(R.id.pension,"setGravity",alignment);
        for (String game : Draws.GAMES) {
            JSONArray rows = draws.rows(game);
            JSONObject latest=rows.getJSONObject(rows.length()-1);
            String date=size==17?" · "+latest.getString("date").substring(5).replace('-','.'):"";
            views.setTextViewText(game.equals("lotto") ? R.id.lotto : R.id.pension,
                    (paper ? "▸ " : "")+Draws.label(game)+" "+rows.length()+"회"+date+"\n"+Draws.numbers(latest).replace(" · 보너스 "," + "));
        }
        views.setOnClickPendingIntent(R.id.widget,RefreshJob.open(c));
        return views;
    }
}
