package org.moqui.mobile

import android.annotation.SuppressLint
import android.app.*
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.*
import android.speech.tts.TextToSpeech
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Locale
import kotlin.math.*

private const val GUIDE_ORIGIN = "http://moqui-shell.localhost"
private const val GUIDE_CHANNEL = "walking-guidance"
private const val GUIDE_NOTICE = 8244

/** A route to follow, in degrees, with its spoken steps. */
internal class GuideRoute(val lat: DoubleArray, val lon: DoubleArray, val steps: List<JSONObject>, val metres: Double) {
    // Local metres around the first point; good to well under 1 % over a day's walk.
    private val lat0 = lat[0]
    private val kx = 111320.0 * cos(lat0 * PI / 180)
    val x = DoubleArray(lat.size) { (lon[it] - lon[0]) * kx }
    val y = DoubleArray(lat.size) { (lat[it] - lat0) * 111110.0 }
    fun local(la: Double, lo: Double) = doubleArrayOf((lo - lon[0]) * kx, (la - lat0) * 111110.0)
    /** Gap to the route and distance along it, searched from `from - 30` m to `from + window` m. */
    fun progress(la: Double, lo: Double, from: Double, window: Double): DoubleArray {
        val (px, py) = local(la, lo).let { it[0] to it[1] }
        var along = 0.0; var bestGap = Double.MAX_VALUE; var bestAt = 0.0
        for (i in 1 until x.size) {
            val dx = x[i] - x[i - 1]; val dy = y[i] - y[i - 1]; val len = hypot(dx, dy)
            if (len > 0) {
                val t = (((px - x[i - 1]) * dx + (py - y[i - 1]) * dy) / (len * len)).coerceIn(0.0, 1.0)
                val gap = hypot(px - (x[i - 1] + t * dx), py - (y[i - 1] + t * dy)); val at = along + t * len
                if (at >= from - 30 && at <= from + window && gap < bestGap) { bestGap = gap; bestAt = at }
            }
            along += len
        }
        return doubleArrayOf(bestGap, bestAt)
    }
    companion object {
        fun parse(o: JSONObject): GuideRoute? {
            val line = o.optJSONArray("line") ?: return null
            if (line.length() < 2 || line.length() > 200000) return null
            val la = DoubleArray(line.length()); val lo = DoubleArray(line.length())
            for (i in 0 until line.length()) {
                val p = line.getJSONArray(i); la[i] = p.getDouble(0); lo[i] = p.getDouble(1)
                if (abs(la[i]) > 90 || abs(lo[i]) > 180) return null
            }
            val steps = o.optJSONArray("steps") ?: JSONArray()
            return GuideRoute(la, lo, (0 until min(steps.length(), 5000)).map { steps.getJSONObject(it) }, o.optDouble("metres", 0.0))
        }
    }
}

/** The private track store: the active recording as lines of JSON, and finished tracks as files. */
internal object TrackStore {
    fun dir(context: Context) = File(context.filesDir, "tracks").apply { mkdirs() }
    fun active(context: Context) = File(dir(context), "active.jsonl")
    fun state(context: Context) = File(dir(context), "active.json")
    fun status(context: Context): JSONObject {
        val file = active(context)
        val o = JSONObject().put("type", "status").put("recording", file.exists())
        if (file.exists()) {
            val st = runCatching { JSONObject(state(context).readText()) }.getOrDefault(JSONObject())
            o.put("paused", st.optBoolean("paused", true) || MapGuide.instance?.recording != true)
                .put("startedAt", st.optLong("startedAt")).put("points", file.useLines { it.count() })
        }
        restart(context)?.let { o.put("restart", it) }
        return o.put("guiding", MapGuide.instance?.route != null).put("background", background(context))
    }
    /** Location "Allow all the time": the condition to resume a recording after a phone restart. */
    fun background(context: Context) = Build.VERSION.SDK_INT < 29 ||
        (context.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED &&
            context.checkSelfPermission(android.Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED)
    /** What happened to a recording at the last phone restart: "resumed" or "paused", until the page reads it. */
    private fun restartFile(context: Context) = File(dir(context), "restart.json")
    fun restart(context: Context): String? = runCatching { JSONObject(restartFile(context).readText()).optString("state") }.getOrNull()
        ?.takeIf { it == "resumed" || it == "paused" }
    fun restart(context: Context, value: String?) {
        if (value == null) restartFile(context).delete()
        else restartFile(context).writeText(JSONObject().put("state", value).put("at", System.currentTimeMillis()).toString())
    }
    fun running(context: Context) = active(context).exists() &&
        runCatching { !JSONObject(state(context).readText()).optBoolean("paused", true) }.getOrDefault(false)
    /** Keep the points and mark the recording paused. */
    fun pause(context: Context) {
        val started = runCatching { JSONObject(state(context).readText()).optLong("startedAt") }.getOrDefault(0L)
        state(context).writeText(JSONObject().put("paused", true).put("startedAt", started).toString())
    }
    fun points(file: File): JSONArray {
        val out = JSONArray()
        file.forEachLine { line -> runCatching { out.put(JSONArray(line)) } }
        return out
    }
    fun list(context: Context): JSONArray {
        val out = JSONArray()
        dir(context).listFiles { f -> f.name.matches(Regex("\\d+\\.json")) }?.sortedByDescending { it.name }?.forEach { f ->
            runCatching {
                val o = JSONObject(f.readText())
                out.put(JSONObject().put("id", f.name.removeSuffix(".json")).put("name", o.optString("name"))
                    .put("points", o.getJSONArray("points").length()).put("metres", o.optDouble("metres")))
            }
        }
        return out
    }
    fun finish(context: Context): String? {
        val file = active(context)
        if (!file.exists()) return null
        val points = points(file)
        val st = runCatching { JSONObject(state(context).readText()) }.getOrDefault(JSONObject())
        val started = st.optLong("startedAt", System.currentTimeMillis())
        var metres = 0.0
        for (i in 1 until points.length()) {
            val a = points.getJSONArray(i - 1); val b = points.getJSONArray(i)
            if (b.optBoolean(5, false)) continue
            val r = FloatArray(1)
            Location.distanceBetween(a.getDouble(0), a.getDouble(1), b.getDouble(0), b.getDouble(1), r); metres += r[0]
        }
        if (points.length() > 0) File(dir(context), "$started.json").writeText(JSONObject().put("name", "Track")
            .put("startedAt", started).put("metres", metres).put("points", points).toString())
        file.delete(); state(context).delete()
        return if (points.length() > 0) started.toString() else null
    }
    fun read(context: Context, id: String): JSONObject? {
        if (!id.matches(Regex("\\d+"))) return null
        val f = File(dir(context), "$id.json")
        return if (f.exists()) JSONObject(f.readText()) else null
    }
    fun delete(context: Context, id: String) { if (id.matches(Regex("\\d+"))) File(dir(context), "$id.json").delete() }
}

// The page controls guidance and recording. The service owns the GPS while the map is hidden or the screen is locked.
internal object GuideControl {
    var listener: JavaScriptReplyProxy? = null
    @Volatile var visible = true
    var pending: GuideRoute? = null
    fun send(value: JSONObject) { runCatching { listener?.postMessage(value.toString()) } }
    private fun launch(activity: MainActivity, action: String) {
        try {
            activity.startForegroundService(Intent(activity, MapGuide::class.java).setAction(action))
        } catch (e: Exception) {
            android.util.Log.w("MapGuide", "Could not start: " + e.javaClass.simpleName)
            send(JSONObject().put("type", "error").put("message", "Background guidance unavailable. Keep the map open."))
        }
    }
    // Save an exported GPX file in Downloads, where file managers and other apps can open it.
    private fun export(activity: MainActivity, name: String, gpx: String): String? {
        if (gpx.isEmpty() || !gpx.startsWith("<?xml")) return null
        val file = name.replace(Regex("[^A-Za-z0-9 ._-]"), "").trim().take(60).ifEmpty { "track" } + ".gpx"
        return runCatching {
            if (Build.VERSION.SDK_INT >= 29) {
                val values = android.content.ContentValues().apply {
                    put(android.provider.MediaStore.Downloads.DISPLAY_NAME, file)
                    put(android.provider.MediaStore.Downloads.MIME_TYPE, "application/gpx+xml")
                }
                val uri = activity.contentResolver.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)!!
                activity.contentResolver.openOutputStream(uri)!!.use { it.write(gpx.toByteArray()) }
            } else File(activity.getExternalFilesDir(null), file).writeText(gpx)
            file
        }.getOrNull()
    }
    // Ask for location "Allow all the time" after the page has explained why. From Android 11 the request opens
    // the app's location setting. When Android no longer shows the request, open the app settings instead.
    private fun background(activity: MainActivity) {
        val bg = android.Manifest.permission.ACCESS_BACKGROUND_LOCATION
        val prefs = activity.getSharedPreferences("map.guide", Context.MODE_PRIVATE)
        try {
            when {
                TrackStore.background(activity) -> {}
                activity.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED ->
                    send(JSONObject().put("type", "error").put("message", "Allow precise location while using MR Map first."))
                !prefs.getBoolean("asked", false) || activity.shouldShowRequestPermissionRationale(bg) -> {
                    prefs.edit().putBoolean("asked", true).apply()
                    activity.requestPermissions(arrayOf(bg), GUIDE_NOTICE)
                }
                else -> activity.startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    android.net.Uri.fromParts("package", activity.packageName, null)))
            }
        } catch (e: Exception) {
            android.util.Log.w("MapGuide", "Background request failed: " + e.javaClass.simpleName)
            send(JSONObject().put("type", "error").put("message", "Open Android settings → Apps → MR Map → Location → Allow all the time."))
        }
    }
    fun attach(view: WebView, activity: MainActivity) {
        WebViewCompat.addWebMessageListener(view, "mapGuide", setOf(GUIDE_ORIGIN)) { _, msg, _, top, reply ->
            if (!top) return@addWebMessageListener
            listener = reply
            val data = msg.data.orEmpty()
            if (data.length > 8_000_000) return@addWebMessageListener
            val m = runCatching { JSONObject(data) }.getOrNull() ?: return@addWebMessageListener
            val service = MapGuide.instance
            when (m.optString("type")) {
                "visible" -> visible = m.optBoolean("value", true)
                "guide" -> {
                    val route = GuideRoute.parse(m.optJSONObject("route") ?: JSONObject())
                    if (route == null) send(JSONObject().put("type", "error").put("message", "Route not sent to guidance"))
                    else { pending = route; if (service != null) service.guide(route) else launch(activity, "guide") }
                }
                "stop-guide" -> { pending = null; service?.stopGuide() }
                "record" -> if (service != null) service.record(true) else launch(activity, "record")
                "pause" -> service?.record(false) ?: TrackStore.pause(activity)
                "restart-read" -> { TrackStore.restart(activity, null); send(TrackStore.status(activity)) }
                "background" -> background(activity)
                "finish" -> { service?.record(false); val id = TrackStore.finish(activity); service?.idle()
                    send(JSONObject().put("type", "finished").put("id", id ?: JSONObject.NULL)) }
                "status" -> send(TrackStore.status(activity))
                "tracks" -> send(JSONObject().put("type", "tracks").put("tracks", TrackStore.list(activity)))
                "track" -> send(JSONObject().put("type", "track").put("id", m.optString("id"))
                    .put("track", TrackStore.read(activity, m.optString("id")) ?: JSONObject.NULL))
                "active" -> send(JSONObject().put("type", "active").put("points",
                    if (TrackStore.active(activity).exists()) TrackStore.points(TrackStore.active(activity)) else JSONArray()))
                "export" -> send(JSONObject().put("type", "exported").put("name", export(activity, m.optString("name"), m.optString("gpx"))
                    ?: JSONObject.NULL))
                "delete" -> { TrackStore.delete(activity, m.optString("id"))
                    send(JSONObject().put("type", "tracks").put("tracks", TrackStore.list(activity))) }
            }
        }
    }
}

class MapGuide : Service(), LocationListener, TextToSpeech.OnInitListener {
    companion object { @Volatile var instance: MapGuide? = null }
    @Volatile internal var route: GuideRoute? = null
    @Volatile var recording = false
    private var speech: TextToSpeech? = null
    private var speechReady = false
    private var lock: PowerManager.WakeLock? = null
    private var along = 0.0
    private var misses = 0
    private var off = false
    private var lastWarning = 0L
    private var cursor = 1
    private var warned = -1
    private var last: Location? = null
    private val notifications get() = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
    override fun onBind(intent: Intent?) = null

    private fun notice(text: String): Notification {
        val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        val open = PendingIntent.getActivity(this, GUIDE_NOTICE, Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP), flags)
        val stop = PendingIntent.getService(this, GUIDE_NOTICE, Intent(this, MapGuide::class.java).setAction("stop"), flags)
        return Notification.Builder(this, GUIDE_CHANNEL)
            .setContentTitle(if (route != null) "Walking guidance" else "Recording track")
            .setContentText(text).setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true)
            .addAction(Notification.Action.Builder(null, "Stop", stop).build()).build()
    }

    @SuppressLint("MissingPermission", "WakelockTimeout")
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == "stop") { route = null; record(false); idle(); return START_NOT_STICKY }
        instance = this
        notifications.createNotificationChannel(NotificationChannel(GUIDE_CHANNEL, "Walking guidance", NotificationManager.IMPORTANCE_LOW))
        val first = notice("Waiting for GPS…")
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(GUIDE_NOTICE, first, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
            else startForeground(GUIDE_NOTICE, first)
        } catch (e: Exception) {
            android.util.Log.w("MapGuide", "Foreground refused: " + e.javaClass.simpleName)
            if (intent?.action == "boot") MapBoot.paused(this)
            stopSelf(); return START_NOT_STICKY
        }
        if (speech == null) speech = TextToSpeech(this, this)
        if (lock == null) lock = (getSystemService(POWER_SERVICE) as PowerManager)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Map:Guide").apply { acquire(12 * 60 * 60 * 1000L) }
        try {
            (getSystemService(LOCATION_SERVICE) as LocationManager)
                .requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, this, Looper.getMainLooper())
        } catch (e: Exception) {
            android.util.Log.w("MapGuide", "GPS unavailable: " + e.javaClass.simpleName)
            GuideControl.send(JSONObject().put("type", "error").put("message", "GPS unavailable for background guidance."))
        }
        when (intent?.action) {
            "guide" -> GuideControl.pending?.let { guide(it) }
            "record" -> record(true)
            "boot" -> { record(true); TrackStore.restart(this, "resumed")
                notifications.notify(GUIDE_NOTICE, notice("Recording resumed after the phone restarted")) }
            // Restarted by Android after the process was stopped: continue an unpaused recording.
            null -> if (TrackStore.active(this).exists() && runCatching {
                    !JSONObject(TrackStore.state(this).readText()).optBoolean("paused", true) }.getOrDefault(false)) record(true)
        }
        return START_STICKY
    }

    internal fun guide(next: GuideRoute) {
        route = next; along = 0.0; misses = 0; off = false; cursor = 1; warned = -1
        android.util.Log.i("MapGuide", "Guidance started, ${next.lat.size} points")
        notifications.notify(GUIDE_NOTICE, notice("Guidance on"))
    }
    fun stopGuide() { route = null; android.util.Log.i("MapGuide", "Guidance stopped"); idle() }
    fun record(on: Boolean) {
        val state = TrackStore.state(this)
        val started = runCatching { JSONObject(state.readText()).optLong("startedAt") }.getOrDefault(0L)
            .takeIf { it > 0 && TrackStore.active(this).exists() } ?: System.currentTimeMillis()
        recording = on
        if (on || TrackStore.active(this).exists()) {
            if (on && !TrackStore.active(this).exists()) TrackStore.active(this).createNewFile()
            state.writeText(JSONObject().put("startedAt", started).put("paused", !on).toString())
            gapNext = true
        }
        android.util.Log.i("MapGuide", if (on) "Recording" else "Recording paused")
        GuideControl.send(TrackStore.status(this))
    }
    private var gapNext = true
    /** Stop the service when there is nothing left to do. */
    fun idle() {
        if (route != null || recording) return
        (getSystemService(LOCATION_SERVICE) as LocationManager).removeUpdates(this)
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onInit(status: Int) {
        speechReady = status == TextToSpeech.SUCCESS && speech?.setLanguage(Locale.US)?.let { it >= 0 } == true
    }
    private fun alert(text: String, pattern: LongArray) {
        val vibrator = if (Build.VERSION.SDK_INT >= 31) (getSystemService(VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
            else @Suppress("DEPRECATION") (getSystemService(VIBRATOR_SERVICE) as Vibrator)
        runCatching { vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1)) }
        if (speechReady) speech?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "guide")
        else runCatching { ToneGenerator(AudioManager.STREAM_NOTIFICATION, 90).startTone(ToneGenerator.TONE_PROP_BEEP2, 400) }
        android.util.Log.i("MapGuide", "Cue: $text")
    }

    override fun onLocationChanged(fix: Location) {
        val previous = last
        last = fix
        if (recording) {
            runCatching {
                TrackStore.active(this).appendText(JSONArray().put(fix.latitude).put(fix.longitude)
                    .put(if (fix.hasAltitude()) fix.altitude else JSONObject.NULL).put(fix.accuracy.toDouble())
                    .put(fix.time).put(gapNext).toString() + "\n")
                gapNext = false
            }
        }
        val r = route
        val update = JSONObject().put("type", "fix").put("lat", fix.latitude).put("lon", fix.longitude)
            .put("accuracy", fix.accuracy.toDouble()).put("time", fix.time)
        if (r != null && fix.accuracy <= 30) {
            val (gap, at) = r.progress(fix.latitude, fix.longitude, along, min(150.0, max(80.0, r.metres * .4))).let { it[0] to it[1] }
            val speak = !GuideControl.visible
            if (gap > max(25.0, fix.accuracy * 1.5)) {
                misses++
                if (misses >= 3 && (!off || System.currentTimeMillis() - lastWarning > 60_000)) {
                    off = true; lastWarning = System.currentTimeMillis()
                    if (speak) alert("Off route. Check the map.", longArrayOf(0, 500, 250, 500, 250, 500))
                }
            } else {
                misses = 0
                if (off) { off = false; if (speak) alert("Back on route.", longArrayOf(0, 150)) }
                along = max(along, at)
                if (r.metres - along < 10 && hypot(r.local(fix.latitude, fix.longitude)[0] - r.x.last(),
                        r.local(fix.latitude, fix.longitude)[1] - r.y.last()) < 18) {
                    if (speak) alert("End of the route.", longArrayOf(0, 300, 150, 300))
                    route = null; update.put("ended", true)
                } else {
                    while (cursor < r.steps.size && r.steps[cursor].optDouble("offset") < along - 15) cursor++
                    val step = r.steps.getOrNull(cursor)
                    if (step != null) {
                        val remaining = step.optDouble("offset") - along
                        val action = step.optString("label").take(60) + street(step.optString("name"))
                        if (remaining <= 10) { cursor++; if (speak) alert("$action.", longArrayOf(0, 200, 100, 200)) }
                        else if (remaining in 40.0..55.0 && warned != cursor) {
                            warned = cursor; if (speak) alert("In ${remaining.roundToInt()} meters, ${action.lowercase()}.", longArrayOf(0, 120))
                        }
                    }
                }
            }
            update.put("gap", gap).put("along", along).put("off", off)
            notifications.notify(GUIDE_NOTICE, notice(if (off) "Off route" else "${max(0.0, r.metres - along).roundToInt()} m to go"))
        } else if (recording && previous == null) notifications.notify(GUIDE_NOTICE, notice("Recording"))
        GuideControl.send(update)
    }
    private fun street(name: String): String {
        val n = name.replace(Regex("[<>\\p{Cntrl}]"), " ").trim().take(80)
        return if (n.isEmpty() || n.matches(Regex("(?i)footway|path|pedestrian|residential|unclassified|tertiary|secondary|primary|trunk|cycleway|track|bridleway|service|living_street|unknown"))) ""
            else " onto $n"
    }
    @Deprecated("Deprecated in Java") override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
    override fun onProviderDisabled(provider: String) {
        if (route != null && !GuideControl.visible) alert("GPS is off. Guidance paused.", longArrayOf(0, 600))
    }
    override fun onProviderEnabled(provider: String) {}
    override fun onDestroy() {
        if (instance === this) instance = null
        runCatching { (getSystemService(LOCATION_SERVICE) as LocationManager).removeUpdates(this) }
        speech?.shutdown()
        lock?.let { if (it.isHeld) it.release() }
        super.onDestroy()
    }
}

/** After a phone restart, resume a recording that was on. Without background location, pause it and say so. */
class MapBoot : BroadcastReceiver() {
    companion object {
        private const val CHANNEL = "recording-restart"
        fun paused(context: Context) {
            TrackStore.pause(context)
            TrackStore.restart(context, "paused")
            android.util.Log.i("MapGuide", "Recording paused by a phone restart")
            runCatching {
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                manager.createNotificationChannel(NotificationChannel(CHANNEL, "Recording after restart", NotificationManager.IMPORTANCE_DEFAULT))
                val open = PendingIntent.getActivity(context, GUIDE_NOTICE + 1, Intent(context, MainActivity::class.java),
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
                manager.notify(GUIDE_NOTICE + 1, Notification.Builder(context, CHANNEL)
                    .setContentTitle("Recording paused by a phone restart")
                    .setContentText("Open MR Map to resume it. Your points are saved.")
                    .setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentIntent(open).setAutoCancel(true).build())
            }
        }
    }
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED || !TrackStore.running(context)) return
        if (TrackStore.background(context)) {
            try {
                context.startForegroundService(Intent(context, MapGuide::class.java).setAction("boot"))
                android.util.Log.i("MapGuide", "Resuming the recording after a phone restart")
                return
            } catch (e: Exception) {
                android.util.Log.w("MapGuide", "Could not resume after restart: " + e.javaClass.simpleName)
            }
        }
        paused(context)
    }
}
