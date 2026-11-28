package com.vaanisetu.notifications

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject
import java.lang.ref.WeakReference

/**
 * WebView @JavascriptInterface bridge connecting VaaniSetu web UI with Android's NotificationListenerService.
 */
class VaaniSetuNotificationBridge(
    private val context: Context,
    webView: WebView
) {
    init {
        webViewRef = WeakReference(webView)
    }

    companion object {
        private var webViewRef: WeakReference<WebView>? = null

        fun notifyWebView(event: JSONObject) {
            val webView = webViewRef?.get() ?: return
            val escaped = JSONObject.quote(event.toString())
            webView.post {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('vaanisetu:payment-notification', { detail: JSON.parse($escaped) }));",
                    null
                )
            }
        }
    }

    @JavascriptInterface
    fun isNotificationAccessGranted(): Boolean {
        val enabledPackages = NotificationManagerCompat.getEnabledListenerPackages(context)
        if (enabledPackages.contains(context.packageName)) {
            return true
        }
        val flat = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
            ?: return false
        val expected = ComponentName(context, PaymentNotificationListenerService::class.java).flattenToString()
        return flat.split(":").any { it.equals(expected, ignoreCase = true) }
    }

    @JavascriptInterface
    fun openNotificationAccessSettings() {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    @JavascriptInterface
    fun setConnectedApps(enabledAppIdsJson: String) {
        val prefs = context.getSharedPreferences(
            PaymentNotificationListenerService.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        prefs.edit()
            .putString(PaymentNotificationListenerService.KEY_ENABLED_APPS, enabledAppIdsJson)
            .apply()
    }

    @JavascriptInterface
    fun setTrackingPaused(paused: Boolean) {
        val prefs = context.getSharedPreferences(
            PaymentNotificationListenerService.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        prefs.edit()
            .putBoolean(PaymentNotificationListenerService.KEY_PAUSED, paused)
            .apply()
    }

    @JavascriptInterface
    fun getQueuedNotificationsJson(): String {
        val prefs = context.getSharedPreferences(
            PaymentNotificationListenerService.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        return prefs.getString(PaymentNotificationListenerService.KEY_EVENT_QUEUE, "[]") ?: "[]"
    }

    @JavascriptInterface
    fun clearQueuedNotifications() {
        val prefs = context.getSharedPreferences(
            PaymentNotificationListenerService.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        prefs.edit()
            .putString(PaymentNotificationListenerService.KEY_EVENT_QUEUE, "[]")
            .apply()
    }
}
