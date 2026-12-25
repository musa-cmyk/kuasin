#!/usr/bin/env python3
"""Uji Kuasin di emulator seperti dipakai pengguna: buka, sunting, simpan, tutup paksa, 50 MP, HEIC, tanpa internet, AI.
Pakai: alur.py <app-debug.apk> <folder hasil> [potret]. "potret" mengambil gambar README, bukan menguji. Foto ujinya dibuat di sini, bukan foto orang.
Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later"""
import hashlib, io, json, os, random, re, subprocess, sys, time, traceback, urllib.request
import piexif, pillow_heif, websocket
from PIL import Image, ImageDraw, ImageFilter

APK, HASIL = sys.argv[1], sys.argv[2]
PAKET = "com.musacmyk.kuasin"
FOTO = "/tmp/foto-uji"
MODEL = "model-uji"
os.makedirs(HASIL, exist_ok=True); os.makedirs(FOTO, exist_ok=True)
POTRET = "potret" in sys.argv[3:]
RILIS = "rilis" in sys.argv[3:]  # APK rilis yang ditandatangani, dipakai lewat layar saja
UNDUH = "unduh" in sys.argv[3:]  # unduhan model AI yang sebenarnya, dari rilis model-1
gagal, laporan = [], []

# ---------------------------------------------------------------- alat bantu

def adb(*a, batas=180):
    return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=batas, errors="replace").stdout
def sh(perintah, batas=180): return adb("shell", perintah, batas=batas)
def gambar(nama):
    data = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True).stdout
    open(f"{HASIL}/{nama}.png", "wb").write(data)
    return Image.open(io.BytesIO(data)).convert("RGB")
def cek(nama, lulus, info=""):
    baris = ("LULUS  " if lulus else "GAGAL  ") + nama + (f"  [{info}]" if info != "" else "")
    print(baris, flush=True); laporan.append(baris)
    if not lulus:
        gagal.append(nama); gambar(f"gagal-{len(gagal)}")
def layar():
    for _ in range(4):
        sh("rm -f /sdcard/u.xml; uiautomator dump /sdcard/u.xml"); isi = adb("exec-out", "cat", "/sdcard/u.xml")
        if "<node" not in isi: time.sleep(1); continue  # layar sedang bergerak
        m = re.search(r'text="Close app"[^>]*bounds="\[(\d+),(\d+)\]', isi)  # aplikasi bawaan emulator yang macet, bukan Kuasin
        if not m or "Kuasin isn" in isi: break
        print("emulator:", re.findall(r'text="([^"]*responding)"', isi), flush=True); sh(f"input tap {int(m[1]) + 20} {int(m[2]) + 20}"); time.sleep(2)
    return isi
def cari(teks, isi=None, persis=False):
    pola = re.escape(teks) if persis else r'[^"]*' + re.escape(teks) + r'[^"]*'
    m = re.search(r'(?:text|content-desc)="' + pola + r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', isi or layar())
    return m and ((int(m[1]) + int(m[3])) // 2, (int(m[2]) + int(m[4])) // 2)
def tunggu(teks, detik=25, persis=False):
    akhir = time.time() + detik
    while time.time() < akhir:
        p = cari(teks, persis=persis)
        if p: return p
        time.sleep(0.7)
def ketuk(teks, detik=25, persis=False):
    p = tunggu(teks, detik, persis)
    if p: sh(f"input tap {p[0]} {p[1]}")
    return bool(p)
def buka_aplikasi(lewati=True):
    sh(f"am start -W -n {PAKET}/.MainActivity"); time.sleep(3)
    if lewati: tunggu("Foto asli di galeri", 30)
def tutup_paksa(): lepas_halaman(); sh(f"am force-stop {PAKET}"); time.sleep(1.5)
def hidup(): return bool(sh(f"pidof {PAKET}").strip())

_ws = None
def lepas_halaman():
    global _ws
    if _ws: _ws.close()
    _ws = None
def halaman():
    global _ws
    if _ws: return _ws
    akhir = time.time() + 40
    while time.time() < akhir:
        pid = sh(f"pidof {PAKET}").split()
        for satu in pid:
            adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{satu}")
            try:
                daftar = json.load(urllib.request.urlopen("http://127.0.0.1:9333/json", timeout=5))
                hal = next(t for t in daftar if "kuasin.html" in t["url"])
                _ws = websocket.create_connection(hal["webSocketDebuggerUrl"], suppress_origin=True, timeout=300)
                return _ws
            except Exception: pass
        time.sleep(1)
    raise RuntimeError("halaman sunting tidak bisa dihubungi")
_n = 0
def js(kode):
    """menjalankan kode di halaman dan mengembalikan hasilnya (promise ditunggu)"""
    global _n
    for ulang in range(2):
        try:
            ws = halaman(); _n += 1
            ws.send(json.dumps({"id": _n, "method": "Runtime.evaluate", "params": {"expression": kode, "awaitPromise": True, "returnByValue": True, "userGesture": True}}))
            while True:
                j = json.loads(ws.recv())
                if j.get("id") == _n: break
            r = j.get("result", {})
            if "exceptionDetails" in r: raise RuntimeError(r["exceptionDetails"].get("exception", {}).get("description", str(r))[:300])
            return r.get("result", {}).get("value")
        except (websocket.WebSocketException, OSError):
            lepas_halaman()
            if ulang: raise
def js_tunggu(kode, detik=30, jeda=0.5):
    akhir = time.time() + detik
    while time.time() < akhir:
        v = js(kode)
        if v: return v
        time.sleep(jeda)
    return None
def tekan(pemilih, teks=None, detik=20):
    """menekan tombol di halaman sunting: pemilih CSS, dan tulisannya kalau perlu"""
    syarat = f"&&(e.textContent.trim()==={json.dumps(teks)}||e.getAttribute('aria-label')==={json.dumps(teks)})" if teks else ""
    return bool(js_tunggu(f"(()=>{{const e=[...document.querySelectorAll({json.dumps(pemilih)})].find(e=>e.getClientRects().length&&!e.disabled{syarat});if(e)e.click();return !!e}})()", detik))
def ukuran(): return js("[window.AppConfig.WIDTH, window.AppConfig.HEIGHT]")
def sunting_terbuka(detik=60):
    """layar sunting tampil di layar, dan fotonya sudah termuat"""
    akhir = time.time() + detik
    while time.time() < akhir:
        if hidup() and js("document.visibilityState=='visible'&&!document.getElementById('k-app').classList.contains('k-tanpafoto')") and not cari("Foto asli di galeri"): return True
        time.sleep(1)
    return False
def warna(x, y):
    return js(f"(()=>{{const k=Object.assign(document.createElement('canvas'),{{width:AppConfig.WIDTH,height:AppConfig.HEIGHT}}),c=k.getContext('2d');Layers.convert_layers_to_canvas(c,null,false);return [...c.getImageData({x},{y},1,1).data]}})()")
def mirip(a, b, beda=14): return bool(a) and all(abs(p - q) <= beda for p, q in zip(a[:3], b[:3]))

def pindai(): sh("content call --uri content://media --method scan_volume --arg external_primary"); time.sleep(2)
def alamat(nama):
    m = re.search(r"_id=(\d+)", sh(f"content query --uri content://media/external/images/media --projection _id --where \"_display_name='{nama}'\""))
    return m and f"content://media/external/images/media/{m[1]}"
def dari_bagikan(nama, mime, aksi="android.intent.action.SEND"):
    """seperti menu Bagikan aplikasi lain: alamat fotonya diberi izin baca untuk Kuasin"""
    a = alamat(nama)
    # root tidak boleh memberi izin alamat foto, jadi dikirim sebagai pengguna shell
    return sh(f"su 2000 am start -W -n {PAKET}/.MainActivity -a {aksi} -d {a} -t {mime} --eu android.intent.extra.STREAM {a} --grant-read-uri-permission")
def isi_galeri(): return [b for b in sh("ls -1t /sdcard/Pictures/Kuasin 2>/dev/null").splitlines() if b.strip()]
def ambil(nama):
    adb("pull", f"/sdcard/Pictures/Kuasin/{nama}", f"{HASIL}/simpan-{nama}"); return f"{HASIL}/simpan-{nama}"
def simpan(jenis=None, lokasi=False):
    lama = set(isi_galeri())
    tekan(".k-simpan"); js_tunggu("!!document.querySelector('#k-lembar .k-utama')")
    if jenis: tekan("#k-lembar .k-chip", jenis)
    if lokasi:
        js("(()=>{const e=document.querySelector('#k-lembar input[type=checkbox]');e?.click();return e?e.checked:'tidak ada'})()"); time.sleep(1)
    tekan("#k-lembar .k-utama")
    ok = js_tunggu("document.querySelector('.k-tanya')?.textContent.includes('Foto tersimpan')", 120)
    baru = [b for b in isi_galeri() if b not in lama]
    if ok: gambar("tersimpan"); tekan(".k-tanya button", "Lanjut menyunting")
    return ambil(baru[0]) if baru else None
def bagian(nama):
    print(f"\n== {nama}", flush=True); laporan.append(f"== {nama}")
def coba(fungsi):
    try: fungsi()
    except Exception as g:
        traceback.print_exc(); cek(f"{fungsi.__name__} berjalan sampai selesai", False, str(g)[:200])

# ---------------------------------------------------------------- foto uji

def empat_warna(w, h):
    g = Image.new("RGB", (w, h)); d = ImageDraw.Draw(g)
    for i, c in enumerate([(192, 48, 32), (32, 144, 64), (48, 80, 192), (128, 128, 128)]):
        d.rectangle([i % 2 * w // 2, i // 2 * h // 2, (i % 2 + 1) * w // 2, (i // 2 + 1) * h // 2], fill=c)
    return g
tegak = empat_warna(1200, 1600)
exif = Image.Exif()  # ditulis Pillow: piexif membuat EXIF tanpa penutup IFD, yang tidak terbaca Android
exif[0x0112], exif[0x010F] = 6, "Uji"
exif.get_ifd(0x8769)[0x9003] = time.strftime("%Y:%m:%d %H:%M:%S", time.gmtime(time.time() + 86400))
exif.get_ifd(0x8825).update({1: "S", 2: (7.0, 24.0, 0.0), 3: "E", 4: (110.0, 42.0, 0.0)})
tegak.transpose(Image.Transpose.ROTATE_90).save(f"{FOTO}/tegak.jpg", quality=95, exif=exif)  # disimpan rebah, seperti kamera HP
t = Image.new("RGBA", (900, 900), (0, 0, 0, 0)); ImageDraw.Draw(t).ellipse([250, 250, 650, 650], fill=(32, 144, 64, 255)); t.save(f"{FOTO}/transparan.png")
acak = random.Random(7); kecil = Image.new("RGB", (816, 612)); kecil.putdata([(acak.randrange(256), i // 816 % 256, i % 816 % 256) for i in range(816 * 612)])
kecil.resize((8160, 6120), Image.Resampling.BICUBIC).save(f"{FOTO}/besar.jpg", quality=92)
pillow_heif.from_pillow(empat_warna(1600, 1200)).save(f"{FOTO}/apel.heic", quality=80)
# Cangkir di meja: benda jelas untuk hapus latar, dan bercak kecil untuk hapus objek
c = Image.new("RGB", (1200, 1200)); d = ImageDraw.Draw(c)
for y in range(1200): d.line([0, y, 1200, y], fill=(205 - y // 20, 196 - y // 24, 180 - y // 28) if y < 800 else (120, 84, 56))
d.ellipse([380, 900, 860, 1000], fill=(80, 54, 34)); c = c.filter(ImageFilter.GaussianBlur(9)); d = ImageDraw.Draw(c)
d.ellipse([740, 520, 940, 780], outline=(196, 40, 36), width=44); d.rounded_rectangle([380, 420, 800, 940], 70, fill=(206, 46, 40))
d.ellipse([380, 380, 800, 470], fill=(232, 90, 80)); d.ellipse([405, 395, 775, 455], fill=(62, 34, 20)); d.rounded_rectangle([420, 520, 460, 860], 20, fill=(236, 112, 100))
d.ellipse([130, 200, 180, 250], fill=(30, 30, 30))
c.filter(ImageFilter.GaussianBlur(1)).save(f"{FOTO}/cangkir.jpg", quality=95)

if POTRET:
    for f in os.listdir(FOTO): os.remove(f"{FOTO}/{f}")
    subprocess.run([sys.executable, os.path.dirname(os.path.abspath(__file__)) + "/foto_contoh.py", FOTO], check=True)

# ---------------------------------------------------------------- persiapan

adb("root"); time.sleep(4); adb("wait-for-device")
sh("settings put global hide_error_dialogs 1"); sh("settings put system accelerometer_rotation 0"); sh("cmd uimode night no")
sh("pm disable-user --user 0 com.google.android.apps.nexuslauncher")  # sering macet di emulator dan menutupi layar
time.sleep(20)
adb("uninstall", PAKET); print(adb("install", APK, batas=400))
sh("mkdir -p /sdcard/DCIM/Camera")
for f in sorted(os.listdir(FOTO), key=lambda f: f == "tegak.jpg"): adb("push", f"{FOTO}/{f}", "/sdcard/DCIM/Camera/"); time.sleep(1.1)  # tegak.jpg paling baru
pindai()
sidik_asli = {f: hashlib.sha256(open(f"{FOTO}/{f}", "rb").read()).hexdigest() for f in os.listdir(FOTO)}
versi_webview = re.search(r"versionName=(\S+)", sh("dumpsys package com.google.android.webview") or "versionName=?")
if not versi_webview: versi_webview = re.search(r"versionName=(\S+)", sh("dumpsys package com.android.webview") + sh("dumpsys package com.android.chrome"))
print("WebView", versi_webview and versi_webview[1], "| RAM", sh("grep MemTotal /proc/meminfo").strip())

def layar_utama():
    bagian("Layar utama")
    sh("settings put global animator_duration_scale 1")
    sh(f"am start -n {PAKET}/.MainActivity"); time.sleep(1.2); gambar("01-pembuka")
    cek("layar utama tampil sendiri setelah pembuka", bool(tunggu("Foto asli di galeri", 30)))
    sh("settings put global animator_duration_scale 0"); gambar("02-utama")
    for nama in ("Kamera", "Tempel", "Kosong", "by musa-cmyk"): cek(f"ada tulisan {nama}", bool(cari(nama)))
    ketuk("Switch to English"); cek("bahasa Inggris", bool(tunggu("Open a photo", 8))); gambar("03-inggris"); ketuk("Ganti ke Indonesia")
    ketuk("Gelap" if cari("Gelap", persis=True) else "Terang", persis=True); time.sleep(1.5); gambar("04-tema-lain"); ketuk("Terang", 5, True) or ketuk("Gelap", 5, True)
    ketuk("Bagikan aplikasi"); cek("lembar bagikan", bool(tunggu("Kirim aplikasinya", 10))); gambar("05-bagikan")
    ketuk("Kirim aplikasinya"); time.sleep(8); gambar("06-kirim-apk")
    asal = sh(f"sha256sum $(pm path {PAKET} | sed 's/package://')").split(); kirim = sh(f"sha256sum /data/data/{PAKET}/cache/bagikan/*.apk").split()
    cek("APK yang dibagikan sama dengan yang terpasang", bool(asal and kirim) and asal[0] == kirim[0], kirim[-1] if kirim else "tidak ada")
    sh("input keyevent BACK"); time.sleep(2)
    if cari("Kirim aplikasinya"): sh("input keyevent BACK"); time.sleep(1)
    ketuk("Info dan pembaruan"); cek("lonceng menampilkan pengumuman", bool(tunggu("Periksa sekarang", 10))); time.sleep(3); gambar("07-lonceng"); ketuk("Tutup", 5, True); time.sleep(1)
    ketuk("Pengaturan"); cek("pengaturan", bool(tunggu("Model AI di HP", 10))); gambar("08-pengaturan")
    sh("input swipe 540 1900 540 700 300"); time.sleep(1)
    ketuk("Tentang Kuasin"); cek("tentang menyebut pembuat dan miniPaint", bool(tunggu("Dibuat oleh musa-cmyk", 10)) and bool(cari("Berbasis miniPaint"))); gambar("09-tentang")
    sh("input swipe 540 1900 540 900 300"); time.sleep(1); ketuk("Lisensi komponen"); cek("lisensi komponen terbaca", bool(tunggu("Pustaka Android", 10))); gambar("10-lisensi")
    ketuk("Tutup", 5, True); time.sleep(1); ketuk("Pengaturan"); sh("input swipe 540 1900 540 700 300"); time.sleep(1)
    ketuk("Dukung pengembang"); cek("dukungan", bool(tunggu("Buka Saweria", 10))); gambar("11-dukung")
    sh("input swipe 540 1900 540 700 300"); time.sleep(1); ketuk("Simpan gambar QR"); time.sleep(3)
    cek("gambar QR masuk galeri", any("QR" in n for n in isi_galeri())); ketuk("Tutup", 5, True); time.sleep(1)

def galeri():
    bagian("Buka dari galeri, sunting, simpan, buka lagi")
    sh("content delete --uri content://media/external/images/media --where \"_display_name like 'QR%'\"")
    ketuk("Buka foto"); time.sleep(4); gambar("12-pemilih-foto")
    p = re.search(r'content-desc="[^"]*(?:Photo taken|Foto)[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', layar())
    if p: sh(f"input tap {(int(p[1]) + int(p[3])) // 2} {(int(p[2]) + int(p[4])) // 2}")
    cek("foto dari galeri terbuka", bool(p) and sunting_terbuka(), ukuran() if p else "pemilih foto tidak dikenali")
    if not p: sh("input keyevent BACK")
    else:
        cek("layar utama tidak terbaca pembaca layar saat menyunting", not cari("Foto asli di galeri"))

def bagikan_ke_kuasin():
    bagian("Dari menu Bagikan: arah, simpan, lokasi")
    dari_bagikan("tegak.jpg", "image/jpeg")
    cek("foto dari menu Bagikan terbuka", sunting_terbuka())
    cek("arah foto benar", js_tunggu("AppConfig.WIDTH==1200&&AppConfig.HEIGHT==1600", 15) and mirip(warna(100, 100), (192, 48, 32)) and mirip(warna(1100, 1500), (128, 128, 128)), f"{ukuran()} {warna(100, 100)}")
    gambar("13-sunting")
    tekan("[data-alat=filter]"); time.sleep(2); gambar("14-filter"); tekan("#k-lembar .k-gambar", "Kopi") or tekan("#k-lembar .k-gambar:nth-child(4)"); time.sleep(1); tekan("#k-lembar [aria-label=Pakai]"); time.sleep(1)
    kopi = warna(100, 100)
    cek("filter mengubah foto", not mirip(kopi, (192, 48, 32), 4), kopi)
    f = simpan("JPG")
    cek("tersimpan di Pictures/Kuasin", bool(f), f)
    if f:
        g = Image.open(f); ex = piexif.load(g.info["exif"]) if "exif" in g.info else {}
        cek("ukuran dan warna berkas sama dengan layar", g.size == (1200, 1600) and mirip(g.convert("RGB").getpixel((100, 100)), kopi), f"{g.size} {g.getpixel((100, 100))}")
        cek("lokasi tidak ikut tersimpan", not ex.get("GPS"), ex.get("GPS"))
    # Lokasi hanya bisa disertakan kalau pengirimnya memberikannya. Di sini pengirimnya kamera, lewat berkas milik aplikasi.
    kamera = f"/data/data/{PAKET}/cache/kamera"; pemilik = sh(f"stat -c %u /data/data/{PAKET}").strip()
    sh(f"mkdir -p {kamera}; cp /sdcard/DCIM/Camera/tegak.jpg {kamera}/lokasi.jpg; chown -R {pemilik}:{pemilik} {kamera}; restorecon -R {kamera}")
    jalur = re.search(r'name="([^"]+)" path="kamera', open("android/app/src/main/res/xml/file_paths.xml").read())[1]
    sh(f"am start -W -n {PAKET}/.MainActivity -a android.intent.action.VIEW -d content://{PAKET}.files/{jalur}/lokasi.jpg -t image/jpeg"); time.sleep(4)
    f2 = simpan("JPG", lokasi=True); gps = piexif.load(f2).get("GPS") if f2 else None
    cek("lokasi ikut kalau diminta", bool(gps) and gps.get(piexif.GPSIFD.GPSLatitude, ((0, 1),))[0][0] == 7, gps)
    f3 = simpan("JPG"); cek("lokasi tidak ikut kalau tidak diminta", bool(f3) and "exif" not in Image.open(f3).info)
    if f:
        nama = os.path.basename(f).replace("simpan-", ""); pindai(); dari_bagikan(nama, "image/jpeg", "android.intent.action.VIEW")
        time.sleep(3); cek("hasil simpan bisa dibuka lagi", js_tunggu("AppConfig.HEIGHT==1600", 20) and mirip(warna(100, 100), kopi), warna(100, 100))
    for n, sidik in sidik_asli.items():
        if sh(f"sha256sum /sdcard/DCIM/Camera/{n}").split()[:1] != [sidik]: cek(f"foto asli {n} tidak berubah", False)
    cek("semua foto asli tidak berubah", not any("foto asli" in g for g in gagal))

def transparan():
    bagian("PNG transparan")
    dari_bagikan("transparan.png", "image/png"); js_tunggu("AppConfig.WIDTH==900", 30); time.sleep(1); gambar("15-transparan")
    f = simpan(); g = f and Image.open(f)
    cek("transparansi PNG tetap", bool(g) and g.mode == "RGBA" and g.getpixel((10, 10))[3] == 0 and g.getpixel((450, 450)) == (32, 144, 64, 255), f and f"{f} {g.mode} {g.getpixel((10, 10))}")

def tombol_kembali():
    bagian("Tombol kembali")
    tekan("[data-alat=putar]"); time.sleep(1); sh("input keyevent BACK"); time.sleep(1)
    cek("kembali menutup panel dulu", js("document.getElementById('k-lembar').hidden") is True)
    tekan("[data-alat=putar]"); tekan("#k-lembar button", "Balik datar"); time.sleep(1); tekan("#k-lembar [aria-label=Pakai]"); time.sleep(1)
    sh("input keyevent BACK"); time.sleep(1); cek("lalu bertanya", "Keluar dari foto ini?" in (js("document.querySelector('.k-tanya')?.textContent||''") or "")); gambar("16-tanya-keluar")
    tekan(".k-tanya button", "Keluar"); cek("kembali ke layar utama", bool(tunggu("Lanjutkan", 15))); gambar("17-lanjutkan")

def putar_layar():
    bagian("Layar diputar")
    dari_bagikan("tegak.jpg", "image/jpeg"); js_tunggu("AppConfig.HEIGHT==1600", 30)
    tekan("[data-alat=putar]"); tekan("#k-lembar button", "Balik datar"); time.sleep(1); tekan("#k-lembar [aria-label=Pakai]"); time.sleep(1)
    sebelum = warna(100, 100)
    sh("cmd window user-rotation lock 1"); time.sleep(4); gambar("18-rebah")
    cek("layar benar-benar rebah", js("innerWidth>innerHeight"), js("[innerWidth,innerHeight]"))
    cek("foto dan suntingan tetap setelah layar rebah", ukuran() == [1200, 1600] and warna(100, 100) == sebelum, f"{ukuran()} {sebelum}")
    cek("foto muat di layar rebah", js("(()=>{const r=document.getElementById('canvas_minipaint').getBoundingClientRect();return r.width>50&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2})()"))
    sh("cmd window user-rotation lock 0"); time.sleep(3)

def tutup_mendadak():
    bagian("Ditutup paksa lalu dilanjutkan")
    js("Kuasin.aturMode(true)"); time.sleep(1.5); gambar("19-lengkap"); js("Kuasin.aturMode(false)"); time.sleep(1)
    tekan("[data-alat=teks]"); time.sleep(1); js("(()=>{const t=document.querySelector('#k-lembar textarea');t.value='Halo Kuasin';t.dispatchEvent(new Event('input',{bubbles:true}))})()"); time.sleep(1); tekan("#k-lembar [aria-label=Pakai]")
    time.sleep(8)  # simpan otomatis, tanpa dipancing
    lapis = js("AppConfig.layers.map(l=>l.name+l.type).join()"); titik = warna(100, 100)
    lepas_halaman(); sh(f"kill -9 $(pidof {PAKET})"); time.sleep(3)
    buka_aplikasi(); cek("pekerjaan ditawarkan di Lanjutkan", bool(cari("Lanjutkan", persis=True))); gambar("20-setelah-mati")
    p = tunggu("layer", 5); sh(f"input tap {p[0]} {p[1]}") if p else None
    cek("proyek terbuka lagi", sunting_terbuka())
    cek("layer dan suntingan kembali", js("AppConfig.layers.map(l=>l.name+l.type).join()") == lapis and mirip(warna(100, 100), titik, 2), lapis); gambar("21-dilanjutkan")

def besar():
    bagian("Foto 50 MP dan HEIC")
    mulai = time.time(); dari_bagikan("besar.jpg", "image/jpeg")
    ok = js_tunggu("AppConfig.WIDTH>4000&&!document.getElementById('k-app').classList.contains('k-tanpafoto')", 120); lama = time.time() - mulai
    w, h = ukuran(); time.sleep(1); gambar("22-besar")
    cek("foto 50 MP terbuka tanpa berhenti", bool(ok) and hidup(), f"{w} x {h} = {w * h / 1e6:.1f} MP dalam {lama:.0f} detik")
    if w * h < 45e6: cek("pengguna diberi tahu fotonya dikecilkan", "dikecilkan" in (js("document.getElementById('k-pesan')?.textContent||''") or ""))
    tekan("[data-alat=putar]"); tekan("#k-lembar button", "Balik datar"); time.sleep(3); tekan("#k-lembar [aria-label=Pakai]"); time.sleep(2)
    f = simpan("JPG"); cek("foto besar tersimpan utuh", bool(f) and Image.open(f).size == (w, h), f and f"{os.path.getsize(f) / 1e6:.1f} MB")
    if f: os.remove(f)
    dari_bagikan("apel.heic", "image/heic"); js_tunggu("AppConfig.WIDTH==1600", 60)
    cek("foto HEIC terbuka", ukuran() == [1600, 1200] and mirip(warna(100, 100), (192, 48, 32), 20), f"{ukuran()} {warna(100, 100)}"); gambar("23-heic")

def tanpa_internet():
    bagian("Mode pesawat")
    tutup_paksa(); sh("cmd connectivity airplane-mode enable"); time.sleep(4)
    buka_aplikasi(); dari_bagikan("tegak.jpg", "image/jpeg"); sunting_terbuka(); js_tunggu("AppConfig.HEIGHT==1600", 30)
    tekan("[data-alat=cahaya]"); time.sleep(1)
    js("(()=>{const m=document.querySelector('#k-lembar input[type=range]');m.value=40;m.dispatchEvent(new Event('input',{bubbles:true}));m.dispatchEvent(new Event('change',{bubbles:true}))})()"); time.sleep(1); tekan("#k-lembar [aria-label=Pakai]"); time.sleep(1)
    f = simpan("JPG"); cek("buka, sunting, simpan tanpa internet", bool(f))
    sh(f"rm -rf /data/data/{PAKET}/files/model"); tekan("[data-alat=latar]"); time.sleep(1); gambar("24-hapus-latar"); tekan("#k-lembar .k-utama"); time.sleep(3); gambar("25-izin-unduh")
    teks = js("[...document.querySelectorAll('.k-tanya,#popups .popup')].map(e=>e.textContent).join(' ')") or ""
    cek("izin diminta dan ukurannya disebut sebelum mengunduh", "MB" in teks, teks[:160])
    js("(()=>{const e=[...document.querySelectorAll('.k-tanya button,#popups button')].find(e=>/unduh|ok/i.test(e.textContent));e&&e.click()})()"); ada = js_tunggu("/Periksa internet/.test(document.getElementById('k-pesan')?.textContent)", 20); gambar("26-gagal-unduh")
    cek("tanpa internet, aplikasi menjelaskan dan tetap hidup", hidup() and ada)
    js("Kuasin.kembali()"); sh("cmd connectivity airplane-mode disable"); time.sleep(8)

def ai():
    bagian("AI di HP")
    folder = f"/data/data/{PAKET}/files/model"
    pemilik = sh(f"stat -c %u /data/data/{PAKET}").strip()
    sh(f"mkdir -p {folder}")
    for f in ("hapus-latar.bin", "hapus-objek.onnx"): adb("push", f"{MODEL}/{f}", f"{folder}/{f}", batas=300)
    sh(f"chown -R {pemilik}:{pemilik} {folder}; restorecon -R {folder}")
    dari_bagikan("cangkir.jpg", "image/jpeg"); js_tunggu("AppConfig.WIDTH==1200&&AppConfig.HEIGHT==1200", 30)
    for mutu in ("cepat", "teliti"):
        sh("logcat -c")
        tekan("[data-alat=latar]"); time.sleep(1)
        js(f"[...document.querySelectorAll('#k-lembar input[name=mutu]')][{1 if mutu == 'teliti' else 2}].click()")
        mulai = time.time(); tekan("#k-lembar .k-utama")
        ok = js_tunggu("document.querySelector('#k-lembar')?.textContent.includes('Latar baru')", 240); lama = time.time() - mulai; time.sleep(1); gambar(f"27-latar-{mutu}")
        sudut, tengah = (warna(40, 40), warna(600, 700)) if ok else (None, None)
        waktu = re.findall(r"AI (\S+ \d+ ms)", sh("logcat -d -s KuasinUji"))
        cek(f"hapus latar {mutu}: latar hilang, cangkir tetap", bool(ok) and sudut[3] < 20 and tengah[3] > 235, f"sudut {sudut}, cangkir {tengah}, {lama:.0f} detik, {waktu}")
        tekan("#k-lembar button", "Kembalikan latar asli"); time.sleep(1.5); js("Kuasin.kembali()") if js("!document.getElementById('k-lembar').hidden") else None; time.sleep(1)
    # Bercak hitam di tembok disapu dengan jari sungguhan
    tekan("[data-alat=objek]"); time.sleep(2)
    m = re.search(r'class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]', layar()); atas = (int(m[1]), int(m[2])) if m else (0, 0)
    def titik(x, y):
        a = js(f"(()=>{{const r=document.getElementById('canvas_minipaint').getBoundingClientRect(),s=visualViewport.scale*devicePixelRatio;return [(r.left+{x}*AppConfig.ZOOM)*s,(r.top+{y}*AppConfig.ZOOM)*s]}})()"); return round(a[0] + atas[0]), round(a[1] + atas[1])
    sebelum = warna(155, 225); a, b = titik(135, 225), titik(178, 225); sh(f"input swipe {a[0]} {a[1]} {b[0]} {b[1]} 700")
    akhir = time.time() + 120
    while time.time() < akhir and mirip(warna(155, 225), sebelum, 30): time.sleep(2)
    time.sleep(1); sesudah = warna(155, 225); gambar("28-hapus-objek")
    cek("hapus objek AI: bercak hilang", mirip(sesudah, (194, 187, 172), 25), f"{sebelum} jadi {sesudah}"); js("Kuasin.kembali()"); time.sleep(1)
    js("Kuasin.buka(new Blob([]),'x').catch(()=>0)")  # berkas rusak tidak boleh menjatuhkan halaman
    cek("berkas rusak ditolak dengan pesan", "tidak bisa dibuka" in (js("document.getElementById('k-pesan')?.textContent||''") or ""))

def unduh_model():
    bagian("Unduh model AI dari dalam aplikasi")
    folder = f"/data/data/{PAKET}/files/model"; buka_aplikasi()
    dari_bagikan("cangkir.jpg", "image/jpeg"); cek("foto terbuka", sunting_terbuka())
    for alat, nama in (("latar", "hapus-latar.bin"), ("objek", "hapus-objek.onnx")):
        cek(f"{nama} belum ada", nama not in sh(f"ls {folder}"))
        tekan(f"[data-alat={alat}]"); time.sleep(2)
        if alat == "latar": tekan("#k-lembar .k-utama")
        else:
            m = re.search(r'class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]', layar()); x0, y0 = (int(m[1]), int(m[2])) if m else (0, 0)
            a = [js(f"(()=>{{const r=document.getElementById('canvas_minipaint').getBoundingClientRect(),s=visualViewport.scale*devicePixelRatio;return [(r.left+{x}*AppConfig.ZOOM)*s,(r.top+225*AppConfig.ZOOM)*s]}})()") for x in (135, 178)]
            sh(f"input swipe {int(a[0][0] + x0)} {int(a[0][1] + y0)} {int(a[1][0] + x0)} {int(a[1][1] + y0)} 700")
        izin = js_tunggu("[...document.querySelectorAll('.k-tanya,#popups .popup')].map(e=>e.textContent).join(' ')", 20) or ""
        cek("ukuran unduhan disebut dulu", "MB" in izin, izin[:140]); gambar(f"40-izin-{alat}")
        js("(()=>{const e=[...document.querySelectorAll('.k-tanya button,#popups button')].find(e=>/unduh|ok/i.test(e.textContent));e&&e.click()})()")
        time.sleep(1.5); gambar(f"41-unduh-{alat}"); akhir = time.time() + 180; mulai = time.time()
        while time.time() < akhir and not re.search(rf"{re.escape(nama)}\s", sh(f"ls {folder}") + " "): time.sleep(1)
        cek(f"{nama} terunduh dan lolos pemeriksaan isi", nama in sh(f"ls {folder}").split(), f"{time.time() - mulai:.0f} detik, " + sh(f"sha256sum {folder}/{nama}")[:12])
        if alat == "latar":
            cek("latar terhapus setelah unduhan", js_tunggu("document.querySelector('#k-lembar')?.textContent.includes('Latar baru')", 120)); gambar("42-latar-0")
            for ke in range(1, 5): print("  setelah", ke, "sudut", warna(40, 40), "cangkir", warna(600, 700), js("AppConfig.layers.map(l=>[l.name,l.type,l.visible,l.width,l.height,!!l.mask].join(':')).join(' | ')"), flush=True); time.sleep(1); gambar(f"42-latar-{ke}")
            cek("cangkir tetap ada dan latarnya hilang", mirip(warna(600, 700), (206, 46, 40), 30) and warna(600, 700)[3] > 235 and warna(40, 40)[3] < 20, f"{warna(600, 700)} {warna(40, 40)}")
            tekan("#k-lembar button", "Kembalikan latar asli"); time.sleep(2)
            if js("!document.getElementById('k-lembar').hidden"): js("Kuasin.kembali()")
            time.sleep(1)
        else:
            akhir = time.time() + 90
            while time.time() < akhir and not mirip(warna(155, 225), (194, 187, 172), 25): time.sleep(2)
            cek("bercak hilang setelah unduhan", mirip(warna(155, 225), (194, 187, 172), 25), warna(155, 225)); gambar("43-objek")

def rilis():
    bagian("APK rilis")
    info = sh(f"dumpsys package {PAKET}"); print(re.findall(r"version(?:Name|Code)=\S+", info)[:2], flush=True)
    cek("bukan APK debug", "DEBUGGABLE" not in info)
    buka_aplikasi(); cek("layar utama", bool(cari("Buka foto"))); gambar("50-rilis-utama")
    ketuk("Info dan pembaruan"); time.sleep(6); cek("lonceng tahu versinya terbaru", bool(tunggu("sudah yang terbaru", 20))); gambar("51-rilis-lonceng"); ketuk("Tutup", 5, True); time.sleep(1)
    ketuk("Bagikan aplikasi"); cek("ukuran dan versi APK disebut", bool(tunggu("Berkas APK versi 1.0.", 10))); ketuk("Tutup", 5, True); time.sleep(1)
    dari_bagikan("tegak.jpg", "image/jpeg"); time.sleep(9); gambar("52-rilis-sunting"); cek("layar sunting terbuka", bool(tunggu("Hapus latar", 30)))
    lama = set(isi_galeri()); ketuk("Simpan", 10, True); time.sleep(3); ketuk("Simpan ke galeri", 15); time.sleep(8); gambar("53-rilis-simpan")
    baru = [b for b in isi_galeri() if b not in lama]; cek("foto tersimpan", len(baru) == 1, baru)
    ketuk("Bagikan", 10, True); time.sleep(4); gambar("54-rilis-bagikan"); isi = layar(); cek("menu berbagi Android muncul", "com.android.intentresolver" in isi or "Share" in isi or "Sharing" in isi); sh("input keyevent BACK"); time.sleep(2)
    cek("tetap berjalan", hidup())
    # kamera dan tempel
    tutup_paksa(); buka_aplikasi(); ketuk("Kamera", 10, True); time.sleep(6); gambar("55-kamera"); atas = sh("dumpsys activity activities | grep -m1 topResumedActivity"); cek("aplikasi kamera terbuka", "camera" in atas.lower(), atas.strip()[:140])
    sh("input keyevent KEYCODE_CAMERA"); time.sleep(5); gambar("56-kamera-jepret"); ketuk("Done", 10) ; time.sleep(8); gambar("57-kamera-hasil"); cek("foto kamera terbuka di Kuasin", bool(tunggu("Hapus latar", 25)))

def ajakan():
    bagian("Ajakan dukungan")
    tutup_paksa(); f = f"/data/data/{PAKET}/shared_prefs/standar.xml"
    sh(f"sed -i '/jumlah_sukses/d; s#</map>#<int name=\"jumlah_sukses\" value=\"10\" /></map>#' {f}")
    buka_aplikasi(); cek("ajakan muncul setelah 10 foto", bool(tunggu("Kuasin membantu?", 10))); gambar("29-ajakan")
    ketuk("Nanti saja"); time.sleep(2); tutup_paksa(); buka_aplikasi(); time.sleep(2)
    cek("setelah Nanti saja tidak muncul lagi", not cari("Kuasin membantu?"))

def webview_lama():
    bagian("HP dengan WebView lama")
    sh(f"am start -n {PAKET}/.MainActivity")
    cek("diminta memperbarui WebView, tidak berhenti", bool(tunggu("Perbarui Android System WebView", 40)) and hidup()); gambar("30-webview-lama")

def potret():
    """layar yang sama dengan yang dilihat pengguna, isinya hanya foto contoh buatan sendiri"""
    sh("settings put global sysui_demo_allowed 1")
    def ambil_gambar(nama):
        for c in ("enter", "clock -e hhmm 0900", "battery -e level 100 -e plugged false", "network -e wifi show -e level 4 -e fully true", "network -e mobile hide", "notifications -e visible false"):
            sh(f"am broadcast -a com.android.systemui.demo -e command {c}")
        time.sleep(1.5); gambar("potret-" + nama); print("potret", nama, flush=True)
    folder = f"/data/data/{PAKET}/files/model"; pemilik = sh(f"stat -c %u /data/data/{PAKET}").strip(); sh(f"mkdir -p {folder}")
    for f in ("hapus-latar.bin", "hapus-objek.onnx"): adb("push", f"{MODEL}/{f}", f"{folder}/{f}", batas=300)
    sh(f"chown -R {pemilik}:{pemilik} {folder}; restorecon -R {folder}")
    buka_aplikasi(); a = {n: alamat(n) for n in ("Telaga sore.jpg", "Cangkir merah.jpg")}
    def buka(nama):
        sh(f"su 2000 am start -W -n {PAKET}/.MainActivity -a android.intent.action.VIEW -d {a[nama]} -t image/jpeg --grant-read-uri-permission")
        cek("terbuka " + nama, sunting_terbuka() and js_tunggu("AppConfig.HEIGHT==2000", 30)); time.sleep(6)
    buka("Cangkir merah.jpg"); tekan("[data-alat=latar]"); time.sleep(1); js("[...document.querySelectorAll('#k-lembar input[name=mutu]')][1].click()"); tekan("#k-lembar .k-utama")
    cek("latar hilang", js_tunggu("document.querySelector('#k-lembar')?.textContent.includes('Latar baru')", 240))
    js("[...document.querySelectorAll('#k-lembar button')].find(e=>/F5B301/i.test(e.outerHTML)||/245, 179, 1/.test(e.style.cssText+getComputedStyle(e).backgroundColor))?.click()"); time.sleep(3); ambil_gambar("latar")
    tekan("#k-lembar [aria-label=Pakai]"); time.sleep(4)
    buka("Telaga sore.jpg"); ambil_gambar("sunting"); tekan("[data-alat=filter]"); time.sleep(2); tekan("#k-lembar .k-gambar", "Hangat"); time.sleep(2); ambil_gambar("filter"); tekan("#k-lembar [aria-label=Pakai]"); time.sleep(1)
    tekan("[data-alat=cahaya]"); time.sleep(2); ambil_gambar("cahaya"); js("Kuasin.kembali()"); time.sleep(1)
    tekan("[data-alat=teks]"); time.sleep(1); js("(()=>{const t=document.querySelector('#k-lembar textarea');t.value='Telaga sore';t.dispatchEvent(new Event('input',{bubbles:true}))})()"); time.sleep(1); tekan("#k-lembar [aria-label=Pakai]"); time.sleep(2)
    tekan(".k-simpan"); time.sleep(4); ambil_gambar("simpan"); js("Kuasin.kembali()"); time.sleep(1)
    js("Kuasin.aturMode(true)"); time.sleep(2); tekan("[data-tab=layer]"); time.sleep(2); ambil_gambar("lengkap")
    js("Kuasin.aturMode(false).then(()=>Kuasin.simpanSekarang())"); time.sleep(3); tutup_paksa(); buka_aplikasi(); time.sleep(3); ambil_gambar("utama")
    ketuk("Terang", 5, True); time.sleep(2); ambil_gambar("utama-gelap")

lama = int(re.match(r"\d+", versi_webview[1] if versi_webview else "0")[0] if versi_webview and versi_webview[1][0].isdigit() else 0) < 111
for uji in (potret,) if POTRET else (rilis,) if RILIS else (unduh_model,) if UNDUH else (webview_lama,) if lama else (layar_utama, galeri, bagikan_ke_kuasin, transparan, tombol_kembali, putar_layar, tutup_mendadak, besar, tanpa_internet, ai, ajakan):
    coba(uji)
    if uji is layar_utama and not cari("Foto asli di galeri") and not hidup(): print("Aplikasi tidak bisa dibuka, uji dihentikan"); break

mogok = sh("logcat -d -b crash | grep -A25 com.musacmyk | tail -60").strip()
cek("tidak ada aplikasi berhenti mendadak", not mogok, mogok[:1500])
print("\nCatatan aplikasi:\n" + sh(f"tail -c 6000 /data/data/{PAKET}/files/diagnostik.log"))
adb("uninstall", PAKET)
open(f"{HASIL}/laporan.txt", "w").write("\n".join(laporan) + "\n")
print("\nHASIL:", "SEMUA LULUS" if not gagal else f"{len(gagal)} GAGAL: " + "; ".join(gagal))
sys.exit(bool(gagal))
