/*
 * Kuasin - tampilan kanvas: skala dan geser, ditulis baru untuk aplikasi ini.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later
 *
 * layar = dunia * skala + geser. Isi dokumen (batas) selalu menutupi kanvas: tidak bisa diperkecil melewati ukuran pas,
 * dan tidak bisa digeser sampai tepinya masuk ke dalam layar.
 */

/** geser terdekat yang membuat rentang [awal, akhir] menutupi [0, panjang] */
function cover(shift, start, end, length, scale) {
	return Math.max(Math.min(shift, -start * scale), length - end * scale);
}

class Zoom_view {
	constructor() {
		this.context = null;
		this.area = { top: 0, left: 0, right: 200, bottom: 200 };
		this.scale = 1;
		this.shift = { x: 0, y: 0 };
		this.changed = true;
		this.matrix = [1, 0, 0, 1, 0, 0]; //dibaca langsung oleh modul lain, jadi isinya diubah di tempat
	}

	setContext(context) {
		this.context = context;
		this.changed = true;
	}

	getContext() {
		return this.context;
	}

	setBounds(top, left, right, bottom) {
		Object.assign(this.area, { top, left, right, bottom });
		this.changed = true;
	}

	getBounds() {
		return this.area;
	}

	/** menerapkan perubahan yang tertunda, dalam batas yang diizinkan */
	settle() {
		if (!this.changed) {
			return;
		}
		this.changed = false;
		const { width, height } = this.context.canvas;
		const { top, left, right, bottom } = this.area;
		this.scale = Math.max(this.scale, Math.min(width / (right - left), height / (bottom - top)));
		this.shift.x = cover(this.shift.x, left, right, width, this.scale);
		this.shift.y = cover(this.shift.y, top, bottom, height, this.scale);
		this.matrix.splice(0, 6, this.scale, 0, 0, this.scale, this.shift.x, this.shift.y);
	}

	apply() {
		this.settle();
		this.context.setTransform(...this.matrix);
	}

	canvasDefault() {
		this.context.setTransform(1, 0, 0, 1, 0, 0);
	}

	toWorld(x, y) {
		this.settle();
		return { x: (x - this.shift.x) / this.scale, y: (y - this.shift.y) / this.scale };
	}

	toScreen(point) {
		this.settle();
		return { x: point.x * this.scale + this.shift.x, y: point.y * this.scale + this.shift.y };
	}

	/** mengubah skala, titik layar (x, y) tetap di tempatnya */
	scaleAt(x, y, factor) {
		const anchor = this.toWorld(x, y);
		this.scale *= factor;
		this.shift = { x: x - anchor.x * this.scale, y: y - anchor.y * this.scale };
		this.changed = true;
	}

	move(x, y) {
		this.shift.x += x;
		this.shift.y += y;
		this.changed = true;
	}
}

export default new Zoom_view();
