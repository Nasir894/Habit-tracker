package app.habits2027.guard

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar
import java.util.TimeZone

private val ZONE = TimeZone.getTimeZone("Asia/Dhaka")
private const val ESSENTIAL = "phone.dialer"

/** 1 January 2027 is a Friday. */
private fun at(day: Int, hour: Int, minute: Int = 0): Long = Calendar.getInstance(ZONE).run {
  clear()
  set(2027, 0, day, hour, minute)
  timeInMillis
}

private fun moment(now: Long, usedMinutes: Int = 0) = Moment(now, ZONE, 3) { usedMinutes * 60_000L }

private fun rule(
  target: Target = Target.APPS, items: Set<String> = setOf("com.tiktok"), limit: Int? = null,
  windows: List<Window>? = null, until: Long? = null, strict: Boolean = false, id: String = "r",
) = Rule(id, "Test", target, items, limit, windows, until, strict)

private fun Config.verdict(now: Long, vararg open: String, feed: String? = null, used: Int = 0, onBreak: Boolean = false) =
  check(open.toList(), feed, setOf(ESSENTIAL), { onBreak }, moment(now, used))

class RulesTest {
  private val everyDay = (0..6).toSet()
  private val night = Window(23 * 60 + 30, 6 * 60, everyDay, null)

  @Test fun `a night window runs past midnight`() {
    val config = Config(rules = listOf(rule(windows = listOf(night))))
    assertNull(config.verdict(at(1, 23, 29), "com.tiktok"))
    assertEquals(at(2, 6), config.verdict(at(1, 23, 30), "com.tiktok")!!.first.until)
    assertEquals(at(2, 6), config.verdict(at(2, 2), "com.tiktok")!!.first.until)
    assertNull(config.verdict(at(2, 6), "com.tiktok"))
  }

  @Test fun `a window belongs to the weekday it starts on`() {
    // Friday night only. It still blocks early on Saturday, but not early on Friday.
    val config = Config(rules = listOf(rule(windows = listOf(night.copy(days = setOf(5))))))
    assertNull(config.verdict(at(1, 2), "com.tiktok"))
    assertNotNull(config.verdict(at(2, 2), "com.tiktok"))
    assertNull(config.verdict(at(2, 23, 45), "com.tiktok"))
  }

  @Test fun `a window for one date does not repeat`() {
    val config = Config(rules = listOf(rule(windows = listOf(Window(540, 600, emptySet(), "2027-01-05")))))
    assertNotNull(config.verdict(at(5, 9, 30), "com.tiktok"))
    assertNull(config.verdict(at(12, 9, 30), "com.tiktok"))
  }

  @Test fun `windows without a gap end together`() {
    val windows = listOf(Window(540, 600, everyDay, null), Window(600, 660, everyDay, null))
    assertEquals(at(4, 11), Config(rules = listOf(rule(windows = windows))).verdict(at(4, 9, 30), "com.tiktok")!!.first.until)
    // A window around the clock has no end.
    assertEquals(NO_END, rule(windows = listOf(Window(0, 0, everyDay, null))).activeUntil(moment(at(4, 9))))
  }

  @Test fun `a daily limit blocks until the day ends`() {
    val config = Config(rules = listOf(rule(limit = 30)))
    assertNull(config.verdict(at(4, 20), "com.tiktok", used = 29))
    // The day ends at 3 AM here, so late evening use still counts for the evening.
    assertEquals(at(5, 3), config.verdict(at(4, 20), "com.tiktok", used = 30)!!.first.until)
    assertEquals(at(5, 3), config.verdict(at(5, 1), "com.tiktok", used = 30)!!.first.until)
  }

  @Test fun `blocking now ends by itself`() {
    val config = Config(rules = listOf(rule(until = at(4, 10))))
    assertNotNull(config.verdict(at(4, 9, 59), "com.tiktok"))
    assertNull(config.verdict(at(4, 10), "com.tiktok"))
  }

  @Test fun `the whole phone closes all but allowed and essential apps`() {
    val config = Config(allowed = setOf("chat"), rules = listOf(rule(Target.PHONE, emptySet())))
    assertEquals("game", config.verdict(at(4, 9), "game")!!.second)
    assertNull(config.verdict(at(4, 9), "chat"))
    assertNull(config.verdict(at(4, 9), ESSENTIAL))
    // Both halves of a split screen are looked at.
    assertEquals("game", config.verdict(at(4, 9), "chat", "game")!!.second)
  }

  @Test fun `an essential app is never closed, even when it was picked`() {
    assertNull(Config(rules = listOf(rule(items = setOf(ESSENTIAL)))).verdict(at(4, 9), ESSENTIAL))
  }

  @Test fun `a feed rule leaves the rest of the app open`() {
    val config = Config(rules = listOf(rule(Target.FEEDS, setOf("instagram"))))
    assertNull(config.verdict(at(4, 9), "com.instagram.android"))
    assertNull(config.verdict(at(4, 9), "com.google.android.youtube", feed = "youtube"))
    assertNotNull(config.verdict(at(4, 9), "com.instagram.android", feed = "instagram"))
  }

  @Test fun `a break opens an easy rule but not a strict one`() {
    assertNull(Config(rules = listOf(rule())).verdict(at(4, 9), "com.tiktok", onBreak = true))
    assertNotNull(Config(rules = listOf(rule(strict = true))).verdict(at(4, 9), "com.tiktok", onBreak = true))
  }

  @Test fun `an active strict rule cannot be changed or removed until it ends`() {
    val before = Config(allowed = setOf("chat"), rules = listOf(rule(Target.PHONE, emptySet(), windows = listOf(night), strict = true)))
    val after = before.replacedBy(Config(allowed = setOf("chat", "game")), moment(at(1, 23, 45)))
    assertNotNull(after.verdict(at(2, 1), "game"))
    assertNull(after.verdict(at(2, 6), "game"))
    // Changing it a second time does not shorten it either.
    val again = after.replacedBy(Config(allowed = setOf("game")), moment(at(2, 1)))
    assertNotNull(again.verdict(at(2, 5), "game"))
    // Before it starts, it can be removed.
    assertNull(before.replacedBy(Config(), moment(at(1, 20))).verdict(at(1, 23, 45), "game"))
  }

  @Test fun `a strict rule without an end can always be changed`() {
    val before = Config(rules = listOf(rule(strict = true)))
    assertNull(before.replacedBy(Config(), moment(at(4, 9))).verdict(at(4, 9), "com.tiktok"))
  }

  @Test fun `an unchanged strict rule is not held twice`() {
    val before = Config(rules = listOf(rule(windows = listOf(night), strict = true)))
    assertTrue(before.replacedBy(before, moment(at(2, 1))).held.isEmpty())
  }

  @Test fun `settings survive being saved`() {
    val config = Config(
      dayEndsAt = 3, allowed = setOf("chat"),
      rules = listOf(
        rule(windows = listOf(night, Window(540, 600, emptySet(), "2027-01-05")), strict = true),
        rule(Target.FEEDS, setOf("youtube"), limit = 10, id = "b"),
        rule(Target.PHONE, emptySet(), until = at(4, 10), id = "c"),
      ),
      held = listOf(Held(rule(id = "d"), at(4, 11), setOf("maps"))),
    )
    assertEquals(config, configFrom(config.toJson()))
  }
}

class ScreenTimeTest {
  private fun open(minute: Int, app: String, screen: String = "a") = Mark(minute * 60_000L, Step.OPEN, app, screen)
  private fun close(minute: Int, app: String, screen: String = "a") = Mark(minute * 60_000L, Step.CLOSE, app, screen)
  private fun bounds(vararg minutes: Int) = minutes.map { it * 60_000L }
  private fun DayUse.minutes() = apps.mapValues { it.value / 60_000 }

  @Test fun `adds up each visit`() {
    val marks = listOf(open(1, "x"), close(5, "x"), open(6, "y"), close(8, "y"), open(9, "x"), close(10, "x"))
    assertEquals(mapOf("x" to 5L, "y" to 2L), ScreenTime.perDay(marks, bounds(0, 60)).first().minutes())
  }

  @Test fun `moving between screens of one app counts once`() {
    val marks = listOf(open(1, "x", "a"), open(4, "x", "b"), close(5, "x", "a"), close(9, "x", "b"))
    assertEquals(mapOf("x" to 8L), ScreenTime.perDay(marks, bounds(0, 60)).first().minutes())
  }

  @Test fun `an open app counts until now, and splits at the day's end`() {
    val days = ScreenTime.perDay(listOf(open(50, "x")), bounds(0, 60, 75))
    assertEquals(listOf(mapOf("x" to 10L), mapOf("x" to 15L)), days.map { it.minutes() })
  }

  @Test fun `the display going off ends the visit`() {
    val marks = listOf(open(1, "x"), Mark(180_000, Step.DARK), close(9, "x"))
    assertEquals(mapOf("x" to 2L), ScreenTime.perDay(marks, bounds(0, 60)).first().minutes())
  }

  @Test fun `time before the first bound is left out`() {
    val marks = listOf(open(1, "x"), close(15, "x"), Mark(300_000, Step.UNLOCK), Mark(720_000, Step.UNLOCK))
    val day = ScreenTime.perDay(marks, bounds(10, 60)).first()
    assertEquals(mapOf("x" to 5L), day.minutes())
    assertEquals(1, day.unlocks)
  }
}
