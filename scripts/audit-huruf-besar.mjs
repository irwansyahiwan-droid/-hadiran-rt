/**
 * audit:huruf-besar — app saat huruf BROWSER diperbesar (150% & 200% @360px).
 *
 * Lahir 27 Des 2026. `audit:potong` bagian C sudah memakai huruf 200%, tapi
 * hanya bertanya "apakah teks ber-elipsis terpotong". Yang hidup di luar
 * pertanyaan itu: tab Kas RT terdorong KELUAR LAYAR, saldo hero terklip jadi
 * "-Rp605.00", menu keluar sisi kiri, kepala Riwayat memenuhi layar.
 *
 * Vonis: teks & kontrol yang keluar layar / terklip leluhur ber-overflow,
 * halaman geser samping, dan kepala sticky > 30% tinggi layar.
 * Bukan syarat WCAG (§1.4.4 terpenuhi lewat zoom) — ambang APP untuk lansia.
 */
import { chromium } from 'playwright';
import { newCtx, loginWarga } from './lib/audit-harness.mjs';

const URL = process.env.CAP_URL || 'http://localhost:5199';
const MUTASI = process.env.MUTASI === '1';
const TAB = { w: ['Beranda', 'Jadwal', 'Hadiran', 'Kas RT'], b: ['Beranda', 'Jadwal', 'Talangan', 'Hadiran', 'Kas RT'] };
const MENU = { w: ['Kartu Saya', 'Riwayat Aktivitas', 'Tentang'], b: ['Tutup Buku', 'Kelola Anggota', 'Backup'] };

const ukur = () => {
  const luar = [];
  let n = 0;
  const akar = [...document.querySelectorAll('[role=dialog], [role=menu]')].pop() || document.body;
  const lihat = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest('.sr-only, [data-odo]');
  const batas = (e) => {
    let L = 0, R = innerWidth;
    for (let a = e; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflowX === 'visible' || a.closest('.meta-pisah')) continue;
      const q = a.getBoundingClientRect(); L = Math.max(L, q.left); R = Math.min(R, q.right);
    }
    return [L, R];
  };
  const nilai = (nama, e, kotak) => {
    const l = Math.min(...kotak.map((x) => x.left)), r = Math.max(...kotak.map((x) => x.right));
    /* Slide carousel yang sedang menunggu memang di luar layar. */
    if (e.closest('.carousel-lebar') && (l >= innerWidth - 20 || r <= 20)) return;
    n++;
    const [L, R] = batas(e);
    const luber = Math.max(L - l, r - R);
    if (luber > 1) luar.push(`${nama.trim().slice(0, 34)} (${Math.round(luber)}px)`);
  };
  const w = document.createTreeWalker(akar, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode, e = t.parentElement;
    if (!t.data.trim() || !lihat(e) || e.closest('[aria-hidden=true]')) continue;
    const j = document.createRange(); j.selectNodeContents(t);
    const kotak = [...j.getClientRects()].filter((x) => x.width > 1);
    if (kotak.length) nilai(`teks "${t.data}"`, e, kotak);
  }
  for (const e of akar.querySelectorAll('button, a[href], input, select')) {
    if (lihat(e) && !e.closest('[aria-hidden=true]')) nilai(`kontrol "${e.getAttribute('aria-label') || e.textContent}"`, e, [e.getBoundingClientRect()]);
  }
  /* Odometer: digitnya kolom, jadi yang diukur wadahnya. */
  for (const e of akar.querySelectorAll('[data-odo]')) if (e.offsetParent) nilai('nominal hero', e.parentElement, [e.getBoundingClientRect()]);
  if (document.documentElement.scrollWidth > innerWidth) luar.push('HALAMAN GESER SAMPING');
  const kepala = [...akar.querySelectorAll('header')].pop();
  if (kepala && kepala.offsetHeight > innerHeight * 0.3) luar.push(`KEPALA ${kepala.offsetHeight}px dari ${innerHeight}`);
  return { n, luar };
};

const b = await chromium.launch();
let total = 0, layar = 0, cacat = 0;
const temuan = [];
await Promise.all([32, 24].flatMap((px) => ['w', 'b'].map(async (P) => {
  const { ctx, page } = await newCtx(b, 'light', P === 'b' ? { bendahara: true } : {});
  page.setDefaultTimeout(15000);
  await page.setViewportSize({ width: 360, height: 800 });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: px, fixed: px } });
  await page.goto(URL);
  if (P === 'w') await loginWarga(page, URL);
  await page.waitForSelector('nav button');
  /* Mutasi: bar bawah kembali melebar 4rem per tab — cacat aslinya. */
  if (MUTASI) await page.addStyleTag({ content: '.nav-dock button{min-width:4rem!important}' });
  const cek = async (nama) => {
    const rem = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    const r = await page.evaluate(ukur);
    total += r.n; layar++;
    if (r.n < 8 || rem !== px) { cacat++; console.log(`  PROBE CACAT ${px / 16 * 100}% ${P}-${nama}: ${r.n} unsur, rem ${rem}`); }
    for (const x of new Set(r.luar.map((v) => v.replace(/#\d+/, '#N')))) temuan.push(`${px / 16 * 100}% ${P}-${nama}: ${x}`);
  };
  const tenang = async () => {
    await page.waitForFunction(() => !document.querySelector('main .skeleton'), null, { timeout: 15000 });
    await page.waitForTimeout(900);
  };
  for (const t of TAB[P]) {
    await page.evaluate((x) => [...document.querySelectorAll('nav button')].find((e) => e.textContent.includes(x)).click(), t);
    await tenang(); await cek(t);
  }
  for (const m of MENU[P]) {
    await page.evaluate(() => { scrollTo(0, 0); document.querySelector('[aria-label=Menu]').click(); });
    await page.waitForTimeout(400);
    if (m === MENU[P][0]) await cek('menu');
    await page.getByRole('menuitem', { name: new RegExp(m) }).click();
    await page.waitForTimeout(1800); await cek(m);
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  }
  await ctx.close();
})));
await b.close();
for (const t of temuan.sort()) console.log('  ✗ ' + t);
console.log(`=== HURUF BESAR 150% & 200% @360px: ${total} unsur · ${layar} layar · ${temuan.length} temuan ===`);
process.exit(cacat ? 2 : temuan.length ? 1 : 0);
