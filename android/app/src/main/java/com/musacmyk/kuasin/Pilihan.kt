package com.musacmyk.kuasin

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** Pilihan pengguna. Tema mengikuti HP sampai diubah. */
object Pilihan {
    const val IKUT = "ikut"
    const val TERANG = "terang"
    const val GELAP = "gelap"

    private lateinit var data: SharedPreferences

    var tema by mutableStateOf(IKUT)
        private set
    var inggris by mutableStateOf(false)
        private set

    fun mulai(context: Context) {
        data = context.getSharedPreferences("pilihan", Context.MODE_PRIVATE)
        tema = data.getString("tema", IKUT) ?: IKUT
        inggris = data.getBoolean("inggris", false)
    }

    fun aturTema(baru: String) {
        tema = baru
        data.edit().putString("tema", baru).apply()
    }

    fun aturBahasa(keInggris: Boolean) {
        inggris = keInggris
        data.edit().putBoolean("inggris", keInggris).apply()
    }
}

/** Kalimat ditulis dalam bahasa Indonesia di kode, bahasa Inggrisnya di Kalimat.kt. {0}, {1} diganti isian. */
fun t(teks: String, vararg isian: Any): String {
    var hasil = if (Pilihan.inggris) EN[teks] ?: teks else teks
    isian.forEachIndexed { i, nilai -> hasil = hasil.replace("{$i}", nilai.toString()) }
    return hasil
}
