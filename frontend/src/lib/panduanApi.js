/**
 * Penghubung ke API akses Panduan Claude x Meta Ads (backend/panduan_api.py).
 *
 * Isi terkunci (prompt dan berkas sistem) TIDAK ada di kode situs ini. Semuanya
 * baru dikirim server setelah kode akses sekali pakai ditebus; bukti aksesnya
 * cookie HttpOnly yang tidak bisa dibaca JavaScript maupun panel inspeksi.
 */

const AWAL = '/api/panduan';

const panggil = async (jalur, opsi = {}) => {
  try {
    const res = await fetch(`${AWAL}${jalur}`, {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json', ...(opsi.body ? { 'Content-Type': 'application/json' } : {}) },
      ...opsi,
    });
    let isi = null;
    try {
      isi = await res.json();
    } catch (_) {
      // Bukan JSON (mis. halaman galat nginx): ditangani di bawah.
    }
    if (res.ok && isi) return { ok: true, status: res.status, ...isi };
    return {
      ok: false,
      status: res.status,
      kode: (isi && isi.kode) || 'galat',
      pesan:
        (isi && isi.pesan) ||
        (res.status === 404 ? 'Layanan kode akses belum aktif di server ini.' : `Server menjawab ${res.status}.`),
    };
  } catch (_) {
    return { ok: false, status: 0, kode: 'jaringan', pesan: 'Tidak bisa menghubungi server. Periksa koneksi internet.' };
  }
};

export const urlUnduh = `${AWAL}/unduh`;

// Pembeli
export const statusAkses = () => panggil('/status');
export const tebusKode = (kode) => panggil('/tebus', { method: 'POST', body: JSON.stringify({ kode }) });
export const ambilKonten = () => panggil('/konten');
export const keluarAkses = () => panggil('/keluar', { method: 'POST', body: '{}' });

// Pengelola
export const masuk = (pengguna, sandi) =>
  panggil('/admin/masuk', { method: 'POST', body: JSON.stringify({ pengguna, sandi }) });
export const keluarAdmin = () => panggil('/admin/keluar', { method: 'POST', body: '{}' });
export const cekSesi = () => panggil('/admin/sesi');
export const buatKode = (catatan, jumlah = 1) =>
  panggil('/admin/kode', { method: 'POST', body: JSON.stringify({ catatan, jumlah }) });
export const daftarKode = () => panggil('/admin/kode');
export const batalkanKode = (id) => panggil('/admin/batalkan', { method: 'POST', body: JSON.stringify({ id }) });
