package com.myapp.timetracker;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import com.myapp.R;
import com.myapp.timetracker.model.AppUsageItem;
import com.myapp.timetracker.server.LocalApiServer;
import com.myapp.timetracker.util.NetworkUtils;
import com.myapp.timetracker.util.TimeFormatter;
import com.myapp.timetracker.util.UsagePermissionUtils;
import com.myapp.timetracker.util.UsageStatsHelper;

import java.util.List;

public class MainActivity6 extends Activity {
    private TextView tvPermissionStatus;
    private TextView tvApiStatus;
    private TextView tvPostmanHint;
    private TextView tvTotal;
    private Button btnPermission;
    private Button btnRefresh;
    private LinearLayout appsContainer;
    private LocalApiServer localApiServer;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main6);

        tvPermissionStatus = findViewById(R.id.tvPermissionStatus);
        tvApiStatus = findViewById(R.id.tvApiStatus);
        tvPostmanHint = findViewById(R.id.tvPostmanHint);
        tvTotal = findViewById(R.id.tvTotal);
        btnPermission = findViewById(R.id.btnPermission);
        btnRefresh = findViewById(R.id.btnRefresh);
        appsContainer = findViewById(R.id.appsContainer);

        localApiServer = new LocalApiServer(this);
        localApiServer.start();

        btnPermission.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openUsageAccessSettings();
            }
        });

        btnRefresh.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                refreshData();
            }
        });

        refreshData();
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshData();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (localApiServer != null) {
            localApiServer.stop();
        }
    }

    private void openUsageAccessSettings() {
        try {
            Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "Cannot open Usage Access settings", Toast.LENGTH_SHORT).show();
        }
    }

    private void refreshData() {
        boolean hasPermission = UsagePermissionUtils.hasUsageStatsPermission(this);
        tvPermissionStatus.setText(hasPermission ? "Usage permission: allowed ✅" : "Usage permission: not allowed ⚠️");

        String ip = NetworkUtils.getLocalIpAddress();
        tvApiStatus.setText(localApiServer != null ? localApiServer.getStatusMessage() : "API not started");
        tvPostmanHint.setText("Real phone: http://" + ip + ":" + LocalApiServer.PORT + "/api/apps-usage\nEmulator with adb forward: http://127.0.0.1:" + LocalApiServer.PORT + "/api/apps-usage");

        appsContainer.removeAllViews();

        if (!hasPermission) {
            tvTotal.setText("Apps used today: 0");
            addEmptyMessage("Enable Usage Access permission, then return and tap Refresh.");
            return;
        }

        List<AppUsageItem> items = UsageStatsHelper.getTodayUsage(this);
        tvTotal.setText("Apps used today: " + items.size());

        if (items.isEmpty()) {
            addEmptyMessage("No usage data found for today. Use some apps, then refresh.");
            return;
        }

        for (AppUsageItem item : items) {
            addAppRow(item);
        }
    }

    private void addEmptyMessage(String message) {
        TextView textView = new TextView(this);
        textView.setText(message);
        textView.setTextColor(Color.parseColor("#6B7280"));
        textView.setTextSize(15);
        textView.setGravity(Gravity.CENTER);
        textView.setPadding(20, 50, 20, 50);
        appsContainer.addView(textView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        ));
    }

    private void addAppRow(AppUsageItem item) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        card.setBackgroundResource(R.drawable.card_bg);
        card.setMinimumHeight(dp(78));

        LinearLayout.LayoutParams cardParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        cardParams.setMargins(0, 0, 0, dp(10));

        ImageView icon = new ImageView(this);
        Drawable drawable = item.getIcon();
        if (drawable != null) icon.setImageDrawable(drawable);
        LinearLayout.LayoutParams iconParams = new LinearLayout.LayoutParams(dp(48), dp(48));
        iconParams.setMargins(0, 0, dp(12), 0);
        card.addView(icon, iconParams);

        LinearLayout infoLayout = new LinearLayout(this);
        infoLayout.setOrientation(LinearLayout.VERTICAL);
        infoLayout.setGravity(Gravity.CENTER_VERTICAL);

        TextView appName = new TextView(this);
        appName.setText(item.getAppName());
        appName.setTextColor(Color.parseColor("#111827"));
        appName.setTextSize(16);
        appName.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        appName.setSingleLine(true);

        TextView packageName = new TextView(this);
        packageName.setText(item.getPackageName());
        packageName.setTextColor(Color.parseColor("#6B7280"));
        packageName.setTextSize(12);
        packageName.setSingleLine(true);

        infoLayout.addView(appName);
        infoLayout.addView(packageName);

        LinearLayout.LayoutParams infoParams = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1);
        card.addView(infoLayout, infoParams);

        TextView time = new TextView(this);
        time.setText(TimeFormatter.formatMillis(item.getTotalTimeMs()));
        time.setTextColor(Color.parseColor("#2563EB"));
        time.setTextSize(15);
        time.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        time.setGravity(Gravity.END);
        card.addView(time, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        ));

        appsContainer.addView(card, cardParams);
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }
}
