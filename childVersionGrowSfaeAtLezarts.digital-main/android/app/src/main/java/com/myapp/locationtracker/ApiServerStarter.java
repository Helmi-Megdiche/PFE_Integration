package com.myapp.locationtracker;

import android.content.Context;

public class ApiServerStarter {
    public static void ensureRunning(Context context) {
        LocalApiServer.start(context.getApplicationContext());
    }
}