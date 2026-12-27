# Hadiran RT — Project Context

## Tentang Aplikasi
Aplikasi manajemen arisan & kas RT (RT 004/006).
69 anggota aktif, diakses warga via browser HP.

## Stack
- Frontend: React + Vite + Tailwind CSS
- Backend: Supabase (PostgreSQL)
- Deploy: Vercel

## Fitur Utama
1. Beranda — dashboard saldo, statistik
2. Jadwal — jadwal tarikan per Sohibul Bait
3. Absensi — daftar hadir per tarikan
4. Talangan — tracking tunggakan warga
5. Kas Hadiran — kas per arisan
6. Kas RT — kas besar RT
7. Cetak PDF — laporan

## Role
- Bendahara (admin penuh)
- Warga (view only)

## Aturan Coding
- Gunakan bahasa Indonesia untuk UI
- Komponen kecil, satu file satu fitur
- Jangan ubah semua file sekaligus


## Logika Bisnis

### Arisan (Tarikan)
- Setiap tarikan ada 1 Sohibul Bait (penerima)
- Semua anggota wajib hadir, yang tidak hadir kena talangan
- Iuran per anggota = total kas / jumlah anggota hadir
- Sohibul Bait menerima semua iuran yang terkumpul

### Talangan
- Anggota tidak hadir = otomatis talangan Rp50.000
- Talangan harus lunas sebelum tarikan berikutnya
- Bendahara yang tandai lunas

### Kas RT
- Sebagian setoran masuk ke Kas Besar RT
- Kas RT terpisah dari Kas Hadiran 1
## Alat Audit

Sebelum commit — cepat, tanpa browser:

```
npm run periksa      # typecheck + lint + 265 test
```

Sapuan browser (butuh build produksi hidup: `npm run build && npx vite preview --port 5199`):

```
npm run audit        # keadaan + sheet + publik + masuk + tulis + potong + respon + kembali
```

| Perintah | Yang diperiksa | Kenapa ada |
|---|---|---|
| `audit:keadaan` | Layar saat data KOSONG & saat muat GAGAL (warga + bendahara + overlay) | Semua audit lain jalan lawan DB penuh, jadi EmptyState/ErrorState tak pernah dirender. **App kas dilarang menyatakan nominal saat gagal muat.** **Bagian ANGKA TELANJANG (24 Agu 2026)** ada karena sapuan ini pernah mencetak "24 layar · 0 bermasalah" sementara TIGA cacat kelasnya hidup di dalamnya: Jadwal "0 Selesai · 0 Terjadwal · 0 Total", Kelola Anggota "0 aktif · 0 total", dan form FAB Kas RT "Saldo setelah transaksi: Rp500.000" saat kas asli Rp16.352.000. Cacat POPULASI, bukan ukuran — probe hanya memburu `Rp\d`, sedangkan HITUNGAN tak berprefiks lewat begitu saja, padahal "0 tarikan" sama menyesatkannya dgn "Rp0": bendahara membacanya "RT ini belum punya jadwal", bukan "app sedang tak tahu". Kini tiap teks berangka yang terlihat di layar gagal dihitung sbg klaim. Pengecualiannya sempit & beralasan: tanggal (nama bulan PENUH maupun singkat — percobaan pertama cuma menyaring "Agu" sehingga "Agustus" lolos dan terbaca sbg klaim), jam, versi, chrome tetap (nav/header), dan isi Empty/ErrorState lewat penanda OPT-IN `data-keadaan` (preseden `data-grafik`/`data-ptr` — tak ada ciri struktural yang membedakannya dari teks halaman). Ambangnya "ada digit", BUKAN "ada 0": angka basi dari cache juga klaim palsu. Divalidasi MUTASI (cabut penjaga `loading \|\| error` di Kelola Anggota → sapuan meneriakkan persis `MENYATAKAN ANGKA saat gagal: ["0 aktif · 0 total"]`). **Layar berangka BARU wajib menjaga `error`, bukan cuma `loading`** — nol yang lahir dari list kosong terbaca sbg fakta. **Teks `visibility:hidden` dilewati (17 Okt 2026):** saringan "tak terlihat" dulu cuma `offsetParent`, dan teks tersembunyi tetap punya `offsetParent` — begitu kerangka Kas RT mencetak teks CONTOH `invisible` (supaya bar melipat persis seperti isinya), sapuan meneriakkan "3", "6", "12", "HUT RI 17" di 7 layar. Teks yang tak tercat & duduk di `aria-hidden` bukan klaim. Divalidasi mutasi: label chip kerangka dibuat TERLIHAT → tepat 7 layar merah `["3 bln","6 bln","12 bln"]`, dan label tersembunyi tak ikut. **Identitas RT ("RT 004/006") dikecualikan (18 Okt 2026, izin user)** — eyebrow hero Kartu Warga memuatnya di kerangka; ia NAMA, bukan klaim. Hanya TOKEN-nya yang dibuang sebelum cek digit: mutasi "· 70 warga" di eyebrow yang sama tetap merah. |
| `audit:keadaan-sebagian` | **Gagal-SEBAGIAN**: tiap tabel rest/v1 yang diminta garis dasar digagalkan (500) SATU per SATU, sisanya diteruskan ke DB hidup (tulis diblokir). Warga + bendahara, tab + overlay. Vonis = ANGKA KARANGAN: baris berangka (probe & pengecualian ANGKA TELANJANG `audit:keadaan`) yang TAK ADA di dua garis dasar sehat | Lahir 25 Sep 2026. `audit:keadaan` menggagalkan SEMUA request sekaligus, jadi komponen ber-fetch SENDIRI ikut gagal lalu `return null` — kombinasi satu-tabel-gagal tak pernah masuk populasi. Di situ hidup `TargetKasRT`: `kas_rt` gagal + `pengaturan` sehat → **"0% terkumpul · Rp0 / Rp25.000.000"**. Sapuan TERPISAH karena `audit-keadaan.mjs` dikunci sengaja (preseden `audit:luring-pertama`). **Vonisnya SELISIH, bukan "ada digit"**: saat gagal sebagian, angka dari tabel sehat SAH tampil, jadi aturan nol-digit akan berteriak palsu di tiap layar; yang pasti bohong adalah angka yang tak pernah ada saat semua sehat. Garis dasar dijalankan DUA kali — baris yang berubah sendiri dicetak `tak stabil` & tak pernah jadi temuan. Lingkup = LAPISAN TERATAS (preseden `audit:potong`): validasi pertama melaporkan 1 cacat sbg 4 temuan karena Kas RT tetap ter-mount di belakang overlay; overlay tanpa `[role=dialog]` kini MELEDAK. Kontrol: garis dasar yang mengaku gagal (DB mati) & tabel yang tak pernah menerima 500 = `PROBE CACAT` (exit 2). Layar yang kena 500 tapi diam & tak mengarang dicetak CATATAN, bukan vonis (kartu opsional yang menyembunyikan diri — ambangnya belum diputuskan). Divalidasi sebelum/sesudah (`<TargetKasRT saldo={saldo} />` tanpa syarat → **merah 1 baris menyebut "0% terkumpul","Rp0 / Rp25.000.000"**; dipulihkan → 84 pasangan · 0) + `MUTASI=1` (suntik "MUTASI 99%" di lapisan teratas → **84/84 merah**). **BATAS:** angka karangan yang kebetulan sama dgn angka sehat tak terlihat; sheet/form FAB di luar populasi **Masuk `main` 19 Okt 2026** — sebelumnya hanya hidup di cabang worktree `e845d27` dan tak pernah dijalankan rantai; jalan pertamanya di main 84 · 0. |
| `audit:sheet` | Geometri sheet/modal/popover di 360px — **plus `sheet-pendek` di 360×568** | Form di dalam bottom-sheet tak pernah diukur; kontrol bisa meluber keluar panel. **Entri TINGGI PENDEK lahir 12 Sep 2026, dan ia menutup aturan yang MUSTAHIL menggigit.** Sapuan ini punya TIGA aturan; yang ketiga ("panel lebih tinggi dari layar TANPA `overflow-y` → tombol Simpan tak tergapai") tak pernah bisa menyala di tinggi bawaan. Diukur, bukan diduga — `MUTASI=2` mencabut `overflow-y` dari TIAP dialog: **0 temuan di 360×844 · 2 di 360×568 · 4 di 360×390**. Jadi sejak aturan itu ditulis ia tak pernah sekali pun terjangkau di dalam rantai. Sebabnya sumbu yang tak pernah diukur siapa pun: sapuan repo memvariasikan LEBAR (390 12× · 360 6× · 320 2×) sementara TINGGI hardcode 844 (16×) & 800 (9×). 360×568 dipilih karena PORTRAIT & nyata (iPhone SE, Android lawas); landscape 844×390 lebih tajam tapi `manifest.orientation` = portrait sehingga cuma mengenai pemakai browser — tersedia lewat knob `H`, tidak di rantai. **Cacat probe yang ikut ketemu, dan ia kelas LAMA yang tak pernah diseberangkan:** 844×390 melaporkan 3 tombol aksi massal absensi sbg target sentuh `80×23` padahal kodenya `min-h-[44px]`. Dua tanda bahwa itu alatnya — `w:80` persis batas loop hit-test (40+40 = saturasi, bukan hasil ukur), dan permukaan yang SAMA dalam keadaan tergulir (`b9-absensi-gulir`) melapor OK. Potret sapuannya sendiri menunjukkan sebabnya: tombolnya separuh tertutup Header STICKY, jadi `elementFromPoint` dgn benar menjawab "itu header". **`audit:sentuh` sudah memperbaiki ini lebih dulu dan aturannya tertulis verbatim di dokumen ini** — perbaikannya tak pernah ikut ke sapuan kembarannya. Kini tiap kontrol di-`scrollIntoView` dulu, posisi gulir dikembalikan, dan yang TETAP tak muat dihitung `tak terukur` (diakui, bukan dilewati diam-diam). Divalidasi DUA mutasi — sapuan ini sebelumnya tak punya satu pun: `MUTASI=1` (kontrol dikecilkan 20px) **12 dari 13 permukaan MERAH**, yang membuktikan `scrollIntoView` MEMBETULKAN aturan target sentuh alih-alih menumpulkannya; `MUTASI=2` **4 dari 13 MERAH**. Garis dasar tinggi bawaan tak bergeser: 360×844 tetap 13 permukaan · 0 bermasalah |
| `audit:publik` | landing / warta / nobar / panduan-install, light+dark | HTML statis di `public/` tak tersentuh audit app, padahal wajah pertama |
| `audit:kontras` | Kontras piksel-nyata TEKS, **tab WARGA saja** (sampel screenshot) — termasuk `::placeholder` | Token tak bisa dipercaya; warna final = hasil blend. **Bagian placeholder (6 Agu)** ada karena pemungut teks berjalan lewat TEXT NODE, dan placeholder tak punya satu pun — 16 placeholder app tak pernah terukur sekali pun meski ia teks biasa di mata §1.4.3, dan justru itu yang dibaca warga lansia saat mencari namanya. Warna diambil dari computed `::placeholder`, BUKAN warna teks nilainya. **Slide carousel 2 & 3 + kode keluar (19 Okt 2026, izin user):** slide belakang tak pernah di depan saat Beranda dipotret, jadi teks di atas foto & ramp emas tak pernah terukur — kini "Ke slide N" diketuk (pemicu hilang = PROBE CACAT). Dan sapuan ini dulu SELALU keluar 0 sementara `sapu-semua` memvonis dari kode keluar: regresi AA tercetak hijau di rantai. Kini gagal AA = exit 1; `MUTASI=1` meredupkan teks carousel → 10 gagal, semuanya di slide. Garis dasar 0/1391 |
| `audit:kontras-deep` | Kontras TEKS di permukaan yang TAK disentuh `audit:kontras`: sheet/modal warga, SELURUH permukaan bendahara (5 tab + form FAB + overlay admin), landing /info | Populasinya justru yang TERBESAR — 2.174 dari 3.410 sampel. Sampai 6 Agu skripnya ada tapi tak terdaftar di `package.json`, jadi cuma jalan kalau seseorang ingat mengetik path-nya; sekarang bisa dipanggil dgn nama. Bendahara di-MOCK 3 lapis aman (sesi palsu di localStorage + rest/v1 dipaksa anon + method tulis DIBLOKIR Playwright) — jangan pernah pakai kredensial asli atau klik Simpan/Hapus di data produksi **Temuan palsu tepi-layar (19 Okt 2026, izin user):** "Rp50.000" Riwayat 2,67:1, dua jalan berturut-turut — elemen TERPOTONG tepi bawah layar (y=827..849 @844), titik bawahnya dibuang, sisanya hampir semua glyph, dan empat warna latar masing-masing 1× seri → seri ke terburuk → tepi huruf menang. Kini elemen terpotong-tepi DAN latar terbanyak 1× = `tak terukur` (diakui, +1 dari 6 → 7), bukan divonis; syaratnya sengaja ganda supaya teks di atas gradien tetap terukur. Populasi 2.729 → 2.728, GAGAL AA 1 → 0. Ditambah `tungguTenang()`: sesudah kerangka habis tunggu sampai tak ada animasi terbatas berjalan (jeda tetap 600 ms cuma 10 ms di atas stagger `.rise`) — dugaan pertamaku (teks dipotret setengah memudar) GUGUR lewat pengukuran, tapi balapannya nyata dan penantiannya dipertahankan. **Kode keluar (19 Okt 2026, izin user):** gagal AA dulu tetap keluar 0 (hanya PROBE CACAT yang memberi 2) — regresi AA sheet warga & seluruh bendahara tercetak hijau di `sapu-semua`. Kini gagal AA = exitCode 1, PROBE CACAT tetap 2; `MUTASI=1` memudarkan `.text-caption` → 60 gagal / exit 1. Garis dasar 0/2808 |
| `audit:kontras-nonteks` | Kontras NON-teks: ikon tanpa label, batas kolom isian, ring `:focus-visible`, **tanda grafik**, dan **glyph kontrol NATIVE** (§1.4.11 & §2.4.13, ambang 3:1) | `audit:kontras` cuma menyampel TEKS. Ring fokus tak pernah diukur sekali pun — ternyata ring hijau di atas hero HIJAU = 1,26:1 (praktis hilang bagi pengguna papan ketik) dan ring `.field` beralpha 30% gagal di SEMUA input. Fokus di-Tab beneran, screenshot per elemen (rect & piksel wajib sezaman). **Bagian grafik (4 Agu)** ada karena pemeriksaan ikon SENGAJA melewati svg ber-leluhur `aria-hidden` — dan semua grafik app memang aria-hidden, jadi garis "Tren Saldo" bertahan 2,33:1 di mode gelap tanpa satu pun sapuan menyentuhnya. Populasinya OPT-IN lewat `data-grafik` di call-site, bukan tebakan selektor: bar = `div`, garis = `path`, tak ada ciri struktural yang bisa dibedakan dari elemen tata letak. **Tanda grafik baru WAJIB memasang `data-grafik`** — kalau tidak, ia tak terukur | **Bagian GLYPH NATIVE (24 Agu 2026)** menutup titik-buta terakhir dari kelas yang sudah tiga kali muncul: A–D semuanya memungut populasi lewat `querySelectorAll`, sedangkan panah `select` & tombol picker `input[type=date]` BUKAN simpul DOM — ia pseudo shadow UA (`::-webkit-calendar-picker-indicator`) atau digambar langsung mesin render. Sembilan glyph (5 kolom tanggal + 4 select) karena itu tak pernah terukur sekali pun, di sapuan mana pun; ikon kalender sempat jadi glyph PADAT milik OS di app yang setiap ikonnya lucide outline tanpa satu pun laporan (diperbaiki `70aadd9`). Kelas yang SAMA dgn Odometer di `audit:lebar` & `::placeholder` di `audit:kontras`: **apa pun yang tak punya simpul DOM hilang dari populasi berbasis selektor.** Karena tak ada elemen untuk dibaca `getComputedStyle`-nya, E menilai MURNI dari piksel: latar = modus band, tinta = piksel TERJAUH dari latar (inti goresan, bukan tepi antialias). **Bandnya tidak ditebak** — dipetakan dulu di build sungguhan: teks `input[type=date]` berhenti 56px dari kanan & glyph-nya 12..38px; teks `select` berhenti 53px & panahnya 7..13px, jadi band 6..40px dari tepi kanan memuat keduanya tanpa pernah menyentuh TEKS. Itu bukan kerapian: teks near-black akan menang jadi "piksel terjauh" lalu MENYEMBUNYIKAN panah abu yang gagal. Inset 6px juga menjauhkannya dari garis batas (aturan anti-FP no.1). Langkah 1px mendatar karena panah `select` cuma ~6px & bergaris tipis. Band tanpa tinta dihitung **`tak terukur`, BUKAN lulus** (`SHOW_BUTA=1` merincinya). Divalidasi MUTASI: ikon kalender dijadikan `#D8DDE4` → sapuan meneriakkan persis `1.31 [glyph-native] "kasrt-tanggal (input[date])" fg(216,221,228)`, dan BENAR hanya di terang (abu pucat di atas `#1F2937` gelap memang lolos) — ia mengukur kenyataan, bukan mencocokkan pola; dipulihkan → 0 lagi. **Batas itu DITUTUP 3 Sep 2026**: tiga permukaan ber-kolom-tanggal yang tak pernah dibuka sekali pun — target Kas RT (`Ubah target`, dgn cadangan `Tetapkan Target` karena satu aksi punya DUA wujud tergantung data — pelajaran ke-13), tambah jadwal (`Tambah jadwal tarikan`), dan revisi jadwal (dua langkah: sheet aksi baris → `Revisi jadwal`) — kini masuk populasi. Pemicunya BERBEDA bentuk, jadi tiap entri membawa pembukanya sendiri alih-alih satu pola aria yang dipaksakan; yang gagal dibuka dicetak `DILEWAT`, bukan dilewati diam-diam. Populasi glyph 9 → **18** (9 per tema): LIMA glyph baru terukur (`target-tanggal`, `jadwal-add-tanggal`, `jadwal-edit-tanggal`, `jadwal-add-sohibul`, `jadwal-edit-sohibul`), semuanya lolos — terburuk 7,29:1 di gelap. **Hijau di populasi yang BARU ditambahkan tak membuktikan apa pun sampai probe-nya terbukti menggigit di sana**, jadi divalidasi MUTASI ulang: indikator picker → `#D8DDE4` membuat KELIMA kolom tanggal merah di 1,3:1, masing-masing disebut namanya berikut sheet-nya — dan benar hanya di terang, sama seperti validasi aslinya. Total sapuan 738 sampel, 0 gagal. **Bagian F SAKELAR (14 Sep 2026, audit Web Interface Guidelines ke-4)** menutup kelas "populasi dipungut, nilainya tak pernah dinilai": bagian B memang memilih `[role="switch"]`, tapi yang ia ukur batas & fill TOMBOL BARIS transparan pembungkusnya — `nilaiField` tak menemukan apa pun dan barisnya lenyap tanpa jejak, padahal yang menyatakan keadaan adalah TREK di dalamnya. Sheet tambah/ubah anggota (satu-satunya tempat app memasang sakelar) juga tak pernah dibuka sapuan mana pun. Terukur piksel: trek "Anggota susulan" MATI **1,44:1** (terang) & **1,94:1** (gelap), kenop putih di trek abu 1,47:1, trek NYALA gelap 2,45:1. F memvonis trek lawan latar + kenop lawan trek di KEDUA keadaan (sakelar diketuk, diukur, dikembalikan supaya `useJagaIsian` menutup tanpa bertanya), populasi opt-in `data-sakelar-trek/-kenop` (komponen `Sakelar`) yang **tidak dipercaya begitu saja: `role="switch"` tanpa penanda = GAGAL**, dan nol sakelar terukur = PROBE CACAT. Switch DIKELUARKAN dari B (begitu sheet dibuka ia terbaca "fill 1,02:1" palsu). **F juga memvonis GEOMETRI** — "kenop keluar trek" & "kenop salah sisi" lawan `aria-checked` — karena potret (bukan sapuan) membongkar cacat yang rasionya lolos 5,92:1: kenop `absolute` tanpa `left` mengambil posisi statis dan `<button>` mewariskan `text-align: center`, jadi di baris tanpa `text-left` kenop MATI duduk di kanan (terbaca nyala) dan kenop NYALA keluar 14px. Divalidasi sebelum/sesudah: warna lama 8 gagal → 0; geometri 4/4 merah sebelum `left-0` → 0. **Sakelar baru wajib memakai `Sakelar`.** Sesudahnya bendahara 614 sampel · sakelar 16 · 0 gagal.
| `audit:potong` | TEKS TERPOTONG (`truncate`/`line-clamp` yang isinya tak muat) di TIGA lebar: **390px** acuan HP, **320px** WAJIB §1.4.10, dan **teks dasar 200%** (ambang APP, di atas AA — laporkan terpisah, JANGAN sebut "gagal WCAG", disiplin sama dgn `audit:reflow`). Warga + SELURUH permukaan bendahara, 16 layar | Tak satu pun sapuan lain melihatnya: `audit:lebar` mencari nominal yang MELUBER keluar kotak, `audit:reflow` mencari halaman yang geser samping — teks terpotong tak melakukan keduanya, ia PATUH pada kotaknya dan cuma kehilangan isinya, jadi semua sapuan geometri melaporkannya sehat. **Bagian C punya MUTASInya SENDIRI sejak 3 Sep 2026 (`MUTASI=2`).** Nol di sana memang BENAR — `.potong-lentur` MELIPAT di teks 200%, dan yang melipat tak bisa terpotong mendatar — tapi "nol yang benar" bukan alasan membiarkan satu bagian TANPA mutasi sama sekali: selama tak ada yang bisa memerahkannya, penjaganya cuma penalaran, bukan bukti. `MUTASI=1` tak bisa dipakai (populasi 200% NOL punya `.truncate`/`.min-w-0`, dan menambahkan `.potong-lentur` ke sana justru MELEMAHKAN dirinya sendiri — bagian B turun 6 → 3 karena menyempitkan satu anak flex membebaskan ruang saudaranya). `MUTASI=2` karena itu meniru REGRESI NYATA: pelonggaran `@media (max-width: 22.4em)` hilang & kelas itu kembali memotong satu baris. Hasilnya **0 → 68 temuan**, menyebut isi nyata ("Saldo Kas Hadiran" kurang 233px, nama warga kurang 239px) — sekaligus bukti bahwa pelonggaran itu memang yang menanggung beban. Penjaga `PROBE CACAT` keluar 2 kalau `MUTASI=2` tetap nol. **Ambang probe 0, bukan 1px** — percobaan pertama menyaring `> clientWidth+1` demi menghindari subpiksel dan justru menelan temuan yang meleset TEPAT 1,0px; lebar teks asli diukur lewat `Range`, bukan `scrollWidth` yang dibulatkan ke integer. **Lingkup = lapisan TERATAS saja**: halaman di belakang overlay tak di-unmount, jadi memungut se-dokumen membuat baris Kas RT yang sama terhitung ulang di tiap overlay (4 overlay melaporkan item identik — populasi salah, bukan temuan). Bendahara lewat `newCtx({bendahara})` harness bersama; mock TIDAK disalin supaya tak melenceng. Divalidasi MUTASI (`MUTASI=1` menyempitkan kolom 40px → 0 harus melonjak ratusan). **Bagian 200% memakai CDP `Page.setFontSizes`, BUKAN suntikan `html{font-size:32px}`** — media query `em` mengacu ke font BAWAAN BROWSER, bukan ke `font-size` root yang ditulis CSS, jadi suntikan CSS melaporkan komponen ber-ambang em (`.potong-lentur`) sebagai "masih gagal" padahal di browser warga ia bekerja. `audit:reflow` masih pakai suntikan CSS — sah untuk yang ia ukur (tekanan padding/gap rem), tapi ia TIDAK melihat adaptasi berbasis em **25 Des 2026: lipatan Talangan masuk populasi + kolom 0px tak lagi dilewati.** Rincian per warga cuma lahir sesudah barisnya diketuk (tanggal "31 …" @360, HILANG di baris lunas semua lebar), dan `clientWidth <= 0` dilewati begitu saja — menelan potongan TERPARAH. Build lama → 25 temuan (390: 10 · 320: 15), sesudah 0; 24 layar. Lubang 0px yang sama menyembunyikan nama warga yang lenyap di teks 200% (bagian C 0 → 94 → 17 lewat `.baris-lentur`, ambang 18em: tak pernah menyala di huruf biasa). **Baris daftar BARU [ubin][nama][nominal/tombol] wajib `.baris-lentur` + `--ubin`** |
| `audit:huruf` | **LANTAI KETERBACAAN HURUF** — ukuran huruf yang TERCAT, di 320/360/390px, warga + bendahara. Ambang **APP 11px**, bukan WCAG | Dari 30 sapuan, tak satu pun pernah bertanya *apakah teks ini masih terbaca*. `audit:kontras` menjaga RASIO, `audit:sentuh` menjaga luas JEMPOL, `audit:potong` menjaga ISI — tak ada yang menjaga UKURAN. Terukur: teks terkecil app **9,2px** di 320 & 360px, di app yang dipakai warga lansia. Bentuknya identik dgn dua celah yang sudah dibayar mahal (AAA pelajaran ke-33, §1.4.12): **ambang yang tak dijaga alat sama dgn ambang yang tak ada** — tanpa sapuan ini 9,2px bisa jadi 8,5px minggu depan tanpa satu pun laporan. **Ambangnya bukan angka karangan**: ia anak tangga TERKECIL tangga tipografi app sendiri (`micro`/`overline` = 0.6875rem = 11px), jadi aturannya bisa dinyatakan tanpa menawar — tak boleh ada teks tercat lebih kecil dari anak tangga terkecil. Teks di bawahnya bukan pilihan peran, ia teks yang LOLOS dari tangganya. **TIGA lebar wajib**: teks terkecil lahir dari `clamp()` ber-`vw` yang MENGECIL saat layar menyempit, jadi satu lebar akan melaporkan 11px yang sehat sambil melewatkan 9,2px yang sebenarnya dibaca warga (kelas yang sama sudah dibayar `audit:lebar`). Populasi = DAUN TEKS saja (elemen yang punya text node sendiri) — tanpa itu tiap leluhur ikut terhitung dgn ukuran warisan dan satu teks dilaporkan berkali-kali. **Uji KONTROL pertamaku SALAH & dicatat**: ia menuntut `maks >= 20px` ("harus melihat teks besar hero") lalu meneriakkan PROBE CACAT di 6 layar Jadwal yang justru sehat — halaman itu memang tak punya nominal, teks terbesarnya 18px. **Uji kontrol yang mengandaikan bentuk DATA akan berbohong begitu datanya berubah bentuk**; kontrolnya kini menguji PROBE (>=3 ukuran berbeda). Garis dasar pertama: populasi 6.651 di 27 layar-lebar, **33 di bawah lantai**, dua kelas & dua mekanisme — eyebrow hero `clamp(0.575rem,2.55vw,0.6875rem)` (min 9,2px) dan kaki stat hero `ukuranMuat` (lantai 9,6px). **Ongkos menaikkannya DIUKUR dulu, dan ternyata asimetris** — itu yang menentukan obatnya: eyebrow ke 11px GRATIS (di 320px label melipat 2 baris, di 360/390 tetap 1 baris, hero TIDAK tumbuh karena lantai `min-height` sudah menyerapnya, nol luber) sedangkan kaki stat ke 11px MELUBER 6px dari kolomnya di 360px pada skala ×100 (`EKSTREM=1`, janji 300 KK) — mengembalikan kelas tumpang-tindih kaki hero yang sudah pernah ditutup; tiga kolom di kartu 284px memang tak punya ruang itu. Jadi eyebrow DINAIKKAN (4 call-site `clamp(…)` → `text-micro`, sekalian membuang nilai arbitrer dari tangga) dan kaki DIKECUALIKAN lewat penanda opt-in `data-susut` yang **tidak dipercaya begitu saja**: ia tetap ditegakkan pada **LANTAI KERAS 9,6px** (= `MIN_KAKI_PX`), jadi yang dimaafkan cuma rentang 9,6–11px dan tak pernah lebih rendah — tanpa syarat itu penanda ini jadi pintu belakang menuju 6px. Sesudahnya **0 di bawah lantai · 39 dimaafkan**. Divalidasi DUA mutasi karena ada DUA vonis: `MUTASI=1` (`.text-caption` → 9px) **0 → 1185** menguji ambang tangga; `MUTASI=2` (`[data-susut]` → 8px) **39, semuanya bertanda `[TEMBUS LANTAI KERAS]`** menguji lantai kerasnya. Populasi tak bergeser di keduanya. **`MUTASI=3`** (teks di dalam dialog `break-all` + lebar maks 60px) menggigit di **10/10 sheet** — versi pertama tanpa lebar maks cuma 4/10, karena form berlabel pendek tak pernah melipat: hijau di populasi baru tak membuktikan apa pun sampai probe terbukti menggigit di SETIAP anggotanya. **Cacat alat yang nyaris lolos & dicatat**: penggantian baris cetak penanda TEMBUS diam-diam tak terpasang (tak diberi `assert`) — penjaganya bekerja tapi laporannya bisu, dan itu hampir kulaporkan sbg "berfungsi". Dilaporkan sbg ambang APP, jangan sebut "gagal WCAG" — WCAG tak punya syarat ukuran huruf minimum (disiplin sama dgn seksi AAA & bagian teks-200%) |
| `audit:huruf-besar` | App saat huruf BROWSER 150% & 200% @360px, warga + bendahara: 9 tab, Menu, 6 overlay. Vonis: teks/kontrol keluar layar atau terklip leluhur, halaman geser samping, kepala > 30% layar | Lahir 27 Des 2026. `audit:potong` C hanya menilai teks ber-elipsis, jadi tak melihat tab Kas RT terdorong keluar layar, saldo hero tercetak "-Rp605.00", menu keluar sisi kiri, dan kepala Riwayat setinggi layar. Obatnya blok `@media (max-width: 18em)` di index.css — em mengacu ke huruf bawaan peramban, jadi TAK PERNAH menyala di huruf normal (terukur 104 foto 320 & 390px identik per piksel). Build lama 305 temuan → 0; `MUTASI=1` (bar bawah 4rem per tab) → 61. BATAS: sheet/form belum masuk populasi. **Tata letak BARU ber-rem (padding, ubin, tombol) wajib lewat sapuan ini** |
| `audit:kata-patah` | **KATA TERBELAH** — satu kata tercetak di >1 baris ("KAS HADIR" / "AN") & **awal teks terklip kiri** oleh leluhur ber-overflow ("Setor ke" / "as RT"). Warga + bendahara, 5 tab + overlay Menu + **SHEET & FORM** (detail transaksi/Kas RT/tarikan, setor, tambah Kas RT, target, tambah & revisi jadwal, menu aksi tarikan, anggota, editor Absensi), **320px & 360px**. Lapisan TERATAS saja | Lahir 5 Okt 2026, dan yang membongkarnya POTRET, bukan sapuan: TIGA cacat hidup sekaligus tanpa satu laporan — label hero Beranda patah tengah kata (kolom 80px, "KAS HADIRAN" diikat NBSP 125px), **10 judul Riwayat Aktivitas @320px** ("Tarikan # / 22", "Pemas / ukan Kas RT"; rail nominal mengapung menyisakan ±50px), dan MetaPisah yang memotong huruf pertama tiap baris LANJUTAN. Tak satu pun dari 40-an sapuan bertanya apakah sebuah KATA masih utuh: `audit:potong` memvonis teks yang HILANG, `audit:lebar` nominal yang MELUBER, `audit:reflow` halaman yang geser samping — kata patah tak melakukan satu pun. Pengamannya (`overflow-wrap: anywhere` / `break-words`) SAH, dan justru karena itu ia diam-diam mematahkan kata begitu kolomnya menyempit. **Vonis dari GEJALA**: kata = token tanpa spasi BIASA (NBSP mengikat, persis yang dicetak peramban), PATAH = `Range` atas token itu punya rect di >1 `top`; KLIP-KIRI = rect pertama mulai di kiri tepi leluhur ber-`overflow-x` ≠ visible. Saringan: `.sr-only`, `aria-hidden` (mis. singkatan "Sep" yang tampil di bawah 360px), `data-odo`. Penantian = kerangka habis, layar GAGAL MUAT & layar <20 kata = PROBE CACAT. Garis dasar sesudah ketiga perbaikan: **16.119 kata · 32 layar · 0 · 0**; sheet & form masuk di hari yang sama → **18.143 kata · 60 layar · 0 · 0** (dua jalan identik). Pemicu sheet dipetakan dari sapuan yang sudah membukanya; pemicu yang tak ada = PROBE CACAT, klik diulang sekali (baris masih `.rise`). Lantai kata per permukaan dipisah: halaman 20, sheet 5 — ambang halaman di sheet memuntahkan 18 PROBE CACAT palsu di jalan pertama. Divalidasi DUA mutasi, satu per vonis, masing-masing MENGEMBALIKAN cacat aslinya (bukan sintetis) dan wajib MENDARAT (gaya terhitung sasaran dibaca balik): `MUTASI=1` geometri Riwayat pra-perbaikan → **PATAH 0 → 12** (Riwayat @320, kedua peran, "Tarikan #22:" · "Pemasukan" · "Pengeluaran"); `MUTASI=2` MetaPisah pra-perbaikan → **KLIP-KIRI 0 → 2** ("Kas" dlm "Setor ke Kas RT" terklip 10,4px, Beranda @320). Populasi tak bergeser di keduanya. **Layar sempit BARU wajib lewat sapuan ini — terutama apa pun yang mengapung, berikat NBSP, atau ber-`overflow-wrap: anywhere`** **22 Okt 2026: kartu HASIL TARIKAN masuk populasi** — editor Absensi kini DISIMPAN dgn tiap tulis dijawab LOKAL (pola `audit:kartu-png`), dua warga ditandai tidak hadir supaya daftar nama & pita talangan ikut tampil; `MUTASI=4` (kartu dipaksa `break-all` + 60px) → **13 PATAH per lebar, semuanya di `hasil-tarikan`**. 19.745 kata · 70 layar · 0. **Hari yang sama: tiga dialog konfirmasi yang tak pernah dibuka sapuan mana pun** — "Batalkan hasil Tarikan #N?" & "Hapus Tarikan #N?" (Rekap Per Tarikan, gerbang ketik-ulang aksi paling merusak) dan "Semua N anggota tidak hadir?" (Simpan tanpa menandai). Begitu dibuka, kolom ketik-ulangnya ternyata berplaceholder JAWABANNYA SENDIRI yang setinta isian (`851858e`). Konfirmasi tak pernah diketuk; `MUTASI=3` menggigit di ketiganya. 19.909 kata · 76 layar · 0. **23 Okt 2026: panel PULIHKAN (Backup & Restore)** — cuma lahir sesudah berkas cadangan DIPILIH, jadi tak pernah dibuka sapuan mana pun; kini berkas PALSU disuntik lewat `setInputFiles` (Pulihkan tak diketuk). Begitu dibuka: tanggal `exportedAt.slice(0,10)` = tanggal UTC (salah sehari 00–07 WIB) & patah "(2026-10-" / "22)" @320, chip bernama tabel mentah ("transaksi_kas: 341"), dan kolom ketik berplaceholder jawabannya sendiri 2,40:1 (`215f00a`). Divalidasi sebelum/sesudah: build lama → **tepat 1 PATAH `"(2026-10-22)"`** di `restore-pratinjau` @320; sesudah 0. `MUTASI=3` → 14/14 sheet. 20.073 kata · 78 layar · 0. **Permukaan di balik PEMILIH BERKAS wajib dijangkau `setInputFiles` dgn berkas palsu** |
| `audit:mesin` | **WebKit (Safari iPhone) lawan Chromium** — jumlah BARIS TERLIHAT tiap daun teks di layar yang sama (data, lebar 390/375, DPR, sentuh, tema identik; satu-satunya beda MESIN RENDER). Warga + bendahara, 5 tab + sheet detail tarikan + overlay Menu + Kartu Warga (daftar & kartu) + sheet setor & Kas RT | Lahir 16 Okt 2026 dari POTRET HP USER, bukan dari sapuan: seluruh 40-an sapuan repo memakai Chromium, sedangkan user memakai iPhone — dan baris giliran Kartu Warga tercetak "Tarikan / #30" di sana. WebKit menghitung lebar intrinsik item `MetaPisah` ber-`::before` `position:absolute` sedikit LEBIH SEMPIT dari teks ber-angka tabular (98,58 lawan 98,83px), jadi item melipat di dalam dirinya (`eee911a`); Chromium tak terkena, jadi kelasnya tak punya penjaga sama sekali. Elemen dipasangkan lewat teks + urutan kemunculan. **Dimaafkan, jumlahnya SELALU dicetak:** `text-wrap: pretty` (algoritma "pretty" kedua mesin memang berbeda dan dua-duanya sah — Tentang Aplikasi 7 lawan 6 baris) dan baris di bawah `line-clamp` (yang dibanding baris TERLIHAT, `min(baris, clamp)` — percobaan pertama melaporkan judul Kas RT @375 "3 lawan 4 baris" padahal keduanya terpotong ke 2). **PROBE CACAT:** populasi layar timpang >3% antar mesin (layar belum termuat di salah satu mesin — terjadi di Kelola Anggota yang memuat daftarnya SESUDAH dibuka; kini ditunggu barisnya) dan layar <5 teks. Garis dasar: **8.344 teks · 44 layar · 0 beda · 2 dimaafkan**. Divalidasi MUTASI (`MUTASI=1` mengembalikan titik absolut lama di WebKit saja → tepat **4 temuan, semuanya "Tarikan #30"**, 390/375 × kedua peran). Playwright WebKit terpasang di mesin dev; di WebKit, UA iPhone memunculkan kartu "Pasang Hadiran RT" yang menutupi bawah layar — sapuan ini sengaja TANPA UA iPhone. **Tata letak teks rapat BARU (flex-wrap, pseudo-element, clamp) wajib lewat sapuan ini** **22 Okt 2026: editor Absensi & kartu HASIL TARIKAN masuk populasi** (layar yang dipakai bendahara di iPhone; simpannya dijawab LOKAL): 9.356 teks · 48 layar · 0 beda. `MUTASI=2` (kartu ber-ikon bagikan di `main` dipersempit di WebKit) → 14 beda di `hasil-tarikan`; mutasi pertamanya TAK MENDARAT karena kelas ikonnya `lucide-share2`, bukan `lucide-share-2` — kini penjaganya menuntut beda DI kartu hasil, bukan beda di mana saja |
| `audit:kartu-png` | **Kartu PNG yang dibagikan ke WhatsApp** — teks yang keluar dari KOTAKNYA. 6 kartu (ringkasan Kas Hadiran, ringkasan Kas RT, Tutup Buku sekarang, Tutup Buku triwulan terbaru, Kartu Saya, Hasil Tarikan) × data hari ini & `EKSTREM` | Lahir 22 Okt 2026. Kartu PNG digambar di KANVAS — nol simpul DOM, jadi SEMUA sapuan geometri buta terhadapnya (kelas Odometer/`::placeholder`). Ditemukan manual: struk ringkasan memaku nominal hero 40px → mulai **Rp100.000.000** (343px di ruang 300px) angkanya terpotong di kartu yang beredar di grup WA (`df2ceba`, kini `ukuranNominalMuat` satu sumber dgn Tutup Buku). **Vonis dari perintah kanvas, bukan piksel:** prototipe `CanvasRenderingContext2D` disadap — `fill`/`fillRect` mencatat kotak yang dicat, `fillText` kotak tinta dari `measureText` (actualBoundingBox*), lewat `getTransform()`; WADAH = kotak terkecil yang sudah dicat & memuat titik tengah teks; luber > 0,5px kanvas = temuan. Berkas lewat `navigator.share` yang DISADAP (tak ada yang terkirim), bendahara mock, Simpan tak diketuk. **Hasil Tarikan** cuma ada sesudah absensi DISIMPAN — masuk populasi sore 22 Okt dgn SEMUA permintaan tulis dijawab LOKAL oleh route di atas mock harness (termasuk `POST /rpc/*`, yang di harness terhitung baca); jumlahnya selalu dicetak, nol tulis = PROBE CACAT, dan DB diperiksa sesudahnya (tarikan #25 tetap `dijadwalkan`, absensi tetap 1.680). Kontrol: pemicu hilang / <5 teks / <2 wadah = PROBE CACAT. Divalidasi DUA arah: `MUTASI=1` (12 "W" di tiap nominal saat dicat) → **10/10 kartu merah**; cacat ASLI dikembalikan (penyusut dicabut) → **tepat 2 luber**, "-Rp45.000.000" 48,6px & "Rp1.956.700.000" 139,2px; sesudah perbaikan 0. Garis dasar: **12 kartu · 321 teks · 0 luber** (`MUTASI=1` 12/12 merah). **24 Okt 2026: vonis HURUF + Sora DITUNDA bawaan.** Sora app ber-`font-display: optional`; tiba >±100 ms → peramban menolaknya untuk sisa kunjungan, dan penolakan itu ikut ke KANVAS: Sora ditunda 2,5 dtk → status `loaded`, tapi tiap kartu dicat INTER, bahkan sesudah `document.fonts.load()`. Di localhost Sora selalu menang balapan, jadi sapuan ini buta terhadapnya. Kini woff2 Sora ditunda 2,5 dtk secara bawaan (`SORA_TELAT_MS=0` mematikan) dan tiap `fillText` yang meminta Sora diukur ulang dgn tumpukan TANPA Sora — lebar sama = dicat cadangan. Obatnya `siapkanHurufKanvas()` di `shareReceipt.ts`: FontFace TERPISAH `'Sora Kanvas'` ber-`display: block` atas berkas YANG SAMA (`?url`, satu woff2 di bundel, nol byte baru) di depan `displayFont`. Divalidasi: build sebelum perbaikan + tunda → **34/34 teks Sora dicat cadangan** (brandmark & semua nominal hero, 12 kartu); build yg sama tanpa tunda → 0 (kontrol: yang menggigit memang jaringan lambat); sesudah → 0. PNG sungguhan dibanding per piksel: jaringan cepat lama = baru **identik**; jaringan lambat kini **identik** dgn jaringan cepat. Garis dasar **12 kartu · 321 teks · 0 luber · 0 huruf cadangan · 34 teks Sora**. **Kartu PNG BARU wajib masuk daftar `KARTU` sapuan ini — dan memakai `displayFont` + `siapkanHurufKanvas()`** |
| `audit:sementara` | **PERMUKAAN SEMENTARA** — toast (sukses · galat · urungkan), strip Header LURING/BASI/**VERSI BARU**, strip LURING di **header OVERLAY** & **overlay sukses** "Tarikan #N selesai", 320 & 360px × terang & gelap (sisi bendahara juga **390px**). TEKS AA 4,5 (seksi AAA app dicetak terpisah) · IKON status lawan titiknya ≥ 3:1 (§1.4.11) · PATAH · HURUF <11px · LUBER · **KONTROL** <44px lewat HIT-TEST (ala `audit:sentuh`, bukan kotak CSS) | Lahir 23 Okt 2026. Semua sapuan visual memotret layar yang SUDAH TENANG, jadi apa pun yang cuma hidup beberapa detik sesudah sebuah PERISTIWA tak pernah masuk populasi siapa pun — diperiksa: tak satu berkas `kontras`/`-deep`/`huruf`/`kata-patah`/`potong`/`mesin` menyebut toast, `setOffline`, atau basi; `audit:toast` mengukur WAKTU toast, bukan rupanya. Begitu dibuka: ikon status toast glyph PUTIH di atas `emerald-500`/`slate-400` mentah = **2,54 / 2,56:1** (galat `rose-500` 3,67) di KEDUA tema, plus kotak ikon kartu Hasil Tarikan sekelas — padahal resepnya sudah ada (jejak Kartu Saya, 8,96:1); `slate` itu abu BIRU sisa sebelum rona Hutan (`6a6dd62`). Strip luring/basi sehat (9,13–10,00:1, 2 baris, nol patah). **Pemicu tanpa tulis:** bagikan tautan tanpa `navigator.share` (jalur salin), `setOffline`, GET 500 LOKAL + "kembali dari latar" >60 dtk (getter visibilitas disuntik, `Date.now` dimajukan 70 dtk — pola `audit:kembali`), "Semua Hadir" di editor Absensi (bendahara mock, tulis dijawab lokal). Toast DITAHAN kursor selama diukur lalu ditunggu pergi. **Tinta = warna terhitung × alpha × opacity LELUHUR**, latar = modus piksel di dalam wadah (toast tembus pandang putih/95 + blur). Divalidasi tiga arah: build sebelum `6a6dd62` → **tepat 8 IKON** (sukses 2,54 · info 2,56; galat 3,67 memang lolos 3:1); `MUTASI=1` (glyph & titik disamakan abu) → **12/12 toast**; `MUTASI=2` (teks `opacity:.2`) → **20/20 permukaan** — membuktikan opacity leluhur ikut dihitung. Permukaan yang tak muncul = PROBE CACAT. Garis dasar **20 permukaan · 24 teks · 0**. **Sore 23 Okt: strip VERSI BARU + vonis KONTROL.** "Versi baru tersedia" dulu kartu MENGAPUNG di tempat yang sama dgn kartu Pasang (tertutup sepenuhnya di Safari iPhone) & di atas FAB bendahara, dgn "Muat ulang" 117×35 — kini strip Header (`f5e9104`); dirender lewat `navigator.serviceWorker` PALSU (`waiting` + `controller`) sebelum boot. Vonis KONTROL yang baru langsung menangkap **"Urungkan" toast 95×39** (kini `before:-inset-1`, tanpa menebalkan toast); vonis pertamanya membaca kotak CSS — kanon app hit-test, karena kotak CSS buta terhadap pelebaran `before:-inset-*`. Satu balapan probe ikut dibayar: pemicu galat-segar dipasang sebelum Kas RT selesai memuat → muat PERTAMA yang gagal (ErrorState), toast-galat & strip-basi hilang; kini tunggu kerangka habis. Divalidasi: Toaster lama → tepat 4 KONTROL (hit-test 40px); `MUTASI=2` → 24/24. Garis dasar **24 permukaan · 32 teks · 0** (dua jalan). **24 Okt: overlay SUKSES.** Hidup 2,1 dtk sesudah "Simpan & Hitung Iuran" (kini DITEKAN, tiap tulis dijawab lokal & memantulkan barisnya — `wajibBerubah` menuntut baris kembali). Teksnya di pil hitam TEMBUS PANDANG di atas halaman yang dikaburkan, jadi kontrasnya mewarisi isi di belakangnya: kalimat UANG "Pendapatan kotor Sohibul Bait Rp…" **4,46:1 @390 terang** (gagal AA), 4,87 @320, 5,36 @360 — karena itu sisi bendahara kini juga 390px (satu lebar = satu titik sampel). Latar teks overlay diambil dari CINCIN DALAM pilnya sendiri, bukan kisi wadah selebar layar (yang mendarat di scrim). Pil /45·/35 → /70·/65 (`4ec6f38`): 9,81–17,94:1. Divalidasi: build sebelum `4ec6f38` → **2 TEKS 4,40:1** (kalimat uang @320 & @360 terang; @390 jalan itu 4,55 — lebar yang gagal BERGESER mengikuti isi di belakang pil, persis sebab tiga lebar diukur); `MUTASI=2` → 34/34. Izin `audit:tebal` yang dikunci lewat string kelas pil ikut diperbarui — penjaga IZIN BASI memerahkan `periksa` begitu kelasnya berubah. Garis dasar **34 permukaan · 52 teks · 0**. **24 Okt (2): strip LURING di overlay.** Overlay menutup Header layar penuh — satu-satunya tempat strip LURING tinggal — jadi overlay yang terbuka saat sinyal hilang memajang angka tanpa tanda: terukur **0/8 overlay ber-strip**, Riwayat 94 nominal, Tutup Buku 32 (`7ae5ab8`: satu komponen `StripLuring` untuk Header & `OverlayHeader`; strip Header identik per piksel). Sapuan membuka Riwayat SAAT ONLINE lalu memutus sinyal — urutan itu WAJIB: sapuan memblokir service worker, jadi overlay yang dibuka SESUDAH luring tak punya chunk dan app memuat ulang dirinya (`vite:preloadError`) ke halaman galat jaringan. Itu artefak sapuan, bukan cacat app: chunk overlay & seluruh turunannya ada di `SHELL` (diperiksa), dan ekspor PDF saat luring berhasil karena generator sudah dipra-unduh. Overlay tanpa strip = TEMUAN, bukan PROBE CACAT. Divalidasi: build sebelum `7ae5ab8` → **tepat 4 "OVERLAY LURING tanpa strip"** (warga 320/360 × tema); `MUTASI=2` → 38/38. Garis dasar **38 permukaan · 56 teks · 0**. **Toast/strip/banner/overlay SEMENTARA BARU wajib masuk sapuan ini** |
| `audit:pasang` | **Kartu "Pasang Hadiran RT" & panduan pasang iPhone** — varian iPhone · Samsung · Chrome Android (`beforeinstallprompt` SINTETIS, `prompt()` tak dipanggil), lewat UA CDP. Warga 320/360 × terang/gelap + bendahara mock terang, TIAP tab digulir habis. TEKS AA · LUBER · PATAH · HURUF · KONTROL <44px · **TUTUP** (kontrol fixed/sticky yang ber-hit-test ke kartu) · **ISI** (sesudah digulir HABIS, daun teks/kontrol `<main>` di bawah kartu) | Lahir 23 Okt 2026. Kartunya cuma lahir di peramban yang BELUM memasang app — seluruh sapuan memakai UA Chromium desktop, dan `audit:mesin` bahkan SENGAJA tanpa UA iPhone karena kartu ini menutupi bawah layar — jadi tak satu pun pernah merendernya, padahal itulah yang dilihat tiap warga yang membuka tautan grup WA di Safari. Begitu dibuka: @320 tombol "Pasang" 101px + Tutup menggencet kolom judul iPhone ke ±55px ("Akses / cepat / dari / layar / utama / HP", kartu 169px, "Hadiran" meluber 14,7px) — varian Samsung sudah lama menaruh aksinya di baris sendiri dgn komentar yang menyebut gejala persis ini, obatnya tak pernah diseberangkan; kartu mengapung di SEMUA tab & menutup FAB bendahara (Tambah transaksi Kas RT, Setor ke Kas RT) di tiap lebar; baris terakhir halaman tak pernah bisa digulir keluar dari bawahnya (`1f6f0c4`: aksi sebaris sendiri, hanya di Beranda, `--ruang-pasang` di ruang bawah `<main>`). **Cacat alat saat membangunnya:** vonis TUTUP pertama menghitung SEMUA kontrol di bawah kartu dan meneriakkan "Lihat semua jadwal" 9× — di gulir 0 kartu mengapung pasti menutup isi yang MENGALIR, dan isi itu bisa digulir keluar; kini TUTUP cuma kontrol ber-posisi tetap, isi diadili ISI sesudah gulir habis. Dua lagi di validasinya: `MUTASI=2` pertama cuma 16/18 — dua Beranda diukur saat masih KERANGKA (mesin sibuk), jadi tak ada isi untuk ditutupi; kini tiap tab menunggu kerangka habis (tak habis 25 dtk = PROBE CACAT) — dan penghitung "kartu merah" memungut `]` dari label kartu sehingga satu kartu terhitung dua kali ("10/9"); penghitung yang bisa menggelembung juga bisa menyembunyikan kartu yang lolos. Divalidasi tiga arah: build sebelum `1f6f0c4` → **362 temuan** (LUBER 6 kartu @320 · TUTUP FAB 12 · ISI 344); `MUTASI=1` (aksi kembali sebaris) → **9/9 kartu @320**; `MUTASI=2` (`--ruang-pasang: 0px`) → **18/18**. Kartu yang tak muncul di Beranda = PROBE CACAT. KONTROL diukur lewat HIT-TEST (sore 23 Okt, sama dgn `audit:sementara`). Garis dasar **18 kartu · 4 panduan · 98 teks · 78 tab · 0**. **Banner/kartu ber-syarat UA BARU wajib masuk sapuan ini** |
| `audit:tepi-aman` | **Kontrol di ZONA SAFE-AREA iPhone** — poni/Dynamic Island (atas 47px) & home indicator (bawah 34px), lewat CDP `Emulation.setSafeAreaInsetsOverride` (Chromium 148) sehingga `env(safe-area-inset-*)` BENAR-BENAR bernilai. Populasi = kontrol TERLIHAT di konteks fixed/sticky (chrome, FAB, sheet, overlay); panel sheet diukur di dasar gulirnya. Warga + bendahara, Login, 5 tab (atas & dasar), sheet, overlay Menu, Kartu Warga @390×844 | Lahir 18 Okt 2026. App dipasang `viewport-fit=cover`, jadi isinya mengalir ke bawah poni & home indicator dan tiap komponen tetap wajib menyingkir lewat `env()` — tapi di 40-an sapuan Playwright `env()` = 0, sehingga zona itu TAK PERNAH ADA di layar sapuan mana pun. Terukur hari itu: Tambah & Revisi jadwal (`p-5` saja) menaruh Batal/Simpan **14px DI DALAM** zona home indicator, tujuh sheet `pb-10` cuma 6px di atasnya — empat resep dasar sheet untuk satu keputusan; kini satu kelas `.pb-sheet` (`e9fd410`). **Vonis dari HIT-TEST, bukan geometri:** jalan pertama meneriakkan 11 baris Riwayat/Kartu Warga/Kelola "112px di zona atas" — itu isi overlay yang tergulir ke BAWAH Header yang menutupi zona; kini kisi 5×3 `elementFromPoint` di irisan kontrol × zona, dan yang tertutup chrome dihitung terpisah (`tertutup chrome (dimaafkan)`, selalu dicetak). Bar nav SENGAJA rapat 0px di atas home indicator (pola tab bar iOS) dan tak masuk daftar mepet. KONTROL: `env()` wajib terbaca = nilai override, populasi kosong = PROBE CACAT. Garis dasar: **233 kontrol · 41 layar · 0 di zona · 0 mepet · 11 tertutup**. Divalidasi DUA arah: `MUTASI=1` (`.pb-sheet` & `.nav-dock` tanpa env) → **97 temuan** (82 bar nav, 15 sheet) — mutasi pertama menyasar `nav` padahal `env()` duduk di `.nav-dock`, jadi separuhnya tak mendarat; dan build SEBELUM `e9fd410` → tepat **4 temuan** (Batal/Simpan Tambah & Revisi jadwal, 14px) + 9 mepet. **Komponen fixed/sticky BARU wajib lewat sapuan ini** — terutama apa pun yang menempel di tepi bawah layar |
| `audit:jarak-teks` | **WCAG §1.4.12 Text Spacing (AA, WAJIB)** — isi yang HILANG saat pengguna menyetel line-height 1,5 · jarak paragraf 2× · letter 0,12em · word 0,16em. Sumbu **X** (daun, lewat `Range`) **dan sumbu Y** (`scrollHeight` lawan kotaknya). Plus bagian **O**: invarian Odometer | Dari 29 sapuan, **tak satu pun pernah menyentuh §1.4.12** — dan itu bukan ambang pilihan app melainkan syarat konformansi AA yang selama ini diklaim lulus; bentuk cacatnya sama persis dgn pelajaran ke-33 (ambang AAA yang dinyatakan tapi tak pernah dicetak alat). **Sumbu Y-nya yang baru, dan itu intinya:** `audit:potong` mengukur LEBAR, `audit:lebar` luapan mendatar nominal, `audit:reflow` geser samping — ketiganya MENDATAR. Ditelusuri di seluruh `scripts/`: satu-satunya pemakaian `scrollHeight` untuk vonis ada di `audit-kontras-deep.mjs`, dan itu untuk MENEMUKAN wadah yang bisa digulir. Jadi tak ada satu pun sapuan yang pernah membandingkan tinggi teks lawan tinggi kotaknya sendiri — padahal justru itu yang dirusak §1.4.12: line-height 1,5 menambah TINGGI, dan yang menahannya adalah tinggi tetap, `line-clamp`, dan tinggi cadangan `contain-intrinsic-block-size`. Hasil pertama (2 Sep 2026): **93 temuan**, dan yang terparah bukan yang terbanyak — **saldo hero mencetak serpihan digit TETANGGA**: jendela Odometer dipaku `height: 1em` sementara selnya ikut `line-height`, jadi 34px lawan 51px dan pita bergeser dgn langkah yang tak lagi sama dgn tinggi selnya. Diperbaiki dgn membuat jendela LAHIR dari kotak baris yang sama (pengukur `visibility:hidden`) & langkah persentase pita — bukan angka `em` yang bisa ditimpa. Sisanya ditutup di HULU: `.potong-lentur` dasarnya diubah dari "satu baris + elipsis" jadi "maksimal DUA baris", sehingga **93 → 30** tanpa satu pun call-site disentuh (dan tanpa mengubah tampilan 390px — terukur 0 elemen berubah di sana, 14 di 360px). **Sisa 30 (semuanya `line-clamp-2`) ditutup di hari yang sama, dan BUKAN dgn melepas clamp** — melepasnya sudah diukur & ditolak dulu: keterangan Kas RT itu teks bebas, tanpa clamp 35 dari 36 baris membungkus >=3 baris, terburuk 288px (sepertiga layar untuk SATU transaksi). §1.4.12 melarang isi HILANG, bukan isi yang DIRINGKAS dgn jalan keluar — dan app ini memang sudah punya jalan keluarnya (sheet detail, dibuka SIAPA SAJA). Yang salah alatnya: ia menghitung ringkasan sbg kehilangan. Obatnya penanda opt-in `data-ringkas` yang **tidak dipercaya begitu saja** — dua syarat: (1) elemennya WAJIB duduk di dalam kontrol yang bisa diaktifkan (baris "Saldo Awal" yang bukan tombol karena itu TIDAK dimaafkan meski sekelas), dan (2) sapuan WAJIB ikut MENGUKUR sheet tujuannya. Syarat kedua langsung membayar dirinya: begitu sheet detail masuk populasi (16 → 20 layar), ketahuan **jalan keluarnya `truncate` juga** — nama Sohibul Bait diringkas di baris DAN dipotong di tujuannya, jadi namanya benar-benar hilang; ditambah 3 nama hadirin ber-`truncate` yang tak pernah terukur sapuan mana pun karena sheet itu belum pernah dibuka siapa pun. Tujuan diperbaiki TANPA batas sama sekali (bukan `.potong-lentur`: header "Jum, 28 Agu 2026 · Karta Saleh" ternyata butuh baris KETIGA, kurang 20px). **93 → 30 → 0.** Jumlah yang dimaafkan SELALU dicetak (`diringkas: 114`) — sapuan tak boleh menyempitkan populasinya sendiri tanpa mengaku. Empat sisa di GARIS DASAR (kartu bertumpuk `BannerCarousel`) tak perlu penanda apa pun: ia terpotong sama persis sebelum & sesudah, jadi pengurangan garis dasar sudah menanganinya. **Dua uji KONTROL, keduanya wajib:** K1 membaca BALIK computed style — tanpa itu "app patuh" & "alatku tak menyuntik apa pun" mencetak angka yang sama; K2 mengurangkan GARIS DASAR (probe yang sama tanpa override) supaya temuan `audit:potong` tak diklaim di sini. Populasi kosong = `PROBE CACAT`. **Pita digit Odometer DISARING lewat penanda opt-in `data-odo`** (preseden `data-grafik`/`data-ptr`): 10 digit dalam jendela satu baris memang SENGAJA terkurung, dan tanpa saringan itu probe melaporkan 285–323px "hilang" yang bukan temuan — kelas yang sama sudah dibayar `audit:lebar` & `audit:kembali` (komponen yang merender angka lewat KOLOM menyesatkan populasi berbasis teks). Divalidasi MUTASI: `MUTASI=1` memangkas tiap kotak teks terkurung jadi 70% tingginya (30 → 616) DAN mengembalikan geometri Odometer pra-perbaikan (`[data-odo]{height:1em}` → bagian O merah, 3 nominal) |
| `audit:papan-ketik` | **A.** Apakah tiap kontrol yang TERLIHAT & aktif tergapai Tab (§2.1.1, warga + bendahara, 9 layar). **B.** Disiplin fokus LAPISAN (§2.4.3): fokus masuk saat dibuka, berperilaku benar saat Tab, kembali ke pemicu saat ditutup | Tak satu pun sapuan lain menekan Tab. `audit:sentuh` mengukur luas area JEMPOL; `audit:kontras-nonteks` memang mem-Tab, tapi hanya untuk mengambil WARNA ring fokus — ia tak pernah bertanya apakah ada kontrol yang gilirannya tak pernah datang. **Ambang 100%, tak dinegosiasikan** (§2.1.1). Kelas ini bukan hipotesis: dua cacat ketemu di hari yang sama (19 Agu) — menu Header yang fokusnya tak pernah masuk (`useExitAnim` menunda mount satu commit → Escape/panah mati), dan **FAB yang TIDAK PERNAH tergapai Tab sama sekali**: Tab MENGGULIR, gulir menyalakan `useScrollHide`, dan itu dulu memasang `tabIndex={-1}` — FAB duduk di ekor DOM jadi gilirannya selalu datang sesudah ia pergi. Aksi-BUAT utama tiga halaman, dan bendahara-lah yang paling mungkin memakai papan ketik karena dialah yang mengetik transaksi. Obatnya bukan melepas "menyingkir saat gulir" (itu ada supaya FAB tak menutupi nominal) tapi **fokus memunculkannya kembali**, pola skip-link; `aria-hidden` wrapper ikut dibuang karena subtree `aria-hidden` DILARANG memuat elemen yang bisa difokus. Populasi menyaring `aria-hidden`/`disabled`/`.sr-only`/`tabindex=-1` di LUAR `[role=menu]` (roving tabindex itu sah). **Bagian B memakai aturan BERBEDA PER PERAN, dan itu bukan kelonggaran**: `role=dialog` WAJIB memerangkap Tab; `role=menu` WAJIB DITUTUP oleh Tab lalu fokus melanjutkan (pola WAI-ARIA menu button). Memberlakukan aturan dialog di menu = alat berteriak palsu — percobaan pertama melakukan persis itu dan melaporkan dua menu yang justru sudah benar. Cacat menu yang SEBENARNYA: fokus keluar sementara menunya MASIH TERBUKA → pengguna menyusuri halaman di BELAKANG scrim (tak bisa diklik, scrim menangkap pointer) dan Escape ikut mati karena handler menempel di wadah yang sudah ditinggalkan fokus. Temuan B (19 Agu): **ExportMenu mengulang PERSIS jebakan menu Header** — `useExitAnim` menunda mount satu commit → `menuRef.current` null → `?.focus()` menelannya → panah/Home/End mati total; dari tiga pemakai `useExitAnim` hanya FilterChips yang aman (tak menyentuh DOM anaknya). Divalidasi MUTASI dua-duanya: A menyala 8 dari 9 layar (React memiliki atribut `tabindex`, render-ulang bisa memulihkannya — jangan dibaca "1 layar kebal"), B menyala 6 dari 6 (fokus bukan atribut yang dirender React, jadi tak bisa dipulihkan) |
| `audit:hover` | Tiap kontrol **menjawab kursor**: gaya terhitung kontrol + keturunannya (termasuk `::before/::after`) berubah saat `:hover` dipaksa lewat CDP `CSS.forcePseudoState`. Warga + bendahara, terang + gelap, 5 tab + Menu + sheet Kas RT & setor, **1280×900 tanpa sentuh** | Satu-satunya sapuan yang memakai PENUNJUK. Lahir 14 Sep 2026 dari audit Web Interface Guidelines ke-5: app ini touch-first, tapi bendahara membuka app di LAPTOP, dan **48 dari 208 kontrol unik tak berubah sama sekali** saat kursor di atasnya — bar nav, chip filter, periode grafik, Pemasukan/Pengeluaran, sub-tab Jadwal warga, baris transaksi & lipatan Beranda, kaki statistik hero, titik slide, "Proses tarikan #N", "Lihat semua" — di app yang 160 kontrol lainnya SUDAH ber-hover. Bukan "tak ada hover", tapi hover yang BOLONG, dan tak satu pun dari 30+ sapuan pernah memegang kursor. Obatnya resep, bukan salinan: `.pilihan-hover` (tinta & tepi MENGUAT, latar tak disentuh — menaikkan fill chip gelap ke gray-700 menjatuhkan label gray-400 mendekati 4,5:1; hover wajib MENAIKKAN kontras) dan `.pilihan-isi-hover` (`brightness(1.15)` untuk yang terpilih; 1.07 milik `.btn-brand` tak terlihat di fill datar hijau tua — dipotret; label putih tetap AAA 7,29–8,57). Semua digerbang `(hover: hover) and (pointer: fine)` lewat `hoverOnlyWhenSupported` — di iOS `:hover` nyangkut sesudah diketuk. **Potret menangkap regresi yang sapuannya tak bisa**: `rounded-xl` di kaki statistik hero ikut MELENGKUNGKAN garis pemisah `border-r` bahkan saat diam; lapisannya dipindah ke `::before` di belakang isi (`isolate` + `-z-10`), dan karena itu sapuan WAJIB membaca pseudo-element. **Dua penjaga populasi**: kontrol yang dua bacaan DIAM-nya sudah berbeda (autoplay, Odometer) = `tak terukur`, bukan lulus; <30% kontrol berubah = PROBE CACAT (pemaksaan tak menggigit). Nama dinormalisasi (angka → N, nominal → Rp…) supaya 13 "Proses tarikan #N" = SATU temuan. Divalidasi sebelum/sesudah (30 per tema → 0) + `MUTASI=1` (tak memaksa :hover → 274/274 PROBE CACAT). **Login masuk populasi 19 Okt 2026**: sapuan dulu langsung masuk sbg warga, jadi layar PERTAMA bendahara di laptop tak pernah dihover — 3 dari 4 kontrolnya diam ("Masuk sebagai Warga", "Tampilkan password", "Masuk"). Sekaligus ketahuan **cacat KUNCI**: temuan disatukan per NAMA se-app, jadi "Masuk" Login (diam) tertutupi chip "Masuk" (Pemasukan) sheet Kas RT yang ber-hover — kini kunci = nama + resep kelas (13 "Proses tarikan #N" tetap satu). Produksi lama → **6 temuan** (3 × 2 tema), sesudah → 0; 366 → 388 kontrol unik. **Kontrol BARU wajib punya hover** — chip/pilihan pakai resep, baris daftar `hover:bg-gray-50 dark:hover:bg-gray-800/60` |
| `audit:umumkan` | **WCAG §4.1.3 Status Messages (AA)** — hasil PENCARIAN & CHIP FILTER diumumkan ke pembaca layar. 7 daftar: Jadwal warga, Hadiran, Kas RT, Talangan, editor Absensi, Kelola Anggota, Riwayat Aktivitas. **U1** diam saat dibuka · **U2** satu ketikan beruntun = SATU "Menampilkan N <benda>" · **U3** tanpa hasil = kalimat layar kosong · **U4** chip diumumkan | Lahir 14 Sep 2026 dari audit Web Interface Guidelines ke-6. Tujuh daftar berubah **tanpa satu suara pun**: yang melihat membaca "Tidak ada hasil", yang tidak mengetik nama warga lalu tak tahu hasilnya 12 atau nol — dan WCAG memakai "jumlah hasil pencarian" sbg contoh UTAMA §4.1.3. Tak ada sapuan yang mengetik di kolom cari lalu MENDENGARKAN. Obatnya `useUmumkanHasil(jumlah, benda, pemicu, kosong)` → `umumkanSaja()` (region polite PERMANEN Toaster, tanpa toast terlihat): hanya saat `pemicu` berubah (bukan muat/segar diam-diam), jeda 500 ms sesudah perubahan terakhir, dan kalimat kosong = judul + keterangan `EmptyState` dari konstanta YANG SAMA (pembaca layar mendengar persis yang tampil). Kata disetujui user; bendanya per halaman, Talangan = "warga" karena satu baris = satu warga (keputusan user). Urutan sengaja bukan pemicu; mengetuk status anggota di Absensi juga bukan (tombolnya membacakan statusnya sendiri). **Ikut ketemu: editor Absensi satu-satunya daftar bercari TANPA layar kosong** — cari tanpa hasil meninggalkan kartu kosong melompong; kini kanon Jadwal warga. Vonis dari region live yang direkam MutationObserver SEPANJANG jalan (pelajaran B5/B6: keadaan akhir buta urutan), dan yang TERDENGAR selalu dicetak — "0 bermasalah" tanpa isi region tak bisa dibedakan dari probe tuli. **Dua cacat alat saat membangunnya**: tombol periode grafik Kas RT ("3 bln") juga `aria-pressed` tapi tak menyaring daftar (dikecualikan), dan kolom cari Jadwal bendahara hidup di editor Absensi, bukan di tab. Divalidasi sebelum/sesudah: **17 temuan (7/7 permukaan diam) → 0**. **Daftar bercari/berfilter BARU wajib memakai `useUmumkanHasil` & masuk `PERMUKAAN`** |
| `audit:toast` | **Toast bisa DIBACA & aksinya bisa DIPAKAI sebelum pergi** — **T1** fokus di "Urungkan" menahan toast, fokus pergi melepasnya · **T2** sama untuk kursor · **T3** "Urungkan" ditekan → fokus kembali ke PEMICU, bukan `<body>` · **T4** toast yang tak dipegang hidup >= 500 ms + 300 ms/kata (200 kpm) · **T5** tumpukan toast mendahului `<header>` di DOM | Lahir 15 Sep 2026 dari audit ui-ux-pro-max (129 aturan dicocokkan lawan 40 sapuan; ini satu-satunya kelas yang tak dijaga siapa pun). `audit:tulis` & `audit:kembali` membaca toast hanya untuk tahu app MENGAKU, tak pernah apakah pengakuannya sempat terbaca atau aksinya sempat dipakai. Terukur sebelum: **semua toast 2,6 dtk** berapa pun panjangnya — 19 dari 38 pesan (17 GALAT) butuh lebih lama; aturan kata (akibat · jalan keluar · sebut bendanya) memanjangkan galat, durasinya tak ikut, jadi yang hilang justru JALAN KELUARNYA. **"Urungkan" menghitung mundur di bawah fokus & kursor** — habis waktu, aksi yang mau dibatalkan DIJALANKAN di bawah jari pengguna dan fokus jatuh ke `<body>` (§2.2.1 A · §2.4.3 A). Toaster di EKOR DOM padahal tercat paling atas: **83 Tab** dari "Semua Hadir". Obat: `durasiTampil()` di `lib/toast.ts` (lantai 2,6 dtk · galat 4 dtk · waktu baca dipagari 10 dtk · `duration` eksplisit = minimum; dikunci `toast.test.ts`, divalidasi mutasi 300 ms/kata → 0 = 4 uji merah) · jam per toast yang DIJEDA selama kursor/fokus di tumpukan & jalan lagi dgn SISA waktunya · fokus pulang ke pemicu (cadangan: fokus terakhir di luar tumpukan) · `<Toaster />` dipindah ke depan `<Header>` (3× Shift+Tab). **Dua jebakan yang menentukan desainnya:** kursor SENTUH sengaja tak menahan (`:hover` iOS nyangkut → toast tertahan selamanya), dan toast yang DICABUT di bawah kursor tak pernah mengirim `pointerleave` — pegangan diperiksa ulang lewat `:hover` sesudah DOM diperbarui. **Cacat alat saat membangunnya:** T5 meninggalkan fokus di "Urungkan" → toast (dgn BENAR) tertahan selamanya → bagian berikutnya PROBE CACAT "toast tak muncul"; kini fokus dikembalikan. Jarak Shift+Tab dicetak tapi TAK divonis — Chromium headless membungkus Shift+Tab dari awal dokumen ke ekornya, jadi build lama pun terbaca 4×; yang divonis urutan DOM. Divalidasi sebelum/sesudah (**5 dari 6 merah → 8 · 0**) + `MUTASI=1` (toast tak dipegang → T1 & T2 merah). **Toast beraksi BARU wajib lewat `showUndo`/`showToast` — jangan pasang pewaktu sendiri** |
| `audit:tautan` | **Tautan per tab** (`/jadwal` · `/hadiran` · `/kas-rt` · `/talangan`, Beranda `/`) + "Bagikan halaman ini" di Menu. T1 tautan langsung (5 tab) · T2 warga lewat LOGIN mendarat di tab tautan · T3 nav → alamat · **T4 balapan** dari tautan → Jadwal → Beranda satu task · T5 Back → Beranda "/" lalu keluar app · **T6 Back di Login bertautan tak hangus** · T7 Back menutup sheet saja · T8 path asing → "/" · T9 keluar warga → "/" · T10 bagikan (teks+URL · salin+toast · batal = diam) · **T11 reload** (sesudah nav & dgn sheet terbuka) | Lahir 14 Sep 2026 bersama fiturnya (keputusan user: path pendek, item Menu, kata disetujui). Tautan yang dibagikan ke grup WA dulu SELALU mendarat di Beranda. Fitur ini menempel di DUA mesin yang pernah membuat app blank/tuli — back-stack `useBackDismiss` & gate Login — dan cacatnya tak terlihat dari layar: Beranda yang beralamat `/kas-rt` terlihat sehat sampai tautannya disalin. **Tiga cacat nyata ditangkap SAAT membangunnya, semuanya di kode fitur ini sendiri:** (1) alamat diganti `replaceState` langsung kalah balapan dgn `history.back()` asinkron milik cleanup entri tab → Beranda beralamat tab lama; obatnya `gantiPath()` lewat antrean `runOrQueue` yang sama, dipanggil dari EFEK (dari handler ia jalan SEBELUM cleanup sempat mengantre — T9 merah persis begitu). (2) Entri Back tab terdaftar di bawah layar LOGIN bertautan → ketukan Back pertama hangus (kelas bagian D `audit:mundur`); kini digerbang `cangkangTampil`. (3) **Reload**: penyapu entri yatim mundur ke entri di bawah yang beralamat "/", App membaca alamat sesudahnya → tab hilang; tertangkap `audit:masuk` ("reload tak memulihkan tab aktif") begitu kunci sessionStorage `hadiran-tab-sesi` dilepas — kini penyapu memulihkan `alamatSaatBoot()` sebelum antrean dilepas & App membaca tab awal dari sana. Divalidasi MUTASI + dua sebelum/sesudah: `MUTASI=1` (replaceState dibisukan) → T3/T4/T5/T8/T9 merah; `gantiPath` tanpa antrean → **T4 ×2 & T9 merah "alamat /kas-rt"**; penyapu tanpa pemulihan → **T11 merah "tab Beranda · alamat /"**. Slug = JANJI PUBLIK (tautan lama di chat) — dijaga `tautanTab.test.ts` (bolak-balik tiap tab, unik, tak bentrok rewrite publik `vercel.json`). **Tab baru wajib punya slug; alamat HANYA diganti lewat `gantiPath()`** **T12 (15 Sep 2026, audit Web Interface Guidelines ke-7)**: sejak tab punya alamat, navigasi di KONTEN yang masih `<button onClick>` melanggar "`<a>` untuk navigasi" — tekan-lama Android tak menawarkan "Salin alamat link", Ctrl/⌘-klik bendahara tak membuka tab baru. Delapan navigasi (Lihat semua ×3, banner talangan, kaki hero ×3, CTA carousel) kini `<a href>` + `klikTautanSpa()` (klik biasa pindah tab di tempat, bermodifier dibiarkan ke peramban; `draggable={false}` di dalam carousel supaya seretan native tak merebut seretan kartu). T12 memeriksa href, klik biasa TANPA muat ulang, dan Ctrl-klik → tab peramban baru sementara halaman ini diam. Sebelum **5 merah** (belum ada satu `<a>` pun di app) → 0; Beranda **identik per piksel** di terang & gelap. **Bar nav bawah SENGAJA tetap `<button>`**: 31 sapuan memilih tab lewat `nav button`, 14 di antaranya dikunci read-only — mengubahnya berarti membuka kunci itu (keputusan user). **Navigasi BARU ke tab wajib `<a href={pathTab(…)}>` + `klikTautanSpa`** |
| `audit:fokus-tertutup` | **§2.4.11 Focus Not Obscured (AA)** + §2.4.12 (AAA, ambang app): elemen yang difokus papan ketik TERTUTUP chrome sticky/fixed milik app — Tab maju **dan** Shift+Tab mundur, warga + bendahara, 5 tab + 5 overlay, **390×844 & 360×568** | `audit:papan-ketik` bertanya apakah kontrol TERGAPAI Tab; tak satu pun sapuan bertanya apakah yang tergapai itu TERLIHAT. Lahir 13 Sep 2026 dari audit Web Interface Guidelines, bukan dari rantai. Peramban meratakan elemen fokus ke TEPI viewport — tepi yang diduduki Header sticky (atas) serta bar nav & FAB fixed (bawah); tanpa `scroll-padding` fokus mendarat tepat di bawahnya. **Garis dasar pertama @390×844: 1042 titik · 34 tertutup PENUH · 333 sebagian · 65 DI LUAR LAYAR**, tiga kelas: Header menutup yang dicapai mundur ("Apa itu Sohibul Bait?" 0%, 16 tombol aksi tarikan Jadwal 0%), bar nav menutup yang dicapai maju ("Urutkan", chip filter Hadiran 0%), dan **bar nav TUCKED tetap memegang tombolnya di urutan Tab** — fokus di y=852 pada layar 844, kedua peran (kembaran persis cacat FAB 19 Agu, yang obatnya tak pernah diseberangkan ke nav). Sisa sesudah dua obat pertama: FAB menutup 36–80% baris (63 baris Kelola Anggota — di overlay FAB TAK PERNAH menyingkir karena `useScrollHide` mendengar gulir `window`). Obatnya `useCadanganGulir(ref, sisi)` dipasang di KOMPONEN chrome (Header, OverlayHeader, BottomNav, Fab), bukan per halaman — overlay baru ikut aman. **Tiga keputusan, tiap satu jebakan terukur:** tinggi diukur dari ELEMENNYA (Header menyusut saat gulir & tumbuh saat strip LURING/BASI); cadangan = offset CSS + `offsetHeight`, BUKAN `getBoundingClientRect` (nav/FAB menyingkir lewat transform → rect tucked di luar layar → cadangan nol yang tak pernah pulih karena transform tak memicu ResizeObserver); beberapa chrome di satu wadah digabung MAKS per sisi (nav & FAB sama-sama menulis sisi bawah — percobaan pertama menimpa). Plus nav: **fokus memunculkannya** (pola FAB). Sesudahnya **2078 titik · 32 layar · 0 · 0 · 0**. Vonis dari HIT-TEST `elementFromPoint` kisi 5×5, dan hanya penutup fixed/sticky yang dihitung (tumpang-tindih biasa bukan kelas ini). Divalidasi DUA mutasi karena DUA cabang: `MUTASI=1` (cabut semua scroll-padding) → **penuh 34 · sebagian 333, PERSIS angka pra-perbaikan**; `MUTASI=2` (nav dipaksa tucked) → **82 DI LUAR LAYAR**. Mutasi wajib membuktikan ia MENDARAT (penghitung per layar). Layar tanpa chrome sticky/fixed = PROBE CACAT (tak ada yang bisa menutupi → probe tak bisa menggigit). **Chrome sticky/fixed BARU wajib memakai `useCadanganGulir`.** `window.scrollTo` tak terpengaruh `scroll-padding` — hanya fokus & `scrollIntoView` |
| `audit:fokus-pulang` | **§2.4.3** — tiap overlay yang dibuka dari Menu (Kartu Saya, Riwayat, Tentang, Tutup Buku, Kelola Anggota, Backup) mengembalikan fokus ke tombol **Menu** saat ditutup lewat Escape, tombol Kembali, dan Back HP; ketukan tak boleh memunculkan cincin fokus. Warga + bendahara | Lahir 19 Okt 2026 dari probe perilaku Kartu Saya. `useDialog` memulangkan fokus ke `activeElement` saat dialog dibuka — untuk overlay Menu itu ITEM MENU yang lenyap bersama menunya, jadi `focus()` diam-diam gagal dan fokus jatuh ke `<body>`: **24/24** penutupan, kedua peran. `audit:papan-ketik` B memang menguji "kembali ke pemicu" tapi hanya 6 lapisan berpemicu tetap (berkas terkunci; user memilih penjaganya hidup di sini). Obat di `Header.tsx`: item menu memfokuskan tombol Menu SEBELUM aksinya (pola WAI-ARIA menu button). Populasi dipungut dari MENU YANG DIRENDER — tiap item kecuali Bagikan/Mode/Keluar wajib membuka dialog, jadi overlay baru otomatis terukur (item yang tak membuka dialog = PROBE CACAT). Divalidasi sebelum/sesudah (24 → 0) + `MUTASI=1` (`focus()` tombol Menu dibisukan) → **27/27 merah**. **Item Menu BARU yang membuka lapisan otomatis masuk populasi; lantai sapu-semua = 27, naikkan.** **Bagian B (hari yang sama): AKSI YANG MELENYAPKAN TOMBOLNYA SENDIRI** — kelas yang sama di luar Menu, terukur 11: tombol × bersihkan cari (7 tempat; di Riwayat, Kelola Anggota & Kartu Saya fokusnya KELUAR dari dialog ke halaman di belakang), tautan konten Beranda yang memindah tab ("Lihat semua"), dan Kartu Saya (pilih nama, "Bukan saya?"). Obat: `ClearButton` memulangkan fokus ke kolomnya HANYA untuk papan ketik (`detail === 0`) & penunjuk laptop — di HP sentuh itu memunculkan papan ketik layar yang menutupi daftar; `App` menyelamatkan fokus YATIM sesudah pindah tab ke `main h1` (bukan muat pertama, bukan bila bar nav memegang fokus); Kartu Saya memfokuskan judul layar barunya (`tabIndex=-1`). Populasi B dipungut: tiap kolom `Cari…` yang terlihat di tiap tab & overlay ber-cari, tiap tautan tab di Beranda. `MUTASI=2` membisukan `focus()` sasaran B → semua aksi B wajib merah |
| `audit:lompat` | TATA LETAK MELOMPAT (layout shift) saat skeleton berganti isi nyata — warga + bendahara, 9 layar, CPU 4x & 400 kbps | Semua sapuan geometri lain memotret SATU keadaan DIAM: mereka mengukur layar yang sudah tenang, jadi perpindahan skeleton → data terjadi SEBELUM pengukuran dan tak terlihat oleh satu pun; `audit:muat` mengukur KAPAN app tercat, bukan apakah isinya melompat sesudah itu. **TIGA angka, dan yang ketiga lahir dari kegagalan dua yang pertama**: `tanpa-input` (definisi CLS Google), `total`, dan **`puncak` — geseran TERBESAR satu elemen, dalam PIKSEL** (3 Sep 2026). Vonisnya kini dua sumbu: skor > 0,1 ATAU puncak >= 24px. Sumbu piksel ada karena sapuan ini melaporkan `OK` untuk hero Kas Hadiran yang melompat **74px** — kartu terbesar & terpenting di layar — dgn skor cuma **0,040**. Skornya tidak salah hitung: CLS mengalikan jarak dgn FRAKSI DAMPAK, dan hero duduk di puncak halaman sehingga sebagian isi yang terdorong ada di bawah lipatan. **Agregat yang benar menyembunyikan peristiwa yang salah** — cacat ke-19 persis, dan kali ini di sapuan yang justru dibuat untuk melihat lompatan. Ambang 24px DIUKUR: layar sehat memuncak 13px, satu anak tangga spasi terbesar app 32px. **Sumber kini SELALU dicetak, bukan cuma saat merah** — sebelumnya 74px itu tak meninggalkan satu baris pun, jadi pembacanya tak punya cara tahu ada yang bergerak. **Pseudo-element dibuang dari pemilihan puncak** (tetap dicetak): percobaan pertama melaporkan `PUNCAK +629px ::after` — nama yang tak bisa ditunjuk siapa pun, sekaligus menutupi sumber aslinya `div.cf-out dy +74` di entri yang SAMA. Divalidasi DUA mutasi karena satu tak bisa menguji dua sumbu: `MUTASI=1` (pita 120→240px) menyalakan `[skor]`; `MUTASI=2` (satu geseran 30px) mencetak skor **0,052** — di bawah ambang, jadi sapuan LAMA hijau — dan merah lewat `[piksel]`. Divalidasi juga lawan cacat NYATA, bukan cuma sintetis: hero rusak → `+74px` merah, hero diperbaiki → `0px` hijau. Garis dasar sesudahnya: **6 → 4 → 1 melompat**. Keempat temuan PRA-SESI itu (dibuktikan dgn build `ec2884a`) ternyata SATU kelas: **lantai `HERO_MIN_H` lebih pendek dari tinggi SETTLE hero**, di EMPAT halaman sekaligus — JadwalWarga 167/190 · Talangan 208/244 · Jadwal 192/217 · KasRT 218/269. Lantainya dipakai kerangka (tinggi) SEKALIGUS hero asli (lantai), jadi selisihnya langsung jadi CLS tiap muat; diperbaiki dgn mengambil settle TERTINGGI dari 320/360/390/430. **Sisa satu** (Jadwal warga −56px) ternyata **GESERAN HANTU**, dan menemukannya perlu rantai leluhur node-nya, bukan angkanya: prev `217..263` (46px) → cur `161..328` (167px), dan 46px itu persis `h-[46px]`, blok kedua di KERANGKA hero. Kerangka JadwalWarga menaruh `p-6 space-y-3` di kotak hero SENDIRI, sedangkan hero asli menaruhnya di anak (`hero > sheen > div.relative.p-6.space-y-3`). React merekonsiliasi per-POSISI, jadi anak kedua kerangka dipakai ulang menjadi pembungkus isi — SATU node yang rect-nya melompat, sementara kotak hero-nya sendiri tak pernah bergerak (`heroTop` 161 identik di kedua keadaan, direkam per-frame). **Warga tak pernah melihat apa pun.** Obatnya mencermin POHON-nya, bukan cuma tinggi & permukaan: −56px → +13px, sapuan 0 melompat. **Kerangka wajib mencermin STRUKTUR DOM, bukan cuma anatomi visual** — kalau tidak, alat geometri melaporkan lompatan yang tak pernah terjadi. Kelas ini HANYA mungkin di halaman ber-`if (loading) return` (cuma JadwalWarga; diperiksa hari itu juga): halaman ber-`CrossFade` menaruh kerangka & isi sbg dua anak terpisah, jadi node tak pernah dipakai ulang antar-keduanya. Dua hipotesis SALAH dibuang lebih dulu lewat pengukuran — `PageFallback` generik (diubah tab-aware: NOL efek, dikembalikan) dan transisi antar-halaman (kunjungan KEDUA ke tab yang sama: 0 geseran). **Dua angka dilaporkan terpisah**: `tanpa-input` (definisi CLS Google) dan `total`. Yang kedua bukan pelengkap — pindah tab itu ketukan, jadi SELURUH perpindahan skeleton→isi sesudahnya ditandai `hadRecentInput` dan hilang dari CLS resmi, padahal justru itu yang kena jempol warga. Temuan pertama (19 Agu): dua blok Kas RT (`TargetKasRT` yang `return null` selama fetch-nya SENDIRI, + SmartInsight yang syaratnya dihitung dari list kosong) muncul dari NOL — bukan skeleton yang tingginya meleset — mendorong grafik & rekap turun ~175px; dan JadwalWarga satu-satunya halaman ber-early-return `if (loading)` sehingga PageHeader-nya lepas dari alur (0,186 di 360px). Bahwa penyebabnya tukar-skeleton dan BUKAN CrossFade dibuktikan lewat kunjungan KEDUA ke tab yang sama: data ter-cache, skeleton tak muncul, skor 0,000. Divalidasi MUTASI (`MUTASI=1` menyuntik pita yang tumbuh 120px → sapuan WAJIB merah) |
| `audit:gerak` | **K.** (kontrol) animasi masuk benar-benar TERJADI · **R.** patuh `prefers-reduced-motion` · **D.** setiap elemen MENDARAT di keadaan akhirnya | `audit:lompat` mengukur apakah isinya MELOMPAT (CLS), `audit:respon` mengukur BERAPA LAMA jarak ketukan→cat. Tak satu pun bertanya apakah animasi masuknya sendiri BERPERILAKU benar — dan di situ cacat nyata bersembunyi berbulan-bulan. Terukur 24 Agu 2026: blok `prefers-reduced-motion: reduce` cuma memampatkan `animation-duration`, **TIDAK `animation-delay`**. Sepuluh permukaan ber-stagger memakai delay inline (s/d 10 × 0,05s) dan `.rise` ber-fill-mode `both`, jadi barisnya bertahan di keyframe `from` (opacity 0) selama jeda itu: pengguna yang minta "kurangi gerak" justru mendapat daftar **KOSONG setengah detik lalu MELETUS muncul** — kebalikan dari yang ia minta, dan lebih buruk daripada animasi aslinya. Lolos SEMUA sapuan sejak stagger pertama dipasang, karena semuanya memakai `reducedMotion: 'reduce'` lalu MENUNGGU layar tenang sebelum mengukur — jendela cacatnya sudah lewat sebelum satu pun alat melihat. **Bagian K adalah uji KONTROL, bukan pelengkap**: kalau elemen animasi-masuk hadir tapi tak satu pun pernah terlihat beranimasi, yang gagal ALATNYA dan sapuan keluar `PROBE CACAT` — tanpa itu "app patuh" dan "aku tak pernah menyentuh apa-apa" mencetak angka yang sama (pelajaran `audit:gestur` G1, dan probe stagger sesi ini yang lulus palsu karena `gotoTab()` menunggu 3,5 dtk di dalamnya). Ketukan tab WAJIB dari DALAM halaman & sinkron — `locator.click()` mendarat di task berbeda dan frame-frame pertama animasi, justru yang diukur, sudah lewat. Vonis menyebut NAMA elemen, bukan berapa. Loop dekoratif abadi (shimmer, aurora Login, empty-bob) SENGAJA di luar populasi: ia memang tak pernah "mendarat". Divalidasi MUTASI (`MUTASI=1` memaksa `animation-delay:.4s` di bawah reduced-motion → **49 temuan**, dan mutasinya sekaligus menunjukkan kelasnya lebih luas dari `.rise`: `.cf-in` & `.page-in-right` ikut kena begitu ada jeda). Mutasi pertama memakai `animation-delay: revert` dan CACAT — aturan author ber-`!important` yang di-revert jatuh ke nilai UA (`0s`), yaitu lebih BENAR dari aslinya, jadi sapuan tetap hijau dan mutasinya tak membuktikan apa pun. **Bagian D diperbaiki 2 Sep 2026 (cacat alat ke-34):** ia dulu memvonis pada titik waktu TETAP dan karenanya merah SEPARUH waktu di tab berdata — kini `tungguDiam()` (dua bacaan identik & nol skeleton), plus `MUTASI=2` yang membekukan `.rise` di tengah jalan, karena probe yang berubah dari "potret" jadi "tunggu" WAJIB dapat mutasinya sendiri |
| `audit:lebar` | Nominal "Rp" terpotong/meluber di **DUA lebar: 360px** (acuan terkecil app) **+ 320px** (WAJIB §1.4.10) | `<span>` inline punya clientWidth 0 → scrollWidth buta. **Dua lubang ditutup 24 Agu 2026, dan keduanya bersama-sama membiarkan satu cacat uang hidup di produksi** (pil "Defisit" mengecat digit terakhir saldo di 320px, `ca6cea8`). **(a) LEBAR:** sapuan cuma berjalan di 360px, sedangkan cacatnya lahir TEPAT satu langkah di bawahnya — di 320px nominal hero meluber 7,7px, di 360px ia sisa 9,1px dan sapuan melaporkan bersih. Satu lebar = satu titik sampel. **(b) POPULASI, yang lebih berbahaya:** populasi hanya membaca TEXT NODE LANGSUNG, padahal `Odometer` menumpuk kolom digit di dalam anak `aria-hidden` dan menaruh nilai aslinya di `aria-label` induk — jadi HERO SALDO, nominal terbesar & terpenting di app, **tak pernah terukur sekali pun di lebar mana pun**. Menambah 320px saja takkan menangkap apa-apa. Kini `aria-label` dipungut saat text node kosong (cacat yang SAMA sudah dibayar `audit:kembali` bagian (c) — pola berulang: **komponen yang merender angka lewat kolom/kanvas menghilang dari populasi berbasis teks**). Divalidasi MUTASI dua sisi: cabut katup `max-[359px]:` di `HeroSaldo` → sapuan meneriakkan persis `[320px w-Hadiran] "-Rp105.000" bleed=8 30px`; pasang lagi → temuan itu hilang (4 → 3). Vonisnya lewat `bleed` (tepi teks lawan content-box leluhur), BUKAN `scrollWidth` — lihat cacat ke-16. Ringkasan WAJIB dipisah per lebar: menjumlahkannya jadi satu angka menyembunyikan lebar mana yang patah, persis yang bikin kelas ini lolos. **Kode keluar (19 Okt 2026, izin user):** sapuan ini tak punya satu pun `process.exit`, jadi temuannya tercetak HIJAU di `sapu-semua` (yang memvonis dari kode keluar). Kini temuan = exit 1; `MUTASI=1` merenggangkan `.tabular-nums` → 8 temuan / exit 1 (warga @360) |
| `audit:reflow` | Halaman geser samping di 320px (§1.4.10, WAJIB) + saat font dasar browser 200% (di atas AA) | Yang WAJIB cuma 320px dan itu bersih. Bagian 200% sengaja dipisah supaya tak dilaporkan sebagai "gagal WCAG" — ia ambang app sendiri untuk warga lansia. Probe WAJIB menyaring elemen ber-leluhur `position:fixed`: isi bottom-nav tak menciptakan scroll dokumen, dan melaporkannya = menyuruh orang membetulkan yang bukan penyebab |
| `audit:sentuh` | Luas area sentuh tiap kontrol di 360px (§2.5.8 min 24px, ambang app 44px) | Warga pakai jempol, sebagian lansia. **Diukur lewat hit-test `elementFromPoint`, BUKAN geometri CSS**: percobaan pertama membaca `cs.insetTop` (properti yang tak ada — yang benar `top/right/bottom/left`) sehingga semua pelebaran `before:-inset-*` terbaca nol dan 19 kontrol dilaporkan gagal padahal semuanya sudah 44px. Tiap kontrol WAJIB di-`scrollIntoView` dulu sebelum diukur — kalau tidak, kontrol yang kebetulan separuh di bawah Header sticky terukur separuh tinggi |
| `audit:muat` | **HARGA FONT di jalur kritis** — selisih dua lengan se-jalan (dgn font vs seluruh woff2 ditolak), plus FCP & siap-pakai mutlak yang DILAPORKAN tapi tak pernah jadi vonis (CPU 4× lambat, 400 kbps) | Warga pakai Android kelas bawah, sinyal seadanya — tapi sampai 12 Sep 2026 sapuan ini **meteran, bukan penjaga**: 75 baris tanpa satu pun baris vonis, selalu exit 0, dan tak terdaftar di `sapu-semua`. Padahal app ini MEMBELI waktu muat sadar-sadar (`900e80e` memilih varian X seharga 531 ms untuk menutup kedip huruf 843 ms), dan tak ada satu alat pun yang akan berubah merah kalau harga itu berlipat — pelajaran ke-33 persis. **Angka MUTLAK tak bisa jadi ambang**: kode yang PERSIS SAMA membaca siap-pakai 3291 ms di satu mesin & 3543 ms di mesin lain, jadi ambang mutlak akan merah karena mesinnya. Yang machine-independent adalah SELISIH dua lengan yang diukur di JALAN YANG SAMA — invarian "dokumen dibandingkan dgn DIRINYA SENDIRI" milik penjaga kertas, dipindah ke sumbu waktu — dan ia bahkan punya ramalan FISIK: `byteFont ÷ (KBPS ÷ 8)` = 725 ms, terukur 697–725 ms lintas build & mesin. Anggaran **1400 ms** (FCP 160) — dinaikkan dari 900 pada 12 Sep 2026 sbg PEMBELIAN YANG DISETUJUI, sesudah EMPAT jalan tengah diukur & tiga terbukti buntu (`fetchpriority=low` hemat 9 ms · preload sesudah skrip modul 38 ms · sumbu bobot 600:800 13,5 ms / 700:800 38 ms · subset karakter 231 ms tapi DITOLAK karena menukar 231 ms sekali-jalan dgn melemahkan penjaga "nol glyph hilang" permanen + risiko berbentuk DATA pada nama warga). Prioritas & urutan tak bisa menolong karena di 400 kbps yang mahal BYTE-nya, bukan antreannya — pipanya DIBAGI bukan berurutan, terbukti dari Sora 25 kB yang selesai SEBELUM Inter 37 kB di ketiga varian bahkan saat Sora diprioritaskan `Low`. **Kalau preload Sora suatu saat dilepas, TURUNKAN kembali ke 900** — plafon yang tertinggal tinggi sesudah sebabnya hilang tak menjaga apa pun. Anggaran **JANGAN diturunkan dari ukuran font**: plafon yang ikut tumbuh bersama benda yang dijaganya cuma mencatat. Yang TIDAK dijaga di sini & jangan dikira begitu: waktu muat mutlak, anggaran BYTE (`audit:unduh` U), kedip huruf (`audit:unduh` F & `audit:fallback-sora`). Divalidasi DUA mutasi: `MUTASI=1` menyajikan SATU FONT LAGI di jalur kritis lewat URL SINTETIS → MERAH 1238 → **1787 ms**; `MUTASI=2` blokir pura-pura → PROBE CACAT (tanpa itu selisih −29 ms terbaca hijau PALSU). **URL sintetisnya wajib BARU, dan ini pelajaran tersendiri:** versi pertama mem-preload ULANG Sora, dan sejak `ed8b1d6` Sora sudah di-preload sehingga peramban men-DEDUPE-nya — mutasi itu mencetak +1252 ms, angka yang SAMA PERSIS dgn jalan tanpa mutasi, dan hanya TAMPAK merah karena garis dasarnya kebetulan sudah di atas anggaran. Ia akan berubah hijau diam-diam begitu anggarannya dinaikkan. **Mutasi yang menduplikasi sumber daya yang sudah ada bukan mutasi — ia dedupe.** **TIGA cacat probe dibayar saat membangunnya**: (a) matcher rute membandingkan href utuh sehingga `http://host:5199/` tak pernah cocok dgn `APP` — mutasi diam-diam tak terjadi & sapuan tetap hijau, jadi mutasi kini WAJIB punya penghitung yang membuktikan ia mendarat; (b) **`route.fulfill` Playwright TIDAK melewati emulasi jaringan CDP** — dokumen tiba GRATIS & FCP jatuh ke 140 ms padahal latensi emulasi 400 ms, angka MUSTAHIL yang jadi vonisnya sendiri (pelajaran ke-7), jadi mutasi TIMING wajib hidup di lapisan SERVER (sajikan `dist/` dari server sendiri, preseden `audit:unduh`) bukan intersepsi; (c) **`document.fonts` itu BALAPAN, bukan properti** — uji kontrol yang menuntut face ber-status `loaded` saat tombol muncul LOLOS di lokal tapi PROBE CACAT di produksi (CSS non-blocking 86 kB baru terparse sesudah tombolnya ada → nol `@font-face` terdaftar), dan PROBE CACAT itu muncul justru pada jalan yang sedang MENGANDUNG temuan nyata; bukti yang benar = berapa woff2 yang benar-benar DITERIMA tiap lengan. **Temuan pertamanya DIPUTUSKAN 12 Sep 2026** (keputusan user, sesudah empat lever diukur): preload Sora DIPERTAHANKAN & anggaran dinaikkan sadar-sadar, karena ongkosnya dibayar SEKALI seumur pemasangan — terukur kunjungan 1 = 3997 ms, kunjungan 2 & 3 = **921 ms** dgn judul tetap Sora — sementara yang dibeli permanen. `main` merah +1253 ms (produksi brotli +1094) karena `ed8b1d6` mem-preload Sora demi menghentikan judul dicat Inter. Commit itu menulis "ongkos nol byte" — benar untuk BYTE, salah untuk WAKTU: di kabel yang jenuh, 25 kB yang pindah ke depan antrean membuat chunk entry & vendor-react menunggu di belakangnya. **"Nol byte" bukan "nol ongkos"; antrean punya harganya sendiri.** |
| `audit:unduh` | **B.** generator ekspor tetap lazy · **U.** anggaran byte kunjungan pertama · **F.** font tiba sebelum warga membaca · **S.** aset render ada di SHELL SW · **K.** kontrol populasi | `audit:muat` mengukur KAPAN app tercat dan tak pernah bertanya BERAPA yang dikirim untuk sampai ke sana. Dari 34 sapuan tak satu pun pernah menghitung byte kunjungan pertama — jadi 19 kB yang dihemat hari ini bisa kembali minggu depan tanpa satu pun laporan (pelajaran ke-33). **Ia memegang SERVERNYA SENDIRI, dan itu inti alatnya:** `vite preview` tak mengompresi apa pun sedangkan Vercel membalas brotli, jadi tiap angka byte yang diukur lawan preview PESIMIS ~2,5× (jalur kritis 567 kB terdekode vs 209 kB di kabel). Sapuan yang melaporkan angka terdekode menyuruh orang mengejar 350 kB yang tak pernah ada — dan, lebih buruk, tak bisa MELIHAT penghematan yang nyata: woff2 sudah terkompres di dalam, jadi gzip menambah 0 byte (48.256 → 48.254). **Vonis F bukan "kapan berkasnya tiba" melainkan "apakah teks BERGANTI RUPA"** — percobaan pertama memvonis dari waktu tiba lalu melaporkan GAGAL untuk font ber-`font-display: optional`, yang menurut definisinya tak pernah menukar glyph; kini ia membaca `font-display` dari CSS yang BENAR-BENAR dikirim dan hanya menilai auto/swap/fallback, dan kalau SEMUA font dikecualikan ia keluar PROBE CACAT bukan hijau. **Penjaga BUILD BASI:** ia mengukur `dist/`, jadi lupa membangun ulang membuatnya mengukur build kemarin lalu melaporkan hijau untuk perubahan yang belum pernah ada di sana — mtime sumber > mtime dist = PROBE CACAT (exit 2). Divalidasi TIGA mutasi, satu per vonis, semuanya DARI GARIS DASAR HIJAU: `MUTASI=1` suntik chunk ekspor → B & U merah; `MUTASI=2` tunda woff2 3 dtk → F merah tepat +3000 ms; `MUTASI=3` buang font dari SHELL → S merah menyebut kedua berkas. **`MUTASI=3` sengaja divalidasi BELAKANGAN**: selama S masih merah ia tak bisa diinduksi sama sekali — mutasi yang prasyaratnya tak terpenuhi bukan mutasi yang kuat, ia mutasi yang tak pernah diuji (pelajaran E2 `audit:mundur`) |
| `audit:fallback-sora` | **A.** teks yang MUAT saat Sora ada tapi TERPOTONG saat Sora tidak ada · **B.** teks Sora yang BERTAMBAH BARIS saat jatuh ke Inter. Warga + SELURUH permukaan bendahara & sheet, 320 + 390px | Sejak 5 Sep 2026 Sora dipasang `font-display: optional` — itu yang menutup kedip 1.898 ms, tapi konsekuensinya di jaringan lambat SELURUH judul & wordmark dirender **Inter**, dan Inter **8,7% LEBIH LEBAR** (238,3 → 259 px pada 700/32px). Arah yang berisiko luber. **Tak satu pun dari 35 sapuan melihat keadaan itu, dan sebabnya struktural:** semuanya berjalan di localhost, tempat Sora selalu MENANG balapan 100 ms — keadaan yang cuma muncul di jaringan lambat karena itu tak pernah masuk populasi siapa pun. Waktu `optional` dipilih, keadaan ini diukur MANUAL sekali (3 lebar × 4 tab WARGA) dan batasnya diakui terang-terangan: bendahara & sheet belum diukur. Sapuan ini menutup batas itu dan menjadikannya penjaga alih-alih catatan. **Populasi A = SELURUH teks terkurung, bukan hanya teks bertumpuk Sora** — memblokir Sora menggeser tata letak, jadi tetangganya bisa ikut terdorong; membatasi populasi ke tumpukan Sora justru melewatkan efek lanjutannya. **Bagian B semula memvonis dari MARGIN dan itu TEMUAN PALSU:** ia melaporkan 13 "tak muat", di antaranya "STRUKTUR PENGURUS RT 004/006" kurang 58px — kotaknya memang lebih sempit dari teks satu baris, tapi teksnya MELIPAT, dan judul yang melipat tidak rusak. Vonis margin hanya sah untuk wadah yang tak bisa melipat, dan wadah semacam itu sudah dijaga bagian A. Kini B memvonis dari `getClientRects().length` pada keadaan yang BENAR-BENAR dirender di tiap pass. **KONTROL-nya yang paling penting di sini:** probe pertamaku memblokir font TANPA PERNAH MENGGIGIT dan tetap mencetak "0px selisih" — hijau yang berasal dari blokir yang tak terjadi; tiap jalan kini WAJIB membuktikan berapa woff2 ditolak DAN `document.fonts.check` true→false. **`DILEWAT` = PROBE CACAT, bukan catatan** (pelajaran `audit:mundur`): target Kas RT & revisi jadwal hanya ADA kalau DB-nya berisi, jadi lingkungan tanpa Supabase menstarve populasi — dan luapan teks bergantung pada STRING NYATA (nama warga, keterangan), sehingga hijau dari data palsu tak mengatakan apa pun tentang produksi. Divalidasi MUTASI (`MUTASI=1` melebarkan teks di pass fallback → **A 0→13, B 0→14**, masing-masing menyebut teksnya). Garis dasar LAWAN DB HIDUP (5 Sep 2026): **40 permukaan · 1032 teks terkurung · 568 teks Sora · A 0 · B 0**, nol `dilewat`. Di lingkungan tanpa DB ia menyusut ke 30 permukaan / 64 teks dan keluar `PROBE CACAT` — selisih 16x itu sendiri bukti kenapa gerbang `dilewat` ada. **Preview yang mati dijawab PROBE CACAT dua baris, bukan jejak tumpukan `ERR_CONNECTION_REFUSED`** — sapuan yang gagal dgn cara tak terbaca membuat orang menduga APP-nya yang rusak |
| `audit:masuk` | Gerbang masuk & keluar saat jaringan busuk (chunk gagal, request menggantung, logout luring) + **RELOAD di tengah sesi** & gate sesi baru | Semua audit lain menguji layar SESUDAH masuk. **Tombol "Masuk" yang terkunci tak menyisakan jalan lain sama sekali**, dan kegagalan jaringan yang dilaporkan sebagai "password salah" bikin bendahara mengganti sandi yang sudah benar. **Bagian reload (19 Agu)** ada karena SEMUA sapuan repo memuat halaman SEKALI lalu berinteraksi — tak satu pun pernah MEMUAT ULANG, dan di situlah cacat nyata bersembunyi: `wargaMode` cuma state React, jadi reload melempar warga ke Login. Bukan skenario langka — `PwaUpdatePrompt` MEMANGGIL `location.reload()` saat warga menekan "Muat ulang" pada toast versi baru, jadi tiap deploy = satu lemparan (dan 4 deploy dalam sehari = keluhan "mental terus balik ke login"). Diuji EMPAT sifat sekaligus, karena memperbaiki "bertahan" gampang diam-diam MEMBUKA PINTU: bertahan saat reload · tab aktif ikut pulih · Back sesudah pemulihan kembali ke Beranda (bukan keluar app) · **sesi/tab BARU tetap minta sandi**. Divalidasi MUTASI (kembalikan `useState(false)` → sapuan wajib merah dgn pesan yang tepat) |
| `audit:luring` | App dibuka & dipakai saat TAK ADA SINYAL sama sekali (service worker AKTIF) | `audit:keadaan` memaksa SERVER membalas gagal, `audit:masuk` menguji auth saat jaringan busuk — keduanya tetap PUNYA jaringan. Tak satu pun pernah MEMATIKANNYA, dan semua sapuan lain memakai `serviceWorkers: 'block'` demi hasil stabil; justru karena itu jalur luring tak pernah terlihat oleh satu pun dari mereka. Padahal itu KODE BERBEDA: shell dari cache, chunk dari stale-while-revalidate, sementara Supabase sengaja DILEWATI `sw.js` sehingga tiap request data gagal keras. Warga app ini pakai Android kelas bawah bersinyal seadanya — "dibuka tanpa sinyal" bukan kasus tepi. Empat sifat: shell tetap terbuka · TIDAK terlempar ke Login (gate warga bertahan tanpa jaringan) · app MENGAKU tanpa sinyal (angka basi dilarang tampil seolah angka sekarang) · pindah tab tetap bekerja dari cache. **Jebakan localhost:** `@vercel/analytics` & `@vercel/speed-insights` menyuntik `/_vercel/*/script.js`; path itu HANYA ada di Vercel, di `vite preview` ia 404 lalu dibalas index.html oleh fallback SPA → console memuntahkan "Unexpected token '<'". Artefak lokal, BUKAN cacat — di produksi keduanya balas `application/javascript` (diverifikasi 22 Agu 2026), jadi sapuan MENYARING `_vercel/`. Odometer juga dikecualikan dari deteksi "Rp0": ia merender pita digit `0 1 2 3 4 5 6 7 8 9`. Divalidasi MUTASI (cabut service worker + hapus cache → layar kosong saat luring, sapuan WAJIB merah) |
| `audit:luring-pertama` | Kunjungan PERTAMA → sinyal hilang → buka lagi. Servernya BENAR-BENAR DIMATIKAN, bukan diemulasikan | `audit:luring` memakai `ctx.setOffline(true)`, dan itu **TIDAK memutus fetch milik SERVICE WORKER** — terukur 30 Agu 2026: isi cache SW tumbuh **0 → 16 aset SELAMA fase yang disebut "luring"**, dan menambah 16 berkas segar ke cache tanpa jaringan itu mustahil. Jadi sapuan itu berbulan-bulan menguji app yang MASIH ONLINE lalu melaporkan hijau, sementara shell-nya GAGAL BOOT di kunjungan pertama (3/3 run). Sapuan ini karena itu menyalakan preview-nya sendiri lalu MEMBUNUHNYA — tak ada yang bisa berbohong tentang server yang sudah tak ada. **`npx` cuma pembungkus**: membunuh pid yang di-spawn meninggalkan proses vite asli tetap melayani, jadi yang dibunuh siapa pun yang MEMEGANG PORT-nya (percobaan pertama melaporkan BOOT dari server yang masih hidup). **UJI KONTROL wajib** (`KUNJUNGAN=2`): kunjungan kedua HARUS boot — tanpa itu "app cacat" & "alatku memutus lebih dari seharusnya" mencetak hasil sama. Divalidasi MUTASI (buang JS/CSS dari cache → merah dgn tanda tangan PERSIS bug aslinya). **BATAS:** lokal saja, ia harus memegang tombol matinya; lawan produksi penjaga setaranya = `SHELL` di /sw.js wajib menyebut aset ber-hash yang dirujuk /index.html |
| `audit:kembali` | Data di layar sesudah app DITINGGAL lalu dibuka lagi — sesi yang TETAP HIDUP, bukan reload | 17 sapuan lain menguji satu kunjungan yang berjalan terus; `audit:masuk` satu-satunya yang pernah memuat ULANG (dan itu reload penuh — state React lahir baru). Tak satu pun menguji cara app ini benar-benar dipakai: buka Hadiran RT, pindah ke WhatsApp membalas grup, kembali. Halaman tak dimuat ulang, `useEffect` mount tak jalan lagi, dan halaman utama TIDAK memasang realtime (`useRealtime` cuma di Riwayat Aktivitas) — terukur 20 Agu: **ditinggal 65 dtk → nol GET**, di kedua peran. Saldo lama yang tampak persis seperti saldo sekarang bukan soal rasa; itu pernyataan keliru tentang UANG. Diuji TIGA sifat sekaligus karena memperbaiki yang pertama gampang merusak sisanya: (1) pergi lama → ambil ulang; (2) pergi SEBENTAR → JANGAN (warga menyentuh notifikasi lalu balik 3 dtk = badai request di paket Supabase GRATIS + baterai HP kelas bawah); (3) penyegarannya DIAM-DIAM — skeleton tak boleh muncul lagi, layar yang berkedip balik ke abu terasa lebih murah daripada data basi yang diam. Obatnya `useKembaliDariLatar()` di `src/lib/hooks.ts`, dipasang di 6 halaman berdata. **BATAS SAPUAN, diakui:** Chromium harness tak bisa benar-benar disembunyikan (`Emulation.setPageVisibilityOverride` sudah tak ada di protokol, `Page.setWebLifecycleState('hidden')` ditolak, tab kedua yang dibawa ke depan TIDAK menyembunyikan tab pertama — diuji headless MAUPUN headed), jadi transisinya DISUNTIK: getter `visibilityState`/`hidden` ditimpa lalu `visibilitychange` dikirim. Yang diuji = handler app terhadap kontrak peramban, bukan peramban. Jedanya TIDAK dipalsukan — sapuan menunggu betulan. Divalidasi MUTASI dua arah (ambang ∞ → sifat 1 merah; ambang 0 → sifat 2 merah). **Bagian ke-4 (24 Agu)** menutup tepi yang sifat 1–3 akui: ketiganya mengandaikan penyegarannya BERHASIL. Keadaan yang belum diuji siapa pun duduk persis di ANTARA dua sapuan yang sudah ada — `audit:keadaan` menguji muat PERTAMA yang gagal (layar belum punya angka sama sekali), `audit:luring` menguji TANPA sinyal (app mengaku lewat strip Header "salinan terakhir"). Di antaranya: warga kembali dari WhatsApp, sinyal ADA, tapi server membalas galat. Penyegarannya SENGAJA senyap (sifat 3 melarang skeleton), jadi tanpa penjaga tak ada satu pun tanda bahwa angka di layar sudah tak dipercaya app-nya sendiri. DUA SISI, dan yang kedua gampang dirusak sambil "memperbaiki" yang pertama: **4a** app WAJIB mengaku gagal menyegarkan; **4b** angka lama WAJIB BERTAHAN — menukar "saldo terakhir yang diketahui" dgn "Rp0" bukan kejujuran, itu pernyataan baru yang salah, kelas yang persis ditutup 93f606c. Hasil 24 Agu: **hijau di dua peran** (nominal 12 → 12, app menoast "Gagal memperbarui data"), dgn satu **CATATAN ambang app yang DIBAYAR 3 Sep 2026**: dulu pengakuannya SEMENTARA (toast ~2,6 dtk) sementara basinya PERMANEN — warga yang kembali dari WhatsApp lalu melewatkan toast tinggal berhadapan dgn nominal yang terlihat persis seperti angka sekarang. Obatnya persis preseden yang catatan itu sendiri sebutkan: **strip BASI di Header**, kembaran strip LURING untuk sebab yang BERBEDA (di sana sinyal hilang, di sini sinyal ADA tapi server menolak). Klausa keduanya sengaja PERSIS SAMA ("angka yang tampil salinan terakhir") supaya warga yang pernah melihat strip luring langsung tahu artinya sama; katanya disetujui user dulu. Digerbang `online &&` — saat luring strip di atasnya sudah mengatakan hal yang sama, dan dua strip bertumpuk cuma kebisingan. Mesinnya store mungil `src/lib/basi.ts` (`useSyncExternalStore`), BUKAN context: Header duduk di luar tiap halaman sementara pemberi kabarnya ada di 6 halaman, jadi context berarti menaikkan state ke `App` lalu menurunkannya lewat prop ke enam tempat. `tandaiBasi()` dipasang di jalur gagal-SENYAP (di sebelah toast yang sudah ada), `tandaiSegar()` di ujung blok `try` — jadi muat BERHASIL apa pun, senyap maupun tidak, membersihkannya. **Sapuan tak menguji arah SEBALIKNYA**, jadi diukur manual & wajib diukur ulang kalau jalur muat berubah: sehat→tak ada strip · gagal→muncul · +4 dtk (toast mati)→BERTAHAN · muat berhasil→hilang. Strip yang tak pernah pergi lebih buruk daripada toast. Divalidasi MUTASI DUA sisi, karena satu mutasi tak bisa menguji keduanya: `MUTASI=1` membungkam pengakuan → 4a merah `DIAM` di 2 peran; `MUTASI=2` membalas **200 `[]`** alih-alih 500 (meniru kegagalan paling menipu: app mengira BERHASIL, menimpa cache dgn daftar kosong) → 4b merah `Rp16.352.000 → Rp0`. **Empat cacat alat ditutup saat membangunnya, semuanya kelas lama repo ini:** (a) `ctx.unroute(pola)` TANPA handler membuang SEMUA handler pola itu — termasuk mock bendahara milik `siapkan()` (anon paksa + tulis diblokir); kini handler-nya BERNAMA. (b) Pengakuan cuma DIPOTRET sesudahnya, padahal toast hidup ~2,6 dtk sedangkan probe menunggu 9 dtk — yang tersisa cuma residu region live `role=alert` yang Toaster tahan SELAMANYA, jadi sapuan akan berubah merah begitu region itu dibersihkan padahal app tetap mengaku; kini dipantau SELAMA jendela (disiplin sama penghitung skeleton sifat 3). (c) Hero saldo TAK TERLIHAT probe: Odometer merender kolom digit bertumpuk sehingga `innerText` berbunyi `Rp\n0\n1\n2…` dan pola `Rp\d` tak pernah cocok — nilai aslinya hidup di `aria-label`, kini ikut dipungut dan DIDAHULUKAN (diimbuh di ekor lalu dipotong `slice(0,6)` justru membuang angka terpenting, karena badan Beranda punya lebih dari 6 nominal). (d) `process.exit(gagal ? 1 : 0)` membuat PROBE CACAT tak memerahkan sapuan — pelajaran ke-23; kini `gagal || cacat`. Uji KONTROL ikut dipasang: nol GET sesudah kembali = `PROBE CACAT`, bukan hijau — tanpa itu "app patuh" dan "alatku tak pernah menyentuh apa-apa" mencetak angka yang sama |
| `audit:respon` | **A.** Ketukan → cat, **B.** ketikan → cat (Event Timing/INP, CPU 4×), **C.** bingkai panjang saat gulir (LoAF), **D.** AKSI BERAT: ekspor/cetak/bagikan | Semua sapuan lain memotret layar yang SUDAH TENANG; tak satu pun punya angka soal jarak antara jempol menyentuh dan layar berubah. `audit:muat` mengukur KAPAN app tercat, `audit:lompat` apakah isinya melompat sesudah itu, `audit:papan-ketik` apakah kontrolnya TERGAPAI — bukan seberapa cepat ia menjawab. Hasil A–C: 34 interaksi, terburuk **56 ms** — app memang sudah cepat, dan justru itu yang membuat bagian D menonjol. **Bagian D (20 Agu)** menguji satu-satunya jeda berdetik-detik yang tersisa: tiap "Cetak PDF"/"Ekspor Excel"/"Bagikan" mengunduh chunk-nya SAAT diketuk (Excel 941 kB, PDF triwulan 399 kB, html2canvas 201 kB) lalu merender di main thread. Terukur di Kas RT, 400 kbps + CPU 4×: **6.247 ms tanpa satu pun perubahan di layar** — nol pemintal, nol tombol nonaktif, nol kata tunggu. Tiga cacat sekaligus, semuanya di luar jangkauan sapuan lain: (1) app tak mengaku menerima ketukan; (2) ketukan ganda menghasilkan **DUA berkas identik** — `audit:tulis` menjaga jalur TULIS dari ini, jalur ekspor tak pernah kebagian; (3) chunk yang gagal diunduh berakhir **diam selamanya** — dan itu bukan skenario karangan, `vercel.json` merewrite semua path ke index.html sehingga chunk basi pasca-deploy dibalas HTTP 200 berisi HTML dan `import()` menolak dgn galat MIME (jalur Excel bahkan tak punya `catch` sama sekali). Obatnya `useAksiBerat()` di `src/lib/hooks.ts` — latch sinkron + keadaan sibuk anti-kedip + penerjemah galat, dipasang di 11 call-site. **Jalur ekspor/berbagi BARU wajib memakainya.** Divalidasi MUTASI (tunda-sibuk ∞ + latch dilepas + catch dibisukan → sapuan WAJIB merah di D1, D2, D3) |
| `audit:gestur` | **G1** kontrol: geser mendatar di halaman TANPA lapisan WAJIB memindahkan tab · **G2** geser mendatar di ATAS lapisan terbuka TAK boleh menyentuh halaman di belakangnya | `audit:sentuh` mengukur LUAS area jempol, dan itu satu-satunya sapuan yang namanya menyebut sentuhan. **Tak satu pun dari 20 sapuan lain pernah benar-benar MENGIRIM sentuhan** — semuanya `click()` Playwright (pointer/mouse). Padahal jempol SATU-SATUNYA cara warga memakai app ini, dan di atasnya hidup EMPAT sistem gestur bertetangga: `useSwipeNavigate`, `PullToRefresh`, `useDragDismiss`, seret carousel. Yang tak terlihat dari satu berkas pun: dua yang pertama membungkus KONTEN HALAMAN di `App.tsx`, sedangkan sheet/overlay/konfirmasi dirender INLINE di JSX halamannya — dan **`position: fixed` memindahkan tempat elemen DICAT, bukan leluhurnya di DOM**, jadi sentuhan di atas sheet modal tetap menggelembung ke handler tingkat App. Terukur 23 Agu: **10 dari 10 lapisan TEMBUS** — geser mendatar di atas sheet memindahkan tab di BELAKANGNYA dan lapisannya ikut lenyap karena halamannya di-unmount; terparah `sheet-tambah`, satu geser membuang formulir transaksi yang sedang diketik bendahara. Bahwa kelas ini nyata & sudah dikenal terbukti dari `BannerCarousel` yang memasang `stopPropagation` persis untuk itu — satu komponen dijaga, lapisan tidak. Menu Header & InfoTip kebetulan AMAN karena `createPortal` ke `<body>`: keamanannya STRUKTURAL, bukan keputusan. Obatnya `adaLapisanTerbuka()` (baca `stack` `useBackDismiss`) dipasang di `useSwipeNavigate.onTouchStart` — SATU titik, bukan per call-site, sehingga lapisan baru ikut aman tanpa perlu ingat apa-apa; sumbernya `stack` dan bukan hitungan `[role=dialog]` di DOM karena yang terakhir meleset untuk popover ber-role lain & lapisan yang sedang beranimasi keluar. **VALIDASI sengaja TANPA flag MUTASI:** G1 jalan di SETIAP eksekusi dan langsung menangkap "obat" curang (kalau penjaganya mematikan swipe sama sekali, G1 merah seketika) — lebih kuat daripada flag yang harus diingat orang; bukti bebannya sebelum/sesudah 10 → 0 dgn G1 hijau di kedua sisi. **G3 (23 Agu)** menutup batas yang G1–G2 akui: kebocoran `PullToRefresh`. Percobaan pertama gagal MENGUKUR — tarikan di sheet Beranda keburu dimakan `useDragDismiss` milik panel itu sendiri, karena Beranda salah satu dari DUA call-site yang memasang handler di SELURUH panel. Populasi yang benar = sheet ber-GAGANG (11 dari 13), yang badannya tak dimiliki siapa pun. Hasilnya cacat NYATA: form **"Tambah transaksi Kas RT"** — menarik ke bawah di badan formulir menyalakan pemintal muat-ulang halaman di BELAKANGNYA, indikator bergerak **110px** di scrollY 0. Deteksinya lewat penanda OPT-IN `data-ptr` (preseden `data-grafik`: tak ada ciri struktural yang membedakan pembungkus PTR dari div tata letak). **Jebakan alat yang wajib diingat: tiap `touchmove` HARUS dipisah satu frame** — `PullToRefresh.onMove` memanggil `setPull` (state React), jadi 14 gerakan dalam SATU task tak pernah memberi React kesempatan me-render dan transform yang dibaca selalu nilai SEBELUM tarikan (puncak 0px, terbaca seperti "PTR tak menyala"). Ini KEBALIKAN disiplin `audit:tulis`, dan bedanya disengaja: di sana yang diuji dua ketukan dalam satu task (celah sebelum render), di sini yang ditiru satu jari yang menarik selama BANYAK frame. |
| `audit:mundur` | **Tombol Back HP** pada tiap lapisan yang bisa ditutup — **A1** terdaftar di back-stack · **A2** Back menutup lapisan (bukan app, bukan tab) · **B** saat bertumpuk yang tertutup cuma yang TERATAS · **C** tutup lewat UI tak meninggalkan entri nyangkut · **D** sesudah RELOAD-dengan-lapisan-terbuka, Back pertama masih menghasilkan perubahan yang TERLIHAT · **E** Back BERUNTUN cepat & Back di TENGAH animasi keluar | `audit:papan-ketik` bagian B menguji disiplin fokus lapisan dan menekan ESCAPE, lalu melaporkan enam lapisan sehat. Laporannya benar — dan justru itu titik butanya: **warga app ini membuka Hadiran RT dari Android dan tak satu pun punya tombol Escape.** Jalan keluar yang benar-benar mereka pakai tak pernah ditekan oleh satu pun dari 19 sapuan lain; `audit:masuk` paling dekat (Back SEKALI sesudah reload, di layar tanpa lapisan terbuka). Kanon repo sebenarnya sudah tertulis di harness (`closeLayer`: "Escape → jaring Back HP"), yang tak pernah ada cuma alat yang memeriksa apakah itu masih benar. **Ternyata tidak:** `useDialog` (Escape) dan `useBackDismiss` (back-stack) dipasang dari dua daftar call-site BERBEDA, dan selisihnya — 6 lapisan — tak terlihat dari satu berkas pun. Taruhan tertingginya **ConfirmDestruktif**, gerbang pengaman satu-satunya untuk aksi merusak uang: ia dibuka DI ATAS sheet aksi yang tetap hidup (`setHapusRow(row)` tanpa mengosongkan `selectedRow`), jadi Back memanggil close milik SHEET — terukur `[Aksi transaksi + Hapus transaksi ini?]` → Back → `[Hapus transaksi ini?]`: sheet lenyap, dialog merah bertahan sendirian, dan gerakan yang di seluruh Android berarti "batal" tak membatalkan apa pun; tekan sekali lagi (stack sudah kosong) dan **app KELUAR sementara konfirmasi hapus masih terpampang**. Lima lapisan lain melempar keluar app dalam SATU ketukan (menu Header, menu Ekspor, popover InfoTip, popover urutan FilterChips, panduan pasang iOS). Garis dasar & deteksi "terlempar keluar" pakai **SENTINEL** — singgah di `/landing.html` dulu baru ke app — supaya Back yang lolos mendarat di halaman NYATA yang bisa dikenali, bukan about:blank yang ambigu (dan bukan no-op diam kalau app kebetulan entri pertama tab). Divalidasi MUTASI (`MUTASI=1` mematikan `pushState`+`history.back` di halaman → 14 lapisan, 27 temuan; tanpa mutasi & sebelum perbaikan: 15 temuan dgn seluruh sheet ber-`useBackDismiss` HIJAU sbg kontrol). **DUA popover diuji di layar yang SALAH sampai 3 Sep 2026, dan karena itu tak pernah diuji sama sekali**: `popover-urutan` & `popover-InfoTip` dijalankan di BERANDA, padahal `Urutkan` milik `FilterChips` dan Beranda satu-satunya halaman berdata yang tak memakainya — pemicunya mustahil ada di sana, di peran mana pun — sementara `Apa itu` di Beranda hanya ada untuk WARGA ("Apa itu Mode Warga?"), jadi sisi bendahara ikut kosong. Ketiganya dilaporkan `dilewat (pemicu tak ada di data hari ini)`: kalimat yang benar untuk DATA tapi menyesatkan di sini — yang salah LAYARNYA. Dipetakan dulu, bukan ditebak (`Urutkan` di warga{Hadiran, Kas RT} & bendahara{Talangan, Hadiran, Kas RT}; `Apa itu` di warga{Beranda, Jadwal, Hadiran, Kas RT} & bendahara{Talangan, Hadiran, Kas RT}), lalu dipindah ke **Kas RT** — satu-satunya layar yang memuat KEDUANYA di KEDUA peran, jadi empat sel tertutup tanpa menambah navigasi. Populasi **16 → 19 lapisan, nol `dilewat`**; mutasi ulang membuktikan probe bergigi di sel baru (`[warga/KasRT] popover-urutan` dst, masing-masing merah di A1 & A2), 30 temuan. **PELAJARAN: "dilewat karena pemicunya tak ada" wajib dicurigai sekuat temuan merah** — bentuknya sama persis dgn celah `audit:kontras-nonteks` bagian E yang ditutup di hari yang sama. **Lapisan baru WAJIB memasang `useBackDismiss` berdampingan dgn `useDialog` — Escape saja meninggalkan seluruh warga tanpa jalan keluar.** **Bagian D (22 Agu)** ditambahkan di TEPI bagian A–C: ketiganya berjalan di SATU page life, warisan batas 18 sapuan lain (cuma `audit:masuk` yang pernah memuat ULANG, dan itu di layar tanpa lapisan terbuka). Padahal entri history SELAMAT dari reload sementara `stack` lapisan lahir KOSONG — app lalu duduk di atas entri yang tak dimiliki siapa pun, dan ketukan Back PERTAMA warga terbakar percuma: traversal mendarat, tak ada yang ditutup, tab tetap, app tak keluar, **NOL yang bisa dilihat**; baru ketukan kedua bekerja. Bukan skenario karangan — `PwaUpdatePrompt` memanggil `location.reload()` saat warga menekan "Muat ulang" pada toast versi baru, jadi tiap deploy satu putaran. Terukur di kedua peran. **Jebakannya: menonton `history.state` MENIPU** — state memang berubah tiap entri yatim dikonsumsi, jadi sapuan yang menilai dari state akan melaporkan "Back bekerja" untuk ketukan yang di mata warga tak melakukan apa pun; vonisnya WAJIB dari perubahan yang TERLIHAT (tab / jumlah lapisan / keluar app). Obatnya `sapuEntriYatim()` di `useBackDismiss.ts`, dijalankan saat MODUL diimpor — sengaja BUKAN dari `registerBack`: `init()` selama ini lazy dan di Beranda tak satu lapisan pun mendaftar, jadi penyapu yang menumpang di sana takkan pernah jalan justru di layar tempat Back paling sering ditekan. Menyapu di BOOT, bukan saat Back ditekan: memundurkan satu entri lagi dari dalam handler popstate tetap menyisakan ketukan yang tak terlihat efeknya — yang harus hilang entrinya, bukan gejalanya. `jaringSapu` 1 dtk WAJIB ada: `history.back()` di entri PERTAMA tab tak menghasilkan traversal & popstate tak pernah datang, dan tanpa jaring itu SELURUH pendaftaran lapisan sesudahnya terantri selamanya — obat yang mematikan back-stack yang mau diperbaiki. Validasi D = sebelum/sesudah (merah di 2 peran → 0), BUKAN `MUTASI=1` (mutasi itu menyasar mekanisme push/back bagian A–C). **Bagian E (23 Agu)** menutup batas yang bagian A–D akui: keduanya menekan Back SEKALI di lapisan yang sedang DIAM. **E1 beruntun** — jempol menekan Back 2–3× cepat (HP terasa tak merespons, atau memang mau keluar dari tumpukan); ini kelas balapan yang SAMA yang pernah bikin app BLANK TOTAL (`pendingBack`/`opQueue`: `history.back()` cuma MENJADWALKAN traversal, `pushState` sinkron). **E2 saat-keluar** — lapisan ditutup lewat tombol UI (fase keluar 120–150 ms berjalan, lapisannya MASIH terdaftar di `stack`) lalu Back ditekan sebelum animasi selesai; bahayanya BUKAN "dua lapisan tertutup" (Back memang niat kedua) tapi HISTORY DESYNC — `back()` tertunda milik fase keluar menyusul dan memakan SATU entri lagi, sesudah itu Back berikutnya mati persis penyakit bagian D. Karena itu vonis E2 bukan berapa lapisan tertutup melainkan **invariant**: app masih hidup & di layar, DAN ketukan Back BERIKUTNYA masih menghasilkan perubahan yang TERLIHAT. **Ketukannya WAJIB dari DALAM halaman & sinkron** — `page.goBack()` ditunggu sampai traversalnya mendarat, jadi dua panggilan selalu jatuh di task BERBEDA dan celah balapannya tak pernah terlihat (pelajaran yang sama sudah dibayar di `audit:tulis`: dua `.click()` terpisah bikin React sempat render & ketukan ganda tak pernah tertangkap). Hasil: **nol temuan** — mesin `pendingBack`/`opQueue` + penjaga `i === -1` memang menahan keduanya. **E1 divalidasi MUTASI tepat sasaran** (cabut penjaga `i === -1` di cleanup `registerBack`, satu-satunya yang mencegah double-pop → sapuan meneriakkan persis `3 ketukan Back cepat → APP KOSONG`, kelas blank-total tereproduksi). **E2 kini PUNYA mutasinya sendiri (`MUTASI=2`, 3 Sep 2026), tapi batasnya tetap diakui.** `MUTASI=1` tak bisa mengujinya karena ia mematikan `pushState` — tumpukan dua lapisan tak pernah terbentuk, `lapisan < 2`, dan E2 keluar sbg PROBE CACAT sebelum memvonis apa pun; itulah sebab ia berbulan-bulan hijau tanpa pernah terinduksi, bukan karena ia kuat. `MUTASI=2` meniru penyakitnya yang sebenarnya — `back()` tertunda milik fase keluar memakan SATU entri lagi — dan `pushState` DIBIARKAN UTUH supaya prasyaratnya hidup. Digerbang `window.__mutE2`: percobaan pertama menggandakan SETIAP `back()` dan app keluar dari halaman sebelum E2 tercapai (sapuan mati time-out di `nav button`), yaitu kegagalan yang sama persis dgn MUTASI=1. **Yang terbukti:** E2 bisa merah & menyebut lapisan yang tepat (`[bendahara/KasRT] saat-keluar`). **Cabang `HISTORY DESYNC` ternyata TAK TERJANGKAU by construction, bukan lemah** (diselidiki 3 Sep 2026, dicatat supaya tak dikejar lagi). Gejalanya jelas bisa dideteksi — probe terpisah menyuntik entri YATIM (`pushState` url sama, tanpa state) dan `backTerlihat` dgn benar melaporkan url/tab/lapisan TAK BERUBAH. Tapi di permukaan yang E2 uji (`KasRT`: sheet baris + konfirmasi), di BAWAH lapisan SELALU ada entri TAB — app mendaftarkan `activeTab !== 'beranda'` ke back-stack — jadi ketukan Back berikutnya selalu menghasilkan perubahan terlihat: `a {tab:"Kas RT", n:0} → b {tab:"Beranda", n:0}`, `terlihat: true`. Menjangkaunya butuh permukaan BERTUMPUK yang duduk di Beranda (tanpa entri tab di bawahnya), dan app tak punya satu pun. **Nilai E2 ada pada vonis 1 & 2; jangan hitung vonis 3 sbg penjaga sampai permukaan seperti itu benar-benar ada.** Membongkar sentinel TIDAK menolong & sengaja tidak dilakukan: sentinel itu yang membuat "terlempar keluar app" bisa dikenali sama sekali, jadi membuangnya menukar satu celah dgn celah yang lebih besar di bagian A-C. |
| `audit:tulis` | Tombol simpan saat request tulis MENGGANTUNG (Kas RT + Kelola Anggota + **Absensi "Simpan & Hitung Iuran"**) + **KETUKAN GANDA** (satu niat tercatat berapa kali) + **NOL BARIS** (server menjawab sukses untuk tulis yang tak mengubah apa pun) | `audit:keadaan` menguji BACA gagal, `audit:masuk` menguji auth — jalur TULIS, satu-satunya tempat uang benar-benar dicatat, tak tersentuh keduanya. **`try/finally` ada di semua jalur tulis tapi tak menolong: `finally` tak pernah tercapai kalau janjinya tak pernah selesai**. Jalur Absensi (16 Agu) ditambahkan karena dua jalur lama sama-sama SATU insert, jadi tak satu pun menguji rantai `simpanTarikanSelesai` — 4 tabel berurutan; yang digantung = tulis PERTAMA (absensi delete), keadaan terburuk: nol tabel berubah tapi layar sudah bilang "Menghitung…". Form-nya baru ADA kalau ada tarikan, jadi `siapkan()` kini bisa menyuntik isi GET palsu (`bacaan`); tanpa itu semua GET dijawab `[]` dan editor absensi tak pernah bisa dibuka. **Bagian ketukan ganda (19 Agu)** menguji hal yang SAMA SEKALI BERBEDA dari bagian menggantung: bukan "apa yang dilihat bendahara saat jaringan busuk", tapi "apakah satu niat bisa tercatat DUA KALI". `disabled={saving}` tak menjawabnya — itu penjaga UI yang baru berlaku SETELAH React me-render, sedangkan dua ketukan di TASK YANG SAMA (ghost-click iOS/Android, atau warga menekan lagi karena HP terasa tak merespons) masuk ke handler sebelum render itu. Terukur: **dua `POST kas_rt` untuk satu ketukan ganda** — dua transaksi untuk satu niat, dan di app kas itu uang. Obatnya `useSaving()` di `src/lib/hooks.ts`: latch `useRef` yang berubah SEKARANG JUGA, dipasang satu baris (`if (… \|\| sedangSimpan()) return;`) di 9 handler tulis + jalur merusak `batalkan()`. **Jalur tulis BARU wajib memakainya** — `useState(false)` polos akan lolos semua sapuan lain. Dua jebakan alat saat membangunnya: `dispatchEvent` Playwright TAK memicu submit bawaan (nol request, terbaca "aman"), dan dua `.click()` Playwright terpisah selalu beda task sehingga React sempat render & celahnya tak pernah terlihat — kliknya WAJIB dari dalam halaman & sinkron. Yang dihitung hanya **POST**: percobaan pertama menghitung semua method dan melaporkan "DOBEL" untuk satu simpan sehat (satu POST memang diikuti PATCH hitung-ulang saldo). **Bagian NOL BARIS (23 Agu)** menguji hal ketiga yang berbeda lagi: bukan "server DIAM" dan bukan "dua kali tercatat", tapi **server menjawab SUKSES untuk tulis yang mengubah NOL BARIS**. Itu jawaban asli PostgREST saat tak ada baris cocok — `PATCH`/`DELETE` tanpa `Prefer: return=representation` dibalas **204 kosong, byte per byte identik** dgn balasan saat satu baris benar-benar berubah, sehingga klien tanpa `.select()` secara STRUKTURAL tak bisa membedakannya. Terukur: PATCH `warga` dibalas 204 → app tetap menoast **"Data anggota diperbarui"**. Dua pemicunya nyata — RT ini punya DUA admin aktif (baris bisa sudah diubah/dihapus dari HP lain), dan policy RLS yang hilang membuat UPDATE kena nol baris TANPA error sama sekali. Obatnya `wajibBerubah()` di `src/lib/tulisAman.ts` (menuntut `.select()` + baris tak kosong), dipasang di 6 jalur UANG: `updateWarga`, `transaksi_kas` nominal, ringkasan `tarikan`, saldo berjalan `kas_rt`, batal-lunas Talangan, revisi jadwal. **SENGAJA TIDAK dipasang** di hapus-bersih yang idempoten (menghapus catatan kas pasangan saat membatalkan pelunasan — kalau memang tak ada, itu hasil yang BENAR) dan di self-heal nomor jadwal; memaksakannya di sana melahirkan galat palsu. Divalidasi MUTASI (cabut penjaga di `updateWarga` → sapuan meneriakkan persis `MENGAKU BERHASIL … "Data anggota diperbarui"`). Dua cacat aim saat membangunnya, keduanya kelas lama: `hasNotText` saja MELOLOSKAN tombol ikon berteks kosong sehingga `.first()` mendarat di tombol tutup (wajib `hasText: /\S/` juga), dan label simpan mode EDIT berbeda dari mode tambah ("Simpan Perubahan" vs "Simpan Anggota") — cacat ke-13 berulang. **Jalur tulis BARU yang mengubah UANG wajib memakai `wajibBerubah`** |
| `audit:jaga-isian` | **A.** Form yang sudah diisi tak terbuang tanpa tanya — 7 form bendahara (tambah transaksi Kas RT, setor Kas Hadiran, target Kas RT, tambah & revisi jadwal, tambah anggota, editor Absensi) × SEMUA jalur tutup: Back HP, Back LAGI sesudah "Lanjut mengisi", ketuk latar, seret, Escape, tombol merah, lalu invarian back-stack. **B.** Simpan pada form kosong menjelaskan: pesan di bawah kolom, fokus pindah, `aria-describedby`, NOL permintaan tulis | Lahir 13 Sep 2026 dari audit Web Interface Guidelines ("warn before navigation with unsaved changes"). Tujuh form membuang isian lewat Back/latar/seret tanpa satu pertanyaan; taruhan tertingginya editor **Absensi** — Back di tengah menandai puluhan anggota membuang semuanya. Kata-katanya disetujui user lebih dulu. Obatnya `useJagaIsian(berubah, tutup)` + `ConfirmDestruktif` ber-`batalLabel="Lanjut mengisi"`; isian yang belum disentuh tetap tertutup LANGSUNG (A1 — penjaga yang bertanya tiap kali dilatih untuk diabaikan). **Jebakan yang menentukan desainnya: Back HP memakan entri history SEBELUM `close()` dipanggil.** Sheet yang bertanya lalu tetap terbuka tak lagi terdaftar, dan Back berikutnya pindah tab (form ter-unmount) atau keluar app — jadi `backAktif` dimatikan selama dialog bertanya & dinyalakan lagi saat "Lanjut mengisi". `ConfirmDestruktif`-nya WAJIB SAUDARA wadah sheet, bukan anaknya: klik di dialog menggelembung ke `onClick` wadah dan "Lanjut mengisi" langsung membukanya lagi. Seretan ditahan lewat opsi baru `useDragDismiss(onClose, { cegahTutup })`. **Galat inline** lewat `useGalatKolom` + `GalatKolom`; form WAJIB `noValidate` — `required` bawaan memunculkan gelembung berbahasa INGGRIS dan menahan submit sebelum handler app jalan, jadi galat inline tak pernah tampil. Warnanya pasangan toast galat (`text-neg`/`rose-400`) karena permukaan ini hanya lahir saat galat dan tak pernah dirender sapuan kontras mana pun. **Divalidasi TIGA arah**, tanpa flag MUTASI (mutasi bermakna ada di kode app): build SEBELUM penjaga → A2 merah 7/7; mutasi sumber `backAktif: !membuang` + `GalatKolom` bisu → **A4 merah 7/7 dgn "tab Kas RT → Beranda, dialog 1 → 0"** & B1 6/6; mutasi `useDragDismiss` abaikan `cegahTutup` + validasi Kas RT dicabut → A6 6/6 & B1–B4 (termasuk "MENGIRIM 1 permintaan tulis"). **Tiga cacat alat dibayar saat validasi:** (a) sapuan MATI di bagian B karena desync melempar app keluar — kini tiap form terisolasi try/catch jadi PROBE CACAT bernama (pelajaran ke-20); (b) **riak berantai**: satu cacat melahirkan 38 temuan (A5–A9 memvonis form yang sudah lenyap) — kini sesudah TIAP langkah A, form lenyap = sisa A berhenti & diakui, satu cacat satu baris; (c) pemulihan bagian B mencoba mengetuk Menu yang masih ditutupi overlay — kini mulai dari app segar kalau ada lapisan terbuka. **Form tulis BARU wajib memakai `useJagaIsian` + `useGalatKolom` dan masuk daftar `FORM` sapuan ini.** **14 Sep 2026 — dua tambahan.** (1) Mode EDIT transaksi Kas RT & edit anggota MASUK populasi (dulu diakui sbg batas "komponen sama, kata beda" — padahal kata yang beda itu persis yang tak pernah terukur); judul "Buang perubahan…" & tombol "Simpan Perubahan" hanya ada di mode edit, jadi pemicu yang meleset ke mode tambah pasti merah. (2) **Bagian C: HAPUS TARGET Kas RT** — tombolnya dulu LANGSUNG menghapus, satu-satunya aksi merusak di app yang lolos dari kanon `ConfirmDestruktif`. Kini bertanya (kata disetujui user); C1 wajib dialog & nol tulis, C2 Back menutup DIALOG saja, C3 Batal kembali ke sheet utuh — tombol merah SENGAJA tak pernah diketuk (CLAUDE.md melarang Hapus di data produksi, jadi validasi "sebelum" WAJIB lokal: build tanpa konfirmasi → **C1 merah "dialog: 0, tulis: 1"**). Tinggal di sini karena `audit:mundur` dikunci read-only. C2–C3 dilewati kalau C1 merah (disiplin riak berantai). Knob `HANYA=` untuk validasi, populasi saringannya dicetak. **9 form · 113 pemeriksaan · 0.** **B5 & B6 (14 Sep 2026, audit Web Interface Guidelines kedua) — galat inline buatanku sendiri ternyata BISU bagi pembaca layar, dan bagian B yang hijau tak bisa melihatnya karena ia hanya memeriksa keadaan SESUDAH.** `tampilkan()` memanggil `focus()` sinkron sesudah `setGalat`, jadi fokus MENDARAT sebelum React merender atributnya — terukur lewat `focusin`: `describedby: null, invalid: null`; dan Enter di kolom kosong yang SUDAH difokus memunculkan galat dgn NOL peristiwa fokus. B1–B3 hijau di keduanya karena atributnya memang ADA — cuma terlambat satu render. **Sapuan yang memotret keadaan akhir buta terhadap URUTAN; aksesibilitas yang dibacakan pada peristiwa wajib diukur PADA peristiwanya.** Obat: fokus dipindah di efek SESUDAH render; kalau kolomnya sudah difokus, pesan diumumkan lewat `umumkanSaja()` (region live `polite` PERMANEN milik Toaster, tanpa toast terlihat). Tutup-lalu-fokus-ulang SENGAJA ditolak: di HP itu menutup & membuka papan ketik. Divalidasi sebelum/sesudah: build lama → B5 merah di tiap form, B6 merah di form ber-`<form>` ("galat tampil tapi region polite berbunyi "" (peristiwa fokus: 0)"). **Cacat alat saat membangunnya:** percobaan pertama B6 mengosongkan kolom lewat kondisi terbalik, kolomnya berisi "1", dan Enter memvonis kolom BERIKUTNYA — terbaca dari "peristiwa fokus: 1" yang mustahil untuk kolom yang sudah difokus. |
| `audit:mati` | Keterbacaan label tombol saat `disabled` (terang+gelap, warga+bendahara) | Kedua audit kontras MELEWATI kontrol nonaktif secara eksplisit — sah, karena WCAG 1.4.3 mengecualikannya. Tapi "tak wajib" bukan "boleh tak terbaca", dan pengecualian itu berarti keadaan nonaktif **tak pernah diukur sekali pun**. Yang tersembunyi di baliknya: tombol masuk bendahara 3,79:1 saat "Memproses…", 3 tombol teks Kas Hadiran 2,2–2,7:1, dan perbaikan `.btn-brand:disabled` yang ternyata cuma dihitung untuk mode TERANG (4,32:1 di gelap). Ambang dilaporkan sebagai ambang APP, bukan "gagal WCAG" — disiplin yang sama dgn bagian teks-200% di `audit:reflow` |

**Lantai populasi di `sapu-semua` (3 Sep 2026).** Rantai ini pernah mencetak **24 hijau** dari jalan yang diam-diam mengukur SEPARUH populasinya — `sentuh` 410 → 360 kontrol, `sheet` 13 → 7 permukaan — dan tiap sapuan tetap keluar 0 karena memang tak ada temuan pada apa pun yang sempat diukur. Diperiksa ulang satu per satu, keduanya pulih; itu flake mesin, dan justru itu masalahnya: tak ada yang memberi tahu pembacanya bahwa laporan itu berdiri di atas populasi separuh. Cacat ke-23 dulu menutup populasi KOSONG (`PROBE CACAT`); populasi SEPARUH lolos sampai hari ini. Kini tiap sapuan punya pola + lantai (~95% garis dasar terukur) dan turun di bawahnya = MERAH. **Ketat, bukan longgar** — populasi app ini stabil antar-jalan (`sentuh` 410/412/410, `sheet` 13 selalu), jadi toleransi 15% justru meloloskan penurunan 12% yang memicu penjaga ini dibuat; kalau data memang bertambah, PERBARUI lantainya. **Pola yang tak cocok juga MERAH** (`POLA POPULASI HILANG`): keluaran sapuan yang berubah bentuk membuat penjaga ini buta, dan penjaga buta yang diam persis kelas cacat yang mau ditutup. Tiga sapuan sempat TANPA lantai — `lebar`, `reflow`, `gerak` — karena keluarannya tak menyebut satu pun angka populasi; **ditutup di hari yang sama** dgn menambahkan penghitung ke masing-masing (`118 konteks diperiksa` · `10 layar diperiksa` · `14 tab diperiksa`). Daftar `TANPA_LANTAI` sengaja DIPERTAHANKAN meski kosong: sapuan BARU yang belum mencetak populasinya ditaruh di sana supaya celahnya tercetak tiap jalan, bukan jadi catatan yang nyaman. **Sapuan yang tak mencetak berapa yang diukurnya TIDAK BISA dijaga** — ia boleh mengukur separuh lalu tetap melapor 0 temuan, dan itu persis bentuk cacat yang lantai ini dibuat untuk menangkap. Divalidasi MUTASI (`MUTASI=1` menaikkan tiap lantai 10× → semua sapuan berlantai WAJIB melapor POPULASI TURUN; terbukti 5/5 di jalur statis).

**Sumbu WAKTU (`JAM=…`, 20 Okt 2026).** Semua sapuan berjalan "hari ini", jadi
keadaan yang hanya lahir di hari tertentu tak pernah masuk populasi siapa pun.
`JAM=2026-10-24T15:00:00+07:00 npm run audit:kontras` memaku jam peramban
(harness `newCtx` → `ctx.clock.setFixedTime`); tanggal tak terbaca MELEDAK.
Lahir bersama label jadwal "Besok" · "Hari ini" · "Belum dicatat" — empat
tanggal disimulasikan dulu dan keempatnya menampilkan baris YANG SAMA, termasuk
#25 bertanggal lampau yang masih dipajang sbg "Jadwal Berikutnya". Uji kontrol:
tanpa JAM nol label, dgn JAM Sabtu "Hari ini", dgn JAM Selasa sesudahnya "Belum
dicatat". **UI yang bergantung TANGGAL wajib lewat sapuan ber-JAM** (H-1, hari-H,
sesudah lewat) — kalau tidak, hijaunya cuma berlaku untuk hari sapuan dijalankan.
**Sejak 22 Okt 2026 sumbu ini ikut `sapu-semua`**: `kata-patah@jan` & `mesin@jan`
berjalan dgn jam 15 Januari tahun DEPAN (dihitung, bukan dipaku) — sehari
sebelumnya dua cacat pergantian tahun ditemukan begitu jam dipaku ke Januari
(tanggal tahun lalu patah "28 Agu 202" / "6" @320px; target lewat dinilai
saldo hari ini → "Target tercapai!" palsu).

**Populasi EKSTREM (`EKSTREM=1`).** Tiap sapuan geometri mengukur DATA HARI INI
— 69 warga, nama pendek, nominal 6 digit — jadi "0 temuan" berarti "tak ada yang
patah untuk data yang kebetulan ada sekarang", bukan "tata letaknya tahan".
`EKSTREM=1 npm run audit:potong` / `audit:lebar` menekan BENTUK jawaban rest/v1
lewat harness bersama (`jawabEkstrem`): nama 36 karakter, keterangan panjang,
nominal ×`EKSTREM_SKALA` (default 100). Jumlah baris SENGAJA tak digandakan —
menyalin baris berarti id kembar & agregat uang bohong, dan itu melahirkan
"temuan" yang sebenarnya cacat alat. **Skalanya wajib dikalibrasi ke yang app
janjikan** (300 KK): percobaan pertama memakai ×1000 → "Rp16.352.000.000", dan
menyebut tata letak patah karena angka 16 milyar yang takkan pernah ada = temuan
karangan. Hasil nyata 20 Agu: nama panjang yang terpotong di baris daftar BUKAN
temuan (keputusan 360px yang sudah ada), tapi kaki stat hero — 3 kolom di kartu
carousel 284px — SALING MENIMPA mulai 8 digit; kini `HeroStats` menyusutkan
huruf seperlunya (`ukuranMuat`, lantai 9,6px), bukan membulatkan angkanya.

Yang ke-16 (20 Agu): `audit:lebar` melaporkan hero Talangan & Laporan Triwulan
"terpotong 52px" — palsu. `scrollWidth - clientWidth` ikut menghitung keturunan
`position:absolute`, dan yang meluber justru SPAN PROBE milik `FitAmount`
sendiri (visibility:hidden, sengaja dipasang di maxPx 48 untuk mengukur rasio);
angka yang terlihat duduk di 39px dan muat. Alat yang percaya `scrollWidth` akan
menyuruh orang membetulkan komponen yang justru sedang bekerja. Kini lebar teks
diukur lewat RANGE atas TEXT NODE yang benar-benar terlihat (disiplin sama
`audit:potong`), dan `bleed` IKUT DICETAK di laporan — sebuah baris bisa masuk
daftar SEMATA karena melewati content-box leluhurnya, dan tanpa angka itu
laporannya menyuruh orang mencari luapan yang tak kelihatan di kolom mana pun.

**Aturan alat:** kalau sapuan melaporkan temuan yang ternyata palsu, **betulkan ALATNYA**,
bukan kodenya. Sudah terjadi 12×: sampel kena border 1px, aturan dialog dikenakan ke halaman
penuh, probe mengambil dialog di belakang sheet, `.sr-only` terbaca "terpotong", pola rute
`supabase-*.js` meleset dari nama asli `vendor-supabase-*.js` (sapuan diam-diam menguji jalur
ONLINE lalu "lolos"), klik ditolak karena panel collapse masih beranimasi, klik pembuka
panel mendarat SEBELUM hidrasi lalu tak berbuat apa-apa, `audit:mati` menyapu SEMUA tombol
(termasuk yang tak punya gaya `disabled` sama sekali) lalu melaporkan label bottom-nav sebagai
gagal — populasi salah, ukuran benar — dan sampel `fill` di sapuan yang sama mendarat di AVATAR
baris daftar, bukan di fill tombol, sehingga rasionya avatar-lawan-latar ("1:1"). Karena itu
`audit:mati` kini hanya melihat tombol yang gayanya BENAR-BENAR berubah saat nonaktif, dan fill
diambil dari MODUS kisi di dalam kotak teks. Tiap gangguan jaringan di
`audit-masuk.mjs` menghitung berapa kali benar-benar terpasang, dan tiap prasyarat UI ditunggu
sampai MENGAKU tercapai (`aria-expanded="true"`), bukan diasumsikan dari satu klik.
Yang ke-10 (4 Agu): `audit:tulis` melaporkan KEDUA jalur tulis "menyerah diam-diam" padahal
keduanya memang menampilkan toast galat — probenya cuma membaca `[role="status"]`, sedangkan
Toaster mengirim toast GALAT ke region ASSERTIVE `role="alert"` dan wadah toast yang terlihat
sengaja TANPA role (anti-baca-dobel). Selektor lama justru satu-satunya tempat yang dijamin
kosong saat gagal. Kini ketiga permukaan dibaca, plus jeda 400ms karena label tombol pulih di
tick yang sama saat toast baru dipasang.
Yang ke-11 (6 Agu): `audit:kontras` melaporkan dua nominal 5,13 & 5,86:1 padahal keduanya duduk
di banner amber-50 / kartu putih (≈9:1). Latarnya bukan miliknya: uji occlusion cuma menguji
titik TENGAH elemen, sedangkan baris sampel tepi-BAWAH elemen yang tergulir ke bawah bar nav
dok mendarat di hairline atas bar (`line` #B8C4D3) — dan karena latar dipilih lewat MODUS,
7 titik hairline menang atas fill aslinya. Hit-test per-titik saja **cuma menyembuhkan
separuh**: kotak bar mulai di y=774 tapi garisnya dicat di y=773, DI LUAR border-box-nya, jadi
`elementFromPoint` dengan patuh menjawab "itu paragrafnya". Kini ada dua penjaga — hit-test tiap
titik, plus buang titik yang jatuh di PITA 2px tepat di luar kotak elemen `position:fixed`
(pita tepi, bukan seluruh kotak: lapisan `fixed inset-0` akan menelan semua titik). Dan karena
penjaga occlusion bisa jadi tempat temuan bersembunyi, elemen yang HABIS titiknya dihitung &
dilaporkan (`tak terukur: N`, rinciannya lewat `SHOW_BUTA=1`) — sapuan tak boleh menyempitkan
populasinya sendiri tanpa mengaku.
Yang ke-12 (6 Agu, muncul begitu judul seksi naik 16→18px dan tata letak bergeser ~6px):
baris Kas RT dilaporkan 2,99:1 padahal latarnya kartu gray-900 (≈15:1). Penyebabnya `clamp`
`Math.min(843, y)` di `perimeterPoints` — ia MEMINDAHKAN titik yang jatuh di luar layar ke tepi
bawah, jadi untuk elemen dua baris yang menggantung di bawah lipatan SELURUH baris sampel mid-y
menumpuk di y=843, tepat di tengah barisan glyph; piksel tepi-antialias lolos saringan
"mirip warna teks" (jarak 175) lalu menang jadi MODUS. **Titik di luar viewport bukan sampel
yang dipindahkan — ia sampel yang TIDAK ADA**, jadi kini DIBUANG (filter, bukan clamp).
Efek sampingnya langsung ketahuan lewat penghitung `tak terukur`: baris PALING BAWAH tiap
halaman jadi nol sampel, karena langkah gulir 640px tak menjamin layar terakhir utuh — ditutup
dengan satu pas tambahan ke DASAR halaman. Populasi 1.243 → 1.265.
Yang ke-13 (16 Agu, saat menambah jalur Absensi ke `audit:tulis`): probe melapor "PROBE CACAT:
form tak pernah terbuka" — bukan bug app, selektornya yang meleset. Jadwal punya DUA wujud
tombol proses: pil BERLABEL TEKS "Proses" untuk tarikan BERIKUTNYA, dan ikon-saja ber-aria-label
"Proses tarikan #N" untuk tarikan terjadwal lainnya. Data palsu cuma berisi satu tarikan → yang
dirender justru wujud pertama, sehingga `name: /Proses tarikan/i` tak pernah cocok. Kini
`/^Proses/i` (jangkar `^` supaya tak ikut menangkap "Memproses…" setelah diklik). **Pelajaran
yang berulang: satu aksi bisa punya lebih dari satu accessible name tergantung KEADAAN DATA —
periksa apa yang benar-benar dirender (screenshot + `innerText`), jangan percaya satu selektor.**
Sapuan tulis baru juga divalidasi lewat MUTASI (naikkan `BATAS_REQ_MS` 20s→300s → ketiga jalur
WAJIB melapor "TOMBOL TERKUNCI"); hijau tanpa mutasi tak membuktikan apa pun.

Yang ke-14 & ke-15 (20 Agu, saat membangun `audit:respon` bagian D): keduanya
sapuan yang menyalahkan app untuk perilaku yang justru benar. (a) "Cetak PDF DIAM"
untuk berkas yang sudah turun dalam **134 ms** — tak ada yang perlu diakui, kerjanya
selesai sebelum mata sempat mencari tandanya; `useAksiBerat` memang menahan
pemintalnya 250 ms supaya jalur ber-chunk-cache tidak BERKEDIP, dan kedipan itulah
yang terbaca murah, bukan menunggunya. Kini tanda sibuk hanya diwajibkan kalau
aksinya belum selesai dalam 1 detik. (b) "chunk RUSAK → diam selamanya" padahal
toastnya muncul: route perusak dipasang di halaman yang SAMA dengan uji sebelumnya,
sedangkan modul yang sudah pernah di-`import()` duduk di **module cache** peramban
dan tak pernah menyentuh jaringan lagi — yang terukur di sana bukan kegagalan chunk
melainkan PDF yang berhasil dibuat. Uji chunk-gagal WAJIB konteks BARU.

Yang ke-17, ke-18 & ke-19 (22 Agu, saat membangun `audit:mundur`) — ketiganya sapuan
yang menyempitkan populasinya sendiri tanpa mengaku. (a) `pulih()` memanggil
`loginWarga` tanpa syarat, padahal gate warga hidup di sessionStorage: pemulihan
sesudah "terlempar keluar" mendarat di app yang MASIH masuk, sapuan menunggu
`#warga-password` yang takkan pernah datang, lalu MATI di tengah jalan.
(b) Sapuan tak punya probe TAB AKTIF, jadi "Back menutup lapisan" dan "Back
MEMINDAHKAN TAB sehingga lapisannya ikut lenyap karena halamannya di-unmount"
terbaca identik (n turun ke 0) — dan yang kedua justru cacat. Lebih buruk:
temuan itu menyeret seluruh uji SESUDAHNYA ke halaman salah, dan hasilnya
terbaca sebagai "pemicu tak ada" — 8 lapisan, termasuk uji bertingkat
ConfirmDestruktif, terlewat diam-diam. Kini tab aktif dibaca dari
`aria-current="page"` dan tiap uji dikembalikan ke layarnya sebelum mulai.
(c) Uji bertingkat cuma MENGHITUNG lapisan, sehingga "yang atas tutup" (benar)
dan "yang BAWAH tutup sementara dialog merah bertahan" (cacat) sama-sama
menyisakan satu lapisan — sapuan dgn patuh melaporkan tumpukan ConfirmDestruktif
LULUS. Kini NAMA lapisan bawah direkam sebelum yang atas dibuka, lalu dibanding.
**Pola yang berulang: penghitung yang benar bisa menyembunyikan peristiwa yang
salah — sapuan wajib menyebut nama apa yang ia lihat, bukan berapa.**

Yang ke-20 (23 Agu): `audit:mundur` MATI dua kali berturut-turut saat diarahkan
ke PRODUKSI — `page.goto` timeout 30 dtk (ambang bawaan Playwright). Bukan
temuan palsu melainkan CRASH, dan itu lebih buruk: matinya sesudah bagian warga
selesai bersih, jadi bendahara tak pernah diuji sama sekali dan laporannya
berhenti di tengah tanpa mengaku populasinya tinggal separuh. Sapuan ini yang
paling banyak bernavigasi dari semua sapuan repo — tiap `pulih()` memuat app
dari nol, dan bagian D memuat ULANG di tengah — sementara tiap navigasi
produksi menempuh cold start + Supabase nyata. Kini `NAV_MS` 90 dtk saat sasaran
JAUH (30 dtk lokal) + `pergi()` yang mengulang navigasi SEKALI: gagal tunggal
tak boleh membunuh sisa populasi, gagal dua kali tetap menyerah keras karena itu
memang bukan cegukan lagi. **Pelajaran yang menyambung cacat ke-13 & ke-18:
sapuan yang berhenti di tengah dan sapuan yang menyempitkan populasinya sendiri
adalah penyakit yang sama — laporan hijau/pendek yang tak mengaku apa yang tak
sempat diperiksa.**

Yang ke-21 & ke-22 (23 Agu, saat membangun `audit:gestur`) — keduanya cacat
MEMBIDIK, dan keduanya nyaris melahirkan laporan "aman" yang palsu.
(a) Gestur ditembakkan ke `#root`, yang justru LELUHUR pembungkus `{...swipe}`:
peristiwa menggelembung ke ATAS, jadi handler App tak pernah kebagian. Jari
warga tak pernah "mengenai #root" — ia mengenai apa pun yang tercat paling atas
di titik itu. Kini sasaran diambil `document.elementFromPoint` (disiplin yang
sama sudah dibayar `audit:sentuh`). Percobaan berikutnya masih meleset karena
titik tengah layar Beranda jatuh di dalam BannerCarousel — satu-satunya komponen
yang memang `stopPropagation` — jadi sapuan menyalahkan komponen yang justru
sedang bekerja benar; kini kontrol digulir turun dulu & mencoba tiga ketinggian.
(b) Arah geser TETAP "ke tab berikutnya", padahal `swipeTab` DIJEPIT di kedua
ujung (`if (next) changeTab(next)`). Di Kas RT — tab terakhir — geser itu tak
mengubah apa pun, dan EMPAT lapisan dilaporkan "aman" padahal gesturnya tetap
tembus. Kini arahnya dipilih dari posisi tab: yang PUNYA tujuan. Temuan 6 → 10.
**Pelajaran: G1-kontrol menyelamatkan ketiganya.** Sapuan yang tak punya uji
kontrol tak bisa membedakan "app aman" dari "alatku tak pernah menyentuh
apa-apa" — dan keduanya mencetak nol.

Yang ke-23 (23 Agu, run PRODUKSI pertama `audit:gestur`): sapuan mencetak
"0 bermasalah" dari **6 dari 10 lapisan** — keempat yang terlewat semuanya
warga, jadi peran itu sebenarnya TAK PUNYA VONIS sama sekali. Sebabnya jeda
TETAP di `muat()`/`keTab()`: cukup untuk localhost, tidak untuk produksi, jadi
sapuan mulai berburu pemicu saat halaman MASIH mencetak skeleton (terbaca
telanjang di G1: sasaran hit-test-nya `DIV.skeleton`). Dua perbaikan, dan yang
kedua yang penting: `tungguIsiNyata()` menunggu skeleton habis alih-alih jeda
tetap, DAN satu peran yang menyumbang NOL lapisan kini jadi `PROBE CACAT` yang
membuat sapuan keluar MERAH. Sebelumnya daftar `dilewat` memang tercetak — itu
yang menyelamatkan pembacanya — tapi exit code-nya tetap 0. **Sapuan tak boleh
LULUS dari populasi kosong: laporan hijau tanpa populasi itu kepercayaan palsu,
bukan hasil.**

Yang ke-24 (24 Agu 2026, sesudah Login digambar ulang): gerbang "ketik: warga"
dibuang, dan bersamanya kolom `#warga-password` — **kait yang dipakai SELURUH
sapuan untuk masuk sebagai warga.** Dua puluh sapuan mati serentak, dan bukan
sebagai temuan melainkan `TimeoutError` di `loginWarga`, sesudah perubahannya
TER-DEPLOY. Kerusakannya jauh melebihi satu selektor: harness sudah punya
`loginWarga()` justru supaya ada SATU pintu, tapi **13 sapuan menyalin sendiri
lima baris alur login itu** ke dalam berkasnya masing-masing. Duplikasi yang
hari ditulisnya tak berbiaya apa pun, dan yang justru membuat satu perubahan UI
mustahil diperbaiki di satu tempat.

Obatnya dua lapis. (1) Kaitnya kini `id="masuk-warga"` yang DIDEKLARASIKAN di
`Login.tsx` sebagai kontrak, dengan komentar yang menyebut siapa yang
bergantung padanya — sebelumnya kontraknya tak tertulis di mana pun, jadi tak
ada yang bisa melanggarnya secara terlihat (kelas yang sama dgn tier z-index
tanpa nama). (2) Ketiga belas salinan inline diganti panggilan `loginWarga()`.
**Kaitnya WAJIB `id`, BUKAN teks tombol** — teks berubah di pass penyuntingan
kata, dan `getByRole('button', { name: 'Masuk Sekarang' })` akan membunuh
seluruh sapuan lagi tanpa satu pun tanda.

Satu hal yang menyelamatkan keadaan ini justru kegagalannya yang KERAS: sapuan
mati dengan jejak tumpukan, bukan melaporkan "0 bermasalah" dari populasi nol
— persis cacat ke-23. Kalau `loginWarga` dulu ditulis "toleran" (mis.
`.catch(() => {})` lalu lanjut), hari ini kita akan punya dua puluh laporan
hijau yang tak pernah menyentuh app. **Kait yang hilang harus MELEDAK, jangan
dilewati.**

Efek sampingnya satu perbaikan gratis: pemangkasan slide promo 6 → 1 melarutkan
pengecualian §2.5.8 pada indikator carousel yang selama ini disengaja
("7 × 44 = 308px, jadi bilah navigasi selebar layar"). Dgn 2 slide, 2 × 45 =
90px. Ruang sampingnya kini digerbang `count <= 3`, sehingga kompromi lamanya
kembali sendiri kalau carousel tumbuh lagi. **Pengecualian yang lahir dari
sebuah ANGKA wajib digerbang oleh angka itu, bukan dipaku jadi tetap** — kalau
tidak, ia hidup terus lama sesudah alasannya mati.


Yang ke-25 (24 Agu 2026, sesudah palet app pindah ke rona Hutan): sapuan
kontras dijalankan untuk menjaga PALET, dan yang tertangkap justru dua cacat
dari redesign LOGIN yang sudah ter-deploy sehari sebelumnya — `text-white/55`
pada label "atau" (4,13:1) dan `placeholder-white/55` (4,32:1), dua-duanya di
bawah AA 4,5. Palet barunya sendiri: 2.165 sampel `kontras-deep`, NOL gagal.

Pelajarannya bukan "alpha 55 terlalu rendah". Kedua nilai itu LOLOS di tempat
mereka lahir — kartu putih — dan gagal begitu dipindahkan ke permukaan HIJAU
tanpa diukur ulang. **Alpha bukan warna; ia baru jadi warna setelah bertemu
permukaannya. Menyalin `/55` antar permukaan sama saja menyalin angka kontras
yang tak pernah dihitung.** Setiap kali sebuah elemen pindah ke latar baru,
nilai alpha-nya WAJIB diukur ulang, bukan dibawa serta.

Catatan kedua, tentang palet: yang digeser cuma RONA (hue 264 → 158), dengan
L tiap langkah dikunci di nilai Tailwind aslinya lewat OKLCH. Itu sebabnya
1.255 pemakaian kelas abu berubah wajah tanpa satu pun rasio kontras bergerak.
**Kalau palet digeser lagi: geser hue, jangan sentuh L.** Chroma-nya di-taper
di ujung terang (`min(1, (1-L)*4.5)`) — tanpa itu `gray-50` keluar #EBFFF3,
mint terang yang terbaca hijau muda di atas kartu putih, bukan abu.

Dan penjaga yang bekerja diam-diam: `warnaCetak.test.ts` langsung merah karena
`warnaCetak.ts` masih memegang kanvas lama. Tanpa uji itu, seluruh PDF & Excel
laporan akan tetap dicetak dengan kanvas palet lama tanpa ada yang sadar —
**cermin token wajib punya uji yang menguncinya ke tokennya.**


Yang ke-26 (24 Agu 2026): komentar `sunken` di tailwind.config.js mencatat
"**9 pass naik-turun L kanvas tak pernah selesai**", dan menyimpulkan sebabnya
"dua bahasa visual campur — bukan nilai L". Kesimpulan itu benar arahnya tapi
berhenti terlalu awal. Sebab sesungguhnya: app ini memakai sistem pemisahan
**FLAT** (kanvas polos + kartu putih murni + hairline sebagai SATU-SATUNYA
pemisah) untuk mengejar hasil bermazhab **TONAL** (Revolut/Mercury/Linear —
kartu membawa jejak rona kanvas, dipisahkan LANGKAH NADA + bayangan bertinta).
Dua mazhab itu tak pernah bertemu di nilai L berapa pun. Sembilan pass itu
mencari angka untuk soal yang bukan soal angka.

Bukti bahwa arahnya memang tonal datang dari sistem yang justru dikutip komentar
itu sendiri: **Material 3 sudah pindah ke tone-based surfaces** — tujuh peran
(`surfaceContainerLowest` … `surfaceContainerHighest`), `surfaceVariant`
dihapus, dan model overlay-berbasis-elevasi (`surfaceTintColor`) dimatikan;
defaultnya kini `null` dan pemisahan datang dari langkah nada. Jadi "MATERIAL-
FLAT ala Google" menggambarkan generasi Material yang LAMA; Google sendiri
sudah meninggalkannya.

Sesudah app pindah ke mazhab tonal, **hairline WAJIB mundur** (#B7C8BD →
#D3E0D8). Kalau tidak, ada dua sistem pemisahan berebut satu tepi dan hasilnya
justru lebih berisik daripada sebelum diperbaiki. **Kalau nanti terasa kurang
"nendang": geser LANGKAH NADA (kanvas vs kartu) atau bayangannya — JANGAN
menggelapkan hairline lagi. Itu jalan yang sudah dicoba sembilan kali.**

(30 Agu 2026: nasihat ini SUDAH dijalankan sampai habis — lihat pelajaran
ke-32. Langkah nada digeser dua kali, keluhannya tetap kembali. Tuas
berikutnya BUKAN L lagi, melainkan KROMA.)

Aturan itu langsung diuji di hari yang sama: user menilai versi pertama "kurang
tegas". Yang digeser LANGKAH NADA-nya (terang 2,75% → 6,3% L; gelap 8,1% →
12,0% L) + bayangan (.10/.13 → .14/.17), dan hairline TIDAK disentuh sama
sekali. Sekali geser, selesai — bandingkan dengan sembilan pass sebelumnya
yang menggeser tuas yang salah.

Satu batas mazhab yang penting: `warnaCetak.line` SENGAJA dilepas dari token
`line`. Di layar kartu dipisahkan nada + bayangan, jadi hairline boleh whisper.
Di KERTAS tak ada langkah nada (kertasnya putih) dan tak ada bayangan — garis
itu satu-satunya pemisah yang tersisa, dan whisper hilang di fotokopi. Ujinya
diubah dari kesamaan persis menjadi ARAH (garis cetak tak boleh lebih terang
dari garis layar). **Mazhab adalah properti MEDIA, bukan properti app.**


Yang ke-30 (26 Agu 2026) — **pass "KONTRAS MAKSIMAL" (4 Agu) sudah GUGUR
berbulan-bulan tanpa satu pun sapuan protes.** Seluruh angkanya dihitung lawan
kartu gelap LAMA `#111827`. Waktu palet pindah ke rona Hutan, kartu gelap naik
ke `#22342A` — lebih terang — dan tiap rasio ikut turun ~25%:

    gray-400 remap  8,85 → 6,58   (132 pemakaian, teks sekunder gelap)
    rose-400 remap  9,38 → 6,97   (nominal uang KELUAR)
    emerald-400     9,23 → 6,86   (nominal uang MASUK, 45 pemakaian)
    nonaktif        9,27 → 6,89
di permukaan TERBURUK (sheet `#26362D`) malah 6,36 / 6,74 / 6,63.

Kenapa senyap: `audit:kontras` menjaga **AA (4,5)**, sedangkan yang hilang
adalah **AAA (7)** — ambang yang dipilih app ini sendiri. **Sapuan hijau cuma
membuktikan apa yang diukurnya, bukan apa yang kita niatkan.** Ambang yang
tak dijaga alat sama dengan ambang yang tak ada.

Pelajaran yang lebih besar: **mengubah warna PERMUKAAN membatalkan tiap
angka kontras yang pernah ditulis di atasnya.** Daftar "yang harus diukur
ulang saat kanvas/kartu bergeser" bukan cuma teks yang jelas berubah — ia
mencakup SELURUH tabel remap, termasuk yang dulu disimpulkan "sudah aman, tak
disentuh" (persis nasib emerald-400: aman di kartu lama, jatuh di kartu baru,
dan karena tak pernah punya baris remap ia juga tak pernah ditengok lagi).

Diukur di permukaan TERBURUK, bukan terbaik: sheet `#26362D`, bukan kartu.
Semua dinaikkan dengan rona & kroma DIKUNCI di OKLab — cuma L yang bergerak —
jadi keluarga warnanya tak bergeser sedikit pun.

Sekalian: LIMA neutral HIDUP masih di keluarga BIRU (rona ~210°) di atas
kanvas hijau — sisa sebelum migrasi rona: remap `.text-gray-400` terang
`#41505F`, isian `.inset-soft` `#E9EEF5`, `.skeleton` `#E9ECEF`,
`.skeleton-bar` `#D6DADE`, teks nonaktif `#B4BCC8`. Netral biru di atas
kanvas hijau terbaca KOTOR, dan itu tak akan pernah dilaporkan sapuan
kontras mana pun — rasionya sempurna, ronanya yang salah. **Cari sisa migrasi
lewat RONA, bukan lewat rasio.**

Yang ke-29 (26 Agu 2026, sesudah tangga spasi) — **`AvatarPeci` tampil dengan
EMPAT bentuk sudut berbeda di app yang sama**, karena ukuran & radius dikirim
lewat `className` oleh pemanggil: `w-8 rounded-lg`, `w-9 rounded-xl`,
`w-10 rounded-xl`, `w-11 rounded-2xl` — dan inisialnya SELALU `text-subtitle`
(18px), jadi avatar 32px sesak dan avatar 48px kosong. Tak satu pun pemanggil
salah. **Yang salah adalah keputusan itu boleh diambil di tempat pemanggil.**

Ini persis alasan yang sudah tertulis di komponen itu sendiri untuk prop
`sorot` (dua utility `ring-*` beradu, warna emas diam-diam kalah). Alasannya
sudah ada, cuma belum diterapkan ke sumbu kedua. **Kalau sebuah komponen
sudah pernah mengajari "ini WAJIB lewat prop", periksa properti lain yang
masih dititipkan lewat `className`.** Sekarang `ukuran` satu angka; bentuk &
ukuran inisial diturunkan darinya.

Tangga bentuk: `lg(8) · xl(12) · 2xl(16) · 3xl(24) · full`. Tak ada `md`(6) —
selisih 2px dari lg bukan bentuk, cuma kebisingan. Untuk tile PERSEGI radius
DITURUNKAN dari sisinya (±30%): 28–44px → xl · 48–72px → 2xl · >=76px → 3xl.
`rounded-full` selalu lolos: itu keputusan "benda ini bulat" (avatar, titik,
pil), bukan keputusan radius. Waktu aturan ini pertama dijalankan, tile 44px
di app ternyata punya TIGA radius berbeda. Dijaga `npm run audit:bentuk`.

Tangga gerak: `0.12 · 0.16 · 0.24 · 0.40 · 0.60s` — dari 24 durasi, ENAM di
antaranya di dalam rentang 60ms (0.12/0.14/0.15/0.16/0.17/0.18). Mata tak bisa
membedakannya; yang hilang bukan ketelitian tapi TEMPO. Aturan: **KELUAR
selalu satu anak tangga di bawah MASUK.** >= 0.9s (shimmer, sheen, blob,
konfeti) sengaja BEBAS — itu suasana, bukan umpan balik atas perbuatan warga,
jadi bukan tempo.

Dua tuas, dan keduanya MENIMPA bukan menambah: `--dur-*` di `:root` untuk
animasi CSS, dan `theme.transitionDuration` (DI LUAR `extend`) untuk utility
Tailwind. Selama `duration-150/200/300/700` masih ada, tak ada yang mencegah
durasi ke-25 lahir minggu depan — persis cara 24 yang pertama lahir.

Perubahan yang PALING terasa dari sesi ini bukan radius: `.rise` (animasi
baris daftar) turun 0.5s → 0.24s. Dengan stagger 10 × 0.035s, baris terakhir
dulu selesai di 0.85s. Itu bukan "halus", itu lambat.


Yang ke-28 (26 Agu 2026, sesudah tangga tipografi) — **spasi yang "hampir sama"
lebih merusak daripada spasi yang salah.** App ini punya 29 nilai jarak berbeda:
`gap-1.5` di satu baris, `gap-2` di baris sebelahnya, `p-3.5`/`p-4`/`p-5` untuk
tiga kartu yang perannya identik. Tak satu pun sapuan lama peduli — semuanya
muat, semuanya bisa disentuh, `audit:potong` hijau. Yang rusak justru yang
dilihat mata: selisih 2px TIDAK terbaca sebagai hierarki, ia terbaca sebagai
kebisingan. Itu sebagian besar dari "kok masih terasa biasa saja".

Tangga spasi: `0.5 · 1 · 2 · 3 · 4 · 5 · 6 · 8` (2/4/8/12/16/20/24/32px).
Sengaja tak ada 1.5 / 2.5 / 3.5 / 7. Yang di antara dua anak tangga DINAIKKAN,
bukan diturunkan — app premium lebih lapang, bukan lebih rapat.

TIGA GOLONGAN, dan cuma yang pertama diatur — ini bagian yang paling mudah
salah: **memaksa golongan dua & tiga ke tangga irama itu perusakan, bukan
kerapian.** (1) IRAMA: jarak antar-isi nyata, wajib di tangga. (2) FUNGSIONAL:
angka yang lahir dari ukuran komponen lain — ruang bebas bottom-nav, inset ikon
di dalam input, safe-area. (3) GAMBAR: geometri ilustrasi dekoratif
(`AbsensiArt`, `TarikanArt`, kerangka indikator) — membulatkan itu sama saja
dengan membulatkan titik path SVG. Dari 28 "nilai arbitrer" yang terlihat di
grep pertama, 15 ternyata golongan tiga. **Hitung dulu, baru vonis.**

Dijaga `npm run audit:spasi` (statis, ikut `periksa`). Pola yang sama dengan
tangga tipografi: nilai di luar tangga dibikin MUSTAHIL, bukan dijanjikan
tidak dipakai.

NILAI TERIKAT yang wajib ikut bergeser saat bantalan baris berubah —
ketiganya tak dijaga sapuan mana pun, jadi harus diingat: `[--di-l:*]` /
`[--di-r:*]` (inset garis pemisah; meleset = garis tak sejajar isi),
`[contain-intrinsic-block-size:auto_*px]` (tinggi cadangan), dan bantalan
KERANGKA yang harus mencerminkan baris aslinya (beda = `audit:lompat`).

**Tinggi cadangan = tinggi ISI, TANPA padding** (17 Okt 2026). Peramban
menambahkan padding baris DI ATAS nilai itu. Keempat daftar ber-
`content-visibility` (Kas RT, Jadwal warga, Kelola Anggota, editor Absensi)
memakai tinggi baris UTUH, jadi tiap baris yang belum pernah tercat
dicadangkan 24–36px terlalu tinggi dan halaman 604 / 1.232 / 1.584 / 860px
terlalu panjang sampai digulir habis. Tak terlihat di baris mana pun (yang
tercat identik), hanya di bilah gulir & lompatan jauh. Ukur lewat
`checkVisibility({ contentVisibilityAuto: true })` pada anak baris (false =
dilewati) dan panjang gulir sebelum/sesudah digulir habis; **probe yang
mengukur baris di luar layar membaca PLACEHOLDER, bukan barisnya.**

Baris daftar padat memakai anak tangga RINGKAS (`p-3`), bukan anak tangga
kartu (`p-5`). Waktu p-3.5 dinaikkan ke p-4 di Jadwal, dua nama warga
terpotong 10–14px @390px — bukti bahwa "lebih lapang" bukan aturan buta:
kartu lega, baris padat.

Satu temuan `audit:potong` yang TIDAK berasal dari sesi ini: 6 label bulan di
Kas RT terpotong pada teks 200%. Diverifikasi dengan `git stash` + build
ulang — jumlahnya identik sebelum & sesudah. Ambang itu di ATAS AA (bukan
syarat WCAG), jadi dibiarkan terbuka alih-alih diam-diam diklaim.
**DITUTUP `26a17a3`, dan diverifikasi ulang 3 Sep 2026** — catatannya sempat
hidup sbg "masih terbuka" berbulan-bulan sesudah lunas. Bukti: pada font
dasar 32px @360px, 3 dari 6 label disembunyikan (`visibility`, slotnya tetap
memakai ruang) dan **ketiga yang tersisa ber-`overflow: visible`**, jadi
teksnya meluber ke slot tetangga yang kosong alih-alih terklip — sumbu
terbaca `Apr · Jun · Agu`, utuh. **Jebakan pengukuran yang nyaris membuatku
melaporkannya masih rusak:** membandingkan lebar teks dgn `clientWidth`
elemennya sendiri akan selalu berteriak "terpotong 20-24px", padahal
meluber itu justru OBATNYA. Yang menentukan `overflow`, bukan selisih lebar.


Yang ke-27 (26 Agu 2026, **DIKOREKSI 5 Sep 2026**) — soal deploy.

**KEADAAN SEKARANG: `git push` ke `main` MEN-DEPLOY ke produksi.** Integrasi Git
Vercel tersambung, dan alias `hadiran-rt.vercel.app` ikut ke deployment itu
tanpa promosi manual. Terukur 5 Sep 2026: commit `7485c76` di-push 07:15:40,
deployment `esgcnl26d` lahir **07:15:44** — empat detik kemudian, dan
`vercel --prod` TIDAK dijalankan sekali pun untuk perubahan itu.

**Yang ditulis di sini sebelumnya ("DEPLOY TIDAK OTOMATIS") BENAR pada
zamannya** — 24 Agu 2026 diverifikasi keras: push, ditunggu 7 menit, nama aset
tak bergerak. Sesuatu tersambung di antara kedua tanggal itu. Catatan ini
ditulis ULANG, bukan ditambahi, karena catatan yang menunjuk mekanisme MATI
menyesatkan sesi berikutnya (aturan ke-10 di skill).

**AKIBAT YANG LANGSUNG MENGGIGIT: "push bebas, deploy sekali" sudah TIDAK BISA
dijaga.** Aturan user 19 Agu — commit sebanyak apa pun, PUSH hanya SEKALI di
akhir sesi — kini bukan soal kerapian melainkan satu-satunya rem yang tersisa:
tiap push membatalkan cache service worker warga & memunculkan toast versi
baru. Sesi 5 Sep melanggarnya 3× sebelum sadar.

**Menjalankan `vercel --prod` SESUDAH push membuat deployment KEDUA** dari
sumber yang sama. Tak berbahaya (hash aset identik kalau sumbernya identik,
jadi warga tak mengunduh ulang apa pun) tapi mubazir — dan itulah "dua
deployment dari satu perintah" yang sempat dilaporkan sbg anomali tak
terjelaskan di sesi yang sama, sebelum korelasi waktunya diperiksa.

Deploy manual masih sah & kadang perlu (mis. mengirim tanpa push, atau
mengirim ulang): `vercel --prod --yes` dari akar repo.

Pelajaran yang lebih besar dari satu perintah: **"push berhasil" bukan bukti
"live".** Bukti live cuma satu — MENGAMBIL produksi lalu memeriksa isinya:

    curl -s "https://hadiran-rt.vercel.app/?v=$(date +%s)" | grep -oE '#E4ECE7|assets/index-[A-Za-z0-9_-]+\.js'

Bandingkan hash aset & nilai kanvasnya dengan `dist/index.html` lokal. Kelas
yang sama dengan cacat ke-23 & ke-25: melaporkan hijau dari langkah yang tak
pernah benar-benar diperiksa. Vonis WAJIB dari keadaan produksi yang TERLIHAT,
bukan dari exit code perintah sebelumnya.

Verifikasi itu juga yang menemukan tiga nilai kanvas yang tak ikut pindah saat
palet berganti — `theme-color` statis (#FAFBFC, bahkan tak pernah sama dengan
kanvas mana pun), `theme-color` mode gelap (#030712), dan PNG splash iOS yang
DI-BAKE pada tone lama. **Daftar "kanvas WAJIB sama di sini" belum lengkap
kalau berhenti di CSS**: ia mencakup dua meta theme-color dan aset yang
di-bake. Regen splash lewat `node scripts/gen-splash.mjs`, lalu verifikasi
PIKSEL-nya — jangan percaya baris "ok →" milik generatornya sendiri.



Yang ke-31 (30 Agu 2026) — **shell luring TAK PERNAH masuk cache di kunjungan
pertama, dan sapuan yang seharusnya menjaganya melaporkan hijau selama itu.**

Mekanismenya deterministik, bukan sesekali. `index.html` meminta entry chunk +
vendor-react + CSS pada **+180 ms**; service worker baru mengontrol halaman
**~+250 ms** — ia didaftarkan dari React (`PwaUpdatePrompt`), jadi SELALU
sesudah ketiganya. Ketiganya lewat tanpa dicegat dan tak pernah masuk cache,
sementara `APP_SHELL` TULISAN TANGAN tak mungkin menyebutnya: nama chunk
ber-hash isi berubah tiap build. Warga yang memasang app lalu kehilangan sinyal
sebelum kunjungan kedua mendapat **splash yang tak pernah hilang**.

**Pelajaran alat, dan ini yang paling mahal: uji luring yang MENGEMULASI luring
bukan uji luring.** `ctx.setOffline(true)` tidak memutus fetch milik service
worker. Probe pertamaku dengan patuh melaporkan "shell BOOT" — lima run
berturut-turut — dan aku sempat mengatakannya. Yang membongkarnya satu angka
yang tak bisa dijelaskan: **cache tumbuh 0 → 16 aset selama fase "luring"**.
Menambah 16 berkas segar tanpa jaringan itu mustahil, jadi yang bohong alatnya.
Begitu servernya benar-benar DIBUNUH, vonisnya berbalik: GAGAL BOOT, 3/3.
**Kalau sebuah angka dalam laporanmu sendiri mustahil, itu bukan detail — itu
vonisnya.**

Perbaikannya, dan tiap bagiannya menutup jebakan yang berbeda:
- **SHELL & VERSI disuntik saat BUILD** (`swManifest` di vite.config.ts). Kalau
  kaitnya tak ketemu, build **MELEDAK** — daftar kosong yang lolos diam-diam
  mengembalikan persis bug ini (pelajaran ke-24: kait yang hilang harus meledak).
- **Apa yang dipracache ditentukan STRUKTUR, bukan ambang karangan**: graf impor
  statis entry + dynamic import **KEDALAMAN-1** (halaman, dari `lazy()` router).
  Chunk berat di-`import()` dari DALAM halaman, satu tingkat lebih dalam — jadi
  "yang dibutuhkan untuk MEMAKAI app" dan "fitur ekspor yang boleh menunggu
  sinyal" terpisah sendirinya, tanpa mencocokkan nama berkas. 40 berkas/733 kB;
  exceljs (941 kB), PDF triwulan (399 kB), html2canvas (201 kB) tetap di luar.
  Percobaan pertama cuma memracache graf STATIS: shell memang boot, lalu app
  langsung jatuh ke ErrorBoundary — 12 chunk halaman hilang, 3/3 run.
- **Navigasi TIDAK boleh menyimpan balasan jaringan.** Dulu `put('/index.html')`
  tiap navigasi online: sesudah deploy, SW LAMA (masih menunggu konfirmasi user)
  menerima index.html BARU lalu menaruhnya di cache LAMA — shell tersimpan jadi
  merujuk chunk yang tak pernah ada di cache itu. Shell hanya boleh datang dari
  install, sehingga index.html & chunk di satu cache selalu sezaman.
- **`ignoreVary` di tiap `caches.match`.** Aset disimpan lewat `addAll` (fetch
  dari dalam SW, TANPA header `Origin`), sedangkan permintaan modul
  ber-`crossorigin` MEMBAWA `Origin`, dan `vite preview` membalas `Vary: Origin`.
  Tanpa opsi ini shell yang SUDAH ADA di cache tetap tak tersaji — 3/3 run mati
  di splash walau `entry ADA di cache: true`. **Mengujinya lewat
  `new Request(url)` MENIPU**: konstruktor tak memasang `Origin`, jadi ia cocok
  padahal permintaan sungguhan tidak. (Vercel TIDAK mengirim `Vary: Origin` —
  jebakan ini nyata di lokal, dan itu membuat sapuan lokal lebih ketat daripada
  produksi, bukan sebaliknya.)

**Sapuan yang memblokir service worker BUTA terhadap biaya install.**
`audit:muat` memakai `serviceWorkers: 'block'`, jadi angkanya tak mengatakan
apa pun tentang pracache; melaporkannya sbg "tak ada regresi" akan jadi
kepercayaan palsu. Diukur terpisah dgn SW HIDUP (400 kbps, CPU 4×):
FCP 528 → 532 ms · siap-pakai 3049 → 3047 ms · shell siap-luring 5,6 → 6,6 dtk.
Yang 5,6 dtk itu shell LAMA yang "siap" tanpa satu pun skrip di dalamnya.

**BATAS BUKTI, diakui:** bukti dijalankan lawan `vite preview`, yang membalas
`Cache-Control: no-cache` sehingga cache HTTP tak bisa menyelamatkan apa pun —
itulah yang membuat kegagalannya telanjang. Produksi membalas
`immutable, max-age=31536000` untuk aset ber-hash, jadi di sana cache HTTP bisa
IKUT menutupi kegagalan selama entrinya belum dibuang. Yang diperbaiki mengubah
"selamat karena keberuntungan cache HTTP" jadi "selamat karena dirancang".

**Sapuan yang dikunci `chmod a-w` TIDAK dibuka diam-diam.** `audit-luring.mjs`
salah satu dari 13 sapuan read-only; detektornya dipasang sbg sapuan BARU
(`audit:luring-pertama`), bukan dgn membuka kunci yang dipasang sengaja.



Yang ke-32 (30 Agu 2026) — **"kurang nendang" ternyata bukan soal KONTRAS,
tapi soal WARNA. Tuas yang benar KROMA, bukan L.**

Keluhan kalimat yang sama datang untuk KETIGA kalinya (16 Jun, 26 Agu, 30 Agu).
Dua jawaban pertama sama-sama menggeser L — `#DCE1EA→#D4DAE4`, lalu langkah
nada 2,75% → 6,3% — dan pelajaran ke-26 bahkan menuliskannya sbg nasihat untuk
kejadian berikutnya. Nasihat itu diikuti, dan keluhannya tetap kembali.

Yang belum pernah diukur sampai hari ini:

    kanvas  L*90,3%  C=0,0134
    hero             C=0,0883      ← 6,6× lebih berwarna

Layarnya satu blok hijau pekat berdiri di padang abu. Warga tidak sedang
mengeluh kartunya menempel di kanvas; ia mengeluh layarnya PUCAT. Dua hal itu
terdengar sama di telinga dan menuntut tuas yang berbeda.

Kanvas `#D8E2DC` → `#CFE6D8`: kroma 0,0134 → 0,0308 (2,3×), **L & rona
DIKUNCI** di OKLab. Karena L terkunci, tak ada satu pun rasio yang turun —
`#005044` 7,10 → 7,16 · `#75320B` 7,14 → 7,20 · `#34453B` 7,68 → 7,75. Itu
seluruh alasan memilih tuas ini: ia menambah "hidup" tanpa membelanjakan
kontras sepeser pun.

**Bandingkan varian yang TIDAK dipilih**, karena di situ pelajarannya: varian
"langkah nada 13%" menjatuhkan `#34453B` di kanvas ke **6,64** — di bawah
ambang AAA app — dan **tak satu pun sapuan akan protes**, karena
`audit:kontras` menjaga AA 4,5. Pelajaran ke-30 mau terulang, dan kali ini
ketahuan SEBELUM dikerjakan justru karena tiap varian diukur dulu, bukan
digambar lalu dipilih dengan rasa saja.

**Gamut itu batas nyata, bukan formalitas.** Nilai gelap yang pertama dirender
(`#001A09`, C diminta 0,055) terpotong sRGB dan ronanya melenceng 157,8° →
153,4°. Yang dipakai `#00190B`: C 0,0446, rona bergeser 0,6°. **Sesudah
mengonversi OKLab→sRGB, periksa apakah hasilnya terpotong** — kalau ya, rona
yang tadi "dikunci" sebenarnya sudah lepas.

**TITIK SINKRON KANVAS — sepuluh, dan berhenti di CSS berarti gagal**
(pelajaran ke-27): `body` · `.app-bg` · token `sunken` · `warnaCetak.ts`
(dikunci `warnaCetak.test.ts`) · `manifest.background_color` ·
`landing.html --canvas` & `--alt-bg` · `index.html` theme-color statis ·
splash inline · `gen-splash.mjs` BG · `useTheme` (gelap). Splash PNG di-BAKE
pada tone kanvas, jadi WAJIB diregenerasi & **pikselnya diperiksa** — bukan
dipercaya dari baris "ok →" milik generatornya.

**DITUTUP 30 Agu 2026** (`9d83587`) — dan penutupannya membatalkan targetnya
sendiri. Mengejar 12 % lewat KARTU mendaratkannya 0,8 % L dari sheet (hierarki
kanvas<kartu<sheet runtuh) DAN menjatuhkan `gray-400` ke 5,22; lewat KANVAS ia
menabrak gamut sRGB (rona melenceng 157,2° → 152,9°), yaitu membayar dgn kroma
yang baru saja dipilih. Yang dikerjakan dua tuas yang tak menyentuh kartu:
kanvas `#00190B` → `#001709` (langkah 7,6 % → 8,3 %, setara sisi terang) + ring
kartu gelap `.10` → `.16` (tepi lawan kanvas 1,63 → 2,01:1). Nol rasio bergerak
turun. **Pelajarannya: angka target yang diwarisi dari catatan WAJIB diuji
kelayakannya dulu — 12 % itu tak pernah bisa dicapai, dan mengejarnya buta akan
merusak dua hal sekaligus.** Catatan aslinya di bawah ini dipertahankan.

**(ASAL TEMUAN) langkah nada GELAP tak sesuai catatan.** Pelajaran ke-26
mencatat langkah nada gelap dinaikkan ke **12,0 % L**. Angka itu benar untuk
`#22342A`, tapi kartu tidak memakai nilai itu: `gray-900` = `#192920`, dan
langkah aslinya **7,6 % L** — lebih KECIL daripada sisi terang (8,4 %).
Perbaikannya (varian "C") sengaja TIDAK dikerjakan bersama pass ini karena ia
punya biaya sendiri: teks sekunder `gray-400` di kartu gelap sudah **6,06:1**
hari ini (di bawah AAA), dan menaikkan permukaan kartu menurunkannya lagi ke
5,07–5,22. **Kalau dikerjakan, tintanya WAJIB ikut naik** — pelajaran ke-30
lagi: mengubah permukaan membatalkan tiap angka di atasnya.



Yang ke-33 (30 Agu 2026) — **ambang AAA app tak pernah DIUKUR, dan itu sebab
tiga pelajaran sebelumnya bisa terjadi diam-diam.**

Seluruh sapuan kontras memvonis `need = large ? 3 : 4.5` — murni WCAG AA —
sementara app menyatakan ambangnya sendiri **AAA 7:1** sejak 4 Agu. Ambang yang
tak dijaga alat sama dengan ambang yang tak ada. Biayanya sudah dibayar: ke-25
(alpha `/55` pindah permukaan → 4,13), ke-30 (SELURUH tabel remap gugur waktu
kartu gelap naik, `gray-400` 8,85 → 6,58), dan dua kali nyaris hari ini.

Datanya SUDAH ada sejak dulu — tiap sampel membawa rasionya. Yang tak ada cuma
yang mencetaknya. Jadi obatnya penambahan PELAPORAN, bukan mesin sampling baru.
Dilaporkan TERPISAH & tak menggagalkan rantai (disiplin sama dgn bagian 200% di
`audit:potong`), dan judulnya sengaja bukan `=== … ===` supaya ringkasan
`sapu-semua` tetap vonis AA.

**GARIS DASAR PERTAMA** (lokal): warga **12/1214**, bendahara **7/2199**.
**TUJUH dari 12 temuan warga ada di layar LOGIN** — terburuk **4,77**
("Bendahara lupa password?"), lalu 5,99 · 6,29 ("atau") · 6,42 · 6,68 · 6,99.
Login jadi permukaan TERLEMAH app menurut ukurannya sendiri, dan itu tak pernah
terlihat sebelum ada yang mencetaknya. Sisanya berdempet di 6,55–6,95: pil rose
"belum bayar" di gelap, chip WARGA & BENDAHARA.

**Pelajaran yang lebih besar dari satu seksi laporan: kalau app menetapkan
ambang yang LEBIH KETAT dari standar, ambang itu wajib punya alat yang
mencetaknya — kalau tidak, ia cuma niat, dan niat tak menahan regresi.**


Yang ke-34 (2 Sep 2026) — **`audit:gerak` bagian D melaporkan temuan PALSU,
dan ia melakukannya SEPARUH waktu.** Empat kali dijalankan di build & mesin
yang sama: merah, hijau, merah, hijau. Temuannya selalu di tab BERDATA
(`warga/Hadiran`), selalu berbunyi `NYANGKUT sesudah tenang: … opacity 0.86
geser 1.4px`.

Sebabnya bukan appnya. Sifat D memvonis pada satu titik waktu TETAP —
`ms + 500` sesudah ketukan tab. Fetch Kas Hadiran kadang mendarat SESUDAH
jendela itu, daftar dirender ulang, dan `.rise` MULAI tepat saat probe
memotret. Layarnya tak pernah tenang; **probenya yang mengaku begitu.**

Kelas yang sudah dibayar cacat ke-23 (`audit:gestur`: jeda TETAP cukup untuk
localhost, tidak untuk isi nyata) — tapi di sana gejalanya sapuan yang
MELEWATKAN populasi, di sini sapuan yang MENGARANG temuan. **Sapuan yang
merah separuh waktu lebih berbahaya daripada sapuan yang tak ada: ia melatih
pembacanya mengabaikan merah.** Itu satu-satunya jenis kerusakan yang bisa
mematikan SELURUH rantai kepercayaan repo ini sekaligus.

Obatnya `tungguDiam()`: **TENANG itu KEADAAN, bukan JEDA** — dua bacaan
berturut-turut identik & nol skeleton. Giginya SENGAJA tak dilemahkan; elemen
yang benar-benar nyangkut (fill-mode `both` menahan `transform` selamanya)
nilainya tak pernah berubah, jadi ia justru memenuhi syarat "diam" lebih cepat
dan tetap dilaporkan. Yang hilang cuma elemen yang sedang BERGERAK — dan itu
memang bukan temuan sifat D.

Dan begitu vonisnya berubah jadi "tunggu sampai diam", hijau tanpa mutasi
berhenti membuktikan apa pun: **probe yang menunggu selamanya juga hijau.**
Sifat D tak pernah punya mutasi sama sekali (`MUTASI=1` menyasar sifat R),
jadi lahir `MUTASI=2` yang membekukan `.rise` di tengah jalan. Sesudahnya:
4 dari 4 jalan hijau tanpa mutasi, merah di 3 tab dgn `MUTASI=2`.
**Setiap kali sebuah probe diubah dari "potret" jadi "tunggu", ia WAJIB dapat
mutasi baru di saat yang sama** — kalau tidak, yang ditukar bukan cacat
melainkan siapa yang menyembunyikannya.

**Stack back-dismiss memuat entri TAB, dan itu BUKAN lapisan.** App
mendaftarkan `activeTab !== 'beranda'` ke `useBackDismiss` supaya Back kembali
ke Beranda — entri sah, tapi tak ada yang menutupi layar. Penjaga gestur yang
membaca `stack.length > 0` mentah-mentah karena itu mematikan swipe ganti-tab
& pull-to-refresh di SEMUA tab selain Beranda: gestur berhenti bekerja justru
di halaman tempat warga paling sering memakainya. Terjadi 23 Agu dan sempat
TER-DEPLOY (`b019ccd`) — uji kontrol G1 lolos karena ia cuma berjalan di
Beranda, satu-satunya tab yang stack-nya kosong. Kini pendaftar wajib
menyatakan dirinya lapisan atau bukan (`useBackDismiss(active, onClose,
{ lapisan: false })`), `adaLapisanTerbuka()` menghitung yang `lapisan` saja,
dan `audit:gestur` menjalankan G1 DUA KALI — di Beranda dan di tab non-Beranda.
**Pelajaran: uji kontrol hanya sekuat KEADAAN tempat ia dijalankan.** Kontrol
yang selalu jalan di keadaan paling bersih akan meluluskan regresi yang cuma
muncul di keadaan lain.

**`backdrop-filter` = stacking context.** Input berkaca (`backdrop-blur-sm`) tercat DI ATAS
ikon `absolute` yang z-index-nya auto, walau ikonnya lebih dulu di DOM. Tiga ikon dalam-kolom
Login tenggelam di balik kaca putih/70 (gembok warga 1,06:1 terang / 1,54:1 gelap). Mengganti
WARNA ikon tak menolong sama sekali (1,06 → 1,14) — yang salah urutan cat. Obatnya `z-10` +
`pointer-events-none` (tanpa yang kedua, ketukan di area ikon berhenti di ikon dan tak lagi
memfokuskan kolom). Diagnosa: `elementFromPoint` di TENGAH ikon menjawab `INPUT`, bukan `svg`.

**Memeriksa hasil deploy: baca ISI bundel, jangan bandingkan HASH.** Vercel membangun ulang
dari repo dan menghasilkan hash chunk yang BERBEDA dari `npm run build` lokal, jadi
"hash produksi ≠ hash lokal" bukan bukti apa pun — 4 Agu sempat dibaca sebagai "deploy belum
jalan" padahal sudah. Dua jebakan sekaligus di sini: `vercel.json` merewrite `/(.*)` ke
`/index.html`, sehingga **path aset yang tak ada tetap balas HTTP 200** berisi HTML. Cara yang
benar: ambil `index.html` produksi → cari nama chunk yang DIRUJUK → unduh chunk itu → grep
simbol yang memang berubah (mis. `pulihkan_backup` ada, `insertChunked` hilang).

**Sapuan wajib diarahkan ke produksi sekali sebelum dianggap benar**
(`CAP_URL=https://hadiran-rt.vercel.app npm run audit:xxx`): localhost instan
menyembunyikan seluruh kelas bug balapan-hidrasi.

Sampai 19 Agu 2026 baris di atas **tidak bekerja seperti yang tertulis**: tiap
skrip audit di `package.json` menyetel `CAP_URL=http://localhost:5199` sendiri,
dan itu MENIMPA env dari pemanggil — jadi `CAP_URL=https://… npm run audit:masuk`
dengan patuh menguji localhost lalu melaporkan "0 bermasalah". Kepercayaan palsu,
persis kelas yang paling dihindari repo ini: sapuan hijau yang tak menguji apa
yang dikira penguji. Kini semua skrip memakai `${CAP_URL:-http://localhost:5199}`
sehingga env pemanggil menang, dan default lokalnya tetap sama.

**Jebakan jaringan menggantung:** `fetch` yang MENGGANTUNG tidak pernah reject sendiri, dan
`try/finally` tak menolong — `finally` tak pernah tercapai. Dua penjaga, jangan dilepas:
`buatFetchBerbatas()` di `src/lib/fetchBerbatas.ts` dipasang di klien Supabase (menjaga SEMUA
baca & tulis, termasuk kode yang belum ditulis), dan `batasWaktu()` di `src/lib/authSesi.ts`
untuk jalur auth yang berjalan SEBELUM klien itu ada. "Keluar" wajib membuang sesi lokal
tanpa syarat.

**Jebakan Supabase yang berulang:** `.select()` TIDAK melempar saat gagal — ia mengembalikan
`{data: null, error}`. Tiap `?? []` tanpa cek `res.error` mengubah kegagalan jadi "tidak ada
data". Cek di halaman TIDAK cukup; helper di `src/lib/` juga wajib melempar.

**Jebakan Supabase kedua: tiap baca DIPOTONG di 1000 baris (`max_rows`) — TANPA
galat, tanpa tanda di `data`.** Terukur 19 Okt 2026: `absensi` 1680 baris,
`select('*')` polos menjawab tepat 1000. Akibatnya file **Backup memuat 1000 dari
1680 baris absensi** dan Restore ("ganti TOTAL") akan menghapus 680 catatan
kehadiran; saldo Kas Hadiran, total talangan & laporan triwulan menjumlah tabel
utuh (`transaksi_kas` & `talangan` tumbuh ±14 per tarikan) dan akan salah
diam-diam ±setahun lagi. Obatnya `bacaSemua()` / `bacaSemuaRes()` di
`src/lib/bacaSemua.ts`: berhalaman, berhenti lewat HITUNGAN server
(`count: 'exact'`, bukan "halaman tak penuh" — itu meleset begitu `max_rows`
diturunkan), urutan pemutus `id` selalu ditambahkan, dan mode `ketat` (Backup)
menolak hasil yang jumlahnya tak sama dgn hitungan server. **Baca tabel UTUH yang
bisa tumbuh lewat 1000 (absensi, transaksi_kas, talangan) WAJIB lewat
`bacaSemua`**; baca bersaring per tarikan / per warga atau ber-`.limit()` aman.

Yang ke-35 (5 Sep 2026) — **tangga yang ditegakkan di CSS tapi tidak di
BERKASNYA cuma setengah ditegakkan.**

`tailwind.config.js` menaruh `fontWeight` DI LUAR `extend` dgn hanya
400/500/600/700/800, dan komentarnya menjelaskan kenapa
`thin/extralight/light/black` dibuang: "ia tersedia tanpa pernah dipilih,
persis cara `shadow-xl` & `duration-150` masuk ke app ini." Itu disiplin yang
sama dgn tangga gerak & tangga elevasi, dan ia bekerja — tak ada satu pun
`font-thin` di app.

Yang tak pernah ditanya: **berkas fontnya sendiri masih memuat 100..900.** Tiap
HP warga mengunduh sumbu bobot penuh, termasuk empat anak tangga yang app
sudah putuskan tak boleh dipakai. Dijepit ke 400..800: 81.908 → 62.448 B, dan
**19,0 kB itu byte NYATA di kabel** karena woff2 sudah terkompres di dalam
(gzip menambah 0 byte: 48.256 → 48.254).

Pelajarannya lebih luas dari font: **tiap kali sebuah tangga ditegakkan lewat
CSS/config, tanya apakah ADA ARTEFAK di belakangnya yang masih memuat anak
tangga yang dibuang.** Ikon, sprite, dan berkas font semuanya bisa membawa
varian yang tak akan pernah dipilih siapa pun.

Dan pasangannya, yang justru TIDAK dikerjakan meski lebih hemat: subset
KARAKTER menghemat 13 kB lagi dan sudah diukur (nol glyph yang dipakai SUMBER
hilang). Ditolak karena yang dibuangnya memuat **aksen GABUNGAN**
(U+0300..U+0323) dan spasi nol-lebar — dan nama warga datang dari BASIS DATA,
bukan dari sumber yang bisa dipindai. **Pemindaian sumber tak bisa membuktikan
apa pun tentang data.** 260 ms tak sepadan dgn satu nama warga tercetak salah.

Yang ke-36 (5 Sep 2026) — **`SHELL` service worker diturunkan dari graf IMPOR,
jadi apa pun yang dirujuk `url()` dari dalam CSS tak pernah masuk.**

Komentar `main.tsx` menyatakan font "di-bundle Vite → same-origin → ke-cache
service worker → font tetap ada saat offline". Terukur: **SHELL 40 entri, NOL
font.** Bukan kelalaian, melainkan struktural — `swManifest` berjalan di sisi
IMPOR, dan tak ada satu pun sisi impor yang menuju berkas woff2.

Akibatnya diukur, 3 kunjungan berturut-turut: cache **40 entri / 0 font** di
kunjungan pertama, baru **44/2** di kunjungan kedua (lewat
stale-while-revalidate). Warga yang memasang app lalu kehilangan sinyal sebelum
kunjungan kedua mendapat app yang boot berhuruf sistem. **Kelas pelajaran
ke-31 yang tersisa** — di sana yang hilang chunk JS/CSS, di sini font, dan
sebabnya identik: daftar yang diturunkan dari satu jenis sisi graf buta
terhadap sisi yang lain.

Pemungutnya kini membaca ISI CSS (`url(...)`), jadi ia mengikuti apa pun yang
benar-benar dirujuk — dan **MELEDAK** kalau ada `.woff2` di bundel tapi nol
terpungut. **Klaim yang ditulis di komentar kode tidak menahan apa pun**; yang
menahan cuma alat yang mencetaknya (`audit:unduh` bagian S).

Yang ke-37 (5 Sep 2026) — **`sapu-semua` MENERUSKAN env `MUTASI` ke anak, jadi
uji lantai populasi menguji dua hal sekaligus.**

Di `sapu-semua`, `MUTASI=1` berarti SATU hal: naikkan tiap lantai populasi 10×.
Tapi hampir tiap sapuan punya knob `MUTASI` SENDIRI dgn arti yang sama sekali
berbeda — `audit:unduh` menyuntik chunk ekspor 214 kB, `audit:gerak` memaksa
`animation-delay`, `audit:mundur` mematikan `pushState`. Diteruskan, satu
perintah menjalankan DUA eksperimen sekaligus dan **populasinya bergeser justru
saat lantainya sedang diuji**, sehingga uji lantai "lulus" karena sebab yang
salah.

Kenapa tak pernah terlihat: validasi lantai (3 Sep) terbukti **5/5 di jalur
STATIS**, dan di sana kebetulan tak ada satu pun sapuan ber-`MUTASI`.
**Bukti yang dikumpulkan hanya dari keadaan paling bersih tak mengatakan apa pun
tentang keadaan lain** — bentuknya sama persis dgn G1 `audit:gestur` yang lolos
karena cuma berjalan di Beranda.

Yang ke-38 (5 Sep 2026) — **vonis harus menyasar GEJALA, bukan proksi yang
kebetulan berkorelasi.**

`audit:unduh` bagian F semula memvonis dari WAKTU TIBA font, dan itu terbaca
masuk akal: font yang tiba sesudah layar dipakai = teks berganti rupa. Lalu
Sora dipasang `font-display: optional` — yang menurut definisinya memberi
jendela blok ~100 ms lalu **TIDAK PERNAH menukar** — dan sapuan dgn patuh
melaporkan GAGAL untuk font yang tak bisa menggeser satu glyph pun. Temuan
palsu; **alatnya yang dibetulkan, bukan kodenya** (aturan alat repo ini, kini
13×). F kini membaca `font-display` dari CSS yang BENAR-BENAR DIKIRIM dan hanya
menilai `auto/swap/fallback`; kalau SEMUA font dikecualikan ia keluar PROBE
CACAT, bukan hijau.

Dua cacat probe lain di sesi yang sama, keduanya kelas POPULASI:

- Probe fallback-Sora pertamaku memungut lewat **nama tag**
  (`h1,h2,h3,.font-display`) dan menemukan **1–4 elemen**, lalu melaporkan
  "0 pelebaran". Yang menentukan **computed `font-family`**, bukan nama tag.
  Diperbaiki jadi memungut tiap elemen yang computed-nya benar-benar tumpukan
  Sora (populasi 21) + gerbang `< 20 = PROBE CACAT`. Hasil sebenarnya:
  pelebaran terburuk **+16,5px**, nol teks yang muat dgn Sora tapi tidak dgn
  Inter.
- Probe blokir-Sora pertamaku **tak pernah menggigit** dan tetap mencetak
  "0px selisih" — hijau yang berasal dari blokir yang tak terjadi. Kini ia
  mencetak `ditolak N permintaan` + `Sora terpasang=false` sbg kontrol.

**PENJAGA BUILD BASI**, yang lahir dari kekhawatiran yang sama: `audit:unduh`
mengukur `dist/`, jadi lupa `npm run build` membuatnya mengukur build kemarin
lalu melaporkan hijau untuk perubahan yang belum pernah ada di sana. Sekarang
mtime sumber > mtime dist = **PROBE CACAT (exit 2)**. Kelas pelajaran ke-27:
"push berhasil" bukan bukti "live"; di sini "sapuan hijau" bukan bukti "kode
ini yang diukur".

**DITUTUP di hari yang sama oleh `audit:fallback-sora`.** Catatan aslinya
berbunyi: dgn Sora `optional`, di jaringan lambat kunjungan PERTAMA judul
dirender **Inter**, yang **8,7% LEBIH LEBAR** (238,3 → 259 px pada 700/32px);
diukur manual sekali di 4 tab warga, dan **permukaan bendahara & sheet belum
diukur**. Kini ia punya alat: 30 permukaan (warga + SELURUH permukaan bendahara,
FAB, overlay admin & sheet) di 320+390px, **A 0 luapan baru · B 0 bertambah
baris**, divalidasi mutasi (A 0→13, B 0→14).

**DIJALANKAN LAWAN DB HIDUP 5 Sep 2026 — dan selisihnya membenarkan sapuan itu
menolak menyebut jalan pertamanya hijau:**

    lingkungan tanpa DB   30 permukaan ·   64 teks terkurung ·  64 teks Sora
    lawan DB hidup        40 permukaan · 1032 teks terkurung · 568 teks Sora

Populasi teksnya **16x lebih besar**, dan sisi bendahara naik 11 -> 16 permukaan
per lebar (target Kas RT, menu aksi tarikan & revisi jadwal cuma ADA kalau
datanya ada). **Hasilnya A 0 · B 0 di keempat sel** — 320/warga 191 teks,
320/bendahara 319, 390/warga 197, 390/bendahara 325, nol `PROBE CACAT`.
Keadaan judul-ber-Inter karena itu TIDAK merusak apa pun di permukaan mana pun,
dan sekarang ada alat yang mencetaknya tiap jalan.

**Lantai populasinya baru bernyawa sesudah jalan ini**: 36 (ditebak dari
pencacahan kode) -> 38 (~95% dari 40 yang terukur). Lantai yang ditebak sebelum
ada garis dasar nyata itu tebakan, bukan penjaga — kelas yang sama dgn `garis:
47` yang pernah nyaris meloloskan penyusutan populasi 74%.

Pelajaran alat yang lahir saat membangunnya, dan ini yang ketiga kalinya di
sesi yang sama: **vonis awalku memakai proksi yang terdengar masuk akal tapi
salah.** Bagian B semula memvonis dari MARGIN — lebar teks kalau dirender Inter
lawan lebar kotaknya — dan melaporkan 13 "tak muat", terburuk "STRUKTUR
PENGURUS RT 004/006" kurang 58px. Semuanya PALSU: kotaknya memang lebih sempit
dari teks satu baris, tapi teksnya **MELIPAT**, dan judul yang melipat tidak
rusak. Vonis margin cuma sah untuk wadah yang tak bisa melipat — dan wadah
semacam itu justru sudah dijaga bagian A. Yang benar-benar bisa dilihat warga
adalah **jumlah BARIS**, dan itu terbaca langsung dari keadaan yang dirender
(`getClientRects().length`), bukan dari pengukuran sintetis.

Yang ke-39 (6 Sep 2026) — **`npm install` di macOS MEMANGKAS dependensi
opsional per-platform dari `package-lock.json`, dan diff-nya terbaca tak
berbahaya.**

Terukur di mesin dev: **546 → 519 entri, 27 hilang, NOL versi berubah.** Karena
tak ada versi yang bergerak, diff-nya terbaca seperti tulis-ulang npm biasa.
Yang hilang justru yang menentukan: **9 di antaranya Linux**, termasuk
`node_modules/vitest/node_modules/@esbuild/linux-x64` (`optional: true · os:
["linux"] · cpu: ["x64"]`) — dan `ci.yml` berjalan di `ubuntu-latest` dgn
`npm ci`, sedangkan Vercel juga membangun di Linux. Lockfile itu, kalau
ter-commit, membuat esbuild terpasang tanpa binernya.

**Jumlah BARIS menyesatkan, jangan dipakai memvonis.** Yang terhapus 512 baris,
dan aku sempat menduga itu pemangkasan seluruh biner platform — lalu KUUKUR dan
dugaanku gugur: `@esbuild/*` menempati 836 baris, `@rollup/*` 350, keduanya
1.186. Tak ada yang mendekati 512. Yang menentukan **entri yang hilang & versi
yang berubah**, bukan baris.

Cara memvonisnya: petakan `path → version` dari kedua lockfile, lalu bandingkan
tiga hal — versi yang TURUN, entri yang HILANG, dan berapa di antaranya
ber-`os: linux`. **Lockfile yang lebih RAMPING sesudah `npm install` di Mac
jangan pernah di-commit**; yang benar versi lengkapnya.

Yang ke-40 (6 Sep 2026) — **penjaga yang menyebut sebab yang SALAH lebih buruk
daripada penjaga yang diam: ia mengarahkan orang ke tempat yang keliru.**

`sapu-semua` melaporkan `test` MERAH dgn *"POLA POPULASI HILANG — keluaran
sapuan berubah bentuk, penjaga ini jadi buta"*, padahal `vitest run` sendirian
lulus **404/404** tanpa satu pun Failed Test. Pesan itu menyalahkan BENTUK
KELUARAN untuk sesuatu yang sebenarnya KEGAGALAN PROSES (dua vitest beradu).

Ongkosnya terukur dalam satu sesi: aku menurutinya dan mengejar hipotesis versi
Node — mengukur Node 22 (lulus), CI Node 24 (hijau), lalu menuduh Node 26 —
sementara sebabnya tak ada hubungannya dgn Node sama sekali. **Penjaga yang
salah menuduh memakan waktu lebih banyak daripada tak punya penjaga**, karena
ia terdengar berwibawa.

Akarnya URUTAN VONIS: `pop.turun` selalu menang atas `kode !== 0`, jadi sapuan
yang gagal SEBELUM sempat mencetak populasinya dilaporkan sbg "populasi berubah
bentuk". Kini penjaga populasi hanya berhak bicara kalau sapuannya SELESAI
NORMAL; kalau tidak, yang dilaporkan kegagalannya, dan populasi turun jadi
catatan. Divalidasi SEBELUM/SESUDAH dgn tiga kasus sintetis memakai kode ASLI
dari berkasnya (registri & lantai diganti, logika vonis tidak): proses gagal
`"POLA POPULASI HILANG"` → `"keluar dgn kode 1"`; populasi 5 < 270 dan populasi
cukup **TAK BERUBAH**.

Sekalian `maxBuffer` dinaikkan 1 MB → 64 MB. Bawaan Node memotong keluaran
diam-diam lalu menjadikan `status` null — sapuan sehat terbaca gagal, dan
penjaga populasi kembali menyalahkan "bentuk keluaran". **Diukur: keluaran
vitest cuma 1.324 byte, jadi ini BUKAN sebab kasus di atas** — dipasang sbg
pencegahan, dan dicatat begitu supaya tak dikira obat.

**Kolom DURASI tak bisa dipercaya, dan sebabnya belum terbukti.** Dilaporkan
`mati` 13.331 dtk (3,7 jam) & `kontras-nonteks` 5.097 dtk padahal seluruh
jalannya jauh lebih pendek. Rumusnya SATU dan bersatuan detik untuk semua
sapuan, jadi "sebagian melaporkan milidetik" mustahil secara struktural; yang
tersisa mesin TIDUR di tengah rantai atau sapuan yang benar-benar menggantung.
Diganti ke `performance.now()` (kebal koreksi NTP) **tanpa mengklaim itu
menutup kasus tidur** — libuv pada macOS modern justru tetap menghitungnya.
Vonis hijau/merah boleh dipercaya; kolom durasi petunjuk, bukan bukti.

**DIKOREKSI 13 Sep 2026 — kalimat terakhir itu TERLALU MURAH HATI, dan
koreksinya yang penting: mesin TIDUR tidak cuma mengotori kolom durasi, ia
MENGARANG MERAH.** Tiga jalan rantai rusak oleh sebab yang sama dalam dua hari,
dan gejalanya BERBEDA tiap kali — itu yang membuatnya sulit dikenali:

    12 Sep  `sheet-pendek`  TimeoutError menunggu item menu
                            (sendirian: EXIT=0, 13 permukaan, 0 bermasalah, <1 mnt)
    13 Sep  `nama`          POPULASI TURUN 457 < lantai 500
                            (sendirian: 540 kontrol, 0 bermasalah)

Keduanya menyamar jadi temuan. Yang kedua lebih menipu: vonisnya sendiri
berbunyi `0 bermasalah`, dan yang memerahkannya justru LANTAI POPULASI — yaitu
penjaga itu bekerja PERSIS seperti mestinya (menolak mencetak hijau dari
populasi yang diam-diam tinggal 85%), bukan penjaga yang rewel.

Tandanya selalu ada di kolom yang sama yang dulu disebut "petunjuk, bukan
bukti": tidurnya mendarat di sapuan-sapuan TEPAT SEBELUM yang merah —
13 Sep `fallback-sora` 9.357 dtk · `kontras-deep` 7.669 dtk · `kontras`
4.570 dtk, lalu `nama` mengukur app yang belum selesai merender. Sapuan
sesudahnya berjalan normal lagi (`sheet` 61 dtk · `sheet-pendek` 57 dtk).

**ATURAN YANG BISA DITINDAK: jalan rantai yang durasinya melar liar — satu
sapuan lebih dari ~10x normalnya — wajib DIULANG, bukan DIBACA.** Merah di
dalamnya tak memvonis apa pun sampai sapuan itu diulang SENDIRIAN. Dan
sebaliknya yang sama pentingnya: **hijau di jalan seperti itu juga tak
memvonis apa pun** — populasi yang menyusut di sapuan TANPA lantai tak
meninggalkan satu tanda pun.

Ini juga sebab praktis kenapa rantai penuh tak bisa diselesaikan dari sesi AI
yang gilirannya tersebar: ia butuh ~25 menit mesin terjaga BERTURUT-TURUT.
Jalankan sendiri sekali duduk sebelum rilis besar.

Yang ke-41 (6 Sep 2026) — **penjaga yang membaca teks MENTAH bergantung pada
apakah anak proses kebetulan mewarnai keluarannya, dan itu berbeda
antar-mesin.**

`sapu-semua` melaporkan `test` POLA POPULASI HILANG **dua jalan berturut-turut
di mesin dev**, keduanya SENDIRIAN tanpa proses lain, sementara `npx vitest run`
sendirian lulus 404/404 tanpa satu pun Failed Test. Di container CI/dev gejalanya
**MUSTAHIL direproduksi**: vitest mencetak polos di ketiga mode `FORCE_COLOR`,
jadi `test` selalu hijau di sana.

Yang memecahkannya justru penambahan sebelumnya — ekor keluaran sapuan gagal.
Baris `Tests  404 passed (404)` **JELAS ADA**, terbaca di baris PERTAMA ekor itu.
Barisnya ada, polanya tetap meleset: yang memisahkan keduanya sesuatu yang **tak
terlihat di teks terrender** — pewarnaan menyisipkan `\x1b[..m` di antara
`Tests` dan angkanya, sehingga `\s+` tak pernah cocok. Kini `bersih()` membuang
CSI+OSC sebelum pencocokan.

**Dua dugaan SALAH dibuang lebih dulu, dan keduanya terdengar masuk akal:**
versi Node (diukur: Node 22 lulus, CI Node 24 hijau — gugur), dan "baris
ringkasan terdorong keluar dari jendela ekor" (gugur karena `periksaPopulasi`
mencocokkan ke SELURUH keluaran; ekor itu murni tampilan — dan barisnya justru
terbaca DI DALAM ekor itu sendiri).

**Pelajaran yang menyambung ke-40:** penjaga yang tak bisa menyebut byte-nya
memaksa orang menebak. Kini kalau pola tetap meleset, laporan menunjukkan baris
yang memuat jangkar polanya, JSON-escaped, atau menyatakan tak ada baris
seperti itu. Divalidasi tiga kasus: ringkasan BERWARNA merah→hijau, ringkasan
polos TAK BERUBAH, bentuk benar-benar berubah tetap merah + petunjuk byte.

Catatan cara kerja yang ikut terbukti: **rantai yang sedang berjalan memakai
skrip yang sudah termuat di memori node.** `git pull` di tengah jalan tidak
mengubah vonis jalan itu — baris sapuan yang penjaganya baru diperbaiki akan
tetap memakai penjaga LAMA sampai rantainya dijalankan ulang.

Yang ke-42 (12 Sep 2026) — **`preload` cuma dipasang untuk SATU dari dua font,
dan yang terlewat justru satu-satunya yang punya TENGGAT KERAS.**

Keluhannya "kenapa jadi redup SEDIKIT" — dan kata "sedikit" itu yang memecahkan
kasusnya. Tebakan pertamaku (mode gelap) gugur justru karena itu: mode gelap
perubahan BESAR. Yang datang-hilang & tipis begitu bukan warna, karena warna
tidak berubah sendiri — ia balapan.

`preloadFontBody` memuat Inter (`swap`, badan teks) sejak awal. Sora tidak —
padahal Sora yang memakai `font-display: optional`, yang memberi jendela blok
~100 ms lalu, kalau belum tiba, **TIDAK PERNAH menukar sepanjang kunjungan itu**.
Terukur `audit:unduh` (400 kbps · CPU 4x): Sora tiba **5369 ms**, layar dipakai
**3541 ms**. Jadi SELURUH h1/h2 dirender Inter untuk seluruh kunjungan pertama.
Akibatnya bukan geometri melainkan **BOBOT TINTA**: diukur pada string app
sendiri, Inter menaruh **8,3-8,8% LEBIH SEDIKIT** tinta (`Hadiran RT` 800/28 ·
`Kas Hadiran` 700/32 · `Riwayat Transaksi` 700/18). Persis "redup sedikit".
**Nol token warna disentuh.**

**`document.fonts.check()` MENJAWAB `true` DI KEDUA VARIAN — ia proksi yang
tak berguna di sini, dan probe yang memercayainya akan melaporkan "Sora sehat"
justru di layar yang mencetak Inter.** Yang membedakan cuma LEBAR TERCAT.

Yang membongkarnya satu angka MUSTAHIL dalam laporanku sendiri (disiplin
pelajaran ke-31): referensi "Sora" keluar **186,81px** di varian rusak tapi
**204,61px** di varian sehat — font, teks & ukuran sama. Ditelusuri: 186,81px
**PERSIS `serif`**. Fontnya SUDAH termuat, peramban MENOLAK memakainya. Itu
`optional` bekerja sesuai spesifikasi, dan sekaligus bukti paling keras bahwa
yang gagal balapan bukan unduhannya melainkan pemakaiannya.

Vonisnya dari GEJALA, bukan waktu tiba (pelajaran ke-38 — 3260 ms sesudah
perbaikan pun masih jauh dari tenggat 100 ms, jadi "tiba lebih awal" takkan
membuktikan apa pun): lebar `<h1>` tercat dibanding referensi kedua keluarga,
**3 dari 3 profil jaringan berbalik Inter → Sora** (400 kbps · 1,6 Mbps ·
10 Mbps), dgn kontrol "kedua keluarga bisa dibedakan" (selisih 8,8px).

**Ongkosnya NOL byte, dan itu bukan keberuntungan:** Sora SUDAH ada di 19 berkas
kunjungan pertama sebelum perubahan — preload memindahkan ANTREAN, tidak
menambah unduhan. `audit:unduh` 189,9 → **190,0 kB** / 200 (dua tag `<link>`),
19 berkas tetap 19.

**Dan warga TIDAK dapat toast "versi baru", berlawanan dgn yang kuperkirakan
sebelum mengukur.** `VERSI` = sha256 dari daftar NAMA di `SHELL`; isi
`index.html` berubah, namanya tidak → `e386ecbe` → `e386ecbe`, SW tak memasang
ulang, nol aset diunduh ulang. Perbaikannya tetap sampai karena handler
navigasi `sw.js` **network-first** (`fetch(request).catch(() => cache)`): tiap
bukaan online mengambil `index.html` segar. **Perubahan yang hanya menyentuh
`index.html` lolos dari VERSI — gratis untuk dikirim, tapi juga tak terlihat
oleh penjaga versi mana pun.**

Gerbang MELEDAK-nya dibuat **PER-FONT**, bukan per-daftar: daftar yang separuh
terisi lolos diam-diam persis seperti daftar kosong. Divalidasi MUTASI (pola
font KEDUA diarahkan ke nama yang tak ada → build keluar 1 dgn
`preload-font-body: berkas sora-latin-*.woff2 tak ada di bundel`) — menguji
font pertama saja takkan membuktikan gerbang keduanya hidup.

**PELAJARAN: tiap font yang dipreload menjaga SATU tenggat; font ber-`optional`
yang tak dipreload adalah font yang diputuskan untuk kalah.** Kalau `@font-face`
baru ditambahkan, ia wajib ikut ke `preloadFontBody` — dan `audit:unduh`
bagian F **tidak akan** menangkapnya, karena F sengaja mengeluarkan `optional`
dari populasinya (ia memang tak pernah menukar, pelajaran ke-38).

Yang ke-43 (13 Sep 2026) — **perbaikan aksesibilitas yang benar memusnahkan
populasi sapuan kontras, dan sapuan itu tetap hijau.**

Chrome membacakan tiap ikon lucide polos sbg `image` tanpa nama (76 di
Hadiran). Plugin `ikonDekoratif` (vite.config.ts) memasang `aria-hidden` bawaan
di semua ikon tanpa nama — benar untuk pohon aksesibilitas. Tapi
`audit:kontras-nonteks` memakai `svg.closest('[aria-hidden]')` sbg tanda
"dekoratif", dan **`closest` MENYERTAKAN elemen itu sendiri**. Diukur dgn aturan
lama di build baru: **ikon 499 → 0 sampel, TOTAL 751 → 252, keluar 0 "0 gagal"**
— seluruh bagian A lenyap, termasuk ikon tombol ikon-saja yang satu-satunya
label visualnya. Lantai `sapu-semua` (700) memang akan memerahkannya, tapi
jalan sendirian tidak. Kini saringannya LELUHUR saja: ikon 509 (+10 ikon ber-
`aria-hidden` eksplisit yang ternyata buta sejak dulu), bagian lain identik.

**Pelajaran: sebelum mengubah atribut yang dipakai sapuan sbg PROKSI populasi,
ukur populasi sapuan itu SEBELUM & SESUDAH.** Proksi (`aria-hidden` = dekoratif)
yang benar hari ini berubah jadi salah begitu artinya digeser di tempat lain.

Sekalian ketahuan: **`sw-manifest` menimpa galat build plugin lain.** Rollup
memanggil `closeBundle` JUGA saat build gagal; plugin itu lalu meledak sendiri
("kait VERSI tak ada") dan galat asli (`ikon-dekoratif: kait … tak ketemu`)
tak pernah tercetak. Validasi mutasi pertamaku nyaris membacanya sbg "gerbang
ledak plugin tak bekerja". Kelas pelajaran ke-40 persis.

**GARIS DASAR SAPUAN — 22 Okt 2026 · app pada `5c12e13`**

Rantai `sapu-semua` PENUH, sekali duduk di mesin dev lawan **DB HIDUP**, nol
durasi melar (tak ada sapuan >10× normalnya — pelajaran ke-40):

    41 sapuan · 41 HIJAU · 0 MERAH · 0 dilewat · 112 menit

Pagi yang sama 15 sapuan PERILAKU di luar rantai (tulis, mundur, gestur,
papan-ketik, kembali, masuk, respon, toast, tautan, umumkan, fokus-pulang,
fokus-tertutup, tepi-aman, luring, luring-pertama) dijalankan terpisah: semua
hijau. Populasi: keadaan 42 layar · keadaan-sebagian 84 pasangan ·
fallback-sora 40 permukaan / 825 teks terkurung / 567 Sora · kontras 1412
(AAA 0) · kontras-deep 2781 (AAA 0) · kontras-nonteks 825 · mati 92 · nama 599
· hover 388 unik · huruf 33 layar-lebar · kata-patah 18.963 kata / 68 layar
(`@jan` 19.863) · mesin 8.402 (`@jan` 8.434) · kartu-png 10 kartu / 297 teks (sore itu 12 / 321, Hasil Tarikan masuk) ·
tepi-aman 291 · sentuh 406 · sheet 13 (+pendek 13) · fokus-tertutup 2.208 ·
fokus-pulang 27 + 24 · lompat 11 layar · publik 8 · unduh 198,1 / 201 kB ·
muat +1.252 ms / 1.400.

**Rantai kini ±2 jam, bukan ±25 menit.** Terberat: mesin 611 dtk (×2 dgn
`@jan`), fallback-sora 494, potong 414, kata-patah 366 (×2), mati 339, jarak-teks
329. Sumbu waktu (`@jan`) sendiri menambah ±16 menit. Jalankan saat Mac bisa
terjaga sekali duduk; merah di dalamnya tetap wajib diulang SENDIRIAN.

**GARIS DASAR LAMA — 6 Sep 2026 · app pada `1dbb865`** (digantikan di atas;
dipertahankan karena penjelasan merah-di-rantai di bawahnya masih berlaku)

Dijalankan di mesin dev lawan **DB HIDUP** (container CI/dev memakai `.env`
dummy dan menstarve 13 sapuan — angkanya tak berlaku, lihat di bawah). Kode APP
tak berubah sejak `1dbb865`; commit sesudahnya hanya alat & dokumentasi.

    26 sapuan · 26 HIJAU · nol temuan terbuka

**Rantai itu sendiri mencetak `24 hijau · 2 MERAH`, dan kedua merahnya
dibuktikan BUKAN temuan — masing-masing dgn sebab yang berbeda:**

  · `test` — rantai memakai penjaga LAMA: skripnya sudah termuat di memori node
    sebelum pull ke `b9bc8fc`, jadi perbaikan buta-ANSI (pelajaran ke-41) belum
    berlaku di jalan itu. Diverifikasi terpisah `CEPAT=1`: statis 8/8, `test`
    hijau.
  · `fallback-sora` — merah di rantai dgn "keluar dgn kode 1 · (tanpa
    ringkasan)". NOL ringkasan itu tanda crash, bukan vonis: baris `=== … ===`
    dicetak SEBELUM tiap gerbang PROBE CACAT & lantai, jadi ketiadaannya berarti
    mati sebelum sampai ke sana — dan jalur PROBE CACAT-nya keluar 2, bukan 1.
    Dijalankan SENDIRIAN: **EXIT=0**, vonis lengkap, 40 permukaan / 948 teks /
    A 0 · B 0.

  · `keadaan` 36 layar 0 · `kontras` 1.244 sampel AA 0 · `kontras-deep` 2.533 AA 0
  · `mati` 167 sampel · `nama` 535 kontrol 0 · `sentuh` 422 kontrol
  · `huruf` 27 layar-lebar 0 · `potong` · `jarak-teks` 0 (275 dtk) · `lebar` 0
  · `sheet` 13 permukaan 0 · `lompat` · `gerak` 0 · `publik` 8 halaman 0 · `unduh`
  · `fallback-sora` 40 permukaan / 948 teks terkurung / 576 teks Sora / A 0 · B 0
  · produksi menyajikan `assets/index-DfwjGi6m.css`, cocok dgn build dari main;
    perbaikan Talangan terverifikasi live dari ISI chunk (`line-clamp-2` nol)

**POPULASI BERGESER ANTAR-JALAN, dan itu NORMAL.** `huruf` 6.651 → 6.558,
`fallback-sora` 1.032 → 948 teks terkurung (tapi 568 → 576 teks Sora — naik,
bukan turun). Sebabnya data hidup yang berubah, bukan sapuan yang menyempitkan
populasinya. Lantai populasi ada untuk menangkap penurunan BESAR (5–25%), bukan
riak beberapa persen. Jangan kejar selisih sekecil ini.

**DITUTUP 6 Sep 2026** (bukan regresi, laten, baru terpapar data): `jarak-teks` §1.4.12 —
nama warga ber-`line-clamp-2` di **Talangan baris 368** kehilangan **23px ≈
satu baris** saat line-height 1,5 dipasang, dan **tak punya jalan keluar
visual**: `g.nama` cuma muncul sbg inisial `AvatarPeci`, di `aria-label` tombol
WA (tak terlihat mata), di teks pesan WhatsApp, dan di filter pencarian —
sedangkan baris yang DIPERLUAS hanya menampilkan `Tarikan #N`. Karena itu
`data-ringkas` TIDAK boleh dipasang di sini: syarat keduanya (teks utuh terbaca
di tujuannya) tak terpenuhi, dan memasangnya jadi pintu belakang. Odometer 0.

Obatnya: **clamp DILEPAS**, sesudah ongkosnya diukur dan ternyata ASIMETRIS —
nama PENDEK tak tumbuh sama sekali (0px), hanya nama panjang menambah baris
(+22,5px untuk 16 karakter). Itu yang membedakannya dari keterangan Kas RT,
tempat melepas clamp pernah DITOLAK (35 dari 36 baris membungkus >=3 baris,
terburuk 288px untuk SATU transaksi): **nama warga terbatas panjangnya,
keterangan bebas tidak.** Sapuan juga melaporkan lebih ringan dari kenyataan —
1 temuan 23px, padahal nama yang lebih panjang kehilangan 109px @360 (4-5
baris). Bukti di build nyata: isi hilang −3,5px di semua nama, 360 & 390px.

**Terkonfirmasi hijau lawan DATA NYATA** sesudah perbaikan (jalan terpisah di
mesin dev, bukan dari nama sintetis yang dipakai saat mengukur ongkosnya).

**`break-words` DIPERTAHANKAN, dan itu nyaris salah.** Di 360px nama panjang
patah di tengah kata, jadi melepasnya sempat diukur — dan probe pertamanya
bilang "aman, nol luber". Itu SALAH: ia membandingkan kotak `<p>` dgn induknya,
padahal `<p>` blok yang lebarnya selalu = induk, sehingga kotaknya TAK PERNAH
bisa menunjukkan luapan (cacat ke-16 persis: ukur TEKS lewat `Range`). Probe
yang benar berbalik — tanpa `break-words` **4 nama MELUBER kolom @320**. Ia
menanggung beban: menukar patah-tengah-kata dgn tidak-meluber.

**Kenapa merah di rantai TIDAK selalu berarti cacat — dan kenapa itu bukan
penjelasan yang sama untuk keduanya.** `test` & `huruf` sama-sama merah di
dalam `sapu-semua` tapi **hijau saat dijalankan SENDIRIAN**, dan itu tampak
seperti satu sebab. Ternyata DUA:

  · `huruf` — memang keadaan rantai. Sendirian ia cocok garis dasar di tiap
    sumbu (27 layar / 39 dimaafkan / 0 di bawah lantai). Rantai menyalakan 26
    Chromium berturut-turut; satu layar gugur, populasi 27 → 26.
  · `fallback-sora` — keadaan rantai juga, tapi lebih keras: ia CRASH (exit 1
    tanpa ringkasan) alih-alih kehilangan satu layar. Sendirian: EXIT=0, vonis
    lengkap. Ia paling rentan karena posisinya TERAKHIR dalam antrean DAN ia
    sendiri membuka empat konteks browser (2 lebar × 2 peran, masing-masing dua
    pass).
  · `test` — BUKAN keadaan rantai sama sekali, melainkan penjaganya yang buta
    oleh warna ANSI (pelajaran ke-41). Diperbaiki `b9bc8fc`, terkonfirmasi
    hijau di mesin dev sesudahnya.

**POLANYA: yang gugur adalah sapuan di EKOR antrean.** `huruf` (ke-7 visual)
kehilangan satu layar; `fallback-sora` (terakhir) mati sama sekali. Mesin yang
sudah menyalakan 25 Chromium bukan mesin yang sama dgn yang menyalakan satu.
Kalau suatu saat rantai ini perlu dipercaya apa adanya, urutannya yang harus
diubah — bukan vonisnya yang dilonggarkan.

**URUTANNYA SUDAH DIUBAH (6 Sep 2026), dan hasilnya BELUM terbukti.**
`fallback-sora` 18 → 2, `unduh` kini terakhir; himpunannya identik, cuma
urutannya bergeser, dan tak satu vonis pun dilonggarkan — tak ada percobaan
kedua, tak ada toleransi baru, tak ada lantai yang diturunkan. Alasannya
tertulis di call-site `scripts/sapu-semua.mjs`: `fallback-sora` sapuan paling
bergantung-klik di repo ini (40 permukaan, masing-masing dgn pemicunya sendiri)
SEKALIGUS kanari lingkungan (tanpa DB hidup ia keluar PROBE CACAT — lebih baik
diketahui di menit ke-2 daripada menit ke-25); `unduh` paling tahan di ekor
(satu konteks, server & port sendiri, watchdog sendiri, dan tiap jalur
keluarnya mencetak `PROBE CACAT: …` bernama).

**Tersangka pertama sudah diperiksa dan GUGUR: tak ada Chromium yang bocor.**
Tiap sapuan ber-browser di rantai memanggil `browser.close()`, dan tiap
`process.exit()` yang ada duduk SEBELUM `chromium.launch()` atau SESUDAH
`close()` — tak satu pun jalur keluar meninggalkan Chromium hidup. Jadi
perubahan ini memindahkan yang paling rapuh menjauh dari slot terburuk; ia
tidak menyembuhkan sebabnya, dan sebabnya masih belum diketahui.

**Yang membuktikannya cuma satu hal: `fallback-sora` hijau DI DALAM rantai
penuh, bukan sendirian** — dan itu hanya bisa dijalankan di mesin ber-DB nyata.
Kalau ia tetap gugur di posisi ke-2, hipotesis posisi yang salah: kembalikan
urutannya dan cari sebab lain, jangan tambah slot baru untuk dipindahi.

**Sapuan yang merah di rantai wajib diulang SENDIRIAN sebelum disebut temuan**
— tapi "hijau sendirian" juga belum menjelaskan SEBABNYA, dan dua sapuan yang
bergejala sama di sini ternyata punya sebab yang sama sekali berbeda.

**Lingkungan tanpa DB nyata menghasilkan 13 merah yang SELURUHNYA palsu**
(`.env` = `https://dummy.supabase.co`, HTTP 000). Bentuknya: 7 lantai populasi
menyala pada 5–25% ambang sementara temuannya sendiri NOL, 5 sapuan crash
`TimeoutError` pada pemicu yang butuh data, dan `lompat` berfluktuasi 0–2 di
build LAMA maupun BARU (skor 0,549 vs 0,548 — cacat yang sama, bukan regresi).
Sesi berikutnya di container bersih akan menemukan ini dan bisa saja
"memperbaiki" regresi yang tak pernah ada. **Garis dasar hanya sah dari mesin
ber-DB nyata.**

## gstack (REQUIRED — global install)

**Before doing ANY work, verify gstack is installed:**

```bash
test -d ~/.claude/skills/gstack/bin && echo "GSTACK_OK" || echo "GSTACK_MISSING"
```

If GSTACK_MISSING: STOP. Do not proceed. Tell the user:

> gstack is required for all AI-assisted work in this repo.
> Install it:
> ```bash
> git clone --depth 1 https://github.com/garrytan/gstack.git ~/.claude/skills/gstack
> cd ~/.claude/skills/gstack && ./setup --team
> ```
> Then restart your AI coding tool.

Do not skip skills, ignore gstack errors, or work around missing gstack.

Using gstack skills: After install, skills like /qa, /ship, /review, /investigate,
and /browse are available. Use /browse for all web browsing.
Use ~/.claude/skills/gstack/... for gstack file paths (the global path).
