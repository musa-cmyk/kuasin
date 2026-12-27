package com.musacmyk.kuasin.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.musacmyk.kuasin.DaftarProyek
import com.musacmyk.kuasin.MainActivity
import com.musacmyk.kuasin.Pilihan
import com.musacmyk.kuasin.Proyek
import com.musacmyk.kuasin.R
import com.musacmyk.kuasin.SiapkanFoto
import com.musacmyk.kuasin.standar.Diagnostik
import com.musacmyk.kuasin.standar.Standar
import com.musacmyk.kuasin.standar.StandarConfig
import com.musacmyk.kuasin.standar.kredit
import com.musacmyk.kuasin.t
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Lembar yang sedang terbuka di atas layar utama */
enum class Lembar { BAGIKAN, KABAR, PENGATURAN, DUKUNG, TENTANG, LISENSI, LAPORAN, SEMUA }

@Composable
fun Aplikasi(induk: MainActivity) = TemaKuasin {
    val standar by Standar.state.collectAsState()
    val berhenti by Diagnostik.crashed.collectAsState()
    var lembar by remember { mutableStateOf<Lembar?>(null) }
    Box(Modifier.fillMaxSize().background(LocalWarna.current.dasar)) {
        LayarUtama(induk, standar.unread) { lembar = it }
        when {
            lembar != null -> LembarStandar(induk, lembar!!, standar, { lembar = it }) { lembar = null }
            induk.pembuka || induk.membuka -> Unit
            induk.webviewLama -> TanyaWebView(induk)
            standar.important != null -> KabarPenting(standar.important!!)
            berhenti -> TawaranLaporan { lembar = Lembar.LAPORAN }
            standar.showNudge -> AjakanDukung { lembar = Lembar.DUKUNG }
        }
        if (induk.membuka) Membuka()
        AnimatedVisibility(induk.pembuka, enter = EnterTransition.None, exit = fadeOut()) { Pembuka(induk::selesaiPembuka) }
    }
}

@Composable
private fun Membuka() {
    val w = LocalWarna.current
    Box(
        Modifier.fillMaxSize().background(w.dasar.copy(alpha = 0.86f)).clickable(enabled = false) {},
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            CircularProgressIndicator(Modifier.size(36.dp), w.kuning, 4.dp, w.garis)
            Text(t("Membuka foto"), Modifier.padding(top = 16.dp), style = MaterialTheme.typography.labelLarge)
        }
    }
}

@Composable
fun TombolIkon(nama: String, keterangan: String, saat: () -> Unit) {
    Box(Modifier.size(48.dp).clip(CircleShape).clickable(onClickLabel = null, role = Role.Button, onClick = saat), Alignment.Center) {
        Gambar(nama, keterangan)
    }
}

@Composable
private fun LayarUtama(induk: MainActivity, belumDibaca: Int, buka: (Lembar) -> Unit) {
    val w = LocalWarna.current
    val proyek by DaftarProyek.isi.collectAsState()
    Column(
        Modifier.fillMaxSize().safeDrawingPadding().padding(horizontal = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(Modifier.widthIn(max = 560.dp).weight(1f).verticalScroll(rememberScrollState())) {
            Row(Modifier.fillMaxWidth().height(56.dp).offset(x = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.offset(x = (-12).dp).size(36.dp).clip(RoundedCornerShape(11.dp)).background(Brush.verticalGradient(HijauKuasin))) {
                    // Gambar ikon peluncur punya tepi kosong selebar seperenam
                    Image(painterResource(R.drawable.ic_launcher_foreground), null, Modifier.requiredSize(54.dp).align(Alignment.Center))
                }
                Column(Modifier.offset(x = (-2).dp).weight(1f)) {
                    Text(StandarConfig.APP_NAME, style = MaterialTheme.typography.titleLarge)
                    Text(kredit(StandarConfig.BYLINE), style = MaterialTheme.typography.bodySmall, color = w.redup)
                }
                TombolIkon("bagikan", t("Bagikan aplikasi")) { buka(Lembar.BAGIKAN) }
                Box {
                    TombolIkon("lonceng", if (belumDibaca > 0) t("Info dan pembaruan, {0} belum dibaca", belumDibaca) else t("Info dan pembaruan")) { buka(Lembar.KABAR) }
                    if (belumDibaca > 0) Box(Modifier.align(Alignment.TopEnd).padding(top = 11.dp, end = 12.dp).size(10.dp).clip(CircleShape).background(w.dasar).padding(1.5.dp).clip(CircleShape).background(w.kuning))
                }
                TombolIkon("atur", t("Pengaturan")) { buka(Lembar.PENGATURAN) }
            }
            Hero(induk::dariGaleri)
            Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Pintas("kamera", t("Kamera"), induk::dariKamera)
                Pintas("tempel", t("Tempel"), induk::dariPapanKlip)
                Pintas("kosong", t("Kosong"), induk::kanvasKosong)
            }
            if (proyek.isNotEmpty()) {
                Row(Modifier.fillMaxWidth().padding(top = 16.dp).height(48.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(t("Lanjutkan"), Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
                    Text(t("Lihat semua"), Modifier.clip(RoundedCornerShape(12.dp)).clickable { buka(Lembar.SEMUA) }.padding(start = 16.dp, top = 15.dp, bottom = 15.dp),
                        color = w.redup, style = MaterialTheme.typography.labelMedium)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    proyek.take(2).forEach { KartuProyek(it, { induk.lanjutkan(it) }, { buka(Lembar.SEMUA) }) }
                    if (proyek.size == 1) Spacer(Modifier.weight(1f))
                }
            }
            Spacer(Modifier.height(16.dp))
        }
        Row(Modifier.widthIn(max = 560.dp).fillMaxWidth().height(56.dp), verticalAlignment = Alignment.CenterVertically) {
            val gelap = gelapSekarang()
            Row(Modifier.clip(RoundedCornerShape(12.dp)).clickable(onClickLabel = t("Ganti tema")) {
                Pilihan.aturTema(if (gelap) Pilihan.TERANG else Pilihan.GELAP)
                induk.terapkanTampilan()
            }.height(48.dp).padding(end = 12.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
                Gambar(if (gelap) "gelap" else "terang", null, 20.dp, w.redup)
                Text(if (gelap) t("Gelap") else t("Terang"), color = w.redup, style = MaterialTheme.typography.labelMedium)
            }
            Spacer(Modifier.weight(1f))
            Row(Modifier.clip(RoundedCornerShape(12.dp)).clickable {
                Pilihan.aturBahasa(!Pilihan.inggris)
                induk.terapkanTampilan()
            }.semantics(true) { contentDescription = if (Pilihan.inggris) "Language: English. Ganti ke Indonesia" else "Bahasa: Indonesia. Switch to English" }
                .height(48.dp).padding(start = 12.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
                Bendera(Pilihan.inggris)
                Text(if (Pilihan.inggris) "EN" else "ID", color = w.redup, style = MaterialTheme.typography.labelMedium)
            }
        }
    }
}

@Composable
private fun Hero(saat: () -> Unit) {
    val w = LocalWarna.current
    val pita = remember { PathParser().parsePathString("M340,-18C296,36 214,60 128,66C104,68 84,74 78,84C120,80 200,92 330,58L346,20Z").toPath() }
    val gores = remember { PathParser().parsePathString("M118,74C160,70 230,74 330,44").toPath() }
    val kilap = remember { PathParser().parsePathString("M150,68C206,62 270,46 330,12").toPath() }
    Box(Modifier.padding(top = 14.dp).fillMaxWidth().height(232.dp).clip(RoundedCornerShape(24.dp)).background(w.hero).clickable(role = Role.Button, onClick = saat)) {
        Canvas(Modifier.fillMaxSize()) {
            val besar = size.width / 320f
            scale(besar, besar, Offset.Zero) {
                drawPath(pita, w.kuning)
                drawPath(gores, Color(0xFF15191F), 0.35f, Stroke(1.6f))
                drawPath(kilap, Color.White, 0.45f, Stroke(1.4f))
            }
        }
        Column(Modifier.align(Alignment.BottomStart).padding(horizontal = 22.dp, vertical = 20.dp)) {
            Text(t("Buka foto"), color = Color.White, style = MaterialTheme.typography.headlineLarge)
            Text(t("Foto asli di galeri tidak akan berubah"), Modifier.padding(top = 4.dp), Color(0xFFB9C0C7), style = MaterialTheme.typography.bodyMedium)
        }
    }
}

@Composable
private fun RowScope.Pintas(ikon: String, nama: String, saat: () -> Unit) {
    Column(
        Modifier.weight(1f).height(80.dp).clip(RoundedCornerShape(18.dp)).background(LocalWarna.current.bidang).clickable(role = Role.Button, onClick = saat),
        Arrangement.spacedBy(7.dp, Alignment.CenterVertically), Alignment.CenterHorizontally,
    ) {
        Gambar(ikon)
        Text(nama, style = MaterialTheme.typography.labelMedium)
    }
}

/** gambar kecil proyek, dibaca ulang setiap proyeknya berubah */
@Composable
fun gambarProyek(p: Proyek): ImageBitmap? {
    val context = LocalContext.current
    return produceState<ImageBitmap?>(null, p.id, p.waktu) {
        value = withContext(Dispatchers.IO) { runCatching { SiapkanFoto.kecil(DaftarProyek.gambar(context, p.id), 360)?.asImageBitmap() }.getOrNull() }
    }.value
}

fun keterangan(p: Proyek): String =
    (if (p.layer == 1) t("1 layer") else t("{0} layer", p.layer)) + ", " + kapan(p.waktu)

/** Dalam bahasa aplikasi, bukan bahasa HP */
private fun kapan(waktu: Long): String {
    val menit = (System.currentTimeMillis() - waktu) / 60_000
    return when {
        menit < 1 -> t("baru saja")
        menit < 60 -> t("{0} menit lalu", menit)
        menit < 24 * 60 -> t("{0} jam lalu", menit / 60)
        menit < 48 * 60 -> t("kemarin")
        else -> SimpleDateFormat("d MMM yyyy", Locale.forLanguageTag(if (Pilihan.inggris) "en" else "id")).format(Date(waktu))
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun RowScope.KartuProyek(p: Proyek, saat: () -> Unit, tahan: () -> Unit) {
    val w = LocalWarna.current
    val gambar = gambarProyek(p)
    Column(Modifier.weight(1f).clip(RoundedCornerShape(16.dp, 16.dp, 6.dp, 6.dp)).combinedClickable(role = Role.Button, onClick = saat, onLongClick = tahan)) {
        Box(Modifier.fillMaxWidth().height(124.dp).clip(RoundedCornerShape(16.dp)).background(w.bidang)) {
            if (gambar != null) Image(gambar, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        }
        Text(p.nama, Modifier.padding(start = 4.dp, top = 8.dp), maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.labelMedium)
        Text(keterangan(p), Modifier.padding(start = 4.dp, bottom = 4.dp), maxLines = 1, overflow = TextOverflow.Ellipsis, color = w.redup, style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun Bendera(inggris: Boolean) {
    Canvas(Modifier.size(22.dp, 16.dp)) {
        val bulat = CornerRadius(3.dp.toPx())
        val bentuk = Path().apply { addRoundRect(RoundRect(Rect(Offset.Zero, size), bulat)) }
        clipPath(bentuk) {
            if (inggris) {
                drawRect(Color(0xFF1F3A7A))
                listOf(Offset.Zero to Offset(size.width, size.height), Offset(size.width, 0f) to Offset(0f, size.height)).forEach { (a, b) ->
                    drawLine(Color.White, a, b, 3.dp.toPx())
                    drawLine(Color(0xFFC8232C), a, b, 1.dp.toPx())
                }
                listOf(5.dp to Color.White, 3.dp to Color(0xFFC8232C)).forEach { (tebal, warna) ->
                    drawLine(warna, Offset(size.width / 2, 0f), Offset(size.width / 2, size.height), tebal.toPx())
                    drawLine(warna, Offset(0f, size.height / 2), Offset(size.width, size.height / 2), tebal.toPx())
                }
            } else {
                drawRect(Color.White)
                drawRect(Color(0xFFD3202B), size = Size(size.width, size.height / 2))
            }
        }
        drawPath(bentuk, Color(0xFFB9BEC3), style = Stroke(1.dp.toPx()))
    }
}
