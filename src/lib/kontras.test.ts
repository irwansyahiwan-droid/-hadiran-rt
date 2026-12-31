import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Baca kanal warna yang benar-benar dikirim, termasuk alias per tema.
const css = readFileSync(new URL('../tokens.css', import.meta.url), 'utf8');
const [terang, gelap] = css.split('.dark {');

function kanal(sumber: string) {
  return new Map([...sumber.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2]]));
}

for (const [tema, sumber] of [['terang', terang], ['gelap', terang + gelap]]) {
  const warna = kanal(sumber);
  function luminansi(nama: string): number {
    const v = warna.get(nama);
    if (!v) throw new Error(`Token warna hilang: ${nama}`);
    const alias = v.match(/^var\(--([\w-]+)\)$/);
    if (alias) return luminansi(alias[1]);
    const rgb = v.split(/\s+/).map(Number);
    expect(rgb).toHaveLength(3);
    return rgb.reduce((total, nilai, i) => {
      const c = nilai / 255;
      const linear = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      return total + linear * [0.2126, 0.7152, 0.0722][i];
    }, 0);
  }

  describe(`kontras layar ${tema}`, () => {
    for (const [teks, latar, batas] of [
      ['ink', 'surface', 12], ['secondary', 'canvas', 7],
      ['secondary', 'surface', 7], ['accent', 'accent-soft', 4.5],
      ['secondary', 'raised', 4.5], ['accent', 'surface', 4.5],
      ['notice', 'notice-soft', 4.5], ['white', 'action', 4.5],
      ['control', 'raised', 3], ['control', 'surface', 3],
      ['control', 'canvas', 3], ['ink', 'canvas', 12],
      ['accent', 'canvas', 4.5], ['loss', 'blush', 4.5],
      ['hero-green-foreground', 'hero-green-top', 7],
      ['hero-green-foreground', 'hero-green-bottom', 7],
      ['hero-green-muted', 'hero-green-top', 4.5],
      ['hero-green-muted', 'hero-green-bottom', 4.5],
      ['hero-green-foreground', 'hero-green-raised', 4.5],
      ['hero-green-accent', 'hero-green-top', 3],
      ['hero-green-accent', 'hero-green-raised', 3],
    ] as const) {
      it(`${teks} pada ${latar}`, () => {
        const a = luminansi(teks);
        const b = luminansi(latar);
        expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(batas);
      });
    }
  });
}
