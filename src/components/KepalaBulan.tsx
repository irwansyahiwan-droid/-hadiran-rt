/** Kepala bulan di DALAM kartu jadwal ("Januari 2027") — huruf & jarak yang sama
 *  dgn kepala tanggal daftar transaksi Beranda. 41 baris berjarak seminggu dulu
 *  berjejer tanpa jeda; mencari satu tanggal berarti membaca semuanya. */
export default function KepalaBulan({ label, pertama }: { label: string; pertama: boolean }) {
  return (
    <p className={`px-4 pt-5 pb-1 text-micro font-semibold uppercase tracking-wide angka-prosa text-ink-faint dark:text-gray-400 ${pertama ? '' : 'border-t border-line dark:border-gray-800'}`}>
      {label}
    </p>
  );
}
