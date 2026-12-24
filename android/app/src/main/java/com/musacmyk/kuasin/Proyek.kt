package com.musacmyk.kuasin

import android.content.Context
import android.util.Base64
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

data class Proyek(val id: String, val nama: String, val waktu: Long, val layer: Int)

/**
 * Daftar "Lanjutkan" di layar utama. Isi proyeknya (layer dan pikselnya) disimpan halaman sunting di penyimpanan WebView
 * milik aplikasi ini; di sini hanya nama, waktu, dan gambar kecilnya, supaya layar utama langsung tampil.
 */
object DaftarProyek {
    private const val PALING_BANYAK = 12
    private val _isi = MutableStateFlow<List<Proyek>>(emptyList())
    val isi: StateFlow<List<Proyek>> = _isi

    private fun data(context: Context) = context.getSharedPreferences("proyek", Context.MODE_PRIVATE)
    fun gambar(context: Context, id: String) = File(File(context.filesDir, "proyek").apply { mkdirs() }, "$id.jpg")

    fun mulai(context: Context) {
        val teks = data(context).getString("daftar", null) ?: return
        _isi.value = runCatching {
            JSONArray(teks).let { semua ->
                (0 until semua.length()).map { semua.getJSONObject(it) }.map {
                    Proyek(it.getString("id"), it.getString("nama"), it.getLong("waktu"), it.getInt("layer"))
                }
            }
        }.getOrDefault(emptyList())
    }

    @Synchronized
    fun tersimpan(context: Context, kabar: JSONObject) {
        val id = kabar.getString("id").filter { it.isLetterOrDigit() }
        val contoh = kabar.optString("contoh").substringAfter(',', "")
        if (contoh.isNotEmpty()) gambar(context, id).writeBytes(Base64.decode(contoh, Base64.DEFAULT))
        val baru = Proyek(id, kabar.optString("nama", "Foto"), kabar.getLong("waktu"), kabar.optInt("layer", 1))
        val semua = (listOf(baru) + _isi.value.filter { it.id != id }).sortedByDescending { it.waktu }
        semua.drop(PALING_BANYAK).forEach { gambar(context, it.id).delete() }
        tulis(context, semua.take(PALING_BANYAK))
    }

    @Synchronized
    fun hapus(context: Context, id: String) {
        gambar(context, id).delete()
        tulis(context, _isi.value.filter { it.id != id })
    }

    private fun tulis(context: Context, daftar: List<Proyek>) {
        _isi.value = daftar
        val semua = JSONArray()
        daftar.forEach { semua.put(JSONObject().put("id", it.id).put("nama", it.nama).put("waktu", it.waktu).put("layer", it.layer)) }
        data(context).edit().putString("daftar", semua.toString()).apply()
    }
}
