package app.habits2027.guard

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

object Words {
  /** "Until 6:00 AM", "Until tomorrow, 6:00 AM" or "Until you turn it off" */
  fun until(at: Long, now: Long = System.currentTimeMillis()): String {
    if (at == NO_END) return "Until you turn it off."
    val zone = TimeZone.getDefault()
    val time = SimpleDateFormat("h:mm a", Locale.ENGLISH).format(at)
    val day = Days.iso(at, zone)
    return when (day) {
      Days.iso(now, zone) -> "Until $time."
      Days.iso(Days.shift(now, 1, zone), zone) -> if (at - now < 12 * 3_600_000L) "Until $time." else "Until tomorrow, $time."
      else -> "Until ${SimpleDateFormat("EEEE", Locale.ENGLISH).format(at)}, $time."
    }
  }
}

/** Takes the place of a blocked app. Being a real screen, it also pauses whatever was playing there. */
class BlockActivity : Activity() {
  private val clock = Handler(Looper.getMainLooper())
  private lateinit var look: Look

  /** Set when the person leaves for a good reason, so the home screen does not get in the way. */
  private var leaving = false

  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    look = Look(this)
    build(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    clock.removeCallbacksAndMessages(null)
    build(intent)
  }

  override fun onDestroy() {
    clock.removeCallbacksAndMessages(null)
    super.onDestroy()
  }

  @Deprecated("Deprecated in Java")
  override fun onBackPressed() = goHome()

  override fun onStop() {
    super.onStop()
    if (!isChangingConfigurations) finish()
  }

  private fun build(intent: Intent) {
    val app = intent.getStringExtra(APP) ?: return finish()
    val target = Target.valueOf(intent.getStringExtra(TARGET)!!)
    val limit = intent.getIntExtra(LIMIT, 0)
    val feed = intent.getStringExtra(FEED)
    val end = intent.getLongExtra(UNTIL, NO_END)
    val until = Words.until(end)
    val appName = nameOf(app)

    val title = when {
      feed != null -> "$feed blocked"
      target == Target.PHONE -> "Time away from your phone"
      else -> "$appName is blocked"
    }
    val reason = when {
      limit > 0 -> "You used your ${duration(limit)} for today. Blocked ${until.replaceFirstChar { it.lowercase() }}"
      target == Target.PHONE -> "$appName is closed ${until.replaceFirstChar { it.lowercase() }}"
      else -> until
    }

    val page = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(look.dp(28), look.dp(56), look.dp(28), look.dp(28))
    }
    page.addView(iconOf(app), LinearLayout.LayoutParams(look.dp(72), look.dp(72)))
    page.addView(look.text(title, 30f, look.ink, look.heading), look.below(24))
    page.addView(look.text(reason, 17f, look.soft, look.body), look.below(10))
    // Which rule it was, unless the line above already says so.
    if (limit == 0 && end != NO_END) page.addView(look.text(intent.getStringExtra(NAME) ?: "", 15f, look.soft, look.body), look.below(4))

    if (target == Target.PHONE) page.addView(openApps(intent.getStringArrayListExtra(ALLOWED) ?: arrayListOf()), look.below(32))

    page.addView(View(this), LinearLayout.LayoutParams(1, 0, 1f).apply { topMargin = look.dp(32) })
    page.addView(look.button("Close", true) { goHome() }, look.wide(0))
    if (!intent.getBooleanExtra(STRICT, true)) {
      page.addView(breakButton(intent.getStringExtra(RULE)!!, app), look.wide(10))
    }

    val scroll = ScrollView(this).apply {
      isFillViewport = true
      setBackgroundColor(look.background)
      addView(page)
      setOnApplyWindowInsetsListener { view, insets ->
        if (Build.VERSION.SDK_INT >= 30) {
          val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
          view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
        } else {
          @Suppress("DEPRECATION")
          view.setPadding(0, insets.systemWindowInsetTop, 0, insets.systemWindowInsetBottom)
        }
        insets
      }
    }
    setContentView(scroll)
  }

  /** A break takes a short wait, which is often enough to notice that you do not need it. */
  private fun breakButton(ruleId: String, app: String): Button {
    var left = WAIT
    lateinit var button: Button
    val tick = object : Runnable {
      override fun run() {
        if (left == 0) {
          Store.takeBreak(this@BlockActivity, ruleId, BREAK)
          packageManager.getLaunchIntentForPackage(app)?.let { leaving = true; startActivity(it) }
          finish()
          return
        }
        button.text = "Opening in $left"
        left -= 1
        clock.postDelayed(this, 1_000)
      }
    }
    button = look.button("Open for $BREAK minutes", false) {
      button.isEnabled = false
      tick.run()
    }
    return button
  }

  /** The apps that still work, one tap away. */
  private fun openApps(allowed: List<String>): View {
    val names = (listOfNotNull(Essentials.dialer(this)) + allowed).distinct()
      .filter { packageManager.getLaunchIntentForPackage(it) != null }
    val column = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL }
    if (names.isEmpty()) return column
    column.addView(look.text("Still open", 15f, look.soft, look.body))
    names.take(12).chunked(4).forEach { group ->
      val row = LinearLayout(this).apply { gravity = Gravity.CENTER }
      group.forEach { name ->
        val cell = LinearLayout(this).apply {
          orientation = LinearLayout.VERTICAL
          gravity = Gravity.CENTER_HORIZONTAL
          setPadding(look.dp(4), look.dp(8), look.dp(4), look.dp(8))
          contentDescription = nameOf(name)
          isFocusable = true
          setOnClickListener {
            leaving = true
            startActivity(packageManager.getLaunchIntentForPackage(name))
          }
        }
        cell.addView(iconOf(name), LinearLayout.LayoutParams(look.dp(48), look.dp(48)))
        cell.addView(look.text(nameOf(name), 13f, look.ink, look.body).apply { maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END }, look.below(6))
        row.addView(cell, LinearLayout.LayoutParams(look.dp(76), LinearLayout.LayoutParams.WRAP_CONTENT))
      }
      column.addView(row, look.below(6))
    }
    return column
  }

  private fun iconOf(app: String) = ImageView(this).apply {
    runCatching { setImageDrawable(packageManager.getApplicationIcon(app)) }
    importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  private fun nameOf(app: String): String = runCatching {
    packageManager.getApplicationLabel(packageManager.getApplicationInfo(app, 0)).toString()
  }.getOrDefault("This app")

  private fun duration(minutes: Int): String = when {
    minutes == 1 -> "minute"
    minutes < 60 -> "$minutes minutes"
    minutes % 60 == 0 -> if (minutes == 60) "hour" else "${minutes / 60} hours"
    else -> "${minutes / 60}h ${minutes % 60}m"
  }

  private fun goHome() {
    if (!leaving) {
      startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
    finish()
  }

  companion object {
    const val BREAK = 5
    private const val WAIT = 15
    private const val RULE = "rule"
    private const val NAME = "name"
    private const val TARGET = "target"
    private const val LIMIT = "limit"
    private const val STRICT = "strict"
    private const val UNTIL = "until"
    private const val APP = "app"
    private const val FEED = "feed"
    private const val ALLOWED = "allowed"

    fun intent(context: Context, verdict: Verdict, app: String, feed: Feed?): Intent =
      Intent(context, BlockActivity::class.java)
        .putExtra(RULE, verdict.rule.id)
        .putExtra(NAME, verdict.rule.name)
        .putExtra(TARGET, verdict.rule.target.name)
        .putExtra(LIMIT, verdict.rule.limitMinutes ?: 0)
        .putExtra(STRICT, verdict.rule.strict)
        .putExtra(UNTIL, verdict.until)
        .putExtra(APP, app)
        .putExtra(FEED, feed?.label)
        .putStringArrayListExtra(ALLOWED, ArrayList(verdict.allowed))
  }
}

/** The app's colours and fonts for the one screen that is not drawn by React. */
private class Look(private val context: Context) {
  private val dark =
    context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
  val background = context.getColor(R.color.guard_background)
  val ink = Color.parseColor(if (dark) "#e8efec" else "#13211c")
  val soft = Color.parseColor(if (dark) "#96a8a1" else "#586a63")
  private val primary = Color.parseColor(if (dark) "#3dbd96" else "#0b6b52")
  private val onPrimary = Color.parseColor(if (dark) "#04211a" else "#ffffff")
  private val quiet = Color.parseColor(if (dark) "#22302b" else "#e4ece8")

  val heading: Typeface = font("FamiljenGrotesk_700Bold", Typeface.DEFAULT_BOLD)
  val body: Typeface = font("Figtree_400Regular", Typeface.DEFAULT)
  private val strong: Typeface = font("Figtree_600SemiBold", Typeface.DEFAULT_BOLD)

  private fun font(name: String, fallback: Typeface) =
    runCatching { Typeface.createFromAsset(context.assets, "fonts/$name.ttf") }.getOrDefault(fallback)

  fun dp(value: Int) = (value * context.resources.displayMetrics.density).toInt()

  fun text(value: String, size: Float, color: Int, face: Typeface) = TextView(context).apply {
    text = value
    setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
    setTextColor(color)
    typeface = face
    gravity = Gravity.CENTER
  }

  fun button(label: String, main: Boolean, onClick: () -> Unit) = Button(context).apply {
    text = label
    isAllCaps = false
    stateListAnimator = null
    setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
    typeface = strong
    setTextColor(if (main) onPrimary else ink)
    val shape = GradientDrawable().apply { cornerRadius = dp(12).toFloat(); setColor(if (main) primary else quiet) }
    background = RippleDrawable(ColorStateList.valueOf(Color.argb(40, 128, 128, 128)), shape, null)
    minHeight = dp(52)
    setOnClickListener { onClick() }
  }

  fun below(gap: Int) = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
    .apply { topMargin = dp(gap) }

  fun wide(gap: Int) = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
    .apply { topMargin = dp(gap) }
}
