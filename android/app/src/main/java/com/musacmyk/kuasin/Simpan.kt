package com.musacmyk.kuasin

import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import androidx.exifinterface.media.ExifInterface
import com.musacmyk.kuasin.standar.Diagnostik
import java.io.File
import java.io.IOException

/** Hasil selalu berkas baru di Pictures/Kuasin. Tidak ada jalan untuk menimpa foto asli. */
object Simpan {
    const val ALBUM = "Kuasin"

    private fun penyedia(context: Context) = "${context.packageName}.files"

    /**
     * @param lokasi hanya diisi kalau pengguna memilih menyertakannya; bawaannya lokasi tidak ikut
     * @return alamat untuk dibagikan
     */
    fun gambar(context: Context, berkas: File, nama: String, mime: String, lokasi: DoubleArray?): Uri {
        if (lokasi != null) {
            runCatching {
                ExifInterface(berkas).apply {
                    setLatLong(lokasi[0], lokasi[1])
                    saveAttributes()
                }
            }.onFailure { Diagnostik.log("SIMPAN", "Lokasi tidak bisa ditulis: ${it.message}", it) }
        }
        return if (Build.VERSION.SDK_INT >= 29) {
            baru(context, MediaStore.Images.Media.EXTERNAL_CONTENT_URI, berkas, nama, mime, "${Environment.DIRECTORY_PICTURES}/$ALBUM")
        } else {
            lama(context, berkas, nama, mime, Environment.DIRECTORY_PICTURES)
        }
    }

    /** Proyek dengan layer dan PSD: ke folder unduhan, karena bukan foto. */
    fun dokumen(context: Context, berkas: File, nama: String, mime: String): Uri = if (Build.VERSION.SDK_INT >= 29) {
        baru(context, MediaStore.Downloads.EXTERNAL_CONTENT_URI, berkas, nama, mime.ifBlank { "application/octet-stream" },
            "${Environment.DIRECTORY_DOWNLOADS}/$ALBUM")
    } else {
        lama(context, berkas, nama, mime, Environment.DIRECTORY_DOWNLOADS)
    }

    private fun baru(context: Context, tempat: Uri, berkas: File, nama: String, mime: String, folder: String): Uri {
        val penyelesai = context.contentResolver
        val isi = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, nama)
            put(MediaStore.MediaColumns.MIME_TYPE, mime)
            put(MediaStore.MediaColumns.RELATIVE_PATH, folder)
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val alamat = penyelesai.insert(tempat, isi) ?: throw IOException("Galeri menolak berkas baru")
        try {
            (penyelesai.openOutputStream(alamat) ?: throw IOException("Galeri menolak berkas baru")).use { keluar ->
                berkas.inputStream().use { it.copyTo(keluar, 256 * 1024) }
            }
            penyelesai.update(alamat, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        } catch (galat: Throwable) {
            penyelesai.delete(alamat, null, null) // tidak meninggalkan foto setengah jadi
            throw galat
        }
        return alamat
    }

    @Suppress("DEPRECATION")
    private fun lama(context: Context, berkas: File, nama: String, mime: String, jenis: String): Uri {
        val folder = File(Environment.getExternalStoragePublicDirectory(jenis), ALBUM).apply { mkdirs() }
        val dasar = nama.substringBeforeLast('.')
        val akhiran = nama.substringAfterLast('.')
        var tujuan = File(folder, nama)
        var urutan = 1
        while (tujuan.exists()) tujuan = File(folder, "$dasar (${urutan++}).$akhiran")
        berkas.copyTo(tujuan)
        MediaScannerConnection.scanFile(context, arrayOf(tujuan.path), arrayOf(mime), null)
        return runCatching { FileProvider.getUriForFile(context, penyedia(context), tujuan) }.getOrDefault(Uri.fromFile(tujuan))
    }

    fun bagikan(context: Context, alamat: Uri, mime: String) {
        val kirim = Intent(Intent.ACTION_SEND).setType(mime.ifBlank { "image/*" }).putExtra(Intent.EXTRA_STREAM, alamat)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        kirim.clipData = ClipData.newRawUri(null, alamat)
        context.startActivity(Intent.createChooser(kirim, t("Bagikan foto")))
    }

    fun salin(context: Context, berkas: File) {
        val folder = File(context.cacheDir, "salin").apply { deleteRecursively(); mkdirs() }
        val gambar = File(folder, "kuasin.png")
        berkas.copyTo(gambar, overwrite = true)
        val alamat = FileProvider.getUriForFile(context, penyedia(context), gambar)
        context.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newUri(context.contentResolver, "Kuasin", alamat))
    }

    /** Alamat gambar di papan klip, null kalau isinya bukan gambar. */
    fun gambarDiPapanKlip(context: Context): Uri? {
        val isi = context.getSystemService(ClipboardManager::class.java).primaryClip ?: return null
        for (i in 0 until isi.itemCount) {
            val alamat = isi.getItemAt(i).uri ?: continue
            val mime = isi.description.takeIf { it.hasMimeType("image/*") }?.let { "image/" }
                ?: runCatching { context.contentResolver.getType(alamat) }.getOrNull()
            if (mime?.startsWith("image/") == true) return alamat
        }
        return null
    }

    fun berkasKamera(context: Context): Uri {
        val folder = File(context.cacheDir, "kamera").apply { mkdirs() }
        return FileProvider.getUriForFile(context, penyedia(context), File(folder, "${t("Foto kamera")} ${System.currentTimeMillis() / 1000}.jpg"))
    }
}
