package com.vega

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.speech.RecognizerIntent
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.uimanager.ViewManager

/**
 * In-app voice search through the platform speech recognizer.
 *
 * Android TV / Google TV devices ship a recognizer, so the remote's voice input
 * can fill the search box directly. Fire OS does not install one for apps
 * (Alexa handles voice globally), so [isAvailable] is false there and the
 * search screen falls back to the on-screen keyboard, whose Alexa dictation
 * still transcribes into the field.
 */
class VoiceSearchModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context), ActivityEventListener {
    private var pending: Promise? = null

    init { context.addActivityEventListener(this) }
    override fun getName() = "VegaVoiceSearch"

    @ReactMethod
    fun isAvailable(promise: Promise) {
        promise.resolve(recognizerIntent() != null)
    }

    @ReactMethod
    fun start(promise: Promise) {
        if (pending != null) {
            // A second press replaces the first; resolve the old one so JS
            // never waits on a result that will not arrive.
            pending?.resolve(result("cancelled"))
            pending = null
        }
        val intent = recognizerIntent()
        val activity = context.currentActivity
        if (intent == null || activity == null) {
            promise.resolve(result("unavailable"))
            return
        }
        pending = promise
        UiThreadUtil.runOnUiThread {
            try {
                activity.startActivityForResult(intent, REQUEST_CODE)
            } catch (_: ActivityNotFoundException) {
                finish("unavailable", null)
            } catch (_: Exception) {
                // Some TVs advertise a recognizer that cannot actually launch.
                finish("unavailable", null)
            }
        }
    }

    override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?,
    ) {
        if (requestCode != REQUEST_CODE) return
        if (resultCode != Activity.RESULT_OK) {
            finish("cancelled", null)
            return
        }
        val text = data
            ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            ?.firstOrNull()
            ?.trim()
        if (text.isNullOrEmpty()) finish("cancelled", null) else finish("ok", text)
    }

    override fun onNewIntent(intent: Intent) {}

    override fun invalidate() {
        finish("cancelled", null)
        super.invalidate()
    }

    private fun finish(status: String, text: String?) {
        val promise = pending ?: return
        pending = null
        promise.resolve(result(status, text))
    }

    private fun result(status: String, text: String? = null): WritableMap =
        Arguments.createMap().apply {
            putString("status", status)
            if (text != null) putString("text", text)
        }

    private fun recognizerIntent(): Intent? {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM,
            )
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Search Vega")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
        }
        return try {
            val resolved = context.packageManager.resolveActivity(intent, 0)
            // Never resolve back to ourselves, and require a real handler.
            if (resolved?.activityInfo?.packageName == context.packageName) null else intent
        } catch (_: Exception) {
            null
        }
    }

    companion object {
        private const val REQUEST_CODE = 0x5E4C
    }
}

class VoiceSearchPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(VoiceSearchModule(reactContext))
    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
