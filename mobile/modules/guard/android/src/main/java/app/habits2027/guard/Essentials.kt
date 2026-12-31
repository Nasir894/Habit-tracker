package app.habits2027.guard

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.AlarmClock
import android.provider.ContactsContract
import android.provider.Settings
import android.provider.Telephony
import android.telecom.TelecomManager
import android.view.inputmethod.InputMethodManager

/** Apps with a special role on this phone. */
object Essentials {
  private const val FRESH = 60_000L

  /** Parts of Android that show windows of their own. */
  private val SYSTEM = setOf(
    "android", "com.android.systemui", "com.android.phone", "com.android.server.telecom", "com.android.incallui",
    "com.samsung.android.incallui", "com.android.emergency", "com.google.android.apps.safetyhub",
    "com.sec.android.app.safetyassistant", "com.android.permissioncontroller",
    "com.google.android.permissioncontroller", "com.android.packageinstaller",
    "com.google.android.packageinstaller", "com.google.android.gms", "com.android.intentresolver",
    "com.google.android.documentsui", "com.android.documentsui",
  )

  private var cached: Pair<Long, Set<String>>? = null

  /**
   * Apps no rule may ever close: calls, emergencies, settings, the home screen, the keyboard and this
   * app. Blocking one of these could leave a person unable to call for help or to turn a rule off.
   */
  @Synchronized
  fun of(context: Context): Set<String> {
    val now = System.currentTimeMillis()
    cached?.let { (at, set) -> if (now - at in 0 until FRESH) return set }
    val set = background(context) + context.packageName + listOfNotNull(
      dialer(context),
      handler(context, Intent(Settings.ACTION_SETTINGS)),
    ) + "com.android.settings"
    cached = now to set
    return set
  }

  /** The home screen, the keyboard and Android itself. */
  fun background(context: Context): Set<String> {
    val home = context.packageManager
      .queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)
      .map { it.activityInfo.packageName }
      // Settings offers a stand-in home screen, but time spent in Settings is still time.
      .filter { it != "com.android.settings" }
    val keyboards = (context.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager)
      .enabledInputMethodList.map { it.packageName }
    return SYSTEM + home + keyboards
  }

  fun dialer(context: Context): String? =
    (context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager)?.defaultDialerPackage
      ?: handler(context, Intent(Intent.ACTION_DIAL))

  fun messages(context: Context): String? =
    Telephony.Sms.getDefaultSmsPackage(context) ?: handler(context, Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")))

  /** What stays open at first when the whole phone is blocked. The person can change it. */
  fun suggested(context: Context): Set<String> = listOfNotNull(
    messages(context),
    handler(context, Intent(AlarmClock.ACTION_SHOW_ALARMS)),
    handler(context, Intent(Intent.ACTION_VIEW, ContactsContract.Contacts.CONTENT_URI)),
  ).toSet()

  private fun handler(context: Context, intent: Intent): String? =
    context.packageManager.resolveActivity(intent, 0)?.activityInfo?.packageName?.takeIf { it != "android" && it != "com.android.intentresolver" }
}
