package com.myapp.nativeapp;

import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.content.ContextCompat;

public final class ApiServerStarter {

    private ApiServerStarter() {
    }

    public static void ensureRunning(Context context) {
        Intent intent = new Intent(context, AppApiForegroundService.class);
        intent.setAction(AppApiForegroundService.ACTION_START_SERVER);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ContextCompat.startForegroundService(context, intent);
        } else {
            context.startService(intent);
        }
    }
}