package app.habits2027.guard

import android.graphics.Rect
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Recognises the Reels and Shorts screens inside apps that are otherwise allowed.
 *
 * Nothing here is official: these are names the apps use inside their own screens, and an update of
 * one of those apps can change them. When a feed is no longer recognised, a screen report (see
 * GuardService) shows the new names, and this file is the only place to change.
 */
enum class Feed(val id: String, val label: String, val packages: Set<String>) {
  YOUTUBE("youtube", "Shorts", setOf("com.google.android.youtube", "app.revanced.android.youtube")),
  INSTAGRAM("instagram", "Reels", setOf("com.instagram.android")),
  FACEBOOK("facebook", "Reels", setOf("com.facebook.katana"));

  /** Names of the container that fills the screen while the feed is open. */
  private fun containers(): List<String> = when (this) {
    YOUTUBE -> listOf("reel_recycler", "reel_player_page_container", "reel_watch_fragment_root")
    INSTAGRAM -> listOf("clips_viewer_view_pager", "root_clips_layout")
    FACEBOOK -> emptyList()
  }

  fun isOpen(root: AccessibilityNodeInfo): Boolean {
    val screen = Rect().also { root.getBoundsInScreen(it) }
    if (screen.isEmpty) return false
    if (this == FACEBOOK) return isFacebookOpen(root, screen)
    return containers().any { name ->
      root.findAccessibilityNodeInfosByViewId("${root.packageName}:id/$name").any { it.fills(screen) }
    }
  }

  /** Facebook hides the names of its views, so this goes by the labels it gives to screen readers. */
  private fun isFacebookOpen(root: AccessibilityNodeInfo, screen: Rect): Boolean =
    root.findAccessibilityNodeInfosByText("Reel").any { node ->
      val label = (node.contentDescription ?: "").toString()
      (label.startsWith("Reels tab details") || label.startsWith("Reel details")) && node.fills(screen) ||
        label.startsWith("Reels, tab") && node.isSelected
    }

  /** Previews inside a normal page use some of the same parts, so only a full screen counts. */
  private fun AccessibilityNodeInfo.fills(screen: Rect): Boolean {
    if (!isVisibleToUser) return false
    val box = Rect().also { getBoundsInScreen(it) }
    return box.width() >= screen.width() * 0.8 && box.height() >= screen.height() * 0.6
  }

  companion object {
    fun byId(id: String) = entries.firstOrNull { it.id == id }
    fun of(packageName: CharSequence?) = entries.firstOrNull { packageName in it.packages }
  }
}
