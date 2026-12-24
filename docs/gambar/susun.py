#!/usr/bin/env python3
"""Menyusun gambar README dari potret layar asli. Pakai: susun.py <folder berisi potret-*.png>
Butuh Playwright (chromium atau Chrome) dan `npm run siapkan` di folder web untuk hurufnya."""
import io, os, pathlib, sys
from PIL import Image
from playwright.sync_api import sync_playwright

sini = pathlib.Path(__file__).resolve().parent
sumber = pathlib.Path(sys.argv[1]).resolve()
halaman = sumber / "_susun.html"
halaman.write_text((sini / "susun.html").read_text().replace("MASUK/", sumber.as_uri() + "/").replace("WEB/", (sini.parents[1] / "web").as_uri() + "/"))
with sync_playwright() as p:
    peramban = p.chromium.launch(channel=os.environ.get("PERAMBAN", "chrome"))
    layar = peramban.new_page(viewport={"width": 1700, "height": 1000})
    layar.goto(halaman.as_uri()); layar.wait_for_timeout(1000)
    for nama in ("banner", "hp-1-buka", "hp-2-sunting", "hp-3-latar", "hp-4-simpan", "hp-lengkap", "hp-gelap", "tombol-android"):
        gambar = Image.open(io.BytesIO(layar.locator(f"#{nama}").screenshot(omit_background=True)))
        gambar.save(sini / f"{nama}.webp", quality=88, method=6)
        print(nama, gambar.size, (sini / f"{nama}.webp").stat().st_size // 1000, "KB")
    peramban.close()
halaman.unlink()
