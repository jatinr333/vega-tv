package com.vega

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * Exposes the app's real heap limit (Runtime.maxMemory, which reflects
 * largeHeap) and the device's total RAM so settings can cap the player buffer
 * sliders at what the patched player will actually use.
 *
 * `supportedAbis` lets the updater download the arm32/arm64 APK that matches
 * this device instead of a universal APK with both native copies.
 */
class DeviceMemoryModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName() = "VegaDeviceMemory"

    private fun memoryInfo(): Map<String, Any> {
        val activityManager =
            reactApplicationContext.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val info = ActivityManager.MemoryInfo()
        activityManager.getMemoryInfo(info)
        return mapOf(
            "heapLimitMB" to (Runtime.getRuntime().maxMemory() / (1024 * 1024)).toInt(),
            "totalRamMB" to (info.totalMem / (1024 * 1024)).toInt(),
            "supportedAbis" to Build.SUPPORTED_ABIS.toList(),
            "cpuAbi" to Build.CPU_ABI,
        )
    }

    override fun getConstants(): MutableMap<String, Any> = memoryInfo().toMutableMap()

    @ReactMethod(isBlockingSynchronousMethod = true)
    fun getHeapLimitMB(): Int = memoryInfo()["heapLimitMB"] as Int

    @ReactMethod(isBlockingSynchronousMethod = true)
    fun getTotalRamMB(): Int = memoryInfo()["totalRamMB"] as Int
}
