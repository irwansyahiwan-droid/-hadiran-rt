import { penyaringAktifHariIni } from '../lib/pesertaTarikan';
import { useEffect, useState } from 'react';
import { BookOpen, Coins, Users, Link2, Heart, ShieldCheck } from 'lucide-react';
import OverlayHeader from '../components/layout/OverlayHeader';
import { useBackDismiss } from '../hooks/useBackDismiss';
import { useDialog } from '../hooks/useDialog';
import { useClosePhase } from '../hooks/useClosePhase';
import { haptic, ikatFrasa } from '../lib/utils';
import { supabase } from '../lib/supabase';
import AvatarPeci from '../components/AvatarPeci';
import logoRt from '../assets/logo-rt.svg';

interface Props {
  open: boolean;
  onClose: () => void;
}

const IURAN = [
  { b: 'Anggota non-Sohibul Bait', t: 'bayar Rp50.000 per tarikan = Rp45.000 (untuk Sohibul Bait) + Rp5.000 (untuk Kas)' },
  { b: 'Sohibul Bait', t: 'tidak bayar; pendapatan kotor = (N−1) × Rp45.000, diterima bersih setelah potongan admin Rp60.000' },
  { b: 'Tidak hadir / belum bayar', t: 'ditalangi bendahara Rp50.000 dari Kas Hadiran, dicatat di Talangan Anggota' },
  { b: 'Titip', t: 'dianggap bayar (tidak ditalangi)' },
];

const PENGURUS = [
  { jabatan: 'Ketua RT', nama: "Saman Ma'arif" },
  { jabatan: 'Sekretaris', nama: 'M. Aryanto' },
  { jabatan: 'Bendahara', nama: 'Irwansyah' },
];

/* `jumlahAktif` DIHITUNG dari data (20 Okt 2026, persetujuan user) — dulu
   "70 KK aktif" ditulis mati di sini: benar hari itu, salah begitu satu anggota
   bergabung/nonaktif, di app yang menargetkan 300 KK. Selama memuat/gagal
   jumlahnya TIDAK disebut (app tak menyatakan angka yang tak ia ketahui).
   \u00A0 eksplisit, BUKAN &nbsp;: ini string JS biasa, entity HTML hanya
   diterjemahkan di dalam JSX. "70 KK" & "RT 004/006" jangan pecah antar baris. */
const sumber = (jumlahAktif: number | null) => [
  { b: 'Master Anggota', t: `${jumlahAktif != null ? `${jumlahAktif}\u00A0` : ''}KK aktif RT\u00A0004/006` },
  /* Spreadsheet SUDAH MATI (keterangan user 20 Okt 2026) — dua baris lama
     menyebut "Spreadsheet Hadiran" & "sinkron real-time". Kata disetujui user. */
  { b: 'Kas Hadiran', t: 'jadwal, absensi, kas & talangan dicatat bendahara langsung di aplikasi ini' },
  { b: 'Kas RT', t: 'dicatat di aplikasi ini; sumber dana setoran = iuran anggota Hadiran' },
];

const KEAMANAN = [
  { b: 'Hanya Bendahara yang bisa mengubah data', t: 'penambahan, perubahan & penghapusan dikunci di level database (Supabase RLS) untuk akun Bendahara terverifikasi — warga tidak bisa mengubah apa pun' },
  { b: 'Warga hanya bisa melihat (read\u2011only)', t: 'mode warga dibuat untuk transparansi: lihat saldo, jadwal & talangan, tanpa akses ubah' },
  { b: 'Setiap perubahan tercatat', t: 'fitur Riwayat Aktivitas menyimpan jejak siapa mengubah apa & kapan, sehingga setiap tindakan dapat ditelusuri' },
  { b: 'Transparan secara sengaja', t: 'kas RT memang terbuka untuk seluruh warga — keterbukaan ini tujuan, bukan kebocoran' },
];

/* Judul kartu = huruf awal KALIMAT (19 Okt 2026, pilihan user). Dulu HURUF
   BESAR semua — satu-satunya halaman yang begitu. Kapital tiap kata ditolak:
   di Sora "I" kapital nyaris sama dgn "l" kecil, jadi "Logika Iuran" terbaca
   "Logika luran" (terpotret). */
function Section({ icon: Icon, title, children }: { icon: typeof BookOpen; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface rounded-3xl border border-line lift p-5">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        </span>
        <h2 className="text-body font-bold text-gray-900 dark:text-gray-100">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export default function TentangApp({ open, onClose }: Props) {
  // Exit mundur ke kanan (page-out-right) baru unmount — satu jalur requestClose.
  const exit = useClosePhase(onClose, 160);
  useBackDismiss(open, exit.requestClose);
  const dlg = useDialog(open, { onClose: exit.requestClose, label: 'Tentang aplikasi' });
  const [jumlahAktif, setJumlahAktif] = useState<number | null>(null);
  useEffect(() => {
    if (!open) return;
    let batal = false;
    supabase.from('warga').select('id', { count: 'exact', head: true }).or(penyaringAktifHariIni())
      .then(({ count, error }) => { if (!batal && !error && typeof count === 'number') setJumlahAktif(count); });
    return () => { batal = true; };
  }, [open]);
  if (!open) return null;

  return (
    <div ref={dlg.panelRef} {...dlg.panelProps} className={`fixed inset-0 z-overlay bg-sunken kanvas-cahaya ${exit.closing ? 'page-out-right' : 'page-in-right'} overflow-y-auto [overscroll-behavior:contain]`}>
      <OverlayHeader icon={BookOpen} title="Tentang Aplikasi" onBack={exit.requestClose} />

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 2rem)' }}>
        {/* Hero */}
        <div className="text-center pt-2 pb-1">
          <img src={logoRt} alt="Logo RT 004/006" width={80} height={80} className="w-20 h-20 rounded-3xl object-cover mx-auto mb-3 lift ring-1 ring-black/[0.08] dark:ring-white/10" />
          <h2 className="text-title font-bold text-gray-900 dark:text-gray-100">Hadiran RT</h2>
          <p className="text-caption text-gray-500 dark:text-gray-400 mt-0.5">RT&nbsp;004/006 · Tanah Baru, Beji · Depok</p>
        </div>

        {/* Tentang */}
        <Section icon={BookOpen} title="Tentang aplikasi">
          <p className="text-pretty text-body leading-relaxed text-gray-600 dark:text-gray-300">
            Aplikasi Hadiran RT&nbsp;004/006 adalah sistem digital untuk mengelola iuran tarikan bergilir antar warga
            (sistem <b>Sohibul Bait</b>), kas hadiran, talangan anggota, serta sinkronisasi setoran ke Kas RT&nbsp;004/006.
            Tujuannya: <b>transparansi penuh</b> bagi seluruh warga &amp; <b>kemudahan kerja Bendahara</b>.
          </p>
        </Section>

        {/* Logika Iuran */}
        <Section icon={Coins} title="Logika iuran">
          <ul className="space-y-3">
            {IURAN.map((i) => (
              <li key={i.b} className="flex gap-3">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-brand-link dark:bg-emerald-500 shrink-0" />
                <p className="text-pretty text-body leading-relaxed text-gray-600 dark:text-gray-300">
                  <b className="text-gray-900 dark:text-gray-100">{i.b}:</b> {ikatFrasa(i.t)}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        {/* Pengurus */}
        <Section icon={Users} title="Struktur pengurus RT&nbsp;004/006">
          {/* Baris bergaris, bukan kotak di dalam kartu (27 Des 2026) — bentuk
              daftar orang yang sama dgn halaman lain. */}
          <div className="mt-4 list-inset [--di-l:3.25rem] [--di-r:0px]">
            {PENGURUS.map((p) => (
              <div key={p.jabatan} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <AvatarPeci nama={p.nama} ukuran={10} />
                <div className="min-w-0">
                  <p className="text-micro font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">{p.jabatan}</p>
                  <p className="text-body font-semibold text-gray-900 dark:text-gray-100 truncate">{p.nama}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Sumber Data */}
        <Section icon={Link2} title="Sumber data">
          <ul className="space-y-3">
            {sumber(jumlahAktif).map((s) => (
              <li key={s.b} className="flex gap-3">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-brand-link dark:bg-emerald-500 shrink-0" />
                <p className="text-pretty text-body leading-relaxed text-gray-600 dark:text-gray-300">
                  <b className="text-gray-900 dark:text-gray-100">{s.b}:</b> {ikatFrasa(s.t)}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        {/* Model Keamanan & Data */}
        <Section icon={ShieldCheck} title="Model keamanan & data">
          <p className="text-pretty text-body leading-relaxed text-gray-600 dark:text-gray-300 mb-3">
            Keamanan data dirancang sejak awal, bukan tambalan:
          </p>
          <ul className="space-y-3">
            {KEAMANAN.map((k) => (
              <li key={k.b} className="flex gap-3">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-brand-link dark:bg-emerald-500 shrink-0" />
                <p className="text-pretty text-body leading-relaxed text-gray-600 dark:text-gray-300">
                  <b className="text-gray-900 dark:text-gray-100">{k.b}:</b> {ikatFrasa(k.t)}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        {/* Footer */}
        <div className="text-center pt-2 pb-1 space-y-2">
          <p className="text-balance text-micro text-ink-faint dark:text-gray-400">© 2026 RT&nbsp;004/006 Tanah Baru, Beji, Kota&nbsp;Depok</p>
          {/* Teks dibungkus SATU span (20 Okt 2026): tiap potongan teks di dalam
              flex jadi item sendiri, dan `gap-1` menyisipkan 4px SEBELUM koma —
              tercetak "Irwansyah (Bendahara) , untuk warga". */}
          <p className="text-caption text-gray-500 dark:text-gray-400 inline-flex items-center justify-center gap-1">
            <span>Dibuat oleh <b className="text-gray-700 dark:text-gray-200">Irwansyah (Bendahara)</b>, untuk warga</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
          </p>
        </div>

        <button
          onClick={() => { haptic(); exit.requestClose(); }}
          className="btn-secondary bg-white dark:bg-gray-900 w-full min-h-[44px] py-3"
        >
          Tutup
        </button>
      </main>
    </div>
  );
}
