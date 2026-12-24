/*
 * Uji khusus Kuasin: tidak memakai internet, font bawaan, TIFF, dan mutu hapus latar.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later
 */
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const h = require('./helpers.js');

const WEIGHTS = path.join(__dirname, '../../model-unduhan/hapus-latar.bin');

test('tidak ada permintaan ke internet, dan nama miniPaint tidak dipakai sebagai nama aplikasi', async ({ page }) => {
	const outside = [];
	page.on('request', (request) => {
		const url = new URL(request.url());
		if (url.protocol.startsWith('http') && url.hostname != 'localhost') outside.push(request.url());
	});
	const { errors } = await h.open_app(page);
	await h.add_test_layers(page);
	expect(await page.title()).toBe('Kuasin');
	expect(outside).toEqual([]);
	expect(errors).toEqual([]);
});

test('semua font di daftar ada di dalam aplikasi', async ({ page }) => {
	await h.open_app(page);
	const missing = await page.evaluate(async () => {
		const names = window.AppConfig.FONTS.filter((name) => name != 'Arial');
		const loaded = await Promise.all(names.map((name) => document.fonts.load('700 20px "' + name + '"', 'Aa')));
		return names.filter((name, i) => loaded[i].length == 0);
	});
	expect(missing).toEqual([]);
});

test('TIFF: kepala berkas, ukuran, dan warna benar', async ({ page }) => {
	await h.open_app(page);
	const bytes = await page.evaluate(async () => {
		const canvas = document.createElement('canvas');
		canvas.width = 3;
		canvas.height = 2;
		canvas.getContext('2d').fillStyle = '#ff8000';
		canvas.getContext('2d').fillRect(0, 0, 2, 2);
		const blob = await window.FileSave.encode(canvas, 'TIFF');
		return [...new Uint8Array(await blob.arrayBuffer())];
	});
	const data = Buffer.from(bytes);
	expect(data.toString('latin1', 0, 2)).toBe('II');
	expect(data.readUInt16LE(2)).toBe(42);
	expect([...data.subarray(-24)]).toEqual([255, 128, 0, 255, 255, 128, 0, 255, 0, 0, 0, 0, 255, 128, 0, 255, 255, 128, 0, 255, 0, 0, 0, 0]);
});

for (const quality of ['cepat', 'teliti']) {
	test('hapus latar sungguhan, mutu ' + quality, async ({ page }) => {
		test.skip(!fs.existsSync(WEIGHTS), 'berkas model tidak ada');
		test.setTimeout(5 * 60 * 1000);
		const { errors } = await h.open_app(page);
		await page.evaluate(async (quality) => {
			window.AppConfig.ai_quality = quality;
			const canvas = document.createElement('canvas');
			canvas.width = 600;
			canvas.height = 450;
			const ctx = canvas.getContext('2d');
			ctx.fillStyle = '#b4c8c2';
			ctx.fillRect(0, 0, 600, 450);
			ctx.fillStyle = '#8c6a4f';
			ctx.fillRect(0, 340, 600, 110);
			ctx.fillStyle = '#c0392b'; //cangkir
			ctx.beginPath();
			ctx.moveTo(210, 150);
			ctx.lineTo(390, 150);
			ctx.lineTo(365, 370);
			ctx.lineTo(235, 370);
			ctx.fill();
			await window.Layers.insert({ name: 'Cangkir', type: 'image', data: canvas });
			window.Layers.Base_gui.GUI_menu.emit('select_target', 'image/remove_background.remove_background', { target: 'image/remove_background.remove_background' });
		}, quality);
		await page.locator('#popups .popup [data-id="popup_ok"]').click();
		await page.waitForFunction(() => window.AppConfig.layer.mask != null, null, { timeout: 4 * 60 * 1000 });
		const alpha = await page.evaluate(() => {
			const mask = window.AppConfig.layer.mask;
			const ctx = mask.getContext('2d');
			return [[300, 250], [60, 60], [540, 60]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3]);
		});
		expect(alpha[0]).toBeGreaterThan(200);
		expect(alpha[1]).toBeLessThan(30);
		expect(alpha[2]).toBeLessThan(30);
		expect(errors).toEqual([]);
	});
}
