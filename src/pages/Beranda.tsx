import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { tandaiBasi, tandaiSegar } from '../lib/basi';
import { AlertTriangle, RefreshCw, ArrowUpRight, ArrowDownLeft, Wallet, ArrowLeftRight, CalendarDays, Receipt, Eye, EyeOff, ChevronRight, ChevronDown, Crown, Check } from 'lucide-react';
import NominalDetail from '../components/NominalDetail';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import { showToast } from '../lib/toast';
import Odometer from '../components/Odometer';
import CrossFade from '../components/CrossFade';
import { HeroStats } from '../components/HeroSaldo';
import { useDragDismiss } from '../hooks/useDragDismiss';
import { useBackDismiss } from '../hooks/useBackDismiss';
import { useDialog } from '../hooks/useDialog';
import { useCountUp, useHideAmount, toggleHideAmount, useFirstPlay, heroRingkas, useUkuranLayar, useKembaliDariLatar } from '../lib/hooks';
import { supabase } from '../lib/supabase';
import { getPageCache, setPageCache } from '../lib/pageCache';
import { formatRupiah, formatRupiahBertanda, formatRupiahPlain, formatTanggal, haptic, ikatFrasa, kalimatSaldoTalangan, labelHariTarikan, labelTanggalRelatif, maskRp, SOHIBUL_KOSONG } from '../lib/utils';
import LabelHari from '../components/LabelHari';
import { fetchDashboardSummary } from '../lib/dashboard';
import BannerCarousel, { BannerSkeleton } from '../components/BannerCarousel';
import { useAuthContext } from '../context/AuthContext';
import AvatarPeci from '../components/AvatarPeci';
import SectionTitle from '../components/SectionTitle';
import Tag from '../components/Tag';
import { pathTab, klikTautanSpa } from '../lib/tautanTab';
import { bacaNamaKartu, bacaPilihan, langgananKartuIngat } from '../lib/kartuIngat';
import type { DashboardSummary, Tarikan } from '../lib/types';
import MetaPisah from '../components/MetaPisah';


interface TrxItem {
  id: string;
  tipe: 'setor' | 'talangan_lunas';
  /** Kalimat penuh — dipakai untuk PENCARIAN & sheet detail. */
  keterangan: string;
  /** Judul baris: subjeknya saja (nama warga). Kalimat penuh "Talangan lunas oleh
      X — Tarikan #N" membungkus 3 baris di HP karena nama terkubur di tengah;
      dipecah jadi judul (nama) + sub (konteks) supaya daftar bisa dipindai. */
  judul: string;
  sub: string | null;
  tanggal: string;
  nominal: number;
  /** null = di luar batas kelengkapan jendela fetch (saldo berjalan tak bisa
      dihitung jujur karena transaksi lebih tua tak ikut terambil). */
  saldoSetelah: number | null;
}

const BULAN_ID = 'januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember';

/**
 * Judul baris untuk setoran ke Kas RT = PERIODENYA saja ("Juli 2026").
 *
 * Keterangan yang ditulis bendahara berbunyi "Setoran kas Hadiran Ke Kas RT
 * bulan Juli 2026" — 45 karakter yang dua pertiganya sudah dikatakan ulang oleh
 * sub barisnya ("Setor ke Kas RT") dan oleh tile panah + nominal merahnya.
 * Diukur di 360px, kolom judul hanya 96px sementara teks itu butuh 4 baris:
 * `line-clamp-2` memotongnya, dan menaikkan ke 3 baris pun tak menolong. Jadi
 * yang dipangkas adalah PENGULANGANNYA, bukan tinggi barisnya — sisa yang benar-
 * benar informatif cuma periodenya.
 *
 * Keterangan ASLI tidak diubah: ia tetap dipakai pencarian, sheet detail, PDF,
 * dan Excel. Kalau tak ada bulan yang bisa dikenali (mis. "Kas hadiran di rumah
 * Bpk Tagor"), judulnya dibiarkan utuh apa adanya — lebih baik panjang daripada
 * mengarang.
 */
function judulSetor(keterangan: string): string {
  const m = keterangan.match(new RegExp(`(${BULAN_ID})\\s+(\\d{4})`, 'i'));
  if (!m) return keterangan;
  const bulan = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
  return `${bulan} ${m[2]}`;
}

/**
 * Judul baris di LAYAR. Judul periode ("September 2026") di bawah 360px
 * memakai nama bulan SINGKAT: kolom judul @320px cuma 73px, sedang kata
 * "September" sendiri 79,7px — satu kata tak bisa dilipat `line-clamp-2`, jadi
 * ia terpotong jadi "Septembe" (audit:potong, 5 Okt 2026 — lahir dari DATA:
 * setoran September baru tercatat; "Agustus" masih muat). Pembaca layar tetap
 * mendengar nama PANJANG: yang panjang `sr-only` di sana, yang singkat
 * `aria-hidden`. Singkatannya sama dgn tanggal app ("Agu", "Sep", "Okt").
 */
const BULAN_SINGKAT: Record<string, string> = {
  Januari: 'Jan', Februari: 'Feb', Maret: 'Mar', April: 'Apr', Mei: 'Mei', Juni: 'Jun',
  Juli: 'Jul', Agustus: 'Agu', September: 'Sep', Oktober: 'Okt', November: 'Nov', Desember: 'Des',
};
function JudulBaris({ teks }: { teks: string }) {
  const m = teks.match(/^(\S+) (\d{4})$/);
  const singkat = m && BULAN_SINGKAT[m[1]];
  if (!m || !singkat) return <>{teks}</>;
  return (
    <>
      <span className="max-[359px]:sr-only">{m[1]}</span>
      <span aria-hidden="true" className="hidden max-[359px]:inline">{singkat}</span>
      {' '}{m[2]}
    </>
  );
}

// Jendela fetch Beranda — ringkasan, bukan ledger penuh: ambil N terbaru per
// sumber (setor & talangan lunas), BUKAN seluruh riwayat → payload dashboard
// tetap datar saat data bertahun-tahun (skala 300 KK). Riwayat & pencarian
// penuh tetap di tab Hadiran ("Lihat semua").
const TRX_FETCH = 100;

interface BerandaCache {
  summary: DashboardSummary;
  jadwalList: Tarikan[];
  giliranSaya?: Tarikan | null;
  trxItems: TrxItem[];
  lastDelta: number;
}

interface BerandaProps {
  onNavigate: (tab: string) => void;
  /** Membuka lapisan Kartu Warga (slide Kartu Warga di carousel). */
  onOpenKartu?: () => void;
}

export default function Beranda({ onNavigate, onOpenKartu }: BerandaProps) {
  /* Nama yang dipilih di Kartu Saya (HP ini) — sapaan & slide carousel, tanpa
     jaringan. Berlangganan: memilih nama terjadi di lapisan DI ATAS Beranda. */
  const namaKartu = useSyncExternalStore(langgananKartuIngat, bacaNamaKartu, () => null);
  const sayaId = useSyncExternalStore(langgananKartuIngat, bacaPilihan, () => null);
  const { isBendahara, isWargaMode } = useAuthContext();
  // Tinggi layar (ikut rotasi) → kartu saldo & skeleton-nya membaca angka yang SAMA.
  const { vh, vw } = useUkuranLayar();
  const ringkas = heroRingkas(vh, vw);
  // SWR: render dari snapshot terakhir (pindah tab / sinyal jelek → data tampil
  // instan, tanpa skeleton), lalu load() tetap revalidate diam-diam di bawah.
  const [cached] = useState(() => getPageCache<BerandaCache>('beranda'));
  const [summary, setSummary] = useState<DashboardSummary | null>(cached?.summary ?? null);
  const [jadwalList, setJadwalList] = useState<Tarikan[]>(cached?.jadwalList ?? []);
  /* Giliran warga yang dipilih di Kartu Saya, kalau masih terjadwal. */
  const [giliranSaya, setGiliranSaya] = useState<Tarikan | null>(cached?.giliranSaya ?? null);
  const [trxItems, setTrxItems] = useState<TrxItem[]>(cached?.trxItems ?? []);
  /* Nilainya tak lagi dirender (baris delta dilepas di hero, lihat catatan di
     bawah), tapi tetap DIAMBIL & DI-CACHE apa adanya supaya jalur datanya utuh.
     Binding pembacanya dibuang agar tak jadi variabel mati. */
  const [, setLastDelta] = useState(cached?.lastDelta ?? 0);
  const [loading, setLoading] = useState(!cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [selectedTrx, setSelectedTrx] = useState<TrxItem | null>(null);
  const trxDrag = useDragDismiss(() => setSelectedTrx(null));
  // Semua jalur tutup (backdrop, Back HP, Escape) lewat dismiss() yang sama →
  // sheet selalu MELUNCUR keluar, bukan lenyap seketika (unmount ditunda hook).
  useBackDismiss(selectedTrx !== null, trxDrag.dismiss);
  const trxDlg = useDialog(selectedTrx !== null, { onClose: trxDrag.dismiss, label: 'Detail transaksi' });
  /** Lipatan baris sejenis yang sedang dibuka (kunci: tanggal|sub|indeks). */
  const [openFold, setOpenFold] = useState<Set<string>>(() => new Set());

  async function load(showRefreshing = false) {
    // Sudah ada data tampil (dari cache / load sebelumnya) → revalidate
    // diam-diam: tanpa skeleton, gagal = toast (bukan layar error).
    const silent = summary !== null;
    if (showRefreshing) setRefreshing(true);
    else if (!silent) setLoading(true);
    setError(false);

    try {
    const [summaryData, jadwalRes, setorRes, talanganLunasRes, selesaiRes, giliranRes] = await Promise.all([
      fetchDashboardSummary(),
      supabase
        .from('tarikan')
        .select('*, sohibul_bait:warga!sohibul_bait_id(*)')
        .eq('status', 'dijadwalkan')
        .order('tanggal', { ascending: true })
        .limit(5),
      supabase
        .from('transaksi_kas')
        .select('id, keterangan, tanggal, nominal')
        .eq('tipe', 'setor_kas_rt')
        .order('tanggal', { ascending: false })
        .limit(TRX_FETCH),
      supabase
        .from('talangan')
        .select('id, nominal, tanggal_lunas, warga:warga_id(nama), tarikan:tarikan_id(nomor)')
        .eq('status_lunas', true)
        .not('tanggal_lunas', 'is', null)
        .order('tanggal_lunas', { ascending: false })
        .limit(TRX_FETCH),
      supabase
        .from('tarikan')
        .select('nomor, total_terkumpul')
        .eq('status', 'selesai')
        .order('nomor', { ascending: false })
        .limit(1),
      sayaId
        ? supabase
            .from('tarikan')
            .select('*, sohibul_bait:warga!sohibul_bait_id(*)')
            .eq('status', 'dijadwalkan')
            .eq('sohibul_bait_id', sayaId)
            .order('tanggal', { ascending: true })
            .limit(1)
        : { data: [], error: null },
    ]);

    // Supabase tak melempar — cek error per hasil; tanpa ini satu query gagal
    // jadi "Belum ada jadwal/transaksi" palsu + cache tertimpa kosong.
    const resErr = jadwalRes.error ?? setorRes.error ?? talanganLunasRes.error ?? selesaiRes.error ?? giliranRes.error;
    if (resErr) throw resErr;

    // Merge setor + talangan lunas → sort tanggal DESC → limit 20
    type SetorRow = { id: string; keterangan: string; tanggal: string; nominal: number };
    type TalanganLunasRow = { id: string; nominal: number; tanggal_lunas: string | null; warga: { nama: string } | null; tarikan: { nomor: number } | null };

    const setorItems = (setorRes.data as SetorRow[] ?? []).map(t => ({
      id: t.id,
      tipe: 'setor' as const,
      keterangan: t.keterangan,
      judul: judulSetor(t.keterangan),
      sub: 'Setor ke Kas RT',
      tanggal: t.tanggal,
      nominal: -t.nominal,
    }));

    const talanganItems = (talanganLunasRes.data as unknown as TalanganLunasRow[] ?? [])
      .filter(t => t.tanggal_lunas)
      .map(t => {
        const nama = t.warga?.nama ?? '-';
        const nomor = t.tarikan?.nomor ?? '-';
        return {
          id: t.id,
          tipe: 'talangan_lunas' as const,
          // Kalimat penuh tetap disimpan → pencarian "talangan" & sheet detail utuh.
          keterangan: `Talangan lunas oleh ${nama} — Tarikan #${nomor}`,
          judul: nama,
          // "Talangan lunas · Tarikan #N" tak muat di kolom teks (terpotong justru di
          // nomor tarikan — bagian yang paling berguna). Kata "lunas" sudah dibawa
          // ikon panah-masuk + nominal hijau bertanda plus, jadi ia yang dilepas.
          /* Spasi TAK-PUTUS di "Tarikan #N" (26 Sep 2026): di 360px baris ini
             melipat jadi "Talangan · Tarikan" + "#18" sendirian — nomor, bagian
             paling berguna, terlepas dari katanya. */
          sub: `Talangan · Tarikan\u00A0#${nomor}`,
          tanggal: t.tanggal_lunas as string,
          nominal: t.nominal as number,
        };
      });

    // Gabungan jendela terbaru per sumber — terbaru di atas
    const sorted = [...setorItems, ...talanganItems]
      .sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());

    // Batas kelengkapan jendela: sumber yang TERPOTONG limit tak membawa
    // transaksi lebih tua dari baris terakhirnya → saldo berjalan hanya sah
    // sampai tanggal termuda di antara batas-batas itu. Sumber yang datang
    // utuh (< limit) tidak membatasi apa pun.
    let coverage = -Infinity;
    const setorRaw = (setorRes.data as SetorRow[]) ?? [];
    if (setorRaw.length === TRX_FETCH) {
      coverage = Math.max(coverage, new Date(setorRaw[setorRaw.length - 1].tanggal).getTime());
    }
    const talRaw = (talanganLunasRes.data as unknown as TalanganLunasRow[]) ?? [];
    if (talRaw.length === TRX_FETCH && talRaw[talRaw.length - 1].tanggal_lunas) {
      coverage = Math.max(coverage, new Date(talRaw[talRaw.length - 1].tanggal_lunas as string).getTime());
    }

    // Hitung running saldo mundur dari saldo_aktif saat ini; di luar batas
    // kelengkapan → null (baris tetap tampil, angka saldo disembunyikan —
    // lebih baik tak ada angka daripada angka salah di app uang).
    let saldoCurrent = summaryData.saldo_aktif;
    const withSaldo: TrxItem[] = sorted.map(item => {
      const sah = new Date(item.tanggal).getTime() >= coverage;
      const saldoSetelah = sah ? saldoCurrent : null;
      saldoCurrent = saldoCurrent - item.nominal;
      return { ...item, saldoSetelah };
    });

    // Delta tarikan terakhir → dipakai di sub-teks saldo ("↗ +RpX").
    const selesaiRows = (selesaiRes.data as { nomor: number; total_terkumpul: number | null }[]) ?? [];
    const lastDeltaVal = selesaiRows[0]?.total_terkumpul ?? 0;
    setLastDelta(lastDeltaVal);

    setSummary(summaryData);
    setJadwalList((jadwalRes.data as Tarikan[]) ?? []);
    const giliran = (giliranRes.data as Tarikan[] | null)?.[0] ?? null;
    setGiliranSaya(giliran);
    setTrxItems(withSaldo);
    setPageCache<BerandaCache>('beranda', {
      summary: summaryData,
      jadwalList: (jadwalRes.data as Tarikan[]) ?? [],
      giliranSaya: giliran,
      trxItems: withSaldo,
      lastDelta: lastDeltaVal,
    });
      tandaiSegar();   // penyegaran berhasil → strip basi hilang
    } catch {
      // Data sudah tampil (refresh manual / revalidate cache) → jangan hapus
      // dashboard, cukup beri tahu. Cold load / retry gagal → error screen.
      if (showRefreshing || silent) {
        /* Toast = kabar SEKARANG; `tandaiBasi` = pengakuan yang BERTAHAN
           selama angkanya masih basi. Toast hidup ~2,6 dtk, basinya tidak —
           lihat `src/lib/basi.ts`. */
        showToast('Gagal memperbarui data. Coba lagi.', 'error');
        tandaiBasi();
      }
      else setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  /* `sayaId`: memilih nama di Kartu Saya (lapisan di atas Beranda) memuat
     gilirannya saat itu juga, diam-diam. */
  useEffect(() => {
    load();
  }, [sayaId]);

  /* Ditinggal lama lalu dibuka lagi → ambil ulang diam-diam. Lihat
     `useKembaliDariLatar` di lib/hooks.ts: tanpa ini halaman memuat datanya
     SEKALI seumur tab. */
  useKembaliDariLatar(load);

  const kasHadiran = summary?.total_kas_terkumpul ?? 0;
  const saldo = summary?.saldo_aktif ?? 0;
  const talangan = summary?.total_talangan_belum_lunas ?? 0;
  const setorKasRT = summary?.total_setor_kas_rt ?? 0;

  const hour = new Date().getHours();
  // Dini hari (00.00–03.59) masih "malam", bukan "pagi" — keputusan user 27 Sep 2026.
  const greeting = hour < 4 ? 'Selamat malam' : hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';
  const roleLabel = isWargaMode ? 'Warga' : isBendahara ? 'Bendahara' : 'Pengguna';
  // Chip status = SATU suara ringkas. Saat ada tunggakan, banner "Talangan
  // Belum Lunas" di bawah sudah membawa pesannya → chip TIDAK mengulang
  // "Ada Tunggakan" (dedup), cukup netral "Kas Aktif". Saldo minus tetap
  // kritis & pesannya BEDA dari banner → "Perlu Perhatian" (bukan duplikat).
  // Pass "Etched Premium" (26 Jul): tiap pill status dapat hairline ring tone-nya
  // sendiri (ring-inset) → terbaca "chip tercetak", bukan fill datar. Varian netral
  // "Kas Aktif" dulu paling pudar (gray-100 + dot gray-400 + teks gray-600 = blob abu)
  // → dipindah ke SLATE sejuk yang sadar-kanvas: teks & dot dinaikkan agar tegas.
  // Entrance hero (count-up, sheen sweep, draw-on sparkline) hanya pada
  // kunjungan pertama sesi — balik ke Beranda via tab/back tak mengulanginya.
  const firstHero = useFirstPlay('beranda-hero');
  const animatedKasHadiran = useCountUp(kasHadiran, 1000, firstHero);
  const animatedSaldo = useCountUp(saldo, 1000, firstHero);
  const animatedTalangan = useCountUp(talangan, 1000, firstHero);
  const animatedSetor = useCountUp(setorKasRT, 1000, firstHero);
  const hidden = useHideAmount();

  /* Cari + filter + urutkan DIBUANG dari Beranda (24 Agu 2026).
     Tiga baris kontrol berdiri di antara judul seksi dan baris data pertama,
     dan ketiganya cuma bekerja atas JENDELA yang kebetulan diambil Beranda —
     bukan riwayat penuh. Jadi ia mesin pencari yang tak bisa menemukan
     sebagian besar yang dicari. Tab Hadiran sudah punya cari + filter yang
     sama persis DI ATAS data lengkap; "Lihat semua" mengantar ke sana.
     Beranda kembali jadi ringkasan: enam baris terakhir, titik. */
  const TRX_LIMIT = 6;

  /* Lima giliran terdekat + giliran warga ini sendiri kalau masih jauh. */
  const barisJadwal = giliranSaya && giliranSaya.sohibul_bait_id === sayaId && !jadwalList.some((j) => j.id === giliranSaya.id)
    ? [...jadwalList, giliranSaya]
    : jadwalList;
  const visibleTrx = trxItems.slice(0, TRX_LIMIT);

  // Kelompokkan per tanggal → tanggal ditulis SEKALI sebagai kepala kelompok,
  // bukan diulang di tiap baris. Tanpa ini daftar jadi tembok baris kembar
  // ("Talangan lunas oleh … — Tarikan #N", +Rp50.000, tanggal sama) yang mustahil
  // dipindai. Kepala kelompok juga membawa NET hari itu (pola buku besar bank).
  // Daftar SELALU kronologis sekarang (sort 'nominal' ikut terbuang bersama
  // kontrolnya), jadi kelompok tanggal tak pernah lagi bisa menyesatkan.
  const trxGroups = useMemo(() => {
    const out: { key: string; label: string; net: number; items: TrxItem[] }[] = [];
    for (const t of visibleTrx) {
      const key = t.tanggal.slice(0, 10);
      const last = out[out.length - 1];
      if (last && last.key === key) {
        last.items.push(t);
        last.net += t.nominal;
      } else {
        out.push({ key, label: labelTanggalRelatif(t.tanggal), net: t.nominal, items: [t] });
      }
    }
    return out;
  }, [visibleTrx]);


  /**
   * Satu baris transaksi. `showDate` hanya true saat daftar TIDAK dikelompokkan
   * (sort 'nominal'); di mode kelompok tanggal sudah dipikul kepala kelompok, jadi
   * mengulangnya di tiap baris = derau. Saldo berjalan juga tak lagi di baris —
   * sudah ada di sheet detail (satu ketuk), dan di daftar ia hanya menambah
   * kolom angka ketiga yang bersaing dengan nominal.
   */
  /* SATU sumber ubin & warna nominal transaksi — baris biasa, baris LIPATAN,
     dan sheet detail (26 Sep 2026). Lipatan dulu memaku ubin hijau ↙, tanda
     "+" dan warna `pos`, mengandaikan isinya selalu talangan lunas; begitu ≥3
     setoran jatuh di hari yang sama (bendahara mengejar setoran dua bulan
     sekaligus) ia mencetak "+Rp-6.195.000" hijau — tanda ganda di app kas.
     Setoran = pindahan ke Kas RT: ubin biru ↗, tinta NETRAL bertanda minus
     (aturan panel Alur Kas Hadiran, Tutup Buku, kartu PNG & PDF). */
  /* Ubin 40px + `gap-3` (26 Des 2026), sama dgn daftar berubin lain. Dulu 44px +
     `gap-2`: teks menempel 8px dari ubinnya. Jumlahnya sama (52px), jadi kolom
     teks & garis pemisah tak bergeser. */
  const ubinTrx = (tipe: TrxItem['tipe']) => (
    <div className={`icon-tile w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${tipe === 'setor' ? 'bg-blue-100 dark:bg-blue-900/30' : 'bg-emerald-100 dark:bg-emerald-900/30'}`}>
      {tipe === 'setor'
        ? <ArrowUpRight className="w-5 h-5 text-blue-600 dark:text-blue-400" />
        : <ArrowDownLeft className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
    </div>
  );
  const warnaNominal = (tipe: TrxItem['tipe'], nominal: number) =>
    tipe === 'setor' ? 'text-ink dark:text-gray-100' : nominal < 0 ? 'text-neg dark:text-rose-400' : 'text-pos dark:text-emerald-400';
  const teksNominal = (nominal: number) =>
    maskRp(formatRupiah(nominal), hidden, 4);

  const trxRow = (trx: TrxItem, lastInGroup: boolean, showDate: boolean, hideSub = false) => (
    <button
      key={trx.id}
      onClick={() => { haptic(); setSelectedTrx(trx); }}
      className={`press rise baris-lentur [--ubin:3.3rem] w-full flex items-center gap-3 px-4 py-4 text-left cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60 active:bg-gray-50 dark:active:bg-gray-800/60 ${lastInGroup ? '' : 'divide-inset'}`}
    >
      {ubinTrx(trx.tipe)}
      <div className="flex-1 min-w-0">
        {/* clamp 2 baris (bukan truncate 1 baris): nominal panjang spt
            "-Rp1.380.000" memakan kolom kanan → judul kepotong jadi
            "Setoran kas Ha…". Judul = identitas transaksi, harus utuh;
            sub-baris tetap 1 baris agar tinggi baris tak liar. */}
        <p className="text-pretty text-body font-semibold text-ink dark:text-gray-100 leading-snug line-clamp-2"><JudulBaris teks={trx.judul} /></p>
        {/* Baris kedua = konteks (+ tanggal saat daftar tak dikelompokkan).
            mt-1 (bukan mt-0.5): jarak 2px bikin judul & sub nyaris bersentuhan —
            biang rasa "rapat" yang dilaporkan. 4px = dua baris terbaca sebagai
            pasangan, bukan satu gumpalan. */}
        {/* `hideSub` = baris ini anak sebuah lipatan yang terbuka: konteksnya
            ("Talangan · Tarikan #12") sudah tercetak di baris induk persis di
            atasnya, jadi mengulangnya di 9 baris berturut-turut hanya derau. */}
        {!(hideSub && !showDate) && (
          <MetaPisah
            className="text-caption font-medium text-ink-faint dark:text-gray-400 mt-1"
            bagian={[...(trx.sub ? trx.sub.split(' · ') : []), showDate ? formatTanggal(trx.tanggal) : null]}
          />
        )}
      </div>
      {/* Setoran dulu MERAH di samping ubin biru ↗ — satu baris, dua
          pernyataan. Warna kini dari `warnaNominal`. */}
      <span className={`font-display text-amount font-semibold shrink-0 tabular-nums ${warnaNominal(trx.tipe, trx.nominal)}`}>
        {teksNominal(trx.nominal)}
      </span>
    </button>
  );

  /**
   * Baris LIPATAN: satu baris mewakili deretan transaksi sejenis (mis. 8 talangan
   * Tarikan #11 di tanggal yang sama). Identitas baris ini adalah KELOMPOKNYA,
   * jadi judul = konteks ("Talangan · Tarikan #11") dan sub = jumlah warga +
   * beberapa nama; nominal = jumlahnya. Dibuka satu ketuk → baris aslinya muncul
   * apa adanya (nama sebagai judul, aturan lama tetap berlaku).
   */
  const trxFoldRow = (run: { key: string; sub: string; items: TrxItem[]; total: number }, lastInGroup: boolean) => {
    const open = openFold.has(run.key);
    const seg = run.sub.split(' · ');
    /* Spasi tak-putus "Tarikan #N" milik baris SUB (menjaga nomor tetap
       bersama katanya di "Talangan · Tarikan #N"). Sebagai JUDUL lipatan ia
       justru mematahkan angkanya: @320px kolom judul tinggal 86px di sebelah
       nominal gabungan "+Rp200.000", dan "Tarikan #22" (±95px) patah jadi
       "Tarikan #2" / "2" (`audit:kata-patah`, 15 Okt 2026). Spasi biasa →
       "Tarikan" / "#22"; di 360/390px tetap satu baris. */
    const judul = (seg.length > 1 ? seg[seg.length - 1] : run.sub).replace(/\u00A0/g, ' ');
    const jenis = seg.length > 1 ? seg.slice(0, -1).join(' · ') : null;
    // "warga" hanya benar untuk talangan (satu baris = satu orang); pos lain
    // dihitung sebagai transaksi supaya subnya tak pernah bohong.
    const satuan = /talangan/i.test(run.sub) ? 'warga' : 'transaksi';
    return (
      <div key={run.key}>
        <button
          onClick={() => {
            haptic();
            setOpenFold((prev) => {
              const next = new Set(prev);
              if (next.has(run.key)) next.delete(run.key); else next.add(run.key);
              return next;
            });
          }}
          aria-expanded={open}
          className={`press rise baris-lentur [--ubin:3.3rem] w-full flex items-center gap-3 px-4 py-4 text-left cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/60 active:bg-gray-50 dark:active:bg-gray-800/60 ${lastInGroup && !open ? '' : 'divide-inset'}`}
        >
          {ubinTrx(run.items[0].tipe)}
          {/* Hierarki dibalik dari `sub` aslinya: NOMOR TARIKAN jadi judul, jenis
              + jumlah jadi sub. Baris ini menanggung 4 kolom (tile, teks, nominal,
              chevron); judul "Talangan · Tarikan #12" selalu terpotong justru di
              nomornya — bagian yang paling berguna. "Tarikan #12" pendek, muat,
              dan tetap identitas yang benar untuk sebuah lipatan. */}
          <div className="flex-1 min-w-0">
            <p className="text-body font-semibold text-ink dark:text-gray-100 leading-snug potong-lentur">{judul}</p>
            {/* Chevron di UJUNG baris keterangan, bukan di sebelah nominal.
                Di sebelah nominal ia memakan kolom uang: tanpa kompensasi,
                nominal lipatan berhenti 16px lebih kiri dari baris polos
                (341 lawan 357); memesan slot kosong di baris polos memerahkan
                `audit:potong` di 320px; dan menggantungnya ke bantalan kanan
                (`-mr-5`) membuatnya menembus tepi kartu — 3px terpotong
                `overflow-hidden` kartu `rounded-3xl`, terang & gelap (terukur
                30 Sep 2026). Di sini ia tak menyentuh kolom uang sama sekali,
                dan tetap menempel pada "N warga" — hal yang memang dibuka. */}
            <MetaPisah
              className="text-caption font-medium text-ink-faint dark:text-gray-400 mt-1"
              bagian={[
                ...(jenis ? jenis.split(' · ') : []),
                <span key="jumlah" className="inline-flex items-center gap-1">
                  {run.items.length} {satuan}
                  <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-gray-400 transition-transform duration-ketuk ${open ? 'rotate-180' : ''}`} />
                </span>,
              ]}
            />
          </div>
          <span className={`font-display text-amount font-semibold shrink-0 tabular-nums ${warnaNominal(run.items[0].tipe, run.total)}`}>
            {teksNominal(run.total)}
          </span>
        </button>
        {open && run.items.map((trx, ii) => trxRow(trx, lastInGroup && ii === run.items.length - 1, false, true))}
      </div>
    );
  };

  /**
   * Pecah baris sebuah kelompok tanggal menjadi deretan sejenis. Sejenis =
   * `sub` sama (mis. "Talangan · Tarikan #11") DAN arah nominal sama; hanya
   * dilipat bila anggotanya ≥ FOLD_MIN, karena melipat 2 baris jadi 1 baris +
   * penunjuk buka bukan penghematan.
   *
   * (Jalan pintas "jangan lipat saat ada kata pencarian" ikut lepas bersama
   * kolom carinya — Beranda tak lagi punya pencarian.)
   */
  const FOLD_MIN = 3;
  const buildRuns = (items: TrxItem[], groupKey: string) => {
    type Run = { kind: 'run'; key: string; sub: string; items: TrxItem[]; total: number };
    const out: ({ kind: 'one'; item: TrxItem } | Run)[] = [];

    /* Dikumpulkan per-KUNCI di seluruh kelompok tanggal, BUKAN per deret
       beruntun. Di satu tanggal, talangan Tarikan #11 & #12 saling menyela
       (urutannya jam pelunasan), jadi versi "deret beruntun" cuma melipat
       sebagian → satu baris lipatan berdampingan dgn 4 baris sejenis yang tak
       terlipat: lebih rancu daripada tak melipat sama sekali. */
    const bucket = new Map<string, TrxItem[]>();
    for (const t of items) {
      const k = `${t.sub}|${Math.sign(t.nominal)}`;
      const arr = bucket.get(k);
      if (arr) arr.push(t); else bucket.set(k, [t]);
    }
    const sudah = new Set<string>();
    for (const t of items) {
      const k = `${t.sub}|${Math.sign(t.nominal)}`;
      const anggota = bucket.get(k) as TrxItem[];
      if (!t.sub || anggota.length < FOLD_MIN) { out.push({ kind: 'one', item: t }); continue; }
      if (sudah.has(k)) continue;          // sudah diwakili baris lipatan di posisi pertamanya
      sudah.add(k);
      out.push({
        kind: 'run',
        key: `${groupKey}|${k}`,
        sub: t.sub,
        items: anggota,
        total: anggota.reduce((s, x) => s + x.nominal, 0),
      });
    }
    return out;
  };

  const renderTrxRows = () => {
    // Sort 'nominal' → baris tak berurut kronologis, kelompok tanggal menyesatkan.
    if (!trxGroups) {
      return visibleTrx.map((trx, idx) =>
        trxRow(trx, idx === visibleTrx.length - 1, true),
      );
    }
    return trxGroups.map((g, gi) => (
      <div key={g.key}>
        {/* Kepala kelompok: tanggal SEKALI + net hari itu (pola buku besar bank).
            Tanpa fill abu — putih polos + hairline pemisah antar-kelompok, agar
            tetap sebahasa dgn kartu MATERIAL-FLAT (abu disimpan utk kontrol). */}
        {/* pt-5/pb-3 (bukan pt-4/pb-2): kepala kelompok dulu menempel ke baris
            pertama di bawahnya (8px) padahal berjarak 16px dari baris sebelumnya —
            terbaca "jatuh" ke kelompok yang salah. Kini napas atas > bawah, jadi
            label jelas MILIK kelompok di bawahnya. */}
        {/* px-5 → px-4. Terukur: kepala kelompok padding-left 20px sementara
            baris di bawahnya 16px — satu kartu, dua tepi kiri. Selisih 4px itu
            persis jenis cacat yang paling gampang tertangkap mata ("hampir
            sejajar"), dan alasan yang sama sudah dipakai SectionTitle untuk
            menolak `px-1`. Satu kartu = satu tepi. */}
        <div className={`flex flex-wrap items-baseline justify-between gap-x-3 px-4 pt-5 pb-3 ${gi > 0 ? 'border-t border-line dark:border-gray-800' : ''}`}>
          <span className="text-micro font-semibold uppercase tracking-wide angka-prosa text-ink-faint dark:text-gray-400">{g.label}</span>
          {/* Tanpa merah (26 Sep 2026): di Beranda SATU-SATUNYA arus negatif
              adalah setoran ke Kas RT (baris talangan selalu masuk), jadi net
              merah di sini selalu berarti "hari ada setoran" — pindahan, bukan
              kerugian. Tandanya tetap tercetak. */}
          <span className="font-display text-micro font-semibold tabular-nums text-ink-faint dark:text-gray-400">
            {maskRp(formatRupiah(g.net), hidden, 4)}
          </span>
        </div>
        {buildRuns(g.items, g.key).map((r, ri, arr) => {
          const last = ri === arr.length - 1;
          return r.kind === 'run'
            ? trxFoldRow(r, last)
            : trxRow(r.item, last, false);
        })}
      </div>
    ));
  };

  /* Sapaan.
     Pil status kas ("Perlu Perhatian" / "Sehat") DIBUANG 24 Agu 2026.
     Bukan karena salah, tapi karena ia peringatan KETIGA di satu layar:
     chip "Defisit" di hero menamai keadaan angkanya, banner Talangan di
     bawahnya menamai sebabnya DAN membawa tindakan. Pil ini merangkum
     keduanya tanpa menambah satu fakta pun dan tanpa bisa diketuk —
     alarm yang tak menunjuk ke mana-mana. Tiga bahasa warna sekaligus
     (rose / crimson / amber) juga membuat warga tak tahu mana yang
     harus dibaca duluan. App yang mahal bicara sekali.

     Satu nilai untuk KETIGA cabang — memuat, gagal, termuat (29 Sep 2026;
     lihat catatan kerangka di bawah untuk cabang memuat). Saat muat gagal Beranda dulu
     cuma berisi "Gagal memuat data" yang menempel di bawah header (y=85
     @390px), satu-satunya tab tanpa kepala. Sapaan tak bergantung data
     apa pun, jadi tak ada alasan ikut hilang. */
  const sapaan = (
      <div>
        <div>
          <p className="text-caption text-ink-faint dark:text-gray-400">{greeting},</p>
          {/* Kini peran `title` (22px). Riwayat: 20px lawan judul seksi 18px =
              tangga 2px; pada berat & keluarga huruf yang sama (Sora 700) itu
              terbaca sebagai dua judul SEDERAJAT, bukan induk & anak. 24 vs 18
              memberi satu langkah yang benar-benar terlihat tanpa menambah token
              baru — 2xl sudah dipakai angka StatRow. */}
          {/* Nama dari Kartu Saya kalau HP ini sudah memilihnya (permintaan user
              19 Okt 2026: "Selamat pagi, <nama di kartu>"), selain itu perannya.
              Peran tetap terbaca di chip Header. */}
          <h1 className="text-title font-bold text-ink dark:text-gray-100 leading-tight">{namaKartu ?? roleLabel}</h1>
        </div>
      </div>
  );

  /* Kerangka WAJIB mencermin susunan isi asli, blok demi blok (29 Sep 2026).
     Terukur sebelum ini, di warga & bendahara, 360 & 390px: kartu saldo di
     kerangka duduk di y=93 lalu isi aslinya di y=171 — MELOMPAT 78px ke bawah
     tepat saat data datang, di layar yang paling sering dibuka. Sebabnya
     kerangka ketinggalan TIGA perubahan isi: sapaan tak pernah ada di sini,
     StatRow 3 kolom (Anggota/Tarikan/Terjadwal) masih digambar padahal sudah
     DIBUANG 24 Agu, dan judul seksi "Jadwal Berikutnya" tak punya wakil.
     `audit:lompat` tak bisa melihatnya: CrossFade menukar DUA elemen berbeda,
     jadi tak ada satu node pun yang "bergeser" menurut Layout Instability API.

     Sapaan dipakai ASLI (nilai yang sama), bukan tiruannya — ia tak bergantung
     data, jadi tiruan cuma menambah titik sinkron (preseden `kepalaHalaman`
     JadwalWarga).

     Banner Talangan DIWAKILI walau bersyarat (`talangan > 0`), karena di RT ini
     itu keadaan TETAP, bukan kebetulan: tiap tarikan melahirkan talangan baru
     (tarikan terakhir 13 tidak hadir) dan per 29 Sep ada 21 yang belum lunas.
     Tanpa wakilnya daftar "Jadwal Berikutnya" turun 102px (70 banner + 32 jarak)
     saat data datang. Tinggi wakilnya LAHIR dari kotak baris yang sama dgn
     banner asli (`text-body` + `text-caption mt-0.5`), bukan angka piksel —
     jadi ikut kalau tangga huruf atau setelan jarak teks berubah. Permukaannya
     amber seperti tujuannya (paritas permukaan). Kalau suatu hari semua lunas,
     wakil ini hilang sekali saat data datang — ongkos yang sama dgn yang dibayar
     setiap hari sebelum ini. */
  const skeleton = (
      <div className="space-y-8 pb-2">
        {sapaan}
        {/* Geometri + anatomi kartu asli, satu sumber di BannerCarousel → tanpa
            layout jump saat skeleton → konten. (Versi lama: slab polos setinggi
            bannerViewportHeight saja — kurang 46px krn indikator tak dihitung,
            dan 44px lebih lebar dari kartu asli, jadi konten melompat & menyempit.) */}
        <BannerSkeleton vh={vh} vw={vw} />
        {/* Wakil banner Talangan — anatomi & kotak baris PERSIS banner asli. */}
        <div className="flex min-h-[56px] flex-col justify-center rounded-2xl border border-amber-200/60 bg-amber-50/90 px-4 py-3 dark:border-amber-400/20 dark:bg-amber-400/[0.08]">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 shrink-0 rounded-lg skeleton" />
            <p className="flex-1 text-body"><span className="inline-block h-3.5 w-40 align-middle rounded-lg skeleton" /></p>
          </div>
          <div className="mt-2 text-caption leading-snug">
            <p><span className="inline-block h-3 w-11/12 align-middle rounded-lg skeleton" /></p>
            <p><span className="inline-block h-3 w-3/5 align-middle rounded-lg skeleton" /></p>
          </div>
        </div>
        <div>
          {/* Baris SectionTitle: tautan "Lihat semua" 44px ber-`-my-1` = 36px, + mb-3. */}
          <div className="flex h-9 items-center justify-between gap-2 mb-3">
            <div className="h-5 w-40 skeleton rounded-lg" />
            <div className="h-4 w-24 skeleton rounded-lg" />
          </div>
          <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden">
            {[...Array(4)].map((_, i) => (
              <div key={i} className={`flex items-center gap-3 px-4 py-4 ${i < 3 ? 'divide-inset' : ''}`}>
                <div className="w-10 h-10 rounded-xl skeleton shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 skeleton rounded-lg w-3/5" />
                  <div className="h-3 skeleton rounded-lg w-2/5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );

  return (
    <>
    <CrossFade loading={loading} skeleton={skeleton}>
    {error ? (
    <div className="space-y-8 pb-2">
      {sapaan}
      <ErrorState onRetry={() => load()} retrying={loading} />
    </div>
    ) : (
    <div className="space-y-8 pb-2">
      {sapaan}

      {/* Hero saldo + promo digabung jadi SATU carousel mewah: saldo = slide
          "rumah", promo numpang lewat di permukaan yang sama. Saldo TIDAK
          berputar sendiri — autoplay baru hidup setelah carousel disentuh sekali
          (lihat BannerCarousel), supaya pembaca pasif tak kehilangan nominalnya.
          Container bawa --hero-shadow → semua slide naik kelas. */}
      <BannerCarousel
        onNavigate={onNavigate}
        onOpenKartu={onOpenKartu}
        namaKartu={namaKartu}
        heroSweep={firstHero}
        heroSlide={
          <>
            {/* Baris atas: eyebrow + aksi (sembunyikan nominal, muat ulang).
                Dulu tombolnya `absolute right-0 top-0` → di 360px eyebrow yang
                lebih panjang MENABRAK tombol mata (terukur 15px tumpang tindih,
                audit 30 Jul). Kini satu baris flex: eyebrow `min-w-0` mengalah,
                tombol `shrink-0` — lebar layar apa pun, tak bisa saling timpa. */}
            <div className="hero-kepala flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-300 shadow-[0_0_8px_2px_rgba(110,231,183,0.55)]" />
                {/* Label ikut lebar layar: di 360px ruang sisa cuma 121px sedang
                    label butuh 148px pada 11px/0.16em → kata "SALDO" akan hilang
                    ditelan ellipsis. clamp menyusutkan huruf ~2px di HP tersempit
                    (dan tracking sedikit dirapatkan) supaya TIGA katanya utuh, lalu
                    kembali ke 11px begitu ada ruang. truncate = jaring pengaman.
                    `ikatFrasa`: kalau melipat (360px), yang turun "KAS HADIRAN"
                    utuh — dulu "SALDO KAS / HADIRAN" memisah nama kasnya.
                    5 Okt 2026: ikatan itu kini `whitespace-nowrap` (bukan NBSP)
                    supaya bisa DILEPAS di bawah 360px. Di 320px kolomnya 80px
                    sedang "KAS HADIRAN" terikat 125px dan "HADIRAN" sendiri 82px,
                    jadi `overflow-wrap: anywhere` mematahkannya di tengah kata
                    ("KAS HADIR" / "AN"). Di sana ikatan dilepas + tracking 0.06em
                    → "SALDO KAS" / "HADIRAN", 2 baris, semua kata utuh. */}
                <span className="potong-lentur text-balance text-micro font-bold uppercase tracking-[0.12em] max-[359px]:tracking-[0.06em] text-white">Saldo <span className="whitespace-nowrap max-[359px]:whitespace-normal">Kas Hadiran</span></span>
              </div>
              <div className="-mr-3 flex shrink-0 items-center gap-3" /* gambar IKON-nya (bukan kotak 38px) yang berhenti di tepi isi */>
                {/* Ikon POLOS, tanpa chip lingkaran. Dua kapsul `bg-white/15
                    ring-inset` dulu jadi bentuk paling menonjol kedua di kartu
                    setelah nominalnya — dua "tombol" penuh untuk dua utilitas
                    kecil, persis kepadatan yang dikeluhkan. Kotak sentuh TIDAK
                    berubah: 38px + `before:-inset-[3px]` tetap 44px efektif
                    (aturan yang sama dgn audit:sentuh), yang hilang cuma catnya.
                    Warna dinaikkan /85 → /90 supaya tanpa fill pun ikonnya tetap
                    lolos ambang non-teks 3:1 di atas gradient hero. */}
                <button
                  onClick={() => { haptic(); toggleHideAmount(); }}
                  className="press relative grid h-[38px] w-[38px] place-items-center rounded-full transition-colors hover:bg-white/10 before:absolute before:-inset-[3px] before:content-['']"
                  aria-label={hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                >
                  {hidden
                    ? <EyeOff className="h-5 w-5 text-white/90" />
                    : <Eye className="h-5 w-5 text-white/90" />}
                </button>
                <button
                  onClick={() => load(true)}
                  disabled={refreshing}
                  className="press relative grid h-[38px] w-[38px] place-items-center rounded-full transition-colors hover:bg-white/10 before:absolute before:-inset-[3px] before:content-[''] disabled:opacity-60"
                  aria-label="Muat ulang"
                >
                  <RefreshCw className={`h-5 w-5 text-white/90 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Nominal besar + sub-teks.
                Rongga tengah kartu dulu menganga: footer stat ditahan mt-auto ke dasar
                sementara konten atas pendek → satu lubang ~130px, kartu terasa melar.
                Sparkline sempat dicoba untuk mengisinya, tapi datanya memang tak
                berbentuk (tiap tarikan mengumpulkan nominal SAMA → garis lurus datar);
                grafik yang tak bercerita = hiasan yang terlihat rusak. Solusinya ruang,
                bukan isi: blok nominal DIPUSATKAN di sisa ruang (flex-1 + justify-center)
                → celah terbagi rata atas-bawah dan terbaca sebagai napas yang disengaja,
                bukan lubang. Anatomi jadi: eyebrow di atas, angka di tengah, stat di dasar. */}
            <div className="flex flex-1 flex-col justify-center">
              {/* Saldo minus disengaja (talangan ditutup penuh dari kas). Dulu ditandai
                  dgn mewarnai SELURUH nominal jadi salmon (text-rose-200) — rona pastel =
                  sinyal lemah & sumbang di atas jewel-green. Ganti: nominal tetap putih
                  premium, negatif ditandai chip KATA "Defisit" DI SAMPING angka (lebih
                  terbaca utk lansia/mata yg sulit bedakan warna) + tanda minus + badge
                  "Perlu Perhatian" di header. Chip di baris nominal (bukan eyebrow) supaya
                  tak menabrak tombol mata/refresh yg absolute di kanan-atas. */}
              <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
                <span className="font-display text-[clamp(min(1.9rem,9.5vw),9vw,2.6rem)] font-extrabold leading-none tracking-tighter tabular-nums text-white">
                  {hidden
                    ? maskRp(`${animatedSaldo < 0 ? '-' : ''}Rp${Math.abs(animatedSaldo).toLocaleString('id-ID')}`, hidden, 7)
                    : <Odometer value={animatedSaldo} />}
                </span>
                {saldo < 0 && (
                  <span className="pil-defisit mb-1 rounded-full bg-rose-700 px-2 py-0.5 text-micro font-bold uppercase tracking-[0.08em] text-white ring-1 ring-inset ring-white/20">
                    Defisit
                  </span>
                )}
              </div>
              {/* Rp0 tanpa keterangan terbaca "kas kosong" — padahal saldonya habis
                  karena SUDAH disetor. Chip & syaratnya kembar persis tab Kas
                  Hadiran: ada setoran DAN saldo tepat 0 (keputusan user 1 Okt 2026),
                  jadi dua layar tak pernah berbeda kabar. Kata disetujui user. */}
              {setorKasRT > 0 && saldo === 0 && (
                <span className="mt-2 inline-flex items-center gap-1 self-start rounded-full border border-white/20 bg-black/25 px-3 py-1 text-caption font-semibold text-white">
                  <Check className="h-3.5 w-3.5" /> Sudah disetor ke Kas RT
                </span>
              )}
              {/* Baris delta ("↗ +RpX dari tarikan terakhir") DIBUANG.
                  Anatomi kartu ini kini persis tiga hal: label → nominal → kaki
                  stat. Delta adalah blok keempat, dan ia yang paling murah
                  dilepas: ketiga stat di kaki sudah membawa uangnya, dan angka
                  tarikan terakhir punya rumah sendiri di tab Hadiran.

                  Query & cache-nya SENGAJA tidak disentuh (lihat `selesaiRes` di
                  load()) — mengubah pengambilan data bukan pekerjaan pass visual
                  ini, dan satu baris JSX cukup untuk mengembalikannya. */}
            </div>

            {/* Kaki stat — di dasar kartu (blok nominal di atas sudah flex-1).
                Markup-nya kini milik `HeroStats`, komponen yang sama dipakai hero
                Kas RT & Talangan; kartu ini yang jadi acuan bentuknya.

                DILEPAS saat ruang kurang (heroRingkas): layar PENDEK <700px, dan
                sejak 24 Agu 2026 juga layar SEMPIT <360px — di 320px tiga kolom
                tinggal 65,3px, nominalnya bersentuhan menyeberangi divider dan
                label "Setor Kas RT" pecah dua baris (ditemukan `audit:lebar`
                sesudah sapuan itu diperluas ke 320px). Di 360×640 blok hero
                menelan seluruh layar pertama sampai nol konten mengintip di atas bar
                nav. Ketiga angka ini yang paling murah dikorbankan — masing-masing
                punya halaman sendiri, dan tap di kaki stat ini memang cuma jalan
                pintas ke sana. Syaratnya WAJIB sama dgn BannerSkeleton & cardHeight
                (ketiganya baca heroRingkas), kalau tidak layar meloncat saat data
                datang. */}
            {!ringkas && (
              <HeroStats
                /* 18 → 22px. Baris delta yang dulu duduk di atas garis ini ikut
                   memberi jarak visual; begitu ia lepas, kaki stat naik terlalu
                   dekat ke nominal. `className` ini milik Beranda saja — hero Kas
                   RT & Talangan mengirim spasinya sendiri lewat HeroSaldo, jadi
                   perubahan di sini tidak merembet ke sana. */
                className="pt-5"
                items={[
                  { icon: Wallet, label: 'Terkumpul', value: maskRp(`Rp${Math.abs(animatedKasHadiran).toLocaleString('id-ID')}`, hidden, 4), href: pathTab('kas'), onClick: () => onNavigate('kas') },
                  { icon: ArrowLeftRight, label: 'Talangan', value: maskRp(`Rp${Math.abs(animatedTalangan).toLocaleString('id-ID')}`, hidden, 4), href: pathTab('talangan'), onClick: () => onNavigate('talangan') },
                  { icon: ArrowUpRight, label: 'Setor Kas RT', value: maskRp(`Rp${Math.abs(animatedSetor).toLocaleString('id-ID')}`, hidden, 4), href: pathTab('kas-rt'), onClick: () => onNavigate('kas-rt') },
                ]}
              />
            )}
          </>
        }
      />

      {/* StatRow (Anggota / Tarikan / Terjadwal) DIBUANG 24 Agu 2026.
          Ketiganya indeks, bukan kabar: jumlahnya nyaris tak pernah berubah,
          tak satu pun bisa ditindaklanjuti, dan ketiganya sudah punya rumah
          (Anggota → Kelola Anggota, Tarikan & Terjadwal → tab Jadwal, yang
          bahkan menampilkan angka yang sama persis di baris statnya). Ia
          menempati 96px tepat di antara saldo dan giliran berikutnya — dua
          hal yang benar-benar dicari warga saat membuka app. */}

      {/* Alert Banner.
          `lift` ditambahkan: terukur di DOM, kartu ini satu-satunya di Beranda
          yang `box-shadow: none` sementara kartu di ATAS & di BAWAHnya sama-sama
          membawa contact whisper `--shadow-card`. Ia jadi terbaca seperti
          tempelan datar di tengah tumpukan yang menapak. Bayangannya pakai token
          yang sama, bukan bayangan baru. */}
      {/* Satu-satunya peringatan yang tersisa di Beranda — dan karena ia
          sendirian, ia tak perlu berteriak. Blok 5-baris (ubin ikon + judul +
          nominal + tombol "Lihat" terpisah) dipadatkan jadi SATU baris yang
          seluruhnya bisa diketuk: judul, angka, panah. Tombol terpisah di
          dalam kartu yang toh cuma punya satu tujuan itu perabot; barisnya
          sendiri sudah 56px, jauh di atas ambang sentuh 44px. */}
      {talangan > 0 && (
        <a
          href={pathTab('talangan')}
          onClick={(e) => klikTautanSpa(e, () => onNavigate('talangan'))}
          className="press w-full flex flex-col justify-center min-h-[56px] px-4 py-3 rounded-2xl
                     bg-amber-50/90 dark:bg-amber-400/[0.08]
                     border border-amber-200/60 dark:border-amber-400/20
                     transition-colors hover:border-amber-400 dark:hover:border-amber-600"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
            {/* Judul & angkanya SEBARIS, kalimatnya selebar kartu (27 Des 2026).
                Dulu tiga tumpuk teks di kolom 266px: kalimat terakhirnya pecah
                "saldo" / "jadi Rp1.395.000." dan kartunya setinggi 128px. */}
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2 text-amber-800 dark:text-amber-300">
              <span className="text-body font-semibold">Talangan belum lunas</span>
              <span className="font-display text-body font-semibold tabular-nums">
                {maskRp(formatRupiahPlain(talangan), hidden, 4)}
              </span>
            </span>
            <ChevronRight className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400" />
          </div>
          {/* Sebab saldo minus di kartu atasnya diterangkan DI SINI, bukan lewat
              pemberitahuan baru: ini kartu yang sama yang memegang sebabnya. */}
          {saldo < 0 && (
            <p className="mt-2 text-pretty text-caption leading-snug text-amber-800 dark:text-amber-300">
              {kalimatSaldoTalangan(saldo, talangan, (n) => maskRp(formatRupiahBertanda(n), hidden, 4))}
            </p>
          )}
        </a>
      )}

      {/* Jadwal Berikutnya */}
      <div>
        <SectionTitle
          count={summary?.jumlah_dijadwalkan ?? jadwalList.length} /* semua yang terjadwal; daftarnya sendiri dibatasi 5 baris */
          action={
            /* `aria-label` menyebut TUJUANNYA (30 Agu 2026): Beranda punya DUA
                tombol "Lihat semua" — satu ke Jadwal, satu ke Transaksi — dan
                keduanya dulu bernama sama persis. Teks yang TERLIHAT tak berubah
                (judul seksi di sebelahnya sudah menerangkannya bagi yang
                melihat); yang ditambah cuma nama untuk yang tidak melihat.
                Nama barunya MEMUAT teks terlihat, jadi §2.5.3 "Label in Name"
                tetap terpenuhi & perintah suara "lihat semua" tetap cocok. */
            <a href={pathTab('jadwal')} onClick={(e) => klikTautanSpa(e, () => onNavigate('jadwal'))} aria-label="Lihat semua jadwal" className="press group inline-flex items-center gap-0.5 min-h-[44px] -my-1 pl-2 max-[359px]:-ml-2 pr-1 text-body text-brand-link dark:text-brand-linkDark font-semibold hover:underline underline-offset-4">
              Lihat semua
              <ChevronRight className="w-4 h-4 transition-transform duration-ketuk group-hover:translate-x-0.5 group-active:translate-x-0.5" />
            </a>
          }
        >
          Jadwal Berikutnya
        </SectionTitle>
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden">
          {jadwalList.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Belum ada jadwal tarikan" subtitle="Giliran Sohibul Bait berikutnya akan muncul di sini." />
          ) : (
            barisJadwal.map((j, idx) => {
              // Item pertama = giliran TERDEKAT → sorot "honor": inti sosial arisan
              // adalah giliran siapa. Sohibul Bait berikutnya dapat mahkota + cincin
              // emas songket (selaras motif hero), sisanya tetap baris netral.
              const next = idx === 0;
              const lh = labelHariTarikan(j);
              return (
              <div key={j.id} className={`rise flex items-center gap-3 px-4 py-4 ${next ? 'bg-emerald-50/50 dark:bg-emerald-900/10' : ''} ${idx < barisJadwal.length - 1 ? 'divide-inset' : ''}`}>
                {/* Avatar + badge nomor */}
                <div className="relative shrink-0">
                  <AvatarPeci nama={j.sohibul_bait?.nama ?? '?'} sorot={next} ukuran={10} />
                  {next && (
                    <Crown
                      className="absolute -top-2.5 left-1/2 h-4 w-4 -translate-x-1/2 -rotate-[8deg]"
                      style={{ color: 'var(--gold-songket)', filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,.35))' }}
                      fill="currentColor" strokeWidth={0}
                    />
                  )}
                  {/* Nomor tarikan = penanda urut, bukan aksen. Dulu fill
                      brand-500 putih: warna brand paling menyala di baris ini
                      dipakai untuk data paling remeh, dan di baris pertama ia
                      bersaing dgn mahkota + cincin emas songket + tag "Giliran
                      berikutnya" (4 ornamen pada avatar 44px). Kini chip netral
                      ber-hairline — tetap terbaca di atas avatar (fill putih,
                      bukan abu yg melebur ke avatar), tapi diam. Sejalan nomor
                      tarikan di Kas Hadiran & Jadwal warga yang juga netral.

                      DIBUANG 6 Agu — nomornya pindah ke baris meta di bawah nama
                      sbg "Tarikan ke-N · <tanggal>". Riwayat di atas sudah dua
                      kali menunjuk arah yang sama: meredam ornamen keempat cuma
                      menunda, membuangnya menyelesaikan. Dua alasan lain:
                      (1) ini satu-satunya nomor tarikan di app yang DITUMPUK di
                      atas elemen lain — Jadwal warga & Talangan menaruhnya di
                      slot depan, dan kanon §5 melarang penumpukan konten;
                      (2) kalimat "Tarikan ke-N · <tanggal>" BUKAN pola baru, itu
                      persis yang sudah dipakai hero Jadwal warga. Avatar kini
                      membawa satu hal saja: siapa. */}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="baris-lentur [--sisa:0px] flex items-center justify-between gap-2">
                    <p className="text-body font-semibold text-ink dark:text-gray-100 leading-tight potong-lentur flex-1">{j.sohibul_bait ? j.sohibul_bait.nama : <span className="font-medium text-ink-faint dark:text-gray-400">{SOHIBUL_KOSONG}</span>}</p>
                    {/* Pil "Giliran berikutnya" DIBUANG dari baris `next`
                        (30 Agu 2026) — ORNAMEN KEEMPAT untuk satu fakta yang
                        sama. Mahkota di atas avatar, cincin emas songket, dan
                        latar emerald sudah mengatakannya; pil itu mengatakannya
                        sekali lagi, dan ia yang paling mahal karena `shrink-0`
                        selebar 138px memotong NAMA orang.

                        Ini melanjutkan keputusan yang sudah diambil sekali di
                        baris ini juga: chip nomor tarikan dibuang 6 Agu dgn
                        alasan persis sama ("4 ornamen pada avatar 44px"), dan
                        catatannya sendiri menulis bahwa meredam ornamen cuma
                        menunda, membuangnya menyelesaikan.

                        Diukur @390px: nama butuh 178px, dapat 126px — kurang
                        52px, jadi "Nisan Nasrullah ( Icang )" tampil sebagai
                        "Nisan Nasrulla…" dan justru nama panggilannya yang
                        hilang. Memendekkan KATA pil sempat diukur & DITOLAK:
                        "Berikutnya" muat di 390px tapi masih kurang 24px di
                        360px, dan "Giliran" cuma menyisakan 1px — margin yang
                        patah pada nama lain. Sesudah dibuang: nama dapat 272px
                        penuh di ketiga lebar, tinggi baris TIDAK berubah (76px).

                        Pil `Terjadwal` di baris lain ikut DIBUANG (26 Des 2026):
                        empat pil berisi kata yang sama di bawah judul "Jadwal
                        Berikutnya" tak menambah apa pun. */}
                  </div>
                  <MetaPisah className="text-caption font-medium angka-prosa text-ink-faint dark:text-gray-400 mt-0.5" bagian={[`Tarikan ke-${j.nomor}`, formatTanggal(j.tanggal), lh && <LabelHari label={lh} />]} />
                </div>
                {j.sohibul_bait_id === sayaId && sayaId && <Tag tone="success" className="shrink-0">Anda</Tag>}
              </div>
              );
            })
          )}
        </div>
      </div>

      {/* Transaksi Terakhir */}
      <div>
        <SectionTitle
          count={trxItems.length}
          action={
            <a href={pathTab('kas')} onClick={(e) => klikTautanSpa(e, () => onNavigate('kas'))} aria-label="Lihat semua transaksi" className="press group inline-flex items-center gap-0.5 min-h-[44px] -my-1 pl-2 max-[359px]:-ml-2 pr-1 text-body text-brand-link dark:text-brand-linkDark font-semibold hover:underline underline-offset-4">
              Lihat semua
              <ChevronRight className="w-4 h-4 transition-transform duration-ketuk group-hover:translate-x-0.5 group-active:translate-x-0.5" />
            </a>
          }
        >
          {/* "Transaksi", bukan "Transaksi Terakhir": diukur di 360px, judul +
              chip 3 digit (103) memakan 200px dari anggaran 201px → pecah 2
              baris, padahal seksi kembarnya ("Jadwal Berikutnya" + chip 5) tetap
              1 baris. Kata "Terakhir" pun sudah dikatakan chip sort "Terbaru"
              tepat di bawahnya dan oleh tombol "Lihat semua" di sampingnya. */}
          Transaksi
        </SectionTitle>
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden">
          {trxItems.length === 0 ? (
            <EmptyState icon={Receipt} title="Belum ada transaksi" subtitle="Setoran & pelunasan talangan akan muncul di sini." />
          ) : (
            renderTrxRows()
          )}
          {/* Tanpa ANGKA. Jumlah "lainnya" dulu dihitung dari jendela yang
              kebetulan diambil Beranda, bukan dari riwayat sebenarnya — angka
              yang terdengar pasti padahal tidak. App kas tak boleh menyebut
              hitungan yang tak ia ketahui. */}
          {trxItems.length > TRX_LIMIT && (
            <a
              href={pathTab('kas')}
              onClick={(e) => klikTautanSpa(e, () => onNavigate('kas'))}
              className="press w-full flex items-center justify-center gap-1 px-4 py-4 text-body font-semibold text-brand-link dark:text-brand-linkDark border-t border-line dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors"
            >
              Lihat semua transaksi
              <ChevronRight className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </div>
    )}
    </CrossFade>

    {/* Transaksi detail bottom sheet */}
    {selectedTrx !== null && (
      <div className="fixed inset-0 z-overlay flex items-end" onClick={trxDrag.dismiss}>
        <div className={`sheet-backdrop absolute inset-0 bg-black/40 backdrop-blur-sm ${trxDrag.dismissing ? 'sheet-backdrop-out' : ''}`} />
        <div
          ref={trxDlg.panelRef}
          {...trxDlg.panelProps}
          className="sheet-panel relative w-full max-w-lg mx-auto bg-white dark:bg-gray-900 rounded-t-3xl p-5 pb-sheet float"
          onClick={e => e.stopPropagation()}
          style={trxDrag.style}
          {...trxDrag.handlers}
        >
          <div className="w-10 h-1 bg-gray-200 dark:bg-gray-700 rounded-full mx-auto mb-6" />
          {/* Ubin DI SAMPING judul (25 Des 2026) — anatomi yang sama dgn sheet Tarikan
              (avatar · judul · tanggal) & baris yang baru diketuk. Dulu ubin
              memakan satu baris sendirian di atas judul. */}
          <div className="flex items-start gap-3">
          {ubinTrx(selectedTrx.tipe)}
          <div className="min-w-0 flex-1">
          {/* SATU anatomi dgn sheet detail Kas RT (26 Sep 2026) — KATA juga:
              "Nominal" & "Saldo setelah" (dulu "Jumlah" & "Saldo Setelah";
              kata disetujui user). Judul
              `h3 text-subtitle font-bold`, tanggal di bawahnya, panel
              `.inset-soft`, lalu tombol Tutup. Dulu di sini judulnya `<p>`
              15px medium — seberat keterangan baris daftar yg baru diketuk —
              sementara sheet Kas RT untuk pekerjaan yang SAMA memakai judul
              18px bold; dua sheet "detail transaksi", dua kostum. */}
          <h2 className="text-subtitle font-bold text-ink dark:text-gray-100 leading-snug text-balance">{ikatFrasa(selectedTrx.keterangan)}</h2>
          <p className="text-caption text-ink-faint dark:text-gray-400 mt-0.5">{formatTanggal(selectedTrx.tanggal)}</p>
          </div>
          </div>
          <div className="inset-soft rounded-2xl p-4 space-y-3 mt-4">
            <NominalDetail teks={teksNominal(selectedTrx.nominal)} warna={warnaNominal(selectedTrx.tipe, selectedTrx.nominal)} />
            {selectedTrx.saldoSetelah !== null && (
              <div className="flex items-center justify-between">
                <span className="text-body text-ink-faint dark:text-gray-400">Saldo setelah</span>
                <span className={`font-display text-body font-semibold tabular-nums ${selectedTrx.saldoSetelah < 0 ? 'text-neg dark:text-rose-400' : 'text-ink-sub dark:text-gray-300'}`}>
                  {maskRp(`${selectedTrx.saldoSetelah < 0 ? '-' : ''}Rp${Math.abs(selectedTrx.saldoSetelah).toLocaleString('id-ID')}`, hidden, 4)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-body text-ink-faint dark:text-gray-400">Tipe</span>
              <span className="text-body font-medium text-ink-sub dark:text-gray-300">
                {selectedTrx.tipe === 'setor' ? 'Setor ke Kas RT' : 'Talangan Lunas'}
              </span>
            </div>
          </div>
          {/* Sheet baca tak boleh berakhir BUNTU (kanon sheet detail Kas RT):
              warga lansia yang tak tahu gestur seret/ketuk-latar butuh satu
              jalan keluar yang terlihat. */}
          <button onClick={trxDrag.dismiss} className="btn-secondary w-full py-3 mt-4 text-body">
            Tutup
          </button>
        </div>
      </div>
    )}
    </>
  );
}
