/*
 * Kuasin - membuat semua ikon alat ke images/icons/. Digambar sendiri, tidak memakai ikon pihak lain.
 * Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later
 * Pakai: node tools/buat-ikon.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const TITIK = 'fill="#000" stroke="none"';
const daun = '<path d="M20 4c-6 2-10 6-12 9.500l2.500 2.500C14 14 18 10 20 4z"/><path d="M8 13.500c-3 0-3.500 3-4.500 6 3.500 0 7 0 7-3.500"/>';
const kotak = (x, y, w, h, r = 1.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const garis = (d) => `<path d="${d}"/>`;
const lapis = garis('M12 4l8 4-8 4-8-4z') + garis('M4 12.500l8 4 8-4');
const rata = { //posisi balok terhadap garis acuan
	left: garis('M4 3v18') + kotak(7, 6, 12, 4) + kotak(7, 14, 7, 4), right: garis('M20 3v18') + kotak(5, 6, 12, 4) + kotak(10, 14, 7, 4),
	center: garis('M12 3v18') + kotak(6, 6, 12, 4) + kotak(8.5, 14, 7, 4), top: garis('M3 4h18') + kotak(6, 7, 4, 12) + kotak(14, 7, 4, 7),
	bottom: garis('M3 20h18') + kotak(6, 5, 4, 12) + kotak(14, 10, 4, 7), middle: garis('M3 12h18') + kotak(6, 6, 4, 12) + kotak(14, 8.5, 4, 7),
};
const ikon = {
	adjustment: `<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="#000"/>`,
	animation: kotak(3, 5, 18, 14) + garis('M10 9.500v5l4.500-2.500z'),
	blur: garis('M12 3.500S5.500 10 5.500 14.500a6.500 6.500 0 0 0 13 0C18.500 10 12 3.500 12 3.500z') + garis('M9 15a3 3 0 0 0 3 3'),
	bold: garis('M7 5h6a3.500 3.500 0 0 1 0 7H7zM7 12h7a3.500 3.500 0 0 1 0 7H7z'),
	brush: daun,
	bulge_pinch: '<circle cx="12" cy="12" r="8.500"/>' + garis('M6 7c4 2.500 8 2.500 12 0M6 17c4-2.500 8-2.500 12 0M12 3.500v17'),
	chevron: garis('M9 5l7 7-7 7'),
	clone: '<circle cx="12" cy="6.500" r="3"/>' + garis('M10.500 9.500L10 14M13.500 9.500l.5 4.500') + kotak(5, 14, 14, 3.5) + garis('M6 20.500h12'),
	crop: garis('M7 2.500V17h14.500') + garis('M2.500 7H17v14.500'),
	desaturate: garis('M12 3.500S5.500 10 5.500 14.500a6.500 6.500 0 0 0 13 0C18.500 10 12 3.500 12 3.500z') + `<path d="M12 5v16a6.500 6.500 0 0 0 6.500-6.500C18.500 10.500 12 5 12 5z" fill="#000" stroke="none"/>`,
	'distribute-horizontal': garis('M4 4v16M20 4v16') + kotak(9.5, 7, 5, 10), 'distribute-vertical': garis('M4 4h16M4 20h16') + kotak(7, 9.5, 10, 5),
	dodge_burn: '<circle cx="9" cy="9" r="5"/>' + garis('M13 13l7 7'),
	erase: garis('M8.500 19L4 14.500a1.500 1.500 0 0 1 0-2L12 4.500a1.500 1.500 0 0 1 2 0l5.500 5.500a1.500 1.500 0 0 1 0 2L12.500 19z') + garis('M8 8.500l7.500 7.500M8.500 19H20'),
	external: garis('M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9'),
	fill: garis('M10 4l8 8-7 7a1.500 1.500 0 0 1-2 0l-6-6a1.500 1.500 0 0 1 0-2z') + garis('M3 12h15M20.500 15.500s-1.500 2-1.500 3a1.500 1.500 0 0 0 3 0c0-1-1.500-3-1.500-3z'),
	folder: garis('M3 6.500h6l2 2.500h10v10H3z'), 'folder-new': garis('M3 6.500h6l2 2.500h10v10H3z') + garis('M12 11.500v5M9.500 14h5'),
	gradient: `<defs><linearGradient id="g"><stop offset="0"/><stop offset="1" stop-opacity="0"/></linearGradient></defs><rect x="3.500" y="6" width="17" height="12" rx="1.500" fill="url(#g)"/>`,
	heal: `<g transform="rotate(-45 12 12)">${kotak(3, 8, 18, 8, 4)}</g><circle cx="12" cy="12" r="1" ${TITIK}/><circle cx="9.500" cy="12" r=".7" ${TITIK}/><circle cx="14.500" cy="12" r=".7" ${TITIK}/>`,
	italic: garis('M10 5h8M6 19h8M14 5l-4 14'),
	lasso: garis('M12 4c5 0 8.500 2.500 8.500 5.500S17 15 12 15s-8.500-2.500-8.500-5.500S7 4 12 4z') + garis('M7 14c-2 1-2 3.500 0 4s2 2.500 0 3'),
	'layer-clip': garis('M6 4v9h9') + garis('M11.500 9.500L15 13l-3.500 3.500'), 'layer-down': garis('M12 5v14M6 13l6 6 6-6'), 'layer-up': garis('M12 19V5M6 11l6-6 6 6'),
	'layer-duplicate': kotak(4, 4, 11, 11) + garis('M18 9h2v11H9v-2'), 'layer-gradient': `<defs><linearGradient id="g"><stop offset="0"/><stop offset="1" stop-opacity="0"/></linearGradient></defs><rect x="3.500" y="5" width="17" height="14" rx="1.500" fill="url(#g)"/>`,
	'layer-mask': kotak(3.5, 5, 17, 14) + '<circle cx="12" cy="12" r="4" fill="#000"/>', 'layer-new': kotak(4, 4, 16, 16, 2.5) + garis('M12 8.500v7M8.500 12h7'),
	'layer-raster': kotak(4, 4, 16, 16) + garis('M9.300 4v16M14.700 4v16M4 9.300h16M4 14.700h16'),
	link: garis('M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1'),
	lock: kotak(5, 11, 14, 9, 2) + garis('M8 11V8a4 4 0 0 1 8 0v3'),
	magic_erase: garis('M8 20l-4-4 8-8 6 6-6 6z') + garis('M8 20h12M17 3v4M15 5h4'), magic_wand: garis('M4 20L14 10M16 3v4M14 5h4M20 9v3M18.500 10.500h3M9 4v2M8 5h2'),
	menu: garis('M4 7h16M4 12h16M4 17h16'), panels: lapis,
	pencil: garis('M14.500 5l4.500 4.500L9 19.500l-5 .5.500-5z') + garis('M12.500 7l4.500 4.500'), pick_color: garis('M13 7l4 4-8 8-4.500.5L5 15z') + garis('M12 6l6 6M15 8.500l2-2.500a2 2 0 0 1 3 3L17.500 11'),
	remove: kotak(4, 4, 16, 16, 2.5) + garis('M9 9l6 6M15 9l-6 6'), select: garis('M6 3.500l12 9-5.500 1L9.500 19z'),
	selection: '<rect x="4" y="5" width="16" height="14" stroke-dasharray="3 2.500"/>', shape: kotak(3.5, 9.5, 10, 10) + '<circle cx="15" cy="9" r="5.500"/>',
	sharpen: garis('M12 4l8 15H4z') + garis('M12 4v15'), smudge: garis('M9 13V5.500a1.500 1.500 0 0 1 3 0V11l5 1.500c1.500.5 2 1.500 1.500 3L17 20h-6l-4.500-6c-.8-1.200 1-2.500 2.500-1z'),
	strikethrough: garis('M4 12h16M16 7.500C15 5.500 13.500 5 12 5c-2 0-4 1-4 3.500 0 1.500 1 2.500 2.500 3.500M8 16c.5 2 2 3 4 3s4-1 4-3.500c0-1-.3-1.800-1-2.500'),
	text: garis('M5 7V5h14v2M12 5v14M9 19h6'), tools: daun, transform: kotak(6, 6, 12, 12, 0) + [[4, 4], [16, 4], [4, 16], [16, 16]].map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="4" fill="#000"/>`).join(''),
	trash: garis('M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10 11v5M14 11v5'), underline: garis('M7 4v7a5 5 0 0 0 10 0V4M5 20h14'),
	undo: garis('M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9'), view: garis('M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z') + '<circle cx="12" cy="12" r="2.800"/>',
	'view-off': garis('M4 4l16 16M9 6c1-.3 2-.5 3-.5 6 0 9.500 6.500 9.500 6.500s-1 1.800-2.800 3.500M6 8.500C3.800 10 2.500 12 2.500 12S6 18.500 12 18.500c1.300 0 2.500-.3 3.500-.8'),
	...Object.fromEntries(Object.entries(rata).map(([nama, isi]) => ['align-' + nama, isi])),
};

mkdirSync('images/icons', { recursive: true });
for (const [nama, isi] of Object.entries(ikon)) {
	writeFileSync(`images/icons/${nama}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${isi}</svg>\n`);
}
console.log(Object.keys(ikon).length + ' ikon dibuat');
