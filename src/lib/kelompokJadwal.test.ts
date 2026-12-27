import { describe, expect, it } from 'vitest';
import { kelompokBulan, kelompokJadwal } from './kelompokJadwal';
import type { Tarikan } from './types';

const t = (nomor: number, status: Tarikan['status']): Tarikan => ({
  id: `t${nomor}`, nomor, status, tanggal: '2026-12-01', jumlah_per_orang: 50000,
  total_hadir: 0, total_warga: 69, sohibul_bait_id: null, total_terkumpul: 0, created_at: '',
});
const ringkas = (list: Tarikan[]) => kelompokJadwal(list).map((k) => [k.label, k.isi.map((x) => x.nomor)]);

describe('kelompokJadwal', () => {
  it('terjadwal dulu (terdekat di atas), selesai sesudahnya (terbaru di atas)', () => {
    expect(ringkas([t(1, 'selesai'), t(2, 'selesai'), t(3, 'dijadwalkan'), t(4, 'dijadwalkan')]))
      .toEqual([['Terjadwal', [3, 4]], ['Selesai', [2, 1]]]);
  });

  it("'berlangsung' ikut Terjadwal — aturan yang sama dgn hitungan hero", () => {
    expect(ringkas([t(1, 'berlangsung'), t(2, 'dijadwalkan')])).toEqual([['Terjadwal', [1, 2]]]);
  });

  it('kelompok kosong tak dikembalikan', () => {
    expect(kelompokJadwal([])).toEqual([]);
    expect(ringkas([t(1, 'selesai')])).toEqual([['Selesai', [1]]]);
  });

  it('tak ada baris hilang & daftar asli tak diubah', () => {
    const asli = [t(3, 'dijadwalkan'), t(1, 'selesai'), t(2, 'berlangsung')];
    const salinan = [...asli];
    expect(kelompokJadwal(asli).flatMap((k) => k.isi)).toHaveLength(asli.length);
    expect(asli).toEqual(salinan);
  });
});

describe('kelompokBulan', () => {
  const pada = (nomor: number, tanggal: string): Tarikan => ({ ...t(nomor, 'dijadwalkan'), tanggal });

  it('satu label per bulan, lintas tahun, tanpa mengubah urutan', () => {
    const k = kelompokBulan([pada(1, '2026-12-26'), pada(2, '2027-01-01'), pada(3, '2027-01-31'), pada(4, '2027-02-06')]);
    expect(k.map((b) => [b.label, b.isi.map((x) => x.nomor)]))
      .toEqual([['Desember 2026', [1]], ['Januari 2027', [2, 3]], ['Februari 2027', [4]]]);
  });

  it('daftar kosong tetap kosong', () => expect(kelompokBulan([])).toEqual([]));
});
