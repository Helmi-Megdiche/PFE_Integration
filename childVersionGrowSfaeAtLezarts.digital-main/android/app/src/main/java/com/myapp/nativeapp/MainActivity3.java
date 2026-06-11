package com.myapp.nativeapp;

import android.content.ComponentName;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.text.TextUtils;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;
import androidx.recyclerview.widget.LinearLayoutManager;

import com.myapp.R;
import com.myapp.databinding.ActivityMain3Binding;

import java.util.List;
import java.util.Set;

public class MainActivity3 extends AppCompatActivity implements AppListAdapter.OnSelectionChangedListener {

    private ActivityMain3Binding binding;
    private AppListAdapter adapter;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        binding = ActivityMain3Binding.inflate(getLayoutInflater());
        setContentView(binding.getRoot());

        ApiServerStarter.ensureRunning(this);

        adapter = new AppListAdapter(this);
        binding.recyclerApps.setLayoutManager(new LinearLayoutManager(this));
        binding.recyclerApps.setAdapter(adapter);

        binding.btnOpenAccessibility.setOnClickListener(v -> {
            startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
            Toast.makeText(this, getString(R.string.enable_accessibility_hint), Toast.LENGTH_LONG).show();
        });

        binding.btnSaveBlocked.setOnClickListener(v -> {
            Set<String> selected = adapter.getSelectedPackages();
            BlockedAppsStore.saveBlockedApps(this, selected);
            updateSavedCount(selected.size());
            Toast.makeText(this, getString(R.string.block_list_saved, selected.size()), Toast.LENGTH_SHORT).show();
        });

        binding.btnRefresh.setOnClickListener(v -> loadInstalledApps());

        loadInstalledApps();
    }

    @Override
    protected void onResume() {
        super.onResume();
        ApiServerStarter.ensureRunning(this);
        updateAccessibilityStatus();
        loadInstalledApps();
    }

    private void loadInstalledApps() {
        List<AppInfo> apps = InstalledAppsHelper.getLaunchableApps(this);
        adapter.setApps(apps);
        binding.tvInstalledCount.setText(getString(R.string.installed_apps_count, apps.size()));
        updateSavedCount(BlockedAppsStore.getBlockedApps(this).size());
    }

    private void updateAccessibilityStatus() {
        boolean enabled = isAccessibilityServiceEnabled();
        binding.tvServiceStatus.setText(enabled
                ? getString(R.string.service_enabled)
                : getString(R.string.service_disabled));
        binding.tvServiceStatus.setTextColor(
                getColor(enabled ? android.R.color.holo_green_dark : android.R.color.holo_red_dark)
        );
    }

    private void updateSavedCount(int count) {
        binding.tvBlockedCount.setText(getString(R.string.blocked_apps_count, count));
    }

    private boolean isAccessibilityServiceEnabled() {
        String enabledServices = Settings.Secure.getString(
                getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );

        if (TextUtils.isEmpty(enabledServices)) {
            return false;
        }

        String expectedService = new ComponentName(this, AppBlockAccessibilityService.class).flattenToString();
        TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
        splitter.setString(enabledServices);

        while (splitter.hasNext()) {
            String enabledService = splitter.next();
            if (expectedService.equalsIgnoreCase(enabledService)) {
                return true;
            }
        }
        return false;
    }

    @Override
    public void onSelectionChanged(int totalSelected) {
        binding.tvSelectionCount.setText(getString(R.string.selected_apps_count, totalSelected));
    }
}