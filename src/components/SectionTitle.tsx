import type { ReactNode } from 'react';

interface SectionTitleProps {
  /** Teks judul — boleh diikuti chip/badge inline (mis. jumlah). */
  children: ReactNode;
  /** Jumlah item di section → tampil sbg chip kecil (info scent, "suara angka"). */
  count?: number;
  /** Aksi kanan, mis. tombol "Lihat semua →". */
  action?: ReactNode;
  /** 'muted' untuk section yang sengaja diredam (mis. "Sudah Lunas");
      'warn' untuk section perhatian (mis. "Tunggakan Berganda") — bar & chip amber. */
  tone?: 'default' | 'muted' | 'warn';
  className?: string;
}

/**
 * Judul section seragam se-aplikasi. Satu sumber: ubah di sini → semua ikut.
 *
 * TANPA accent bar. Versi lama memasang `w-1 h-4` (4px) ber-GRADIENT
 * emerald-400→teal-600, dan itu melanggar kanon sendiri dua kali sekaligus:
 * §7 melarang stripe aksen >1px, dan §2 menetapkan SATU aksen — teal keluarga
 * hijau kedua, di app yang selain ini rata flat tanpa satu pun gradient
 * dekoratif. Ia juga satu-satunya ornamen yang muncul di TIAP layar, jadi
 * justru dia yang paling keras bilang "template".
 *
 * Hierarki sekarang datang dari yang kanon §3 memang tunjuk: berat + warna
 * tinta + satu langkah ukuran (16 → 18px Sora 700), bukan dari hiasan. Ruang
 * yang ditinggalkan bar (4px + gap 8px) kira-kira sama dengan tambahan lebar
 * teksnya, jadi baris judul tak melar di 360px.
 *
 * Nada `warn` DULU cuma hidup di warna bar. Karena barnya hilang, sinyalnya
 * pindah ke tinta judul — kalau tidak, "Tunggakan Berganda" jadi kehilangan
 * penanda perhatiannya diam-diam.
 */
export default function SectionTitle({ children, count, action, tone = 'default', className = '' }: SectionTitleProps) {
  return (
    /* TANPA px-1. Kartu, header, dan bar nav semuanya bertepi 16px (main px-4);
       `px-1` menaruh judul seksi di 20px — tak sejajar tepi kartu (16) MAUPUN isi
       kartu (36). Selisih 4px itu terbaca "hampir sejajar", cacat yang paling
       gampang tertangkap mata. Satu tepi teks halaman = 16px. */
    /* `flex-wrap` = katup pengaman, bukan perubahan tata letak: di 360px judul
       dan aksinya muat berdampingan, jadi tampilan normal tak bergerak sama
       sekali. Ia baru bekerja saat teks dasar browser 200%, di mana judul +
       tombol aksi tak lagi muat — dan karena tak ada leluhur yang meng-clip,
       tombolnya dulu meluber sampai x=458 pada viewport 360 dan menyeret
       SELURUH halaman geser samping. Diukur di Beranda: tombol "Lihat semua"
       adalah elemen yang menentukan `scrollWidth`, bukan carousel di
       belakangnya (kartu promo yang tampak jauh di luar layar semuanya sudah
       ter-clip dan tak menambah apa pun). Karena SectionTitle dipakai di tiap
       layar, satu perbaikan di sini menutup polanya di semua tempat. */
    <div className={`judul-seksi flex flex-wrap items-center justify-between gap-2 min-h-[44px] mb-2 ${className}`}>
      <h2 className={`flex min-w-0 items-center gap-2 text-balance text-subtitle font-[670] ${
        tone === 'muted' ? 'text-ink-sub dark:text-gray-400'
        : tone === 'warn' ? 'text-warn dark:text-warn-dark'
        : 'text-ink dark:text-gray-100'
      }`}>
        {children}
        {count != null && count > 0 && (
          <span className={`hitungan-seksi text-micro font-bold tabular-nums rounded-full min-w-6 px-1 py-0.5 text-center ${
            tone === 'warn'
              ? 'text-warn dark:text-warn-dark'
              : 'text-ink-sub'
          }`}>{count}</span>
        )}
      </h2>
      {action}
    </div>
  );
}
