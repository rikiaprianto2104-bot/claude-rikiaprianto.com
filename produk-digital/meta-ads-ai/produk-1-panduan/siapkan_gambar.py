#!/usr/bin/env python3
"""Menyiapkan gambar layar Panduan dari tangkapan layar asli.

Prinsip: yang disamarkan hanya yang berisiko (ID akun, email, nama akun Facebook,
alamat dengan token). Tulisan biasa dibiarkan. Alih-alih diburamkan, data berisiko
DIGANTI dengan data contoh supaya gambar tetap enak dibaca.

Pakai:
  python siapkan_gambar.py --sumber "E:\\PANDUAN" [--bisnis path\\ke\\pengaturan-bisnis.png]

Hasil: gambar/*.jpg (lebar 1000 px). Tangkapan layar asli tidak diubah.
"""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

TUJUAN = Path(__file__).resolve().parent / "gambar"
FONT = "C:/Windows/Fonts/arial.ttf"
FONT_TEBAL = "C:/Windows/Fonts/arialbd.ttf"

HITAM = (30, 30, 30)
ABU = (60, 60, 60)
BIRU = (36, 98, 170)
BIRU_FB = (50, 130, 200)


def ganti(im, kotak, teks, ukuran, warna=HITAM, x=None, bg=None, tebal=False, garis=False, cy=None):
    """Tutup `kotak` dengan warna latar lalu tulis `teks` rata kiri (sejajar tengah vertikal)."""
    x0, y0, x1, y1 = kotak
    if bg is None:
        bg = im.getpixel((min(x1 + 2, im.width - 1), (y0 + y1) // 2))
    d = ImageDraw.Draw(im)
    d.rectangle(kotak, fill=bg)
    f = ImageFont.truetype(FONT_TEBAL if tebal else FONT, ukuran)
    tx = x0 + 3 if x is None else x
    ty = (y0 + y1) // 2 if cy is None else cy
    d.text((tx, ty), teks, font=f, fill=warna, anchor="lm")
    if garis:
        lebar = d.textlength(teks, font=f)
        d.line((tx, ty + ukuran // 2 + 2, tx + lebar, ty + ukuran // 2 + 2), fill=warna, width=1)
    return tx + d.textlength(teks, font=f)


def samar(im, kotak, blok=7):
    """Mosaik (bukan blur halus, supaya angka benar-benar tidak terbaca)."""
    x0, y0, x1, y1 = kotak
    bagian = im.crop(kotak)
    kecil = bagian.resize((max(1, (x1 - x0) // blok), max(1, (y1 - y0) // blok)), Image.BILINEAR)
    im.paste(kecil.resize(bagian.size, Image.NEAREST), (x0, y0))


def simpan(im, nama, potong=None):
    if potong:
        im = im.crop(potong)
    w = 1000
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    TUJUAN.mkdir(parents=True, exist_ok=True)
    im.save(TUJUAN / nama, "JPEG", quality=82, optimize=True)
    print("ok", nama, im.size)


def buka(sumber, folder, berkas):
    return Image.open(sumber / folder / berkas).convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sumber", default="E:/PANDUAN")
    ap.add_argument("--bisnis", default="")
    a = ap.parse_args()
    s = Path(a.sumber)

    # Tanpa penyamaran: tidak ada data berisiko.
    polos = [
        ("Langkah 4", "1. Buka menu Plugin.jpeg", "l4-01-plugin.jpg"),
        ("Langkah 4", "2. Tambahkan konektor kustom.jpeg", "l4-02-tambah-kustom.jpg"),
        ("Langkah 4", "3. Tamahkan MCP Meta Ads.jpeg", "l4-03-isi-alamat.jpg"),
        ("Langkah 4", "4. Klik Lanjut.jpeg", "l4-04-lanjutkan-saja.jpg"),
        ("Langkah 4", "5. Lanjutkan.jpeg", "l4-05-autentikasi.jpg"),
        ("Langkah 4", "6. Hasilnya seperti ini.jpeg", "l4-06-hubungkan.jpg"),
        ("Langkah 4", "7. Akan diarahkan ke browser untuk login facebook.jpeg", "l4-07-login-facebook.jpg"),
        ("Langkah 4", "13. Klik open dekstop.jpeg", "l4-13-buka-desktop.jpg"),
        ("Langkah 4", "14. Konektor sudah terhubung.jpeg", "l4-14-terhubung.jpg"),
        ("Langkah 5", "1. Buka chat baru.jpeg", "l5-01-chat-baru.jpg"),
        ("Langkah 5", "2. Pilih folder hasil ekstrak.jpeg", "l5-02-pilih-folder.jpg"),
        ("Langkah 5", "3. ketik mulai.jpeg", "l5-03-ketik-mulai.jpg"),
    ]
    for folder, asli, baru in polos:
        simpan(buka(s, folder, asli), baru)

    # 8: halaman kode verifikasi. Nama akun dan alamat bertoken diganti.
    im = buka(s, "Langkah 4", "8. Masukan kode verifikasi.jpeg")
    ganti(im, (410, 129, 620, 153), "Nama Anda • Facebook", 18, HITAM, x=416)
    ganti(im, (130, 24, 1192, 48), "https://web.facebook.com/two_step_verification/two_factor/", 18, ABU, x=136)
    simpan(im, "l4-08-kode.jpg")

    # 9: izin koneksi. Nama akun di pojok dan di "Bukan ...?" diganti.
    im = buka(s, "Langkah 4", "9. Klik Lanjutkan.jpeg")
    ganti(im, (1326, 114, 1420, 144), "Nama Anda", 17, (40, 40, 40), x=1331)
    x = ganti(im, (498, 424, 815, 450), "Bukan Nama Anda? ", 18, HITAM, x=503, bg=(255, 255, 255))
    ImageDraw.Draw(im).text((x, 437), "Login ke akun lain", font=ImageFont.truetype(FONT, 18), fill=BIRU, anchor="lm")
    simpan(im, "l4-09-lanjutkan.jpg")

    # 10-12: hanya nama akun di pojok kanan atas.
    for berkas, baru in [
        ("10. Klik lanjutkan sampai akhir.jpeg", "l4-10-halaman.jpg"),
        ("11. Klik simpan.jpeg", "l4-11-simpan.jpg"),
        ("12. Set up selesai, klik lanjut.jpeg", "l4-12-saya-mengerti.jpg"),
    ]:
        im = buka(s, "Langkah 4", berkas)
        ganti(im, (1374, 112, 1455, 136), "Nama Anda", 15, (40, 40, 40), x=1380)
        simpan(im, baru)

    # Langkah 5, hasil pemeriksaan: nama dan ID akun iklan diganti, bagian bawah dipotong.
    im = buka(s, "Langkah 5", "4. Pilih iklan, dan siap digunakan.jpeg")
    putih = (255, 255, 255)
    ganti(im, (434, 337, 612, 367), "Toko Contoh", 19, HITAM, x=438, bg=putih)
    ganti(im, (614, 337, 800, 367), "104857200123456", 19, HITAM, x=618, bg=putih)
    ganti(im, (434, 383, 612, 413), "https://tokocontoh.id", 19, BIRU, x=438, bg=putih, garis=True)
    ganti(im, (614, 383, 800, 413), "5120987654321098", 19, HITAM, x=618, bg=putih)
    ganti(im, (434, 482, 612, 512), "206914300654321", 19, HITAM, x=438, bg=putih)
    ganti(im, (614, 482, 800, 512), "206914300654321", 19, HITAM, x=618, bg=putih)
    # ID tetap disamarkan sebagian (separuh belakang), walau angkanya sudah contoh.
    for k in [(700, 337, 800, 367), (700, 383, 800, 413), (524, 482, 612, 512), (700, 482, 800, 512)]:
        samar(im, k)
    simpan(im, "l5-04-hasil.jpg", potong=(0, 0, 1600, 565))

    # Pengaturan Bisnis (Langkah 1): email dan nama orang lain diganti.
    if a.bisnis and Path(a.bisnis).exists():
        im = Image.open(a.bisnis).convert("RGB")
        bg_daftar = im.getpixel((665, 246))
        ganti(im, (468, 236, 652, 258), "Rina Pratama", 17, HITAM, x=472, bg=bg_daftar)
        bg_pilih = im.getpixel((612, 372))
        ganti(im, (468, 363, 598, 383), "nama@email.com", 13, ABU, x=472, bg=bg_pilih)
        ganti(im, (930, 227, 1060, 247), "nama@email.com", 13, BIRU_FB, x=934, bg=im.getpixel((1062, 237)))
        simpan(im, "01-pengaturan-bisnis.jpg")


if __name__ == "__main__":
    main()
