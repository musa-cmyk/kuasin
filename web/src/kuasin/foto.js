/*
 * Perubahan foto untuk mode Cepat. Semuanya lewat aksi mesin, jadi bisa diurungkan dan tetap berupa layer di mode Lengkap.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import app from './../js/app.js';
import config from './../js/config.js';
import { get_default_data } from './../js/libs/adjustments.js';
import { NO_POSITION } from './../js/modules/layer/mask.js';
import { create_canvas } from './../js/libs/layer-image.js';

export const NAMA_LATAR = 'Latar';
export const NAMA_CORETAN = 'Coretan';

/** gambar paling bawah yang bukan latar pengganti atau coretan */
export function fotoUtama() {
	return [...app.Layers.get_sorted_layers()].reverse()
		.find((layer) => layer.type == 'image' && layer.name != NAMA_LATAR && layer.name != NAMA_CORETAN) || null;
}

export function jalankan(id, nama, aksi, pilihan) {
	return app.State.do_action(new app.Actions.Bundle_action(id, nama, aksi), pilihan);
}

/** ganti layer aktif tanpa menambah langkah riwayat */
export async function pilihLayer(layer) {
	if (layer != null && config.layer !== layer) {
		await new app.Actions.Select_layer_action(layer.id).do();
	}
}

/** ganti alat mesin tanpa menambah langkah riwayat */
export async function pakaiAlat(nama) {
	if (nama == 'shape') {
		nama = app.GUI.GUI_tools.tools_modules.shape.object.get_last_shape();
	}
	await app.GUI.finish_tool_changes();
	if (config.TOOL.name != nama) {
		await new app.Actions.Activate_tool_action(nama).do();
	}
}

export function aturAlat(nama, nilai) {
	const alat = config.TOOLS.find((item) => item.name == nama);
	for (const [kunci, isi] of Object.entries(nilai)) {
		app.GUI.GUI_tools.on_attribute_change(alat, kunci, isi);
	}
}

function kanvas(lebar, tinggi, lukis) {
	const hasil = create_canvas(Math.max(1, Math.round(lebar)), Math.max(1, Math.round(tinggi)));
	const ctx = hasil.getContext('2d');
	ctx.imageSmoothingQuality = 'high';
	lukis(ctx, hasil);
	return hasil;
}

/** seluruh foto jadi satu kanvas, seperti yang akan disimpan */
export function kanvasHasil(latarPutih, batas = Infinity) {
	const kecil = Math.min(1, batas / Math.max(config.WIDTH, config.HEIGHT));
	return kanvas(config.WIDTH * kecil, config.HEIGHT * kecil, (ctx, hasil) => {
		ctx.scale(hasil.width / config.WIDTH, hasil.height / config.HEIGHT);
		app.Layers.convert_layers_to_canvas(ctx, null, false);
		if (latarPutih) {
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.globalCompositeOperation = 'destination-over';
			ctx.fillStyle = '#ffffff';
			ctx.fillRect(0, 0, hasil.width, hasil.height);
		}
	});
}

//arah

/**
 * putar 90 derajat atau balik, seluruh foto dengan semua layernya
 *
 * @param {string} cara kiri, kanan, datar, tegak
 */
export function ubahArah(cara) {
	const W = config.WIDTH;
	const H = config.HEIGHT;
	const putar = cara == 'kiri' || cara == 'kanan';
	const sudut = cara == 'kanan' ? 90 : -90;
	const pindah = {
		kanan: (x, y) => [H - y, x],
		kiri: (x, y) => [y, W - x],
		datar: (x, y) => [W - x, y],
		tegak: (x, y) => [x, H - y],
	}[cara];
	//gambar dari ukuran w x h ke arah baru
	const lukis = (ctx, sumber, w, h) => {
		if (cara == 'kanan') ctx.setTransform(0, 1, -1, 0, h, 0);
		if (cara == 'kiri') ctx.setTransform(0, -1, 1, 0, 0, w);
		if (cara == 'datar') ctx.setTransform(-1, 0, 0, 1, w, 0);
		if (cara == 'tegak') ctx.setTransform(1, 0, 0, -1, 0, h);
		ctx.drawImage(sumber, 0, 0, w, h);
	};
	const arahkan = (sumber, w, h) => kanvas(putar ? h : w, putar ? w : h, (ctx) => lukis(ctx, sumber, w, h));

	const aksi = [];
	for (const layer of config.layers) {
		const berisi = layer.width != null && layer.height != null && layer.type != null;
		if (app.Layers.is_group(layer) || (app.Layers.is_adjustment(layer) && layer.mask == null)) {
			continue;
		}
		if (!berisi && !app.Layers.is_adjustment(layer)) {
			continue;
		}
		const w = layer.width_original;
		const h = layer.height_original;
		const [x, y] = pindah(layer.x + layer.width / 2, layer.y + layer.height / 2);
		const tegakLurus = !layer.rotate;
		if (layer.type == 'image' && tegakLurus) {
			const lebar = putar ? layer.height : layer.width;
			const tinggi = putar ? layer.width : layer.height;
			aksi.push(new app.Actions.Update_layer_action(layer.id, {
				link: arahkan(layer.link, w, h),
				mask: layer.mask ? arahkan(layer.mask, w, h) : null,
				x: x - lebar / 2, y: y - tinggi / 2, width: lebar, height: tinggi,
				width_original: putar ? h : w, height_original: putar ? w : h,
			}));
		}
		else if (layer.type == 'image') {
			//foto yang sudah diluruskan: cukup sudutnya, atau pikselnya dibalik dan sudutnya berlawanan
			aksi.push(new app.Actions.Update_layer_action(layer.id, {
				...(putar ? {} : { link: arahkan(layer.link, w, h), mask: layer.mask ? arahkan(layer.mask, w, h) : null }),
				x: x - layer.width / 2, y: y - layer.height / 2,
				rotate: putar ? layer.rotate + sudut : -layer.rotate,
			}));
		}
		else if (layer.type == 'text' && layer.rotate != null) {
			//tulisan tidak ikut terbalik supaya tetap terbaca
			aksi.push(new app.Actions.Update_layer_action(layer.id, {
				x: x - layer.width / 2, y: y - layer.height / 2,
				rotate: putar ? layer.rotate + sudut : layer.rotate,
			}));
		}
		else if (app.Layers.is_adjustment(layer)) {
			const bingkai = app.Layers.get_mask_frame(layer);
			aksi.push(new app.Actions.Update_layer_action(layer.id, {
				mask: arahkan(layer.mask, layer.mask.width, layer.mask.height),
				...(bingkai && layer.mask_x != null ? { mask_x: 0, mask_y: 0 } : {}),
			}));
		}
		else {
			//coretan dan bentuk jadi gambar
			const isi = kanvas(W, H, (ctx) => app.Layers.render_object(ctx, layer));
			const baru = arahkan(isi, W, H);
			aksi.push(new app.Actions.Update_layer_action(layer.id, {
				type: 'image', link: baru, data: null, mask: null, x: 0, y: 0, width: baru.width, height: baru.height,
				width_original: baru.width, height_original: baru.height, rotate: 0, params: {}, is_vector: false,
				render_function: null, filters: [], styles: null, hide_selection_if_active: false,
			}));
		}
	}
	if (putar) {
		aksi.push(
			new app.Actions.Prepare_canvas_action('undo'),
			new app.Actions.Update_config_action({ WIDTH: H, HEIGHT: W, SIZE_LOCKED: true }),
			new app.Actions.Prepare_canvas_action('do'),
		);
	}
	const nama = { kiri: 'Putar', kanan: 'Putar', datar: 'Balik datar', tegak: 'Balik tegak' }[cara];
	return jalankan('ubah_arah', nama, aksi, { ignore_locks: true });
}

/** perubahan layer supaya miring sebesar sudut, dan sudutnya tidak kosong */
export function hitungLurus(awal, sudut) {
	const rad = Math.abs(sudut) * Math.PI / 180;
	const W = config.WIDTH;
	const H = config.HEIGHT;
	const besar = awal.mask ? 1 : Math.max(Math.cos(rad) + H / W * Math.sin(rad), Math.cos(rad) + W / H * Math.sin(rad));
	const cx = awal.x + awal.width / 2 - W / 2;
	const cy = awal.y + awal.height / 2 - H / 2;
	const a = sudut * Math.PI / 180;
	const x = W / 2 + (cx * Math.cos(a) - cy * Math.sin(a)) * besar;
	const y = H / 2 + (cx * Math.sin(a) + cy * Math.cos(a)) * besar;
	return {
		rotate: (awal.rotate || 0) + sudut, width: awal.width * besar, height: awal.height * besar,
		x: x - awal.width * besar / 2, y: y - awal.height * besar / 2,
	};
}

export async function potong({ x, y, w, h }) {
	const alat = app.GUI.GUI_tools.tools_modules.crop.object;
	x = Math.max(0, Math.round(x));
	y = Math.max(0, Math.round(y));
	alat.selection = { x, y, width: Math.max(1, Math.min(config.WIDTH - x, Math.round(w))), height: Math.max(1, Math.min(config.HEIGHT - y, Math.round(h))) };
	await alat.on_params_update();
}

//cahaya, warna, filter

const sela = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mulus = (v) => v * v * (3 - 2 * v);

/**
 * kurva dan kejenuhan dari penggeser, semuanya -100 sampai 100
 *
 * @returns {{curves: object, hue_saturation: object}} isi dua layer penyesuaian
 */
export function hitungWarna(nilai) {
	const { terang = 0, kontras = 0, warna = 0, hangat = 0, bayangan = 0, sorotan = 0, pudar = 0, senja = 0 } = nilai;
	const kurva = get_default_data('curves');
	const titik = Array.from({ length: 17 }, (_, i) => Math.min(255, i * 16));
	kurva.rgb = titik.map((masuk) => {
		let v = masuk / 255;
		v += bayangan / 100 * 0.2 * (1 - v) * (1 - v) * v * 6.75;
		v += sorotan / 100 * 0.2 * v * v * (1 - v) * 6.75;
		v = Math.pow(v, Math.pow(2, -terang / 100 * 1.1));
		v = kontras >= 0 ? v + kontras / 100 * 0.85 * (mulus(v) - v) : 0.5 + (v - 0.5) * (1 + kontras / 100 * 0.6);
		v = pudar / 100 * 0.16 + v * (1 - pudar / 100 * 0.22);
		return [masuk, Math.round(sela(v) * 255)];
	});
	//senja: bayangan kebiruan, sorotan jingga
	const kanal = (jumlah, belah) => titik.map((masuk) => {
		const v = masuk / 255;
		return [masuk, Math.round(sela(v + jumlah / 100 * 4 * v * (1 - v) + belah / 100 * (v - 0.35)) * 255)];
	});
	if (hangat || senja) {
		kurva.red = kanal(hangat * 0.11, senja * 0.1);
		kurva.green = kanal(hangat * 0.02, 0);
		kurva.blue = kanal(-hangat * 0.12, -senja * 0.14);
	}
	const jenuh = get_default_data('hue_saturation');
	jenuh.saturation = warna > 0 ? Math.round(warna * 0.6) : warna;
	kurva.kuasin = jenuh.kuasin = { ...nilai };
	return { curves: kurva, hue_saturation: jenuh };
}

/** dua layer penyesuaian yang menempel pada foto, null kalau belum ada */
export function lapisanWarna(nama) {
	const cari = (jenis) => config.layers.find((layer) => app.Layers.is_adjustment(layer) && layer.name == nama && layer.data?.kind == jenis);
	const curves = cari('curves');
	const hue_saturation = cari('hue_saturation');
	return curves && hue_saturation ? { curves, hue_saturation } : null;
}

function sisipan(nama, data, opacity) {
	const foto = fotoUtama();
	const { parent_id, order } = app.Layers.get_position_above(foto);
	//di atas penyesuaian lain yang sudah menempel pada foto
	const bawah = Math.max(...app.Layers.get_siblings(foto).map((layer) => layer.order).filter((nilai) => nilai < order));
	return ['hue_saturation', 'curves'].map((jenis, i) => new app.Actions.Insert_layer_action({
		...NO_POSITION, name: nama, type: 'adjustment', data: data[jenis], color: null, opacity, composition: 'source-atop',
		parent_id, order: bawah + (order - bawah) * (i + 1) / 2,
	}, false));
}

/**
 * Perubahan warna yang langsung terlihat saat penggeser digeser, dan satu langkah riwayat setelah dipakai.
 * Layer sementara dipasang lewat riwayat lalu dibuang, supaya batal selalu bersih.
 */
export class Warna_langsung {

	constructor(nama, judul) {
		this.nama = nama;
		this.judul = judul;
		this.lama = lapisanWarna(nama);
		this.awal = this.lama && {
			curves: this.lama.curves.data, hue_saturation: this.lama.hue_saturation.data, opacity: this.lama.curves.opacity,
		};
		this.lapisan = this.lama;
		this.kini = null;
		this.antre = Promise.resolve();
	}

	/** @returns {object} nilai yang tersimpan di layer */
	nilai() {
		return { ...(this.awal?.curves.kuasin || {}) };
	}

	tunjukkan(data, opacity = 100) {
		this.kini = { data, opacity };
		this.antre = this.antre.then(async () => {
			if (this.kini == null) {
				return;
			}
			if (this.lapisan == null) {
				await jalankan('warna_sementara', this.judul, sisipan(this.nama, this.kini.data, this.kini.opacity));
				this.lapisan = lapisanWarna(this.nama);
			}
			this.isi(this.kini.data, this.kini.opacity);
		});
		return this.antre;
	}

	isi(data, opacity) {
		for (const jenis of ['curves', 'hue_saturation']) {
			this.lapisan[jenis].data = data[jenis];
			this.lapisan[jenis].opacity = opacity;
		}
		app.Layers.invalidate_render_cache();
		config.need_render = true;
	}

	async bersihkan() {
		await this.antre;
		if (this.awal) {
			this.isi(this.awal, this.awal.opacity);
		}
		else if (this.lapisan) {
			await app.State.scrap_last_action();
			await pilihLayer(fotoUtama());
		}
		this.lapisan = null;
	}

	async batal() {
		await this.bersihkan();
		this.kini = null;
	}

	/** @param {boolean} netral tidak ada yang berubah: layer dibuang */
	async pakai(netral) {
		const kini = this.kini;
		if (kini == null) {
			return;
		}
		await this.bersihkan();
		if (this.awal) {
			const lama = [this.lama.curves, this.lama.hue_saturation];
			await jalankan('warna', this.judul, netral
				? lama.map((layer) => new app.Actions.Delete_layer_action(layer.id))
				: lama.map((layer) => new app.Actions.Update_layer_action(layer.id, { data: kini.data[layer.data.kind], opacity: kini.opacity })),
			{ ignore_locks: true });
		}
		else if (!netral) {
			await jalankan('warna', this.judul, sisipan(this.nama, kini.data, kini.opacity));
		}
		await pilihLayer(fotoUtama());
	}
}

//latar

/** @returns {object|null} layer latar pengganti */
export const layerLatar = () => config.layers.find((layer) => layer.name == NAMA_LATAR) || null;

/**
 * mengganti latar di belakang foto yang latarnya sudah dihapus
 *
 * @param {string|null} isi warna, 'buram', atau null = transparan
 */
export async function aksiLatar(isi) {
	const foto = fotoUtama();
	const lama = layerLatar();
	const aksi = lama ? [new app.Actions.Delete_layer_action(lama.id)] : [];
	if (isi != null) {
		const paling = app.Layers.get_sorted_layers().at(-1);
		const bawah = { parent_id: 0, order: Math.min(paling.order, foto.order) - 1 };
		if (isi == 'buram') {
			const gambar = kanvas(config.WIDTH, config.HEIGHT, (ctx) => {
				//buram dihitung dari gambar kecil: cepat, dan hasilnya sama halusnya
				const kecil = kanvas(config.WIDTH / 24 + 1, config.HEIGHT / 24 + 1, (kecilCtx, hasil) => {
					kecilCtx.scale(hasil.width / config.WIDTH, hasil.height / config.HEIGHT);
					app.Layers.draw_layer_source(kecilCtx, foto, foto.link);
				});
				ctx.filter = 'blur(' + Math.round(Math.max(config.WIDTH, config.HEIGHT) / 60) + 'px)';
				const tepi = Math.max(config.WIDTH, config.HEIGHT) / 20;
				ctx.drawImage(kecil, -tepi, -tepi, config.WIDTH + tepi * 2, config.HEIGHT + tepi * 2);
			});
			aksi.push(new app.Actions.Insert_layer_action({ name: NAMA_LATAR, type: 'image', data: gambar, ...bawah }, false));
		}
		else {
			aksi.push(new app.Actions.Insert_layer_action({
				name: NAMA_LATAR, type: 'rectangle', render_function: ['rectangle', 'render'], is_vector: true, rotate: 0,
				x: 0, y: 0, width: config.WIDTH, height: config.HEIGHT, color: null,
				params: { border_size: 0, border: false, fill: true, border_color: isi, fill_color: isi, radius: 0, square: false }, ...bawah,
			}, false));
		}
	}
	return aksi;
}

//teks

export function layerTeks(titik) {
	return app.Layers.get_sorted_layers().find((layer) => {
		if (layer.type != 'text' || layer.visible == false || layer.locked) {
			return false;
		}
		const a = -(layer.rotate || 0) * Math.PI / 180;
		const dx = titik.x - layer.x - layer.width / 2;
		const dy = titik.y - layer.y - layer.height / 2;
		const longgar = 14 * config.ui_scale / config.ZOOM;
		return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) < layer.width / 2 + longgar
			&& Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) < layer.height / 2 + longgar;
	}) || null;
}

//coretan

/** semua goresan jadi satu gambar, supaya penghapus mengenai semuanya */
export async function satukanCoretan() {
	const goresan = app.Layers.get_sorted_layers().filter((layer) => layer.type == 'brush' || layer.name == NAMA_CORETAN);
	if (goresan.length == 0) {
		return null;
	}
	if (goresan.length == 1 && goresan[0].type == 'image') {
		return goresan[0];
	}
	const gambar = kanvas(config.WIDTH, config.HEIGHT, (ctx) => {
		for (const layer of [...goresan].reverse()) {
			ctx.save();
			ctx.globalAlpha = layer.opacity / 100;
			app.Layers.render_object(ctx, layer);
			ctx.restore();
		}
	});
	await jalankan('satukan_coretan', 'Satukan coretan', [
		new app.Actions.Insert_layer_action({ name: NAMA_CORETAN, type: 'image', data: gambar, parent_id: 0, order: goresan[0].order + 0.0001 }, false),
		...goresan.map((layer) => new app.Actions.Delete_layer_action(layer.id)),
	]);
	return config.layers.find((layer) => layer.name == NAMA_CORETAN && layer.type == 'image') || null;
}
