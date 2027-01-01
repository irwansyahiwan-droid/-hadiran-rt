import { supabase } from './supabase';
import { wajibBerubah } from './tulisAman';
import { ringkasAbsensi } from './absensiHitung';
import { TALANGAN_PER_ORANG } from './absensiHitung';
import type { AbsensiStatus, Tarikan, Warga } from './types';

/** Hasil hitung yang dipakai kartu rincian pasca-simpan (ResultCard). */
export interface HasilSimpanTarikan {
  tarikanNomor: number;
  hadirCount: number;
  titipCount: number;
  /** Yang KENA talangan (tidak_hadir) — bukan sekadar "tidak hadir". */
  tidakCount: number;
  kasTotal: number;
  talanganTotal: number;
  sohibulBaitTerima: number;
  /** Nama pembayar 'tidak_hadir' — untuk kontrol cek-fisik bendahara. */
  tidakHadirNama: string[];
}

/**
 * Simpan absensi & tutup satu tarikan — jalur TULIS paling menentukan di app.
 *
 * Sebelumnya seluruh rantai ini hidup sebagai fungsi lokal di dalam komponen
 * `AbsensiView` (Jadwal.tsx), jadi tak bisa diuji tanpa merender React: yang
 * paling menentukan uang justru satu-satunya yang hanya terjaga lewat pembacaan
 * kode. Dipindah ke sini apa adanya — perilakunya tidak diubah — supaya bisa
 * dikunci `simpanTarikan.test.ts`.
 *
 * Empat tabel ditulis berurutan (absensi, talangan, transaksi_kas, tarikan).
 * Supabase TIDAK melempar saat gagal, jadi TIAP langkah wajib cek `error` lalu
 * throw; tanpa itu koneksi putus di tengah = data setengah tertulis dengan layar
 * yang mengaku sukses. Perbaikan penuh = RPC atomik seperti `batalkan_tarikan()`.
 *
 * ATURAN YANG PALING MAHAL BILA RUSAK: status lunas talangan dibaca DULU sebelum
 * baris talangan dihapus, lalu dipasang kembali. Tanpa itu, "Hitung Ulang" pada
 * tarikan lama akan me-reset warga yang SUDAH membayar jadi belum lunas — dan
 * mereka ditagih dua kali.
 */
export async function simpanTarikanSelesai(
  tarikan: Pick<Tarikan, 'id' | 'nomor' | 'tanggal' | 'penutup'>,
  wargaList: Warga[],
  map: Record<string, AbsensiStatus>,
  sohibulId: string,
): Promise<HasilSimpanTarikan> {
  const tarikanId = tarikan.id;
  const pembayarList = wargaList.filter((w) => w.id !== sohibulId);

  // Semua hitungan uang & talangan dari satu sumber teruji (absensiHitung) →
  // layar, PDF, dan data tersimpan tak pernah beda rumus.
  const r = ringkasAbsensi(wargaList, map, sohibulId);

  let tarikanNomor = tarikan.nomor;
  if (tarikan.penutup) {
    const absensi = Object.fromEntries(pembayarList.map((w) => [w.id, map[w.id]]));
    const { data, error } = await supabase.rpc('simpan_tarikan_penutup', {
      p_tarikan_id: tarikanId,
      p_absensi: absensi,
      p_dikunci_pada: tarikan.penutup.dikunci_pada,
    });
    if (error) throw new Error(error.message);
    if (typeof data === 'number') tarikanNomor = data;
  } else {
    await simpanTarikanReguler(tarikan, wargaList, map, r);
  }

  return {
    tarikanNomor,
    hadirCount: r.hadirCount,
    titipCount: r.titipCount,
    tidakCount: r.talanganCount,
    kasTotal: r.kasTotal,
    talanganTotal: r.talanganTotal,
    sohibulBaitTerima: r.sohibulBaitTerima,
    tidakHadirNama: r.tidakHadirNama,
  };
}

async function simpanTarikanReguler(
  tarikan: Pick<Tarikan, 'id' | 'nomor' | 'tanggal'>,
  wargaList: Warga[],
  map: Record<string, AbsensiStatus>,
  { hadirCount, pembayarCount, kasTotal: kasTerkumpul, talanganIds }: ReturnType<typeof ringkasAbsensi>,
) {
  const tarikanId = tarikan.id;
  // 1) Status lunas yang SUDAH ada — dibaca sebelum penghapusan (lihat catatan
  //    di atas: ini yang menjaga warga tak ditagih dua kali).
  const { data: existingLunas, error: eLunas } = await supabase
    .from('talangan')
    .select('warga_id, tanggal_lunas')
    .eq('tarikan_id', tarikanId)
    .eq('status_lunas', true);
  if (eLunas) throw eLunas;
  const lunasMap = new Map<string, string | null>(
    (existingLunas ?? []).map((t) => [t.warga_id as string, (t.tanggal_lunas as string | null) ?? null]),
  );

  // 2) Absensi — tulis ulang apa adanya untuk SEMUA anggota (termasuk Sohibul).
  const eDelAbs = (await supabase.from('absensi').delete().eq('tarikan_id', tarikanId)).error;
  if (eDelAbs) throw eDelAbs;
  const absensiRows = wargaList.map((w) => ({
    tarikan_id: tarikanId,
    warga_id: w.id,
    status: map[w.id] ?? 'tidak_hadir',
  }));
  if (absensiRows.length) {
    const { error } = await supabase.from('absensi').insert(absensiRows);
    if (error) throw error;
  }

  // 3) Talangan — hanya pembayar 'tidak_hadir'; status lunas lama dikembalikan.
  const eDelTal = (await supabase.from('talangan').delete().eq('tarikan_id', tarikanId)).error;
  if (eDelTal) throw eDelTal;
  if (talanganIds.length) {
    const { error } = await supabase.from('talangan').insert(
      talanganIds.map((warga_id) => ({
        tarikan_id: tarikanId,
        warga_id,
        nominal: TALANGAN_PER_ORANG,
        status_lunas: lunasMap.has(warga_id),
        tanggal_lunas: lunasMap.get(warga_id) ?? null,
      })),
    );
    if (error) throw error;
  }

  // 4) Kas masuk — dihapus dulu supaya Hitung Ulang tak menggandakan.
  /* `.is('warga_id', null)` WAJIB — dan ini mencegah HILANGNYA data, bukan
     sekadar kerapian. Kode ini hanya pernah menulis SATU baris agregat per
     tarikan (tanpa warga_id), tapi data lama memakai pola lain: satu baris
     Rp5.000 PER WARGA dengan warga_id terisi. Tarikan #5 punya 57 di antaranya.
     Tanpa penyaring ini, satu ketukan "Hitung Ulang" pada tarikan itu MENGHAPUS
     ke-57 catatan per-warga — riwayat yang tak bisa dipulihkan dari layar mana
     pun. Totalnya memang tak berubah (laporan mengambil pendapatan dari
     `total_terkumpul`, lihat catatan di laporan.ts), tapi app ini berkas
     pertanggungjawaban: rinciannya bagian dari nilainya.
     Diverifikasi langsung ke produksi 23 Agu 2026. */
  const eDelTx = (await supabase.from('transaksi_kas').delete()
    .eq('tarikan_id', tarikanId).eq('tipe', 'kas_masuk').is('warga_id', null)).error;
  if (eDelTx) throw eDelTx;
  if (pembayarCount) {
    const { error } = await supabase.from('transaksi_kas').insert({
      tipe: 'kas_masuk',
      nominal: kasTerkumpul,
      keterangan: `Kas hadiran tarikan #${tarikan.nomor} (${pembayarCount} pembayar × Rp5.000)`,
      tanggal: tarikan.tanggal,
      tarikan_id: tarikanId,
      saldo_setelah: 0,
    });
    if (error) throw error;
  }

  // 5) Ringkasan tarikan.
  /* Satu-satunya langkah rantai ini yang nol-barisnya berarti GAGAL. Ketiga
     DELETE di atas boleh kena nol baris (belum pernah disimpan), tapi tarikan
     yang sedang ditutup WAJIB ada — nol baris di sini berarti barisnya hilang
     dari perangkat lain atau izin tulis mati, dan tanpa `.select()` balasannya
     204 kosong yang identik dgn sukses. Lihat lib/tulisAman.ts. */
  wajibBerubah(await supabase.from('tarikan').update({
    status: 'selesai',
    total_hadir: hadirCount,
    total_warga: pembayarCount,
    total_terkumpul: kasTerkumpul,
  }).eq('id', tarikanId).select('id'), 'menutup tarikan');
}
