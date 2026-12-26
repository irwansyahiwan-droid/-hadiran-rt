import { Plus, type LucideIcon } from 'lucide-react';
import { haptic } from '../../lib/utils';

/**
 * Aksi-BUAT utama di `PageHeader` — "+ Tarikan", "Setor", "+ Tambah".
 *
 * Sampai 26 Des 2026 Kas Hadiran & Kas RT memakai FAB sedangkan Jadwal memakai
 * tombol ini. Begitu halaman dibuka, FAB duduk tepat di atas nominal rata-kanan
 * ("Talangan Belum Lunas -Rp2.000.000", target "Rp17.412.000 / Rp25.000.000") —
 * terlihat di simulator iPhone. Menyusutkannya jadi ikon bulat tak menolong:
 * angkanya rata KANAN, persis di bawah lingkaran itu. Kini tiga tab bendahara
 * satu bahasa, dan tak ada yang melayang di atas uang. Dari tengah daftar,
 * ketuk tab yang aktif untuk kembali ke puncak.
 *
 * `disabled` wajib saat data GAGAL dimuat: form-nya menghitung saldo dari daftar
 * itu, jadi tanpa data ia menyatakan angka yang app tak punya.
 */
export default function TombolBuat({ label, icon: Icon = Plus, ariaLabel, disabled, gagal, onClick }: {
  label: string;
  icon?: LucideIcon;
  ariaLabel: string;
  disabled?: boolean;
  /** Muat gagal → tooltip menjelaskan bahwa ini sementara, bukan tombol rusak. */
  gagal?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={() => { haptic(); onClick(); }}
      aria-label={ariaLabel}
      disabled={disabled}
      title={gagal ? 'Data belum termuat — tekan “Coba lagi” dulu' : undefined}
      /* <360px: ikon saja — labelnya memaksa judul halaman patah dua baris. */
      className="press flex items-center justify-center gap-2 btn-brand text-body min-h-[44px] px-3 max-[359px]:w-11 py-2 rounded-xl"
    >
      <Icon className="w-4 h-4 shrink-0" /> <span className="max-[359px]:sr-only">{label}</span>
    </button>
  );
}
