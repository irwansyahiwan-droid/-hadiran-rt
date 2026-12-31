const tone = name => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (name, levels) => Object.fromEntries(levels.map(level => [level, tone(`${name}-${level}`)]));

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  /* ── `hover:` DIGERBANG `@media (hover: hover)` ────────────────────────
     App ini touch-first: warga membukanya di HP, dan di HP `:hover` tak
     pernah berarti "kursor di atas" — ia NYANGKUT setelah diketuk sampai
     ada ketukan di tempat lain. Baris yang baru ditinggalkan tetap terlihat
     ter-highlight, jadi terbaca "masih terpilih" padahal tidak.

     Ini BUKAN masalah baru: `.btn-brand`/`.btn-danger` di index.css sudah
     digerbang tangan persis karena ini ("tombol menebal permanen di HP").
     Yang tak pernah ikut = 106 utility `hover:` Tailwind di seluruh app,
     karena Tailwind 3 memancarkan `:hover` telanjang secara default. Satu
     flag menutup semuanya sekaligus; di desktop nol perubahan.

     PRASYARAT yang sudah dipenuhi lebih dulu: 6 kontrol yang dulu cuma
     punya `hover:` (item ExportMenu & FilterChips, 3 tombol borongan
     absensi Jadwal, tombol hapus Talangan) diberi `active:`/`.press`.
     Tanpa itu, menggerbang hover justru membuat keenamnya bisu total di
     HP — satu-satunya perangkat yang dipakai warga. */
  future: { hoverOnlyWhenSupported: true },
  theme: {
    /* ── TANGGA TEBAL, di luar `extend` supaya MENIMPA skala bawaan ───────
       Tangga tipografi app mengatur UKURAN, tinggi baris, dan tracking — tapi
       tak pernah tebal, jadi tebal jadi variabel bebas di 286 call-site.
       Hasilnya terukur 29 Agu 2026: 8 dari 13 kombinasi (jenis elemen × peran
       teks) memakai 2–3 tebal untuk pekerjaan yang sama. Yang paling telak
       BELAH PERSIS DUA — tombol `text-body` 13× semibold lawan 13× bold, badge
       `text-micro` 5× lawan 6× — dan itu mustahil lahir dari peran.
       Bahkan dua komponen BERSAMA tak sepakat: `Tag.tsx` semibold, badge
       `SectionTitle.tsx` bold, untuk pil kecil yang pekerjaannya sama persis.

       Tangganya bersumbu KERJA, bukan ukuran:

         normal      redup — mundur di dalam teks yang ditekankan
         medium      prosa — kalimat, caption, label grafik
         semibold    nilai & kontrol — nominal, tombol, badge, item menu, eyebrow
         bold        judul — h1–h3, judul seksi & kartu
         extrabold   angka besar & wordmark — HANYA bersama `font-display` (Sora)

       `thin/extralight/light/black` dibuang: Inter & Sora variabel memang bisa
       merendernya, dan justru itu bahayanya — ia tersedia tanpa pernah dipilih,
       persis cara `shadow-xl` & `duration-150` masuk ke app ini. */
    fontWeight: {
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
      extrabold: '800',
    },

    /* ── TANGGA ELEVASI, di luar `extend` supaya MENIMPA skala bawaan ──────
       Alasannya identik dgn tangga gerak di bawah: selama `shadow-sm/md/lg/
       xl/2xl/inner` masih ada, tak ada yang menghalangi resep elevasi ke-12
       lahir minggu depan — persis cara 11 yang pertama lahir. Delapan dari
       sebelas itu memang nilai STOK Tailwind: tak seorang pun pernah memilih
       `0 20px 25px -5px rgb(0 0 0 / .1)` untuk app ini, ia cuma tersedia.

       Yang tersisa hanya `none` — dipakai `disabled:shadow-none` di ExportMenu
       untuk mencabut elevasi saat nonaktif, dan itu memang keadaan, bukan
       anak tangga.

       Anak tangganya sendiri KELAS, bukan utility: `.rest` `.lift` `.float`
       `.float-high` di index.css, karena tiap anak tangga berlapis-lapis dan
       punya pasangan mode gelap yang berbeda bentuknya (di gelap separasi
       dipikul ring cahaya, bukan drop). Dijaga `npm run audit:bayangan`. */
    boxShadow: {
      none: 'none',
    },

    /* ── TANGGA GERAK, di luar `extend` supaya menimpa skala bawaan ────────
       Menimpa, bukan menambah: itu intinya. Selama `duration-150/200/300/700`
       masih ada, tak ada yang menghalangi durasi ke-25 lahir minggu depan —
       persis cara 24 durasi pertama lahir. Sekarang nilai di luar tangga
       BUKAN kelas yang ada: ia tak menerbitkan CSS apa pun, dan itu terlihat
       seketika. Pola yang sama dengan tangga tipografi & spasi.

       Nilainya sengaja var(--dur-*) — SATU sumber dengan animasi CSS di
       index.css. Kalau tempo app perlu disetel, geser di satu tempat. */
    transitionDuration: {
      DEFAULT: 'var(--dur-ketuk)',
      0: '0s',
      kilat: 'var(--dur-kilat)',      /* 120ms — keluar kecil, umpan balik ikon   */
      ketuk: 'var(--dur-ketuk)',      /* 160ms — tekan, warna, rotasi chevron     */
      masuk: 'var(--dur-masuk)',      /* 240ms — elemen masuk, buka-tutup panel   */
      lapisan: 'var(--dur-lapisan)',  /* 400ms — lapisan besar                    */
      rayakan: 'var(--dur-rayakan)',  /* 600ms — perayaan, isi bar progres        */
    },
    extend: {
      /* ── Tangga z-index app (SATU sumber, anti-tabrak) ─────────────
         Tier overlay global dari bawah ke atas. Dua tier terbawah pakai
         default Tailwind agar tak ada nilai kembar:
           z-30  = fab     → FAB, sengaja DI BAWAH nav agar tertutup backdrop saat form terbuka
           z-40  = nav     → Header + BottomNav + scrim dismiss-nya
           z-50  = overlay → bottom-sheet, full-page overlay, dropdown menu
         lalu token bernama untuk tier di atasnya:
           z-menu    = Header SAAT menu ⋯ hidup — naik di atas scrim portal z-40
                       (header ber-transform = stacking context; dropdown z-50 di
                       dalamnya tak bisa menembus keluar), tetap di bawah overlay
           z-banner  = kartu Pasang — di atas isi halaman, DI BAWAH nav, scrim & overlay
           z-modal   = modal di ATAS overlay (form bertumpuk) + SuccessOverlay + WelcomeSheet
           z-toast   = Toaster — SELALU paling atas & sendirian (jangan ada yg menyamai)
           z-tooltip = InfoTip portal — HARUS di atas toast agar tak pernah tertutup modal/toast manapun */
      zIndex: {
        fab: '30',
        /* nav & scrim ditambahkan 4 Agu 2026. Sebelumnya keduanya sama-sama
           `z-40` mentah, jadi yang menang cuma karena scrim di-portal ke
           <body> = lebih akhir di DOM. Kalau urutan itu terbalik, ketukan
           di nav saat menu terbuka akan PINDAH TAB tanpa menutup menu.
           Urutan chrome sekarang eksplisit: nav 40 < scrim 42 < menu 45. */
        /* Kartu "Pasang Hadiran RT": DI BAWAH nav, scrim & overlay (26 Des 2026).
           Dulu 55, jadi ia menumpang di atas Kartu Saya & sheet mana pun yang
           dibuka dari Beranda dan menutupi nama warga (simulator iPhone). */
        banner: '35',
        nav: '40',
        scrim: '42',
        menu: '45',
        /* `overlay` (sheet & dropdown) ditambahkan 17 Agu. Tier ini SUDAH ada
           sejak lama dan dipakai 20x — hanya saja tanpa nama, ditulis `z-50`
           mentah di tiap call-site. Itu bukan sekadar tak rapi: tier yang tak
           bernama membuat tetangganya gampang ditulis mentah juga, dan dua
           penangkap klik dropdown memang berakhir di `z-40` — nilai yang sama
           persis dgn `nav`, sehingga ketukan di bar nav MEMINDAHKAN TAB alih-alih
           menutup menu (diuji & diperbaiki di commit yang sama). Nilainya tidak
           berubah; yang berubah cuma: sekarang ia punya nama. */
        overlay: '50',
        modal: '60',
        toast: '70',
        tooltip: '80',
      },
      fontFamily: { display: ['var(--font-display)'] },
      fontSize: {
        display:  ['2.375rem', { lineHeight: '1.05', letterSpacing: '-0.03em'  }], // 38px — nominal hero, wordmark
        headline: ['1.75rem',  { lineHeight: '1.15', letterSpacing: '-0.022em' }], // 28px — judul besar / angka menonjol
        title:    ['1.375rem', { lineHeight: '1.25', letterSpacing: '-0.015em' }], // 22px — JUDUL HALAMAN
        subtitle: ['1.125rem', { lineHeight: '1.35', letterSpacing: '-0.008em' }], // 18px — judul kartu / seksi / sheet
        amount:   ['1.0625rem',{ lineHeight: '1.3',  letterSpacing: '-0.005em' }], // 17px — nominal menonjol
        body:     ['1rem',{ lineHeight: '1.55', letterSpacing: '0'        }], // 16px — isi list/baris
        caption:  ['0.8125rem',{ lineHeight: '1.45', letterSpacing: '0.005em'  }], // 13px — tanggal, teks sekunder
        micro:    ['0.75rem',{ lineHeight: '1.35', letterSpacing: '0.02em', fontWeight: '600' }], // 12px — badge, nomor. Spasi .06 → .02em (25 Des 2026): .06 itu irama label KAPITAL, sedangkan kelas ini dipakai kalimat & tanggal. Bobot BAWAAN 600 (1 Okt 2026): di 12px "medium" terbaca memudar — varian C dipilih user. Kelas font-* eksplisit tetap menang.
        overline: ['0.75rem',{ lineHeight: '1.2',  letterSpacing: '0.09em'   }], // 12px kapital — label eyebrow
      },
      // Kanal RGB membuat pengubah opasitas seperti bg-brand/10 tetap bekerja.
      colors: {
        gray: scale('slate', [50,100,200,300,400,500,600,700,800,900,950]),
        brand: {
          DEFAULT: tone('action'), tint: tone('mint'), 'tint-gelap': tone('pine'),
          600: tone('action'), 500: tone('action'), link: tone('action'), linkDark: tone('aqua'),
        },
        pos: { DEFAULT: tone('action'), dark: tone('aqua'), fill: tone('action'), 'dark-fill': tone('aqua') },
        neg: { DEFAULT: tone('loss'), dark: tone('rose'), fill: tone('loss'), 'dark-fill': tone('rose') },
        warn: { DEFAULT: tone('amber'), dark: tone('honey') },
        setor: { DEFAULT: tone('blue'), 600: tone('blue'), 500: tone('sky') },
        white: tone('white'), black: tone('black'),
        surface: tone('surface'), sunken: tone('canvas'), line: tone('line'),
        control: { DEFAULT: tone('control'), dark: tone('control') },
        pilihan: { DEFAULT: tone('line'), dark: tone('line') },
        ink: { DEFAULT: tone('ink'), sub: tone('secondary'), faint: tone('secondary') },
      },
    },
  },
  plugins: [],
};
