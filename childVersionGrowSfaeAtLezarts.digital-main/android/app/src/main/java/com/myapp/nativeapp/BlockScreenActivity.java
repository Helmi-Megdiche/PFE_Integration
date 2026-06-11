package com.myapp.nativeapp;

import android.content.Intent;
import android.os.Bundle;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;

import com.myapp.R;
import com.myapp.databinding.ActivityBlockScreenBinding;

public class BlockScreenActivity extends AppCompatActivity {

    public static final String EXTRA_PACKAGE_NAME = "blocked_package";
    public static final String EXTRA_APP_NAME = "blocked_app_name";

    private ActivityBlockScreenBinding binding;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        binding = ActivityBlockScreenBinding.inflate(getLayoutInflater());
        setContentView(binding.getRoot());

        String blockedPackage = getIntent().getStringExtra(EXTRA_PACKAGE_NAME);
        String blockedAppName = getIntent().getStringExtra(EXTRA_APP_NAME);
        if (blockedAppName == null || blockedAppName.trim().isEmpty()) {
            blockedAppName = blockedPackage != null ? blockedPackage : getString(R.string.this_app);
        }

        binding.tvBlockedTitle.setText(getString(R.string.blocked_screen_title, blockedAppName));
        binding.tvBlockedSubtitle.setText(getString(R.string.blocked_screen_subtitle));

        binding.btnOpenSettings.setOnClickListener(v -> {
            Intent intent = new Intent(this, MainActivity3.class);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            startActivity(intent);
            finish();
        });

        binding.btnGoHome.setOnClickListener(v -> goHome());

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                goHome();
            }
        });
    }

    private void goHome() {
        Intent homeIntent = new Intent(Intent.ACTION_MAIN);
        homeIntent.addCategory(Intent.CATEGORY_HOME);
        homeIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(homeIntent);
        finish();
    }
}