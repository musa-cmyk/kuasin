package com.musacmyk.kuasin

import ai.onnxruntime.OnnxJavaType
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import android.os.Handler
import android.os.Looper
import com.musacmyk.kuasin.standar.StandarConfig
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel
import java.security.MessageDigest

/** Berkas model yang diunduh atas izin pengguna. Ukuran dan sidik jarinya tetap, jadi isinya tidak bisa berubah diam-diam. */
data class Unduhan(val nama: String, val ukuran: Long, val sha256: String, val judul: String)

/**
 * Menjalankan model AI di HP dengan ONNX Runtime. Foto tidak pernah dikirim; internet hanya dipakai untuk mengunduh
 * berkas model dari Releases Kuasin.
 */
object ModelAi {
    val UNDUHAN = listOf(
        Unduhan("hapus-latar.bin", 44_524_544, "dfb56e2d677ff53f084f03f6a3c0e9d25c3107798d106fe0015f863915fbcf70", "Hapus latar"),
        Unduhan("hapus-objek.onnx", 29_546_882, "593eba0b7e04730f1b61c0a3cbca68d97d8d6a7ff5c6a44a7b9d7fcd880fc5ae", "Hapus objek"),
    )
    private const val ALAMAT = "${StandarConfig.REPO_URL}/releases/download/model-1/"

    /** nama di halaman sunting => berkas model, dan unduhan yang dibutuhkannya */
    private class Model(val berkas: String, val dariApk: Boolean, val unduhan: String?)
    private val MODEL = mapOf(
        "background_teliti" to Model("hapus-latar-teliti.onnx", true, "hapus-latar.bin"),
        "background_cepat" to Model("hapus-latar-cepat.onnx", true, "hapus-latar.bin"),
        "inpaint" to Model("hapus-objek.onnx", false, "hapus-objek.onnx"),
        "upscale" to Model("realesr-general-x4v3.onnx", true, null),
    )

    class Dibatalkan : Exception("Dibatalkan")

    private val utama = Handler(Looper.getMainLooper())
    private var sesi: OrtSession? = null
    private var sesiUntuk: String? = null
    @Volatile private var batal = false
    @Volatile private var jalan: OrtSession.RunOptions? = null
    private val tutupNanti = Runnable { Thread { lepaskan() }.start() }

    private fun folder(context: Context) = File(context.filesDir, "model").apply { mkdirs() }
    fun berkas(context: Context, nama: String) = File(folder(context), nama)
    fun ada(context: Context, u: Unduhan) = berkas(context, u.nama).length() == u.ukuran

    @Synchronized
    fun hapus(context: Context, u: Unduhan) {
        lepaskan()
        berkas(context, u.nama).delete()
    }

    /** Memastikan berkas model ada dan terbuka. Dipanggil dari satu thread khusus AI. */
    @Synchronized
    fun siapkan(context: Context, nama: String, maju: (Double) -> Unit) {
        batal = false
        utama.removeCallbacks(tutupNanti)
        val model = MODEL[nama] ?: throw IOException("Model tidak dikenal")
        val unduhan = UNDUHAN.firstOrNull { it.nama == model.unduhan }
        if (unduhan != null && !ada(context, unduhan)) unduh(context, unduhan, maju)
        if (sesiUntuk == nama && sesi != null) return
        lepaskan()
        val berkas = berkas(context, model.berkas)
        if (model.dariApk) {
            // Bobotnya dicari ONNX Runtime di folder yang sama, jadi modelnya disalin ke sana.
            context.assets.open("model/${model.berkas}").use { sumber ->
                val isi = sumber.readBytes()
                if (berkas.length() != isi.size.toLong() || !berkas.readBytes().contentEquals(isi)) berkas.writeBytes(isi)
            }
        }
        OrtSession.SessionOptions().use { atur ->
            atur.setIntraOpNumThreads(Runtime.getRuntime().availableProcessors().coerceIn(1, 4))
            sesi = OrtEnvironment.getEnvironment().createSession(berkas.path, atur)
        }
        sesiUntuk = nama
    }

    class Hasil(val data: ByteArray, val bentuk: LongArray, val jenis: String)

    /** @param masukan [{nama, jenis, bentuk, berkas}] */
    @Synchronized
    fun jalankan(context: Context, nama: String, keluaran: String, masukan: JSONArray, ambil: (Int) -> File): Hasil {
        siapkan(context, nama) {}
        val s = sesi!!
        val lingkungan = OrtEnvironment.getEnvironment()
        val tensor = LinkedHashMap<String, OnnxTensor>()
        val berkas = mutableListOf<File>()
        val pilihan = OrtSession.RunOptions()
        try {
            for (i in 0 until masukan.length()) {
                val satu: JSONObject = masukan.getJSONObject(i)
                val bentuk = satu.getJSONArray("bentuk").let { b -> LongArray(b.length()) { b.getLong(it) } }
                val data = ambil(satu.getInt("berkas")).also { berkas += it }
                val isi: ByteBuffer = RandomAccessFile(data, "r").use {
                    it.channel.map(FileChannel.MapMode.READ_ONLY, 0, it.length()).order(ByteOrder.LITTLE_ENDIAN)
                }
                val kunci = satu.optString("nama").ifBlank { s.inputNames.first() }
                tensor[kunci] = if (satu.getString("jenis") == "uint8") {
                    OnnxTensor.createTensor(lingkungan, isi, bentuk, OnnxJavaType.UINT8)
                } else {
                    OnnxTensor.createTensor(lingkungan, isi.asFloatBuffer(), bentuk)
                }
            }
            jalan = pilihan
            if (batal) throw Dibatalkan()
            s.run(tensor, setOf(keluaran), pilihan).use { hasil ->
                val t = hasil.get(0) as OnnxTensor
                val b = t.byteBuffer
                val data = ByteArray(b.remaining()).also { b.get(it) }
                return Hasil(data, t.info.shape, if (t.info.type == OnnxJavaType.UINT8) "uint8" else "float32")
            }
        } catch (galat: Throwable) {
            if (batal) throw Dibatalkan()
            throw galat
        } finally {
            jalan = null
            pilihan.close()
            tensor.values.forEach { it.close() }
            berkas.forEach { it.delete() }
            // Model memakai memori besar: dilepas dua menit setelah pemakaian terakhir.
            utama.removeCallbacks(tutupNanti)
            utama.postDelayed(tutupNanti, 120_000)
        }
    }

    /** Boleh dari thread mana pun, juga saat model sedang berjalan. */
    fun batalkan() {
        batal = true
        runCatching { jalan?.setTerminate(true) }
    }

    @Synchronized
    fun lepaskan() {
        runCatching { sesi?.close() }
        sesi = null
        sesiUntuk = null
    }

    private fun unduh(context: Context, u: Unduhan, maju: (Double) -> Unit) {
        val tujuan = berkas(context, u.nama)
        val sementara = File(folder(context), u.nama + ".unduh")
        if (folder(context).usableSpace < u.ukuran * 2) throw IOException(t("Penyimpanan HP hampir penuh. Sediakan {0} MB dulu.", u.ukuran * 2 / 1_000_000))
        val sambungan = try {
            (URL(ALAMAT + u.nama).openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000
                readTimeout = 30_000
                setRequestProperty("User-Agent", StandarConfig.APP_NAME)
                if (responseCode !in 200..299) throw IOException("kode $responseCode")
            }
        } catch (galat: IOException) {
            throw IOException(t("Model AI belum bisa diunduh. Periksa internet, lalu coba lagi."), galat)
        }
        try {
            val sidik = MessageDigest.getInstance("SHA-256")
            var jumlah = 0L
            sambungan.inputStream.use { masuk ->
                sementara.outputStream().use { keluar ->
                    val wadah = ByteArray(128 * 1024)
                    var persen = -1
                    while (true) {
                        if (batal) throw Dibatalkan()
                        val n = masuk.read(wadah)
                        if (n < 0) break
                        keluar.write(wadah, 0, n)
                        sidik.update(wadah, 0, n)
                        jumlah += n
                        val kini = (jumlah * 100 / u.ukuran).toInt()
                        if (kini != persen) {
                            persen = kini
                            maju(kini / 100.0)
                        }
                    }
                }
            }
            if (jumlah != u.ukuran || sidik.digest().joinToString("") { "%02x".format(it) } != u.sha256) {
                throw IOException(t("Unduhan model AI rusak, jadi tidak dipakai. Coba lagi."))
            }
            if (!sementara.renameTo(tujuan)) throw IOException("Model tidak bisa disimpan")
        } catch (galat: Throwable) {
            sementara.delete()
            throw galat
        } finally {
            sambungan.disconnect()
        }
    }
}
