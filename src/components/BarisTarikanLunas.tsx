import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { formatRupiahPlain, formatTanggal, SOHIBUL_KOSONG } from '../lib/utils';
import type { Tarikan } from '../lib/types';

/**
 * Tarikan yang talangannya sudah beres = satu BARIS, bukan kartu.
 *
 * Rekap Kas Hadiran dulu memberi kartu 197px yang sama ke semua tarikan: 25 dari
 * 30 sudah lunas, jadi lima yang masih perlu diperhatikan tenggelam di gulungan
 * 6.000px. Rupanya sebahasa dgn daftar Jadwal (ubin nomor, nama, tanggal);
 * kehadiran & Kas Hadiran-nya ada di sheet detail, satu ketukan.
 */
export default function BarisTarikanLunas({ tarikan: t, diterima, terakhir, onBuka, aksi }: {
  tarikan: Tarikan;
  /** Pendapatan kotor Sohibul Bait (dihitung halaman, sama dgn kartu). */
  diterima: number;
  terakhir: boolean;
  onBuka: () => void;
  aksi?: ReactNode;
}) {
  return (
    <div className={`flex items-center [--di-l:4.25rem] ${terakhir ? '' : 'divide-inset'}`}>
      <button
        onClick={onBuka}
        className={`flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left hover:bg-gray-50/60 dark:hover:bg-gray-800/40 active:bg-gray-50 dark:active:bg-gray-800/50 transition-colors ${aksi ? 'pr-1' : 'pr-4'}`}
      >
        <span className="ubin-avatar flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-tint dark:bg-brand-tint-gelap text-body font-semibold tabular-nums text-ink-sub dark:text-gray-200">
          <span className="sr-only">Tarikan #</span>{t.nomor}
        </span>
        <span className="block min-w-0 flex-1">
          <span data-ringkas className="text-body font-semibold leading-snug text-ink dark:text-gray-100 line-clamp-2 break-words">
            {t.sohibul_bait ? t.sohibul_bait.nama : <span className="font-medium text-ink-faint dark:text-gray-400">{SOHIBUL_KOSONG}</span>}
          </span>
          <span className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="whitespace-nowrap text-caption angka-prosa text-ink-faint dark:text-gray-400">{formatTanggal(t.tanggal)}</span>
            <span className="whitespace-nowrap font-display text-body font-semibold tabular-nums text-ink dark:text-gray-100">
              {formatRupiahPlain(diterima)}
            </span>
          </span>
          <span className="sr-only">Lihat detail</span>
        </span>
        {!aksi && <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />}
      </button>
      {aksi}
    </div>
  );
}
