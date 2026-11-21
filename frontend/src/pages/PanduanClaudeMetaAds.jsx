import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  ChevronLeft,
  Check,
  Copy,
  Download,
  Lock,
  Unlock,
  KeyRound,
  MessageCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Sparkles,
  ShieldCheck,
  LifeBuoy,
} from 'lucide-react';
import { panduanMetaAds as P, rupiahPanduan } from '../data/panduanMetaAds';
import { statusAkses, tebusKode, ambilKonten, keluarAkses, urlUnduh } from '../lib/panduanApi';
import { trackPixel } from '../lib/metaPixel';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

// ---------------------------------------------------------------- akses
/**
 * Status akses pembeli. Yang dipegang di sini hanya "terbuka atau belum" dan isi
 * prompt yang SUDAH dikirim server; buktinya cookie HttpOnly di peramban.
 */
const useAkses = () => {
  const [state, setState] = useState({ status: 'memeriksa', konten: null, galat: '' });

  const muatKonten = useCallback(async () => {
    const r = await ambilKonten();
    if (r.ok) setState({ status: 'terbuka', konten: r.konten, galat: '' });
    else if (r.status === 401) setState({ status: 'terkunci', konten: null, galat: '' });
    else setState({ status: 'terbuka', konten: null, galat: r.pesan });
  }, []);

  useEffect(() => {
    let hidup = true;
    (async () => {
      const r = await statusAkses();
      if (!hidup) return;
      if (r.ok && r.terbuka) muatKonten();
      else setState({ status: 'terkunci', konten: null, galat: r.ok ? '' : r.pesan });
    })();
    return () => {
      hidup = false;
    };
  }, [muatKonten]);

  const tebus = useCallback(
    async (kode) => {
      const r = await tebusKode(kode);
      if (r.ok) await muatKonten();
      return r;
    },
    [muatKonten]
  );

  const keluar = useCallback(async () => {
    await keluarAkses();
    setState({ status: 'terkunci', konten: null, galat: '' });
  }, []);

  return { ...state, tebus, keluar };
};

// ---------------------------------------------------------------- bagian kecil
const SalinTombol = ({ teks, label = 'Salin', kelas = '' }) => {
  const [ok, setOk] = useState(false);
  const salin = async () => {
    try {
      await navigator.clipboard.writeText(teks);
      setOk(true);
      setTimeout(() => setOk(false), 2000);
    } catch (_) {
      // Peramban menolak akses papan klip: pengguna tetap bisa menyalin manual.
    }
  };
  return (
    <button
      type="button"
      onClick={salin}
      className={`inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0d9eff] dark:text-slate-300 ${kelas}`}
    >
      {ok ? <Check size={14} /> : <Copy size={14} />}
      {ok ? 'Tersalin' : label}
    </button>
  );
};

const BlokKode = ({ teks, judul = 'Salin' }) => (
  <div className="my-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.04]">
    <div className="flex items-center justify-between border-b border-slate-200 bg-white/60 px-5 py-2.5 dark:border-white/10 dark:bg-white/[0.02]">
      <span className="text-xs font-semibold uppercase tracking-wider text-[#0d9eff]">{judul}</span>
      <SalinTombol teks={teks} />
    </div>
    <pre className="overflow-x-auto whitespace-pre-wrap px-5 py-4 font-mono text-[14px] leading-[1.7] text-slate-700 dark:text-slate-200">
      {teks}
    </pre>
  </div>
);

const Gambar = ({ src, alt }) => (
  <figure className="mt-4">
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="w-full rounded-xl border border-slate-200 shadow-sm dark:border-white/10"
    />
  </figure>
);

const Selesai = ({ children }) => (
  <p className="mt-5 flex items-start gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-[15px] text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
    <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0" />
    <span>
      <strong>Selesai kalau:</strong> {children}
    </span>
  </p>
);

const JudulLangkah = ({ nomor, id, children }) => (
  <h2
    id={id}
    className="mt-14 flex scroll-mt-24 items-center gap-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl"
  >
    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#0d9eff] text-base font-bold text-white">
      {nomor}
    </span>
    {children}
  </h2>
);

const SubLangkah = ({ nomor, item }) => (
  <div className="mt-8">
    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
      <span className="mr-2 text-[#0d9eff]">{nomor}</span>
      {item.judul}
    </h3>
    <p className="mt-2 leading-relaxed text-slate-600 dark:text-slate-300">{item.teks}</p>
    {item.kode && (
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
        <code className="break-all font-mono text-[15px] text-slate-800 dark:text-slate-100">{item.kode}</code>
        <SalinTombol teks={item.kode} />
      </div>
    )}
    <Gambar src={item.src} alt={item.alt} />
  </div>
);

// ---------------------------------------------------------------- kotak berbayar
const kodeRapi = (v) => v.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);

const KotakKode = ({ akses, kelas = '' }) => {
  const [kode, setKode] = useState('');
  const [kirim, setKirim] = useState({ status: 'diam', pesan: '' });

  const submit = async (e) => {
    e.preventDefault();
    if (kirim.status === 'kirim' || !kode.trim()) return;
    setKirim({ status: 'kirim', pesan: '' });
    const r = await akses.tebus(kode);
    if (r.ok) {
      setKode('');
      setKirim({ status: 'diam', pesan: '' });
      trackPixel('CompleteRegistration', { content_name: 'Panduan Claude Meta Ads' });
    } else {
      setKirim({ status: 'gagal', pesan: r.pesan });
    }
  };

  return (
    <form onSubmit={submit} className={kelas} noValidate>
      <label htmlFor="kode-akses" className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
        Kode akses dari WhatsApp
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id="kode-akses"
          value={kode}
          onChange={(e) => setKode(kodeRapi(e.target.value))}
          placeholder="PND-XXXX-XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          className="w-full flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono tracking-wider text-slate-900 placeholder:text-slate-400 focus:border-[#0d9eff] focus:outline-none dark:border-white/15 dark:bg-[#0b1220] dark:text-white"
        />
        <button
          type="submit"
          disabled={kirim.status === 'kirim' || !kode.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0d9eff] px-6 py-3 font-semibold text-white transition-colors hover:bg-[#0a8de5] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {kirim.status === 'kirim' ? <Loader2 size={18} className="animate-spin" /> : <KeyRound size={18} />}
          Buka
        </button>
      </div>
      {kirim.status === 'gagal' && (
        <p role="alert" className="mt-2 flex items-start gap-2 text-sm text-red-600 dark:text-red-400">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          {kirim.pesan}
        </p>
      )}
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        Satu kode hanya bisa dipakai sekali dan terkunci ke peramban ini. Jangan dibagikan sebelum dipakai.
      </p>
    </form>
  );
};

const KotakBerkas = ({ akses }) => {
  const [nama, setNama] = useState('');
  const terbuka = akses.status === 'terbuka';

  const pesanWa = useMemo(() => {
    const n = nama.trim();
    return `Halo Kak Riki, saya${n ? ` ${n}` : ''} sudah transfer ${rupiahPanduan(P.harga)} untuk Panduan Claude AI x Meta Ads (berkas sistem + prompt). Bukti transfer saya lampirkan di chat ini. Mohon dikirimkan kode aksesnya.`;
  }, [nama]);
  const tautanWa = `https://wa.me/${P.whatsapp.nomor}?text=${encodeURIComponent(pesanWa)}`;

  const klikWa = () =>
    trackPixel('Contact', { content_name: 'Panduan Claude Meta Ads', content_category: 'bukti_transfer' });

  if (terbuka) {
    return (
      <div
        id="unduh"
        className="mt-8 scroll-mt-24 rounded-2xl border border-emerald-300 bg-emerald-50 p-6 dark:border-emerald-500/30 dark:bg-emerald-500/10"
      >
        <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
          <Unlock size={16} /> Akses terbuka
        </p>
        <h3 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
          Berkas sistem: CLAUDE.md + folder materi
        </h3>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Unduh, ekstrak, lalu lanjut ke langkah 4.1 di bawah. Prompt pengaturan iklan sudah terbuka di bagian setelah
          langkah 4.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a
            href={urlUnduh}
            download
            className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-6 py-3 font-bold text-white transition-colors hover:bg-emerald-700"
          >
            <Download size={18} /> Download file sistem (.zip)
          </a>
          <button
            type="button"
            onClick={akses.keluar}
            className="text-xs text-slate-500 underline-offset-2 hover:underline dark:text-slate-400"
          >
            Kunci lagi di peramban ini
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      id="unduh"
      className="mt-8 scroll-mt-24 overflow-hidden rounded-2xl border border-[#0d9eff]/30 bg-white shadow-sm dark:border-[#0d9eff]/30 dark:bg-white/[0.03]"
    >
      <div className="flex items-center gap-3 border-b border-[#0d9eff]/20 bg-[#eaf6ff] px-6 py-4 dark:bg-[#0d9eff]/10">
        <Lock size={20} className="text-[#0d9eff]" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#0d9eff]">Berkas berbayar</p>
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Download file sistem + prompt pengaturan iklan · {rupiahPanduan(P.harga)}
          </h3>
        </div>
      </div>

      <div className="space-y-7 p-6">
        <p className="text-slate-600 dark:text-slate-300">
          Berisi <strong>CLAUDE.md</strong> (otak sistem yang membuat Claude bekerja bertahap dan selalu minta
          persetujuan) dan folder <strong>materi</strong>, plus <strong>prompt pengaturan iklan</strong> siap salin di
          bagian setelah langkah 4. Satu kali bayar, tanpa langganan.
        </p>

        <ol className="space-y-7">
          <li>
            <p className="font-semibold text-slate-900 dark:text-white">
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0d9eff] text-xs text-white">
                1
              </span>
              Transfer {rupiahPanduan(P.harga)}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {P.rekening.bank} · a.n. {P.rekening.atasNama}
                </p>
                <p className="font-mono text-xl font-bold tracking-wider text-slate-900 dark:text-white">
                  {P.rekening.nomor}
                </p>
              </div>
              <SalinTombol teks={P.rekening.nomor} label="Salin no. rekening" />
            </div>
          </li>

          <li>
            <p className="font-semibold text-slate-900 dark:text-white">
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0d9eff] text-xs text-white">
                2
              </span>
              Kirim bukti transfer lewat WhatsApp
            </p>
            <label htmlFor="nama-pembeli" className="mt-3 block text-sm text-slate-600 dark:text-slate-300">
              Nama Anda (supaya mudah dicocokkan)
            </label>
            <input
              id="nama-pembeli"
              value={nama}
              onChange={(e) => setNama(e.target.value.slice(0, 60))}
              placeholder="Nama sesuai rekening pengirim"
              autoComplete="name"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 placeholder:text-slate-400 focus:border-[#0d9eff] focus:outline-none dark:border-white/15 dark:bg-[#0b1220] dark:text-white"
            />
            <a
              href={tautanWa}
              target="_blank"
              rel="noopener noreferrer"
              onClick={klikWa}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#25d366] px-6 py-3 font-bold text-white transition-colors hover:bg-[#1fb857]"
            >
              <MessageCircle size={18} /> Kirim bukti transfer ke WhatsApp
            </a>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              WhatsApp terbuka dengan pesan siap kirim ke {P.whatsapp.tampil}. Lampirkan foto bukti transfer, lalu kirim.
              Kode akses dibalas setelah pembayaran dicek.
            </p>
          </li>

          <li>
            <p className="font-semibold text-slate-900 dark:text-white">
              <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0d9eff] text-xs text-white">
                3
              </span>
              Masukkan kode akses, lalu download
            </p>
            {akses.status === 'memeriksa' ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                <Loader2 size={16} className="animate-spin" /> Memeriksa akses...
              </p>
            ) : (
              <KotakKode akses={akses} kelas="mt-3" />
            )}
            {akses.galat && <p className="mt-2 text-xs text-amber-600">{akses.galat}</p>}
          </li>
        </ol>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- prompt terkunci
const Tabel = ({ kepala, baris }) => (
  <div className="my-5 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
    <table className="w-full text-left text-sm">
      <thead className="bg-slate-50 dark:bg-white/[0.04]">
        <tr>
          {kepala.map((k, i) => (
            <th key={i} className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
              {k}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {baris.map((b, i) => (
          <tr key={i} className="border-t border-slate-100 dark:border-white/5">
            {b.map((sel, j) => (
              <td key={j} className="px-4 py-2.5 align-top text-slate-700 dark:text-slate-300">
                {sel.startsWith('`') && sel.endsWith('`') ? (
                  <span className="flex items-start justify-between gap-2">
                    <code className="font-mono text-[13px]">{sel.slice(1, -1)}</code>
                    <SalinTombol teks={sel.slice(1, -1)} label="" />
                  </span>
                ) : (
                  sel
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const BagianPrompt = ({ akses }) => {
  const terbuka = akses.status === 'terbuka';
  return (
    <section aria-labelledby="prompt" className="mt-14">
      <h2
        id="prompt"
        className="flex scroll-mt-24 items-center gap-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl"
      >
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-amber-400 text-amber-900">
          <Sparkles size={18} />
        </span>
        Prompt pengaturan iklan (salin, isi, tempel)
      </h2>

      {terbuka && akses.konten ? (
        <div className="mt-4">
          {akses.konten.blok.map((b, i) => {
            if (b.t === 'kode') return <BlokKode key={i} teks={b.x} judul="Salin lalu isi bagian [ ... ]" />;
            if (b.t === 'h')
              return (
                <h3 key={i} className="mt-8 text-lg font-bold text-slate-900 dark:text-white">
                  {b.x}
                </h3>
              );
            if (b.t === 'tabel') return <Tabel key={i} kepala={b.kepala} baris={b.baris} />;
            return (
              <p key={i} className="mt-3 leading-relaxed text-slate-600 dark:text-slate-300">
                {b.x}
              </p>
            );
          })}
        </div>
      ) : terbuka ? (
        <p className="mt-4 text-sm text-amber-600">{akses.galat || 'Isi belum bisa dimuat. Muat ulang halaman.'}</p>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center dark:border-white/15 dark:bg-white/[0.03]">
          <Lock size={28} className="mx-auto text-slate-400" />
          <p className="mt-3 font-semibold text-slate-900 dark:text-white">Bagian ini terkunci</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Prompt siap tempel untuk mengatur iklan sekali jalan, beserta contoh terisi dan perintah untuk sesudah iklan
            berjalan. Terbuka otomatis setelah Anda memasukkan kode akses.
          </p>
          <div className="mx-auto mt-5 max-w-md text-left">
            {akses.status === 'memeriksa' ? null : <KotakKode akses={akses} />}
            <p className="mt-3 text-center text-xs text-slate-500">
              Belum punya kode?{' '}
              <a href="#unduh" className="font-semibold text-[#0d9eff] hover:underline">
                Lihat cara mendapatkannya di Langkah 4
              </a>
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

// ---------------------------------------------------------------- halaman
const PanduanClaudeMetaAds = () => {
  const akses = useAkses();
  const L4 = P.langkah4;

  const jsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: P.judul,
      description: P.ringkasan,
      image: [`https://rikiaprianto.com${P.cover}`],
      datePublished: '2026-11-21',
      dateModified: '2026-11-21',
      author: { '@type': 'Person', name: 'Riki Aprianto', url: 'https://rikiaprianto.com' },
      mainEntityOfPage: P.canonical,
    }),
    []
  );

  useDocumentMeta({
    title: P.judulMeta,
    description: P.ringkasan,
    keywords: P.kataKunci,
    image: `https://rikiaprianto.com${P.cover}`,
    url: P.canonical,
    type: 'article',
    jsonLd,
  });

  // Satu halaman = satu kanonik; dipasang manual karena hook meta tidak mengurusnya.
  useEffect(() => {
    let tag = document.head.querySelector('link[rel="canonical"]');
    const dibuat = !tag;
    const awal = tag ? tag.getAttribute('href') : null;
    if (!tag) {
      tag = document.createElement('link');
      tag.setAttribute('rel', 'canonical');
      document.head.appendChild(tag);
    }
    tag.setAttribute('href', P.canonical);
    return () => {
      if (dibuat) tag.remove();
      else tag.setAttribute('href', awal);
    };
  }, []);

  return (
    <article className="mx-auto max-w-3xl px-6 pb-24 pt-12 lg:px-8">
      <Link
        to="/blog"
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-[#0d9eff] dark:text-slate-400"
      >
        <ChevronLeft size={16} /> Semua artikel
      </Link>

      <header className="mt-6">
        <span className="inline-block rounded-full bg-[#eaf6ff] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#0d9eff] dark:bg-[#0d9eff]/10">
          AI &amp; Meta Ads
        </span>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white md:text-4xl">
          {P.judul}
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Calendar size={14} /> 21 November 2026
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock size={14} /> 8 menit baca
          </span>
        </div>
      </header>

      <img
        src={P.cover}
        alt="Claude AI terhubung ke Meta Ads untuk memasang iklan Facebook dan Instagram"
        className="mt-8 w-full rounded-2xl border border-slate-200 dark:border-white/10"
      />

      <div className="mt-8 space-y-4 text-[17px] leading-relaxed text-slate-700 dark:text-slate-300">
        {P.pembuka.map((t, i) => (
          <p key={i}>{t}</p>
        ))}
      </div>

      <nav
        aria-label="Daftar isi"
        className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-white/10 dark:bg-white/[0.03]"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Isi panduan</p>
        <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-[15px] sm:grid-cols-2">
          {[
            ['sebelum-mulai', 'Sebelum mulai'],
            ['langkah-1', 'Siapkan akun Meta'],
            ['langkah-2', 'Buka Claude Code'],
            ['langkah-3', 'Hubungkan Claude ke Meta Ads'],
            ['langkah-4', 'Pasang file sistem dan mulai'],
            ['prompt', 'Prompt pengaturan iklan'],
            ['macet', 'Bila macet'],
            ['periksa', 'Daftar periksa'],
          ].map(([id, t]) => (
            <li key={id}>
              <a href={`#${id}`} className="text-slate-700 hover:text-[#0d9eff] dark:text-slate-300">
                {t}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <h2
        id="sebelum-mulai"
        className="mt-14 scroll-mt-24 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl"
      >
        Sebelum mulai
      </h2>
      <p className="mt-3 text-slate-600 dark:text-slate-300">Siapkan:</p>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-slate-700 dark:text-slate-300">
        {P.siapkan.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <p className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-[15px] text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
        <ShieldCheck size={18} className="mt-0.5 flex-shrink-0" />
        <span>
          Sistem ini membuat iklan dalam keadaan <strong>jeda</strong>. Tidak ada uang keluar sampai Anda sendiri
          menulis persetujuan menyalakan.
        </span>
      </p>
      <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-[15px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
        <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
        <span>
          <strong>Catatan:</strong> {P.catatanBertahap}
        </span>
      </p>

      {/* Langkah 1-3 */}
      {P.langkah.map((l, idx) => (
        <section key={l.id}>
          <JudulLangkah nomor={idx + 1} id={l.id}>
            {l.judul}
          </JudulLangkah>
          {l.pengantar && <p className="mt-4 leading-relaxed text-slate-600 dark:text-slate-300">{l.pengantar}</p>}
          {l.peringatan && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-[15px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
              <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
              <span>
                <strong>Penting:</strong> {l.peringatan}
              </span>
            </p>
          )}
          {l.daftar && (
            <ol className="mt-4 list-decimal space-y-1.5 pl-6 text-slate-700 dark:text-slate-300">
              {l.daftar.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ol>
          )}
          {l.gambar && l.gambar.map((g) => <Gambar key={g.src} {...g} />)}
          {l.sub && l.sub.map((s, i) => <SubLangkah key={s.src} nomor={`${idx + 1}.${i + 1}`} item={s} />)}
          <Selesai>{l.selesai}</Selesai>
        </section>
      ))}

      {/* Langkah 4 dengan kotak berbayar */}
      <section>
        <JudulLangkah nomor={4} id={L4.id}>
          {L4.judul}
        </JudulLangkah>
        <p className="mt-4 leading-relaxed text-slate-600 dark:text-slate-300">{L4.pengantarSebelum}</p>

        <KotakBerkas akses={akses} />

        {L4.sub.map((s, i) => (
          <SubLangkah key={s.src} nomor={`4.${i + 1}`} item={s} />
        ))}
        <p className="mt-6 text-slate-600 dark:text-slate-300">
          Selanjutnya Claude bertanya satu hal sekali: apa yang dijual, tujuan, anggaran, lokasi, dan tanggal. Anda
          cukup menjawab. Aturannya:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-6 text-slate-700 dark:text-slate-300">
          {L4.aturan.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <Selesai>{L4.selesai}</Selesai>
      </section>

      <BagianPrompt akses={akses} />

      <h2
        id="macet"
        className="mt-14 flex scroll-mt-24 items-center gap-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl"
      >
        <LifeBuoy size={26} className="text-[#0d9eff]" /> Bila macet
      </h2>
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 dark:border-white/10">
        {P.macet.map(([masalah, solusi]) => (
          <div
            key={masalah}
            className="grid gap-1 border-b border-slate-100 px-4 py-3 last:border-b-0 dark:border-white/5 md:grid-cols-[2fr_3fr] md:gap-6"
          >
            <p className="font-semibold text-slate-900 dark:text-white">{masalah}</p>
            <p className="text-slate-600 dark:text-slate-300">{solusi}</p>
          </div>
        ))}
      </div>

      <h2
        id="periksa"
        className="mt-14 scroll-mt-24 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl"
      >
        Daftar periksa
      </h2>
      <ul className="mt-4 space-y-2">
        {P.daftarPeriksa.map((d) => (
          <li key={d} className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
            <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0 text-emerald-500" />
            {d}
          </li>
        ))}
      </ul>

      <p className="mt-12 border-t border-slate-200 pt-6 text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
        {P.catatanAkhir}
      </p>
    </article>
  );
};

export default PanduanClaudeMetaAds;
