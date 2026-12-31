package app.habits2027.guard

import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

/** What is blocked and when. Plain Kotlin without Android classes, so it can be unit tested. */

/** Stands for "until you turn it off". */
const val NO_END = Long.MAX_VALUE

enum class Target { APPS, FEEDS, PHONE }

/** Minutes since midnight. An end at or before the start runs past midnight. */
data class Window(val start: Int, val end: Int, val days: Set<Int>, val date: String?)

data class Rule(
  val id: String,
  val name: String,
  val target: Target,
  /** Package names for APPS, feed ids for FEEDS, unused for PHONE. */
  val items: Set<String>,
  /** At most one of these three is set. None of them means the rule is always active. */
  val limitMinutes: Int?,
  val windows: List<Window>?,
  val until: Long?,
  /** A strict rule offers no break and cannot be changed while it is active. */
  val strict: Boolean,
)

/** A strict rule that was changed while active. The old version stays in force until it ends. */
data class Held(val rule: Rule, val until: Long, val allowed: Set<String>)

data class Config(
  /** Hours after midnight that still belong to the day before. */
  val dayEndsAt: Int = 0,
  /** Apps that stay open while the whole phone is blocked. */
  val allowed: Set<String> = emptySet(),
  val rules: List<Rule> = emptyList(),
  val held: List<Held> = emptyList(),
)

data class Verdict(val rule: Rule, val until: Long, val allowed: Set<String>)

/** The clock and what was used so far, as the rules need them. */
class Moment(
  val now: Long,
  val zone: TimeZone,
  dayEndsAt: Int,
  /** Milliseconds used today by the things a rule limits. */
  private val used: (Rule) -> Long,
) {
  val dayStart = Days.start(now, dayEndsAt, zone)
  val dayEnd = Days.shift(dayStart, 1, zone)

  fun usedBy(rule: Rule) = used(rule)
}

object Days {
  /** When the day that `now` belongs to began. */
  fun start(now: Long, dayEndsAt: Int, zone: TimeZone): Long {
    val c = Calendar.getInstance(zone)
    c.timeInMillis = now
    if (c.get(Calendar.HOUR_OF_DAY) < dayEndsAt) c.add(Calendar.DAY_OF_YEAR, -1)
    c.set(Calendar.HOUR_OF_DAY, dayEndsAt)
    c.set(Calendar.MINUTE, 0)
    c.set(Calendar.SECOND, 0)
    c.set(Calendar.MILLISECOND, 0)
    return c.timeInMillis
  }

  fun shift(at: Long, days: Int, zone: TimeZone): Long {
    val c = Calendar.getInstance(zone)
    c.timeInMillis = at
    c.add(Calendar.DAY_OF_YEAR, days)
    return c.timeInMillis
  }

  /** "2027-01-31" */
  fun iso(at: Long, zone: TimeZone): String {
    val c = Calendar.getInstance(zone)
    c.timeInMillis = at
    return "%04d-%02d-%02d".format(
      java.util.Locale.ROOT,
      c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH),
    )
  }

  /** `minutes` after midnight of the calendar day `offset` days from the one `now` is in. */
  fun at(now: Long, offset: Int, minutes: Int, zone: TimeZone): Calendar {
    val c = Calendar.getInstance(zone)
    c.timeInMillis = now
    c.add(Calendar.DAY_OF_YEAR, offset + minutes / 1440)
    c.set(Calendar.HOUR_OF_DAY, minutes % 1440 / 60)
    c.set(Calendar.MINUTE, minutes % 60)
    c.set(Calendar.SECOND, 0)
    c.set(Calendar.MILLISECOND, 0)
    return c
  }
}

/** When the window that `now` falls in ends, or null outside it. */
fun Window.endAt(now: Long, zone: TimeZone): Long? {
  val length = if (end > start) end - start else end + 1440 - start
  // A window that began yesterday evening can still be running.
  for (offset in intArrayOf(0, -1)) {
    val from = Days.at(now, offset, start, zone)
    val on = if (date != null) Days.iso(from.timeInMillis, zone) == date
    else (from.get(Calendar.DAY_OF_WEEK) - 1) in days
    if (!on) continue
    val to = Days.at(now, offset, start + length, zone).timeInMillis
    if (now >= from.timeInMillis && now < to) return to
  }
  return null
}

/** When this rule stops blocking, or null when it is not blocking now. */
fun Rule.activeUntil(moment: Moment): Long? {
  val now = moment.now
  if (until != null) return until.takeIf { now < it }
  if (limitMinutes != null) return moment.dayEnd.takeIf { moment.usedBy(this) >= limitMinutes * 60_000L }
  if (windows == null) return NO_END
  var end: Long? = null
  // Windows that follow each other without a gap count as one.
  repeat(16) {
    val next = windows.mapNotNull { it.endAt(end ?: now, moment.zone) }.maxOrNull() ?: return end
    end = next
  }
  return NO_END
}

/** Every rule in force, with the apps it leaves open and when it ends. */
fun Config.active(moment: Moment): List<Verdict> {
  val held = held.filter { moment.now < it.until }
  return held.map { Verdict(it.rule, it.until, it.allowed) } +
    rules.mapNotNull { rule ->
      if (held.any { it.rule.id == rule.id }) null
      else rule.activeUntil(moment)?.let { Verdict(rule, it, allowed) }
    }
}

/**
 * Decides whether what is on the screen is blocked.
 *
 * @param open apps that are visible now
 * @param feed the Reels or Shorts screen that is visible now
 * @param essential apps that no rule may ever close, such as the phone and the settings
 */
fun Config.check(
  open: Collection<String>,
  feed: String?,
  essential: Set<String>,
  onBreak: (Rule) -> Boolean,
  moment: Moment,
): Pair<Verdict, String>? {
  val hits = active(moment).filter { it.rule.strict || !onBreak(it.rule) }.mapNotNull { verdict ->
    val rule = verdict.rule
    val what = when (rule.target) {
      Target.FEEDS -> feed?.takeIf { it in rule.items }
      Target.APPS -> open.firstOrNull { it in rule.items && it !in essential }
      Target.PHONE -> open.firstOrNull { it !in verdict.allowed && it !in essential }
    }
    what?.let { verdict to it }
  }
  // A whole app comes before one of its screens, then strict before easy, then the longest.
  return hits.sortedWith(
    compareBy({ it.first.rule.target == Target.FEEDS }, { !it.first.rule.strict }, { -it.first.until }),
  ).firstOrNull()
}

/** True when a rule could block one of these apps at some point, so it is worth watching the clock. */
fun Config.concerns(open: Collection<String>, essential: Set<String>): Boolean {
  val watched = open.filter { it !in essential }
  return (rules + held.map { it.rule }).any { rule ->
    when (rule.target) {
      Target.APPS -> watched.any { it in rule.items }
      Target.PHONE -> watched.any { it !in allowed }
      Target.FEEDS -> false
    }
  }
}

/** Takes over new settings, but keeps a strict rule that is active now until it ends by itself. */
fun Config.replacedBy(next: Config, moment: Moment): Config {
  val stillHeld = held.filter { moment.now < it.until }
  val fresh = rules.filter { rule -> rule.strict && stillHeld.none { it.rule.id == rule.id } }
    .mapNotNull { rule ->
      val until = rule.activeUntil(moment) ?: return@mapNotNull null
      val same = next.rules.any { it == rule } && (rule.target != Target.PHONE || next.allowed == allowed)
      // Without an end there would be no way out, so such a rule can always be changed.
      if (until == NO_END || same) null else Held(rule, until, allowed)
    }
  return next.copy(held = stillHeld + fresh)
}

// JSON, as written by the app and kept on the phone.

private fun JSONArray.strings(): Set<String> = (0 until length()).map { getString(it) }.toSet()
private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }

private fun windowFrom(json: JSONObject) = Window(
  start = json.getInt("start"),
  end = json.getInt("end"),
  days = json.optJSONArray("days")?.let { d -> (0 until d.length()).map { d.getInt(it) }.toSet() } ?: emptySet(),
  date = if (json.isNull("date")) null else json.getString("date"),
)

private fun Window.json() = JSONObject()
  .put("start", start).put("end", end).put("days", JSONArray(days.toList())).apply { if (date != null) put("date", date) }

private fun ruleFrom(json: JSONObject) = Rule(
  id = json.getString("id"),
  name = json.getString("name"),
  target = Target.valueOf(json.getString("target").uppercase(java.util.Locale.ROOT)),
  items = json.getJSONArray("items").strings(),
  limitMinutes = if (json.isNull("limitMinutes")) null else json.getInt("limitMinutes"),
  windows = json.optJSONArray("windows")?.objects()?.map(::windowFrom),
  until = if (json.isNull("until")) null else json.getLong("until"),
  strict = json.getBoolean("strict"),
)

private fun Rule.json() = JSONObject()
  .put("id", id).put("name", name).put("target", target.name.lowercase(java.util.Locale.ROOT)).put("items", JSONArray(items.toList()))
  .put("strict", strict)
  .apply {
    if (limitMinutes != null) put("limitMinutes", limitMinutes)
    if (windows != null) put("windows", JSONArray(windows.map { it.json() }))
    if (until != null) put("until", until)
  }

fun configFrom(text: String): Config {
  val json = JSONObject(text)
  return Config(
    dayEndsAt = json.getInt("dayEndsAt"),
    allowed = json.getJSONArray("allowed").strings(),
    rules = json.getJSONArray("rules").objects().map(::ruleFrom),
    held = json.optJSONArray("held")?.objects()?.map {
      Held(ruleFrom(it.getJSONObject("rule")), it.getLong("until"), it.getJSONArray("allowed").strings())
    } ?: emptyList(),
  )
}

fun Config.toJson(): String = JSONObject()
  .put("dayEndsAt", dayEndsAt)
  .put("allowed", JSONArray(allowed.toList()))
  .put("rules", JSONArray(rules.map { it.json() }))
  .put("held", JSONArray(held.map {
    JSONObject().put("rule", it.rule.json()).put("until", it.until).put("allowed", JSONArray(it.allowed.toList()))
  }))
  .toString()
