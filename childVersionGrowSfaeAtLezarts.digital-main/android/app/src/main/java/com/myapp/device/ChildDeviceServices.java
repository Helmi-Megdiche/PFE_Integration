package com.myapp.device;

import android.content.Context;
import android.util.Log;

import com.myapp.timetracker.server.LocalApiServer;
import com.myapp.timetracker.util.NetworkUtils;

/**
 * Starts all on-device HTTP APIs the GrowSafe parent backend proxies to:
 * - :8787 apps (block list)
 * - :8080 usage stats
 * - :8888 location
 */
public final class ChildDeviceServices {
    private static final String TAG = "ChildDeviceServices";
    private static LocalApiServer timeTrackerServer;
    private static boolean started = false;

    private ChildDeviceServices() {
    }

    public static synchronized void ensureRunning(Context context) {
        Context appContext = context.getApplicationContext();
        try {
            com.myapp.nativeapp.ApiServerStarter.ensureRunning(appContext);
            Log.i(TAG, "Apps API starter invoked (:8787)");
        } catch (Exception e) {
            Log.e(TAG, "Failed to start apps API (:8787)", e);
        }

        try {
            com.myapp.locationtracker.ApiServerStarter.ensureRunning(appContext);
            Log.i(TAG, "Location API starter invoked (:8888)");
        } catch (Exception e) {
            Log.e(TAG, "Failed to start location API (:8888)", e);
        }

        try {
            if (timeTrackerServer == null) {
                timeTrackerServer = new LocalApiServer(appContext);
            }
            timeTrackerServer.start();
            Log.i(TAG, "Usage API started (:8080)");
        } catch (Exception e) {
            Log.e(TAG, "Failed to start usage API (:8080)", e);
        }

        started = true;
        Log.i(TAG, "Child local servers ready; LAN IP=" + getLanIpAddress());
    }

    public static synchronized boolean isStarted() {
        return started;
    }

    public static String getLanIpAddress() {
        return NetworkUtils.getLocalIpAddress();
    }
}
