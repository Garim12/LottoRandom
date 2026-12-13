package io.github.garim12.lottorandom;

import android.content.*;

public final class DeliveryReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent) {
        PendingResult result = goAsync();
        boolean changed = Intent.ACTION_TIMEZONE_CHANGED.equals(intent.getAction()) ||
                Intent.ACTION_TIME_CHANGED.equals(intent.getAction());
        new Thread(() -> {
            try {
                if(changed||Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())||
                        Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction()))PaperAlerts.restore(context);
                if(PaperAlerts.receive(context,intent))return;
                if (!"io.github.garim12.lottorandom.CLAIMS".equals(intent.getAction()))
                    RefreshJob.deliverCached(context.getApplicationContext(),changed);
                ClaimAlerts.check(context.getApplicationContext());
            }
            finally { result.finish(); }
        }).start();
    }
}
