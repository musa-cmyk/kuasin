/*
 * Kuasin - mengumpulkan lisensi semua komponen web ke THIRD_PARTY_LICENSES.txt dan images/licenses.json.
 * Build berhenti kalau ada lisensi yang belum disetujui di tools/lisensi/daftar.json, atau teksnya tidak ditemukan.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const baca = (berkas) => readFileSync(berkas, 'utf8').trim();
const daftar = JSON.parse(baca('tools/lisensi/daftar.json'));
const masalah = [];
const hasil = [];

function catat(komponen) {
	if (!daftar.disetujui.includes(komponen.lisensi)) masalah.push(`${komponen.nama}: lisensi "${komponen.lisensi}" belum disetujui`);
	if (!komponen.teks) masalah.push(`${komponen.nama}: teks lisensi tidak ditemukan`);
	hasil.push(komponen);
}

for (const item of daftar.bawaan) {
	const berkas = `tools/lisensi/${item.teks}.txt`;
	catat({ ...item, teks: existsSync(berkas) ? baca(berkas) : null });
}
for (const [folder, data] of Object.entries(JSON.parse(baca('package-lock.json')).packages)) {
	if (!folder || data.dev || !existsSync(folder)) continue;
	const paket = JSON.parse(baca(`${folder}/package.json`));
	const tulisan = paket.license?.type ?? paket.license ?? paket.licenses?.map((item) => item.type ?? item).join(' OR ') ?? 'TIDAK ADA';
	const pengganti = daftar.teks_paket[paket.name];
	const berkas = readdirSync(folder).find((nama) => /^(licen[cs]e|copying)/i.test(nama));
	catat({
		nama: `${paket.name} ${paket.version}`,
		lisensi: daftar.ganti_tulisan[tulisan] ?? tulisan,
		url: `https://www.npmjs.com/package/${paket.name}`,
		teks: pengganti ? baca(`tools/lisensi/${pengganti}.txt`) : berkas ? baca(`${folder}/${berkas}`) : null,
	});
}
if (masalah.length > 0) {
	console.error('LISENSI BERMASALAH, build dihentikan:\n- ' + masalah.join('\n- '));
	process.exit(1);
}
const pemisah = '\n\n' + '='.repeat(90) + '\n';
writeFileSync('THIRD_PARTY_LICENSES.txt', 'Komponen pihak ketiga di dalam Kuasin' + pemisah + hasil.map((k) =>
	`${k.nama}\nLisensi: ${k.lisensi}\n${k.url}\n${k.catatan ? k.catatan + '\n' : ''}\n${k.teks}`).join(pemisah) + '\n');
writeFileSync('images/licenses.json', JSON.stringify(hasil));
console.log(`${hasil.length} komponen, semua lisensinya disetujui`);
