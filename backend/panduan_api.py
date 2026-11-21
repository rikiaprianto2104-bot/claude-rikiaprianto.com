"""
API akses Panduan "Claude AI x Meta Ads" (kode akses sekali pakai).

Layanan kecil berdiri sendiri: pustaka standar Python + SQLite, di belakang nginx
pada 127.0.0.1. Tugasnya hanya satu: memastikan isi TERKUNCI (bagian "Prompt
pengaturan iklan" dan berkas sistem CLAUDE.md) tidak pernah sampai ke peramban
sebelum pembeli memasukkan kode akses yang sah.

Kenapa isi terkunci tidak ada di kode situs: berkas JavaScript, HTML, dan gambar
situs bisa dibaca siapa pun lewat "inspeksi". Isi terkunci hanya hidup di server
(folder FMVD_PANDUAN_KONTEN) dan baru dikirim lewat API ini bila cookie akses sah.

Titik akhir (semua di bawah /api/panduan):
  GET  /health                 cek hidup (publik)
  POST /tebus                  {kode} -> menukar kode sekali pakai dengan cookie akses
  GET  /status                 {terbuka: bool} menurut cookie
  GET  /konten                 isi terkunci sebagai JSON (butuh cookie akses)
  GET  /unduh                  berkas zip sistem (butuh cookie akses)
  POST /keluar                 hapus cookie akses
  POST /admin/masuk            login pengelola {pengguna, sandi} -> cookie sesi
  POST /admin/keluar           hapus cookie sesi
  GET  /admin/sesi             cek login pengelola
  POST /admin/kode             buat kode baru {catatan}; kode asli hanya tampil SEKALI
  GET  /admin/kode             daftar kode + status (tanpa kode asli)
  POST /admin/batalkan         {id} batalkan kode / cabut akses yang diterbitkannya

Keamanan:
- Kode dibuat acak dari alfabet tanpa huruf mirip (12 karakter, ±59 bit), format
  PND-XXXX-XXXX-XXXX. Di database hanya tersimpan HMAC-nya (kunci dari
  FMVD_PANDUAN_RAHASIA di berkas lingkungan), jadi database bocor pun kode tidak
  bisa dibaca atau dipakai.
- Satu kode hanya bisa ditukar sekali, di dalam satu transaksi (BEGIN IMMEDIATE),
  jadi dua orang yang menukar bersamaan tidak mungkin sama-sama berhasil.
- Penukaran menghasilkan token acak 256 bit yang disimpan sebagai HMAC juga, dan
  dikirim sebagai cookie HttpOnly + SameSite=Strict (+ Secure di HTTPS) sehingga
  tidak terbaca oleh JavaScript halaman.
- Percobaan salah dibatasi per alamat IP dan secara global. Jawaban salah selalu
  sama ("tidak valid atau sudah dipakai") agar tidak membocorkan status kode.
- Semua jawaban isi terkunci memakai Cache-Control: no-store.

Login pengelola memakai pengguna dan hash sandi yang SAMA dengan API Explorer
(FMVD_ADMIN_USER dan FMVD_ADMIN_HASH), disalin saat pemasangan.

Variabel lingkungan:
  FMVD_DB                lokasi SQLite    (bawaan /var/lib/fmvd-panduan/akses.db)
  FMVD_PANDUAN_KONTEN    folder isi terkunci (bawaan /var/lib/fmvd-panduan/konten)
  FMVD_PANDUAN_RAHASIA   kunci HMAC (wajib, hex acak panjang)
  FMVD_HOST / FMVD_PORT  alamat dan port dengar (bawaan 127.0.0.1 / 8789)
  FMVD_ADMIN_USER / FMVD_ADMIN_HASH   login pengelola
"""

import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

# Pakai ulang fungsi sandi, sesi, dan pembatas laju dari API Explorer (satu sumber).
from explorer_api import (  # noqa: E402
    ALFABET_KODE,
    PembatasLaju,
    buat_token_sesi,
    cocok_hash,
    rahasia_sesi,
    token_sesi_sah,
)

AWAL = "/api/panduan"
NAMA_COOKIE_AKSES = "fmvd_panduan"
NAMA_COOKIE_ADMIN = "fmvd_sesi_panduan"
DURASI_AKSES = 365 * 24 * 3600
DURASI_SESI_ADMIN = 12 * 3600
KODE_BERLAKU_HARI = 90
MAKS_BODY = 4 * 1024
MAKS_KODE_SEKALI = 20

POLA_KODE = re.compile(r"^PND-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$")
POLA_TOKEN = re.compile(r"^[A-Za-z0-9_-]{40,64}$")
NAMA_BERKAS_UNDUH = "Sistem-Iklan-Meta-AI.zip"

SKEMA = """
CREATE TABLE IF NOT EXISTS kode (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  hash           TEXT NOT NULL UNIQUE,
  petunjuk       TEXT NOT NULL,
  catatan        TEXT NOT NULL DEFAULT '',
  dibuat_pada    TEXT NOT NULL,
  berlaku_sampai TEXT NOT NULL,
  dipakai_pada   TEXT,
  dibatalkan_pada TEXT
);
CREATE TABLE IF NOT EXISTS akses (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  hash           TEXT NOT NULL UNIQUE,
  kode_id        INTEGER NOT NULL REFERENCES kode(id),
  dibuat_pada    TEXT NOT NULL,
  berlaku_sampai TEXT NOT NULL,
  dicabut_pada   TEXT
);
"""


class GalatInput(Exception):
    def __init__(self, pesan, status=400, kode="input_salah"):
        super().__init__(pesan)
        self.pesan, self.status, self.kode = pesan, status, kode


def sekarang_iso(t=None):
    return (t or datetime.now(timezone.utc)).strftime("%Y-%m-%dT%H:%M:%SZ")


def hmac_hex(rahasia, nilai):
    return hmac.new(rahasia, nilai.encode("utf-8"), hashlib.sha256).hexdigest()


def buat_kode_acak():
    huruf = "".join(secrets.choice(ALFABET_KODE) for _ in range(12))
    return f"PND-{huruf[0:4]}-{huruf[4:8]}-{huruf[8:12]}"


def normalkan_kode(teks):
    """Terima huruf kecil, spasi, atau tanpa tanda hubung: PND-ABCD-EFGH-JKMN."""
    bersih = re.sub(r"[^A-Za-z0-9]", "", str(teks or "")).upper()
    if len(bersih) == 15 and bersih.startswith("PND"):
        bersih = bersih[3:]
    if len(bersih) != 12:
        return ""
    kode = f"PND-{bersih[0:4]}-{bersih[4:8]}-{bersih[8:12]}"
    return kode if POLA_KODE.match(kode) else ""


# --------------------------------------------------------------------------
# Database
# --------------------------------------------------------------------------
class Basisdata:
    def __init__(self, jalur, rahasia):
        self.jalur = jalur
        self.rahasia = rahasia
        os.makedirs(os.path.dirname(os.path.abspath(jalur)), exist_ok=True)
        with self._koneksi() as c:
            c.executescript(SKEMA)

    @contextmanager
    def _koneksi(self):
        c = sqlite3.connect(self.jalur, timeout=10, isolation_level=None)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA journal_mode=WAL")
        c.execute("PRAGMA synchronous=FULL")
        c.execute("PRAGMA foreign_keys=ON")
        try:
            yield c
        finally:
            c.close()

    def buat_kode(self, catatan="", berlaku_hari=KODE_BERLAKU_HARI):
        """Kembalikan (id, kode_asli). Kode asli TIDAK disimpan; hanya HMAC-nya."""
        sekarang = datetime.now(timezone.utc)
        sampai = sekarang + timedelta(days=berlaku_hari)
        for _ in range(5):
            kode = buat_kode_acak()
            try:
                with self._koneksi() as c:
                    cur = c.execute(
                        "INSERT INTO kode (hash, petunjuk, catatan, dibuat_pada, berlaku_sampai) "
                        "VALUES (?,?,?,?,?)",
                        (hmac_hex(self.rahasia, kode), kode[-4:], catatan, sekarang_iso(sekarang), sekarang_iso(sampai)),
                    )
                    return cur.lastrowid, kode
            except sqlite3.IntegrityError:
                continue
        raise RuntimeError("gagal membuat kode unik")

    def tebus(self, kode):
        """Tukar kode sekali pakai dengan token akses. None bila tidak sah."""
        h = hmac_hex(self.rahasia, kode)
        sekarang = datetime.now(timezone.utc)
        with self._koneksi() as c:
            c.execute("BEGIN IMMEDIATE")
            try:
                r = c.execute(
                    "SELECT id FROM kode WHERE hash = ? AND dipakai_pada IS NULL "
                    "AND dibatalkan_pada IS NULL AND berlaku_sampai > ?",
                    (h, sekarang_iso(sekarang)),
                ).fetchone()
                if not r:
                    c.execute("ROLLBACK")
                    return None
                token = secrets.token_urlsafe(32)
                c.execute("UPDATE kode SET dipakai_pada = ? WHERE id = ?", (sekarang_iso(sekarang), r["id"]))
                c.execute(
                    "INSERT INTO akses (hash, kode_id, dibuat_pada, berlaku_sampai) VALUES (?,?,?,?)",
                    (
                        hmac_hex(self.rahasia, token),
                        r["id"],
                        sekarang_iso(sekarang),
                        sekarang_iso(sekarang + timedelta(seconds=DURASI_AKSES)),
                    ),
                )
                c.execute("COMMIT")
                return token
            except Exception:
                c.execute("ROLLBACK")
                raise

    def akses_sah(self, token):
        if not token or not POLA_TOKEN.match(token):
            return False
        with self._koneksi() as c:
            r = c.execute(
                "SELECT a.id FROM akses a JOIN kode k ON k.id = a.kode_id "
                "WHERE a.hash = ? AND a.dicabut_pada IS NULL AND k.dibatalkan_pada IS NULL "
                "AND a.berlaku_sampai > ?",
                (hmac_hex(self.rahasia, token), sekarang_iso()),
            ).fetchone()
        return bool(r)

    def daftar(self, batas=200):
        sekarang = sekarang_iso()
        with self._koneksi() as c:
            baris = c.execute("SELECT * FROM kode ORDER BY id DESC LIMIT ?", (batas,)).fetchall()
        hasil = []
        for r in baris:
            if r["dibatalkan_pada"]:
                status = "dibatalkan"
            elif r["dipakai_pada"]:
                status = "dipakai"
            elif r["berlaku_sampai"] <= sekarang:
                status = "kedaluwarsa"
            else:
                status = "belum dipakai"
            hasil.append(
                {
                    "id": r["id"],
                    "petunjuk": r["petunjuk"],
                    "catatan": r["catatan"],
                    "status": status,
                    "dibuat_pada": r["dibuat_pada"],
                    "dipakai_pada": r["dipakai_pada"],
                    "berlaku_sampai": r["berlaku_sampai"],
                }
            )
        return hasil

    def batalkan(self, id_kode):
        sekarang = sekarang_iso()
        with self._koneksi() as c:
            c.execute("BEGIN IMMEDIATE")
            r = c.execute("SELECT id, dibatalkan_pada FROM kode WHERE id = ?", (id_kode,)).fetchone()
            if not r:
                c.execute("ROLLBACK")
                return False
            c.execute("UPDATE kode SET dibatalkan_pada = COALESCE(dibatalkan_pada, ?) WHERE id = ?", (sekarang, id_kode))
            c.execute("UPDATE akses SET dicabut_pada = COALESCE(dicabut_pada, ?) WHERE kode_id = ?", (sekarang, id_kode))
            c.execute("COMMIT")
            return True


# --------------------------------------------------------------------------
# HTTP
# --------------------------------------------------------------------------
def buat_penangan(db, konten_dir, admin_user, admin_hash):
    gagal_tebus_ip = PembatasLaju(maks=8, jendela=600)
    # Batas global longgar: cukup menahan tebakan massal (59 bit) tanpa bisa dipakai
    # orang iseng untuk mengunci semua pembeli yang sah.
    gagal_tebus_semua = PembatasLaju(maks=400, jendela=3600)
    gagal_login = PembatasLaju(maks=8, jendela=600)
    rahasia_admin = rahasia_sesi(admin_hash or "")

    class Penangan(BaseHTTPRequestHandler):
        server_version = "FMVDPanduan/1.0"
        sys_version = ""

        def log_message(self, fmt, *args):
            # Alamat dan jalur boleh dicatat; isi permintaan (kode) tidak pernah.
            sys.stderr.write("%s - %s\n" % (self.log_date_time_string(), fmt % args))

        def _ip(self):
            asal = self.client_address[0]
            if asal in ("127.0.0.1", "::1"):
                kirim = self.headers.get("X-Real-IP") or self.headers.get("X-Forwarded-For", "")
                if kirim:
                    return kirim.split(",")[0].strip()[:45]
            return asal

        def _kepala_umum(self):
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")

        def _kirim(self, status, isi, tambahan=None):
            badan = json.dumps(isi, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(badan)))
            self._kepala_umum()
            for k, v in (tambahan or {}).items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(badan)

        def _galat(self, status, pesan, kode="galat", tambahan=None):
            self._kirim(status, {"ok": False, "kode": kode, "pesan": pesan}, tambahan)

        def _cookie(self, nama):
            for bagian in self.headers.get("Cookie", "").split(";"):
                k, _, v = bagian.strip().partition("=")
                if k == nama:
                    return v
            return ""

        def _asal_sah(self):
            asal = self.headers.get("Origin")
            if not asal:
                return True
            return urlsplit(asal).netloc == self.headers.get("Host", "")

        def _set_cookie(self, nama, nilai, umur):
            aman = "; Secure" if self.headers.get("X-Forwarded-Proto") == "https" else ""
            return {"Set-Cookie": f"{nama}={nilai}; Path={AWAL}; Max-Age={umur}; HttpOnly; SameSite=Strict{aman}"}

        def _baca_json(self):
            try:
                panjang = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                raise GalatInput("Panjang data tidak valid.", 411)
            if panjang <= 0 or panjang > MAKS_BODY:
                raise GalatInput("Ukuran data tidak valid.", 413)
            try:
                return json.loads(self.rfile.read(panjang).decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                raise GalatInput("Data bukan JSON yang valid.")

        def _rute(self):
            return urlsplit(self.path).path.rstrip("/") or "/"

        # -- akses pembeli --
        def _punya_akses(self):
            return db.akses_sah(self._cookie(NAMA_COOKIE_AKSES))

        def _wajib_akses(self):
            if self._punya_akses():
                return True
            self._galat(401, "Isi ini terkunci. Masukkan kode akses.", "terkunci")
            return False

        def _tebus(self):
            ip = self._ip()
            if gagal_tebus_ip.penuh(ip) or gagal_tebus_semua.penuh("*"):
                return self._galat(429, "Terlalu banyak percobaan. Coba lagi nanti.", "terlalu_sering")
            body = self._baca_json()
            kode = normalkan_kode(body.get("kode") if isinstance(body, dict) else "")
            token = db.tebus(kode) if kode else None
            if not token:
                gagal_tebus_ip.catat(ip)
                gagal_tebus_semua.catat("*")
                return self._galat(403, "Kode tidak valid atau sudah dipakai.", "kode_salah")
            gagal_tebus_ip.reset(ip)
            return self._kirim(200, {"ok": True, "terbuka": True}, self._set_cookie(NAMA_COOKIE_AKSES, token, DURASI_AKSES))

        def _konten_json(self):
            jalur = os.path.join(konten_dir, "prompt.json")
            try:
                with open(jalur, "rb") as f:
                    isi = json.loads(f.read().decode("utf-8"))
            except (OSError, ValueError):
                return self._galat(503, "Isi belum dipasang di server.", "belum_dipasang")
            return self._kirim(200, {"ok": True, "konten": isi})

        def _unduh(self):
            jalur = os.path.join(konten_dir, "sistem-iklan.zip")
            try:
                with open(jalur, "rb") as f:
                    data = f.read()
            except OSError:
                return self._galat(503, "Berkas belum dipasang di server.", "belum_dipasang")
            self.send_response(200)
            self.send_header("Content-Type", "application/zip")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Content-Disposition", f'attachment; filename="{NAMA_BERKAS_UNDUH}"')
            self._kepala_umum()
            self.end_headers()
            self.wfile.write(data)

        # -- admin --
        def _cocok_login(self, pengguna, sandi):
            benar_user = hmac.compare_digest(str(pengguna).encode("utf-8"), admin_user.encode("utf-8"))
            benar_sandi = cocok_hash(str(sandi), admin_hash)  # selalu dihitung
            return benar_user and benar_sandi

        def _masuk(self):
            ip = self._ip()
            if gagal_login.penuh(ip):
                return self._galat(429, "Terlalu banyak percobaan login. Coba lagi nanti.", "terlalu_sering")
            if not admin_user or not admin_hash:
                return self._galat(503, "Login admin belum disetel di server.", "belum_disetel")
            body = self._baca_json()
            if not isinstance(body, dict) or not self._cocok_login(body.get("pengguna", ""), body.get("sandi", "")):
                gagal_login.catat(ip)
                return self._galat(401, "Nama pengguna atau kata sandi salah.", "login_salah")
            gagal_login.reset(ip)
            token = buat_token_sesi(rahasia_admin, admin_user, time.time() + DURASI_SESI_ADMIN)
            return self._kirim(200, {"ok": True}, self._set_cookie(NAMA_COOKIE_ADMIN, token, DURASI_SESI_ADMIN))

        def _admin(self):
            ip = self._ip()
            if gagal_login.penuh(ip):
                self._galat(429, "Terlalu banyak percobaan login. Coba lagi nanti.", "terlalu_sering")
                return False
            if not admin_user or not admin_hash:
                self._galat(503, "Login admin belum disetel di server.", "belum_disetel")
                return False
            token = self._cookie(NAMA_COOKIE_ADMIN)
            if token and token_sesi_sah(rahasia_admin, token, admin_user):
                return True
            self._galat(401, "Perlu login admin.", "perlu_login")
            return False

        # -- metode --
        def do_GET(self):
            try:
                rute = self._rute()
                if rute == f"{AWAL}/health":
                    return self._kirim(200, {"ok": True})
                if rute == f"{AWAL}/status":
                    return self._kirim(200, {"ok": True, "terbuka": self._punya_akses()})
                if rute == f"{AWAL}/konten":
                    return self._konten_json() if self._wajib_akses() else None
                if rute == f"{AWAL}/unduh":
                    return self._unduh() if self._wajib_akses() else None
                if rute == f"{AWAL}/admin/sesi":
                    return self._kirim(200, {"ok": True}) if self._admin() else None
                if rute == f"{AWAL}/admin/kode":
                    return self._kirim(200, {"ok": True, "daftar": db.daftar()}) if self._admin() else None
                return self._galat(404, "Tidak ditemukan.", "tidak_ada")
            except Exception as e:  # noqa: BLE001
                sys.stderr.write(f"GALAT GET {self.path}: {e!r}\n")
                return self._galat(500, "Terjadi kesalahan di server.", "galat_server")

        def do_POST(self):
            try:
                rute = self._rute()
                if not self._asal_sah():
                    return self._galat(403, "Permintaan ditolak (asal tidak cocok).", "asal_salah")
                if rute == f"{AWAL}/tebus":
                    return self._tebus()
                if rute == f"{AWAL}/keluar":
                    return self._kirim(200, {"ok": True}, self._set_cookie(NAMA_COOKIE_AKSES, "", 0))
                if rute == f"{AWAL}/admin/masuk":
                    return self._masuk()
                if rute == f"{AWAL}/admin/keluar":
                    return self._kirim(200, {"ok": True}, self._set_cookie(NAMA_COOKIE_ADMIN, "", 0))
                if rute == f"{AWAL}/admin/kode":
                    if not self._admin():
                        return
                    body = self._baca_json()
                    body = body if isinstance(body, dict) else {}
                    catatan = re.sub(r"\s+", " ", str(body.get("catatan") or "")).strip()[:80]
                    try:
                        jumlah = int(body.get("jumlah") or 1)
                    except (TypeError, ValueError):
                        raise GalatInput("Jumlah tidak valid.")
                    if not 1 <= jumlah <= MAKS_KODE_SEKALI:
                        raise GalatInput(f"Jumlah kode harus 1 sampai {MAKS_KODE_SEKALI}.")
                    hasil = [db.buat_kode(catatan)[1] for _ in range(jumlah)]
                    # Kode asli hanya ada di jawaban ini; tidak ada jalan membacanya lagi.
                    return self._kirim(201, {"ok": True, "kode": hasil, "catatan": catatan})
                if rute == f"{AWAL}/admin/batalkan":
                    if not self._admin():
                        return
                    body = self._baca_json()
                    try:
                        id_kode = int(body.get("id")) if isinstance(body, dict) else 0
                    except (TypeError, ValueError):
                        raise GalatInput("ID tidak valid.")
                    if not db.batalkan(id_kode):
                        return self._galat(404, "Kode tidak ditemukan.", "tidak_ada")
                    return self._kirim(200, {"ok": True})
                return self._galat(404, "Tidak ditemukan.", "tidak_ada")
            except GalatInput as e:
                return self._galat(e.status, e.pesan, e.kode)
            except Exception as e:  # noqa: BLE001
                sys.stderr.write(f"GALAT POST {self.path}: {e!r}\n")
                return self._galat(500, "Terjadi kesalahan di server.", "galat_server")

    return Penangan


def buat_server(jalur_db, konten_dir, host, port, rahasia, admin_user, admin_hash):
    db = Basisdata(jalur_db, rahasia.encode("utf-8") if isinstance(rahasia, str) else rahasia)
    server = ThreadingHTTPServer((host, port), buat_penangan(db, konten_dir, admin_user, admin_hash))
    server.daemon_threads = True
    return server, db


def main():
    jalur = os.environ.get("FMVD_DB", "/var/lib/fmvd-panduan/akses.db")
    konten = os.environ.get("FMVD_PANDUAN_KONTEN", "/var/lib/fmvd-panduan/konten")
    host = os.environ.get("FMVD_HOST", "127.0.0.1")
    port = int(os.environ.get("FMVD_PORT", "8789"))
    rahasia = os.environ.get("FMVD_PANDUAN_RAHASIA", "")
    user = os.environ.get("FMVD_ADMIN_USER", "")
    hash_ = os.environ.get("FMVD_ADMIN_HASH", "")
    if len(rahasia) < 32:
        sys.stderr.write("GALAT: FMVD_PANDUAN_RAHASIA belum disetel (minimal 32 karakter). Layanan tidak dijalankan.\n")
        sys.exit(2)
    if not user or not hash_:
        sys.stderr.write("PERINGATAN: FMVD_ADMIN_USER/FMVD_ADMIN_HASH belum disetel; login admin ditolak.\n")
    server, _ = buat_server(jalur, konten, host, port, rahasia, user, hash_)
    sys.stderr.write(f"API Panduan siap di http://{host}:{port} (db: {jalur})\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
