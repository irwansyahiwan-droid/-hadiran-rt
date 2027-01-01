import { useEffect, useRef } from 'react';
import { Crown } from 'lucide-react';
import { haptic } from '../lib/utils';

interface SuccessOverlayProps {
  show: boolean;
  message?: string;
  submessage?: string;
  onDone: () => void;
  duration?: number;
  variant?: 'default' | 'honor';
}

/** Konfirmasi visual dan haptik untuk satu hasil yang sudah berhasil. */
export default function SuccessOverlay({
  show, message = 'Berhasil!', submessage, onDone, duration = 1500, variant = 'default',
}: SuccessOverlayProps) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!show) return;
    haptic([14, 40, 24]);
    const t = setTimeout(() => onDoneRef.current(), duration);
    return () => clearTimeout(t);
  }, [show, duration]);

  if (!show) return null;
  const honor = variant === 'honor';

  return (
    <div className="fixed inset-0 z-modal flex items-center justify-center pointer-events-none" role="status" aria-live="assertive">
      <div className="sheet-backdrop absolute inset-0 bg-black/30" />
      <div className="success-pop relative flex max-w-full flex-col items-center px-4 text-center">
        <div
          className="relative flex h-20 w-20 items-center justify-center rounded-full bg-brand-600 float-high"
          style={honor ? { boxShadow: '0 0 0 2px var(--gold-songket), var(--shadow-card)' } : undefined}
        >
          {honor && (
            <Crown
              aria-hidden="true"
              className="absolute -top-[18px] h-7 w-7 -rotate-[10deg]"
              style={{ color: 'var(--gold-songket)' }}
              fill="currentColor"
              strokeWidth={0}
            />
          )}
          <svg aria-hidden="true" viewBox="0 0 32 32" className="h-10 w-10" fill="none" stroke="rgb(var(--white))" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 16.5l5 5 11-11" />
          </svg>
        </div>
        <p className="mt-4 rounded-full bg-black/70 px-4 py-2 text-body font-bold text-white">{message}</p>
        {submessage && (
          <p className="mt-2 rounded-full text-white/95 font-medium text-caption bg-black/65 px-3 py-1 tabular-nums">{submessage}</p>
        )}
      </div>
    </div>
  );
}
