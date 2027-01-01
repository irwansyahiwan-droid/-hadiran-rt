import { useSaving, useAksiBerat, useKembaliDariLatar } from '../lib/hooks';
import { tandaiBasi, tandaiSegar } from '../lib/basi';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Calendar, Check, CheckCircle2, Coins, Lock, MoreVertical, Pencil, Plus,
  Play, RefreshCw, RotateCcw, Search, UserCheck, X, AlertTriangle, MessageCircle, FileText, Share2, Loader2 } from 'lucide-react';
import AvatarPeci from '../components/AvatarPeci';
import ClearButton from '../components/ClearButton';
import EmptyState from '../components/EmptyState';
import { useUmumkanHasil } from '../hooks/useUmumkanHasil';
import ErrorState from '../components/ErrorState';
import FilterChips from '../components/FilterChips';
import StatRow from '../components/StatRow';
import LabelKelompok from '../components/LabelKelompok';
import KepalaBulan from '../components/KepalaBulan';
import { kelompokBulan, kelompokJadwal } from '../lib/kelompokJadwal';
import { HeroStats } from '../components/HeroSaldo';
import SectionTitle from '../components/SectionTitle';
import Tag from '../components/Tag';
import SuccessOverlay from '../components/SuccessOverlay';
import ConfirmDestruktif from '../components/ConfirmDestruktif';
import CrossFade from '../components/CrossFade';
import PageHeader from '../components/layout/PageHeader';
import TombolBuat from '../components/layout/TombolBuat';
import { supabase } from '../lib/supabase';
import { useAuthContext } from '../context/AuthContext';
import { formatTanggal, formatRupiahPlain, haptic, labelHariTarikan, namaSohibul, selisihHari, tanggalHariIni, SOHIBUL_KOSONG } from '../lib/utils';
import LabelHari from '../components/LabelHari';
import { ringkasAbsensi } from '../lib/absensiHitung';
import { simpanTarikanSelesai } from '../lib/simpanTarikan';
import SiapkanTarikanPenutup from '../components/SiapkanTarikanPenutup';
import { aktifPadaTarikan, jumlahPembayarTersimpan, perluPenutup, pesertaTercatat, pesertaTerkunci } from '../lib/pesertaTarikan';
import { fetchAbsensiTersimpan } from '../lib/absensiTersimpan';
import { hitungUlangNomorJadwal } from '../lib/jadwalNomor';
import { openWa, pesanTarikan } from '../lib/waReminder';
import { useBackDismiss } from '../hooks/useBackDismiss';
import { useScrollHide } from '../hooks/useScrollDirection';
import { useJagaIsian } from '../hooks/useJagaIsian';
import { useGalatKolom } from '../hooks/useGalatKolom';
import GalatKolom from '../components/GalatKolom';
import { bentrokSohibul, bentrokTanggal, tanggalBawaanBerikut } from '../lib/bentrokJadwal';

/* Lantai tinggi hero (px) — pola HERO_MIN_H KasHadiran/KasRT/Talangan/JadwalWarga.
   WAJIB diukur ulang tiap anatomi hero berubah: ia menahan tinggi saat isinya
   belum datang, dan lantai yang meleset justru MELAHIRKAN geseran yang hendak
   dicegahnya (lihat `audit:lompat`). Diukur pada build nyata: 193px @390,
   192px @360, 214px @320 (judul melipat). Dipakai 192 — tinggi TERKECIL yang
   benar-benar terjadi, bukan jumlah di atas kertas; nilai di bawah itu tak
   pernah jadi lantai sama sekali. */
/* Diukur ulang 3 Sep 2026 sesudah `audit:lompat` dapat vonis PIKSEL: lantai ini
   192px sementara hero SETTLE di 217/192/193/194px (320/360/390/430) —
   kerangka lebih PENDEK dari isi yang menggantikannya, jadi tiap muat mendorong
   seluruh halaman turun. Skor CLS-nya cuma 0,002 @390 — cacatnya di 320px, jauh di bawah 0,1, jadi ia lolos
   berbulan-bulan sampai sapuan berhenti menilai peristiwa lewat agregat.
   Nilainya = settle TERTINGGI, bukan rata-rata: `min-height` itu LANTAI, jadi
   angka tertinggi membuat hero sama tinggi di semua lebar DAN kerangka persis
   setinggi isinya. Tinggi hero yang berbeda-beda antar-lebar memang bukan
   keuntungan yang hilang. WAJIB diukur ulang tiap anatomi hero berubah. */
const HERO_MIN_H = 276;
import { useDialog } from '../hooks/useDialog';
import { useDragDismiss } from '../hooks/useDragDismiss';
import { showToast, showUndo } from '../lib/toast';
import { getPageCache, setPageCache } from '../lib/pageCache';
import type { AbsensiStatus, Tarikan, Warga } from '../lib/types';
import MetaPisah from '../components/MetaPisah';

/* Kalimat layar kosong daftar editor Absensi — SATU sumber untuk `EmptyState`
   dan pengumuman pembaca layar `useUmumkanHasil`. Kanon Jadwal warga. */
const KOSONG_CARI = ['Tidak ada hasil', 'Coba kata kunci lain.'] as const;

type AbsensiMap = Record<string, AbsensiStatus>;
type AbsensiFilter = 'semua' | 'hadir' | 'titip' | 'belum';

// Tap memutar status: tidak hadir → hadir → titip → tidak hadir.
// (Awal semua 'tidak_hadir', jadi tap pertama = Hadir.)
const NEXT_STATUS: Record<AbsensiStatus, AbsensiStatus> = {
  tidak_hadir: 'hadir',
  hadir: 'titip',
  titip: 'tidak_hadir',
};

// Bahasa visual per status di daftar hadir.
const STATUS_UI: Record<AbsensiStatus, { label: string; text: string; hover: string }> = {
  hadir: {
    label: 'Hadir',
    text: 'text-emerald-700 dark:text-emerald-400',
    hover: 'hover:bg-emerald-50/50 dark:hover:bg-emerald-900/15',
  },
  titip: {
    label: 'Titip · iuran masuk',
    text: 'text-blue-700 dark:text-blue-400',
    hover: 'hover:bg-blue-50/50 dark:hover:bg-blue-900/15',
  },
  tidak_hadir: {
    label: 'Tidak hadir → Talangan',
    text: 'text-neg dark:text-rose-400',
    hover: 'hover:bg-rose-50/30 dark:hover:bg-rose-900/15',
  },
};

/* (formatKompak DIHAPUS 5 Agu 2026 — satu-satunya pemakainya adalah strip
   statistik absensi, dan nominalnya kini tampil eksak di baris sendiri.
   Jangan dihidupkan lagi untuk "menghemat tempat": menyingkat uang menukar
   ketepatan dengan ruang, dan di app kas ketepatan yang menang. Kalau sempit,
   ubah TATA LETAKNYA — jangan angkanya.) */

// ── Absensi View ────────────────────────────────────────────

interface AbsensiResult {
  tarikanNomor: number;
  hadirCount: number;
  titipCount: number; // tidak hadir tapi iuran masuk (tidak kena talangan)
  tidakCount: number; // = jumlah yang kena talangan
  kasTotal: number;
  talanganTotal: number;
  sohibulBaitTerima: number;
  tidakHadirNama: string[]; // nama pembayar yg tidak hadir & TIDAK titip (= kena talangan) — utk kontrol cek-fisik
}

interface AbsensiViewProps {
  tarikan: Tarikan;
  wargaList: Warga[];
  onBack: () => void;
  onSaved: (result: AbsensiResult) => void;
  onCancelled: () => void;
}

function AbsensiView({ tarikan, wargaList, onBack, onSaved, onCancelled }: AbsensiViewProps) {
  const [map, setMap] = useState<AbsensiMap>({});
  const [filter, setFilter] = useState<AbsensiFilter>('semua');
  const [search, setSearch] = useState('');
  const [saving, setSaving, sedangSimpan] = useSaving();
  const [cancelling, setCancelling, sedangBatalkan] = useSaving();
  const [confirmCancel, setConfirmCancel] = useState(false);
  /* Simpan dgn NOL hadir & NOL titip ditanya dulu (20 Okt 2026, kata disetujui
     user). Tarikan baru dibuka dgn SEMUA anggota 'tidak_hadir', dan tombol
     simpannya melayang di zona jempol: satu sentuhan sebelum menandai siapa pun
     mencatat talangan ke seluruh anggota (69 × Rp50.000) di 4 tabel. Jalur
     gagal-muat di bawah sudah dijaga dari akibat yang SAMA; jalur normal belum. */
  const [tanyaKosong, setTanyaKosong] = useState(false);
  const [tanyaTanggal, setTanyaTanggal] = useState(false);
  const navMenyingkir = useScrollHide({ threshold: 80 });
  const [loadingAbsensi, setLoadingAbsensi] = useState(true);
  const [absensiError, setAbsensiError] = useState(false);
  const [arsipTidakLengkap, setArsipTidakLengkap] = useState(false);
  const [muatUlang, setMuatUlang] = useState(0);
  /* Potret tandaan SAAT DIMUAT — pembanding penjaga isian. Taruhan tertinggi
     di app: Back HP di tengah menandai puluhan anggota dulu membuang semuanya
     tanpa tanya. `null` selama memuat/gagal = belum ada yang bisa hilang. */
  const [mapAwal, setMapAwal] = useState<AbsensiMap | null>(null);
  const berubah = mapAwal !== null && Object.keys(map).some((id) => map[id] !== mapAwal[id]);
  const jaga = useJagaIsian(berubah, onBack);
  useBackDismiss(jaga.backAktif, jaga.mintaTutup); // tombol Back HP keluar dari editor absensi

  useEffect(() => {
    async function loadExisting() {
      const sohibulId = tarikan.sohibul_bait_id ?? '';
      if (tarikan.status === 'selesai') {
        // Riwayat memakai daftar tersimpan agar anggota baru atau nonaktif tidak mengubah hitungannya.
        let tersimpan: Record<string, AbsensiStatus>;
        try {
          tersimpan = await fetchAbsensiTersimpan(tarikan.id);
          tandaiSegar();   // penyegaran berhasil → strip basi hilang
        } catch {
          setAbsensiError(true);
          setLoadingAbsensi(false);
          return;
        }
        const init: AbsensiMap = { ...tersimpan };
        const jumlahTercatat = Object.keys(tersimpan).filter((id) => id !== sohibulId).length;
        const jumlahDikenal = pesertaTercatat(wargaList, tarikan.sohibul_bait_id, tersimpan)
          .filter((w) => w.id !== sohibulId).length;
        if (!jumlahTercatat || jumlahDikenal !== jumlahTercatat || jumlahTercatat !== jumlahPembayarTersimpan(tarikan)) {
          setArsipTidakLengkap(true);
          setLoadingAbsensi(false);
          return;
        }
        // Sohibul Bait penerima → selalu 'hadir' (di luar akuntansi talangan).
        if (sohibulId) init[sohibulId] = 'hadir';
        setAbsensiError(false);
        setMap(init);
        setMapAwal(init);
      } else {
        const init: AbsensiMap = {};
        wargaList.forEach(w => { init[w.id] = 'tidak_hadir'; });
        if (sohibulId) init[sohibulId] = 'hadir';
        setMap(init);
        setMapAwal(init);
      }
      setLoadingAbsensi(false);
    }
    loadExisting();
  }, [tarikan, wargaList, muatUlang]);

  function cobaMuatAbsensi() {
    setAbsensiError(false);
    setLoadingAbsensi(true);
    setMuatUlang((n) => n + 1);
  }

  // Pembayar = semua anggota KECUALI Sohibul Bait (Sohibul tidak bayar).
  const sohibulId = tarikan.sohibul_bait_id ?? '';
  const peserta = useMemo(
    () => tarikan.status === 'selesai' ? pesertaTercatat(wargaList, tarikan.sohibul_bait_id, mapAwal ?? {}) : wargaList,
    [tarikan, wargaList, mapAwal],
  );
  const sohibulWarga = peserta.find((w) => w.id === sohibulId);
  // Daftar yang bisa di-absen = pembayar saja; Sohibul Bait dipajang terpisah.
  const pembayarList = useMemo(() => peserta.filter(w => w.id !== sohibulId), [peserta, sohibulId]);
  // Ringkasan kehadiran & talangan dari satu sumber teruji (absensiHitung.test.ts).
  const { hadirCount, titipCount, tidakCount, talanganTotal } = ringkasAbsensi(peserta, map, sohibulId);

  // Bulk action hanya menyentuh pembayar; status Sohibul Bait dikunci 'hadir'.
  // Menimpa tandaan ~79 baris sekali tap → selalu tawarkan "Urungkan" (salah
  // tap Reset di tengah mengabsen = kerja menandai ulang dari nol tanpa ini).
  function setAll(status: AbsensiStatus) {
    haptic();
    const before = map; // snapshot utk undo
    setMap(prev => {
      const next: AbsensiMap = { ...prev };
      pembayarList.forEach(w => { next[w.id] = status; });
      if (sohibulId) next[sohibulId] = 'hadir';
      return next;
    });
    const pesan =
      status === 'hadir' ? 'Semua ditandai hadir'
      : status === 'titip' ? 'Semua ditandai titip'
      : 'Tandaan direset';
    showUndo(pesan, () => {}, { onUndo: () => setMap(before) });
  }

  function toggle(id: string) {
    setMap(prev => ({ ...prev, [id]: NEXT_STATUS[prev[id] ?? 'tidak_hadir'] }));
  }

  const filtered = useMemo(() => {
    let list = pembayarList;
    if (search) list = list.filter(w => w.nama.toLowerCase().includes(search.toLowerCase()));
    if (filter === 'hadir')  list = list.filter(w => map[w.id] === 'hadir');
    if (filter === 'titip')  list = list.filter(w => map[w.id] === 'titip');
    if (filter === 'belum')  list = list.filter(w => map[w.id] === 'tidak_hadir');
    return list;
  }, [pembayarList, search, filter, map]);
  /* Pemicu = kata kunci & chip saja. Mengetuk status seorang anggota ikut
     mengubah `filtered` (lewat `map`), tapi itu bukan pencarian — tombolnya
     sendiri sudah membacakan status barunya lewat aria-label. */
  useUmumkanHasil(filtered.length, 'anggota', [search, filter], KOSONG_CARI.join('. '));

  /* Dua pertanyaan sebelum menyimpan, berurutan: tanggalnya belum tiba (27 Des
     2026 — tarikan Juni 2027 dulu bisa disimpan sekarang tanpa satu tanya pun),
     lalu belum ada yang ditandai hadir. */
  function cekKosongLaluSimpan() {
    if (hadirCount === 0 && titipCount === 0) setTanyaKosong(true);
    else simpan();
  }

  async function simpan() {
    if (sedangSimpan()) return;               // latch sinkron — lihat useSaving()
    setSaving(true);
    try {
      // Pastikan roster yang ditandai masih berlaku sebelum menulis tarikan reguler baru.
      if (tarikan.status !== 'selesai' && !tarikan.penutup) {
        const [jadwal, anggota] = await Promise.all([
          supabase.from('tarikan').select('*, sohibul_bait:warga!sohibul_bait_id(*)').eq('id', tarikan.id).single(),
          supabase.from('warga').select('*'),
        ]);
        if (jadwal.error || anggota.error) throw jadwal.error ?? anggota.error;
        const terbaru = jadwal.data as unknown as Tarikan;
        const idsTerbaru = new Set(pesertaTerkunci(terbaru, (anggota.data as Warga[]) ?? []).map((w) => w.id));
        if (terbaru.penutup || perluPenutup(terbaru) || terbaru.status !== tarikan.status
          || terbaru.sohibul_bait_id !== tarikan.sohibul_bait_id || terbaru.tanggal !== tarikan.tanggal
          || peserta.length !== idsTerbaru.size || peserta.some((w) => !idsTerbaru.has(w.id))) {
          throw new Error('Jadwal atau peserta berubah. Kembali dan buka lagi sebelum menyimpan.');
        }
      }
      onSaved(await simpanTarikanSelesai(tarikan, peserta, map, sohibulId));
    } catch (error) {
      // Penyimpanan gagal (mis. koneksi putus) → JANGAN diam: beri tahu & tahan
      // di layar absensi supaya bendahara bisa tekan "Simpan & Hitung" lagi.
      // Kartu rincian hanya muncul kalau onSaved() benar-benar tercapai.
      showToast(error instanceof Error ? error.message : 'Gagal menyimpan & menghitung. Cek koneksi lalu tekan lagi.', 'error');
    } finally {
      setSaving(false);
    }
  }

  // Batalkan hasil "Simpan & Hitung" — kembalikan tarikan ke status terjadwal
  // dan hapus SEMUA data turunannya (absensi, talangan, transaksi kas tarikan
  // ini). Lewat RPC atomik: server mengarsipkan snapshot pemulihan (absensi +
  // talangan + nama warga) ke audit_log DULU, baru menghapus — satu transaksi,
  // koneksi putus di tengah tak meninggalkan data setengah terhapus.
  async function batalkan() {
    /* Jalur MERUSAK — penjaga sinkronnya justru paling penting di sini: ketukan
       ganda mengirim `batalkan_tarikan` dua kali, dan tiap panggilan menulis
       snapshot pemulihan ke audit_log. */
    if (sedangBatalkan()) return;
    setCancelling(true);
    try {
      const { error } = await supabase.rpc('batalkan_tarikan', {
        p_tarikan_id: tarikan.id,
        p_hapus: false,
      });
      if (error) throw error;
      onCancelled();
    } catch {
      showToast('Gagal membatalkan. Cek koneksi lalu coba lagi — tidak ada data yang terhapus.', 'error');
    } finally {
      setCancelling(false);
    }
  }

  function handleBatalkanClick() {
    haptic(8);
    setConfirmCancel(true); // buka dialog pengaman (wajib ketik nomor tarikan)
  }

  // Absensi tarikan selesai gagal dibaca → JANGAN tampilkan editor. Peta kosong
  // di layar ini terlihat sah ("semua tidak hadir") dan bisa disimpan.
  if (absensiError || arsipTidakLengkap) {
    return (
      <div className="space-y-6 pb-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => { haptic(); jaga.mintaTutup(); }}
            aria-label="Kembali"
            className="press w-9 h-9 rounded-xl border border-line dark:border-gray-800/60 flex items-center justify-center shrink-0"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
          </button>
          <h2 className="text-subtitle font-display font-bold text-ink dark:text-gray-100">
            Absensi Tarikan #{tarikan.nomor}
          </h2>
        </div>
        {arsipTidakLengkap
          ? <p role="status" className="text-body text-ink-sub">Daftar pembayar arsip belum lengkap. Lihat catatan yang tersedia di Kas Hadiran. Hitung ulang dikunci agar catatan lama terjaga.</p>
          : <ErrorState onRetry={cobaMuatAbsensi} retrying={loadingAbsensi} />}
      </div>
    );
  }

  if (loadingAbsensi) {
    return (
      /* Kerangka mencermin susunan asli (25 Des 2026): yang lama 4 kartu + 3 kotak
         filter, padahal layarnya SATU kartu 3 kolom berkaki lalu judul · aksi
         massal · chip · kolom cari. */
      <div className="space-y-4 pb-2">
        {/* Back header */}
        <div className="flex items-center gap-1 h-11">
          <div className="w-11 -ml-2 flex justify-center shrink-0"><div className="skeleton w-5 h-5 rounded-full" /></div>
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-44 rounded-full" />
            <div className="skeleton h-2.5 w-28 rounded-full" />
          </div>
        </div>
        <div className="skeleton h-[8.5rem] rounded-3xl" />
        <div className="skeleton h-5 w-40 rounded-full" />
        <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <div className="skeleton h-11 rounded-xl" />
          <div className="skeleton h-11 rounded-xl" />
          <div className="skeleton h-11 w-20 rounded-xl" />
        </div>
        <div className="flex gap-2">
          {['w-20', 'w-16', 'w-16', 'w-20'].map((w, i) => <div key={i} className={`skeleton h-11 ${w} rounded-full`} />)}
        </div>
        <div className="skeleton h-[3.125rem] rounded-xl" />
        {/* Warga list */}
        <div className="bg-surface rounded-3xl border border-line lift overflow-hidden">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={`flex items-center gap-3 p-3 [--di-l:3.5rem] [--di-r:0.75rem] ${i < 5 ? 'divide-inset' : ''}`}>
              <div className="skeleton w-8 h-8 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-3.5 w-2/5 rounded-full" />
                <div className="skeleton h-2.5 w-1/4 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    /* pb menyisakan ruang utk tumpukan tombol fixed di bawah (Simpan ± Batalkan)
       — tanpa ini baris warga terakhir tertutup & tak bisa di-tap. */
    /* `space-y-4`, bukan 8 (25 Des 2026). Enam blok berjarak 32px mendorong baris
       warga pertama ke y≈650 @360×844, sedangkan tombol Simpan mulai di ±690 —
       layar tempat bendahara MENCENTANG 69 nama dibuka nyaris tanpa satu pun nama. */
    <div className={`space-y-4 ${tarikan.status === 'selesai' ? 'pb-28' : 'pb-14'}`}>
      {/* Back header */}
      <div className="flex items-center gap-1">
        <button onClick={jaga.mintaTutup} aria-label="Kembali" className="press w-11 h-11 -ml-2 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
        </button>
        <div>
          <h2 className="text-subtitle font-bold text-gray-900 dark:text-gray-100">
            Absensi Tarikan #{tarikan.nomor}
          </h2>
          <p className="text-caption text-ink-faint dark:text-gray-400">{namaSohibul(tarikan)} · {formatTanggal(tarikan.tanggal)}</p>
        </div>
      </div>

      {/* Stats bar — HITUNGAN saja (3 kolom). Nominal talangan pindah ke baris
          sendiri di bawah, dan itu bukan soal rapi-rapi:

          Kolom keempat cuma selebar 63px @360, sedangkan "Rp3,45 jt" pada 20px
          terukur 94px — nominalnya sudah MELUBER 31px keluar kolomnya sendiri
          sejak dulu. Bentuk eksaknya ("Rp3.450.000") 134px, artinya butuh font
          9,4px untuk muat: setengah ukuran tiga angka di sebelahnya, dan tak
          terbaca warga lansia. Jadi strip 4-kolom memang tak bisa memuat uang
          dalam bentuk APA PUN — menyingkatnya cuma menyembunyikan itu, sambil
          menukar ketepatan (Rp3.454.000 tampil "Rp3,45 jt") di layar tempat
          bendahara mencocokkan uang.

          Dengan 3 kolom, `tight` mati → angkanya justru naik ke ukuran penuh. */}
      <StatRow
        items={[
          { label: 'Hadir', value: hadirCount, tone: 'pos' },
          { label: 'Titip', value: titipCount, tone: 'info' },
          { label: 'Tdk Hadir', value: tidakCount, tone: 'neg' },
        ]}
        /* Talangan — nominal EKSAK, satu baris lega. Duduk DI DALAM kartu
           hitungannya (25 Des 2026): ia akibat langsung angka "Tdk Hadir" di
           atasnya, dan sebagai pita abu sendiri di atas kanvas ia terbaca seperti
           kontrol nonaktif. */
        kaki={
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-caption font-medium text-ink-sub dark:text-gray-300">
              <AlertTriangle className="w-3.5 h-3.5 text-warn dark:text-warn-dark shrink-0" />
              Talangan
            </span>
            <span className="font-display text-amount font-semibold tabular-nums text-warn dark:text-warn-dark">
              {formatRupiahPlain(talanganTotal)}
            </span>
          </div>
        }
      />

      {/* Title + count (jumlah PEMBAYAR — Sohibul Bait tidak termasuk) */}
      <SectionTitle count={pembayarList.length} className="!mb-0">
        <span>Daftar Hadir <span className="text-body font-normal text-ink-faint dark:text-gray-400">(pembayar)</span></span>
      </SectionTitle>

      {/* Bulk actions */}
      {/* Satu wajah, warna di IKON saja (26 Des 2026): dulu hijau, biru & abu
          berjejer tepat di atas chip hijau pekat, empat warna untuk dua baris
          kontrol. */}
      {/* "Reset" memakai lebar ALAMINYA (26 Sep 2026): dibagi tiga sama rata,
          "Semua Hadir" patah dua baris di 360px (lebar ACUAN) & keduanya di
          320px. Di bawah 390px ikon kedua tombol "Semua …" ikut dilepas — label
          katanya yang membawa makna, ikonnya pengulang. */}
      <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
        <button
          onClick={() => setAll('hadir')}
          className="btn-secondary press bg-white dark:bg-gray-900 flex items-center justify-center gap-2 min-h-[44px] py-2 text-caption"
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0 text-pos dark:text-emerald-400 max-[389px]:hidden" />
          Semua Hadir
        </button>
        <button
          onClick={() => setAll('titip')}
          className="btn-secondary press bg-white dark:bg-gray-900 flex items-center justify-center gap-2 min-h-[44px] py-2 text-caption"
        >
          <Coins className="w-3.5 h-3.5 shrink-0 text-setor dark:text-blue-300 max-[389px]:hidden" />
          Semua Titip
        </button>
        <button
          onClick={() => setAll('tidak_hadir')}
          className="btn-secondary press bg-white dark:bg-gray-900 flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 text-caption"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Cari dulu, baru filter — urutan yang sama dgn semua daftar lain (27 Des 2026). */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          name="cari-nama"
          autoComplete="off"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Cari nama…"
          aria-label="Cari nama warga"
          inputMode="search"
          enterKeyHint="search"
          className="field-search pr-11"
        />
        {search && <ClearButton onClick={() => setSearch('')} />}
      </div>

      {/* Filter — FilterChips bersama (pill), bukan grid kotak berbingkai buatan sendiri */}
      <FilterChips
        options={[
          { id: 'semua', label: 'Semua' },
          { id: 'hadir', label: 'Hadir' },
          { id: 'titip', label: 'Titip' },
          { id: 'belum', label: 'Tidak' },
        ] as const}
        value={filter}
        onChange={setFilter}
      />

      {/* Warga list */}
      <div className="bg-surface rounded-3xl border border-line lift overflow-hidden">
        {/* Sohibul Bait — baris TERKUNCI di paling atas: penerima, tidak bayar,
            tidak bisa di-tap (hadir/titip/tidak hadir) & di luar hitungan talangan. */}
        {sohibulWarga && (
          <div className="w-full flex items-center gap-3 p-3 [--di-l:3.5rem] [--di-r:0.75rem] divide-inset bg-amber-50/60 dark:bg-amber-900/15">
            <AvatarPeci nama={sohibulWarga.nama} ukuran={8} sorot />
            <div className="flex-1 min-w-0">
              <p className="text-body font-semibold text-gray-900 dark:text-gray-100 potong-lentur">{sohibulWarga.nama}</p>
              <p className="text-caption font-medium text-warn dark:text-amber-400">Sohibul Bait · tidak bayar</p>
            </div>
            <Tag tone="warning" className="shrink-0">
              <Lock className="w-3 h-3" /> Penerima
            </Tag>
          </div>
        )}
        {/* Pencarian/filter tanpa hasil dulu meninggalkan kartu KOSONG tanpa
            sepatah kata (14 Sep 2026) — satu-satunya daftar bercari di app tanpa
            layar kosong. Kata & aksinya kanon yang sudah ada di Jadwal warga. */}
        {filtered.length === 0 && (search || filter !== 'semua') && (
          <EmptyState
            icon={Search}
            title={KOSONG_CARI[0]}
            subtitle={KOSONG_CARI[1]}
            action={{ label: 'Reset filter', icon: RotateCcw, onClick: () => { setSearch(''); setFilter('semua'); } }}
          />
        )}
        {filtered.map((w, idx) => {
          const st = map[w.id] ?? 'tidak_hadir';
          const ui = STATUS_UI[st];
          return (
            <button
              key={w.id}
              onClick={() => toggle(w.id)}
              aria-label={`${w.nama} — ${ui.label}. Ketuk untuk ganti status`}
              // ~79 baris: content-visibility lewati render baris di luar layar.
              // Tinggi cadangan = ISI tanpa p-3 (66 − 24 = 42); nilai lama 60
              // menjadi 84px setelah padding → editor 860px terlalu panjang.
              className={`w-full flex items-center gap-3 p-3 text-left [--di-l:3.5rem] [--di-r:0.75rem] [content-visibility:auto] [contain-intrinsic-block-size:auto_42px] transition-colors ${
                idx < filtered.length - 1 ? 'divide-inset' : ''
              } ${ui.hover}`}
            >
              {/* Inisial NETRAL (26 Des 2026), sama dgn daftar ini di sisi warga.
                  Dulu ubinnya ikut warna status: sebelum ada yang ditandai, 69
                  ubin merah di atas 69 baris merah. Statusnya sudah dibawa kata
                  & lingkaran di kanan. */}
              <AvatarPeci nama={w.nama} ukuran={8} />
              <div className="flex-1 min-w-0">
                {/* `.potong-lentur`, BUKAN `truncate` (24 Agu 2026). Padanannya di
                    sisi warga (JadwalWarga.tsx) sudah pindah 19 Agu; editor
                    bendahara — satu-satunya tempat absensi benar-benar DIISI —
                    tertinggal.

                    Terukur di 320px (lebar WAJIB §1.4.10): "Nisan Nasrullah
                    ( Icang )" perlu 178px, dapat 119px → nickname-nya hilang,
                    padahal justru itu yang dikenal warga. Dan ini bukan daftar
                    baca: bendahara sedang mencentang KEHADIRAN melawan nama itu,
                    jadi nama yang tak lengkap di sini bisa berarti orang yang
                    salah kena talangan Rp50.000.

                    Ambang 22,4em berarti di 360px & 390px ia IDENTIK `truncate` —
                    keputusan "di 360px elipsis menang atas kata yatim" tidak
                    tersentuh. Yang diselamatkan cuma 320px dan saat warga
                    menyetel teks browser 200%. */}
                <p className="text-body font-semibold text-gray-900 dark:text-gray-100 potong-lentur">{w.nama}</p>
                <p className={`text-caption ${ui.text}`}>{ui.label}</p>
              </div>
              {/* Indikator status: hadir ✓ emerald · titip koin biru · tidak hadir lingkaran kosong */}
              {st === 'hadir' ? (
                <div className="w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 bg-pos border-pos dark:bg-emerald-600 dark:border-emerald-600">
                  <Check className="w-4 h-4 text-white" />
                </div>
              ) : st === 'titip' ? (
                <div className="w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 bg-setor border-setor dark:bg-setor-500 dark:border-setor-500">
                  <Coins className="w-3.5 h-3.5 text-white dark:text-gray-950" />
                </div>
              ) : (
                <div className="w-6 h-6 rounded-full border-2 border-control shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Sticky action buttons — melayang di atas nav dok (bar 70px + safe-area),
          offset SAMA dgn padding-bottom main di App (4.5rem + 1.75rem).
          IKUT TURUN saat nav menyingkir (26 Des 2026): dulu ia bertahan 100px dari
          tepi bawah tanpa apa pun di bawahnya, dan nama warga mengintip di antara
          tombol & tepi layar (terlihat di simulator iPhone). Sinyal, kurva & durasi
          = BottomNav, jadi keduanya bergerak sebagai satu benda. */}
      <div
        className="fixed left-0 right-0 z-fab"
        style={{
          bottom: 'calc(4.5rem + env(safe-area-inset-bottom) + 1.75rem)',
          transform: navMenyingkir ? 'translate3d(0, 5.25rem, 0)' : 'translate3d(0, 0, 0)',
          transition: 'transform 0.32s var(--ease-out-expo)',
          willChange: 'transform',
          WebkitBackfaceVisibility: 'hidden',
          backfaceVisibility: 'hidden',
        }}
      >
        {/* Baris daftar memudar ke kanvas di belakang tombol, bukan terpotong.
            Tepi bawahnya melewati layar, jadi celah di bawah tombol ikut tertutup. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-6 -bottom-32 bg-sunken"
          style={{
            WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 3.5rem)',
            maskImage: 'linear-gradient(to bottom, transparent, #000 3.5rem)',
          }}
        />
        <div className="relative max-w-lg mx-auto px-4 space-y-2">
          <button
            onClick={() => { haptic(12); if (selisihHari(tarikan.tanggal) > 0) setTanyaTanggal(true); else cekKosongLaluSimpan(); }}
            disabled={saving || cancelling}
            className="btn-brand w-full py-4 text-body flex items-center justify-center gap-2"
          >
            {/* ⟳ = hitung ULANG (kanon baris Jadwal); simpan pertama = centang. */}
            {saving || tarikan.status === 'selesai'
              ? <RefreshCw className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
              : <Check className="w-4 h-4" />}
            {saving ? 'Menghitung…' : tarikan.status === 'selesai' ? 'Hitung Ulang Iuran' : 'Simpan & Hitung Iuran'}
          </button>

          {/* Batalkan — hanya untuk tarikan yang sudah selesai (undo simpan & hitung).
              Pengaman: buka dialog yang mewajibkan ketik nomor tarikan. */}
          {tarikan.status === 'selesai' && (
            <button
              onClick={handleBatalkanClick}
              disabled={saving || cancelling}
              className="press w-full py-3 rounded-xl font-semibold text-body rest disabled:opacity-70 flex items-center justify-center gap-2 bg-white dark:bg-gray-800 border border-rose-200 dark:border-rose-900 text-neg dark:text-rose-400"
            >
              {cancelling
                ? <><RefreshCw className="w-4 h-4 animate-spin" />Membatalkan…</>
                : <><RotateCcw className="w-4 h-4" />Batalkan Hasil Tarikan</>}
            </button>
          )}
        </div>
      </div>

      <ConfirmDestruktif
        open={confirmCancel}
        title={`Batalkan hasil Tarikan #${tarikan.nomor}?`}
        description={<>
          Tindakan ini <b>menghapus absensi, talangan, &amp; kas masuk</b> tarikan #{tarikan.nomor} dan
          <b> tidak bisa di-undo</b>. Pemulihan hanya bisa manual.
        </>}
        typeToConfirm={{
          value: String(tarikan.nomor),
          hint: <>Ketik angka <span className="font-bold text-neg dark:text-rose-400">{tarikan.nomor}</span> untuk konfirmasi</>,
        }}
        confirmLabel="Batalkan"
        loadingLabel="Membatalkan…"
        icon={RotateCcw}
        loading={cancelling}
        onClose={() => setConfirmCancel(false)}
        onConfirm={batalkan}
      />
      <ConfirmDestruktif
        open={tanyaTanggal}
        title={`Simpan tarikan #${tarikan.nomor} sekarang?`}
        description={`Jadwalnya ${formatTanggal(tarikan.tanggal)}, belum tiba. Kalau disimpan, tarikan ini tercatat selesai dan yang tidak hadir kena talangan.`}
        confirmLabel="Tetap simpan"
        batalLabel="Kembali"
        onClose={() => setTanyaTanggal(false)}
        onConfirm={() => { setTanyaTanggal(false); cekKosongLaluSimpan(); }}
      />
      <ConfirmDestruktif
        open={tanyaKosong}
        title={`Semua ${tidakCount} anggota tidak hadir?`}
        description={`Belum ada yang ditandai hadir. Kalau disimpan, ke-${tidakCount} anggota tercatat tidak hadir dan kena talangan ${formatRupiahPlain(talanganTotal)}.`}
        confirmLabel="Simpan"
        batalLabel="Kembali menandai"
        onClose={() => setTanyaKosong(false)}
        onConfirm={() => { setTanyaKosong(false); simpan(); }}
      />
      <ConfirmDestruktif
        open={jaga.tanya}
        title="Keluar tanpa menyimpan absensi?"
        description={`Tanda hadir yang sudah diubah untuk tarikan #${tarikan.nomor} belum tersimpan.`}
        confirmLabel="Keluar"
        batalLabel="Lanjut mengisi"
        onClose={jaga.lanjut}
        onConfirm={jaga.buang}
      />
    </div>
  );
}

// ── Result Card ─────────────────────────────────────────────

function ResultCard({ result, onDismiss }: { result: AbsensiResult; onDismiss: () => void }) {
  const [visible, setVisible] = useState(false);
  /* `useState` polos + `disabled={sharing}` dulu tak menahan ketukan ganda:
     penjaganya baru berlaku sesudah React render. Latch sinkron `useAksiBerat`
     menahan ketukan kedua di task yang SAMA, dan sekaligus memberi keadaan
     sibuk yang tak berkedip untuk chunk yang kebetulan sudah ter-cache. */
  const [sharing, jalankanBagi] = useAksiBerat();
  const hasTalangan = result.talanganTotal > 0;

  // Tampil tetap sampai bendahara menutup sendiri (untuk cocokkan uang real).
  useEffect(() => {
    const t1 = setTimeout(() => setVisible(true), 10);
    return () => clearTimeout(t1);
  }, []);

  function dismiss() {
    setVisible(false);
    setTimeout(onDismiss, 300);
  }

  // Bagikan rincian tarikan sbg kartu PNG bermerek → grup WA warga.
  async function share() {
    haptic(12);
    await jalankanBagi(async () => {
      const { shareReceipt } = await import('../lib/shareReceipt');
      await shareReceipt({
        title: `Hasil Tarikan #${result.tarikanNomor} — RT 004 / RW 006`,
        amountLabel: 'Kas Terkumpul',
        amount: formatRupiahPlain(result.kasTotal),
        rows: [
          { label: 'Hadir', value: `${result.hadirCount} warga` },
          ...(result.titipCount > 0 ? [{ label: 'Titip (iuran masuk)', value: `${result.titipCount} warga` }] : []),
          { label: 'Tidak Hadir', value: `${result.tidakCount} warga` },
          /* `warn` — paritas pita amber "Talangan keluar" di kartu hasil in-app &
             baris talangan struk Kas Hadiran di grup WA yang sama (29 Sep 2026). */
          ...(hasTalangan ? [{ label: 'Talangan Keluar', value: formatRupiahPlain(result.talanganTotal), tone: 'warn' as const }] : []),
          /* "Pendapatan kotor" = hak SB sebelum potongan admin; yang dibawa pulang
             disebut "Diterima bersih" (sheet detail & PDF) — keputusan user 29 Sep 2026. */
          { label: 'Pendapatan Kotor Sohibul Bait', value: formatRupiahPlain(result.sohibulBaitTerima) },
        ],
        list: result.tidakHadirNama.length
          ? { heading: `Tidak Hadir (${result.tidakHadirNama.length})`, items: result.tidakHadirNama }
          : undefined,
        shareText: `Hasil Tarikan #${result.tarikanNomor} RT 004/006\nKas terkumpul: ${formatRupiahPlain(result.kasTotal)} · Pendapatan kotor Sohibul Bait: ${formatRupiahPlain(result.sohibulBaitTerima)}\n— Hadiran RT`,
        namaBerkas: `Hasil Tarikan ${result.tarikanNomor}`,
      });
    }, { mulai: 'Menyiapkan kartu…', gagal: 'Gagal membuat gambar. Coba lagi.' });
  }

  return (
    <div className={`transition duration-masuk ${visible ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'}`}>
      <div className="rounded-3xl bg-surface border border-line lift overflow-hidden">
        {/* Header — badge sukses + judul + tutup */}
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          {/* Resep jejak Kartu Saya — dulu `bg-emerald-500` + putih 2,54:1. */}
          <span className="w-9 h-9 rounded-xl bg-pos text-white dark:bg-emerald-400 dark:text-gray-950 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-body font-bold text-gray-900 dark:text-gray-100 leading-tight">Tarikan #{result.tarikanNomor} selesai dihitung</p>
            <p className="text-micro text-ink-faint dark:text-gray-400">Cocokkan uang dulu sebelum ditutup</p>
          </div>
          <button onClick={dismiss} aria-label="Tutup" className="press w-11 h-11 -mr-2 -mt-2 flex items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dua nominal utama bersisian. `flex-col justify-between` + label
            `text-balance`: "PENDAPATAN KOTOR SB" (142px) melipat di 320/360px
            (ruang 111/131px) — tanpa ini "SB" yatim di baris kedua & nominal
            kolom kanan turun satu baris dari tetangganya (29 Sep 2026).
            Katup `max-[359px]:` (bantalan px-3 + nominal text-body): di 320px
            kolom cuma 111px sedangkan "Rp3.450.000" 112,8px — kedua nominal
            TERPOTONG jadi "Rp3.450.0…", dan 8 digit (skala 300 KK) 124px.
            Kartu ini hanya lahir sesudah menulis ke DB, jadi tak pernah
            terlihat `audit:lebar`. */}
        <div className="grid grid-cols-2 divide-x divide-line dark:divide-gray-800 border-t border-line dark:border-gray-800">
          <div className="px-4 max-[359px]:px-3 py-3 min-w-0 flex flex-col justify-between">
            <p className="text-balance text-micro font-semibold uppercase tracking-wider text-ink-faint dark:text-gray-400">Kas Terkumpul</p>
            <p className="font-display text-amount max-[359px]:text-body font-semibold text-gray-900 dark:text-gray-100 tabular-nums mt-0.5 truncate">{formatRupiahPlain(result.kasTotal)}</p>
          </div>
          <div className="px-4 max-[359px]:px-3 py-3 min-w-0 flex flex-col justify-between">
            <p className="text-balance text-micro font-semibold uppercase tracking-wider text-ink-faint dark:text-gray-400">Pendapatan Kotor SB</p>
            <p className="font-display text-amount max-[359px]:text-body font-semibold text-pos dark:text-pos-dark tabular-nums mt-0.5 truncate">{formatRupiahPlain(result.sohibulBaitTerima)}</p>
          </div>
        </div>

        {/* Kehadiran */}
        <div className="flex items-center gap-4 px-4 py-3 border-t border-line dark:border-gray-800 text-caption">
          <span className="inline-flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> {result.hadirCount} Hadir
          </span>
          {result.titipCount > 0 && (
            <span className="inline-flex items-center gap-2 font-semibold text-blue-600 dark:text-blue-400">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> {result.titipCount} Titip
            </span>
          )}
          {/* NOL tak punya arah (22 Okt 2026, disetujui user): "0 Tidak hadir"
              dulu tetap merah saat semua hadir — sinyal masalah untuk keadaan
              terbaik. Tetap TAMPIL (kabar "tak ada yang absen" berguna saat
              mencocokkan uang), tapi netral; ada yang absen = merah seperti dulu.
              Kembaran aturan nol Tutup Buku & Alur Kas Hadiran. */}
          <span className={`inline-flex items-center gap-2 font-semibold ${result.tidakCount === 0 ? 'text-ink-sub dark:text-gray-300' : 'text-neg dark:text-rose-400'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${result.tidakCount === 0 ? 'bg-gray-400 dark:bg-gray-500' : 'bg-rose-500'}`} /> {result.tidakCount} Tidak hadir
          </span>
        </div>

        {/* Daftar tidak hadir — kontrol cocokkan uang fisik vs data */}
        {result.tidakHadirNama.length > 0 && (
          <div className="px-4 py-3 border-t border-line dark:border-gray-800">
            <p className="text-micro font-semibold uppercase tracking-wider text-warn dark:text-amber-400 mb-2">
              Tidak hadir ({result.tidakHadirNama.length}) — cek vs uang fisik
            </p>
            <ol className="space-y-1">
              {result.tidakHadirNama.map((nama, i) => (
                <li key={`${i}-${nama}`} className="flex items-center gap-2 text-caption text-ink-sub dark:text-gray-300">
                  <span className="w-5 shrink-0 text-right tabular-nums text-ink-faint dark:text-gray-400">{i + 1}.</span>
                  <span className="potong-lentur">{nama}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Talangan keluar */}
        {hasTalangan && (
          <div className="flex items-center gap-2 px-4 py-3 bg-amber-50 dark:bg-amber-900/20 border-t border-amber-100 dark:border-amber-900/30">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <p className="text-micro text-warn dark:text-amber-400 font-semibold">
              Talangan keluar <span className="font-display tabular-nums">{formatRupiahPlain(result.talanganTotal)}</span>
            </p>
          </div>
        )}

        {/* Bagikan PNG */}
        <div className="p-3 border-t border-line dark:border-gray-800">
          <button
            onClick={share}
            disabled={sharing}
            className="btn-brand press w-full inline-flex items-center justify-center gap-2 py-3 text-caption"
          >
            <Share2 className="w-3.5 h-3.5" /> {sharing ? 'Menyiapkan…' : 'Bagikan PNG'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Petunjuk bentrok (Tambah & Revisi jadwal) ───────────────
/* 20 Okt 2026, kata disetujui user. Amber & TIDAK menghalangi simpan — aturan
   RT lentur, menukar dua jadwal melewati bentrok sesaat (lib/bentrokJadwal).
   Pasangan `GalatKolom`: bentuk sama, tinta peringatan, bukan galat. */
function PetunjukBentrok({ id, teks }: { id: string; teks: string | null }) {
  if (!teks) return null;
  return (
    <p id={id} className="mt-2 flex items-start gap-1 text-caption font-medium text-warn dark:text-amber-400">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
      <span>{teks}</span>
    </p>
  );
}
/** `aria-describedby` galat + petunjuk — keduanya dibacakan bersama kolomnya. */
function denganPetunjuk(aria: { 'aria-describedby'?: string }, petunjukId: string | null) {
  const ids = [aria['aria-describedby'], petunjukId].filter(Boolean).join(' ');
  return { ...aria, 'aria-describedby': ids || undefined };
}
const teksBentrokTanggal = (t: Tarikan | null) => (t ? `Tanggal ini sudah dipakai Tarikan #${t.nomor} · ${namaSohibul(t)}.` : null);
const teksBentrokSohibul = (t: Tarikan | null) => (t ? `${namaSohibul(t)} sudah dapat giliran di Tarikan #${t.nomor}.` : null);

// ── Edit Tarikan Modal ──────────────────────────────────────

interface EditTarikanModalProps {
  tarikan: Tarikan;
  tarikanList: Tarikan[];
  wargaList: Warga[];
  onClose: () => void;
  onSaved: () => void;
}

function EditTarikanModal({ tarikan, tarikanList, wargaList, onClose, onSaved }: EditTarikanModalProps) {
  const [tanggal, setTanggal] = useState((tarikan.tanggal ?? '').slice(0, 10));
  const [sohibulId, setSohibulId] = useState(tarikan.sohibul_bait_id ?? '');
  const tglBentrok = teksBentrokTanggal(bentrokTanggal(tarikanList, tanggal, tarikan.id));
  const sbBentrok = teksBentrokSohibul(bentrokSohibul(tarikanList, sohibulId, tarikan.id));
  const [saving, setSaving, sedangSimpan] = useSaving();
  const galat = useGalatKolom();
  // Revisi yang sudah diubah tak terbuang tanpa tanya — lihat useJagaIsian.
  const [awal] = useState(() => ({ tanggal, sohibulId }));
  const berubah = tanggal !== awal.tanggal || sohibulId !== awal.sohibulId;
  const jaga = useJagaIsian(berubah, () => drag.dismiss());
  // Exit meluncur: semua jalur tutup (backdrop, Batal, Escape, Back HP)
  // lewat jaga.mintaTutup → tanya dulu kalau berubah, lalu drag.dismiss.
  // Handlers disebar HANYA di batang handle, bukan di panel:
  // panelnya form yang bisa di-scroll, dan itulah sebabnya sheet form KasRT &
  // KasHadiran juga memasang handle — batang itu satu-satunya tanda visual bahwa
  // lembar ini bisa disapu turun.
  const drag = useDragDismiss(onClose, { cegahTutup: jaga.cegahTutup });
  useBackDismiss(jaga.backAktif, jaga.mintaTutup);
  const dlg = useDialog(true, { onClose: jaga.mintaTutup, label: `Revisi jadwal tarikan #${tarikan.nomor}` });

  // Pastikan sohibul saat ini tetap muncul di dropdown walau tidak aktif lagi
  const options = useMemo(() => {
    const list = [...wargaList];
    if (tarikan.sohibul_bait && !list.some(w => w.id === tarikan.sohibul_bait!.id)) {
      list.unshift(tarikan.sohibul_bait);
    }
    return list;
  }, [wargaList, tarikan.sohibul_bait]);

  async function simpan() {
    if (!tanggal) return galat.tampilkan('jadwal-edit-tanggal', 'Isi tanggal tarikannya dulu — jadwal belum tersimpan.');
    if (sedangSimpan()) return;               // latch sinkron — lihat useSaving()
    setSaving(true);
    try {
      // Supabase tak melempar — tanpa cek ini modal tertutup "sukses" walau gagal.
      const { data: terubah, error } = await supabase
        .from('tarikan')
        .update({ tanggal, sohibul_bait_id: sohibulId || null })
        .eq('id', tarikan.id)
        .select('id');
      if (error) {
        showToast('Gagal menyimpan revisi. Cek koneksi lalu coba lagi.', 'error');
        return;
      }
      /* Cek `error` saja tak cukup — komentar di atas benar tapi setengah:
         UPDATE yang mengubah NOL baris TIDAK ber-error, ia dibalas 204 kosong
         persis seperti yang berhasil. Tanpa `.select()` modal tetap tertutup
         "sukses" walau jadwalnya tak bergeser sedikit pun. */
      if (!terubah || terubah.length === 0) {
        showToast('Gagal menyimpan revisi — jadwalnya sudah diubah di perangkat lain. Muat ulang lalu coba lagi.', 'error');
        return;
      }
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
    <div className="fixed inset-0 z-overlay flex items-end justify-center">
      <div aria-hidden="true" className={`sheet-backdrop absolute inset-0 bg-black/40 backdrop-blur-sm ${drag.dismissing ? 'sheet-backdrop-out' : ''}`} onClick={jaga.mintaTutup} />
      <div ref={dlg.panelRef} {...dlg.panelProps} style={drag.style} className="sheet-panel relative w-full max-w-lg mx-auto bg-surface rounded-t-3xl p-5 pb-sheet float max-h-[90dvh] overflow-y-auto">
        <div className="-mt-2 mb-4 py-2 flex justify-center touch-none cursor-grab active:cursor-grabbing" {...drag.handlers}>
          <div className="w-10 h-1 bg-gray-200 dark:bg-gray-700 rounded-full" />
        </div>
        {/* Tanpa ✕: form ini sudah punya Batal di kaki + pegangan seret —
            sama dgn form Kas RT, setor & target (26 Sep 2026). */}
        <div className="mb-4">
          <h2 className="text-subtitle font-bold text-gray-900 dark:text-gray-100">Revisi Jadwal #{tarikan.nomor}</h2>
          <p className="text-caption text-ink-faint dark:text-gray-400 mt-0.5">Ubah tanggal atau Sohibul Bait</p>
        </div>

        <label htmlFor="jadwal-edit-tanggal" className="label-field">Tanggal Tarikan</label>
        <input
          id="jadwal-edit-tanggal"
          name="tanggal-tarikan"
          type="date"
          value={tanggal}
          onChange={e => { setTanggal(e.target.value); galat.hapus('jadwal-edit-tanggal'); }}
          {...denganPetunjuk(galat.aria('jadwal-edit-tanggal'), tglBentrok ? 'jadwal-edit-tanggal-bentrok' : null)}
          className="field"
        />
        <div className="mb-4">
          <GalatKolom id="jadwal-edit-tanggal-galat" pesan={galat.pesan('jadwal-edit-tanggal')} />
          <PetunjukBentrok id="jadwal-edit-tanggal-bentrok" teks={tglBentrok} />
        </div>

        <label htmlFor="jadwal-edit-sohibul" className="label-field">Sohibul Bait</label>
        <select
          id="jadwal-edit-sohibul"
          name="sohibul-bait"
          value={sohibulId}
          onChange={e => setSohibulId(e.target.value)}
          aria-describedby={sbBentrok ? 'jadwal-edit-sohibul-bentrok' : undefined}
          className="field"
        >
          <option value="">— Belum ditentukan —</option>
          {options.map(w => (
            <option key={w.id} value={w.id}>{w.nama}</option>
          ))}
        </select>
        <div className="mb-5"><PetunjukBentrok id="jadwal-edit-sohibul-bentrok" teks={sbBentrok} /></div>

        <div className="flex gap-3">
          <button
            onClick={jaga.mintaTutup}
            className="btn-secondary flex-1 py-3"
          >
            Batal
          </button>
          <button
            onClick={() => { haptic(12); simpan(); }}
            disabled={saving}
            className="btn-brand flex-1 py-3 text-body flex items-center justify-center gap-2"
          >
            {saving && <RefreshCw className="w-4 h-4 animate-spin" />}
            {saving ? 'Menyimpan…' : 'Simpan Revisi'}
          </button>
        </div>
      </div>
    </div>
    <ConfirmDestruktif
      open={jaga.tanya}
      title={`Buang revisi tarikan #${tarikan.nomor}?`}
      description={`Jadwal tarikan #${tarikan.nomor} tetap seperti sebelum dibuka.`}
      confirmLabel="Buang revisi"
      batalLabel="Lanjut mengisi"
      onClose={jaga.lanjut}
      onConfirm={jaga.buang}
    />
    </>
  );
}

// ── Tambah Tarikan Modal ────────────────────────────────────

interface TambahTarikanModalProps {
  tarikanList: Tarikan[];
  nextNomor: number;
  wargaList: Warga[];
  onClose: () => void;
  onSaved: () => void;
}

function TambahTarikanModal({ nextNomor, tarikanList, wargaList, onClose, onSaved }: TambahTarikanModalProps) {
  /* Bawaan = seminggu sesudah tarikan terakhir (20 Okt 2026, persetujuan
     user): arisan mingguan, sedangkan "hari ini" biasanya jatuh di tengah
     jadwal yang sudah terisi. */
  const [tanggal, setTanggal] = useState(() => tanggalBawaanBerikut(tarikanList));
  const [sohibulId, setSohibulId] = useState('');
  const [penutup, setPenutup] = useState(false);
  const calonSohibul = wargaList.filter((w) => aktifPadaTarikan(w, tanggal) !== penutup);
  const sohibulTerpilih = calonSohibul.some((w) => w.id === sohibulId);
  const tglBentrok = teksBentrokTanggal(bentrokTanggal(tarikanList, tanggal));
  const sbBentrok = teksBentrokSohibul(bentrokSohibul(tarikanList, sohibulId));
  const [saving, setSaving, sedangSimpan] = useSaving();
  const galat = useGalatKolom();
  // Exit meluncur + penjaga isian — pola sama dgn EditTarikanModal di atas.
  const [awal] = useState(() => ({ tanggal, sohibulId }));
  const berubah = tanggal !== awal.tanggal || sohibulId !== awal.sohibulId || penutup;
  const jaga = useJagaIsian(berubah, () => drag.dismiss());
  const drag = useDragDismiss(onClose, { cegahTutup: jaga.cegahTutup });
  const dlg = useDialog(true, { onClose: jaga.mintaTutup, label: `Tambah jadwal tarikan #${nextNomor}` });
  useBackDismiss(jaga.backAktif, jaga.mintaTutup);

  async function simpan() {
    if (!tanggal) return galat.tampilkan('jadwal-add-tanggal', 'Isi tanggal tarikannya dulu — jadwal belum tersimpan.');
    if ((penutup || sohibulId) && !sohibulTerpilih) {
      return galat.tampilkan('jadwal-add-sohibul', 'Pilih Sohibul Bait yang sesuai dengan tanggal tarikan.');
    }
    if (penutup && bentrokSohibul(tarikanList.filter((t) => t.status !== 'selesai'), sohibulId)) {
      return galat.tampilkan('jadwal-add-sohibul', 'Gunakan Revisi jadwal untuk anggota yang sudah punya giliran.');
    }
    if (sedangSimpan()) return;               // latch sinkron — lihat useSaving()
    setSaving(true);
    try {
      // Supabase tak melempar — throw manual agar catch/toast gagal benar-benar jalan.
      const { error } = await supabase.from('tarikan').insert({
        nomor: nextNomor,
        tanggal,
        sohibul_bait_id: sohibulId || null,
        status: 'dijadwalkan',
        jumlah_per_orang: 50000,
        total_warga: penutup ? 0 : calonSohibul.length - (sohibulTerpilih ? 1 : 0),
        total_hadir: 0,
        total_terkumpul: 0,
      });
      if (error) throw error;
      showToast(`Tarikan #${nextNomor} ditambahkan`);
      haptic(12);
      onSaved();
    } catch {
      showToast('Gagal menambah tarikan. Cek koneksi lalu coba lagi.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
    <div className="fixed inset-0 z-overlay flex items-end justify-center">
      <div aria-hidden="true" className={`sheet-backdrop absolute inset-0 bg-black/40 backdrop-blur-sm ${drag.dismissing ? 'sheet-backdrop-out' : ''}`} onClick={jaga.mintaTutup} />
      <div ref={dlg.panelRef} {...dlg.panelProps} style={drag.style} className="sheet-panel relative w-full max-w-lg mx-auto bg-surface rounded-t-3xl p-5 pb-sheet float max-h-[90dvh] overflow-y-auto">
        <div className="-mt-2 mb-4 py-2 flex justify-center touch-none cursor-grab active:cursor-grabbing" {...drag.handlers}>
          <div className="w-10 h-1 bg-gray-200 dark:bg-gray-700 rounded-full" />
        </div>
        {/* Tanpa ✕: form ini sudah punya Batal di kaki + pegangan seret —
            sama dgn form Kas RT, setor & target (26 Sep 2026). */}
        <div className="mb-4">
          <h2 className="text-subtitle font-bold text-gray-900 dark:text-gray-100">Tambah Tarikan #{nextNomor}</h2>
          <p className="text-caption text-ink-faint dark:text-gray-400 mt-0.5">Jadwalkan putaran tarikan berikutnya</p>
        </div>

        <label htmlFor="jadwal-add-tanggal" className="label-field">Tanggal Tarikan</label>
        <input
          id="jadwal-add-tanggal"
          name="tanggal-tarikan"
          type="date"
          value={tanggal}
          onChange={e => { setTanggal(e.target.value); galat.hapus('jadwal-add-tanggal'); }}
          {...denganPetunjuk(galat.aria('jadwal-add-tanggal'), tglBentrok ? 'jadwal-add-tanggal-bentrok' : null)}
          className="field"
        />
        <div className="mb-4">
          <GalatKolom id="jadwal-add-tanggal-galat" pesan={galat.pesan('jadwal-add-tanggal')} />
          <PetunjukBentrok id="jadwal-add-tanggal-bentrok" teks={tglBentrok} />
        </div>

        <label className="mb-3 flex min-h-11 items-center gap-3 text-body text-ink">
          <input type="checkbox" checked={penutup}
            onChange={(e) => { setPenutup(e.target.checked); setSohibulId(''); galat.hapus('jadwal-add-sohibul'); }}
            className="h-5 w-5" />
          Tarikan penutup untuk anggota nonaktif
        </label>
        <label htmlFor="jadwal-add-sohibul" className="label-field">Sohibul Bait</label>
        <select
          id="jadwal-add-sohibul"
          name="sohibul-bait"
          value={sohibulId}
          onChange={e => { setSohibulId(e.target.value); galat.hapus('jadwal-add-sohibul'); }}
          {...denganPetunjuk(galat.aria('jadwal-add-sohibul'), sbBentrok ? 'jadwal-add-sohibul-bentrok' : null)}
          className="field"
        >
          <option value="">— Belum ditentukan —</option>
          {calonSohibul.map(w => (
            <option key={w.id} value={w.id}>{w.nama}</option>
          ))}
        </select>
        <div className="mb-5">
          <GalatKolom id="jadwal-add-sohibul-galat" pesan={galat.pesan('jadwal-add-sohibul')} />
          <PetunjukBentrok id="jadwal-add-sohibul-bentrok" teks={sbBentrok} />
        </div>

        <div className="flex gap-3">
          <button
            onClick={jaga.mintaTutup}
            className="btn-secondary flex-1 py-3"
          >
            Batal
          </button>
          <button
            onClick={() => { haptic(12); simpan(); }}
            disabled={saving}
            className="btn-brand flex-1 py-3 text-body flex items-center justify-center gap-2"
          >
            {saving && <RefreshCw className="w-4 h-4 animate-spin" />}
            {saving ? 'Menyimpan…' : 'Simpan Tarikan'}
          </button>
        </div>
      </div>
    </div>
    <ConfirmDestruktif
      open={jaga.tanya}
      title="Buang jadwal tarikan baru?"
      description="Tanggal dan Sohibul Bait yang sudah dipilih belum tersimpan."
      confirmLabel="Buang isian"
      batalLabel="Lanjut mengisi"
      onClose={jaga.lanjut}
      onConfirm={jaga.buang}
    />
    </>
  );
}

// ── Main Page ────────────────────────────────────────────────

export default function JadwalPage() {
  const { isBendahara } = useAuthContext();
  /* Cetak jadwal = aksi berat (chunk PDF diunduh saat diketuk). Lihat
     `useAksiBerat` di lib/hooks.ts. */
  const [pdfSibuk, jalankanPdf] = useAksiBerat();
  // SWR: render dari snapshot terakhir, revalidate diam-diam (lihat lib/pageCache).
  const [cached] = useState(() => getPageCache<{ tarikanList: Tarikan[]; wargaList: Warga[] }>('jadwal'));
  const [tarikanList, setTarikanList] = useState<Tarikan[]>(cached?.tarikanList ?? []);
  const [wargaList, setWargaList] = useState<Warga[]>(cached?.wargaList ?? []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(false);
  const [selectedTarikan, setSelectedTarikan] = useState<Tarikan | null>(null);

  /* Editor absensi menggantikan daftar di gulungan `window` yang SAMA (25 Des
     2026). Dulu ia terbuka dari atas hanya karena KEBETULAN: kerangka muatnya
     lebih pendek dari layar, jadi peramban menjepit gulir ke 0 — di layar pendek
     atau kerangka yang lebih tinggi, judul & tombol Kembali tertinggal di atas.
     Kini dinyatakan: buka = dari atas, kembali = ke baris tadi, sesudah SIMPAN =
     ke atas (kartu hasilnya di sana). Kembaran perbaikan Kartu Saya. */
  const posisiDaftar = useRef(0);
  const pernahBuka = useRef(false);
  function bukaAbsensi(t: Tarikan) {
    if (t.penutup && t.status === 'selesai') return;
    haptic();
    posisiDaftar.current = window.scrollY;
    setSelectedTarikan(t);
  }
  /* `useEffect`, BUKAN `useLayoutEffect`: editor mendaftar ke back-stack
     (`pushState`) di efeknya sendiri, dan saat itu peramban mencatat posisi
     gulir entri DAFTAR. Digulir ke 0 lebih dulu, yang tercatat 0 — lalu "Kembali"
     memulihkan 0 itu di atas posisi yang baru saja kita setel (terukur). Efek
     anak berjalan sebelum efek induk, jadi di sini urutannya benar. */
  useEffect(() => {
    if (selectedTarikan) {
      pernahBuka.current = true;
      window.scrollTo(0, 0);
    } else if (pernahBuka.current) {
      pernahBuka.current = false;
      window.scrollTo(0, posisiDaftar.current);
    }
  }, [selectedTarikan]);
  const [lastResult, setLastResult] = useState<AbsensiResult | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [editingTarikan, setEditingTarikan] = useState<Tarikan | null>(null);
  const [creatingTarikan, setCreatingTarikan] = useState(false);
  // Sheet aksi sekunder per baris (WA + Revisi) — pola sama dgn baris mutasi
  // Kas RT, agar baris cukup memuat SATU aksi utama (Proses/Hitung Ulang).
  const [rowTarikan, setRowTarikan] = useState<Tarikan | null>(null);
  const [membukaDaftar, setMembukaDaftar, sedangBukaDaftar] = useSaving();

  async function bukaKunci(t: Tarikan) {
    if (!t.penutup || sedangBukaDaftar()) return;
    setMembukaDaftar(true);
    try {
      const { error } = await supabase.rpc('buka_kunci_tarikan_penutup', {
        p_tarikan_id: t.id,
        p_dikunci_pada: t.penutup.dikunci_pada,
      });
      if (error) { showToast(error.message, 'error'); return; }
      setRowTarikan(null);
      showToast('Daftar dibuka. Tinjau ulang sebelum melanjutkan.');
      await load();
    } catch {
      showToast('Gagal membuka daftar. Muat ulang jadwal lalu coba lagi.', 'error');
    } finally {
      setMembukaDaftar(false);
    }
  }
  const rowDrag = useDragDismiss(() => setRowTarikan(null));
  useBackDismiss(rowTarikan !== null, rowDrag.dismiss);
  const rowDlg = useDialog(rowTarikan !== null, { onClose: rowDrag.dismiss, label: 'Aksi tarikan' });

  async function load() {
    // Sudah ada data tampil → revalidate diam-diam: tanpa skeleton, gagal = toast.
    const silent = tarikanList.length > 0 || wargaList.length > 0;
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
          .order('nama', { ascending: true }),
      ]);
      // Supabase tak melempar — tanpa cek ini fetch gagal jadi "Belum ada
      // jadwal" palsu + cache tertimpa kosong.
      if (tarRes.error || wargaRes.error) throw tarRes.error ?? wargaRes.error;
      let tarikan = (tarRes.data as Tarikan[]) ?? [];

      // Nomor tarikan = urutan tanggal untuk yang BELUM ditarik; 'selesai'
      // terkunci. Bila revisi jadwal menggeser urutan (mis. tanggal diundur),
      // rapikan nomornya di sini agar "tarikan ke-" selalu ikut tanggal. Hanya
      // bendahara yang menulis — warga view-only ditolak RLS.
      if (isBendahara) {
        const changes = hitungUlangNomorJadwal(tarikan);
        if (changes.length) {
          await Promise.all(changes.map(c =>
            supabase.from('tarikan').update({ nomor: c.nomor }).eq('id', c.id)
          ));
          const nomorBaru = new Map(changes.map(c => [c.id, c.nomor]));
          tarikan = tarikan
            .map(t => (nomorBaru.has(t.id) ? { ...t, nomor: nomorBaru.get(t.id)! } : t))
            .sort((a, b) => a.nomor - b.nomor);
        }
      }

      setTarikanList(tarikan);
      setWargaList((wargaRes.data as Warga[]) ?? []);
      setPageCache('jadwal', { tarikanList: tarikan, wargaList: (wargaRes.data as Warga[]) ?? [] });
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

  const selesaiCount    = tarikanList.filter(t => t.status === 'selesai').length;
  const dijadwalCount   = tarikanList.filter(t => t.status === 'dijadwalkan' || t.status === 'berlangsung').length;
  const nextDijadwal    = tarikanList.find(t => t.status === 'dijadwalkan');
  const nextNomor       = tarikanList.reduce((max, t) => Math.max(max, t.nomor), 0) + 1;

  const anggotaAktif = wargaList.filter((w) => aktifPadaTarikan(w, tanggalHariIni()));
  const pesertaPilihan = useMemo(() => {
    if (!selectedTarikan || selectedTarikan.status === 'selesai') return wargaList;
    return pesertaTerkunci(selectedTarikan, wargaList);
  }, [selectedTarikan, wargaList]);

  if (selectedTarikan && perluPenutup(selectedTarikan)) {
    const awalPutaran = tarikanList.reduce((awal, t) =>
      t.status === 'selesai' && t.tanggal < awal ? t.tanggal : awal, selectedTarikan.tanggal);
    return (
      <SiapkanTarikanPenutup
        tarikan={selectedTarikan}
        awalPutaran={awalPutaran === selectedTarikan.tanggal ? '' : awalPutaran}
        onBack={() => { setSelectedTarikan(null); load(); }}
        onLocked={(penutup) => setSelectedTarikan({ ...selectedTarikan, penutup })}
      />
    );
  }

  if (selectedTarikan) {
    return (
      <AbsensiView
        tarikan={selectedTarikan}
        wargaList={pesertaPilihan}
        onBack={() => {
          setSelectedTarikan(null);
          load();
        }}
        onSaved={(result) => { posisiDaftar.current = 0; setLastResult(result); setShowSuccess(true); setSelectedTarikan(null); load(); }}
        onCancelled={() => { setSelectedTarikan(null); load(); }}
      />
    );
  }

  return (
    <div className="space-y-6 pb-2">
      <SuccessOverlay
        show={showSuccess}
        variant="honor"
        duration={2100}
        message={lastResult ? `Tarikan #${lastResult.tarikanNomor} selesai` : 'Iuran tersimpan & dihitung'}
        submessage={lastResult ? `Pendapatan kotor Sohibul Bait ${formatRupiahPlain(lastResult.sohibulBaitTerima)}` : undefined}
        onDone={() => setShowSuccess(false)}
      />
      {lastResult && (
        <ResultCard result={lastResult} onDismiss={() => setLastResult(null)} />
      )}
      {/* Kepala halaman = PageHeader bersama (30 Jul). Tanpa subjudul angka —
          hero tepat di bawah sudah memuat selesai/terjadwal/total; satu fakta
          satu suara. */}
      <PageHeader
        title="Jadwal Tarikan"
        /* Tombol muat-ulang 40px lebar (kotak sentuh tetap 44 lewat
           before:-inset-1): di 360px judul kurang 5px dan berakhir
           "Jadwal Tarika…" (audit 30 Jul). Delapan piksel yang dibebaskan
           cukup, tanpa mengecilkan huruf judul. */
        actions={<>
          <button onClick={load} aria-label="Muat ulang" className="press relative w-10 h-11 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors before:absolute before:-inset-1 before:content-['']">
            <RefreshCw className={`w-4 h-4 text-gray-500 dark:text-gray-400 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {/* Icon-only (pola tombol unduh Riwayat Aktivitas) — tiga aksi lepas
              bikin judul patah baris di 390px. */}
          {isBendahara && tarikanList.length > 0 && (
            <button
              onClick={() => {
                haptic();
                jalankanPdf(async () => {
                  const { generateJadwalPDF } = await import('../lib/generateJadwalPDF');
                  generateJadwalPDF(tarikanList);
                }, { mulai: 'Menyiapkan PDF…', gagal: 'Gagal membuat PDF. Coba muat ulang aplikasi.' });
              }}
              title="Unduh PDF"
              aria-label="Unduh PDF jadwal"
              aria-busy={pdfSibuk || undefined}
              className="press relative w-10 h-11 inline-flex items-center justify-center bg-white dark:bg-gray-800 border border-pilihan dark:border-pilihan-dark text-gray-700 dark:text-gray-300 rounded-xl rest-terang hover:bg-gray-50 dark:hover:bg-gray-700 before:absolute before:-inset-1 before:content-['']"
            >
              {pdfSibuk ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            </button>
          )}
          {/* NONAKTIF selama daftar belum termuat (29 Sep 2026). Nomor tarikan baru
              = nomor terbesar di `tarikanList` + 1, dan `total_warga` = jumlah
              `wargaList` — saat muat GAGAL (atau kunjungan pertama yang masih
              memuat) keduanya kosong, jadi formulir menawarkan "Tambah Tarikan #1"
              dan menyimpan `total_warga: 0` padahal RT sudah punya puluhan
              tarikan. Tabel `tarikan` tak punya batasan nomor unik, jadi tak ada
              yang menolaknya. Aturan yang sama dgn Kas RT & Kas Hadiran
              (`disabled={error}`), plus `loading` karena di sini angkanya
              diturunkan dari daftar itu sendiri. */}
          {isBendahara && (
            /* "Tarikan", bukan "Jadwal": toast sesudahnya berbunyi "Tarikan #N
               ditambahkan" — yang ditekan dan yang muncul memakai kata yang sama. */
            <TombolBuat label="Tarikan" ariaLabel="Tambah jadwal tarikan" disabled={loading || error} gagal={error} onClick={() => setCreatingTarikan(true)} />
          )}
        </>}
      />

      {/* Hero Jadwal (30 Agu 2026) — halaman ini satu-satunya tab bendahara tanpa
          hero, dan itu terlihat begitu kelima tab dijajarkan berdampingan.

          Ia MENGGANTIKAN pita StatRow, bukan menumpuk di atasnya. Versi pertama
          yang digambar melakukan yang kedua dan mendorong pita + seluruh daftar
          tarikan turun ~180px — menukar aksi dgn hiasan di permukaan yang justru
          permukaan KERJA (bendahara datang ke sini untuk memproses tarikan,
          bukan untuk membaca ringkasan). Karena kakinya menyerap ketiga hitungan
          itu, ongkos tingginya tinggal selisih hero-lawan-pita, bukan satu blok
          penuh.

          ANATOMI = `hero-emerald` + `HeroStats`, BUKAN komponen `HeroSaldo`.
          HeroSaldo dibangun di sekitar NOMINAL (`measure`/`amount` wajib, badan
          FitAmount 30–48px) dan halaman ini tak punya nominal; memaksanya masuk
          ke sana akan menyalahgunakan anatominya. Presedennya sudah ada &
          tertulis di HeroSaldo sendiri: hero Beranda juga bukan HeroSaldo, tapi
          kakinya memakai `HeroStats` yang sama. Kelas label/kaki disalin PERSIS
          dari HeroSaldo supaya ini tidak melahirkan dialek hero ketiga.

          Penjaga `loading || error` DIPERTAHANKAN kata demi kata dari pita lama,
          dan alasannya tak berubah sedikit pun: tanpa itu, pemuatan yang SELESAI
          DENGAN GAGAL menjatuhkan ketiga hitungan ke `0` lalu merendernya sebagai
          FAKTA — "0 Selesai · 0 Terjadwal · 0 Total" tepat di atas ErrorState
          "Gagal memuat data". Bendahara mempercayai angkanya. Kanon yang sama dgn
          "app kas DILARANG menyatakan nominal saat muat gagal", dan `audit:keadaan`
          tak menangkapnya sendiri karena ia memburu nominal ber-"Rp" sedangkan
          angka telanjang lewat begitu saja.

          Judul & keterangan SELALU dirender SAAT MEMUAT (isi "—" saat belum tahu),
          bukan disembunyikan: blok yang muncul dari NOL persis yang diburu
          `audit:lompat`, dan lantai `HERO_MIN_H` menahan sisanya.

          Saat muat GAGAL hero DISEMBUNYIKAN (29 Sep 2026) — kanon Kas Hadiran,
          Kas RT & Talangan yang sudah lebih dulu begitu. Hero berisi lima "—"
          tak menyatakan apa pun tapi mendorong "Gagal memuat data" ke y=410 @390px,
          separuh layar, sementara di keempat tab lain pesannya duduk di bawah
          judul. `error` di sini hanya menyala saat BELUM ada data (muat senyap
          yang gagal cuma menoast), jadi hero yang sudah berisi tak pernah hilang. */}
      {!error && (
      <div
        className="relative flex flex-col overflow-hidden saldo-card jadwal-utama"
        style={{ boxShadow: 'var(--hero-shadow)', minHeight: HERO_MIN_H }}
      >
        {/* Label di puncak, badan menempel ke dasar (`mt-auto`) — aturan hero
            yang sama dgn `HeroSaldo`: sisa lantai tak menggenang di bawah kaki
            statistik (terukur atas 24 lawan bawah 49px di semua lebar). */}
        <div className="relative flex flex-1 flex-col p-5">
          <p className="flex min-w-0 items-center gap-2 text-overline font-bold uppercase text-ink-sub">
            <Calendar className="h-4 w-4 shrink-0 text-brand-link dark:text-brand-linkDark" />
            <span className="potong-lentur">{nextDijadwal ? 'Tarikan Berikutnya' : 'Jadwal Tarikan'}</span>
          </p>
          <div className="mt-auto">
          {/* Dua baris DICADANGKAN di bawah 360px, dan angkanya diukur bukan
              ditebak: judul "Tarikan ke-19 · Min, 6 Sep 2026" muat satu baris di
              390/360 (hero 193/192px) tapi MELIPAT di 320px (214px). Tanpa
              cadangan itu keadaan memuat berhenti di 192px lalu melonjak 22px
              begitu data datang — geseran yang justru diburu `audit:lompat`, di
              lebar yang WAJIB pula (§1.4.10). Digerbang `max-[359px]:` supaya
              390/360 tak membayar 24px ruang kosong untuk baris yang di sana tak
              pernah ada. */}
          <p className="mt-2 text-subtitle font-bold leading-tight text-ink angka-prosa max-[359px]:min-h-[3rem]">
            {loading || error
              ? '—'
              : nextDijadwal
                ? <MetaPisah as="span" bagian={[`Tarikan ke-${nextDijadwal.nomor}`, formatTanggal(nextDijadwal.tanggal)]} />
                : 'Belum ada tarikan terjadwal'}
          </p>
          <p className="mt-2 text-body angka-prosa text-ink-sub">
            {loading || error
              ? 'Sohibul Bait —'
              : nextDijadwal
                /* Tanpa titik dua, nama dibedakan lewat tebal — sama dgn hero
                   Jadwal warga (keputusan user 26 Sep 2026). WA & PDF tetap
                   memakai titik dua: di teks polos & kertas itulah pemisahnya. */
                ? <>Sohibul Bait <span className="font-semibold text-ink">{namaSohibul(nextDijadwal)}</span></>
                : 'Tambahkan tarikan lewat tombol di atas.'}
          </p>
          <HeroStats
            className="mt-4 pt-2"
            items={[
              { label: 'Selesai', value: loading || error ? '—' : selesaiCount },
              { label: 'Terjadwal', value: loading || error ? '—' : dijadwalCount },
              { label: 'Total', value: loading || error ? '—' : tarikanList.length },
            ]}
          />
          </div>
        </div>
      </div>
      )}

      {/* List — cross-fade skeleton → konten */}
      <CrossFade loading={loading} skeleton={(
        <div className="space-y-2">
        {/* Baris label kelompok ("Terjadwal") ikut dicadangkan — kotaknya lahir
            dari tangga huruf yang sama, jadi kartu tak turun saat data datang. */}
        <p className="text-micro" aria-hidden="true"><span className="inline-block h-2.5 w-20 align-middle rounded-full skeleton" /></p>
        <div className="bg-surface rounded-3xl border border-line lift overflow-hidden">
          {/* Kepala bulan */}
          <p className="px-4 pt-5 pb-1 text-micro" aria-hidden="true"><span className="inline-block h-2.5 w-24 align-middle rounded-full skeleton" /></p>
          {[...Array(5)].map((_, i) => (
            <div key={i} className={`flex items-center gap-2 px-4 py-4 [--di-l:3.5rem] [--di-r:1rem] ${i < 4 ? 'divide-inset' : ''}`}>
              <div className="w-8 h-8 skeleton rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 skeleton rounded-lg w-3/5" />
                <div className="h-3 skeleton rounded-lg w-2/5" />
              </div>
              <div className="h-6 w-16 skeleton rounded-lg shrink-0" />
            </div>
          ))}
        </div>
        </div>
      )}>
        {error ? (
        <ErrorState onRetry={() => load()} retrying={loading} />
      ) : tarikanList.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="Belum ada jadwal"
          subtitle={isBendahara
            ? 'Buat jadwal tarikan pertama — Sohibul Bait & tanggalnya.'
            : 'Jadwal tarikan akan muncul setelah dibuat oleh bendahara.'}
          action={isBendahara
            ? { label: 'Tambah jadwal', icon: Plus, onClick: () => { haptic(); setCreatingTarikan(true); } }
            : undefined}
        />
      ) : (
        <div className="space-y-5">
        {kelompokJadwal(tarikanList).map((kelompok) => (
        <section key={kelompok.id} aria-labelledby={`jadwal-${kelompok.id}`} className="space-y-2">
        <LabelKelompok id={`jadwal-${kelompok.id}`}>{kelompok.label}</LabelKelompok>
        <div className="bg-surface rounded-3xl border border-line lift overflow-hidden">
          {kelompokBulan(kelompok.isi).map((bulan, bi) => (
          <div key={bulan.kunci}>
          <KepalaBulan label={bulan.label} pertama={bi === 0} />
          {bulan.isi.map((t, idx) => {
            const lh = labelHariTarikan(t);
            const isLast    = idx === bulan.isi.length - 1;
            const isSelesai = t.status === 'selesai';
            const isNext    = t.id === nextDijadwal?.id;

            return (
              <div
                key={t.id}
                /* Tanpa garis tepi kiri di baris berikutnya (25 Des 2026): baris itu
                   kini selalu membuka kartu Terjadwal, jadi garisnya terpotong
                   lengkung sudut kartu dan `border-l` menggeser isinya 1px dari
                   baris di bawahnya. Sinyalnya tetap dua: posisi teratas dan
                   satu-satunya tombol yang berlabel kata ("Proses"). */
                className={`rise baris-lentur [--ubin:2.55rem] flex items-center gap-2 px-4 py-3 [--di-l:3.5rem] [--di-r:1rem] transition-colors duration-ketuk ${!isLast ? 'divide-inset' : ''}`}
              >
                {/* Nomor tarikan — INDEKS, bukan judul (24 Agu 2026).
                    Dulu `text-subtitle font-bold`: ukuran & bobot yang persis sama
                    dgn nama Sohibul Bait di sebelahnya, jadi di 71 baris mata
                    membaca dua kolom yang sama-sama berteriak dan yang menang
                    justru angkanya — padahal yang dicari warga adalah NAMA.
                    Turun ke tangga caption (13px, semibold): tetap terbaca
                    (#334155 ≈ 10,4:1), tetap `tabular-nums`.
                    UBIN sejak 26 Des 2026, sewarna ubin nomor Jadwal warga. 32px +
                    `gap-2` = lebar yang sama dgn 28px + `gap-3`, jadi kolom nama
                    tak kehilangan 1px pun. */}
                <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-caption font-semibold tabular-nums bg-brand-tint dark:bg-brand-tint-gelap text-ink-sub dark:text-gray-200">
                  {t.nomor}
                </span>

                {/* Nama + tanggal = satu blok RAPAT. Tombol aksi pindah ke level
                    baris (bukan sebaris dengan nama): saat tombol 44px ikut di
                    dalam baris nama, kotak baris pertama jadi setinggi 44px dan
                    tanggal terlempar ±30px ke bawah — nama & tanggalnya terbaca
                    seperti dua hal terpisah, tinggi baris ±98px. */}
                <div className="flex-1 min-w-0">
                  {/* line-clamp-2, bukan truncate: kolom ini 103–178px, sedangkan
                      nama ber-nickname ("Nisan Nasrullah ( Icang )") butuh ~200px.
                      Nickname justru bagian yang dikenal warga — lebih baik baris
                      tumbuh 1 baris daripada nama dipotong elipsis. */}
                  <p className={`text-pretty text-body font-semibold line-clamp-2 leading-snug break-words ${isSelesai ? 'text-ink-sub dark:text-gray-400' : 'text-gray-900 dark:text-gray-100'}`}>
                    {t.sohibul_bait ? t.sohibul_bait.nama : <span className="font-medium text-ink-faint dark:text-gray-400">{SOHIBUL_KOSONG}</span>}
                  </p>
                  <MetaPisah className="text-caption font-medium text-ink-faint dark:text-gray-400 mt-0.5" bagian={[
                    formatTanggal(t.tanggal),
                    lh && <LabelHari label={lh} />,
                    (t.penutup || perluPenutup(t)) && <span className="text-ink-sub font-semibold">Tarikan penutup</span>,
                  ]} />
                </div>

                <div className="shrink-0">
                    {isBendahara ? (
                      /* <390px (dulu <360): dua tombol 44px berdempetan & masuk 8px
                         ke bantalan kanan (glyph-nya 20px di tengah kotak, jadi tetap
                         berjarak). 16px itu persis yang kurang: tanggal "Jum, 15 Jan
                         2027" terbelah jadi "Jum," / "15 Jan 2027" di 320px. */
                      <div className="aksi-lentur flex items-center gap-2 max-[389px]:gap-0 max-[389px]:-mr-2 shrink-0">
                        {isSelesai && !t.penutup ? (
                          <button
                            onClick={() => bukaAbsensi(t)}
                            /* Nama IKUT NOMOR TARIKAN (30 Agu 2026). Sebelumnya
                               string tetap "Hitung Ulang", dan daftar ini punya
                               18 tarikan selesai — jadi 18 tombol dgn nama yang
                               sama persis. Yang melihat layar membedakannya dari
                               BARIS tempat ia duduk; yang memakai pembaca layar
                               atau Voice Control iOS hanya punya namanya, dan
                               "Hitung Ulang" mengembalikan delapan belas jawaban.
                               Polanya bukan hal baru: dua tetangga langsungnya
                               di baris yang SAMA sudah begini sejak lama
                               (`Proses tarikan #N`, `Aksi lainnya tarikan #N`) —
                               tombol ini satu-satunya yang terlewat. */
                            title={`Hitung ulang tarikan #${t.nomor}`}
                            aria-label={`Hitung ulang tarikan #${t.nomor}`}
                            /* Tanpa bingkai (4 Agu 2026). Daftar ini 71 baris, dan
                               dulu tiap barisnya membawa satu–dua kotak bergaris
                               `control` yang identik: berjejer ke bawah, ia terbaca
                               seperti formulir, bukan daftar. Dua alasan konkret,
                               bukan selera:
                                 • DESIGN.md §Cards melarang "kotak abu bergaris" di
                                   DALAM kartu — fill datar, bukan bingkai.
                                 • Ikonnya `text-gray-400`, padahal abu di app ini
                                   sinyal kontrol INAKTIF. Tombol aktif memakai
                                   kostum nonaktif; itu yang bikin barisnya terasa
                                   mati. `.btn-secondary` (resep sekunder kanonik)
                                   pun memakai gray-600/300, bukan 400.
                               Affordance TIDAK dikurangi: 44px tetap, lapisan
                               tekan tetap, `title`+`aria-label` tetap. Yang hilang
                               cuma garisnya. */
                            className="w-11 h-11 rounded-xl text-ink-faint dark:text-gray-300 inline-flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800 active:bg-gray-100 dark:active:bg-gray-800 active:scale-[0.97] transition cursor-pointer disabled:opacity-70"
                          >
                            <RefreshCw className="w-5 h-5" />
                          </button>
                        ) : isNext && t.status !== 'selesai' ? (
                          // Giliran berikutnya = satu-satunya baris yang tombolnya BERLABEL.
                          <button
                            onClick={() => bukaAbsensi(t)}
                            aria-label={`Proses tarikan #${t.nomor}`}
                            /* Di bawah 360px tombol ini jadi kotak 44px & labelnya
                               `sr-only` (26 Sep 2026): pil berlabel + tombol menu
                               menyisakan 53px untuk nama @320, dan "Carduki"
                               terbelah jadi "Carduk / i". Nama aksesibelnya tetap
                               "Proses" (sr-only tetap di pohon aksesibilitas) dan
                               fill brand tetap menandai giliran berikutnya.
                               360–389px (25 Des 2026): ikonnya dilepas & bantalan
                               12px, katanya TETAP. Pil penuh menyisakan ±78px untuk
                               nama, jadi baris TERPENTING di daftar ini satu-satunya
                               yang pecah empat baris ("Riduan / Tagor", "Min, /
                               3 Jan 2027") di lebar HP Android paling umum — lebih
                               buruk daripada di 320px, yang sudah punya katupnya. */
                            className="btn-brand flex items-center justify-center gap-2 min-h-[44px] px-4 max-[389px]:px-3 max-[359px]:w-11 max-[359px]:px-0 text-caption active:scale-[0.97] active:opacity-90 transition duration-ketuk"
                          >
                            {/* ▶, bukan ⟳: ⟳ milik "Hitung ulang". Tanpa keadaan
                                "Memproses…" (27 Des 2026): editor menggantikan daftar
                                di saat yang sama, jadi label itu tak pernah tampil —
                                kecuali sesudah Kembali, saat penandanya tertinggal dan
                                tombolnya mati sampai pindah tab. */}
                            <Play className="w-3 h-3 min-[360px]:max-[389px]:hidden max-[359px]:w-4 max-[359px]:h-4" />
                            <span className="max-[359px]:sr-only">{perluPenutup(t) ? 'Siapkan' : 'Proses'}</span>
                          </button>
                        ) : null /* Terjadwal lain: "Proses tarikan" ada di balik ⋮
                             (27 Des 2026). 40 segitiga ▷ identik berderet untuk
                             pekerjaan yang hanya sesekali dilakukan di luar giliran;
                             kolom nama ikut bertambah 52px. */}

                        {/* Aksi sekunder (WA + Revisi) dilipat ke sheet →
                            baris tetap lega, nama Sohibul tak cepat terpotong.
                            Tarikan yang SUDAH ditarik ('selesai') tak bisa
                            direvisi jadwalnya — cukup "Hitung Ulang". */}
                        {!isSelesai && (
                          <button
                            onClick={() => { haptic(); setRowTarikan(t); }}
                            title="Aksi lainnya"
                            aria-label={`Aksi lainnya tarikan #${t.nomor}`}
                            /* Tanpa bingkai — alasan sama dgn "Hitung Ulang" di atas.
                               Di baris terjadwal ini justru paling terasa: dulu ada
                               DUA kotak sederajat bersebelahan (Play + ⋮) sehingga
                               aksi utama baris tak punya penekanan. */
                            className="w-11 h-11 rounded-xl text-ink-faint dark:text-gray-300 inline-flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-800 active:bg-gray-100 dark:active:bg-gray-800 active:scale-[0.97] transition cursor-pointer"
                          >
                            <MoreVertical className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <Tag tone="neutral">
                        {isSelesai ? 'Selesai' : 'Terjadwal'}
                      </Tag>
                    )}
                </div>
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
      </CrossFade>

      {editingTarikan && (
        <EditTarikanModal
          tarikan={editingTarikan}
          tarikanList={tarikanList}
          wargaList={anggotaAktif}
          onClose={() => setEditingTarikan(null)}
          onSaved={() => { setEditingTarikan(null); load(); }}
        />
      )}

      {creatingTarikan && (
        <TambahTarikanModal
          nextNomor={nextNomor}
          tarikanList={tarikanList}
          wargaList={wargaList}
          onClose={() => setCreatingTarikan(false)}
          onSaved={() => { setCreatingTarikan(false); load(); }}
        />
      )}

      {/* Sheet aksi sekunder per tarikan: bagikan WA + revisi jadwal */}
      {rowTarikan && (
        <div className="fixed inset-0 z-overlay flex items-end" onClick={rowDrag.dismiss}>
          <div className={`sheet-backdrop absolute inset-0 bg-black/40 backdrop-blur-sm ${rowDrag.dismissing ? 'sheet-backdrop-out' : ''}`} />
          <div
            ref={rowDlg.panelRef}
            {...rowDlg.panelProps}
            className="sheet-panel float relative w-full max-w-lg mx-auto bg-surface rounded-t-3xl p-5 pb-sheet"
            onClick={(e) => e.stopPropagation()}
            style={rowDrag.style}
          >
            <div className="-mt-2 mb-4 py-2 flex justify-center touch-none cursor-grab active:cursor-grabbing" {...rowDrag.handlers}>
              <div className="w-10 h-1 bg-gray-200 dark:bg-gray-700 rounded-full" />
            </div>
            <h2 className="text-subtitle font-bold text-ink dark:text-gray-100 leading-snug">
              Tarikan #{rowTarikan.nomor} · {namaSohibul(rowTarikan)}
            </h2>
            <p className="text-caption text-ink-faint dark:text-gray-400 mt-0.5">{formatTanggal(rowTarikan.tanggal)}</p>
            <div className="space-y-2 mt-4">
              {rowTarikan.status !== 'selesai' && rowTarikan.id !== nextDijadwal?.id && (
                <button
                  onClick={() => { setRowTarikan(null); bukaAbsensi(rowTarikan); }}
                  className="press w-full flex items-center gap-3 p-4 rounded-xl bg-white dark:bg-gray-800 border border-pilihan dark:border-pilihan-dark text-gray-700 dark:text-gray-300 text-body font-semibold"
                >
                  <Play className="w-4 h-4" /> {perluPenutup(rowTarikan) ? 'Siapkan tarikan penutup' : 'Proses tarikan'}
                </button>
              )}
              {rowTarikan.status !== 'selesai' && !rowTarikan.penutup && !perluPenutup(rowTarikan) && (
                <button
                  onClick={() => {
                    haptic();
                    openWa(null, pesanTarikan(rowTarikan.nomor, rowTarikan.tanggal, namaSohibul(rowTarikan), rowTarikan.jumlah_per_orang));
                    setRowTarikan(null);
                  }}
                  className="press w-full flex items-center gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-body font-semibold"
                >
                  <MessageCircle className="w-4 h-4" /> Bagikan pengingat WhatsApp
                </button>
              )}
              {!rowTarikan.penutup && <button
                onClick={() => { setRowTarikan(null); setEditingTarikan(rowTarikan); }}
                className="press w-full flex items-center gap-3 p-4 rounded-xl bg-white dark:bg-gray-800 border border-pilihan dark:border-pilihan-dark text-gray-700 dark:text-gray-300 text-body font-semibold"
              >
                <Pencil className="w-4 h-4" /> Revisi jadwal
              </button>}
              {rowTarikan.penutup && rowTarikan.status === 'dijadwalkan' && (
                <button
                  type="button"
                  onClick={() => void bukaKunci(rowTarikan)}
                  disabled={membukaDaftar}
                  className="btn-secondary w-full min-h-11 p-3 text-body"
                >
                  {membukaDaftar ? 'Membuka daftar…' : 'Buka Kunci & Tinjau Ulang'}
                </button>
              )}
              {rowTarikan.penutup && rowTarikan.status === 'selesai' && (
                <p className="text-body text-ink-sub">Daftar penutup sudah dikunci. Rincian tersedia di Kas Hadiran.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FAB "Proses" DIBUANG (audit 29 Jul): di halaman ini dia menutup tombol
          aksi milik salah satu baris (tumpang tindih 44×39px, area tap penuh)
          dan isinya duplikat — baris giliran berikutnya sudah punya tombol
          "Proses" berlabel brand sendiri, ditambah edge kiri sebagai penanda. */}
    </div>
  );
}
