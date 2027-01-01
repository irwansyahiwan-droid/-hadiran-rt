import { KAS_PER_PEMBAYAR } from './absensiHitung';
import { tanggalHariIni } from './utils';
import type { AbsensiStatus, Tarikan, Warga } from './types';

export function aktifPadaTarikan(warga: Warga, tanggal: string): boolean {
  return warga.status_aktif || (!!warga.nonaktif_mulai && tanggal < warga.nonaktif_mulai);
}

export function penyaringAktifHariIni(): string {
  return `status_aktif.eq.true,nonaktif_mulai.gt.${tanggalHariIni()}`;
}

export function perluPenutup(tarikan: Tarikan): boolean {
  return tarikan.status !== 'selesai' && !tarikan.penutup
    && !!tarikan.sohibul_bait && !aktifPadaTarikan(tarikan.sohibul_bait, tarikan.tanggal);
}

export function pesertaTercatat(
  warga: Warga[],
  sohibulId: string | null,
  absensi: Record<string, AbsensiStatus>,
): Warga[] {
  return warga.filter((w) => w.id === sohibulId || Object.prototype.hasOwnProperty.call(absensi, w.id));
}

export function jumlahPembayarTersimpan(tarikan: Tarikan): number {
  return tarikan.penutup?.pembayar.length ?? Math.round(tarikan.total_terkumpul / KAS_PER_PEMBAYAR);
}

export function pesertaTerkunci(tarikan: Tarikan, warga: Warga[]): Warga[] {
  if (!tarikan.penutup) return warga.filter((w) => aktifPadaTarikan(w, tarikan.tanggal));
  const ids = new Set(tarikan.penutup.pembayar.map((p) => p.warga_id));
  return warga.filter((w) => ids.has(w.id) || w.id === tarikan.sohibul_bait_id);
}
