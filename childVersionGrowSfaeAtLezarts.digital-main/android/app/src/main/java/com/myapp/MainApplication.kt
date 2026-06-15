package com.myapp

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.myapp.screencapture.ScreenCapturePackage
import com.myapp.foreground.ForegroundAppPackage
import com.myapp.overlay.OverlayPackage
import com.myapp.nsfw.NsfwTflitePackage

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList = PackageList(this).packages.apply {
        add(MyAppPackage())
        add(ScreenCapturePackage())
        add(ForegroundAppPackage())
        add(OverlayPackage())
        add(NsfwTflitePackage())
      },
    )
  }

  override fun onCreate() {
    super.onCreate()
    com.myapp.device.ChildDeviceServices.ensureRunning(this)
    loadReactNative(this)
  }
}