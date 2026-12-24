/*
 * Menjalankan model AI lewat ONNX Runtime Android: lebih cepat daripada WebAssembly, dan memakai semua inti HP.
 * Pesan dan jawabannya sama dengan ai-worker.js, hanya perhitungan modelnya yang dikerjakan aplikasi.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import {
	image_to_tensor, matte_to_image, plan_tiles, read_tile, write_tile, write_alpha, has_transparency, extend_colors,
	image_to_bytes, bytes_to_image,
} from './../js/libs/ai/ai-core.js';
import { Canceled_error } from './../js/libs/ai/ai.js';
import { panggil, kirimBerkas, ambilData } from './jembatan.js';

const PETAK = 256;
const TEPI = 16;

const namaBerkas = (alamat) => new URL(alamat, document.baseURI).pathname.split('/').pop();

/** model di dalam APK dikenali dari nama mutunya, bobot unduhan dari nama berkasnya */
const uraikan = (model) => ({
	nama: model.name,
	unduhan: [model, model.weights].filter((berkas) => berkas && berkas.host != null)
		.map((berkas) => ({ nama: namaBerkas(berkas.url), ukuran: berkas.size, sha256: berkas.sha256 })),
});

export const ai_hp = {
	async needs_download(berkas) {
		return !await panggil('model.ada', { nama: namaBerkas(berkas.url), ukuran: berkas.size });
	},

	async run(tugas, { on_progress = () => {}, on_tile, signal } = {}) {
		const batal = () => panggil('ai.batal').catch(() => {});
		const cek = () => {
			if (signal?.aborted) {
				throw new Canceled_error('Canceled');
			}
		};
		cek();
		signal?.addEventListener('abort', batal);
		try {
			on_progress({ stage: 'download', value: 0 });
			await panggil('ai.siapkan', uraikan(tugas.model), { saatMaju: (nilai) => on_progress({ stage: 'download', value: nilai }) });
			cek();
			on_progress({ stage: 'run', value: 0 });
			const jalan = async (masukan) => {
				cek();
				const kirim = [];
				for (const { nama, jenis, bentuk, data } of masukan) {
					kirim.push({ nama, jenis, bentuk, berkas: await kirimBerkas(new Blob([data])) });
				}
				const hasil = await panggil('ai.jalan', { nama: tugas.model.name, keluaran: tugas.model.output, masukan: kirim });
				cek();
				const isi = await ambilData(hasil.data);
				return { data: hasil.jenis == 'uint8' ? new Uint8Array(isi) : new Float32Array(isi), height: hasil.bentuk[2], width: hasil.bentuk[3] };
			};
			const { image } = tugas;
			if (tugas.type == 'matte') {
				const hasil = await jalan([{ jenis: 'float32', bentuk: [1, 3, image.height, image.width], data: image_to_tensor(image.data, 128, 256) }]);
				const matte = matte_to_image(hasil.data);
				return { image: new ImageData(matte.data, hasil.width, hasil.height), max: matte.max };
			}
			if (tugas.type == 'inpaint') {
				const hasil = await jalan([
					{ nama: 'image', jenis: 'uint8', bentuk: [1, 3, image.height, image.width], data: image_to_bytes(image.data) },
					{ nama: 'mask', jenis: 'uint8', bentuk: [1, 1, image.height, image.width], data: tugas.mask },
				]);
				return { image: new ImageData(bytes_to_image(hasil.data), hasil.width, hasil.height) };
			}
			return await perbesar(tugas, jalan, on_tile, on_progress);
		}
		catch (galat) {
			if (signal?.aborted) {
				throw new Canceled_error('Canceled');
			}
			throw galat;
		}
		finally {
			signal?.removeEventListener('abort', batal);
		}
	},
};

/** sama seperti run_upscale di ai-worker.js */
async function perbesar({ model, image, scale }, jalan, on_tile, on_progress) {
	const { width, height, data } = image;
	const transparan = has_transparency(data);
	if (transparan) {
		extend_colors(data, width, height, TEPI);
	}
	const kolom = plan_tiles(width, PETAK, TEPI);
	const baris = plan_tiles(height, PETAK, TEPI);
	const semua = kolom.parts.length * baris.parts.length;
	let selesai = 0;
	for (const b of baris.parts) {
		for (const k of kolom.parts) {
			const tensor = read_tile(data, width, height, k.start - TEPI, b.start - TEPI, kolom.tile, baris.tile);
			const hasil = await jalan([{ jenis: 'float32', bentuk: [1, 3, baris.tile, kolom.tile], data: tensor }]);
			const petak = new ImageData(write_tile(hasil.data, hasil.width, TEPI * model.scale, TEPI * model.scale,
				k.length * scale, b.length * scale, model.scale / scale), k.length * scale, b.length * scale);
			const x = k.start * scale;
			const y = b.start * scale;
			if (transparan) {
				write_alpha(petak.data, petak.width, petak.height, x, y, data, width, height, scale);
			}
			on_tile({ x, y, image: petak });
			on_progress({ stage: 'run', value: ++selesai / semua });
		}
	}
	return {};
}
