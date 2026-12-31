package app.habits2027.guard

import android.content.Context
import android.util.AtomicFile
import org.json.JSONObject
import java.io.File
import java.util.TimeZone

/** Everything the blocker keeps on the phone. Shared by the app and the service, which run in one process. */
object Store {
  private const val KEEP_DAYS = 60

  private fun prefs(context: Context) = context.applicationContext.getSharedPreferences("guard", Context.MODE_PRIVATE)

  @Volatile private var cached: Config? = null

  fun config(context: Context): Config = cached ?: synchronized(this) {
    cached ?: read(context).also { cached = it }
  }

  private fun read(context: Context): Config =
    prefs(context).getString("config", null)?.let { runCatching { configFrom(it) }.getOrNull() } ?: Config()

  fun configure(context: Context, text: String) = synchronized(this) {
    val before = config(context)
    val after = before.replacedBy(configFrom(text), moment(context, before))
    cached = after
    prefs(context).edit().putString("config", after.toJson()).apply()
  }

  fun moment(context: Context, config: Config = config(context), now: Long = System.currentTimeMillis()): Moment =
    Moment(now, TimeZone.getDefault(), config.dayEndsAt) { rule -> used(context, config, rule, now) }

  private fun used(context: Context, config: Config, rule: Rule, now: Long): Long = when (rule.target) {
    Target.FEEDS -> feedTime(context, now).filterKeys { it in rule.items }.values.sum()
    Target.APPS -> UsageReader.today(context, config.dayEndsAt, now).apps.filterKeys { it in rule.items }.values.sum()
    Target.PHONE -> UsageReader.today(context, config.dayEndsAt, now).apps.values.sum()
  }

  // Breaks

  fun breakUntil(context: Context, ruleId: String): Long = prefs(context).getLong("break:$ruleId", 0)

  fun takeBreak(context: Context, ruleId: String, minutes: Int) {
    prefs(context).edit()
      .putLong("break:$ruleId", System.currentTimeMillis() + minutes * 60_000L)
      .putInt(breakCountKey(context), breaksToday(context) + 1)
      .apply()
  }

  fun breaksToday(context: Context): Int = prefs(context).getInt(breakCountKey(context), 0)

  private fun breakCountKey(context: Context) = "breaks:${today(context, System.currentTimeMillis())}"

  // Time in Reels and Shorts, which the phone's own log cannot tell apart from the rest of the app

  private fun today(context: Context, now: Long): String {
    val zone = TimeZone.getDefault()
    return Days.iso(Days.start(now, config(context).dayEndsAt, zone), zone)
  }

  /** Notes that the blocker was watching today, so a day without Reels can be told from an unseen one. */
  @Synchronized
  fun markWatched(context: Context, now: Long) {
    val day = today(context, now)
    if (day == watched) return
    if (!feedDays(context).has(day)) addFeedTime(context, null, 0, now)
    watched = day
  }

  private var watched: String? = null

  @Synchronized
  fun addFeedTime(context: Context, feed: String?, ms: Long, now: Long) {
    val all = feedDays(context)
    val day = today(context, now)
    val entry = all.optJSONObject(day) ?: JSONObject().also { all.put(day, it) }
    if (feed != null) entry.put(feed, entry.optLong(feed) + ms)
    while (all.length() > KEEP_DAYS) all.remove(all.keys().asSequence().min())
    prefs(context).edit().putString("feeds", all.toString()).apply()
  }

  private fun feedTime(context: Context, now: Long): Map<String, Long> {
    val entry = feedDays(context).optJSONObject(today(context, now)) ?: return emptyMap()
    return entry.keys().asSequence().associateWith { entry.getLong(it) }
  }

  /** Day -> feed id -> milliseconds. Only days on which the blocker was watching are in it. */
  fun feedDays(context: Context): JSONObject =
    prefs(context).getString("feeds", null)?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject()

  // The app's own data. An atomic file is either the old or the new version, never half of one.

  private fun file(context: Context, name: String): AtomicFile {
    require(name.matches(Regex("[a-z0-9-]+")))
    return AtomicFile(File(context.filesDir, "$name.json"))
  }

  fun load(context: Context, name: String): String? {
    val file = file(context, name)
    return if (file.baseFile.exists()) file.readFully().decodeToString() else null
  }

  fun save(context: Context, name: String, text: String) {
    val file = file(context, name)
    val out = file.startWrite()
    try {
      out.write(text.encodeToByteArray())
      file.finishWrite(out)
    } catch (problem: Exception) {
      file.failWrite(out)
      throw problem
    }
  }
}
