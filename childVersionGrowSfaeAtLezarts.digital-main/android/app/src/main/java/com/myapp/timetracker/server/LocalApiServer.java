package com.myapp.timetracker.server;

import android.content.Context;

import com.myapp.timetracker.model.AppUsageItem;
import com.myapp.timetracker.util.IconUtils;
import com.myapp.timetracker.util.NetworkUtils;
import com.myapp.timetracker.util.TimeFormatter;
import com.myapp.timetracker.util.UsagePermissionUtils;
import com.myapp.timetracker.util.UsageStatsHelper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class LocalApiServer {
    public static final int PORT = 8080;

    private final Context context;
    private ServerSocket serverSocket;
    private ExecutorService executorService;
    private volatile boolean running = false;
    private volatile String statusMessage = "API not started";

    public LocalApiServer(Context context) {
        this.context = context.getApplicationContext();
    }

    public void start() {
        if (running) return;

        running = true;
        statusMessage = "Starting API on port " + PORT;
        executorService = Executors.newCachedThreadPool();

        executorService.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    // 0.0.0.0 makes the API reachable from adb forward and from same Wi-Fi using phone IP.
                    serverSocket = new ServerSocket(PORT, 50, InetAddress.getByName("0.0.0.0"));
                    statusMessage = "API running on port " + PORT;

                    while (running && !serverSocket.isClosed()) {
                        Socket client = serverSocket.accept();
                        handleClientAsync(client);
                    }
                } catch (Exception e) {
                    running = false;
                    statusMessage = "API failed: " + e.getClass().getSimpleName() + " - " + e.getMessage();
                }
            }
        });
    }

    public void stop() {
        running = false;
        statusMessage = "API stopped";

        try {
            if (serverSocket != null) serverSocket.close();
        } catch (Exception ignored) {}

        if (executorService != null) {
            executorService.shutdownNow();
            executorService = null;
        }
    }

    public boolean isRunning() {
        return running;
    }

    public String getStatusMessage() {
        return statusMessage;
    }

    private void handleClientAsync(final Socket client) {
        if (executorService == null) {
            try { client.close(); } catch (Exception ignored) {}
            return;
        }

        executorService.execute(new Runnable() {
            @Override
            public void run() {
                handleClient(client);
            }
        });
    }

    private void handleClient(Socket client) {
        try {
            BufferedReader reader = new BufferedReader(new InputStreamReader(client.getInputStream(), StandardCharsets.UTF_8));
            String requestLine = reader.readLine();

            if (requestLine == null || requestLine.trim().isEmpty()) {
                sendJson(client, 400, errorJson("Bad request"));
                return;
            }

            String[] parts = requestLine.split(" ");
            String method = parts.length > 0 ? parts[0] : "GET";
            String fullPath = parts.length > 1 ? parts[1] : "/";
            String path = fullPath.split("\\?")[0];
            String query = fullPath.contains("?") ? fullPath.substring(fullPath.indexOf('?') + 1) : "";

            String headerLine;
            while ((headerLine = reader.readLine()) != null && !headerLine.isEmpty()) {
                // Keep reading headers until the blank line.
            }

            if ("OPTIONS".equalsIgnoreCase(method)) {
                sendJson(client, 200, new JSONObject().put("success", true));
                return;
            }

            if (!"GET".equalsIgnoreCase(method)) {
                sendJson(client, 405, errorJson("Only GET method is supported"));
                return;
            }

            if ("/".equals(path) || path.startsWith("/api/health")) {
                sendJson(client, 200, healthJson());
            } else if (path.startsWith("/api/server-info")) {
                sendJson(client, 200, serverInfoJson());
            } else if (path.startsWith("/api/apps-usage")) {
                boolean includeIcons = !query.toLowerCase(Locale.US).contains("icons=false");
                sendJson(client, 200, appsUsageJson(includeIcons));
            } else {
                sendJson(client, 404, errorJson("Route not found. Try /api/health or /api/apps-usage"));
            }
        } catch (Exception ignored) {
        } finally {
            try { client.close(); } catch (Exception ignored) {}
        }
    }

    private JSONObject healthJson() throws Exception {
        String ip = NetworkUtils.getLocalIpAddress();
        return new JSONObject()
                .put("success", true)
                .put("message", "TimeGuardian local API is running")
                .put("status", statusMessage)
                .put("port", PORT)
                .put("deviceIp", ip)
                .put("baseUrl", "http://" + ip + ":" + PORT)
                .put("usagePermission", UsagePermissionUtils.hasUsageStatsPermission(context));
    }

    private JSONObject serverInfoJson() throws Exception {
        JSONArray routes = new JSONArray()
                .put("GET /api/health")
                .put("GET /api/server-info")
                .put("GET /api/apps-usage")
                .put("GET /api/apps-usage?icons=false");

        return new JSONObject()
                .put("success", true)
                .put("name", "TimeGuardian Local API")
                .put("status", statusMessage)
                .put("port", PORT)
                .put("deviceIp", NetworkUtils.getLocalIpAddress())
                .put("routes", routes);
    }

    private JSONObject appsUsageJson(boolean includeIcons) throws Exception {
        boolean hasPermission = UsagePermissionUtils.hasUsageStatsPermission(context);
        JSONArray array = new JSONArray();

        if (hasPermission) {
            List<AppUsageItem> items = UsageStatsHelper.getTodayUsage(context);
            for (AppUsageItem item : items) {
                JSONObject obj = new JSONObject();
                obj.put("appName", item.getAppName());
                obj.put("packageName", item.getPackageName());
                obj.put("totalTimeMs", item.getTotalTimeMs());
                obj.put("formattedTime", TimeFormatter.formatMillis(item.getTotalTimeMs()));
                if (includeIcons) {
                    obj.put("iconBase64", IconUtils.drawableToBase64(item.getIcon()));
                }
                array.put(obj);
            }
        }

        return new JSONObject()
                .put("success", true)
                .put("usagePermission", hasPermission)
                .put("count", array.length())
                .put("data", array);
    }

    private JSONObject errorJson(String message) throws Exception {
        return new JSONObject().put("success", false).put("message", message);
    }

    private void sendJson(Socket client, int statusCode, JSONObject jsonObject) throws Exception {
        String statusText;
        if (statusCode == 200) statusText = "OK";
        else if (statusCode == 400) statusText = "Bad Request";
        else if (statusCode == 404) statusText = "Not Found";
        else if (statusCode == 405) statusText = "Method Not Allowed";
        else statusText = "Error";

        byte[] body = jsonObject.toString(2).getBytes(StandardCharsets.UTF_8);

        String headers = "HTTP/1.1 " + statusCode + " " + statusText + "\r\n" +
                "Content-Type: application/json; charset=utf-8\r\n" +
                "Content-Length: " + body.length + "\r\n" +
                "Access-Control-Allow-Origin: *\r\n" +
                "Access-Control-Allow-Methods: GET, OPTIONS\r\n" +
                "Access-Control-Allow-Headers: Content-Type\r\n" +
                "Connection: close\r\n\r\n";

        OutputStream outputStream = client.getOutputStream();
        outputStream.write(headers.getBytes(StandardCharsets.UTF_8));
        outputStream.write(body);
        outputStream.flush();
    }
}
