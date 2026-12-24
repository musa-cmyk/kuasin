/* Pilihan pengguna di HP ini. Copyright (C) 2026 musa-cmyk · Ruang Digital, GPL-3.0-or-later */
const KUNCI = 'kuasin';
let isi = {};
try {
	isi = JSON.parse(localStorage.getItem(KUNCI)) || {};
}
catch {
	//penyimpanan dimatikan: pilihan berlaku sampai aplikasi ditutup
}

export function ambil(nama, bawaan) {
	return isi[nama] === undefined ? bawaan : isi[nama];
}

export function ingat(nama, nilai) {
	isi[nama] = nilai;
	try {
		localStorage.setItem(KUNCI, JSON.stringify(isi));
	}
	catch {
		//lihat di atas
	}
}
