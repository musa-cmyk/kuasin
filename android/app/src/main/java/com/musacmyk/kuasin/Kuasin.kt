/*
 * Kuasin, penyunting foto untuk Android. Berbasis miniPaint oleh ViliusL (MIT).
 * Copyright (C) 2026 musa-cmyk · Ruang Digital
 * SPDX-License-Identifier: GPL-3.0-or-later, dengan ketentuan tambahan di NOTICE
 */
package com.musacmyk.kuasin

import android.app.ActivityManager
import android.app.Application
import android.content.Context
import android.os.Build
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import com.musacmyk.kuasin.standar.Diagnostik
import com.musacmyk.kuasin.standar.Standar

class Kuasin : Application() {
    override fun onCreate() {
        super.onCreate()
        // Proses pembantu WebView memakai kelas ini juga: data aplikasi hanya diurus proses utama.
        if (Build.VERSION.SDK_INT >= 28 && getProcessName() != packageName) return
        Pilihan.mulai(this)
        Diagnostik.init(this) {
            mapOf("WebView" to versiWebView(this).toString(), "Memori" to "${memoriGb(this)} GB")
        }
        Standar.init(this)
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true)
    }
}

/** Memori HP dalam GB, dibulatkan ke atas: HP 8 GB melaporkan sekitar 7,4. */
fun memoriGb(context: Context): Int {
    val info = ActivityManager.MemoryInfo()
    context.getSystemService(ActivityManager::class.java).getMemoryInfo(info)
    return Math.ceil(info.totalMem / 1073741824.0).toInt()
}

/** Paling banyak piksel yang dikerjakan. Sama dengan batasPiksel() di web/src/kuasin/index.js. */
fun batasPiksel(memori: Int): Int = when {
    memori >= 12 -> 50
    memori >= 8 -> 36
    memori >= 6 -> 24
    memori >= 4 -> 16
    else -> 12
} * 1_000_000

/** Versi utama Android System WebView, 0 kalau tidak diketahui. */
fun versiWebView(context: Context): Int =
    WebViewCompat.getCurrentWebViewPackage(context)?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0
