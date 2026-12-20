package io.github.garim12.lottorandom;

import android.app.KeyguardManager;
import android.content.Intent;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.Toast;

final class AppLock {
    static final int CREDENTIAL = 61;
    private final MainActivity activity;
    private final WebView web;
    private final Button cover;
    private final KeyguardManager keyguard;
    private volatile boolean blocked, resumed;
    private boolean prompting, configuring, credential, interrupted, canceled;
    private CancellationSignal signal;

    AppLock(MainActivity activity,WebView web,Button cover) {
        this.activity = activity;
        this.web = web;
        this.cover = cover;
        keyguard = activity.getSystemService(KeyguardManager.class);
        cover.setText("행운번호 · 잠금 해제");
        cover.setOnClickListener(v -> { if (blocked) authenticate(false); });
        blocked = enabled();
        render();
    }
    boolean enabled() { return RefreshJob.prefs(activity).getBoolean("appLock",false); }
    boolean hidden() { return blocked || (!resumed && enabled()); }
    void render() {
        if (enabled() || RefreshJob.prefs(activity).getBoolean("privacy26",false)) activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        web.setVisibility(hidden() ? View.INVISIBLE : View.VISIBLE);
        cover.setVisibility(hidden() ? View.VISIBLE : View.GONE);
    }
    void pause() { resumed = false; render(); }
    void stop() {
        if (enabled()) blocked = true;
        if (!credential && signal != null) { interrupted = true; signal.cancel(); }
        render();
    }
    void resume() {
        resumed = true;
        render();
        if (blocked && !prompting && !canceled) authenticate(false);
        canceled = false;
    }
    void close() { if (signal != null) signal.cancel(); }
    void toggle() {
        if (resumed && !blocked && !prompting) authenticate(true);
    }
    private void authenticate(boolean configure) {
        if (!resumed || prompting || activity.isFinishing()) return;
        if (!keyguard.isDeviceSecure()) {
            Toast.makeText(activity,"기기 보안 설정에서 화면 잠금을 먼저 설정하세요.",Toast.LENGTH_LONG).show();
            return;
        }
        interrupted = false;
        prompting = true;
        configuring = configure;
        BiometricPrompt.Builder builder = new BiometricPrompt.Builder(activity)
                .setTitle(configure ? (enabled() ? "앱 잠금 끄기" : "앱 잠금 켜기") : "행운번호 잠금 해제");
        if (Build.VERSION.SDK_INT >= 30) {
            builder.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK |
                    BiometricManager.Authenticators.DEVICE_CREDENTIAL);
        } else {
            builder.setNegativeButton("화면 잠금 사용",activity.getMainExecutor(),(dialog,which) -> fallback());
        }
        signal = new CancellationSignal();
        try {
            builder.build().authenticate(signal,activity.getMainExecutor(),new BiometricPrompt.AuthenticationCallback() {
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) { finish(true); }
                @Override public void onAuthenticationError(int code,CharSequence reason) {
                    if (Build.VERSION.SDK_INT <= 29 && !interrupted &&
                        code != BiometricPrompt.BIOMETRIC_ERROR_CANCELED &&
                        code != BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED) fallback();
                    else finish(false);
                }
            });
        } catch (RuntimeException e) { if (Build.VERSION.SDK_INT <= 29) fallback(); else finish(false); }
    }
    @SuppressWarnings("deprecation")
    private void fallback() {
        if (!prompting || interrupted || credential || activity.isDestroyed()) return;
        Intent intent = keyguard.createConfirmDeviceCredentialIntent("행운번호",null);
        if (intent == null) { finish(false); return; }
        credential = true;
        try { activity.startActivityForResult(intent,CREDENTIAL); }
        catch (RuntimeException e) { finish(false); }
    }
    void credentialResult(boolean success) {
        if (credential) {
            // A canceled PIN screen returns before onResume. Wait for the unlock button.
            canceled = !success;
            finish(success);
        }
    }
    private void finish(boolean success) {
        if (!prompting || activity.isDestroyed()) return;
        prompting = credential = false;
        signal = null;
        if (success && !interrupted) {
            if (configuring) {
                boolean turnOn = !enabled();
                RefreshJob.prefs(activity).edit().putBoolean("appLock",turnOn).apply();
                DrawWidget.update(activity);
                if (turnOn) RefreshJob.clearPersonal(activity);
            }
            blocked = false;
        }
        render();
        activity.changed();
    }
}
