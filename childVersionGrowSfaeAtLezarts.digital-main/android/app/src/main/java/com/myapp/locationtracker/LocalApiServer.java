package com.myapp.locationtracker;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Date;

public class LocalApiServer {
    public static final int PORT = 8888;
    private static LocalApiServer instance;
    private static boolean running = false;
    private final Context appContext;
    private ServerSocket serverSocket;
    private Thread serverThread;

    private LocalApiServer(Context context) {
        this.appContext = context.getApplicationContext();
    }

    public static synchronized void start(Context context) {
        if (instance == null) instance = new LocalApiServer(context);
        if (!running) instance.startServer();
    }

    public static synchronized boolean isRunning() {
        return running;
    }

    private void startServer() {
        running = true;
        serverThread = new Thread(() -> {
            try {
                serverSocket = new ServerSocket(PORT);
                while (running) handleClient(serverSocket.accept());
            } catch (Exception e) {
                running = false;
            }
        });
        serverThread.setName("LocalApiServerThread");
        serverThread.start();
    }

    private void handleClient(Socket socket) {
        new Thread(() -> {
            try {
                BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream()));
                String requestLine = reader.readLine();
                if (requestLine == null || requestLine.trim().isEmpty()) {
                    sendJson(socket, 400, "{\"success\":false,\"error\":\"Empty request\"}");
                    return;
                }
                String path = "/";
                String[] parts = requestLine.split(" ");
                if (parts.length >= 2) path = parts[1];
                while (true) {
                    String line = reader.readLine();
                    if (line == null || line.isEmpty()) break;
                }

                if (path.startsWith("/api/health")) handleHealth(socket);
                else if (path.startsWith("/api/server-info")) handleServerInfo(socket);
                else if (path.startsWith("/api/location")) handleLocation(socket);
                else if (path.startsWith("/api/start")) handleStart(socket);
                else if (path.startsWith("/api/stop")) handleStop(socket);
                else sendJson(socket, 404, "{\"success\":false,\"error\":\"Route not found\",\"available_routes\":[\"/api/health\",\"/api/server-info\",\"/api/location\",\"/api/start\",\"/api/stop\"]}");
            } catch (Exception e) {
                try {
                    sendJson(socket, 500, "{\"success\":false,\"error\":\"" + escape(e.getMessage()) + "\"}");
                } catch (Exception ignored) {}
            } finally {
                try {
                    socket.close();
                } catch (Exception ignored) {}
            }
        }).start();
    }

    private void handleHealth(Socket socket) throws Exception {
        String ip = NetworkUtils.getLocalIpAddress();
        sendJson(socket, 200, "{\"success\":true,\"status\":\"ok\",\"message\":\"Local Android API server is running\",\"device_ip\":\"" + escape(ip) + "\",\"port\":" + PORT + ",\"base_url\":\"http://" + escape(ip) + ":" + PORT + "\",\"time\":\"" + escape(new Date().toString()) + "\"}");
    }

    private void handleServerInfo(Socket socket) throws Exception {
        String ip = NetworkUtils.getLocalIpAddress();
        String baseUrl = "http://" + ip + ":" + PORT;
        sendJson(socket, 200, "{\"success\":true,\"base_url\":\"" + escape(baseUrl) + "\",\"routes\":{\"health\":\"GET " + escape(baseUrl) + "/api/health\",\"server_info\":\"GET " + escape(baseUrl) + "/api/server-info\",\"location\":\"GET " + escape(baseUrl) + "/api/location\",\"start\":\"GET " + escape(baseUrl) + "/api/start\",\"stop\":\"GET " + escape(baseUrl) + "/api/stop\"}}");
    }

    private void handleLocation(Socket socket) throws Exception {
        SharedPreferences prefs = appContext.getSharedPreferences(LocationTrackingService.PREFS, Context.MODE_PRIVATE);
        boolean shouldRun = prefs.getBoolean(LocationTrackingService.KEY_SHOULD_RUN, false);
        String lat = prefs.getString(LocationTrackingService.KEY_LAT, "none");
        String lng = prefs.getString(LocationTrackingService.KEY_LNG, "none");
        String time = prefs.getString(LocationTrackingService.KEY_TIME, "none");
        String provider = prefs.getString(LocationTrackingService.KEY_PROVIDER, "none");
        String accuracy = prefs.getString(LocationTrackingService.KEY_ACCURACY, "none");
        String speed = prefs.getString(LocationTrackingService.KEY_SPEED, "none");
        String altitude = prefs.getString(LocationTrackingService.KEY_ALTITUDE, "none");
        String bearing = prefs.getString(LocationTrackingService.KEY_BEARING, "none");
        boolean isMock = prefs.getBoolean(LocationTrackingService.KEY_MOCK, false);

        sendJson(socket, 200, "{\"success\":true,\"service_should_run\":" + shouldRun + ",\"location\":{\"latitude\":\"" + escape(lat) + "\",\"longitude\":\"" + escape(lng) + "\",\"accuracy_meters\":\"" + escape(accuracy) + "\",\"speed_mps\":\"" + escape(speed) + "\",\"altitude_meters\":\"" + escape(altitude) + "\",\"bearing\":\"" + escape(bearing) + "\",\"provider\":\"" + escape(provider) + "\",\"time\":\"" + escape(time) + "\",\"is_mock\":" + isMock + "},\"api\":{\"server_running\":" + running + ",\"port\":" + PORT + "}}");
    }

    private void handleStart(Socket socket) throws Exception {
        appContext.getSharedPreferences(LocationTrackingService.PREFS, Context.MODE_PRIVATE).edit().putBoolean(LocationTrackingService.KEY_SHOULD_RUN, true).apply();
        Intent intent = new Intent(appContext, LocationTrackingService.class);
        intent.setAction(LocationTrackingService.ACTION_START);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) appContext.startForegroundService(intent);
            else appContext.startService(intent);
            sendJson(socket, 200, "{\"success\":true,\"message\":\"Location service start requested\"}");
        } catch (Exception e) {
            sendJson(socket, 500, "{\"success\":false,\"error\":\"Could not start service from API. Open app and press Start first.\",\"details\":\"" + escape(e.getMessage()) + "\"}");
        }
    }

    private void handleStop(Socket socket) throws Exception {
        appContext.getSharedPreferences(LocationTrackingService.PREFS, Context.MODE_PRIVATE).edit().putBoolean(LocationTrackingService.KEY_SHOULD_RUN, false).apply();
        Intent intent = new Intent(appContext, LocationTrackingService.class);
        intent.setAction(LocationTrackingService.ACTION_STOP);
        try {
            appContext.startService(intent);
            sendJson(socket, 200, "{\"success\":true,\"message\":\"Location service stop requested\"}");
        } catch (Exception e) {
            sendJson(socket, 500, "{\"success\":false,\"error\":\"Could not stop service\",\"details\":\"" + escape(e.getMessage()) + "\"}");
        }
    }

    private void sendJson(Socket socket, int statusCode, String json) throws Exception {
        String statusText = statusCode == 200 ? "OK" : statusCode == 400 ? "Bad Request" : statusCode == 404 ? "Not Found" : "Internal Server Error";
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        String headers = "HTTP/1.1 " + statusCode + " " + statusText + "\r\n"
                + "Content-Type: application/json; charset=utf-8\r\n"
                + "Access-Control-Allow-Origin: *\r\n"
                + "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
                + "Access-Control-Allow-Headers: Content-Type\r\n"
                + "Content-Length: " + body.length + "\r\n"
                + "Connection: close\r\n\r\n";
        OutputStream outputStream = socket.getOutputStream();
        outputStream.write(headers.getBytes(StandardCharsets.UTF_8));
        outputStream.write(body);
        outputStream.flush();
    }

    private static String escape(String text) {
        if (text == null) return "";
        return text.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("\r", "\\r");
    }
}