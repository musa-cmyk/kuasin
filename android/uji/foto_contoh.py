#!/usr/bin/env python3
"""Foto contoh untuk gambar README: digambar di sini, jadi tidak memakai karya atau foto orang lain.
Pakai: foto_contoh.py <folder>. Hasil: Telaga sore.jpg dan Cangkir merah.jpg."""
import math, random, sys
import cairocffi as cairo
import numpy as np
from PIL import Image, ImageFilter

W, H = 1500, 2000
acak = random.Random(11)
def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
def kanvas():
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); return s, cairo.Context(s)
def gradasi(c, jalur, titik):
    g = cairo.LinearGradient(*jalur)
    for p, w in titik: g.add_color_stop_rgb(p, *rgb(w))
    c.set_source(g)
def gambar(s, buram=0):
    a = np.frombuffer(s.get_data(), np.uint8).reshape(H, W, 4)[:, :, [2, 1, 0, 3]].copy()
    g = Image.fromarray(a, "RGBA")
    if buram: g = g.filter(ImageFilter.GaussianBlur(buram))
    a = np.asarray(g).astype(np.float32); alfa = np.maximum(a[..., 3:], 1)  # cairo menyimpan warna yang sudah dikali alfa
    return Image.fromarray(np.dstack([np.clip(a[..., :3] * 255 / alfa, 0, 255), a[..., 3]]).astype(np.uint8), "RGBA")
def lembah(dasar, tinggi, kasar, benih):
    r = random.Random(benih); n = [(r.uniform(.6, 1.4), r.uniform(0, 6.3)) for _ in range(9)]
    return [dasar - tinggi * (sum(math.sin(x / W * 6.3 * (.7 + i * kasar) * f + p) / (i + 1.2) for i, (f, p) in enumerate(n)) * .42 + .35) for x in range(0, W + 5, 5)]
def butir(g, kuat):
    a = np.asarray(g.convert("RGB")).astype(np.int16); n = np.random.default_rng(3).normal(0, kuat, a.shape[:2])[..., None]
    return Image.fromarray(np.clip(a + n, 0, 255).astype(np.uint8))

def telaga():
    air = 1290
    s, c = kanvas()
    gradasi(c, (0, 0, 0, air), [(0, "#3E5C86"), (.42, "#8C92B0"), (.68, "#E3AE93"), (.88, "#F8CF97"), (1, "#FCE2B4")]); c.paint()
    m = cairo.RadialGradient(980, 1010, 10, 980, 1010, 620)
    m.add_color_stop_rgba(0, 1, .95, .78, .95); m.add_color_stop_rgba(.12, 1, .88, .62, .55); m.add_color_stop_rgba(1, 1, .8, .55, 0); c.set_source(m); c.paint()
    c.set_source_rgb(*rgb("#FFF6DC")); c.arc(980, 1010, 62, 0, 6.3); c.fill()
    langit = gambar(s)
    s, c = kanvas()
    for _ in range(70):
        x, y = acak.uniform(-100, W), acak.choice([330, 470, 700]) + acak.gauss(0, 34); p = acak.uniform(120, 420)
        c.save(); c.translate(x, y); c.scale(p, acak.uniform(9, 26)); c.set_source_rgba(1, .9, .82, acak.uniform(.1, .32)); c.arc(0, 0, 1, 0, 6.3); c.fill(); c.restore()
    langit.alpha_composite(gambar(s, 14))
    for dasar, tinggi, kasar, benih, atas, bawah, buram in [
        (1120, 360, .5, 4, "#8E87A3", "#DDB3A4", 3), (1190, 280, .62, 21, "#6B6C8C", "#B9979B", 2), (1265, 190, .8, 8, "#454F6B", "#7C7384", 1.2)]:
        s, c = kanvas(); t = lembah(dasar, tinggi, kasar, benih); c.move_to(0, H)
        for i, y in enumerate(t): c.line_to(i * 5, y)
        c.line_to(W, H); c.close_path(); gradasi(c, (0, min(t), 0, air), [(0, atas), (1, bawah)]); c.fill(); langit.alpha_composite(gambar(s, buram))
    s, c = kanvas(); c.set_source_rgb(*rgb("#26313F"))
    for x in range(-20, W + 20, 17):  # hutan pinus di tepi telaga
        t = 70 + 95 * abs(math.sin(x / 190 + 1)) + acak.uniform(-24, 30) + (90 if x < 330 else 0); l = t * .2
        for k in range(6):
            y = air - t + t * k / 6; w = l * (k + 1.4) / 6; c.move_to(x, y - t * .1); c.line_to(x + w, y + t / 5); c.line_to(x - w, y + t / 5); c.close_path()
        c.fill()
    c.rectangle(0, air - 12, W, 14); c.fill(); langit.alpha_composite(gambar(s, .8))
    pantul = langit.crop((0, 2 * air - H, W, air)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(5))
    a = np.asarray(pantul.convert("RGB")).astype(np.float32); t = np.arange(a.shape[0]); geser = (np.sin(t / 7.0) * (2 + t / 60) + np.sin(t / 2.3) * 2).astype(int)
    a = np.stack([a[i][np.clip(np.arange(W) + geser[i], 0, W - 1)] for i in t]) * np.linspace(.9, .52, len(t))[:, None, None] + np.array([8, 16, 26])
    langit.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, air))
    s, c = kanvas()
    for _ in range(230):
        y = air + 8 + (H - air) * acak.random() ** 1.5; j = (y - air) / (H - air); x = acak.gauss(980, 60 + 240 * j); p = 16 + 90 * j * acak.random()
        c.set_source_rgba(1, .9, .68, .4 * (1 - .6 * j)); c.set_line_width(2 + 4 * j); c.move_to(x - p, y); c.line_to(x + p, y); c.stroke()
    # perahu kecil
    c.set_source_rgb(*rgb("#1C232D")); c.move_to(430, 1560); c.curve_to(480, 1612, 700, 1612, 760, 1552); c.curve_to(690, 1572, 500, 1576, 430, 1560); c.fill()
    c.arc(590, 1482, 17, 0, 6.3); c.fill(); c.move_to(556, 1570); c.curve_to(560, 1500, 620, 1494, 632, 1570); c.fill()
    c.set_line_width(6); c.move_to(520, 1470); c.line_to(690, 1625); c.stroke()
    c.set_line_width(5)
    for x, y, u in [(420, 520, 30), (500, 480, 24), (560, 545, 20), (350, 590, 18)]:
        c.move_to(x - u, y - u * .3); c.curve_to(x - u * .5, y - u * .7, x - u * .2, y - u * .3, x, y); c.curve_to(x + u * .2, y - u * .3, x + u * .5, y - u * .7, x + u, y - u * .3); c.stroke()
    langit.alpha_composite(gambar(s, .7)); return butir(langit, 3.2)

def cangkir():
    s, c = kanvas(); meja = 1330
    gradasi(c, (0, 0, W, meja), [(0, "#DCD3C4"), (.5, "#C9BEAC"), (1, "#A99D8B")]); c.paint()
    gradasi(c, (0, meja, 0, H), [(0, "#7A563A"), (.25, "#8F6746"), (1, "#5F412B")]); c.rectangle(0, meja, W, H); c.fill()
    for _ in range(150):
        y = acak.uniform(meja, H); x = acak.uniform(-200, W); c.set_source_rgba(.2, .11, .05, acak.uniform(.05, .2)); c.set_line_width(acak.uniform(1, 4))
        c.move_to(x, y); c.curve_to(x + 200, y + acak.uniform(-8, 8), x + 500, y + acak.uniform(-8, 8), x + acak.uniform(500, 1100), y); c.stroke()
    dasar = gambar(s, 9)
    s, c = kanvas(); c.save(); c.translate(800, 1590); c.scale(520, 74); c.set_source_rgba(.1, .05, .02, .62); c.arc(0, 0, 1, 0, 6.3); c.fill(); c.restore(); dasar.alpha_composite(gambar(s, 26))
    s, c = kanvas(); c.set_line_width(76); gradasi(c, (1010, 0, 1290, 0), [(0, "#A82A22"), (.6, "#D9473A"), (1, "#8E1F19")])
    c.move_to(1030, 1010); c.curve_to(1330, 960, 1330, 1400, 1000, 1400); c.stroke()
    c.move_to(410, 860); c.curve_to(410, 1200, 420, 1500, 500, 1590); c.curve_to(560, 1636, 920, 1636, 980, 1590); c.curve_to(1060, 1500, 1070, 1200, 1070, 860); c.close_path()
    gradasi(c, (410, 0, 1070, 0), [(0, "#97231C"), (.18, "#D8463A"), (.36, "#EC6A5B"), (.6, "#CB3529"), (1, "#7E1A15")]); c.fill()
    for w, h, y, warna in [(330, 82, 860, "#E98A7C"), (306, 66, 864, "#5A1712"), (292, 52, 880, "#3A2013")]:
        c.save(); c.translate(740, y); c.scale(w, h); c.set_source_rgb(*rgb(warna)); c.arc(0, 0, 1, 0, 6.3); c.fill(); c.restore()
    c.save(); c.translate(660, 876); c.scale(130, 14); c.set_source_rgba(.75, .5, .32, .55); c.arc(0, 0, 1, 0, 6.3); c.fill(); c.restore()
    dasar.alpha_composite(gambar(s, 1.4))
    s, c = kanvas(); c.set_line_width(38); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_source_rgba(1, .93, .9, .55); c.move_to(520, 1010); c.curve_to(520, 1180, 530, 1300, 552, 1420); c.stroke(); dasar.alpha_composite(gambar(s, 11))
    s, c = kanvas()
    for x, f in ((640, 0), (770, 2)):
        c.set_line_width(34); c.set_source_rgba(1, 1, 1, .2); c.move_to(x, 800); c.curve_to(x - 90, 680, x + 90, 590, x + 10 * f, 430); c.stroke()
    dasar.alpha_composite(gambar(s, 24)); return butir(dasar, 2.6)

if __name__ == "__main__":
    telaga().save(f"{sys.argv[1]}/Telaga sore.jpg", quality=93); cangkir().save(f"{sys.argv[1]}/Cangkir merah.jpg", quality=93)
