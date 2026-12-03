import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  Sparkles,
  Users,
  MapPin,
  CalendarDays,
  CheckCircle2,
  ArrowRight,
  Play,
  Quote,
  CreditCard,
  Mail,
  MessageCircle,
  Flame,
  Rocket,
  Image as IkonGambar,
  BookOpen,
  Video,
  Music,
  Lightbulb,
  Globe,
} from 'lucide-react';
import { kelasLanjutan as bersama, hargaPerAnak, rupiah, paketCreator } from '../data/kelasLanjutan';
import HitungMundur from '../components/HitungMundur';
import KartuPaketKelas from '../components/KartuPaketKelas';
import { Bagian, Label, SeksiTestimoni, SeksiSuasana, SeksiKarya, pasangKanonik } from '../components/LandingKelas';
import { useGelombang } from '../hooks/useGelombang';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { trackPixel, trackPixelOnce } from '../lib/metaPixel';
import { ambilKursi } from '../lib/lanjutanApi';

/**
 * Landing khusus Kelas Creator (1 semester, Januari – Mei 2027).
 *
 * Semua angka (harga, promo gelombang, jadwal, kursi, cicilan) dibaca dari
 * data/kelasLanjutan.js, sumber yang sama dengan formulir pendaftaran dan
 * invoice Creator. Halaman ini hanya menyusun ulang isinya untuk satu kelas.
 */

const creator = bersama.kelas.find((k) => k.id === 'creator');
const jadwal = bersama.jadwalKelas.creator;
const LINK_FORMULIR = `/pendaftaran/${creator.slugForm}`;
const PREMIUM = paketCreator.premium;
const LINK_FORMULIR_PREMIUM = `${LINK_FORMULIR}?paket=${PREMIUM.id}`;
const USIA = { min: 6, max: 15 };
const pertamaLabel = `${jadwal[0].tanggal[0]} ${jadwal[0].bulan}`;
const URL_HALAMAN = 'https://rikiaprianto.com/blog/kelas-creator';

const pixelContent = {
  content_name: 'Kelas Creator Future Makers',
  content_category: 'Kelas Anak Berbayar',
};

const karyaSemester = [
  { ikon: IkonGambar, judul: 'Gambar', isi: 'Anak menyusun prompt untuk membuat ilustrasi dan karakter buatannya sendiri.' },
  { ikon: BookOpen, judul: 'Cerita', isi: 'Anak merangkai ide menjadi cerita bergambar bersama AI, dari tokoh sampai alurnya.' },
  { ikon: Video, judul: 'Video', isi: 'Gambar dan cerita diolah menjadi video pendek yang bisa ditonton keluarga.' },
  { ikon: Music, judul: 'Musik', isi: 'Anak mencoba membuat lagu dan musik latar untuk karyanya dengan AI.' },
  { ikon: Lightbulb, judul: 'Mini project', isi: 'Semua kemampuan digabung dalam satu proyek kecil buatan anak sendiri.' },
  { ikon: Globe, judul: 'Portofolio', isi: 'Setiap karya dipublikasikan, jadi anak punya portofolio digital atas namanya.' },
];

const faq = [
  {
    q: 'Kelas Creator cocok untuk anak usia berapa?',
    a: `Untuk anak usia ${USIA.min} sampai ${USIA.max} tahun. Anak tidak perlu bisa coding, semua langkah dipandu Coach dan Assistant. Kelasnya kecil, maksimal ${creator.kursi} anak, jadi materi bisa disesuaikan dengan usia.`,
  },
  {
    q: 'Berapa biaya Kelas Creator dan bisakah dicicil?',
    a: `Harga normal ${rupiah(creator.harga.normal)} per semester (${creator.jumlahPertemuan} pertemuan). Selama gelombang pendaftaran sampai ${bersama.gelombang[1].labelSelesai}, harga Paket Regular ${rupiah(creator.harga.gelombang)}. Ada juga Paket Premium ${rupiah(creator.harga.gelombang + PREMIUM.tambahan)}: isi kelasnya sama, ditambah langganan AI paket MAX selama ${PREMIUM.bulan} bulan (${rupiah(PREMIUM.hargaBulanan)}/bulan) supaya kuota AI anak lebih banyak. Keduanya bisa dibayar lunas atau dicicil ${bersama.cicilan.jumlah} kali tanpa bunga.`,
  },
  {
    q: 'Kapan jadwal kelasnya?',
    a: `${creator.jumlahPertemuan} pertemuan ${creator.hari} pukul ${creator.jam}, sepanjang semester ${bersama.semester.rentang}, mulai ${pertamaLabel}. Ada jeda di Februari dan Maret menyesuaikan libur sekolah. Semua tanggal ada di kartu harga di atas.`,
  },
  {
    q: 'Di mana kelasnya diadakan?',
    a: 'Offline di Yogyakarta, di Lumio Space (Kotabaru) atau Internet Learning Cafe Timoho (Umbulharjo). Lokasi akhirnya diinfokan lewat WhatsApp H-7 sebelum kelas dimulai.',
  },
  {
    q: 'Apa yang dibawa anak di akhir semester?',
    a: 'Kumpulan karya buatannya sendiri (gambar, cerita, video, musik, dan mini project) yang dipublikasikan sebagai portofolio digital atas nama anak.',
  },
  {
    q: 'Apakah anak perlu membawa laptop sendiri?',
    a: 'Ya, setiap anak praktik di layarnya sendiri sepanjang kelas. Kalau belum punya, sampaikan saat mendaftar supaya kami bantu siapkan unit sewa.',
  },
];

const TombolDaftar = ({ label = 'Daftar Kelas Creator', className = '', onKlik, terang = false }) => (
  <Link
    to={LINK_FORMULIR}
    onClick={onKlik}
    className={`group inline-flex items-center justify-center gap-2.5 rounded-full px-8 py-4 text-lg font-bold transition-all duration-300 hover:-translate-y-0.5 ${
      terang
        ? 'bg-white text-[#2563eb] hover:bg-slate-100'
        : 'bg-[#2563eb] text-white shadow-lg shadow-[#2563eb]/30 hover:bg-[#1d4ed8] hover:shadow-xl hover:shadow-[#2563eb]/40'
    } ${className}`}
  >
    {label}
    <ArrowRight size={20} className="transition-transform duration-300 group-hover:translate-x-0.5" />
  </Link>
);

// WhatsApp hanya di bagian bawah halaman: orang tua membaca isi kelas dulu.
const TAUTAN_TANYA = `https://wa.me/${bersama.whatsapp.number}?text=${encodeURIComponent(
  `Halo Kak Riki, saya mau tanya soal Kelas Creator (1 semester, mulai ${pertamaLabel}). Boleh dibantu?`
)}`;

const KelasCreator = () => {
  const gelombang = useGelombang();
  const harga = hargaPerAnak('creator', { promoAktif: gelombang.aktif });
  const [kursi, setKursi] = useState(null);
  const [ctaVisible, setCtaVisible] = useState(true);
  const viewContentSent = useRef(false);

  useEffect(() => {
    let hidup = true;
    ambilKursi().then((hasil) => {
      if (hidup && hasil && hasil.creator) setKursi(hasil.creator);
    });
    return () => {
      hidup = false;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      setCtaVisible(doc.scrollHeight - (window.scrollY + window.innerHeight) > 240);
      if (viewContentSent.current) return;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0 || window.scrollY / scrollable < 0.5) return;
      viewContentSent.current = true;
      trackPixelOnce('viewcontent_kelas_creator', 'ViewContent', { ...pixelContent, content_type: 'landing_page' });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const handleDaftar = useCallback((posisi) => {
    trackPixel('InitiateCheckout', { ...pixelContent, content_type: 'buka_formulir', button_position: posisi });
  }, []);

  const handleTanya = useCallback((posisi) => {
    trackPixel('Contact', { ...pixelContent, content_type: 'tanya_whatsapp', button_position: posisi });
  }, []);

  const deskripsiSeo = `Kelas Creator untuk anak usia ${USIA.min}–${USIA.max} tahun di Yogyakarta: satu semester (${bersama.semester.rentang}), ${creator.jumlahPertemuan} pertemuan, membuat gambar, cerita, video, musik, dan mini project dengan AI hingga punya portofolio digital. Maks ${creator.kursi} anak, bisa dicicil ${bersama.cicilan.jumlah}x.`;

  const jsonLd = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: 'Kelas Creator: Anak Jago AI dan Punya Portofolio Digital',
        description: deskripsiSeo,
        url: URL_HALAMAN,
        inLanguage: 'id-ID',
        educationalLevel: `Anak usia ${USIA.min}-${USIA.max} tahun`,
        provider: {
          '@type': 'Organization',
          name: 'Future Makers by Riki MarkeThink',
          url: 'https://rikiaprianto.com',
          areaServed: { '@type': 'City', name: 'Yogyakarta' },
        },
        hasCourseInstance: {
          '@type': 'CourseInstance',
          name: `Kelas Creator semester ${bersama.semester.rentang}`,
          courseMode: 'Offline',
          startDate: '2027-01-09',
          endDate: '2027-05-08',
          offers: {
            '@type': 'Offer',
            price: String(harga),
            priceCurrency: 'IDR',
            availability: 'https://schema.org/LimitedAvailability',
            url: URL_HALAMAN,
          },
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ],
    [harga, deskripsiSeo]
  );

  useDocumentMeta({
    title: 'Kelas Creator: Anak Jago AI & Punya Portofolio, 1 Semester | Future Makers',
    description: deskripsiSeo,
    keywords: ['kelas Creator Future Makers', 'kelas AI anak Yogyakarta', 'portofolio digital anak', 'kursus AI anak Jogja'],
    image: `https://rikiaprianto.com${bersama.seo.ogImage}`,
    url: URL_HALAMAN,
    type: 'article',
    jsonLd,
  });

  useEffect(() => pasangKanonik(URL_HALAMAN), []);

  const fakta = [
    { icon: Users, label: 'Untuk anak', nilai: `Usia ${USIA.min}–${USIA.max} tahun` },
    { icon: CalendarDays, label: 'Kelas mulai', nilai: `${pertamaLabel}, ${creator.jam}` },
    { icon: MapPin, label: 'Lokasi', nilai: bersama.lokasi },
    { icon: CreditCard, label: 'Pembayaran', nilai: `Lunas atau cicil ${bersama.cicilan.jumlah}x` },
  ];

  return (
    <article className="pb-24 md:pb-0">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#f3efff] to-white dark:from-[#18142e] dark:to-[#0b1220]">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-6 pt-10 pb-16 lg:px-8">
          <nav aria-label="Breadcrumb">
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-[#2563eb] dark:text-slate-400"
            >
              <ChevronLeft size={16} /> Kembali ke Blog
            </Link>
          </nav>

          <div className="mt-8 grid grid-cols-1 items-start gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white">
                  <Rocket size={12} /> Kelas Creator
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-900">
                  <MapPin size={12} /> Yogyakarta
                </span>
                {gelombang.aktif && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white">
                    <Flame size={12} /> Harga gelombang
                  </span>
                )}
              </div>

              <h1 className="mt-5 text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-900 dark:text-white md:text-5xl">
                Kelas Creator: Anak Jago AI dan Punya Portofolio Digital Sendiri
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                Satu semester penuh ({bersama.semester.rentang}). Anak usia {USIA.min}–{USIA.max} tahun memakai
                berbagai AI untuk membuat gambar, cerita, video, musik, dan mini project. Setiap karya dipublikasikan,
                jadi anak punya portofolio atas namanya sendiri.
              </p>

              <ul className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  `${creator.jumlahPertemuan} pertemuan, ${creator.hari} pukul ${creator.jam}`,
                  `Kelas kecil, maksimal ${creator.kursi} anak`,
                  'Dibimbing 2 mentor (1 Coach + 1 Assistant)',
                  'Akun AI berbayar, modul, dan sertifikat',
                ].map((t) => (
                  <li key={t} className="flex gap-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0 text-violet-600" />
                    {t}
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <TombolDaftar onKlik={() => handleDaftar('hero')} />
              </div>
              <a
                href="#testimoni"
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-[#2563eb] dark:text-slate-300"
              >
                <Play size={15} /> Lihat testimoni orang tua
              </a>
            </div>

            <div>
              <img
                src={bersama.foto[2].src}
                width={bersama.foto[2].w}
                height={bersama.foto[2].h}
                alt={bersama.foto[2].alt}
                fetchPriority="high"
                className="aspect-[3/2] w-full rounded-3xl object-cover shadow-xl shadow-slate-900/10"
              />
              <div className="mt-5 grid grid-cols-2 gap-4 rounded-3xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.04]">
                {fakta.map((f) => (
                  <div key={f.label} className="flex items-start gap-3">
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/10">
                      <f.icon size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wider text-slate-400">{f.label}</p>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{f.nilai}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Yang dibuat anak selama semester */}
      <Bagian id="materi" className="bg-white dark:bg-[#0b1220]">
        <div className="max-w-2xl">
          <Label>Materi Belajar</Label>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">
            Satu Semester, Banyak Karya Atas Nama Anak
          </h2>
          <p className="mt-4 leading-relaxed text-slate-600 dark:text-slate-400">{creator.deskripsi}</p>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {karyaSemester.map((k) => (
            <div
              key={k.judul}
              className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600 text-white">
                <k.ikon size={22} />
              </span>
              <h3 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white">{k.judul}</h3>
              <p className="mt-2 leading-relaxed text-slate-600 dark:text-slate-400">{k.isi}</p>
            </div>
          ))}
        </div>
      </Bagian>

      {/* Harga */}
      <Bagian id="harga" className="bg-slate-50 dark:bg-white/[0.02]">
        <div className="mx-auto max-w-3xl text-center">
          <Label>Biaya Kelas</Label>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">
            Pilih Paket Regular atau Paket Premium
          </h2>
          <p className="mt-4 leading-relaxed text-slate-600 dark:text-slate-400">
            Isi kelasnya sama. Paket Premium menambahkan langganan AI selama satu semester, jadi kuota AI anak jauh lebih
            banyak. Keduanya bisa dibayar lunas atau dicicil {bersama.cicilan.jumlah} kali tanpa bunga, dan kursi anak
            terkunci begitu bukti transfer pertama diterima.
          </p>
        </div>
        <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 items-start gap-8 lg:grid-cols-2">
          <KartuPaketKelas
            ciri={{ ikon: Rocket, teks: 'Kelas Creator · 1 Semester', warna: 'ungu' }}
            nama={paketCreator.regular.nama}
            hasil={creator.hasilAkhir}
            promo={{
              aktif: gelombang.aktif,
              sisa: gelombang.sisa,
              label: `Harga gelombang berakhir ${bersama.gelombang[1].labelSelesai}. Sesudahnya ${rupiah(creator.harga.normal)}.`,
            }}
            hargaNormal={creator.harga.normal}
            harga={harga}
            durasi={creator.durasi}
            rincian={`${creator.jumlahPertemuan} pertemuan · ${creator.hari} · mulai ${pertamaLabel}`}
            tombol={{ label: `Daftar ${paketCreator.regular.nama}`, to: LINK_FORMULIR, onKlik: () => handleDaftar('kartu_harga_regular') }}
            kursi={kursi}
            catatanKuota={`Kelas kecil, maks ${creator.kursi} anak`}
            fitur={[
              'Membuat gambar, cerita, video, musik, dan mini project dengan berbagai AI',
              ...creator.fasilitas,
              `${creator.jumlahPertemuan} pertemuan dalam satu semester`,
              `Belajar ${creator.hari}, pukul ${creator.jam}`,
              'Akun AI berbayar, modul, dan sertifikat',
              `Bisa dicicil ${bersama.cicilan.jumlah}x, ${rupiah(Math.round(harga / bersama.cicilan.jumlah))}/bulan`,
            ]}
            jadwal={jadwal}
            catatanJadwal={`Belajar ${creator.hari}, pukul ${creator.jam}, sepanjang semester ${bersama.semester.rentang}. Ada jeda di Februari dan Maret menyesuaikan libur sekolah.`}
          />
          <KartuPaketKelas
            unggulan
            lencana="Kuota AI lebih banyak"
            ciri={{ ikon: Sparkles, teks: 'Kelas Creator + Langganan AI', warna: 'ungu' }}
            nama={PREMIUM.nama}
            hasil={`Semua isi ${paketCreator.regular.nama}, ditambah langganan AI paket MAX selama 1 semester (${PREMIUM.rentang}) supaya anak bisa berkarya lebih banyak di rumah.`}
            promo={{
              aktif: gelombang.aktif,
              sisa: gelombang.sisa,
              label: `Harga gelombang berakhir ${bersama.gelombang[1].labelSelesai}. Sesudahnya ${rupiah(creator.harga.normal + PREMIUM.tambahan)}.`,
            }}
            hargaNormal={creator.harga.normal + PREMIUM.tambahan}
            harga={harga + PREMIUM.tambahan}
            durasi={creator.durasi}
            rincian={`${creator.jumlahPertemuan} pertemuan · ${creator.hari} · mulai ${pertamaLabel}`}
            tombol={{ label: `Daftar ${PREMIUM.nama}`, to: LINK_FORMULIR_PREMIUM, onKlik: () => handleDaftar('kartu_harga_premium') }}
            kursi={kursi}
            catatanKuota={`Kelas kecil, maks ${creator.kursi} anak`}
            fitur={[
              `Semua isi ${paketCreator.regular.nama}`,
              `Langganan AI paket MAX ${PREMIUM.bulan} bulan (${rupiah(PREMIUM.hargaBulanan)}/bulan, total ${rupiah(PREMIUM.tambahan)})`,
              ...PREMIUM.fitur,
              `Bisa dicicil ${bersama.cicilan.jumlah}x, ${rupiah(Math.round((harga + PREMIUM.tambahan) / bersama.cicilan.jumlah))}/bulan`,
            ]}
            jadwal={jadwal}
            catatanJadwal={`Belajar ${creator.hari}, pukul ${creator.jam}, sepanjang semester ${bersama.semester.rentang}. Ada jeda di Februari dan Maret menyesuaikan libur sekolah.`}
          />
        </div>
      </Bagian>

      <SeksiTestimoni
        className="bg-white dark:bg-[#0b1220]"
        judul="Kata Orang Tua Siswa Future Makers"
        deskripsi="Video ini direkam langsung di Demo Day, saat anak-anak menampilkan karyanya di depan orang tua."
        onPutar={(nama) =>
          trackPixel('ViewContent', { ...pixelContent, content_type: 'putar_testimoni', content_ids: [nama] })
        }
      />

      <SeksiSuasana
        className="bg-slate-50 dark:bg-white/[0.02]"
        judul="Seperti Ini Kelas AI Anak Kami Berjalan"
        deskripsi="Bukan kelas ceramah. Setiap anak memegang laptopnya sendiri, didampingi mentor, dan langsung mencoba sampai karyanya jadi."
      />

      <SeksiKarya
        className="bg-white dark:bg-[#0b1220]"
        jenis="karya"
        judul="Karya Anak-anak Kelas Sebelumnya"
        deskripsi="Di Kelas Creator, anak belajar AI untuk membuat berbagai karya dan mini project: gambar, cerita, video, musik, sampai proyek kecil buatannya sendiri. Ini contoh karya peserta Future Makers sebelumnya, dibuat sendiri dengan bantuan AI. Klik salah satu untuk membukanya."
      />

      {/* Coach & cara daftar */}
      <Bagian id="mentor" className="bg-slate-50 dark:bg-white/[0.02]">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">
              Siapa yang Membimbing
            </h2>
            <blockquote className="mt-6 border-l-4 border-violet-600 py-1 pl-5">
              <p className="flex gap-2 italic leading-relaxed text-slate-700 dark:text-slate-200">
                <Quote size={16} className="mt-1 flex-shrink-0 text-violet-600" />
                {bersama.kutipan.teks}
              </p>
              <footer className="mt-2 text-sm text-slate-500 dark:text-slate-400">{bersama.kutipan.sumber}</footer>
            </blockquote>
            <p className="mt-6 text-lg font-semibold text-slate-900 dark:text-white">{bersama.coach.nama}</p>
            <p className="text-sm text-[#2563eb]">{bersama.coach.peran}</p>
            <p className="mt-3 leading-relaxed text-slate-600 dark:text-slate-400">{bersama.coach.bio}</p>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Setiap pertemuan dibimbing 2 mentor: 1 Coach dan 1 Assistant, untuk maksimal {creator.kursi} anak.
            </p>
          </div>

          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">
              Cara Daftar
            </h2>
            <ol className="mt-6 space-y-4">
              {[
                'Klik tombol daftar di halaman ini.',
                'Isi data anak dan orang tua/wali di formulir.',
                `Pilih bayar lunas atau cicilan ${bersama.cicilan.jumlah}x.`,
                'Transfer, lalu kirim buktinya lewat WhatsApp, kursi anak resmi terkunci.',
              ].map((langkah, i) => (
                <li key={langkah} className="flex gap-4">
                  <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-violet-50 text-sm font-bold text-violet-700 dark:bg-violet-500/10">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed text-slate-700 dark:text-slate-300">{langkah}</span>
                </li>
              ))}
            </ol>
            <TombolDaftar className="mt-7" onKlik={() => handleDaftar('cara_daftar')} />
          </div>
        </div>
      </Bagian>

      {/* FAQ */}
      <Bagian id="faq" className="bg-white dark:bg-[#0b1220]">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">
            Pertanyaan yang Sering Ditanyakan
          </h2>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {faq.map((f) => (
            <details
              key={f.q}
              className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-semibold text-slate-900 dark:text-white">
                <h3 className="text-base font-semibold">{f.q}</h3>
                <span className="flex-shrink-0 text-xl leading-none text-[#2563eb] transition-transform duration-300 group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{f.a}</p>
            </details>
          ))}
        </div>
      </Bagian>

      {/* Lokasi & kontak */}
      <Bagian id="kontak" className="bg-slate-50 dark:bg-white/[0.02]">
        <div className="grid grid-cols-1 gap-8 rounded-3xl border border-slate-200 bg-white p-8 dark:border-white/10 dark:bg-white/[0.03] md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Lokasi &amp; Kontak</h2>
            <p className="mt-4 flex items-start gap-2 leading-relaxed text-slate-600 dark:text-slate-400">
              <MapPin size={18} className="mt-1 flex-shrink-0 text-[#2563eb]" />
              {bersama.kontak.catatanAlamat}
            </p>
            <ul className="mt-4 space-y-3">
              {bersama.lokasiKelas.map((l) => (
                <li key={l.nama} className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  <a
                    href={l.peta}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-slate-900 hover:text-[#2563eb] dark:text-white"
                  >
                    {l.nama}
                  </a>
                  <br />
                  {l.alamat}
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <MessageCircle size={18} className="text-[#2563eb]" />
              WhatsApp:{' '}
              <a
                href={TAUTAN_TANYA}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleTanya('kontak')}
                className="font-semibold text-[#2563eb] hover:underline"
              >
                {bersama.whatsapp.display}
              </a>
            </p>
            <p className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <Mail size={18} className="text-[#2563eb]" />
              <a href={`mailto:${bersama.kontak.email}`} className="font-semibold text-[#2563eb] hover:underline">
                {bersama.kontak.email}
              </a>
            </p>
            <p className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <Sparkles size={18} className="text-[#2563eb]" />
              Diselenggarakan oleh {bersama.coach.nama}
            </p>
          </div>
        </div>
      </Bagian>

      {/* CTA penutup */}
      <Bagian className="bg-white dark:bg-[#0b1220]">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 to-[#1e3a8a] p-8 text-center text-white md:p-12">
          <div className="absolute -right-16 -top-16 h-52 w-52 rounded-full bg-white/10" />
          <div className="relative">
            <h2 className="text-3xl font-extrabold leading-tight md:text-4xl">Amankan Kursi Anak Sekarang</h2>
            <p className="mx-auto mt-4 max-w-xl leading-relaxed text-white/90">
              Satu kelas hanya {creator.kursi} anak. Mulai {pertamaLabel},{' '}
              {gelombang.aktif
                ? `harga gelombang ${rupiah(harga)} hanya sampai ${bersama.gelombang[1].labelSelesai}.`
                : `biayanya ${rupiah(harga)} per semester.`}
            </p>
            {gelombang.aktif && (
              <div className="mt-6 flex justify-center">
                <HitungMundur sisa={gelombang.sisa} terang />
              </div>
            )}
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <TombolDaftar terang onKlik={() => handleDaftar('cta_penutup')} />
              <a
                href={TAUTAN_TANYA}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleTanya('cta_penutup')}
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-white/60 px-7 py-4 font-semibold text-white transition-colors hover:bg-white/10"
              >
                <MessageCircle size={18} /> Tanya di WhatsApp
              </a>
            </div>
          </div>
        </div>
      </Bagian>

      {/* CTA melayang (mobile): hanya tombol daftar */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md transition-all duration-300 md:hidden dark:border-white/10 dark:bg-[#0b1220]/95 ${
          ctaVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">Kelas Creator</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {harga < creator.harga.normal && (
                <span className="mr-1.5 line-through">{rupiah(creator.harga.normal)}</span>
              )}
              <span className="font-semibold text-[#2563eb]">{rupiah(harga)}</span>
            </p>
          </div>
          <Link
            to={LINK_FORMULIR}
            onClick={() => handleDaftar('bar_mobile')}
            className="inline-flex flex-shrink-0 items-center gap-2 rounded-full bg-[#2563eb] px-6 py-3 font-bold text-white"
          >
            Daftar <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
};

export default KelasCreator;
