package com.musacmyk.kuasin

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.OpenableColumns
import androidx.exifinterface.media.ExifInterface
import java.io.File
import java.io.IOException
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

/** Foto yang siap dibuka layar sunting: salinan di cache, jadi foto asli tidak pernah tersentuh. */
class FotoMasuk(
    val berkas: File, val nama: String, val mime: String, val lokasi: DoubleArray?, val dikecilkan: Boolean,
    /** alamat asal, kalau lokasinya mungkin disembunyikan Android sampai pengguna mengizinkan */
    val lokasiTersembunyi: Uri? = null,
)

/**
 * Menyalin foto dari galeri, kamera, atau aplikasi lain. HEIC dan format lain yang tidak dikenal WebView diubah dulu, dan
 * foto yang terlalu besar untuk memori HP dikecilkan di sini, sebelum masuk ke WebView.
 */
object SiapkanFoto {
    private val DIKENAL_WEB = setOf("image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp")

    private fun folder(context: Context) = File(context.cacheDir, "masuk").apply { mkdirs() }

    /** Salinan lama tidak dibutuhkan lagi begitu proyeknya tersimpan sendiri. */
    fun bersihkan(context: Context) {
        val kemarin = System.currentTimeMillis() - 86_400_000L
        listOf("masuk", "kamera", "kirim", "salin").forEach { nama ->
            File(context.cacheDir, nama).listFiles()?.filter { it.lastModified() < kemarin }?.forEach { it.delete() }
        }
    }

    /** Lambat: panggil di luar thread utama. */
    fun dari(context: Context, uri: Uri): FotoMasuk {
        val nama = nama(context, uri)
        val salinan = File(folder(context), "foto-${System.nanoTime()}")
        val masuk = context.contentResolver.openInputStream(uri) ?: throw IOException("Berkas tidak bisa dibaca")
        masuk.use { sumber -> salinan.outputStream().use { sumber.copyTo(it, 256 * 1024) } }

        val awal = salinan.inputStream().use { ByteArray(4).also { b -> it.read(b) } }.toString(Charsets.ISO_8859_1)
        if (awal == "8BPS") return FotoMasuk(salinan, nama, "image/vnd.adobe.photoshop", null, false)
        if (awal.startsWith("{")) return FotoMasuk(salinan, nama, "application/json", null, false)

        val ukuran = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(salinan.path, ukuran)
        val exif = runCatching { ExifInterface(salinan) }.getOrNull()
        val lokasi = exif?.lokasi()
        val tersembunyi = uri.takeIf { Build.VERSION.SDK_INT >= 29 && uri.authority == "media" && lokasi == null && exif?.dariKamera() == true }
        val piksel = ukuran.outWidth.toLong() * ukuran.outHeight
        val batas = batasPiksel(memoriGb(context))
        if (ukuran.outMimeType in DIKENAL_WEB && piksel in 1..batas.toLong()) {
            return FotoMasuk(salinan, nama, ukuran.outMimeType, lokasi, false, tersembunyi)
        }

        val (gambar, kecil) = baca(salinan, ukuran, exif, batas)
        val adaTransparan = gambar.hasAlpha()
        val hasil = File(folder(context), salinan.name + "-siap")
        hasil.outputStream().use {
            gambar.compress(if (adaTransparan) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG, 97, it)
        }
        gambar.recycle()
        salinan.delete()
        return FotoMasuk(hasil, nama, if (adaTransparan) "image/png" else "image/jpeg", lokasi, kecil, tersembunyi)
    }

    /** Android membuang lokasi tanpa memberi tahu, jadi hanya foto dari kamera yang mungkin punya lokasi */
    private fun ExifInterface.dariKamera() = hasAttribute(ExifInterface.TAG_MAKE) || hasAttribute(ExifInterface.TAG_DATETIME_ORIGINAL)

    /** Lokasi yang disamarkan menjadi nol dianggap tidak ada */
    private fun ExifInterface.lokasi(): DoubleArray? = latLong?.takeIf { (a, b) -> !a.isNaN() && !b.isNaN() && (a != 0.0 || b != 0.0) }

    /** Lokasi asli setelah pengguna memberi izin ACCESS_MEDIA_LOCATION, null kalau tetap tidak boleh dibaca. */
    fun lokasiAsli(context: Context, uri: Uri): DoubleArray? {
        if (Build.VERSION.SDK_INT < 29) return null
        return runCatching {
            context.contentResolver.openInputStream(MediaStore.setRequireOriginal(uri))?.use { ExifInterface(it).lokasi() }
        }.getOrNull()
    }

    private fun baca(berkas: File, ukuran: BitmapFactory.Options, exif: ExifInterface?, batas: Int): Pair<Bitmap, Boolean> {
        if (Build.VERSION.SDK_INT >= 28) {
            var kecil = false
            val gambar = ImageDecoder.decodeBitmap(ImageDecoder.createSource(berkas)) { pembaca, info, _ ->
                val skala = min(1.0, sqrt(batas.toDouble() / (info.size.width.toLong() * info.size.height)))
                kecil = skala < 1
                if (kecil) pembaca.setTargetSize(max(1, (info.size.width * skala).toInt()), max(1, (info.size.height * skala).toInt()))
                pembaca.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            }
            return gambar to kecil
        }
        // Android 8: arah foto harus diputar sendiri
        if (ukuran.outWidth <= 0) throw IOException("Format foto tidak dikenal")
        val piksel = ukuran.outWidth.toLong() * ukuran.outHeight
        var contoh = 1
        while (piksel / (contoh.toLong() * contoh) > batas.toLong() * 4) contoh *= 2
        val mentah = BitmapFactory.decodeFile(berkas.path, BitmapFactory.Options().apply { inSampleSize = contoh })
            ?: throw IOException("Format foto tidak dikenal")
        val skala = min(1.0, sqrt(batas.toDouble() / (mentah.width.toLong() * mentah.height))).toFloat()
        val arah = Matrix().apply {
            postScale(skala, skala)
            if (exif?.isFlipped == true) postScale(-1f, 1f)
            postRotate((exif?.rotationDegrees ?: 0).toFloat())
        }
        val gambar = Bitmap.createBitmap(mentah, 0, 0, mentah.width, mentah.height, arah, true)
        if (gambar !== mentah) mentah.recycle()
        return gambar to (contoh > 1 || skala < 1f)
    }

    private fun nama(context: Context, uri: Uri): String {
        val dariPenyedia = runCatching {
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
                if (it.moveToFirst()) it.getString(0) else null
            }
        }.getOrNull()
        val nama = dariPenyedia ?: uri.lastPathSegment?.substringAfterLast('/') ?: "Foto"
        // Pemilih foto Android memberi nomor saja, mis. "1000012345.jpg"
        return if (nama.substringBeforeLast('.').all { it.isDigit() }) t("Foto") else nama
    }

    /** Gambar kecil untuk daftar proyek. */
    fun kecil(berkas: File, sisi: Int): Bitmap? {
        val ukuran = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(berkas.path, ukuran)
        if (ukuran.outWidth <= 0) return null
        val contoh = max(1, (min(ukuran.outWidth, ukuran.outHeight) / sisi.toFloat()).roundToInt())
        return BitmapFactory.decodeFile(berkas.path, BitmapFactory.Options().apply { inSampleSize = contoh })
    }
}
