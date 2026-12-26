/**
 * Warna untuk permukaan KELUARAN — PDF, kartu PNG yang dikirim ke WhatsApp,
 * dan ringkasan bagikan. SATU sumber; jangan tulis hex di berkas keluaran lagi.
 *
 * ── Kenapa berkas ini ada (4 Agu 2026) ────────────────────────────────────
 * Tiga berkas keluaran (`pdfTheme.ts`, `shareReceipt.ts`, `shareLaporanKas.ts`)
 * masing-masing menyimpan palet sendiri, dan tiap paletnya membawa komentar
 * yang menyatakan dirinya "selaras token app" / "SATU sumber dgn .hero-emerald".
 * Niatnya benar, mekanismenya tidak ada: yang menyalin nilai tak punya cara
 * tahu kalau sumbernya berubah. Hasilnya tiap berkas membeku di generasi token
 * yang berbeda-beda, dan tak satu pun ikut naik saat ambang app dinaikkan
 * AA → AAA:
 *
 *   pdfTheme         pos #047857 · neg #DC2626 · warn #B45309 · line #E5E7EB
 *   shareReceipt     pos #047857 · neg #BE123C · warn #B45309 · line #C5CFDB
 *   shareLaporanKas  pos #047857 · neg #DC2626 · label #9CA3AF (2,50:1 di putih)
 *   token app kini   pos #05543E · neg #941136 · warn #75320B · line #D3E0D8
 *
 * Ini bukan soal rapi-rapi. Kartu PNG-lah yang benar-benar dilihat warga di
 * WhatsApp, dan PDF-lah yang dicetak & diarsipkan — dua permukaan yang paling
 * tak toleran pada abu muda (toner laser memudarkannya lagi). Seluruh kerja
 * kontras app berhenti di layar dan tak pernah sampai ke sini.
 *
 * ── Aturan ────────────────────────────────────────────────────────────────
 * Nilai di sini WAJIB cermin token app (`tailwind.config.js` + `index.css`).
 * Kalau token app berubah, ubah di sini juga — dan jangan menambah warna yang
 * tak punya padanan di app: keluaran bukan tempat memperkenalkan warna baru.
 */

export const CETAK = {
  // Permukaan & garis
  canvas:  '#EEF3F0', // = token `sunken` / body / .app-bg (ringan, 25 Des 2026)
  /* Baris selang-seling EXCEL. Dulu = `canvas`; dipaku di nilai lamanya saat
     kanvas dimudakan — #EEF3F0 nyaris hilang di lembar putih & fotokopi. */
  zebra:   '#CFE6D8',
  surface: '#FFFFFF',
  /* SENGAJA TIDAK sama dgn token `line` sejak app pindah ke mazhab tonal
     (24 Agu 2026). Di LAYAR kartu dipisahkan langkah nada + bayangan bertinta,
     jadi hairline-nya boleh mundur ke whisper (#D3E0D8). Di KERTAS tak ada
     langkah nada (kertasnya putih) dan tak ada bayangan — garis itu SATU-
     SATUNYA pemisah yang tersisa, dan whisper akan hilang di cetakan tinta
     hemat / fotokopi. Nilainya = hairline app SEBELUM mundur, dipindah ke rona
     hutan: satu keluarga warna, kekuatan sesuai medianya. */
  line:    '#B7C8BD', // tepi kartu di kertas — lebih tegas dari `line` layar
  divider: '#D2DCD5', // = hairline antar-baris (.divide-inset), rona hutan

  // Tangga teks — `muted` adalah yang PALING terang yang boleh dipakai
  ink:   '#07160D', // judul & nominal utama
  sub:   '#1D2D23', // = token `ink.sub`, isi tabel
  faint: '#34453B', // = token `ink.faint`, label & caption
  muted: '#47594E', // footer / nomor urut (7,58:1 di putih) — batas bawah

  // Brand & uang (satu hijau, satu merah, satu amber)
  brand: '#0F4C2E', // = token `brand.DEFAULT`, wordmark & aksen tunggal
  pos:   '#05543E', // = token `pos`
  neg:   '#941136', // = token `neg`
  posIsi: '#126B4E', // = token `pos.fill`, bulatan jejak kehadiran
  negIsi: '#AD2D45', // = token `neg.fill`
  warn:  '#75320B', // = token `warn` (diangkat 29 Agu: 6,84 → 7,14 di kanvas baru)

  posTint: '#ECFDF5', // emerald-50 — fill baris saldo di kartu PNG
  negTint: '#FFF1F2', // rose-50 — fill baris saldo NEGATIF (paritas bg-rose-50 KasHadiran.tsx)

  /* Dua warna STATUS jejak kehadiran — kartu Kartu Saya PNG (19 Okt 2026).
     Cermin bulatan jejak in-app: titip = `ring-blue-600`, Sohibul Bait =
     cincin `--gold-songket` (dekoratif; artinya ditulis di legenda). */
  titip: '#2563EB', // blue-600
  emas:  '#E8B651', // = --gold-songket di index.css

  /** Ramp kartu hero — cermin `.hero-emerald` TERANG di index.css (25 Des 2026):
      180deg, stop 0 / 44 / 100%, cahaya rata dari ATAS. Dikunci uji. Teks di atasnya
      wajib putih PENUH — putih beralfa gugur di hijau ini. */
  heroRamp: ['#1C845D', '#157253', '#0F5F43'] as const,
  /** Pil "Defisit" di atas hero: tinta merah di pil putih — cermin `.pil-defisit`. */
  defisit: '#B4232F',
} as const;

/** '#0B1220' → 'FF0B1220'. ExcelJS minta ARGB (alfa di DEPAN), bukan '#rrggbb'. */
export function argb(hex: string): string {
  return 'FF' + hex.replace('#', '').toUpperCase();
}

/** '#0B1220' → [11, 18, 32]. jsPDF minta komponen RGB, bukan string hex. */
export function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}
