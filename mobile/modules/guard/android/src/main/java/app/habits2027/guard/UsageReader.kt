package app.habits2027.guard

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Build
import android.os.Process
import java.util.TimeZone

/** Reads the phone's own log of which app was open when. Needs the "Usage access" permission. */
object UsageReader {
  /** Looks back this far before the first day, to find an app that was already open. */
  private const val LEAD = 3 * 3_600_000L
  private const val FRESH = 8_000L

  // Numbers rather than UsageEvents.Event names, because some names need a newer Android than the app does.
  private const val RESUMED = 1
  private const val PAUSED = 2
  private const val SCREEN_OFF = 16
  private const val KEYGUARD_HIDDEN = 18
  private const val STOPPED = 23
  private const val SHUTDOWN = 26

  fun allowed(context: Context): Boolean {
    val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= 29) {
      ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      @Suppress("DEPRECATION")
      ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  /** Use between every two neighbouring bounds. Bounds that lie ahead count as now. */
  fun perDay(context: Context, wanted: List<Long>): List<DayUse> {
    val now = System.currentTimeMillis()
    val bounds = wanted.map { minOf(it, now) }
    val nothing = List(bounds.size - 1) { DayUse(emptyMap(), 0) }
    if (!allowed(context)) return nothing
    val stats = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val events = stats.queryEvents(bounds.first() - LEAD, bounds.last()) ?: return nothing
    val marks = ArrayList<Mark>()
    val event = UsageEvents.Event()
    while (events.getNextEvent(event)) {
      val step = when (event.eventType) {
        RESUMED -> Step.OPEN
        PAUSED, STOPPED -> Step.CLOSE
        SCREEN_OFF, SHUTDOWN -> Step.DARK
        KEYGUARD_HIDDEN -> Step.UNLOCK
        else -> continue
      }
      marks += Mark(event.timeStamp, step, event.packageName, event.className)
    }
    // The home screen and the system's own windows are not time spent in an app.
    val ignored = Essentials.background(context)
    return ScreenTime.perDay(marks, bounds).map { day -> day.copy(apps = day.apps.filterKeys { it !in ignored }) }
  }

  private var last: Triple<Long, Long, DayUse>? = null

  /** Today so far. Kept for a few seconds, because the blocker asks often. */
  @Synchronized
  fun today(context: Context, dayEndsAt: Int, now: Long): DayUse {
    val start = Days.start(now, dayEndsAt, TimeZone.getDefault())
    last?.let { (day, at, use) -> if (day == start && now - at in 0 until FRESH) return use }
    return perDay(context, listOf(start, now)).first().also { last = Triple(start, now, it) }
  }
}
