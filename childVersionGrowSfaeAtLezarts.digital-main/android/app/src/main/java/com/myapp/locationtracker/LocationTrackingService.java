package com.myapp.locationtracker;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;

import com.myapp.R;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class LocationTrackingService extends Service implements LocationListener {
    public static final String PREFS = "location_tracker_prefs";
    public static final String KEY_SHOULD_RUN = "should_run";
    public static final String KEY_LAT = "lat";
    public static final String KEY_LNG = "lng";
    public static final String KEY_TIME = "time";
    public static final String KEY_PROVIDER = "provider";
    public static final String KEY_ACCURACY = "accuracy";
    public static final String KEY_SPEED = "speed";
    public static final String KEY_ALTITUDE = "altitude";
    public static final String KEY_BEARING = "bearing";
    public static final String KEY_MOCK = "mock";

    public static final String ACTION_START = "com.myapp.locationtracker.START";
    public static final String ACTION_STOP = "com.myapp.locationtracker.STOP";

    private static final String CHANNEL_ID = "location_tracking_channel";
    private static final int NOTIFICATION_ID = 77;
    private static final long MIN_TIME_MS = 5000;
    private static final float MIN_DISTANCE_M = 0f;

    private LocationManager locationManager;

    @Override
    public void onCreate() {
        super.onCreate();
        ApiServerStarter.ensureRunning(getApplicationContext());
        createNotificationChannel();
        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        ApiServerStarter.ensureRunning(getApplicationContext());

        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopTracking();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        getSharedPreferences(PREFS, MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_SHOULD_RUN, true)
                .apply();

        startForeground(NOTIFICATION_ID, buildNotification("Waiting for location..."));
        startLocationUpdates();

        return START_STICKY;
    }

    private void startLocationUpdates() {
        if (!hasLocationPermission()) {
            updateStoredStatus("Permission missing");
            stopSelf();
            return;
        }

        try {
            if (locationManager == null) {
                updateStoredStatus("LocationManager is null");
                return;
            }

            boolean gpsEnabled = false;
            boolean networkEnabled = false;
            boolean passiveEnabled = false;

            try {
                gpsEnabled = locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER);
            } catch (Exception ignored) {}

            try {
                networkEnabled = locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
            } catch (Exception ignored) {}

            try {
                passiveEnabled = locationManager.isProviderEnabled(LocationManager.PASSIVE_PROVIDER);
            } catch (Exception ignored) {}

            if (!gpsEnabled && !networkEnabled && !passiveEnabled) {
                updateStoredStatus("Enable GPS/location on device");
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) {
                    nm.notify(NOTIFICATION_ID, buildNotification("Enable GPS/location on device"));
                }
                return;
            }

            if (gpsEnabled) {
                locationManager.requestLocationUpdates(
                        LocationManager.GPS_PROVIDER,
                        MIN_TIME_MS,
                        MIN_DISTANCE_M,
                        this,
                        Looper.getMainLooper()
                );
            }

            if (networkEnabled) {
                locationManager.requestLocationUpdates(
                        LocationManager.NETWORK_PROVIDER,
                        MIN_TIME_MS,
                        MIN_DISTANCE_M,
                        this,
                        Looper.getMainLooper()
                );
            }

            if (passiveEnabled) {
                locationManager.requestLocationUpdates(
                        LocationManager.PASSIVE_PROVIDER,
                        MIN_TIME_MS,
                        MIN_DISTANCE_M,
                        this,
                        Looper.getMainLooper()
                );
            }

            Location bestLastKnown = getBestLastKnownLocation(gpsEnabled, networkEnabled, passiveEnabled);

            if (bestLastKnown != null) {
                onLocationChanged(bestLastKnown);
            } else {
                updateStoredStatus("Searching for location...");
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) {
                    nm.notify(NOTIFICATION_ID, buildNotification("Searching for location..."));
                }
            }

        } catch (SecurityException e) {
            updateStoredStatus("SecurityException: permission missing");
        } catch (Exception e) {
            updateStoredStatus("Error: " + e.getMessage());
        }
    }

    private Location getBestLastKnownLocation(boolean gpsEnabled, boolean networkEnabled, boolean passiveEnabled) {
        Location best = null;

        try {
            if (gpsEnabled) {
                Location gps = locationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
                best = getBetterLocation(best, gps);
            }
        } catch (SecurityException ignored) {}

        try {
            if (networkEnabled) {
                Location network = locationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
                best = getBetterLocation(best, network);
            }
        } catch (SecurityException ignored) {}

        try {
            if (passiveEnabled) {
                Location passive = locationManager.getLastKnownLocation(LocationManager.PASSIVE_PROVIDER);
                best = getBetterLocation(best, passive);
            }
        } catch (SecurityException ignored) {}

        return best;
    }

    private Location getBetterLocation(Location currentBest, Location newLocation) {
        if (newLocation == null) return currentBest;
        if (currentBest == null) return newLocation;

        long currentTime = currentBest.getTime();
        long newTime = newLocation.getTime();

        if (newTime > currentTime) return newLocation;

        if (newLocation.hasAccuracy() && currentBest.hasAccuracy()) {
            if (newLocation.getAccuracy() < currentBest.getAccuracy()) {
                return newLocation;
            }
        }

        return currentBest;
    }

    private void stopTracking() {
        try {
            if (locationManager != null) {
                locationManager.removeUpdates(this);
            }
        } catch (Exception ignored) {}

        getSharedPreferences(PREFS, MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_SHOULD_RUN, false)
                .apply();
    }

    @Override
    public void onLocationChanged(Location location) {
        if (location == null) return;

        String lat = String.valueOf(location.getLatitude());
        String lng = String.valueOf(location.getLongitude());
        String provider = location.getProvider() == null ? "unknown" : location.getProvider();
        String time = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(new Date());
        String accuracy = location.hasAccuracy() ? String.valueOf(location.getAccuracy()) : "none";
        String speed = location.hasSpeed() ? String.valueOf(location.getSpeed()) : "none";
        String altitude = location.hasAltitude() ? String.valueOf(location.getAltitude()) : "none";
        String bearing = location.hasBearing() ? String.valueOf(location.getBearing()) : "none";

        boolean isMock = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            isMock = location.isMock();
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR2) {
            isMock = location.isFromMockProvider();
        }

        SharedPreferences.Editor editor = getSharedPreferences(PREFS, MODE_PRIVATE).edit();
        editor.putString(KEY_LAT, lat);
        editor.putString(KEY_LNG, lng);
        editor.putString(KEY_PROVIDER, provider);
        editor.putString(KEY_TIME, time);
        editor.putString(KEY_ACCURACY, accuracy);
        editor.putString(KEY_SPEED, speed);
        editor.putString(KEY_ALTITUDE, altitude);
        editor.putString(KEY_BEARING, bearing);
        editor.putBoolean(KEY_MOCK, isMock);
        editor.apply();

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(NOTIFICATION_ID, buildNotification("Lat: " + lat + " | Lng: " + lng));
        }
    }

    private void updateStoredStatus(String text) {
        String time = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(new Date());
        getSharedPreferences(PREFS, MODE_PRIVATE)
                .edit()
                .putString(KEY_PROVIDER, text)
                .putString(KEY_TIME, time)
                .apply();
    }

    private boolean hasLocationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;

        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private Notification buildNotification(String text) {
        Intent openAppIntent = new Intent(this, MainActivity5.class);

        PendingIntent pendingIntent = PendingIntent.getActivity(
                this,
                0,
                openAppIntent,
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                        ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT
        );

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

        builder.setContentTitle("Location tracking active")
                .setContentText(text)
                .setSmallIcon(R.drawable.ic_location)
                .setContentIntent(pendingIntent)
                .setOngoing(true)
                .setOnlyAlertOnce(true);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            builder.setCategory(Notification.CATEGORY_SERVICE);
        }

        return builder.build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Location tracking",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Shows that location tracking is active");

            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    @Override
    public void onProviderEnabled(String provider) {
        startLocationUpdates();
    }

    @Override
    public void onProviderDisabled(String provider) {
        updateStoredStatus("Provider disabled: " + provider);
    }

    @Override
    public void onStatusChanged(String provider, int status, Bundle extras) {
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        stopTracking();
    }
}