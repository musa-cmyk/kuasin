/*
 * Mode Lengkap: semua alat mesin, seleksi, layer, riwayat, dan menu, dalam bentuk lembar bawah.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later
 */
import app from './../js/app.js';
import config from './../js/config.js';
import menuMesin from './../js/config-menu.js';
import { COMPOSITION_TITLES, get_composition_sections, get_layer_composition } from './../js/modules/layer/composition.js';
import { el, cari, bukaLembar, lembarAktif, hilangkanLembar, penggeser, pilihanWarna, tombolIkon, pesan } from './ui.js';
import { ikon } from './ikon.js';
import { t } from './teks.js';
import { pakaiAlat } from './foto.js';
import { bukaSimpan, simpanBerlayer } from './simpan.js';
import { ingat } from './simpanan.js';

const kamus = (teks) => app.GUI.Tools_translate.get_text(teks);

/** nama buatan mesin: "Star #2", "New Star Layer", "Tool: Brush" */
function namaMesin(teks) {
	const utuh = t(kamus(teks));
	if (utuh != teks) {
		return utuh;
	}
	const bernomor = teks.match(/^(.+) (#\d+)$/);
	if (bernomor) {
		return t(kamus(bernomor[1])) + ' ' + bernomor[2];
	}
	const baru = teks.match(/^(New|Update) (.+) Layer$/);
	return baru ? kamus(baru[2]) + ' ' + t(baru[1] == 'New' ? 'baru' : 'diubah') : teks;
}

/** nama pendek untuk kisi alat */
const NAMA_ALAT = {
	select: 'Pilih', selection: 'Kotak', lasso: 'Laso', magic_wand: 'Tongkat ajaib', brush: 'Kuas', pencil: 'Pensil',
	pick_color: 'Ambil warna', erase: 'Penghapus', magic_erase: 'Hapus warna', fill: 'Isi warna', shape: 'Bentuk', text: 'Teks',
	gradient: 'Gradasi', clone: 'Kloning', remove: 'Hapus objek', heal: 'Sembuhkan', transform: 'Ubah bentuk', crop: 'Potong',
	blur: 'Buramkan', sharpen: 'Pertajam', smudge: 'Gosok', dodge_burn: 'Terang gelap', desaturate: 'Pudarkan', bulge_pinch: 'Cembung cekung', animation: 'Animasi',
};
const KELOMPOK = [
	['Dasar', ['select', 'transform', 'crop', 'pick_color']],
	['Melukis', ['brush', 'pencil', 'erase', 'magic_erase', 'fill', 'gradient', 'text', 'shape']],
	['Memperbaiki', ['remove', 'heal', 'clone', 'blur', 'sharpen', 'smudge', 'dodge_burn', 'desaturate', 'bulge_pinch', 'animation']],
];
const ALAT_SELEKSI = ['selection', 'lasso', 'magic_wand'];
const WARNA_SENDIRI = ['brush', 'pencil', 'fill', 'pick_color', 'text', 'line', 'arrow', 'bezier_curve', 'polygon'];

const alatSekarang = () => config.TOOLS.find((alat) => alat.name == config.TOOL.name);
const alatBentuk = () => app.GUI.GUI_tools.tools_modules.shape.object;

function namaAlat(alat) {
	return NAMA_ALAT[alat.name] ? t(NAMA_ALAT[alat.name]) : kamus(alat.title || alat.name.charAt(0).toUpperCase() + alat.name.slice(1).replace(/_/g, ' '));
}

function topeng(nama) {
	return el('span', { class: 'k-topeng', style: '--gambar:url(images/icons/' + nama + '.svg)' });
}

//bilah bawah

let bilah = null;

const TAB = [['alat', 'Alat', bukaAlat], ['seleksi', 'Seleksi', bukaSeleksi], ['layer', 'Layer', bukaLayer], ['riwayat', 'Riwayat', bukaRiwayat], ['menu', 'Menu', () => bukaMenu()]];

export function bilahLengkap() {
	const nama = el('button', { class: 'k-nama', onclick: bukaAlat });
	const warna = el('button', { class: 'k-warna', 'aria-label': t('Warna'), onclick: bukaWarna }, el('i'));
	const setelan = el('button', { class: 'k-garis', onclick: bukaSetelan }, t('Atur alat'));
	const tab = TAB.map(([kunci, label, aksi]) => el('button', { 'data-tab': kunci, onclick: () => {
		if (lembarAktif()?.nama == kunci) {
			hilangkanLembar();
			return;
		}
		aksi();
	} }, el('span', {}, ikon(kunci)), t(label)));
	bilah = { nama, warna, tab };
	perbaruiLengkap();
	return [el('div', { class: 'k-pakaialat' }, nama, warna, setelan), el('div', { class: 'k-lengkap' }, tab)];
}

/** dipanggil saat alat, warna, riwayat, atau lembar berubah */
export function perbaruiLengkap() {
	if (bilah == null || !document.documentElement.classList.contains('k-ada-nav')) {
		return;
	}
	const alat = alatSekarang();
	const bentuk = alatBentuk().is_shape(alat.name);
	bilah.nama.replaceChildren(topeng(bentuk ? 'shape' : alat.name), el('b', {}, namaAlat(alat)));
	bilah.nama.setAttribute('aria-label', t('Alat') + ': ' + namaAlat(alat));
	bilah.warna.firstChild.style.background = config.COLOR;
	const aktif = lembarAktif()?.nama;
	for (const tombol of bilah.tab) {
		tombol.setAttribute('aria-current', String(tombol.dataset.tab == aktif));
	}
	if (aktif == 'layer') {
		gambarLayer();
	}
	if (aktif == 'riwayat') {
		gambarRiwayat();
	}
}

//alat

async function pilihAlat(nama) {
	await pakaiAlat(nama);
	hilangkanLembar();
	perbaruiLengkap();
	if (nama == 'transform' || nama == 'crop') {
		pesan(nama == 'crop' ? t('Tarik kotak di foto, lalu buka Atur alat dan pilih Potong.') : t('Tarik titik di foto. Pindah alat untuk menerapkan.'), 4);
	}
}

function tombolAlat(nama) {
	const alat = config.TOOLS.find((item) => item.name == nama);
	const aktif = nama == 'shape' ? alatBentuk().is_shape(config.TOOL.name) : config.TOOL.name == nama;
	return el('button', { 'aria-pressed': String(aktif), 'data-alat': nama, onclick: () => nama == 'shape' ? bukaBentuk() : pilihAlat(nama) }, topeng(nama), namaAlat(alat));
}

function bukaAlat() {
	bukaLembar({
		judul: t('Alat'), nama: 'alat', kiri: true, tinggi: true,
		isi: [el('div', { class: 'k-kisi' }, KELOMPOK.map(([judul, daftar]) => [el('div', { class: 'k-bagian' }, t(judul)), ...daftar.map(tombolAlat)]))],
	});
}

function bukaBentuk() {
	const bentuk = alatBentuk().get_shapes();
	bukaLembar({
		judul: t('Bentuk'), nama: 'alat', kiri: true, tinggi: true,
		isi: [el('div', { class: 'k-kisi', style: 'padding-top:4px' }, bentuk.map((alat) => {
			const gambar = alatBentuk().create_icon(alat.name, 26, 26);
			return el('button', { 'aria-pressed': String(config.TOOL.name == alat.name), 'data-alat': alat.name, onclick: () => pilihAlat(alat.name) },
				el('span', { class: 'k-topeng', style: 'width:26px;height:26px;--gambar:url(' + gambar.toDataURL() + ')' }), namaAlat(alat));
		}))],
	});
}

/** pengaturan alat dibuat mesin, di sini hanya dipindahkan ke lembar */
function bukaSetelan() {
	const isi = cari('action_attributes');
	const alat = alatSekarang();
	const ini = bukaLembar({
		judul: namaAlat(alat), nama: 'setelan', kiri: true,
		isi: [isi],
		tutup: () => cari('k-mesin').append(isi),
	});
	app.GUI.GUI_tools.show_action_attributes();
	for (const nama of isi.querySelectorAll('.object_label b')) {
		nama.textContent = namaMesin(nama.textContent);
	}
	if (isi.children.length == 0) {
		isi.append(el('p', { class: 'k-catatan' }, t('Alat ini tidak punya pengaturan.')));
	}
	return ini;
}

function bukaWarna() {
	const atur = (hex) => {
		app.GUI.GUI_colors.set_color({ hex });
		perbaruiLengkap();
	};
	const terakhir = (config.swatches.recent || []).filter((warna) => /^#/.test(warna)).slice(0, 8);
	bukaLembar({
		judul: t('Warna'), nama: 'warna', kiri: true,
		isi: [
			pilihanWarna(config.COLOR, atur),
			terakhir.length ? el('div', { class: 'k-label' }, t('Terakhir dipakai')) : null,
			terakhir.length ? pilihanWarna(null, atur, { warna: terakhir }) : null,
			penggeser({ label: t('Kepekatan'), nilai: Math.round(config.ALPHA / 2.55), satuan: '%', saat: (angka) => app.GUI.GUI_colors.set_color({ a: Math.round(angka * 2.55) }) }),
			WARNA_SENDIRI.includes(config.TOOL.name) ? null : el('p', { class: 'k-catatan' }, t('Alat ini memakai warna di Atur alat.')),
		],
	});
}

//menu mesin

const DISEMBUNYIKAN = new Set(['view/panels.toggle', 'view/panels.toggle_all', 'view/panels.reset', 'view/ruler.ruler', 'view/status_bar.status_bar', 'view/full_screen.fs',
	'file/save.save_file', 'file/save.export', 'file/save.save', 'file/open.open_file', 'tools/translate.translate', 'tools/search.search', 'tools/settings.settings', 'help/about.about', 'edit/undo.undo', 'edit/redo.redo',
	'layer/new.new_selection']);

/** menu tanpa yang tidak berguna di HP, cabang kosong ikut hilang */
function saring(daftar) {
	return daftar.filter((item) => !item.divider && !DISEMBUNYIKAN.has(item.target)).map((item) => item.children ? { ...item, children: saring(item.children) } : item)
		.filter((item) => !item.children || item.children.length > 0);
}

export async function jalankanMenu(target, parameter = null) {
	hilangkanLembar();
	app.GUI.GUI_menu.emit('select_target', target, { target, parameter });
}

function daftarMenu(daftar, buka) {
	return el('ul', { class: 'k-daftar' }, daftar.map((item) => el('li', {}, el('button', {
		'data-target': item.target || '', onclick: () => item.aksi ? item.aksi() : item.children ? buka(item) : jalankanMenu(item.target, item.parameter ?? null),
	}, item.ikon ? ikon(item.ikon) : null, el('span', { style: 'flex:1' }, item.label || kamus(item.name)), item.children ? ikon('lanjut', 18) : null))));
}

function bukaMenu(item = null, induk = []) {
	const berkas = [
		{ label: t('Simpan foto'), ikon: 'bagikan', aksi: bukaSimpan },
		{ label: t('Simpan proyek dengan layer (JSON)'), ikon: 'layer', aksi: () => ekspor('JSON') },
		{ label: t('Simpan sebagai PSD'), ikon: 'layer', aksi: () => ekspor('PSD') },
	];
	const daftar = item ? item.children : [...berkas, ...saring(menuMesin).filter((cabang) => !['File', 'Select', 'Layer', 'Help'].includes(cabang.name))];
	const naik = induk.at(-1);
	bukaLembar({
		judul: item ? kamus(item.name) : t('Menu'), nama: 'menu', kiri: true, tinggi: true,
		kanan: [item ? tombolIkon('kembali', t('Kembali'), () => bukaMenu(naik, induk.slice(0, -1))) : null, tombolIkon('tutup', t('Tutup'), () => lembarAktif().batal())].filter(Boolean),
		isi: [daftarMenu(daftar, (cabang) => bukaMenu(cabang, [...induk, item]))],
	}).naik = item ? () => bukaMenu(naik, induk.slice(0, -1)) : null;
}

async function ekspor(jenis) {
	hilangkanLembar();
	await simpanBerlayer(jenis).catch((galat) => pesan(galat.message, 5));
}

//seleksi

function bukaSeleksi(cabang = null) {
	const menu = saring(menuMesin).find((item) => item.name == 'Select').children;
	bukaLembar({
		judul: cabang ? kamus(cabang.name) : t('Seleksi'), nama: 'seleksi', kiri: true, tinggi: true,
		isi: [
			cabang ? null : el('div', { class: 'k-kisi', style: 'grid-template-columns:repeat(3,1fr)' }, ALAT_SELEKSI.map(tombolAlat)),
			daftarMenu(cabang ? cabang.children : [...menu,
				{ name: 'Copy to clipboard', target: 'edit/copy.copy_to_clipboard' }, { name: 'Delete Selection', target: 'edit/selection.delete' },
				{ name: 'New from Selection', target: 'layer/new.new_selection' }], (item) => bukaSeleksi(item)),
		],
	}).naik = cabang ? () => bukaSeleksi() : null;
}

//layer

let wadahLayer = null;
let kunciLayer = '';

const JENIS_LAYER = { image: 'Gambar', text: 'Teks', brush: 'Coretan', pencil: 'Coretan', gradient: 'Gradasi', group: 'Grup', adjustment: 'Penyesuaian warna' };

function bukaLayer() {
	wadahLayer = el('div');
	kunciLayer = '';
	bukaLembar({
		judul: t('Layer'), nama: 'layer', kiri: true, tinggi: true, isi: [wadahLayer],
		kanan: [tombolIkon('tambah', t('Tambah layer'), bukaTambahLayer), tombolIkon('lain', t('Pilihan layer lainnya'), () => bukaMenuLayer())],
	});
	gambarLayer();
}

function bukaTambahLayer() {
	const penyesuaian = cabangLayer('Adjustment Layer').children.filter((item) => !/edit|clip/.test(item.target));
	bukaLembar({
		judul: t('Tambah layer'), nama: 'layer', kiri: true, tinggi: true,
		isi: [daftarMenu([
			{ label: t('Foto dari HP'), ikon: 'gambar', aksi: tambahFoto },
			{ label: t('Layer kosong'), ikon: 'layer', target: 'layer/new.new' },
			{ label: t('Teks'), ikon: 'teks', aksi: () => pilihAlat('text').then(() => pesan(t('Ketuk foto di tempat tulisan akan ditaruh.'))) },
			{ label: t('Grup'), ikon: 'grup', target: 'layer/group.new' },
			...penyesuaian.map((item) => ({ ...item, ikon: 'kontras', label: kamus(item.name) })),
		], () => {})],
	}).naik = bukaLayer;
}

function cabangLayer(nama) {
	return menuMesin.find((item) => item.name == 'Layer').children.find((item) => item.name == nama);
}

function bukaMenuLayer(cabang = null) {
	const semua = saring(menuMesin).find((item) => item.name == 'Layer').children;
	bukaLembar({
		judul: cabang ? kamus(cabang.name) : namaMesin(config.layer.name || 'Layer'), nama: 'layer', kiri: true, tinggi: true,
		isi: [daftarMenu(cabang ? cabang.children : semua, bukaMenuLayer)],
	}).naik = cabang ? () => bukaMenuLayer() : bukaLayer;
}

function tambahFoto() {
	const masukan = el('input', { type: 'file', accept: 'image/*' });
	masukan.addEventListener('change', async () => {
		const berkas = masukan.files[0];
		if (!berkas) {
			return;
		}
		try {
			const gambar = await createImageBitmap(berkas);
			//muat di kanvas, di tengah
			const besar = Math.min(1, config.WIDTH / gambar.width, config.HEIGHT / gambar.height);
			const width = Math.round(gambar.width * besar);
			const height = Math.round(gambar.height * besar);
			await app.State.do_action(new app.Actions.Bundle_action('tambah_foto', 'New Layer', [
				new app.Actions.Insert_layer_action({ name: berkas.name, type: 'image', data: gambar, width, height, width_original: gambar.width, height_original: gambar.height,
					x: Math.round((config.WIDTH - width) / 2), y: Math.round((config.HEIGHT - height) / 2) }, false),
			]));
			gambar.close();
			await pilihAlat('select');
		}
		catch {
			pesan(t('Foto ini tidak bisa dibuka.'), 5);
		}
	});
	masukan.click();
}

function gambarKecil(layer) {
	const wadah = el('span', { class: 'k-kecil' });
	if (layer.type == 'image') {
		const kecil = app.GUI.GUI_layers.get_image_thumbnail(layer.link);
		if (kecil) {
			const salinan = el('canvas', { width: 88, height: 88 });
			salinan.getContext('2d').drawImage(kecil, 0, 0, 88, 88);
			wadah.append(salinan);
		}
	}
	else {
		wadah.append(ikon(app.Layers.is_group(layer) ? 'grup' : app.Layers.is_adjustment(layer) ? 'kontras' : layer.type == 'text' ? 'teks' : ['brush', 'pencil'].includes(layer.type) ? 'coret' : 'bentuk', 20));
	}
	return wadah;
}

function urutanLayer() {
	const hasil = [];
	const isi = (induk, dalam) => {
		for (const layer of app.Layers.get_sorted_layers().filter((item) => (item.parent_id || 0) == induk)) {
			hasil.push([layer, dalam]);
			if (app.Layers.is_group(layer)) {
				isi(layer.id, dalam + 1);
			}
		}
	};
	isi(0, 0);
	return hasil;
}

export function gambarLayer() {
	if (lembarAktif()?.nama != 'layer' || wadahLayer == null || !wadahLayer.isConnected) {
		return;
	}
	const urutan = urutanLayer();
	const kunci = urutan.map(([layer, dalam]) => [layer.id, dalam, layer.name, layer.type, layer.visible, layer.locked, layer.opacity, layer.composition, layer.mask != null, layer === config.layer].join()).join(';')
		+ urutan.map(([layer]) => layer.link ? kunciGambar(layer.link) : '').join();
	if (kunci == kunciLayer) {
		return;
	}
	kunciLayer = kunci;
	const aktif = config.layer;
	const campur = el('select', { 'aria-label': t('Mode campur'), onchange: () => {
		app.State.do_action(new app.Actions.Bundle_action('change_composition', 'Change Composition', [new app.Actions.Update_layer_action(aktif.id, { composition: campur.value })]));
	} }, get_composition_sections([aktif]).map(({ title, values }) => {
		const isi = values.map((nilai) => el('option', { value: nilai }, kamus(COMPOSITION_TITLES[nilai] || nilai)));
		return title ? el('optgroup', { label: kamus(title) }, isi) : isi;
	}));
	campur.value = get_layer_composition(aktif);
	const angka = el('output', {}, aktif.opacity + '%');
	const awal = aktif.opacity;
	const pekat = penggeser({ label: t('Kepekatan layer'), nilai: aktif.opacity, saat(nilai) {
		angka.textContent = nilai + '%';
		aktif.opacity = nilai;
		app.Layers.invalidate_render_cache();
		config.need_render = true;
	}, selesai(nilai) {
		aktif.opacity = awal;
		app.State.do_action(new app.Actions.Bundle_action('change_opacity', 'Change Opacity', [new app.Actions.Update_layer_action(aktif.id, { opacity: nilai })]));
	} });
	const daftar = el('ul', { class: 'k-daftar', style: 'padding-top:2px' }, urutan.map(([layer, dalam]) => barisLayer(layer, dalam)));
	wadahLayer.replaceChildren(el('div', { class: 'k-atur' }, campur, pekat, angka), daftar);
}

const nomor = new WeakMap();
let nomorBerikut = 0;
function kunciGambar(gambar) {
	if (!nomor.has(gambar)) {
		nomor.set(gambar, ++nomorBerikut);
	}
	return nomor.get(gambar);
}

function barisLayer(layer, dalam) {
	const nama = layer.name ? namaMesin(layer.name) : t('Layer');
	const jenis = t(JENIS_LAYER[layer.type] || (layer.type ? 'Bentuk' : 'Kosong'));
	const tarik = tombolIkon('geser', t('Pindahkan') + ' ' + nama, null);
	tarik.classList.add('k-tarik');
	const baris = el('li', { 'data-id': layer.id, 'aria-current': String(layer === config.layer), style: dalam ? 'margin-left:' + dalam * 16 + 'px' : '' },
		el('button', { class: 'k-lebar', async onclick() {
			if (config.layer !== layer) {
				await new app.Actions.Select_layer_action(layer.id).do();
			}
			else if (app.Layers.is_adjustment(layer)) {
				jalankanMenu('layer/adjustment.edit');
				return;
			}
			perbaruiLengkap();
		} }, gambarKecil(layer), el('span', {}, nama, el('small', {}, jenis + (layer.mask != null && !app.Layers.is_adjustment(layer) ? ', ' + t('pakai mask') : '') + (layer.locked ? ', ' + t('terkunci') : '')))),
		tombolIkon(layer.visible == false ? 'matatutup' : 'mata', (layer.visible == false ? t('Tampilkan') : t('Sembunyikan')) + ' ' + nama, () => {
			app.State.do_action(new app.Actions.Toggle_layer_visibility_action(layer.id));
		}),
		tarik);
	pasangTarik(tarik, baris, layer);
	return baris;
}

/** pindah urutan dengan menarik gagang */
function pasangTarik(gagang, baris, layer) {
	let sasaran = null;
	const bersihkan = () => baris.parentElement?.querySelectorAll('.k-atasnya,.k-bawahnya').forEach((item) => item.classList.remove('k-atasnya', 'k-bawahnya'));
	gagang.addEventListener('pointerdown', (acara) => {
		acara.preventDefault();
		gagang.setPointerCapture(acara.pointerId);
		baris.classList.add('k-angkat');
		sasaran = null;
	});
	gagang.addEventListener('pointermove', (acara) => {
		if (!gagang.hasPointerCapture(acara.pointerId)) {
			return;
		}
		bersihkan();
		sasaran = null;
		const lain = document.elementFromPoint(acara.clientX, acara.clientY)?.closest('.k-daftar li[data-id]');
		if (!lain || lain === baris) {
			return;
		}
		const kotak = lain.getBoundingClientRect();
		const atas = acara.clientY < kotak.top + kotak.height / 2;
		lain.classList.add(atas ? 'k-atasnya' : 'k-bawahnya');
		sasaran = { layer: app.Layers.get_layer(lain.dataset.id), atas };
	});
	const lepas = async (acara) => {
		baris.classList.remove('k-angkat');
		bersihkan();
		const tujuan = sasaran;
		sasaran = null;
		if (acara.type != 'pointerup' || tujuan == null) {
			return;
		}
		if ([layer, ...app.Layers.get_group_layers(layer)].includes(tujuan.layer)) {
			return;
		}
		const siblings = app.Layers.get_siblings(tujuan.layer).filter((item) => item !== layer);
		await app.State.do_action(new app.Actions.Move_layer_action(layer.id, app.Layers.get_position_beside(tujuan.layer, tujuan.atas, siblings)));
	};
	gagang.addEventListener('pointerup', lepas);
	gagang.addEventListener('pointercancel', lepas);
}

//riwayat

let wadahRiwayat = null;

function bukaRiwayat() {
	wadahRiwayat = el('ul', { class: 'k-daftar' });
	bukaLembar({ judul: t('Riwayat'), nama: 'riwayat', kiri: true, isi: [wadahRiwayat] });
	gambarRiwayat();
}

function gambarRiwayat() {
	if (!wadahRiwayat?.isConnected) {
		return;
	}
	const { action_history, action_history_index } = app.State;
	const langkah = [t('Foto awal'), ...action_history.map((aksi) => app.GUI.GUI_history.get_texts(aksi).map(namaMesin).join(': '))];
	wadahRiwayat.replaceChildren(...langkah.map((teks, i) => el('li', { class: i > action_history_index ? 'k-lalu' : null, 'aria-current': String(i == action_history_index) },
		el('button', { onclick: () => app.GUI.GUI_history.go_to(i) }, el('span', {}, teks)))).reverse());
}

export function simpanMode(lengkap) {
	ingat('lengkap', lengkap);
}
