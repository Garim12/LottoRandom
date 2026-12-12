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
            .put("style",RefreshJob.prefs(c).getString("widget-"+id,"")));
        return list;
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
        for (int id : removed) editor.remove("widget-"+id);
        editor.apply();
    }
    static void render(Context c, Draws draws) throws JSONException {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        SharedPreferences p = RefreshJob.prefs(c);
        for (int id : ids(c)) {
            String style = p.getString("widget-"+id,p.getString("style","green"));
            manager.updateAppWidget(id,views(c,draws,style));
        }
    }
    private static RemoteViews views(Context c,Draws draws,String style) throws JSONException {
        RemoteViews views = new RemoteViews(c.getPackageName(),R.layout.widget);
        boolean paper = "paper".equals(style), night = "night".equals(style);
        views.setInt(R.id.widget,"setBackgroundResource",paper ? R.drawable.light : night ? R.drawable.night : R.drawable.paper);
        views.setTextColor(R.id.lotto, paper ? 0xff15312a : 0xffffffff);
        views.setTextColor(R.id.pension, paper ? 0xff5b21b6 : night ? 0xfffde68a : 0xffacf8d6);
        int alignment = night ? android.view.Gravity.CENTER : android.view.Gravity.START;
        views.setInt(R.id.lotto,"setGravity",alignment);
        views.setInt(R.id.pension,"setGravity",alignment);
        for (String game : Draws.GAMES) {
            JSONArray rows = draws.rows(game);
            views.setTextViewText(game.equals("lotto") ? R.id.lotto : R.id.pension,
                    (paper ? "▸ " : "")+Draws.label(game)+" "+rows.length()+"회\n"+Draws.numbers(rows.getJSONObject(rows.length()-1)));
        }
        views.setOnClickPendingIntent(R.id.widget,RefreshJob.open(c));
        return views;
    }
}
