// Vercel Serverless Function: GET /api/kilas-balik-2026
// Mengambil data kas 2026 langsung dari Supabase dengan rumus identik src/lib/laporan.ts

const SALDO_AWAL_KETERANGAN = 'Saldo Awal Kas RT';
const CUTOFF_2026 = '2026-12-31';
const START_2026 = '2026-01-01';

const LABEL_KELUAR = {
  donasi_rawat_inap: 'Donasi Rawat Inap',
  pemeliharaan: 'Pemeliharaan Lingkungan',
  sosial: 'Sosial Warga',
  musholah_al_jihad: 'Kas Musholah Al Jihad',
  hut_ri: 'Perayaan HUT RI 17 Agustusan',
  kegiatan_keagamaan: 'Kegiatan Keagamaan',
  lainnya: 'Operasional & Lain-lain',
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

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: 'Konfigurasi Supabase belum tersedia di environment.' });
  }

  try {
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
    let rtMasukHadiran2026 = 0;
    let rtMasukIuranWarga2026 = 0;
    let rtMasukLainnya2026 = 0;
    let rtMasukTotal = 0;
    let rtKeluarTotal = 0;
    let totalTransaksi = 0;

    for (const t of tarikan) {
      if (!t.tanggal || t.tanggal > CUTOFF_2026) continue;
      const nom = Number(t.total_terkumpul) || 0;
      hadiranMasukTotal += nom;
      if (t.tanggal >= START_2026) {
        hadiranMasuk2026 += nom;
        pertemuan2026 += 1;
      }
      totalTransaksi += 1;
    }

    for (const tx of transaksiKas) {
      if (!tx.tanggal || tx.tanggal > CUTOFF_2026) continue;
      hadiranSetorTotal += Number(tx.nominal) || 0;
      totalTransaksi += 1;
    }

    const mapKeluar = new Map();
    for (const row of kasRt) {
      if (!row.tanggal || row.tanggal > CUTOFF_2026) continue;
      const nom = Number(row.nominal) || 0;
      totalTransaksi += 1;

      if (row.keterangan === SALDO_AWAL_KETERANGAN) {
        rtSaldoAwal += nom;
      } else if (row.tipe === 'keluar') {
        rtKeluarTotal += nom;
        const key = row.kategori && LABEL_KELUAR[row.kategori] ? row.kategori : 'lainnya';
        mapKeluar.set(key, (mapKeluar.get(key) || 0) + nom);
      } else {
        rtMasukTotal += nom;
        if (row.kategori === 'hadiran') rtMasukHadiran2026 += nom;
        else if (row.kategori === 'iuran_warga') rtMasukIuranWarga2026 += nom;
        else rtMasukLainnya2026 += nom;
      }
    }

    const hadiranBelumSetor = hadiranMasukTotal - hadiranSetorTotal;
    const rtSaldoAkhir = rtSaldoAwal + rtMasukTotal - rtKeluarTotal;
    const topPengeluaran = [...mapKeluar.entries()]
      .map(([key, total]) => ({ key, label: LABEL_KELUAR[key] || 'Lain-lain', total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    return res.status(200).json({
      updatedAt: new Date().toISOString(),
      hadiranMasuk2026,
      hadiranMasukTotal,
      hadiranSetorTotal,
      hadiranBelumSetor,
      pertemuan2026,
      rtSaldoAwal,
      rtMasukHadiran2026,
      rtMasukIuranWarga2026,
      rtMasukLainnya2026,
      rtMasukTotal,
      rtKeluarTotal,
      rtSaldoAkhir,
      totalTransaksi,
      topPengeluaran,
    });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Gagal membaca data Supabase',
    });
  }
}
