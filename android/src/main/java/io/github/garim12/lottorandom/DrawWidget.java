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
    static void render(Context c, Draws draws) throws JSONException {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        int[] ids = manager.getAppWidgetIds(new ComponentName(c,DrawWidget.class));
        if (ids.length == 0) return;
        RemoteViews views = new RemoteViews(c.getPackageName(),R.layout.widget);
        String style = RefreshJob.prefs(c).getString("style","green");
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
        manager.updateAppWidget(ids,views);
    }
}
