import { useCallback, useEffect, useMemo, useState } from 'react';
import { tandaiBasi, tandaiSegar } from '../lib/basi';
import { RefreshCw, Landmark, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownLeft, Flag, FileText, Search, Download, Pencil, Plus, Trash2, Eye, EyeOff, Share2, RotateCcw, Loader2, Image as ImageIcon } from 'lucide-react';
import { useCountUp, useFirstPlay, useHideAmount, toggleHideAmount, useSaving, useAksiBerat, useKembaliDariLatar, usePerTanggal} from '../lib/hooks';
import ClearButton from '../components/ClearButton';
import FilterChips from '../components/FilterChips';
import InfoTip from '../components/InfoTip';
import SectionTitle from '../components/SectionTitle';
import { supabase } from '../lib/supabase';
import { getPageCache, setPageCache } from '../lib/pageCache';
import { bacaSemuaRes } from '../lib/bacaSemua';
import { useAuthContext } from '../context/AuthContext';
import { formatRupiahArah, formatRupiahPlain, formatTanggal, formatTanggalRingkas, haptic, ikatFrasa, maskRp, pesanError, tanggalUtuh, tanggalHariIni } from '../lib/utils';
import HeroSaldo, { HeroAction } from '../components/HeroSaldo';
import PageHeader from '../components/layout/PageHeader';
import TombolBuat from '../components/layout/TombolBuat';
import EmptyState from '../components/EmptyState';
import NominalDetail from '../components/NominalDetail';
import { useUmumkanHasil } from '../hooks/useUmumkanHasil';

/* Kalimat layar kosong daftar mutasi — SATU sumber untuk `EmptyState` dan
   pengumuman pembaca layar `useUmumkanHasil` ("judul. keterangan"). */
const KOSONG_FILTER = ['Tidak ada hasil', 'Tidak ada transaksi pada filter ini.'] as const;
import ErrorState from '../components/ErrorState';
import ConfirmDestruktif from '../components/ConfirmDestruktif';
import Odometer from '../components/Odometer';
import SmartInsight from '../components/SmartInsight';
import CrossFade from '../components/CrossFade';
import ExportMenu from '../components/ExportMenu';
import { useDragDismiss } from '../hooks/useDragDismiss';
import { useBackDismiss } from '../hooks/useBackDismiss';
import { useDialog } from '../hooks/useDialog';
import { useJagaIsian } from '../hooks/useJagaIsian';
import { useGalatKolom } from '../hooks/useGalatKolom';
import GalatKolom from '../components/GalatKolom';
import { showToast, showUndo } from '../lib/toast';
import MonthlyBars from '../components/charts/MonthlyBars';
import AreaTrend from '../components/charts/AreaTrend';
import TargetKasRT from '../components/TargetKasRT';
import { recomputeKasRTSaldo } from '../lib/kasRt';
import { urutKasRT, saldoKasRTPer } from '../lib/laporan';
import { kategoriOpsi, kategoriDefault, labelKategori, labelKategoriSingkat, KATEGORI_MASUK, KATEGORI_KELUAR } from '../lib/kategoriKasRt';
import type { ReceiptData, ReceiptRow } from '../lib/shareReceipt';
import type { KasRT } from '../lib/types';
import { useKolomNominal } from '../lib/kolomNominal';
import MetaPisah from '../components/MetaPisah';

type Tipe = 'masuk' | 'keluar';

interface ModalProps {
  /** `null` = saldo TIDAK DIKETAHUI (pemuatan gagal) — bukan nol.
   *  Lihat catatan di pratinjau saldo di bawah. */
  saldoSekarang: number | null;
  initial?: KasRT | null;
  onSave: (data: { tipe: Tipe; nominal: number; keterangan: string; tanggal: string; kategori: string }) => Promise<void>;
  onClose: () => void;
}

function TambahModal({ saldoSekarang, initial, onSave, onClose }: ModalProps) {
  const isEdit = !!initial;
  const [tipe, setTipe] = useState<Tipe>(initial?.tipe ?? 'masuk');
  const [nominal, setNominal] = useState(initial?.nominal ?? 0);
  // Kursor tak melompat ke ujung saat digit di tengah dikoreksi (lihat kolomNominal).
  const kolomNominal = useKolomNominal(nominal, setNominal);
  const [keterangan, setKeterangan] = useState(initial?.keterangan ?? '');
  const [tanggal, setTanggal] = useState(() => (initial?.tanggal ?? tanggalHariIni()).split('T')[0]);
  const [kategori, setKategori] = useState<string>(initial?.kategori ?? kategoriDefault(initial?.tipe ?? 'masuk'));
  const [saving, setSaving, sedangSimpan] = useSaving();
  const galat = useGalatKolom();
  /* Isian yang sudah diubah tak boleh terbuang tanpa tanya — lihat useJagaIsian.
     Pembandingnya potret SAAT DIBUKA, jadi mode edit yang belum disentuh tetap
     tertutup langsung. */
  const [awal] = useState(() => ({ tipe, nominal, keterangan, tanggal, kategori }));
  const berubah = tipe !== awal.tipe || nominal !== awal.nominal || keterangan !== awal.keterangan
    || tanggal !== awal.tanggal || kategori !== awal.kategori;
  const jaga = useJagaIsian(berubah, () => drag.dismiss());
  const drag = useDragDismiss(onClose, { cegahTutup: jaga.cegahTutup });
  // Semua jalur tutup (backdrop, Batal, Escape, Back HP) lewat jaga.mintaTutup →
  // bertanya dulu kalau isian berubah, lalu dismiss() → sheet meluncur keluar.
  // Back HP didaftarkan DI SINI (bukan parent) agar ikut jalur yang sama.
  useBackDismiss(jaga.backAktif, jaga.mintaTutup);
  const dlg = useDialog(true, { onClose: jaga.mintaTutup, label: isEdit ? 'Edit transaksi Kas RT' : 'Tambah transaksi Kas RT' });

  // Ganti tipe → pastikan kategori tetap valid utk tipe baru (set default bila tidak).
  function pilihTipe(t: Tipe) {
    setTipe(t);
    setKategori((cur) => (kategoriOpsi(t).some((o) => o.key === cur) ? cur : kategoriDefault(t)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    /* `sedangSimpan()` = latch SINKRON, bukan `saving`. `disabled={saving}` baru
       berlaku SETELAH React me-render; dua ketukan di task yang sama masuk ke
       sini dua kali sebelum itu. Terukur 19 Agu: satu ketukan ganda mengirim
       DUA `POST kas_rt` — dua transaksi untuk satu niat. */
    /* Simpan tak lagi MATI saat kosong: tombol mati tak menjelaskan apa pun.
       Urutan = urutan kolom di layar, supaya fokus mendarat di kolom kosong
       PERTAMA yang dilihat mata. */
    if (!keterangan.trim()) return galat.tampilkan('kasrt-keterangan', 'Isi keterangannya dulu — transaksi belum tersimpan.');
    if (!nominal) return galat.tampilkan('kasrt-nominal', 'Isi nominalnya dulu — transaksi belum tersimpan.');
    if (!tanggal) return galat.tampilkan('kasrt-tanggal', 'Isi tanggalnya dulu — transaksi belum tersimpan.');
    if (sedangSimpan()) return;
    setSaving(true);
    try {
      await onSave({ tipe, nominal, keterangan, tanggal, kategori });
    } finally {
      setSaving(false);
    }
  }

  /* `null` menular: saldo yang tak diketahui + nominal apa pun tetap TAK
     DIKETAHUI. Menghitungnya dari 0 akan menghasilkan angka yang terlihat sah
     dan salah jutaan (lihat catatan di pratinjaunya). */
  const saldoPreview = saldoSekarang === null
    ? null
    : tipe === 'masuk' ? saldoSekarang + nominal : saldoSekarang - nominal;

  return (
    <>
    <div className="fixed inset-0 z-overlay flex items-end" onClick={jaga.mintaTutup}>
      <div className={`sheet-backdrop absolute inset-0 bg-black/40 backdrop-blur-sm ${drag.dismissing ? 'sheet-backdrop-out' : ''}`} />
      <div
        ref={dlg.panelRef}
        {...dlg.panelProps}
        className="sheet-panel float relative w-full max-w-lg mx-auto bg-white dark:bg-gray-900 rounded-t-3xl p-5 pb-sheet space-y-4 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        style={drag.style}
      >
        <div className="-mt-2 mb-1 py-2 flex justify-center touch-none cursor-grab active:cursor-grabbing" {...drag.handlers}>
          <div className="w-10 h-1 bg-gray-200 dark:bg-gray-700 rounded-full" />
        </div>
        <h2 className="text-subtitle font-bold text-ink dark:text-gray-100">{isEdit ? 'Edit Transaksi Kas RT' : 'Tambah Transaksi Kas RT'}</h2>

        <form onSubmit={submit} noValidate className="space-y-3">
          {/* Tipe toggle */}
          <div className="grid grid-cols-2 gap-2">
            {(['masuk', 'keluar'] as Tipe[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => pilihTipe(t)}
                aria-pressed={tipe === t}
                className={`press inline-flex items-center justify-center gap-2 min-h-[44px] py-3 rounded-xl text-body font-semibold border transition ${
                  tipe === t
                    ? t === 'masuk'
                      ? 'bg-brand text-white border-transparent pilihan-isi-hover'
                      : 'bg-neg text-white border-transparent pilihan-isi-hover'
                    : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 border-pilihan dark:border-pilihan-dark pilihan-hover'
                }`}
              >
                {/* Ikon lucide (bukan panah unicode) — rima dgn ikon tile mutasi */}
                {t === 'masuk'
                  ? <><ArrowDownLeft className="w-4 h-4" /> Pemasukan</>
                  : <><ArrowUpRight className="w-4 h-4" /> Pengeluaran</>}
              </button>
            ))}
          </div>

          {/* Kategori — untuk laporan pertanggungjawaban (opsi ikut tipe) */}
          <div>
            <label htmlFor="kasrt-kategori" className="label-field">Kategori</label>
            <select id="kasrt-kategori" name="kategori" value={kategori} onChange={(e) => setKategori(e.target.value)}
              className="field">
              {kategoriOpsi(tipe).map((o) => (
                <option key={o.key} value={o.key}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="kasrt-keterangan" className="label-field">Keterangan</label>
            <input
              id="kasrt-keterangan"
              name="keterangan"
              autoComplete="off"
              type="text"
              value={keterangan}
              onChange={(e) => { setKeterangan(e.target.value); galat.hapus('kasrt-keterangan'); }}
              {...galat.aria('kasrt-keterangan')}
              placeholder="Contoh: Iuran warga bulan Juni…"
              className="field"
            />
            <GalatKolom id="kasrt-keterangan-galat" pesan={galat.pesan('kasrt-keterangan')} />
          </div>

          <div className="grid grid-cols-2 max-[359px]:grid-cols-1 gap-3">
            <div>
              <label htmlFor="kasrt-nominal" className="label-field">Nominal</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-body text-gray-500 dark:text-gray-400">Rp</span>
                <input
                  id="kasrt-nominal"
                  name="nominal"
                  autoComplete="off"
                  type="text"
                  inputMode="numeric"
                  value={kolomNominal.value}
                  onChange={(e) => { kolomNominal.onChange(e); galat.hapus('kasrt-nominal'); }}
                  {...galat.aria('kasrt-nominal')}
                  className="field pl-9 pr-3"
                />
              </div>
              <GalatKolom id="kasrt-nominal-galat" pesan={galat.pesan('kasrt-nominal')} />
            </div>
            <div>
              <label htmlFor="kasrt-tanggal" className="label-field">Tanggal</label>
              <input
                id="kasrt-tanggal"
                name="tanggal"
                type="date"
                value={tanggal}
                onChange={(e) => { setTanggal(e.target.value); galat.hapus('kasrt-tanggal'); }}
                {...galat.aria('kasrt-tanggal')}
                className="field"
              />
              <GalatKolom id="kasrt-tanggal-galat" pesan={galat.pesan('kasrt-tanggal')} />
            </div>
          </div>

          {nominal > 0 && (
            <div className={`rounded-xl px-4 py-3 border ${tipe === 'masuk' ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800/40' : 'bg-rose-50 dark:bg-rose-900/20 border-rose-100 dark:border-rose-800/40'}`}>
              {/* Pratinjau saldo BERHENTI menyebut angka saat saldonya tak
                  diketahui (24 Agu 2026). Sebelumnya `saldoSekarang` selalu
                  `number`, dan saat pemuatan halaman GAGAL nilainya jatuh ke 0
                  (agregat dihitung dari `list` yang kosong) — jadi form ini
                  dengan tenang menyatakan "Saldo setelah transaksi: Rp500.000"
                  padahal kas sebenarnya Rp16.352.000. Terukur: meleset
                  Rp15,85 juta, di layar yang detik itu juga berbunyi "Gagal
                  memuat data", dan tepat saat bendahara memutuskan mencatat uang.

                  Halaman sudah benar menyembunyikan heronya saat gagal; form ini
                  membawa kembali angka yang app tak punya. Itu kanon yang sama —
                  "app kas DILARANG menyatakan nominal saat muat gagal" — dan
                  penjaganya sengaja ditaruh DI SINI, bukan cuma di FAB: FAB-nya
                  memang kini `disabled={error}`, tapi penjaga di satu titik
                  bertahan walau nanti ada jalan lain yang membuka form ini. */}
              <p className="text-caption text-gray-500 dark:text-gray-400">
                Saldo setelah transaksi:{' '}
                {saldoPreview === null ? (
                  <span className="font-display font-semibold text-ink-sub dark:text-gray-300">
                    — <span className="font-sans font-normal">(data belum termuat)</span>
                  </span>
                ) : (
                  <span className={`font-display font-semibold tabular-nums ${saldoPreview < 0 ? 'text-neg dark:text-rose-400' : tipe === 'masuk' ? 'text-pos dark:text-emerald-400' : 'text-ink-sub dark:text-gray-300'}`}>
                    {/* formatRupiahPlain pakai Math.abs → tanda minus ditambah sendiri */}
                    {(saldoPreview < 0 ? '-' : '') + formatRupiahPlain(saldoPreview)}
                  </span>
                )}
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={jaga.mintaTutup}
              className="btn-secondary flex-1 py-3"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`flex-1 py-3 text-white text-body font-semibold active:scale-[0.97] active:opacity-90 transition duration-ketuk flex items-center justify-center gap-2 ${
                tipe === 'masuk' ? 'btn-brand' : 'btn-danger'
              }`}
            >
              {saving && <RefreshCw className="w-4 h-4 animate-spin" />}
              {saving ? 'Menyimpan…' : isEdit ? 'Simpan Perubahan' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
    {/* SAUDARA wadah sheet, bukan anaknya: klik di dalam dialog akan
        menggelembung ke `onClick` wadah (jaga.mintaTutup) dan "Lanjut mengisi"
        langsung membukanya lagi. */}
    <ConfirmDestruktif
      open={jaga.tanya}
      title={isEdit ? 'Buang perubahan transaksi ini?' : 'Buang isian transaksi ini?'}
      description={isEdit ? 'Transaksinya tetap seperti sebelum dibuka.' : 'Nominal dan keterangan yang sudah diketik belum tersimpan.'}
      confirmLabel={isEdit ? 'Buang perubahan' : 'Buang isian'}
      batalLabel="Lanjut mengisi"
      onClose={jaga.lanjut}
      onConfirm={jaga.buang}
    />
    </>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────

// Tinggi dasar hero (px) — SATU sumber utk skeleton (height) & hero asli
// (min-height), pola HERO_MIN_H KasHadiran. Baris "Saldo Awal" kondisional
// menambah tinggi natural — itu data-driven, bukan drift.
/* Diukur ulang 3 Sep 2026 sesudah `audit:lompat` dapat vonis PIKSEL: lantai ini
   218px sementara hero SETTLE di 269/256/263/268px (320/360/390/430) —
   kerangka lebih PENDEK dari isi yang menggantikannya, jadi tiap muat mendorong
   seluruh halaman turun. Skor CLS-nya cuma 0,027, jauh di bawah 0,1, jadi ia lolos
   berbulan-bulan sampai sapuan berhenti menilai peristiwa lewat agregat.
   Nilainya = settle TERTINGGI, bukan rata-rata: `min-height` itu LANTAI, jadi
   angka tertinggi membuat hero sama tinggi di semua lebar DAN kerangka persis
   setinggi isinya. Tinggi hero yang berbeda-beda antar-lebar memang bukan
   keuntungan yang hilang. WAJIB diukur ulang tiap anatomi hero berubah. */
const HERO_MIN_H = 269;

/* Kerangka bertinggi KOTAK BARIS, bukan px: bar `inline-block` di dalam teks
   (preseden Kartu Warga), dan untuk label yang bisa MELIPAT, teks aslinya dicetak
   `invisible` dgn bar di atasnya — jadi pelipatannya identik dgn isi.
   Ditumpuk lewat GRID (satu sel), BUKAN `absolute inset-0`: di WebKit anak
   absolut di dalam item flex menyempitkan lebar intrinsiknya, dan "Masuk vs
   Keluar" kerangka melipat dua baris (+23px) padahal judul aslinya tidak —
   kelas cacat yang sama dgn titik `MetaPisah` (eee911a). */
const BAR_KERANGKA = 'inline-block align-middle rounded-lg skeleton';
/* Di permukaan REDUP (`inset-soft` Rekap) `.skeleton` sewarna latarnya dan bar
   lenyap — wajib `.skeleton-bar` SENDIRIAN (lihat catatan nada bar di index.css). */
const BAR_KERANGKA_REDUP = 'inline-block align-middle rounded-lg skeleton-bar';
const TEKS_KERANGKA = 'grid';
/* Kategori yang SUDAH terpakai di buku Kas RT ini (17 Okt 2026). Rekap per
   kategori dijumlah sepanjang masa, jadi himpunan ini hanya bisa bertambah:
   begitu "Lainnya" (masuk) atau "Setor Kas Musholah" pertama kali dipakai,
   kerangka kurang satu baris (~27px) sampai daftar ini ikut diperbarui. */
const REKAP_KERANGKA = {
  masuk: KATEGORI_MASUK.filter((o) => o.key !== 'lainnya'),
  keluar: KATEGORI_KELUAR.filter((o) => o.key !== 'musholah_al_jihad'),
};
/** Teks kerangka: teks CONTOH `invisible` (memberi lebar, pelipatan & tinggi
 *  baris yang asli) + bar di baris pertamanya. Induknya wajib `TEKS_KERANGKA`. */
function TeksKerangka({ teks, bar = 'h-3 w-full', redup = false }: { teks: React.ReactNode; bar?: string; redup?: boolean }) {
  return (
    <>
      <span className="invisible col-start-1 row-start-1">{teks}</span>
      <span className="col-start-1 row-start-1"><span className={`${redup ? BAR_KERANGKA_REDUP : BAR_KERANGKA} ${bar}`} /></span>
    </>
  );
}

export default function KasRTPage() {
  const { isBendahara } = useAuthContext();
  // SWR: render dari snapshot terakhir, revalidate diam-diam (lihat lib/pageCache).
  const [cached] = useState(() => getPageCache<KasRT[]>('kas-rt'));
  const [list, setList] = useState<KasRT[]>(cached ?? []);
  /** Total setoran menurut buku Kas Hadiran; `null` = belum/gagal terbaca. */
  const [setorHadiran, setSetorHadiran] = useState<number | null>(() => getPageCache<number | null>('kas-rt-setor') ?? null);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState<'semua' | 'masuk' | 'keluar'>('semua');
  const [sort, setSort] = useState<'terbaru' | 'terlama' | 'nominal'>('terbaru');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<KasRT | null>(null);
  const [selectedRow, setSelectedRow] = useState<KasRT | null>(null);
  const [hapusRow, setHapusRow] = useState<KasRT | null>(null);
  const [chartPeriod, setChartPeriod] = useState(6); // bulan terakhir di bar chart
  const rowDrag = useDragDismiss(() => setSelectedRow(null));
  // Back HP modal tambah/edit didaftarkan DI DALAM TambahModal (jalur dismiss meluncur).
  useBackDismiss(selectedRow !== null, rowDrag.dismiss);
  const rowDlg = useDialog(selectedRow !== null, { onClose: rowDrag.dismiss, label: 'Aksi transaksi' });

  async function load() {
    // Sudah ada data tampil → revalidate diam-diam: tanpa skeleton, gagal = toast.
    const silent = list.length > 0;
    if (!silent) setLoading(true);
    setError(false);
    try {
      const [{ data, error: eLoad }, setorRes] = await Promise.all([
        supabase
          .from('kas_rt')
          .select('*')
          .order('tanggal', { ascending: true })
          .order('created_at', { ascending: true }),
        bacaSemuaRes<{ nominal: number }>('transaksi_kas', 'nominal', { saring: (q) => q.eq('tipe', 'setor_kas_rt') }),
      ]);
      // Supabase tak melempar — tanpa cek ini fetch gagal jadi mutasi kosong
      // palsu + cache tertimpa.
      if (eLoad) throw eLoad;
      const urut = urutKasRT((data as KasRT[]) ?? []); // Saldo Awal membuka buku walau seri tanggal
      setList(urut);
      setPageCache('kas-rt', urut);
      /* Hanya bahan catatan di Rekap per Kategori: gagal = catatannya tak tampil,
         bukan seluruh halaman yang gagal. */
      const setor = setorRes.data ? setorRes.data.reduce((a, t) => a + t.nominal, 0) : null;
      setSetorHadiran(setor);
      setPageCache('kas-rt-setor', setor);
      tandaiSegar();   // penyegaran berhasil → strip basi hilang
    } catch {
      if (silent) {
        /* Toast = kabar SEKARANG; `tandaiBasi` = pengakuan yang BERTAHAN
           selama angkanya masih basi. Toast hidup ~2,6 dtk, basinya tidak —
           lihat `src/lib/basi.ts`. */
        showToast('Gagal memperbarui data. Coba lagi.', 'error');
        tandaiBasi();
      }
      else setError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    import('../lib/generateKasRTPDF').catch(() => {}); // preload: jaga gesture share di HP
  }, []);

  /* Ditinggal lama lalu dibuka lagi → ambil ulang diam-diam. Lihat
     `useKembaliDariLatar` di lib/hooks.ts: tanpa ini halaman memuat datanya
     SEKALI seumur tab. */
  useKembaliDariLatar(load);

  // Agregat ringkasan (saldo, total masuk/keluar, insight bulanan) — satu pass
  // atas list, hanya dihitung ulang saat list berubah (bukan tiap keystroke cari/filter).
  const { saldoAwalEntry, saldoAwal, totalMasuk, totalKeluar, masukBulanIni, masukBulanLalu, saldo } = useMemo(() => {
    const ymKey = (d: Date) => d.getFullYear() * 12 + d.getMonth();
    const curYM = ymKey(new Date());
    const awalEntry = list.find((k) => k.keterangan === 'Saldo Awal Kas RT');
    const awal = awalEntry?.nominal ?? 0;
    let masuk = 0, keluar = 0, mIni = 0, mLalu = 0;
    for (const k of list) {
      const isSaldoAwal = k.keterangan === 'Saldo Awal Kas RT';
      if (k.tipe === 'keluar') { keluar += k.nominal; continue; }
      if (k.tipe === 'masuk' && !isSaldoAwal) {
        masuk += k.nominal;
        const back = curYM - ymKey(new Date(k.tanggal));
        if (back === 0) mIni += k.nominal;
        else if (back === 1) mLalu += k.nominal;
      }
    }
    return {
      saldoAwalEntry: awalEntry, saldoAwal: awal,
      totalMasuk: masuk, totalKeluar: keluar,
      masukBulanIni: mIni, masukBulanLalu: mLalu,
      saldo: awal + masuk - keluar,
    };
  }, [list]);
  /* Kartu target menilai target yang tenggatnya LEWAT dgn saldo per tenggat,
     bukan saldo hari ini (lihat `saldoKasRTPer`). */
  const saldoPada = useCallback((tgl: string) => saldoKasRTPer(list, tgl), [list]);
  const animatedSaldo = useCountUp(saldo, 1000, useFirstPlay('KasRT-hero'));
  const hidden = useHideAmount();
  /* Ekspor & bagikan = aksi BERAT (chunk diunduh saat diketuk + berkas dirender
     di main thread). Lihat `useAksiBerat` di lib/hooks.ts: ia yang memasang
     keadaan sibuk, menahan ketukan ganda, dan memastikan kegagalan chunk
     berakhir sbg toast — bukan sbg layar diam. */
  const [eksporSibuk, jalankanEkspor] = useAksiBerat();
  const [bagiSibuk, jalankanBagi] = useAksiBerat();

  /* Satu penyusun kartu ringkasan untuk DUA jalan — bagikan ke WA dan simpan
     PNG dari menu Ekspor — supaya gambar yang tersimpan sama persis dgn yang
     dibagikan. */
  function susunStruk(tanggal: string): ReceiptData {
    // formatRupiahPlain pakai Math.abs → tambahkan tanda minus sendiri utk saldo negatif.
    const fmtSaldo = (saldo < 0 ? '-' : '') + formatRupiahPlain(saldo);
    // Kartu warga dulu hanya memuat TOTAL (masuk/keluar/saldo) → pertanyaan
    // paling sering di grup WA, "uang RT dipakai untuk apa?", tak terjawab;
    // jawabannya cuma ada di PDF A4 yang justru payah dibaca di HP. Kini
    // rincian per kategori (taksonomi yang sama dgn rekap in-app & PDF)
    // ikut di kartu → transparansi tanpa memaksa warga membuka PDF.
    const rows: ReceiptRow[] = [
      { label: 'Saldo Awal', value: formatRupiahPlain(saldoAwal) },
      { label: 'Penerimaan', value: formatRupiahArah(totalMasuk, '+'), kind: 'section', tone: 'pos' },
    ];
    /* Baris kategori TANPA nada (tinta biasa), warna hanya di judul kelompok
       — sama dgn rekap kategori in-app (26 Sep 2026). Dulu tiap baris ikut
       hijau/merah, jadi kartu yang dibagikan ke grup WA terbaca "dinding
       merah" sementara layar yang sama tenang. Tanda +/− tetap membawa arah. */
    for (const o of KATEGORI_MASUK) {
      const n = rekapKategori.masuk[o.key] ?? 0;
      if (n > 0) rows.push({ label: o.short, value: '+' + formatRupiahPlain(n) });
    }
    rows.push({ label: 'Pengeluaran', value: formatRupiahArah(totalKeluar, '-'), kind: 'section', tone: 'neg' });
    for (const o of KATEGORI_KELUAR) {
      const n = rekapKategori.keluar[o.key] ?? 0;
      if (n > 0) rows.push({ label: o.short, value: '-' + formatRupiahPlain(n) });
    }
    rows.push({ label: 'Saldo Bersih', value: fmtSaldo, kind: 'total' });

    return {
      title: 'Ringkasan Kas RT 004 / RW 006',
      amountLabel: 'Saldo Bersih Kas RT',
      amount: fmtSaldo,
      rows,
      shareText: `Ringkasan Kas RT 004/006\nSaldo bersih: ${fmtSaldo}\n— Hadiran RT`,
      namaBerkas: `Ringkasan Kas RT ${tanggal}`,
    };
  }

  // Bagikan ringkasan Kas RT sbg kartu PNG bermerek → grup WA warga.
  async function handleShareReceipt() {
    haptic(12);
    await jalankanBagi(async () => {
      const { shareReceipt, tanggalBerkas } = await import('../lib/shareReceipt');
      await shareReceipt(susunStruk(tanggalBerkas()));
    }, { mulai: 'Menyiapkan kartu…', gagal: 'Gagal membuat gambar. Coba lagi.' });
  }

  // Daftar tampil = list difilter (tipe) & diurutkan (sort). saldo_setelah per
  // baris tetap akurat karena dihitung saat insert.
  const displayList = useMemo(() => {
    const q = search.trim().toLowerCase();
    let arr = [...list];
    if (sort === 'terbaru') arr.reverse();          // list dari DB urut menaik (terlama→terbaru)
    else if (sort === 'nominal') arr.sort((a, b) => b.nominal - a.nominal);
    // 'terlama' = biarkan urutan menaik apa adanya
    if (filter !== 'semua') arr = arr.filter((k) => k.tipe === filter);
    if (q) arr = arr.filter((k) => (k.keterangan ?? '').toLowerCase().includes(q));
    return arr;
  }, [list, filter, sort, search]);
  /* Urutan (`sort`) SENGAJA bukan pemicu: ia tak mengubah jumlah yang tampil. */
  useUmumkanHasil(displayList.length, 'transaksi', [filter, search], KOSONG_FILTER.join('. '));

  // Agregasi bulanan (masuk vs keluar) — 6 bulan terakhir.
  const monthly = useMemo(() => {
    const map = new Map<string, { masuk: number; keluar: number }>();
    list.forEach((k) => {
      if (k.keterangan === 'Saldo Awal Kas RT') return;
      const key = (k.tanggal ?? '').slice(0, 7);
      if (!key) return;
      const e = map.get(key) ?? { masuk: 0, keluar: 0 };
      if (k.tipe === 'masuk') e.masuk += k.nominal;
      else e.keluar += k.nominal;
      map.set(key, e);
    });
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-chartPeriod)
      .map(([key, v]) => ({
        label: new Date(`${key}-01`).toLocaleDateString('id-ID', { month: 'short' }),
        masuk: v.masuk,
        keluar: v.keluar,
      }));
  }, [list, chartPeriod]);

  // Seri saldo kronologis untuk area tren.
  const saldoSeries = useMemo(() => list.map((k) => k.saldo_setelah), [list]);

  /** Penanda ujung grafik tren (kiri = transaksi terlama, kanan = terbaru). */
  const trenUjung = (k?: KasRT) => ({
    label: k ? new Date(k.tanggal).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : '',
    nilai: k ? (k.saldo_setelah < 0 ? '-' : '') + formatRupiahPlain(k.saldo_setelah) : '',
  });
  const trenAwal = trenUjung(list[0]);
  const trenAkhir = trenUjung(list[list.length - 1]);

  // Rekap per kategori (pertanggungjawaban) — Saldo Awal dikecualikan.
  const rekapKategori = useMemo(() => {
    const masuk: Record<string, number> = {};
    const keluar: Record<string, number> = {};
    for (const k of list) {
      if (k.keterangan === 'Saldo Awal Kas RT') continue;
      const bucket = k.tipe === 'masuk' ? masuk : keluar;
      const key = k.kategori ?? 'lainnya';
      bucket[key] = (bucket[key] ?? 0) + k.nominal;
    }
    return { masuk, keluar };
  }, [list]);
  /* "Dari Kas Hadiran" di sini lebih besar daripada "Setoran ke Kas RT" di tab
     Hadiran: ada setoran yang hanya tercatat di buku Kas RT. Selisihnya dihitung
     dari kedua buku dan diterangkan, supaya dua angka itu tak terbaca salah catat
     (27 Des 2026). */
  const setorHanyaKasRT = setorHadiran === null ? 0 : (rekapKategori.masuk.hadiran ?? 0) - setorHadiran;


  const perTanggal = usePerTanggal(loading, error);

  async function handleSave(data: { tipe: Tipe; nominal: number; keterangan: string; tanggal: string; kategori: string }) {
    if (editing) {
      const { data: upd, error } = await supabase
        .from('kas_rt')
        .update({ tipe: data.tipe, nominal: data.nominal, keterangan: data.keterangan, tanggal: data.tanggal, kategori: data.kategori })
        .eq('id', editing.id)
        .select();
      if (error) { showToast(pesanError(error, 'Gagal mengubah transaksi. Cek koneksi lalu coba lagi — perubahannya belum tersimpan.'), 'error'); return; }
      if (!upd || upd.length === 0) { showToast('Aplikasi belum diizinkan mengubah transaksi. Kabari yang mengurus aplikasi.', 'error'); return; }
    } else {
      const { error } = await supabase.from('kas_rt').insert({
        tipe: data.tipe,
        nominal: data.nominal,
        keterangan: data.keterangan,
        tanggal: data.tanggal,
        kategori: data.kategori,
        saldo_setelah: 0, // sementara; dihitung ulang di bawah
      });
      if (error) { showToast(pesanError(error, 'Gagal menyimpan transaksi. Cek koneksi lalu coba lagi — transaksinya belum tercatat.'), 'error'); return; }
    }
    /* Transaksinya SUDAH tersimpan di titik ini; yang bisa gagal tinggal hitung
       ulang saldo berjalan. Karena itu jangan batalkan alurnya — tutup modal &
       muat ulang seperti biasa, tapi katakan apa adanya bahwa kolom "Saldo:"
       belum tentu mutakhir. Diam di sini = angka basi yang terlihat sah. */
    let saldoOk = true;
    try {
      await recomputeKasRTSaldo();
    } catch (e) {
      saldoOk = false;
      showToast(pesanError(e, 'Transaksi tersimpan, tapi saldo berjalan gagal dihitung ulang. Muat ulang halaman.'), 'error');
    }
    setShowModal(false);
    const wasEdit = !!editing;
    setEditing(null);
    await load();
    if (saldoOk) showToast(wasEdit ? 'Transaksi diperbarui' : data.tipe === 'masuk' ? 'Pemasukan tersimpan' : 'Pengeluaran tersimpan');
  }

  // Hapus transaksi Kas RT dengan pola undo (hapus permanen setelah 5 dtk bila tak diurungkan).
  function deleteRow(row: KasRT) {
    setSelectedRow(null);
    setHapusRow(null);
    setList(prev => prev.filter(x => x.id !== row.id)); // optimistik
    showUndo(
      `${labelKategoriSingkat(row.tipe, row.kategori)} ${formatRupiahPlain(row.nominal)} dihapus`,
      async () => {
        const { data: del, error } = await supabase.from('kas_rt').delete().eq('id', row.id).select();
        if (error) { showToast(pesanError(error, 'Gagal menghapus transaksi. Cek koneksi lalu coba lagi — transaksinya masih ada.'), 'error'); await load(); return; }
        if (!del || del.length === 0) { showToast('Aplikasi belum diizinkan menghapus transaksi. Kabari yang mengurus aplikasi.', 'error'); await load(); return; }
        // Baris sudah terhapus; sisa risikonya cuma saldo berjalan yang basi.
        try {
          await recomputeKasRTSaldo();
        } catch (e) {
          showToast(pesanError(e, 'Baris terhapus, tapi saldo berjalan gagal dihitung ulang. Muat ulang halaman.'), 'error');
        }
        await load();
      },
      { onUndo: () => load() },
    );
  }

  return (
    <>
      <div className="space-y-8 pb-2">
        {/* Kepala halaman = PageHeader bersama (30 Jul). Tetap SATU baris di HP;
            tumpukan dua baris dulu menambah ±56px chrome sebelum hero. */}
        <PageHeader
          title="Kas RT"
          subtitle={perTanggal}
          info={
            <InfoTip label="Kas RT">
              Kas besar RT&nbsp;004/006, terpisah dari Kas Hadiran. Diisi setoran berkala dari Kas Hadiran (bagian Rp5.000/anggota tiap tarikan) dan iuran warga di luar anggota Hadiran.
            </InfoTip>
          }
          actions={<>
            <button onClick={load} aria-label="Muat ulang" className="press relative w-10 h-11 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors before:absolute before:-inset-1 before:content-['']">
              <RefreshCw className={`w-4 h-4 text-gray-500 dark:text-gray-400 ${loading ? 'animate-spin' : ''}`} />
            </button>
            {/* Ekspor (PDF/Excel) disatukan ke satu menu → aksi utama "Tambah"
                tak tersaingi; untuk bendahara ia tinggal ikon (`ringkas`).
                Sisi buka dropdown dihitung ExportMenu sendiri dari letak
                tombolnya (lihat `sisiPopover`). */}
            <ExportMenu
              ringkas={isBendahara}
              /* Muat gagal → ekspor dimatikan. Halaman memang sudah
                 menampilkan ErrorState tanpa angka, tapi tombol ini duduk
                 di PageHeader (di LUAR cabang error) sehingga tetap hidup —
                 dan PDF-nya keluar dgn Rp0 + tanggal cetak + kolom tanda
                 tangan, tampak sah untuk diarsipkan. */
              disabled={error}
              disabledReason="Data gagal dimuat — muat ulang dulu sebelum mengekspor."
              busy={eksporSibuk}
              items={[
                {
                  label: 'Cetak PDF',
                  icon: FileText,
                  onClick: () => jalankanEkspor(async () => {
                    const { generateKasRTPDF } = await import('../lib/generateKasRTPDF');
                    generateKasRTPDF(list, { saldo, totalMasuk, totalKeluar, saldoAwal });
                  }, { mulai: 'Menyiapkan PDF…', gagal: 'Gagal membuat PDF. Coba muat ulang aplikasi.' }),
                },
                {
                  label: 'Ekspor Excel',
                  icon: Download,
                  tone: 'text-emerald-600 dark:text-emerald-400',
                  /* Jalur TERBERAT di seluruh app: chunk-nya 941 kB (270 kB gzip)
                     → 6,2 dtk di 400 kbps, dan sampai 20 Agu 2026 ia satu-satunya
                     yang bahkan tak punya `catch`. */
                  onClick: () => jalankanEkspor(async () => {
                    const { generateKasRTExcel } = await import('../lib/generateKasRTExcel');
                    await generateKasRTExcel(displayList, { saldo, totalMasuk, totalKeluar, saldoAwal });
                  }, { mulai: 'Menyiapkan Excel…', gagal: 'Gagal membuat file Excel. Coba muat ulang aplikasi.' }),
                },
                {
                  label: 'Simpan PNG',
                  icon: ImageIcon,
                  /* Kartu ringkasan yang SAMA dgn tombol Bagikan di hero, tapi
                     disimpan ke perangkat — tanpa dialog bagikan. */
                  onClick: () => jalankanEkspor(async () => {
                    const { simpanReceiptPng, tanggalBerkas } = await import('../lib/shareReceipt');
                    await simpanReceiptPng(susunStruk(tanggalBerkas()));
                  }, { mulai: 'Menyiapkan PNG…', gagal: 'Gagal membuat gambar. Coba lagi.' }),
                },
              ]}
            />
            {isBendahara && (
              <TombolBuat label="Tambah" ariaLabel="Tambah transaksi Kas RT" disabled={error} gagal={error} onClick={() => { setEditing(null); setShowModal(true); }} />
            )}
          </>}
        />

        {/* Saldo Card — always teal. Di dalam CrossFade: sebelum data siap
            saldo=0 → hero berkedip "Rp0" (angka salah sesaat). Guard error &&
            list kosong: load pertama tanpa cache yang GAGAL juga bikin saldo=0
            → tanpa guard hero mengklaim "Rp0" padahal data tak termuat. */}
        {!(error && list.length === 0) && (
        <CrossFade
          loading={loading}
          skeleton={
            /* Skeleton BERBENTUK hero (eyebrow + dua aksi + nominal + dua chip
               stat), pola KasHadiran — bukan blok abu polos. Permukaannya ikut
               permukaan hero (`hero-emerald`), bukan kartu putih: anatominya
               sudah cermin, warnanya yang dulu tidak, jadi CrossFade memudarkan
               putih → hijau tua di elemen terbesar layar. */
            <div style={{ height: HERO_MIN_H, boxShadow: 'var(--hero-shadow)' }} className="relative overflow-hidden rounded-3xl hero-emerald px-5 py-6">
              <div className="flex items-center justify-between">
                <div className="skeleton skeleton-hero h-3 w-36 rounded-full" />
                <div className="flex gap-2">
                  <div className="skeleton skeleton-hero h-9 w-9 rounded-full" />
                  <div className="skeleton skeleton-hero h-9 w-9 rounded-full" />
                </div>
              </div>
              <div className="skeleton skeleton-hero mt-3 h-8 w-1/2 rounded-xl" />
              {/* Kaki kolom bergaris (bukan lagi 2 kotak) — cermin HeroStats.
                  Garisnya ikut hero (`border-white/15`, sama dgn HeroSaldo),
                  bukan token `line` yang lahir untuk tepi kartu putih. */}
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-5">
                <div className="skeleton skeleton-hero h-8 rounded-xl" />
                <div className="skeleton skeleton-hero h-8 rounded-xl" />
              </div>
            </div>
          }
        >
        {/* Anatomi hero = komponen bersama HeroSaldo (30 Jul). Dua panel
            bg-black/10 diganti kaki kolom bergaris (HeroStats) — bentuk yang
            sama dgn hero Beranda; kotak-di-dalam-kotak adalah dialek kedua. */}
        <HeroSaldo
          icon={Landmark}
          label="Saldo Bersih Kas RT"
          minHeight={HERO_MIN_H}
          measure={`${saldo < 0 ? '-' : ''}Rp${Math.abs(saldo).toLocaleString('id-ID')}`}
          amount={hidden
            ? maskRp(`${saldo < 0 ? '-' : ''}Rp${Math.abs(animatedSaldo).toLocaleString('id-ID')}`, hidden, 7)
            : <Odometer value={animatedSaldo} />}
          /* The Saldo-Defisit Rule (selaras Beranda & KasHadiran): nominal TETAP
             putih premium; negatif ditandai chip KATA "Defisit". */
          status={saldo < 0 ? (
            <span className="pil-defisit shrink-0 rounded-full bg-rose-700 px-2 py-0.5 text-micro font-bold uppercase tracking-[0.08em] text-white ring-1 ring-inset ring-white/20">
              Defisit
            </span>
          ) : undefined}
          caption={saldoAwal > 0 && saldoAwalEntry ? (
            <MetaPisah
              as="span"
              bagian={[
                'Saldo Awal',
                tanggalUtuh(new Date(saldoAwalEntry.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })),
                <span className="font-display tabular-nums">{maskRp(formatRupiahPlain(saldoAwal), hidden, 4)}</span>,
              ]}
            />
          ) : undefined}
          actions={
            <>
              {/* Urutan ikon seragam app-wide: mata (sembunyikan nominal) selalu pertama. */}
              <HeroAction
                icon={hidden ? EyeOff : Eye}
                label={hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                onClick={() => { haptic(); toggleHideAmount(); }}
              />
              {/* Ikon ditukar jadi pemintal saat kartu PNG disiapkan (html2canvas 201 kB
                  + render) — ikon Share2 yang BERPUTAR terbaca sbg gangguan, bukan
                  sbg kerja. */}
              <HeroAction icon={bagiSibuk ? Loader2 : Share2} label="Bagikan ringkasan ke WhatsApp" onClick={handleShareReceipt} spin={bagiSibuk} />
            </>
          }
          stats={[
            { icon: TrendingUp, label: 'Total Masuk', value: maskRp(formatRupiahArah(totalMasuk, '+'), hidden, 4) },
            { icon: TrendingDown, label: 'Total Keluar', value: maskRp(formatRupiahArah(totalKeluar, '-'), hidden, 4) },
          ]}
        />
        </CrossFade>
        )}

        {/* DUA KELOMPOK (25 Des 2026), bukan lima kartu berjarak sama 32px: "posisi"
            (target + insight) lalu "analisis" (tren, masuk/keluar, rekap). Di dalam
            kelompok 12px, antar kelompok 32px. `mt-4` lama di grafik & rekap tak
            pernah berlaku — `space-y-8` induknya menang — sehingga Tren → Masuk vs
            Keluar 12px tapi tetangganya 32px. */}
        <div className="space-y-3 empty:hidden">
        {/* Target & progres Kas RT — syaratnya CERMIN hero: gagal tanpa cache =
            tak dirender; masih memuat = kerangka (saldo `null`), bukan "0%". */}
        {!(error && list.length === 0) && <TargetKasRT saldo={loading ? null : saldo} saldoPada={saldoPada} />}

        {/* Insight ringkas: kas masuk bulan ini vs bulan lalu.
            Syaratnya dihitung dari `list`, yang saat memuat masih kosong → dua
            nominalnya 0 → barisnya TAK dirender sama sekali, lalu muncul utuh
            65px begitu data datang. Bersama kartu Target (147px) inilah yang
            mendorong grafik & rekap turun ~175px di Kas RT — dua blok yang
            muncul dari NOL, bukan skeleton yang tingginya meleset.
            Skeletonnya meniru markup SmartInsight (px-5 py-4, tile 36px, dua
            baris caption) supaya tingginya ikut kalau anatominya berubah. */}
        {loading && (
          <div aria-hidden="true" className="flex items-center gap-3 rounded-3xl border border-line dark:border-gray-800/60 bg-white dark:bg-gray-900 lift px-5 py-4">
            <div className="skeleton w-9 h-9 rounded-xl shrink-0" />
            {/* Dua baris berkotak-baris SAMA dgn SmartInsight (bukan bar 15px yang
                kalah tinggi dari tile 36px): baris pertama teks contoh `invisible`
                supaya melipat di 320px persis seperti aslinya. */}
            <div className="min-w-0 flex-1">
              <p className={`${TEKS_KERANGKA} text-caption font-bold leading-tight`}><TeksKerangka teks={<>Kas masuk bulan ini <span className="font-display tabular-nums">Rp0.000.000</span></>} bar="h-3 w-2/5" /></p>
              <p className="text-caption mt-0.5"><span className={`${BAR_KERANGKA} h-3 w-3/5`} /></p>
            </div>
          </div>
        )}
        {!loading && (masukBulanIni > 0 || masukBulanLalu > 0) && (
          <SmartInsight label="Kas masuk bulan ini" current={masukBulanIni} previous={masukBulanLalu} />
        )}

        {/* Selama muat, dua blok di bawah (grafik & rekap) dulu bertinggi NOL lalu
            tiba-tiba ada — mendorong seluruh isi halaman 661px sekaligus (CLS
            terukur 0,479 di 400 kbps, "buruk" menurut ambang Google; layar lain
            0,02–0,15). Warga membaca sambil halaman melompat satu layar penuh.
            Hero & daftar mutasi sudah lama punya skeleton lewat CrossFade —
            kedua blok inilah yang tertinggal.

            Skeletonnya BERBENTUK isi aslinya (bukan slab abu setinggi tetap):
            tinggi tetap akan salah begitu isinya melipat di layar sempit.
            SATU kolom di semua layar (27 Des 2026): kolom isi berhenti di
            512px, jadi `sm:` (lebar LAYAR) dulu menjejerkan dua kartu 234px di
            laptop — lebih sempit dari HP mana pun, label melipat 5 baris.
            Dengan struktur yang sama, ia reflow persis seperti yang digantikan. */}
        {/* Kerangka grafik — dicetak ulang 17 Okt 2026: terukur @390px 392px
            lawan 459px isinya (judul bar 16px lawan kotak baris 23px, kaki &
            legenda 12 lawan 15px, label bulan MonthlyBars tak terwakili, dan
            chip periode yang MELIPAT ke baris kedua di 390px). Label & chip
            kini teks ASLI yang tak terlihat (`invisible`) dgn bar di atasnya:
            lebar, pelipatan & tinggi baris lahir dari mesin yang sama dgn isinya,
            jadi ikut lebar layar, font, dan setelan jarak teks. */}
        {loading && (
          <div className="space-y-3" aria-hidden="true">
            <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-5">
              <p className={`${TEKS_KERANGKA} text-body font-bold mb-2`}><TeksKerangka teks="Tren Saldo" bar="h-4 w-24" /></p>
              {/* 84px = tinggi default AreaTrend */}
              <div className="skeleton rounded-xl" style={{ height: 84 }} />
              {/* Kaki dua-ujung: bulan di atas, nominal di bawah — bentuk isinya. */}
              <div className="flex flex-wrap items-baseline justify-between gap-2 mt-2 font-display text-micro font-semibold angka-prosa">
                <span className={TEKS_KERANGKA}><TeksKerangka teks={<><span className="block">Jan 2026</span>Rp8.134.000</>} /></span>
                <span className={TEKS_KERANGKA}><TeksKerangka teks={<><span className="block">Okt 2026</span>Rp16.352.000</>} /></span>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-5">
              <div className="mb-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={`${TEKS_KERANGKA} text-body font-bold`}><TeksKerangka teks="Masuk vs Keluar" bar="h-4 w-28" /></p>
                  <div className="text-micro"><span className={`${BAR_KERANGKA} h-3 w-24`} /></div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[3, 6, 12].map((p) => (
                    <span key={p} className="shrink-0 min-h-[44px] px-3 inline-flex items-center justify-center rounded-full text-caption font-semibold whitespace-nowrap bg-white dark:bg-gray-800 border border-pilihan dark:border-pilihan-dark rest-terang">
                      <span className="invisible">{p} bln</span>
                    </span>
                  ))}
                </div>
              </div>
              {/* 96px = tinggi area bar MonthlyBars, lalu baris label bulannya */}
              <div className="skeleton rounded-xl" style={{ height: 96 }} />
              <div className="mt-2 text-micro"><span className={`${BAR_KERANGKA} h-3 w-full`} /></div>
            </div>
          </div>
        )}

        {/* Grafik tren saldo & masuk/keluar per bulan (periode 3/6/12) */}
        {!loading && list.length > 1 && (
          <div className="space-y-3">
            <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-5">
              <h2 className="[font-family:inherit] [letter-spacing:normal] text-body font-bold text-ink dark:text-gray-100 mb-2">Tren Saldo</h2>
              <AreaTrend points={saldoSeries} />
              {/* Kaki grafik — sebelumnya kartu ini cuma garis: tanpa sumbu, tanpa
                  periode, tanpa nilai, dan AreaTrend aria-hidden → pembaca layar
                  kehilangan kartunya utuh. Dua penanda ujung sudah cukup membuat
                  bentuk garis bisa dibaca sbg angka, tanpa membangun sumbu penuh. */}
              {/* `font-display tabular-nums` di WADAH, bukan per span: dua penanda
                  ujung ini satu-satunya nominal rupiah di seluruh app yang masih
                  dicetak dgn font body DAN tanpa angka tabular — dua aturan
                  sekaligus (wajah angka 100% Sora; angka selalu tabular). Ia
                  lolos bertahun-tahun karena bersembunyi sbg "caption grafik",
                  padahal isinya saldo awal & akhir periode. */}
              {/* Caption dua-ujung grafik tren (saldo awal & akhir periode):
                  bulan di atas, nominal di bawah (27 Des 2026). Sebaris "Jan 2026 ·
                  Rp8.134.000" kurang 1px di 360px, jadi ujung kanan jatuh ke kiri.
                  `flex-wrap` sbg katup: di 200% kedua ujungnya butuh 162px
                  masing-masing dan mendorong halaman geser samping. */}
              <div className="flex flex-wrap items-baseline justify-between gap-2 mt-2 font-display text-micro font-semibold angka-prosa text-ink-faint dark:text-gray-400">
                <span><span className="block">{trenAwal.label}</span>{maskRp(trenAwal.nilai, hidden, 4)}</span>
                <span className="ml-auto text-right"><span className="block">{trenAkhir.label}</span>{maskRp(trenAkhir.nilai, hidden, 4)}</span>
              </div>
            </div>
            {monthly.length > 0 && (
              <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-5">
                {/* Legenda menerangkan judulnya, jadi ia duduk di baris judul; chip
                    periode di barisnya sendiri (27 Des 2026). Dulu chip melipat di
                    390px dan legenda terjepit di antara chip & batang.
                    Dot legenda = token `pos`/`neg`, sama dgn batang MonthlyBars. */}
                <div className="mb-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="[font-family:inherit] [letter-spacing:normal] text-body font-bold text-ink dark:text-gray-100">Masuk vs Keluar</h2>
                    <div className="flex items-center gap-3 text-micro font-semibold">
                      <span className="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400"><span data-grafik="legenda-masuk" className="w-2 h-2 rounded-full bg-pos-fill dark:bg-pos-dark-fill" />Masuk</span>
                      <span className="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400"><span data-grafik="legenda-keluar" className="w-2 h-2 rounded-full bg-neg-fill dark:bg-neg-dark-fill" />Keluar</span>
                    </div>
                  </div>
                  {/* `flex-wrap` di GRUP-nya, bukan cuma di induk: ketiga chip
                      `shrink-0`, jadi saat teks 200% grupnya sendiri melebar ke
                      369px (> viewport 360) dan induk yang sudah wrap tak bisa
                      menolong — yang perlu melipat adalah isi grup ini. */}
                  <div className="flex flex-wrap items-center gap-2">
                    {[3, 6, 12].map((p) => (
                      <button
                        key={p}
                        onClick={() => setChartPeriod(p)}
                        aria-pressed={chartPeriod === p}
                        aria-label={`${p} bulan terakhir`}
                        /* Kosakata chip KANONIK (sama FilterChips): rounded-full,
                           text-caption font-semibold, inaktif putih ber-border-control.
                           Dulu kontrol ini satu-satunya "pilih 1 dari N" yang
                           beda wajah — kotak rounded-lg ber-fill abu tanpa tepi,
                           padahal pekerjaannya sama: memfilter data. */
                        className={`press shrink-0 min-h-[44px] px-3 inline-flex items-center justify-center rounded-full text-caption font-semibold whitespace-nowrap transition-colors ${
                          chartPeriod === p
                            ? 'bg-brand text-white pilihan-isi-hover'
                            : 'bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-pilihan dark:border-pilihan-dark rest-terang pilihan-hover'
                        }`}
                      >
                        {/* "3 bln", bukan "3B" — singkatan sandi utk pembaca lansia;
                            aria-label sudah benar, label visualnya yang tertinggal. */}
                        {p} bln
                      </button>
                    ))}
                  </div>
                </div>
                <MonthlyBars data={monthly} />
              </div>
            )}
          </div>
        )}

        {/* Rekap per kategori — kerangka sebentuk isinya. Barisnya kategori yang
            SUDAH terpakai di buku RT ini (REKAP_KERANGKA), dgn label asli tak
            terlihat: rekap itu kumulatif sepanjang masa, jadi himpunannya cuma
            bisa BERTAMBAH. Terukur @390px 274px lawan 440px isinya sebelum ini
            (3 baris tetap per sisi, label 2 baris tak terwakili). */}
        {loading && (
          <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-5" aria-hidden="true">
            <p className={`${TEKS_KERANGKA} text-body font-bold mb-3`}><TeksKerangka teks="Rekap per Kategori" bar="h-4 w-36" /></p>
            <div className="space-y-3">
              {[REKAP_KERANGKA.masuk, REKAP_KERANGKA.keluar].map((opsi, k) => (
                <div key={k} className="inset-soft rounded-xl p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-micro"><span className={`${BAR_KERANGKA_REDUP} h-3 w-20`} /></span>
                    <span className={`${TEKS_KERANGKA} text-caption font-display font-semibold tabular-nums shrink-0`}><TeksKerangka teks="+Rp00.000.000" redup /></span>
                  </div>
                  <div className="space-y-2">
                    {opsi.map((o) => (
                      <div key={o.key} className="flex items-start justify-between gap-2 text-caption">
                        <span className={`${TEKS_KERANGKA} min-w-0 flex-1 angka-prosa text-balance leading-snug`}><TeksKerangka teks={o.label} bar="h-3 w-3/4" redup /></span>
                        <span className={`${TEKS_KERANGKA} font-display font-semibold tabular-nums shrink-0`}><TeksKerangka teks="-Rp0.000.000" redup /></span>
                      </div>
                    ))}
                    {/* Catatan "Rp… dari Kas Hadiran hanya tercatat di sini" */}
                    {k === 0 && (
                      <p className={`${TEKS_KERANGKA} border-t border-line dark:border-white/10 pt-2 text-pretty text-caption leading-snug`}><TeksKerangka teks="Rp0.000.000 dari Kas Hadiran hanya tercatat di sini, tidak di tab Hadiran." bar="h-3 w-3/4" redup /></p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Rekap per kategori — untuk pertanggungjawaban */}
        {!loading && list.length > 0 && (
          <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-5">
            <h2 className="[font-family:inherit] [letter-spacing:normal] text-body font-bold text-ink dark:text-gray-100 mb-3">Rekap per Kategori</h2>
            <div className="space-y-3">
              {/* Penerimaan */}
              <div className="inset-soft rounded-xl p-3">
                {/* `flex-wrap`: katup pengaman yang hanya bekerja saat ruang
                    habis. Di 360px label + total muat berdampingan, jadi
                    tampilan normal tak bergerak. Saat teks dasar browser 200%
                    nominalnya (`shrink-0`) tak bisa mengalah dan meluber sampai
                    x=477 pada viewport 360 — terukur sbg penyumbang TUNGGAL
                    geser samping 117px halaman Kas RT. */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-micro font-semibold uppercase tracking-wide text-ink-faint dark:text-gray-400">Penerimaan</span>
                  <span className="text-caption font-display font-semibold text-pos dark:text-emerald-400 tabular-nums shrink-0">{maskRp(formatRupiahArah(totalMasuk, '+'), hidden, 4)}</span>
                </div>
                {/* Label BOLEH membungkus (`min-w-0 flex-1`), nominalnya TIDAK ikut
                    turun. `flex-wrap` sempat dipasang di baris ini 17 Agu untuk
                    menutup geser samping @teks-200%, dan itu keliru: di 360px NORMAL
                    pun label panjang ("Iuran Warga (di luar anggota hadiran)") sudah
                    memicunya, sehingga nominalnya jatuh ke baris bawah dan berdiri
                    rata KIRI — kolom angka berhenti sejajar. Yang perlu mengalah
                    adalah LABEL-nya, bukan seluruh baris. */}
                <div className="space-y-2">
                  {KATEGORI_MASUK.filter((o) => (rekapKategori.masuk[o.key] ?? 0) > 0).map((o) => (
                    <div key={o.key} className="flex items-start justify-between gap-2 text-caption">
                      <span className="min-w-0 flex-1 angka-prosa text-balance text-ink-sub dark:text-gray-300 leading-snug">{o.label}</span>
                      <span className="font-display font-semibold text-ink dark:text-gray-100 tabular-nums shrink-0">{maskRp(`+${formatRupiahPlain(rekapKategori.masuk[o.key])}`, hidden, 4)}</span>
                    </div>
                  ))}
                  {setorHanyaKasRT > 0 && (
                    <p className="border-t border-line dark:border-white/10 pt-2 text-pretty text-caption leading-snug text-ink-faint dark:text-gray-400">
                      {maskRp(formatRupiahPlain(setorHanyaKasRT), hidden, 4)} dari Kas Hadiran hanya tercatat di sini, tidak di tab Hadiran.
                    </p>
                  )}
                  {totalMasuk === 0 && <p className="text-caption text-ink-faint dark:text-gray-400">Belum ada penerimaan.</p>}
                </div>
              </div>
              {/* Pengeluaran */}
              <div className="inset-soft rounded-xl p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-micro font-semibold uppercase tracking-wide text-ink-faint dark:text-gray-400">Pengeluaran</span>
                  <span className="text-caption font-display font-semibold text-neg dark:text-rose-400 tabular-nums shrink-0">{maskRp(formatRupiahArah(totalKeluar, '-'), hidden, 4)}</span>
                </div>
                <div className="space-y-2">
                  {KATEGORI_KELUAR.filter((o) => (rekapKategori.keluar[o.key] ?? 0) > 0).map((o) => (
                    <div key={o.key} className="flex items-start justify-between gap-2 text-caption">
                      <span className="min-w-0 flex-1 angka-prosa text-balance text-ink-sub dark:text-gray-300 leading-snug">{o.label}</span>
                      <span className="font-display font-semibold text-ink dark:text-gray-100 tabular-nums shrink-0">{maskRp(`-${formatRupiahPlain(rekapKategori.keluar[o.key])}`, hidden, 4)}</span>
                    </div>
                  ))}
                  {totalKeluar === 0 && <p className="text-caption text-ink-faint dark:text-gray-400">Belum ada pengeluaran.</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        </div>

        {/* Mutasi list — terbaru di atas (cross-fade skeleton → konten).
            Judul seksi ikut gerbang gagal-total yang sama dgn hero & target
            (29 Sep 2026): tanpa itu "Mutasi Kas RT" jadi satu-satunya
            judul seksi di app yang berdiri di atas "Gagal memuat data", seolah
            yang gagal cuma daftarnya — padahal seluruh halaman kosong. */}
        <div>
        {!(error && list.length === 0) && (
          <SectionTitle count={list.length}>Mutasi Kas RT</SectionTitle>
        )}

        <CrossFade loading={loading} skeleton={(
          /* Kerangka mencermin ISI, bukan bentuk lama (17 Okt 2026). Diukur
             @390px relatif ke judul seksi: kerangka langsung membuka kartu,
             sedangkan isinya membuka kolom cari + chip lebih dulu (keduanya
             DI DALAM CrossFade) → kartu turun 115px saat data datang; baris
             kerangka 68px (dua bar kanan = saldo berjalan yang sudah pindah ke
             sheet detail, `items-center`) lawan 108px baris asli (judul dua
             baris, `items-start`, satu nominal). Permukaan ikut aslinya —
             kolom & chip PUTIH berbingkai, bukan slab abu di atas kanvas —
             dan tinggi lahir dari kotak baris tipografi yang sama, bukan px. */
          <div aria-hidden="true">
            <div className="space-y-3 mb-3">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                {/* `<input disabled>` asli, bukan div: kolom cari app 16px (anti-zoom
                    iOS, aturan global `input`), jadi div ber-`text-body` 2px lebih
                    pendek. `disabled` = tak bisa difokus di dalam aria-hidden. */}
                <input disabled tabIndex={-1} className="field-search pr-11" />
              </div>
              {/* Tiga chip + tombol urut RINGKAS (bulat 44px): satu baris di 320px,
                  sama seperti FilterChips asli yang meringkas urutannya di sana. */}
              <div className="flex flex-wrap items-center gap-2">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="inline-flex items-center min-h-[44px] px-4 rounded-full text-caption bg-white dark:bg-gray-800 border border-pilihan dark:border-pilihan-dark rest-terang">
                    <span className="inline-block align-middle h-3 w-8 rounded-lg skeleton" />
                  </span>
                ))}
                <span className="w-11 h-11 rounded-full bg-white dark:bg-gray-800 border border-pilihan dark:border-pilihan-dark rest-terang" />
              </div>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden">
              {[...Array(5)].map((_, i) => (
                <div key={i} className={`flex items-start gap-2 px-4 max-[359px]:px-3 py-4 [--di-l:3.75rem] max-[359px]:[--di-l:3.5rem]${i < 4 ? ' divide-inset' : ''}`}>
                  <div className="w-9 h-9 rounded-xl skeleton shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-body leading-snug"><span className="inline-block align-middle h-4 w-full rounded-lg skeleton" /></p>
                    <p className="text-body leading-snug"><span className="inline-block align-middle h-4 w-2/3 rounded-lg skeleton" /></p>
                    <p className="text-caption mt-1"><span className="inline-block align-middle h-3 w-1/2 rounded-lg skeleton" /></p>
                  </div>
                  <p className="text-amount shrink-0"><span className="inline-block align-middle h-4 w-24 rounded-lg skeleton" /></p>
                </div>
              ))}
            </div>
          </div>
        )}>
          {error ? (
          <ErrorState onRetry={() => load()} retrying={loading} />
        ) : list.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title="Belum ada transaksi"
            subtitle={isBendahara
              ? 'Catat pemasukan atau pengeluaran pertama Kas RT di sini.'
              : 'Transaksi akan muncul setelah dicatat bendahara.'}
            action={isBendahara
              ? { label: 'Tambah transaksi', icon: Plus, onClick: () => { setEditing(null); setShowModal(true); } }
              : undefined}
          />
        ) : (
          <>
          {/* Cari + filter tipe + sort mutasi */}
          <div className="space-y-3 mb-3">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              name="cari-mutasi"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari keterangan…"
              aria-label="Cari mutasi kas"
              inputMode="search"
              enterKeyHint="search"
              className="field-search pr-11"
            />
            {search && <ClearButton onClick={() => setSearch('')} />}
          </div>
          <FilterChips
            options={[
              { id: 'semua',  label: 'Semua' },
              { id: 'masuk',  label: 'Masuk' },
              { id: 'keluar', label: 'Keluar' },
            ] as const}
            value={filter}
            onChange={setFilter}
            sort={{
              value: sort,
              options: [
                { id: 'terbaru', label: 'Terbaru' },
                { id: 'terlama', label: 'Terlama' },
                { id: 'nominal', label: 'Nominal' },
              ] as const,
              onChange: setSort,
            }}
          />
          </div>

          {displayList.length === 0 ? (
            <EmptyState
              icon={Landmark}
              title={KOSONG_FILTER[0]}
              subtitle={KOSONG_FILTER[1]}
              action={{ label: 'Reset filter', icon: RotateCcw, onClick: () => { setFilter('semua'); setSearch(''); } }}
            />
          ) : (
          <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden">
            {displayList.map((k, idx) => {
              const isMasuk = k.tipe === 'masuk';
              const isLast  = idx === displayList.length - 1;
              const isSaldoAwal = k.keterangan === 'Saldo Awal Kas RT';
              const editable = isBendahara && !isSaldoAwal;
              /* Sheet detail kini dibuka SIAPA SAJA, bukan cuma bendahara: judul
                 baris dipotong 2 baris (lihat line-clamp di bawah), jadi warga
                 WAJIB tetap punya jalan membaca keterangan utuh — memotong teks
                 tanpa menyediakan jalan itu = menyembunyikan pertanggungjawaban.
                 Yang dibatasi ke bendahara adalah tombol Edit/Hapus DI DALAM sheet. */
              const bisaDetail = !isSaldoAwal;
              const Row: React.ElementType = bisaDetail ? 'button' : 'div';
              return (
                <Row
                  key={k.id}
                  type={bisaDetail ? 'button' : undefined}
                  onClick={bisaDetail ? () => { haptic(); setSelectedRow(k); } : undefined}
                  aria-label={bisaDetail ? `${editable ? 'Aksi' : 'Lihat detail'}: ${k.keterangan || (isMasuk ? 'Pemasukan' : 'Pengeluaran')}` : undefined}
                  /* `items-start`, BUKAN `items-center`: judul di sini
                     `line-clamp-2` jadi barisnya bisa dua, dan dgn perataan
                     tengah tile ikon & nominal mengambang di antara baris 1
                     dan 2 — tak sejajar dgn apa pun. Baris Beranda boleh tetap
                     `items-center` karena judulnya `truncate` (selalu satu
                     baris). Nominal & ikon kini bertumpu pada baris PERTAMA
                     judul, sama seperti kolom angka Rekap per Kategori.

                     Bantalan samping 12px di <360px (25 Des 2026): baris bernominal
                     jutaan menyisakan 91px di 320px, sedangkan kategori
                     "Pemeliharaan" selebar ±94px — ia terbelah di tengah kata.
                     8px yang dibebaskan cukup; kerangka di atas ikut.

                     Tinggi cadangan `contain-intrinsic-block-size` = tinggi ISI,
                     TANPA padding (17 Okt 2026). Nilai lama 76px adalah tinggi
                     baris UTUH satu-baris, padahal peramban menambahkan py-4 di
                     atasnya → baris yang belum pernah tercat dicadangkan 108px
                     lawan 96px tercat, dan halaman Kas RT 604px terlalu panjang
                     sampai digulir habis. 64 = isi dua baris judul (48 dari 49
                     baris @390). Di layar sempit sebagian baris melipat meta-nya
                     (isi 83px), jadi nilainya RATA-RATA isi per pita lebar, diukur
                     365–320px: ≥370 hampir semua 64 · 345–369 ±69 (360: 37×64 +
                     12×83) · <345 ±79 (320: 11×64 + 38×83). Kesalahan panjang
                     halaman sisa ±20px lawan 357/604px dulu. */
                  className={`rise baris-lentur [--ubin:2.8rem] w-full text-left flex items-start gap-2 px-4 max-[359px]:px-3 py-4 [--di-l:3.75rem] max-[359px]:[--di-l:3.5rem] [content-visibility:auto] [contain-intrinsic-block-size:auto_64px] max-[369px]:[contain-intrinsic-block-size:auto_69px] max-[344px]:[contain-intrinsic-block-size:auto_79px]${bisaDetail ? ' cursor-pointer hover:bg-gray-50/60 dark:hover:bg-gray-800/40 active:bg-gray-50/80 dark:active:bg-gray-800/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40' : ''} transition-colors duration-ketuk ${!isLast ? 'divide-inset' : ''}`}
                >
                  {/* Saldo Awal NETRAL (27 Sep 2026): ia titik mulai, bukan
                      pemasukan — tak ikut Penerimaan di rekap, dan hero, rekap &
                      kartu PNG menulisnya tanpa tanda. Dulu barisnya dicat persis
                      seperti uang masuk (ubin panah hijau, "+Rp8.134.000"). */}
                  <div className={`icon-tile w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${isSaldoAwal ? 'bg-gray-100 dark:bg-gray-800' : isMasuk ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-rose-100 dark:bg-rose-900/30'}`}>
                    {isSaldoAwal
                      ? <Flag className="w-4 h-4 text-ink-sub dark:text-gray-300" />
                      : isMasuk
                        ? <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        : <ArrowUpRight  className="w-4 h-4 text-neg dark:text-rose-400" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    {/* Keterangan Kas RT = teks BEBAS yang panjangnya tak terbatas
                        (terukur di 360px: 35 dari 36 baris membungkus >=3 baris,
                        terburuk 10 baris / 288px — sepertiga layar untuk SATU
                        transaksi, sementara Beranda & Jadwal duduk di 68-97px).
                        Dipotong 2 baris supaya irama daftar Kas RT kembali ke
                        irama app; teks utuh ada di sheet detail (ketuk baris). */}
                    {/* `data-ringkas` = pernyataan bahwa teks ini RINGKASAN dan
                        ada jalan ke teks utuhnya (sheet detail di bawah merender
                        `keterangan` TANPA clamp). Dibaca `audit:jarak-teks`, yang
                        tak percaya begitu saja: penanda hanya berlaku kalau
                        elemennya duduk di dalam kontrol yang bisa diaktifkan —
                        jadi baris "Saldo Awal" yang bukan tombol TIDAK ikut
                        dimaafkan — dan sapuan itu ikut MENGUKUR sheet tujuannya. */}
                    {/* `text-pretty` (17 Okt 2026): baris akhir tak lagi satu kata
                        yatim — "…Inap Bpk / Mudi" jadi "…Inap / Bpk Mudi", nama
                        tetap utuh. Terukur WebKit 390+360: yatim di judul baris
                        Kas RT, Beranda, Jadwal & Talangan 16 → 0, jumlah baris 600
                        teks TAK berubah (pretty cuma memindah kata, tak menambah
                        baris). Riwayat SENGAJA tidak — lihat catatan di sana. */}
                    <p data-ringkas className="text-pretty text-body font-semibold text-ink dark:text-gray-100 leading-snug line-clamp-2">
                      {ikatFrasa(k.keterangan || (isMasuk ? 'Pemasukan' : 'Pengeluaran'))}
                    </p>
                    {/* Meta = dialek baris KANONIK Beranda: satu <p>, bagian
                        digabung " · ", `truncate` (satu baris, tak pernah
                        membungkus). Sebelumnya di sini chip BERBINGKAI dalam
                        wadah flex-wrap — bingkai di dalam baris daftar adalah
                        dialek liar (bukan komponen Tag bersama), dan karena
                        tanggal+chip tak muat di kolom 120px ia selalu jatuh ke
                        baris kedua, membuat chip menggantung sendirian. */}
                    <MetaPisah
                      className="text-caption font-medium angka-prosa text-ink-faint dark:text-gray-400 mt-1"
                      /* Tanggal: hanya "28 Agu" yang diikat, TAHUN boleh turun
                         utuh ke baris kedua (21 Okt 2026). Tahun cuma dicetak
                         untuk tahun LAMPAU, dan baris bernominal lebar
                         menyisakan ±88px di 320px: "28 Agu 2026" yang diikat
                         utuh patah di tengah ANGKA — "28 Agu 202" / "6",
                         terbaca tahun 202. Tak terlihat sebelum 1 Jan 2027;
                         ditemukan `audit:kata-patah` ber-JAM 15 Jan 2027. */
                      bagian={[formatTanggalRingkas(k.tanggal).replace(/^(\d{1,2}) (\S+)/, '$1 $2'), k.kategori ? ikatFrasa(labelKategoriSingkat(k.tipe, k.kategori)) : null]}
                    />
                  </div>

                  {/* Saldo berjalan TURUN ke sheet detail. Ia dulu duduk di sini
                      sebagai tingkat kedua dan justru dialah yang MENENTUKAN lebar
                      kolom kanan (terukur: "Saldo: Rp16.557.000" 129px lawan
                      nominal 106px) — menyisakan cuma 97px untuk judul, sehingga
                      konten utama baris kalah lebar dari angka pendampingnya.
                      Kolom kanan kini satu tingkat, sama seperti baris Beranda. */}
                  <div className="text-right shrink-0">
                    <p className={`font-display text-amount font-semibold tabular-nums ${isSaldoAwal ? 'text-ink dark:text-gray-100' : isMasuk ? 'text-pos dark:text-emerald-400' : 'text-neg dark:text-rose-400'}`}>
                      {maskRp(`${isSaldoAwal ? '' : isMasuk ? '+' : '-'}${formatRupiahPlain(k.nominal)}`, hidden, 4)}
                    </p>
                  </div>
                </Row>
              );
            })}
          </div>
          )}
          </>
        )}
        </CrossFade>
        </div>
      </div>

      {/* `saldoSekarang` = `null`, BUKAN 0, saat pemuatan gagal: `saldo`
          diturunkan dari `list` yang kosong, jadi nol di sini berarti "tak
          tahu", bukan "kas kosong". */}
      {showModal && (
        <TambahModal
          saldoSekarang={error ? null : saldo}
          initial={editing}
          onSave={handleSave}
          onClose={() => { setShowModal(false); setEditing(null); }}
        />
      )}

      {/* Aksi baris: detail + Edit + Hapus (bendahara) */}
      {selectedRow && (
        <div className="fixed inset-0 z-overlay flex items-end" onClick={rowDrag.dismiss}>
          <div className={`sheet-backdrop absolute inset-0 bg-black/40 backdrop-blur-sm ${rowDrag.dismissing ? 'sheet-backdrop-out' : ''}`} />
          <div
            ref={rowDlg.panelRef}
            {...rowDlg.panelProps}
            className="sheet-panel float relative w-full max-w-lg mx-auto bg-white dark:bg-gray-900 rounded-t-3xl p-5 pb-sheet"
            onClick={(e) => e.stopPropagation()}
            style={rowDrag.style}
          >
            <div className="-mt-2 mb-4 py-2 flex justify-center touch-none cursor-grab active:cursor-grabbing" {...rowDrag.handlers}>
              <div className="w-10 h-1 bg-gray-200 dark:bg-gray-700 rounded-full" />
            </div>
            {/* Ubin ikon = ubin BARIS yang baru diketuk (↙ masuk hijau, ↗ keluar
                merah muda) — anatomi yang sama dgn sheet detail Beranda. Dulu
                sheet ini satu-satunya "detail transaksi" tanpa ubin, jadi
                ketukan pada baris berubin mendarat di lembar yang bicara
                dgn bahasa lain. */}
            <div className="flex items-start gap-3">
            <div className={`icon-tile w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${selectedRow.tipe === 'masuk' ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-rose-100 dark:bg-rose-900/30'}`}>
              {selectedRow.tipe === 'masuk'
                ? <ArrowDownLeft className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                : <ArrowUpRight className="w-5 h-5 text-neg dark:text-rose-400" />}
            </div>
            <div className="min-w-0 flex-1">
            <h2 className="text-subtitle font-bold text-ink dark:text-gray-100 leading-snug text-balance">{selectedRow.keterangan ? ikatFrasa(selectedRow.keterangan) : (selectedRow.tipe === 'masuk' ? 'Pemasukan' : 'Pengeluaran')}</h2>
            <p className="text-caption text-ink-faint dark:text-gray-400 mt-0.5">{formatTanggal(selectedRow.tanggal)}</p>
            </div>
            </div>
            <div className="inset-soft rounded-2xl p-4 space-y-3 mt-4">
              <NominalDetail
                teks={maskRp(`${selectedRow.tipe === 'masuk' ? '+' : '-'}${formatRupiahPlain(selectedRow.nominal)}`, hidden, 4)}
                warna={selectedRow.tipe === 'masuk' ? 'text-pos dark:text-emerald-400' : 'text-neg dark:text-rose-400'}
              />
              <div className="flex items-center justify-between">
                <span className="text-body text-ink-faint dark:text-gray-400">Tipe</span>
                <span className={`text-body font-semibold ${selectedRow.tipe === 'masuk' ? 'text-pos dark:text-emerald-400' : 'text-neg dark:text-rose-400'}`}>
                  {selectedRow.tipe === 'masuk' ? 'Pemasukan' : 'Pengeluaran'}
                </span>
              </div>
              {/* Kategori & saldo berjalan: keduanya TURUN dari baris daftar ke
                  sini (baris dulu memikul empat tingkat informasi sekaligus).
                  Label kategori di sini sengaja versi PENUH; baris daftar pakai
                  versi ringkas karena metanya di-`truncate` dalam ~120px. */}
              {selectedRow.kategori && (
                <div className="flex items-start justify-between gap-3">
                  <span className="text-body text-ink-faint dark:text-gray-400 shrink-0">Kategori</span>
                  <span className="text-body font-semibold text-ink dark:text-gray-100 text-right">
                    {labelKategori(selectedRow.tipe, selectedRow.kategori)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-body text-ink-faint dark:text-gray-400">Saldo setelah</span>
                <span className={`font-display text-body font-semibold tabular-nums ${selectedRow.saldo_setelah < 0 ? 'text-neg dark:text-rose-400' : 'text-ink dark:text-gray-100'}`}>
                  {maskRp(`${selectedRow.saldo_setelah < 0 ? '-' : ''}Rp${Math.abs(selectedRow.saldo_setelah).toLocaleString('id-ID')}`, hidden, 4)}
                </span>
              </div>
            </div>
            {/* Warga membuka sheet ini untuk MEMBACA (judul baris dipotong 2
                baris), jadi ia tak boleh berakhir buntu tanpa satu tombol pun. */}
            {isBendahara ? (
              <div className="flex gap-3 mt-4">
                <button
                  onClick={() => { setEditing(selectedRow); setSelectedRow(null); setShowModal(true); }}
                  className="btn-brand flex-1 inline-flex items-center justify-center gap-2 py-3 text-body"
                >
                  <Pencil className="w-4 h-4" /> Edit
                </button>
                <button
                  onClick={() => setHapusRow(selectedRow)}
                  className="press flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl text-body font-semibold border bg-white dark:bg-gray-800 text-neg dark:text-rose-400 border-rose-200 dark:border-rose-900"
                >
                  <Trash2 className="w-4 h-4" /> Hapus
                </button>
              </div>
            ) : (
              <button onClick={rowDrag.dismiss} className="btn-secondary w-full py-3 mt-4 text-body">
                Tutup
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hapus transaksi = dialog konfirmasi, bukan tekan-dua-kali di tombol yang
          sama (jempol gampang mendarat dua kali). Tanpa gerbang ketik-ulang:
          penghapusan baru dieksekusi setelah jeda undo di notifikasi. */}
      <ConfirmDestruktif
        open={!!hapusRow}
        title="Hapus transaksi ini?"
        description={<>
          {hapusRow?.keterangan || (hapusRow?.tipe === 'masuk' ? 'Pemasukan' : 'Pengeluaran')} senilai{' '}
          <b className="font-display tabular-nums">{formatRupiahPlain(hapusRow?.nominal ?? 0)}</b> dihapus dari Kas RT dan saldo dihitung ulang.
          Ada jeda 5 detik untuk mengurungkan lewat tombol Urungkan di notifikasi.
        </>}
        confirmLabel="Hapus"
        loadingLabel="Menghapus…"
        icon={Trash2}
        onClose={() => setHapusRow(null)}
        onConfirm={() => { if (hapusRow) deleteRow(hapusRow); }}
      />
    </>
  );
}
