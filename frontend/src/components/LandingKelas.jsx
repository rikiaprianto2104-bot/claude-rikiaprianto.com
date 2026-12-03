import React from 'react';
import { Play } from 'lucide-react';
import { kelasLanjutan as bersama } from '../data/kelasLanjutan';
import { KARYA_TAMPIL } from '../data/karyaFutureMakers';
import KartuVideoTestimoni from './KartuVideoTestimoni';

/**
 * Potongan yang dipakai bersama oleh landing satu kelas (Explorer, Creator):
 * kerangka bagian, label kecil, testimoni video, foto suasana kelas, dan
 * galeri karya buatan anak. Isinya sama di semua kelas; judulnya bisa diganti.
 */

export const Bagian = ({ id, children, className = '' }) => (
  <section id={id} className={`scroll-mt-24 py-16 ${className}`}>
    <div className="mx-auto max-w-6xl px-6 lg:px-8">{children}</div>
  </section>
);

export const Label = ({ children }) => (
  <span className="inline-block rounded-full bg-[#eef4ff] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#2563eb] dark:bg-[#2563eb]/10">
    {children}
  </span>
);

const Judul = ({ label, judul, deskripsi }) => (
  <div className="max-w-2xl">
    <Label>{label}</Label>
    <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">{judul}</h2>
    {deskripsi && <p className="mt-4 leading-relaxed text-slate-600 dark:text-slate-400">{deskripsi}</p>}
  </div>
);

export const SeksiTestimoni = ({ className, judul, deskripsi, onPutar }) => (
  <Bagian id="testimoni" className={className}>
    <Judul label="Testimoni" judul={judul} deskripsi={deskripsi} />
    <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
      {bersama.testimoni.map((t) => (
        <KartuVideoTestimoni key={t.src} item={t} onPutar={onPutar} />
      ))}
    </div>
  </Bagian>
);

export const SeksiSuasana = ({ className, judul, deskripsi }) => (
  <Bagian id="suasana-kelas" className={className}>
    <Judul label="Suasana Kelas" judul={judul} deskripsi={deskripsi} />
    <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3">
      {bersama.foto.slice(1).map((f) => (
        <img
          key={f.src}
          src={f.src}
          width={f.w}
          height={f.h}
          alt={f.alt}
          loading="lazy"
          decoding="async"
          className="aspect-[4/3] w-full rounded-2xl object-cover shadow-sm"
        />
      ))}
    </div>
  </Bagian>
);

export const SeksiKarya = ({ className, judul, deskripsi, jenis = 'game' }) => (
  <Bagian id="karya-anak" className={className}>
    <Judul label="Bukti Nyata" judul={judul} deskripsi={deskripsi} />
    <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
      {KARYA_TAMPIL.map((item) => (
        <a
          key={item.nomor}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Buka ${jenis} karya ${item.nama}`}
          className="group relative block aspect-square overflow-hidden rounded-2xl shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#2563eb]/25"
        >
          <img
            src={item.cover}
            alt={`${jenis === 'game' ? 'Game' : 'Karya'} buatan ${item.nama}, peserta kelas AI anak Yogyakarta`}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <span
            aria-hidden="true"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/25 text-white backdrop-blur-sm transition-opacity group-hover:opacity-0"
          >
            <Play size={14} className="ml-0.5 fill-current" />
          </span>
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/90 to-transparent p-3 pt-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            <span className="block text-sm font-bold text-white">{item.nama}</span>
            <span className="block text-[11px] text-white/70">{item.nomor}</span>
          </span>
        </a>
      ))}
    </div>
  </Bagian>
);

/** Pasang <link rel="canonical"> selama halaman terbuka. */
export const pasangKanonik = (href) => {
  let tag = document.head.querySelector('link[rel="canonical"]');
  const dibuatDiSini = !tag;
  const nilaiAwal = tag ? tag.getAttribute('href') : null;
  if (!tag) {
    tag = document.createElement('link');
    tag.setAttribute('rel', 'canonical');
    document.head.appendChild(tag);
  }
  tag.setAttribute('href', href);
  return () => {
    if (dibuatDiSini) tag.remove();
    else tag.setAttribute('href', nilaiAwal);
  };
};
