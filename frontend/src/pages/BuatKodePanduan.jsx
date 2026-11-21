import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Loader2, LogOut, Plus, RefreshCw, Eye, EyeOff, Ban, AlertTriangle } from 'lucide-react';
import { cekSesi, masuk, keluarAdmin, buatKode, daftarKode, batalkanKode } from '../lib/panduanApi';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

const TAUTAN = 'https://rikiaprianto.com/blog/integrasi-claude-ai-meta-ads-facebook-ads';

const pesanBalasan = (kode) =>
  `Terima kasih, pembayaran sudah saya terima.\n\nKode akses Anda: ${kode}\n\nBuka ${TAUTAN}#unduh lalu masukkan kode di kotak "Kode akses dari WhatsApp". Kode hanya bisa dipakai sekali dan terkunci ke satu peramban, jadi buka dari komputer yang akan Anda pakai.`;

const masukkan =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-[#0d9eff] focus:outline-none dark:border-white/15 dark:bg-[#0b1220] dark:text-white';

const waktu = (iso) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const Salin = ({ teks, label }) => {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(teks);
          setOk(true);
          setTimeout(() => setOk(false), 2000);
        } catch (_) {
          // Papan klip ditolak: kode tetap terlihat di layar.
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-[#0d9eff] hover:text-white dark:bg-white/10 dark:text-slate-200"
    >
      {ok ? <Check size={14} /> : <Copy size={14} />}
      {ok ? 'Tersalin' : label}
    </button>
  );
};

const warnaStatus = {
  'belum dipakai': 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  dipakai: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  dibatalkan: 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300',
  kedaluwarsa: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
};

const BuatKodePanduan = () => {
  const [sesi, setSesi] = useState('memeriksa'); // memeriksa | login | siap | galat
  const [pesanSesi, setPesanSesi] = useState('');
  const [login, setLogin] = useState({ pengguna: '', sandi: '', tampil: false, status: 'diam', pesan: '' });
  const [catatan, setCatatan] = useState('');
  const [buat, setBuat] = useState({ status: 'diam', pesan: '' });
  const [baru, setBaru] = useState([]); // kode asli: hanya ada di memori halaman ini
  const [daftar, setDaftar] = useState([]);

  useDocumentMeta({
    title: 'Kode Akses Panduan | internal',
    description: 'Halaman internal untuk membuat kode akses sekali pakai Panduan Claude x Meta Ads.',
  });

  // Halaman internal: jangan diindeks mesin pencari.
  useEffect(() => {
    let meta = document.head.querySelector('meta[name="robots"]');
    const dibuat = !meta;
    const awal = meta ? meta.getAttribute('content') : null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'noindex, nofollow');
    return () => {
      if (dibuat) meta.remove();
      else meta.setAttribute('content', awal);
    };
  }, []);

  const muatDaftar = useCallback(async () => {
    const r = await daftarKode();
    if (r.ok) setDaftar(r.daftar);
  }, []);

  const periksa = useCallback(async () => {
    setSesi('memeriksa');
    const r = await cekSesi();
    if (r.ok) {
      setSesi('siap');
      muatDaftar();
    } else if (r.status === 401 || r.status === 429) {
      setSesi('login');
      setPesanSesi(r.status === 429 ? r.pesan : '');
    } else {
      setSesi('galat');
      setPesanSesi(r.pesan);
    }
  }, [muatDaftar]);

  useEffect(() => {
    periksa();
  }, [periksa]);

  const kirimLogin = async (e) => {
    e.preventDefault();
    if (login.status === 'kirim') return;
    setLogin((l) => ({ ...l, status: 'kirim', pesan: '' }));
    const r = await masuk(login.pengguna.trim(), login.sandi);
    if (r.ok) {
      setLogin({ pengguna: login.pengguna, sandi: '', tampil: false, status: 'diam', pesan: '' });
      periksa();
    } else {
      setLogin((l) => ({ ...l, sandi: '', status: 'gagal', pesan: r.pesan || 'Gagal masuk.' }));
    }
  };

  const buatBaru = async (e) => {
    e.preventDefault();
    if (buat.status === 'kirim') return;
    setBuat({ status: 'kirim', pesan: '' });
    const r = await buatKode(catatan.trim(), 1);
    if (r.ok) {
      setBaru((b) => [{ kode: r.kode[0], catatan: r.catatan }, ...b]);
      setCatatan('');
      setBuat({ status: 'diam', pesan: '' });
      muatDaftar();
    } else {
      if (r.status === 401) setSesi('login');
      setBuat({ status: 'gagal', pesan: r.pesan });
    }
  };

  const batalkan = async (id) => {
    if (!window.confirm('Batalkan kode ini? Pembeli yang sudah memakainya juga kehilangan akses.')) return;
    const r = await batalkanKode(id);
    if (r.ok) muatDaftar();
    else window.alert(r.pesan);
  };

  const keluar = async () => {
    await keluarAdmin();
    setBaru([]);
    setSesi('login');
  };

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Kode akses Panduan Claude x Meta Ads</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Buat satu kode per pembeli setelah pembayaran Rp29.000 dicek. Tiap kode sekali pakai dan tidak bisa dilihat lagi
        setelah halaman ini ditutup.
      </p>

      {sesi === 'memeriksa' && (
        <p className="mt-8 flex items-center gap-2 text-slate-500">
          <Loader2 size={18} className="animate-spin" /> Memeriksa sesi...
        </p>
      )}

      {sesi === 'galat' && (
        <p className="mt-8 flex items-start gap-2 text-red-600">
          <AlertTriangle size={18} className="mt-0.5" /> {pesanSesi}
        </p>
      )}

      {sesi === 'login' && (
        <form onSubmit={kirimLogin} className="mt-8 space-y-4 rounded-2xl border border-slate-200 p-6 dark:border-white/10">
          <p className="text-sm text-slate-500">Masuk dengan akun pengelola yang sama dengan halaman invoice Explorer.</p>
          {pesanSesi && <p className="text-sm text-amber-600">{pesanSesi}</p>}
          <input
            className={masukkan}
            placeholder="Nama pengguna"
            autoComplete="username"
            value={login.pengguna}
            onChange={(e) => setLogin({ ...login, pengguna: e.target.value })}
          />
          <div className="relative">
            <input
              className={masukkan}
              type={login.tampil ? 'text' : 'password'}
              placeholder="Kata sandi"
              autoComplete="current-password"
              value={login.sandi}
              onChange={(e) => setLogin({ ...login, sandi: e.target.value })}
            />
            <button
              type="button"
              aria-label={login.tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              onClick={() => setLogin({ ...login, tampil: !login.tampil })}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            >
              {login.tampil ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {login.pesan && <p role="alert" className="text-sm text-red-600">{login.pesan}</p>}
          <button
            type="submit"
            disabled={login.status === 'kirim' || !login.pengguna || !login.sandi}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0d9eff] px-6 py-2.5 font-semibold text-white disabled:opacity-60"
          >
            {login.status === 'kirim' ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
            Masuk
          </button>
        </form>
      )}

      {sesi === 'siap' && (
        <>
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={keluar}
              className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              <LogOut size={15} /> Keluar
            </button>
          </div>

          <form onSubmit={buatBaru} className="mt-2 rounded-2xl border border-slate-200 p-6 dark:border-white/10">
            <label htmlFor="catatan" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
              Untuk siapa kode ini? (catatan, opsional)
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="catatan"
                className={masukkan}
                placeholder="mis. Budi - transfer BCA 21 Nov"
                maxLength={80}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />
              <button
                type="submit"
                disabled={buat.status === 'kirim'}
                className="inline-flex flex-shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0d9eff] px-6 py-2.5 font-semibold text-white disabled:opacity-60"
              >
                {buat.status === 'kirim' ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                Buat kode
              </button>
            </div>
            {buat.status === 'gagal' && <p role="alert" className="mt-2 text-sm text-red-600">{buat.pesan}</p>}
          </form>

          {baru.length > 0 && (
            <div className="mt-6 space-y-4">
              <p className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-300">
                <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
                Kode asli hanya tampil di sini. Server hanya menyimpan sidik jarinya, jadi tidak bisa ditampilkan lagi.
                Salin dan kirim sekarang.
              </p>
              {baru.map((b) => (
                <div key={b.kode} className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  {b.catatan && <p className="text-xs text-slate-500">{b.catatan}</p>}
                  <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-slate-900 dark:text-white">{b.kode}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Salin teks={b.kode} label="Salin kode" />
                    <Salin teks={pesanBalasan(b.kode)} label="Salin balasan WhatsApp" />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-10 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Riwayat kode</h2>
            <button
              type="button"
              onClick={muatDaftar}
              className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0d9eff]"
            >
              <RefreshCw size={14} /> Muat ulang
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 dark:divide-white/5 dark:border-white/10">
            {daftar.length === 0 && <p className="px-4 py-6 text-sm text-slate-500">Belum ada kode.</p>}
            {daftar.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-mono text-slate-800 dark:text-slate-100">…{d.petunjuk}</p>
                  <p className="truncate text-xs text-slate-500">{d.catatan || 'tanpa catatan'}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right text-xs text-slate-500">
                    <p>dibuat {waktu(d.dibuat_pada)}</p>
                    {d.dipakai_pada && <p>dipakai {waktu(d.dipakai_pada)}</p>}
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${warnaStatus[d.status] || ''}`}>
                    {d.status}
                  </span>
                  {d.status !== 'dibatalkan' && (
                    <button
                      type="button"
                      onClick={() => batalkan(d.id)}
                      aria-label="Batalkan kode"
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Ban size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default BuatKodePanduan;
