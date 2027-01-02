import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import FitAmount from './FitAmount';
import { ikatFrasa, ukuranMuat } from '../lib/utils';
import { klikTautanSpa } from '../lib/tautanTab';

/** Satu kolom statistik di kaki hero. `href` + `onClick` menjadikannya TAUTAN ke
 *  tab itu (`<a>`, tekan-lama/Ctrl-klik bekerja); `onClick` saja = tombol. */
export interface HeroStat {
  icon?: LucideIcon;
  label: string;
  value: ReactNode;
  onClick?: () => void;
  href?: string;
}

/** Baris tautan di Beranda. Statistik noninteraktif berbagi lebar kolom. */
export function HeroStats({ items, className = '', largeStats = false }: { items: HeroStat[]; className?: string; largeStats?: boolean }) {
  const baris = items.every(s => s.href);
  const rowRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const probePx = largeStats || items.length === 2 || baris ? 17 : 16;
  const [px, setPx] = useState(probePx);   // diganti ukuran nyata di layout-effect
  const terpanjang = items.reduce((a, s2) => (String(s2.value).length > a.length ? String(s2.value) : a), '');

  useLayoutEffect(() => {
    const row = rowRef.current;
    const probe = probeRef.current;
    if (!row || !probe) return;
    const ukur = () => {
      /* Kolomnya dicari lewat penanda, BUKAN `firstElementChild`: probe
         pengukur juga anak dari baris ini, dan lebarnya 0 — memakainya membuat
         `ukuranMuat` menerima "tersedia = 0", mengembalikan ukuran penuh, dan
         perbaikannya diam-diam tak pernah bekerja (kejadian, terlihat di
         screenshot yang masih menimpa).
         Padding kolom (`px-0.5`) ikut dikurangi: `clientWidth` memuatnya, dan
         teks tak boleh memakai ruang itu. */
      const kolom = row.querySelector<HTMLElement>('[data-kaki-kolom]');
      if (!kolom) return;
      const cs = getComputedStyle(kolom);
      const isi = kolom.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
      setPx(ukuranMuat(isi, probe.getBoundingClientRect().width, probePx, 11));
    };
    ukur();
    const ro = new ResizeObserver(ukur);
    ro.observe(row);
    // Sora swap dari fallback → lebar berubah; ukur ulang (pola sama FitAmount).
    document.fonts?.ready.then(ukur).catch(() => {});
    return () => ro.disconnect();
  }, [terpanjang, probePx]);

  return (
    <div
      ref={rowRef}
      className={`kaki-hero relative grid border-t border-white/15 ${baris ? 'kaki-baris' : ''} ${className}`}
      style={{ gridTemplateColumns: `repeat(${baris ? 1 : items.length}, minmax(0, 1fr))` }}
    >
      {/* Probe pengukur: nilai TERPANJANG pada ukuran maksimum, di luar alur &
          tak terlihat. `aria-hidden` + `visibility:hidden` supaya sapuan
          geometri tak salah menghitungnya sebagai teks yang meluber. */}
      <span
        ref={probeRef}
        aria-hidden="true"
        className="font-display font-bold tabular-nums"
        style={{ position: 'absolute', left: 0, top: 0, visibility: 'hidden', whiteSpace: 'nowrap', fontSize: probePx, pointerEvents: 'none' }}
      >
        {terpanjang}
      </span>
      {items.map((s, i) => {
        const Icon = s.icon;
        const sep = !baris && i < items.length - 1 ? 'border-r border-white/15' : '';
        const inner = (
          <>
            {Icon && <Icon className="h-4 w-4 shrink-0 text-white/80" />}
            <span className={`-mx-0.5 mt-0.5 self-stretch text-balance text-center ${largeStats ? 'text-xs' : 'text-micro'} font-medium text-white/95`}>{ikatFrasa(s.label)}</span>
            <span
              data-susut=""
              className="mt-auto whitespace-nowrap font-display font-bold tabular-nums text-white"
              style={{ fontSize: px }}
            >
              {s.value}
            </span>
          </>
        );
        const box = `flex w-full min-w-0 flex-col items-center gap-1 px-0.5 ${sep}`;
        const kelasAksi = `press ${box} relative isolate before:absolute before:inset-y-0 before:inset-x-1 before:-z-10 before:rounded-xl before:transition-colors hover:before:bg-white/10 active:opacity-80`;
        return s.href && s.onClick ? (
          /* `draggable={false}`: kaki ini duduk di kartu carousel yang diseret
             pointer — tautan yang bisa diseret peramban merebut seretan itu. */
          <a
            key={s.label}
            href={s.href}
            draggable={false}
            data-kaki-kolom=""
            onClick={(e) => { e.stopPropagation(); klikTautanSpa(e, () => s.onClick?.()); }}
            className={kelasAksi}
          >
            {inner}
          </a>
        ) : s.onClick ? (
          <button
            key={s.label}
            data-kaki-kolom=""
            onClick={(e) => { e.stopPropagation(); s.onClick?.(); }}
            className={kelasAksi}
          >
            {inner}
          </button>
        ) : (
          <div key={s.label} data-kaki-kolom="" className={box}>{inner}</div>
        );
      })}
    </div>
  );
}

interface HeroSaldoProps {
  /** Ikon kecil di kiri label (opsional). */
  icon?: LucideIcon;
  /** Label micro huruf besar, mis. "Saldo Bersih Kas RT". */
  label: string;
  /** Slot setelah label — biasanya `<InfoTip tone="onDark">`. */
  info?: ReactNode;
  /** Tombol-tombol pojok kanan (mata, bagikan). Dibungkus baris seragam. */
  actions?: ReactNode;
  /** String FINAL nominal utk mengukur lebar FitAmount (bukan nilai animasi). */
  measure: string;
  /** Isi nominal (Odometer / teks ter-mask). */
  amount: ReactNode;
  /** Pil status di awal baris keterangan, mis. "Defisit". */
  status?: ReactNode;
  /** Satu baris keterangan di bawah nominal. */
  caption?: ReactNode;
  /** Slot bebas setelah caption (mis. chip "Sudah disetor ke Kas RT"). */
  children?: ReactNode;
  /** Kaki statistik (2–3 kolom). Kosongkan bila kartu di bawahnya sudah memuat angka yang sama. */
  stats?: HeroStat[];
  /** Nominal hingga 17px pada kartu dengan dua kolom yang lega. */
  largeStats?: boolean;
  /** Lantai tinggi — sinkron dgn skeleton halaman agar CrossFade tak melompat. */
  minHeight?: number;
  /** Kelas tambahan pada kartu hero — dipakai halaman yang lantainya BERBEDA
   *  di dua sisi ambang tumpuk 390px (mis. `min-h-[198px] max-[390px]:min-h-[238px]`).
   *  Lewat CSS, bukan `minHeight` angka: lantai yang ikut lebar layar tak bisa
   *  ditulis sbg satu nilai inline, dan mengejarnya dgn listener resize berarti
   *  lantai baru mendarat SESUDAH cat pertama — persis lompatan yang mau dicegah. */
  className?: string;
}

/**
 * Kartu hero saldo — SATU anatomi untuk Kas Hadiran, Kas RT, dan Talangan.
 *
 * Sebelum 30 Jul 2026 ketiganya menyalin bingkai yang sama lalu menyimpang:
 * label `text-caption font-semibold` di satu tempat & `text-micro font-bold` di
 * tempat lain, jarak tombol `-mr-2` vs `-mr-2 gap-0.5`, kaki kartu dua panel
 * di dua halaman dan tak ada sama sekali di halaman ketiga. Warna hero sudah
 * disatukan lebih dulu (satu `.hero-emerald`, lihat index.css); ini menyatukan
 * strukturnya.
 *
 * Urutan baca yang dijamin: label → nominal (+status) → keterangan → kaki.
 * Hero Beranda TIDAK memakai komponen ini karena bingkainya milik
 * `BannerCarousel` (kartu slide), tapi kakinya memakai `HeroStats` yang sama.
 */
export default function HeroSaldo({
  icon: Icon,
  label,
  info,
  actions,
  measure,
  amount,
  status,
  caption,
  children,
  stats,
  largeStats,
  minHeight,
  className = '',
}: HeroSaldoProps) {
  return (
    <div
      className={`relative flex flex-col overflow-hidden rounded-3xl hero-emerald ${className}`}
      style={{ boxShadow: 'var(--hero-shadow)', minHeight }}
    >
      <div className="hero-sheen pointer-events-none absolute inset-0" />

      {/* Sisa tinggi lantai `minHeight` TIDAK menggenang di bawah baris
          terakhir: label tetap di puncak, badan (nominal → kaki) menempel ke
          DASAR (`mt-auto`), jadi bantalan atas & bawah sama — pola kartu bank,
          sama dgn kartu Beranda. Terukur 26 Sep 2026: Kas Hadiran @360/390
          atas 38 lawan bawah 63px. Tanpa sisa tinggi, tak ada yang bergeser. */}
      {/* Samping 20px = kartu putih di bawahnya (26 Des 2026): dulu 24, jadi garis
          kiri isi bergeser tiap pindah kartu. Berlaku di semua hero & kerangkanya. */}
      <div className="relative flex flex-1 flex-col px-5 py-6">
        {/* Label & aksi satu baris: label `min-w-0` mengalah, tombol `shrink-0`
            → di 360px tak bisa saling timpa (cacat yang pernah nyata di hero
            Beranda). */}
        <div className="hero-kepala flex items-center justify-between gap-3">
          <p className="label-hero flex min-w-0 items-center gap-2 text-caption font-semibold text-white/90">
            {Icon && <Icon className="h-4 w-4 shrink-0 text-white/80" />}
            {/* `text-balance`: saat label melipat (320px), dua baris sama rata —
                bukan "TOTAL TALANGAN BELUM" + "LUNAS" sendirian (26 Sep 2026). */}
            <span className="text-balance">{ikatFrasa(label)}</span>
            {info}
          </p>
          {actions && <div className="-mr-4 flex shrink-0 items-center" /* gambar IKON-nya (bukan kotak 44px) yang berhenti di tepi isi */>{actions}</div>}
        </div>

        {/* Semua digit mendapat lebar penuh. Defisit terbaca di baris tersendiri. */}
        <div className="mt-auto">
        <FitAmount
          measure={measure}
          maxPx={42}
          minPx={24}
          className="mt-1 font-display font-bold tracking-[-0.035em] tabular-nums text-white"
        >
          {amount}
        </FitAmount>

        {(status || caption) && (
          <div className={`${status ? 'mt-2' : 'mt-1'} flex flex-wrap items-center gap-x-2 gap-y-1`}>
            {status}
            {caption && <p className="min-w-0 text-caption angka-prosa text-white/90">{caption}</p>}
          </div>
        )}
        {children}
        {stats && stats.length > 0 && <HeroStats items={stats} largeStats={largeStats} className="mt-4 pt-4" />}
        </div>
      </div>
    </div>
  );
}

/** Tombol aksi pojok hero (mata / bagikan) — ukuran & hover seragam. */
export function HeroAction({
  icon: Icon,
  label,
  onClick,
  spin,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  spin?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      /* `spin` di sini SELALU berarti "sedang bekerja" (muat ulang / menyiapkan
         kartu PNG), jadi keadaan itu ikut diberitahukan ke pembaca layar.
         Tombolnya sengaja TIDAK di-`disabled`: menonaktifkan tombol yang sedang
         difokus melempar fokus ke <body>, dan penjaga ketukan-ganda-nya sudah
         ada di latch sinkron `useAksiBerat()` — bukan di sini. */
      aria-busy={spin || undefined}
      className="press flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-white/10"
    >
      <Icon className={`h-5 w-5 text-white/80 ${spin ? 'animate-spin' : ''}`} />
    </button>
  );
}
