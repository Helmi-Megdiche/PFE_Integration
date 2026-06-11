package com.myapp.locationtracker;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        ApiServerStarter.ensureRunning(context.getApplicationContext());
        String action = intent.getAction();
        boolean isBoot = Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action);
        if (!isBoot) return;

        SharedPreferences prefs = context.getSharedPreferences(LocationTrackingService.PREFS, Context.MODE_PRIVATE);
        boolean shouldRun = prefs.getBoolean(LocationTrackingService.KEY_SHOULD_RUN, false);
        if (shouldRun) {
            Intent serviceIntent = new Intent(context, LocationTrackingService.class);
            serviceIntent.setAction(LocationTrackingService.ACTION_START);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(serviceIntent);
                else context.startService(serviceIntent);
            } catch (Exception ignored) {}
        }
    }
}