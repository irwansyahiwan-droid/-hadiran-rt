import { useEffect, useMemo } from 'react';
import { Crown } from 'lucide-react';
import { haptic } from '../lib/utils';

// Confetti default (aksi sukses umum). `honor` = palet kohesif on-brand untuk
// momen komunal "tarikan selesai" (Sohibul Bait terima): emas songket + emerald
// + mint + putih, tanpa rainbow generik → perayaan terasa milik app ini.
const COLORS = ['rgb(var(--action))', 'rgb(var(--aqua))', 'var(--gold-edge)', 'rgb(var(--sky))', 'rgb(var(--rose))', 'rgb(var(--mint))'];
const COLORS_HONOR = ['var(--gold-songket)', 'rgb(var(--aqua))', 'rgb(var(--action))', 'rgb(var(--mint))', 'rgb(var(--white))', 'rgb(var(--pine))'];

interface SuccessOverlayProps {
  show: boolean;
  message?: string;
  /** Baris kedua opsional di bawah pesan utama (mis. "Pendapatan kotor Sohibul Bait RpX"). */
  submessage?: string;
  onDone: () => void;
  duration?: number;
  /** `honor` → perayaan komunal (mahkota emas + confetti on-brand). Default = sukses biasa. */
  variant?: 'default' | 'honor';
}

/** Overlay sukses cinematic — lingkaran + centang tergores + confetti + haptic. */
export default function SuccessOverlay({ show, message = 'Berhasil!', submessage, onDone, duration = 1500, variant = 'default' }: SuccessOverlayProps) {
  const honor = variant === 'honor';
  const palette = honor ? COLORS_HONOR : COLORS;
  const pieces = useMemo(() => {
    return Array.from({ length: 16 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.5;
      const dist = 90 + Math.random() * 80;
      return {
        cx: Math.cos(angle) * dist,
        cy: Math.sin(angle) * dist - 30,
        cr: Math.random() * 540 - 270,
        color: palette[i % palette.length],
        delay: Math.random() * 0.12,
        size: 6 + Math.random() * 6,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  useEffect(() => {
    if (!show) return;
    haptic([14, 40, 24]);
    const t = setTimeout(onDone, duration);
    return () => clearTimeout(t);
  }, [show, onDone, duration]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-modal flex items-center justify-center pointer-events-none" role="status" aria-live="assertive">
      <div className="sheet-backdrop absolute inset-0 bg-black/30 backdrop-blur-[2px]" />
      <div className="relative flex flex-col items-center">
        <div className="relative w-20 h-20">
          {/* Confetti — terbang dari pusat */}
          {pieces.map((p, i) => {
            const style = {
              left: '50%',
              top: '50%',
              width: p.size,
              height: p.size,
              marginLeft: -p.size / 2,
              marginTop: -p.size / 2,
              background: p.color,
              animationDelay: `${p.delay}s`,
              '--cx': `${p.cx}px`,
              '--cy': `${p.cy}px`,
              '--cr': `${p.cr}deg`,
            } as unknown as React.CSSProperties;
            return <span key={i} className="confetti-piece absolute rounded-[2px]" style={style} />;
          })}

          {/* Ring berdenyut */}
          <div className="success-ring absolute inset-0 rounded-full bg-emerald-400/40" />

          {/* Mahkota emas honor — momen komunal "tarikan selesai" (Sohibul Bait
              terima). Menyambung benang honor: motif songket hero → "Giliran
              berikutnya" → perayaan ini. Hanya variant honor. */}
          {honor && (
            // Posisi & miring di wrapper agar tidak ketiban transform animasi
            // .success-pop (yang meng-animate scale) — mahkota tetap center & miring.
            <span className="absolute left-1/2 -top-[18px] z-10 -translate-x-1/2 -rotate-[10deg]">
              <Crown
                className="success-pop block h-7 w-7"
                style={{ color: 'var(--gold-songket)', filter: 'drop-shadow(0 2px 3px rgb(var(--black) / .4))' }}
                fill="currentColor" strokeWidth={0}
              />
            </span>
          )}

          {/* Lingkaran + centang. Variant honor → cincin emas tipis di tepi. */}
          <div
            className="success-pop relative w-20 h-20 rounded-full bg-brand-600 flex items-center justify-center float-high"
            style={honor ? { boxShadow: '0 0 0 2px var(--gold-songket), 0 10px 28px -8px rgb(var(--action) / .7)' } : undefined}
          >
            <svg viewBox="0 0 32 32" className="w-10 h-10" fill="none" stroke="rgb(var(--white))" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
              <path className="check-draw" d="M8 16.5l5 5 11-11" />
            </svg>
          </div>
        </div>
        {/* Pil PEKAT (24 Okt 2026, disetujui user): latarnya halaman yang dikaburkan,
            jadi pil tembus pandang mewarisi terang halaman di belakangnya — dulu
            /45 & /35: judul 6,3–6,7:1 dan kalimat UANG di bawahnya 4,46:1 @390
            terang (di bawah AA). /70 & /65 menjamin ≥9,8:1 bahkan di atas halaman
            putih polos. Terukur `audit:sementara` (overlay-sukses). */}
        <p className="success-pop mt-4 text-white font-bold text-body bg-black/70 px-4 py-2 rounded-full backdrop-blur">{message}</p>
        {submessage && (
          <p className="success-pop mt-2 text-white/95 font-medium text-caption bg-black/65 px-3 py-1 rounded-full backdrop-blur tabular-nums">{submessage}</p>
        )}
      </div>
    </div>
  );
}
