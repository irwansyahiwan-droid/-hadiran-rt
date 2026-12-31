import { describe, it, expect } from 'vitest';
import { CETAK, rgb, argb } from './warnaCetak';
import { HERO_SUDUT, HERO_TENGAH } from './shareReceipt';
// @ts-expect-error — config Tailwind JS polos, tanpa deklarasi tipe.

// Palet ekspor sebelum UI 2027. Warna layar boleh berganti tanpa mengubah dokumen.
describe('warnaCetak', () => {
  it('menjaga seluruh palet dokumen dan kartu berbagi', () => {
    expect(CETAK).toEqual({
      canvas: '#EEF3F0', zebra: '#CFE6D8', surface: '#FFFFFF', line: '#B7C8BD',
      divider: '#D2DCD5', ink: '#07160D', sub: '#1D2D23', faint: '#34453B',
      muted: '#47594E', brand: '#0F4C2E', pos: '#05543E', neg: '#941136',
      posIsi: '#126B4E', negIsi: '#AD2D45', warn: '#75320B', posTint: '#ECFDF5',
      negTint: '#FFF1F2', titip: '#2563EB', emas: '#E8B651',
      heroRamp: ['#1A7956', '#146B4E', '#0F5F43'], defisit: '#B4232F',
    });
    expect([HERO_SUDUT, HERO_TENGAH]).toEqual([180, 0.44]);
  });

  it('semua nilai berupa hex 6 digit (bukan rgb()/nama warna)', () => {
    const datar: string[] = [
      ...Object.values(CETAK).filter((v) => typeof v === 'string' && v.startsWith('#')) as string[],
      ...CETAK.heroRamp,
    ];
    expect(datar.length).toBeGreaterThan(8);
    for (const v of datar) expect(v).toMatch(/^#[0-9A-F]{6}$/);
  });
});

describe('pengubah format', () => {
  it('rgb() memecah hex jadi komponen jsPDF', () => {
    expect(rgb('#0B1220')).toEqual([11, 18, 32]);
    expect(rgb('0B1220')).toEqual([11, 18, 32]); // tanpa pagar juga jalan
    expect(rgb('#FFFFFF')).toEqual([255, 255, 255]);
  });

  it('argb() menaruh alfa di DEPAN — urutan ExcelJS, bukan #rrggbbaa', () => {
    expect(argb('#0F4C2E')).toBe('FF0F4C2E');
    expect(argb('#ecf1f7')).toBe('FFECF1F7'); // dinaikkan ke huruf besar
    expect(argb('#0F4C2E')).toHaveLength(8);
  });
});
