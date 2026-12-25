import { useEffect, useState } from 'react';
import { FileText, RefreshCw, ArrowDownLeft, ArrowUpRight, AlertTriangle, Share2, CalendarCheck, Loader2 } from 'lucide-react';
import OverlayHeader, { OverlayAction } from '../components/layout/OverlayHeader';
import EmptyState from '../components/EmptyState';
import Tag from '../components/Tag';
import ErrorState from '../components/ErrorState';
import { useBackDismiss } from '../hooks/useBackDismiss';
import { useDialog } from '../hooks/useDialog';
import { useClosePhase } from '../hooks/useClosePhase';
import { fetchRekapLengkap, fetchSnapshotKas } from '../lib/laporan';
import { formatRupiahPlain, haptic, formatRupiahBertanda, formatRupiahArah } from '../lib/utils';
import { showToast } from '../lib/toast';
import { useAksiBerat } from '../lib/hooks';
import { shareLaporanKas, rpBertanda } from '../lib/shareLaporanKas';
import { tanggalBerkas } from '../lib/shareReceipt';
import type { LaporanKasCard } from '../lib/shareLaporanKas';
import type { RekapTriwulan, SnapshotKas } from '../lib/laporan';
import MetaPisah from '../components/MetaPisah';
import FilterChips from '../components/FilterChips';
import { useUmumkanHasil } from '../hooks/useUmumkanHasil';

interface Props {
  open: boolean;
  onClose: () => void;
}

/** `talangan` opsional: hanya Kas Hadiran yang punya baris ini. Ditampilkan
 *  di BAWAH baris saldo sbg info tambahan — SENGAJA tidak mengurangi `saldo`
 *  ("Belum Disetor" = masuk − keluar saja). Talangan itu bagian alur proses
 *  tarikan (yg absen ditalangi dulu), bukan bagian "sudah/belum disetor" yang
 *  jadi hasil akhir laporan tutup buku — lihat komentar `laporan.ts`.
 *
 *  `saldoAwal` opsional: hanya Kas RT (& hanya triwulan yang benar-benar
 *  memilikinya, mis. Triwulan I 2026) yang punya baris ini — persis caption
 *  hero `KasRT.tsx` (`saldoAwal > 0 && …`). Ditampilkan di ATAS "Masuk" &
 *  BUKAN pengurang: `masuk` di sini sudah pemasukan NYATA saja (Saldo Awal
 *  dikecualikan sebelum sampai ke komponen ini, lihat `laporan.ts`). */
/** Tinta nominal tanpa arah: transfer antar-kas & nominal NOL. */
const NETRAL = 'text-gray-900 dark:text-gray-100';

function Ledger({ judul, saldoAwal, masuk, keluar, keluarLabel = 'Keluar', keluarTransfer = false, saldo, saldoLabel = 'Saldo akhir', talangan }: {
  judul: string; saldoAwal?: number; masuk: number; keluar: number; keluarLabel?: string;
  /** Baris keluar = PINDAHAN antar-kas (Setor ke Kas RT), bukan uang hilang →
      tinta netral + ikon biru, persis panel "Alur Kas Hadiran" & kartu PNG. */
  keluarTransfer?: boolean;
  saldo: number; saldoLabel?: string; talangan?: number;
}) {
  return (
    <div className="rounded-2xl inset-soft p-3">
      <p className="text-micro font-semibold uppercase tracking-wide text-ink-faint dark:text-gray-400 mb-2">{judul}</p>
      <div className="space-y-2">
        {!!saldoAwal && (
          <div className="flex items-center justify-between text-caption">
            <span className="text-gray-500 dark:text-gray-400">Saldo Awal</span>
            <span className={`shrink-0 whitespace-nowrap font-display font-semibold tabular-nums ${saldoAwal < 0 ? 'text-neg dark:text-rose-400' : 'text-gray-700 dark:text-gray-300'}`}>{formatRupiahBertanda(saldoAwal)}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-caption">
          <span className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400">
            {/* Ikon = token yang SAMA dgn nominal di kanannya (5 Agu 2026).
                Sama persis dgn panel "Alur Kas Hadiran" kemarin: emerald-500 &
                rose-500 jauh lebih terang dari `pos`/`neg` di baris yang sama,
                jadi satu panel membawa dua hijau + dua merah — dilarang
                DESIGN.stitch §7. Berkas ini terlewat waktu sweep kemarin. */}
            <ArrowDownLeft className="w-3.5 h-3.5 text-pos dark:text-pos-dark" /> Masuk
          </span>
          {/* NOL tak punya arah (21 Okt 2026, disetujui user): tinta netral
              untuk Rp0, persis `formatRupiahArah` yang membuang tandanya.
              Ikon tetap berwarna — ia menandai JENIS baris, bukan nilainya.
              Kembarannya di kartu PNG (`shareLaporanKas`) & PDF triwulan. */}
          <span className={`shrink-0 whitespace-nowrap font-display font-semibold tabular-nums ${masuk === 0 ? NETRAL : 'text-pos dark:text-emerald-400'}`}>{formatRupiahPlain(masuk)}</span>
        </div>
        <div className="flex items-center justify-between text-caption">
          <span className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400">
            {/* Satu pernyataan dgn DOKUMEN yang layar ini hasilkan (26 Sep
                2026). Kartu PNG (`shareLaporanKas`) & PDF triwulan menulis
                keluar BERTANDA minus, dan "Setor ke Kas RT" dgn tinta NETRAL —
                setoran itu pindahan ke Kas RT, bukan kerugian (aturan yang
                sama dgn panel Alur Kas Hadiran). Layarnya dulu merah tanpa
                tanda: warga yang membandingkan layar dgn kartu di grup WA
                melihat dua versi fakta yang sama. */}
            <ArrowUpRight className={`w-3.5 h-3.5 ${keluarTransfer ? 'text-blue-700 dark:text-blue-400' : 'text-neg dark:text-neg-dark'}`} /> {keluarLabel}
          </span>
          <span className={`shrink-0 whitespace-nowrap font-display font-semibold tabular-nums ${keluarTransfer || keluar === 0 ? NETRAL : 'text-neg dark:text-rose-400'}`}>{formatRupiahArah(keluar, '-')}</span>
        </div>
        <div className="flex items-center justify-between text-caption pt-2 border-t border-control dark:border-control-dark">
          <span className="font-semibold text-gray-700 dark:text-gray-300">{saldoLabel}</span>
          <span className={`shrink-0 whitespace-nowrap font-display font-semibold tabular-nums ${saldo < 0 ? 'text-neg dark:text-rose-400' : 'text-gray-900 dark:text-gray-100'}`}>
            {saldo < 0 ? '-' : ''}{formatRupiahPlain(saldo)}
          </span>
        </div>
        {talangan !== undefined && (
          <div className="flex items-center justify-between text-caption">
            <span className="inline-flex items-center gap-2 text-gray-500 dark:text-gray-400">
              <AlertTriangle className="w-3.5 h-3.5 text-warn dark:text-warn-dark" /> Talangan belum lunas
            </span>
            {/* Nominal ledger ini `shrink-0 whitespace-nowrap` (20 Okt 2026), resep
                panel Alur Kas Hadiran: @320px "-Rp1.400.000" patah SESUDAH tanda
                minus — "-" tertinggal sendirian di baris atas. Dulu tak terlihat
                `audit:kata-patah` karena tandanya simpul teks terpisah. */}
            <span className={`shrink-0 whitespace-nowrap font-display font-semibold tabular-nums ${talangan === 0 ? NETRAL : 'text-warn dark:text-amber-400'}`}>{formatRupiahArah(talangan, '-')}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Kerangka memuat — cermin anatomi hero & kartu triwulan di bawah ──────
   Bar dipasang `inline-block` DI DALAM baris teks berkelas huruf yang sama dgn
   aslinya, jadi tinggi tiap baris lahir dari line-height tangga huruf, bukan
   dari `h-[Npx]` yang harus ditebak ulang tiap tangga bergeser. */
const barHero = 'inline-block align-middle rounded-full skeleton skeleton-hero';
const bar = 'inline-block align-middle rounded-full skeleton';
/* Di atas `inset-soft` (#EAEFEC) `.skeleton` (#E8EDEA) praktis SEWARNA — bar
   lenyap dan panel ledger terbaca kosong. `.skeleton-bar` (#D2DDD6 / gelap
   #34453B) nada yang lahir untuk permukaan redup — SENDIRIAN, tanpa `.skeleton`:
   digabung, `.dark .skeleton` (ditulis sesudahnya) menimpa nada gelapnya dan bar
   lenyap lagi di mode gelap. Preseden: indikator `BannerSkeleton`. */
const barRedup = 'inline-block align-middle rounded-full skeleton-bar';

function HeroKerangka() {
  return (
    <div className="relative overflow-hidden rounded-3xl hero-emerald px-6 py-5 max-[359px]:px-5" style={{ boxShadow: 'var(--hero-shadow)' }}>
      <div className="relative flex items-center gap-2 mb-3">
        <span className="h-4 w-4 shrink-0 rounded-lg skeleton skeleton-hero" />
        <p className="text-micro"><span className={`${barHero} h-2.5 w-36`} /></p>
      </div>
      <p className="relative text-micro mb-1"><span className={`${barHero} h-2.5 w-48`} /></p>
      <span className="relative block text-[clamp(1.625rem,8.4vw,2.375rem)] leading-none mb-3">
        <span className="inline-block h-[1em] w-3/5 align-top rounded-xl skeleton skeleton-hero" />
      </span>
      {/* Panel kiri berlabel SATU baris, kanan DUA ("HADIRAN / BELUM DISETOR")
          — baris flex meregangkan keduanya setinggi yang kanan, sama dgn aslinya. */}
      <div className="relative flex flex-wrap gap-2 mb-4">
        {[1, 2].map((n) => (
          <div key={n} className="flex min-w-max grow basis-0 flex-col justify-between rounded-2xl bg-black/10 px-3 py-2">
            <div>
              {Array.from({ length: n }).map((_, i) => (
                <p key={i} className="text-micro"><span className={`${barHero} h-2 w-20`} /></p>
              ))}
            </div>
            <p className="text-caption"><span className={`${barHero} h-3 w-24`} /></p>
          </div>
        ))}
      </div>
      {/* Tombol asli PUTIH di kedua tema, jadi barnya pun satu nada di kedua tema:
          brand tipis (label aslinya bertinta brand), bukan `.skeleton` yang di
          mode gelap jadi garis hitam pekat di atas putih. */}
      <div className="relative min-h-[44px] rounded-2xl bg-white py-3 text-center text-body">
        <span className="inline-block h-3.5 w-48 max-w-[70%] align-middle rounded-full bg-brand/15" />
      </div>
    </div>
  );
}

function BarisKerangka({ kiri = 'w-24', kanan = 'w-20', className = '' }: { kiri?: string; kanan?: string; className?: string }) {
  /* `<span>` pembungkus WAJIB: sebagai anak flex ia jadi blok berisi SATU kotak
     baris `text-caption`, jadi tingginya = line-height, bukan tinggi bar 12px. */
  return (
    <div className={`flex items-center justify-between text-caption ${className}`}>
      <span><span className={`${barRedup} h-3 ${kiri}`} /></span>
      <span><span className={`${barRedup} h-3 ${kanan}`} /></span>
    </div>
  );
}

/** Cermin `Ledger`: `atas` baris biasa, lalu baris bergaris (saldo), lalu `bawah` baris. */
function LedgerKerangka({ atas, bawah }: { atas: number; bawah: number }) {
  return (
    <div className="rounded-2xl inset-soft p-3">
      <p className="text-micro mb-2"><span className={`${barRedup} h-2.5 w-24`} /></p>
      <div className="space-y-2">
        {Array.from({ length: atas }).map((_, i) => <BarisKerangka key={`a${i}`} />)}
        <BarisKerangka className="pt-2 border-t border-control dark:border-control-dark" kiri="w-20" kanan="w-24" />
        {Array.from({ length: bawah }).map((_, i) => <BarisKerangka key={`b${i}`} kiri="w-32" />)}
      </div>
    </div>
  );
}

function TriwulanKerangka() {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-4 space-y-3">
      <div>
        <p className="text-body"><span className={`${bar} h-4 w-36`} /></p>
        <p className="text-caption mt-0.5"><span className={`${bar} h-3 w-24`} /></p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {/* Kas Hadiran: Masuk, Setor → Belum disetor → Talangan. Kas RT: Masuk, Keluar → Saldo akhir. */}
        <LedgerKerangka atas={2} bawah={1} />
        <LedgerKerangka atas={2} bawah={0} />
      </div>
      <div className="flex items-center gap-2 text-micro">
        {['w-14', 'w-24', 'w-20'].map((w) => (
          <span key={w} className="px-2 py-1 rounded-lg inset-soft"><span className={`${barRedup} h-2 ${w}`} /></span>
        ))}
      </div>
      <div className="flex gap-2">
        <div className="flex-1 min-h-[44px] rounded-2xl py-3 text-body skeleton" aria-hidden><span className="invisible">·</span></div>
        <div className="w-24 min-h-[44px] rounded-2xl py-3 text-body skeleton" aria-hidden><span className="invisible">·</span></div>
      </div>
    </div>
  );
}

/* Dua granularitas, SATU daftar kartu: bulanan memakai kartu, kartu PNG, dan
   PDF yang sama dgn triwulan (`RekapTriwulan.bulan` terisi). Judul layar
   mengikuti pilihan, tapi item Menu tetap "Tutup Buku Triwulan" — pilihan awal
   selalu triwulan, jadi bendahara yang sudah hafal tak menemukan apa pun
   bergeser. */
type Mode = 'triwulan' | 'bulan';
const PILIHAN_MODE = [
  { id: 'triwulan', label: 'Triwulan' },
  { id: 'bulan', label: 'Bulanan' },
] as const;
const KOSONG = ['Belum ada data', 'Laporan akan muncul setelah ada transaksi kas tercatat.'] as const;

export default function LaporanTriwulan({ open, onClose }: Props) {
  const [mode, setMode] = useState<Mode>('triwulan');
  const [rowsTriwulan, setRowsTriwulan] = useState<RekapTriwulan[]>([]);
  const [rowsBulan, setRowsBulan] = useState<RekapTriwulan[]>([]);
  const [snap, setSnap] = useState<SnapshotKas | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [sharingKey, setSharingKey] = useState<string | null>(null);
  const [cetakKey, setCetakKey] = useState<string | null>(null);
  const [cetakSibuk, jalankanCetak] = useAksiBerat();
  const [, jalankanBagi] = useAksiBerat();

  async function load() {
    setError(false);
    try {
      const [rekap, snapshot] = await Promise.all([fetchRekapLengkap(), fetchSnapshotKas()]);
      setRowsTriwulan(rekap.triwulan);
      setRowsBulan(rekap.bulan);
      setSnap(snapshot);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      setLoading(true);
      load();
      import('../lib/generateLaporanTriwulanPDF').catch(() => {}); // preload (gesture share HP)
    }
  }, [open]);

  // Tombol Back HP menutup overlay. Semua jalur tutup lewat requestClose →
  // mundur ke kanan (page-out-right) baru unmount.
  const exit = useClosePhase(onClose, 160);
  useBackDismiss(open, exit.requestClose);
  const judul = mode === 'bulan' ? 'Tutup Buku Bulanan' : 'Tutup Buku Triwulan';
  const dlg = useDialog(open, { onClose: exit.requestClose, label: judul.toLowerCase() });
  const rows = mode === 'bulan' ? rowsBulan : rowsTriwulan;

  /* Pilihan Triwulan/Bulanan mengubah daftar tanpa suara — pembaca layar
     perlu tahu hasilnya (WCAG §4.1.3), pola yang sama dgn semua daftar app. */
  useUmumkanHasil(rows.length, mode === 'bulan' ? 'laporan bulanan' : 'laporan triwulan', [mode], KOSONG.join('. '));

  /* Chunk PDF triwulan 399 kB — jalur terberat kedua sesudah Excel. Kuncinya
     per-BARIS (`cetakKey`) supaya yang mengaku sibuk cuma triwulan yang diketuk;
     latch di `useAksiBerat` yang menahan ketukan kedua sebelum React render. */
  async function cetak(r: RekapTriwulan) {
    haptic(12);
    setCetakKey(r.key);
    await jalankanCetak(async () => {
      // Lazy-load: jsPDF tidak ikut ke bundle utama
      const { generateLaporanTriwulanPDF } = await import('../lib/generateLaporanTriwulanPDF');
      generateLaporanTriwulanPDF(r);
      showToast(`Laporan ${r.label} dibuat`);
    }, { mulai: 'Menyiapkan laporan…', gagal: 'Gagal membuat laporan' });
    setCetakKey(null);
  }

  // Bagikan kartu PNG ke WhatsApp (anti-kepotong: kanvas auto-tinggi)
  /* `if (sharingKey) return` yang dulu berdiri sendiri di sini cuma membaca
     STATE: dua ketukan di task yang SAMA sama-sama melihat `null` dan dua-duanya
     lolos. Latch sinkron `useAksiBerat` yang benar-benar menahannya; `sharingKey`
     tinggal menandai baris MANA yang sedang sibuk. */
  async function bagikan(key: string, card: LaporanKasCard) {
    haptic(12);
    setSharingKey(key);
    await jalankanBagi(async () => {
      await shareLaporanKas(card);
    }, { mulai: 'Menyiapkan kartu…', gagal: 'Gagal membuat gambar' });
    setSharingKey(null);
  }

  function triwulanToCard(r: RekapTriwulan): LaporanKasCard {
    return {
      title: 'Total Kas RT',
      periodeLabel: r.label,
      rentang: r.rentang,
      hadiranMasuk: r.hadiranMasuk, hadiranSetor: r.hadiranSetor, hadiranBelumSetor: r.hadiranBelumSetor, hadiranTalangan: r.hadiranTalangan,
      rtSaldoAwal: r.rtSaldoAwal, rtMasuk: r.rtMasuk, rtKeluar: r.rtKeluar, rtSaldoAkhir: r.rtSaldoAkhir,
      tarikanSelesai: r.tarikanSelesai, talanganLunas: r.talanganLunas, jumlahTransaksi: r.jumlahTransaksi,
      shareText: `*Tutup Buku ${r.label}* (${r.rentang})\n*Total Kas RT: ${rpBertanda(r.rtSaldoAkhir)}*\nKas Hadiran belum disetor: ${rpBertanda(r.hadiranBelumSetor)}\n— Hadiran RT 004/006`,
      namaBerkas: `Laporan Kas ${r.label}`,
    };
  }

  function snapToCard(s: SnapshotKas): LaporanKasCard {
    return {
      title: 'Total Kas RT',
      periodeLabel: `Per ${s.tanggal}`,
      /* Kosong: rentang snapshot ("s/d 27 Sep 2026") mengulang tanggal "Per …"
         persis, jadi subjudul kartu PNG berbunyi tanggal yang sama dua kali. */
      rentang: '',
      hadiranMasuk: s.hadiranMasuk, hadiranSetor: s.hadiranSetor, hadiranBelumSetor: s.hadiranBelumSetor, hadiranTalangan: s.hadiranTalangan,
      rtSaldoAwal: s.rtSaldoAwal, rtMasuk: s.rtMasuk, rtKeluar: s.rtKeluar, rtSaldoAkhir: s.rtSaldoAkhir,
      tarikanSelesai: s.tarikanSelesai, talanganLunas: s.talanganLunas, jumlahTransaksi: s.jumlahTransaksi,
      shareText: `*Tutup Buku — Kas RT 004/006*\n${s.tanggal}\n*Total Kas RT: ${rpBertanda(s.rtSaldoAkhir)}*\nKas Hadiran belum disetor: ${rpBertanda(s.hadiranBelumSetor)}\n— Hadiran RT`,
      namaBerkas: `Tutup Buku ${tanggalBerkas()}`,
    };
  }

  if (!open) return null;

  return (
    <div ref={dlg.panelRef} {...dlg.panelProps} className={`fixed inset-0 z-overlay bg-sunken kanvas-cahaya ${exit.closing ? 'page-out-right' : 'page-in-right'} overflow-y-auto [overscroll-behavior:contain]`}>
      <OverlayHeader
        icon={FileText}
        title={judul}
        onBack={exit.requestClose}
        actions={<OverlayAction icon={RefreshCw} label="Muat ulang" onClick={() => { setLoading(true); load(); }} spinning={loading} />}
      />

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 2rem)' }}>
        <p className="text-pretty text-caption text-gray-500 dark:text-gray-400">
          Tutup buku <span className="font-semibold">sekarang</span> untuk posisi kas terkini, atau pilih per triwulan atau per bulan. Bagikan sebagai gambar (PNG) langsung ke grup WhatsApp, atau unduh PDF.
        </p>

        {/* Tutup Buku Sekarang — snapshot posisi kas s/d hari ini. Kerangkanya
            duduk di tempat yang sama, jadi pilihan di bawahnya tak bergeser. */}
        {loading ? <HeroKerangka /> : snap && (snap.jumlahTransaksi > 0 || snap.tarikanSelesai > 0) && (
          <div className="rise relative overflow-hidden rounded-3xl hero-emerald px-6 py-5 max-[359px]:px-5" style={{ boxShadow: 'var(--hero-shadow)' }}>
            {/* Permukaan `hero-emerald` (30 Agu 2026) — sebelumnya `.hero-card
                hero-noise`, gradient BERBEDA dari hero se-app lainnya. Bersama
                JadwalWarga ini dua sisa terakhir yang memakainya; Beranda —
                alasan asal keduanya memilih `.hero-card` — sudah pindah lebih
                dulu. Yang disamakan MATERIALnya saja; tata letak kartu ini
                (dua panel + kaki) memang komposisi tersendiri. */}
            <div className="hero-sheen pointer-events-none absolute inset-0" />
            <div className="relative flex items-center gap-2 mb-3">
              <CalendarCheck className="w-4 h-4 text-emerald-200" />
              <p className="text-micro font-semibold uppercase text-white" style={{ letterSpacing: '0.14em' }}>
                Tutup Buku Sekarang
              </p>
            </div>
            <p className="relative text-micro text-white mb-1">Total Kas RT · {snap.tanggal}</p>
            <span className="relative block font-display text-white text-[clamp(1.625rem,8.4vw,2.375rem)] font-extrabold tracking-tighter leading-none tabular-nums mb-3">
              {`${snap.rtSaldoAkhir < 0 ? '-' : ''}${formatRupiahPlain(snap.rtSaldoAkhir)}`}
            </span>

            {/* Dua panel SEBARIS selama nominalnya muat, BERTUMPUK begitu tidak.
                Dulu `grid-cols-2`: kolom 96px @320px, sedangkan "Rp1.984.200.000"
                butuh 117,8px — nominal kiri meluber 22px menabrak panel kanan
                (dan kanan 9px keluar panelnya sendiri), terukur `EKSTREM=1`.
                Menyusutkan huruf tak cukup: di lantai 11px pun masih ~100px.
                Mekanismenya: tiap panel `basis-0 grow` (sebaris = dua kolom SAMA
                lebar, persis seperti grid) + `min-w-max` (tak pernah lebih sempit
                dari nominalnya), jadi baris baru lahir HANYA saat kedua nominal
                tak lagi muat berdampingan. Label `w-0 min-w-full` supaya lebar
                satu-barisnya tak ikut menentukan kapan panel menumpuk; ia tetap
                melipat di dalam lebar panel seperti dulu. */}
            <div className="relative flex flex-wrap gap-2 mb-4">
              {/* Panel di ATAS gradient harus RECESSED (black/10), bukan diterangkan
                  (white/10): white/10 menaikkan latar ke #2C8758 → putih SOLID pun cuma
                  4.46:1. black/10 = #136E3E → label white/90 aman di 5.43:1.
                  `flex-col justify-between`: label di puncak, nominal di DASAR —
                  "Hadiran · belum disetor" melipat dua baris dan dulu mendorong
                  nominalnya 14,8px di bawah tetangganya (360 & 390px). */}
              <div className="flex min-w-max grow basis-0 flex-col justify-between rounded-2xl bg-black/10 px-3 py-2">
                <p className="w-0 min-w-full text-micro text-white uppercase tracking-wide text-balance">Kas RT (final)</p>
                <p className="whitespace-nowrap text-caption font-display font-semibold text-white tabular-nums">{formatRupiahPlain(snap.rtSaldoAkhir)}</p>
              </div>
              <div className="flex min-w-max grow basis-0 flex-col justify-between rounded-2xl bg-black/10 px-3 py-2">
                <MetaPisah className="w-0 min-w-full text-micro text-white uppercase tracking-wide" bagian={['Hadiran', 'belum disetor']} />
                <p className="whitespace-nowrap text-caption font-display font-semibold text-white tabular-nums">{rpBertanda(snap.hadiranBelumSetor)}</p>
              </div>
            </div>

            <button
              onClick={() => bagikan('snap', snapToCard(snap))}
              disabled={sharingKey !== null}
              className="press relative w-full min-h-[44px] py-3 rounded-2xl bg-white text-brand font-semibold text-body hover:bg-emerald-50 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {sharingKey === 'snap' ? (
                <><RefreshCw className="w-4 h-4 animate-spin" /> Menyiapkan gambar…</>
              ) : (
                <><Share2 className="w-4 h-4 shrink-0 max-[359px]:hidden" /> Bagikan ke WhatsApp (PNG)</>
              )}
            </button>
          </div>
        )}

        {/* Pilihan Triwulan | Bulanan duduk TEPAT di atas daftar yang ia saring
            (15 Okt 2026) — dulu di atas hero "Tutup Buku Sekarang", yang tak
            ikut berubah saat dipilih, jadi ketukan pertama tak mengubah apa pun
            yang terlihat di dekat jempol. Tampil bersama kerangka (tak bergantung
            data) — tak ada geseran saat daftar selesai dimuat. DISEMBUNYIKAN saat
            muat gagal: daftar diganti ErrorState, jadi pilihan ini tak punya apa
            pun untuk dipilih. Kanon yang sama dgn kolom cari & chip di tab-tab
            lain (29 Sep 2026). */}
        {!error && <FilterChips options={PILIHAN_MODE} value={mode} onChange={setMode} />}

        {loading ? (
          /* Kerangka mencermin SUSUNAN asli (30 Sep 2026). Yang lama tiga kartu
             putih 178px ber-DUA kolom — padahal (a) layar termuat dibuka hero
             HIJAU "Tutup Buku Sekarang" (253px @390), jadi kartu putih pertama
             duduk di tempat hero lalu bertukar warna; (b) ledger asli BERTUMPUK
             di HP (`grid-cols-1 sm:grid-cols-2`) dan kartunya 478px, jadi kartu
             kedua turun 79px dan ketiga 383px saat data datang. Jaraknya
             `space-y-4`, sama dgn anak-anak `main` di layar termuat (dulu 3).
             Hero hanya tampil bila ada transaksi/tarikan — di RT yang berjalan
             itu selalu. Tinggi tiap blok LAHIR dari kotak baris yang sama. */
          <div className="space-y-4">
            {[0, 1].map((i) => <TriwulanKerangka key={i} />)}
          </div>
        ) : error ? (
          <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift">
            <ErrorState onRetry={() => { setLoading(true); load(); }} retrying={loading} />
          </div>
        ) : rows.length === 0 ? (
          <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift">
            <EmptyState
              icon={FileText}
              title={KOSONG[0]}
              subtitle={KOSONG[1]}
            />
          </div>
        ) : (
          rows.map((r, idx) => (
            <div
              key={r.key}
              style={{ animationDelay: `${Math.min(idx, 6) * 0.05}s` }}
              className="rise bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-4 space-y-3"
            >
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-body font-bold text-gray-900 dark:text-gray-100">{r.label}</p>
                  <p className="text-caption text-ink-faint dark:text-gray-400 mt-0.5">{r.rentang}</p>
                </div>
                {idx === 0 && (
                  <Tag tone="success">Terbaru</Tag>
                )}
              </div>

              {/* 1 kolom di HP (bukan 2): di 360px panel cuma 120px dalam, nominal
                  7 digit + label "Keluar" tak muat → angka terpotong. Pola sama
                  "Rekap per Kategori" Kas RT: grid-cols-1 sm:grid-cols-2. */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Ledger judul="Kas Hadiran" masuk={r.hadiranMasuk} keluar={r.hadiranSetor} keluarLabel="Setor ke Kas RT" keluarTransfer saldo={r.hadiranBelumSetor} saldoLabel="Belum disetor" talangan={r.hadiranTalangan} />
                <Ledger judul="Kas RT" saldoAwal={r.rtSaldoAwal} masuk={r.rtMasuk} keluar={r.rtKeluar} saldo={r.rtSaldoAkhir} />
              </div>

              {/* SATU baris meta, bukan tiga pil (25 Des 2026). Tiga pil berbagi
                  lebar 302px @360 sehingga tiap isinya patah dua baris ("9 /
                  tarikan", "114 talangan / lunas") — dan pil abu di atas dua
                  tombol terbaca seperti tombol ketiga. */}
              <MetaPisah
                className="text-caption angka-prosa text-ink-sub dark:text-gray-400"
                bagian={[`${r.tarikanSelesai} tarikan`, `${r.talanganLunas} talangan lunas`, `${r.jumlahTransaksi} transaksi`]}
              />

              <div className="flex gap-2">
                <button
                  onClick={() => bagikan(r.key, triwulanToCard(r))}
                  disabled={sharingKey !== null}
                  className="press btn-brand flex-1 min-h-[44px] py-3 text-white text-body flex items-center justify-center gap-2"
                >
                  {sharingKey === r.key ? (
                    <><RefreshCw className="w-4 h-4 animate-spin" /> Menyiapkan…</>
                  ) : (
                    <><Share2 className="w-4 h-4" /> Bagikan PNG</>
                  )}
                </button>
                <button
                  onClick={() => cetak(r)}
                  className="btn-secondary press min-h-[44px] px-4 py-3 rounded-2xl flex items-center justify-center gap-2"
                  aria-label={`Unduh PDF ${r.label}`}
                  aria-busy={(cetakSibuk && cetakKey === r.key) || undefined}
                >
                  {cetakSibuk && cetakKey === r.key ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />} PDF
                </button>
              </div>
            </div>
          ))
        )}
      </main>
    </div>
  );
}
