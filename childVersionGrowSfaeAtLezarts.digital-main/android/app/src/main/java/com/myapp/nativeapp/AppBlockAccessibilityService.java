package com.myapp.nativeapp;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.Log;
import android.view.accessibility.AccessibilityEvent;

public class AppBlockAccessibilityService extends AccessibilityService {
    private static final String TAG = "AppBlockService";
    private static final long LAUNCH_DEBOUNCE_MS = 1200L;

    private String lastBlockedPackage = "";
    private long lastLaunchTime = 0L;

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        AccessibilityServiceInfo info = getServiceInfo();
        if (info != null) {
            info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED | AccessibilityEvent.TYPE_WINDOWS_CHANGED;
            info.feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC;
            info.notificationTimeout = 100;
            setServiceInfo(info);
        }
        Log.d(TAG, "Accessibility service connected.");
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getPackageName() == null) {
            return;
        }

        String packageName = event.getPackageName().toString();
        if (TextUtils.isEmpty(packageName)) {
            return;
        }

        if (getPackageName().equals(packageName)) {
            return;
        }

        if (!BlockedAppsStore.isBlocked(this, packageName)) {
            return;
        }

        long now = SystemClock.elapsedRealtime();
        if (packageName.equals(lastBlockedPackage) && now - lastLaunchTime < LAUNCH_DEBOUNCE_MS) {
            return;
        }

        lastBlockedPackage = packageName;
        lastLaunchTime = now;

        Intent blockIntent = new Intent(this, BlockScreenActivity.class);
        blockIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS);
        blockIntent.putExtra(BlockScreenActivity.EXTRA_PACKAGE_NAME, packageName);
        blockIntent.putExtra(BlockScreenActivity.EXTRA_APP_NAME, getApplicationName(packageName));

        try {
            startActivity(blockIntent);
        } catch (Exception e) {
            Log.e(TAG, "Unable to show block screen", e);
        }
    }

    private String getApplicationName(String packageName) {
        try {
            PackageManager pm = getPackageManager();
            return pm.getApplicationLabel(pm.getApplicationInfo(packageName, 0)).toString();
        } catch (PackageManager.NameNotFoundException e) {
            return packageName;
        }
    }

    @Override
    public void onInterrupt() {
        Log.d(TAG, "Accessibility service interrupted.");
    }
}