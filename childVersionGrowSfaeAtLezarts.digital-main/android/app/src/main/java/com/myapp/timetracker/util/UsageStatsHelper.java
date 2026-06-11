package com.myapp.timetracker.util;

import android.app.usage.UsageEvents;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.drawable.Drawable;
import android.os.Build;

import com.myapp.timetracker.model.AppUsageItem;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class UsageStatsHelper {
    public static List<AppUsageItem> getTodayUsage(Context context) {
        List<AppUsageItem> result = new ArrayList<>();
        if (!UsagePermissionUtils.hasUsageStatsPermission(context)) return result;

        UsageStatsManager usageStatsManager = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
        if (usageStatsManager == null) return result;

        Calendar calendar = Calendar.getInstance();
        long endTime = calendar.getTimeInMillis();
        calendar.set(Calendar.HOUR_OF_DAY, 0);
        calendar.set(Calendar.MINUTE, 0);
        calendar.set(Calendar.SECOND, 0);
        calendar.set(Calendar.MILLISECOND, 0);
        long startTime = calendar.getTimeInMillis();

        Map<String, Long> packageTimeMap = calculateWithEvents(usageStatsManager, startTime, endTime);

        // Fallback: some devices return incomplete UsageEvents, so use queryUsageStats too.
        if (packageTimeMap.isEmpty()) {
            packageTimeMap = calculateWithUsageStats(usageStatsManager, startTime, endTime);
        }

        PackageManager pm = context.getPackageManager();
        for (Map.Entry<String, Long> entry : packageTimeMap.entrySet()) {
            long totalTime = entry.getValue() == null ? 0 : entry.getValue();
            if (totalTime <= 0) continue;

            String packageName = entry.getKey();
            try {
                ApplicationInfo appInfo = pm.getApplicationInfo(packageName, 0);
                String appName = pm.getApplicationLabel(appInfo).toString();
                Drawable icon = pm.getApplicationIcon(appInfo);
                result.add(new AppUsageItem(appName, packageName, totalTime, icon));
            } catch (Exception e) {
                result.add(new AppUsageItem(packageName, packageName, totalTime, null));
            }
        }

        Collections.sort(result, new Comparator<AppUsageItem>() {
            @Override
            public int compare(AppUsageItem a, AppUsageItem b) {
                return Long.compare(b.getTotalTimeMs(), a.getTotalTimeMs());
            }
        });

        return result;
    }

    private static Map<String, Long> calculateWithUsageStats(UsageStatsManager manager, long startTime, long endTime) {
        Map<String, Long> packageTimeMap = new HashMap<>();

        try {
            List<UsageStats> stats = manager.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startTime, endTime);
            if (stats == null) return packageTimeMap;

            for (UsageStats usageStats : stats) {
                if (usageStats == null) continue;
                String packageName = usageStats.getPackageName();
                long totalTime = usageStats.getTotalTimeInForeground();
                if (packageName == null || totalTime <= 0) continue;

                Long oldValue = packageTimeMap.get(packageName);
                packageTimeMap.put(packageName, (oldValue == null ? 0 : oldValue) + totalTime);
            }
        } catch (Exception ignored) {}

        return packageTimeMap;
    }

    private static Map<String, Long> calculateWithEvents(UsageStatsManager manager, long startTime, long endTime) {
        Map<String, Long> packageTimeMap = new HashMap<>();
        Map<String, Long> foregroundStartMap = new HashMap<>();

        try {
            UsageEvents events = manager.queryEvents(startTime, endTime);
            if (events == null) return packageTimeMap;

            UsageEvents.Event event = new UsageEvents.Event();
            while (events.hasNextEvent()) {
                events.getNextEvent(event);
                String packageName = event.getPackageName();
                if (packageName == null) continue;

                int eventType = event.getEventType();
                long eventTime = event.getTimeStamp();

                if (eventType == UsageEvents.Event.MOVE_TO_FOREGROUND ||
                        (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && eventType == UsageEvents.Event.ACTIVITY_RESUMED)) {
                    foregroundStartMap.put(packageName, eventTime);
                } else if (eventType == UsageEvents.Event.MOVE_TO_BACKGROUND ||
                        (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && eventType == UsageEvents.Event.ACTIVITY_PAUSED)) {
                    Long openTime = foregroundStartMap.remove(packageName);
                    if (openTime != null && eventTime > openTime) {
                        long duration = eventTime - openTime;
                        Long oldValue = packageTimeMap.get(packageName);
                        packageTimeMap.put(packageName, (oldValue == null ? 0 : oldValue) + duration);
                    }
                }
            }

            // If app is still open, count until now.
            for (Map.Entry<String, Long> entry : foregroundStartMap.entrySet()) {
                long openTime = entry.getValue() == null ? 0 : entry.getValue();
                if (openTime > 0 && endTime > openTime) {
                    long duration = endTime - openTime;
                    Long oldValue = packageTimeMap.get(entry.getKey());
                    packageTimeMap.put(entry.getKey(), (oldValue == null ? 0 : oldValue) + duration);
                }
            }
        } catch (Exception ignored) {}

        return packageTimeMap;
    }
}
