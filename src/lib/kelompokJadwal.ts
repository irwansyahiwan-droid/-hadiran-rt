import type { Tarikan } from './types';

export interface KelompokJadwal {
  id: 'terjadwal' | 'selesai';
  label: 'Terjadwal' | 'Selesai';
  isi: Tarikan[];
}

/**
 * Urutan BACA daftar jadwal: yang masih akan ditarik dulu (terdekat di atas),
 * lalu yang sudah selesai (terbaru di atas).
 *
 * Dulu satu daftar urut nomor, jadi tiap tarikan yang selesai menambah satu
 * baris DI ATAS pekerjaan berikutnya. Terukur 25 Des 2026 @390×844: tarikan
 * berikutnya (#31) duduk 2,9 layar ke bawah di sisi bendahara dan 3,5 layar di
 * sisi warga — dan jaraknya bertambah terus sampai tarikan terakhir.
 *
 * Hanya urutan TAMPIL: nomor, PDF jadwal, dan "tarikan berikutnya" tetap
 * dihitung dari daftar aslinya. Apa pun yang bukan 'selesai' masuk Terjadwal
 * (aturan yang sama dgn hitungan di hero), termasuk yang tanggalnya sudah lewat
 * tapi belum dicatat — justru itu yang harus terlihat pertama. Kelompok kosong
 * tidak dikembalikan, supaya tak ada label tanpa isi.
 */
export function kelompokJadwal(list: Tarikan[]): KelompokJadwal[] {
  const urut = [...list].sort((a, b) => a.nomor - b.nomor);
  const semua: KelompokJadwal[] = [
    { id: 'terjadwal', label: 'Terjadwal', isi: urut.filter((t) => t.status !== 'selesai') },
    { id: 'selesai', label: 'Selesai', isi: urut.filter((t) => t.status === 'selesai').reverse() },
  ];
  return semua.filter((k) => k.isi.length > 0);
}
