package com.myapp.timetracker.model;

import android.graphics.drawable.Drawable;

public class AppUsageItem {
    private final String appName;
    private final String packageName;
    private final long totalTimeMs;
    private final Drawable icon;

    public AppUsageItem(String appName, String packageName, long totalTimeMs, Drawable icon) {
        this.appName = appName;
        this.packageName = packageName;
        this.totalTimeMs = totalTimeMs;
        this.icon = icon;
    }

    public String getAppName() { return appName; }
    public String getPackageName() { return packageName; }
    public long getTotalTimeMs() { return totalTimeMs; }
    public Drawable getIcon() { return icon; }
}
