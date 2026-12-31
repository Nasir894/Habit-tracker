package app.habits2027.guard

/** Turns the phone's log of opened and closed screens into time per app. Plain Kotlin, unit tested. */

enum class Step {
  /** An app screen came to the front. */
  OPEN,
  /** An app screen left the front. */
  CLOSE,
  /** The display went off or the phone shut down. */
  DARK,
  UNLOCK,
}

data class Mark(val at: Long, val step: Step, val app: String? = null, val screen: String? = null)

data class DayUse(val apps: Map<String, Long>, val unlocks: Int)

object ScreenTime {
  /**
   * Time per app in each stretch between two bounds. Only one app counts at any moment, so the
   * total can never be longer than the clock. `marks` must be in time order and may start before
   * the first bound, which is how an app that was already open is picked up.
   */
  fun perDay(marks: List<Mark>, bounds: List<Long>): List<DayUse> {
    val days = bounds.size - 1
    val apps = List(days) { HashMap<String, Long>() }
    val unlocks = IntArray(days)

    var app: String? = null
    var screen: String? = null
    var since = 0L

    fun close(at: Long) {
      val name = app ?: return
      for (day in 0 until days) {
        val part = minOf(at, bounds[day + 1]) - maxOf(since, bounds[day])
        if (part > 0) apps[day][name] = (apps[day][name] ?: 0L) + part
      }
      app = null
    }

    for (mark in marks) {
      when (mark.step) {
        Step.OPEN -> {
          close(mark.at)
          app = mark.app
          screen = mark.screen
          since = mark.at
        }
        // Opening a second screen of the same app reports the first one closing afterwards.
        Step.CLOSE -> if (mark.app == app && mark.screen == screen) close(mark.at)
        Step.DARK -> close(mark.at)
        Step.UNLOCK -> {
          val day = (0 until days).firstOrNull { mark.at >= bounds[it] && mark.at < bounds[it + 1] }
          if (day != null) unlocks[day] += 1
        }
      }
    }
    close(bounds.last())
    return apps.mapIndexed { day, map -> DayUse(map, unlocks[day]) }
  }
}
