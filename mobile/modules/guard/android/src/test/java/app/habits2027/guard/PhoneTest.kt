package app.habits2027.guard

import android.accessibilityservice.AccessibilityService
import android.app.Application
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.content.pm.ResolveInfo
import android.graphics.Rect
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ServiceController
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import org.robolectric.annotation.RealObject
import org.robolectric.shadows.ShadowAccessibilityNodeInfo
import org.robolectric.shadows.ShadowLooper
import java.time.Duration

private const val TIKTOK = "com.zhiliaoapp.musically"
private const val YOUTUBE = "com.google.android.youtube"
private const val DIALER = "com.google.android.dialer"
private const val MINUTE = 60_000L

/** Robolectric's screens cannot be searched by name, so this looks through the parts added by the test. */
@Implements(AccessibilityNodeInfo::class)
class SearchableNode : ShadowAccessibilityNodeInfo() {
  @RealObject private lateinit var node: AccessibilityNodeInfo

  @Implementation
  fun findAccessibilityNodeInfosByViewId(id: String): List<AccessibilityNodeInfo> =
    (0 until node.childCount).mapNotNull { node.getChild(it) }.filter { it.viewIdResourceName == id }
}

/** Runs the blocker against a stand-in for Android: which app is open goes in, what the phone does comes out. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class, shadows = [SearchableNode::class])
class PhoneTest {
  private val context: Context = RuntimeEnvironment.getApplication()
  private lateinit var service: ServiceController<GuardService>

  @Before fun setUp() {
    // What the app keeps in memory outlives a single test.
    for ((owner, field) in listOf(Store to "cached", Store to "watched", UsageReader to "last", Essentials to "cached")) {
      owner.javaClass.getDeclaredField(field).apply { isAccessible = true }.set(null, null)
    }
    listOf(TIKTOK to "TikTok", YOUTUBE to "YouTube", DIALER to "Phone", "com.whatsapp" to "WhatsApp").forEach { (id, label) -> install(id, label) }
    val dial = ResolveInfo().apply { activityInfo = ActivityInfo().apply { packageName = DIALER; name = "Dial" } }
    @Suppress("DEPRECATION")
    shadowOf(context.packageManager).addResolveInfoForIntent(Intent(Intent.ACTION_DIAL), dial)
    service = Robolectric.buildService(GuardService::class.java).create()
    AccessibilityService::class.java.getDeclaredMethod("onServiceConnected").apply { isAccessible = true }.invoke(service.get())
    settle()
  }

  private fun install(id: String, label: String) {
    val pm = shadowOf(context.packageManager)
    pm.installPackage(PackageInfo().apply { packageName = id; applicationInfo = ApplicationInfo().apply { packageName = id; name = label; nonLocalizedLabel = label } })
    val main = ComponentName(id, "$id.Main")
    pm.addActivityIfNotPresent(main)
    pm.addIntentFilterForActivity(main, android.content.IntentFilter(Intent.ACTION_MAIN).apply { addCategory(Intent.CATEGORY_LAUNCHER) })
  }

  /** Lets the service's own thread and the main thread finish what is waiting. */
  private fun settle(ms: Long = 50) {
    val field = GuardService::class.java.getDeclaredField("thread").apply { isAccessible = true }
    repeat(3) {
      shadowOf((field.get(service.get()) as android.os.HandlerThread).looper).idleFor(Duration.ofMillis(ms / 3 + 1))
      shadowOf(Looper.getMainLooper()).idle()
    }
  }

  private fun rules(vararg rules: JSONObject, allowed: List<String> = emptyList()) =
    Store.configure(context, JSONObject().put("dayEndsAt", 3).put("allowed", JSONArray(allowed)).put("rules", JSONArray(rules.toList())).toString())

  private fun rule(target: String, vararg items: String, strict: Boolean = false, more: JSONObject.() -> Unit = {}) =
    JSONObject().put("id", target).put("name", "Test").put("target", target).put("items", JSONArray(items.toList())).put("strict", strict).apply(more)

  @Suppress("DEPRECATION")
  private fun open(app: String, vararg parts: Pair<String, Rect>) {
    val screen = Rect(0, 0, 1080, 2400)
    val root = AccessibilityNodeInfo.obtain().apply { packageName = app; setBoundsInScreen(screen); isVisibleToUser = true }
    parts.forEach { (name, box) ->
      shadowOf(root).addChild(AccessibilityNodeInfo.obtain().apply { packageName = app; viewIdResourceName = "$app:id/$name"; setBoundsInScreen(box); isVisibleToUser = true })
    }
    val window = AccessibilityWindowInfo.obtain()
    shadowOf(window).apply { setType(AccessibilityWindowInfo.TYPE_APPLICATION); setRoot(root); setActive(true) }
    shadowOf(service.get()).setWindows(listOf(window))
    service.get().onAccessibilityEvent(AccessibilityEvent.obtain(AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED).apply { packageName = app })
    settle()
  }

  private fun blockScreen(): Intent? = shadowOf(RuntimeEnvironment.getApplication()).nextStartedActivity
    ?.takeIf { it.component?.className == BlockActivity::class.java.name }

  private fun texts(view: View): List<String> =
    (if (view is TextView) listOf(view.text.toString()) else emptyList()) + if (view is ViewGroup) (0 until view.childCount).flatMap { texts(view.getChildAt(it)) } else emptyList()

  @Test fun `a blocked app gets the block screen and other apps do not`() {
    rules(rule("apps", TIKTOK))
    open("com.whatsapp")
    assertNull(blockScreen())
    open(TIKTOK)
    val shown = Robolectric.buildActivity(BlockActivity::class.java, blockScreen()!!).setup().get()
    val words = texts(shown.window.decorView)
    assertTrue(words.toString(), "TikTok is blocked" in words && "Open for 5 minutes" in words)
  }

  @Test fun `the whole phone closes except calls and allowed apps`() {
    rules(rule("phone", strict = true) { put("until", System.currentTimeMillis() + 30 * MINUTE) }, allowed = listOf("com.whatsapp"))
    open("com.whatsapp")
    assertNull(blockScreen())
    open(DIALER)
    assertNull(blockScreen())
    open(YOUTUBE)
    val words = texts(Robolectric.buildActivity(BlockActivity::class.java, blockScreen()!!).setup().get().window.decorView)
    assertTrue(words.toString(), "Time away from your phone" in words && "WhatsApp" in words && "Phone" in words)
    assertFalse("a strict rule offers no break", "Open for 5 minutes" in words)
  }

  @Test fun `Shorts are left with the back button while the rest of YouTube stays open`() {
    rules(rule("feeds", "youtube", "instagram"))
    open(YOUTUBE, "reel_recycler" to Rect(0, 1500, 1080, 1900))
    assertEquals(emptyList<Int>(), shadowOf(service.get()).globalActionsPerformed)
    open(YOUTUBE, "reel_recycler" to Rect(0, 0, 1080, 2200))
    assertEquals(listOf(AccessibilityService.GLOBAL_ACTION_BACK), shadowOf(service.get()).globalActionsPerformed)
    assertNull(blockScreen())
    open(YOUTUBE)
    assertEquals(1, shadowOf(service.get()).globalActionsPerformed.size)
  }

  @Test fun `a feed that does not go away is closed with its app`() {
    rules(rule("feeds", "youtube"))
    open(YOUTUBE, "reel_recycler" to Rect(0, 0, 1080, 2200))
    settle(3_000)
    settle(3_000)
    assertTrue(AccessibilityService.GLOBAL_ACTION_HOME in shadowOf(service.get()).globalActionsPerformed)
  }

  @Test fun `an app closes when its daily minutes are used up`() {
    shadowOf(context.getSystemService(Context.APP_OPS_SERVICE) as android.app.AppOpsManager)
      .setMode(android.app.AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), context.packageName, android.app.AppOpsManager.MODE_ALLOWED)
    val usage = shadowOf(context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager)
    val now = System.currentTimeMillis()
    usage.addEvent(TIKTOK, now - 20 * MINUTE, UsageEvents.Event.MOVE_TO_FOREGROUND)
    usage.addEvent(TIKTOK, now - 5 * MINUTE, UsageEvents.Event.MOVE_TO_BACKGROUND)
    val today = UsageReader.perDay(context, listOf(now - 60 * MINUTE, now)).single()
    assertEquals(15 * MINUTE, today.apps[TIKTOK])

    rules(rule("apps", TIKTOK) { put("limitMinutes", 15) })
    open(TIKTOK)
    val words = texts(Robolectric.buildActivity(BlockActivity::class.java, blockScreen()!!).setup().get().window.decorView)
    assertTrue(words.toString(), words.any { it.startsWith("You used your 15 minutes for today.") })
  }

  @Test fun `a break opens the app after the wait and lasts five minutes`() {
    rules(rule("apps", TIKTOK))
    open(TIKTOK)
    val screen = Robolectric.buildActivity(BlockActivity::class.java, blockScreen()!!).setup().get()
    val button = ArrayList<View>().also { screen.window.decorView.findViewsWithText(it, "Open for 5 minutes", View.FIND_VIEWS_WITH_TEXT) }.single()
    button.performClick()
    ShadowLooper.idleMainLooper(10, java.util.concurrent.TimeUnit.SECONDS)
    assertEquals(0, Store.breaksToday(context))
    ShadowLooper.idleMainLooper(6, java.util.concurrent.TimeUnit.SECONDS)
    assertEquals(1, Store.breaksToday(context))
    assertEquals(TIKTOK, shadowOf(screen).nextStartedActivity.component!!.packageName)
    assertTrue(screen.isFinishing)
    open(TIKTOK)
    assertNull(blockScreen())
  }

  @Test fun `saved data comes back, and a strict rule survives being switched off`() {
    Store.save(context, "habit-tracker-2027", "{\"habits\": \"عادات\"}")
    assertEquals("{\"habits\": \"عادات\"}", Store.load(context, "habit-tracker-2027"))
    assertNull(Store.load(context, "nothing-yet"))

    rules(rule("apps", TIKTOK, strict = true) { put("until", System.currentTimeMillis() + 30 * MINUTE) })
    rules()
    open(TIKTOK)
    assertEquals(TIKTOK, blockScreen()?.getStringExtra("app"))
  }
}
