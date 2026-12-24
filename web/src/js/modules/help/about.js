import Dialog_class from './../../libs/popup.js';

class Help_about_class {

	constructor() {
		this.POP = new Dialog_class();
	}

	//layar Tentang yang lengkap ada di aplikasi Android
	about() {
		this.POP.show({
			title: 'About',
			params: [
				{html: '<img style="width:120px;height:120px" alt="" src="images/logo.svg" />'},
				{title: "Name:", html: '<span class="about-name">Kuasin</span>'},
				{html: 'Dibuat oleh musa-cmyk · Ruang Digital'},
				{html: 'Berbasis miniPaint ' + VERSION + ', Copyright (c) ViliusL, MIT License'},
			],
		});
	}

}

export default Help_about_class;
