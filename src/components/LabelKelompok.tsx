/** Label kecil di atas satu kartu dalam daftar yang dipecah per kelompok —
 *  rupa yang sama dgn label hari Riwayat Aktivitas. `<h2>` supaya pembaca layar
 *  bisa melompat antar-kelompok; huruf & jaraknya dilepas dari aturan judul
 *  global (Sora) karena ini label, bukan judul seksi. */
export default function LabelKelompok({ id, children }: { id?: string; children: string }) {
  return (
    <h2 id={id} className="[font-family:inherit] text-micro font-semibold uppercase tracking-wider text-ink-faint dark:text-gray-400">
      {children}
    </h2>
  );
}
