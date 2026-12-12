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
    static void render(Context c, Draws draws) throws JSONException {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        int[] ids = manager.getAppWidgetIds(new ComponentName(c,DrawWidget.class));
        if (ids.length == 0) return;
        RemoteViews views = new RemoteViews(c.getPackageName(),R.layout.widget);
        for (String game : Draws.GAMES) {
            JSONArray rows = draws.rows(game);
            views.setTextViewText(game.equals("lotto") ? R.id.lotto : R.id.pension,
                    Draws.label(game)+" "+rows.length()+"회\n"+Draws.numbers(rows.getJSONObject(rows.length()-1)));
        }
        views.setOnClickPendingIntent(R.id.widget,RefreshJob.open(c));
        manager.updateAppWidget(ids,views);
    }
}
