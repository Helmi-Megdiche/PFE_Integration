package com.myapp

import android.content.Intent
import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.myapp.overlay.OverlayEventBridge
import com.myapp.overlay.OverlayLaunchHolder
import com.myapp.screencapture.ScreenCaptureModule

class MainActivity : ReactActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    OverlayLaunchHolder.setFromIntent(intent)
    ScreenCaptureModule.bindHostActivity(this)
  }

  override fun onResume() {
    super.onResume()
    ScreenCaptureModule.bindHostActivity(this)
    OverlayEventBridge.flushPending()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    OverlayLaunchHolder.setFromIntent(intent)
  }

  override fun getMainComponentName(): String = "MyApp"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  // MediaProjection result is handled by ScreenCaptureModule's ActivityEventListener only.
  // Do NOT forward onActivityResult here — duplicate calls break getMediaProjection().
}
