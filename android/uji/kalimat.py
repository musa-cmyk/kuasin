#!/usr/bin/env python3
"""Setiap kalimat t("...") harus punya bahasa Inggris di Kalimat.kt, dan tidak ada terjemahan yang menganggur."""
import pathlib, re, sys

SUMBER = pathlib.Path(__file__).parent.parent / "app/src/main/java/com/musacmyk/kuasin"
TEKS = r'"((?:[^"\\]|\\.)*)"'
# Kalimat yang masuk ke t() lewat variabel
LEWAT_VARIABEL = set(re.findall(r'Unduhan\("[^"]*", [\d_]+, "[^"]*", ' + TEKS, (SUMBER / "ModelAi.kt").read_text()))
LEWAT_VARIABEL.add("".join(re.findall(TEKS, re.search(r"DEFAULT_DONATION_MESSAGE =(.*?)\n\n", (SUMBER / "standar/StandarConfig.kt").read_text(), re.S)[1])))

dipakai = set(LEWAT_VARIABEL)
for berkas in SUMBER.rglob("*.kt"):
    if berkas.name != "Kalimat.kt":
        dipakai |= set(re.findall(r"\bt\(\s*" + TEKS, berkas.read_text()))
kamus = (SUMBER / "Kalimat.kt")
ada = dict(re.findall(TEKS + r" to\s+" + TEKS, kamus.read_text())) if kamus.exists() else {}

masalah = [f"belum diterjemahkan: {k}" for k in sorted(dipakai - ada.keys())] + [f"tidak dipakai: {k}" for k in sorted(ada.keys() - dipakai)]
masalah += [f"isian berbeda: {k}" for k, v in ada.items() if sorted(re.findall(r"\{\d\}", k)) != sorted(re.findall(r"\{\d\}", v))]
print("\n".join(masalah) or f"{len(ada)} kalimat lengkap dalam dua bahasa")
sys.exit(bool(masalah))
