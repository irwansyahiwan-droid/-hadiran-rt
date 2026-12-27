import { useEffect, useRef, useState } from 'react';
import { tandaiBasi, tandaiSegar } from '../lib/basi';
import { AlertTriangle, ArrowLeftRight, CheckCircle2, ChevronDown, RefreshCw, RotateCcw, Search, Trash2, MessageCircle, Eye, EyeOff } from 'lucide-react';
import ClearButton from '../components/ClearButton';
import { useCountUp, useFirstPlay, useHideAmount, toggleHideAmount, useKembaliDariLatar, usePerTanggal } from '../lib/hooks';
import { supabase } from '../lib/supabase';
import { bacaSemuaRes } from '../lib/bacaSemua';
import { getPageCache, setPageCache } from '../lib/pageCache';
import { useAuthContext } from '../context/AuthContext';
import { formatTanggalShort, formatRupiahPlain, haptic, maskRp, pesanError, tanggalHariIni } from '../lib/utils';
import HeroSaldo, { HeroAction } from '../components/HeroSaldo';
import PageHeader from '../components/layout/PageHeader';
import { openWa, pesanTalangan } from '../lib/waReminder';
import AvatarPeci from '../components/AvatarPeci';
import SectionTitle from '../components/SectionTitle';
import InfoTip from '../components/InfoTip';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import ConfirmDestruktif from '../components/ConfirmDestruktif';
import Tag from '../components/Tag';
import FilterChips from '../components/FilterChips';
import CrossFade from '../components/CrossFade';
import { useUmumkanHasil } from '../hooks/useUmumkanHasil';
import { showToast, showUndo } from '../lib/toast';
import type { Talangan } from '../lib/types';

interface WargaGroup {
  warga_id: string;
  nama: string;
  entries: Talangan[];
  totalBelum: number;
  countBelum: number;
}

// Tinggi dasar hero tunggakan (px) — SATU sumber utk skeleton (height) & hero
// asli (min-height) agar CrossFade bebas layout-jump (pola HERO_MIN_H
// KasHadiran). Kartu "Semua Talangan Lunas" sengaja TIDAK di-min-height —
// wujud pendek itu memang beda kartu, bukan drift.
/* Diukur ulang 3 Sep 2026 sesudah `audit:lompat` dapat vonis PIKSEL: lantai ini
   208px sementara hero SETTLE di 230/238/243/244px (320/360/390/430) —
   kerangka lebih PENDEK dari isi yang menggantikannya, jadi tiap muat mendorong
   seluruh halaman turun. Skor CLS-nya cuma 0,021, jauh di bawah 0,1, jadi ia lolos
   berbulan-bulan sampai sapuan berhenti menilai peristiwa lewat agregat.
   Nilainya = settle TERTINGGI, bukan rata-rata: `min-height` itu LANTAI, jadi
   angka tertinggi membuat hero sama tinggi di semua lebar DAN kerangka persis
   setinggi isinya. Tinggi hero yang berbeda-beda antar-lebar memang bukan
   keuntungan yang hilang. WAJIB diukur ulang tiap anatomi hero berubah. */
const HERO_MIN_H = 244;

export default function TalanganPage({ onBack }: { onBack?: () => void }) {
  const { isBendahara } = useAuthContext();
  // SWR: render dari snapshot terakhir, revalidate diam-diam (lihat lib/pageCache).
  const [cached] = useState(() => getPageCache<Talangan[]>('talangan'));
  const [list, setList] = useState<Talangan[]>(cached ?? []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(false);
  /* Halaman ber-SALDO yang ketiga: heronya menyatakan UANG ("Total Talangan
     Belum Lunas"), jadi ia ikut aturan "per <tanggal>" yang sama dgn Kas RT &
     Kas Hadiran. Sebelum 30 Agu 2026 halaman ini satu-satunya dari ketiganya
     yang tak punya, tanpa alasan tertulis di mana pun. */
  const perTanggal = usePerTanggal(loading, error);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  // Aksi merusak (batalkan pelunasan / hapus talangan) lewat dialog konfirmasi,
  // bukan tekan-dua-kali di tombol yang sama — jempol gampang mendarat 2×.
  const [batalRow, setBatalRow] = useState<Talangan | null>(null);
  const [hapusRow, setHapusRow] = useState<Talangan | null>(null);
  const [search, setSearch] = useState('');
  // "Sudah Lunas" dilipat di filter Semua (lihat LUNAS_PRATINJAU di bawah).
  const [lunasTerbuka, setLunasTerbuka] = useState(false);
  const lunasRef = useRef<HTMLDivElement>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'semua' | 'belum' | 'lunas'>('semua');
  const [talSort, setTalSort] = useState<'tunggakan' | 'nama'>('tunggakan');

  async function load() {
    // Sudah ada data tampil → revalidate diam-diam: tanpa skeleton, gagal = toast.
    const silent = list.length > 0;
    if (!silent) setLoading(true);
    setError(false);
    try {
      /* Berhalaman: Supabase memotong di 1000 baris tanpa galat (lihat
         lib/bacaSemua.ts) — daftar & total tunggakan akan diam-diam kurang. */
      const { data, error: eLoad } = await bacaSemuaRes(
        'talangan', '*, warga(*), tarikan(*)', { saring: (q) => q.order('created_at', { ascending: true }) },
      );
      // Supabase tak melempar — tanpa cek ini fetch gagal jadi "Semua Talangan
      // Lunas" / daftar kosong palsu + cache tertimpa.
      if (eLoad) throw eLoad;
      setList((data as Talangan[]) ?? []);
      setPageCache('talangan', (data as Talangan[]) ?? []);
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

  useEffect(() => { load(); }, []);

  /* Ditinggal lama lalu dibuka lagi → ambil ulang diam-diam. Lihat
     `useKembaliDariLatar` di lib/hooks.ts: tanpa ini halaman memuat datanya
     SEKALI seumur tab. */
  useKembaliDariLatar(load);

  async function bayar(t: Talangan) {
    setProcessingId(t.id);
    setConfirmId(null);
    try {
      const today = tanggalHariIni(); // zona perangkat, bukan UTC (lihat utils)
      // Supabase TIDAK melempar saat gagal — tanpa cek error, koneksi putus
      // tetap toast "Ditandai lunas" padahal data tak berubah (toast bohong).
      /* `.eq('status_lunas', false)` bukan hiasan — ITU penjaganya.
         Sampai 19 Agu 2026 UPDATE ini hanya menyaring `id`, dan baris kas di
         bawah SELALU disisipkan. Akibatnya memanggil `bayar()` pada talangan
         yang SUDAH lunas menambah satu lagi `talangan_masuk` — pembayaran yang
         sama tercatat dua kali di buku kas. Bukan hipotesis: data produksi
         tarikan #5 punya 24 baris `talangan_masuk` untuk 12 utang (12 baris
         berlebih, Rp600.000), lahir berhari-hari terpisah — jadi bukan ketukan
         ganda, melainkan jalur ini dipanggil ulang pada utang yang sudah lunas.

         Penjaganya ditaruh di TULIS, bukan di UI: layar bisa saja basi (data
         impor yang status_lunas-nya belum ikut, atau bendahara lain sudah
         menandai lunas dari HP berbeda), dan tombol yang tak seharusnya muncul
         tetap bisa muncul. Dengan syarat ini operasinya IDEMPOTEN — dipanggil
         berapa kali pun, uang hanya tercatat sekali. */
      const { data: terubah, error: eUpd } = await supabase
        .from('talangan')
        .update({ status_lunas: true, tanggal_lunas: today })
        .eq('id', t.id)
        .eq('status_lunas', false)
        .select('id');
      if (eUpd) {
        showToast(pesanError(eUpd, 'Gagal menandai lunas. Cek koneksi lalu coba lagi.'), 'error');
        return;
      }
      if (!terubah || terubah.length === 0) {
        // Nol baris berubah = talangan ini memang SUDAH lunas. Jangan sisipkan
        // catatan kas kedua, dan jangan diam — muat ulang supaya layar jujur.
        showToast('Talangan ini sudah lunas.', 'info');
        load();
        return;
      }
      const { error: eTx } = await supabase.from('transaksi_kas').insert({
        tipe: 'talangan_masuk',
        nominal: t.nominal,
        keterangan: `Talangan lunas — ${t.warga?.nama ?? ''} (Tarikan #${t.tarikan?.nomor ?? ''})`,
        tanggal: today,
        warga_id: t.warga_id,
        tarikan_id: t.tarikan_id,
        saldo_setelah: 0,
      });
      if (eTx) {
        // Status lunas sudah tersimpan tapi catatan kas gagal — muat ulang agar
        // layar jujur menampilkan keadaan sebenarnya, jangan klaim sukses.
        showToast(pesanError(eTx, 'Lunas tercatat, tapi catatan kas gagal. Coba ulangi.'), 'error');
        load();
        return;
      }
      load();
      showToast(`${t.warga?.nama ?? 'Talangan'} lunas ${formatRupiahPlain(t.nominal)}`);
    } finally {
      setProcessingId(null);
    }
  }

  function handleBayarClick(t: Talangan) {
    if (confirmId === t.id) {
      bayar(t);
    } else {
      setConfirmId(t.id);
      setTimeout(() => setConfirmId(prev => prev === t.id ? null : prev), 3000);
    }
  }

  // Batalkan pembayaran talangan — kembalikan ke "belum lunas" & hapus transaksi kasnya
  async function batalkanBayar(t: Talangan) {
    setProcessingId(t.id);
    setBatalRow(null);
    try {
      // Cek error tiap langkah (Supabase tak melempar) — jangan toast sukses palsu.
      /* `.select('id')` WAJIB: tanpa itu UPDATE yang kena NOL baris dibalas 204
         kosong — identik dgn yang berhasil — dan warga diberi tahu pelunasannya
         batal padahal statusnya tak berubah sedikit pun. Nol baris di sini nyata:
         barisnya bisa sudah diubah admin lain dari HP berbeda. */
      const { data: batal, error: eUpd } = await supabase
        .from('talangan')
        .update({ status_lunas: false, tanggal_lunas: null })
        .eq('id', t.id)
        .select('id');
      if (eUpd) {
        showToast(pesanError(eUpd, 'Gagal membatalkan pelunasan. Cek koneksi lalu coba lagi.'), 'error');
        return;
      }
      if (!batal || batal.length === 0) {
        showToast('Gagal membatalkan pelunasan — datanya sudah berubah di perangkat lain. Muat ulang lalu coba lagi.', 'error');
        await load();
        return;
      }
      const { error: eDel } = await supabase
        .from('transaksi_kas')
        .delete()
        .eq('tipe', 'talangan_masuk')
        .eq('warga_id', t.warga_id)
        .eq('tarikan_id', t.tarikan_id);
      if (eDel) {
        showToast(pesanError(eDel, 'Status dibatalkan, tapi catatan kas gagal dihapus. Coba ulangi.'), 'error');
        load();
        return;
      }
      load();
      showToast(`Pelunasan ${t.warga?.nama ?? ''} dibatalkan`.replace('  ', ' ').trim(), 'info');
    } finally {
      setProcessingId(null);
    }
  }

  function handleBatalClick(t: Talangan) {
    setConfirmId(null);
    setHapusRow(null);
    setBatalRow(t);
  }

  // Hapus data talangan (beserta transaksi kas pembayarannya bila ada).
  // Pakai pola undo: sembunyikan dulu, hapus permanen setelah 5 dtk bila tak diurungkan.
  function hapusTalangan(t: Talangan) {
    setHapusRow(null);
    setList(prev => prev.filter(x => x.id !== t.id)); // optimistik
    showUndo(
      `Talangan ${t.warga?.nama ?? ''} dihapus`.replace('  ', ' ').trim(),
      async () => {
        const { error: eTx } = await supabase
          .from('transaksi_kas')
          .delete()
          .eq('tipe', 'talangan_masuk')
          .eq('warga_id', t.warga_id)
          .eq('tarikan_id', t.tarikan_id);
        const { error: eTal } = await supabase.from('talangan').delete().eq('id', t.id);
        if (eTx || eTal) showToast('Gagal menghapus talangan. Cek koneksi lalu coba lagi — talangannya masih ada.', 'error');
        await load();
      },
      { onUndo: () => load() },
    );
  }

  function handleHapusClick(t: Talangan) {
    setConfirmId(null);
    setBatalRow(null);
    setHapusRow(t);
  }

  // Group by warga
  const groups: WargaGroup[] = [];
  const seen = new Map<string, WargaGroup>();

  list.forEach(t => {
    if (!t.warga) return;
    const id = t.warga_id;
    if (!seen.has(id)) {
      const g: WargaGroup = {
        warga_id: id,
        nama: t.warga.nama,
        entries: [],
        totalBelum: 0,
        countBelum: 0,
      };
      seen.set(id, g);
      groups.push(g);
    }
    const g = seen.get(id);
    if (!g) return;
    g.entries.push(t);
    if (!t.status_lunas) {
      g.totalBelum += t.nominal;
      g.countBelum += 1;
    }
  });

  const filtered = search
    ? groups.filter(g => g.nama.toLowerCase().includes(search.toLowerCase()))
    : groups;

  const sortGroups = (arr: WargaGroup[]) =>
    talSort === 'nama'
      ? [...arr].sort((a, b) => a.nama.localeCompare(b.nama))
      : [...arr].sort((a, b) => b.totalBelum - a.totalBelum);

  const berganda = sortGroups(filtered.filter(g => g.countBelum > 1));
  const single   = sortGroups(filtered.filter(g => g.countBelum === 1));
  const lunas    = [...filtered.filter(g => g.countBelum === 0 && g.entries.some(e => e.status_lunas))]
    .sort((a, b) => a.nama.localeCompare(b.nama));

  const showBelum = statusFilter !== 'lunas';
  const showLunas = statusFilter !== 'belum';
  /* "Sudah Lunas" DILIPAT di filter Semua tanpa pencarian (28 Sep 2026,
     keputusan user dari laporan kritik 21 Sep): halaman ini dulu memuntahkan
     SEMUA baris sekaligus — ±34 warga yang sudah lunas di bawah daftar yang
     justru perlu ditindaklanjuti. Yang belum lunas tetap tampil penuh.
     Tak pernah dilipat saat warga MENCARI nama atau memilih chip "Lunas":
     hasil yang dicari tak boleh tersembunyi di balik tombol. */
  const LUNAS_PRATINJAU = 3;
  const lunasDilipat = statusFilter === 'semua' && !search && !lunasTerbuka && lunas.length > LUNAS_PRATINJAU;
  const lunasTampil = lunasDilipat ? lunas.slice(0, LUNAS_PRATINJAU) : lunas;
  const visibleCount =
    (showBelum ? berganda.length + single.length : 0) + (showLunas ? lunasTampil.length : 0);
  /* Kalimat layar kosong SATU sumber: dipakai `EmptyState` DAN dibacakan
     `useUmumkanHasil` — pembaca layar mendengar persis yang tampil. */
  const kosongJudul = search || statusFilter !== 'semua' ? 'Tidak ada hasil' : 'Belum ada talangan';
  const kosongSub = search
    ? 'Coba kata kunci lain.'
    : statusFilter === 'lunas'
      ? 'Belum ada talangan yang lunas.'
      : statusFilter === 'belum'
        ? 'Tidak ada talangan yang belum lunas.'
        : 'Semua warga sudah memenuhi kehadiran.';
  // Satu baris = satu WARGA (bisa memuat beberapa talangan) — bendanya warga.
  useUmumkanHasil(visibleCount, 'warga', [search, statusFilter], `${kosongJudul}. ${kosongSub}`);

  const totalBelumLunas = list.filter(t => !t.status_lunas).reduce((s, t) => s + t.nominal, 0);
  const countBelum = list.filter(t => !t.status_lunas).length;
  const countLunas = list.filter(t => t.status_lunas).length;
  const animatedTotal = useCountUp(totalBelumLunas, 1000, useFirstPlay('Talangan-hero'));
  const hidden = useHideAmount();

  // Kirim pengingat talangan ke warga via WhatsApp (semua tunggakan belum lunas)
  function ingatkan(g: WargaGroup) {
    haptic();
    const belum = g.entries.filter(e => !e.status_lunas);
    const items = belum.map(e => ({ nomor: e.tarikan?.nomor, nominal: e.nominal }));
    const noHp = g.entries[0]?.warga?.no_hp;
    const ok = openWa(noHp, pesanTalangan(g.nama, items, g.totalBelum));
    if (!ok) showToast('Nomor HP belum tersimpan — pilih kontak manual di WhatsApp', 'info');
  }

  function renderGroup(g: WargaGroup, showAll = false) {
    const isExpanded = expandedId === g.warga_id;
    const belumEntries = g.entries.filter(e => !e.status_lunas).sort((a, b) => (a.tarikan?.nomor ?? 0) - (b.tarikan?.nomor ?? 0));
    const lunasEntries = g.entries.filter(e => e.status_lunas).sort((a, b) => (a.tarikan?.nomor ?? 0) - (b.tarikan?.nomor ?? 0));

    return (
      /* --di-l/--di-r ditaruh di SINI, bukan di ketiga kartu `list-inset` yang
         memakai renderGroup (Berganda / Daftar Talangan / Sudah Lunas):
         nilainya diturunkan dari geometri baris di bawah ini (px-4 = 16 +
         avatar w-9 = 36 + gap-3 = 10 → 62px = 3.875rem), jadi ia harus hidup
         bersama baris itu — kalau tidak, mengubah padding/avatar di sini
         diam-diam membuat tiga kartu di tempat lain jadi salah. Sebelumnya
         ketiganya memakai default 4.75rem (rumus daftar ber-avatar 44px di
         padding 20), jadi hairline mulai 14px setelah nama & berhenti 4px
         sebelum tepi kanan baris. */
      <div
        key={g.warga_id}
        className="rise [--di-l:4rem] [--di-r:1rem]"
      >
        {/* Group header */}
        {/* `items-start` juga di baris LUAR: tombol WA duduk di sini, di luar
            tombol barisnya. Waktu isi baris dipindah ke perataan atas tapi wadah
            ini masih `items-center`, WA tertinggal mengambang di tengah dan
            terpisah jauh dari chevron — dua kolom kanan yang tak lagi sejajar. */}
        <div className="baris-lentur flex items-start">
          <button
            onClick={() => setExpandedId(isExpanded ? null : g.warga_id)}
            aria-expanded={isExpanded}
            /* `items-start`, BUKAN `items-center`: nama di sini MELIPAT (dulu
               dibatasi `line-clamp-2`, kini tanpa batas — lihat komentar di
               elemen namanya) dan captionnya ikut melipat, jadi dgn perataan
               tengah avatar &
               nominal mengambang di tengah blok teks — dan seberapa jauh
               mengambangnya berubah-ubah mengikuti panjang nama (terukur: 8 /
               17 / 19 / 28px dari baris pertama nama, tergantung barisnya satu
               atau dua). Kini semuanya bertumpu pada baris PERTAMA nama, sama
               seperti baris mutasi Kas RT & kolom Rekap per Kategori. */
            className="baris-lentur [--ubin:3.05rem] flex-1 min-w-0 flex items-start gap-3 px-4 py-4 hover:bg-gray-50 dark:hover:bg-gray-800/60 active:bg-gray-50 dark:active:bg-gray-800/60 transition-colors text-left cursor-pointer"
          >
            {/* Avatar 36 (bukan 44) & padding 16 (bukan 20): baris ini menanggung
                blok shrink-0 avatar, chevron & tombol WA (nominal dulu juga,
                sebelum ia pindah ke baris kedua 30 Sep 2026). Audit 29 Jul:
                kolom nama tersisa 76px @390 / 46px @360 → nama DAN caption
                "N belum lunas" dua-duanya terpotong di semua lebar. */}
            <AvatarPeci nama={g.nama} ukuran={9} />
            <div className="flex-1 min-w-0">
              {/* TANPA batas baris — dan itu keputusan yang DIUKUR, bukan kelalaian.
                  Dulu `line-clamp-2`, dan `audit:jarak-teks` menangkapnya sbg
                  pelanggaran §1.4.12 (AA, WAJIB): saat pengguna memasang
                  line-height 1,5, nama yang muat 2 baris butuh 3 dan clamp
                  memotongnya. Terukur pada nama sungguhan "Bayu Wiyasanyata"
                  23px hilang; pada nama yang lebih panjang JAUH lebih parah —
                  109px @360px, empat sampai lima baris, sehingga warga bernama
                  panjang praktis tak punya nama di layar ini.

                  `data-ringkas` TIDAK boleh dipakai di sini. Penanda itu
                  menuntut teks utuhnya terbaca di TUJUANNYA, dan `g.nama` cuma
                  muncul sbg inisial AvatarPeci, di `aria-label` tombol WA (tak
                  terlihat mata), di teks pesan WhatsApp, dan di filter
                  pencarian — sedangkan baris yang DIPERLUAS hanya menampilkan
                  `Tarikan #N`. Tak ada jalan keluar, jadi memasangnya jadi
                  pintu belakang.

                  Ongkos melepas clamp diukur lebih dulu, dan asimetris: nama
                  PENDEK tidak tumbuh sama sekali (Δ 0px), hanya nama panjang
                  yang menambah baris (+22,5px untuk 16 karakter). Itu profil
                  yang sangat berbeda dari keterangan Kas RT, tempat melepas
                  clamp pernah DITOLAK karena 35 dari 36 baris membungkus >=3
                  baris (terburuk 288px untuk SATU transaksi). Nama warga
                  terbatas panjangnya; keterangan bebas tidak.

                  `break-words` menahan nama tanpa spasi agar tak meluber. */}
              <p className="text-pretty text-body font-semibold text-ink dark:text-gray-100 leading-snug break-words">{g.nama}</p>
              {g.countBelum > 0 ? (
                /* Nominal kelompok duduk DI SINI, rata kanan sebaris dgn
                   "N belum lunas" — di SEMUA lebar (30 Sep 2026). Dulu ia di
                   kanan atas (≥380px) atau baris ketiga (<380px). Di kanan atas
                   ia memakan ~85px di samping chevron & tombol WA, dan kolom
                   nama tinggal 102px @390 — lebar iPhone paling umum: 7 dari
                   23 nama terlipat dua baris, tinggi baris 73/93px berseling.
                   Di sini nama dapat kolom penuh (196px @390, 0 terlipat) dan
                   baris rata 75px; nominalnya tetap satu kolom rata kanan.

                   Di bawah 380px nominal tetap BARIS SENDIRI berukuran caption
                   (`max-[379px]:basis-full`), persis pola lama lebar itu: kolom
                   166px @360 tak memuat "2 belum lunas" 87px + "Rp100.000" 86px
                   + jarak 8px (terukur), jadi sebaris hanya membuatnya patah
                   tak menentu antar-baris — dan baris 96px, bukan 90px.
                   Tanpa `truncate` di keterangannya: di 360px frasanya pernah
                   terpotong jadi "2 belum lu…".

                   Cukup jumlahnya — "N× Rp50.000" mengulang nominal di
                   sebelahnya (dan membocorkannya saat mode sembunyi-angka). */
                <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-caption text-ink-faint dark:text-gray-400 mt-0.5 leading-snug">
                  <span>{g.countBelum} belum lunas</span>
                  {/* text-body, bukan text-amount: ini total kelompok (ringkasan),
                      nominal per talangan tampil di baris detail saat dibuka. */}
                  <span className="font-display text-body leading-snug max-[379px]:text-caption max-[379px]:leading-snug max-[379px]:basis-full font-semibold tabular-nums text-warn dark:text-amber-400 whitespace-nowrap">
                    {maskRp(formatRupiahPlain(g.totalBelum), hidden, 4)}
                  </span>
                </p>
              ) : (
                /* Di bagian "Sudah Lunas" kata "Lunas semua" hijau di bawah tiap
                   nama cuma mengulang judul bagiannya (35×). Kini sub-baris
                   membawa INFO: berapa talangan yang pernah ia lunasi, netral
                   (5 Okt 2026, varian B dipilih user). */
                <p className="text-caption angka-prosa text-ink-faint dark:text-gray-400 font-medium mt-0.5">{g.entries.length} talangan · lunas</p>
              )}
            </div>
            {/* TENGAH baris (25 Des 2026), bersama tombol WA di luar. Dulu keduanya
                menempel ke baris nama; sejak nominal pindah ke baris kedua, chevron
                menggantung sendirian di kanan-atas nominal — tangga kecil yang
                berulang di tiap baris. */}
            <ChevronDown className={`w-4 h-4 self-center shrink-0 text-gray-400 transition-transform duration-ketuk ${isExpanded ? 'rotate-180' : ''}`} />
          </button>
          {isBendahara && g.countBelum > 0 && (
            <button
              onClick={() => ingatkan(g)}
              title="Ingatkan via WhatsApp"
              aria-label={`Ingatkan ${g.nama} via WhatsApp`}
              className="press shrink-0 w-11 h-11 self-center mr-2 inline-flex items-center justify-center rounded-xl text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Detail entries */}
        {isExpanded && (
          <div className="reveal border-t border-line dark:border-gray-800 list-inset [--di-l:3.75rem] [--di-r:1rem]">
            {(showAll ? [...belumEntries, ...lunasEntries] : belumEntries).map(t => (
              <div key={t.id} className="baris-lentur [--ubin:2.8rem] flex items-center gap-2 px-4 py-3">
                <div className={`icon-tile w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-caption font-bold ${
                  t.status_lunas
                    ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-100 dark:bg-amber-900/30 text-warn dark:text-amber-300'
                }`}>
                  #{t.tarikan?.nomor}
                </div>
                {/* Satu baris: TANGGAL tarikannya, bukan "Tarikan #N" (26 Sep 2026).
                    Ubin di kirinya sudah memuat nomornya, dan di bendahara
                    ≤390px kolom ini cuma ~64px (Rp + Bayar + Hapus di kanan):
                    judul lama terpotong jadi "Tarikan …" — kata yang MENGULANG
                    ubin, sementara nomornya sendiri hilang. Tanggal ("28 Agu")
                    muat, dan ia satu-satunya fakta baris ini yang belum
                    dinyatakan di tempat lain.

                    Nominal DI BAWAH tanggal untuk bendahara (25 Des 2026), karena
                    ternyata tanggalnya TIDAK muat: @360 "31 Okt" jadi "31 …" (4
                    dari 5 baris), dan di baris lunas — yang membawa LUNAS +
                    Batalkan — kolomnya 0px, tanggal hilang di SEMUA lebar & baris
                    meluber di ≤360px. Baris belum lunas cukup bertumpuk <380px;
                    warga tak punya tombol, jadi tetap sebaris. */}
                <div className={`flex-1 min-w-0 flex flex-wrap gap-x-2 ${
                  !isBendahara ? 'items-center justify-between'
                    : t.status_lunas ? 'flex-col'
                    : 'items-center justify-between max-[379px]:flex-col max-[379px]:flex-nowrap max-[379px]:items-start'
                }`}>
                  <p className="text-body font-semibold text-ink dark:text-gray-100 whitespace-nowrap">
                    {t.tarikan?.tanggal ? formatTanggalShort(t.tarikan.tanggal) : '—'}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-caption font-display font-semibold tabular-nums text-ink-sub dark:text-gray-300 whitespace-nowrap">{maskRp(formatRupiahPlain(t.nominal), hidden, 4)}</span>
                    {t.status_lunas && (
                      <Tag tone="success">LUNAS</Tag>
                    )}
                  </div>
                </div>
                {isBendahara && !t.status_lunas && (
                  <button
                    onClick={() => handleBayarClick(t)}
                    disabled={processingId === t.id}
                    /* Bernama per-item (kanon "Proses tarikan #N"): satu warga bisa
                       punya 3 baris "Bayar" dalam satu lipatan. */
                    aria-label={processingId === t.id ? undefined : `${confirmId === t.id ? 'Yakin? ' : ''}Bayar talangan tarikan #${t.tarikan?.nomor ?? ''}`}
                    className={`inline-flex items-center justify-center gap-1 min-h-[44px] px-4 text-caption shrink-0 whitespace-nowrap ${
                      /* Lembut selagi berderet (satu warga bisa 5 baris), PENUH
                         begitu ia bertanya "Yakin?": yang pekat cuma yang
                         sedang menunggu jawaban. */
                      confirmId === t.id || processingId === t.id ? 'btn-brand' : 'btn-lembut'
                    }`}
                  >
                    {processingId === t.id ? (
                      <><RefreshCw className="w-3 h-3 animate-spin" />Memproses…</>
                    ) : confirmId === t.id ? 'Yakin?' : 'Bayar'}
                  </button>
                )}
                {isBendahara && t.status_lunas && (
                  <button
                    onClick={() => handleBatalClick(t)}
                    disabled={processingId === t.id}
                    aria-label={processingId === t.id ? undefined : `Batalkan pelunasan talangan tarikan #${t.tarikan?.nomor ?? ''}`}
                    className="inline-flex items-center justify-center gap-1 min-h-[44px] px-4 rounded-xl text-caption font-semibold active:scale-[0.97] active:opacity-90 transition duration-ketuk disabled:opacity-70 shrink-0 whitespace-nowrap bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
                  >
                    {processingId === t.id ? (
                      <><RefreshCw className="w-3 h-3 animate-spin" />Memproses…</>
                    ) : 'Batalkan'}
                  </button>
                )}
                {isBendahara && (
                  <button
                    onClick={() => handleHapusClick(t)}
                    disabled={processingId === t.id}
                    title="Hapus data talangan"
                    aria-label={`Hapus data talangan tarikan #${t.tarikan?.nomor ?? ''}`}
                    className="press inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3 rounded-lg text-micro font-bold transition-colors disabled:opacity-70 shrink-0 text-gray-500 dark:text-gray-400 hover:text-rose-500 hover:bg-rose-50 active:bg-rose-50 dark:hover:bg-rose-900/20 dark:active:bg-rose-900/20"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-2">
      {/* Kepala halaman = PageHeader bersama (30 Jul). Dulu halaman ini cuma
          menampilkan baris "← Kembali" TANPA nama halaman — warga yang masuk
          lewat pintasan Beranda mendarat di layar tanpa identitas. Panah kembali
          tetap hanya muncul di mode warga (bendahara membukanya sbg tab). */}
      <PageHeader
        title="Talangan"
        subtitle={perTanggal}
        onBack={onBack}
        /* InfoTip istilah pindah ke sini dari label hero: dua tooltip berisi
           kalimat yang SAMA di satu layar itu pengulangan, dan tempatnya yang
           benar adalah di sebelah nama halamannya. */
        info={
          <InfoTip label="Talangan">
            Dana yang ditalangi bendahara dari Kas Hadiran untuk anggota yang tidak hadir di tarikan. Harus dilunasi sebelum tarikan berikutnya.
          </InfoTip>
        }
        /* Satu-satunya tab yang dulu tak punya tombol muat ulang (27 Des 2026). */
        actions={
          <button onClick={() => load()} aria-label="Muat ulang" className="press -mr-4 w-11 h-11 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
            <RefreshCw className={`w-4 h-4 text-gray-500 dark:text-gray-400 ${loading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      {/* Header card — di dalam CrossFade: sebelum data siap, totalBelumLunas=0
          membuat kartu "Semua Talangan Lunas" berkedip (pesan SALAH saat loading).
          Guard error && list kosong: load pertama tanpa cache yang GAGAL juga
          bikin totalBelumLunas=0 → tanpa guard, hero mengklaim "Semua Talangan
          Lunas" padahal data tak termuat (ErrorState tampil di bawah). */}
      {!(error && list.length === 0) && (
      <CrossFade
        loading={loading}
        skeleton={
          /* Skeleton BERBENTUK hero (eyebrow + mata + nominal + dua chip stat),
             seragam pola KasHadiran — bukan blok abu polos. Permukaan & padding
             ikut hero yang sedang dimuat (`hero-emerald`, p-6 spt HeroSaldo),
             bukan kartu putih p-5. Tinggi tetap via HERO_MIN_H. */
          <div style={{ height: HERO_MIN_H, boxShadow: 'var(--hero-shadow)' }} className="relative overflow-hidden rounded-3xl hero-emerald px-5 py-6">
            <div className="flex items-center justify-between">
              <div className="skeleton skeleton-hero h-3 w-44 rounded-full" />
              <div className="skeleton skeleton-hero h-9 w-9 rounded-full" />
            </div>
            <div className="skeleton skeleton-hero mt-3 h-8 w-1/2 rounded-xl" />
            {/* Kaki kolom bergaris — cermin HeroStats; garis ikut hero. */}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-5">
              <div className="skeleton skeleton-hero h-8 rounded-xl" />
              <div className="skeleton skeleton-hero h-8 rounded-xl" />
            </div>
          </div>
        }
      >
      {totalBelumLunas > 0 ? (
        /* Anatomi hero = komponen bersama HeroSaldo (30 Jul). Dua panel bg-black/10
           diganti kaki kolom bergaris (HeroStats), bentuk yang sama dgn Beranda &
           Kas RT. "Rp750.000" TANPA spasi — halaman ini satu-satunya yang dulu
           menulis `Rp ` berspasi, dan justru di nominal sebesar hero. */
        <HeroSaldo
          icon={ArrowLeftRight}
          label="Total Talangan Belum Lunas"
          minHeight={HERO_MIN_H}
          measure={`Rp${totalBelumLunas.toLocaleString('id-ID')}`}
          amount={maskRp(`Rp${animatedTotal.toLocaleString('id-ID')}`, hidden, 7)}
          actions={
            <HeroAction
              icon={hidden ? EyeOff : Eye}
              label={hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
              onClick={() => { haptic(); toggleHideAmount(); }}
            />
          }
          stats={[
            { icon: AlertTriangle, label: 'Belum Lunas', value: `${countBelum} talangan` },
            { icon: CheckCircle2, label: 'Sudah Lunas', value: `${countLunas} talangan` },
          ]}
        />
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-5 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
          <p className="text-body font-semibold text-ink-sub dark:text-gray-300">Semua Talangan Lunas</p>
          <p className="text-caption text-ink-faint dark:text-gray-400">{countLunas} talangan tercatat</p>
        </div>
      )}
      </CrossFade>
      )}

      {/* Cari + saring + urutkan ikut gerbang gagal-total hero di atas (29 Sep
          2026). Saat muat gagal ketiganya tak punya apa pun untuk disaring —
          lima kontrol yang bisa diketuk tanpa hasil, berdiri di atas "Gagal
          memuat data". Kas Hadiran & Kas RT sudah menyembunyikan saringannya
          di keadaan yang sama; halaman ini satu-satunya tab yang tidak. */}
      {!(error && list.length === 0) && (
      <div className="space-y-3">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          name="cari-talangan"
          autoComplete="off"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Cari nama warga…"
          aria-label="Cari nama warga"
          inputMode="search"
          enterKeyHint="search"
          className="field-search pr-11"
        />
        {search && (
          <ClearButton onClick={() => setSearch('')} />
        )}
      </div>

      {/* Filter status (semua/belum/lunas) + sort */}
      <FilterChips
        options={[
          { id: 'semua', label: 'Semua' },
          { id: 'belum', label: 'Belum Lunas' },
          { id: 'lunas', label: 'Lunas' },
        ] as const}
        value={statusFilter}
        onChange={setStatusFilter}
        /* Popover, bukan tombol siklus (26 Sep 2026): di 390px tombol urutan
           tak muat sebaris dgn ketiga chip, dan `FilterChips` hanya boleh
           meringkasnya jadi ikon kalau keadaannya tetap terbaca di popover —
           siklus berikon-saja menyembunyikan urutan yang sedang berlaku. */
        sort={{
          value: talSort,
          options: [
            { id: 'tunggakan', label: 'Tunggakan' },
            { id: 'nama', label: 'Nama' },
          ] as const,
          onChange: setTalSort,
        }}
      />
      </div>
      )}

      <CrossFade loading={loading} skeleton={(
        /* Geometri WAJIB sama dgn baris asli di renderGroup (px-4, avatar w-9,
           gap-3, --di-l 3.875rem). Versi lama memakai px-5/w-11/gap-3 →
           begitu data datang, avatar mengecil 8px dan tiap hairline bergeser
           14px ke kiri: daftar "melompat" tepat di detik pertama warga
           melihatnya.

           Baris JUDUL SEKSI ikut diwakili (30 Sep 2026): tiap seksi daftar asli
           (Tunggakan Berganda / Daftar Talangan / Sudah Lunas) dibuka
           SectionTitle, jadi blok pertama sesudah chip SELALU judul, apa pun
           datanya. Tanpa wakilnya kartu kerangka duduk di tempat judul dan
           daftar turun 36px saat data datang (597 → 633 @390px) — tak
           terlihat `audit:lompat` karena CrossFade menukar dua elemen berbeda.
           Tingginya lahir dari kotak baris `text-subtitle` + `mb-3`, sama dgn
           SectionTitle. */
        <div>
          <div className="mb-3 text-subtitle">
            <span className="inline-block h-4 w-44 align-middle rounded-lg skeleton" />
          </div>
          <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden list-inset [--di-l:4rem] [--di-r:1rem]">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-4">
                <div className="w-9 h-9 rounded-xl skeleton shrink-0" />
                {/* Nominal di baris KEDUA, rata kanan — sama dgn baris asli sejak
                    30 Sep 2026 (dulu kerangka ini memesan kolom nominal di kanan). */}
                <div className="flex-1 space-y-2">
                  <div className="h-4 skeleton rounded-lg w-2/3" />
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-3 skeleton rounded-lg w-1/3" />
                    <div className="h-4 w-20 skeleton rounded-lg" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}>
        {error ? (
        <ErrorState onRetry={() => load()} retrying={loading} />
        ) : (
        <>
          {/* Berganda warning */}
          {showBelum && berganda.length > 0 && (
            <div>
              <SectionTitle tone="warn" count={berganda.length}>
                <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                Tunggakan Berganda
              </SectionTitle>
              <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden list-inset">
                {berganda.map((g) => renderGroup(g))}
              </div>
            </div>
          )}

          {/* Single belum lunas */}
          {showBelum && single.length > 0 && (
            <div>
              <SectionTitle className="mt-6" count={single.length}>Daftar Talangan</SectionTitle>
              <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden list-inset">
                {single.map((g) => renderGroup(g))}
              </div>
            </div>
          )}

          {/* Lunas */}
          {showLunas && lunas.length > 0 && (
            <div>
              <SectionTitle className="mt-6" tone="muted" count={lunas.length}>Sudah Lunas</SectionTitle>
              <div ref={lunasRef} className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift overflow-hidden list-inset">
                {lunasTampil.map((g) => renderGroup(g, true))}
                {lunasDilipat && (
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      setLunasTerbuka(true);
                      /* Tombol ini lenyap begitu ditekan — fokus dipindah ke baris
                         PERTAMA yang baru muncul, bukan jatuh ke <body>. */
                      requestAnimationFrame(() => lunasRef.current?.children[LUNAS_PRATINJAU]?.querySelector<HTMLElement>('button')?.focus());
                    }}
                    className="press w-full min-h-[48px] flex items-center justify-center gap-1 text-body font-semibold text-brand-link dark:text-brand-linkDark hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors"
                  >
                    Tampilkan {lunas.length - LUNAS_PRATINJAU} lainnya
                    <ChevronDown className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Nama keadaan "yang dicari tak ada" = `Tidak ada hasil` di SELURUH app
              (Kas RT, Kas Hadiran, Kelola Anggota, Riwayat, Jadwal warga).
              Layar ini dulu satu-satunya yang menyebutnya "Data tidak ditemukan"
              dgn subjudul "Silakan periksa kembali kata kunci atau ejaan nama
              warga." — register yang lebih formal & panjang daripada mana pun,
              untuk keadaan yang PERSIS sama. Dihitung sebelum diseragamkan:
              `Tidak ada hasil` 5 pemakaian, `Tidak ditemukan` 1, `Data tidak
              ditemukan` 1 — jadi yang dipakai anak tangga yang sudah ada, bukan
              yang paling enak dibaca sendirian.
              Cabang FILTER sengaja TIDAK disamakan: "Belum ada talangan yang
              lunas" menyebut bendanya & keadaannya, dan itu memang keterangan
              yang berbeda dari pencarian yang meleset. */}
          {visibleCount === 0 && (
            <EmptyState
              icon={search ? Search : CheckCircle2}
              title={kosongJudul}
              subtitle={kosongSub}
              action={search || statusFilter !== 'semua'
                ? { label: 'Reset filter', icon: RotateCcw, onClick: () => { setSearch(''); setStatusFilter('semua'); } }
                : undefined}
            />
          )}
        </>
        )}
      </CrossFade>

      <ConfirmDestruktif
        open={!!batalRow}
        title="Batalkan pelunasan talangan?"
        description={<>
          Talangan Tarikan #{batalRow?.tarikan?.nomor} senilai <b className="font-display tabular-nums">{formatRupiahPlain(batalRow?.nominal ?? 0)}</b> kembali
          jadi <b>belum lunas</b> dan catatan kas masuknya dihapus. Bisa ditandai lunas lagi kapan saja.
        </>}
        confirmLabel="Batalkan"
        loadingLabel="Membatalkan…"
        icon={RotateCcw}
        loading={!!batalRow && processingId === batalRow.id}
        onClose={() => setBatalRow(null)}
        onConfirm={() => { if (batalRow) batalkanBayar(batalRow); }}
      />

      <ConfirmDestruktif
        open={!!hapusRow}
        title="Hapus data talangan?"
        description={<>
          Talangan Tarikan #{hapusRow?.tarikan?.nomor} senilai <b className="font-display tabular-nums">{formatRupiahPlain(hapusRow?.nominal ?? 0)}</b> dihapus
          beserta catatan kas pembayarannya. Ada jeda 5 detik untuk mengurungkan lewat tombol Urungkan di notifikasi.
        </>}
        confirmLabel="Hapus"
        loadingLabel="Menghapus…"
        icon={Trash2}
        onClose={() => setHapusRow(null)}
        onConfirm={() => { if (hapusRow) hapusTalangan(hapusRow); }}
      />
    </div>
  );
}
