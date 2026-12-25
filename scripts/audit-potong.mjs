/**
 * Audit TEKS TERPOTONG — elemen ber-`truncate`/`line-clamp` yang isinya tak
 * muat sehingga terpenggal elipsis.
 *
 * Kenapa ada (18 Agu 2026): tak satu pun sapuan lain melihatnya. `audit:lebar`
 * mencari nominal yang MELUBER keluar kotaknya; `audit:reflow` mencari halaman
 * yang geser samping. Teks terpotong tidak melakukan keduanya — ia PATUH pada
 * kotaknya dan cuma kehilangan sebagian isinya, jadi tiap sapuan geometri
 * melaporkannya sehat. Itu sebabnya 19 potongan di tab warga bertahan tanpa
 * satu pun sapuan menyentuhnya ("Talangan · 7 w…", "Nisan Nasrullah ( Ica…").
 *
 * TIGA bagian, dan ambangnya TIDAK sama:
 *
 *   A. 390px — acuan HP arus utama.
 *   B. 320px — lebar terkecil yang diwajibkan §1.4.10. Temuan di sini nyata.
 *   C. TEKS DASAR 200% @360px — lewat CDP `Page.setFontSizes` (setelan font
 *      browser yang sebenarnya, BUKAN suntikan `html{font-size:32px}` — lihat
 *      catatan di `pasangTeks200`). Ini DI ATAS AA: ambang ketahanan yang
 *      app pilih sendiri karena sebagian warga lansia. JANGAN laporkan temuan
 *      C sebagai "gagal WCAG" — disiplin yang sama dgn `audit:reflow`.
 *      Catatan cakupan: menaikkan font-size akar ikut membesarkan padding &
 *      gap (Tailwind pakai rem), jadi tekanannya LEBIH berat daripada
 *      penyetelan "ukuran teks" bawaan Android yang hanya menyentuh teks.
 *
 * AMBANG PROBE 0, BUKAN 1px. Percobaan pertama menyaring
 * `scrollWidth > clientWidth + 1` demi menghindari lapor palsu subpiksel, dan
 * toleransi itu justru menelan temuan asli: satu nama meleset TEPAT 1,0px
 * sehingga probe melapor "0" sementara elipsisnya jelas terlihat di
 * screenshot. Lebar teks asli diukur lewat `Range.getBoundingClientRect()`,
 * BUKAN `scrollWidth` yang dibulatkan ke integer.
 *
 * DIVALIDASI LEWAT MUTASI. Hijau tanpa mutasi tak membuktikan apa pun —
 * sapuan yang tak pernah sampai ke isinya juga melaporkan nol. `MUTASI=1`
 * menyempitkan tiap kolom teks 40px; temuan WAJIB melonjak.
 *
 * Bendahara dijalankan lewat `newCtx(..., { bendahara: true })` dari harness
 * bersama — mock 3 lapis (sesi palsu + rest/v1 dipaksa anon + method tulis
 * dibalas 403). Mock-nya TIDAK disalin ke sini supaya tak melenceng diam-diam
 * saat aslinya berubah.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { newCtx, loginWarga, gotoTab, closeLayer, openMenuItem } from './lib/audit-harness.mjs';
import { jelajahKartuWarga } from './lib/kartu-warga.mjs';

const URL = process.env.CAP_URL || 'http://localhost:5199';
/* EKSTREM=1 → jawaban rest/v1 ditekan bentuknya (nama panjang, nominal 10
   digit, keterangan panjang) lewat harness bersama. Bukan sapuan lain: probe
   yang sama, POPULASI yang beda. Sapuan ini selama ini mengukur data hari ini
   (69 warga, nominal 6 digit) dan melaporkan "tahan" untuk tata letak yang tak
   pernah diberi beban yang dijanjikan (300 KK, kas berjuta). */
const EKSTREM = process.env.EKSTREM === '1';
const OUT = process.env.OUT_DIR || '.audit-potong';
mkdirSync(OUT, { recursive: true });

/* Lingkup pemungutan = LAPISAN TERATAS saja. Saat overlay/sheet terbuka,
   halaman di belakangnya TIDAK di-unmount, jadi memungut se-dokumen membuat
   baris Kas RT yang sama terhitung ulang di tiap overlay (terlihat sbg
   "27 Jun · Kas Hadiran" muncul identik di b-riwayat, b-anggota, b-backup,
   dan b-tentang). Itu populasi salah, bukan temuan — kelas cacat yang sama
   dgn "probe mengambil dialog di belakang sheet" di CLAUDE.md. */
const PUNGUT = () => {
  const out = [];
  let ringkas = 0;
  const dialogs = document.querySelectorAll('[role="dialog"]');
  const akar = dialogs.length ? dialogs[dialogs.length - 1] : document;
  akar.querySelectorAll('*').forEach((el) => {
    if (el.children.length) return;
    const t = (el.textContent || '').trim();
    if (!t) return;
    /* `data-ringkas` — penanda OPT-IN yang menyatakan "teks ini RINGKASAN dan
       ada jalan ke teks utuhnya". Sampai 12 Sep 2026 sapuan ini tak mengenalnya,
       sementara `audit:jarak-teks` sudah — jadi DUA sapuan menilai elemen yang
       SAMA dgn aturan berbeda, dan yang satu melaporkan sbg cacat apa yang
       satunya sudah putuskan sbg keputusan desain. Terlihat sbg `kurang 1,7px
       "Iuaran Warga Di luar Anggota Hadiran Bulan S…"` di 320px, Kas RT.

       Melepas clamp-nya sudah DIUKUR & DITOLAK dulu (keterangan Kas RT itu teks
       bebas: tanpa clamp 35 dari 36 baris membungkus >=3 baris, terburuk 288px
       — sepertiga layar untuk SATU transaksi).

       PENANDANYA TIDAK DIPERCAYA BEGITU SAJA, dua syarat sama persis dgn
       `audit:jarak-teks`:
         (1) elemennya WAJIB duduk di dalam kontrol yang bisa diaktifkan — bukti
             jalan keluarnya ADA. Baris "Saldo Awal" yang bukan tombol TIDAK
             dimaafkan meski memakai kelas yang sama.
         (2) sapuan ini WAJIB ikut MENGUKUR sheet tujuannya — lihat `bukaDetail`
             di bawah, yang ditambahkan di commit yang sama. Tanpa itu ia
             memaafkan atas dasar janji yang tak pernah diperiksa, dan penanda
             berubah jadi pintu belakang.
       Jumlah yang dimaafkan SELALU dicetak (`diringkas: N`). */
    if (el.hasAttribute('data-ringkas') && el.closest('button,[role="button"],a[href]')) { ringkas++; return; }
    const cs = getComputedStyle(el);
    /* `text-overflow: ellipsis` TIDAK memotong apa pun selama overflow-nya
       `visible` — itu spec CSS: elipsis hanya berlaku pada isi yang benar-benar
       TERKURUNG. Tanpa penjaga ini, elemen yang SENGAJA dibiarkan meluber
       dilaporkan "terpotong" padahal terbaca utuh di layar; terjadi 30 Agu 2026
       pada label bulan grafik yang di teks 200% dijarangkan & diberi
       `overflow: visible` supaya muat — sapuan tetap melaporkan 6 temuan untuk
       teks yang justru sudah bisa dibaca penuh. Aturan alat repo ini: temuan
       palsu → betulkan ALATNYA. */
    if (cs.overflowX === 'visible') return;
    /* Teks yang SENGAJA tak dicat — pola `sr-only` (clip nol, 1×1px) — bukan
       teks terpotong: ia tak punya satu piksel pun untuk dipotong, ia hanya
       dibacakan. Disaring dari GAYA TERHITUNG, bukan nama kelas, karena
       variannya responsif: pil "Proses" Jadwal memakai `max-[359px]:sr-only`
       (label disembunyikan di 320px, nama aksesibel tetap), dan sapuan ini
       melaporkannya "kurang 42,5px" (26 Sep 2026) — temuan palsu, jadi yang
       dibetulkan alatnya. */
    if (cs.position === 'absolute' && /rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/.test(cs.clip)) return;
    if (cs.textOverflow !== 'ellipsis' && cs.overflow !== 'hidden') return;
    if (cs.visibility === 'hidden') return;
    /* Kolom NOL piksel = potongan TERPARAH, bukan alasan melewati. Sampai 25 Des
       2026 `clientWidth <= 0` dilewati begitu saja — maksudnya menyaring `inline`
       (clientWidth-nya selalu 0) & yang tak dirender, tapi ikut menelan tanggal
       baris talangan LUNAS yang kolomnya tergencet habis (hilang di semua lebar). */
    if (el.clientWidth <= 0 && (cs.display === 'inline' || !el.getClientRects().length)) return;
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const kurang = rg.getBoundingClientRect().width - el.clientWidth;
    if (kurang > 0.5) out.push({ t: t.slice(0, 44), kurang: +kurang.toFixed(1) });
  });
  return { item: out, ringkas, stempel: window.__mutStempel ?? null };
};

/* KENAPA `.potong-lentur` TIDAK ikut disasar MUTASI=1 — diselidiki 30 Agu 2026,
   supaya tak ada yang mengejarnya lagi.

   Gejalanya menggoda: `MUTASI=1` tak pernah menaikkan angka bagian C, dan itu
   TERBACA seperti kontrol yang tak bergigi. Diukur: dari 73 elemen populasi
   teks-200% di Jadwal, NOL punya `.truncate`/`.min-w-0` — semuanya
   `.potong-lentur`. Jadi mutasi memang tak menyentuh mereka.

   Dan menambahkannya ke MUTASI=1 SALAH: menyempitkan `.potong-lentur`
   MEMBEBASKAN ruang untuk saudara `flex` di sebelahnya, sehingga bagian B
   justru TURUN 6 → 3 temuan. Mutasi yang melemahkan dirinya sendiri lebih
   buruk daripada mutasi yang sempit.

   NOL di bagian C memang BENAR, bukan buta: pada lebar/teks-200%
   `.potong-lentur` MELIPAT, dan yang melipat tak bisa terpotong mendatar
   berapa pun ia disempitkan. (Mekanismenya berganti 2 Sep 2026 — dulu
   `white-space: normal`, kini `display: block` + `-webkit-line-clamp: unset`
   di `@media (max-width: 22.4em)` — tapi efeknya sama: melipat.)

   TAPI "nol itu benar" bukan alasan untuk membiarkan bagian C TANPA mutasi
   sama sekali. Selama tak ada mutasi yang bisa memerahkannya, penjaganya tak
   pernah terbukti menahan beban, dan kita cuma percaya pada penalaran —
   persis kelas yang paling dihindari repo ini. Karena itu MUTASI=2 (3 Sep
   2026): ia meniru REGRESI NYATA yang mungkin terjadi — pelonggaran 22.4em
   hilang & `.potong-lentur` kembali memotong satu baris. Kalau bagian C tetap
   nol di bawah mutasi itu, yang rusak SAPUANNYA. */
const MUTASI_CSS = {
  1: '.min-w-0,.truncate{max-width:calc(100% - 40px)!important}',
  2: '.potong-lentur{display:block!important;white-space:nowrap!important;text-overflow:ellipsis!important;-webkit-line-clamp:unset!important}',
  /* MUTASI=4 memotong teks di DALAM sheet tujuan — meniru persis kegagalan yang
     dulu ditemukan `audit:jarak-teks` waktu syarat (2) dipasang: "jalan keluar"
     nama Sohibul Bait ternyata `truncate` juga. Kalau sheet tujuan benar-benar
     ada di populasi, ia WAJIB merah di sini. */
  4: '[role="dialog"] p{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;-webkit-line-clamp:unset!important}',
};

/* MUTASI=3 — penjaga PINTU BELAKANG `data-ringkas`, dan ia butuh JS bukan CSS
   karena yang diuji ANCESTRY, bukan gaya. Ia menstempel `data-ringkas` ke
   SETIAP teks terkurung, termasuk yang TIDAK duduk di dalam kontrol yang bisa
   diaktifkan, lalu menyempitkan kolom persis seperti MUTASI=1.
   Kalau penanda dipercaya buta, temuan akan runtuh ke ~0. Kalau syarat (1)
   benar-benar ditegakkan, temuan di luar kontrol WAJIB tetap muncul. Angkanya
   dibandingkan langsung dgn MUTASI=1. */
const MUTASI_JS = {
  3: () => {
    /* HANYA yang di LUAR kontrol yang distempel. Percobaan pertama menstempel
       SEMUA teks terkurung dan runtuh ke 0/0 — terbaca seperti "penanda
       dipercaya buta", padahal ada penjelasan kedua yang sama masuk akal:
       baris daftar app ini MEMANG tombol, jadi memaafkannya justru perilaku
       yang BENAR. Mutasi yang tak bisa memisahkan dua penjelasan tidak
       memvonis apa pun. Dgn menyasar khusus elemen TANPA leluhur kontrol,
       hasilnya jadi tegas: temuan yang tersisa WAJIB tetap muncul. */
    window.__mutStempel = 0;
    const stempel = () => document.querySelectorAll('.truncate,.min-w-0,.potong-lentur,[class*="line-clamp"]')
      .forEach((el) => {
        if (el.closest('button,[role="button"],a[href]')) return;
        if (el.hasAttribute('data-ringkas')) return;
        el.setAttribute('data-ringkas', '');
        window.__mutStempel++;
      });
    /* Init-script jalan SEBELUM DOM ada: `document.head` null, dan
       `MutationObserver.observe(document.documentElement)` melempar. Percobaan
       pertama melakukan keduanya di saat init, mati diam-diam, lalu mencetak
       0/0 — angka yang IDENTIK dgn garis dasar, tanda tangan mutasi yang tak
       pernah mendarat. Penjaga yang sama sudah dipakai jalur CSS di bawah. */
    const siap = () => {
      new MutationObserver(stempel).observe(document.documentElement, { childList: true, subtree: true });
      stempel();
      const s = document.createElement('style');
      s.textContent = '.min-w-0,.truncate{max-width:calc(100% - 40px)!important}';
      document.head.appendChild(s);
    };
    if (document.head) siap(); else document.addEventListener('DOMContentLoaded', siap);
  },
};
const MUTASI = +(process.env.MUTASI || 0);
let totalStempel = 0;

function pasangMutasi(ctx) {
  if (!MUTASI) return;
  if (MUTASI_JS[MUTASI]) return ctx.addInitScript(MUTASI_JS[MUTASI]);
  const css = MUTASI_CSS[MUTASI];
  if (!css) return;
  return ctx.addInitScript((css) => {
    const pasang = () => {
      const s = document.createElement('style');
      s.textContent = css;
      (document.head || document.documentElement).appendChild(s);
    };
    if (document.head) pasang(); else document.addEventListener('DOMContentLoaded', pasang);
  }, css);
}

/**
 * Teks dasar 200% lewat CDP `Page.setFontSizes` — meniru setelan font browser
 * yang SEBENARNYA, bukan menyuntik `html{font-size:32px}`.
 *
 * Bedanya menentukan (diuji 19 Agu): media query `em` mengacu ke font BAWAAN
 * BROWSER, bukan ke `font-size` root yang ditulis CSS. Dengan suntikan CSS,
 * root memang jadi 32px TAPI `(max-width: 22.4em)` tetap MATI — sehingga
 * komponen yang beradaptasi lewat ambang em (`.potong-lentur`) dilaporkan
 * "masih gagal" padahal di browser warga ia bekerja. Dengan CDP, ambang em
 * ikut bergeser (22,4em = 716,8px) persis seperti pada pengguna nyata.
 *
 * `audit:reflow` masih memakai suntikan CSS. Itu sah untuk yang ia ukur —
 * tekanan padding/gap berbasis rem terhadap geser-samping — tapi ia TIDAK
 * melihat adaptasi berbasis em, jadi jangan pakai angkanya untuk menilai
 * komponen yang beradaptasi lewat ambang em.
 */
async function pasangTeks200(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
}

async function pungutLayar(page, bag, nama, hasil) {
  /* Gulir sampai DASAR: baris di bawah lipatan tak dirender
     (`content-visibility:auto`), jadi memungut sekali di puncak =
     menyempitkan populasi tanpa mengaku. */
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 500) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(130);
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(320);
  const { item: found, ringkas, stempel } = await page.evaluate(PUNGUT);
  if (stempel !== null) totalStempel += stempel;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(180);
  const uniq = new Map();
  for (const f of found) uniq.set(`${f.t}|${f.kurang}`, f);
  const item = [...uniq.values()].sort((a, b) => b.kurang - a.kurang);
  hasil.push({ bag, layar: nama, n: item.length, item, ringkas });
  console.log(`  ${item.length ? '✗' : 'ok'}  [${bag}] ${nama.padEnd(20)} ${item.length}${ringkas ? `  · diringkas ${ringkas}` : ''}`);
}

/* SHEET TUJUAN — syarat KEDUA `data-ringkas`, dan tanpanya penanda itu pintu
   belakang. Memaafkan teks "karena ada jalan keluarnya" hanya sah kalau sapuan
   ini IKUT mengukur jalan keluarnya. Waktu syarat yang sama dipasang di
   `audit:jarak-teks`, ia langsung membayar dirinya sendiri: begitu sheet detail
   masuk populasi, ketahuan jalan keluarnya `truncate` JUGA — jadi ringkasannya
   dipotong DAN tujuannya dipotong.
   Pemicunya BERBEDA bentuk per sheet, jadi tiap entri membawa pembukanya
   sendiri; yang gagal dibuka dilewati tanpa mengaku-ngaku telah diukur. */
async function bukaDetail(page, bag, hasil, awalan) {
  for (const [tab, pemicu, nama] of [
    ['Kas RT', () => page.locator('button[aria-label^="Lihat detail"], button[aria-label^="Aksi:"]').first(), 'sheet-detail-kasrt'],
    ['Hadiran', () => page.locator('button', { hasText: 'Lihat detail' }).first(), 'sheet-detail-tarikan'],
  ]) {
    await gotoTab(page, tab);
    const btn = pemicu();
    if (!(await btn.count())) continue;
    await btn.click({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1100);
    if (await page.locator('[role="dialog"]').count()) {
      await pungutLayar(page, bag, `${awalan}-${nama}`, hasil);
      await closeLayer(page);
    }
  }
}

/* LIPATAN Talangan (25 Des 2026) — rincian per warga cuma lahir sesudah barisnya
   diketuk, jadi tak pernah masuk populasi: tanggalnya terbaca "31 …" @360 dan
   HILANG di baris lunas. Dua jenis baris, tombolnya berbeda (Bayar/Batalkan). */
async function bukaLipatanTalangan(page, bag, hasil) {
  await gotoTab(page, 'Talangan');
  for (const [pola, saring, nama] of [[/belum lunas/, 'Belum Lunas', 'belum'], [/talangan · lunas/, 'Lunas', 'lunas']]) {
    const baris = page.locator('main button[aria-expanded="false"]').filter({ hasText: pola }).first();
    if (!(await baris.count())) {
      await page.getByRole('button', { name: saring, exact: true }).first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(700);
    }
    await baris.click({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(600);
    if (!(await page.locator('main .reveal').count())) {
      console.log(`  PROBE CACAT [${bag}]: lipatan talangan ${nama} tak terbuka`);
      process.exitCode = 2; continue;
    }
    await pungutLayar(page, bag, `b-lipatan-${nama}`, hasil);
    await page.locator('main button[aria-expanded="true"]').first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
}

async function jelajahWarga(page, bag, hasil) {
  await loginWarga(page);
  if (!(await page.locator('nav button').count())) {
    console.log(`  PROBE CACAT [${bag}]: gate warga tak terlewati`);
    process.exitCode = 2; return;
  }
  const tabs = (await page.locator('nav button').allInnerTexts()).map((t) => t.trim().split('\n')[0]);
  for (const tab of tabs) { await gotoTab(page, tab); await pungutLayar(page, bag, `w-${tab}`, hasil); }
  await bukaDetail(page, bag, hasil, 'w');
  /* Kartu Warga (15 Okt 2026): daftar nama + kartu warga bertalangan terbanyak.
     Diukur di sisi WARGA — pemakai utamanya; isinya sama untuk bendahara. */
  for (const alasan of await jelajahKartuWarga(page, (l) => pungutLayar(page, bag, `w-kartu-${l}`, hasil))) {
    console.log(`  PROBE CACAT [${bag}/${alasan}]`); process.exitCode = 2;
  }
}

async function jelajahBendahara(page, bag, hasil, { dalam = true } = {}) {
  if (!(await page.locator('nav button').count())) {
    console.log(`  PROBE CACAT [${bag}]: mock bendahara gagal — masih di login`);
    process.exitCode = 2; return;
  }
  const tabs = (await page.locator('nav button').allInnerTexts()).map((t) => t.trim().split('\n')[0]);
  for (const tab of tabs) { await gotoTab(page, tab); await pungutLayar(page, bag, `b-${tab}`, hasil); }
  if (!dalam) return;
  await bukaDetail(page, bag, hasil, 'b');
  await bukaLipatanTalangan(page, bag, hasil);

  for (const [tab, aria, nama] of [
    ['Hadiran', 'Setor ke Kas RT', 'b-sheet-setor'],
    ['Kas RT', 'Tambah transaksi Kas RT', 'b-sheet-kasrt'],
  ]) {
    await gotoTab(page, tab);
    const fab = page.getByRole('button', { name: aria });
    if (await fab.count()) {
      await fab.click().catch(() => {});
      await page.waitForTimeout(900);
      if (await page.locator('[role="dialog"]').count()) { await pungutLayar(page, bag, nama, hasil); await closeLayer(page); }
    }
  }
  for (const [label, nama] of [
    ['Tutup Buku Triwulan', 'b-laporan'], ['Riwayat Aktivitas', 'b-riwayat'],
    ['Kelola Anggota', 'b-anggota'], ['Backup & Restore', 'b-backup'],
    ['Tentang Aplikasi', 'b-tentang'],
  ]) {
    if (await openMenuItem(page, label)) { await pungutLayar(page, bag, nama, hasil); await closeLayer(page); }
  }
}

const browser = await chromium.launch();
const hasil = [];
const ONLY = process.env.ONLY; // '390' | '320' | '200'

// ── A: 390px (acuan HP arus utama) ─────────────────────────────────────────
if (!ONLY || ONLY === '390') {
  for (const bendahara of [false, true]) {
    const { ctx, page } = await newCtx(browser, 'light', { bendahara, ekstrem: EKSTREM });
    await pasangMutasi(ctx);
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(bendahara ? 4000 : 1200);
    if (bendahara) await jelajahBendahara(page, '390', hasil);
    else await jelajahWarga(page, '390', hasil);
    await ctx.close();
  }
}

// ── B: 320px (WAJIB §1.4.10) ───────────────────────────────────────────────
if (!ONLY || ONLY === '320') {
  for (const bendahara of [false, true]) {
    const { ctx, page } = await newCtx(browser, 'light', { bendahara, ekstrem: EKSTREM });
    await pasangMutasi(ctx);
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(bendahara ? 4000 : 1200);
    if (bendahara) await jelajahBendahara(page, '320', hasil);
    else await jelajahWarga(page, '320', hasil);
    await ctx.close();
  }
}

// ── C: teks dasar 200% @360px (DI ATAS AA — ambang app) ────────────────────
if (!ONLY || ONLY === '200') {
  for (const bendahara of [false, true]) {
    const { ctx, page } = await newCtx(browser, 'light', { bendahara, ekstrem: EKSTREM });
    await pasangTeks200(ctx, page);
    await pasangMutasi(ctx);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(bendahara ? 4500 : 1800);
    if (bendahara) await jelajahBendahara(page, '200', hasil, { dalam: false });
    else await jelajahWarga(page, '200', hasil);
    await ctx.close();
  }
}

await browser.close();
writeFileSync(`${OUT}/hasil.json`, JSON.stringify(hasil, null, 1));

const jml = (b) => hasil.filter((h) => h.bag === b).reduce((s, h) => s + h.n, 0);
const layar = (b) => hasil.filter((h) => h.bag === b).length;
/* Mutasi WAJIB membuktikan ia mendarat. Tanpa baris ini, MUTASI=3 yang mati
   diam-diam mencetak 0/0 — angka yang IDENTIK dgn garis dasar hijau, jadi
   "penjaga bekerja" & "mutasiku tak pernah terjadi" tak bisa dibedakan. */
if (MUTASI === 3 && totalStempel === 0) {
  console.log('PROBE CACAT: MUTASI=3 tak menstempel satu elemen pun — mutasi tak mendarat, angkanya tak memvonis apa pun');
  process.exitCode = 2;
}
if (MUTASI === 3) console.log(`MUTASI=3 mendarat: ${totalStempel} elemen distempel data-ringkas (di LUAR kontrol)`);

console.log(`\n=== TEKS TERPOTONG ===`);
console.log(`  A. 390px  (acuan HP)        : ${jml('390')} temuan / ${layar('390')} layar`);
console.log(`  B. 320px  (WAJIB §1.4.10)   : ${jml('320')} temuan / ${layar('320')} layar`);
console.log(`  C. teks 200% (ambang APP,`);
console.log(`     DI ATAS AA — bukan WCAG) : ${jml('200')} temuan / ${layar('200')} layar`);

/* Penjaga MUTASI=2 — lihat catatan di atas: mutasi ini ADA justru untuk
   membuktikan bagian C bisa merah. Kalau ia tetap nol, yang gagal sapuannya. */
if (MUTASI === 2 && jml('200') === 0) {
  console.log('\nPROBE CACAT: MUTASI=2 tapi bagian C tetap NOL — penjaga teks-200% tak bergigi.');
  process.exit(2);
}

for (const b of ['390', '320', '200']) {
  const isi = hasil.filter((h) => h.bag === b && h.n);
  if (!isi.length) continue;
  console.log(`\n  ── rincian ${b} ──`);
  for (const h of isi) {
    console.log(`  ${h.layar}`);
    for (const it of h.item.slice(0, 6)) console.log(`    kurang ${String(it.kurang).padStart(6)}px  "${it.t}"`);
  }
}
/* Keluar 1 HANYA untuk A+B. Bagian C ambang app: temuannya dilaporkan tapi
   tak menggagalkan rantai `npm run audit` — sama seperti bagian 200% di
   `audit:reflow`, supaya tak terbaca sebagai pelanggaran konformansi. */
process.exitCode = (jml('390') + jml('320')) ? 1 : (process.exitCode || 0);
