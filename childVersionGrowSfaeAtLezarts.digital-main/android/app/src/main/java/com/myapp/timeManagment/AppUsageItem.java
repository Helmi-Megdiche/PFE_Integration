package com.myapp;

import android.graphics.drawable.Drawable;

public class AppUsageItem {
    public Drawable icon;
    public String usageTime;

    public AppUsageItem(Drawable icon, String usageTime) {
        this.icon = icon;
        this.usageTime = usageTime;
    }
}
