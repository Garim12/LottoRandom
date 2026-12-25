package io.github.garim12.lottorandom;

import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.content.Intent;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.view.View;
import android.view.WindowManager;
import android.view.inspector.WindowInspector;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.List;

final class AppLock {
    static final int CREDENTIAL = 61;
    private final MainActivity activity;
    private final WebView web;
    private final Button cover;
    private final KeyguardManager keyguard;
    private volatile boolean blocked, resumed;
    private boolean prompting, configuring, credential, interrupted, canceled;
    private CancellationSignal signal;
    // The page and the save question can each have one open.
    final List<AlertDialog> dialogs = new ArrayList<>();
    private final List<View> covered = new ArrayList<>();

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
        int secure = enabled() || RefreshJob.prefs(activity).getBoolean("privacy26",false) ? WindowManager.LayoutParams.FLAG_SECURE : 0;
        activity.getWindow().setFlags(secure,WindowManager.LayoutParams.FLAG_SECURE);
        web.setVisibility(hidden() ? View.INVISIBLE : View.VISIBLE);
        cover.setVisibility(hidden() ? View.VISIBLE : View.GONE);
        activity.paint(hidden());
        for (AlertDialog dialog : dialogs) {
            dialog.getWindow().setFlags(secure,WindowManager.LayoutParams.FLAG_SECURE);
            dialog.getWindow().getDecorView().setVisibility(hidden() ? View.GONE : View.VISIBLE);
        }
        // WebView's date, time and color pickers save without the page, so no window may stay above the cover.
        if (Build.VERSION.SDK_INT < 29) return;
        if (!hidden()) {
            for (View view : covered) view.setVisibility(View.VISIBLE);
            covered.clear();
        } else for (View view : WindowInspector.getGlobalWindowViews()) {
            if (view.getVisibility() != View.VISIBLE || ((WindowManager.LayoutParams)view.getLayoutParams()).type ==
                WindowManager.LayoutParams.TYPE_BASE_APPLICATION) continue;
            view.setVisibility(View.GONE);
            covered.add(view);
        }
    }
    // WebView's own JavaScript dialogs are separate windows that the cover cannot hide.
    boolean ask(String text,String input,boolean cancelable,JsResult result) {
        if (activity.isFinishing()) { result.cancel(); return true; }
        AlertDialog.Builder builder = new AlertDialog.Builder(activity).setTitle("행운번호").setMessage(text)
                .setOnCancelListener(d -> result.cancel());
        if (input == null) builder.setPositiveButton(android.R.string.ok,(d,which) -> result.confirm());
        else {
            EditText edit = new EditText(activity);
            edit.setId(android.R.id.edit);
            edit.setSingleLine();
            edit.setText(input);
            FrameLayout box = new FrameLayout(activity);
            int side = Math.round(20*activity.getResources().getDisplayMetrics().density);
            box.setPadding(side,0,side,0);
            box.addView(edit);
            builder.setView(box).setPositiveButton(android.R.string.ok,
                    (d,which) -> ((JsPromptResult)result).confirm(edit.getText().toString()));
        }
        if (cancelable) builder.setNegativeButton(android.R.string.cancel,(d,which) -> result.cancel());
        show(builder.create());
        return true;
    }
    void show(AlertDialog next) {
        dialogs.add(next);
        next.setOnDismissListener(dialogs::remove);
        render();
        next.show();
    }
    void pause() {
        resumed = false;
        // Android 9 cannot list its windows. Dropping the focus closes the date and time pickers.
        if (Build.VERSION.SDK_INT < 29 && enabled())
            web.evaluateJavascript("{const e=document.activeElement;if(e&&/^(date|month|time)$/.test(e.type))e.blur()}",null);
        render();
    }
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
    void close() {
        if (signal != null) signal.cancel();
        for (AlertDialog dialog : dialogs) dialog.dismiss();
    }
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
