/*
 * Kuasin - konversi warna, ditulis baru dari rumus umum model warna heksagon. Semua nilai 0-1.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Versi shader ada di adjustments-gl.js, hasil keduanya harus sama.
 */

/** @returns {number} rona 0-1 dari warna yang bukan abu-abu */
function get_hue(rgb, high, chroma) {
	const top = rgb.indexOf(high);
	const sector = 2 * top + (rgb[(top + 1) % 3] - rgb[(top + 2) % 3]) / chroma;
	return (sector < 0 ? sector + 6 : sector) / 6;
}

export function rgb_to_hsl(r, g, b) {
	const high = Math.max(r, g, b);
	const chroma = high - Math.min(r, g, b);
	const lightness = high - chroma / 2;
	if (chroma == 0) {
		return [0, 0, lightness];
	}
	return [get_hue([r, g, b], high, chroma), chroma / (1 - Math.abs(2 * lightness - 1)), lightness];
}

/** h boleh angka berapa pun, satu putaran penuh = 1 */
export function hsl_to_rgb(h, s, l) {
	const reach = s * Math.min(l, 1 - l);
	return [0, 8, 4].map((offset) => {
		const step = (((offset + h * 12) % 12) + 12) % 12;
		return l - reach * Math.max(-1, Math.min(step - 3, 9 - step, 1));
	});
}

export function rgb_to_hsv(r, g, b) {
	const high = Math.max(r, g, b);
	const chroma = high - Math.min(r, g, b);
	return chroma == 0 ? [0, 0, high] : [get_hue([r, g, b], high, chroma), chroma / high, high];
}

export function hsv_to_rgb(h, s, v) {
	return [5, 3, 1].map((offset) => {
		const step = (((offset + h * 6) % 6) + 6) % 6;
		return v - v * s * Math.max(0, Math.min(step, 4 - step, 1));
	});
}
