import { describe, expect, it } from 'vitest';
import { aktifPadaTarikan, perluPenutup, pesertaTercatat, pesertaTerkunci } from './pesertaTarikan';
import type { Tarikan, Warga } from './types';

function anggota(id: string, status_aktif: boolean, nonaktif_mulai?: string): Warga {
  return { id, nama: id, status_aktif, nonaktif_mulai, no_rumah: '', no_hp: '', role: 'warga', created_at: '' };
}

const berhenti = anggota('berhenti', false, '2027-01-03');
const aktif = anggota('aktif', true);
const lainnya = anggota('lainnya', true);
const jadwal: Tarikan = {
  id: 'jadwal', nomor: 31, tanggal: '2027-01-03', status: 'dijadwalkan',
  jumlah_per_orang: 50000, total_hadir: 0, total_warga: 0, total_terkumpul: 0,
  sohibul_bait_id: aktif.id, sohibul_bait: aktif, created_at: '',
};

describe('peserta setelah anggota nonaktif', () => {
  it('tetap reguler sebelum tanggal mulai, keluar tepat pada tanggal mulai', () => {
    expect(aktifPadaTarikan(berhenti, '2027-01-02')).toBe(true);
    expect(aktifPadaTarikan(berhenti, jadwal.tanggal)).toBe(false);
    expect(pesertaTerkunci(jadwal, [aktif, berhenti, lainnya])).toEqual([aktif, lainnya]);
  });

  it('riwayat tetap memasukkan anggota nonaktif yang tercatat', () => {
    expect(pesertaTercatat([aktif, berhenti, lainnya], aktif.id, { berhenti: 'titip' })).toEqual([aktif, berhenti]);
  });

  it('penutup mencakup penerima dan pembayar terkunci, walau pembayar sendiri nonaktif', () => {
    const tarikan = { ...jadwal, sohibul_bait_id: berhenti.id, sohibul_bait: berhenti };
    const pembayarNonaktif = anggota('arsip', false);
    const penutup = {
      ...tarikan,
      penutup: {
        mulai: '2026-01-01', tanggal: jadwal.tanggal, sohibul_id: berhenti.id,
        dikunci_pada: '2027-01-03T14:00:00Z',
        pembayar: [{ warga_id: pembayarNonaktif.id, nama: 'arsip', tarikan_id: 'sebelumnya', nomor: 1, tanggal: '2026-01-24' }],
      },
    };
    expect(perluPenutup(tarikan)).toBe(true);
    expect(perluPenutup(penutup)).toBe(false);
    expect(pesertaTerkunci(penutup, [aktif, berhenti, lainnya, pembayarNonaktif])).toEqual([berhenti, pembayarNonaktif]);
  });
});
