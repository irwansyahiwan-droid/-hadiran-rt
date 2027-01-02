import { useState, useRef, useEffect, useLayoutEffect, lazy, Suspense } from 'react';
import { useAuth } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import { useBackDismiss, gantiPath, alamatSaatBoot } from './hooks/useBackDismiss';
import { pathTab, tabDariPath } from './lib/tautanTab';
import { bagikanHalaman } from './lib/bagikanTautan';
import { useSwipeNavigate } from './hooks/useSwipeNavigate';
import { kabariGulirKode } from './hooks/useScrollDirection';
import { AuthContext } from './context/AuthContext';
import Login from './pages/Login';
import Header from './components/layout/Header';
import BottomNav from './components/layout/BottomNav';
import PullToRefresh from './components/PullToRefresh';
import PwaUpdatePrompt from './components/PwaUpdatePrompt';
import InstallPrompt from './components/InstallPrompt';
import Toaster from './components/Toaster';
import WelcomeSheet from './components/WelcomeSheet';
import { labelTab, tabTerlihat, type TabName } from './components/layout/tabs';
import logoRT from './assets/logo-rt.svg';

// Code-splitting per halaman → first load ringan di HP warga; tiap tab/overlay
// memuat chunk-nya sendiri saat dibutuhkan (vite:preloadError di main.tsx
// menjaga dari "chunk basi" setelah redeploy).
const Beranda = lazy(() => import('./pages/Beranda'));
const JadwalPage = lazy(() => import('./pages/Jadwal'));
const JadwalWargaPage = lazy(() => import('./pages/JadwalWarga'));
const TalanganPage = lazy(() => import('./pages/Talangan'));
const KasHadiranPage = lazy(() => import('./pages/KasHadiran'));
const KasRTPage = lazy(() => import('./pages/KasRT'));
const RiwayatAktivitas = lazy(() => import('./pages/RiwayatAktivitas'));
const LaporanTriwulan = lazy(() => import('./pages/LaporanTriwulan'));
const BackupRestore = lazy(() => import('./pages/BackupRestore'));
const KelolaAnggota = lazy(() => import('./pages/KelolaAnggota'));
const TentangApp = lazy(() => import('./pages/TentangApp'));
const KartuWarga = lazy(() => import('./pages/KartuWarga'));

// Fallback ringan saat chunk halaman dimuat (spinner brand, sinkron dgn loader auth).
function PageFallback() {
  // Skeleton berbentuk konten (hero + list) > spinner di void: tidak ada
  // layout shift saat chunk halaman selesai dimuat, terasa lebih cepat.
  // Shimmer & varian dark ikut sistem .skeleton; reduced-motion sudah
  // dimatikan oleh catch-all global di index.css.
  return (
    <div role="status" aria-label="Memuat halaman" className="space-y-4">
      <div className="skeleton rounded-3xl h-36" />
      <div className="space-y-3">
        <div className="skeleton rounded-2xl h-16" />
        <div className="skeleton rounded-2xl h-16" />
        <div className="skeleton rounded-2xl h-16" />
      </div>
    </div>
  );
}

/** Gate warga bertahan selama SESI TAB ini (lihat catatan di `wargaMode`). */
const KUNCI_WARGA = 'hadiran-warga-sesi';
function simpanWarga(aktif: boolean) {
  try {
    if (aktif) sessionStorage.setItem(KUNCI_WARGA, '1');
    else sessionStorage.removeItem(KUNCI_WARGA);
  } catch { /* mode privat / storage penuh → gate cuma tak bertahan reload */ }
}
/** Tab dari ALAMAT (`/jadwal`, `/kas-rt`, …). Path asing → Beranda, dan efek
 *  URL di bawah merapikan alamatnya ke "/". Sudah TERVALIDASI lawan
 *  `urutanTab` di `tabDariPath` — nilai asing tak pernah jadi `activeTab` yang
 *  tak cocok satu cabang render pun (layar kosong). */
function tabDariAlamat(): TabName {
  try { return tabDariPath(window.location.pathname) ?? 'beranda'; } catch { return 'beranda'; }
}
/** Tab AWAL dari alamat saat BOOT, bukan alamat kini: penyapu entri yatim
 *  (`useBackDismiss`) bisa sudah mundur satu entri sebelum App pertama dirender,
 *  dan entri tempatnya mendarat masih beralamat "/". */
function tabAwal(): TabName {
  try { return tabDariPath(new URL(alamatSaatBoot() || '/', 'http://x').pathname) ?? 'beranda'; } catch { return 'beranda'; }
}

export default function App() {
  const auth = useAuth();
  const { isDark, toggle: toggleTheme } = useTheme();
  /* Tab aktif lahir dari ALAMAT (14 Sep 2026) — tautan `/jadwal` yang dibagikan
     ke grup WA membuka Jadwal, bukan Beranda. Alamat juga yang membuat tab
     bertahan melewati reload (19 Agu 2026: dulu lewat kunci sessionStorage
     `hadiran-tab-sesi`, kini dilepas — dua sumber untuk satu keadaan persis
     cara sesi memulihkan setengah keadaan). Reload "Muat ulang" milik
     PwaUpdatePrompt tetap mendarat di tab yang sama karena alamatnya sama. */
  const [activeTab, setActiveTab] = useState<TabName>(tabAwal);
  /* Gate warga bertahan selama SESI TAB ini — `sessionStorage`, bukan
     `localStorage` dan bukan state murni.
     Sampai 19 Agu 2026 ini `useState(false)` polos: setiap reload melempar
     warga kembali ke Login. Itu bukan skenario langka — `PwaUpdatePrompt`
     memang MEMANGGIL `window.location.reload()` saat warga menekan "Muat
     ulang" pada toast versi baru, jadi tiap deploy = satu lemparan. Komentar
     di berkas itu bahkan sudah mencatat gejalanya ("menendang warga yg baru
     ketik 'warga' balik ke Login, mental ketik 2x beruntun"); yang diperbaiki
     waktu itu baru reload pada KLAIM PERTAMA service worker, sedangkan reload
     pada update sungguhan tetap membuang mode warga.
     `sessionStorage`, jadi gate-nya TIDAK dilemahkan: tab baru / sesi baru
     tetap harus mengetik 'warga'. Yang dipulihkan cuma reload yang dipicu APP
     SENDIRI di tab yang sama. Jangan pindahkan ke `localStorage` — itu
     mengubah soft-gate jadi permanen. */
  const [wargaMode, setWargaMode] = useState(() => {
    try { return sessionStorage.getItem(KUNCI_WARGA) === '1'; } catch { return false; }
  });
  const [refreshKey, setRefreshKey] = useState(0);
  const [riwayatOpen, setRiwayatOpen] = useState(false);
  const [laporanOpen, setLaporanOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [anggotaOpen, setAnggotaOpen] = useState(false);
  const [tentangOpen, setTentangOpen] = useState(false);
  const [kartuOpen, setKartuOpen] = useState(false);

  const scrollPos = useRef<Record<string, number>>({});

  const changeTab = (tab: TabName) => {
    if (tab === activeTab) return;
    scrollPos.current[activeTab] = window.scrollY; // ingat posisi scroll tab sekarang
    setActiveTab(tab);
  };

  // Swipe kiri = tab berikutnya, kanan = tab sebelumnya (pakai urutan tab yang terlihat)
  const swipeTab = (delta: 1 | -1) => {
    const warga = wargaMode && !auth.user;
    // Penyaring yang SAMA dgn bar nav (tabs.ts) — dulu disalin sbg
    // `.filter(t => t !== 'talangan')` di dua tempat.
    const order = tabTerlihat(warga).map((t) => t.id);
    const i = order.indexOf(activeTab);
    if (i === -1) return;
    const next = order[i + delta];
    if (next) changeTab(next);
  };
  const swipe = useSwipeNavigate(() => swipeTab(1), () => swipeTab(-1));

  // Pull-to-refresh: remount halaman aktif → useEffect-nya memuat ulang data.
  const handleRefresh = () =>
    new Promise<void>((resolve) => {
      setRefreshKey((k) => k + 1);
      setTimeout(resolve, 650);
    });

  // Tombol Back HP di tab non-Beranda → kembali ke Beranda (bukan keluar app).
  /* `lapisan: false` — entri ini cuma membuat Back kembali ke Beranda; ia tak
     menutupi layar. Menghitungnya sebagai lapisan mematikan swipe ganti-tab &
     pull-to-refresh di SEMUA tab selain Beranda (lihat `adaLapisanTerbuka`). */
  /* Digerbang `cangkangTampil` (14 Sep 2026): tautan `/jadwal` yang dibuka dari
     WA di tab baru menampilkan LOGIN dulu, sementara `activeTab` sudah Jadwal.
     Tanpa gerbang, entri Back tab terdaftar di bawah layar Login, dan ketukan
     Back pertama warga di sana diam-diam "kembali ke Beranda" yang tak terlihat
     — ketukan yang terbakar percuma, kelas bagian D `audit:mundur`. */
  const cangkangTampil = !!auth.user || wargaMode;
  useBackDismiss(cangkangTampil && activeTab !== 'beranda', () => changeTab('beranda'), { lapisan: false });

  /* Alamat ikut tab aktif — lewat antrean back-stack (`gantiPath`), BUKAN
     `replaceState` langsung; alasannya di sana. Selama Login tampil alamat
     SENGAJA tak disentuh: ia membawa niat tautan sampai warga masuk. */
  const alamatKeAkar = useRef(false);
  useEffect(() => {
    if (cangkangTampil) gantiPath(pathTab(activeTab));
    /* Keluar mode warga → "/". WAJIB dari efek, bukan dari handler keluar:
       dipanggil di handler, `gantiPath` jalan SEBELUM cleanup entri tab sempat
       mengantrekan `history.back()`, jadi yang diganti entri tab yang sebentar
       lagi ditinggalkan dan Login mendarat di alamat tab lama (`audit:tautan`
       T9 menangkapnya). Di sini cleanup sudah jalan lebih dulu → antre rapi. */
    else if (alamatKeAkar.current) { alamatKeAkar.current = false; gantiPath('/'); }
  }, [activeTab, cangkangTampil]);

  /* Judul dokumen ikut tab aktif. App satu-halaman tak pernah mengganti judul
     sendiri: sebelumnya kelima layar sama-sama "Hadiran RT 004/006", padahal
     judul inilah yang diumumkan pembaca layar tiap pindah layar dan yang muncul
     di riwayat/pengalih tab HP. Layar Login sengaja memakai judul dasar. */
  useEffect(() => {
    const dasar = 'Hadiran RT 004/006';
    const nama = cangkangTampil ? labelTab(activeTab) : '';
    document.title = nama ? `${nama} · ${dasar}` : dasar;
  }, [activeTab, cangkangTampil]);

  /* Fokus YATIM sesudah pindah tab → judul halaman baru (19 Okt 2026). Tautan
     di konten ("Lihat semua", kaki hero, CTA carousel) ikut lenyap bersama
     halamannya, jadi fokus jatuh ke <body> dan pengguna papan ketik / pembaca
     layar mulai lagi dari puncak dokumen. Hanya bila fokus memang yatim —
     tombol bar nav tetap memegang fokusnya. Ditunggu sampai judulnya ada
     (halaman lazy), maksimal ±2 dtk. Lewati muat pertama: app yang baru dibuka
     tak boleh merebut fokus. */
  const tabPertama = useRef(true);
  useEffect(() => {
    if (tabPertama.current) { tabPertama.current = false; return; }
    let n = 0;
    let raf = 0;
    const coba = () => {
      const a = document.activeElement;
      if (a && a !== document.body && a.isConnected) return;
      const judul = document.querySelector<HTMLElement>('main h1');
      if (judul) {
        if (!judul.hasAttribute('tabindex')) judul.tabIndex = -1;
        judul.focus({ preventScroll: true });
        return;
      }
      if (++n < 120) raf = requestAnimationFrame(coba);
    };
    raf = requestAnimationFrame(coba);
    return () => cancelAnimationFrame(raf);
  }, [activeTab]);

  /* Posisi gulir tab dipulihkan SEBELUM layar dicat (`useLayoutEffect`), jadi
     halaman langsung muncul di tempatnya. Dulu digulir sesudah tampil, lalu
     diulang di 160 & 360 ms tanpa syarat: isi melompat 0 → 1100 → 1102 → 1100 di
     tengah pudarnya, dan warga yang sudah mulai menggulir ditarik balik.
     Ulangannya tetap ada untuk isi yang datang belakangan, tapi hanya kalau
     posisinya memang belum tercapai dan layar belum disentuh. */
  useLayoutEffect(() => {
    const html = document.documentElement;
    const target = scrollPos.current[activeTab] ?? 0;
    const gulir = () => { window.scrollTo(0, target); kabariGulirKode(); };
    /* Header memuai/menyusut SEKETIKA selama ganti tab (lihat index.css). */
    html.classList.add('tab-berganti');
    gulir();
    const selesai = setTimeout(() => html.classList.remove('tab-berganti'), 240);
    const beres = () => { clearTimeout(selesai); html.classList.remove('tab-berganti'); };
    if (target <= 0) return beres;

    /* Header baru menyusut sesudah efek ini, dan itu menggeser posisi 8px.
       Dibetulkan di frame yang SAMA, sebelum layar dicat. */
    const raf = requestAnimationFrame(() => { if (window.scrollY !== target) gulir(); });
    const kejar = () => { if (Math.abs(window.scrollY - target) > 8) gulir(); };
    const t1 = setTimeout(kejar, 160);
    const t2 = setTimeout(kejar, 360);
    const lepas = () => { cancelAnimationFrame(raf); clearTimeout(t1); clearTimeout(t2); };
    const sentuhan = ['pointerdown', 'touchmove', 'wheel', 'keydown'] as const;
    sentuhan.forEach((n) => window.addEventListener(n, lepas, { once: true, passive: true }));
    return () => { lepas(); beres(); sentuhan.forEach((n) => window.removeEventListener(n, lepas)); };
  }, [activeTab]);

  /* Pra-unduh isi app SELAGI warga mengetik sandi.
     Diukur 31 Jul di 400 kbps/latensi 400 ms: sesudah tombol Masuk ditekan,
     cangkang app muncul dalam ±0,5 detik tapi ANGKA baru tampil di ±4,3 detik —
     karena chunk Beranda, klien Supabase, dan belasan chunk ikon baru mulai
     diunduh saat itu juga. Padahal antara layar Login tercat dan tombol ditekan
     ada beberapa detik mengetik: bandwidth yang menganggur.

     Tunggu splash selesai atau interaksi pertama agar unduhan spekulatif tak berebut jaringan
     dengan CSS dan font Login. Hormati mode hemat data. */
  useEffect(() => {
    if (auth.loading || auth.user || wargaMode) return; // hanya saat MENUNGGU di layar Login
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData) return;
    const jalan = () => {
      import('./pages/Beranda').catch(() => {});
      import('./lib/supabase').catch(() => {});
    };
    const splash = document.getElementById('app-splash');
    const lepas = () => {
      clearTimeout(timer);
      splash?.removeEventListener('transitionend', mulai);
      window.removeEventListener('pointerdown', mulai);
      window.removeEventListener('focusin', mulai);
    };
    const mulai = () => { lepas(); jalan(); };
    const timer = setTimeout(mulai, 1200);
    splash?.addEventListener('transitionend', mulai);
    window.addEventListener('pointerdown', mulai, { passive: true });
    window.addEventListener('focusin', mulai);
    return lepas;
  }, [auth.loading, auth.user, wargaMode]);

  // Fade + hapus splash pra-React (#app-splash di index.html) begitu sesi auth
  // siap. Satu frame ditahan agar shell app ter-commit dulu → serah-terima
  // splash → konten mulus tanpa kedip kanvas. Fallback timer menjamin terhapus
  // walau transitionend tak firing.
  useEffect(() => {
    if (auth.loading) return;
    const el = document.getElementById('app-splash');
    if (!el) return;
    let removed = false;
    let raf = 0;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    const remove = () => { if (!removed) { removed = true; el.remove(); } };
    const mulaiFade = () => {
      raf = requestAnimationFrame(() => {
        el.classList.add('as-hide');
        el.addEventListener('transitionend', remove, { once: true });
      });
      fallback = setTimeout(remove, 700);
    };
    /* Stylesheet utama kini non-blocking (lihat plugin css-non-blocking di
       vite.config.ts) supaya splash tercat ~1,8 detik lebih awal. Konsekuensinya
       splash TAK BOLEH dibuang sebelum CSS terpasang — kalau tidak, warga melihat
       kilatan konten tanpa gaya. Di dev CSS masuk lewat JS (tak ada link), jadi
       langsung jalan; jaring 3 detik menjaga splash tak pernah menyandera app
       kalau onload tak firing (mis. CSS dari cache tanpa event). */
    const w = window as unknown as { __cssReady?: boolean };
    if (import.meta.env.DEV || w.__cssReady) {
      mulaiFade();
      return () => { cancelAnimationFrame(raf); clearTimeout(fallback); };
    }
    let done = false;
    const lanjut = () => { if (!done) { done = true; mulaiFade(); } };
    document.addEventListener('css-siap', lanjut, { once: true });
    const jaring = setTimeout(lanjut, 3000);
    return () => {
      done = true;
      document.removeEventListener('css-siap', lanjut);
      clearTimeout(jaring);
      cancelAnimationFrame(raf);
      clearTimeout(fallback);
    };
  }, [auth.loading]);

  if (auth.loading) {
    // Splash ber-brand (logo + nama) > spinner telanjang: first impression
    // terasa "produk", bukan halaman loading generik.
    return (
      <div className="app-bg min-h-dvh flex flex-col items-center justify-center gap-5">
        <img
          src={logoRT}
          alt=""
          width={64}
          height={64}
          className="pop h-16 w-16 rounded-2xl object-contain ring-1 ring-black/[0.06] dark:ring-white/10 rest"
        />
        <div className="flex flex-col items-center gap-4">
          <p className="text-subtitle font-semibold tracking-tight text-ink dark:text-gray-100">Hadiran RT</p>
          {/* Shimmer bar (bahasa .skeleton), bukan spinner — sinkron dgn #app-splash. */}
          <div className="as-bar" aria-hidden="true" />
        </div>
      </div>
    );
  }

  if (!auth.user && !wargaMode) {
    return (
      <Login
        onLogin={auth.signIn}
        /* Tab tujuan = ALAMAT saat tombol ditekan, bukan Beranda paksa: warga
           yang membuka tautan `/jadwal` dari WA mendarat di Jadwal sesudah masuk.
           Gulir ke puncak: di huruf besar Login lebih tinggi dari layar, dan posisi
           gulirnya dulu terbawa ke tengah Beranda. */
        onWargaMode={() => { window.scrollTo(0, 0); simpanWarga(true); setWargaMode(true); setActiveTab(tabDariAlamat()); }}
      />
    );
  }

  const isWargaMode = wargaMode && !auth.user;

  const ctxValue = {
    ...auth,
    isBendahara: auth.role === 'bendahara',
    isWargaMode,
    /* Keluar dari sisi BENDAHARA juga membuang kunci sesi warga. Hari ini jalur
       itu tak bisa dicapai (Login cuma tampil saat `!user && !wargaMode`), tapi
       kunci yang tertinggal di sesi = mode warga diam-diam hidup lagi sesudah
       logout. Murah, dan menutup kelasnya sekarang daripada menunggu ada rute
       baru yang membukanya. */
    signOut: async () => { simpanWarga(false); await auth.signOut(); },
    /* Keluar = kembali ke "/" juga: tanpa itu Login berikutnya membawa alamat
       tab terakhir sbg "niat tautan" yang tak pernah diminta siapa pun. */
    exitWargaMode: () => { simpanWarga(false); alamatKeAkar.current = true; setWargaMode(false); setActiveTab('beranda'); },
  };

  return (
    <AuthContext.Provider value={ctxValue}>
      <div className="app-bg min-h-dvh">
        {/* Toast tercat PALING ATAS layar, jadi di DOM ia juga PERTAMA — urutan
            fokus = urutan visual. Dulu ia di ekor (sesudah BottomNav): tombol
            "Urungkan" berjarak 83 Tab dari "Semua Hadir", mustahil dicapai dalam
            umurnya. Kini satu Shift+Tab melewati Header. Dijaga `audit:toast` T5. */}
        <Toaster />
        <Header
          role={isWargaMode ? 'warga' : auth.role}
          onLogout={isWargaMode ? ctxValue.exitWargaMode : auth.signOut}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onOpenRiwayat={() => setRiwayatOpen(true)}
          onOpenLaporan={ctxValue.isBendahara ? () => setLaporanOpen(true) : undefined}
          onOpenBackup={ctxValue.isBendahara ? () => setBackupOpen(true) : undefined}
          onOpenAnggota={ctxValue.isBendahara ? () => setAnggotaOpen(true) : undefined}
          onOpenTentang={() => setTentangOpen(true)}
          onOpenKartu={() => setKartuOpen(true)}
          onBagikan={() => bagikanHalaman(labelTab(activeTab), pathTab(activeTab))}
        />
        {/* Nav = bar DOK bawah (h-[70px] + safe-area di dalam bar) → beri ruang
            agar konten tak ngumpet di belakangnya: 4.5rem bar + 1.75rem napas.
            Nilai sinkron dgn offset FAB & tombol sticky absensi (satu sistem). */}
        <main className="max-w-lg mx-auto px-4 pt-4" style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom) + 1.75rem + var(--ruang-pasang, 0px))' }}>
          <PullToRefresh onRefresh={handleRefresh}>
            <div {...swipe}>
              <div key={`${activeTab}-${refreshKey}`} className="page-in">
                <Suspense fallback={<PageFallback />}>
                  {activeTab === 'beranda'  && <Beranda onNavigate={(tab) => changeTab(tab as TabName)} onOpenKartu={() => setKartuOpen(true)} />}
                  {activeTab === 'jadwal'   && (isWargaMode ? <JadwalWargaPage /> : <JadwalPage />)}
                  {activeTab === 'talangan' && <TalanganPage onBack={isWargaMode ? () => changeTab('beranda') : undefined} />}
                  {activeTab === 'kas'      && <KasHadiranPage />}
                  {activeTab === 'kas-rt'   && <KasRTPage />}
                </Suspense>
              </div>
            </div>
          </PullToRefresh>
        </main>
        <BottomNav active={activeTab} onChange={changeTab} isWargaMode={isWargaMode} />
        {/* Registrasi service worker; kabar versi baru = strip di Header (lib/versiBaru.ts) */}
        <PwaUpdatePrompt />
        {/* Banner pasang app (Android prompt / panduan iOS) */}
        <InstallPrompt aktif={activeTab === 'beranda'} />
        {/* Sambutan orientasi sekali-lihat (warga baru) — self-gate via localStorage */}
        <WelcomeSheet />
        {/* Overlay bendahara/umum — chunk dimuat saat pertama dibuka (gate by state).
            Tiap overlay return null saat !open, jadi mount-on-open setara perilaku. */}
        <Suspense fallback={null}>
          {/* Riwayat Aktivitas terbuka utk warga juga (transparansi: siapa
              bendahara yg meng-input/mengubah data kas) — lihat RLS
              `20260901000000_audit_log_anon_read.sql`, dibatasi ke 4
              kategori kas (bukan seluruhnya, warga tak diberi dump anggota). */}
          {riwayatOpen && (
            <RiwayatAktivitas open onClose={() => setRiwayatOpen(false)} />
          )}
          {ctxValue.isBendahara && laporanOpen && (
            <LaporanTriwulan open onClose={() => setLaporanOpen(false)} />
          )}
          {ctxValue.isBendahara && backupOpen && (
            <BackupRestore open onClose={() => setBackupOpen(false)} />
          )}
          {ctxValue.isBendahara && anggotaOpen && (
            <KelolaAnggota open onClose={() => setAnggotaOpen(false)} />
          )}
          {kartuOpen && (
            <KartuWarga open onClose={() => setKartuOpen(false)} />
          )}
          {tentangOpen && (
            <TentangApp open onClose={() => setTentangOpen(false)} />
          )}
        </Suspense>
      </div>
    </AuthContext.Provider>
  );
}
