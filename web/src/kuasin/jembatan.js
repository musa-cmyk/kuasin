/*
 * Satu-satunya tempat halaman berbicara dengan aplikasi Android. Di peramban biasa (untuk uji) dipakai unduhan.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import { t } from './teks.js';

/** dipasang aplikasi Android, lihat android/ */
const aplikasi = () => window.KuasinAndroid || null;

function unduh(blob, nama) {
	const tautan = document.createElement('a');
	tautan.href = URL.createObjectURL(blob);
	tautan.download = nama;
	tautan.click();
	setTimeout(() => URL.revokeObjectURL(tautan.href), 60000);
	return null;
}

export const jembatan = {
	ada: () => aplikasi() != null,
	simpan: (blob, nama, pilihan) => aplikasi() ? aplikasi().simpan(blob, nama, pilihan) : Promise.resolve(unduh(blob, nama)),
	tempat: () => aplikasi() ? t('Ada di galeri, album Kuasin. Foto asli tidak berubah.') : t('Ada di folder unduhan.'),
	adaLokasi: () => aplikasi()?.adaLokasi === true,
	async bagikan(blob, nama, alamat) {
		if (aplikasi()) {
			return aplikasi().bagikan(alamat);
		}
		const berkas = new File([blob], nama, { type: blob.type });
		if (navigator.canShare && navigator.canShare({ files: [berkas] })) {
			await navigator.share({ files: [berkas] }).catch(() => {});
		}
	},
	/** kembali ke layar utama aplikasi */
	keluar: () => aplikasi()?.keluar(),
	kabari: (nama, isi) => aplikasi()?.kabari?.(nama, isi),
};
