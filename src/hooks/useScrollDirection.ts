import { useEffect, useState, type RefObject } from 'react';
import { wadahGulir } from './useCadanganGulir';

/* ── SATU sumber scroll untuk seluruh app ──────────────────────────────
   Dulu Header, BottomNav, dan Fab masing-masing memasang
   window.addEventListener('scroll') sendiri (3 listener terpisah). Di sini
   SATU listener global (passive) memberi tahu semua subscriber lewat
   (y, prevY); tiap hook menurunkan state-nya sendiri & hanya re-render saat
   nilainya berubah (setState boolean → React bail-out otomatis). Listener
   dipasang lazy saat subscriber pertama, dilepas saat subscriber terakhir
   pergi (ref-counted) → tak ada listener menggantung. */

type Listener = (y: number, prevY: number) => void;

const listeners = new Set<Listener>();
let lastY = typeof window !== 'undefined' ? window.scrollY : 0;
let attached = false;

function handleScroll() {
  /* iOS Safari rubber-band: mentok atas/bawah lalu memantul membuat scrollY
     keluar rentang (negatif / lewat maksimum) lalu balik sendiri — tanpa
     clamp, pantulan itu terbaca "naik lalu turun" dan nav/FAB ikut
     muncul-sembunyi cepat (terlihat melompat). Clamp ke rentang dokumen
     valid → selama pantulan nilai konstan, tak ada event arah palsu. */
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const y = Math.min(Math.max(0, window.scrollY), max);
  if (y === lastY) return;
  const prev = lastY;
  lastY = y;
  /* Selama ganti tab (`tab-berganti`, App.tsx) gulirnya milik KODE, bukan jari. */
  const olehKode = document.documentElement.classList.contains('tab-berganti');
  listeners.forEach((fn) => fn(y, olehKode ? Infinity : prev));
}

/** Pindah tab menggulir halaman lewat KODE — itu bukan arah gulir jari. Tanpa ini
 *  memulihkan posisi (0 → 1100) terbaca "gulir turun", dan di iPhone bar nav yang
 *  baru saja diketuk menyelinap keluar layar (terukur di WebKit 27 Des 2026:
 *  y 774 → 852; di Chromium tertutupi karena tombolnya memegang fokus).
 *  `prev` = Infinity: pendengar ARAH membaca "naik" → bar tampil, pendengar
 *  POSISI (Header) mendapat y yang benar. */
export function kabariGulirKode() {
  lastY = window.scrollY;
  listeners.forEach((fn) => fn(lastY, Infinity));
}

function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  if (!attached) {
    window.addEventListener('scroll', handleScroll, { passive: true });
    attached = true;
  }
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0 && attached) {
      window.removeEventListener('scroll', handleScroll);
      attached = false;
    }
  };
}

/** Kembaran `handleScroll` untuk wadah ber-gulir sendiri (overlay). */
function dengarWadah(wadah: HTMLElement, fn: Listener): () => void {
  let akhir = wadah.scrollTop;
  const onGulir = () => {
    // Clamp yang sama: pantulan iOS di ujung bukan perubahan arah.
    const y = Math.min(Math.max(0, wadah.scrollTop), Math.max(0, wadah.scrollHeight - wadah.clientHeight));
    if (y === akhir) return;
    const prev = akhir;
    akhir = y;
    fn(y, prev);
  };
  wadah.addEventListener('scroll', onGulir, { passive: true });
  return () => wadah.removeEventListener('scroll', onGulir);
}

/* ── Sembunyi mengikuti arah scroll (BottomNav & Fab) ───────────────────
   Scroll TURUN melewati `threshold` → true (sembunyi/mengkerut); scroll NAIK
   → false (muncul). Opsi `idleExpandMs`: setelah diam sekian ms, kembalikan
   ke false (Fab memanjang lagi saat berhenti). Histeresis ±4px sama persis
   dgn logika lama agar tak gemetar di getaran scroll kecil.
   `ref` (26 Des 2026): elemen di dalam overlay ber-gulir sendiri mendengar
   WADAH itu, bukan `window` — tanpa ini FAB Kelola Anggota tak pernah
   menyingkir dan terus menutupi nama & tombol ubah. */
export function useScrollHide(
  { threshold = 80, idleExpandMs, ref }: { threshold?: number; idleExpandMs?: number; ref?: RefObject<HTMLElement> } = {},
): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let idle: ReturnType<typeof setTimeout> | undefined;
    const arah: Listener = (y, prev) => {
      if (y > prev + 4 && y > threshold) setHidden(true);   // turun → sembunyi
      else if (y < prev - 4) setHidden(false);              // naik → muncul
      if (idleExpandMs) {
        clearTimeout(idle);
        idle = setTimeout(() => setHidden(false), idleExpandMs); // diam → muncul lagi
      }
    };
    const wadah = ref?.current ? wadahGulir(ref.current) : document.documentElement;
    const unsub = wadah === document.documentElement ? subscribe(arah) : dengarWadah(wadah, arah);
    return () => { unsub(); clearTimeout(idle); };
  }, [threshold, idleExpandMs, ref]);
  return hidden;
}

/* ── Sudah tergeser melewati `px` dari puncak (Header) ──────────────────
   Sinyal POSISI (bukan arah): true saat scrollY > px. Disinkron sekali saat
   mount agar paritas dgn pemanggilan onScroll() langsung di versi lama. */
export function useScrolledPast(px = 0): boolean {
  const [past, setPast] = useState(
    () => (typeof window !== 'undefined' ? window.scrollY > px : false),
  );
  useEffect(() => {
    setPast(window.scrollY > px); // sync saat mount
    return subscribe((y) => setPast(y > px));
  }, [px]);
  return past;
}
