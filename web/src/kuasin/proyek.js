/*
 * Simpan otomatis: seluruh proyek dengan layernya disimpan di HP setiap selesai mengubah, supaya bisa dilanjutkan setelah
 * aplikasi tertutup mendadak. Gambar yang tidak berubah tidak ditulis ulang.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import app from './../js/app.js';
import config from './../js/config.js';
import { ambilAsli } from './tampilan.js';
import { kanvasHasil } from './foto.js';
import { jembatan } from './jembatan.js';

const JEDA = 1500;
const PALING_BANYAK = 12; //proyek yang diingat, yang paling lama dibuang

let nama = 'Foto';
let proyekIni = null; //nomor proyek yang sedang dibuka
let berubah = false; //sejak terakhir disimpan ke galeri
let pewaktu = null;
let berjalan = null;
let perluLagi = false;
let buka = null;
const nomorGambar = new WeakMap(); //kanvas => kunci di penyimpanan
let hitungan = 0;
let hidup = new Set(); //kunci yang sekarang ada di penyimpanan

function basisData() {
	buka ||= new Promise((selesai, gagal) => {
		const minta = indexedDB.open('kuasin', 1);
		minta.onupgradeneeded = () => {
			minta.result.createObjectStore('proyek');
			minta.result.createObjectStore('gambar');
		};
		minta.onsuccess = () => selesai(minta.result);
		minta.onerror = () => gagal(minta.error);
	});
	return buka;
}

function transaksi(cara, kerja) {
	return basisData().then((data) => new Promise((selesai, gagal) => {
		const ini = data.transaction(['proyek', 'gambar'], cara);
		let hasil;
		const minta = kerja(ini.objectStore('proyek'), ini.objectStore('gambar'));
		if (minta) {
			minta.onsuccess = () => {
				hasil = minta.result;
			};
		}
		ini.oncomplete = () => selesai(hasil);
		ini.onerror = ini.onabort = () => gagal(ini.error);
	}));
}

export const namaProyek = () => nama;
export const adaPerubahan = () => berubah;

export function mulaiProyek(namaBaru, nomor = null) {
	proyekIni = nomor || 'p' + Date.now();
	nama = namaBaru || 'Foto';
	berubah = false;
}

export function tandaiTersimpan() {
	berubah = false;
}

/** dipanggil setiap riwayat berubah */
export function fotoBerubah() {
	berubah = true;
	jadwalkan();
}

export function jadwalkan() {
	clearTimeout(pewaktu);
	pewaktu = setTimeout(simpanSekarang, JEDA);
}

/** @returns {Promise} selesai kalau keadaan sekarang sudah tertulis */
export function simpanSekarang() {
	clearTimeout(pewaktu);
	if (config.WIDTH == null) {
		return Promise.resolve();
	}
	if (berjalan) {
		perluLagi = true;
		return berjalan;
	}
	berjalan = (async () => {
		do {
			perluLagi = false;
			await tulis();
		} while (perluLagi);
	})().catch((galat) => {
		//mis. penyimpanan HP penuh: menyunting tetap bisa
		console.warn('Simpan otomatis gagal', galat);
		jembatan.kabari('simpanOtomatisGagal', String(galat && galat.message));
	}).finally(() => {
		berjalan = null;
	});
	return berjalan;
}

const jadiBlob = (kanvas) => new Promise((selesai, gagal) => {
	kanvas.toBlob((blob) => blob ? selesai(blob) : gagal(new Error('Gambar tidak bisa ditulis')), 'image/png');
});

async function tulis() {
	const baru = [];
	const dipakai = new Set();
	const kunciUntuk = (gambar) => {
		if (gambar == null) {
			return null;
		}
		let kunci = nomorGambar.get(gambar);
		if (kunci == undefined || (!hidup.has(kunci) && !dipakai.has(kunci))) {
			//baru, atau pernah dihapus dari penyimpanan lalu kembali lewat urungkan
			kunci = Date.now() + '-' + hitungan++;
			nomorGambar.set(gambar, kunci);
			baru.push([kunci, gambar]);
		}
		dipakai.add(kunci);
		return kunci;
	};
	const layers = config.layers.map((layer) => {
		const isi = {};
		for (const [sifat, nilai] of Object.entries(layer)) {
			if (!sifat.startsWith('_') && !['link', 'link_canvas', 'link_canvas_mask', 'mask'].includes(sifat)) {
				isi[sifat] = nilai;
			}
		}
		isi.kunciGambar = layer.type == 'image' ? kunciUntuk(layer.link) : null;
		isi.kunciMask = kunciUntuk(layer.mask);
		return isi;
	});
	const proyek = JSON.parse(JSON.stringify({
		id: proyekIni, nama, berubah, waktu: Date.now(), user_fonts: config.user_fonts, layers,
		info: { width: config.WIDTH, height: config.HEIGHT, layer_active: config.layer.id, guides: config.guides },
	}));
	proyek.asli = kunciUntuk(ambilAsli());
	proyek.dipakai = [...dipakai];

	const berkas = [];
	for (const [kunci, gambar] of baru) {
		const kanvas = gambar instanceof HTMLCanvasElement ? gambar : Object.assign(document.createElement('canvas'), { width: gambar.naturalWidth || gambar.width, height: gambar.naturalHeight || gambar.height });
		if (kanvas !== gambar) {
			kanvas.getContext('2d').drawImage(gambar, 0, 0);
		}
		berkas.push([kunci, await jadiBlob(kanvas).catch((galat) => {
			nomorGambar.delete(gambar);
			throw galat;
		})]);
	}
	const kecil = await new Promise((selesai) => kanvasHasil(true, 480).toBlob(selesai, 'image/jpeg', 0.8));
	proyek.contoh = kecil;
	try {
		await transaksi('readwrite', (tempatProyek, tempatGambar) => {
			for (const [kunci, blob] of berkas) {
				tempatGambar.put(blob, kunci);
			}
			tempatProyek.put(proyek, proyek.id);
			bersihkan(tempatProyek, tempatGambar);
		});
	}
	catch (galat) {
		baru.forEach(([, gambar]) => nomorGambar.delete(gambar));
		throw galat;
	}
	jembatan.kabari('proyekTersimpan', { id: proyek.id, nama: proyek.nama, waktu: proyek.waktu, layer: layers.length, contoh: await jadiAlamat(kecil) });
}

const jadiAlamat = (blob) => new Promise((selesai) => {
	const pembaca = new FileReader();
	pembaca.onload = () => selesai(pembaca.result);
	pembaca.readAsDataURL(blob);
});

/** membuang proyek terlama dan gambar yang tidak dipakai proyek mana pun, dalam transaksi yang sama */
function bersihkan(tempatProyek, tempatGambar) {
	const minta = tempatProyek.getAll();
	minta.onsuccess = () => {
		const urut = minta.result.sort((a, b) => b.waktu - a.waktu);
		urut.slice(PALING_BANYAK).forEach((proyek) => tempatProyek.delete(proyek.id));
		const dipakai = new Set(urut.slice(0, PALING_BANYAK).flatMap((proyek) => proyek.dipakai));
		const semua = tempatGambar.getAllKeys();
		semua.onsuccess = () => {
			semua.result.filter((kunci) => !dipakai.has(kunci)).forEach((kunci) => tempatGambar.delete(kunci));
			hidup = dipakai;
		};
	};
}

/** @returns {Promise<object[]>} terbaru lebih dulu */
export async function daftarProyek() {
	try {
		return (await transaksi('readonly', (tempat) => tempat.getAll())).sort((a, b) => b.waktu - a.waktu);
	}
	catch {
		return [];
	}
}

/** @param {string} nomor */
export function hapusProyek(nomor) {
	return transaksi('readwrite', (tempatProyek, tempatGambar) => {
		tempatProyek.delete(nomor);
		bersihkan(tempatProyek, tempatGambar);
	}).catch(() => {});
}

/**
 * @param {string} [nomor] yang terbaru kalau tidak diisi
 * @returns {Promise<{proyek: object, dokumen: object, asli: HTMLCanvasElement|null}|null>} dokumen untuk FileOpen.load_document()
 */
export async function bacaProyek(nomor) {
	const daftar = await daftarProyek();
	const proyek = nomor ? daftar.find((satu) => satu.id == nomor) : daftar[0];
	if (proyek == null) {
		return null;
	}
	const baca = async (kunci) => {
		if (kunci == null) {
			return null;
		}
		const blob = await transaksi('readonly', (_, tempat) => tempat.get(kunci));
		const gambar = await createImageBitmap(blob);
		const kanvas = Object.assign(document.createElement('canvas'), { width: gambar.width, height: gambar.height });
		kanvas.getContext('2d').drawImage(gambar, 0, 0);
		gambar.close();
		return kanvas;
	};
	const data = [];
	const layers = [];
	for (const { kunciGambar, kunciMask, ...layer } of proyek.layers) {
		if (kunciGambar || kunciMask) {
			data.push({ id: layer.id, data: await baca(kunciGambar), mask: await baca(kunciMask) });
		}
		layers.push(layer);
	}
	return { proyek, dokumen: { info: proyek.info, user_fonts: proyek.user_fonts, layers, data }, asli: await baca(proyek.asli) };
}
