import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import OverlayHeader from './layout/OverlayHeader';
import ErrorState from './ErrorState';
import { useBackDismiss } from '../hooks/useBackDismiss';
import { useDialog } from '../hooks/useDialog';
import { ambilDaftarKartu, ambilDataWarga, susunKartu } from '../lib/kartuWarga';
import type { KartuWarga, StatusJejak } from '../lib/kartuWarga';
import { formatRupiahPlain, formatTanggal } from '../lib/utils';
import type { Warga } from '../lib/types';

const LABEL: Record<StatusJejak, string> = {
  hadir: 'Hadir', titip: 'Titip', tidak_hadir: 'Tidak hadir', sohibul: 'Sohibul Bait', kosong: 'Belum tercatat',
};

export default function RiwayatAnggota({ warga, onBack }: { warga: Warga; onBack: () => void }) {
  const [kartu, setKartu] = useState<KartuWarga | null>(null);
  const [error, setError] = useState(false);
  const [percobaan, setPercobaan] = useState(0);
  useBackDismiss(true, onBack);
  const dlg = useDialog(true, { onClose: onBack, label: 'Riwayat anggota' });

  useEffect(() => {
    let aktif = true;
    setError(false);
    Promise.all([ambilDaftarKartu(), ambilDataWarga(warga.id)])
      .then(([{ tarikan }, { absensi, talangan }]) => {
        if (aktif) setKartu(susunKartu(warga.id, tarikan, absensi, talangan));
      })
      .catch(() => { if (aktif) setError(true); });
    return () => { aktif = false; };
  }, [warga.id, percobaan]);

  const jejak = kartu?.jejak.filter((j) => j.status !== 'kosong').reverse() ?? [];
  const lunas = new Set(kartu?.talanganLunas.map((t) => t.nomor));
  const belumLunas = new Set(kartu?.tunggakan.map((t) => t.nomor));

  return (
    <div ref={dlg.panelRef} {...dlg.panelProps} className="fixed inset-0 z-modal overflow-y-auto bg-sunken kanvas-cahaya">
      <OverlayHeader icon={History} title="Riwayat Anggota" onBack={onBack} />
      <main className="max-w-lg mx-auto space-y-4 px-4 py-4 pb-sheet">
        <h2 className="text-subtitle font-display font-bold text-ink">{warga.nama}</h2>
        {error ? <ErrorState onRetry={() => setPercobaan((n) => n + 1)} />
          : !kartu ? <p role="status" className="text-body text-ink-sub">Memuat riwayat…</p>
          : (
            <>
              <section className="rounded-2xl border border-line bg-surface p-4 space-y-2">
                <p className="text-body text-ink-sub">Sisa talangan</p>
                <p className="text-subtitle font-display font-bold tabular-nums text-ink">{formatRupiahPlain(kartu.totalTunggakan)}</p>
                {kartu.tunggakan.map((t) => (
                  <p key={t.nomor} className="text-body text-ink-sub">#{t.nomor} · {formatRupiahPlain(t.nominal)} · Belum lunas</p>
                ))}
                {kartu.giliran && <p className="text-body text-ink-sub">Jadwal Sohibul Bait #{kartu.giliran.nomor} · {formatTanggal(kartu.giliran.tanggal)}</p>}
              </section>
              <section className="rounded-2xl border border-line bg-surface p-4 space-y-2">
                <h2 className="text-body font-bold text-ink">Riwayat tarikan</h2>
                {jejak.length ? (
                  <ul className="divide-y divide-line">
                    {jejak.map((j) => (
                      <li key={j.nomor} className="py-3">
                        <p className="text-body font-semibold text-ink">#{j.nomor}{j.penarik ? ` · ${j.penarik}` : ''}</p>
                        <p className="text-caption text-ink-sub">
                          {formatTanggal(j.tanggal)} · {LABEL[j.status]}
                          {lunas.has(j.nomor) ? ' · Talangan lunas' : belumLunas.has(j.nomor) ? ' · Talangan belum lunas' : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-body text-ink-sub">Belum ada riwayat tarikan.</p>}
              </section>
            </>
          )}
      </main>
    </div>
  );
}
