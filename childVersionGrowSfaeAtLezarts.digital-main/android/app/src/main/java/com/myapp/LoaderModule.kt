package com.myapp

import android.content.Intent
import android.util.Log
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactMethod
import com.myapp.device.ChildDeviceServices
import com.myapp.locationtracker.MainActivity5
import com.myapp.nativeapp.MainActivity3
import com.myapp.timetracker.MainActivity6


class LoaderModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String {
        return "LoaderModule"
    }

    @ReactMethod
    fun launchARSession() {
        try {
            val intent = Intent(reactContext, MainActivity2::class.java)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactContext.startActivity(intent)
        } catch (e: Exception) {
            Log.e("LoaderModule", "Failed to open MainActivity2", e)
        }
    }

    @ReactMethod
    fun openMainActivity3() {
        try {
            val intent = Intent(reactContext, MainActivity3::class.java)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactContext.startActivity(intent)
        } catch (e: Exception) {
            Log.e("LoaderModule", "Failed to open MainActivity3", e)
        }
    }

   

    @ReactMethod
    fun openMainActivity5() {
        try {
            val intent = Intent(reactContext, MainActivity5::class.java)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactContext.startActivity(intent)
        } catch (e: Exception) {
            Log.e("LoaderModule", "Failed to open MainActivity5", e)
        }
    }
    
    @ReactMethod
    fun ensureChildLocalServers() {
        try {
            ChildDeviceServices.ensureRunning(reactContext.applicationContext)
        } catch (e: Exception) {
            Log.e("LoaderModule", "Failed to ensure child local servers", e)
        }
    }

    @ReactMethod
    fun getDeviceLanIp(promise: Promise) {
        try {
            promise.resolve(ChildDeviceServices.getLanIpAddress())
        } catch (e: Exception) {
            promise.reject("DEVICE_IP_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun openMainActivity6() {
        try {
            val intent = Intent(reactContext, MainActivity6::class.java)
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactContext.startActivity(intent)
        } catch (e: Exception) {
            Log.e("LoaderModule", "Failed to open MainActivity6", e)
        }
    }
}