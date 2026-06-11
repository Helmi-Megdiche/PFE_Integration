package com.myapp.nativeapp;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

public final class BlockedAppsStore {
    private static final String PREF_NAME = "blocked_apps_prefs";
    private static final String KEY_BLOCKED_APPS = "key_blocked_apps";

    private BlockedAppsStore() {
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
    }

    public static synchronized Set<String> getBlockedApps(Context context) {
        Set<String> saved = prefs(context).getStringSet(KEY_BLOCKED_APPS, new HashSet<>());
        return saved == null ? Collections.emptySet() : new HashSet<>(saved);
    }

    public static synchronized void saveBlockedApps(Context context, Set<String> packages) {
        prefs(context).edit().putStringSet(KEY_BLOCKED_APPS, new HashSet<>(packages)).apply();
    }

    public static synchronized void clearBlockedApps(Context context) {
        prefs(context).edit().remove(KEY_BLOCKED_APPS).apply();
    }

    public static synchronized boolean isBlocked(Context context, String packageName) {
        return getBlockedApps(context).contains(packageName);
    }
}