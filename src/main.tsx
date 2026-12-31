import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary';
// Inter lokal untuk teks, judul dan nominal.
import './index.css';
import './surfaces.css';


// Pulih otomatis dari "chunk basi": setelah versi baru di-deploy, index.html lama
// yang masih terbuka bisa menunjuk ke hash chunk yang sudah 404 → dynamic import()
// gagal (mis. tombol PDF "loading terus"). Muat ulang sekali untuk ambil versi
// terbaru, lalu izinkan pemulihan lagi setelah app sehat beberapa detik.
window.addEventListener('vite:preloadError', () => {
  if (sessionStorage.getItem('chunkReload')) return;
  sessionStorage.setItem('chunkReload', '1');
  window.location.reload();
});
setTimeout(() => sessionStorage.removeItem('chunkReload'), 5000);

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
      {/* Observability: traffic (Analytics) saja. Speed Insights DIBUANG
          19 Okt 2026: ±5,9 kB per kunjungan pertama di HP warga (1,2 kB di
          bundel + 4,7 kB skrip /_vercel/speed-insights) plus kiriman tiap
          kunjungan, untuk angka yang sudah dijaga lebih ketat oleh sapuan
          repo (`audit:muat` · `lompat` · `respon`). Analytics dipertahankan:
          murah, dan satu-satunya yang menjawab "apakah warga membuka app". */}
      <Analytics />
    </StrictMode>
  );
}
