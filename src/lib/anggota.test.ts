import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * Jaring pengaman jalur TULIS: Supabase TIDAK melempar saat gagal — ia
 * mengembalikan `{ data: null, error }`. Kalau `recomputeTarikan()` mengabaikan
 * `error`, fungsi tetap PULANG NORMAL dan pemanggilnya (Kelola Anggota → tambah
 * anggota susulan) menampilkan toast "…lunas N tarikan · Kas +Rp…" padahal buku
 * kas tidak bergerak sama sekali. Uji ini mengunci perilaku yang benar: gagal =
 * melempar, supaya `catch` di UI memasang toast error.
 */

type Res = { data: unknown; error: unknown };

/** Antrean jawaban per-langkah; tiap panggilan mengambil satu. */
let antrean: Res[] = [];
/** Tiap `.is(kolom, nilai)` yang dipasang — utk meng-assert penyaring. */
let penyaringIs: [string, unknown][] = [];
const ambil = (): Res => antrean.shift() ?? { data: [], error: null };

// Query builder palsu: semua method mengembalikan `this`, dan hasilnya diambil
// saat di-`await` (thenable) — meniru bentuk PostgrestFilterBuilder.
function builder(): Record<string, unknown> {
  const b: Record<string, unknown> = {};
  /* `.is()` DIREKAM, bukan sekadar diteruskan: penyaring `warga_id IS NULL`
     itulah yang membuat `.maybeSingle()` tak lagi melihat 58 baris sekaligus
     (406 PGRST116) pada tarikan yang datanya memakai pola kas per-warga lama. */
  b.is = (kolom: string, nilai: unknown) => { penyaringIs.push([kolom, nilai]); return b; };
  for (const m of ['select', 'insert', 'update', 'delete', 'upsert', 'eq', 'neq', 'in', 'order']) {
    b[m] = () => b;
  }
  b.single = () => Promise.resolve(ambil());
  b.maybeSingle = () => Promise.resolve(ambil());
  b.then = (resolve: (v: Res) => unknown) => Promise.resolve(ambil()).then(resolve);
  return b;
}

vi.mock('./supabase', () => ({
  supabase: { from: () => builder() },
}));

const { recomputeTarikan, jadwalSohibulMendatang } = await import('./anggota');

const TARIKAN = { data: { id: 't1', nomor: 3, tanggal: '2026-07-01', sohibul_bait_id: 'w1' }, error: null };
const ABSENSI = { data: [{ warga_id: 'w2', status: 'hadir' }, { warga_id: 'w3', status: 'tidak_hadir' }], error: null };
const TALANGAN_ADA = { data: [], error: null };
const KAS_ROW = { data: null, error: null };
/* Tulis yang berhasil mengembalikan BARIS-nya — jalur tulis memakai
   `.select('id')` agar "0 baris" bisa dibedakan dari "1 baris". */
const OK = { data: [{ id: 'ok' }], error: null };

beforeEach(() => { antrean = []; penyaringIs = []; });

describe('recomputeTarikan — kegagalan tulis tidak boleh diam', () => {
  /* Cacat NYATA di produksi (23 Agu 2026): tarikan #5 punya 58 baris kas_masuk —
     57 di antaranya pola LAMA, satu baris Rp5.000 per warga dgn `warga_id`
     terisi, plus satu baris agregat milik kode ini. `.maybeSingle()` menolak
     keras: HTTP 406 PGRST116 "Cannot coerce the result to a single JSON object".
     Akibatnya `backfillAnggotaSusulan` melempar DI TENGAH loop — sebagian
     tarikan sudah di-upsert & dihitung ulang, sisanya tidak.
     Penyaring `warga_id IS NULL` yang membuatnya kembali tunggal. */
  it('membaca kas masuk HANYA baris agregat (warga_id null) — data kas per-warga lama tak bikin 406', async () => {
    antrean = [TARIKAN, ABSENSI, TALANGAN_ADA, KAS_ROW, OK, OK];
    await recomputeTarikan('t1').catch(() => {});
    expect(penyaringIs).toContainEqual(['warga_id', null]);
  });

  it('melempar saat INSERT talangan gagal', async () => {
    antrean = [
      TARIKAN, ABSENSI, TALANGAN_ADA,
      { data: null, error: { message: 'insert talangan gagal' } }, // insert talangan
    ];
    await expect(recomputeTarikan('t1')).rejects.toBeTruthy();
  });

  it('melempar saat UPDATE ringkasan tarikan gagal (langkah terakhir)', async () => {
    antrean = [
      TARIKAN, ABSENSI, TALANGAN_ADA,
      OK,        // insert talangan
      KAS_ROW,   // maybeSingle kas_masuk → belum ada
      OK,        // insert kas_masuk
      { data: null, error: { message: 'update tarikan gagal' } }, // update tarikan
    ];
    await expect(recomputeTarikan('t1')).rejects.toBeTruthy();
  });

  it('melempar saat BACA absensi gagal (hitungan tak boleh jalan di atas data kosong palsu)', async () => {
    antrean = [
      TARIKAN,
      { data: null, error: { message: 'baca absensi gagal' } },
    ];
    await expect(recomputeTarikan('t1')).rejects.toBeTruthy();
  });

  it('menjaga jumlah pembayar ketika arsip hanya punya sebagian absensi', async () => {
    antrean = [
      { ...TARIKAN, data: { ...TARIKAN.data, total_terkumpul: 20000 } },
      ABSENSI,
      TALANGAN_ADA,
    ];
    await expect(recomputeTarikan('t1')).rejects.toThrow('Data peserta tarikan lama belum lengkap');
  });

  it('tetap menghitung talangan lama walau absensinya belum tercatat', async () => {
    antrean = [TARIKAN, ABSENSI, { data: [{ id: 'debt', warga_id: 'w4' }], error: null }, OK, KAS_ROW, OK, OK];
    await expect(recomputeTarikan('t1')).resolves.toMatchObject({ pembayarCount: 3, talanganCount: 2 });
  });

  it('pulang normal ketika semua langkah sukses', async () => {
    antrean = [TARIKAN, ABSENSI, TALANGAN_ADA, OK, KAS_ROW, OK, OK];
    const r = await recomputeTarikan('t1');
    expect(r.nomor).toBe(3);
    // w1 = Sohibul (di luar akuntansi) → pembayar = w2 & w3
    expect(r.pembayarCount).toBe(2);
    expect(r.talanganCount).toBe(1); // hanya w3 'tidak_hadir'
  });
});

/**
 * Penjaga "anggota ini masih Sohibul Bait di tarikan mendatang". Ia harus
 * gagal-TERTUTUP: kalau querynya gagal dan hasilnya dianggap daftar kosong,
 * penjaga diam-diam mati dan anggota yang masih dijadwalkan MENERIMA arisan
 * tetap dinonaktifkan — tarikan itu lalu kehilangan penerimanya.
 */
describe('jadwalSohibulMendatang — penjaga nonaktif harus gagal-tertutup', () => {
  it('MELEMPAR saat query gagal, bukan mengembalikan daftar kosong', async () => {
    antrean = [{ data: null, error: { message: 'network' } }];
    await expect(jadwalSohibulMendatang('w9')).rejects.toBeTruthy();
  });

  it('daftar kosong hanya berarti benar-benar tak ada jadwal mendatang', async () => {
    antrean = [{ data: [], error: null }];
    await expect(jadwalSohibulMendatang('w9')).resolves.toEqual([]);
  });

  it('mengembalikan nomor tarikan yang menahan penonaktifan', async () => {
    antrean = [{ data: [{ nomor: 8 }, { nomor: 12 }], error: null }];
    await expect(jadwalSohibulMendatang('w9')).resolves.toEqual([8, 12]);
  });
});
