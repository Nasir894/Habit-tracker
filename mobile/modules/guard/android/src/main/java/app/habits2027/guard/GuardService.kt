package app.habits2027.guard

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.graphics.Rect
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Watches which app is on the screen and closes it when a rule says so. Android keeps an
 * accessibility service running and starts it again after a restart, so rules hold while the app
 * itself is closed. It reads only which app and which screen is open, never what is written there.
 */
class GuardService : AccessibilityService() {
  private lateinit var thread: HandlerThread
  private lateinit var worker: Handler
  private val main = Handler(Looper.getMainLooper())

  /** The feed that was open at the last look, and when that was. */
  private var feedSeen: Pair<Feed, Long>? = null
  private var backs = 0
  private var lastBlock: Pair<String, Long>? = null

  override fun onServiceConnected() {
    thread = HandlerThread("guard").apply { start() }
    worker = Handler(thread.looper)
    instance = this
    worker.post(look)
  }

  override fun onDestroy() {
    if (instance === this) instance = null
    if (::thread.isInitialized) thread.quitSafely()
    super.onDestroy()
  }

  override fun onInterrupt() = Unit

  override fun onAccessibilityEvent(event: AccessibilityEvent) {
    if (!::worker.isInitialized) return
    when (event.eventType) {
      AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED, AccessibilityEvent.TYPE_WINDOWS_CHANGED -> lookNow()
      // Moving to Reels or Shorts inside an app changes only the content of its window. That happens
      // many times a second while scrolling, so one look covers all changes of a short while.
      else -> if (Feed.of(event.packageName) != null && soon.compareAndSet(false, true)) worker.postDelayed(look, 400)
    }
  }

  fun lookNow() {
    worker.post(look)
  }

  private val soon = AtomicBoolean(false)
  private val again = Runnable { look.run() }
  private val look: Runnable = Runnable {
    soon.set(false)
    worker.removeCallbacks(again)
    try {
      check()
    } catch (problem: RuntimeException) {
      // Windows can vanish while they are being read. The next event brings another look.
      Log.w("Guard", "Could not read the screen", problem)
    }
  }

  private fun check() {
    val now = System.currentTimeMillis()
    val awake = (getSystemService(POWER_SERVICE) as PowerManager).isInteractive
    // Right after an app opens, only one of these two may know about it.
    val root = if (awake) rootInActiveWindow ?: windows.firstOrNull { it.isActive }?.root else null
    val open = if (awake) openApps(root) else emptySet()
    val feed = root?.let(::feedOn)
    countFeed(feed, now)
    if (!awake) return
    Store.markWatched(this, now)

    val config = Store.config(this)
    val essential = Essentials.of(this)
    val hit = config.check(open, feed?.id, essential, { Store.breakUntil(this, it.id) > now }, Store.moment(this, config, now))
    if (hit == null) {
      if (feed == null) backs = 0
    } else {
      val (verdict, what) = hit
      if (verdict.rule.target == Target.FEEDS) leaveFeed(verdict, feed!!) else block(verdict, what, open.size > 1, now)
    }
    // A limit can run out, or a window can start, while the same app stays open.
    if (feed != null || config.concerns(open, essential)) worker.postDelayed(again, 4_000)
  }

  /** A screen that cannot be read must not stop the other rules, so it counts as no feed. */
  private fun feedOn(screen: AccessibilityNodeInfo): Feed? = try {
    Feed.of(screen.packageName)?.takeIf { it.isOpen(screen) }
  } catch (problem: RuntimeException) {
    Log.w("Guard", "Could not look for a feed", problem)
    null
  }

  private fun openApps(root: AccessibilityNodeInfo?): Set<String> {
    val visible = windows
      .filter { it.type == AccessibilityWindowInfo.TYPE_APPLICATION && !(Build.VERSION.SDK_INT >= 26 && it.isInPictureInPictureMode) }
      .mapNotNull { it.root?.packageName?.toString() }
    return (visible + listOfNotNull(root?.packageName?.toString())).toSet()
  }

  private fun countFeed(feed: Feed?, now: Long) {
    feedSeen?.let { (seen, at) ->
      // Looks are at most a few seconds apart while a feed is open. A longer gap was something else.
      val passed = now - at
      if (passed in 1..10_000) Store.addFeedTime(this, seen.id, passed, now)
    }
    feedSeen = feed?.let { it to now }
  }

  /** Steps back out of the feed, so the rest of the app stays usable. */
  private fun leaveFeed(verdict: Verdict, feed: Feed) {
    feedSeen = null
    if (backs >= 2) {
      // Going back did not help, so the feed is the first screen of the app.
      backs = 0
      performGlobalAction(GLOBAL_ACTION_HOME)
      show(verdict, feed.packages.first(), feed)
      return
    }
    backs += 1
    performGlobalAction(GLOBAL_ACTION_BACK)
    if (backs == 1) {
      main.post { Toast.makeText(this, "${feed.label} blocked. ${Words.until(verdict.until)}", Toast.LENGTH_SHORT).show() }
    }
    worker.postDelayed(look, 900)
  }

  private fun block(verdict: Verdict, app: String, split: Boolean, now: Long) {
    // The blocked app can still be reported for a moment while the block screen slides in.
    val (name, at) = lastBlock ?: ("" to 0L)
    if (name == app && now - at in 0..1_200) {
      worker.postDelayed(look, 1_300)
      return
    }
    lastBlock = app to now
    if (split) performGlobalAction(GLOBAL_ACTION_HOME)
    show(verdict, app, null)
  }

  private fun show(verdict: Verdict, app: String, feed: Feed?) {
    startActivity(
      BlockActivity.intent(this, verdict, app, feed)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION),
    )
  }

  // Screen report

  /**
   * Notes the names and sizes of the parts of the screen that is open after a delay. It is how a
   * renamed Reels or Shorts screen can be found. Texts are left out, except the labels Facebook needs.
   */
  fun reportIn(ms: Long) {
    worker.postDelayed({
      val root = rootInActiveWindow
      val lines = JSONArray()
      if (root != null) describe(root, 0, lines)
      report = JSONObject()
        .put("app", root?.packageName ?: "none")
        .put("version", root?.packageName?.let { name -> runCatching { packageManager.getPackageInfo(name.toString(), 0).versionName }.getOrNull() })
        .put("recognised", root?.let { r -> Feed.of(r.packageName)?.isOpen(r) } ?: false)
        .put("screen", lines)
        .toString(1)
      main.post { Toast.makeText(this, "Screen report saved. Go back to the habit tracker.", Toast.LENGTH_LONG).show() }
    }, ms)
  }

  private fun describe(node: AccessibilityNodeInfo, depth: Int, into: JSONArray) {
    if (into.length() >= 600 || depth > 40) return
    val box = Rect().also { node.getBoundsInScreen(it) }
    val label = node.contentDescription?.toString()?.takeIf { it.contains("reel", ignoreCase = true) || it.contains("short", ignoreCase = true) }
    into.put(
      "${" ".repeat(depth)}${node.className?.toString()?.substringAfterLast('.')} ${node.viewIdResourceName ?: "-"} " +
        "${box.width()}x${box.height()}${if (node.isVisibleToUser) "" else " hidden"}${if (node.isSelected) " selected" else ""}" +
        (label?.let { " \"${it.take(40)}\"" } ?: ""),
    )
    for (i in 0 until node.childCount) node.getChild(i)?.let { describe(it, depth + 1, into) }
  }

  companion object {
    @Volatile var instance: GuardService? = null
      private set

    @Volatile var report: String? = null
  }
}
