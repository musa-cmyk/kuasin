# Kuasin

Penyunting foto untuk Android: potong, cahaya dan warna, filter, teks, hapus latar, dan layer. Semua diproses di HP, tanpa iklan, tanpa pelacakan, dan foto tidak pernah diunggah.

> **Status: sedang dibangun, belum ada APK.** Yang sudah ada: mesin penyunting dan layar suntingnya (mode Cepat dan Lengkap) di folder `web/`. Aplikasi Androidnya menyusul.

Berbasis [miniPaint](https://github.com/viliusle/miniPaint) oleh ViliusL. Dibuat oleh musa-cmyk · Ruang Digital.

## Isi repo

| Folder | Isi |
|---|---|
| `web/` | Mesin penyunting: miniPaint 5.0.1 yang diubah |
| `model/` | Cara membuat model hapus latar dari bobot asli BiRefNet lite |
| `meta/` | Pengumuman yang tampil di lonceng aplikasi |
| `android/` | Aplikasi Android (menyusul) |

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

## Menulis pengumuman

Tambahkan item baru di `meta/info.json` dengan `id` yang belum pernah dipakai. `type` bisa `info`, `update`, atau `penting`.

## Dukung proyek ini

Kuasin gratis dan tanpa fitur berbayar. Dukungan untuk pengembangannya bisa lewat [Saweria](https://saweria.co/pixeldev).

## Lisensi

GPL-3.0-or-later dengan ketentuan tambahan atribusi pasal 7(b), lihat [LICENSE](LICENSE) dan [NOTICE](NOTICE). Kode asli miniPaint dan komponen pihak ketiga tetap di bawah lisensinya masing-masing; daftar lengkapnya dibuat saat build di `web/THIRD_PARTY_LICENSES.txt`.
