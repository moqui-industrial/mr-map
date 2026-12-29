package org.moqui.mobile

import android.content.Intent
import android.graphics.Color
import android.view.View
import android.webkit.WebView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import org.json.JSONObject

/**
 * The map under the status bar ("mapScreen" port, main.js): while the map page is up the webview starts at the top of
 * the screen and the page keeps its own controls below the bar with the height this port gives. Another page (the
 * shell's own, a server's) asks for nothing and stays below the bar. `dark` picks the color of the clock and icons.
 */
internal class MapScreen(private val activity: MainActivity) {
    private var under = false
    private var reply: JavaScriptReplyProxy? = null
    private var told = -1

    fun attach(view: WebView) {
        val content = activity.findViewById<View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(content) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, if (under) 0 else bars.top, bars.right, bars.bottom)
            tell(if (under) bars.top else 0)
            WindowInsetsCompat.CONSUMED
        }
        WebViewCompat.addWebMessageListener(view, "mapScreen", setOf("http://moqui-shell.localhost")) { _, msg, _, top, proxy ->
            if (!top) return@addWebMessageListener
            val m = runCatching { JSONObject(msg.data.orEmpty().take(60_000)) }.getOrNull() ?: return@addWebMessageListener
            // Share: the text and its link, in Android's own share sheet.
            m.optJSONObject("share")?.let { s ->
                val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, s.optString("text").take(50_000))
                    .putExtra(Intent.EXTRA_SUBJECT, s.optString("title").take(200)).putExtra(Intent.EXTRA_TITLE, s.optString("title").take(200))
                runCatching { activity.startActivity(Intent.createChooser(send, null)) }
                return@addWebMessageListener
            }
            if (reply !== proxy) { reply = proxy; told = -1 }
            under = m.optBoolean("under")
            val dark = m.optBoolean("dark")
            WindowCompat.getInsetsController(activity.window, view).apply {
                isAppearanceLightStatusBars = !dark; isAppearanceLightNavigationBars = !dark
            }
            content.setBackgroundColor(if (dark) Color.rgb(27, 34, 37) else Color.WHITE)
            ViewCompat.requestApplyInsets(content)
        }
    }

    /** The bar's height in the page's own pixels. */
    private fun tell(top: Int) {
        if (top == told) return
        told = top
        runCatching { reply?.postMessage(JSONObject().put("top", Math.round(top / activity.resources.displayMetrics.density)).toString()) }
    }
}
