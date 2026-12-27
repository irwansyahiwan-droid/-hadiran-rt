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

export interface KelompokBulan {
  kunci: string;
  label: string;
  isi: Tarikan[];
}

/** Pecah daftar yang SUDAH urut menjadi bulan berurutan ("Januari 2027"). Urutan
 *  baris tak disentuh: bulan yang sama hanya digabung kalau bersebelahan. */
export function kelompokBulan(list: Tarikan[]): KelompokBulan[] {
  const out: KelompokBulan[] = [];
  for (const t of list) {
    const kunci = t.tanggal.slice(0, 7);
    const akhir = out[out.length - 1];
    if (akhir?.kunci === kunci) akhir.isi.push(t);
    else {
      const [tahun, bulan] = kunci.split('-').map(Number);
      // Tanggal LOKAL dari angka, bukan parse string (parse = UTC).
      const label = new Date(tahun, bulan - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
      out.push({ kunci, label, isi: [t] });
    }
  }
  return out;
}
