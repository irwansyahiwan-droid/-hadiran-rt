import { useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { useBackDismiss } from '../hooks/useBackDismiss';
import { useSaving } from '../lib/hooks';
import { supabase } from '../lib/supabase';
import { formatRupiahPlain, formatTanggal, namaSohibul, tanggalHariIni } from '../lib/utils';
import { KAS_PER_PEMBAYAR, POTONGAN_ADMIN, SOHIBUL_PER_PEMBAYAR } from '../lib/absensiHitung';
import type { PenutupTerkunci, PratinjauPenutup, Tarikan } from '../lib/types';

interface Props {
  tarikan: Tarikan;
  awalPutaran: string;
  onBack: () => void;
  onLocked: (penutup: PenutupTerkunci) => void;
}

export default function SiapkanTarikanPenutup({ tarikan, awalPutaran, onBack, onLocked }: Props) {
  const [mulai, setMulai] = useState(awalPutaran);
  const [pratinjau, setPratinjau] = useState<PratinjauPenutup | null>(null);
  const [galat, setGalat] = useState('');
  const [sibuk, setSibuk, sedangSibuk] = useSaving();
  const sebelumJadwal = tanggalHariIni() < tarikan.tanggal;
  const jumlah = pratinjau?.pembayar.length ?? 0;
  const kotor = jumlah * SOHIBUL_PER_PEMBAYAR;
  useBackDismiss(true, onBack);

  async function periksa() {
    if (sedangSibuk() || !mulai) return;
    setSibuk(true);
    setGalat('');
    setPratinjau(null);
    try {
      const { data, error } = await supabase.rpc('pratinjau_tarikan_penutup', {
        p_tarikan_id: tarikan.id,
        p_mulai: mulai,
      });
      if (error) { setGalat(error.message); return; }
      setPratinjau(data as PratinjauPenutup);
    } catch {
      setGalat('Pratinjau gagal dimuat. Coba lagi.');
    } finally {
      setSibuk(false);
    }
  }

  async function kunci() {
    if (sedangSibuk() || !pratinjau || !jumlah || sebelumJadwal) return;
    setSibuk(true);
    setGalat('');
    try {
      const { data, error } = await supabase.rpc('kunci_tarikan_penutup', {
        p_tarikan_id: tarikan.id,
        p_pratinjau: pratinjau,
      });
      if (error) {
        setPratinjau(null);
        setGalat(error.message);
        return;
      }
      onLocked(data as PenutupTerkunci);
    } catch {
      setGalat('Gagal mengunci daftar. Buka ulang jadwal sebelum mencoba lagi.');
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="space-y-4 pb-4">
      <div className="flex items-start gap-3">
        <button type="button" aria-label="Kembali" onClick={onBack} disabled={sibuk} className="btn-secondary flex h-11 w-11 shrink-0 items-center justify-center">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div>
          <h2 className="text-subtitle font-display font-bold text-ink">Tarikan Penutup</h2>
          <p className="text-body text-ink-sub">{namaSohibul(tarikan)} · {formatTanggal(tarikan.tanggal)}</p>
        </div>
      </div>
      <section className="rounded-2xl border border-line bg-surface p-4 space-y-3">
        <p className="text-body text-ink-sub">Hanya Sohibul Bait yang sudah menerima pada putaran ini dan punya catatan pembayaran dari {namaSohibul(tarikan)} yang masuk daftar.</p>
        <form onSubmit={(e) => { e.preventDefault(); void periksa(); }} className="space-y-3">
          <div>
            <label htmlFor="putaran-penutup" className="label-field">Tanggal awal putaran</label>
            <input id="putaran-penutup" type="date" className="field w-full" required value={mulai}
              disabled={sibuk} onChange={(e) => { setMulai(e.target.value); setPratinjau(null); setGalat(''); }} />
          </div>
          <button type="submit" disabled={sibuk || !mulai} className="btn-secondary min-h-11 w-full text-body">
            {sibuk && !pratinjau ? 'Memeriksa…' : 'Periksa Daftar Pembayar'}
          </button>
        </form>
        {galat && <p role="alert" className="text-body text-neg">{galat}</p>}
      </section>
      {pratinjau && (
        <section className="rounded-2xl border border-line bg-surface p-4 space-y-3">
          <h2 className="text-body font-bold text-ink">{jumlah} pembayar memenuhi syarat</h2>
          {jumlah > 0 ? (
            <>
              <ul className="divide-y divide-line">
                {[...pratinjau.pembayar].sort((a, b) => a.nama.localeCompare(b.nama, 'id')).map((p) => (
                  <li key={p.warga_id} className="py-3">
                    <p className="text-body font-semibold text-ink">{p.nama}</p>
                    <p className="text-caption text-ink-sub">Iuran tercatat di tarikan #{p.nomor} · {formatTanggal(p.tanggal)}</p>
                  </li>
                ))}
              </ul>
              <dl className="inset-soft rounded-xl p-3 text-body text-ink space-y-2">
                <div className="flex justify-between gap-2"><dt>Kas Hadiran</dt><dd className="tabular-nums">{formatRupiahPlain(jumlah * KAS_PER_PEMBAYAR)}</dd></div>
                <div className="flex justify-between gap-2"><dt>Untuk Sohibul Bait (kotor)</dt><dd className="tabular-nums">{formatRupiahPlain(jumlah * SOHIBUL_PER_PEMBAYAR)}</dd></div>
              </dl>
              {kotor < POTONGAN_ADMIN && (
                <p className="text-body text-neg">Potongan admin saat ini ({formatRupiahPlain(POTONGAN_ADMIN)}) lebih besar dari penerimaan kotor. Periksa ketentuan RT sebelum mengunci daftar.</p>
              )}
              <p className="text-body text-ink-sub">{sebelumJadwal
                ? 'Daftar bisa dikunci mulai tanggal tarikan. Pelunasan sebelum daftar dikunci dapat menambah pembayar.'
                : 'Periksa nama dan awal putaran. Setelah dikunci, hanya nama di daftar ini yang masuk absensi dan hitungan.'}</p>
              <button type="button" className="btn-brand min-h-11 w-full flex items-center justify-center gap-2"
                onClick={kunci} disabled={sibuk || sebelumJadwal}>
                <Lock className="h-4 w-4" aria-hidden="true" />
                {sibuk ? 'Mengunci…' : 'Kunci Daftar & Buka Absensi'}
              </button>
            </>
          ) : <p className="text-body text-ink-sub">Periksa awal putaran dan catatan pembayaran sebelum melanjutkan.</p>}
        </section>
      )}
    </div>
  );
}
