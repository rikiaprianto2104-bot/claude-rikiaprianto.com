/**
 * Isi artikel "Integrasi Claude AI ke Meta Ads". Semua yang ada di berkas ini
 * PUBLIK (ikut terbaca di JavaScript situs). Bagian berbayar — prompt
 * pengaturan iklan dan berkas sistem CLAUDE.md — sengaja TIDAK ada di sini;
 * keduanya hanya dikirim server setelah kode akses ditebus.
 */

const G = '/panduan-meta-ads';

export const panduanMetaAds = {
  slug: 'integrasi-claude-ai-meta-ads-facebook-ads',
  harga: 29000,
  canonical: 'https://rikiaprianto.com/blog/integrasi-claude-ai-meta-ads-facebook-ads',
  cover: '/assets/blog-claude-meta-ads.jpg',
  judul: 'Iklan Facebook & Instagram Dikerjakan Claude AI: Cara Menghubungkan Claude ke Meta Ads dalam 4 Langkah',
  judulMeta:
    'Cara Integrasi Claude AI ke Meta Ads (Facebook Ads) — Panduan 4 Langkah dengan Gambar',
  ringkasan:
    'Panduan bergambar menghubungkan Claude AI ke Meta Ads (Facebook Ads dan Instagram Ads) lewat konektor resmi, lalu menyerahkan pekerjaan menyusun kampanye, kelompok iklan, dan iklan kepada Claude. Anda tetap pegang kendali: semua dibuat dalam keadaan jeda sampai Anda sendiri yang menyetujui.',
  kataKunci: [
    'Claude AI Meta Ads',
    'integrasi Claude ke Facebook Ads',
    'cara pasang iklan Facebook dengan AI',
    'Claude Code Meta Ads',
    'MCP Meta Ads',
    'iklan Facebook otomatis AI',
    'Meta Ads AI',
    'konektor Claude',
  ],
  whatsapp: { tampil: '0888-0923-4347', nomor: '6288809234347' },
  rekening: { bank: 'Bank BCA', atasNama: 'RIKI APRIYANTO', nomor: '4330452027' },

  pembuka: [
    'Memasang iklan di Facebook dan Instagram biasanya berarti berjam-jam di Ads Manager: memilih tujuan, menyusun audiens, mengatur anggaran, mengunggah materi, menulis teks. Sekarang sebagian besar pekerjaan itu bisa diserahkan kepada Claude, asisten AI dari Anthropic, yang terhubung langsung ke akun iklan Anda lewat konektor Meta Ads.',
    'Cara kerjanya sederhana. Anda menjawab beberapa pertanyaan tentang apa yang dijual, tujuan, anggaran, lokasi, dan tanggal. Claude menulis rencana, Anda membaca dan menyetujui, lalu Claude menyusun kampanye, kelompok iklan, dan iklannya. Semua dibuat dalam keadaan jeda, jadi tidak ada uang keluar sebelum Anda sendiri menulis persetujuan menyalakan.',
    'Panduan ini menuntun Anda dari nol sampai Claude bisa membaca akun iklan Anda, lengkap dengan tangkapan layar tiap klik. Bagian pengaturan dan persiapan gratis. Dua bagian praktis, yaitu berkas sistem (CLAUDE.md) dan prompt pengaturan iklan, dibuka dengan kode akses setelah pembayaran Rp29.000.',
  ],

  siapkan: [
    'Akun Facebook (pemilik akun iklan)',
    'Nama usaha dan logo',
    'Metode pembayaran untuk akun iklan',
    'Alamat tujuan klik (situs atau formulir)',
    'Gambar atau video iklan',
    'Langganan Claude berbayar (syarat memakai Claude Code)',
  ],
  catatanBertahap:
    'Meta membuka fitur ini bertahap per akun iklan. Bila akun iklan Anda belum dibuka, Claude akan memberi tahu di awal (lihat bagian "Bila macet").',

  langkah: [
    {
      id: 'langkah-1',
      judul: 'Siapkan akun Meta (satu atap)',
      pengantar:
        'Halaman, Instagram, dan akun iklan harus berada di satu Portofolio Bisnis. Ini kesalahan nomor satu pemula. Sudah punya semuanya? Cukup periksa.',
      daftar: [
        'Buka business.facebook.com, masuk dengan akun Facebook Anda.',
        'Buat Portofolio Bisnis (nama usaha, nama Anda, email kerja).',
        'Menu Akun: tambahkan Halaman, Akun Instagram, dan Akun iklan.',
        'Di akun iklan, pasang metode pembayaran. Zona waktu dan mata uang tidak bisa diubah nanti, jadi periksa.',
      ],
      gambar: [
        {
          src: `${G}/01-pengaturan-bisnis.jpg`,
          alt: 'Pengaturan Bisnis: menu Akun (Halaman, Akun iklan, Akun Instagram) dan Aset bisnis di sebelah kanan, semuanya satu portofolio',
        },
      ],
      selesai:
        'Di Pengguna → Orang → nama Anda, bagian Aset bisnis menampilkan Halaman Facebook dan Akun iklan di bawah portofolio yang sama.',
    },
    {
      id: 'langkah-2',
      judul: 'Buka Claude Code',
      pengantar:
        'Tidak ada yang perlu dipasang. Buka aplikasi Claude di komputer Anda, masuk dengan akun Claude berbayar, lalu klik ikon </> (tab Code) di kiri atas.',
      selesai: 'Tab Code terbuka. Itu tempat Anda bekerja di langkah berikutnya.',
    },
    {
      id: 'langkah-3',
      judul: 'Hubungkan Claude ke Meta Ads',
      peringatan:
        'Masuk Facebook dengan akun yang sama dengan pemilik akun iklan Anda. Kalau punya lebih dari satu akun Facebook, pastikan yang benar. Ini sebab nomor satu "akun iklan saya tidak muncul".',
      sub: [
        {
          judul: 'Buka menu Plugin',
          teks: 'Di aplikasi Claude, klik Plugin di menu sebelah kiri.',
          src: `${G}/l4-01-plugin.jpg`,
          alt: 'Halaman Plugin di aplikasi Claude',
        },
        {
          judul: 'Tambahkan konektor kustom',
          teks: 'Klik Tambahkan (kanan atas), lalu pilih Tambah konektor kustom.',
          src: `${G}/l4-02-tambah-kustom.jpg`,
          alt: 'Menu Tambahkan dengan pilihan Tambah konektor kustom',
        },
        {
          judul: 'Isi nama dan alamat server',
          teks: 'Isi nama META ADS dan alamat di bawah ini. Harus ada /ads di belakangnya. Lalu klik Lanjutkan.',
          kode: 'https://mcp.facebook.com/ads',
          src: `${G}/l4-03-isi-alamat.jpg`,
          alt: 'Isian nama META ADS dan alamat https://mcp.facebook.com/ads',
        },
        {
          judul: 'Peringatan "404" itu normal',
          teks: 'Claude memeriksa alamat dan menampilkan peringatan. Abaikan, klik Lanjutkan saja.',
          src: `${G}/l4-04-lanjutkan-saja.jpg`,
          alt: 'Peringatan Tidak dapat memeriksa server, klik Lanjutkan saja',
        },
        {
          judul: 'Biarkan pengaturan bawaan',
          teks: 'Jangan ubah apa pun (Autentikasi: Masuk sekarang, Klien OAuth: Gunakan identitas resmi Claude). Gulir ke bawah dan klik Lanjutkan atau Tambahkan.',
          src: `${G}/l4-05-autentikasi.jpg`,
          alt: 'Pengaturan Autentikasi dan Klien OAuth, biarkan bawaan',
        },
        {
          judul: 'Klik Hubungkan',
          teks: 'Konektor META ADS muncul dengan status Tidak terhubung. Klik Hubungkan.',
          src: `${G}/l4-06-hubungkan.jpg`,
          alt: 'Konektor META ADS berstatus Tidak terhubung dengan tombol Hubungkan',
        },
        {
          judul: 'Masuk ke Facebook',
          teks: 'Peramban terbuka. Masuk dengan email dan kata sandi Facebook Anda sendiri. Alamatnya harus milik facebook.com.',
          src: `${G}/l4-07-login-facebook.jpg`,
          alt: 'Halaman login Facebook yang terbuka di peramban',
        },
        {
          judul: 'Kode verifikasi',
          teks: 'Bila diminta, masukkan kode 6 digit dari aplikasi autentikasi Anda. Centang Percayai perangkat ini.',
          src: `${G}/l4-08-kode.jpg`,
          alt: 'Halaman kode verifikasi dua langkah Facebook',
        },
        {
          judul: 'Izinkan koneksi',
          teks: 'Facebook bertanya "Hubungkan Claude ke ads MCP server?". Klik Lanjutkan.',
          src: `${G}/l4-09-lanjutkan.jpg`,
          alt: 'Layar Hubungkan Claude ke ads MCP server, klik Lanjutkan',
        },
        {
          judul: 'Pilih aset yang boleh diakses',
          teks: 'Ikuti layar berikutnya (Halaman, Bisnis, Akun Instagram, akun iklan). Pilih yang Anda pakai, lalu klik Lanjutkan di tiap layar sampai selesai.',
          src: `${G}/l4-10-halaman.jpg`,
          alt: 'Layar memilih Halaman yang boleh diakses Claude',
        },
        {
          judul: 'Simpan',
          teks: 'Layar Tinjau apa yang bisa diakses oleh Claude menampilkan daftar izin. Klik Simpan.',
          src: `${G}/l4-11-simpan.jpg`,
          alt: 'Layar Tinjau apa yang bisa diakses oleh Claude, klik Simpan',
        },
        {
          judul: 'Selesai di Facebook',
          teks: 'Muncul "Claude sudah terhubung ke ads MCP server". Klik Saya mengerti.',
          src: `${G}/l4-12-saya-mengerti.jpg`,
          alt: 'Pesan Claude sudah terhubung ke ads MCP server',
        },
        {
          judul: 'Kembali ke aplikasi',
          teks: 'Peramban menampilkan "Finish in the desktop app". Klik Open desktop app.',
          src: `${G}/l4-13-buka-desktop.jpg`,
          alt: 'Halaman Finish in the desktop app, klik Open desktop app',
        },
        {
          judul: 'Terhubung',
          teks: 'Di aplikasi Claude, META ADS kini berstatus Terhubung.',
          src: `${G}/l4-14-terhubung.jpg`,
          alt: 'META ADS berstatus Terhubung di aplikasi Claude',
        },
      ],
      selesai: 'Konektor META ADS berstatus Terhubung.',
    },
  ],

  // Langkah 4 dipisah karena memuat kotak berbayar (unduh berkas sistem).
  langkah4: {
    id: 'langkah-4',
    judul: 'Pasang file sistem dan mulai',
    pengantarSebelum:
      'Setelah berkas sistem Anda unduh, ekstrak. Taruh berkas CLAUDE.md dan folder materi di satu folder, misalnya Iklan-Saya. Taruh gambar atau video iklan di folder materi (siapkan ukuran 9:16 dan 1:1).',
    sub: [
      {
        judul: 'Buat sesi baru',
        teks: 'Di tab Code, klik Buat baru.',
        src: `${G}/l5-01-chat-baru.jpg`,
        alt: 'Sesi baru di tab Code',
      },
      {
        judul: 'Pilih folder',
        teks: 'Klik nama folder di bagian bawah, lalu pilih folder Iklan-Saya (file ini bisa Anda dapatkan dari admin setelah selesai melakukan transfer) dan klik Select Folder.',
        src: `${G}/l5-02-pilih-folder.jpg`,
        alt: 'Jendela memilih folder Iklan-Saya',
      },
      {
        judul: 'Ketik "mulai"',
        teks: 'Ketik mulai, lalu tekan Enter.',
        src: `${G}/l5-03-ketik-mulai.jpg`,
        alt: 'Kolom pesan berisi kata mulai dengan folder Iklan-Saya terpilih',
      },
      {
        judul: 'Pilih akun iklan, siap digunakan',
        teks: 'Claude membaca CLAUDE.md sendiri, memeriksa akun Anda, lalu menampilkan daftar akun iklan. Pilih akun iklan yang akan dipakai.',
        src: `${G}/l5-04-hasil.jpg`,
        alt: 'Claude menampilkan daftar akun iklan hasil pemeriksaan koneksi',
      },
    ],
    aturan: [
      'Claude menulis rencana. Tulis "rencana disetujui" bila cocok.',
      'Semua dibuat dalam keadaan jeda. Anda memeriksa Pratinjau di Ads Manager.',
      'Iklan baru menyala setelah Anda menulis "saya setuju menyalakan".',
    ],
    selesai: 'Claude menampilkan akun iklan Anda dan mulai bertanya tentang iklan Anda.',
  },

  macet: [
    [
      'Muncul pesan "Tidak dapat mendaftar ke layanan masuk" saat menekan Hubungkan',
      'Alamat server salah, biasanya kurang /ads. Hapus konektornya, lalu tambahkan lagi dengan alamat persis https://mcp.facebook.com/ads',
    ],
    [
      'Akun iklan saya tidak muncul di daftar Claude',
      'Konektor masuk dengan akun Facebook lain. Hubungkan ulang (Langkah 3) dengan akun yang benar.',
    ],
    [
      'Akun iklan muncul tetapi belum bisa dipakai ("Ads MCP is gradually being rolled out")',
      'Meta membuka fitur ini bertahap per akun iklan. Bukan kesalahan Anda dan tidak bisa dipercepat. Pakai akun iklan lain yang sudah aktif, atau coba lagi nanti.',
    ],
    ['Claude bilang akun "kosong" (tanpa Halaman/Instagram)', 'Ulangi Langkah 1: semuanya satu Portofolio Bisnis.'],
    [
      'Konektor sudah ditambah tetapi Claude tidak melihatnya',
      'Mulai sesi baru (sesi lama belum memuat konektor baru).',
    ],
    [
      'Gagal membuat audiens dari situs',
      'Terima Persyaratan Audiens Khusus di Ads Manager (menu Audiens).',
    ],
    [
      'Ada spanduk verifikasi pengiklan',
      'Selesaikan sendiri di Ads Manager; hanya pemilik akun yang bisa.',
    ],
    ['Claude minta kata sandi atau token', 'Jangan berikan. Tidak pernah diperlukan.'],
  ],

  daftarPeriksa: [
    'Halaman, Instagram, dan akun iklan satu Portofolio Bisnis',
    'Tab Code di aplikasi Claude terbuka',
    'Konektor META ADS berstatus Terhubung (akun Facebook yang benar)',
    'Folder berisi CLAUDE.md dan materi',
    'Izin wajah anak dan lisensi musik beres',
    'Iklan diperiksa lewat Pratinjau sebelum dinyalakan',
  ],

  catatanAkhir:
    'Panduan ini bukan jaminan hasil iklan dan bukan produk resmi Meta atau Anthropic. Tampilan menu bisa berubah; bila berbeda dari gambar, cari nama menu yang paling mirip.',
};

export const rupiahPanduan = (n) => `Rp${Number(n).toLocaleString('id-ID')}`;
