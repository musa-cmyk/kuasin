package com.musacmyk.kuasin

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.ComposeView
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.lifecycleScope
import com.musacmyk.kuasin.standar.Diagnostik
import com.musacmyk.kuasin.ui.Aplikasi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Satu layar Android: layar utama (Compose), dan di atasnya layar sunting (halaman web dari dalam APK). */
class MainActivity : ComponentActivity() {
    private lateinit var layarUtama: ComposeView
    private lateinit var wadahSunting: FrameLayout
    private lateinit var sunting: LayarSunting

    /** "Membuka foto" sedang berjalan */
    var membuka by mutableStateOf(false)
        private set
    var pembuka by mutableStateOf(false)
    var webviewLama by mutableStateOf(false)
        private set

    private var fotoKamera: Uri? = null
    private var setelahIzin: Pair<() -> Unit, () -> Unit>? = null
    private var untukHalaman: ((Uri?) -> Unit)? = null

    private val pilihFoto = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { alamat ->
        val halaman = untukHalaman
        untukHalaman = null
        if (halaman != null) halaman(alamat) else if (alamat != null) bukaFoto(alamat)
    }
    private val ambilFoto = registerForActivityResult(ActivityResultContracts.TakePicture()) { berhasil ->
        val alamat = fotoKamera
        if (berhasil && alamat != null) bukaFoto(alamat)
    }
    private val mintaIzin = registerForActivityResult(ActivityResultContracts.RequestPermission()) { boleh ->
        val (ya, tidak) = setelahIzin ?: return@registerForActivityResult
        setelahIzin = null
        if (boleh) ya() else tidak()
    }

    private val tombolKembali = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = sunting.kembali()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        DaftarProyek.mulai(this)
        fotoKamera = savedInstanceState?.getString("kamera")?.let(Uri::parse)
        val dariAplikasiLain = savedInstanceState == null && fotoDari(intent) != null
        pembuka = savedInstanceState == null && !dariAplikasiLain

        val dasar = FrameLayout(this)
        layarUtama = ComposeView(this).apply { setContent { Aplikasi(this@MainActivity) } }
        dasar.addView(layarUtama, MATCH_PARENT, MATCH_PARENT)
        wadahSunting = FrameLayout(this).apply { visibility = View.INVISIBLE }
        dasar.addView(wadahSunting, MATCH_PARENT, MATCH_PARENT)
        setContentView(dasar)
        // Halaman sunting tidak perlu tahu letak bilah sistem dan papan ketik: tempatnya sudah dikurangi di sini.
        ViewCompat.setOnApplyWindowInsetsListener(wadahSunting) { v, tepi ->
            val b = tepi.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsetsCompat.CONSUMED
        }
        aturBilah()

        sunting = LayarSunting(this, wadahSunting)
        onBackPressedDispatcher.addCallback(this, tombolKembali)
        webviewLama = versiWebView(this) in 1 until LayarSunting.WEBVIEW_TERENDAH
        if (!webviewLama) dasar.post { sunting.siapkan() }
        lifecycleScope.launch(Dispatchers.IO) { SiapkanFoto.bersihkan(this@MainActivity) }

        if (dariAplikasiLain) terimaFoto(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        terimaFoto(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString("kamera", fotoKamera?.toString())
    }

    override fun onStop() {
        super.onStop()
        sunting.simpanSekarang()
    }

    override fun onDestroy() {
        sunting.buang()
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (Pilihan.tema == Pilihan.IKUT) terapkanTampilan()
    }

    // ---------------------------------------------------------------- tampilan

    fun gelap(): Boolean = when (Pilihan.tema) {
        Pilihan.TERANG -> false
        Pilihan.GELAP -> true
        else -> resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    }

    fun terapkanTampilan() {
        aturBilah()
        sunting.aturTampilan()
    }

    /** Selama pembuka tampil, ikon bilah sistem putih di atas hijau. */
    fun aturBilah() {
        val gelap = gelap()
        val gaya = if (pembuka) SystemBarStyle.dark(Color.TRANSPARENT)
        else SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT) { gelap }
        enableEdgeToEdge(statusBarStyle = gaya, navigationBarStyle = gaya)
        val warna = getColor(if (gelap) R.color.bg_dark else R.color.bg_light)
        wadahSunting.setBackgroundColor(warna)
        window.setBackgroundDrawable(ColorDrawable(if (pembuka) getColor(R.color.ikon) else warna))
    }

    fun tampilkanSunting() {
        membuka = false
        selesaiPembuka()
        wadahSunting.visibility = View.VISIBLE
        // Layar utama tertutup, jadi pembaca layar tidak boleh membacanya
        layarUtama.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        tombolKembali.isEnabled = true
    }

    fun tutupSunting() {
        wadahSunting.visibility = View.INVISIBLE
        layarUtama.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_AUTO
        tombolKembali.isEnabled = false
    }

    fun selesaiPembuka() {
        if (!pembuka) return
        pembuka = false
        aturBilah()
    }

    fun gagalMembuka(pesan: String) {
        membuka = false
        if (!sunting.terbuka) Toast.makeText(this, pesan.ifBlank { t("Foto ini tidak bisa dibuka.") }, Toast.LENGTH_LONG).show()
    }

    fun suntingBerhenti() {
        membuka = false
        tutupSunting()
        Toast.makeText(this, t("Layar sunting berhenti karena memori HP penuh. Pekerjaan terakhir ada di Lanjutkan."), Toast.LENGTH_LONG).show()
        wadahSunting.post { sunting.siapkan() }
    }

    // ---------------------------------------------------------------- foto

    private fun fotoDari(intent: Intent?): Uri? = when (intent?.action) {
        Intent.ACTION_SEND -> IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)
        Intent.ACTION_VIEW, Intent.ACTION_EDIT -> intent.data
        else -> null
    }?.takeIf { it.scheme == "content" }

    private fun terimaFoto(intent: Intent) {
        fotoDari(intent)?.let(::bukaFoto)
        intent.action = Intent.ACTION_MAIN // tidak dibuka lagi saat layar dibuat ulang
    }

    fun bukaFoto(alamat: Uri) {
        if (webviewLama) return
        membuka = true
        lifecycleScope.launch {
            val foto = withContext(Dispatchers.IO) { runCatching { SiapkanFoto.dari(applicationContext, alamat) } }
            foto.onSuccess { sunting.buka(it) }.onFailure {
                Diagnostik.log("BUKA", "Foto tidak bisa dibaca: ${it.message}", it)
                gagalMembuka(t("Foto ini tidak bisa dibuka."))
            }
        }
    }

    fun dariGaleri() = pilihFoto.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))

    fun pilihUntukHalaman(hasil: (Uri?) -> Unit) {
        untukHalaman?.invoke(null)
        untukHalaman = hasil
        dariGaleri()
    }

    fun dariKamera() {
        val alamat = Simpan.berkasKamera(this)
        fotoKamera = alamat
        try {
            ambilFoto.launch(alamat)
        } catch (galat: ActivityNotFoundException) {
            Toast.makeText(this, t("Aplikasi kamera tidak ditemukan."), Toast.LENGTH_SHORT).show()
        }
    }

    fun dariPapanKlip() {
        val alamat = Simpan.gambarDiPapanKlip(this)
        if (alamat != null) bukaFoto(alamat)
        else Toast.makeText(this, t("Tidak ada gambar di papan klip."), Toast.LENGTH_SHORT).show()
    }

    fun kanvasKosong() {
        membuka = true
        sunting.kosong()
    }

    fun lanjutkan(proyek: Proyek) {
        membuka = true
        sunting.lanjutkan(proyek.id)
    }

    fun hapus(proyek: Proyek) {
        sunting.hapusProyek(proyek.id)
        lifecycleScope.launch(Dispatchers.IO) { DaftarProyek.hapus(applicationContext, proyek.id) }
    }

    /** Android 8 dan 9 meminta izin sebelum berkas boleh masuk ke galeri; yang lebih baru tidak perlu. */
    fun pastikanBolehSimpan(ya: () -> Unit, tidak: () -> Unit) {
        val izin = Manifest.permission.WRITE_EXTERNAL_STORAGE
        if (Build.VERSION.SDK_INT >= 29 || ContextCompat.checkSelfPermission(this, izin) == PackageManager.PERMISSION_GRANTED) ya()
        else {
            setelahIzin = ya to tidak
            mintaIzin.launch(izin)
        }
    }

    /** Hanya diminta kalau pengguna sendiri memilih menyertakan lokasi foto. */
    fun mintaLokasi(hasil: (Boolean) -> Unit) {
        val izin = Manifest.permission.ACCESS_MEDIA_LOCATION
        if (Build.VERSION.SDK_INT < 29 || ContextCompat.checkSelfPermission(this, izin) == PackageManager.PERMISSION_GRANTED) hasil(true)
        else {
            setelahIzin = { hasil(true) } to { hasil(false) }
            mintaIzin.launch(izin)
        }
    }

    fun perbaruiWebView() {
        val paket = "com.google.android.webview"
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$paket"))) }
            .onFailure { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$paket"))) } }
    }
}
