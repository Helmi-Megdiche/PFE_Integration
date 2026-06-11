package com.myapp.nativeapp;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public class EmbeddedHttpApiServer {

    public static final int DEFAULT_PORT = 8787;

    public static final String FIXED_DEVICE_IP = "192.168.1.111";
    public static final String API_BASE_URL = "http://" + FIXED_DEVICE_IP + ":" + DEFAULT_PORT;
    public static final String HEALTH_URL = API_BASE_URL + "/api/health";
    public static final String SERVER_INFO_URL = API_BASE_URL + "/api/server-info";
    public static final String APPS_URL = API_BASE_URL + "/api/apps";
    public static final String BLOCKED_APPS_URL = API_BASE_URL + "/api/blocked-apps";
    public static final String BLOCK_URL = API_BASE_URL + "/api/block";
    public static final String UNBLOCK_URL = API_BASE_URL + "/api/unblock";
    public static final String UNBLOCK_ALL_URL = API_BASE_URL + "/api/unblock-all";

    private final Context appContext;
    private final int port;
    private final AtomicBoolean running = new AtomicBoolean(false);
    private final ExecutorService clientExecutor = Executors.newCachedThreadPool();

    private ServerSocket serverSocket;
    private Thread acceptThread;

    public EmbeddedHttpApiServer(Context context, int port) {
        this.appContext = context.getApplicationContext();
        this.port = port;
    }

    public synchronized void startIfNeeded() {
        if (running.get()) {
            return;
        }

        running.set(true);
        acceptThread = new Thread(() -> {
            try {
                serverSocket = new ServerSocket();
                serverSocket.setReuseAddress(true);
                serverSocket.bind(new InetSocketAddress(port));

                while (running.get()) {
                    Socket socket = serverSocket.accept();
                    clientExecutor.execute(() -> handleClient(socket));
                }
            } catch (Exception ignored) {
                running.set(false);
            }
        }, "EmbeddedHttpApiServer");
        acceptThread.start();
    }

    public synchronized void stopServer() {
        running.set(false);
        try {
            if (serverSocket != null) {
                serverSocket.close();
            }
        } catch (Exception ignored) {
        }
        clientExecutor.shutdownNow();
    }

    private void handleClient(Socket socket) {
        try (Socket client = socket) {
            client.setSoTimeout(5000);
            InputStream inputStream = new BufferedInputStream(client.getInputStream());
            OutputStream outputStream = client.getOutputStream();

            byte[] requestBytes = readHttpRequest(inputStream);
            if (requestBytes.length == 0) {
                return;
            }

            String requestText = new String(requestBytes, StandardCharsets.UTF_8);
            HttpRequest request = parseRequest(requestText);
            HttpResponse response = route(request);
            outputStream.write(response.toBytes());
            outputStream.flush();
        } catch (Exception ignored) {
        }
    }

    private byte[] readHttpRequest(InputStream inputStream) throws Exception {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        byte[] chunk = new byte[1024];
        int bytesRead;
        int contentLength = 0;
        boolean headersRead = false;
        int headerEndIndex = -1;

        while ((bytesRead = inputStream.read(chunk)) != -1) {
            buffer.write(chunk, 0, bytesRead);
            byte[] current = buffer.toByteArray();

            if (!headersRead) {
                headerEndIndex = indexOf(current, "\r\n\r\n".getBytes(StandardCharsets.UTF_8));
                if (headerEndIndex >= 0) {
                    headersRead = true;
                    String headersText = new String(current, 0, headerEndIndex + 4, StandardCharsets.UTF_8);
                    contentLength = extractContentLength(headersText);
                    int bodyLength = current.length - (headerEndIndex + 4);
                    if (bodyLength >= contentLength) {
                        break;
                    }
                }
            } else {
                int bodyLength = current.length - (headerEndIndex + 4);
                if (bodyLength >= contentLength) {
                    break;
                }
            }
        }

        return buffer.toByteArray();
    }

    private int extractContentLength(String headersText) {
        String[] lines = headersText.split("\r\n");
        for (String line : lines) {
            if (line.toLowerCase(Locale.US).startsWith("content-length:")) {
                String value = line.substring("content-length:".length()).trim();
                try {
                    return Integer.parseInt(value);
                } catch (NumberFormatException ignored) {
                    return 0;
                }
            }
        }
        return 0;
    }

    private int indexOf(byte[] data, byte[] pattern) {
        outer:
        for (int i = 0; i <= data.length - pattern.length; i++) {
            for (int j = 0; j < pattern.length; j++) {
                if (data[i + j] != pattern[j]) {
                    continue outer;
                }
            }
            return i;
        }
        return -1;
    }

    private HttpRequest parseRequest(String requestText) {
        String[] parts = requestText.split("\r\n\r\n", 2);
        String head = parts.length > 0 ? parts[0] : "";
        String body = parts.length > 1 ? parts[1] : "";

        String[] lines = head.split("\r\n");
        String requestLine = lines.length > 0 ? lines[0] : "GET / HTTP/1.1";
        String[] requestParts = requestLine.split(" ");

        String method = requestParts.length > 0 ? requestParts[0].trim().toUpperCase(Locale.US) : "GET";
        String rawPath = requestParts.length > 1 ? requestParts[1].trim() : "/";
        String path = rawPath.contains("?") ? rawPath.substring(0, rawPath.indexOf('?')) : rawPath;

        Map<String, String> headers = new HashMap<>();
        for (int i = 1; i < lines.length; i++) {
            String line = lines[i];
            int separator = line.indexOf(':');
            if (separator > 0) {
                headers.put(
                        line.substring(0, separator).trim().toLowerCase(Locale.US),
                        line.substring(separator + 1).trim()
                );
            }
        }

        return new HttpRequest(method, path, headers, body);
    }

    private HttpResponse route(HttpRequest request) {
        try {
            if ("OPTIONS".equals(request.method)) {
                return HttpResponse.json(200, new JSONObject().put("success", true));
            }

            if ("GET".equals(request.method) && "/api/health".equals(request.path)) {
                return HttpResponse.json(200, new JSONObject()
                        .put("success", true)
                        .put("status", "ok")
                        .put("port", port)
                        .put("deviceIp", FIXED_DEVICE_IP)
                        .put("url", HEALTH_URL));
            }

            if ("GET".equals(request.method) && "/api/server-info".equals(request.path)) {
                return HttpResponse.json(200, new JSONObject()
                        .put("success", true)
                        .put("deviceIp", FIXED_DEVICE_IP)
                        .put("port", port)
                        .put("baseUrl", API_BASE_URL)
                        .put("healthUrl", HEALTH_URL)
                        .put("appsUrl", APPS_URL)
                        .put("blockedAppsUrl", BLOCKED_APPS_URL)
                        .put("blockUrl", BLOCK_URL)
                        .put("unblockUrl", UNBLOCK_URL)
                        .put("unblockAllUrl", UNBLOCK_ALL_URL)
                        .put("note", "Use this fixed URL in Postman on the same network."));
            }

            if ("GET".equals(request.method) && "/api/apps".equals(request.path)) {
                try {
                    PackageManager pm = appContext.getPackageManager();
                    Intent intent = new Intent(Intent.ACTION_MAIN, null);
                    intent.addCategory(Intent.CATEGORY_LAUNCHER);

                    List<ResolveInfo> resolveInfos = pm.queryIntentActivities(intent, 0);
                    Set<String> blocked = BlockedAppsStore.getBlockedApps(appContext);
                    Set<String> addedPackages = new HashSet<>();
                    JSONArray items = new JSONArray();

                    for (ResolveInfo resolveInfo : resolveInfos) {
                        try {
                            if (resolveInfo == null || resolveInfo.activityInfo == null) {
                                continue;
                            }

                            String packageName = resolveInfo.activityInfo.packageName;
                            if (packageName == null || packageName.trim().isEmpty()) {
                                continue;
                            }

                            if (packageName.equals(appContext.getPackageName())) {
                                continue;
                            }

                            if (addedPackages.contains(packageName)) {
                                continue;
                            }

                            CharSequence labelCs = resolveInfo.loadLabel(pm);
                            String appName = labelCs != null ? labelCs.toString() : packageName;

                            Drawable icon = null;
                            try {
                                icon = resolveInfo.loadIcon(pm);
                            } catch (Exception ignored) {
                            }

                            JSONObject one = new JSONObject();
                            one.put("appName", appName);
                            one.put("packageName", packageName);
                            one.put("blocked", blocked.contains(packageName));
                            one.put("systemApp", false);
                            one.put("iconBase64", drawableToBase64(icon));

                            items.put(one);
                            addedPackages.add(packageName);

                        } catch (Exception ignored) {
                        }
                    }

                    return HttpResponse.json(200, new JSONObject()
                            .put("success", true)
                            .put("count", items.length())
                            .put("items", items)
                            .put("url", APPS_URL));

                } catch (Exception e) {
                    return HttpResponse.json(500, error("Apps endpoint failed: " + e.getMessage()));
                }
            }

            if ("GET".equals(request.method) && "/api/blocked-apps".equals(request.path)) {
                Set<String> blocked = BlockedAppsStore.getBlockedApps(appContext);
                JSONArray items = new JSONArray();

                for (AppInfo app : InstalledAppsHelper.getLaunchableApps(appContext)) {
                    if (blocked.contains(app.getPackageName())) {
                        items.put(new JSONObject()
                                .put("appName", app.getAppName())
                                .put("packageName", app.getPackageName()));
                    }
                }

                return HttpResponse.json(200, new JSONObject()
                        .put("success", true)
                        .put("count", items.length())
                        .put("items", items)
                        .put("url", BLOCKED_APPS_URL));
            }

            if ("POST".equals(request.method) && "/api/block".equals(request.path)) {
                JSONObject json = safeJson(request.body);
                Set<String> targetPackages = extractPackageNames(json);
                if (targetPackages.isEmpty()) {
                    return HttpResponse.json(400, error("No packageName or packageNames provided."));
                }

                List<String> invalidPackages = new ArrayList<>();
                for (String packageName : targetPackages) {
                    if (!InstalledAppsHelper.isLaunchablePackage(appContext, packageName)) {
                        invalidPackages.add(packageName);
                    }
                }

                if (!invalidPackages.isEmpty()) {
                    return HttpResponse.json(400, error("Some packages are not installed or not launchable.")
                            .put("invalidPackages", new JSONArray(invalidPackages)));
                }

                Set<String> blocked = BlockedAppsStore.getBlockedApps(appContext);
                blocked.addAll(targetPackages);
                BlockedAppsStore.saveBlockedApps(appContext, blocked);

                return HttpResponse.json(200, new JSONObject()
                        .put("success", true)
                        .put("message", "Apps blocked successfully.")
                        .put("blockedCount", blocked.size())
                        .put("packages", new JSONArray(targetPackages))
                        .put("url", BLOCK_URL));
            }

            if ("POST".equals(request.method) && "/api/unblock".equals(request.path)) {
                JSONObject json = safeJson(request.body);
                Set<String> targetPackages = extractPackageNames(json);
                if (targetPackages.isEmpty()) {
                    return HttpResponse.json(400, error("No packageName or packageNames provided."));
                }

                Set<String> blocked = BlockedAppsStore.getBlockedApps(appContext);
                blocked.removeAll(targetPackages);
                BlockedAppsStore.saveBlockedApps(appContext, blocked);

                return HttpResponse.json(200, new JSONObject()
                        .put("success", true)
                        .put("message", "Apps unblocked successfully.")
                        .put("blockedCount", blocked.size())
                        .put("packages", new JSONArray(targetPackages))
                        .put("url", UNBLOCK_URL));
            }

            if ("POST".equals(request.method) && "/api/unblock-all".equals(request.path)) {
                BlockedAppsStore.clearBlockedApps(appContext);
                return HttpResponse.json(200, new JSONObject()
                        .put("success", true)
                        .put("message", "All apps are now unblocked.")
                        .put("blockedCount", 0)
                        .put("url", UNBLOCK_ALL_URL));
            }

            return HttpResponse.json(404, error("Endpoint not found."));
        } catch (Exception e) {
            return HttpResponse.json(500, error("Server error: " + e.getMessage()));
        }
    }

    private String drawableToBase64(Drawable drawable) {
        try {
            if (drawable == null) {
                return null;
            }

            Bitmap bitmap;

            if (drawable instanceof BitmapDrawable && ((BitmapDrawable) drawable).getBitmap() != null) {
                bitmap = ((BitmapDrawable) drawable).getBitmap();
            } else {
                int width = drawable.getIntrinsicWidth() > 0 ? drawable.getIntrinsicWidth() : 96;
                int height = drawable.getIntrinsicHeight() > 0 ? drawable.getIntrinsicHeight() : 96;
                bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                Canvas canvas = new Canvas(bitmap);
                drawable.setBounds(0, 0, canvas.getWidth(), canvas.getHeight());
                drawable.draw(canvas);
            }

            ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, outputStream);
            byte[] bytes = outputStream.toByteArray();
            return Base64.encodeToString(bytes, Base64.NO_WRAP);
        } catch (Exception e) {
            return null;
        }
    }

    private JSONObject safeJson(String body) throws JSONException {
        if (body == null || body.trim().isEmpty()) {
            return new JSONObject();
        }
        return new JSONObject(body);
    }

    private Set<String> extractPackageNames(JSONObject json) {
        Set<String> packageNames = new HashSet<>();
        if (json == null) {
            return packageNames;
        }

        String single = json.optString("packageName", "").trim();
        if (!single.isEmpty()) {
            packageNames.add(single);
        }

        JSONArray array = json.optJSONArray("packageNames");
        if (array != null) {
            for (int i = 0; i < array.length(); i++) {
                String value = array.optString(i, "").trim();
                if (!value.isEmpty()) {
                    packageNames.add(value);
                }
            }
        }
        return packageNames;
    }

    private JSONObject error(String message) {
        try {
            return new JSONObject().put("success", false).put("message", message);
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    private static class HttpRequest {
        final String method;
        final String path;
        final Map<String, String> headers;
        final String body;

        HttpRequest(String method, String path, Map<String, String> headers, String body) {
            this.method = method;
            this.path = path;
            this.headers = headers;
            this.body = body;
        }
    }

    private static class HttpResponse {
        final int statusCode;
        final String statusText;
        final byte[] bodyBytes;
        final String contentType;

        HttpResponse(int statusCode, String statusText, byte[] bodyBytes, String contentType) {
            this.statusCode = statusCode;
            this.statusText = statusText;
            this.bodyBytes = bodyBytes;
            this.contentType = contentType;
        }

        static HttpResponse json(int statusCode, JSONObject json) {
            String statusText;
            switch (statusCode) {
                case 200:
                    statusText = "OK";
                    break;
                case 400:
                    statusText = "Bad Request";
                    break;
                case 404:
                    statusText = "Not Found";
                    break;
                default:
                    statusText = "Internal Server Error";
                    break;
            }

            return new HttpResponse(
                    statusCode,
                    statusText,
                    json.toString().getBytes(StandardCharsets.UTF_8),
                    "application/json; charset=utf-8"
            );
        }

        byte[] toBytes() {
            String headers =
                    "HTTP/1.1 " + statusCode + " " + statusText + "\r\n" +
                    "Content-Type: " + contentType + "\r\n" +
                    "Content-Length: " + bodyBytes.length + "\r\n" +
                    "Connection: close\r\n" +
                    "Access-Control-Allow-Origin: *\r\n" +
                    "Access-Control-Allow-Methods: GET,POST,OPTIONS\r\n" +
                    "Access-Control-Allow-Headers: Content-Type\r\n\r\n";

            byte[] headerBytes = headers.getBytes(StandardCharsets.UTF_8);
            byte[] result = new byte[headerBytes.length + bodyBytes.length];
            System.arraycopy(headerBytes, 0, result, 0, headerBytes.length);
            System.arraycopy(bodyBytes, 0, result, headerBytes.length, bodyBytes.length);
            return result;
        }
    }
}