package com.musacmyk.kuasin.standar

import android.content.ClipData
import android.content.Context
import android.content.Intent
import androidx.core.content.FileProvider
import com.musacmyk.kuasin.t
import java.io.File

/** Meneruskan Kuasin ke teman: APK yang terpasang, atau link yang mengunduh versi terbaru. */
object Bagikan {
    /** Alamatnya sama di setiap rilis (APK arm64 juga diunggah dengan nama tetap ini). */
    const val LINK = "${StandarConfig.REPO_URL}/releases/latest/download/Kuasin.apk"

    private fun folder(context: Context) = File(context.cacheDir, "bagikan")
    private fun terpasang(context: Context) = File(context.applicationInfo.sourceDir)
    fun ukuran(context: Context): Long = terpasang(context).length()

    /** Lambat: panggil di luar thread utama. */
    fun siapkan(context: Context, versi: String): File {
        val asal = terpasang(context)
        val tujuan = File(folder(context), "Kuasin-$versi.apk")
        if (tujuan.length() == asal.length()) return tujuan
        folder(context).deleteRecursively()
        folder(context).mkdirs()
        val bagian = File(folder(context), "salin.part")
        asal.copyTo(bagian, overwrite = true)
        check(bagian.renameTo(tujuan)) { "rename" }
        return tujuan
    }

    fun kirimApk(context: Context, apk: File) {
        val alamat = FileProvider.getUriForFile(context, "${context.packageName}.files", apk)
        val kirim = Intent(Intent.ACTION_SEND).apply {
            type = "application/vnd.android.package-archive"
            putExtra(Intent.EXTRA_STREAM, alamat)
            clipData = ClipData.newRawUri(apk.name, alamat)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(kirim, t("Kirim aplikasi Kuasin")))
    }

    fun kirimLink(context: Context) {
        val teks = t("Kuasin, penyunting foto gratis tanpa iklan (Android 8 ke atas).") + "\n\n" +
            t("Ketuk untuk mengunduh:") + "\n$LINK\n\n" + t("Setelah selesai, buka berkasnya lalu izinkan \"Instal dari sumber ini\".")
        val kirim = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, teks)
        context.startActivity(Intent.createChooser(kirim, t("Kirim link Kuasin")))
    }

    /** Salinannya sebesar aplikasi: dibuang sehari setelah terakhir dipakai. */
    fun clean(context: Context) {
        val terbaru = folder(context).listFiles()?.maxOfOrNull { it.lastModified() } ?: return
        if (System.currentTimeMillis() - terbaru > 86_400_000L) folder(context).deleteRecursively()
    }
}
