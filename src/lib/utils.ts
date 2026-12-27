
export function formatRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('id-ID');
  if (amount < 0) return `-Rp${formatted}`;
  if (amount > 0) return `+Rp${formatted}`;
  return `Rp${formatted}`;
}

export function formatRupiahPlain(amount: number): string {
  return `Rp${Math.abs(amount).toLocaleString('id-ID')}`;
}

/** Nominal BERTANDA untuk SALDO yang bisa minus ("-Rp450.000"). `formatRupiahPlain`
 *  sengaja `Math.abs` (dipakai baris yang tandanya ditulis sendiri: "+…" masuk,
 *  "-…" keluar) — jadi SALDO yang lewat sana tanpa tanda tampil POSITIF. Terjadi
 *  19 Okt 2026: sheet "Setor ke Kas Besar RT" menulis "Saldo hadiran: Rp450.000"
 *  berwarna hijau saat saldo −Rp450.000 — bendahara membaca ada sisa untuk
 *  disetor padahal kasnya defisit. Saldo apa pun WAJIB lewat sini. */
export function formatRupiahBertanda(amount: number): string {
  return (amount < 0 ? '-' : '') + formatRupiahPlain(amount);
}

/** Nominal ber-ARAH: `arah` dipasang di depan BESARAN — "+Rp…" masuk, "-Rp…"
 *  keluar/pengurang. NOL tak punya arah: "Rp0", bukan "-Rp0" (20 Okt 2026).
 *  Dua puluh call-site menulis tandanya sendiri (`'-' + formatRupiahPlain(n)`),
 *  jadi baris yang SAH bernilai nol — "Talangan Belum Lunas" tiap kali semua
 *  lunas, yang justru keadaan yang diminta aturan RT — tercetak "-Rp0" amber,
 *  seolah masih ada yang terutang. Preseden: tabel PDF Kas Hadiran (NIHIL)
 *  & kartu ringkasan (`val > 0`) sudah menolak tanda di nol. */
/** Tarikan TANPA Sohibul Bait itu keadaan SAH (form tambah/revisi jadwal
 *  memberi pilihan kosong) — dan namanya kata yang SAMA dgn pilihan itu,
 *  bukan "—" / "-" yang terbaca seperti data hilang (20 Okt 2026, persetujuan
 *  user; terukur: tarikan #71 tercetak "—" di daftar Jadwal, PDF, Excel & WA). */
export const SOHIBUL_KOSONG = 'Belum ditentukan';
export function namaSohibul(t: { sohibul_bait?: { nama: string } | null }): string {
  return t.sohibul_bait?.nama ?? SOHIBUL_KOSONG;
}

export function formatRupiahArah(besaran: number, arah: '+' | '-'): string {
  return (besaran === 0 ? '' : arah) + formatRupiahPlain(besaran);
}

/**
 * Ubah error Supabase/Postgres jadi pesan yang manusiawi (Bahasa Indonesia),
 * dan catat detail mentahnya ke console untuk debug. JANGAN tampilkan
 * error.message mentah ke warga — kode SQL seperti "duplicate key value..."
 * bikin bingung & tidak premium.
 *
 * Pakai: showToast(pesanError(error, 'Gagal menyimpan'), 'error')
 */
export function pesanError(error: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  // Selalu simpan detail mentah untuk diagnosa.
  if (error) console.error('[pesanError]', error);

  const e = error as { code?: string; message?: string } | null | undefined;
  const code = e?.code;
  const msg = (e?.message ?? '').toLowerCase();

  // Petakan kode/pola umum Postgres & PostgREST ke kalimat ramah.
  if (code === '23505' || msg.includes('duplicate')) return 'Data ini sudah ada — tidak bisa ditambah dua kali.';
  if (code === '23503') return 'Data masih terkait catatan lain, jadi tidak bisa diubah/dihapus.';
  if (code === '23514' || msg.includes('check constraint')) return 'Nilai yang dimasukkan tidak valid.';
  if (code === '23502') return 'Ada kolom wajib yang masih kosong.';
  if (code === '42501' || msg.includes('row-level security') || msg.includes('permission')) return 'Akses ditolak. Pastikan kamu masuk sebagai Bendahara.';
  if (msg.includes('failed to fetch') || msg.includes('network')) return 'Koneksi bermasalah. Periksa internet lalu coba lagi.';
  // Request dipotong oleh batas sabar di `lib/supabase.ts` — jaringan hidup tapi
  // tak menjawab. Bedakan dari putus total: yang ini pantas dicoba lagi.
  const nama = (error as { name?: string } | null | undefined)?.name ?? '';
  if (nama === 'TimeoutError' || nama === 'AbortError' || msg.includes('abort')) {
    return 'Server lama tak menjawab. Coba lagi.';
  }

  return fallback;
}

/** Sensor nominal saat mode privasi aktif: ganti angka dgn bullet, "Rp" tetap.
 *  `dots` mengatur lebar sensor agar proporsional dgn ukuran teks aslinya. */
export function maskRp(rendered: string, hidden: boolean, dots = 6): string {
  if (!hidden) return rendered;
  const t = rendered.trimStart();
  const sign = t.startsWith('-') ? '-' : t.startsWith('+') ? '+' : '';
  return `${sign}Rp${'•'.repeat(dots)}`;
}

/** Haptic feedback ringan untuk interaksi utama (no-op bila perangkat tak mendukung). */
export function haptic(pattern: number | number[] = 8): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { navigator.vibrate(pattern); } catch { /* abaikan */ }
  }
}

/**
 * Sisi JANGKAR popover yang muat di layar, dipilih dari posisi PEMICU saat
 * dibuka — bukan keputusan call-site (26 Sep 2026).
 *   'kanan' = tepi kanan popover sejajar tepi kanan pemicu (terbuka ke kiri)
 *   'kiri'  = tepi kiri popover sejajar tepi kiri pemicu (terbuka ke kanan)
 *
 * Kenapa diturunkan, bukan dipilih: menu Ekspor memakai `align="left"` yang
 * diputuskan saat tombolnya masih di KIRI toolbar (29888ef). Kepala halaman
 * lalu memindahkannya ke kanan, keputusan itu tertinggal, dan menunya meluber
 * 54px keluar layar di SEMUA lebar ("Ekspor Exce…"). Popover urutan
 * FilterChips kena kebalikannya: ia dipaku rata kanan, dan di 320/360px
 * tombolnya turun ke KIRI baris kedua → popover keluar 38px ke kiri.
 * Posisi pemicu berubah menurut lebar layar & isi, jadi sisinya wajib
 * dihitung saat itu juga.
 *
 * Utamakan sisi yang searah letak pemicu (pemicu di paruh kanan → buka ke
 * kiri); kalau sisi itu tak muat, pakai sisi lawannya.
 */
export function sisiPopover(
  pemicu: { left: number; right: number },
  lebarPopover: number,
  lebarLayar: number,
  tepi = 8,
): 'kiri' | 'kanan' {
  const muatKanan = pemicu.right - lebarPopover >= tepi;
  const muatKiri = pemicu.left + lebarPopover <= lebarLayar - tepi;
  const diParuhKanan = (pemicu.left + pemicu.right) / 2 > lebarLayar / 2;
  if (diParuhKanan) return muatKanan ? 'kanan' : 'kiri';
  return muatKiri ? 'kiri' : 'kanan';
}

/** Spasi tak-putus. */
const NBSP = ' ';

/**
 * "26 Sep 2026" → "26 Sep 2026" dgn spasi TAK-PUTUS di antara tanggal, bulan,
 * tahun, supaya satu tanggal tak pernah terbelah di ujung baris.
 *
 * Terukur 26 Sep 2026 sebelum ini ada: judul hero Jadwal (warga & bendahara)
 * di 360px — lebar ACUAN app — berbunyi "Tarikan ke-20 · Min, 13 Sep" lalu
 * "2026" sendirian di baris kedua; di 320px hal yang sama terjadi di baris
 * jadwal Beranda, Jadwal bendahara (37 baris), dan kepala kartu Kas Hadiran.
 * Nama HARI sengaja masih boleh lepas ("Min," / "13 Sep 2026"): di kepala
 * kartu Kas Hadiran @320 tanggal utuhnya (101px) lebih lebar dari ruangnya
 * (92px), jadi mengunci seluruhnya membuat teks meluber ke Tag di sebelahnya.
 */
export function tanggalUtuh(teks: string): string {
  return teks.replace(/(\d{1,2}) (\p{L}+) (\d{4})/gu, `$1${NBSP}$2${NBSP}$3`);
}

/**
 * Ikat frasa yang tak boleh terbelah di ujung baris — untuk teks BEBAS yang
 * dirender di layar (keterangan, judul aktivitas): "Tarikan #N", "Kas RT", dan
 * tanggal ("26 Sep 2026", lewat `tanggalUtuh`).
 *
 * Terukur 26 Sep 2026 di Riwayat Aktivitas @390px: 81 baris berakhir dgn SATU
 * kata sendirian, 50 di antaranya "#20)" terlepas dari "(Tarikan" — keterangan
 * yang ditulis app sendiri saat talangan dilunasi ("Talangan lunas — Nama
 * (Tarikan #20)"), dan 5 "RT" terlepas dari "Kas". Hanya untuk LAYAR: data yang
 * disimpan, dicari, atau diekspor tetap memakai teks aslinya.
 *
 * "Kas Hadiran" ikut sejak 26 Sep 2026 (@360px: "SALDO KAS / HADIRAN" di hero
 * Beranda, "28 Agu · Kas / Hadiran" di baris Kas RT). Kedua nama kas dicocokkan
 * TANPA peduli huruf besar-kecil — keterangan bebas ditulis campur ("Setoran
 * kas hadiran Ke Kas RT") — dan hurufnya dipertahankan apa adanya.
 */
export function ikatFrasa(teks: string): string {
  return tanggalUtuh(teks)
    .replace(/Tarikan #/g, `Tarikan${NBSP}#`)
    .replace(/\b(kas) (rt|hadiran)\b/gi, `$1${NBSP}$2`)
    // Tanda pisah tak pernah MEMBUKA baris (28 Sep 2026: "… terverifikasi" /
    // "— warga tidak bisa…" di Tentang @320) — ia terikat ke kata sebelumnya.
    .replace(/ — /g, `${NBSP}— `)
    // Awalan SATU huruf bertanda hubung tak ditinggal sendirian di ujung baris
    // (25 Des 2026: "… Rapihin U-" / "Dith." di Kas RT @320). U+2060 = perekat
    // selebar nol, jadi tanda hubungnya tetap tanda hubung biasa.
    .replace(/(?<!\p{L})(\p{L})-(?=\p{L})/gu, '$1-\u2060');
}

/**
 * Tanggal penuh untuk LAYAR: "Sab, 26 Sep 2026" (tanggal tak terbelah, lihat
 * `tanggalUtuh`). Excel tak lagi memakai teks ini sejak 29 Sep 2026 — selnya
 * tanggal sungguhan (`selTanggal` di `excelStyle.ts`), jadi opsi `polos`
 * (teks tanpa spasi tak-putus, khusus sel Excel) dibuang bersama pemakainya.
 */
/** Tanggal HARI INI di zona waktu PERANGKAT, "YYYY-MM-DD" — untuk kolom
 *  `date` (19 Okt 2026). BUKAN `new Date().toISOString().slice(0, 10)`: itu
 *  tanggal UTC, dan WIB = UTC+7, jadi antara 00:00–07:00 WIB "hari ini"
 *  versi UTC masih KEMARIN. Bukan hipotesis — data produksi memuat empat
 *  pembayaran talangan pukul ±05.00 WIB yang tercatat sehari terlalu awal,
 *  dan pembayaran dini hari tanggal 1 jatuh ke bulan/triwulan sebelumnya di
 *  laporan. Warga & bendahara memakai HP ber-zona WIB, jadi zona perangkat
 *  = zona RT. */
export function tanggalHariIni(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Tanggal yang SAMA (bulan & hari) di tahun pertama yang jatuh SESUDAH
 *  `hariIni` — isian bawaan "Tetapkan target <tahun>" sesudah target lama
 *  berakhir (21 Okt 2026): 31 Des 2026 dibuka 15 Jan 2027 → 31 Des 2027.
 *  29 Feb di tahun bukan kabisat jadi 28 Feb. Semua "YYYY-MM-DD". */
export function tanggalSetahunLagi(tanggal: string, hariIni: string = tanggalHariIni()): string {
  const [y0, m, d] = tanggal.split('-').map(Number);
  const p = (n: number) => String(n).padStart(2, '0');
  const kabisat = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  let y = y0;
  let hasil: string;
  do {
    y++;
    hasil = `${y}-${p(m)}-${p(m === 2 && d === 29 && !kabisat(y) ? 28 : d)}`;
  } while (hasil <= hariIni);
  return hasil;
}

/** Selisih HARI KALENDER dari hari ini (zona perangkat) ke kolom `date`
 *  "YYYY-MM-DD": 0 = hari ini, negatif = sudah lewat (19 Okt 2026).
 *  Dulu `Math.ceil((new Date(tgl) - Date.now()) / 86400000)` — `new Date(tgl)`
 *  itu 07.00 WIB, jadi hitungannya berganti di jam 7 pagi, bukan tengah malam:
 *  "74 hari lagi" sebelum 07.00 lalu "73" sesudahnya, dan tenggat 31 Des
 *  masih "0 hari lagi" pada 1 Jan pukul 06.00 alih-alih "lewat". */
export function selisihHari(tanggal: string, kini: Date = new Date()): number {
  const [y, m, d] = tanggal.slice(0, 10).split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(kini.getFullYear(), kini.getMonth(), kini.getDate())) / 86400000);
}

/** Label WAKTU tarikan yang belum selesai (20 Okt 2026, kata disetujui user):
 *  "Hari ini" · "Besok" · "Belum dicatat" (tanggal lewat, belum diproses).
 *  Hari lain `null` — tanggalnya sudah cukup. Dulu daftar memajang tanggal
 *  saja di keempat keadaan: Jumat & Sabtu tak menyebut "Besok"/"Hari ini",
 *  dan Selasa sesudahnya #25 masih tampil sbg "Jadwal Berikutnya" bertanggal
 *  lampau tanpa tanda apa pun. Hari KALENDER zona perangkat (`selisihHari`). */
export type LabelHari = { teks: 'Hari ini' | 'Besok' | 'Belum dicatat'; nada: 'pos' | 'warn' };
export function labelHariTarikan(t: { tanggal: string; status?: string | null }, kini: Date = new Date()): LabelHari | null {
  if (!t.tanggal || t.status === 'selesai') return null;
  const h = selisihHari(t.tanggal, kini);
  if (h === 0) return { teks: 'Hari ini', nada: 'pos' };
  if (h === 1) return { teks: 'Besok', nada: 'pos' };
  if (h < 0) return { teks: 'Belum dicatat', nada: 'warn' };
  return null;
}

/** Kenapa saldo Kas Hadiran minus, dan jadi berapa kalau talangannya lunas
 *  (27 Des 2026). Saldo minus DISENGAJA — talangan ditutup penuh dari kas —
 *  tapi layar dulu cuma berkata "Defisit" tanpa sebab. Menyebut talangan sbg
 *  sebabnya hanya bila melunasinya memang membuat saldo tak minus lagi.
 *  `null` = tak ada talangan, tak ada yang perlu diterangkan. */
export function kalimatSaldoTalangan(saldo: number, talangan: number, tulis: (n: number) => string = formatRupiahBertanda): string | null {
  if (talangan <= 0) return null;
  const nanti = saldo + talangan;
  const jadi = `saldo jadi\u00A0${tulis(nanti)}.`;
  if (saldo < 0 && nanti >= 0) return `Saldo minus karena talangan belum lunas. Kalau semua lunas, ${jadi}`;
  return `Kalau semua talangan lunas, ${jadi}`;
}

export function formatTanggal(dateStr: string): string {
  const date = new Date(dateStr);
  return tanggalUtuh(date.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }));
}

/**
 * Label kepala kelompok tanggal untuk daftar transaksi: "Hari ini" / "Kemarin"
 * untuk dua hari terakhir, selebihnya tanggal penuh. Warga membaca daftar dari
 * atas, jadi dua hari terdekat lebih cepat dikenali lewat kata daripada angka.
 * Perbandingan dilakukan pada tanggal LOKAL (bukan UTC) agar tidak meleset
 * sehari untuk warga di WIB.
 */
export function labelTanggalRelatif(dateStr: string): string {
  const kunci = (d: Date) =>
    `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const d = new Date(dateStr);
  const now = new Date();
  const kemarin = new Date(now);
  kemarin.setDate(now.getDate() - 1);

  if (kunci(d) === kunci(now)) return 'Hari ini';
  if (kunci(d) === kunci(kemarin)) return 'Kemarin';
  return formatTanggal(dateStr);
}

export function formatTanggalShort(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Tanggal untuk BARIS DAFTAR yang sempit: "16 Agu" untuk tahun berjalan,
 * "16 Agu 2025" untuk tahun lain. Tanpa nama hari.
 *
 * Dipakai daftar mutasi Kas RT, yang tidak mengelompokkan per tanggal (jadi
 * tiap baris memikul tanggalnya sendiri) dan hanya punya ~120px untuk tanggal
 * DAN kategori sekaligus. Ketiga bentuk lain gagal di lebar itu, masing-masing
 * dengan caranya: `formatTanggal` penuh terpotong tepat di TAHUN
 * ("Min, 16 Agu 202…"); memaksa tahun selalu tampil menyisakan ruang yang
 * memotong kategori jadi satu huruf ("16 Agu 2026 · H…"); dan
 * `formatTanggalShort` membuang tahun SELAMANYA, yang menyesatkan begitu
 * mutasi mencakup lebih dari satu tahun buku.
 *
 * Menyembunyikan tahun HANYA saat ia sudah tersirat (tahun ini) adalah pola
 * yang sama dipakai klien surel arus utama, dan aman di sini karena tahun
 * lampau tetap dicetak. Tanggal lengkap berikut nama harinya tetap tampil di
 * sheet detail, jadi tak ada informasi yang benar-benar hilang.
 */
export function formatTanggalRingkas(dateStr: string, sekarang: Date = new Date()): string {
  const date = new Date(dateStr);
  const tahunLain = date.getFullYear() !== sekarang.getFullYear();
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    ...(tahunLain ? { year: 'numeric' } : {}),
  });
}

/**
 * SATU SUMBER rumus Saldo Kas Hadiran. Dipakai dashboard (Beranda) & halaman
 * Kas Hadiran supaya angkanya tak pernah drift bila salah satu diubah.
 *
 *   saldo = kas terkumpul − talangan belum lunas − setoran ke Kas RT
 *
 * Saldo SENGAJA bisa NEGATIF: talangan ditutup penuh (Rp50.000) dari kas, jadi
 * saat banyak talangan belum lunas saldo bisa minus. Kalau minus, dananya
 * ditalangi Kas RT (kebijakan pengurus — TIDAK dicatat sbg transaksi terpisah).
 * Jadi saldo negatif itu normal, bukan bug.
 */
export function hitungSaldoHadiran(
  totalKasTerkumpul: number,
  totalTalanganBelumLunas: number,
  totalSetor: number,
): number {
  return totalKasTerkumpul - totalTalanganBelumLunas - totalSetor;
}


/**
 * Ukuran huruf (px) yang membuat teks selebar `lebarTeks` (diukur pada `maksPx`)
 * muat di ruang `tersedia`. Angka pendek dapat ukuran penuh; yang panjang
 * menyusut SEPERLUNYA, tak pernah lebih kecil dari `minPx`.
 *
 * Dipakai kaki stat hero (3 kolom). Kenapa perlu: sampai 20 Agu 2026 ukurannya
 * `clamp()` TETAP yang dikalibrasi ke satu panjang angka — komentarnya sendiri
 * mencatat "nol margin — angka sedigit lebih panjang langsung menabrak". Sapuan
 * populasi ekstrem membuktikan digit itu sudah dalam jangkauan: pada kas
 * 8 digit ketiga nominal SALING MENIMPA di 360px (terlihat di screenshot,
 * bukan disimpulkan dari angka). "Terkumpul" itu total kumulatif — ia cuma naik.
 *
 * Menyusutkan huruf, BUKAN membulatkan angka: kaki ini menyebut UANG, dan
 * "Rp55,2 jt" adalah pernyataan yang berbeda dari "Rp55.200.000".
 */
export function ukuranMuat(tersedia: number, lebarTeks: number, maksPx: number, minPx: number): number {
  if (!(tersedia > 0) || !(lebarTeks > 0)) return maksPx;
  const aman = tersedia * 0.97;              // sisakan ~3% agar tepi tak mepet
  if (lebarTeks <= aman) return maksPx;
  return Math.max(minPx, Math.floor((aman / lebarTeks) * maksPx * 10) / 10);
}
