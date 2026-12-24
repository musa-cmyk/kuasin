/*
 * Models used by AI features, see ai.js.
 *
 * url: address of ONNX file. To host a model yourself, put the file on your server and change url here, or at run time
 *      in window.AppConfig.ai_models (relative address is resolved from the page).
 * size, sha256: file is used only if both match, so content of external file can not change later.
 * host: shown to user, who is asked before the first download. Null if file is part of the app, then nothing is asked.
 */
//diunduh dari Releases Kuasin atas izin pengguna, lalu dilayani aplikasi dari penyimpanannya sendiri
const BACKGROUND_WEIGHTS = {
	path: 'hapus-latar.bin',
	url: 'model-unduhan/hapus-latar.bin',
	size: 44524544,
	sha256: '8fe5e184a3c42aab9e87eeeb499897523c87e4e3b6dd5819c6b93f3ceabc6151',
	host: 'github.com/musa-cmyk/kuasin',
};

export default {
	//BiRefNet lite (https://github.com/ZhengPeng7/BiRefNet, MIT), dikonversi sendiri, lihat ../model/konversi.py.
	//Masukan: RGB, (nilai - 128) / 256. Hasil: peluang objek utama, 0-1. Kedua mutu memakai berkas weights yang sama.
	background_teliti: {
		url: new URL('./models/hapus-latar-teliti.onnx', import.meta.url).href,
		size: 3258439,
		sha256: 'db0ec956ea6fda4d6c6be68c2b8cd91dd24c91c48bffa750fa67397c64e1bcc4',
		host: null,
		output: 'output',
		input_size: 1024,
		weights: BACKGROUND_WEIGHTS,
	},
	background_cepat: {
		url: new URL('./models/hapus-latar-cepat.onnx', import.meta.url).href,
		size: 3258439,
		sha256: '3a221c07b47bc8f0e830bf63b7defef436817a1d3dc7456314898a4ae3c3b607',
		host: null,
		output: 'output',
		input_size: 512,
		weights: BACKGROUND_WEIGHTS,
	},

	//MI-GAN 512 Places2 (https://github.com/Picsart-AI-Research/MI-GAN, MIT), ONNX with pre and post processing.
	//Input: image uint8 RGB, mask uint8 (0 = fill, 255 = known), any size. Output: uint8 RGB of same size, known pixels
	//are not changed. Model itself works on 512 x 512 area around the mask.
	inpaint: {
		url: 'model-unduhan/hapus-objek.onnx',
		size: 29546882,
		sha256: '593eba0b7e04730f1b61c0a3cbca68d97d8d6a7ff5c6a44a7b9d7fcd880fc5ae',
		host: 'github.com/musa-cmyk/kuasin',
		output: 'result',
		input_size: 512,
	},

	//Real-ESRGAN general x4v3 (https://github.com/xinntao/Real-ESRGAN, BSD-3-Clause),
	//16 bit weights. Input: RGB 0-1 of any size. Output: 4 times bigger.
	upscale: {
		url: new URL('./models/realesr-general-x4v3.onnx', import.meta.url).href,
		size: 2452487,
		sha256: '2320f29a244ab02758a81283d627d9d86f4f7621da18f3ff51f48ceff4856a8a',
		host: null,
		output: 'output',
		scale: 4,
	},
};
