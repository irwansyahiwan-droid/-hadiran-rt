import { describe, expect, it } from 'vitest';
import { kalimatSaldoTalangan } from './utils';

/* Kalimat ini menyatakan ANGKA uang ("saldo jadi Rp…") dan SEBAB. Yang dikunci:
   angkanya saldo + talangan, tandanya ikut, dan talangan tak pernah disebut
   sebab minus kalau melunasinya pun tak menutup minusnya. */
const rapi = (s: string | null) => s?.replace(/\u00A0/g, ' ') ?? null;

describe('kalimatSaldoTalangan', () => {
  it('minus karena talangan', () =>
    expect(rapi(kalimatSaldoTalangan(-605_000, 2_000_000)))
      .toBe('Saldo minus karena talangan belum lunas. Kalau semua lunas, saldo jadi Rp1.395.000.'));
  it('tepat nol sesudah lunas tetap terhitung tertutup', () =>
    expect(rapi(kalimatSaldoTalangan(-50_000, 50_000))).toContain('Saldo minus karena talangan'));
  it('talangan tak cukup menutup minus → tak disebut sebabnya, tanda minus tetap tercetak', () => {
    const k = rapi(kalimatSaldoTalangan(-900_000, 400_000));
    expect(k).toBe('Kalau semua talangan lunas, saldo jadi -Rp500.000.');
  });
  it('saldo positif', () =>
    expect(rapi(kalimatSaldoTalangan(100_000, 50_000))).toBe('Kalau semua talangan lunas, saldo jadi Rp150.000.'));
  it('tanpa talangan diam', () => expect(kalimatSaldoTalangan(-10_000, 0)).toBeNull());
  it('memakai penulis angka pemanggil (nominal disembunyikan)', () =>
    expect(kalimatSaldoTalangan(-1, 2, () => 'Rp••••')).toContain('Rp••••'));
});
