export function getAndroidBuildGradleTemplate(
  packageId = 'com.atabaktv.launcher'
): string {
  const safePkg = packageId.trim() || 'com.atabaktv.launcher';
  return `// TIP: Modern Android Studio uses libs.versions.toml (Version Catalogs).
// Do NOT overwrite your entire app/build.gradle.kts unless Gradle asks for it.
// Just make sure your android { ... } block has minSdk = 26 and these dependencies:

android {
    namespace = "${safePkg}"
    defaultConfig {
        applicationId = "${safePkg}"
        minSdk = 26
    }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.core:core-ktx:1.15.0")
}`;
}

export function getAndroidManifestTemplate(launchAsHome = false): string {
  const homeCategories = launchAsHome
    ? `
                <category android:name="android.intent.category.HOME" />
                <category android:name="android.intent.category.DEFAULT" />`
    : '';

  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-feature android:name="android.software.leanback" android:required="false" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.QUERY_ALL_PACKAGES" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />

    <application
        android:allowBackup="true"
        android:banner="@mipmap/ic_launcher"
        android:icon="@mipmap/ic_launcher"
        android:label="Atabak tv"
        android:theme="@android:style/Theme.NoTitleBar.Fullscreen"
        android:usesCleartextTraffic="true">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTask"
            android:screenOrientation="landscape"
            android:configChanges="orientation|screenSize|keyboardHidden|keyboard">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />${homeCategories}
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`;
}

export function getMainActivityTemplate(
  liveUrl: string,
  packageId = 'com.atabaktv.launcher',
  launchAsHome = false
): string {
  const safePkg = packageId.trim() || 'com.atabaktv.launcher';
  const safeUrl = (liveUrl || '').trim();
  const backBehavior = launchAsHome
    ? `if (::webView.isInitialized && webView.canGoBack()) {
                        webView.goBack()
                    }`
    : `if (::webView.isInitialized && webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                    }`;

  return `package ${safePkg}

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.view.Gravity
import android.webkit.*
import android.widget.FrameLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream

class MainActivity : ComponentActivity() {
    private lateinit var webView: WebView
    private val launcherUrl = "${safeUrl}"

    private val requestMediaPermissions = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        if (::webView.isInitialized) {
            webView.reload()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        try {
            val root = FrameLayout(this).apply {
                setBackgroundColor(Color.parseColor("#050507"))
            }

            webView = WebView(this)
            webView.setBackgroundColor(Color.parseColor("#050507"))
            root.addView(
                webView,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            )
            setContentView(root)

            webView.settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false
                loadWithOverviewMode = true
                useWideViewPort = true
                cacheMode = WebSettings.LOAD_DEFAULT
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                }
            }

            webView.webChromeClient = WebChromeClient()
            webView.addJavascriptInterface(SolisBridge(), "SolisTVBridge")
            webView.webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    val url = request?.url ?: return null
                    if (url.host == "solis-usb.local") {
                        return try {
                            val filePath = url.getQueryParameter("path") ?: return null
                            val file = File(filePath)
                            if (!file.exists() || !file.isFile) return null
                            val ext = file.extension.lowercase()
                            val mime = when (ext) {
                                "mp4", "m4v" -> "video/mp4"
                                "webm" -> "video/webm"
                                "mov" -> "video/quicktime"
                                "mkv" -> "video/x-matroska"
                                "png" -> "image/png"
                                "webp" -> "image/webp"
                                else -> "image/jpeg"
                            }
                            val headers = mapOf("Access-Control-Allow-Origin" to "*")
                            WebResourceResponse(mime, "UTF-8", 200, "OK", headers, FileInputStream(file))
                        } catch (_: Exception) {
                            null
                        }
                    }
                    return super.shouldInterceptRequest(view, request)
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    if (request?.isForMainFrame == true) {
                        val desc = error?.description?.toString() ?: "Unknown error"
                        val html = """
                            <html><body style="background:#050507;color:#f4f4f5;font-family:sans-serif;padding:48px;">
                            <h2>Atabak tv could not load</h2>
                            <p style="color:#a1a1aa;">URL: ${'$'}{launcherUrl}</p>
                            <p style="color:#f87171;">Error: ${'$'}desc</p>
                            <p style="color:#a1a1aa;">Check TV Wi-Fi connection and make sure your GitHub Pages URL (or published URL) is accessible.</p>
                            </body></html>
                        """.trimIndent()
                        view?.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
                    }
                }
            }

            onBackPressedDispatcher.addCallback(
                this,
                object : OnBackPressedCallback(true) {
                    override fun handleOnBackPressed() {
                        ${backBehavior}
                    }
                }
            )

            webView.loadUrl(launcherUrl)
            ensureStoragePermission()
        } catch (t: Throwable) {
            showErrorScreen("Startup error: ${'$'}{t.javaClass.simpleName}\\n${'$'}{t.message ?: ""}")
        }
    }

    private fun showErrorScreen(message: String) {
        val tv = TextView(this).apply {
            text = "Atabak tv\\n\\n${'$'}message"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#050507"))
            textSize = 18f
            gravity = Gravity.CENTER
            setPadding(64, 64, 64, 64)
        }
        setContentView(tv)
    }

    private fun ensureStoragePermission() {
        try {
            val perms = if (Build.VERSION.SDK_INT >= 33) {
                arrayOf(Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO)
            } else {
                arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE)
            }
            val missing = perms.filter {
                ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
            }
            if (missing.isNotEmpty()) {
                requestMediaPermissions.launch(missing.toTypedArray())
            }
        } catch (_: Throwable) {
            // Safe fallback on TV boxes without runtime permission dialog support
        }
    }

    private fun drawableToBase64(drawable: Drawable): String {
        val size = 96
        val bitmap = if (drawable is BitmapDrawable && drawable.bitmap != null) {
            Bitmap.createScaledBitmap(drawable.bitmap, size, size, true)
        } else {
            val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bmp)
            drawable.setBounds(0, 0, size, size)
            drawable.draw(canvas)
            bmp
        }
        val out = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.PNG, 90, out)
        val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        return "data:image/png;base64,$b64"
    }

    inner class SolisBridge {
        @JavascriptInterface
        fun getInstalledApps(): String {
            return try {
                val pm = packageManager
                val seen = HashSet<String>()
                val results = JSONArray()

                val intents = listOf(
                    Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER),
                    Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
                )

                intents.forEachIndexed { idx, intent ->
                    val resolved = pm.queryIntentActivities(intent, 0)
                    for (info in resolved) {
                        val pkg = info.activityInfo.packageName
                        if (pkg == packageName || !seen.add(pkg)) continue
                        val obj = JSONObject()
                        obj.put("title", info.loadLabel(pm).toString())
                        obj.put("packageName", pkg)
                        obj.put("isLeanback", idx == 0)
                        try {
                            obj.put("iconDataUrl", drawableToBase64(info.loadIcon(pm)))
                        } catch (_: Exception) {}
                        results.put(obj)
                    }
                }
                results.toString()
            } catch (_: Throwable) {
                "[]"
            }
        }

        @JavascriptInterface
        fun launchApp(packageName: String): Boolean {
            return try {
                val intent = packageManager.getLeanbackLaunchIntentForPackage(packageName)
                    ?: packageManager.getLaunchIntentForPackage(packageName)
                if (intent != null) {
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(intent)
                    true
                } else {
                    false
                }
            } catch (_: Throwable) {
                false
            }
        }

        @JavascriptInterface
        fun listUsbMedia(): String {
            return try {
                val results = JSONArray()
                val storageRoot = File("/storage")
                val mounts = storageRoot.listFiles()?.filter {
                    it.isDirectory && it.name != "emulated" && it.name != "self"
                } ?: emptyList()

                val exts = setOf("jpg", "jpeg", "png", "webp", "mp4", "webm", "mov", "mkv")
                mounts.forEach { drive ->
                    drive.walkTopDown().maxDepth(4).forEach { file ->
                        if (file.isFile && file.extension.lowercase() in exts) {
                            val isVid = file.extension.lowercase() in setOf("mp4", "webm", "mov", "mkv")
                            val obj = JSONObject()
                            obj.put("name", file.name)
                            obj.put("path", file.absolutePath)
                            obj.put("url", "https://solis-usb.local/media?path=" + Uri.encode(file.absolutePath))
                            obj.put("mediaType", if (isVid) "video" else "image")
                            obj.put("sizeBytes", file.length())
                            results.put(obj)
                        }
                    }
                }
                results.toString()
            } catch (_: Throwable) {
                "[]"
            }
        }
    }
}`;
}
