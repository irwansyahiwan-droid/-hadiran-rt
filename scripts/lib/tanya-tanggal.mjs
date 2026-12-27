/* Dialog "Simpan tarikan #N sekarang?" (27 Des 2026) — muncul saat absensi
   disimpan SEBELUM tanggal tarikannya tiba. Sapuan yang menekan "Simpan &
   Hitung Iuran" memproses tarikan BERIKUTNYA, jadi bertanggal nanti hampir
   selalu, tapi tidak di hari-H — karena itu bersyarat, bukan wajib. Kalau
   dialognya muncul dan tak terlewati, penantian berikutnya di tiap sapuan
   (overlay sukses / kartu hasil) yang meledak. */
export async function lewatiTanyaTanggal(page, ukur) {
  const tetap = page.getByRole('button', { name: 'Tetap simpan' });
  if (!(await tetap.waitFor({ timeout: 1500 }).then(() => true, () => false))) return false;
  if (ukur) { await page.waitForTimeout(400); await ukur(); }
  await tetap.click();
  await page.waitForTimeout(400);
  return true;
}
