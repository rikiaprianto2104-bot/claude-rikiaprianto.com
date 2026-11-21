"""Uji API akses Panduan (kode akses sekali pakai).

Jalankan dari folder app-main:  python -m unittest tests.test_panduan_api -v
"""
import http.client
import json
import os
import sqlite3
import sys
import tempfile
import threading
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
import explorer_api  # noqa: E402
import panduan_api  # noqa: E402

RAHASIA = "r" * 64
SANDI = "sandi-uji-panjang-123"
RAHASIA_ISI = "ISI-TERKUNCI-JANGAN-BOCOR"


class UjiPanduan(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.konten = Path(cls.tmp.name) / "konten"
        cls.konten.mkdir()
        (cls.konten / "prompt.json").write_text(
            json.dumps({"judul": "Prompt", "blok": [{"t": "kode", "x": RAHASIA_ISI}]}), encoding="utf-8"
        )
        with zipfile.ZipFile(cls.konten / "sistem-iklan.zip", "w") as z:
            z.writestr("Iklan-Saya/CLAUDE.md", "# " + RAHASIA_ISI)
        cls.db_path = str(Path(cls.tmp.name) / "akses.db")
        cls.server, cls.db = panduan_api.buat_server(
            cls.db_path, str(cls.konten), "127.0.0.1", 0, RAHASIA, "pemilik", explorer_api.buat_hash(SANDI, iterasi=1000)
        )
        cls.port = cls.server.server_address[1]
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.tmp.cleanup()

    # -- util --
    def minta(self, metode, jalur, body=None, cookie=None, kepala=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        h = {"Host": f"127.0.0.1:{self.port}", **(kepala or {})}
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            h["Content-Type"] = "application/json"
        if cookie:
            h["Cookie"] = cookie
        c.request(metode, f"/api/panduan{jalur}", body=data, headers=h)
        r = c.getresponse()
        mentah = r.read()
        c.close()
        try:
            isi = json.loads(mentah.decode())
        except ValueError:
            isi = None
        return r.status, isi, r, mentah

    def cookie_dari(self, resp, nama):
        for k, v in resp.getheaders():
            if k.lower() == "set-cookie" and v.startswith(nama + "="):
                return v.split(";")[0]
        return None

    def login_admin(self):
        s, _, r, _ = self.minta("POST", "/admin/masuk", {"pengguna": "pemilik", "sandi": SANDI})
        self.assertEqual(s, 200)
        return self.cookie_dari(r, panduan_api.NAMA_COOKIE_ADMIN)

    def buat_kode(self, catatan="Budi"):
        ck = self.login_admin()
        s, isi, _, _ = self.minta("POST", "/admin/kode", {"catatan": catatan}, cookie=ck)
        self.assertEqual(s, 201, isi)
        return isi["kode"][0], ck

    # -- format kode --
    def test_format_kode_dan_normalisasi(self):
        kode = panduan_api.buat_kode_acak()
        self.assertRegex(kode, r"^PND-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$")
        self.assertEqual(panduan_api.normalkan_kode(kode.lower().replace("-", " ")), kode)
        self.assertEqual(panduan_api.normalkan_kode(kode.replace("-", "")), kode)
        self.assertEqual(panduan_api.normalkan_kode("PND-0000-1111-OOOO"), "")  # huruf/angka mirip tidak ada di alfabet
        self.assertEqual(panduan_api.normalkan_kode(""), "")
        self.assertEqual(panduan_api.normalkan_kode(None), "")

    def test_kode_unik_dan_acak(self):
        semua = {panduan_api.buat_kode_acak() for _ in range(500)}
        self.assertEqual(len(semua), 500)

    # -- terkunci tanpa kode --
    def test_isi_terkunci_tanpa_cookie(self):
        for jalur in ("/konten", "/unduh"):
            s, isi, _, mentah = self.minta("GET", jalur)
            self.assertEqual(s, 401, jalur)
            self.assertNotIn(RAHASIA_ISI.encode(), mentah)
        s, isi, _, _ = self.minta("GET", "/status")
        self.assertEqual((s, isi["terbuka"]), (200, False))

    def test_cookie_palsu_ditolak(self):
        s, _, _, _ = self.minta("GET", "/konten", cookie=f"{panduan_api.NAMA_COOKIE_AKSES}=" + "A" * 43)
        self.assertEqual(s, 401)

    # -- alur beli --
    def test_alur_lengkap_kode_sekali_pakai(self):
        kode, _ = self.buat_kode()
        s, isi, r, _ = self.minta("POST", "/tebus", {"kode": kode})
        self.assertEqual((s, isi["terbuka"]), (200, True))
        ck = self.cookie_dari(r, panduan_api.NAMA_COOKIE_AKSES)
        self.assertTrue(ck)

        s, isi, _, _ = self.minta("GET", "/konten", cookie=ck)
        self.assertEqual(s, 200)
        self.assertEqual(isi["konten"]["blok"][0]["x"], RAHASIA_ISI)

        s, _, r, mentah = self.minta("GET", "/unduh", cookie=ck)
        self.assertEqual(s, 200)
        self.assertEqual(r.getheader("Content-Type"), "application/zip")
        self.assertIn("attachment", r.getheader("Content-Disposition"))
        self.assertEqual(r.getheader("Cache-Control"), "no-store")
        with tempfile.NamedTemporaryFile(suffix=".zip", delete=False) as f:
            f.write(mentah)
        try:
            self.assertIn("Iklan-Saya/CLAUDE.md", zipfile.ZipFile(f.name).namelist())
        finally:
            os.unlink(f.name)

        s, isi, _, _ = self.minta("GET", "/status", cookie=ck)
        self.assertTrue(isi["terbuka"])

        # Kode yang sama TIDAK bisa dipakai lagi (sekali pakai).
        s, isi, _, _ = self.minta("POST", "/tebus", {"kode": kode})
        self.assertEqual((s, isi["kode"]), (403, "kode_salah"))

    def test_kode_diterima_huruf_kecil_dan_spasi(self):
        kode, _ = self.buat_kode()
        s, _, _, _ = self.minta("POST", "/tebus", {"kode": " " + kode.lower().replace("-", " ") + " "})
        self.assertEqual(s, 200)

    def test_kode_salah_tidak_membedakan_sebab(self):
        s1, i1, _, _ = self.minta("POST", "/tebus", {"kode": "PND-AAAA-BBBB-CCCC"})
        s2, i2, _, _ = self.minta("POST", "/tebus", {"kode": "asal"})
        self.assertEqual((s1, s2), (403, 403))
        self.assertEqual(i1["pesan"], i2["pesan"])

    def test_tebus_bersamaan_hanya_satu_berhasil(self):
        kode, _ = self.buat_kode()
        hasil = []

        def coba():
            hasil.append(self.minta("POST", "/tebus", {"kode": kode})[0])

        utas = [threading.Thread(target=coba) for _ in range(8)]
        [t.start() for t in utas]
        [t.join() for t in utas]
        self.assertEqual(sorted(hasil).count(200), 1, hasil)

    # -- penyimpanan --
    def test_database_tidak_menyimpan_kode_asli(self):
        kode, _ = self.buat_kode("Simpan")
        self.minta("POST", "/tebus", {"kode": kode})
        con = sqlite3.connect(self.db_path)
        dump = "\n".join(con.iterdump())
        con.close()
        self.assertNotIn(kode, dump)
        self.assertNotIn(kode.replace("-", ""), dump)

    def test_daftar_admin_tanpa_kode_asli(self):
        kode, ck = self.buat_kode("Siti")
        s, isi, _, mentah = self.minta("GET", "/admin/kode", cookie=ck)
        self.assertEqual(s, 200)
        self.assertNotIn(kode.encode(), mentah)
        baris = [d for d in isi["daftar"] if d["petunjuk"] == kode[-4:] and d["catatan"] == "Siti"]
        self.assertTrue(baris)
        self.assertEqual(baris[0]["status"], "belum dipakai")

    # -- batalkan / kedaluwarsa --
    def test_kode_dibatalkan_tidak_bisa_ditebus_dan_akses_dicabut(self):
        kode, ck = self.buat_kode("Batal")
        _, _, r, _ = self.minta("POST", "/tebus", {"kode": kode})
        cookie_pembeli = self.cookie_dari(r, panduan_api.NAMA_COOKIE_AKSES)
        _, daftar, _, _ = self.minta("GET", "/admin/kode", cookie=ck)
        id_kode = next(d["id"] for d in daftar["daftar"] if d["petunjuk"] == kode[-4:] and d["catatan"] == "Batal")
        s, _, _, _ = self.minta("POST", "/admin/batalkan", {"id": id_kode}, cookie=ck)
        self.assertEqual(s, 200)
        s, _, _, _ = self.minta("GET", "/konten", cookie=cookie_pembeli)
        self.assertEqual(s, 401)

    def test_kode_belum_dipakai_yang_dibatalkan_ditolak(self):
        kode, ck = self.buat_kode("Belum")
        _, daftar, _, _ = self.minta("GET", "/admin/kode", cookie=ck)
        id_kode = next(d["id"] for d in daftar["daftar"] if d["petunjuk"] == kode[-4:] and d["catatan"] == "Belum")
        self.minta("POST", "/admin/batalkan", {"id": id_kode}, cookie=ck)
        s, _, _, _ = self.minta("POST", "/tebus", {"kode": kode})
        self.assertEqual(s, 403)

    def test_kode_kedaluwarsa_ditolak(self):
        id_kode, kode = self.db.buat_kode("Lama", berlaku_hari=-1)
        s, _, _, _ = self.minta("POST", "/tebus", {"kode": kode})
        self.assertEqual(s, 403)

    # -- admin --
    def test_admin_butuh_login(self):
        for metode, jalur, body in (
            ("GET", "/admin/sesi", None),
            ("GET", "/admin/kode", None),
            ("POST", "/admin/kode", {"catatan": "x"}),
            ("POST", "/admin/batalkan", {"id": 1}),
        ):
            s, _, _, _ = self.minta(metode, jalur, body)
            self.assertEqual(s, 401, (metode, jalur))

    def test_login_admin_salah(self):
        s, isi, _, _ = self.minta("POST", "/admin/masuk", {"pengguna": "pemilik", "sandi": "salah"})
        self.assertEqual((s, isi["kode"]), (401, "login_salah"))

    def test_cookie_pembeli_bukan_admin(self):
        kode, _ = self.buat_kode()
        _, _, r, _ = self.minta("POST", "/tebus", {"kode": kode})
        ck = self.cookie_dari(r, panduan_api.NAMA_COOKIE_AKSES)
        s, _, _, _ = self.minta("POST", "/admin/kode", {"catatan": "x"}, cookie=ck)
        self.assertEqual(s, 401)

    def test_jumlah_kode_dibatasi(self):
        ck = self.login_admin()
        s, _, _, _ = self.minta("POST", "/admin/kode", {"jumlah": 999}, cookie=ck)
        self.assertEqual(s, 400)
        s, isi, _, _ = self.minta("POST", "/admin/kode", {"jumlah": 3, "catatan": "Paket"}, cookie=ck)
        self.assertEqual((s, len(set(isi["kode"]))), (201, 3))

    # -- keamanan cookie dan asal --
    def test_atribut_cookie_akses(self):
        kode, _ = self.buat_kode()
        _, _, r, _ = self.minta("POST", "/tebus", {"kode": kode}, kepala={"X-Forwarded-Proto": "https"})
        sc = next(v for k, v in r.getheaders() if k.lower() == "set-cookie")
        self.assertIn("HttpOnly", sc)
        self.assertIn("SameSite=Strict", sc)
        self.assertIn("Secure", sc)
        self.assertIn("Path=/api/panduan", sc)

    def test_asal_lintas_situs_ditolak(self):
        kode, _ = self.buat_kode()
        s, _, _, _ = self.minta("POST", "/tebus", {"kode": kode}, kepala={"Origin": "https://jahat.example"})
        self.assertEqual(s, 403)

    def test_pembatas_percobaan_salah(self):
        sebelum = None
        for i in range(12):
            s, _, _, _ = self.minta("POST", "/tebus", {"kode": "PND-ZZZZ-ZZZZ-ZZZ%d" % (i % 8 + 2)}, kepala={"X-Real-IP": "9.9.9.9"})
            if s == 429:
                sebelum = i
                break
        self.assertIsNotNone(sebelum, "tidak pernah dibatasi")
        self.assertLessEqual(sebelum, 9)

    def test_konten_belum_dipasang_dijawab_503(self):
        kode, _ = self.buat_kode()
        _, _, r, _ = self.minta("POST", "/tebus", {"kode": kode})
        ck = self.cookie_dari(r, panduan_api.NAMA_COOKIE_AKSES)
        asli = panduan_api.os.path.join
        sementara = self.konten / "prompt.json"
        isi = sementara.read_bytes()
        sementara.unlink()
        try:
            s, isi_j, _, _ = self.minta("GET", "/konten", cookie=ck)
            self.assertEqual((s, isi_j["kode"]), (503, "belum_dipasang"))
        finally:
            sementara.write_bytes(isi)

    def test_jawaban_selalu_no_store(self):
        _, _, r, _ = self.minta("GET", "/health")
        self.assertEqual(r.getheader("Cache-Control"), "no-store")


if __name__ == "__main__":
    unittest.main()
