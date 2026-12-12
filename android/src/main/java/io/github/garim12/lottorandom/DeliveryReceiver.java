package io.github.garim12.lottorandom;

import android.content.*;

public final class DeliveryReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent) {
        PendingResult result = goAsync();
        boolean changed = Intent.ACTION_TIMEZONE_CHANGED.equals(intent.getAction()) ||
                Intent.ACTION_TIME_CHANGED.equals(intent.getAction());
        new Thread(() -> {
            try { RefreshJob.deliverCached(context.getApplicationContext(),changed); }
            finally { result.finish(); }
        }).start();
    }
}
