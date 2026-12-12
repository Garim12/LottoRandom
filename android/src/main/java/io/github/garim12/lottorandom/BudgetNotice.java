package io.github.garim12.lottorandom;

import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import java.time.YearMonth;
import java.time.ZoneId;

final class BudgetNotice {
    static synchronized void update(Context context,String month,int level) {
        if (!YearMonth.now(ZoneId.of("Asia/Seoul")).toString().equals(month)) return;
        SharedPreferences p=RefreshJob.prefs(context);
        int sent=month.equals(p.getString("budgetMonth",""))?p.getInt("budgetLevel",0):0;
        NotificationManager manager=context.getSystemService(NotificationManager.class);
        if (level==0 || level<sent) { manager.cancel("budget",1); return; }
        if ((level!=80 && level!=100) || level<=sent || !RefreshJob.permitted(context)) return;
        RefreshJob.notify(context,"budget","행운번호",p.getBoolean("appLock",false)?
            "앱에서 새 소식을 확인하세요.":"이번 달 구매 예산의 "+level+"%에 도달했어요.");
        p.edit().putString("budgetMonth",month).putInt("budgetLevel",level).apply();
    }
}
