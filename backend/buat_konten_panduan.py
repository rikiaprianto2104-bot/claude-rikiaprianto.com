#!/usr/bin/env python3
"""Membuat isi TERKUNCI Panduan dari folder produk, untuk dipasang di server.

Hasil (di folder keluaran, bawaan backend/_konten_panduan/ yang diabaikan git):
  prompt.json        bagian "Prompt pengaturan iklan" dari panduan-pasang.md,
                     dipecah jadi blok (paragraf, judul, kode, tabel)
  sistem-iklan.zip   CLAUDE.md + materi/BACA-INI.txt (berkas yang dibeli)

Berkas ini TIDAK boleh ditaruh di frontend/public atau di mana pun yang dilayani web
secara langsung: isinya hanya boleh keluar lewat panduan_api.py setelah kode akses.

Pakai:  python backend/buat_konten_panduan.py [--keluar DIR]
"""
import argparse
import json
import re
import sys
import zipfile
from pathlib import Path

AKAR = Path(__file__).resolve().parent.parent
PRODUK = AKAR / "produk-digital" / "meta-ads-ai"
SUMBER_PANDUAN = PRODUK / "produk-1-panduan" / "panduan-pasang.md"
SUMBER_SISTEM = PRODUK / "produk-2-sistem-iklan" / "CLAUDE.md"
SUMBER_MATERI = PRODUK / "produk-2-sistem-iklan" / "materi" / "BACA-INI.txt"
JUDUL_BAGIAN = "## Prompt pengaturan iklan"


def ambil_bagian(md: str) -> str:
    """Isi dari JUDUL_BAGIAN sampai penanda bagian berikutnya (--- atau ## lain)."""
    awal = md.find(JUDUL_BAGIAN)
    if awal < 0:
        raise SystemExit(f"Bagian '{JUDUL_BAGIAN}' tidak ditemukan di {SUMBER_PANDUAN}")
    # Lewati sisa baris judul (mis. " (salin, isi, tempel)").
    ujung_baris = md.find("\n", awal)
    sisa = md[ujung_baris:] if ujung_baris >= 0 else ""
    akhir = re.search(r"\n---\s*\n|\n## ", sisa)
    return (sisa[: akhir.start()] if akhir else sisa).strip("\n")


def bersih(t: str) -> str:
    """Buang tanda markdown tebal dan kode-inline; di halaman tampil sebagai teks biasa."""
    return re.sub(r"\*\*|`", "", t)


def pecah_blok(teks: str) -> list:
    baris = teks.split("\n")
    blok, i = [], 0
    while i < len(baris):
        b = baris[i]
        if b.startswith("```"):
            kode = []
            i += 1
            while i < len(baris) and not baris[i].startswith("```"):
                kode.append(baris[i])
                i += 1
            blok.append({"t": "kode", "x": "\n".join(kode)})
            i += 1
            continue
        if b.startswith("### "):
            blok.append({"t": "h", "x": bersih(b[4:].strip())})
        elif b.startswith("|"):
            tabel = []
            while i < len(baris) and baris[i].startswith("|"):
                tabel.append(baris[i])
                i += 1
            sel = lambda r: [c.strip() for c in r.strip().strip("|").split("|")]  # noqa: E731
            blok.append({"t": "tabel", "kepala": sel(tabel[0]), "baris": [sel(r) for r in tabel[2:]]})
            continue
        elif b.strip():
            para = [b.strip()]
            i += 1
            while i < len(baris) and baris[i].strip() and not re.match(r"^(#|\||```)", baris[i]):
                para.append(baris[i].strip())
                i += 1
            blok.append({"t": "p", "x": bersih(" ".join(para))})
            continue
        i += 1
    return blok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--keluar", default=str(Path(__file__).resolve().parent / "_konten_panduan"))
    arg = ap.parse_args()
    keluar = Path(arg.keluar)
    keluar.mkdir(parents=True, exist_ok=True)

    blok = pecah_blok(ambil_bagian(SUMBER_PANDUAN.read_text(encoding="utf-8")))
    if not any(b["t"] == "kode" for b in blok):
        raise SystemExit("Tidak ada blok kode di bagian prompt: periksa panduan-pasang.md")
    (keluar / "prompt.json").write_text(
        json.dumps({"judul": "Prompt pengaturan iklan", "blok": blok}, ensure_ascii=False, indent=1),
        encoding="utf-8",
    )

    for p in (SUMBER_SISTEM, SUMBER_MATERI):
        if not p.exists():
            raise SystemExit(f"Berkas sumber tidak ada: {p}")
    with zipfile.ZipFile(keluar / "sistem-iklan.zip", "w", zipfile.ZIP_DEFLATED) as z:
        z.write(SUMBER_SISTEM, "Iklan-Saya/CLAUDE.md")
        z.write(SUMBER_MATERI, "Iklan-Saya/materi/BACA-INI.txt")

    print(f"OK: {keluar} ({len(blok)} blok, zip {(keluar / 'sistem-iklan.zip').stat().st_size // 1024} KB)")


if __name__ == "__main__":
    sys.exit(main())
