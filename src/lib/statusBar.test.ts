import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Penjaga BAR STATUS OS — warna ikon jam/sinyal/baterai di paling atas layar.
 *
 * Kenapa uji, bukan sapuan: warna ikonnya bukan milik app. Android Chrome
 * MENURUNKANNYA dari luminansi `theme-color`, iOS dari
 * `apple-mobile-web-app-status-bar-style`. Tak ada satu piksel pun di dalam
 * halaman yang bisa disampel Playwright untuk membuktikannya — yang bisa
 * diperiksa NILAI yang kita kirim ke OS, dan itu statis.
 *
 * Aturan Chrome (praktis): luminansi relatif > 0,5 → OS memakai ikon GELAP.
 * Jadi di mode TERANG `theme-color` WAJIB terang; kalau ia melenceng jadi gelap,
 * ikonnya berbalik jadi putih di atas latar putih dan jam warga hilang.
 *
 * Ini bukan kekhawatiran karangan: pelajaran ke-27 di CLAUDE.md mencatat
 * `theme-color` statis pernah tertinggal di `#FAFBFC` — warna yang bahkan tak
 * pernah sama dengan kanvas mana pun — dan tak ada yang menangkapnya sampai
 * seseorang memeriksa produksi dengan tangan. Nilai yang dikirim ke OS punya
 * TIGA salinan (meta statis, skrip pra-React, `useTheme`), dan salinan yang
 * tak diuji selalu menyimpang; kembarannya sudah terjadi 26 Agu ketika
 * index.html diperbaiki tapi `useTheme` terlewat.
 */

const lin = (c: number) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const luminansi = (hex: string) => {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => lin(parseInt(h.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../../public/manifest.webmanifest', import.meta.url), 'utf8'));
const useTheme = readFileSync(new URL('../hooks/useTheme.ts', import.meta.url), 'utf8');

function pasanganWarna(token: string) {
  const nilai = [...html.matchAll(new RegExp(token + ': (#[0-9A-F]{6})', 'g'))].map(m => m[1]);
  expect(nilai).toHaveLength(2);
  return nilai;
}

describe('bar status OS', () => {
  it('tema runtime dan splash memakai token yang sama', () => {
    expect(useTheme).toContain("getPropertyValue('--status-bar')");
    expect(html).toContain('background: var(--status-bar)');
  });

  it('warna status mengikuti tema sebelum dan sesudah React', () => {
    const [terang, gelap] = pasanganWarna('--status-bar');
    expect(html).toContain(`name="theme-color" content="${terang}"`);
    expect(luminansi(terang)).toBeGreaterThan(0.5);
    expect(luminansi(manifest.theme_color)).toBeGreaterThan(0.5);
    expect(manifest.theme_color).toBe(terang);
    expect(manifest.background_color).toBe(terang);
    expect(luminansi(gelap)).toBeLessThan(0.5);
  });

  it('warna awal PWA sama dengan kanvas terang', () => {
    const tokens = readFileSync(new URL('../tokens.css', import.meta.url), 'utf8');
    const rgb = tokens.match(/--canvas:\s*([\d ]+);/)?.[1].split(' ').map(Number);
    const hex = rgb?.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
    expect(manifest.background_color).toBe(`#${hex}`);
  });

  it('Login memakai warna status di awal gradien dan cukup gelap bagi ikon terang', () => {
    const login = readFileSync(new URL('../pages/Login.tsx', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
    expect(login).toContain("getPropertyValue('--login-top')");
    expect(css).toContain('--hero-gradient: linear-gradient(135deg, var(--login-top)');
    for (const warna of pasanganWarna('--login-top')) expect(luminansi(warna)).toBeLessThan(0.5);
  });

  it('iOS diminta memakai ikon gelap (`default`), BUKAN `black-translucent`', () => {
    const gaya = html.match(/name="apple-mobile-web-app-status-bar-style" content="([a-z-]+)"/)?.[1];
    /* `black-translucent` menaruh isi halaman DI BAWAH bar status dan memaksa
       ikon PUTIH — di app berkanvas terang itu berarti jam yang tak terbaca. */
    expect(gaya).toBe('default');
  });
});
