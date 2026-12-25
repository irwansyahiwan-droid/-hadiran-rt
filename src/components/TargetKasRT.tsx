import { useSaving } from '../lib/hooks';
import { useEffect, useState } from 'react';
import { Target, Pencil, Trophy, CalendarClock, Plus, Trash2, PartyPopper } from 'lucide-react';
import { useDragDismiss } from '../hooks/useDragDismiss';
import { useBackDismiss } from '../hooks/useBackDismiss';
import { useDialog } from '../hooks/useDialog';
import { useJagaIsian } from '../hooks/useJagaIsian';
import { useGalatKolom } from '../hooks/useGalatKolom';
import GalatKolom from './GalatKolom';
import ConfirmDestruktif from './ConfirmDestruktif';
import { useAuthContext } from '../context/AuthContext';
import { formatRupiahPlain, haptic, ikatFrasa, tanggalUtuh, selisihHari, tanggalSetahunLagi } from '../lib/utils';
import { showToast } from '../lib/toast';
import { getTargetKasRT, setTargetKasRT, clearTargetKasRT, type TargetKasRT as Target_ } from '../lib/pengaturan';
import { useKolomNominal } from '../lib/kolomNominal';
import MetaPisah from './MetaPisah';

/** `saldo` = `null` selama saldo halaman TAK DIKETAHUI (masih memuat tanpa
 *  cache). Dulu kartu ini hanya menjaga fetch-nya SENDIRI: kalau mutasi Kas RT
 *  gagal dimuat sementara target berhasil, ia menyatakan "0% terkumpul ·
 *  Rp0 / Rp25.000.000 · Kurang Rp25.000.000" — nol yang lahir dari list kosong,
 *  terbaca sbg fakta (terukur 25 Sep 2026). Saat gagal tanpa cache, KasRT tak
 *  merender kartu ini sama sekali, sama dgn hero. */
export default function TargetKasRT({ saldo, saldoPada }: { saldo: number | null; saldoPada?: (tanggal: string) => number }) {
  const { isBendahara } = useAuthContext();
  const [target, setTarget] = useState<Target_ | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [gagal, setGagal] = useState(false);
  const [editing, setEditing] = useState(false);
  const [baru, setBaru] = useState(false);   // "Tetapkan target <tahun>" sesudah berakhir

  async function load() {
    try {
      setTarget(await getTargetKasRT());
    } catch {
      // Gagal baca ≠ target belum ada. Menawarkan "Tetapkan Target" di sini
      // membuat bendahara meng-upsert di atas target lama yang masih hidup.
      setGagal(true);
    }
    setLoaded(true);
  }
  useEffect(() => { load(); }, []);

  /* Selama fetch-nya SENDIRI kartu ini dulu `return null` — nol ruang, lalu
     muncul utuh 147px sekaligus. Kartunya dirender TANPA syarat oleh KasRT,
     jadi kemunculannya mendorong semua yang di bawahnya: grafik, rekap, dan
     seluruh daftar mutasi. Terukur 19 Agu 2026 sbg penyumbang TUNGGAL terbesar
     geseran Kas RT (bersama SmartInsight: grafik turun ~175px; CLS halaman
     0,107 warga / 0,118 bendahara, ambang "baik" Google 0,1).

     Skeletonnya BERBENTUK anatomi aslinya, bukan slab setinggi tetap — pelajaran
     yang sama dgn skeleton hero JadwalWarga: tinggi tetap akan salah begitu
     judul melipat (`line-clamp-2`) atau kaki kartu membungkus di teks 200%.
     Dengan struktur yang sama ia melipat di titik yang SAMA. Diukur ulang
     30 Sep 2026 sesudah subjudul dibuang & kaki disusun ulang di <380px
     (fetch `pengaturan` ditahan, kerangka lawan kartu asli):
       380–430px  142 / 146 lawan 143,7 / 147,7   (+1,7)
       360–375px  165 / 169 lawan 166,5 / 170,5   (+1,5)
     Dulu 320px meleset 54,5px (kaki membungkus, batang kerangka tidak).
     SISA +6,8…+10,8px hanya saat JUDUL melipat dua baris (320–340px, dan
     360px bendahara karena tombol ubah): judulnya teks bebas bendahara yang
     belum diketahui selagi memuat, jadi kerangka tak bisa tahu panjangnya.
     `audit:lompat` hanya mengukur 390px, jadi angka di atas diukur manual.

     Tombol ubah ikut `isBendahara` persis seperti kartu asli: kalau tidak,
     warga dapat skeleton 36px lebih lebar dari isi yang menggantikannya. */
  if (!loaded || saldo === null) {
    return (
      <div aria-hidden="true" className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="skeleton w-8 h-8 rounded-xl shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="skeleton h-[22px] w-3/5 rounded-full" />
            </div>
          </div>
          {isBendahara && <div className="skeleton w-9 h-9 -mr-1 rounded-xl shrink-0" />}
        </div>
        <div className="skeleton h-3 rounded-full" />
        {/* Kaki: struktur & kelas susun-sempit yang SAMA dgn kartu asli
            (`contents` + `order` di <380px), supaya kerangka melipat di titik
            yang sama. Batang yang pindah baris dibungkus span `basis-full`
            agar lebarnya sendiri tetap lebar teks, bukan selebar kartu. */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="basis-full flex items-center justify-between gap-2 max-[379px]:contents">
            <div className="skeleton h-[17px] w-28 rounded-full max-[379px]:order-1" />
            <span className="max-[379px]:order-3 max-[379px]:basis-full"><span className="skeleton block h-[15px] w-32 rounded-full" /></span>
          </div>
          <div className="basis-full flex items-center justify-between max-[379px]:contents">
            <div className="skeleton h-[15px] w-24 rounded-full max-[379px]:order-2" />
            <span className="max-[379px]:order-4 max-[379px]:basis-full"><span className="skeleton block h-[15px] w-28 rounded-full" /></span>
          </div>
        </div>
      </div>
    );
  }
  if (gagal) return null; // kartu opsional — sembunyikan, jangan mengarang keadaan
  if (!target && !isBendahara) return null;

  // Kosong → ajakan set target (bendahara saja)
  if (!target) {
    return (
      <>
        <button
          onClick={() => { haptic(); setEditing(true); }}
          className="press w-full flex items-center gap-3 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-700 px-4 py-4 text-left hover:border-emerald-400 hover:bg-emerald-50/40 dark:hover:bg-emerald-900/10 transition-colors"
        >
          <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
            <Target className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-body font-bold text-gray-800 dark:text-gray-100">Tetapkan Target Kas RT</span>
            <span className="block text-caption text-gray-500 dark:text-gray-400">Mis. dana 17 Agustus — pacu semangat warga</span>
          </span>
          <Plus className="w-4 h-4 text-gray-400 shrink-0" />
        </button>
        {editing && <EditSheet onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
      </>
    );
  }

  const hari = target.tanggal ? selisihHari(target.tanggal) : null; // hari KALENDER, zona perangkat (lihat utils)
  /* Tenggat LEWAT → target dinilai dgn saldo PER TENGGAT, bukan saldo hari
     ini (21 Okt 2026, kata disetujui user). Dulu iuran Januari bisa mencetak
     "Target tercapai!" untuk target akhir tahun lalu yang gagal — dan
     pengeluaran Januari membalik target yang tercapai jadi "Kurang …".
     Terlihat lewat sapuan ber-JAM 2 Jan 2027; tak satu pun sapuan "hari ini"
     bisa melihatnya karena semuanya berjalan sebelum tenggat. */
  const berakhir = hari !== null && hari < 0;
  const nilai = berakhir && saldoPada ? saldoPada(target.tanggal!) : saldo;
  const tercapai = nilai >= target.nominal;
  const pct = target.nominal > 0 ? Math.min(100, Math.max(0, (nilai / target.nominal) * 100)) : 0;
  const sisa = Math.max(0, target.nominal - nilai);

  let deadline: string[] | null = null;
  const deadlineLewat = berakhir && !tercapai;
  const bawaanBaru: Target_ | null = berakhir && target.tanggal
    ? { ...target, tanggal: tanggalSetahunLagi(target.tanggal) } : null;
  if (target.tanggal && hari !== null) {
    const d = new Date(target.tanggal);
    const tgl = tanggalUtuh(d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }));
    /* Tanggal & "N hari lagi" masing-masing satu kesatuan (spasi tak-putus):
       di 320px baris ini dulu patah jadi "…96 hari" + "lagi" sendirian. */
    /* Hari tenggat = "hari ini", bukan "0 hari lagi" (20 Okt 2026, persetujuan
       user; terlihat lewat sapuan ber-JAM 31 Des). Sesudahnya SATU bagian
       "Berakhir <tgl>": angka kartu kini milik tanggal itu, bukan hari ini. */
    deadline = berakhir ? [`Berakhir\u00A0${tgl}`]
      : [tgl, hari > 0 ? `${hari}\u00A0hari\u00A0lagi` : 'hari\u00A0ini'];
  }

  return (
    <>
      <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${tercapai ? 'bg-emerald-500/15 dark:bg-emerald-400/15' : 'bg-emerald-100 dark:bg-emerald-900/30'}`}>
              {tercapai
                ? <Trophy className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                : <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
            </span>
            <div className="min-w-0">
              {/* line-clamp-2, bukan truncate: keterangan target itu teks bebas
                  dari bendahara. Default "Target Saldo Kas RT Akhir Tahun" saja
                  sudah kurang 3px di 360px → kata terakhir hilang jadi "…Tahu…".
                  Judul = identitas kartu; biarkan melipat (pola sama judul
                  transaksi Beranda). */}
              <p className="text-body font-bold text-balance text-gray-900 dark:text-gray-100 line-clamp-2 leading-snug">{ikatFrasa(target.keterangan || 'Target Kas RT')}</p>
              {/* Subjudul "Target Rp…" DIBUANG (30 Sep 2026, varian B dipilih
                  user dari render terang & gelap). Nominal target sudah
                  tertulis di pecahan kaki bar ("Rp18.906.000 / Rp25.000.000"),
                  jadi kartu ini menyebutnya DUA kali dalam 60px. Kini kepala
                  kartu satu judul sejajar ikon, dan target disebut sekali — di
                  tempat ia dibandingkan dgn saldo. */}
            </div>
          </div>
          {isBendahara && (
            <button
              onClick={() => { haptic(); setEditing(true); }}
              aria-label="Ubah target"
              /* Dua hal, keduanya menyusul aturan yang SUDAH ditegakkan di tempat
                 lain — call-site ini yang tertinggal.

                 1. Warna. `text-gray-400` dicabut: abu di app ini SINYAL KONTROL
                    INAKTIF, jadi ikon AKSI yang aktif tak boleh memakainya.
                    Persis alasan yang tertulis di tombol baris Jadwal.tsx dan
                    pensil baris KelolaAnggota.tsx (keduanya dibetulkan 4 Agu);
                    pensil ini peer sejatinya dan luput. Tombol "Tutup" app SENGAJA
                    tetap gray-400 — dismiss memang low-emphasis, dan keenamnya
                    seragam; yang salah cuma ikon aksi yang menyamar nonaktif.
                    Ini BUKAN cacat kontras: `text-gray-400` di-remap #475569 di
                    terang, dan lolos 3:1 di gelap — `audit:kontras-nonteks` 688
                    sampel 0 gagal. Yang salah maknanya, dan tak ada sapuan yang
                    bisa melihat itu.

                 2. Area sentuh. `-inset-1` (4px) menghasilkan 44px TEPAT di 390px,
                    tapi cuma 42px di 360px — lebar acuan app: di sana pelebarannya
                    mentok tepi kartu dan `elementFromPoint` menjawab KARTU, bukan
                    tombol. Niatnya jelas 44 (§ambang app), mendaratnya 42, dan tak
                    ada komentar yang menyatakan 42 disengaja → kelewatan, bukan
                    keputusan. `-inset-1.5` (6px) menyisakan margin supaya 2px yang
                    termakan tepi tak menjatuhkannya lagi. Tetangganya blok teks,
                    bukan target lain, jadi aturan "dua target yang dilebarkan wajib
                    dijarakkan ≥ pelebarannya" tetap aman. */
              className="press relative w-9 h-9 -mr-1 inline-flex items-center justify-center rounded-xl text-ink-faint dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors before:absolute before:-inset-1.5 before:content-['']"
            >
              <Pencil className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Progress bar */}
        <div
          className="h-3 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progress target ${target.keterangan || 'Kas RT'}`}
        >
          {/* Mulai dari emerald-600: fill informatif (role=progressbar) wajib ≥3:1
              vs track gray-100 (WCAG 1.4.11) — ujung from-emerald-400 lama 1,8:1 */}
          <div
            className={`h-full w-full origin-left rounded-full transition-transform duration-rayakan ease-out batang-progres dark:bg-gradient-to-r dark:from-emerald-600 ${tercapai ? 'dark:to-brand' : 'dark:to-emerald-700'}`}
            style={{ transform: `scaleX(${Math.min(pct, 100) / 100})` }}
          />
        </div>

        {/* Kaki bar progres: status di kiri, angka mentahnya di kanan. Angka
            kanan sengaja SATU TIER di bawah persentase (micro, bukan caption) —
            hierarkinya memang begitu (warnanya pun sudah redup lawan emerald
            tebal di kiri), dan pada 360px keduanya di caption butuh 300px
            sedangkan barisnya cuma 294: kurang 6px, cukup untuk memecah
            "66% terkumpul" jadi dua baris dengan "/" menggantung di ujung.
            JANGAN tambahkan `whitespace-nowrap` di sini: dicoba 17 Agu dan
            memang merapikan 360px, tapi saat teks dasar browser 200% baris ini
            kehilangan satu-satunya jalan melipatnya → geser samping Kas RT
            melonjak 117px menjadi 258px. Membungkus adalah katup pengamannya.

            SUSUNAN SEMPIT (<380px, 30 Sep 2026, varian R dipilih user). Baris
            pertama butuh 294px (98 + 8 + 188) dan membungkus di bawah ±358px;
            baris kedua TAK membungkus, jadi ia dipencet — "Kurang" terbelah
            dari nominalnya & tanggal patah jadi dua baris, kartu 191px. Di
            360px (lebar acuan) ia belum membungkus tapi sudah MENEMPEL: sisa
            ±4px, "Rp6.094.000" langsung disusul ikon kalender. Batas 379px =
            batas sempit yang sudah dipakai Talangan; di 375px susunan dua baris
            masih lega, tapi 360–371px tidak. Di bawah batas itu kedua baris
            jadi `display: contents` dan keempat potongannya
            diurut ulang di satu wadah flex-wrap: persen + "Kurang" sebaris
            (98 + 125 muat di 256px), lalu pecahan, lalu tanggal → tiga baris
            utuh, kartu 176px. Urutan DOM (= urutan pembaca layar) tak
            berubah; yang diurut ulang cuma tampilan. Tak ada `nowrap` —
            katup pengaman di atas tetap berlaku. Kerangka di atas mencermin
            struktur yang SAMA. */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="basis-full flex flex-wrap items-center justify-between gap-2 max-[379px]:contents">
            <span className="inline-flex items-center gap-1 text-caption font-bold angka-prosa text-emerald-700 dark:text-emerald-400 max-[379px]:order-1">
              {tercapai ? <><PartyPopper className="w-3.5 h-3.5" /> Target tercapai!</> : `${Math.round(pct)}% terkumpul`}
            </span>
            <span className="font-display text-micro text-gray-500 dark:text-gray-400 tabular-nums max-[379px]:order-3 max-[379px]:basis-full">
              {formatRupiahPlain(Math.max(0, nilai))} / {formatRupiahPlain(target.nominal)}
            </span>
          </div>

          <div className="basis-full flex items-center justify-between text-micro text-gray-500 dark:text-gray-400 max-[379px]:contents">
            <span className="max-[379px]:order-2">
              {tercapai ? 'Lebih ' : 'Kurang '}
              <span className="font-display tabular-nums">
                {formatRupiahPlain(tercapai ? nilai - target.nominal : sisa)}
              </span>
            </span>
            {deadline && (
              <span className={`inline-flex items-center gap-1 max-[379px]:order-4 max-[379px]:basis-full ${deadlineLewat ? 'text-warn dark:text-amber-400 font-semibold' : ''}`}><CalendarClock className="w-3 h-3 shrink-0" /><MetaPisah as="span" bagian={deadline} /></span>
            )}
          </div>
        </div>

        {/* Ajakan target BARU sesudah tenggat (21 Okt 2026, kata & isian
            bawaan disetujui user). Tanpa ini tiap 1 Januari kartu cuma
            berkata "Berakhir …" dan bendahara harus INGAT sendiri bahwa
            target tahun ini belum ada. Isian bawaan = target lama dgn batas
            waktu maju ke tahun pertama sesudah hari ini; menyimpannya
            menimpa target lama (app memang menyimpan SATU target). Warga tak
            melihatnya — mereka tetap membaca hasil akhir target lama.
            Kerangka tak meniru tombol ini: keadaannya baru diketahui sesudah
            target termuat, jadi bendahara mendapat satu geseran ±60px di
            muat pertama sesudah tenggat, sekali setahun. */}
        {berakhir && isBendahara && bawaanBaru && (
          <button
            onClick={() => { haptic(); setBaru(true); }}
            className="btn-secondary mt-4 w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-3"
          >
            <Plus className="w-4 h-4" />
            Tetapkan target {bawaanBaru.tanggal!.slice(0, 4)}
          </button>
        )}
      </div>

      {editing && (
        <EditSheet
          initial={target}
          onClose={() => setEditing(false)}
          onSaved={() => { setEditing(false); load(); }}
        />
      )}
      {baru && bawaanBaru && (
        <EditSheet
          bawaan={bawaanBaru}
          onClose={() => setBaru(false)}
          onSaved={() => { setBaru(false); load(); }}
        />
      )}
    </>
  );
}

// ── Sheet edit/set target ──────────────────────────────────
/** `initial` = mode UBAH (judul "Ubah", ada Hapus). `bawaan` = mode TETAPKAN
 *  dgn isian awal (target baru sesudah yang lama berakhir). */
function EditSheet({ initial, bawaan, onClose, onSaved }: { initial?: Target_; bawaan?: Target_; onClose: () => void; onSaved: () => void }) {
  const isi = initial ?? bawaan;
  const [nominal, setNominal] = useState(isi?.nominal ?? 0);
  // Kursor tak melompat ke ujung saat digit di tengah dikoreksi (lihat kolomNominal).
  const kolomNominal = useKolomNominal(nominal, setNominal);
  const [keterangan, setKeterangan] = useState(isi?.keterangan ?? '');
  const [tanggal, setTanggal] = useState(isi?.tanggal ?? '');
  const [saving, setSaving, sedangSimpan] = useSaving();
  const galat = useGalatKolom();
  /* Hapus target lewat ConfirmDestruktif (14 Sep 2026) — dulu tombolnya
     langsung menghapus, satu-satunya aksi merusak di app yang lolos dari
     kanon "semua aksi merusak lewat ConfirmDestruktif". Tanpa ketik-ulang:
     target cuma pengaturan yang bisa ditetapkan lagi, dan saldo/transaksi
     tak tersentuh. Kata-katanya disetujui user. */
  const [tanyaHapus, setTanyaHapus] = useState(false);
  // Isian yang sudah diubah tak terbuang tanpa tanya — lihat useJagaIsian.
  const [awal] = useState(() => ({ nominal, keterangan, tanggal }));
  const berubah = nominal !== awal.nominal || keterangan !== awal.keterangan || tanggal !== awal.tanggal;
  const jaga = useJagaIsian(berubah, () => drag.dismiss());
  const drag = useDragDismiss(onClose, { cegahTutup: jaga.cegahTutup });
  // Semua jalur tutup (backdrop, Escape, Back HP) lewat jaga.mintaTutup → tanya/meluncur.
  useBackDismiss(jaga.backAktif, jaga.mintaTutup);
  const dlg = useDialog(true, { onClose: jaga.mintaTutup, label: initial ? 'Ubah target Kas RT' : 'Tetapkan target Kas RT' });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!nominal) return galat.tampilkan('target-nominal', 'Isi nominal targetnya dulu — target belum tersimpan.');
    if (sedangSimpan()) return;   // latch sinkron — lihat useSaving()
    setSaving(true);
    const ok = await setTargetKasRT({ nominal, keterangan: keterangan.trim(), tanggal: tanggal || null });
    setSaving(false);
    showToast(ok ? 'Target disimpan' : 'Gagal menyimpan target. Cek koneksi lalu coba lagi.', ok ? 'success' : 'error');
    if (ok) onSaved();
  }

  async function hapus() {
    if (sedangSimpan()) return;               // latch sinkron — lihat useSaving()
    setSaving(true);
    const ok = await clearTargetKasRT();
    setSaving(false);
    showToast(ok ? 'Target dihapus' : 'Gagal menghapus target. Cek koneksi lalu coba lagi.', ok ? 'info' : 'error');
    if (ok) onSaved();
    else setTanyaHapus(false);
  }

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
        <h2 className="text-subtitle font-bold text-gray-900 dark:text-gray-100">{initial ? 'Ubah Target Kas RT' : 'Tetapkan Target Kas RT'}</h2>

        <form onSubmit={submit} noValidate className="space-y-3">
          <div>
            <label htmlFor="target-nama" className="label-field">Nama Target</label>
            <input
              id="target-nama"
              name="nama-target"
              autoComplete="off"
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Contoh: Dana HUT RI 17 Agustus…"
              className="field"
            />
          </div>
          <div className="grid grid-cols-2 max-[359px]:grid-cols-1 gap-3">
            <div>
              <label htmlFor="target-nominal" className="label-field">Nominal Target</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-body text-gray-500 dark:text-gray-400">Rp</span>
                <input
                  id="target-nominal"
                  name="nominal-target"
                  autoComplete="off"
                  type="text"
                  inputMode="numeric"
                  value={kolomNominal.value}
                  onChange={(e) => { kolomNominal.onChange(e); galat.hapus('target-nominal'); }}
                  {...galat.aria('target-nominal')}
                  className="field pl-9 pr-3"
                />
              </div>
              <GalatKolom id="target-nominal-galat" pesan={galat.pesan('target-nominal')} />
            </div>
            <div>
              <label htmlFor="target-tanggal" className="label-field">Batas Waktu</label>
              <input
                id="target-tanggal"
                name="batas-waktu-target"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="field"
              />
            </div>
          </div>

          {/* Kaki KANONIK form (Batal + simpan, sama dgn Kas RT, setor,
              jadwal & anggota). Dulu "Hapus" duduk di kiri — posisi yang di
              tiap form lain milik Batal, jadi jempol yang mencari "batal"
              mendarat di aksi merusak. Hapus kini baris sendiri di bawah,
              tenang & berjarak; `ConfirmDestruktif` tetap menjaganya. Nama
              aksesibelnya tetap persis "Hapus" (`audit:jaga-isian` bagian C). */}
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
              className="btn-brand flex-1 py-3 text-body"
            >
              {saving ? 'Menyimpan…' : 'Simpan Target'}
            </button>
          </div>
          {initial && (
            <button
              type="button"
              onClick={() => { haptic(8); setTanyaHapus(true); }}
              disabled={saving}
              className="press mx-auto flex w-fit min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-body font-semibold text-neg dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 disabled:opacity-60 transition-colors"
            >
              <Trash2 className="w-4 h-4" /> Hapus
            </button>
          )}
        </form>
      </div>
    </div>
    {/* Saudara wadah, bukan anaknya — klik di dialog tak boleh menggelembung ke jaga.mintaTutup. */}
    {initial && (
      <ConfirmDestruktif
        open={tanyaHapus}
        title={(initial.keterangan ?? '').trim() ? `Hapus target ${(initial.keterangan ?? '').trim()}?` : 'Hapus target Kas RT?'}
        description={`Target ${formatRupiahPlain(initial.nominal)}${initial.tanggal ? ' dan batas waktunya' : ''} hilang dari Kas RT. Saldo & transaksi tidak berubah.`}
        confirmLabel="Hapus target"
        loadingLabel="Menghapus…"
        icon={Trash2}
        loading={saving}
        onClose={() => setTanyaHapus(false)}
        onConfirm={hapus}
      />
    )}
    <ConfirmDestruktif
      open={jaga.tanya}
      title="Buang isian target ini?"
      description="Nama, nominal, dan batas waktu target belum tersimpan."
      confirmLabel="Buang isian"
      batalLabel="Lanjut mengisi"
      onClose={jaga.lanjut}
      onConfirm={jaga.buang}
    />
    </>
  );
}
