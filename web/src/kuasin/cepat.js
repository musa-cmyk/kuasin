/*
 * Mode Cepat: sepuluh pekerjaan yang paling sering, masing-masing satu lembar.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import app from './../js/app.js';
import config from './../js/config.js';
import { apply_adjustment, compile_adjustment } from './../js/libs/adjustments.js';
import { needs_download } from './../js/libs/ai/ai.js';
import { jembatan } from './jembatan.js';
import { el, chip, pilihan, pilihanWarna, penggeser, bukaLembar, pesan, cari, tombolIkon, lembarAktif, hilangkanLembar } from './ui.js';
import { ikon } from './ikon.js';
import { t } from './teks.js';
import * as Foto from './foto.js';
import { aturPenangan, sentuhKeMesin, pantauLetak, paskan, skala } from './tampilan.js';
import { ingat, ambil } from './simpanan.js';

export const ALAT_CEPAT = [
	['potong', 'Potong', bukaPotong], ['putar', 'Putar', bukaPutar], ['cahaya', 'Cahaya', bukaCahaya],
	['filter', 'Filter', bukaFilter], ['teks', 'Teks', () => bukaTeks()], ['coret', 'Coret', bukaCoret],
	['latar', 'Hapus latar', bukaLatar], ['objek', 'Hapus objek', bukaObjek], ['ukuran', 'Ukuran', bukaUkuran],
];

/** batal: kembali ke langkah riwayat saat lembar dibuka */
function titikBalik() {
	const langkah = app.State.action_history_index;
	return () => app.State.go_to(langkah);
}

function butuhFoto() {
	const foto = Foto.fotoUtama();
	if (foto == null) {
		pesan(t('Belum ada foto di kanvas ini. Tambahkan foto lewat mode Lengkap.'), 5);
	}
	return foto;
}

//potong dan pasfoto

const RASIO = [['Bebas', null], ['Asli', 'asli'], ['1:1', 1], ['4:5', 4 / 5], ['3:4', 3 / 4], ['9:16', 9 / 16], ['16:9', 16 / 9]];
const PASFOTO = [['2 × 3', 2, 3], ['3 × 4', 3, 4], ['4 × 6', 4, 6]];

/** bingkai potong yang bisa ditarik */
function bingkaiPotong() {
	const kotak = el('div', { class: 'k-bingkai k-potong' }, el('i'), el('i'), el('i'), el('i'));
	cari('k-sentuh').append(kotak);
	let rasio = null;
	let area = { x: 0, y: 0, w: config.WIDTH, h: config.HEIGHT };
	let tarik = null;
	const gambar = ({ zoom, kiri, atas }) => {
		kotak.style.left = kiri + area.x * zoom + 'px';
		kotak.style.top = atas + area.y * zoom + 'px';
		kotak.style.width = area.w * zoom + 'px';
		kotak.style.height = area.h * zoom + 'px';
	};
	let terakhir = null;
	const lepasPantau = pantauLetak((letak) => {
		terakhir = letak;
		gambar(letak);
	});
	const pas = () => {
		const w = Math.min(config.WIDTH, config.HEIGHT * rasio);
		return { w, h: w / rasio };
	};
	aturPenangan({
		tekan(titik, letak) {
			const dekat = 30 * skala() / letak.zoom;
			const sisi = (nilai, a, b) => Math.abs(nilai - a) < Math.abs(nilai - b) ? (Math.abs(nilai - a) < dekat ? -1 : 0) : (Math.abs(nilai - b) < dekat ? 1 : 0);
			const didalam = titik.x > area.x - dekat && titik.x < area.x + area.w + dekat && titik.y > area.y - dekat && titik.y < area.y + area.h + dekat;
			if (!didalam) {
				return false;
			}
			tarik = { titik, awal: { ...area }, sx: sisi(titik.x, area.x, area.x + area.w), sy: sisi(titik.y, area.y, area.y + area.h) };
			if (rasio && (tarik.sx == 0) != (tarik.sy == 0)) {
				//sisi pada rasio tetap: seperti sudut terdekat
				if (tarik.sx == 0) tarik.sx = titik.x < area.x + area.w / 2 ? -1 : 1;
				else tarik.sy = titik.y < area.y + area.h / 2 ? -1 : 1;
			}
			return true;
		},
		geser(titik) {
			const { awal, sx, sy } = tarik;
			const dx = titik.x - tarik.titik.x;
			const dy = titik.y - tarik.titik.y;
			const kecil = Math.min(config.WIDTH, config.HEIGHT, 40 * skala() / config.ZOOM);
			if (sx == 0 && sy == 0) {
				area.x = Math.max(0, Math.min(config.WIDTH - awal.w, awal.x + dx));
				area.y = Math.max(0, Math.min(config.HEIGHT - awal.h, awal.y + dy));
			}
			else {
				const ruangW = sx < 0 ? awal.x + awal.w : config.WIDTH - awal.x;
				const ruangH = sy < 0 ? awal.y + awal.h : config.HEIGHT - awal.y;
				let w = Math.max(kecil, Math.min(sx == 0 ? awal.w : ruangW, awal.w + dx * sx));
				let h = Math.max(kecil, Math.min(sy == 0 ? awal.h : ruangH, awal.h + dy * sy));
				if (rasio) {
					w = Math.min(Math.max(w, h * rasio), ruangW, ruangH * rasio);
					h = w / rasio;
				}
				area = { x: sx < 0 ? awal.x + awal.w - w : awal.x, y: sy < 0 ? awal.y + awal.h - h : awal.y, w, h };
			}
			gambar(terakhir);
			saatUbah && saatUbah(area);
		},
		lepas() {
			tarik = null;
		},
	});
	let saatUbah = null;
	return {
		area: () => area,
		saat(aksi) {
			saatUbah = aksi;
			aksi(area);
		},
		aturRasio(baru, atas = 0.5) {
			rasio = baru == 'asli' ? config.WIDTH / config.HEIGHT : baru;
			if (rasio) {
				const { w, h } = pas();
				area = { x: (config.WIDTH - w) / 2, y: (config.HEIGHT - h) * atas, w, h };
			}
			else {
				area = { x: 0, y: 0, w: config.WIDTH, h: config.HEIGHT };
			}
			gambar(terakhir);
			saatUbah && saatUbah(area);
		},
		buang() {
			lepasPantau();
			aturPenangan(null);
			kotak.remove();
		},
	};
}

function bukaPotong() {
	paskan();
	const bingkai = bingkaiPotong();
	const ukuran = el('p', { class: 'k-catatan' });
	bingkai.saat(({ w, h }) => {
		ukuran.textContent = Math.round(w) + ' × ' + Math.round(h) + ' px';
	});
	const baris = pilihan(RASIO.map(([label, nilai]) => ({ label: t(label), nilai })), null, (nilai) => bingkai.aturRasio(nilai));
	bukaLembar({
		judul: t('Potong'), nama: 'potong',
		isi: [ukuran, baris, el('button', { class: 'k-kedua', onclick: bukaPasfoto }, ikon('pasfoto', 20), t('Pasfoto'))], batal: () => {},
		async pakai() {
			const area = bingkai.area();
			if (Math.round(area.w) < config.WIDTH || Math.round(area.h) < config.HEIGHT) {
				await Foto.potong(area);
			}
		},
		tutup() {
			bingkai.buang();
			paskan();
		},
	});
}

/** ukuran cetak pasfoto terakhir, dipakai saat menyimpan JPG */
export let cetak = null;
export function lupakanCetak() {
	cetak = null;
}

function bukaPasfoto() {
	if (butuhFoto() == null) {
		return;
	}
	hilangkanLembar();
	const bingkai = bingkaiPotong();
	let ukuran = PASFOTO[1];
	let latar = 'tetap';
	const pakaiUkuran = (baru) => {
		ukuran = baru;
		bingkai.aturRasio(baru[1] / baru[2], 0.2);
	};
	pakaiUkuran(ukuran);
	bukaLembar({
		judul: t('Pasfoto'), nama: 'pasfoto',
		isi: [
			el('div', { class: 'k-label' }, t('Ukuran cetak, cm')),
			pilihan(PASFOTO.map((item) => ({ label: item[0], nilai: item })), ukuran, pakaiUkuran, 'k-rata'),
			el('div', { class: 'k-label' }, t('Warna latar')),
			pilihan([{ label: t('Tetap'), nilai: 'tetap' }, { label: t('Merah'), nilai: '#D5202A' }, { label: t('Biru'), nilai: '#1D6FC4' }, { label: t('Putih'), nilai: '#FFFFFF' }],
				latar, (nilai) => {
					latar = nilai;
				}, 'k-rata'),
			el('p', { class: 'k-catatan' }, t('Atur bingkai sampai wajah berada di tengah, lalu tekan centang.')),
		],
		batal: () => {},
		async pakai() {
			const area = { ...bingkai.area() };
			if (latar != 'tetap') {
				if (!await hapusLatarFoto()) {
					return false;
				}
				await Foto.jalankan('latar', 'Latar baru', await Foto.aksiLatar(latar));
				await Foto.pilihLayer(Foto.fotoUtama());
			}
			await Foto.potong(area);
			cetak = { cm: ukuran[1], lebar: config.WIDTH, tinggi: config.HEIGHT };
		},
		tutup() {
			bingkai.buang();
			paskan();
		},
	});
}

//putar

function bukaPutar() {
	const foto = butuhFoto();
	if (foto == null) {
		return;
	}
	paskan();
	const balik = titikBalik();
	let awal = null;
	let berubah = false;
	const ingatAwal = () => {
		const kini = Foto.fotoUtama();
		awal = { x: kini.x, y: kini.y, width: kini.width, height: kini.height, rotate: kini.rotate || 0, mask: kini.mask };
		berubah = false;
	};
	ingatAwal();
	const terapkan = (sudut) => Object.assign(Foto.fotoUtama(), sudut == 0 ? { x: awal.x, y: awal.y, width: awal.width, height: awal.height, rotate: awal.rotate } : Foto.hitungLurus(awal, sudut));
	const lurus = penggeser({
		label: t('Luruskan'), min: -45, max: 45, satuan: '°',
		saat(sudut) {
			terapkan(sudut);
			app.Layers.invalidate_render_cache();
			config.need_render = true;
		},
		async selesai(sudut) {
			terapkan(0);
			await Foto.jalankan('luruskan', 'Luruskan', [
				new app.Actions.Update_layer_action(Foto.fotoUtama().id, sudut == 0 ? { x: awal.x, y: awal.y, width: awal.width, height: awal.height, rotate: awal.rotate } : Foto.hitungLurus(awal, sudut)),
			], berubah ? { merge_with_history: 'luruskan' } : undefined);
			berubah = true;
		},
	});
	const arah = (cara) => async () => {
		await Foto.ubahArah(cara);
		lurus.atur({ nilai: 0 });
		ingatAwal();
		paskan();
	};
	bukaLembar({
		judul: t('Putar'), nama: 'putar', pakai: () => {}, batal: balik,
		isi: [
			el('div', { class: 'k-baris k-rata' },
				chip(t('Ke kiri'), arah('kiri'), { gambar: 'putarkiri' }), chip(t('Ke kanan'), arah('kanan'), { gambar: 'putar' }),
				chip(t('Balik datar'), arah('datar'), { gambar: 'balikdatar' }), chip(t('Balik tegak'), arah('tegak'), { gambar: 'baliktegak' })),
			lurus,
		],
		tutup: paskan,
	});
}

//cahaya dan warna

const CAHAYA = [['terang', 'Terang', 'cahaya'], ['kontras', 'Kontras', 'kontras'], ['warna', 'Warna', 'jenuh'], ['hangat', 'Hangat', 'hangat'], ['bayangan', 'Bayangan', 'bayang'], ['sorotan', 'Sorotan', 'sorot']];

function bukaCahaya() {
	if (butuhFoto() == null) {
		return;
	}
	const langsung = new Foto.Warna_langsung('Cahaya dan warna', 'Cahaya dan warna');
	const nilai = Object.fromEntries(CAHAYA.map(([kunci]) => [kunci, 0]));
	Object.assign(nilai, langsung.nilai());
	let aktif = CAHAYA[0];
	const tunjuk = () => langsung.tunjukkan(Foto.hitungWarna(nilai));
	const geser = penggeser({ label: t(aktif[1]), min: -100, max: 100, nilai: nilai.terang, saat(angka) {
		nilai[aktif[0]] = angka;
		tunjuk();
	} });
	const baris = pilihan(CAHAYA.map((item) => ({ label: t(item[1]), nilai: item, gambar: item[2] })), aktif, (item) => {
		aktif = item;
		geser.atur({ label: t(item[1]), nilai: nilai[item[0]] });
	});
	baris.prepend(chip(t('Otomatis'), () => {
		Object.assign(nilai, hitungOtomatis());
		geser.atur({ nilai: nilai[aktif[0]] });
		tunjuk();
	}, { gambar: 'oto' }));
	bukaLembar({
		judul: t('Cahaya dan warna'), nama: 'cahaya', isi: [geser, baris],
		pakai: () => langsung.pakai(Object.values(nilai).every((angka) => angka == 0)),
		batal: () => langsung.batal(),
	});
}

function contohFoto(sisi, isiPenuh) {
	const { link, width_original: w, height_original: h } = Foto.fotoUtama();
	const kecil = document.createElement('canvas');
	const besar = isiPenuh ? sisi / Math.min(w, h) : Math.min(1, sisi / Math.max(w, h));
	kecil.width = isiPenuh ? sisi : Math.max(1, Math.round(w * besar));
	kecil.height = isiPenuh ? sisi : Math.max(1, Math.round(h * besar));
	const ctx = kecil.getContext('2d', { willReadFrequently: true });
	ctx.imageSmoothingQuality = 'medium';
	ctx.drawImage(link, (kecil.width - w * besar) / 2, (kecil.height - h * besar) / 2, w * besar, h * besar);
	return { kanvas: kecil, ctx };
}

/** terang dan kontras dari sebaran cahaya foto */
export function hitungOtomatis() {
	const { kanvas, ctx } = contohFoto(200);
	const { data } = ctx.getImageData(0, 0, kanvas.width, kanvas.height);
	const cahaya = [];
	for (let i = 0; i < data.length; i += 4) {
		if (data[i + 3] > 127) {
			cahaya.push(data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722);
		}
	}
	if (cahaya.length == 0) {
		return {};
	}
	cahaya.sort((a, b) => a - b);
	const di = (bagian) => cahaya[Math.min(cahaya.length - 1, Math.floor(bagian * cahaya.length))] / 255;
	const jangkauan = di(0.98) - di(0.02);
	const tengah = Math.min(0.9, Math.max(0.1, di(0.5)));
	const batasi = (angka, a, b) => Math.round(Math.min(b, Math.max(a, angka)));
	//pangkat yang membawa cahaya tengah ke 0.47, separuh jalan supaya tetap wajar
	const pangkat = Math.log(0.47) / Math.log(tengah);
	return {
		terang: batasi(-Math.log2(pangkat) / 1.1 * 100 * 0.55, -40, 50),
		kontras: batasi((0.92 - jangkauan) * 90, 0, 50),
		warna: 12, hangat: 0, bayangan: batasi((0.12 - di(0.1)) * 200, 0, 25), sorotan: 0,
	};
}

//filter

export const FILTER = [
	['Asli', null], ['Cerah', { terang: 22, kontras: 12, warna: 24 }], ['Hangat', { terang: 6, hangat: 55, warna: 14, kontras: 8 }],
	['Sejuk', { hangat: -48, terang: 6, kontras: 10 }], ['Senja', { senja: 90, hangat: 26, warna: 18, bayangan: 10 }],
	['Tegas', { kontras: 58, warna: 16, bayangan: -10 }], ['Lembut', { kontras: -24, terang: 12, warna: -12, bayangan: 18 }],
	['Pudar', { pudar: 85, warna: -26, hangat: 10 }], ['Film', { pudar: 45, senja: 50, kontras: 26, warna: -10 }],
	['Pastel', { terang: 26, kontras: -30, warna: 18, pudar: 30 }], ['Hitam putih', { warna: -100, kontras: 14 }],
	['Hitam tegas', { warna: -100, kontras: 70, bayangan: -16 }], ['Kopi', { warna: -78, hangat: 62, pudar: 26, kontras: 10 }],
];

function bukaFilter() {
	if (butuhFoto() == null) {
		return;
	}
	const langsung = new Foto.Warna_langsung('Filter', 'Filter');
	const tersimpan = langsung.nilai();
	let aktif = FILTER.find(([nama]) => nama == tersimpan.nama) || FILTER[0];
	let kuat = langsung.awal ? langsung.awal.opacity : 100;
	const data = () => Foto.hitungWarna({ ...(aktif[1] || {}), nama: aktif[0] });
	const geser = penggeser({ label: t('Kekuatan'), nilai: kuat, satuan: '%', saat(angka) {
		kuat = angka;
		langsung.tunjukkan(data(), kuat);
	} });
	geser.hidden = aktif[1] == null;
	const baris = el('div', { class: 'k-baris' });
	const { kanvas: contoh, ctx } = contohFoto(136, true);
	const piksel = ctx.getImageData(0, 0, contoh.width, contoh.height);
	for (const item of FILTER) {
		const gambar = el('canvas', { width: 136, height: 136 });
		const hasil = new ImageData(new Uint8ClampedArray(piksel.data), piksel.width);
		if (item[1]) {
			const warna = Foto.hitungWarna(item[1]);
			for (const jenis of ['hue_saturation', 'curves']) {
				const program = compile_adjustment(warna[jenis]);
				program && apply_adjustment(hasil.data, program);
			}
		}
		gambar.getContext('2d').putImageData(hasil, 0, 0);
		const tombol = el('button', { class: 'k-chip k-gambar', 'aria-pressed': String(item === aktif), onclick: () => {
			aktif = item;
			[...baris.children].forEach((anak) => anak.setAttribute('aria-pressed', String(anak === tombol)));
			geser.hidden = item[1] == null;
			langsung.tunjukkan(data(), kuat);
		} }, gambar, t(item[0]));
		baris.append(tombol);
	}
	bukaLembar({
		judul: t('Filter'), nama: 'filter', isi: [geser, baris],
		pakai: () => langsung.pakai(aktif[1] == null || kuat == 0), batal: () => langsung.batal(),
	});
}

//teks

const HURUF = ['Plus Jakarta Sans', 'Poppins', 'Inter', 'Bebas Neue', 'Anton', 'Playfair Display', 'Lora', 'Caveat', 'Dancing Script', 'Pacifico', 'Amatic SC', 'Roboto Mono', 'Amiri'];

export async function bukaTeks(layer = null) {
	const balik = titikBalik();
	const baru = layer == null;
	const sisi = Math.min(config.WIDTH, config.HEIGHT);
	const lama = layer && layer.data[0]?.[0]?.meta || {};
	const isi = {
		tulisan: baru ? '' : layer.data.map((baris) => baris.map((potong) => potong.text).join('')).join('\n'),
		family: typeof lama.family == 'string' ? lama.family : lama.family?.name || HURUF[0],
		size: lama.size || Math.max(12, Math.round(sisi / 9)),
		warna: lama.fill_color || ambil('warnaTeks', '#FFFFFF'),
		tebal: baru ? true : !!lama.bold,
		garis: baru ? false : lama.stroke_size > 0,
		rata: layer?.params.halign || 'center',
	};
	let berubah = false;
	let pusat = baru ? { x: config.WIDTH / 2, y: config.HEIGHT / 2 } : { x: layer.x + layer.width / 2, y: layer.y + layer.height / 2 };
	const dataLayer = () => (isi.tulisan || ' ').split('\n').map((baris) => [{ text: baris, meta: {
		family: isi.family, size: isi.size, bold: isi.tebal, fill_color: isi.warna,
		stroke_size: isi.garis ? Math.max(1, Math.round(isi.size / 14 * 10) / 10) : 0,
		stroke_color: isi.warna.toUpperCase() == '#15191F' || isi.warna == '#000000' ? '#FFFFFF' : '#15191F',
	} }]);
	const params = () => ({ boundary: 'dynamic', kerning: 'metrics', text_direction: 'ltr', wrap_direction: 'ttb', halign: isi.rata, valign: 'top', wrap: 'letter' });

	//ukuran tulisan baru diketahui setelah digambar
	const tengahkan = () => new Promise((selesai) => {
		let sisa = 4;
		const cek = () => {
			if (layer && config.layers.includes(layer)) {
				layer.x = Math.round(pusat.x - layer.width / 2);
				layer.y = Math.round(pusat.y - layer.height / 2);
				config.need_render = true;
				gambarBingkai();
			}
			sisa-- > 0 ? requestAnimationFrame(cek) : selesai();
		};
		requestAnimationFrame(cek);
	});
	const terapkan = async () => {
		await document.fonts.load((isi.tebal ? '700 ' : '400 ') + '20px "' + isi.family + '"', isi.tulisan || 'A').catch(() => {});
		if (layer == null) {
			if (isi.tulisan.trim() == '') {
				return;
			}
			await Foto.jalankan('teks', 'Teks', [new app.Actions.Insert_layer_action({
				name: 'Teks', type: 'text', render_function: ['text', 'render'], is_vector: true, x: 0, y: 0, width: 10, height: 10, rotate: 0,
				params: params(), data: dataLayer(), parent_id: 0, order: app.Layers.get_sorted_layers()[0].order + 1,
			}, false)]);
			layer = config.layer;
		}
		else {
			await Foto.jalankan('teks', 'Ubah teks', [new app.Actions.Update_layer_action(layer.id, { data: dataLayer(), params: params() })],
				berubah || baru ? { merge_with_history: 'teks' } : undefined);
		}
		berubah = true;
		await tengahkan();
	};
	let antre = Promise.resolve();
	let menunggu = false;
	const perbarui = () => {
		if (menunggu) return antre;
		menunggu = true;
		antre = antre.then(() => {
			menunggu = false;
			return terapkan();
		});
		return antre;
	};

	const kotak = el('div', { class: 'k-bingkai k-kotakteks' });
	cari('k-sentuh').append(kotak);
	let letakKini = null;
	const gambarBingkai = () => {
		kotak.hidden = layer == null || !config.layers.includes(layer);
		if (kotak.hidden || letakKini == null) return;
		const { zoom, kiri, atas } = letakKini;
		const longgar = 6 * skala();
		Object.assign(kotak.style, {
			left: kiri + layer.x * zoom - longgar + 'px', top: atas + layer.y * zoom - longgar + 'px',
			width: layer.width * zoom + longgar * 2 + 'px', height: layer.height * zoom + longgar * 2 + 'px',
			transform: 'rotate(' + (layer.rotate || 0) + 'deg)',
		});
	};
	const lepasPantau = pantauLetak((letak) => {
		letakKini = letak;
		gambarBingkai();
	});
	let tarik = null;
	aturPenangan({
		tekan(titik) {
			if (layer == null || Foto.layerTeks(titik) !== layer) return false;
			tarik = { titik, awal: { ...pusat } };
			return true;
		},
		geser(titik) {
			pusat = {
				x: Math.max(0, Math.min(config.WIDTH, tarik.awal.x + titik.x - tarik.titik.x)),
				y: Math.max(0, Math.min(config.HEIGHT, tarik.awal.y + titik.y - tarik.titik.y)),
			};
			//garis tengah menarik sedikit
			const dekat = 8 * skala() / config.ZOOM;
			if (Math.abs(pusat.x - config.WIDTH / 2) < dekat) pusat.x = config.WIDTH / 2;
			if (Math.abs(pusat.y - config.HEIGHT / 2) < dekat) pusat.y = config.HEIGHT / 2;
			layer.x = Math.round(pusat.x - layer.width / 2);
			layer.y = Math.round(pusat.y - layer.height / 2);
			config.need_render = true;
			gambarBingkai();
		},
		lepas() {
			tarik = null;
		},
	});

	const tulisan = el('textarea', { class: 'k-tulis', rows: 2, placeholder: t('Tulis di sini'), 'aria-label': t('Tulisan'), oninput: () => {
		isi.tulisan = tulisan.value;
		perbarui();
	} });
	tulisan.value = isi.tulisan;
	const besar = penggeser({ label: t('Besar'), min: Math.max(6, Math.round(sisi / 60)), max: Math.max(isi.size, Math.round(sisi / 2)), nilai: isi.size, saat(angka) {
		isi.size = angka;
		perbarui();
	} });
	const huruf = pilihan(HURUF.map((nama) => ({ label: nama == 'Plus Jakarta Sans' ? 'Jakarta' : nama, nilai: nama })), isi.family, (nama) => {
		isi.family = nama;
		perbarui();
	});
	[...huruf.children].forEach((tombol, i) => {
		tombol.style.fontFamily = '"' + HURUF[i] + '"';
		tombol.style.fontSize = '15px';
	});
	const saklar = (label, gambar, kunci) => {
		const tombol = chip(label, () => {
			isi[kunci] = !isi[kunci];
			tombol.setAttribute('aria-pressed', String(isi[kunci]));
			perbarui();
		}, { dipilih: isi[kunci] });
		gambar && tombol.prepend(ikon(gambar, 18));
		return tombol;
	};
	const gaya = el('div', { class: 'k-baris' }, saklar(t('Tebal'), 'tebal', 'tebal'), saklar(t('Garis tepi'), null, 'garis'));
	const rata = ['left', 'center', 'right'];
	const tombolRata = rata.map((nilai, i) => el('button', { class: 'k-chip', 'aria-pressed': String(nilai == isi.rata), 'aria-label': [t('Rata kiri'), t('Rata tengah'), t('Rata kanan')][i], onclick: () => {
		isi.rata = nilai;
		tombolRata.forEach((tombol, j) => tombol.setAttribute('aria-pressed', String(rata[j] == nilai)));
		perbarui();
	} }, ikon(['kiri', 'tengah', 'kanan'][i], 20)));
	gaya.append(...tombolRata);

	const pasang = bukaLembar({
		judul: baru ? t('Teks') : t('Ubah teks'), nama: 'teks', tinggi: true,
		isi: [tulisan, pilihanWarna(isi.warna, (warna) => {
			isi.warna = warna;
			ingat('warnaTeks', warna);
			perbarui();
		}), besar, huruf, gaya],
		kanan: [
			baru ? null : tombolIkon('hapus', t('Hapus teks'), async () => {
				await antre;
				await balik();
				await Foto.jalankan('hapus_teks', 'Hapus teks', [new app.Actions.Delete_layer_action(layer.id)]);
				layer = null;
				pasang.selesai = true;
				pasang.batal();
			}),
			tombolIkon('pakai', t('Pakai'), () => pasang.pakai()),
		].filter(Boolean),
		async pakai() {
			await antre;
			if (layer == null) {
				return;
			}
			if (isi.tulisan.trim() == '') {
				await balik();
				if (!baru) {
					await Foto.jalankan('hapus_teks', 'Hapus teks', [new app.Actions.Delete_layer_action(layer.id)]);
				}
				return;
			}
			//letak akhir masuk riwayat bersama tulisannya
			const { x, y } = layer;
			await Foto.jalankan('teks', 'Ubah teks', [new app.Actions.Update_layer_action(layer.id, { x, y })], berubah ? { merge_with_history: 'teks' } : undefined);
		},
		async batal() {
			await antre;
			if (!pasang.selesai) {
				if (!baru && layer) {
					layer.x = awalLetak.x;
					layer.y = awalLetak.y;
				}
				await balik();
			}
		},
		tutup() {
			lepasPantau();
			aturPenangan(null);
			kotak.remove();
			Foto.pilihLayer(Foto.fotoUtama());
			config.need_render = true;
		},
	});
	const awalLetak = layer ? { x: layer.x, y: layer.y } : null;
	if (baru) {
		tulisan.focus();
	}
}

//coret

function bukaCoret() {
	const balik = titikBalik();
	const sisi = Math.min(config.WIDTH, config.HEIGHT);
	const isi = { jenis: 'kuas', warna: ambil('warnaCoret', '#E5484D'), besar: Math.max(2, Math.round(sisi / 70)) };
	const terapkan = async () => {
		if (isi.jenis == 'hapus') {
			const coretan = await Foto.satukanCoretan();
			if (coretan == null) {
				pesan(t('Belum ada coretan yang bisa dihapus.'));
				baris.tandai(isi.jenis = 'kuas');
				return terapkan();
			}
			await Foto.pilihLayer(coretan);
			await Foto.pakaiAlat('erase');
			Foto.aturAlat('erase', { size: isi.besar * 2, circle: true });
			return;
		}
		await Foto.pakaiAlat('brush');
		app.GUI.GUI_colors.set_color({ hex: isi.warna, a: 255 });
		Foto.aturAlat('brush', { size: isi.jenis == 'stabilo' ? isi.besar * 3 : isi.besar, opacity: isi.jenis == 'stabilo' ? 40 : 100, hardness: 100 });
	};
	const baris = pilihan([
		{ label: t('Kuas'), nilai: 'kuas', gambar: 'coret' }, { label: t('Stabilo'), nilai: 'stabilo', gambar: 'stabilo' },
		{ label: t('Penghapus'), nilai: 'hapus', gambar: 'objek' },
	], 'kuas', (nilai) => {
		isi.jenis = nilai;
		terapkan();
	}, 'k-rata');
	bukaLembar({
		judul: t('Coret'), nama: 'coret', pakai: () => {}, batal: balik,
		isi: [
			baris,
			pilihanWarna(isi.warna, (warna) => {
				isi.warna = warna;
				ingat('warnaCoret', warna);
				if (isi.jenis == 'hapus') {
					baris.tandai(isi.jenis = 'kuas');
				}
				terapkan();
			}),
			penggeser({ label: t('Besar kuas'), min: 1, max: Math.max(20, Math.round(sisi / 10)), nilai: isi.besar, saat: (angka) => {
				isi.besar = angka;
			}, selesai: terapkan }),
		],
		tutup: selesaiMenyapu,
	});
	sentuhKeMesin(true);
	terapkan();
}

async function selesaiMenyapu() {
	sentuhKeMesin(false);
	await Foto.pakaiAlat('select');
	await Foto.pilihLayer(Foto.fotoUtama());
}

//hapus latar

/** @returns {Promise<boolean>} true kalau latar sekarang sudah hilang */
async function hapusLatarFoto() {
	const foto = Foto.fotoUtama();
	if (foto.mask != null && foto.mask_enabled !== false) {
		return true;
	}
	await Foto.pilihLayer(foto);
	const langkah = app.State.action_history_index;
	await app.GUI.modules['image/remove_background'].remove_background();
	return app.State.action_history_index > langkah || Foto.fotoUtama()?.mask != null;
}

function bukaLatar() {
	const foto = butuhFoto();
	if (foto == null) {
		return;
	}
	if (foto.mask != null && foto.mask_enabled !== false) {
		bukaGantiLatar();
		return;
	}
	const mutu = [
		['otomatis', 'Otomatis', 'Disesuaikan dengan memori HP ini'],
		['teliti', 'Teliti', 'Rambut, bulu, dan benda tipis. Lebih lama'],
		['cepat', 'Cepat', 'Orang atau barang yang besar dan jelas'],
	];
	config.ai_quality = ambil('mutu', 'otomatis');
	const catatan = el('p', { class: 'k-catatan' }, t('Diproses di HP ini. Foto tidak dikirim ke mana pun.'));
	const tombol = el('button', { class: 'k-utama', async onclick() {
		tombol.disabled = true;
		const berhasil = await hapusLatarFoto();
		tombol.disabled = false;
		if (berhasil && lembarAktif()?.nama == 'latar') {
			bukaGantiLatar();
		}
	} }, t('Hapus latar'));
	bukaLembar({
		judul: t('Hapus latar'), nama: 'latar', tinggi: true,
		isi: [...mutu.map(([nilai, nama, penjelasan]) => el('label', { class: 'k-pilihan' },
			el('input', { type: 'radio', name: 'mutu', checked: config.ai_quality == nilai, onchange: () => {
				config.ai_quality = nilai;
				ingat('mutu', nilai);
			} }), el('span', {}, el('b', {}, t(nama)), t(penjelasan)))), tombol, catatan],
	});
	needs_download('background').then((perlu) => {
		if (perlu) {
			catatan.textContent = t('Pertama kali perlu mengunduh 45 MB, sekali saja. Foto tetap diproses di HP ini dan tidak dikirim ke mana pun.');
		}
	});
}

function bukaGantiLatar() {
	const lama = Foto.layerLatar();
	const awal = lama == null ? 'kosong' : lama.type == 'rectangle' ? lama.params.fill_color : 'buram';
	const balik = titikBalik();
	let berubah = false;
	let antre = Promise.resolve();
	const ganti = (isi) => {
		antre = antre.then(async () => {
			//setiap percobaan mengganti percobaan sebelumnya
			if (berubah) {
				await app.State.scrap_last_action();
				berubah = false;
			}
			const aksi = await Foto.aksiLatar(isi == 'kosong' ? null : isi);
			if (aksi.length > 0) {
				await Foto.jalankan('latar', 'Latar baru', aksi);
				berubah = true;
			}
			await Foto.pilihLayer(Foto.fotoUtama());
		});
	};
	bukaLembar({
		judul: t('Latar baru'), nama: 'gantilatar', pakai: () => antre,
		async batal() {
			await antre;
			await balik();
		},
		isi: [
			pilihanWarna(awal, ganti, {
				depan: [{ label: t('Transparan'), nilai: 'kosong', kelas: 'k-kotak' }, { label: t('Buram'), nilai: 'buram', latar: 'radial-gradient(circle at 35% 35%,#DCE8E2,#7C9A8C 70%)' }],
				warna: ['#FFFFFF', '#D5202A', '#1D6FC4', '#15191F', '#F2F4F2', '#F5B301', '#3FA45B', '#F29BB2'],
			}),
			el('button', { class: 'k-kedua', async onclick() {
				await antre;
				const foto = Foto.fotoUtama();
				const latar = Foto.layerLatar();
				await Foto.jalankan('kembalikan_latar', 'Kembalikan latar asli', [
					...(latar ? [new app.Actions.Delete_layer_action(latar.id)] : []),
					new app.Actions.Update_layer_action(foto.id, { mask: null }),
				]);
				berubah = false;
				lembarAktif().pakai();
			} }, t('Kembalikan latar asli')),
		],
	});
}

//hapus objek

function bukaObjek() {
	const foto = butuhFoto();
	if (foto == null) {
		return;
	}
	const balik = titikBalik();
	const sisi = Math.min(config.WIDTH, config.HEIGHT);
	const besar = Math.max(8, Math.round(sisi / 14));
	const adaAi = jembatan.ada();
	let cara = adaAi ? ambil('caraHapus', 'AI') : 'Classic';
	bukaLembar({
		judul: t('Hapus objek'), nama: 'objek', pakai: () => {}, batal: balik,
		isi: [
			penggeser({ label: t('Besar kuas'), min: Math.max(2, Math.round(sisi / 100)), max: Math.max(30, Math.round(sisi / 4)), nilai: besar, saat: (angka) => Foto.aturAlat('remove', { size: angka }) }),
			adaAi ? el('div', { class: 'k-label' }, t('Cara menghapus')) : null,
			adaAi ? pilihan([{ label: t('Rapi (AI)'), nilai: 'AI' }, { label: t('Biasa'), nilai: 'Classic' }], cara, (nilai) => {
				cara = nilai;
				ingat('caraHapus', nilai);
				Foto.aturAlat('remove', { method: nilai });
			}, 'k-rata') : null,
			el('p', { class: 'k-catatan' }, t('Sapu benda yang ingin dihilangkan, lalu angkat jari. Paling rapi untuk benda kecil.')),
		],
		tutup: selesaiMenyapu,
	});
	sentuhKeMesin(true);
	Foto.pilihLayer(foto).then(() => Foto.pakaiAlat('remove')).then(() => Foto.aturAlat('remove', { size: besar, method: cara }));
}

//ukuran

function bukaUkuran() {
	const W = config.WIDTH;
	const H = config.HEIGHT;
	const lebar = el('input', { type: 'number', min: 1, max: 16384, value: W, inputmode: 'numeric' });
	const tinggi = el('input', { type: 'number', min: 1, max: 16384, value: H, inputmode: 'numeric' });
	lebar.addEventListener('input', () => {
		tinggi.value = Math.max(1, Math.round(lebar.value * H / W)) || '';
	});
	tinggi.addEventListener('input', () => {
		lebar.value = Math.max(1, Math.round(tinggi.value * W / H)) || '';
	});
	const sisi = Math.max(W, H);
	const saran = [['Asli', sisi], ['4096', 4096], ['2048', 2048], ['1600', 1600], ['1080', 1080], ['720', 720]].filter(([, nilai], i) => i == 0 || nilai < sisi);
	const baris = pilihan(saran.map(([label, nilai]) => ({ label: t(label), nilai })), sisi, (nilai) => {
		lebar.value = Math.round(W * nilai / sisi);
		tinggi.value = Math.round(H * nilai / sisi);
	});
	bukaLembar({
		judul: t('Ukuran'), nama: 'ukuran', batal: () => {},
		isi: [
			el('div', { class: 'k-ukuran' }, el('label', {}, t('Lebar, piksel'), lebar), el('label', {}, t('Tinggi, piksel'), tinggi)),
			el('div', { class: 'k-label' }, t('Sisi terpanjang')), baris,
			el('button', { class: 'k-kedua', async onclick() {
				lembarAktif().batal();
				await app.GUI.modules['image/upscale'].do_upscale(2, true);
				paskan();
			} }, t('Perbesar 2× dengan AI')),
		],
		async pakai() {
			const baru = { width: parseInt(lebar.value), height: parseInt(tinggi.value) };
			if (!(baru.width > 0 && baru.height > 0)) {
				pesan(t('Isi lebar dan tinggi dulu.'));
				return false;
			}
			if (baru.width != W || baru.height != H) {
				if (await app.GUI.modules['image/resize'].do_resize({ layers: 'All', mode: 'Lanczos', keep_proportions: false, ...baru }) === false) {
					return false;
				}
			}
		},
		tutup: paskan,
	});
}
