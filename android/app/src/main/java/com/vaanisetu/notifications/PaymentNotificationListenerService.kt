package com.vaanisetu.notifications

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

/**
 * Official Android NotificationListenerService for VaaniSetu Paisa Ka Hisaab.
 *
 * Privacy guarantees:
 * - Processes notifications strictly from user-selected payment applications.
 * - Never requests or uses AccessibilityService.
 * - Immediately discards any notification containing OTPs, UPI PINs, ATM PINs, CVVs, or passwords.
 * - Deduplicates notifications locally using Android sbn.key + content hash before queuing for UI.
 */
class PaymentNotificationListenerService : NotificationListenerService() {

    companion object {
        const val PREFS_NAME = "vaanisetu_payment_notif_prefs"
        const val KEY_ENABLED_APPS = "enabled_app_ids"
        const val KEY_PAUSED = "tracking_paused"
        const val KEY_EVENT_QUEUE = "queued_payment_events"
        const val KEY_SEEN_KEYS = "seen_notification_keys"

        private val PACKAGE_TO_APP_ID = mapOf(
            "com.google.android.apps.nbu.paisa.user" to "gpay",
            "com.phonepe.app" to "phonepe",
            "net.one97.paytm" to "paytm",
            "in.org.npci.upiapp" to "other",
            "in.amazon.mShop.android.shopping" to "other",
            "com.dreamplug.androidapp" to "other",
            "com.mobikwik_new" to "other",
            "com.freecharge.android" to "other"
        )

        private val SENSITIVE_AUTH_PATTERN = Regex(
            "\\b(otp|one[\\s-]?time[\\s-]?password|upi\\s*pin|mpin|atm\\s*pin|cvv|password|passcode|verification\\s*code)\\b",
            RegexOption.IGNORE_CASE
        )

        private val PAYMENT_SIGNAL_PATTERN = Regex(
            "(?:₹|rs\\.?|inr)\\s*[\\d,]+|\\b(paid|received|credited|debited|sent|transferred)\\b",
            RegexOption.IGNORE_CASE
        )
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return

        val prefs = applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (prefs.getBoolean(KEY_PAUSED, false)) {
            return
        }

        val appId = PACKAGE_TO_APP_ID[sbn.packageName] ?: return
        val enabledAppsJson = prefs.getString(KEY_ENABLED_APPS, "[]") ?: "[]"
        val enabledApps = parseStringSet(enabledAppsJson)
        if (!enabledApps.contains(appId)) {
            return
        }

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val body = bigText.ifEmpty { text }
        val combined = listOf(title, body).filter { it.isNotEmpty() }.joinToString(" — ")

        if (combined.isBlank()) return
        if (SENSITIVE_AUTH_PATTERN.containsMatchIn(combined)) return
        if (!PAYMENT_SIGNAL_PATTERN.containsMatchIn(combined)) return

        val dedupKey = "${sbn.packageName}|${sbn.id}|${combined.hashCode()}"
        val seenKeys = parseStringSet(prefs.getString(KEY_SEEN_KEYS, "[]") ?: "[]").toMutableList()
        if (seenKeys.contains(dedupKey)) return
        seenKeys.add(dedupKey)
        if (seenKeys.size > 200) {
            seenKeys.removeAt(0)
        }

        val event = JSONObject().apply {
            put("id", "an-${sbn.postTime}-${sbn.id}")
            put("appId", appId)
            put("packageName", sbn.packageName)
            put("title", title)
            put("body", body)
            put("postedAtMs", sbn.postTime)
        }

        val queue = JSONArray(prefs.getString(KEY_EVENT_QUEUE, "[]") ?: "[]")
        queue.put(event)

        prefs.edit()
            .putString(KEY_EVENT_QUEUE, queue.toString())
            .putString(KEY_SEEN_KEYS, JSONArray(seenKeys).toString())
            .apply()

        VaaniSetuNotificationBridge.notifyWebView(event)
    }

    private fun parseStringSet(json: String): Set<String> {
        return try {
            val arr = JSONArray(json)
            val result = mutableSetOf<String>()
            for (i in 0 until arr.length()) {
                val item = arr.optString(i)
                if (item.isNotBlank()) result.add(item)
            }
            result
        } catch (_: Exception) {
            emptySet()
        }
    }
}
