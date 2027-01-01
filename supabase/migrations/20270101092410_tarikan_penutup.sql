BEGIN;

ALTER TABLE public.warga ADD COLUMN nonaktif_mulai date;
ALTER TABLE public.tarikan ADD COLUMN penutup jsonb;

-- These fields are stored alongside their parent records, so the existing
-- backup and audit mechanisms capture them automatically.
CREATE FUNCTION public.pratinjau_tarikan_penutup(p_tarikan_id uuid, p_mulai date)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  target public.tarikan%ROWTYPE;
  daftar jsonb;
BEGIN
  IF NOT privat.is_bendahara() THEN
    RAISE EXCEPTION 'Hanya bendahara yang boleh menyiapkan tarikan penutup';
  END IF;

  SELECT * INTO target FROM public.tarikan WHERE id = p_tarikan_id;
  IF NOT FOUND OR target.status <> 'dijadwalkan' OR target.penutup IS NOT NULL THEN
    RAISE EXCEPTION 'Jadwal sudah berubah. Muat ulang daftar tarikan.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.warga w
    WHERE w.id = target.sohibul_bait_id AND NOT w.status_aktif
      AND (w.nonaktif_mulai IS NULL OR w.nonaktif_mulai <= target.tanggal)
  ) THEN
    RAISE EXCEPTION 'Tarikan penutup hanya untuk Sohibul Bait yang nonaktif pada tanggal tarikan.';
  END IF;
  IF p_mulai IS NULL OR p_mulai >= target.tanggal THEN
    RAISE EXCEPTION 'Pilih awal putaran sebelum tanggal tarikan penutup.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tarikan lain
    WHERE lain.id <> target.id AND lain.sohibul_bait_id = target.sohibul_bait_id
      AND (
        (lain.status = 'selesai' AND lain.tanggal >= p_mulai AND lain.tanggal <= target.tanggal)
        OR (lain.status <> 'selesai' AND lain.penutup IS NOT NULL)
      )
  ) THEN
    RAISE EXCEPTION 'Sohibul Bait sudah menerima pada putaran ini atau masih punya daftar penutup terkunci.';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(bukti) ORDER BY bukti.warga_id), '[]'::jsonb)
  INTO daftar
  FROM (
    SELECT DISTINCT ON (asal.sohibul_bait_id)
      asal.sohibul_bait_id AS warga_id, w.nama,
      asal.id AS tarikan_id, asal.nomor, asal.tanggal
    FROM public.tarikan asal
    JOIN public.warga w ON w.id = asal.sohibul_bait_id
    LEFT JOIN public.absensi a ON a.tarikan_id = asal.id AND a.warga_id = target.sohibul_bait_id
    WHERE asal.status = 'selesai' AND asal.tanggal >= p_mulai AND asal.tanggal < target.tanggal
      AND asal.sohibul_bait_id <> target.sohibul_bait_id
      AND NOT EXISTS (
        SELECT 1 FROM public.talangan l WHERE l.tarikan_id = asal.id
          AND l.warga_id = target.sohibul_bait_id AND NOT l.status_lunas
      )
      AND (
        a.status IN ('hadir', 'titip') OR EXISTS (
          SELECT 1 FROM public.talangan l WHERE l.tarikan_id = asal.id
            AND l.warga_id = target.sohibul_bait_id AND l.status_lunas
        )
      )
    ORDER BY asal.sohibul_bait_id, asal.tanggal DESC, asal.nomor DESC, asal.id
  ) bukti;

  RETURN jsonb_build_object(
    'mulai', p_mulai, 'tanggal', target.tanggal, 'sohibul_id', target.sohibul_bait_id, 'pembayar', daftar
  );
END;
$$;

CREATE FUNCTION public.kunci_tarikan_penutup(p_tarikan_id uuid, p_pratinjau jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  terbaru jsonb;
BEGIN
  IF NOT privat.is_bendahara() THEN
    RAISE EXCEPTION 'Hanya bendahara yang boleh mengunci tarikan penutup';
  END IF;
  PERFORM 1 FROM public.tarikan WHERE id = p_tarikan_id FOR UPDATE;
  -- Serialize locks for different schedules with the same host.
  PERFORM 1 FROM public.warga WHERE id = (
    SELECT sohibul_bait_id FROM public.tarikan WHERE id = p_tarikan_id
  ) FOR UPDATE;
  terbaru := public.pratinjau_tarikan_penutup(p_tarikan_id, (p_pratinjau ->> 'mulai')::date);
  IF terbaru IS DISTINCT FROM p_pratinjau THEN
    RAISE EXCEPTION 'Daftar pembayar atau jadwal berubah. Periksa pratinjau terbaru.';
  END IF;
  IF (terbaru ->> 'tanggal')::date > (now() AT TIME ZONE 'Asia/Jakarta')::date THEN
    RAISE EXCEPTION 'Daftar pembayar baru bisa dikunci mulai tanggal tarikan.';
  END IF;
  IF jsonb_array_length(terbaru -> 'pembayar') = 0 THEN
    RAISE EXCEPTION 'Belum ada pembayar yang memenuhi syarat.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.absensi WHERE tarikan_id = p_tarikan_id)
    OR EXISTS (SELECT 1 FROM public.talangan WHERE tarikan_id = p_tarikan_id)
    OR EXISTS (SELECT 1 FROM public.transaksi_kas WHERE tarikan_id = p_tarikan_id)
  THEN
    RAISE EXCEPTION 'Tarikan sudah memiliki catatan. Periksa sebelum mengunci daftar.';
  END IF;
  terbaru := terbaru || jsonb_build_object('dikunci_pada', now());
  UPDATE public.tarikan SET penutup = terbaru,
    total_warga = jsonb_array_length(terbaru -> 'pembayar')
  WHERE id = p_tarikan_id;
  RETURN terbaru;
END;
$$;

CREATE FUNCTION public.buka_kunci_tarikan_penutup(p_tarikan_id uuid, p_dikunci_pada text)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  target public.tarikan%ROWTYPE;
BEGIN
  IF NOT privat.is_bendahara() THEN
    RAISE EXCEPTION 'Hanya bendahara yang boleh membuka daftar penutup';
  END IF;
  SELECT * INTO target FROM public.tarikan WHERE id = p_tarikan_id FOR UPDATE;
  IF NOT FOUND OR target.status <> 'dijadwalkan' OR target.penutup IS NULL
    OR target.penutup ->> 'dikunci_pada' IS DISTINCT FROM p_dikunci_pada
    OR EXISTS (SELECT 1 FROM public.absensi WHERE tarikan_id = p_tarikan_id)
    OR EXISTS (SELECT 1 FROM public.talangan WHERE tarikan_id = p_tarikan_id)
    OR EXISTS (SELECT 1 FROM public.transaksi_kas WHERE tarikan_id = p_tarikan_id)
  THEN
    RAISE EXCEPTION 'Daftar sudah berubah atau hasilnya tercatat. Muat ulang jadwal.';
  END IF;
  UPDATE public.tarikan SET penutup = NULL, total_warga = 0 WHERE id = p_tarikan_id;
END;
$$;

CREATE FUNCTION privat.lindungi_jadwal_penutup()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.penutup IS NOT NULL AND (
    NEW.tanggal IS DISTINCT FROM OLD.tanggal OR NEW.sohibul_bait_id IS DISTINCT FROM OLD.sohibul_bait_id
  ) THEN
    RAISE EXCEPTION 'Buka kunci daftar sebelum mengubah jadwal penutup.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER lindungi_jadwal_penutup
BEFORE UPDATE OF tanggal, sohibul_bait_id ON public.tarikan
FOR EACH ROW EXECUTE FUNCTION privat.lindungi_jadwal_penutup();

CREATE FUNCTION public.simpan_tarikan_penutup(p_tarikan_id uuid, p_absensi jsonb, p_dikunci_pada text)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  target public.tarikan%ROWTYPE;
  jumlah integer;
  hadir integer;
BEGIN
  IF NOT privat.is_bendahara() THEN
    RAISE EXCEPTION 'Hanya bendahara yang boleh menyimpan tarikan penutup';
  END IF;
  SELECT * INTO target FROM public.tarikan WHERE id = p_tarikan_id FOR UPDATE;
  IF NOT FOUND OR target.penutup IS NULL OR target.status <> 'dijadwalkan'
    OR (target.penutup ->> 'tanggal')::date IS DISTINCT FROM target.tanggal
    OR target.penutup ->> 'sohibul_id' IS DISTINCT FROM target.sohibul_bait_id::text
    OR target.penutup ->> 'dikunci_pada' IS DISTINCT FROM p_dikunci_pada
  THEN
    RAISE EXCEPTION 'Tarikan sudah berubah atau sudah disimpan. Muat ulang jadwal.';
  END IF;
  jumlah := jsonb_array_length(target.penutup -> 'pembayar');
  IF p_absensi IS NULL OR jsonb_typeof(p_absensi) <> 'object' OR jumlah < 1 THEN
    RAISE EXCEPTION 'Absensi penutup tidak valid.';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(p_absensi)) <> jumlah OR EXISTS (
    SELECT 1 FROM jsonb_array_elements(target.penutup -> 'pembayar') a
    WHERE NOT (p_absensi ? (a ->> 'warga_id'))
      OR COALESCE(p_absensi ->> (a ->> 'warga_id'), '') NOT IN ('hadir', 'titip', 'tidak_hadir')
  ) THEN
    RAISE EXCEPTION 'Absensi harus sama dengan daftar pembayar yang dikunci.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.absensi WHERE tarikan_id = p_tarikan_id)
    OR EXISTS (SELECT 1 FROM public.talangan WHERE tarikan_id = p_tarikan_id)
    OR EXISTS (SELECT 1 FROM public.transaksi_kas WHERE tarikan_id = p_tarikan_id)
  THEN
    RAISE EXCEPTION 'Sudah ada catatan untuk tarikan ini. Periksa di riwayat.';
  END IF;

  INSERT INTO public.absensi (tarikan_id, warga_id, status)
    SELECT p_tarikan_id, key::uuid, value FROM jsonb_each_text(p_absensi)
    UNION ALL SELECT p_tarikan_id, target.sohibul_bait_id, 'hadir';
  INSERT INTO public.talangan (tarikan_id, warga_id, nominal)
    SELECT p_tarikan_id, key::uuid, 50000 FROM jsonb_each_text(p_absensi) WHERE value = 'tidak_hadir';
  INSERT INTO public.transaksi_kas (tarikan_id, tipe, nominal, keterangan, tanggal)
    VALUES (p_tarikan_id, 'kas_masuk', jumlah * 5000,
      format('Kas hadiran tarikan #%s (%s pembayar × Rp5.000)', target.nomor, jumlah), target.tanggal);
  SELECT count(*) INTO hadir FROM jsonb_each_text(p_absensi) WHERE value = 'hadir';
  UPDATE public.tarikan SET status = 'selesai', total_hadir = hadir,
    total_warga = jumlah, total_terkumpul = jumlah * 5000 WHERE id = p_tarikan_id;
  RETURN target.nomor;
END;
$$;

REVOKE ALL ON FUNCTION public.pratinjau_tarikan_penutup(uuid, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.kunci_tarikan_penutup(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buka_kunci_tarikan_penutup(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.simpan_tarikan_penutup(uuid, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pratinjau_tarikan_penutup(uuid, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.kunci_tarikan_penutup(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buka_kunci_tarikan_penutup(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.simpan_tarikan_penutup(uuid, jsonb, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.batalkan_tarikan(p_tarikan_id uuid, p_hapus boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tarikan   jsonb;
  v_absensi   jsonb;
  v_talangan  jsonb;
BEGIN
  -- Kunci akses: hanya bendahara (app_metadata), bukan sekadar "login".
  IF NOT privat.is_bendahara() THEN
    RAISE EXCEPTION 'Hanya bendahara yang boleh membatalkan tarikan';
  END IF;

  SELECT to_jsonb(t) INTO v_tarikan FROM tarikan t WHERE t.id = p_tarikan_id FOR UPDATE;
  IF v_tarikan IS NULL THEN
    RAISE EXCEPTION 'Tarikan tidak ditemukan';
  END IF;
  IF v_tarikan ->> 'penutup' IS NOT NULL THEN
    RAISE EXCEPTION 'Daftar Tarikan Penutup sudah dikunci.';
  END IF;

  SELECT COALESCE(jsonb_agg(
           jsonb_build_object(
             'warga_id', a.warga_id,
             'nama',     w.nama,
             'status',   a.status
           ) ORDER BY w.nama), '[]'::jsonb)
    INTO v_absensi
    FROM absensi a
    JOIN warga w ON w.id = a.warga_id
   WHERE a.tarikan_id = p_tarikan_id;

  SELECT COALESCE(jsonb_agg(
           jsonb_build_object(
             'warga_id',      t.warga_id,
             'nama',          w.nama,
             'nominal',       t.nominal,
             'status_lunas',  t.status_lunas,
             'tanggal_lunas', t.tanggal_lunas
           ) ORDER BY w.nama), '[]'::jsonb)
    INTO v_talangan
    FROM talangan t
    JOIN warga w ON w.id = t.warga_id
   WHERE t.tarikan_id = p_tarikan_id;

  -- Arsip pemulihan ditulis SEBELUM menghapus — insert gagal = semua batal.
  INSERT INTO audit_log(
    table_name, record_id, action,
    actor_id, actor_email, actor_name,
    old_data, new_data
  )
  VALUES (
    'tarikan_snapshot',
    p_tarikan_id,
    'DELETE',
    auth.uid(),
    COALESCE(NULLIF(auth.jwt() ->> 'email', ''), 'sistem'),
    auth.jwt() -> 'user_metadata' ->> 'nama',
    jsonb_build_object(
      'tarikan',  v_tarikan,
      'absensi',  v_absensi,
      'talangan', v_talangan,
      'mode',     CASE WHEN p_hapus THEN 'hapus' ELSE 'batalkan' END
    ),
    NULL
  );

  DELETE FROM absensi       WHERE tarikan_id = p_tarikan_id;
  DELETE FROM talangan      WHERE tarikan_id = p_tarikan_id;
  DELETE FROM transaksi_kas WHERE tarikan_id = p_tarikan_id;

  IF p_hapus THEN
    DELETE FROM tarikan WHERE id = p_tarikan_id;
  ELSE
    UPDATE tarikan SET
      status = 'dijadwalkan',
      total_hadir = 0,
      total_terkumpul = 0
    WHERE id = p_tarikan_id;
  END IF;
END $function$;

COMMIT;
