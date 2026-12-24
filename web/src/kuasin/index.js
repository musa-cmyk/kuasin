/*
 * Tampilan HP Kuasin di atas mesin miniPaint. Dimuat oleh main.js hanya di kuasin.html.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import app from './../js/app.js';
import config from './../js/config.js';
import { el, cari, tombolIkon, ambilAlihPesan, pesan, tanya, tutupPertanyaan, lembarAktif, saatLembar, hilangkanLembar } from './ui.js';
import { ikon } from './ikon.js';
import { t } from './teks.js';
import { ambil, ingat } from './simpanan.js';
import { ALAT_CEPAT, bukaTeks, lupakanCetak } from './cepat.js';
import { bilahLengkap, perbaruiLengkap, simpanMode, gambarLayer } from './lengkap.js';
import { pasangSentuhan, sentuhKeMesin, aturPenanganDasar, paskan, ingatAsli, lupakanAsli } from './tampilan.js';
import * as Foto from './foto.js';
import { bukaSimpan } from './simpan.js';
import * as Proyek from './proyek.js';
import { jembatan } from './jembatan.js';
import { ai_hp } from './ai-hp.js';

const akar = document.documentElement;
const tombol = {};
let lengkap = false;

/** paling banyak piksel yang dikerjakan, menurut memori HP (GB) */
export function batasPiksel() {
	const memori = config.device_memory || navigator.deviceMemory || 4;
	return (memori >= 12 ? 50 : memori >= 8 ? 36 : memori >= 6 ? 24 : memori >= 4 ? 16 : 12) * 1e6;
}

const adaFoto = () => config.WIDTH != null && !cari('k-app').classList.contains('k-tanpafoto');

//kerangka

function gambarAtas() {
	tombol.urung = tombolIkon('urung', t('Urungkan'), urungkan);
	tombol.ulang = tombolIkon('ulang', t('Ulangi'), ulangi);
	tombol.mode = el('button', { class: 'k-mode', onclick: () => aturMode(false) }, t('Mode Cepat'));
	tombol.simpan = el('button', { class: 'k-simpan', onclick: bukaSimpan }, el('span', {}, t('Simpan')));
	cari('k-atas').replaceChildren(tombolIkon('kembali', t('Kembali'), kembali), tombol.urung, tombol.ulang, el('span', { class: 'k-jarak' }), tombol.mode, tombol.simpan);
}

function gambarBawah() {
	const bawah = cari('k-bawah');
	akar.classList.toggle('k-ada-nav', lengkap);
	if (lengkap) {
		bawah.replaceChildren(...bilahLengkap());
	}
	else {
		bawah.replaceChildren(el('div', { class: 'k-cepat' },
			ALAT_CEPAT.map(([gambar, nama, buka]) => el('button', { class: 'k-alat', 'data-alat': gambar, onclick: buka }, ikon(gambar, 23), t(nama))),
			el('button', { class: 'k-alat', 'data-alat': 'lengkap', onclick: () => aturMode(true) }, ikon('layer', 23), t('Lengkap'))));
	}
	tombol.mode.hidden = !lengkap;
	perbaruiTombol();
}

function perbaruiTombol() {
	const ada = adaFoto();
	tombol.urung.disabled = !ada || !app.State.can_undo();
	tombol.ulang.disabled = !ada || !app.State.can_redo();
	tombol.simpan.disabled = !ada;
	cari('k-bawah').querySelectorAll('.k-alat').forEach((item) => {
		item.disabled = !ada;
	});
	cari('k-bawah').hidden = !ada || (!lengkap && lembarAktif() != null);
}

/** mode a. Cepat (bawaan), b. Lengkap */
export async function aturMode(baru, ingatlah = true) {
	hilangkanLembar();
	lengkap = baru;
	if (ingatlah) {
		simpanMode(baru);
	}
	await Foto.pakaiAlat('select');
	if (!baru) {
		app.Selection.has_selection() && await app.GUI.modules['edit/selection'].deselect();
		const foto = Foto.fotoUtama();
		foto && await Foto.pilihLayer(foto);
	}
	config.hide_object_controls = !baru;
	cari('k-petunjuk').hidden = true;
	sentuhKeMesin(baru);
	aturPenanganDasar(baru ? null : ketukTeks);
	gambarBawah();
	config.need_render = true;
}

/** mode Cepat: mengetuk tulisan membuka lembar teks */
const ketukTeks = {
	ketuk(titik) {
		const layer = Foto.layerTeks(titik);
		if (layer && lembarAktif() == null) {
			bukaTeks(layer);
		}
	},
};

//urungkan

let melangkah = false;
async function langkah(maju) {
	if (melangkah || !adaFoto() || config.background_tasks > 0) {
		return;
	}
	//lembar warna, teks, dan bingkai punya perubahan sementara sendiri
	const lembar = lembarAktif();
	if (lembar && ['cahaya', 'filter', 'teks', 'putar', 'gantilatar', 'potong', 'pasfoto'].includes(lembar.nama)) {
		lembar.batal();
		return;
	}
	melangkah = true;
	try {
		await app.GUI.finish_tool_changes();
		if (maju ? app.State.can_redo() : app.State.can_undo()) {
			await (maju ? app.State.redo_action() : app.State.undo_action());
			if (!lengkap && lembar == null) {
				await Foto.pilihLayer(Foto.fotoUtama());
			}
		}
	}
	finally {
		melangkah = false;
	}
}
const urungkan = () => langkah(false);
const ulangi = () => langkah(true);

/** tombol kembali Android: tutup yang paling atas dulu, lalu bertanya kalau ada perubahan */
export async function kembali() {
	if (tutupPertanyaan()) {
		return;
	}
	const jendela = document.querySelector('#popups .popup:last-child [data-id=popup_cancel], #popups .popup:last-child [data-id=popup_close]');
	if (jendela) {
		jendela.click();
		return;
	}
	const lembar = lembarAktif();
	if (lembar) {
		if (lembar.naik) {
			lembar.naik();
		}
		else {
			lembar.batal();
		}
		return;
	}
	if (adaFoto() && Proyek.adaPerubahan()) {
		const jawaban = await tanya(t('Keluar dari foto ini?'), t('Perubahan belum disimpan ke galeri. Pekerjaan ini tetap bisa dilanjutkan dari layar utama.'), [
			{ label: t('Simpan foto'), nilai: 'simpan', jenis: 'utama' }, { label: t('Keluar'), nilai: 'keluar' }, { label: t('Tetap di sini'), nilai: null },
		]);
		if (jawaban == 'simpan') {
			bukaSimpan();
		}
		if (jawaban != 'keluar') {
			return;
		}
	}
	await keluar();
}

async function keluar() {
	await Proyek.simpanSekarang();
	tampilkanKosong();
	jembatan.keluar();
}

//membuka

/** daftar riwayat dimulai dari foto yang baru dibuka: membukanya sendiri tidak bisa diurungkan */
function kosongkanRiwayat() {
	app.State.action_history = [];
	app.State.action_history_index = 0;
	app.State.on_history_change();
}

async function siapkan(nama, nomorProyek = null) {
	lupakanCetak();
	kosongkanRiwayat();
	config.TRANSPARENCY = true;
	cari('k-app').classList.remove('k-tanpafoto');
	cari('k-kosong').hidden = true;
	document.title = 'Kuasin';
	Proyek.mulaiProyek(nama, nomorProyek);
	await aturMode(ambil('lengkap', false), false);
	paskan();
	const petunjuk = cari('k-petunjuk');
	petunjuk.textContent = t('Tahan foto untuk melihat aslinya');
	petunjuk.hidden = lengkap;
	setTimeout(() => {
		petunjuk.hidden = true;
	}, 5000);
}

/**
 * @param {Blob|string} sumber foto, PSD, atau proyek JSON
 * @param {string} nama nama berkas
 * @param {object} [info] dari aplikasi: lokasi (foto menyimpan lokasi), dikecilkan (aplikasi sudah mengecilkannya)
 */
export async function buka(sumber, nama = 'Foto', info = {}) {
	hilangkanLembar();
	await tinggalkan();
	if (typeof sumber == 'string') {
		const jawaban = await fetch(sumber);
		if (!jawaban.ok) {
			throw new Error(t('Foto ini tidak bisa dibuka.'));
		}
		sumber = await jawaban.blob();
	}
	const berlayer = /\.(psd|psb|json)$/i.test(nama) || /photoshop|json/.test(sumber.type);
	try {
		if (berlayer) {
			await app.Embed.open(sumber, { name: nama });
			await siapkan(nama);
			ingatAsli(Foto.kanvasHasil(false, 1600));
		}
		else {
			const { kanvas, dikecilkan } = await bacaFoto(sumber);
			await app.Embed.open(kanvas, { name: nama });
			ingatAsli(kanvas);
			await siapkan(nama);
			if (dikecilkan || info.dikecilkan) {
				pesan(t('Foto dikecilkan jadi') + ' ' + kanvas.width + ' × ' + kanvas.height + ' ' + t('supaya HP tidak kehabisan memori. Foto asli tidak berubah.'), 7);
			}
			kanvas.width = kanvas.height = 1;
		}
	}
	catch (galat) {
		console.warn(galat);
		pesan(t('Foto ini tidak bisa dibuka.'), 6);
		throw galat;
	}
	jembatan.aturLokasi(info.lokasi);
	Proyek.jadwalkan();
}

/** proyek sebelumnya ditulis dulu sebelum foto lain dibuka */
async function tinggalkan() {
	if (adaFoto()) {
		await Proyek.simpanSekarang();
	}
}

/** arah foto mengikuti catatan kamera, dan ukuran kerja mengikuti memori HP */
async function bacaFoto(blob) {
	const gambar = await createImageBitmap(blob, { imageOrientation: 'from-image' });
	const kecil = Math.min(1, Math.sqrt(batasPiksel() / (gambar.width * gambar.height)), 16384 / Math.max(gambar.width, gambar.height));
	const kanvas = Object.assign(document.createElement('canvas'), { width: Math.round(gambar.width * kecil), height: Math.round(gambar.height * kecil) });
	const ctx = kanvas.getContext('2d');
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
	gambar.close();
	return { kanvas, dikecilkan: kecil < 1 };
}

/** melanjutkan proyek yang disimpan otomatis */
export async function lanjutkan(nomor) {
	await tinggalkan();
	const simpanan = await Proyek.bacaProyek(typeof nomor == 'string' ? nomor : null);
	if (simpanan == null) {
		return false;
	}
	await app.FileOpen.load_document(simpanan.dokumen, 'open_json', 'Open JSON File', app.DocumentFile.create_file('proyek.json'));
	simpanan.asli ? ingatAsli(simpanan.asli) : lupakanAsli();
	await siapkan(simpanan.proyek.nama, simpanan.proyek.id);
	jembatan.aturLokasi(false);
	if (simpanan.proyek.berubah) {
		Proyek.fotoBerubah();
	}
	return true;
}

/** kanvas putih kosong */
export async function kosong(lebar = 1080, tinggi = 1350) {
	await tinggalkan();
	const kanvas = Object.assign(document.createElement('canvas'), { width: lebar, height: tinggi });
	const ctx = kanvas.getContext('2d');
	ctx.fillStyle = '#ffffff';
	ctx.fillRect(0, 0, lebar, tinggi);
	await app.Embed.open(kanvas, { name: 'Kanvas' });
	ingatAsli(kanvas);
	await siapkan('Kanvas');
	Proyek.jadwalkan();
}

/** hanya terlihat di peramban: di HP, layar utama dibuat aplikasi Android */
async function tampilkanKosong() {
	hilangkanLembar();
	cari('k-app').classList.add('k-tanpafoto');
	const pilih = el('input', { type: 'file', accept: 'image/*,.psd,.json', hidden: true, onchange: () => pilih.files[0] && buka(pilih.files[0], pilih.files[0].name) });
	const isi = [
		el('img', { src: 'images/logo.svg', alt: '' }), el('p', {}, t('Buka foto untuk mulai menyunting. Semua dikerjakan di perangkat ini.')), pilih,
		el('button', { class: 'k-utama', onclick: () => pilih.click() }, t('Buka foto')),
	];
	if ((await Proyek.daftarProyek()).length > 0) {
		isi.push(el('button', { class: 'k-kedua', onclick: lanjutkan }, t('Lanjutkan yang terakhir')));
	}
	cari('k-kosong').replaceChildren(...isi);
	cari('k-kosong').hidden = false;
	perbaruiTombol();
}

//tema dan bahasa

export function aturTema(tema) {
	akar.dataset.tema = tema == 'gelap' ? 'gelap' : 'terang';
	ingat('tema', akar.dataset.tema);
	app.GUI.change_theme(tema == 'gelap' ? 'dark' : 'light');
}

export async function aturBahasa(bahasa) {
	akar.lang = bahasa == 'en' ? 'en' : 'id';
	ingat('bahasa', akar.lang);
	if (akar.lang == 'id') {
		await app.GUI.Tools_translate.load_language('id');
	}
	app.GUI.Tools_translate.translate(akar.lang);
	hilangkanLembar();
	gambarAtas();
	gambarBawah();
	if (!adaFoto()) {
		tampilkanKosong();
	}
}

/** bagian mesin yang di HP dikerjakan aplikasi: AI dan papan klip */
function pakaiAplikasi() {
	config.ai_runner = ai_hp;
	app.GUI.modules['edit/copy'].copy_to_clipboard = async function () {
		try {
			const kanvas = this.get_canvas();
			await jembatan.salin(await new Promise((selesai) => kanvas.toBlob(selesai, 'image/png')));
			pesan(t('Disalin. Bisa ditempel di aplikasi lain.'));
			return true;
		}
		catch (galat) {
			pesan(galat.message, 5);
			return false;
		}
	};
	app.FileOpen.paste_from_clipboard = async function () {
		const gambar = await jembatan.tempel();
		if (gambar == null) {
			pesan(t('Tidak ada gambar di papan klip.'));
		}
		else {
			await this.open_pasted_files([new File([gambar], 'Tempelan.png', { type: gambar.type })]);
		}
		return true;
	};
	const catat = (teks) => jembatan.kabari('galat', String(teks).slice(0, 600));
	window.addEventListener('error', (acara) => catat(acara.message + ' ' + (acara.filename || '').split('/').pop() + ':' + acara.lineno));
	window.addEventListener('unhandledrejection', (acara) => catat(acara.reason && (acara.reason.stack || acara.reason.message) || acara.reason));
}

function aturSkala() {
	const k = Math.round(1 / (window.visualViewport?.scale || 1) * 100) / 100 || 1;
	config.ui_scale = k;
	akar.style.setProperty('--k', k);
	akar.style.setProperty('--t', window.innerHeight / k + 'px');
	akar.classList.toggle('k-hp', k > 1);
}

export async function mulai() {
	aturSkala();
	window.addEventListener('resize', aturSkala);
	const alamat = new URLSearchParams(location.search);
	if (alamat.get('memori')) {
		config.device_memory = Number(alamat.get('memori'));
	}
	config.ai_quality = ambil('mutu', 'otomatis');
	ambilAlihPesan();
	if (jembatan.ada()) {
		pakaiAplikasi();
	}
	pasangSentuhan({ urungkan, labelAsli: () => t('Foto asli') });

	//riwayat berubah: tombol, layer, dan simpan otomatis
	const lama = app.State.on_history_change;
	app.State.on_history_change = function () {
		lama.call(this);
		document.title = 'Kuasin';
		perbaruiTombol();
		perbaruiLengkap();
		if (adaFoto() && (app.State.can_undo() || app.State.can_redo())) {
			Proyek.fotoBerubah();
		}
	};
	//layer dipilih lewat foto
	const gambarDaftar = app.GUI.GUI_layers.render_layers;
	app.GUI.GUI_layers.render_layers = function () {
		gambarDaftar.call(this);
		lengkap && gambarLayer();
	};
	//pengaturan alat ada di lembar yang bisa digulir, tidak perlu dilipat
	app.GUI.GUI_tools.layout_attributes = () => {};
	saatLembar((lembar) => {
		cari('k-kanvas').classList.toggle('k-rapat', lembar != null);
		if (lembar) {
			cari('k-petunjuk').hidden = true;
		}
		perbaruiTombol();
		perbaruiLengkap();
	});
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState == 'hidden' && adaFoto()) {
			Proyek.simpanSekarang();
		}
	});

	await aturBahasa(akar.lang);
	await tampilkanKosong();
	window.Kuasin = { kabar: jembatan.kabari, buka, lanjutkan, kosong, kembali, aturTema, aturBahasa, aturMode, simpan: bukaSimpan, simpanSekarang: Proyek.simpanSekarang, hapusProyek: Proyek.hapusProyek, daftarProyek: Proyek.daftarProyek, adaPerubahan: Proyek.adaPerubahan };
	//untuk uji otomatis: pengganti model AI, supaya uji tidak butuh unduhan
	window.Kuasin.uji = {
		gantiHapusLatar: (aksi) => {
			app.GUI.modules['image/remove_background'].remove_background = aksi;
		},
		jalankan: (id, perubahan) => Foto.jalankan(id, id, Object.entries(perubahan).map(([layer, isi]) => new app.Actions.Update_layer_action(Number(layer), isi))),
	};
	akar.classList.add('k-siap');
	jembatan.kabari('siap');
}
