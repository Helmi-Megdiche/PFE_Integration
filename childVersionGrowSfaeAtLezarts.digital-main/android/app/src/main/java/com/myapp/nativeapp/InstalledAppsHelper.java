package com.myapp.nativeapp;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.drawable.Drawable;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class InstalledAppsHelper {

    public static List<AppInfo> getLaunchableApps(Context context) {
        List<AppInfo> apps = new ArrayList<>();

        try {
            PackageManager pm = context.getPackageManager();

            Intent intent = new Intent(Intent.ACTION_MAIN, null);
            intent.addCategory(Intent.CATEGORY_LAUNCHER);

            List<ResolveInfo> resolveInfos = pm.queryIntentActivities(intent, 0);
            Set<String> blockedApps = BlockedAppsStore.getBlockedApps(context);
            Set<String> addedPackages = new HashSet<>();

            for (ResolveInfo resolveInfo : resolveInfos) {
                try {
                    if (resolveInfo == null || resolveInfo.activityInfo == null) {
                        continue;
                    }

                    String packageName = resolveInfo.activityInfo.packageName;
                    if (packageName == null || packageName.trim().isEmpty()) {
                        continue;
                    }

                    if (packageName.equals(context.getPackageName())) {
                        continue;
                    }

                    if (addedPackages.contains(packageName)) {
                        continue;
                    }

                    CharSequence labelCs = resolveInfo.loadLabel(pm);
                    String appName = labelCs != null ? labelCs.toString() : packageName;

                    Drawable icon = null;
                    try {
                        icon = resolveInfo.loadIcon(pm);
                    } catch (Exception ignored) {
                    }

                    boolean isBlocked = blockedApps.contains(packageName);

                    apps.add(new AppInfo(appName, packageName, icon, isBlocked));
                    addedPackages.add(packageName);

                } catch (Exception ignored) {
                }
            }

            Collections.sort(apps, Comparator.comparing(AppInfo::getAppName, String.CASE_INSENSITIVE_ORDER));

        } catch (Exception ignored) {
        }

        return apps;
    }

    public static boolean isLaunchablePackage(Context context, String packageName) {
        if (packageName == null || packageName.trim().isEmpty()) {
            return false;
        }

        try {
            PackageManager pm = context.getPackageManager();
            Intent launchIntent = pm.getLaunchIntentForPackage(packageName);
            return launchIntent != null;
        } catch (Exception e) {
            return false;
        }
    }

    public static boolean isSystemApp(Context context, String packageName) {
        try {
            PackageManager pm = context.getPackageManager();
            ApplicationInfo applicationInfo = pm.getApplicationInfo(packageName, 0);
            return (applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0;
        } catch (Exception e) {
            return false;
        }
    }
}