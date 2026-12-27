import { useEffect, useState, useSyncExternalStore } from 'react';
import { tandaiBasi, tandaiSegar } from '../lib/basi';
import { FileText, Search, X, Check, Coins, Users, CalendarDays, Clock, RotateCcw, RefreshCw, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getPageCache, setPageCache } from '../lib/pageCache';
import { formatTanggal, formatRupiahPlain, haptic, labelHariTarikan, namaSohibul, selisihHari, SOHIBUL_KOSONG } from '../lib/utils';
import LabelHari from '../components/LabelHari';
import { showToast } from '../lib/toast';
import { useAksiBerat, useKembaliDariLatar } from '../lib/hooks';
import type { AbsensiStatus, Tarikan, Warga } from '../lib/types';

interface JadwalWargaCache {
  lastTarikan: Tarikan | null;
  wargaList: Warga[];
  allTarikan: Tarikan[];
  absensiMap: Record<string, AbsensiStatus>;
  talanganLunas: string[]; // Set tak bisa di-JSON-kan → simpan sebagai array
}
import Tag from '../components/Tag';
import AvatarPeci from '../components/AvatarPeci';
import FilterChips from '../components/FilterChips';
import StatRow from '../components/StatRow';
import LabelKelompok from '../components/LabelKelompok';
import KepalaBulan from '../components/KepalaBulan';
import { kelompokBulan, kelompokJadwal } from '../lib/kelompokJadwal';
import { bacaPilihan, langgananKartuIngat } from '../lib/kartuIngat';
import PageHeader from '../components/layout/PageHeader';
import ClearButton from '../components/ClearButton';
import InfoTip from '../components/InfoTip';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import { useUmumkanHasil } from '../hooks/useUmumkanHasil';
import SectionTitle from '../components/SectionTitle';
import MetaPisah from '../components/MetaPisah';

type SubTab = 'anggota' | 'jadwal';

/** Dua sub-tab + ikonnya — dipakai tombol tablist DAN navigasi panah. */
/* Kalimat layar kosong daftar anggota — SATU sumber untuk `EmptyState` dan
   pengumuman pembaca layar `useUmumkanHasil` ("judul. keterangan"). */
const KOSONG_BELUM = ['Belum ada anggota', 'Daftar anggota muncul setelah bendahara menambahkan warga.'] as const;
const KOSONG_CARI = ['Tidak ada hasil', 'Coba kata kunci lain.'] as const;

const SUB_TABS = [
  ['anggota', 'Daftar Anggota', Users],
  ['jadwal', 'Jadwal Hadiran', CalendarDays],
] as const;

// Tinggi dasar hero (px) — SATU sumber utk skeleton (height) & hero asli
// (min-height), pola HERO_MIN_H KasHadiran/KasRT/Talangan.
//
// 159 → 167 (30 Agu 2026): bantalan hero naik p-5 → p-6 mengikuti anatomi
// bersama HeroSaldo. Diukur ulang pada build nyata: hero 167px @390 · 190 @360
// · 190 @320; kerangka 161/183/183 sebelum disetel. Lantai = 167 (tinggi hero
// TERKECIL yang benar-benar terjadi), dan blok judul sempit 68 → 75px supaya
// kerangka setinggi hero di 360/320 juga — selisih 7px yang tersisa itu persis
// geseran yang `audit:lompat` ukur.
// 198 → 155 (29 Agu 2026): hero berhenti melaporkan kehadiran, jadi blok
// progres (28px) & dua dari tiga chip hilang — dan chip yang tersisa TAK LAGI
// MELIPAT di 360px. Diukur ulang, bukan dikurangi di atas kertas: eyebrow 20 +
// gap 12 + blok judul 48 + gap 12 + chip 23 + bantalan 40 = 155 di 390px.
// Dipakai 159, bukan 155: hero NYATA terukur 159px di 390px (selisih 4px dari
// jumlah blok di atas — tinggi baris & pembulatan sub-piksel). Lantai wajib
// setinggi hero terkecil yang BENAR-BENAR terjadi, bukan jumlah di atas kertas.
// Di <=360px blok judul melipat jadi 70 → hero tumbuh sendiri ke 182.
//
// WAJIB diukur ulang tiap anatomi hero berubah — kerangka di bawah meniru
// anatomi ini blok per blok, dan selisihnya langsung jadi CLS (`audit:lompat`).
/* Diukur ulang 3 Sep 2026 sesudah `audit:lompat` dapat vonis PIKSEL: lantai ini
   167px sementara hero SETTLE di 190/190/167/167px (320/360/390/430) —
   kerangka lebih PENDEK dari isi yang menggantikannya, jadi tiap muat mendorong
   seluruh halaman turun. Skor CLS-nya cuma 0,046, jauh di bawah 0,1, jadi ia lolos
   berbulan-bulan sampai sapuan berhenti menilai peristiwa lewat agregat.
   Nilainya = settle TERTINGGI, bukan rata-rata: `min-height` itu LANTAI, jadi
   angka tertinggi membuat hero sama tinggi di semua lebar DAN kerangka persis
   setinggi isinya. Tinggi hero yang berbeda-beda antar-lebar memang bukan
   keuntungan yang hilang. WAJIB diukur ulang tiap anatomi hero berubah. */
const HERO_MIN_H = 190;

export default function JadwalWargaPage() {
  /* Cetak jadwal = aksi berat (chunk PDF + render di main thread). Lihat
     `useAksiBerat` di lib/hooks.ts. */
  const [pdfSibuk, jalankanPdf] = useAksiBerat();
  // SWR: render dari snapshot terakhir, revalidate diam-diam (lihat lib/pageCache).
  const [cached] = useState(() => getPageCache<JadwalWargaCache>('jadwal-warga'));
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(false);
  const [subTab, setSubTab] = useState<SubTab>('anggota');
  const [lastTarikan, setLastTarikan] = useState<Tarikan | null>(cached?.lastTarikan ?? null);
  const [wargaList, setWargaList] = useState<Warga[]>(cached?.wargaList ?? []);
  const [allTarikan, setAllTarikan] = useState<Tarikan[]>(cached?.allTarikan ?? []);
  const [absensiMap, setAbsensiMap] = useState<Record<string, AbsensiStatus>>(cached?.absensiMap ?? {});
  const [talanganLunasSet, setTalanganLunasSet] = useState<Set<string>>(() => new Set(cached?.talanganLunas ?? []));
  /* Warga yang dipilih di Kartu Saya (HP ini) → barisnya ditandai "Anda". */
  const sayaId = useSyncExternalStore(langgananKartuIngat, bacaPilihan, () => null);
  const [search, setSearch] = useState('');
  const [wargaFilter, setWargaFilter] = useState<'semua' | 'hadir' | 'titip' | 'tidak'>('semua');

  async function load() {
    // Sudah ada data tampil → revalidate diam-diam: tanpa skeleton, gagal = toast.
    const silent = allTarikan.length > 0 || wargaList.length > 0;
    if (!silent) setLoading(true);
    setError(false);
    try {

      const [tarRes, wargaRes] = await Promise.all([
        supabase
          .from('tarikan')
          .select('*, sohibul_bait:warga!sohibul_bait_id(*)')
          .order('nomor', { ascending: true }),
        supabase
          .from('warga')
          .select('*')
          .eq('status_aktif', true)
          .order('nama', { ascending: true }),
      ]);

      // Supabase TIDAK melempar saat gagal — tanpa cek ini, HTTP 500/koneksi
      // putus berubah jadi array kosong dan halaman mengklaim "Belum ada tarikan
      // selesai" + statistik 0 (pernyataan SALAH tentang data), lalu snapshot
      // kosong itu ikut ditulis ke pageCache sehingga kebohongannya bertahan
      // antar-navigasi. Pola cek-per-hasil ini sudah dipakai Beranda, Talangan,
      // Kas Hadiran & Kas RT — halaman ini satu-satunya yang terlewat.
      if (tarRes.error || wargaRes.error) throw tarRes.error ?? wargaRes.error;

      const tarikanAll = (tarRes.data as Tarikan[]) ?? [];
      const warga = (wargaRes.data as Warga[]) ?? [];

      setAllTarikan(tarikanAll);
      setWargaList(warga);

      // Cari tarikan selesai terakhir
      const selesaiList = tarikanAll.filter(t => t.status === 'selesai');
      const last = selesaiList.length > 0 ? selesaiList[selesaiList.length - 1] : null;
      setLastTarikan(last);

      const aMap: Record<string, AbsensiStatus> = {};
      let lunasIds: string[] = [];
      if (last) {
        const [absensiRes, talanganRes] = await Promise.all([
          supabase
            .from('absensi')
            .select('warga_id, status')
            .eq('tarikan_id', last.id),
          supabase
            .from('talangan')
            .select('warga_id')
            .eq('tarikan_id', last.id)
            .eq('status_lunas', true),
        ]);

        if (absensiRes.error || talanganRes.error) throw absensiRes.error ?? talanganRes.error;

        // Default semua tidak hadir
        warga.forEach(w => { aMap[w.id] = 'tidak_hadir'; });
        (absensiRes.data ?? []).forEach((a: { warga_id: string; status: string }) => {
          aMap[a.warga_id] = a.status as AbsensiStatus;
        });
        setAbsensiMap(aMap);

        lunasIds = (talanganRes.data ?? []).map((t: { warga_id: string }) => t.warga_id);
        setTalanganLunasSet(new Set(lunasIds));
      }

      setPageCache<JadwalWargaCache>('jadwal-warga', {
        lastTarikan: last,
        wargaList: warga,
        allTarikan: tarikanAll,
        absensiMap: aMap,
        talanganLunas: lunasIds,
      });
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
    import('../lib/generateJadwalPDF').catch(() => {}); // preload: jaga gesture share di HP
  }, []);

  /* Ditinggal lama lalu dibuka lagi → ambil ulang diam-diam. Lihat
     `useKembaliDariLatar` di lib/hooks.ts: tanpa ini halaman memuat datanya
     SEKALI seumur tab. */
  useKembaliDariLatar(load);

  async function cetakJadwal() {
    haptic();
    await jalankanPdf(async () => {
      const { generateJadwalPDF } = await import('../lib/generateJadwalPDF');
      generateJadwalPDF(allTarikan);
    }, { mulai: 'Menyiapkan PDF…', gagal: 'Gagal membuat PDF. Coba muat ulang aplikasi.' });
  }

  /* Kepala halaman dipakai OLEH KEDUA cabang (memuat & termuat) — satu nilai,
     bukan dua salinan. Sampai 19 Agu 2026 cabang `if (loading)` di bawah
     mengembalikan pohon yang SAMA SEKALI berbeda dan tak memuat PageHeader,
     padahal pohon termuat memuatnya. Halaman ini satu-satunya di app yang
     early-return skeleton begitu; empat halaman lain (KasRT, Talangan,
     KasHadiran, Jadwal) merender SATU pohon dan cuma menukar isi dalamnya,
     jadi kepala mereka tak pernah lepas dari alur.
     Akibatnya seluruh halaman menata ulang saat data datang: layout-shift
     terukur 0,138 di 390px dan 0,186 di 360px (ambang "baik" Google 0,1).
     Bahwa penyebabnya tukar-skeleton dan BUKAN CrossFade dibuktikan lewat
     kunjungan KEDUA ke tab yang sama — data sudah di-cache, skeleton tak
     muncul, dan skornya 0,000 tepat di kedua lebar.
     Sengaja PageHeader ASLI, bukan skeleton tiruannya: propsnya statis
     seluruhnya, jadi tiruan cuma menambah satu titik sinkron yang bisa
     melenceng — dan spinner `animate-spin`-nya justru menjadikan keadaan
     memuat terbaca, bukan sekadar tak menggeser. */
  const kepalaHalaman = (
    <PageHeader
      title="Jadwal Tarikan"
      actions={
        <button onClick={() => load()} aria-label="Muat ulang" className="press -mr-4 w-11 h-11 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
          <RefreshCw className={`w-4 h-4 text-gray-500 dark:text-gray-400 ${loading ? 'animate-spin' : ''}`} />
        </button>
      }
    />
  );

  /* Dihitung SEBELUM early-return memuat/galat: `useUmumkanHasil` di bawahnya
     hook, dan hook tak boleh duduk sesudah `return` bersyarat. */
  /* Sohibul Bait BUKAN "Hadir" (keputusan user 26 Sep 2026) — aturan
     `ringkasAbsensi` ("SB dikecualikan dari SEMUA hitungan"), sama dgn kartu &
     sheet detail tarikan di Kas Hadiran dan PDF Daftar Hadir. Ia tetap di
     daftar "Semua" dgn tag "Sohibul Bait", tapi tak ikut filter & statistik. */
  const sbId = lastTarikan?.sohibul_bait_id ?? '';
  const filteredWarga = wargaList.filter(w => {
    if (search && !w.nama.toLowerCase().includes(search.toLowerCase())) return false;
    if (wargaFilter === 'semua') return true;
    if (w.id === sbId) return false;
    const st = absensiMap[w.id];
    if (wargaFilter === 'hadir') return st === 'hadir';
    if (wargaFilter === 'titip') return st === 'titip';
    return st === 'tidak_hadir'; // 'tidak'
  });

  useUmumkanHasil(
    filteredWarga.length, 'anggota', [search, wargaFilter],
    (wargaList.length === 0 ? KOSONG_BELUM : KOSONG_CARI).join('. '), // "judul. keterangan."
  );

  if (loading) {
    return (
      <div className="space-y-8 pb-2">
        {kepalaHalaman}
        {/* Hero — bentuk kartu + ANATOMI asli (eyebrow, judul, sub Sohibul Bait,
            baris kehadiran, progress, chip), tinggi via HERO_MIN_H. Versi lama:
            slab abu h-44 polos = 22px lebih pendek dari hero asli, dan blok di
            bawahnya (grid 3×h-20) tak menyerupai baris toggle 44px yang asli. */}
        {/* `minHeight`, BUKAN `height`: tinggi tetap MENGUNCI skeleton ke 198px
            padahal hero asli 253px di ≤360px (chip melipat 2 baris) — 55px yang
            hilang itu mendorong seluruh halaman saat data datang, dan itulah
            seluruh CLS 0,146 layar ini. Dengan min-height, anatominya sendiri
            yang menentukan tinggi & ikut melipat di titik yang SAMA, jadi
            HERO_MIN_H kembali jadi lantai (persis perannya di hero asli), bukan
            angka yang harus ditebak ulang tiap kali anatomi berubah. */}
        {/* PERMUKAAN kerangka = permukaan tujuannya (30 Agu 2026). Sebelumnya
            kartu PUTIH ber-hairline, sementara yang menggantikannya hero HIJAU —
            jadi tiap muat, layar bertukar putih→emerald di depan mata warga.
            Anatominya benar & tingginya benar, jadi tak satu pun sapuan geometri
            protes; yang salah materialnya. Halaman lain sudah lama begini
            (KasHadiran/KasRT/Talangan), halaman ini yang tertinggal. Bar isian
            ikut `.skeleton-hero` (putih beralpha) — `.skeleton` abu di atas
            gradient hijau terbaca seperti lubang, bukan isian yang sedang dimuat. */}
        {/* STRUKTUR DOM-nya ikut dicermin, bukan cuma anatomi visualnya
            (3 Sep 2026). Dulu bantalan `p-6 space-y-3` menempel di kotak hero
            ini sendiri, sedangkan hero ASLI menaruhnya di anak: hero > sheen >
            `div.relative.p-6.space-y-3`. React merekonsiliasi per-POSISI, jadi
            anak KEDUA kerangka (`h-[46px]`) dipakai ulang menjadi
            `div.relative.p-6.space-y-3` milik isi — satu node yang rect-nya
            melompat 217..263 → 161..328, dan `audit:lompat` melaporkannya
            sbg geseran -56px. Kotak hero-nya sendiri TIDAK pernah bergerak
            (terukur `heroTop` 161 di kedua keadaan), jadi warga tak melihat
            apa pun; yang salah bentuk pohonnya, bukan tata letaknya.
            Dgn struktur yang sama, tiap node dipakai ulang di peran yang SAMA
            dan geseran hantu itu hilang. Pelajaran: kerangka wajib mencermin
            POHON, bukan cuma tinggi & permukaan — kalau tidak, alat geometri
            melaporkan lompatan yang tak pernah dilihat siapa pun. */}
        <div
          style={{ minHeight: HERO_MIN_H, boxShadow: 'var(--hero-shadow)' }}
          className="relative flex flex-col overflow-hidden rounded-3xl hero-emerald"
        >
          <div className="hero-sheen pointer-events-none absolute inset-0" />
          {/* Pohon SAMA dgn hero asli (flex-col + pembungkus `mt-auto`) — lihat
              catatan geseran hantu di atas. */}
          <div className="relative flex flex-1 flex-col gap-3 px-5 py-6">
          {/* Tinggi tiap blok = tinggi KOTAK BARIS aslinya (diukur 360px: eyebrow
              20, judul 68, progres 28). Batang skeleton sengaja lebih tipis dari
              huruf, jadi kalau blok pembungkusnya tak dipatok, skeleton berakhir
              48px lebih pendek dari hero yang digantikannya — itu sisa geseran
              yang tak hilang hanya dengan membetulkan pelipatan chip.

              Judul memakai `max-[389px]:` karena judul & baris Sohibul Bait
              MELIPAT di bawah 390px (68px) dan tidak di atasnya (46px). Angkanya
              bukan tebakan: 390 persis titik chip berhenti melipat juga, dan
              tinggi hero terukur 253 vs 198 di dua sisi ambang itu. */}
          <div className="skeleton skeleton-hero h-5 w-32 rounded-full" />
          <div className="mt-auto flex flex-col gap-3">
          <div className="h-[46px] max-[389px]:h-[75px] space-y-2">
            <div className="skeleton skeleton-hero h-4 w-3/4 rounded-full" />
            <div className="skeleton skeleton-hero h-3 w-2/3 rounded-full" />
          </div>
          {/* SATU chip ("6 hari lagi"), dan ia tak
              melipat di lebar mana pun (390/360/320 sama). Sebelum 29 Agu 2026
              di sini ada TIGA chip (82/107/99px) yang sengaja diberi
              `flex-wrap` karena hero asli MELIPAT dua baris di 360px; dua chip
              kehadiran itu sudah pergi bersama pelaporan kehadiran hero, jadi
              `flex-wrap` ikut dibuang — membungkus yang tak pernah membungkus
              cuma menyisakan aturan yang tak bisa dibuktikan lagi. */}
          <div className="flex gap-2">
            <div className="skeleton skeleton-hero h-[23px] w-[95px] rounded-full" />
          </div>
          </div>
          </div>
        </div>
        {/* Sub-tab switcher — cermin SEGMENTED CONTROL asli (30 Sep 2026): satu
            lintasan putih ber-tepi `control` + `p-1`, dua segmen yang tingginya
            LAHIR dari satu baris `text-body` + `py-3` (47,25px), bukan `min-h`
            44. Kerangka lama masih dua pil abu terpisah dari zaman "dua tombol"
            — 13px lebih pendek, dan seluruh isi di bawahnya (StatRow, cari,
            chip, daftar) turun 12–16px saat data datang. */}
        <div className="flex rounded-2xl border border-pilihan dark:border-pilihan-dark rest-terang bg-white dark:bg-gray-900 p-1">
          {[0, 1].map((i) => (
            <div key={i} className="flex-1 min-h-[44px] py-3 text-center text-body">
              <span className="inline-block h-3.5 w-28 max-w-[80%] align-middle rounded-lg skeleton" />
            </div>
          ))}
        </div>
        <div className="space-y-3">
        {/* Judul "Kehadiran tarikan ke-N" + tanggal & terkumpul */}
        <div>
          <p className="text-body"><span className="skeleton inline-block h-3.5 w-44 align-middle rounded-full" /></p>
          <p className="text-caption"><span className="skeleton inline-block h-2.5 w-56 align-middle rounded-full" /></p>
        </div>
        {/* StatRow 4 kolom — cermin markup StatRow (tight: px-3 py-4) */}
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift px-3 py-4">
          {/* h-7 = 28px, setara tinggi baris judul; h-[15px] = text-caption leading-tight
              → tinggi total sama persis dgn StatRow asli (79px), tanpa drift. */}
          <div className="grid grid-cols-4 divide-x divide-line dark:divide-gray-800">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col items-center gap-0.5 px-2">
                <div className="skeleton h-7 w-8 rounded-lg" />
                <div className="skeleton h-[15px] w-10 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
        {/* Kartu "Anda" */}
        {sayaId && (
          <div className="lift flex items-center gap-3 rounded-3xl border border-line bg-white px-5 py-3 dark:border-gray-800/60 dark:bg-gray-900">
            <div className="skeleton h-10 w-10 shrink-0 rounded-xl" />
            <div className="flex-1">
              <p className="text-caption"><span className="skeleton inline-block h-2.5 w-10 align-middle rounded-full" /></p>
              <p className="text-body"><span className="skeleton inline-block h-3.5 w-32 align-middle rounded-full" /></p>
            </div>
          </div>
        )}
        {/* Search (.field-search = 46px) */}
        <div className="skeleton h-[46px] rounded-xl" />
        {/* Filter chips */}
        <div className="flex items-center gap-2">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton min-h-[44px] w-[4.5rem] rounded-full" />)}
        </div>
        {/* List */}
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={`flex items-center gap-3 p-3 [--di-l:3.75rem] [--di-r:0.75rem] ${i < 4 ? 'divide-inset' : ''}`}>
              <div className="skeleton w-9 h-9 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-3.5 w-1/2 rounded-full" />
                <div className="skeleton h-2.5 w-1/3 rounded-full" />
              </div>
            </div>
          ))}
        </div>
        </div>
      </div>
    );
  }

  /* Kepala halaman IKUT di cabang gagal (29 Sep 2026). Tanpa itu tab Jadwal
     satu-satunya tab warga yang kehilangan judulnya saat muat gagal — "Gagal
     memuat data" menempel di bawah header app (y=125 @390px) tanpa menyebut
     halaman mana yang gagal, sementara Kas Hadiran & Kas RT tetap berjudul.
     Tombol muat-ulangnya ikut hidup, jadi ada dua jalan mencoba lagi, sama
     seperti tab lain. */
  if (error) {
    return (
      <div className="space-y-8 pb-2">
        {kepalaHalaman}
        <ErrorState onRetry={() => load()} retrying={loading} />
      </div>
    );
  }

  const statusPembayar = Object.entries(absensiMap).filter(([id]) => id !== sbId).map(([, v]) => v);
  const hadirCount = lastTarikan
    ? statusPembayar.filter(v => v === 'hadir').length
    : 0;
  const titipCount = lastTarikan
    ? statusPembayar.filter(v => v === 'titip').length
    : 0;
  const tidakHadirCount = lastTarikan
    ? statusPembayar.filter(v => v === 'tidak_hadir').length
    : 0;
  const iuranTerkumpul = lastTarikan?.total_terkumpul ?? 0;
  /** Terdekat yang belum selesai — urutan yang sama dgn "Jadwal Berikutnya" Beranda. */
  const tarikanBerikut = allTarikan
    .filter(t => t.status !== 'selesai')
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal))[0] ?? null;
  const tarikanHero = tarikanBerikut ?? lastTarikan;
  const hitungMundur = tarikanBerikut
    ? labelHariTarikan(tarikanBerikut)?.teks ?? `${selisihHari(tarikanBerikut.tanggal)} hari lagi`
    : '';

  const selesaiCount = allTarikan.filter(t => t.status === 'selesai').length;
  const terjadwalCount = allTarikan.filter(t => t.status === 'dijadwalkan' || t.status === 'berlangsung').length;

  // Stat "Lunas" di sub-tab anggota = hadir + titip + talanganLunas (kewajiban beres).
  // Dulu "Selesai" — kata yang di sub-tab sebelah berarti jumlah TARIKAN (30),
  // jadi "48 Selesai" di bawah hero "Tarikan Terakhir" salah baca (25 Des 2026).
  const lunasAnggotaCount = wargaList.filter(w => {
    if (w.id === sbId) return false;
    const statusAbsensi = absensiMap[w.id];
    return statusAbsensi === 'hadir' || statusAbsensi === 'titip' || talanganLunasSet.has(w.id);
  }).length;

  /** Status satu warga di tarikan terakhir — daftar & kartu "Anda".
   *  Hadir = keadaan NORMAL (56 dari 69): cukup centang, tanpa pil. Pil dipakai
   *  pengecualian saja supaya tak tenggelam di deretan pil hijau identik (varian
   *  B dipilih user 1 Okt 2026). `berkata` menulis katanya: di kartu "Anda" tak
   *  ada baris lain untuk menebak arti centang itu. */
  const statusWarga = (id: string, berkata = false) => {
    const st = absensiMap[id];
    if (!lastTarikan) return <Tag tone="neutral" className="shrink-0">—</Tag>;
    if (id === sbId) return <Tag tone="neutral" className="shrink-0">Sohibul Bait</Tag>;
    if (st === 'hadir') {
      return (
        <span className={`shrink-0 inline-flex items-center justify-center text-emerald-700 dark:text-emerald-400 ${berkata ? 'gap-1 text-caption font-semibold' : 'w-6 h-6'}`}>
          <Check className="w-4 h-4" aria-hidden="true" />
          <span className={berkata ? '' : 'sr-only'}>Hadir</span>
        </span>
      );
    }
    if (st === 'titip') return <Tag tone="info" className="shrink-0"><Coins className="w-3 h-3" />Titip</Tag>;
    return <Tag tone="danger" className="shrink-0"><X className="w-3 h-3" />Tidak</Tag>;
  };
  const saya = sayaId ? wargaList.find((w) => w.id === sayaId) : undefined;

  return (
    <div className="space-y-8 pb-2">
      {/* Kepala halaman = PageHeader bersama (30 Jul). Halaman ini dulu SATU-
          SATUNYA tab tanpa judul — langsung hero, tanpa nama & tanpa muat-ulang,
          padahal tab-nya bernama "Jadwal" dan isinya dua tampilan berbeda.
          Nilainya sekarang `kepalaHalaman` di atas — dipakai cabang memuat juga. */}
      {kepalaHalaman}

      {/* Hero — permukaan `hero-emerald`, ANATOMI sama dgn HeroSaldo (30 Agu 2026).
          Sebelumnya `.hero-card hero-noise` + `p-5`, dgn alasan tertulis
          "material/warna disamakan dengan hero Beranda". Alasan itu sudah BASI:
          Beranda pindah ke `hero-emerald` (lihat BannerCarousel), dan halaman ini
          ditinggal menunjuk keputusan yang tak ada lagi — satu-satunya hero warga
          dgn gradient berbeda (`.hero-card` 135deg gelap→terang lawan
          `hero-emerald` 150deg terang→gelap + scrim AA pojok kiri-atas).
          Label & keterangan ikut kelas HeroSaldo PERSIS (`text-white/90`,
          `tracking-[0.12em]`, clamp ukuran) supaya ini tak jadi dialek ketiga. */}
      {tarikanHero ? (
        <div
          className="relative flex flex-col overflow-hidden rounded-3xl hero-emerald"
          style={{ minHeight: HERO_MIN_H, boxShadow: 'var(--hero-shadow)' }}
        >
          <div className="hero-sheen pointer-events-none absolute inset-0" />
          {/* Label di puncak, badan menempel ke dasar (`mt-auto`) — aturan hero
              yang sama dgn `HeroSaldo`. Lantai 190px = settle 320/360px, jadi
              di 390/430 ada sisa ±23px yang dulu menggenang di bawah pil
              (terukur atas 31 lawan bawah 52px). `gap-3`, bukan `space-y-3`:
              margin `space-y` mengalahkan `mt-auto`. */}
          <div className="relative flex flex-1 flex-col gap-3 px-5 py-6">
            <p className="inline-flex min-w-0 items-center gap-2 text-micro font-semibold uppercase tracking-[0.12em] text-white/90">
              <CalendarDays className="h-4 w-4 shrink-0 text-white/80" />
              {tarikanBerikut ? 'Tarikan Berikutnya' : 'Tarikan Terakhir'}
              <InfoTip label="Tarikan" tone="onDark">
                Satu putaran arisan. Tiap tarikan ada satu Sohibul Bait (penerima) yang menerima Rp45.000 dari tiap anggota lain, dipotong admin Rp60.000.
              </InfoTip>
            </p>
            <div className="mt-auto flex flex-col gap-3">
            <div>
              <p className="text-white text-subtitle font-bold leading-tight angka-prosa">
                {/* Tanggal UTUH (nama hari ikut): kalau judul melipat, patahnya
                    jatuh di " · ", bukan di dalam tanggal — di 360px dulu
                    berbunyi "…Min, 13 Sep" lalu "2026" sendirian. */}
                {/* `MetaPisah`: kalau melipat (360px), "·" tak menggantung di
                    ujung baris pertama (28 Sep 2026). */}
                <MetaPisah as="span" bagian={[`Tarikan ke-${tarikanHero.nomor}`, formatTanggal(tarikanHero.tanggal)]} />
              </p>
              {/* TANPA titik dua (26 Sep 2026, kata disetujui user). Dulu
                  "Sohibul Bait ⓘ : Nisan" — titik dua melayang SESUDAH ikon,
                  berjarak dari kata yang ia tutup. Kini ikon info yang jadi
                  pemisah, dan NAMA (nilainya) dibedakan lewat tebal, bukan
                  tanda baca. */}
              <p className="text-white/90 text-body mt-0.5">
                Sohibul Bait
                <InfoTip label="Sohibul Bait" tone="onDark" className="mx-1">
                  Anggota penerima arisan pada giliran ini: Rp45.000 dari tiap anggota lain (pendapatan kotor), dipotong admin Rp60.000 (diterima bersih).
                </InfoTip>
                <span className="font-semibold text-white">{namaSohibul(tarikanHero)}</span>
              </p>
            </div>

            {/* Kartu ini = tarikan BERIKUTNYA (27 Des 2026). Dulu tarikan TERAKHIR,
                jadi warga yang membuka "Jadwal" untuk tahu giliran siapa mendapat
                yang sudah lewat. Kehadiran & uang tarikan terakhir pindah ke
                kepala Daftar Anggota, tepat di atas daftar yang diterangkannya.
                Semua tarikan sudah selesai → kartu kembali ke yang terakhir. */}
            <div className="flex gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-black/15 text-white text-micro font-bold angka-prosa">
                {tarikanBerikut
                  ? <><Clock className="w-3 h-3" /> {hitungMundur}</>
                  : <><Coins className="w-3 h-3" /> <span className="font-display tabular-nums">{formatRupiahPlain(iuranTerkumpul)}</span></>}
              </span>
            </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden">
          <EmptyState
            icon={CalendarDays}
            title="Belum ada tarikan selesai"
            subtitle="Ringkasan kehadiran akan muncul di sini setelah tarikan pertama selesai."
          />
        </div>
      )}

      {/* Sub-tab switcher — SEGMENTED CONTROL: satu lintasan ber-hairline, pil
          brand meluncur di dalamnya. Dulu dua tombol terpisah (satu fill gelap,
          satu outline) → terbaca sbg pasangan CTA primer+sekunder ("lakukan
          ini"), bukan sbg dua tampilan yang sedang dipilih. Satu wadah = satu
          pilihan (pola sama dgn pil aktif di bottom nav). */}
      <div
        role="tablist"
        aria-label="Tampilan jadwal"
        className="relative flex rounded-2xl border border-pilihan dark:border-pilihan-dark rest-terang bg-white dark:bg-gray-900 p-1"
      >
        {/* Pil aktif meluncur — 2 segmen, jadi 0% / 100% dari setengah lebar. */}
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 rounded-xl bg-brand transition-transform duration-masuk"
          style={{
            width: 'calc(50% - 0.25rem)',
            transform: subTab === 'anggota' ? 'translateX(0)' : 'translateX(100%)',
            transitionTimingFunction: 'var(--ease-out-expo)',
          }}
        />
        {(SUB_TABS).map(([id, label, Icon], i) => (
          <button
            key={id}
            role="tab"
            id={`subtab-${id}`}
            aria-selected={subTab === id}
            aria-controls={`panel-${id}`}
            /* Roving tabindex: hanya tab TERPILIH yang masuk urutan Tab —
               syarat pola tabs WAI-ARIA. Tanpa ini pembaca layar mengumumkan
               "tab 1 dari 2" (janji navigasi panah) padahal panah tak berfungsi
               dan Tab malah menyapu keduanya. */
            tabIndex={subTab === id ? 0 : -1}
            onClick={() => { if (subTab !== id) haptic(); setSubTab(id); }}
            onKeyDown={(e) => {
              const arah = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (!arah) return;
              e.preventDefault();
              const next = SUB_TABS[(i + arah + SUB_TABS.length) % SUB_TABS.length][0];
              haptic();
              setSubTab(next);
              // Fokus ikut pindah (aktivasi otomatis — hanya 2 panel, ringan).
              document.getElementById(`subtab-${next}`)?.focus();
            }}
            /* `min-w-0`: `flex-1` sendiri TIDAK cukup — flex item punya
               `min-width:auto`, jadi tombol menolak menyusut di bawah lebar
               min-content-nya dan MELUBER keluar wadahnya sendiri (terukur saat
               teks dasar browser 200%: wadah 296px, tombol berakhir di 366px).
               Ikon `shrink-0` supaya yang mengalah adalah labelnya, bukan ikon
               yang lalu gepeng. */
            className={`press relative z-10 flex-1 min-w-0 min-h-[44px] py-3 rounded-xl text-body font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
              subTab === id ? 'text-white hover:bg-white/10' : 'text-gray-500 dark:text-gray-400 pilihan-hover'
            }`}
          >
            {/* Di bawah 360px ikonnya mengalah: label menempel ke tepi pil. */}
            <Icon className="w-4 h-4 shrink-0 max-[359px]:hidden" /> <span className="potong-lentur">{label}</span>
          </button>
        ))}
      </div>

      {/* Sub-tab: Daftar Anggota */}
      {subTab === 'anggota' && (
        <div className="space-y-3" role="tabpanel" id="panel-anggota" aria-labelledby="subtab-anggota">
          {/* Kehadiran TARIKAN MANA — kartu di atas kini tarikan berikutnya. */}
          {lastTarikan && (
            <div>
              <h2 className="[font-family:inherit] [letter-spacing:normal] text-body font-bold text-ink dark:text-gray-100 angka-prosa">Kehadiran tarikan ke-{lastTarikan.nomor}</h2>
              <MetaPisah
                className="text-caption angka-prosa text-ink-faint dark:text-gray-400"
                bagian={[formatTanggal(lastTarikan.tanggal), <>Terkumpul <span className="font-display tabular-nums">{formatRupiahPlain(iuranTerkumpul)}</span></>]}
              />
            </div>
          )}
          {/* Stat bar — StatRow bersama (satu kartu berkolom, sama dgn Beranda/Jadwal) */}
          <StatRow
            items={[
              /* 'Lunas' netral (ink): dulu hijau sama persis dgn 'Hadir', dan
                 angkanya pun kerap kembar → dua kolom terbaca satu hal. Hijau
                 kini hanya berarti KEHADIRAN. */
              { label: 'Lunas', value: lunasAnggotaCount, tone: 'ink' },
              { label: 'Hadir', value: hadirCount, tone: 'pos' },
              { label: 'Titip', value: titipCount, tone: 'info' },
              { label: 'Tidak', value: tidakHadirCount, tone: 'neg' },
            ]}
          />

          {/* Baris milik sendiri lebih dulu: nama ke-26 dari 69 dulu harus dicari
              tiap kali. Hanya kalau warga sudah memilih namanya di Kartu Saya. */}
          {saya && lastTarikan && (
            <div className="baris-lentur [--ubin:3.25rem] lift flex items-center gap-3 rounded-3xl border border-line bg-white px-5 py-3 dark:border-gray-800/60 dark:bg-gray-900">
              <AvatarPeci nama={saya.nama} ukuran={10} sorot={saya.id === sbId} />
              <div className="min-w-0 flex-1">
                <p className="text-caption text-ink-faint dark:text-gray-400">Anda</p>
                <p className="text-body font-semibold text-ink dark:text-gray-100 potong-lentur">{saya.nama}</p>
              </div>
              {statusWarga(saya.id, true)}
            </div>
          )}

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              name="cari-nama"
              autoComplete="off"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari nama warga…"
              aria-label="Cari nama warga"
              inputMode="search"
              enterKeyHint="search"
              className="field-search pr-11"
            />
            {search && <ClearButton onClick={() => setSearch('')} />}
          </div>

          {/* Filter status — hanya relevan bila sudah ada tarikan terakhir */}
          {lastTarikan && (
            <FilterChips
              options={[
                { id: 'semua', label: 'Semua' },
                { id: 'hadir', label: 'Hadir' },
                { id: 'titip', label: 'Titip' },
                { id: 'tidak', label: 'Tidak' },
              ] as const}
              value={wargaFilter}
              onChange={setWargaFilter}
            />
          )}

          {/* Warga list */}
          <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden">
            {filteredWarga.length === 0 ? (
              /* Kosong karena TAK ADA DATA ≠ kosong karena pencarian. Dulu layar
                 ini selalu bilang "tak ada hasil · coba kata kunci lain" +
                 tombol "Reset filter" — padahal saat daftar anggota memang masih
                 kosong (RT baru, atau bendahara belum menambah warga) tak ada
                 kata kunci yang diketik dan tak ada filter yang bisa direset:
                 diagnosis salah, perintah salah, tombolnya mati. Pola pembeda
                 ini sudah dipakai Talangan, Riwayat, Beranda & Kelola Anggota. */
              wargaList.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title={KOSONG_BELUM[0]}
                  subtitle={KOSONG_BELUM[1]}
                />
              ) : (
                <EmptyState
                  icon={Search}
                  title={KOSONG_CARI[0]}
                  subtitle={KOSONG_CARI[1]}
                  action={{ label: 'Reset filter', icon: RotateCcw, onClick: () => { setSearch(''); setWargaFilter('semua'); } }}
                />
              )
            ) : (
              filteredWarga.map((w, idx) => {
                const isSb = w.id === sbId;
                return (
                  <div
                    key={w.id}
                    // ~79 baris: content-visibility lewati render baris di luar layar
                    // (sama seperti daftar absensi bendahara di Jadwal.tsx).
                    /* `flex-wrap` = katup pengaman, bukan perubahan tata letak:
                       di 360px normal baris ini muat jauh di dalam satu baris.
                       Ia baru bekerja saat teks dasar browser 200%, di mana
                       padding+gap+nomor+avatar+chip (semuanya `shrink-0`, semuanya
                       rem) sudah menghabiskan 361px SEBELUM nama dapat ruang —
                       jadi tak ada yang bisa mengalah dan chip mendorong halaman
                       geser samping. Dengan wrap, chip turun sebaris. */
                    /* gap-2, bukan gap-3: baris ini punya EMPAT kolom (nomor ·
                       avatar · nama · chip), bukan dua seperti baris Jadwal.
                       Tiga celah × 4px selisih = 12px yang diambil dari nama —
                       persis yang bikin "Nisan Nasrullah ( Icang )" terpotong.
                       Tinggi cadangan = ISI tanpa p-3 (56 − 24 = 32). Nilai lama
                       60 menjadi 84px setelah padding → daftar 1.232px terlalu
                       panjang sampai digulir habis (17 Okt 2026). */
                    className={`rise flex flex-wrap items-center gap-2 p-3 [--di-l:5rem] [--di-r:0.75rem] [content-visibility:auto] [contain-intrinsic-block-size:auto_32px] ${
                      idx < filteredWarga.length - 1 ? 'divide-inset' : ''
                    }`}
                  >
                    {/* No */}
                    <span className="text-micro text-ink-faint dark:text-gray-400 font-semibold w-5 shrink-0 text-right">
                      {idx + 1}
                    </span>
                    {/* `AvatarPeci`, bukan tile bertint status (30 Sep 2026, varian
                        dipilih user). Tile lama menyatakan status TIGA kali per
                        baris — warna avatar, ikon, kata di Tag — dan 56 dari 69
                        baris hadir, jadi yang terbaca cuma dinding hijau; plus
                        dialek avatar kedua untuk orang yang SAMA yang berkeping
                        netral di Kelola Anggota, Talangan & Kas Hadiran (alasan
                        yang sama persis tertulis di KelolaAnggota.tsx). Status
                        kini dibawa Tag saja. Sohibul Bait memakai cincin emas
                        `sorot` — penanda "penerima" yang sama dgn Beranda. */}
                    <AvatarPeci nama={w.nama} ukuran={8} sorot={isSb} />
                    {/* Nama */}
                    <p className="nama-lentur flex-1 text-body font-semibold text-gray-900 dark:text-gray-100 potong-lentur">{w.nama}</p>
                    {/* Badge — hadir / titip (iuran masuk) / tidak hadir */}
                    {statusWarga(w.id)}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Sub-tab: Jadwal Hadiran */}
      {subTab === 'jadwal' && (
        <div className="space-y-3" role="tabpanel" id="panel-jadwal" aria-labelledby="subtab-jadwal">
          {/* Header with PDF button */}
          <SectionTitle
            action={
              <button
                onClick={cetakJadwal}
                disabled={allTarikan.length === 0}
                aria-busy={pdfSibuk || undefined}
                className="press flex items-center gap-2 min-h-[44px] px-3 rounded-xl bg-white dark:bg-gray-800 border border-pilihan dark:border-pilihan-dark rest-terang text-caption font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
              >
                {pdfSibuk ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                PDF Jadwal
              </button>
            }
          >
            Semua Tarikan
          </SectionTitle>

          {/* Stat cards — StatRow bersama (dialek "N kartu terpisah" yang tersisa di sini) */}
          <StatRow
            items={[
              { label: 'Selesai', value: selesaiCount },
              { label: 'Terjadwal', value: terjadwalCount, tone: 'pos' },
              { label: 'Total', value: allTarikan.length },
            ]}
          />

          {/* List */}
          {allTarikan.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Belum ada jadwal" subtitle="Jadwal tarikan akan muncul di sini." />
          ) : (
            <div className="space-y-5 pt-2">
            {kelompokJadwal(allTarikan).map((kelompok) => (
            <section key={kelompok.id} aria-labelledby={`jadwal-${kelompok.id}`} className="space-y-2">
            <LabelKelompok id={`jadwal-${kelompok.id}`}>{kelompok.label}</LabelKelompok>
            <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden">
              {kelompokBulan(kelompok.isi).map((bulan, bi) => (
              <div key={bulan.kunci}>
              <KepalaBulan label={bulan.label} pertama={bi === 0} />
              {bulan.isi.map((t, idx) => {
                const isSelesai = t.status === 'selesai';
                const lh = labelHariTarikan(t);
                const isLast = idx === bulan.isi.length - 1;
                const saya = !!sayaId && t.sohibul_bait_id === sayaId;
                return (
                  <div
                    key={t.id}
                    className={`rise flex items-center gap-2 px-4 py-4 [--di-l:4rem] ${saya ? 'bg-brand-tint/50 dark:bg-brand-tint-gelap/40' : ''} ${!isLast ? 'divide-inset' : ''}`}
                  >
                    {/* Badge nomor = IDENTITAS, netral. Statusnya dulu ter-encode
                        tiga kali di baris ini: fill badge (brand vs abu), redupnya
                        nama, dan pill status. Nomor tarikan bukan status, jadi
                        fill-nya netral. Pill per baris ikut dibuang (25 Des 2026):
                        label kelompok di atas kartu sudah menyebut "Terjadwal" /
                        "Selesai" sekali untuk semuanya. */}
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-body bg-brand-tint dark:bg-brand-tint-gelap text-ink-sub dark:text-gray-200">
                      {t.nomor}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-body font-semibold truncate ${isSelesai ? 'text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100'}`}>
                        {t.sohibul_bait ? t.sohibul_bait.nama : <span className="font-medium text-ink-faint dark:text-gray-400">{SOHIBUL_KOSONG}</span>}
                      </p>
                      <MetaPisah className="text-caption text-ink-faint dark:text-gray-400 mt-0.5" bagian={[
                        formatTanggal(t.tanggal),
                        lh && <LabelHari label={lh} />,
                        t.sohibul_bait?.status_aktif === false && <span className="text-rose-500 dark:text-rose-400 font-semibold">Sohibul nonaktif</span>,
                      ]} />
                    </div>
                    {saya && <Tag tone="success" className="shrink-0">Anda</Tag>}
                  </div>
                );
              })}
              </div>
              ))}
            </div>
            </section>
            ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
