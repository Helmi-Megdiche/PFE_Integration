package com.myapp.nativeapp;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.IBinder;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.myapp.R;

public class AppApiForegroundService extends Service {

    public static final String ACTION_START_SERVER = "com.raed.appblocker.action.START_SERVER";
    private static final String CHANNEL_ID = "app_api_server_channel";
    private static final int NOTIFICATION_ID = 17001;

    private EmbeddedHttpApiServer apiServer;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startForegroundInternal();
        startServerIfNeeded();
        updateNotification();
        return START_STICKY;
    }

    private void startForegroundInternal() {
        Notification notification = buildNotification(getString(R.string.api_server_starting));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                    NOTIFICATION_ID,
                    notification,
                    android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
    }

    private void startServerIfNeeded() {
        if (apiServer == null) {
            apiServer = new EmbeddedHttpApiServer(getApplicationContext(), EmbeddedHttpApiServer.DEFAULT_PORT);
        }
        apiServer.startIfNeeded();
    }

    private void updateNotification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) {
            String ip = DeviceNetworkHelper.getDeviceIpv4Address();
            String content = getString(R.string.api_server_running_on, ip, EmbeddedHttpApiServer.DEFAULT_PORT);

            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                    || ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    == PackageManager.PERMISSION_GRANTED) {
                manager.notify(NOTIFICATION_ID, buildNotification(content));
            }
        }
    }

    private Notification buildNotification(String contentText) {
        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(getString(R.string.api_server_notification_title))
                .setContentText(contentText)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(contentText))
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager == null) {
                return;
            }
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    getString(R.string.api_server_channel_name),
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription(getString(R.string.api_server_channel_description));
            manager.createNotificationChannel(channel);
        }
    }

    @Override
    public void onDestroy() {
        if (apiServer != null) {
            apiServer.stopServer();
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}