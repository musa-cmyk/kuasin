# Kuasin

Penyunting foto untuk Android: potong, cahaya dan warna, filter, teks, hapus latar, dan layer. Semua diproses di HP, tanpa iklan, tanpa pelacakan, dan foto tidak pernah diunggah.

## Unduh

Ambil `Kuasin.apk` dari [rilis terbaru](https://github.com/musa-cmyk/kuasin/releases/latest), buka berkasnya di HP, lalu izinkan "Instal dari sumber ini". Butuh Android 8 ke atas dan Android System WebView 111 ke atas (hampir semua HP sudah memperbaruinya sendiri).

- **Mode Cepat:** potong dengan rasio siap pakai, pasfoto, putar, cahaya, filter, teks, coret, hapus latar, hapus objek, ukuran.
- **Mode Lengkap:** layer, mask, mode campur, seleksi, kuas, dan semua menu miniPaint.
- Pekerjaan tersimpan sendiri dan bisa dilanjutkan, foto asli tidak pernah ditimpa, dan lokasi foto dibuang saat menyimpan kecuali diminta.
- AI berjalan di HP. Berkas modelnya (45 MB untuk hapus latar, 30 MB untuk hapus objek) diunduh sekali, setelah Anda mengizinkan.

Berbasis [miniPaint](https://github.com/viliusle/miniPaint) oleh ViliusL. Dibuat oleh musa-cmyk · Ruang Digital.

## Isi repo

| Folder | Isi |
|---|---|
| `web/` | Mesin penyunting: miniPaint 5.0.1 yang diubah |
| `model/` | Cara membuat model hapus latar dari bobot asli BiRefNet lite |
| `meta/` | Pengumuman yang tampil di lonceng aplikasi |
| `android/` | Aplikasi Android (Kotlin, Jetpack Compose) |

## Asal kode dan perubahannya

Folder `web/` disalin dari miniPaint commit [`fc921f0`](https://github.com/viliusle/miniPaint/commit/fc921f0dc64e58c8d30118b0c7d46f65e2efd1c4) (versi 5.0.1, lisensi MIT). Yang diubah:

**Ditulis ulang**, karena lisensi asalnya tidak cocok atau tidak jelas:
- Blur kotak (`imagefilters.js`), penulis TIFF (`tiff.js`), zoom kanvas (`zoomView.js`), konversi warna (`hsl.js`), pembatas panggilan (`helpers.js`), dan garis halus kuas versi lama (`brush.js`).
- Semua ikon dan logo.

**Dibuang:**
- Kunci API, pencarian gambar Pixabay, dan Google Fonts.
- Link ke situs lain, buka folder, buka dari alamat web, simpan cepat, cetak, dan contoh gambar.

**Diganti atau ditambah:**
- 13 font bebas (OFL) yang ikut di dalam aplikasi.
- Hapus latar memakai BiRefNet lite, dengan mutu Teliti dan Cepat yang berbagi satu berkas bobot.
- Layar sunting untuk HP (`web/kuasin.html`, `web/kuasin.css`, `web/src/kuasin/`): mode Cepat dan Lengkap, bahasa Indonesia dan Inggris, simpan otomatis. Halaman `web/index.html` tetap tampilan komputer milik mesin dan dipakai untuk uji.
- Terjemahan bahasa Indonesia lengkap (`web/src/js/languages/id.json`).
- Skala tampilan dihitung ulang dari ukuran sebenarnya (`base-layers.js`), dan pegangan layer dibesarkan untuk layar HP (`config.ui_scale`).
- Pemeriksa lisensi (`web/tools/lisensi.mjs`): build berhenti kalau ada lisensi yang belum disetujui.

## Membangun mesin

```
cd web
npm ci
npm run build
npm test
```

Hapus latar dan hapus objek membutuhkan berkas model di `web/model-unduhan/`. Berkas itu tidak disimpan di repo; cara membuat model hapus latar ada di `model/README.md`.

## Membangun aplikasi Android

Butuh JDK 17 dan Android SDK 35. Bangun mesinnya dulu, karena halaman suntingnya ikut masuk ke dalam APK.

```
cd web && npm ci && npm run build
cd ../android && ./gradlew :app:assembleDebug
```

Layar utama, galeri, kamera, dan penyimpanan ditulis di Kotlin. Layar suntingnya halaman web dari dalam APK, dan hanya halaman itu yang boleh memakai jembatan ke Android (`LayarSunting.kt` dan `web/src/kuasin/jembatan.js`). Halaman itu tidak punya jalan ke internet. Model AI dijalankan ONNX Runtime (`ModelAi.kt`).

GitHub Actions membangun APK, mengujinya di emulator (`android/uji/alur.py`), lalu menerbitkannya dari cabang `main`. APK rilis hanya terbit kalau kunci tanda tangan ada di Secrets `KUASIN_KEYSTORE_B64` (berkas PKCS12 dalam base64) dan `KUASIN_KEY_PASS`.

## Menulis pengumuman

Tambahkan item baru di `meta/info.json` dengan `id` yang belum pernah dipakai. `type` bisa `info`, `update`, atau `penting`. Bahasa Inggrisnya ditulis di `title_en` dan `body_en`.

## Dukung proyek ini

Kuasin gratis dan tanpa fitur berbayar. Dukungan untuk pengembangannya bisa lewat [Saweria](https://saweria.co/pixeldev).

## Lisensi

GPL-3.0-or-later dengan ketentuan tambahan atribusi pasal 7(b), lihat [LICENSE](LICENSE) dan [NOTICE](NOTICE). Kode asli miniPaint dan komponen pihak ketiga tetap di bawah lisensinya masing-masing; daftar lengkapnya dibuat saat build dan bisa dibaca di aplikasi: Pengaturan > Tentang Kuasin > Lisensi komponen.
