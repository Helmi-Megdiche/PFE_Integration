package com.myapp.nativeapp;

import android.graphics.drawable.Drawable;

public class AppInfo {

    private final String appName;
    private final String packageName;
    private final Drawable icon;
    private boolean blocked;

    public AppInfo(String appName, String packageName, Drawable icon, boolean blocked) {
        this.appName = appName;
        this.packageName = packageName;
        this.icon = icon;
        this.blocked = blocked;
    }

    public String getAppName() {
        return appName;
    }

    public String getPackageName() {
        return packageName;
    }

    public Drawable getIcon() {
        return icon;
    }

    public boolean isBlocked() {
        return blocked;
    }

    public void setBlocked(boolean blocked) {
        this.blocked = blocked;
    }
}