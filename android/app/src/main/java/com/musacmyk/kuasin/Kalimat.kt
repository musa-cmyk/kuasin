package com.musacmyk.kuasin

/** Bahasa Inggris untuk setiap t("..."). Kelengkapannya diperiksa android/uji/kalimat.py. */
val EN: Map<String, String> = mapOf(
    // Layar utama
    "Bagikan aplikasi" to "Share the app",
    "Info dan pembaruan" to "News and updates",
    "Info dan pembaruan, {0} belum dibaca" to "News and updates, {0} unread",
    "Pengaturan" to "Settings",
    "Buka foto" to "Open a photo",
    "Foto asli di galeri tidak akan berubah" to "The original in your gallery stays untouched",
    "Kamera" to "Camera",
    "Tempel" to "Paste",
    "Kosong" to "Blank",
    "Lanjutkan" to "Continue",
    "Lihat semua" to "See all",
    "1 layer" to "1 layer",
    "{0} layer" to "{0} layers",
    "baru saja" to "just now",
    "{0} menit lalu" to "{0} min ago",
    "{0} jam lalu" to "{0} h ago",
    "kemarin" to "yesterday",
    "Terang" to "Light",
    "Gelap" to "Dark",
    "Ganti tema" to "Change theme",
    "Membuka foto" to "Opening the photo",
    "Membuka Kuasin, ketuk untuk melewati" to "Opening Kuasin, tap to skip",
    "Foto" to "Photo",
    "Foto kamera" to "Camera photo",
    "Foto ini tidak bisa dibuka." to "This photo can't be opened.",
    "Aplikasi kamera tidak ditemukan." to "No camera app was found.",
    "Tidak ada gambar di papan klip." to "There is no image on the clipboard.",
    "Layar sunting berhenti karena memori HP penuh. Pekerjaan terakhir ada di Lanjutkan." to
        "The editor stopped because the phone ran out of memory. Your latest work is under Continue.",

    // Semua pekerjaan
    "Semua pekerjaan" to "All work",
    "Belum ada pekerjaan yang tersimpan." to "No saved work yet.",
    "Tersimpan otomatis di HP ini, paling banyak 12. Yang paling lama terhapus sendiri." to
        "Saved automatically on this phone, up to 12. The oldest one is removed by itself.",
    "Hapus" to "Delete",
    "Hapus {0}" to "Delete {0}",
    "Hapus pekerjaan ini?" to "Delete this work?",
    "\"{0}\" beserta layernya akan hilang. Foto di galeri tidak ikut terhapus." to
        "\"{0}\" and its layers will be gone. Photos in your gallery are not deleted.",
    "Batal" to "Cancel",
    "Kembali" to "Back",
    "Tutup" to "Close",
    "Buka" to "Open",
    "Mengerti" to "Got it",

    // Bagikan
    "Bagikan Kuasin" to "Share Kuasin",
    "Teman bisa memasang Kuasin tanpa Play Store. Foto, pekerjaan, dan pengaturan Anda tidak ikut terkirim." to
        "Friends can install Kuasin without the Play Store. Your photos, work, and settings are not sent along.",
    "Kirim aplikasinya" to "Send the app",
    "Menyiapkan berkas" to "Preparing the file",
    "Berkas APK versi {0}, {1}. Bisa tanpa internet, misalnya lewat Bluetooth." to
        "APK file, version {0}, {1}. Works without internet, for example over Bluetooth.",
    "Berkas aplikasi belum bisa disiapkan. Kirim link saja, atau kosongkan sedikit penyimpanan HP." to
        "The app file couldn't be prepared. Send the link instead, or free up some storage.",
    "Kirim link unduhan" to "Send a download link",
    "Ringan. Teman mengunduh versi terbaru dari GitHub." to "Lightweight. Your friend downloads the latest version from GitHub.",
    "Kirim aplikasi Kuasin" to "Send the Kuasin app",
    "Kirim link Kuasin" to "Send the Kuasin link",
    "Kuasin, penyunting foto gratis tanpa iklan (Android 8 ke atas)." to "Kuasin, a free photo editor without ads (Android 8 and up).",
    "Ketuk untuk mengunduh:" to "Tap to download:",
    "Setelah selesai, buka berkasnya lalu izinkan \"Instal dari sumber ini\"." to
        "When it's done, open the file and allow \"Install from this source\".",
    "Bagikan foto" to "Share photo",

    // Info dan pembaruan
    "Kuasin versi {0} sudah yang terbaru." to "Kuasin version {0} is the latest.",
    "Kuasin versi {0}. Pembaruan belum pernah diperiksa." to "Kuasin version {0}. Updates have not been checked yet.",
    "Periksa sekarang" to "Check now",
    "Memeriksa" to "Checking",
    "Versi {0} tersedia" to "Version {0} is available",
    "Perbarui sekarang" to "Update now",
    "Mengunduh {0}%" to "Downloading {0}%",
    "Sudah diunduh. Pekerjaan dan pengaturan Anda tetap ada." to "Downloaded. Your work and settings stay in place.",
    "Izinkan Kuasin memasang pembaruan di layar pengaturan, lalu kembali ke sini dan ketuk Pasang." to
        "Allow Kuasin to install updates on the settings screen, then come back here and tap Install.",
    "Pasang" to "Install",
    "Halaman rilis" to "Release page",
    "Unduhan pembaruan terputus. Periksa internet, lalu coba lagi." to "The update download was interrupted. Check your internet and try again.",
    "Berkas pembaruan tidak tersedia (kode {0})." to "The update file is not available (code {0}).",
    "Berkas pembaruan rusak saat diunduh, jadi tidak dipasang. Coba lagi." to "The update was damaged while downloading, so it was not installed. Try again.",
    "Pemasang Android tidak bisa dibuka. Pakai tombol Halaman rilis." to "The Android installer can't be opened. Use the Release page button.",
    "Tidak ada peramban di HP ini." to "There is no browser on this phone.",

    // Pengaturan
    "Tema" to "Theme",
    "Ikut HP" to "Follow phone",
    "Bahasa" to "Language",
    "Model AI di HP" to "AI models on this phone",
    "AI berjalan di HP ini, foto tidak dikirim ke mana pun. Berkasnya diunduh sekali saat fiturnya pertama dipakai." to
        "AI runs on this phone, photos are never sent anywhere. The files are downloaded once, when a feature is first used.",
    "Hapus latar" to "Remove background",
    "Hapus objek" to "Remove object",
    "Terpasang, {0}" to "Installed, {0}",
    "Belum diunduh, {0}" to "Not downloaded, {0}",
    "Lainnya" to "More",
    "Penyimpanan HP hampir penuh. Sediakan {0} MB dulu." to "Phone storage is almost full. Free up {0} MB first.",
    "Model AI belum bisa diunduh. Periksa internet, lalu coba lagi." to "The AI model can't be downloaded yet. Check your internet and try again.",
    "Unduhan model AI rusak, jadi tidak dipakai. Coba lagi." to "The AI model download was damaged, so it is not used. Try again.",
    "Izinkan penyimpanan dulu supaya foto bisa masuk ke galeri." to "Allow storage first so photos can go to your gallery.",

    // Dukung
    "Dukung pengembang" to "Support the developer",
    "Kuasin gratis dan tanpa iklan" to "Kuasin is free and has no ads",
    "Kuasin gratis, tanpa iklan, dan open source. Kalau aplikasi ini membantu, dukung pengembangannya supaya bisa terus diperbaiki dan diperbarui." to
        "Kuasin is free, ad-free, and open source. If it helps you, support its development so it can keep getting better.",
    "Buka Saweria" to "Open Saweria",
    "Kode QR Saweria" to "Saweria QR code",
    "Atau pindai kode QR ini. Dari HP yang sama: simpan gambarnya, lalu pilih dari galeri di aplikasi pembayaran." to
        "Or scan this QR code. On the same phone: save the image, then pick it from the gallery in your payment app.",
    "Simpan gambar QR" to "Save QR image",
    "Tersimpan di galeri, folder Kuasin." to "Saved to your gallery, in the Kuasin folder.",
    "Gambar QR belum bisa disimpan." to "The QR image couldn't be saved.",
    "Semua fitur tetap terbuka, didukung atau tidak." to "Every feature stays open, with or without support.",
    "Kuasin membantu?" to "Is Kuasin helping?",
    "Sudah 10 foto Anda selesaikan. Kuasin gratis dan tanpa iklan. Kalau berkenan, Anda bisa mendukung pengembangannya." to
        "You've finished 10 photos. Kuasin is free and has no ads. If you like, you can support its development.",
    "Dukung" to "Support",
    "Nanti saja" to "Maybe later",
    "Jangan tampilkan lagi" to "Don't show again",

    // Tentang
    "Tentang Kuasin" to "About Kuasin",
    "Dibuat oleh {0}" to "Made by {0}",
    "Versi {0}" to "Version {0}",
    "Kuasin menyunting foto sepenuhnya di HP. Foto tidak diunggah, tidak ada iklan, dan tidak ada pelacakan." to
        "Kuasin edits photos entirely on your phone. No uploads, no ads, no tracking.",
    "Berbasis miniPaint" to "Based on miniPaint",
    "Mesin penyuntingnya karya ViliusL, lisensi MIT" to "The editing engine is by ViliusL, MIT license",
    "Kode sumber" to "Source code",
    "Lisensi GPL-3.0" to "GPL-3.0 license",
    "Bebas dipakai, dipelajari, diubah, dan dibagikan" to "Free to use, study, change, and share",
    "Ketentuan nama pembuat" to "Attribution terms",
    "NOTICE: nama pembuat tetap dicantumkan di versi turunan" to "NOTICE: derived versions keep the author's name",
    "Lisensi komponen" to "Component licenses",
    "Pustaka, huruf, dan model AI di dalam aplikasi" to "Libraries, fonts, and AI models inside the app",
    "Aplikasi ini disediakan apa adanya, tanpa jaminan." to "This app is provided as is, without warranty.",

    // Laporan
    "Laporkan masalah" to "Report a problem",
    "Catatan ini hanya ada di HP Anda. Periksa isinya, lalu kirim kalau Anda setuju. Foto tidak ikut." to
        "This log only exists on your phone. Check it, then send it if you agree. Photos are not included.",
    "Tulis di GitHub" to "Write on GitHub",
    "Bagikan laporan" to "Share report",
    "Salin" to "Copy",
    "Laporan disalin." to "Report copied.",
    "Hapus catatan" to "Clear log",
    "Kuasin sempat berhenti" to "Kuasin stopped earlier",
    "Pekerjaan terakhir ada di Lanjutkan. Kalau berkenan, lihat laporannya dan kirim supaya bisa diperbaiki." to
        "Your latest work is under Continue. If you like, look at the report and send it so this can be fixed.",
    "Lihat laporan" to "View report",
    "Tidak usah" to "No thanks",

    // WebView lama
    "Perbarui Android System WebView" to "Update Android System WebView",
    "Layar sunting memerlukan Android System WebView versi yang lebih baru. Perbaruannya gratis dari Play Store. Setelah selesai, tutup dan buka lagi Kuasin." to
        "The editor needs a newer version of Android System WebView. The update is free on the Play Store. When it's done, close and reopen Kuasin.",
    "Buka Play Store" to "Open Play Store",
    "Tutup Kuasin" to "Close Kuasin",
)
