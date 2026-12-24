package com.musacmyk.kuasin.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.musacmyk.kuasin.Pilihan
import com.musacmyk.kuasin.R

/** Warna yang sama dengan web/kuasin.css. */
class Warna(val dasar: Color, val bidang: Color, val tinta: Color, val redup: Color, val garis: Color, val hero: Color, val bahaya: Color) {
    val kuning = Color(0xFFF5B301)
    val diKuning = Color(0xFF15191F)
}

private val Terang = Warna(Color.White, Color(0xFFF2F4F2), Color(0xFF15191F), Color(0xFF59616A), Color(0xFFE1E4E1), Color(0xFF15191F), Color(0xFFB3261E))
private val Gelap = Warna(Color(0xFF101317), Color(0xFF1C2126), Color(0xFFF3F4F2), Color(0xFFA7AEB6), Color(0xFF2C3239), Color(0xFF1C2126), Color(0xFFFFB4AB))

val LocalWarna = staticCompositionLocalOf { Terang }

val Jakarta = FontFamily(
    Font(R.font.jakarta_medium, FontWeight.Medium),
    Font(R.font.jakarta_bold, FontWeight.Bold),
    Font(R.font.jakarta_extrabold, FontWeight.ExtraBold),
)

private fun gaya(ukuran: Int, tebal: FontWeight = FontWeight.Medium, baris: Int = ukuran + 6, rapat: Double = 0.0) =
    TextStyle(fontFamily = Jakarta, fontSize = ukuran.sp, fontWeight = tebal, lineHeight = baris.sp, letterSpacing = rapat.em)

private val Huruf = Typography(
    headlineLarge = gaya(30, FontWeight.ExtraBold, 36, -0.03),
    titleLarge = gaya(20, FontWeight.ExtraBold, 26, -0.02),
    titleMedium = gaya(17, FontWeight.Bold, 24, -0.01),
    bodyLarge = gaya(15, baris = 22),
    bodyMedium = gaya(14, baris = 21),
    bodySmall = gaya(12, baris = 17),
    labelLarge = gaya(14, FontWeight.Bold, 20),
    labelMedium = gaya(13, FontWeight.Bold, 18),
)

@Composable
fun gelapSekarang(): Boolean = when (Pilihan.tema) {
    Pilihan.TERANG -> false
    Pilihan.GELAP -> true
    else -> isSystemInDarkTheme()
}

@Composable
fun TemaKuasin(isi: @Composable () -> Unit) {
    val gelap = gelapSekarang()
    val w = if (gelap) Gelap else Terang
    val skema = if (gelap) darkColorScheme(
        primary = w.kuning, onPrimary = w.diKuning, background = w.dasar, onBackground = w.tinta, surface = w.dasar, onSurface = w.tinta,
        surfaceVariant = w.bidang, onSurfaceVariant = w.redup, outline = w.garis, outlineVariant = w.garis, surfaceContainerLow = w.dasar, error = w.bahaya,
    ) else lightColorScheme(
        primary = w.kuning, onPrimary = w.diKuning, background = w.dasar, onBackground = w.tinta, surface = w.dasar, onSurface = w.tinta,
        surfaceVariant = w.bidang, onSurfaceVariant = w.redup, outline = w.garis, outlineVariant = w.garis, surfaceContainerLow = w.dasar, error = w.bahaya,
    )
    MaterialTheme(colorScheme = skema, typography = Huruf) {
        CompositionLocalProvider(LocalWarna provides w, LocalContentColor provides w.tinta, content = isi)
    }
}
