/*
 * Letak foto di layar dan sentuhan di atasnya (mode Cepat): geser, cubit, ketuk dua jari = urungkan, tahan = foto asli.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import app from './../js/app.js';
import config from './../js/config.js';
import { cari } from './ui.js';

const DIAM = 8;
const TAHAN = 380;

let pas = true; //foto dipaskan ke layar, sampai pengguna memperbesar
let zoomPas = null; //zoom saat dipaskan, alat mesin bisa mengubah zoom sendiri
let penangan = null;
let penanganDasar = null; //dipakai saat tidak ada lembar yang memakai sentuhan
let asli = null;
let kunciTampilan = '';
const saatGeser = new Set();

export const skala = () => config.ui_scale;

/** di mana foto berada di layar: kiri, atas (piksel halaman), zoom */
export function letak() {
	const area = app.GUI.GUI_preview.get_visible_area();
	const kanvas = cari('k-kanvas').getBoundingClientRect();
	const geser = app.GUI.canvas_offset;
	return {
		zoom: config.ZOOM,
		kiri: geser.x - area.x * config.ZOOM - kanvas.left,
		atas: geser.y - area.y * config.ZOOM - kanvas.top,
	};
}

export function pasZoom() {
	const wadah = cari('main_wrapper');
	return Math.min(wadah.clientWidth / config.WIDTH, wadah.clientHeight / config.HEIGHT, 8);
}

export function paskan() {
	pas = true;
	config.ZOOM = zoomPas = pasZoom();
	app.GUI.GUI_preview.zoom_data.move_pos = { x: 0, y: 0 };
	app.GUI.GUI_preview.zoom();
}

/** ukuran tempat foto berubah */
function tataUlang() {
	if (config.WIDTH == null) {
		return;
	}
	if ((pas && config.ZOOM === zoomPas) || config.ZOOM < pasZoom()) {
		paskan();
		return;
	}
	app.GUI.prepare_canvas();
	config.need_render = true;
}

/** dipanggil saat letak foto berubah, mis. untuk memindahkan bingkai potong */
export function pantauLetak(aksi) {
	saatGeser.add(aksi);
	aksi(letak());
	return () => saatGeser.delete(aksi);
}

/**
 * @param {object|null} baru {tekan(titik, layar), geser(titik, layar), lepas(), ketuk(titik)}: titik di foto. tekan() true =
 *     jari ini milik alat, bukan untuk menggeser foto
 */
export function aturPenangan(baru) {
	penangan = baru || penanganDasar;
}

export function aturPenanganDasar(baru) {
	penangan = penanganDasar = baru;
}

/** true: sentuhan satu jari langsung ke alat mesin (kuas, hapus objek, mode Lengkap) */
export function sentuhKeMesin(aktif) {
	cari('k-sentuh').classList.toggle('k-lepas', aktif);
}

export function ingatAsli(sumber) {
	const lebar = sumber.naturalWidth || sumber.width;
	const tinggi = sumber.naturalHeight || sumber.height;
	const kecil = Math.min(1, 1600 / Math.max(lebar, tinggi));
	asli = document.createElement('canvas');
	asli.width = Math.max(1, Math.round(lebar * kecil));
	asli.height = Math.max(1, Math.round(tinggi * kecil));
	const ctx = asli.getContext('2d');
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(sumber, 0, 0, asli.width, asli.height);
}

export const ambilAsli = () => asli;

export function lupakanAsli() {
	asli = null;
}

function tunjukAsli(tampil, label) {
	const wadah = cari('k-asli');
	if (tampil && asli != null) {
		const tulisan = document.createElement('span');
		tulisan.textContent = label();
		wadah.replaceChildren(asli, tulisan);
	}
	wadah.hidden = !tampil || asli == null;
}

export function pasangSentuhan({ urungkan, labelAsli }) {
	const lapisan = cari('k-sentuh');
	const jari = new Map();
	let gerak = null;

	const titik = (x, y) => app.GUI.GUI_preview.get_page_position(x, y);
	const mulaiCubit = () => {
		const [a, b] = jari.values();
		const x = (a.x + b.x) / 2;
		const y = (a.y + b.y) / 2;
		return { x, y, jarak: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom: config.ZOOM, dunia: titik(x, y) };
	};
	const batal = () => {
		clearTimeout(gerak.tahan);
		if (gerak.milikAlat && penangan && penangan.lepas) {
			penangan.lepas(true);
		}
		gerak.milikAlat = false;
		if (gerak.asli) {
			tunjukAsli(false);
			gerak.asli = false;
		}
	};

	lapisan.addEventListener('pointerdown', (acara) => {
		if (config.WIDTH == null || acara.button > 0) {
			return;
		}
		lapisan.setPointerCapture(acara.pointerId);
		jari.set(acara.pointerId, { x: acara.clientX, y: acara.clientY });
		if (jari.size == 1) {
			const dunia = titik(acara.clientX, acara.clientY);
			gerak = { mulai: performance.now(), x: acara.clientX, y: acara.clientY, dunia, pindah: false, banyak: false };
			gerak.milikAlat = !!(penangan && penangan.tekan && penangan.tekan(dunia, letak()));
			if (!gerak.milikAlat) {
				gerak.tahan = setTimeout(() => {
					gerak.asli = true;
					tunjukAsli(true, labelAsli);
				}, TAHAN);
			}
		}
		else if (jari.size == 2) {
			batal();
			gerak.banyak = true;
			gerak.cubit = mulaiCubit();
		}
	});
	lapisan.addEventListener('pointermove', (acara) => {
		const ini = jari.get(acara.pointerId);
		if (ini == undefined || gerak == null) {
			return;
		}
		ini.x = acara.clientX;
		ini.y = acara.clientY;
		if (gerak.banyak) {
			if (jari.size < 2 || !gerak.cubit) {
				return;
			}
			const [a, b] = jari.values();
			const x = (a.x + b.x) / 2;
			const y = (a.y + b.y) / 2;
			const jarak = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
			const awal = gerak.cubit;
			if (!gerak.pindah && Math.max(Math.abs(jarak - awal.jarak), Math.hypot(x - awal.x, y - awal.y)) < DIAM * 1.5 * skala()) {
				return;
			}
			gerak.pindah = true;
			pas = false;
			const terkecil = pasZoom();
			app.GUI.GUI_preview.set_view(Math.max(terkecil * 0.7, Math.min(32, awal.zoom * jarak / awal.jarak)), awal.dunia, x, y);
			return;
		}
		if (gerak.asli) {
			return;
		}
		if (!gerak.pindah && Math.hypot(ini.x - gerak.x, ini.y - gerak.y) < DIAM * skala() * (gerak.milikAlat ? 0.4 : 1)) {
			return;
		}
		gerak.pindah = true;
		clearTimeout(gerak.tahan);
		if (gerak.milikAlat) {
			penangan && penangan.geser && penangan.geser(titik(ini.x, ini.y), letak());
		}
		else if (config.ZOOM > pasZoom() * 1.001) {
			app.GUI.GUI_preview.set_view(config.ZOOM, gerak.dunia, ini.x, ini.y);
		}
	});
	let ketukan = 0;
	const lepas = (acara) => {
		if (!jari.delete(acara.pointerId) || gerak == null) {
			return;
		}
		if (jari.size > 0) {
			gerak.cubit = null;
			return;
		}
		const singkat = performance.now() - gerak.mulai < 350 && !gerak.pindah && acara.type == 'pointerup';
		clearTimeout(gerak.tahan);
		if (gerak.asli) {
			tunjukAsli(false);
		}
		else if (gerak.banyak) {
			if (singkat) {
				urungkan();
			}
			else if (config.ZOOM < pasZoom() * 1.02) {
				paskan();
			}
		}
		else {
			if (gerak.milikAlat && penangan && penangan.lepas) {
				penangan.lepas(false);
			}
			if (singkat) {
				const sekarang = performance.now();
				if (sekarang - ketukan < 320 && !gerak.milikAlat) {
					ketukan = 0;
					perbesarDi(acara.clientX, acara.clientY);
				}
				else {
					ketukan = sekarang;
					penangan && penangan.ketuk && penangan.ketuk(gerak.dunia);
				}
			}
		}
		gerak = null;
	};
	lapisan.addEventListener('pointerup', lepas);
	lapisan.addEventListener('pointercancel', lepas);
	lapisan.addEventListener('contextmenu', (acara) => acara.preventDefault());
	lapisan.addEventListener('wheel', (acara) => {
		acara.preventDefault();
		pas = false;
		const dunia = titik(acara.clientX, acara.clientY);
		const zoom = Math.max(pasZoom(), Math.min(32, config.ZOOM * Math.pow(1.0015, -acara.deltaY)));
		app.GUI.GUI_preview.set_view(zoom, dunia, acara.clientX, acara.clientY);
	}, { passive: false });

	app.Touch.on_two_finger_tap = urungkan;
	new ResizeObserver(tataUlang).observe(cari('main_wrapper'));

	let ukuranFoto = '';
	const perbarui = () => {
		//ukuran foto berubah, mis. potongan diurungkan: paskan lagi, kecuali sedang diperbesar pengguna
		const ukuranKini = config.WIDTH + 'x' + config.HEIGHT;
		if (config.WIDTH != null && ukuranKini != ukuranFoto) {
			ukuranFoto = ukuranKini;
			tataUlang();
		}
		if (config.WIDTH != null && saatGeser.size > 0) {
			const kini = letak();
			const kunci = [kini.zoom, kini.kiri, kini.atas, config.WIDTH, config.HEIGHT].join();
			if (kunci != kunciTampilan) {
				kunciTampilan = kunci;
				saatGeser.forEach((aksi) => aksi(kini));
			}
		}
		requestAnimationFrame(perbarui);
	};
	perbarui();
}

function perbesarDi(x, y) {
	if (config.ZOOM > pasZoom() * 1.05) {
		paskan();
		return;
	}
	pas = false;
	app.GUI.GUI_preview.set_view(pasZoom() * 2.5, app.GUI.GUI_preview.get_page_position(x, y), x, y);
}
