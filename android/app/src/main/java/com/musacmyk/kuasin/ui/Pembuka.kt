package com.musacmyk.kuasin.ui

import android.provider.Settings
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathMeasure
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.musacmyk.kuasin.standar.StandarConfig
import com.musacmyk.kuasin.t

/** Sama dengan latar ikon aplikasi (res/drawable/ic_launcher_background.xml) */
val HijauKuasin = listOf(Color(0xFF17706A), Color(0xFF0B4748))

private fun jalur(teks: String): Path = PathParser().parsePathString(teks).toPath()

/** Kuas menyapu garis kuning, lalu nama aplikasi. Satu setengah detik, dan ketukan di mana saja melewatinya. */
@Composable
fun Pembuka(selesai: () -> Unit) {
    val context = LocalContext.current
    val sapuan = remember { Animatable(0f) }
    val nama = remember { Animatable(0f) }
    val garis = remember { jalur("M22,77C34,82 50,80 60,74C68,69 76,70 82,75") }
    val gagang = remember { jalur("M44.5,6C44.5,2 55.5,2 55.5,6L57,40H43z") }
    val cincin = remember { jalur("M43.5,39H56.5A2,2 0 0,1 58.5,41V48.5A2,2 0 0,1 56.5,50.5H43.5A2,2 0 0,1 41.5,48.5V41A2,2 0 0,1 43.5,39z") }
    val bulu = remember { jalur("M41.5,50.5H58.5C61.5,60 59.5,70 47,80C47.5,74 40,70 39.5,60C39.4,56 40.5,53 41.5,50.5z") }
    val ukur = remember { PathMeasure().apply { setPath(garis, false) } }
    val bagian = remember { Path() }

    LaunchedEffect(Unit) {
        // Animasi dimatikan di pengaturan HP: langsung ke layar utama
        if (Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f) {
            selesai()
            return@LaunchedEffect
        }
        sapuan.animateTo(1f, tween(850, 120, CubicBezierEasing(0.5f, 0f, 0.2f, 1f)))
        nama.animateTo(1f, tween(260))
        kotlinx.coroutines.delay(320)
        selesai()
    }
    Box(
        Modifier.fillMaxSize().background(Brush.verticalGradient(HijauKuasin))
            .semantics { contentDescription = t("Membuka Kuasin, ketuk untuk melewati") }
            .clickable(remember { MutableInteractionSource() }, null, onClick = selesai),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Canvas(Modifier.size(168.dp)) {
                scale(size.width / 100f, size.height / 100f, androidx.compose.ui.geometry.Offset.Zero) {
                    bagian.reset()
                    ukur.getSegment(0f, ukur.length * sapuan.value, bagian, true)
                    drawPath(bagian, Color(0xFFF5B301), style = Stroke(8.5f, cap = StrokeCap.Round))
                    // Kuas mengikuti ujung garis, lalu naik ke tempatnya di ikon
                    val ujung = ukur.getPosition(ukur.length * sapuan.value)
                    val akhir = ((sapuan.value - 0.82f) / 0.18f).coerceIn(0f, 1f)
                    val dx = (ujung.x - 33f) * (1 - akhir)
                    val dy = (ujung.y - 72f) * (1 - akhir)
                    translate(dx, dy) {
                        rotate(40f, androidx.compose.ui.geometry.Offset(50f, 50f)) {
                            drawPath(gagang, Color.White)
                            drawPath(cincin, Color(0xFF15191F))
                            drawPath(bulu, Color(0xFFF5B301))
                        }
                    }
                }
            }
            Text(StandarConfig.APP_NAME, Modifier.padding(top = 20.dp).alpha(nama.value), Color.White, style = MaterialTheme.typography.headlineLarge)
            Text(StandarConfig.BYLINE, Modifier.padding(top = 2.dp).alpha(nama.value * 0.8f), Color.White, style = MaterialTheme.typography.bodySmall)
        }
    }
}
