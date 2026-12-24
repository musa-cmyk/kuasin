/*
 * Bagian kecil tampilan HP: tombol, lembar bawah, penggeser, pesan, dan pertanyaan.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import alertify from './../../node_modules/alertifyjs/build/alertify.min.js';
import app from './../js/app.js';
import { ikon } from './ikon.js';
import { t } from './teks.js';

/** el('button', { class: 'k', onclick }, 'isi', anak) */
export function el(nama, sifat = {}, ...isi) {
	const elemen = document.createElement(nama);
	if (nama == 'button') {
		elemen.type = 'button';
	}
	for (const [kunci, nilai] of Object.entries(sifat)) {
		if (nilai == null || nilai === false) {
			continue;
		}
		if (kunci.startsWith('on')) {
			elemen.addEventListener(kunci.slice(2), nilai);
		}
		else if (kunci == 'style') {
			elemen.style.cssText = nilai;
		}
		else if (['value', 'checked', 'disabled', 'hidden', 'min', 'max', 'step', 'type'].includes(kunci) && kunci in elemen) {
			elemen[kunci] = nilai;
		}
		else {
			elemen.setAttribute(kunci, nilai);
		}
	}
	elemen.append(...isi.flat(Infinity).filter((anak) => anak != null));
	return elemen;
}

export const cari = (id) => document.getElementById(id);

export function tombolIkon(nama, label, aksi, lain = {}) {
	return el('button', { class: 'k-ikon', 'aria-label': label, onclick: aksi, ...lain }, ikon(nama));
}

export function chip(label, aksi, { gambar, dipilih, kelas = '' } = {}) {
	return el('button', { class: 'k-chip ' + kelas + (gambar ? ' k-besar' : ''), 'aria-pressed': dipilih == null ? null : String(!!dipilih), onclick: aksi },
		gambar ? ikon(gambar, 23) : null, label);
}

/** satu baris pilihan, satu yang aktif */
export function pilihan(daftar, awal, saat, kelas = '') {
	const baris = el('div', { class: 'k-baris ' + kelas });
	const tandai = (nilai) => tombol.forEach(([isi, tombol]) => tombol.setAttribute('aria-pressed', String(isi === nilai)));
	const tombol = daftar.map(({ nilai, label, gambar }) => [nilai, chip(label, () => {
		tandai(nilai);
		saat(nilai);
	}, { gambar, dipilih: nilai === awal })]);
	baris.append(...tombol.map((item) => item[1]));
	baris.tandai = tandai;
	return baris;
}

const WARNA = ['#FFFFFF', '#15191F', '#E5484D', '#F5B301', '#3FA45B', '#2F8FD6', '#8E5BD0', '#F29BB2', '#8C6A4F'];

/** pilihan warna, warna terakhir bebas */
export function pilihanWarna(awal, saat, { depan = [], warna = WARNA } = {}) {
	const baris = el('div', { class: 'k-baris', role: 'group', 'aria-label': t('Warna') });
	const tandai = (aktif) => [...baris.children].forEach((anak) => anak.setAttribute('aria-pressed', String(anak === aktif)));
	const tambah = (label, latar, kelas, aksi) => {
		const tombol = el('button', { class: 'k-bulat', 'aria-label': label, 'aria-pressed': 'false', onclick: () => {
			tandai(tombol);
			aksi();
		} }, el('i', { class: kelas, style: latar ? 'background:' + latar : '' }));
		baris.append(tombol);
		return tombol;
	};
	for (const item of depan) {
		const tombol = tambah(item.label, item.latar, item.kelas || '', () => saat(item.nilai));
		if (item.nilai === awal) tandai(tombol);
	}
	for (const kode of warna) {
		const tombol = tambah(kode, kode, '', () => saat(kode));
		if (String(awal).toLowerCase() == kode.toLowerCase()) tandai(tombol);
	}
	const bebas = el('label', { class: 'k-bulat', 'aria-label': t('Warna lain'), 'aria-pressed': 'false' },
		el('i', { class: 'k-pelangi' }, el('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(awal) ? awal : '#F5B301', oninput: (acara) => {
			tandai(bebas);
			saat(acara.target.value);
		} })));
	baris.append(bebas);
	return baris;
}

/**
 * penggeser dengan angka besar
 *
 * @returns {HTMLElement} dengan atur({label, min, max, nilai})
 */
export function penggeser({ label, min = 0, max = 100, nilai = 0, satuan = '', saat, selesai }) {
	const nomor = el('output');
	const nama = el('label');
	const isi = el('u');
	const bulat = el('b');
	const masukan = el('input', { type: 'range' });
	const rel = el('div', { class: 'k-rel' }, isi, bulat, masukan);
	const wadah = el('div', { class: 'k-geser' }, el('div', {}, nama, nomor), rel);
	let dua = false;
	const gambar = () => {
		const angka = Number(masukan.value);
		const bagian = (angka - masukan.min) / (masukan.max - masukan.min) * 100;
		const awal = dua ? 50 : 0;
		isi.style.left = Math.min(awal, bagian) + '%';
		isi.style.width = Math.abs(bagian - awal) + '%';
		bulat.style.left = 'calc(' + bagian + '% + ' + (13 - bagian * 0.26) + 'px)';
		nomor.textContent = (dua && angka > 0 ? '+' : '') + angka.toLocaleString(document.documentElement.lang) + satuan;
	};
	wadah.atur = (baru) => {
		if (baru.label != null) {
			nama.textContent = baru.label;
			masukan.setAttribute('aria-label', baru.label);
		}
		masukan.min = baru.min ?? masukan.min;
		masukan.max = baru.max ?? masukan.max;
		dua = Number(masukan.min) < 0;
		rel.classList.toggle('k-dua', dua);
		masukan.value = baru.nilai ?? masukan.value;
		gambar();
	};
	masukan.addEventListener('input', () => {
		//mudah kembali ke nol
		if (dua && Math.abs(masukan.value) <= (masukan.max - masukan.min) * 0.012) {
			masukan.value = 0;
		}
		gambar();
		saat && saat(Number(masukan.value));
	});
	masukan.addEventListener('change', () => selesai && selesai(Number(masukan.value)));
	wadah.masukan = masukan;
	wadah.atur({ label, min, max, nilai });
	return wadah;
}

//lembar bawah

let lembar = null;
const pendengar = [];

/** dipanggil setiap lembar dibuka atau ditutup */
export function saatLembar(aksi) {
	pendengar.push(aksi);
}

export function lembarAktif() {
	return lembar;
}

/**
 * @param {object} isi
 * @param {string} isi.judul
 * @param {Node[]} isi.isi
 * @param {function} [isi.pakai] tombol centang, lembar ditutup setelahnya. Batal kalau hasilnya false.
 * @param {function} [isi.batal] tombol silang dan tombol kembali
 * @param {function} [isi.tutup] selalu dipanggil saat lembar hilang
 * @param {Node[]} [isi.kanan] tombol di kanan judul, menggantikan centang
 */
export function bukaLembar({ judul, isi, pakai, batal, tutup, kanan, kiri = false, tinggi = false, nama = '' }) {
	hilangkanLembar();
	const wadah = cari('k-lembar');
	const ini = {
		nama,
		async pakai() {
			if (lembar !== ini || ini.sibuk) return;
			ini.sibuk = true;
			try {
				if (pakai && await pakai() === false) return;
			}
			finally {
				ini.sibuk = false;
			}
			if (lembar === ini) hilangkanLembar();
		},
		async batal() {
			if (lembar !== ini || ini.sibuk) return;
			ini.sibuk = true;
			if (batal) await batal();
			if (lembar === ini) hilangkanLembar();
		},
		tutup,
	};
	const kepala = el('div', { class: 'k-kepala' + (kiri ? ' k-kiri' : '') },
		kiri ? null : tombolIkon('tutup', pakai ? t('Batal') : t('Tutup'), ini.batal),
		el('h1', {}, judul),
		kanan || (pakai ? tombolIkon('pakai', t('Pakai'), ini.pakai) : kiri ? tombolIkon('tutup', t('Tutup'), ini.batal) : el('span', { style: 'width:48px' })));
	wadah.replaceChildren(kepala, el('div', { class: 'k-isi' }, isi));
	wadah.classList.toggle('k-tinggi', tinggi);
	wadah.setAttribute('aria-label', judul);
	wadah.hidden = false;
	wadah.style.animation = 'none';
	void wadah.offsetWidth;
	wadah.style.animation = '';
	lembar = ini;
	pendengar.forEach((aksi) => aksi(ini));
	return ini;
}

export function hilangkanLembar() {
	if (lembar == null) {
		return;
	}
	const lama = lembar;
	lembar = null;
	cari('k-lembar').hidden = true;
	if (lama.tutup) {
		lama.tutup();
	}
	pendengar.forEach((aksi) => aksi(null));
}

//pesan singkat

/**
 * @param {string|Node} isi
 * @param {number} lama detik, 0 = sampai ditutup
 * @returns {{setContent: function, dismiss: function}} sama seperti milik alertify
 */
export function pesan(isi, lama = 3) {
	const kotak = el('div', {}, isi);
	const wadah = cari('k-pesan');
	while (wadah.children.length > 2) {
		wadah.firstChild.remove();
	}
	wadah.append(kotak);
	const catatan = {
		setContent: (baru) => kotak.replaceChildren(baru),
		dismiss: () => kotak.remove(),
	};
	if (lama > 0) {
		setTimeout(catatan.dismiss, lama * 1000);
		kotak.addEventListener('click', catatan.dismiss);
	}
	return catatan;
}

/** kalimat mesin, juga yang diikuti angka: "Removing object... 40%" */
function terjemahkan(isi) {
	if (typeof isi != 'string') {
		return isi;
	}
	const kamus = (teks) => app.GUI.Tools_translate.get_text(teks);
	const bersih = Object.assign(document.createElement('div'), { innerHTML: isi }).textContent;
	const utuh = kamus(bersih);
	if (utuh != bersih) {
		return utuh;
	}
	const bagian = bersih.match(/^(.+?)((?:\.{3}|: ).*)$/);
	return bagian ? kamus(bagian[1]) + bagian[2] : bersih;
}

/** pesan mesin memakai kotak pesan Kuasin */
export function ambilAlihPesan() {
	for (const jenis of ['error', 'success', 'message', 'warning', 'notify']) {
		alertify[jenis] = (isi, lama) => {
			if (jenis == 'notify') {
				lama = 3;
			}
			const catatan = pesan(terjemahkan(isi), typeof lama == 'number' ? lama : jenis == 'error' ? 5 : 3);
			return { ...catatan, setContent: (baru) => catatan.setContent(terjemahkan(baru)) };
		};
	}
}

//pertanyaan

let pertanyaan = null;

/**
 * @param {string} judul
 * @param {string} isi
 * @param {{label: string, nilai: *, jenis: string}[]} jawaban jenis: utama, kedua, hapus
 * @returns {Promise<*>} null kalau ditutup
 */
export function tanya(judul, isi, jawaban) {
	pertanyaan && pertanyaan(null);
	return new Promise((selesai) => {
		const jawab = (nilai) => {
			latar.remove();
			pertanyaan = null;
			selesai(nilai);
		};
		const latar = el('div', { class: 'k-tanya', role: 'dialog', 'aria-modal': 'true', 'aria-label': judul, onclick: (acara) => acara.target === latar && jawab(null) },
			el('div', {}, el('h1', {}, judul), isi ? el('p', {}, isi) : null,
				jawaban.map(({ label, nilai, jenis = 'kedua' }) =>
					el('button', { class: jenis == 'utama' ? 'k-utama' : 'k-kedua' + (jenis == 'hapus' ? ' k-hapus' : ''), onclick: () => jawab(nilai) }, label))));
		pertanyaan = jawab;
		document.body.append(latar);
	});
}

export function tutupPertanyaan() {
	if (pertanyaan == null) {
		return false;
	}
	pertanyaan(null);
	return true;
}
