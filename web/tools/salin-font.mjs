/*
 * Kuasin - menyalin font bebas (OFL) dari paket @fontsource ke fonts/ dan membuat fonts/fonts.css.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const paket = Object.keys(JSON.parse(readFileSync('package.json')).dependencies).filter((nama) => nama.startsWith('@fontsource/'));
const RENTANG = {
	latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
	'latin-ext': 'U+0100-02BA,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C0',
	arabic: 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC',
};
mkdirSync('fonts', { recursive: true });
let css = '';
for (const nama of paket) {
	const id = nama.split('/')[1];
	const { family } = JSON.parse(readFileSync(`node_modules/${nama}/metadata.json`));
	for (const [aksara, rentang] of Object.entries(RENTANG)) for (const tebal of [400, 700]) {
		const berkas = `${id}-${aksara}-${tebal}-normal.woff2`;
		if (!existsSync(`node_modules/${nama}/files/${berkas}`)) continue;
		copyFileSync(`node_modules/${nama}/files/${berkas}`, `fonts/${berkas}`);
		css += `@font-face{font-family:"${family}";font-weight:${tebal};font-display:block;src:url(${berkas}) format("woff2");unicode-range:${rentang}}\n`;
	}
}
writeFileSync('fonts/fonts.css', css);
console.log(paket.length + ' keluarga font disalin');
