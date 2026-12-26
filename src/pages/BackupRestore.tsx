import { useRef, useState } from 'react';
import {
  DatabaseBackup, Download, Upload, AlertTriangle, RefreshCw, CheckCircle2,
} from 'lucide-react';
import OverlayHeader from '../components/layout/OverlayHeader';
import { useBackDismiss } from '../hooks/useBackDismiss';
import { useDialog } from '../hooks/useDialog';
import { useClosePhase } from '../hooks/useClosePhase';
import { haptic, formatTanggal } from '../lib/utils';
import { showToast } from '../lib/toast';
import {
  fetchBackup, downloadBackup, ringkasBackup, validasiBackup, restoreBackup, tanggalCadangan, type BackupFile,
} from '../lib/backup';

interface Props {
  open: boolean;
  onClose: () => void;
}

const KATA_KONFIRMASI = 'PULIHKAN';

export default function BackupRestore({ open, onClose }: Props) {
  // Exit mundur ke kanan (page-out-right) baru unmount — satu jalur requestClose.
  const exit = useClosePhase(onClose, 160);
  useBackDismiss(open, exit.requestClose);
  const dlg = useDialog(open, { onClose: exit.requestClose, label: 'Backup & restore data' });
  const fileRef = useRef<HTMLInputElement>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [lastBackup, setLastBackup] = useState<ReturnType<typeof ringkasBackup> | null>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [konfirmasi, setKonfirmasi] = useState('');
  const [restoring, setRestoring] = useState(false);

  async function handleBackup() {
    haptic(12);
    setBackingUp(true);
    try {
      const b = await fetchBackup();
      downloadBackup(b);
      setLastBackup(ringkasBackup(b));
      /* Sebut ISInya, bukan "berhasil": bendahara perlu tahu cadangan ini
         memuat apa sebelum ia menutup halaman. */
      showToast(`Cadangan tersimpan — ${b.tables.warga?.length ?? 0} warga, ${b.tables.tarikan?.length ?? 0} tarikan`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Gagal membuat berkas cadangan. Cek koneksi lalu coba lagi.', 'error');
    } finally {
      setBackingUp(false);
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // izinkan pilih file sama lagi
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      const b = validasiBackup(raw);
      setPending(b);
      setKonfirmasi('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'File tidak bisa dibaca', 'error');
    }
  }

  async function handleRestore() {
    if (!pending || konfirmasi.trim().toUpperCase() !== KATA_KONFIRMASI) return;
    haptic(20);
    setRestoring(true);
    try {
      await restoreBackup(pending);
      showToast(`Data dipulihkan dari cadangan ${formatTanggal(pending.exportedAt)}`);
      setPending(null);
      setTimeout(() => window.location.reload(), 1200); // muat ulang dengan data baru
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Gagal memulihkan data', 'error');
      setRestoring(false);
    }
  }

  if (!open) return null;
  const dibuat = pending?.exportedAt ? tanggalCadangan(pending.exportedAt) : '';

  return (
    <div ref={dlg.panelRef} {...dlg.panelProps} className={`fixed inset-0 z-overlay bg-sunken kanvas-cahaya ${exit.closing ? 'page-out-right' : 'page-in-right'} overflow-y-auto [overscroll-behavior:contain]`}>
      <OverlayHeader icon={DatabaseBackup} title="Backup & Restore" onBack={exit.requestClose} />

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 2rem)' }}>
        {/* Backup */}
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-line dark:border-gray-800/60 lift p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </span>
            <h2 className="text-body font-bold text-gray-900 dark:text-gray-100">Backup Data</h2>
          </div>
          <p className="text-pretty text-caption text-gray-500 dark:text-gray-400 mb-4">
            Unduh seluruh data (anggota, tarikan, absensi, talangan, kas) sebagai satu file JSON. Simpan baik-baik sebagai cadangan.
          </p>
          <button
            onClick={handleBackup}
            disabled={backingUp}
            className="btn-brand w-full min-h-[44px] py-3 text-body flex items-center justify-center gap-2"
          >
            {backingUp ? <><RefreshCw className="w-4 h-4 animate-spin" /> Menyiapkan…</> : <><Download className="w-4 h-4" /> Unduh Backup Sekarang</>}
          </button>
          {lastBackup && (
            <div className="mt-3 flex flex-wrap gap-2">
              {lastBackup.map((r) => (
                <span key={r.table} className="text-micro font-bold tabular-nums px-2 py-1 rounded-lg inset-soft text-gray-500 dark:text-gray-400">
                  {r.nama} {r.count.toLocaleString('id-ID')}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Restore */}
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-rose-200/70 dark:border-rose-900/40 lift p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-900/25 flex items-center justify-center shrink-0">
              <Upload className="w-4 h-4 text-neg dark:text-rose-400" />
            </span>
            <h2 className="text-balance text-body font-bold text-gray-900 dark:text-gray-100">Pulihkan (Restore)</h2>
          </div>
          <div className="flex items-start gap-2 bg-rose-50 dark:bg-rose-900/20 border border-rose-200/60 dark:border-rose-800/40 rounded-xl p-3 mb-4">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <p className="text-pretty text-caption text-rose-700 dark:text-rose-300 leading-relaxed">
              Memulihkan akan <b>mengganti seluruh data saat ini</b> dengan isi file backup. Tindakan ini tidak bisa dibatalkan — pastikan Anda sudah membuat backup terbaru lebih dulu.
            </p>
          </div>

          <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleFile} className="hidden" />

          {!pending ? (
            <button
              onClick={() => { haptic(); fileRef.current?.click(); }}
              className="btn-secondary press w-full min-h-[44px] py-3 flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" /> Pilih File Backup
            </button>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-caption text-emerald-700 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="w-4 h-4" /> File backup terbaca{dibuat && ` · dibuat ${dibuat}`}
              </div>
              <div className="flex flex-wrap gap-2">
                {ringkasBackup(pending).map((r) => (
                  <span key={r.table} className="text-micro font-bold tabular-nums px-2 py-1 rounded-lg inset-soft text-gray-500 dark:text-gray-400">
                    {r.nama} {r.count.toLocaleString('id-ID')}
                  </span>
                ))}
              </div>
              <div>
                <label htmlFor="restore-konfirmasi" className="label-field">
                  Ketik <span className="font-bold text-neg dark:text-rose-400">{KATA_KONFIRMASI}</span> untuk konfirmasi
                </label>
                <input
                  id="restore-konfirmasi"
                  name="konfirmasi-restore"
                  autoComplete="off"
                  spellCheck={false}
                  type="text"
                  value={konfirmasi}
                  onChange={(e) => setKonfirmasi(e.target.value)}
                  autoCapitalize="characters"
                  /* TANPA placeholder & resep `.field` (23 Okt 2026, disetujui
                     user) — kembaran `ConfirmDestruktif`. Placeholder-nya dulu
                     jawabannya sendiri ("PULIHKAN") dan, karena kolom ini menulis
                     kelasnya sendiri, dicat #95A89C = 2,40:1 di terang (di bawah
                     AA) dgn tinta isian hitam murni. Katanya sudah tertulis merah
                     di label tepat di atas. */
                  className="field"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setPending(null); setKonfirmasi(''); }}
                  disabled={restoring}
                  className="btn-secondary press px-4 py-3 disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  onClick={handleRestore}
                  disabled={restoring || konfirmasi.trim().toUpperCase() !== KATA_KONFIRMASI}
                  className="btn-danger press flex-1 min-h-[44px] py-3 text-body disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {restoring ? <><RefreshCw className="w-4 h-4 animate-spin" /> Memulihkan…</> : 'Pulihkan Sekarang'}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
