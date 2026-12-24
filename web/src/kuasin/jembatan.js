/*
 * Satu-satunya tempat halaman berbicara dengan aplikasi Android. Di peramban biasa (untuk uji) dipakai unduhan.
 *
 * Android memasang window.KuasinPesan hanya untuk halaman dari dalam APK (WebViewCompat.addWebMessageListener dengan alamat
 * asal yang diizinkan). Pesan ke Android: satu baris JSON {id, perintah, isi}, lalu baris baru dan data base64 kalau ada.
 * Jawaban: {id, hasil} atau {id, galat}. Berkas besar dari Android dibaca dengan fetch dari /keluar/<nomor>.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import { t } from './teks.js';

const POTONG = 1536 * 1024; //kelipatan 3, supaya potongan base64 bisa disambung
const saluran = window.KuasinPesan || null;
const menunggu = new Map();
let nomor = 0;
let lokasi = ''; //'ada', atau 'tanya' kalau Android menyembunyikannya sampai diizinkan
const kemajuan = new Map(); //nomor perintah => fungsi

if (saluran) {
	saluran.onmessage = (acara) => {
		const pesan = JSON.parse(acara.data);
		if (pesan.kemajuan !== undefined) {
			kemajuan.get(pesan.id)?.(pesan.kemajuan);
			return;
		}
		const tunggu = menunggu.get(pesan.id);
		if (!tunggu) {
			return;
		}
		menunggu.delete(pesan.id);
		kemajuan.delete(pesan.id);
		if (pesan.galat !== undefined) {
			tunggu.gagal(new Error(pesan.galat));
		}
		else {
			tunggu.selesai(pesan.hasil);
		}
	};
}

/**
 * @param {string} perintah
 * @param {object} [isi]
 * @param {object} [lain] data: base64, saatMaju: fungsi, saatNomor: fungsi yang menerima nomor perintah
 * @returns {Promise<*>}
 */
export function panggil(perintah, isi = {}, { data, saatMaju, saatNomor } = {}) {
	return new Promise((selesai, gagal) => {
		const id = ++nomor;
		menunggu.set(id, { selesai, gagal });
		saatMaju && kemajuan.set(id, saatMaju);
		saatNomor && saatNomor(id);
		saluran.postMessage(JSON.stringify({ id, perintah, isi }) + (data ? '\n' + data : ''));
	});
}

const base64 = (blob) => new Promise((selesai, gagal) => {
	const pembaca = new FileReader();
	pembaca.onload = () => selesai(pembaca.result.slice(pembaca.result.indexOf(',') + 1));
	pembaca.onerror = () => gagal(pembaca.error);
	pembaca.readAsDataURL(blob);
});

/**
 * @param {Blob} blob
 * @returns {Promise<number>} nomor berkas sementara di aplikasi
 */
export async function kirimBerkas(blob) {
	const berkas = await panggil('berkas.mulai', { ukuran: blob.size });
	for (let awal = 0; awal < blob.size; awal += POTONG) {
		await panggil('berkas.isi', { berkas }, { data: await base64(blob.slice(awal, awal + POTONG)) });
	}
	return berkas;
}

/** data dari aplikasi: nomor => ArrayBuffer, sekali baca */
export async function ambilData(nomorData) {
	const jawaban = await fetch('/keluar/' + nomorData);
	if (!jawaban.ok) {
		throw new Error('Data ' + nomorData + ' tidak ada');
	}
	return jawaban.arrayBuffer();
}

function unduh(blob, nama) {
	const tautan = document.createElement('a');
	tautan.href = URL.createObjectURL(blob);
	tautan.download = nama;
	tautan.click();
	setTimeout(() => URL.revokeObjectURL(tautan.href), 60000);
	return null;
}

export const jembatan = {
	ada: () => saluran != null,
	info: () => panggil('info'),
	/** @returns {Promise<string|null>} alamat berkas yang tersimpan */
	async simpan(blob, nama, { lokasi: pakaiLokasi = false, dokumen = false } = {}) {
		if (!saluran) {
			return unduh(blob, nama);
		}
		const berkas = await kirimBerkas(blob);
		return panggil('simpan', { berkas, nama, mime: blob.type, lokasi: pakaiLokasi, dokumen });
	},
	tempat: () => saluran ? t('Ada di galeri, album Kuasin. Foto asli tidak berubah.') : t('Ada di folder unduhan.'),
	/** foto yang sedang dibuka menyimpan lokasi */
	aturLokasi(keadaan) {
		lokasi = keadaan || '';
	},
	adaLokasi: () => lokasi != '',
	/** @returns {Promise<boolean>} lokasinya boleh dan bisa disertakan */
	async mintaLokasi() {
		if (lokasi == 'tanya' && await panggil('lokasi.minta').catch(() => false)) {
			lokasi = 'ada';
		}
		return lokasi == 'ada';
	},
	async bagikan(blob, nama, alamat) {
		if (saluran) {
			await panggil('bagikan', { alamat, mime: blob.type });
			return;
		}
		const berkas = new File([blob], nama, { type: blob.type });
		if (navigator.canShare && navigator.canShare({ files: [berkas] })) {
			await navigator.share({ files: [berkas] }).catch(() => {});
		}
	},
	async salin(blob) {
		await panggil('salin', { berkas: await kirimBerkas(blob) });
	},
	/** @returns {Promise<Blob|null>} gambar di papan klip */
	async tempel() {
		const data = await panggil('tempel');
		return data == null ? null : new Blob([await ambilData(data.data)], { type: data.mime });
	},
	/** kembali ke layar utama aplikasi */
	keluar: () => saluran && panggil('keluar'),
	/** kabar tanpa jawaban yang ditunggu */
	kabari(nama, isi) {
		saluran && panggil('kabar', { nama, isi: isi ?? null }).catch(() => {});
	},
};
