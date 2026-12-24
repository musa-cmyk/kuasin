# Model hapus latar

BiRefNet lite oleh ZhengPeng7 (lisensi MIT), dikonversi ke ONNX dan dipadatkan. Hasilnya dua berkas kecil (Teliti 1024 dan Cepat 512, masing-masing 3,3 MB) yang memakai satu berkas bobot 44,5 MB.

```
git clone https://github.com/ZhengPeng7/BiRefNet
curl -LO https://github.com/ZhengPeng7/BiRefNet/releases/download/v1/BiRefNet-general-bb_swin_v1_tiny-epoch_232.pth
pip install torch torchvision onnx einops timm kornia opencv-python-headless
python konversi.py BiRefNet BiRefNet-general-bb_swin_v1_tiny-epoch_232.pth hasil
```

Salin `hapus-latar-*.onnx` ke `web/src/js/libs/ai/models/` dan `hapus-latar.bin` ke `web/model-unduhan/`. Kalau isinya berubah, perbarui ukuran dan SHA-256 di `web/src/js/libs/ai/models.js`.

Dibandingkan model asli presisi penuh pada 4 foto uji (24 Desember 2026, komputer 2 inti):

| Mutu | Kemiripan mask (IoU) | Memori puncak | Waktu |
|---|---|---|---|
| Teliti | 0,989 sampai 1,000 | 1,9 GB | 6,6 detik |
| Cepat | 0,971 sampai 0,997, gagal pada foto dengan benda tipis (0,182) | 0,7 GB | 1,6 detik |
