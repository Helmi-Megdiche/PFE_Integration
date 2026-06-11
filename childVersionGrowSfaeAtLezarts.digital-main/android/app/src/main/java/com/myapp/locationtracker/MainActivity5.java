package com.myapp.locationtracker;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;

import com.myapp.R;

public class MainActivity5 extends Activity {
    private static final int REQ_LOCATION = 100;
    private static final int REQ_BACKGROUND_LOCATION = 101;
    private static final int REQ_NOTIFICATION = 102;

    private TextView txtStatus;
    private TextView txtLocation;
    private TextView txtApi;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main5);

        ApiServerStarter.ensureRunning(getApplicationContext());

        Button btnPermissions = findViewById(R.id.btnPermissions);
        Button btnStart = findViewById(R.id.btnStart);
        Button btnStop = findViewById(R.id.btnStop);
        Button btnBattery = findViewById(R.id.btnBattery);

        txtStatus = findViewById(R.id.txtStatus);
        txtLocation = findViewById(R.id.txtLocation);
        txtApi = findViewById(R.id.txtApi);

        btnPermissions.setOnClickListener(v -> requestAllNeededPermissions());
        btnStart.setOnClickListener(v -> startTrackingService());
        btnStop.setOnClickListener(v -> stopTrackingService());
        btnBattery.setOnClickListener(v -> openBatteryOptimizationSettings());

        refreshUi();
    }

    @Override
    protected void onResume() {
        super.onResume();
        ApiServerStarter.ensureRunning(getApplicationContext());
        refreshUi();
    }

    private void requestAllNeededPermissions() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
                    && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(
                        new String[]{
                                Manifest.permission.ACCESS_FINE_LOCATION,
                                Manifest.permission.ACCESS_COARSE_LOCATION
                        },
                        REQ_LOCATION
                );
                return;
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                Toast.makeText(this, "Choose: Allow all the time", Toast.LENGTH_LONG).show();
                requestPermissions(
                        new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION},
                        REQ_BACKGROUND_LOCATION
                );
                return;
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        REQ_NOTIFICATION
                );
                return;
            }
        }

        Toast.makeText(this, "Permissions OK", Toast.LENGTH_SHORT).show();
        refreshUi();
    }

    private void startTrackingService() {
        if (!hasLocationPermission()) {
            Toast.makeText(this, "Give location permission first", Toast.LENGTH_LONG).show();
            requestAllNeededPermissions();
            return;
        }

        getSharedPreferences(LocationTrackingService.PREFS, MODE_PRIVATE)
                .edit()
                .putBoolean(LocationTrackingService.KEY_SHOULD_RUN, true)
                .apply();

        Intent intent = new Intent(this, LocationTrackingService.class);
        intent.setAction(LocationTrackingService.ACTION_START);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent);
        } else {
            startService(intent);
        }

        Toast.makeText(this, "Location service started", Toast.LENGTH_SHORT).show();
        refreshUi();
    }

    private void stopTrackingService() {
        getSharedPreferences(LocationTrackingService.PREFS, MODE_PRIVATE)
                .edit()
                .putBoolean(LocationTrackingService.KEY_SHOULD_RUN, false)
                .apply();

        Intent intent = new Intent(this, LocationTrackingService.class);
        intent.setAction(LocationTrackingService.ACTION_STOP);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent);
        } else {
            startService(intent);
        }

        Toast.makeText(this, "Location service stopped", Toast.LENGTH_SHORT).show();
        refreshUi();
    }

    private boolean hasLocationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;

        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void openBatteryOptimizationSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null && !pm.isIgnoringBatteryOptimizations(getPackageName())) {
                try {
                    Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    intent.setData(Uri.parse("package:" + getPackageName()));
                    startActivity(intent);
                } catch (Exception e) {
                    startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                }
            } else {
                Toast.makeText(this, "Battery optimization already disabled", Toast.LENGTH_SHORT).show();
            }
        }
    }

    private void refreshUi() {
        SharedPreferences prefs = getSharedPreferences(LocationTrackingService.PREFS, MODE_PRIVATE);

        boolean shouldRun = prefs.getBoolean(LocationTrackingService.KEY_SHOULD_RUN, false);
        String lat = prefs.getString(LocationTrackingService.KEY_LAT, "none");
        String lng = prefs.getString(LocationTrackingService.KEY_LNG, "none");
        String time = prefs.getString(LocationTrackingService.KEY_TIME, "none");
        String provider = prefs.getString(LocationTrackingService.KEY_PROVIDER, "none");
        String accuracy = prefs.getString(LocationTrackingService.KEY_ACCURACY, "none");
        String speed = prefs.getString(LocationTrackingService.KEY_SPEED, "none");
        String altitude = prefs.getString(LocationTrackingService.KEY_ALTITUDE, "none");
        String ip = NetworkUtils.getLocalIpAddress();
        String baseUrl = "http://" + ip + ":" + LocalApiServer.PORT;

        txtStatus.setText("Status: " + (shouldRun ? "Service should be running" : "Stopped")
                + "\nLocation permission: " + (hasLocationPermission() ? "OK" : "Missing")
                + "\nAPI Server: " + (LocalApiServer.isRunning() ? "Running" : "Stopped"));

        txtLocation.setText("Last location:"
                + "\nLatitude: " + lat
                + "\nLongitude: " + lng
                + "\nAccuracy: " + accuracy
                + "\nSpeed: " + speed
                + "\nAltitude: " + altitude
                + "\nProvider: " + provider
                + "\nTime: " + time);

        txtApi.setText("Postman URLs:"
                + "\nGET " + baseUrl + "/api/health"
                + "\nGET " + baseUrl + "/api/location"
                + "\nGET " + baseUrl + "/api/start"
                + "\nGET " + baseUrl + "/api/stop"
                + "\n\nIf emulator:"
                + "\nadb reverse tcp:" + LocalApiServer.PORT + " tcp:" + LocalApiServer.PORT
                + "\nGET http://127.0.0.1:" + LocalApiServer.PORT + "/api/location");
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);

        if (requestCode == REQ_LOCATION) {
            if (hasLocationPermission()) {
                requestAllNeededPermissions();
            } else {
                Toast.makeText(this, "Location permission denied", Toast.LENGTH_LONG).show();
            }
            refreshUi();
            return;
        }

        if (requestCode == REQ_BACKGROUND_LOCATION) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q
                    || checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                requestAllNeededPermissions();
            } else {
                Toast.makeText(this, "Background location denied", Toast.LENGTH_LONG).show();
            }
            refreshUi();
            return;
        }

        if (requestCode == REQ_NOTIFICATION) {
            Toast.makeText(this, "Permission flow finished", Toast.LENGTH_SHORT).show();
            refreshUi();
        }
    }
}