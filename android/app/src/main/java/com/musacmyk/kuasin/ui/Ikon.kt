package com.musacmyk.kuasin.ui

import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Ikon buatan sendiri, garis 1,8 di bidang 24 x 24. Segaris dengan web/src/kuasin/ikon.js. */
object Ikon {
    private fun bulat(x: Double, y: Double, r: Double) = "M${x - r},${y}a$r,$r 0 1,0 ${2 * r},0a$r,$r 0 1,0 ${-2 * r},0z"

    private val jalur = mapOf(
        "bagikan" to bulat(18.0, 5.0, 2.6) + bulat(6.0, 12.0, 2.6) + bulat(18.0, 19.0, 2.6) + "M8.3,10.7l7.4,-4.4M8.3,13.3l7.4,4.4",
        "lonceng" to "M6,10a6,6 0 0,1 12,0c0,5 2,6.5 2,6.5H4S6,15 6,10zM10,20a2.2,2.2 0 0,0 4,0",
        "atur" to "M4,7h9M19,7h1M4,17h1M11,17h9" + bulat(16.0, 7.0, 2.6) + bulat(8.0, 17.0, 2.6),
        "kamera" to "M3.5,8h4l1.6,-2.5h5.8L16.5,8h4v11h-17z" + bulat(12.0, 13.2, 3.4),
        "tempel" to "M8,5H5.5v15.5h13V5H16M8.5,3.5h7v3.5h-7z",
        "kosong" to "M7,4.500h10a2.500,2.500 0 0,1 2.500,2.500v10a2.500,2.500 0 0,1 -2.500,2.500H7a2.500,2.500 0 0,1 -2.500,-2.500V7a2.500,2.500 0 0,1 2.500,-2.500zM12,9v6M9,12h6",
        "terang" to bulat(12.0, 12.0, 4.0) + "M12,3v2M12,19v2M3,12h2M19,12h2M5.6,5.6L7,7M17,17l1.4,1.4M18.4,5.6L17,7M7,17l-1.4,1.4",
        "gelap" to "M19,14.500A8,8 0 0,1 9.500,5a8,8 0 1,0 9.500,9.500z",
        "tutup" to "M6,6l12,12M18,6L6,18",
        "lanjut" to "M10,6l6,6 -6,6",
        "kembali" to "M15,5l-7,7 7,7",
        "hapus" to "M5,7h14M10,7V4.500h4V7M7,7l1,13h8l1,-13M10.500,11v5M13.500,11v5",
        "pakai" to "M5,12.500l4.500,4.500L19,7.500",
        "hati" to "M12,20C5,15.500 3,12 3,8.800A4.600,4.600 0 0,1 12,7.500a4.600,4.600 0 0,1 9,1.300C21,12 19,15.500 12,20z",
        "info" to bulat(12.0, 12.0, 8.5) + "M12,11v5M12,7.800v.2",
        "surat" to "M4,6h16v12H4zM4,7l8,6 8,-6",
        "otak" to "M5,19L15.500,8.500M14,4.500l.8,1.700 1.700,.8 -1.700,.8 -.8,1.700 -.8,-1.700 -1.700,-.8 1.700,-.8zM19,11.500l.6,1.400 1.400,.6 -1.400,.6 -.6,1.400 -.6,-1.400 -1.400,-.6 1.400,-.6z",
        "perbarui" to "M12,4v11M7.500,11L12,15.500 16.500,11M5,20h14",
        "aplikasi" to "M8,3h8a1.500,1.500 0 0,1 1.500,1.500v15a1.500,1.500 0 0,1 -1.500,1.500H8a1.500,1.500 0 0,1 -1.500,-1.500v-15A1.500,1.500 0 0,1 8,3zM10.500,18h3",
        "link" to "M10,14a4,4 0 0,0 5.700,0l3,-3a4,4 0 0,0 -5.700,-5.700l-1,1M14,10a4,4 0 0,0 -5.700,0l-3,3a4,4 0 0,0 5.700,5.700l1,-1",
    )
    private val jadi = HashMap<String, ImageVector>()

    fun gambar(nama: String): ImageVector = jadi.getOrPut(nama) {
        ImageVector.Builder(nama, 24.dp, 24.dp, 24f, 24f).addPath(
            pathData = addPathNodes(jalur.getValue(nama)), stroke = SolidColor(Color.Black), strokeLineWidth = 1.8f,
            strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
}

@Composable
fun Gambar(nama: String, keterangan: String? = null, ukuran: Dp = 22.dp, warna: Color = LocalContentColor.current) =
    Icon(Ikon.gambar(nama), keterangan, Modifier.size(ukuran), tint = warna)
