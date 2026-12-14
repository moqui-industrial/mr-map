package org.moqui.mobile

import android.Manifest
import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Handler
import android.os.Looper
import android.webkit.WebView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.k2fsa.sherpa.onnx.*
import org.json.JSONObject
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.Executors
import kotlin.concurrent.thread

/** Only the local top-level page can start a single, bounded search. */
internal class ShellExtension(private val activity: MainActivity) : DefaultLifecycleObserver {
    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    @Volatile private var current: Request? = null
    private var asking = false
    private class Request(val id: Int, val reply: JavaScriptReplyProxy) {
        @Volatile var recording = true
        fun send(state: String, text: String = "") {
            reply.postMessage(JSONObject().put("id", id).put("state", state).put("text", text).toString())
        }
    }
    private val permission = activity.registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        asking = false
        val request = current ?: return@registerForActivityResult
        if (!granted) complete(request, "denied")
        else worker.execute { recognize(request) }
    }

    fun attach(view: WebView) {
        activity.lifecycle.addObserver(this)
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(view, "localVoice", setOf("http://moqui-shell.localhost")) {
            _, message, _, top, reply ->
            if (!top) return@addWebMessageListener
            val parts = message.data?.split(':') ?: return@addWebMessageListener
            val id = parts.getOrNull(1)?.toIntOrNull() ?: return@addWebMessageListener
            when (parts.first()) {
                "cancel" -> if (current?.id == id) current = null
                "finish" -> if (current?.id == id) current?.recording = false
                "start" -> {
                    val request = Request(id, reply)
                    if (asking || current != null || !activity.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) {
                        request.send("busy")
                    } else {
                        current = request
                        asking = true
                        permission.launch(Manifest.permission.RECORD_AUDIO)
                    }
                }
            }
        }
    }

    override fun onStop(owner: LifecycleOwner) {
        current?.let { complete(it, "cancelled") }
    }
    override fun onDestroy(owner: LifecycleOwner) { worker.shutdown() }

    private fun complete(request: Request, state: String, text: String = "") {
        if (current !== request) return
        current = null
        request.send(state, text)
    }

    // Record while the model loads. The queue holds at most 15 seconds of mono PCM.
    @SuppressLint("MissingPermission")
    private fun capture(request: Request, frames: LinkedBlockingQueue<FloatArray>) {
        try {
            val channel = AudioFormat.CHANNEL_IN_MONO
            val format = AudioFormat.ENCODING_PCM_16BIT
            val mic = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, 16000, channel, format,
                maxOf(16000, AudioRecord.getMinBufferSize(16000, channel, format)))
            try {
                mic.startRecording()
                check(mic.recordingState == AudioRecord.RECORDSTATE_RECORDING)
                main.post { if (current === request) request.send("listening") }
                val buffer = ShortArray(1600)
                var left = 240000
                while (current === request && request.recording && left > 0) {
                    val n = mic.read(buffer, 0, minOf(buffer.size, left))
                    check(n > 0)
                    frames.put(FloatArray(n) { buffer[it] / 32768f })
                    left -= n
                }
            } finally { mic.release() }
        } catch (_: Exception) {
            main.post { complete(request, "microphone") }
        } finally { frames.offer(FloatArray(0)) }
    }

    private fun recognize(request: Request) {
        if (current !== request) return
        val frames = LinkedBlockingQueue<FloatArray>()
        val recorder = thread(name = "Voice capture") { capture(request, frames) }
        try {
            val recognizer = OnlineRecognizer(activity.assets, OnlineRecognizerConfig(
                modelConfig = OnlineModelConfig(
                    transducer = OnlineTransducerModelConfig(encoder = "voice/encoder.int8.onnx",
                        decoder = "voice/decoder.int8.onnx", joiner = "voice/joiner.int8.onnx"),
                    tokens = "voice/tokens.txt", numThreads = 2), enableEndpoint = true))
            try {
                val stream = recognizer.createStream()
                try {
                    var text = ""
                    while (current === request) {
                        val frame = frames.take()
                        if (frame.isEmpty()) {
                            stream.acceptWaveform(FloatArray(19200), 16000)
                            stream.inputFinished()
                        } else stream.acceptWaveform(frame, 16000)
                        while (current === request && recognizer.isReady(stream)) recognizer.decode(stream)
                        val next = recognizer.getResult(stream).text.trim()
                        if (next.isNotBlank() && text != next) {
                            text = next
                            main.post { if (current === request) request.send("partial", next) }
                        }
                        if (frame.isEmpty()) break
                        if (text.isNotEmpty() && recognizer.isEndpoint(stream)) request.recording = false
                    }
                    main.post { complete(request, "done", text) }
                } finally { stream.release() }
            } finally { recognizer.release() }
        } catch (_: Exception) {
            main.post { complete(request, "failed") }
        } catch (_: LinkageError) {
            main.post { complete(request, "failed") }
        } finally {
            request.recording = false
            recorder.join()
        }
    }
}
