package io.github.garim12.lottorandom;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class ProbeReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        String kind = intent.getStringExtra("kind");
        if ("draw".equals(kind) || "win".equals(kind)) {
            RefreshJob.prefs(context).edit().putLong("probe26"+kind, System.currentTimeMillis()).apply();
        }
    }
}
