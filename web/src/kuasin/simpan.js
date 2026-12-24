/*
 * Menyimpan foto: format, mutu, dan batas ukuran berkas. Berkas baru selalu dibuat dari piksel, jadi lokasi dan data kamera
 * foto asli tidak ikut.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import app from './../js/app.js';
import config from './../js/config.js';
import { el, pilihan, penggeser, bukaLembar, pesan, tanya } from './ui.js';
import { t } from './teks.js';
import { kanvasHasil } from './foto.js';
import { cetak } from './cepat.js';
import { ambil, ingat } from './simpanan.js';
import { jembatan } from './jembatan.js';
import { tandaiTersimpan, namaProyek } from './proyek.js';

const JENIS = { JPG: ['image/jpeg', 'jpg'], PNG: ['image/png', 'png'], WEBP: ['image/webp', 'webp'] };
const BATAS = [['Tanpa batas', 0], ['1 MB', 1000], ['500 KB', 500], ['200 KB', 200], ['100 KB', 100]];

/** apakah ada bagian transparan, dilihat dari gambar kecil */
export function adaTransparan() {
	const kecil = kanvasHasil(false, 160);
	const { data } = kecil.getContext('2d').getImageData(0, 0, kecil.width, kecil.height);
	for (let i = 3; i < data.length; i += 4) {
		if (data[i] < 250) {
			return true;
		}
	}
	return false;
}

const jadiBlob = (kanvas, jenis, mutu) => app.FileSave.encode(kanvas, jenis, mutu);

function kecilkan(kanvas, bagian) {
	const hasil = document.createElement('canvas');
	hasil.width = Math.max(1, Math.round(kanvas.width * bagian));
	hasil.height = Math.max(1, Math.round(kanvas.height * bagian));
	const ctx = hasil.getContext('2d');
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(kanvas, 0, 0, hasil.width, hasil.height);
	return hasil;
}

/**
 * @param {HTMLCanvasElement} kanvas
 * @param {string} jenis
 * @param {number} mutu 1-100
 * @param {number} batas KB, 0 = tanpa batas
 * @returns {Promise<{blob: Blob, lebar: number, tinggi: number}>} selalu di bawah batas
 */
export async function buatBerkas(kanvas, jenis, mutu, batas) {
	const maks = batas * 1000;
	let kini = kanvas;
	for (;;) {
		let blob = await jadiBlob(kini, jenis, mutu / 100);
		if (!batas || blob.size <= maks) {
			return { blob, lebar: kini.width, tinggi: kini.height };
		}
		if (jenis != 'PNG') {
			//mutu tertinggi yang masih muat, tidak lebih rendah dari 45: di bawah itu lebih baik gambarnya dikecilkan
			let rendah = 45;
			let tinggi = mutu;
			let muat = null;
			blob = await jadiBlob(kini, jenis, rendah / 100);
			if (blob.size <= maks) {
				muat = blob;
				while (tinggi - rendah > 3) {
					const tengah = Math.round((tinggi + rendah) / 2);
					const coba = await jadiBlob(kini, jenis, tengah / 100);
					if (coba.size <= maks) {
						muat = coba;
						rendah = tengah;
					}
					else {
						tinggi = tengah;
					}
				}
				return { blob: muat, lebar: kini.width, tinggi: kini.height };
			}
		}
		const bagian = Math.min(0.9, Math.max(0.3, Math.sqrt(maks / blob.size) * 0.96));
		kini = kecilkan(kini, bagian);
	}
}

/** menulis kerapatan cetak di kepala JPG, supaya pasfoto tercetak sesuai ukurannya */
export async function tulisKerapatan(blob, lebar, cm) {
	const data = new Uint8Array(await blob.arrayBuffer());
	const jfif = data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF && data[3] == 0xE0 && data[6] == 0x4A && data[7] == 0x46;
	if (!jfif) {
		return blob;
	}
	const dpi = Math.min(65535, Math.round(lebar / (cm / 2.54)));
	data.set([1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255], 13);
	return new Blob([data], { type: 'image/jpeg' });
}

export const tulisUkuran = (bita) => bita >= 1e6
	? (bita / 1e6).toLocaleString(document.documentElement.lang, { maximumFractionDigits: 1 }) + ' MB'
	: Math.max(1, Math.round(bita / 1000)).toLocaleString(document.documentElement.lang) + ' KB';

export async function bukaSimpan() {
	await app.GUI.finish_tool_changes();
	const transparan = adaTransparan();
	const isi = { jenis: transparan ? 'PNG' : ambil('jenis', 'JPG'), mutu: ambil('mutuSimpan', 90), batas: 0, lokasi: false };
	let kanvas = null;
	let kanvasPutih = null;
	let urutan = 0;
	let hasil = null;
	const ukuran = el('b', {}, '…');
	const berkas = el('b', {}, '…');
	const hitung = () => {
		const ini = ++urutan;
		hasil = (async () => {
			berkas.textContent = '…';
			await new Promise((lanjut) => setTimeout(lanjut, 60));
			if (ini != urutan) {
				return null;
			}
			const putih = isi.jenis == 'JPG';
			const sumber = putih ? (kanvasPutih ||= kanvasHasil(true)) : (kanvas ||= kanvasHasil(false));
			let jadi = await buatBerkas(sumber, isi.jenis, isi.mutu, isi.batas);
			if (putih && cetak && cetak.lebar == config.WIDTH && cetak.tinggi == config.HEIGHT) {
				jadi = { ...jadi, blob: await tulisKerapatan(jadi.blob, jadi.lebar, cetak.cm) };
			}
			if (ini == urutan) {
				berkas.textContent = tulisUkuran(jadi.blob.size);
				ukuran.textContent = jadi.lebar + ' × ' + jadi.tinggi + ' px';
			}
			return jadi;
		})();
		hasil.catch((galat) => {
			berkas.textContent = '–';
			pesan(galat.message);
		});
		return hasil;
	};
	const mutu = penggeser({ label: t('Mutu'), min: 40, max: 100, nilai: isi.mutu, saat: (angka) => {
		isi.mutu = angka;
	}, selesai: (angka) => {
		ingat('mutuSimpan', angka);
		hitung();
	} });
	const ket = el('p', { class: 'k-catatan' });
	const aturKet = () => {
		mutu.hidden = isi.jenis == 'PNG';
		ket.textContent = isi.jenis == 'JPG' && transparan ? t('JPG tidak bisa transparan. Bagian kosong jadi putih.') : t('Foto asli tidak diubah.');
	};
	aturKet();
	const tombol = el('button', { class: 'k-utama', async onclick() {
		tombol.disabled = true;
		try {
			const jadi = await hasil || await hitung();
			const nama = namaBerkas(JENIS[isi.jenis][1]);
			const alamat = await jembatan.simpan(jadi.blob, nama, { lokasi: isi.lokasi });
			tandaiTersimpan();
			lembar.batal();
			setelahSimpan(jadi, nama, alamat);
		}
		catch (galat) {
			tombol.disabled = false;
			pesan(t('Foto belum tersimpan.') + ' ' + galat.message, 6);
		}
	} }, t('Simpan ke galeri'));
	const lembar = bukaLembar({
		judul: t('Simpan foto'), nama: 'simpan', tinggi: true,
		isi: [
			pilihan(Object.keys(JENIS).map((jenis) => ({ label: jenis == 'WEBP' ? 'WebP' : jenis, nilai: jenis })), isi.jenis, (jenis) => {
				isi.jenis = jenis;
				if (!transparan) ingat('jenis', jenis);
				aturKet();
				hitung();
			}, 'k-rata'),
			mutu,
			el('div', { class: 'k-label' }, t('Batas ukuran berkas')),
			pilihan(BATAS.map(([label, nilai]) => ({ label: t(label), nilai })), 0, (batas) => {
				isi.batas = batas;
				hitung();
			}),
			el('div', { class: 'k-ringkas' }, el('span', {}, t('Ukuran'), ' ', ukuran), el('span', {}, t('Berkas'), ' ', berkas)),
			jembatan.adaLokasi() ? el('label', { class: 'k-pilihan' }, el('input', { type: 'checkbox', async onchange(acara) {
				isi.lokasi = acara.target.checked && await jembatan.mintaLokasi();
				if (acara.target.checked && !isi.lokasi) {
					acara.target.checked = false;
					pesan(t('Foto ini tidak punya lokasi, atau Android tidak memberikannya.'), 5);
				}
			} }), el('span', {}, el('b', {}, t('Sertakan lokasi foto')), t('Biasanya dibuang, supaya tempat foto diambil tidak ikut terbagikan.'))) : null,
			tombol, ket,
		],
		tutup() {
			urutan++;
		},
	});
	hitung();
}

function namaBerkas(akhiran) {
	const dasar = namaProyek().replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[^\p{L}\p{N} ._-]+/gu, '').trim().slice(0, 60) || 'Kuasin';
	return dasar + '-kuasin.' + akhiran;
}

async function setelahSimpan({ blob }, nama, alamat) {
	const jawaban = await tanya(t('Foto tersimpan'), jembatan.tempat(), [
		{ label: t('Bagikan'), nilai: 'bagikan', jenis: 'utama' }, { label: t('Lanjut menyunting'), nilai: 'lanjut' },
	]);
	if (jawaban == 'bagikan') {
		jembatan.bagikan(blob, nama, alamat);
	}
}

/** proyek dengan semua layer, atau PSD, dari menu mode Lengkap */
export async function simpanBerlayer(jenis) {
	await app.GUI.finish_tool_changes();
	const blob = await app.Embed.export({ type: jenis });
	await jembatan.simpan(blob, namaBerkas(jenis.toLowerCase()), { dokumen: true });
	pesan(t('Berkas tersimpan.'));
}
