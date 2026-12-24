/*
 * Kuasin - penulis TIFF sederhana, dibuat dari spesifikasi TIFF 6.0: RGBA 8 bit, tanpa kompresi, satu strip.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later
 */
const SHORT = 3, LONG = 4, RATIONAL = 5;

/**
 * @param {ImageData} image
 * @param {number} dpi
 * @returns {ArrayBuffer}
 */
export function encode_tiff({ width, height, data }, dpi = 96) {
	const FIELDS = 14;
	const extra = 8 + 2 + FIELDS * 12 + 4; //nilai yang tidak muat di dalam field
	const pixels = extra + 8 + 8;
	const buffer = new ArrayBuffer(pixels + data.length);
	const view = new DataView(buffer);
	let position = 0;
	const u16 = (value) => { view.setUint16(position, value, true); position += 2; };
	const u32 = (value) => { view.setUint32(position, value, true); position += 4; };
	const field = (tag, type, count, value) => {
		u16(tag); u16(type); u32(count);
		if (type == SHORT && count == 1) { u16(value); u16(0); }
		else u32(value);
	};

	u16(0x4949); u16(42); u32(8); //little endian, daftar field mulai di byte 8
	u16(FIELDS); //urutan nomor field wajib naik
	field(256, LONG, 1, width);
	field(257, LONG, 1, height);
	field(258, SHORT, 4, extra); //bit per kanal: 8, 8, 8, 8
	field(259, SHORT, 1, 1); //tanpa kompresi
	field(262, SHORT, 1, 2); //RGB
	field(273, LONG, 1, pixels);
	field(277, SHORT, 1, 4);
	field(278, LONG, 1, height);
	field(279, LONG, 1, data.length);
	field(282, RATIONAL, 1, extra + 8);
	field(283, RATIONAL, 1, extra + 8);
	field(284, SHORT, 1, 1); //kanal berselang-seling
	field(296, SHORT, 1, 2); //satuan: inci
	field(338, SHORT, 1, 2); //kanal keempat: transparansi biasa
	u32(0);
	for (let i = 0; i < 4; i++) u16(8);
	u32(dpi); u32(1);
	new Uint8Array(buffer, pixels).set(data);
	return buffer;
}

export function canvas_to_tiff(canvas) {
	const image = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
	return new Blob([encode_tiff(image)], { type: 'image/tiff' });
}
