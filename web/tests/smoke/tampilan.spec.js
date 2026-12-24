/*
 * Uji tampilan HP (kuasin.html) di layar 360 x 740 dengan sentuhan, seperti dipakai pengguna.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later
 */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

const LEBAR = 900;
const TINGGI = 1200;

/** foto uji: kiri atas merah, kanan atas hijau, kiri bawah biru, kanan bawah abu-abu */
async function mulai(page, { alamat = '', lengkap = false } = {}) {
	const galat = [];
	page.on('pageerror', (error) => galat.push(error.message));
	page.on('console', (pesan) => pesan.type() == 'error' && galat.push(pesan.text()));
	await page.goto('/kuasin.html' + alamat);
	await page.waitForSelector('html.k-siap', { state: 'attached' });
	await buka(page);
	if (lengkap) {
		await page.tap('[data-alat=lengkap]');
		await page.waitForSelector('[data-tab=alat]');
	}
	return galat;
}

async function buka(page, lebar = LEBAR, tinggi = TINGGI) {
	await page.evaluate(async ([w, h]) => {
		const kanvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
		const ctx = kanvas.getContext('2d');
		[['#c03020', 0, 0], ['#209040', 1, 0], ['#3050c0', 0, 1], ['#808080', 1, 1]].forEach(([warna, x, y]) => {
			ctx.fillStyle = warna;
			ctx.fillRect(x * w / 2, y * h / 2, w / 2, h / 2);
		});
		const blob = await new Promise((selesai) => kanvas.toBlob(selesai, 'image/png'));
		await window.Kuasin.buka(blob, 'Kebun pagi.png');
	}, [lebar, tinggi]);
	await tenang(page);
}

const tenang = (page) => page.evaluate(async () => {
	for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
});

/** warna hasil akhir di titik foto */
const warna = (page, x, y) => page.evaluate(([x, y]) => {
	const kanvas = Object.assign(document.createElement('canvas'), { width: window.AppConfig.WIDTH, height: window.AppConfig.HEIGHT });
	const ctx = kanvas.getContext('2d');
	window.Layers.convert_layers_to_canvas(ctx, null, false);
	return [...ctx.getImageData(x, y, 1, 1).data];
}, [x, y]);

/** apa yang terlihat di layar sama dengan hasil akhir: bagian ujung dan tengah foto */
async function layarSama(page) {
	await page.waitForTimeout(150);
	const beda = await page.evaluate(() => {
		const { WIDTH, HEIGHT } = window.AppConfig;
		const tampil = document.getElementById('canvas_minipaint');
		const kecil = Object.assign(document.createElement('canvas'), { width: tampil.width, height: tampil.height });
		const ctx = kecil.getContext('2d');
		ctx.scale(tampil.width / WIDTH, tampil.height / HEIGHT);
		window.Layers.convert_layers_to_canvas(ctx, null, false);
		const salinan = Object.assign(document.createElement('canvas'), { width: tampil.width, height: tampil.height }).getContext('2d');
		salinan.drawImage(tampil, 0, 0);
		const salah = [];
		for (const x of [0.04, 0.3, 0.7, 0.96]) {
			for (const y of [0.04, 0.3, 0.7, 0.96]) {
				const [a, b] = [ctx, salinan].map((c) => [...c.getImageData(Math.round(x * tampil.width), Math.round(y * tampil.height), 1, 1).data]);
				if (a.some((nilai, i) => Math.abs(nilai - b[i]) > 8)) salah.push([x, y, a, b]);
			}
		}
		return salah;
	});
	expect(beda).toEqual([]);
}

const mirip = (a, b, selisih = 3) => a.every((nilai, i) => Math.abs(nilai - b[i]) <= selisih);
const MERAH = [0xc0, 0x30, 0x20, 255];
const HIJAU = [0x20, 0x90, 0x40, 255];
const BIRU = [0x30, 0x50, 0xc0, 255];

const ukuran = (page) => page.evaluate(() => [window.AppConfig.WIDTH, window.AppConfig.HEIGHT]);
const langkah = (page) => page.evaluate(() => window.State.action_history_index);
const alat = async (page, nama) => {
	await page.tap('#k-bawah [data-alat=' + nama + ']');
	await page.waitForSelector('#k-lembar:not([hidden])');
	await tenang(page);
};
const pakai = async (page) => {
	await page.tap('#k-lembar [aria-label=Pakai]');
	await page.waitForSelector('#k-lembar', { state: 'hidden' });
	await tenang(page);
};
const batal = async (page) => {
	await page.tap('#k-lembar .k-kepala [aria-label=Batal], #k-lembar .k-kepala [aria-label=Tutup]');
	await page.waitForSelector('#k-lembar', { state: 'hidden' });
	await tenang(page);
};
/** baris di daftar menu, namanya persis */
const menu = (page, nama) => page.locator('#k-lembar .k-daftar button').filter({ has: page.getByText(nama, { exact: true }) }).tap();

async function geser(page, label, nilai) {
	const penggeser = page.locator('#k-lembar input[type=range][aria-label="' + label + '"]');
	await penggeser.evaluate((masukan, nilai) => {
		masukan.value = nilai;
		masukan.dispatchEvent(new Event('input', { bubbles: true }));
		masukan.dispatchEvent(new Event('change', { bubbles: true }));
	}, nilai);
	await page.waitForTimeout(150);
}

/** titik foto => titik layar */
const layar = (page, x, y) => page.evaluate(([x, y]) => {
	const kotak = document.getElementById('canvas_minipaint').getBoundingClientRect();
	return [kotak.left + x * window.AppConfig.ZOOM, kotak.top + y * window.AppConfig.ZOOM];
}, [x, y]);

/** jari: daftar jalur, tiap jalur daftar titik foto */
async function sentuh(page, jalur, { jeda = 0, langkahJalur = 6 } = {}) {
	const cdp = await page.context().newCDPSession(page);
	//lembar yang baru menutup menggeser foto: tunggu sampai letaknya tetap
	let letak = '';
	for (;;) {
		const kini = String(await layar(page, 0, 0));
		if (kini == letak) break;
		letak = kini;
		await page.waitForTimeout(100);
	}
	const titik = [];
	for (const satu of jalur) {
		titik.push(await Promise.all(satu.map(([x, y]) => layar(page, x, y))));
	}
	const di = (bagian) => titik.map((satu, id) => {
		const awal = satu[0];
		const akhir = satu[satu.length - 1];
		return { id, x: awal[0] + (akhir[0] - awal[0]) * bagian, y: awal[1] + (akhir[1] - awal[1]) * bagian };
	});
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: di(0) });
	if (jeda) await page.waitForTimeout(jeda);
	if (jalur.some((satu) => satu.length > 1)) {
		for (let i = 1; i <= langkahJalur; i++) {
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: di(i / langkahJalur) });
			await page.waitForTimeout(20);
		}
	}
	return async () => {
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		await cdp.detach();
		await tenang(page);
	};
}

test('kerangka: ukuran sentuh, tulisan di setiap alat, dan tidak ada yang keluar layar', async ({ page }) => {
	const galat = await mulai(page);
	const periksa = () => page.evaluate(() => {
		const k = window.AppConfig.ui_scale;
		const salah = [];
		for (const tombol of document.querySelectorAll('#k-app button, #k-app label.k-bulat, #k-app select')) {
			const kotak = tombol.getBoundingClientRect();
			if (kotak.width == 0 || tombol.closest('[hidden]')) continue;
			const nama = tombol.getAttribute('aria-label') || tombol.textContent;
			if (kotak.width / k < 47.5 || kotak.height / k < 47.5) salah.push('kecil: ' + nama + ' ' + kotak.width / k + ' x ' + kotak.height / k);
			if (!nama.trim()) salah.push('tanpa nama: ' + tombol.className);
			if (!tombol.closest('.k-baris') && (kotak.left < -1 || kotak.right > innerWidth + 1)) salah.push('keluar: ' + nama);
		}
		if (document.documentElement.scrollWidth > innerWidth) salah.push('halaman melebar');
		return salah;
	});
	expect(await page.evaluate(() => [innerWidth, window.AppConfig.ui_scale])).toEqual([720, 2]);
	expect(await periksa()).toEqual([]);
	for (const tulisan of ['Potong', 'Putar', 'Cahaya', 'Filter', 'Teks', 'Coret', 'Hapus latar', 'Hapus objek', 'Ukuran', 'Lengkap']) {
		await expect(page.locator('.k-alat', { hasText: tulisan }).first()).toBeVisible();
	}
	for (const nama of ['potong', 'putar', 'cahaya', 'filter', 'teks', 'coret', 'latar', 'objek', 'ukuran']) {
		await alat(page, nama);
		expect([nama, await periksa()]).toEqual([nama, []]);
		await batal(page);
	}
	expect(await langkah(page)).toBe(0);
	expect(galat).toEqual([]);
});

test('potong dengan bingkai, rasio, lalu urungkan', async ({ page }) => {
	const galat = await mulai(page);
	await alat(page, 'potong');
	const lepas = await sentuh(page, [[[0, 0], [450, 600]]]);
	await lepas();
	await pakai(page);
	await layarSama(page);
	const [w, h] = await ukuran(page);
	expect(Math.abs(w - 450)).toBeLessThan(25);
	expect(Math.abs(h - 600)).toBeLessThan(25);
	expect(mirip(await warna(page, w - 40, h - 40), [128, 128, 128, 255])).toBe(true);
	await page.tap('[aria-label=Urungkan]');
	await expect.poll(() => ukuran(page)).toEqual([LEBAR, TINGGI]);
	await layarSama(page);

	await alat(page, 'potong');
	await page.tap('#k-lembar .k-chip:text-is("1:1")');
	await pakai(page);
	expect(await ukuran(page)).toEqual([900, 900]);
	await layarSama(page);
	expect(galat).toEqual([]);
});

test('putar, balik, dan luruskan mengubah piksel ke arah yang benar', async ({ page }) => {
	const galat = await mulai(page);
	await alat(page, 'putar');
	await page.tap('#k-lembar button:has-text("Ke kanan")');
	await expect.poll(() => ukuran(page)).toEqual([TINGGI, LEBAR]);
	await layarSama(page);
	expect(mirip(await warna(page, 1100, 50), MERAH)).toBe(true);
	expect(mirip(await warna(page, 50, 50), BIRU)).toBe(true);
	await page.tap('#k-lembar button:has-text("Ke kiri")');
	await expect.poll(() => ukuran(page)).toEqual([LEBAR, TINGGI]);
	expect(mirip(await warna(page, 50, 50), MERAH)).toBe(true);
	await page.tap('#k-lembar button:has-text("Balik datar")');
	await expect.poll(async () => mirip(await warna(page, 50, 50), HIJAU)).toBe(true);
	await page.tap('#k-lembar button:has-text("Balik tegak")');
	await expect.poll(async () => mirip(await warna(page, 850, 1150), MERAH)).toBe(true);
	const sebelum = await langkah(page);
	await geser(page, 'Luruskan', 20);
	await geser(page, 'Luruskan', 10);
	await tenang(page);
	expect(await langkah(page)).toBe(sebelum + 1);
	//sudutnya tetap terisi
	for (const [x, y] of [[2, 2], [897, 2], [2, 1197], [897, 1197]]) {
		expect((await warna(page, x, y))[3]).toBe(255);
	}
	await batal(page);
	expect(mirip(await warna(page, 50, 50), MERAH)).toBe(true);
	expect(await langkah(page)).toBe(0);
	expect(galat).toEqual([]);
});

test('cahaya dan warna: langsung terlihat, bisa diubah lagi, batal bersih', async ({ page }) => {
	const galat = await mulai(page);
	const awal = await warna(page, 850, 1150);
	await alat(page, 'cahaya');
	await geser(page, 'Terang', 50);
	expect((await warna(page, 850, 1150))[0]).toBeGreaterThan(awal[0] + 25);
	await batal(page);
	expect(await warna(page, 850, 1150)).toEqual(awal);
	expect(await langkah(page)).toBe(0);
	expect(await page.evaluate(() => window.AppConfig.layers.length)).toBe(1);

	await alat(page, 'cahaya');
	await geser(page, 'Terang', 50);
	await page.tap('#k-lembar .k-chip:has-text("Hangat")');
	await geser(page, 'Hangat', 60);
	await pakai(page);
	const hangat = await warna(page, 850, 1150);
	expect(hangat[0]).toBeGreaterThan(hangat[2] + 20);
	expect(await langkah(page)).toBe(1);

	//nilainya diingat
	await alat(page, 'cahaya');
	await expect(page.locator('#k-lembar output')).toHaveText('+50');
	await geser(page, 'Terang', 0);
	await page.tap('#k-lembar .k-chip:has-text("Hangat")');
	await geser(page, 'Hangat', 0);
	await pakai(page);
	expect(await warna(page, 850, 1150)).toEqual(awal);
	expect(await page.evaluate(() => window.AppConfig.layers.length)).toBe(1);
	await page.tap('[aria-label=Urungkan]');
	await expect.poll(() => warna(page, 850, 1150)).toEqual(hangat);
	expect(galat).toEqual([]);
});

test('filter dan kekuatannya', async ({ page }) => {
	const galat = await mulai(page);
	await alat(page, 'filter');
	await page.tap('#k-lembar .k-gambar:has-text("Hitam putih")');
	await expect.poll(async () => {
		const [r, g, b] = await warna(page, 50, 50);
		return Math.max(r, g, b) - Math.min(r, g, b);
	}).toBeLessThan(4);
	await geser(page, 'Kekuatan', 40);
	const [r, , b] = await warna(page, 50, 50);
	expect(r - b).toBeGreaterThan(40);
	await pakai(page);
	await alat(page, 'filter');
	await expect(page.locator('#k-lembar .k-gambar[aria-pressed=true]')).toHaveText('Hitam putih');
	await page.tap('#k-lembar .k-gambar:has-text("Asli")');
	await pakai(page);
	expect(mirip(await warna(page, 50, 50), MERAH, 0)).toBe(true);
	expect(galat).toEqual([]);
});

test('teks: tulis, pindahkan, ketuk untuk mengubah, hapus', async ({ page }) => {
	const galat = await mulai(page);
	const teks = () => page.evaluate(() => window.AppConfig.layers.filter((l) => l.type == 'text').map((l) => ({
		isi: l.data.map((baris) => baris.map((p) => p.text).join('')).join('|'), x: l.x + l.width / 2, y: l.y + l.height / 2, w: l.width,
	})));
	await alat(page, 'teks');
	await page.fill('#k-lembar textarea', 'Kebun\nPagi');
	await expect.poll(async () => (await teks())[0]?.isi).toBe('Kebun|Pagi');
	await page.waitForTimeout(400);
	let [satu] = await teks();
	expect(satu.w).toBeGreaterThan(100);
	expect(Math.abs(satu.x - 450)).toBeLessThan(3);
	const lepas = await sentuh(page, [[[450, 600], [450, 250]]]);
	await lepas();
	await pakai(page);
	[satu] = await teks();
	expect(Math.abs(satu.y - 250)).toBeLessThan(30);
	expect(await langkah(page)).toBe(1);

	await (await sentuh(page, [[[satu.x, satu.y]]]))();
	await expect(page.locator('#k-lembar h1')).toHaveText('Ubah teks');
	await expect(page.locator('#k-lembar textarea')).toHaveValue('Kebun\nPagi');
	await page.fill('#k-lembar textarea', 'Senja');
	await batal(page);
	expect((await teks())[0].isi).toBe('Kebun|Pagi');

	await (await sentuh(page, [[[satu.x, satu.y]]]))();
	await page.tap('#k-lembar [aria-label="Hapus teks"]');
	await expect.poll(async () => (await teks()).length).toBe(0);
	await expect(page.locator('#k-lembar')).toBeHidden();
	expect(galat).toEqual([]);
});

test('coret, hapus coretan, dan ketuk dua jari untuk mengurungkan', async ({ page }) => {
	const galat = await mulai(page);
	await alat(page, 'coret');
	await page.waitForTimeout(300);
	await page.tap('#k-lembar [aria-label="#FFFFFF"]');
	await page.waitForTimeout(200);
	await (await sentuh(page, [[[100, 300], [800, 300]]]))();
	await page.waitForTimeout(300);
	expect(mirip(await warna(page, 450, 300), [255, 255, 255, 255])).toBe(true);
	await page.tap('#k-lembar .k-chip:has-text("Penghapus")');
	await page.waitForTimeout(400);
	await (await sentuh(page, [[[450, 200], [450, 420]]]))();
	await page.waitForTimeout(300);
	expect(mirip(await warna(page, 440, 300), MERAH)).toBe(true);
	expect(mirip(await warna(page, 200, 300), [255, 255, 255, 255])).toBe(true);

	const sebelum = await langkah(page);
	await (await sentuh(page, [[[300, 900]], [[600, 900]]]))();
	await expect.poll(() => langkah(page)).toBe(sebelum - 1);
	await page.tap('#k-lembar [aria-label=Pakai]');
	await tenang(page);

	//di luar lembar juga
	const sesudah = await langkah(page);
	await (await sentuh(page, [[[300, 900]], [[600, 900]]]))();
	await expect.poll(() => langkah(page)).toBe(sesudah - 1);
	expect(galat).toEqual([]);
});

test('cubit memperbesar, geser memindahkan, tahan menampilkan foto asli', async ({ page }) => {
	const galat = await mulai(page);
	const zoom = () => page.evaluate(() => window.AppConfig.ZOOM);
	const awal = await zoom();
	const lepas = await sentuh(page, [[[450, 600]]], { jeda: 600 });
	await expect(page.locator('#k-asli')).toBeVisible();
	await lepas();
	await expect(page.locator('#k-asli')).toBeHidden();

	await (await sentuh(page, [[[400, 600], [200, 600]], [[500, 600], [700, 600]]]))();
	expect(await zoom()).toBeGreaterThan(awal * 2);
	expect(await langkah(page)).toBe(0);
	expect(galat).toEqual([]);
});

test('hapus objek menutup sapuan dengan warna sekitarnya', async ({ page }) => {
	const galat = await mulai(page);
	await page.evaluate(async () => {
		const kanvas = Object.assign(document.createElement('canvas'), { width: 600, height: 600 });
		const ctx = kanvas.getContext('2d');
		ctx.fillStyle = '#209040';
		ctx.fillRect(0, 0, 600, 600);
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(280, 280, 40, 40);
		await window.Kuasin.buka(await new Promise((s) => kanvas.toBlob(s)), 'titik.png');
	});
	await tenang(page);
	await alat(page, 'objek');
	await page.waitForTimeout(300);
	await geser(page, 'Besar kuas', 90);
	await (await sentuh(page, [[[270, 300], [330, 300]]]))();
	await expect.poll(() => langkah(page), { timeout: 20000 }).toBe(1);
	expect(mirip(await warna(page, 300, 300), HIJAU, 6)).toBe(true);
	await pakai(page);
	expect(galat).toEqual([]);
});

/** model tiruan: benda di tengah, supaya uji tidak butuh unduhan */
async function modelTiruan(page) {
	await page.evaluate(() => {
		window.__hapusLatar = async () => {
			const foto = window.AppConfig.layers.find((l) => l.type == 'image' && l.name != 'Latar');
			const mask = Object.assign(document.createElement('canvas'), { width: foto.width_original, height: foto.height_original });
			mask.getContext('2d').fillRect(mask.width / 4, mask.height / 4, mask.width / 2, mask.height / 2);
			await window.Kuasin.uji.jalankan('remove_background', { [foto.id]: { mask, mask_enabled: true } });
		};
		window.Kuasin.uji.gantiHapusLatar(window.__hapusLatar);
	});
}

test('hapus latar lalu ganti latar, dan pasfoto merah 3 x 4', async ({ page }) => {
	const galat = await mulai(page);
	await modelTiruan(page);
	await alat(page, 'latar');
	await page.tap('#k-lembar .k-utama');
	await expect(page.locator('#k-lembar h1')).toHaveText('Latar baru');
	expect((await warna(page, 20, 20))[3]).toBe(0);
	await page.tap('#k-lembar [aria-label="#1D6FC4"]');
	await expect.poll(async () => mirip(await warna(page, 20, 20), [0x1D, 0x6F, 0xC4, 255])).toBe(true);
	expect(mirip(await warna(page, 400, 500), MERAH)).toBe(true);
	await page.tap('#k-lembar [aria-label=Buram]');
	await expect.poll(async () => mirip(await warna(page, 100, 100), MERAH, 25)).toBe(true);
	await page.tap('#k-lembar button:has-text("Kembalikan latar asli")');
	await expect(page.locator('#k-lembar')).toBeHidden();
	expect(mirip(await warna(page, 20, 20), MERAH, 0)).toBe(true);

	await alat(page, 'potong');
	await page.tap('#k-lembar button:has-text("Pasfoto")');
	await page.tap('#k-lembar .k-chip:text-is("Merah")');
	await page.tap('#k-lembar [aria-label=Pakai]');
	await expect(page.locator('#k-lembar')).toBeHidden();
	expect(await ukuran(page)).toEqual([900, 1200]);
	expect(mirip(await warna(page, 20, 20), [0xD5, 0x20, 0x2A, 255])).toBe(true);

	//ukuran cetak ikut tertulis di JPG
	await page.tap('.k-simpan');
	await page.tap('#k-lembar .k-chip:text-is("JPG")');
	await layarSama(page);
	await expect(page.locator('.k-ringkas')).toContainText('900 × 1200');
	const [unduhan] = await Promise.all([page.waitForEvent('download'), page.tap('#k-lembar .k-utama')]);
	const data = fs.readFileSync(await unduhan.path());
	expect(data[13]).toBe(1);
	expect(data.readUInt16BE(14)).toBe(762); //900 piksel di 3 cm
	expect(galat).toEqual([]);
});

test('ubah ukuran', async ({ page }) => {
	const galat = await mulai(page);
	await alat(page, 'ukuran');
	await page.fill('#k-lembar .k-ukuran input >> nth=0', '450');
	await expect(page.locator('#k-lembar .k-ukuran input >> nth=1')).toHaveValue('600');
	await page.tap('#k-lembar [aria-label=Pakai]');
	await expect.poll(() => ukuran(page), { timeout: 15000 }).toEqual([450, 600]);
	await layarSama(page);
	expect(mirip(await warna(page, 20, 20), MERAH)).toBe(true);
	expect(galat).toEqual([]);
});

test('simpan: batas ukuran berkas ditepati, PNG transparan tetap transparan', async ({ page }) => {
	const galat = await mulai(page);
	//gambar ramai supaya berkasnya besar
	await page.evaluate(async () => {
		const kanvas = Object.assign(document.createElement('canvas'), { width: 1600, height: 1200 });
		const ctx = kanvas.getContext('2d');
		const data = ctx.createImageData(1600, 1200);
		let acak = 7;
		for (let i = 0; i < data.data.length; i++) {
			acak = (acak * 16807) % 2147483647;
			data.data[i] = i % 4 == 3 ? 255 : acak & 255;
		}
		ctx.putImageData(data, 0, 0);
		ctx.clearRect(0, 0, 300, 300);
		await window.Kuasin.buka(await new Promise((s) => kanvas.toBlob(s)), 'ramai.png');
	});
	await tenang(page);
	const simpan = async (jenis, batas) => {
		await page.tap('.k-simpan');
		await page.tap('#k-lembar .k-chip:text-is("' + jenis + '")');
		if (batas) await page.tap('#k-lembar .k-chip:text-is("' + batas + '")');
		const [unduhan] = await Promise.all([page.waitForEvent('download', { timeout: 50000 }), page.tap('#k-lembar .k-utama')]);
		await page.tap('.k-tanya button:has-text("Lanjut menyunting")');
		return { nama: unduhan.suggestedFilename(), data: fs.readFileSync(await unduhan.path()) };
	};
	const jpg = await simpan('JPG', '200 KB');
	expect(jpg.nama).toBe('ramai-kuasin.jpg');
	expect(jpg.data.length).toBeLessThanOrEqual(200000);
	expect(jpg.data.length).toBeGreaterThan(60000);
	const png = await simpan('PNG');
	expect(png.data.readUInt32BE(16)).toBe(1600);
	const kosong = await page.evaluate(async (isi) => {
		const gambar = await createImageBitmap(new Blob([new Uint8Array(isi)], { type: 'image/png' }));
		const ctx = Object.assign(document.createElement('canvas'), { width: 1600, height: 1200 }).getContext('2d');
		ctx.drawImage(gambar, 0, 0);
		return [ctx.getImageData(10, 10, 1, 1).data[3], ctx.getImageData(800, 800, 1, 1).data[3]];
	}, [...png.data]);
	expect(kosong).toEqual([0, 255]);
	expect(galat).toEqual([]);
});

test('ditutup mendadak lalu dilanjutkan: layer, teks, dan foto asli kembali', async ({ page }) => {
	const galat = await mulai(page);
	await alat(page, 'cahaya');
	await geser(page, 'Terang', 40);
	await pakai(page);
	await alat(page, 'teks');
	await page.fill('#k-lembar textarea', 'Halo');
	await page.waitForTimeout(400);
	await pakai(page);
	const isi = () => page.evaluate(() => window.AppConfig.layers.map((l) => [l.name, l.type, l.data?.kuasin?.terang ?? null]));
	const sebelum = await isi();
	const titik = await warna(page, 850, 1150);
	await page.evaluate(() => window.Kuasin.simpanSekarang());

	await page.goto('about:blank');
	await page.goto('/kuasin.html');
	await page.waitForSelector('html.k-siap', { state: 'attached' });
	await page.tap('button:has-text("Lanjutkan yang terakhir")');
	await expect.poll(() => ukuran(page).then(String)).toBe('900,1200');
	await page.waitForSelector('.k-cepat');
	await tenang(page);
	expect(await isi()).toEqual(sebelum);
	await layarSama(page);
	expect(mirip(await warna(page, 850, 1150), titik)).toBe(true);
	expect(await page.evaluate(() => window.Kuasin.adaPerubahan())).toBe(true);
	expect(galat).toEqual([]);
});

test('foto besar dikecilkan sesuai memori dan pengguna diberi tahu', async ({ page }) => {
	test.setTimeout(90000);
	const galat = await mulai(page, { alamat: '?memori=3' });
	await buka(page, 6000, 4000);
	const [w, h] = await ukuran(page);
	expect(w * h).toBeLessThanOrEqual(12e6);
	expect(w * h).toBeGreaterThan(11.9e6);
	await expect(page.locator('#k-pesan')).toContainText('Foto dikecilkan jadi');
	expect(galat).toEqual([]);
});

test('tombol kembali menutup yang terbuka dulu, lalu bertanya', async ({ page }) => {
	const galat = await mulai(page);
	const kembali = () => page.evaluate(() => window.Kuasin.kembali());
	await alat(page, 'filter');
	await page.tap('#k-lembar .k-gambar:has-text("Kopi")');
	await kembali();
	await expect(page.locator('#k-lembar')).toBeHidden();
	expect(await langkah(page)).toBe(0);
	await alat(page, 'putar');
	await page.tap('#k-lembar button:has-text("Balik datar")');
	await expect.poll(() => langkah(page)).toBe(1);
	await pakai(page);
	page.evaluate(() => { window.Kuasin.kembali(); });
	await expect(page.locator('.k-tanya')).toContainText('Keluar dari foto ini?');
	await kembali();
	await expect(page.locator('.k-tanya')).toHaveCount(0);
	page.evaluate(() => { window.Kuasin.kembali(); });
	await page.tap('.k-tanya button:text-is("Keluar")');
	await expect(page.locator('#k-kosong')).toBeVisible();
	expect(galat).toEqual([]);
});

test('mode Lengkap: semua alat bisa dipilih dan punya nama', async ({ page }) => {
	const galat = await mulai(page, { lengkap: true });
	const nama = [];
	for (const tab of ['alat', 'seleksi']) {
		await page.tap('[data-tab=' + tab + ']');
		const daftar = await page.locator('#k-lembar [data-alat]').evaluateAll((semua) => semua.map((t) => t.dataset.alat));
		for (const satu of daftar) {
			if (!await page.locator('#k-lembar').isVisible() || await page.evaluate((tab) => document.querySelector('[data-tab=' + tab + ']').getAttribute('aria-current'), tab) != 'true') {
				await page.tap('[data-tab=' + tab + ']');
			}
			await page.tap('#k-lembar [data-alat=' + satu + ']');
			if (satu == 'shape') {
				await page.tap('#k-lembar [data-alat=heart]');
			}
			await expect(page.locator('#k-lembar')).toBeHidden();
			nama.push(await page.evaluate(() => window.AppConfig.TOOL.name));
			await page.tap('.k-garis');
			await expect(page.locator('#k-lembar #action_attributes')).toBeVisible();
			expect(await page.locator('#action_attributes').evaluate((el) => [...el.querySelectorAll('button, select, .ui_number_input')].filter((t) => t.getBoundingClientRect().height / 2 < 47.5).map((t) => t.id))).toEqual([]);
			await batal(page);
		}
	}
	//semua alat yang terlihat di mesin ada di sini
	const mesin = await page.evaluate(() => window.AppConfig.TOOLS.filter((a) => a.visible !== false && a.name != 'shape').map((a) => a.name));
	expect(mesin.filter((satu) => !nama.includes(satu))).toEqual([]);
	expect(nama).toContain('heart');
	expect(galat).toEqual([]);
});

test('mode Lengkap: layer, mode campur, kepekatan, urutan, mask, riwayat', async ({ page }) => {
	const galat = await mulai(page, { lengkap: true });
	await page.tap('[data-tab=alat]');
	await page.tap('#k-lembar [data-alat=shape]');
	await page.tap('#k-lembar [data-alat=rectangle]');
	await (await sentuh(page, [[[200, 200], [700, 1000]]]))();
	await expect.poll(() => page.evaluate(() => window.AppConfig.layers.length)).toBe(2);
	await page.tap('[data-tab=layer]');
	const baris = page.locator('#k-lembar li[data-id]');
	await expect(baris).toHaveCount(2);
	await expect(baris.first()).toHaveAttribute('aria-current', 'true');
	await page.selectOption('#k-lembar [aria-label="Mode campur"]', 'multiply');
	await expect.poll(() => page.evaluate(() => window.AppConfig.layer.composition)).toBe('multiply');
	await geser(page, 'Kepekatan layer', 50);
	expect(await page.evaluate(() => window.AppConfig.layer.opacity)).toBe(50);
	await baris.first().locator('[aria-label^=Sembunyikan]').tap();
	await expect.poll(() => page.evaluate(() => window.AppConfig.layer.visible)).toBe(false);

	//tarik foto ke paling atas
	const dari = await baris.nth(1).locator('.k-tarik').boundingBox();
	const ke = await baris.nth(0).boundingBox();
	const cdp = await page.context().newCDPSession(page);
	const titik = (y) => [{ x: dari.x + dari.width / 2, y }];
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: titik(dari.y + dari.height / 2) });
	for (const bagian of [0.3, 0.7, 1]) {
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: titik(dari.y + dari.height / 2 + (ke.y + 8 - dari.y - dari.height / 2) * bagian) });
	}
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await expect(baris.first()).toContainText('Gambar');

	await baris.first().locator('.k-lebar').tap();
	await page.tap('#k-lembar [aria-label="Pilihan layer lainnya"]');
	await menu(page, 'Mask');
	await menu(page, 'Tambah Mask');
	await expect.poll(() => page.evaluate(() => window.AppConfig.layer.mask != null)).toBe(true);

	await page.tap('[data-tab=riwayat]');
	const jumlah = await langkah(page);
	await expect(page.locator('#k-lembar li')).toHaveCount(jumlah + 1);
	await page.tap('#k-lembar button:has-text("Foto awal")');
	await expect.poll(() => page.evaluate(() => window.AppConfig.layers.length)).toBe(1);
	expect(galat).toEqual([]);
});

test('mode Lengkap: seleksi membatasi perubahan, menu dan jendela berbahasa Indonesia', async ({ page }) => {
	const galat = await mulai(page, { lengkap: true });
	await page.tap('[data-tab=seleksi]');
	await page.tap('#k-lembar [data-alat=selection]');
	await (await sentuh(page, [[[100, 100], [300, 300]]]))();
	await expect.poll(() => page.evaluate(() => window.Selection.has_selection())).toBe(true);
	await page.tap('[data-tab=menu]');
	await menu(page, 'Efek');
	await menu(page, 'Warna');
	await menu(page, 'Negatif');
	await expect(page.locator('#popups .popup')).toBeVisible();
	await expect(page.locator('#popups [data-id=popup_ok]')).toBeInViewport();
	await expect(page.locator('#popups [data-id=popup_ok]')).toHaveText('Oke');
	await page.tap('#popups [data-id=popup_ok]');
	await expect.poll(async () => mirip(await warna(page, 200, 200), [255 - 0xc0, 255 - 0x30, 255 - 0x20, 255])).toBe(true);
	expect(mirip(await warna(page, 50, 50), MERAH)).toBe(true);

	//tombol kembali: naik satu tingkat menu
	await page.tap('[data-tab=menu]');
	await menu(page, 'Gambar');
	await page.evaluate(() => window.Kuasin.kembali());
	await expect(page.locator('#k-lembar h1')).toHaveText('Menu');
	await page.tap('.k-mode');
	await expect(page.locator('.k-cepat')).toBeVisible();
	expect(await page.evaluate(() => window.Selection.has_selection())).toBe(false);
	expect(galat).toEqual([]);
});

test('tema gelap dan bahasa Inggris', async ({ page }) => {
	const galat = await mulai(page, { alamat: '?tema=gelap&bahasa=en' });
	await expect(page.locator('html')).toHaveAttribute('data-tema', 'gelap');
	await expect(page.locator('.k-simpan')).toHaveText('Save');
	await expect(page.locator('[data-alat=latar]')).toHaveText('Cut out');
	expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(16, 19, 23)');
	await page.evaluate(() => window.Kuasin.aturBahasa('id'));
	await expect(page.locator('.k-simpan')).toHaveText('Simpan');
	expect(galat).toEqual([]);
});

test('semua kalimat punya terjemahan', async () => {
	const akar = path.join(__dirname, '../../src');
	const kamus = JSON.parse(fs.readFileSync(path.join(akar, 'kuasin/teks.js'), 'utf8').match(/EN = (\{[\s\S]*?\n\});/)[1]);
	const kode = fs.readdirSync(path.join(akar, 'kuasin')).filter((nama) => nama != 'teks.js').map((nama) => fs.readFileSync(path.join(akar, 'kuasin', nama), 'utf8')).join('\n');
	const kalimat = [...kode.matchAll(/\bt\('((?:[^'\\]|\\.)*)'\)/g)].map((hasil) => hasil[1]);
	expect(kalimat.filter((satu) => !(satu in kamus))).toEqual([]);
	const kosong = JSON.parse(fs.readFileSync(path.join(akar, 'js/languages/empty.json'), 'utf8'));
	const indonesia = JSON.parse(fs.readFileSync(path.join(akar, 'js/languages/id.json'), 'utf8'));
	expect(Object.keys(kosong).filter((kunci) => !indonesia[kunci])).toEqual([]);
});
