// Vercel Serverless Function: GET/POST /api/cron-tahun-baru
// Mengambil data kas 2026 live dari Supabase lalu mengirim ucapan & laporan
// tutup tahun ke Grup WhatsApp warga RT 004/006 Tanah Baru via gateway WA (Fonnte).
//
// Environment Variables wajib di Vercel:
//   - VITE_SUPABASE_URL       (sudah ada)
//   - VITE_SUPABASE_ANON_KEY  (sudah ada)
//   - CRON_SECRET             (kode rahasia bebas, mis. "rt004-tahunbaru-2027")
//   - WA_GATEWAY_URL          (endpoint kirim Fonnte)
//   - FONNTE_TOKEN            (token device Fonnte)
//   - WA_GROUP_ID             (Group ID grup WhatsApp warga, mis. 120363xxxx@g.us)
//   - APP_BASE_URL            (URL aplikasi, mis. domain Vercel HadiranRT)
//
// Parameter uji coba opsional:
//   ?dry=1                    -> hanya tampilkan preview pesan JSON tanpa mengirim ke WA
//   ?target=<GROUP_ID_TES>    -> kirim ke grup uji coba khusus (bukan grup warga utama)

const SALDO_AWAL_KETERANGAN = 'Saldo Awal Kas RT';
const CUTOFF_2026 = '2026-12-31';
const START_2026 = '2026-01-01';

const rp = (n) => {
  const abs = Math.abs(Math.round(Number(n) || 0));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return (n < 0 ? '-Rp' : 'Rp') + formatted;
};

async function fetchAllTable(baseUrl, anonKey, table, select, extraParams = '') {
  const pageSize = 1000;
  const all = [];
  for (let from = 0; ; from += pageSize) {
    const to = from + pageSize - 1;
    const url = `${baseUrl}/rest/v1/${table}?select=${encodeURIComponent(select)}&order=id.asc${extraParams}`;
    const res = await fetch(url, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Range: `${from}-${to}`,
        Prefer: 'count=exact',
      },
    });
    if (!res.ok) throw new Error(`Supabase HTTP ${res.status} pada tabel ${table}`);
    const rows = await res.json();
    all.push(...rows);
    if (rows.length < pageSize) break;
  }
  return all;
}

async function ambilRingkasan2026(supabaseUrl, supabaseKey) {
  const [tarikan, transaksiKas, kasRt] = await Promise.all([
    fetchAllTable(supabaseUrl, supabaseKey, 'tarikan', 'tanggal,status,total_terkumpul', '&status=eq.selesai'),
    fetchAllTable(supabaseUrl, supabaseKey, 'transaksi_kas', 'tipe,nominal,tanggal', '&tipe=eq.setor_kas_rt'),
    fetchAllTable(supabaseUrl, supabaseKey, 'kas_rt', 'tipe,nominal,tanggal,keterangan,kategori'),
  ]);

  let hadiranMasuk2026 = 0;
  let hadiranMasukTotal = 0;
  let hadiranSetorTotal = 0;
  let pertemuan2026 = 0;
  let rtSaldoAwal = 0;
  let rtMasukIuranWarga2026 = 0;
  let rtMasukTotal = 0;
  let rtKeluarTotal = 0;

  for (const t of tarikan) {
    if (!t.tanggal || t.tanggal > CUTOFF_2026) continue;
    const nom = Number(t.total_terkumpul) || 0;
    hadiranMasukTotal += nom;
    if (t.tanggal >= START_2026) {
      hadiranMasuk2026 += nom;
      pertemuan2026 += 1;
    }
  }

  for (const tx of transaksiKas) {
    if (!tx.tanggal || tx.tanggal > CUTOFF_2026) continue;
    hadiranSetorTotal += Number(tx.nominal) || 0;
  }

  for (const row of kasRt) {
    if (!row.tanggal || row.tanggal > CUTOFF_2026) continue;
    const nom = Number(row.nominal) || 0;
    if (row.keterangan === SALDO_AWAL_KETERANGAN) {
      rtSaldoAwal += nom;
    } else if (row.tipe === 'keluar') {
      rtKeluarTotal += nom;
    } else {
      rtMasukTotal += nom;
      if (row.kategori === 'iuran_warga') rtMasukIuranWarga2026 += nom;
    }
  }

  return {
    hadiranMasuk2026,
    pertemuan2026,
    hadiranBelumSetor: hadiranMasukTotal - hadiranSetorTotal,
    rtSaldoAwal,
    rtMasukIuranWarga2026,
    rtMasukTotal,
    rtKeluarTotal,
    rtSaldoAkhir: rtSaldoAwal + rtMasukTotal - rtKeluarTotal,
  };
}

function susunPesanTahunBaru(data, appBaseUrl) {
  const linkLaporan = `${appBaseUrl.replace(/\/+$/, '')}/kilas-balik-2026`;
  const barisBelumSetor =
    data.hadiranBelumSetor !== 0
      ? `• Kas Hadiran Belum Disetor: *${rp(data.hadiranBelumSetor)}*\n`
      : '';

  return [
    '🎆 *SELAMAT TAHUN BARU 2027* 🎆',
    '*Warga RT 004 / RW 006 Tanah Baru, Beji, Depok*',
    '',
    'Assalamu’alaikum Wr. Wb. / Salam sejahtera Bapak & Ibu sekalian,',
    '',
    '_Ada kado kecil untuk kita semua: perjalanan dan laporan kas setahun ini._',
    '',
    '📊 *Ringkasan Tutup Buku Tahun 2026:*',
    `• Kas Hadiran Terkumpul: *${rp(data.hadiranMasuk2026)}* (${data.pertemuan2026}× pertemuan)`,
    `• Kas Warga (Non-Hadiran): *${rp(data.rtMasukIuranWarga2026)}*`,
    `• Total Pengeluaran Warga: *${rp(data.rtKeluarTotal)}*`,
    `• *Saldo Akhir Kas RT 2026: ${rp(data.rtSaldoAkhir)}*`,
    barisBelumSetor.trimEnd(),
    '',
    '✨ *Buka kado interaktif Kilas Balik 2026 & rincian lengkapnya di sini:*',
    linkLaporan,
    '',
    'Terima kasih atas kebersamaan, dukungan, dan kepercayaan seluruh warga sepanjang 2026. Semoga di tahun 2027 lingkungan kita makin guyub, sehat, dan penuh berkah.',
    '',
    '— *Ketua RT & Staff RT 004/006 Tanah Baru*',
    '_Didukung oleh HadiranRT_',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // 1. Validasi CRON_SECRET
  const expectedSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const querySecret = typeof req.query?.secret === 'string' ? req.query.secret : '';

  if (!expectedSecret || (bearerToken !== expectedSecret && querySecret !== expectedSecret)) {
    return res.status(401).json({ error: 'Unauthorized: CRON_SECRET tidak cocok.' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const appBaseUrl = process.env.APP_BASE_URL || (req.headers.host ? `https://${req.headers.host}` : '');

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: 'Konfigurasi Supabase belum diatur di Vercel.' });
  }

  try {
    const data = await ambilRingkasan2026(supabaseUrl, supabaseKey);
    const message = susunPesanTahunBaru(data, appBaseUrl);

    const isDryRun = req.query?.dry === '1' || req.query?.dry === 'true';
    const targetGroup =
      (typeof req.query?.target === 'string' && req.query.target.trim()) ||
      process.env.WA_GROUP_ID;

    if (isDryRun) {
      return res.status(200).json({
        ok: true,
        mode: 'dry-run',
        target: targetGroup || '(belum diatur)',
        ringkasan: data,
        previewPesan: message,
      });
    }

    const gatewayUrl = process.env.WA_GATEWAY_URL;
    const fonnteToken = process.env.FONNTE_TOKEN;

    if (!gatewayUrl || !fonnteToken || !targetGroup) {
      return res.status(500).json({
        error: 'Environment WA_GATEWAY_URL, FONNTE_TOKEN, atau WA_GROUP_ID belum lengkap.',
      });
    }

    // 2. Kirim ke Grup WhatsApp via Fonnte
    const form = new URLSearchParams();
    form.set('target', targetGroup);
    form.set('message', message);

    const waRes = await fetch(gatewayUrl, {
      method: 'POST',
      headers: {
        Authorization: fonnteToken,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    const waResult = await waRes.json().catch(() => ({ rawStatus: waRes.status }));

    return res.status(waRes.ok ? 200 : 502).json({
      ok: waRes.ok,
      mode: 'live',
      target: targetGroup,
      sentAt: new Date().toISOString(),
      ringkasan: data,
      gatewayResponse: waResult,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim laporan.',
    });
  }
}
