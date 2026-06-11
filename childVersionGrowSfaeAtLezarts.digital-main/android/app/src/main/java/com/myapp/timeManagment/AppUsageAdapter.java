// AppUsageAdapter.java
package com.myapp;

import android.content.Context;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.*;

import java.util.ArrayList;

public class AppUsageAdapter extends BaseAdapter {

    private final Context context;
    private final ArrayList<AppUsageItem> usageItems;

    public AppUsageAdapter(Context context, ArrayList<AppUsageItem> items) {
        this.context = context;
        this.usageItems = items;
    }

    @Override
    public int getCount() {
        return usageItems.size();
    }

    @Override
    public Object getItem(int position) {
        return usageItems.get(position);
    }

    @Override
    public long getItemId(int position) {
        return position;
    }

    static class ViewHolder {
        ImageView appIcon;
        TextView usageText;
    }

    @Override
    public View getView(int position, View convertView, ViewGroup parent) {
        ViewHolder holder;

        if (convertView == null) {
            convertView = LayoutInflater.from(context).inflate(R.layout.list_item_app_usage, parent, false);
            holder = new ViewHolder();
            holder.appIcon = convertView.findViewById(R.id.appIcon);
            holder.usageText = convertView.findViewById(R.id.usageText);
            convertView.setTag(holder);
        } else {
            holder = (ViewHolder) convertView.getTag();
        }

        AppUsageItem item = usageItems.get(position);
        holder.appIcon.setImageDrawable(item.icon);
        holder.usageText.setText(item.usageTime);

        return convertView;
    }
}
