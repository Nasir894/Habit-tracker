package app.habits2027.guard

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/** What the React side can ask the phone for. */
class GuardModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Guard")

    Function("load") { name: String -> Store.load(context, name) }
    Function("save") { name: String, text: String -> Store.save(context, name, text) }

    Function("access") {
      mapOf(
        "usage" to UsageReader.allowed(context),
        "guard" to if (!guardEnabled()) "off" else if (GuardService.instance == null) "stuck" else "on",
        "battery" to (context.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(context.packageName),
      )
    }
    Function("openSettings") { page: String -> openSettings(page) }

    AsyncFunction("apps") { apps() }
    AsyncFunction("usage") { bounds: List<Double> ->
      UsageReader.perDay(context, bounds.map { it.toLong() }).map { day ->
        mapOf("apps" to day.apps.mapValues { it.value.toDouble() }, "unlocks" to day.unlocks)
      }
    }
    Function("feedDays") { Store.feedDays(context).toString() }

    Function("configure") { text: String ->
      Store.configure(context, text)
      GuardService.instance?.lookNow()
    }
    AsyncFunction("status") { status() }

    Function("startReport") { seconds: Int ->
      GuardService.report = null
      GuardService.instance?.reportIn(seconds * 1_000L) != null
    }
    Function("report") { GuardService.report }
  }

  private fun guardEnabled(): Boolean {
    val mine = ComponentName(context, GuardService::class.java)
    val on = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
    return on.split(':').any { ComponentName.unflattenFromString(it) == mine }
  }

  @SuppressLint("BatteryLife")
  private fun openSettings(page: String) {
    val self = Uri.parse("package:${context.packageName}")
    val tries = when (page) {
      "usage" -> listOf(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, self), Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
      "guard" -> listOf(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
      "battery" -> listOf(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, self), Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
      else -> listOf(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, self))
    }
    // Not every phone has every page, so end at one they all have.
    for (intent in tries + Intent(Settings.ACTION_SETTINGS)) {
      if (runCatching { context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.isSuccess) return
    }
  }

  /** Every app with an icon on the home screen. */
  private fun apps(): List<Map<String, Any?>> {
    val pm = context.packageManager
    val essential = Essentials.of(context)
    val suggested = Essentials.suggested(context)
    val folder = File(context.cacheDir, "app-icons").apply { mkdirs() }
    return pm.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
      .distinctBy { it.activityInfo.packageName }
      .filter { it.activityInfo.packageName != context.packageName }
      .map { entry ->
        val name = entry.activityInfo.packageName
        val updated = runCatching { pm.getPackageInfo(name, 0).lastUpdateTime }.getOrDefault(0L)
        val icon = File(folder, "$name-$updated.png")
        if (!icon.exists()) runCatching {
          val size = 144
          val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
          entry.loadIcon(pm).apply { setBounds(0, 0, size, size) }.draw(Canvas(bitmap))
          icon.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        }
        mapOf(
          "id" to name,
          "label" to entry.loadLabel(pm).toString(),
          "icon" to if (icon.exists()) Uri.fromFile(icon).toString() else null,
          "essential" to (name in essential),
          "suggested" to (name in suggested),
        )
      }
      .sortedBy { (it["label"] as String).lowercase() }
  }

  /** Which rules are blocking right now. Times are in milliseconds, and -1 means without an end. */
  private fun status(): Map<String, Any> {
    val config = Store.config(context)
    val moment = Store.moment(context, config)
    val active = config.active(moment).associateBy { it.rule.id }
    val rules = (config.rules + config.held.map { it.rule }).distinctBy { it.id }
    return mapOf(
      "breaks" to Store.breaksToday(context),
      "rules" to rules.associate { rule ->
        val verdict = active[rule.id]
        rule.id to mapOf(
          "until" to verdict?.let { if (it.until == NO_END) -1.0 else it.until.toDouble() },
          "locked" to (verdict != null && verdict.rule.strict && verdict.until != NO_END),
          "used" to if (rule.limitMinutes != null) moment.usedBy(rule).toDouble() else null,
          "breakUntil" to Store.breakUntil(context, rule.id).takeIf { it > moment.now }?.toDouble(),
        )
      },
    )
  }
}
