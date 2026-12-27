package com.musacmyk.kuasin.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.text.format.Formatter
import android.widget.Toast
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.musacmyk.kuasin.DaftarProyek
import com.musacmyk.kuasin.MainActivity
import com.musacmyk.kuasin.ModelAi
import com.musacmyk.kuasin.Pilihan
import com.musacmyk.kuasin.Proyek
import com.musacmyk.kuasin.R
import com.musacmyk.kuasin.Simpan
import com.musacmyk.kuasin.standar.Announcement
import com.musacmyk.kuasin.standar.Bagikan
import com.musacmyk.kuasin.standar.Diagnostik
import com.musacmyk.kuasin.standar.ReleaseInfo
import com.musacmyk.kuasin.standar.Standar
import com.musacmyk.kuasin.standar.StandarConfig
import com.musacmyk.kuasin.standar.StandarState
import com.musacmyk.kuasin.standar.Updater
import com.musacmyk.kuasin.standar.kredit
import com.musacmyk.kuasin.t
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

private fun Context.bukaLink(alamat: String) {
    runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(alamat))) }
        .onFailure { Toast.makeText(this, t("Tidak ada peramban di HP ini."), Toast.LENGTH_SHORT).show() }
}

private fun Context.kabari(teks: String) = Toast.makeText(this, teks, Toast.LENGTH_LONG).show()

private fun judul(lembar: Lembar) = when (lembar) {
    Lembar.BAGIKAN -> t("Bagikan Kuasin")
    Lembar.KABAR -> t("Info dan pembaruan")
    Lembar.PENGATURAN -> t("Pengaturan")
    Lembar.DUKUNG -> t("Dukung pengembang")
    Lembar.TENTANG -> t("Tentang Kuasin")
    Lembar.LISENSI -> t("Lisensi komponen")
    Lembar.LAPORAN -> t("Laporkan masalah")
    Lembar.SEMUA -> t("Semua pekerjaan")
}

/** Lembar yang dibuka dari lembar lain punya tombol kembali. */
private fun induknya(lembar: Lembar): Lembar? = when (lembar) {
    Lembar.TENTANG, Lembar.DUKUNG, Lembar.LAPORAN -> Lembar.PENGATURAN
    Lembar.LISENSI -> Lembar.TENTANG
    else -> null
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LembarStandar(induk: MainActivity, lembar: Lembar, standar: StandarState, pindah: (Lembar) -> Unit, tutup: () -> Unit) {
    val w = LocalWarna.current
    ModalBottomSheet(
        onDismissRequest = tutup,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = w.dasar,
        contentColor = w.tinta,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    ) {
        Row(Modifier.fillMaxWidth().padding(start = 20.dp, end = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            val atas = induknya(lembar)
            if (atas != null) Box(Modifier.padding(end = 4.dp)) { TombolIkon("kembali", t("Kembali")) { pindah(atas) } }
            Text(judul(lembar), Modifier.weight(1f).semantics { heading() }, style = MaterialTheme.typography.titleLarge)
            TombolIkon("tutup", t("Tutup"), tutup)
        }
        if (lembar == Lembar.LISENSI) return@ModalBottomSheet IsiLisensi()
        // Setiap lembar mulai dari atas, bukan dari letak gulir lembar sebelumnya
        val gulir = rememberScrollState()
        LaunchedEffect(lembar) { gulir.scrollTo(0) }
        Column(Modifier.fillMaxWidth().verticalScroll(gulir).padding(horizontal = 20.dp).padding(top = 8.dp, bottom = 20.dp).navigationBarsPadding()) {
            when (lembar) {
                Lembar.BAGIKAN -> IsiBagikan(standar)
                Lembar.KABAR -> IsiKabar(standar)
                Lembar.PENGATURAN -> IsiPengaturan(induk, standar, pindah)
                Lembar.DUKUNG -> IsiDukung(induk, standar)
                Lembar.TENTANG -> IsiTentang(standar, pindah)
                Lembar.LISENSI -> Unit
                Lembar.LAPORAN -> IsiLaporan()
                Lembar.SEMUA -> IsiSemua(induk, tutup)
            }
        }
    }
}

// ---------------------------------------------------------------- bagian yang dipakai bersama

@Composable
private fun TombolUtama(teks: String, modifier: Modifier = Modifier, aktif: Boolean = true, saat: () -> Unit) {
    val w = LocalWarna.current
    Box(
        modifier.fillMaxWidth().heightIn(min = 52.dp).clip(RoundedCornerShape(16.dp)).background(if (aktif) w.kuning else w.bidang)
            .clickable(enabled = aktif, role = Role.Button, onClick = saat).padding(horizontal = 16.dp, vertical = 12.dp),
        Alignment.Center,
    ) { Text(teks, color = if (aktif) w.diKuning else w.redup, textAlign = TextAlign.Center, style = MaterialTheme.typography.labelLarge) }
}

@Composable
private fun TombolKedua(teks: String, modifier: Modifier = Modifier, saat: () -> Unit) {
    val w = LocalWarna.current
    Box(
        modifier.fillMaxWidth().heightIn(min = 52.dp).clip(RoundedCornerShape(16.dp)).border(1.dp, w.garis, RoundedCornerShape(16.dp))
            .clickable(role = Role.Button, onClick = saat).padding(horizontal = 16.dp, vertical = 12.dp),
        Alignment.Center,
    ) { Text(teks, color = w.tinta, textAlign = TextAlign.Center, style = MaterialTheme.typography.labelLarge) }
}

@Composable
private fun Baris(ikon: String, nama: String, keterangan: String? = null, akhir: (@Composable () -> Unit)? = null, saat: (() -> Unit)? = null) {
    val w = LocalWarna.current
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).then(if (saat != null) Modifier.clickable(role = Role.Button, onClick = saat) else Modifier)
            .heightIn(min = 56.dp).padding(vertical = 8.dp),
        Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
    ) {
        Gambar(ikon)
        Column(Modifier.weight(1f)) {
            Text(nama, style = MaterialTheme.typography.labelLarge)
            if (keterangan != null) Text(keterangan, color = w.redup, style = MaterialTheme.typography.bodySmall)
        }
        if (akhir != null) akhir() else if (saat != null) Gambar("lanjut", null, 18.dp, w.redup)
    }
}

@Composable
private fun Kepala(teks: String) =
    Text(teks, Modifier.padding(top = 20.dp, bottom = 8.dp).semantics { heading() }, LocalWarna.current.redup, style = MaterialTheme.typography.labelMedium)

@Composable
private fun Keterangan(teks: String, modifier: Modifier = Modifier) =
    Text(teks, modifier, LocalWarna.current.redup, style = MaterialTheme.typography.bodyMedium)

/** Beberapa pilihan bersebelahan, satu yang aktif */
@Composable
private fun <T> PilihSatu(pilihan: List<Pair<T, String>>, aktif: T, saat: (T) -> Unit) {
    val w = LocalWarna.current
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(w.bidang).padding(4.dp).selectableGroup(), Arrangement.spacedBy(4.dp)) {
        pilihan.forEach { (nilai, nama) ->
            val ini = nilai == aktif
            Box(
                Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(12.dp)).background(if (ini) w.dasar else Color.Transparent)
                    .selectable(ini, role = Role.RadioButton) { saat(nilai) },
                Alignment.Center,
            ) { Text(nama, color = if (ini) w.tinta else w.redup, style = MaterialTheme.typography.labelMedium) }
        }
    }
}

// ---------------------------------------------------------------- isi lembar

@Composable
private fun ColumnScope.IsiBagikan(standar: StandarState) {
    val context = LocalContext.current
    val kerja = rememberCoroutineScope()
    var menyiapkan by remember { mutableStateOf(false) }
    val ukuran = remember { Formatter.formatShortFileSize(context, Bagikan.ukuran(context)) }
    Keterangan(t("Teman bisa memasang Kuasin tanpa Play Store. Foto, pekerjaan, dan pengaturan Anda tidak ikut terkirim."))
    Baris("aplikasi", t("Kirim aplikasinya"), if (menyiapkan) t("Menyiapkan berkas") else t("Berkas APK versi {0}, {1}. Bisa tanpa internet, misalnya lewat Bluetooth.", standar.installedVersion, ukuran)) {
        if (!menyiapkan) {
            menyiapkan = true
            kerja.launch {
                val apk = withContext(Dispatchers.IO) { runCatching { Bagikan.siapkan(context, standar.installedVersion) } }
                menyiapkan = false
                apk.mapCatching { Bagikan.kirimApk(context, it) }.onFailure {
                    Diagnostik.log("BAGIKAN", "APK tidak bisa dikirim: ${it.message}", it)
                    context.kabari(t("Berkas aplikasi belum bisa disiapkan. Kirim link saja, atau kosongkan sedikit penyimpanan HP."))
                }
            }
        }
    }
    Baris("link", t("Kirim link unduhan"), t("Ringan. Teman mengunduh versi terbaru dari GitHub.")) { runCatching { Bagikan.kirimLink(context) } }
}

@Composable
private fun ColumnScope.IsiKabar(standar: StandarState) {
    val w = LocalWarna.current
    val context = LocalContext.current
    // Yang belum dibaca tetap ditandai selama lembar ini terbuka
    val baru = remember { standar.announcements.map { it.id }.filter { it !in standar.read }.toSet() }
    LaunchedEffect(standar.announcements, standar.update) { Standar.markAllRead() }

    standar.update?.let { Pembaruan(it) } ?: Keterangan(t("Kuasin versi {0} sudah yang terbaru.", standar.installedVersion).takeIf { standar.lastChecked > 0 }
        ?: t("Kuasin versi {0}. Pembaruan belum pernah diperiksa.", standar.installedVersion))

    standar.announcements.forEach { a ->
        Column(Modifier.padding(top = 12.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(w.bidang).padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (a.id in baru) Box(Modifier.padding(end = 8.dp).size(8.dp).clip(RoundedCornerShape(4.dp)).background(w.kuning))
                Text(a.judul(), style = MaterialTheme.typography.labelLarge)
            }
            Text(a.isi(), Modifier.padding(top = 4.dp), style = MaterialTheme.typography.bodyMedium)
            Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(a.date, Modifier.weight(1f), w.redup, style = MaterialTheme.typography.bodySmall)
                if (a.url != null) TautKecil(t("Buka")) { context.bukaLink(a.url) }
            }
        }
    }
    TombolKedua(if (standar.checking) t("Memeriksa") else t("Periksa sekarang"), Modifier.padding(top = 16.dp)) { Standar.refresh(force = true) }
}

private fun Announcement.judul() = if (Pilihan.inggris) titleEn ?: title else title
private fun Announcement.isi() = if (Pilihan.inggris) bodyEn ?: body else body

@Composable
private fun TautKecil(teks: String, saat: () -> Unit) = Box(
    Modifier.clip(RoundedCornerShape(12.dp)).clickable(role = Role.Button, onClick = saat).heightIn(min = 48.dp).padding(horizontal = 12.dp),
    Alignment.Center,
) { Text(teks, style = MaterialTheme.typography.labelMedium) }

@Composable
private fun Pembaruan(rilis: ReleaseInfo) {
    val w = LocalWarna.current
    val context = LocalContext.current
    val keadaan by Updater.state.collectAsState()
    var perluIzin by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).border(1.5.dp, w.kuning, RoundedCornerShape(18.dp)).padding(16.dp)) {
        Text(t("Versi {0} tersedia", rilis.version), style = MaterialTheme.typography.titleMedium)
        if (rilis.notes.isNotBlank()) {
            var semua by remember { mutableStateOf(false) }
            Text(
                rilis.notes, Modifier.padding(top = 4.dp).clickable { semua = !semua }, w.redup,
                maxLines = if (semua) Int.MAX_VALUE else 5, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodyMedium,
            )
        }
        val s = keadaan
        when {
            s is Updater.State.Downloading -> {
                Text(t("Mengunduh {0}%", s.percent), Modifier.padding(top = 14.dp, bottom = 8.dp), style = MaterialTheme.typography.labelMedium)
                LinearProgressIndicator({ s.percent / 100f }, Modifier.fillMaxWidth(), w.kuning, w.garis)
                TombolKedua(t("Batal"), Modifier.padding(top = 12.dp)) { Updater.cancel() }
            }
            s is Updater.State.Ready -> {
                Text(
                    if (perluIzin) t("Izinkan Kuasin memasang pembaruan di layar pengaturan, lalu kembali ke sini dan ketuk Pasang.")
                    else t("Sudah diunduh. Pekerjaan dan pengaturan Anda tetap ada."),
                    Modifier.padding(top = 10.dp), style = MaterialTheme.typography.bodyMedium,
                )
                TombolUtama(t("Pasang"), Modifier.padding(top = 12.dp)) {
                    if (Updater.canInstall(context)) Updater.install(context, s.file)
                    else {
                        perluIzin = true
                        Updater.askPermission(context)
                    }
                }
            }
            else -> {
                if (s is Updater.State.Failed) Text(s.message, Modifier.padding(top = 10.dp), w.bahaya, style = MaterialTheme.typography.bodyMedium)
                val ukuran = if (rilis.size > 0) " (" + Formatter.formatShortFileSize(context, rilis.size) + ")" else ""
                TombolUtama(t("Perbarui sekarang") + ukuran, Modifier.padding(top = 12.dp)) {
                    if (rilis.downloadUrl.endsWith(".apk")) Updater.start(context, rilis) else context.bukaLink(rilis.pageUrl)
                }
                TautKecil(t("Halaman rilis")) { context.bukaLink(rilis.pageUrl) }
            }
        }
    }
}

@Composable
private fun ColumnScope.IsiPengaturan(induk: MainActivity, standar: StandarState, pindah: (Lembar) -> Unit) {
    val context = LocalContext.current
    val kerja = rememberCoroutineScope()
    Kepala(t("Tema"))
    PilihSatu(listOf(Pilihan.IKUT to t("Ikut HP"), Pilihan.TERANG to t("Terang"), Pilihan.GELAP to t("Gelap")), Pilihan.tema) {
        Pilihan.aturTema(it)
        induk.terapkanTampilan()
    }
    Kepala(t("Bahasa"))
    PilihSatu(listOf(false to "Indonesia (ID)", true to "English (EN)"), Pilihan.inggris) {
        Pilihan.aturBahasa(it)
        induk.terapkanTampilan()
    }
    Kepala(t("Model AI di HP"))
    Keterangan(t("AI berjalan di HP ini, foto tidak dikirim ke mana pun. Berkasnya diunduh sekali saat fiturnya pertama dipakai."))
    var hitung by remember { mutableIntStateOf(0) }
    ModelAi.UNDUHAN.forEach { u ->
        val ada by produceState(false, hitung) { value = withContext(Dispatchers.IO) { ModelAi.ada(context, u) } }
        val ukuran = Formatter.formatShortFileSize(context, u.ukuran)
        Baris("otak", t(u.judul), if (ada) t("Terpasang, {0}", ukuran) else t("Belum diunduh, {0}", ukuran), akhir = {
            if (ada) TautKecil(t("Hapus")) {
                kerja.launch {
                    withContext(Dispatchers.IO) { ModelAi.hapus(context, u) }
                    hitung++
                }
            }
        })
    }
    Kepala(t("Lainnya"))
    Baris("hati", t("Dukung pengembang"), t("Kuasin gratis dan tanpa iklan")) { pindah(Lembar.DUKUNG) }
    Baris("surat", t("Laporkan masalah")) { pindah(Lembar.LAPORAN) }
    Baris("info", t("Tentang Kuasin"), t("Versi {0}", standar.installedVersion)) { pindah(Lembar.TENTANG) }
}

@Composable
private fun ColumnScope.IsiDukung(induk: MainActivity, standar: StandarState) {
    val context = LocalContext.current
    val kerja = rememberCoroutineScope()
    Text(standar.donation.run { messageEn?.takeIf { Pilihan.inggris } ?: t(message) }, style = MaterialTheme.typography.bodyLarge)
    TombolUtama(t("Buka Saweria"), Modifier.padding(top = 16.dp)) {
        Standar.nudge(Standar.NudgeChoice.DUKUNG)
        context.bukaLink(standar.donation.saweria)
    }
    Image(
        painterResource(R.drawable.qr_dukung), t("Kode QR Saweria"),
        Modifier.padding(top = 20.dp).size(208.dp).clip(RoundedCornerShape(18.dp)).background(Color.White).padding(12.dp).align(Alignment.CenterHorizontally),
    )
    Keterangan(t("Atau pindai kode QR ini. Dari HP yang sama: simpan gambarnya, lalu pilih dari galeri di aplikasi pembayaran."), Modifier.padding(top = 12.dp))
    TombolKedua(t("Simpan gambar QR"), Modifier.padding(top = 12.dp)) {
        induk.pastikanBolehSimpan({
            kerja.launch {
                val hasil = withContext(Dispatchers.IO) {
                    runCatching {
                        val f = File(context.cacheDir, "qr.png")
                        context.resources.openRawResource(R.drawable.qr_dukung).use { a -> f.outputStream().use { a.copyTo(it) } }
                        Simpan.gambar(context, f, "QR Saweria Kuasin.png", "image/png", null)
                        f.delete()
                    }
                }
                context.kabari(if (hasil.isSuccess) t("Tersimpan di galeri, folder Kuasin.") else t("Gambar QR belum bisa disimpan."))
            }
        }, { context.kabari(t("Izinkan penyimpanan dulu supaya foto bisa masuk ke galeri.")) })
    }
    Keterangan(t("Semua fitur tetap terbuka, didukung atau tidak."), Modifier.padding(top = 16.dp))
}

@Composable
private fun ColumnScope.IsiTentang(standar: StandarState, pindah: (Lembar) -> Unit) {
    val context = LocalContext.current
    Text(kredit(t("Dibuat oleh {0}", "${StandarConfig.AUTHOR} · ${StandarConfig.BRAND}")), style = MaterialTheme.typography.titleMedium)
    Keterangan(t("Versi {0}", standar.installedVersion))
    Text(
        t("Kuasin menyunting foto sepenuhnya di HP. Foto tidak diunggah, tidak ada iklan, dan tidak ada pelacakan."),
        Modifier.padding(top = 12.dp), style = MaterialTheme.typography.bodyLarge,
    )
    Spacer(Modifier.height(8.dp))
    Baris("link", t("Berbasis miniPaint"), t("Mesin penyuntingnya karya ViliusL, lisensi MIT")) { context.bukaLink(StandarConfig.MINIPAINT_URL) }
    Baris("link", t("Kode sumber"), "github.com/${StandarConfig.OWNER}/${StandarConfig.REPO}") { context.bukaLink(StandarConfig.REPO_URL) }
    Baris("info", t("Lisensi GPL-3.0"), t("Bebas dipakai, dipelajari, diubah, dan dibagikan")) { context.bukaLink(StandarConfig.LICENSE_URL) }
    Baris("info", t("Ketentuan nama pembuat"), t("NOTICE: nama pembuat tetap dicantumkan di versi turunan")) { context.bukaLink(StandarConfig.NOTICE_URL) }
    Baris("info", t("Lisensi komponen"), t("Pustaka, huruf, dan model AI di dalam aplikasi")) { pindah(Lembar.LISENSI) }
    Keterangan(t("Aplikasi ini disediakan apa adanya, tanpa jaminan."), Modifier.padding(top = 12.dp))
}

/** Ribuan baris: hanya yang terlihat yang digambar. */
@Composable
private fun IsiLisensi() {
    val context = LocalContext.current
    val isi by produceState(emptyList<String>()) {
        value = withContext(Dispatchers.IO) {
            listOf("lisensi-android.txt", "web/THIRD_PARTY_LICENSES.txt", "onnxruntime.txt").flatMap { nama ->
                runCatching { context.assets.open(nama).bufferedReader().use { it.readLines() } }.getOrDefault(emptyList()) + ""
            }.chunked(20).map { it.joinToString("\n") }
        }
    }
    LazyColumn(Modifier.fillMaxWidth().padding(horizontal = 20.dp), contentPadding = PaddingValues(top = 8.dp, bottom = 32.dp)) {
        items(isi) { Text(it, style = MaterialTheme.typography.bodySmall) }
    }
}

@Composable
private fun ColumnScope.IsiLaporan() {
    val w = LocalWarna.current
    val context = LocalContext.current
    var hitung by remember { mutableIntStateOf(0) }
    val laporan by produceState("", hitung) { value = withContext(Dispatchers.IO) { Diagnostik.report() } }
    LaunchedEffect(Unit) { Diagnostik.crashHandled() }
    Keterangan(t("Catatan ini hanya ada di HP Anda. Periksa isinya, lalu kirim kalau Anda setuju. Foto tidak ikut."))
    SelectionContainer(Modifier.padding(vertical = 12.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(w.bidang).padding(14.dp)) {
        Text(laporan, style = MaterialTheme.typography.bodySmall)
    }
    TombolUtama(t("Tulis di GitHub")) { context.bukaLink(Diagnostik.issueUrl()) }
    TombolKedua(t("Bagikan laporan"), Modifier.padding(top = 10.dp)) {
        val kirim = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, laporan)
        context.startActivity(Intent.createChooser(kirim, t("Bagikan laporan")))
    }
    TombolKedua(t("Salin"), Modifier.padding(top = 10.dp)) {
        context.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Kuasin", laporan))
        context.kabari(t("Laporan disalin."))
    }
    TautKecil(t("Hapus catatan")) {
        Diagnostik.clear()
        hitung++
    }
}

@Composable
private fun ColumnScope.IsiSemua(induk: MainActivity, tutup: () -> Unit) {
    val w = LocalWarna.current
    val proyek by DaftarProyek.isi.collectAsState()
    var dihapus by remember { mutableStateOf<Proyek?>(null) }
    Keterangan(if (proyek.isEmpty()) t("Belum ada pekerjaan yang tersimpan.") else t("Tersimpan otomatis di HP ini, paling banyak 12. Yang paling lama terhapus sendiri."))
    proyek.forEach { p ->
        val gambar = gambarProyek(p)
        Row(Modifier.padding(top = 10.dp).fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Row(
                Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).clickable(role = Role.Button) { tutup(); induk.lanjutkan(p) },
                Arrangement.spacedBy(12.dp), Alignment.CenterVertically,
            ) {
                Box(Modifier.size(64.dp).clip(RoundedCornerShape(14.dp)).background(w.bidang)) {
                    if (gambar != null) Image(gambar, null, Modifier.size(64.dp), contentScale = ContentScale.Crop)
                }
                Column(Modifier.weight(1f)) {
                    Text(p.nama, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.labelLarge)
                    Text(keterangan(p), color = w.redup, style = MaterialTheme.typography.bodySmall)
                }
            }
            TombolIkon("hapus", t("Hapus {0}", p.nama)) { dihapus = p }
        }
    }
    dihapus?.let { p ->
        Tanya(
            t("Hapus pekerjaan ini?"), t("\"{0}\" beserta layernya akan hilang. Foto di galeri tidak ikut terhapus.", p.nama),
            t("Hapus") to { induk.hapus(p); dihapus = null }, t("Batal") to { dihapus = null }, saatTutup = { dihapus = null },
        )
    }
}

// ---------------------------------------------------------------- pertanyaan dan ajakan

@Composable
private fun Tanya(judul: String, isi: String, utama: Pair<String, () -> Unit>, vararg lain: Pair<String, () -> Unit>, saatTutup: () -> Unit) {
    val w = LocalWarna.current
    AlertDialog(
        onDismissRequest = saatTutup,
        containerColor = w.dasar,
        titleContentColor = w.tinta,
        textContentColor = w.redup,
        shape = RoundedCornerShape(24.dp),
        title = { Text(judul, style = MaterialTheme.typography.titleLarge) },
        text = { Text(isi, style = MaterialTheme.typography.bodyLarge) },
        confirmButton = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                TombolUtama(utama.first, saat = utama.second)
                lain.forEach { TombolKedua(it.first, saat = it.second) }
            }
        },
    )
}

@Composable
fun TanyaWebView(induk: MainActivity) = Tanya(
    t("Perbarui Android System WebView"),
    t("Layar sunting memerlukan Android System WebView versi yang lebih baru. Perbaruannya gratis dari Play Store. Setelah selesai, tutup dan buka lagi Kuasin."),
    t("Buka Play Store") to induk::perbaruiWebView, t("Tutup Kuasin") to { induk.finish() }, saatTutup = {},
)

@Composable
fun KabarPenting(kabar: Announcement) {
    val context = LocalContext.current
    if (kabar.url != null) Tanya(
        kabar.judul(), kabar.isi(), t("Buka") to { Standar.importantSeen(); context.bukaLink(kabar.url) },
        t("Tutup") to Standar::importantSeen, saatTutup = Standar::importantSeen,
    ) else Tanya(kabar.judul(), kabar.isi(), t("Mengerti") to Standar::importantSeen, saatTutup = Standar::importantSeen)
}

@Composable
fun TawaranLaporan(lihat: () -> Unit) = Tanya(
    t("Kuasin sempat berhenti"),
    t("Pekerjaan terakhir ada di Lanjutkan. Kalau berkenan, lihat laporannya dan kirim supaya bisa diperbaiki."),
    t("Lihat laporan") to lihat, t("Tidak usah") to Diagnostik::crashHandled, saatTutup = Diagnostik::crashHandled,
)

@Composable
fun AjakanDukung(dukung: () -> Unit) = Tanya(
    t("Kuasin membantu?"),
    t("Sudah 10 foto Anda selesaikan. Kuasin gratis dan tanpa iklan. Kalau berkenan, Anda bisa mendukung pengembangannya."),
    t("Dukung") to { Standar.nudge(Standar.NudgeChoice.DUKUNG); dukung() },
    t("Nanti saja") to { Standar.nudge(Standar.NudgeChoice.NANTI) },
    t("Jangan tampilkan lagi") to { Standar.nudge(Standar.NudgeChoice.JANGAN) },
    saatTutup = { Standar.nudge(Standar.NudgeChoice.NANTI) },
)
