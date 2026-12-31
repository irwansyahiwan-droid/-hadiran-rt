import { useRef, useState } from 'react';
import { haptic } from '../../lib/utils';
import { useScrollHide } from '../../hooks/useScrollDirection';
import { useCadanganGulir } from '../../hooks/useCadanganGulir';
import { tabTerlihat, type TabName } from './tabs';

/* Daftar tab & `labelTab` pindah ke `./tabs.ts` — berkas ini kini HANYA
   mengekspor komponen, syarat Fast Refresh bekerja (react-refresh/
   only-export-components). Jangan tambahkan ekspor non-komponen di sini;
   letakkan di tabs.ts supaya urutan tab tetap satu sumber. */

interface BottomNavProps {
  active: TabName;
  onChange: (tab: TabName) => void;
  isWargaMode?: boolean;
}

export default function BottomNav({ active, onChange, isWargaMode }: BottomNavProps) {
  // Warga tidak punya tab Talangan — diakses lewat tombol "Lihat" di Beranda.
  // Penyaringnya dibagi pakai dgn navigasi swipe di App.tsx (lihat tabs.ts),
  // supaya bar nav & swipe tak pernah menampilkan urutan yang berbeda.
  const visibleTabs = tabTerlihat(!!isWargaMode);
  const activeIndex = visibleTabs.findIndex(t => t.id === active);

  // Auto-hide: scroll turun (masuk ke konten) → nav menyelinap turun keluar layar;
  // scroll naik → muncul lagi. Beri ruang baca list yg panjang. Dekat puncak (y<80)
  // selalu tampil. Listener scroll dibagi pakai (lihat hook).
  const menyingkir = useScrollHide({ threshold: 80 });

  /* FOKUS PAPAN KETIK MEMUNCULKANNYA — pola yang sama dgn Fab. Tab menggulir
     halaman turun, gulir menyelipkan bar ini keluar layar, dan tombolnya TETAP
     di urutan Tab: terukur 13 Sep 2026, tombol-tombol tab mendapat fokus di
     y=852 pada layar 844px — 100% tak terlihat, di kedua peran (65 titik
     `DI LUAR LAYAR` di `audit:fokus-tertutup`). Fokus yang mendarat di sini
     harus menariknya kembali, bukan diantar ke tombol yang tak kelihatan. */
  const [fokus, setFokus] = useState(false);
  const tucked = menyingkir && !fokus;

  /* Bar ini mencadangkan tingginya di `scroll-padding-bottom` viewport: Tab
     maju meratakan elemen fokus ke tepi BAWAH, yang diduduki bar ini. */
  const navRef = useRef<HTMLElement>(null);
  useCadanganGulir(navRef, 'bawah');

  return (
    <nav
      ref={navRef}
      onFocus={() => setFokus(true)}
      onBlur={() => setFokus(false)}
      // Bar DOK bawah — permintaan user (4 Agu 2026): "kembalikan seperti awal,
      // bukan kapsul, seperti di app Google". Kapsul melayang ala GitHub Mobile
      // (3 Agu) DIBATALKAN; ini kembali ke bentuk 2 Jul: bar penuh NEMPEL tepi
      // bawah layar dgn indikator pil Material 3 di belakang ikon. Latar bar
      // mengisi sampai belakang home indicator (safe-area = padding DI DALAM
      // bar, bukan jarak di bawahnya).
      className="fixed inset-x-0 bottom-0 z-nav"
      style={{
        // Geser 100% + buffer 8px (sisa hairline/bayangan atas) → nav bersih
        // total keluar layar; safe-area sudah ikut karena bagian dari tinggi bar.
        // Opacity fade = jaring pengaman andai ada sisa posisi sepiksel.
        // translate3d (bukan translateY) + backface-hidden + will-change →
        // PAKSA layer GPU stabil. Tanpa ini, iOS Safari kadang tak mempromosikan
        // elemen fixed ke compositor, lalu nav "melompat ke atas-tengah"
        // saat scroll (address-bar muncul/sembunyi me-relayout containing block).
        transform: tucked
          ? 'translate3d(0, calc(100% + 8px), 0)'
          : 'translate3d(0, 0, 0)',
        opacity: tucked ? 0 : 1,
        /* `opacity` ikut kurva yang sama dgn `transform`. Tanpa timing function
           ia jatuh ke `ease` bawaan browser, jadi bar ini menyingkir dengan DUA
           kurva sekaligus — geser dan pudarnya tak sinkron (kanon §6). */
        transition: 'transform 0.32s var(--ease-out-expo), opacity 0.26s var(--ease-out-expo)',
        willChange: 'transform',
        WebkitBackfaceVisibility: 'hidden',
        backfaceVisibility: 'hidden',
      }}
    >
      {/* Permukaan SOLID putih penuh selebar layar (dark = gray-900), pemisah
          cuma hairline atas + bayangan naik tipis via .nav-dock — bar dok datar
          ala app Google/bank, tanpa ring/radius kapsul. Slot tombol tetap
          max-w-lg di tengah agar sejajar kolom konten di layar lebar.

          Tinggi TOTAL = 70px + safe-area, PERSIS seperti sebelum kapsul. Angka
          itu dipakai ulang sebagai `4.5rem` di empat tempat (padding-bawah
          <main> App, Fab, tombol sticky Absensi Jadwal, prompt PWA/Install) —
          menaikkannya tanpa menyentuh keempatnya = konten ngumpet di balik bar. */}
      <div
        className="nav-dock bg-white dark:bg-gray-900"
        // Tucked (scroll turun) = bar meluncur keluar layar: matikan interaksi
        // agar tak ada tap "hantu" yang tertangkap saat nav tak terlihat.
        style={{
          paddingBottom: 'env(safe-area-inset-bottom)',
          pointerEvents: tucked ? 'none' : 'auto',
        }}
      >
      <div className="relative max-w-lg mx-auto flex items-stretch h-[70px]">
        {/* Indikator pil meluncur — slot selebar tombol, pil di area ikon.
            Row TANPA padding horizontal agar slot = lebar tombol persis. */}
        {activeIndex >= 0 && (
          <div
            aria-hidden
            className="nav-indikator absolute inset-y-0 left-0 pointer-events-none"
            style={{
              width: `${100 / visibleTabs.length}%`,
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          >
            {/* Pil aktif ala Google (Material 3): tonal DATAR — satu fill tint
                brand, tanpa gradient/ring/glow. Bentuk stadium (rounded-full)
                w-16 h-8 mengikuti spec indikator M3 (64×32, ikon 24). Yang
                bergerak hanya pil-nya (`.nav-indikator`, transform saja).

                Tint diambil dari `brand` (#0F4C2E), BUKAN `brand-link`, dan di
                GELAP sengaja MENGGELAPKAN (brand/40 di atas gray-900), bukan
                menerangkan. Alasannya kontras, bukan rupa: tint terang di gelap
                menaikkan luminansi latar tepat di bawah label aktif dan
                menjatuhkannya ke ±4,1:1 (terukur saat kapsul 3 Agu). Tonal
                container gelap justru menaikkannya ke 7,7:1 — sejalan pula dgn
                aturan panel di permukaan gelap app ini yang memang `bg-black/xx`. */}
            <span className="nav-pil absolute left-1/2 -translate-x-1/2 top-3 w-[60px] max-[359px]:w-14 h-8 rounded-full bg-brand-tint dark:bg-brand-tint-gelap" />
          </div>
        )}
        {visibleTabs.map(({ id, label, icon: Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              /* Mengetuk tab yang SUDAH aktif = kembali ke puncak — konvensi
                 bar nav Android & iOS (WhatsApp, Instagram, Material). Dulu
                 ketukan itu diam: terukur 26 Sep 2026, Kas RT digulir 1.192px
                 tetap 1.192px sesudah tab aktifnya diketuk, jadi warga harus
                 menggeser belasan kali untuk kembali ke saldo. Halus, kecuali
                 pengguna minta kurangi gerak. */
              onClick={() => {
                if (isActive) {
                  if (window.scrollY > 0) {
                    haptic();
                    const diam = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                    window.scrollTo({ top: 0, behavior: diam ? 'auto' : 'smooth' });
                  }
                  return;
                }
                haptic();
                onChange(id);
              }}
              /* TANPA `.press` (27 Des 2026): `scale` saat ditekan mengecilkan
                 ikon + label lalu mengembalikannya sambil pil masih meluncur —
                 terukur tab menyusut 1,5px, terbaca "goyang". Umpan baliknya kini
                 warna di pil ikon (`group-active`), ukurannya tetap. */
              className="group relative flex flex-col items-center justify-center flex-1 w-full h-full py-2 select-none"
              aria-current={isActive ? 'page' : undefined}
            >
              {/* UKURAN TAB SAMA, aktif maupun tidak (27 Des 2026). Ikon 24px &
                  garisnya tetap 2, label tetap semibold. Dulu tab aktif bergaris
                  2,2 & bold: label melebar 0,5px dan bergeser tiap ganti tab.
                  Yang membedakan: warna, isian ikon, dan pil di belakangnya. */}
              <span className="nav-pil flex items-center justify-center w-[60px] max-[359px]:w-14 h-8 rounded-full group-hover:bg-ink/[0.06] group-active:bg-ink/[0.06] dark:group-hover:bg-white/10 dark:group-active:bg-white/10">
                <span className={`relative block w-6 h-6 ${isActive ? 'text-brand dark:text-brand-linkDark' : 'text-ink-sub dark:text-gray-300'}`}>
                  <Icon className="w-6 h-6" strokeWidth={2} />
                  {/* Isian ikon aktif = lapisan sendiri yang memudar lewat
                      `opacity`, bukan `fill-opacity` di ikonnya. */}
                  <Icon
                    className="nav-isian absolute inset-0 w-6 h-6"
                    fill="currentColor"
                    stroke="none"
                    style={{ opacity: isActive ? 0.2 : 0 }}
                  />
                </span>
              </span>
              {/* Warna berganti SEKETIKA (tanpa transisi) — yang bergerak cukup pil.
                  Tab TAK AKTIF pun bertinta pekat (ink-sub / gray-300, ≥12:1),
                  bukan abu pudar. */}
              <span
                className={`text-xs leading-none mt-1 font-semibold ${isActive ? 'text-brand dark:text-brand-linkDark' : 'text-ink-sub dark:text-gray-300'}`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
      </div>
    </nav>
  );
}
