package com.musacmyk.kuasin

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.ConsoleMessage
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.musacmyk.kuasin.standar.Diagnostik
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/**
 * Layar sunting: halaman web dari dalam APK, dan jembatannya ke Android (lihat web/src/kuasin/jembatan.js).
 *
 * Keamanan: jembatan hanya dipasang untuk alamat ASAL, hanya kerangka utama yang dilayani, halaman lain tidak pernah
 * dimuat di sini, dan setiap permintaan ke internet dari halaman ditolak.
 */
@SuppressLint("SetJavaScriptEnabled")
class LayarSunting(private val induk: MainActivity, private val wadah: FrameLayout) {
    companion object {
        private const val ASAL = "https://${WebViewAssetLoader.DEFAULT_DOMAIN}"
        const val WEBVIEW_TERENDAH = 111
        private val MIME = mapOf(
            "html" to "text/html", "js" to "text/javascript", "mjs" to "text/javascript", "css" to "text/css",
            "json" to "application/json", "svg" to "image/svg+xml", "png" to "image/png", "woff2" to "font/woff2", "txt" to "text/plain",
        )
    }

    private val utama = Handler(Looper.getMainLooper())
    private val antreBerkas = Executors.newSingleThreadExecutor()
    private val antreAi = Executors.newSingleThreadExecutor()
    private val nomor = AtomicInteger()
    private val kiriman = ConcurrentHashMap<Int, File>() // dari halaman
    private val keluar = ConcurrentHashMap<Int, ByteArray>() // untuk halaman, sekali baca
    private val masuk = ConcurrentHashMap<Int, FotoMasuk>()
    private var web: WebView? = null
    private var siap = false
    private val menunggu = ArrayDeque<() -> Unit>()
    private var fotoIni: FotoMasuk? = null
    private var lokasiIzin: DoubleArray? = null

    private val pemuat = WebViewAssetLoader.Builder()
        .addPathHandler("/aset/") { jalur -> dariApk(jalur) }
        .addPathHandler("/masuk/") { jalur ->
            masuk[jalur.toIntOrNull() ?: -1]?.let { jawab(it.mime, it.berkas.inputStream()) } ?: tidakAda()
        }
        .addPathHandler("/keluar/") { jalur ->
            keluar.remove(jalur.toIntOrNull() ?: -1)?.let { jawab("application/octet-stream", ByteArrayInputStream(it)) } ?: tidakAda()
        }
        .build()

    val terbuka get() = wadah.visibility == View.VISIBLE

    private fun jawab(mime: String, isi: InputStream) =
        WebResourceResponse(mime, null, 200, "OK", mapOf("Cache-Control" to "no-store"), isi)

    private fun tidakAda() = WebResourceResponse("text/plain", "utf-8", 404, "Tidak ada", emptyMap(), ByteArrayInputStream(ByteArray(0)))

    private fun dariApk(jalur: String): WebResourceResponse {
        if (jalur.contains("..")) return tidakAda()
        val mime = MIME[jalur.substringAfterLast('.')] ?: "application/octet-stream"
        return try {
            WebResourceResponse(mime, if (mime.startsWith("text") || mime.contains("json")) "utf-8" else null, induk.assets.open("web/$jalur"))
        } catch (galat: IOException) {
            tidakAda()
        }
    }

    // ---------------------------------------------------------------- halaman

    /** Menyiapkan halaman lebih awal, supaya foto pertama langsung terbuka. */
    fun siapkan() {
        if (web != null || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        val baru = WebView(induk)
        baru.setBackgroundColor(Color.TRANSPARENT)
        baru.overScrollMode = View.OVER_SCROLL_NEVER
        baru.isVerticalScrollBarEnabled = false
        baru.isHorizontalScrollBarEnabled = false
        baru.isHapticFeedbackEnabled = false
        baru.setOnLongClickListener { true } // tahan = lihat foto asli, bukan memilih teks
        baru.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            useWideViewPort = true // halaman memakai dua piksel kanvas per piksel tampilan
            loadWithOverviewMode = false
            textZoom = 100
            setSupportZoom(false)
            allowFileAccess = false
            allowContentAccess = false
            blockNetworkLoads = false // permintaan diperiksa satu per satu di shouldInterceptRequest
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setGeolocationEnabled(false)
        }
        baru.webViewClient = Klien()
        baru.webChromeClient = Kerangka()
        WebViewCompat.addWebMessageListener(baru, "KuasinPesan", setOf(ASAL)) { _, pesan, asal, kerangkaUtama, balas ->
            if (kerangkaUtama && asal.toString() == ASAL) pesan.data?.let { terima(it, balas) }
        }
        wadah.addView(baru, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        web = baru
        siap = false
        baru.loadUrl("$ASAL/aset/kuasin.html?tema=${tema()}&bahasa=${if (Pilihan.inggris) "en" else "id"}&memori=${memoriGb(induk)}")
    }

    private fun tema() = if (induk.gelap()) "gelap" else "terang"

    private fun jalankan(kode: String) {
        val kerja = { web?.evaluateJavascript(kode, null); Unit }
        if (siap) kerja() else {
            menunggu.addLast(kerja)
            siapkan()
        }
    }

    fun buka(foto: FotoMasuk) {
        val n = nomor.incrementAndGet()
        masuk.clear()
        masuk[n] = foto
        fotoIni = foto
        lokasiIzin = null
        val info = JSONObject().put("lokasi", if (foto.lokasi != null) "ada" else if (foto.lokasiTersembunyi != null) "tanya" else "").put("dikecilkan", foto.dikecilkan)
        bukaDengan("Kuasin.buka('/masuk/$n',${JSONObject.quote(foto.nama)},$info)")
    }

    fun lanjutkan(id: String) {
        fotoIni = null
        bukaDengan("Kuasin.lanjutkan(${JSONObject.quote(id)}).then(ada=>{if(!ada)throw new Error('Proyek tidak ada')})")
    }

    fun kosong() {
        fotoIni = null
        bukaDengan("Kuasin.kosong()")
    }

    private fun bukaDengan(kode: String) =
        jalankan("$kode.then(()=>Kuasin.kabar('terbuka'),g=>Kuasin.kabar('gagalbuka',String(g&&g.message||g)));0")

    fun hapusProyek(id: String) = jalankan("Kuasin.hapusProyek(${JSONObject.quote(id)});0")
    fun kembali() = jalankan("Kuasin.kembali();0")
    fun aturTampilan() {
        if (web != null) jalankan("Kuasin.aturTema('${tema()}');Kuasin.aturBahasa('${if (Pilihan.inggris) "en" else "id"}');0")
    }

    /** Dipanggil saat aplikasi ditinggalkan: yang terakhir ditulis dulu. */
    fun simpanSekarang() {
        if (siap && terbuka) web?.evaluateJavascript("Kuasin.simpanSekarang();0", null)
    }

    fun buang() {
        web?.let { wadah.removeView(it); it.destroy() }
        web = null
        siap = false
        antreBerkas.shutdown()
        antreAi.shutdown()
    }

    // ---------------------------------------------------------------- jembatan

    private fun terima(teks: String, balas: JavaScriptReplyProxy) {
        val batas = teks.indexOf('\n')
        val kepala = JSONObject(if (batas < 0) teks else teks.substring(0, batas))
        val id = kepala.getInt("id")
        val isi = kepala.optJSONObject("isi") ?: JSONObject()
        fun kirim(jawaban: JSONObject) = utama.post { runCatching { balas.postMessage(jawaban.put("id", id).toString()) } }
        fun selesai(hasil: Any?) = kirim(JSONObject().put("hasil", hasil ?: JSONObject.NULL))
        fun gagal(galat: Throwable) {
            if (galat !is ModelAi.Dibatalkan) Diagnostik.log("SUNTING", "${kepala.optString("perintah")}: ${galat.message}", galat)
            kirim(JSONObject().put("galat", galat.message ?: galat.javaClass.simpleName))
        }
        fun berkas(kerja: () -> Any?) = antreBerkas.execute { runCatching(kerja).fold(::selesai, ::gagal) }

        when (kepala.getString("perintah")) {
            "info" -> selesai(JSONObject().put("versi", BuildConfig.VERSION_NAME))
            "berkas.mulai" -> berkas {
                val n = nomor.incrementAndGet()
                kiriman[n] = File(File(induk.cacheDir, "kirim").apply { mkdirs() }, "kiriman-$n").apply { writeBytes(ByteArray(0)) }
                n
            }
            "berkas.isi" -> berkas {
                val data = Base64.decode(teks.substring(batas + 1), Base64.DEFAULT)
                FileOutputStream(berkasKiriman(isi.getInt("berkas")), true).use { it.write(data) }
                true
            }
            "lokasi.minta" -> {
                val alamat = fotoIni?.lokasiTersembunyi
                if (alamat == null) selesai(false) else induk.mintaLokasi { boleh ->
                    berkas {
                        if (boleh) lokasiIzin = SiapkanFoto.lokasiAsli(induk, alamat)
                        lokasiIzin != null
                    }
                }
            }
            "simpan" -> {
                val lanjut = { berkas { simpan(isi) } }
                induk.pastikanBolehSimpan({ lanjut() }, { gagal(IOException(t("Izinkan penyimpanan dulu supaya foto bisa masuk ke galeri."))) })
            }
            "bagikan" -> {
                runCatching { Simpan.bagikan(induk, Uri.parse(isi.getString("alamat")), isi.optString("mime")) }.fold({ selesai(true) }, ::gagal)
            }
            "salin" -> berkas {
                val f = ambilKiriman(isi.getInt("berkas"))
                Simpan.salin(induk, f)
                f.delete()
            }
            "tempel" -> {
                // Papan klip hanya boleh dibaca dari layar yang sedang dipakai
                val alamat = Simpan.gambarDiPapanKlip(induk)
                berkas {
                    if (alamat == null) null else {
                        val foto = SiapkanFoto.dari(induk, alamat)
                        val n = nomor.incrementAndGet()
                        keluar[n] = foto.berkas.readBytes()
                        foto.berkas.delete()
                        JSONObject().put("data", n).put("mime", foto.mime)
                    }
                }
            }
            "model.ada" -> berkas {
                ModelAi.UNDUHAN.firstOrNull { it.nama == isi.getString("nama") }?.let { ModelAi.ada(induk, it) } ?: false
            }
            "ai.siapkan" -> antreAi.execute {
                runCatching {
                    ModelAi.siapkan(induk, isi.getString("nama")) { nilai -> kirim(JSONObject().put("kemajuan", nilai)) }
                    true
                }.fold(::selesai, ::gagal)
            }
            "ai.jalan" -> antreAi.execute {
                runCatching {
                    val mulai = System.currentTimeMillis()
                    val hasil = ModelAi.jalankan(induk, isi.getString("nama"), isi.getString("keluaran"), isi.getJSONArray("masukan"), ::ambilKiriman)
                    if (BuildConfig.DEBUG) android.util.Log.i("KuasinUji", "AI ${isi.getString("nama")} ${System.currentTimeMillis() - mulai} ms")
                    val n = nomor.incrementAndGet()
                    keluar[n] = hasil.data
                    JSONObject().put("data", n).put("jenis", hasil.jenis).put("bentuk", JSONArray(hasil.bentuk.toList()))
                }.fold(::selesai, ::gagal)
            }
            "ai.batal" -> {
                ModelAi.batalkan()
                selesai(true)
            }
            "keluar" -> {
                selesai(true)
                induk.tutupSunting()
            }
            "kabar" -> {
                kabar(isi.getString("nama"), isi)
                selesai(true)
            }
            else -> gagal(IOException("Perintah tidak dikenal"))
        }
    }

    private fun kabar(nama: String, isi: JSONObject) {
        when (nama) {
            "siap" -> {
                siap = true
                while (menunggu.isNotEmpty()) menunggu.removeFirst()()
            }
            "terbuka" -> induk.tampilkanSunting()
            "gagalbuka" -> induk.gagalMembuka(isi.optString("isi"))
            "proyekTersimpan" -> {
                val proyek = isi.getJSONObject("isi")
                antreBerkas.execute { runCatching { DaftarProyek.tersimpan(induk, proyek) } }
            }
            else -> Diagnostik.log("HALAMAN", "$nama ${isi.optString("isi")}")
        }
    }

    private fun berkasKiriman(n: Int) = kiriman[n] ?: throw IOException("Kiriman tidak ada")
    private fun ambilKiriman(n: Int) = kiriman.remove(n) ?: throw IOException("Kiriman tidak ada")

    private fun simpan(isi: JSONObject): String {
        val f = ambilKiriman(isi.getInt("berkas"))
        try {
            val nama = isi.getString("nama").replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001f]"), " ").trim().ifBlank { "Kuasin" }
            val mime = isi.optString("mime")
            val alamat = if (isi.optBoolean("dokumen")) Simpan.dokumen(induk, f, nama, mime)
            else Simpan.gambar(induk, f, nama, mime, if (isi.optBoolean("lokasi")) fotoIni?.lokasi ?: lokasiIzin else null)
            if (!isi.optBoolean("dokumen")) com.musacmyk.kuasin.standar.Standar.recordSuccess()
            return alamat.toString()
        } finally {
            f.delete()
        }
    }

    // ---------------------------------------------------------------- penjaga halaman

    private inner class Klien : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse =
            // Halaman sunting tidak punya jalan ke internet: selain isi APK, jawabannya selalu 404.
            pemuat.shouldInterceptRequest(request.url) ?: tidakAda()

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val alamat = request.url
            if (alamat.toString().startsWith("$ASAL/aset/kuasin.html")) return false
            if (alamat.scheme == "https" && request.hasGesture()) {
                runCatching { induk.startActivity(Intent(Intent.ACTION_VIEW, alamat)) }
            }
            return true
        }

        /** Memori habis atau halaman berhenti: aplikasi tetap hidup, dan pekerjaan terakhir bisa dilanjutkan. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            Diagnostik.log("SUNTING", "Halaman sunting berhenti (${if (detail.didCrash()) "galat" else "memori"})")
            if (view === web) {
                wadah.removeView(view)
                web = null
                siap = false
                menunggu.clear()
                induk.suntingBerhenti()
            }
            view.destroy()
            return true
        }
    }

    private inner class Kerangka : WebChromeClient() {
        override fun onShowFileChooser(view: WebView, hasil: ValueCallback<Array<Uri>>, pilihan: FileChooserParams): Boolean {
            induk.pilihUntukHalaman { alamat ->
                if (alamat == null) hasil.onReceiveValue(null)
                else antreBerkas.execute {
                    // Lewat pintu yang sama dengan foto lain, jadi HEIC juga bisa ditambahkan sebagai layer
                    val siap = runCatching {
                        val foto = SiapkanFoto.dari(induk, alamat)
                        val akhiran = foto.mime.substringAfter('/').replace("jpeg", "jpg")
                        val dinamai = File(foto.berkas.parentFile, foto.nama.substringBeforeLast('.').take(60) + "." + akhiran)
                        foto.berkas.renameTo(dinamai)
                        androidx.core.content.FileProvider.getUriForFile(induk, "${induk.packageName}.files", dinamai)
                    }.getOrNull()
                    utama.post { hasil.onReceiveValue(siap?.let { arrayOf(it) }) }
                }
            }
            return true
        }

        override fun onConsoleMessage(pesan: ConsoleMessage): Boolean {
            if (pesan.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                Diagnostik.log("HALAMAN", "${pesan.message()} (${pesan.sourceId().substringAfterLast('/')}:${pesan.lineNumber()})")
            }
            return BuildConfig.DEBUG.not()
        }
    }
}
