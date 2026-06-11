package com.myapp.nativeapp;

import android.view.LayoutInflater;
import android.view.ViewGroup;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import com.myapp.databinding.ItemAppBinding;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class AppListAdapter extends RecyclerView.Adapter<AppListAdapter.AppViewHolder> {

    public interface OnSelectionChangedListener {
        void onSelectionChanged(int totalSelected);
    }

    private final List<AppInfo> apps = new ArrayList<>();
    private final OnSelectionChangedListener listener;

    public AppListAdapter(OnSelectionChangedListener listener) {
        this.listener = listener;
    }

    public void setApps(List<AppInfo> appList) {
        apps.clear();
        apps.addAll(appList);
        notifyDataSetChanged();
        notifySelectionChanged();
    }

    public Set<String> getSelectedPackages() {
        Set<String> selected = new HashSet<>();
        for (AppInfo app : apps) {
            if (app.isBlocked()) {
                selected.add(app.getPackageName());
            }
        }
        return selected;
    }

    private void notifySelectionChanged() {
        if (listener != null) {
            listener.onSelectionChanged(getSelectedPackages().size());
        }
    }

    @NonNull
    @Override
    public AppViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        ItemAppBinding binding = ItemAppBinding.inflate(
                LayoutInflater.from(parent.getContext()),
                parent,
                false
        );
        return new AppViewHolder(binding);
    }

    @Override
    public void onBindViewHolder(@NonNull AppViewHolder holder, int position) {
        holder.bind(apps.get(position));
    }

    @Override
    public int getItemCount() {
        return apps.size();
    }

    class AppViewHolder extends RecyclerView.ViewHolder {
        private final ItemAppBinding binding;

        AppViewHolder(ItemAppBinding binding) {
            super(binding.getRoot());
            this.binding = binding;
        }

        void bind(AppInfo app) {
            binding.ivIcon.setImageDrawable(app.getIcon());
            binding.tvAppName.setText(app.getAppName());
            binding.tvPackageName.setText(app.getPackageName());

            binding.cbBlocked.setOnCheckedChangeListener(null);
            binding.cbBlocked.setChecked(app.isBlocked());

            binding.cbBlocked.setOnCheckedChangeListener((buttonView, isChecked) -> {
                app.setBlocked(isChecked);
                notifySelectionChanged();
            });

            binding.getRoot().setOnClickListener(v -> {
                boolean newState = !binding.cbBlocked.isChecked();
                binding.cbBlocked.setChecked(newState);
                app.setBlocked(newState);
                notifySelectionChanged();
            });
        }
    }
}