/**
 * Kepala panel di lembar detail transaksi (Beranda & Kas RT): nominalnya tampil
 * besar di atas, baris rincian di bawah garis. Dulu nominal cuma satu baris 17px
 * di antara "Tipe" dan "Kategori" — isi terpenting lembar ini justru tenggelam.
 * 28px `headline`: "-Rp100.000.000" masih muat di 320px.
 */
export default function NominalDetail({ teks, warna }: { teks: string; warna: string }) {
  return (
    <div className="border-b border-line dark:border-white/10 pb-3">
      <p className="text-caption text-ink-faint dark:text-gray-400">Nominal</p>
      <p className={`mt-0.5 font-display text-headline font-bold tabular-nums whitespace-nowrap ${warna}`}>{teks}</p>
    </div>
  );
}
