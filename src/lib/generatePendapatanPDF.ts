import jsPDF from 'jspdf';
import { POTONGAN_ADMIN } from './absensiHitung';
import { jumlahPembayarTersimpan } from './pesertaTarikan';
import { amankanPdf } from './pdfTeks';
import autoTable from 'jspdf-autotable';
import { outputPdf } from './pdfOut';
import {
  TABLE, drawMasthead, drawStatStrip, drawSummary, drawSignatures, drawFooter, ensureSpace, SIGN_H, C, fmtNum, alignHeadFoot,
  drawContinuationHeaders, LANJUT_TOP, teksKananBerspasi,
} from './pdfTheme';
import type { AbsensiStatus, Tarikan, Warga } from './types';
import { namaSohibul } from './utils';

function rp(n: number) { return `Rp${n.toLocaleString('id-ID')}`; }
const DASH = '—';

/* Seam `build*` — pola sama dgn generator lain (4 Sep 2026). Murni ekstraksi. */
export function buildPendapatanPDF(
  tarikan: Tarikan,
  wargaList: Warga[],
  absensiMap: Record<string, AbsensiStatus>,
  talanganLunasSet: Set<string>,
): { doc: jsPDF; filename: string } {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  amankanPdf(doc);
  const W = doc.internal.pageSize.getWidth();
  const M = 14;
  const now = new Date();

  const nStr = String(tarikan.nomor).padStart(3, '0');
  const docCode = `PDP-${nStr}-${now.getFullYear()}`;
  const tanggalCetak = now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  // ── Derived stats ─────────────────────────────────────────
  const sohibulId = tarikan.sohibul_bait_id ?? '';
  const hadirList  = wargaList.filter(w => w.id !== sohibulId && absensiMap[w.id] === 'hadir');
  const titipList  = wargaList.filter(w => w.id !== sohibulId && absensiMap[w.id] === 'titip');
  const lunaslist  = wargaList.filter(w => w.id !== sohibulId && absensiMap[w.id] === 'tidak_hadir' && talanganLunasSet.has(w.id));
  const talanganList = wargaList.filter(w => w.id !== sohibulId && absensiMap[w.id] === 'tidak_hadir' && !talanganLunasSet.has(w.id));
  const sohibul    = wargaList.find(w => w.id === sohibulId);

  // Per pembayar: Rp45.000 → Sohibul, Rp5.000 → Kas (total Rp50.000)
  const SOHIBUL_PER = 45000, KAS_PER = 5000, TOTAL_PER = 50000;
  // Pembayar = SEMUA anggota kecuali Sohibul Bait (termasuk yang talangan belum lunas)
  const payingCount      = jumlahPembayarTersimpan(tarikan);
  const pendapatanKotor  = payingCount * SOHIBUL_PER;   // 3.060.000
  const pendapatanBersih = pendapatanKotor - POTONGAN_ADMIN; // 3.000.000
  const kasHadiran       = tarikan.total_terkumpul ?? 0;    // 340.000 (sinkron alur kas)

  const tglTarikan = new Date(tarikan.tanggal).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const IDENT = {
    title: `Rincian Pendapatan Tarikan ke-${tarikan.nomor}`,
    subtitle: `${tglTarikan} · Sohibul Bait: ${namaSohibul(tarikan)}`,
  };
  let Y = drawMasthead(doc, { W, M, docCode, tanggalCetak, ...IDENT });

  Y = drawStatStrip(doc, Y, [
    { label: 'Total Anggota',       value: String(payingCount + (sohibulId ? 1 : 0)) },
    { label: 'Pendapatan Kotor SB', value: rp(pendapatanKotor), tone: 'pos' },
    // Netral, bukan `warn`: amber milik talangan & peringatan, ini uang MASUK
    // kas. Sama dgn baris "Kas Hadiran tarikan ini" di sheet detail tarikan.
    { label: 'Kas Hadiran',         value: rp(kasHadiran) },
  ], W, M);

  // ── Table rows ────────────────────────────────────────────
  type Row = [string, string, string, string, string, string];
  const tableRows: Row[] = [];

  // Row 1: Sohibul Bait
  if (sohibul) {
    tableRows.push(['1', sohibul.nama, 'Sohibul Bait', DASH, DASH, DASH]); // ejaan = PDF Absensi (29 Sep 2026)
  }

  let rowNum = sohibul ? 2 : 1;

  // Hadir (membayar langsung)
  hadirList.sort((a, b) => a.nama.localeCompare(b.nama)).forEach(w => {
    tableRows.push([String(rowNum++), w.nama, '', fmtNum(SOHIBUL_PER), fmtNum(KAS_PER), fmtNum(TOTAL_PER)]);
  });
  // Titip — tidak hadir tapi iuran masuk (bukan talangan). Tetap dihitung penuh.
  titipList.sort((a, b) => a.nama.localeCompare(b.nama)).forEach(w => {
    tableRows.push([String(rowNum++), w.nama, 'Titip', fmtNum(SOHIBUL_PER), fmtNum(KAS_PER), fmtNum(TOTAL_PER)]);
  });
  // Tidak hadir tapi talangan SUDAH lunas — di bawah, tetap dihitung
  // (teks polos tanpa "✓": glyph itu tidak ada di Helvetica jsPDF → kotak rusak)
  lunaslist.sort((a, b) => a.nama.localeCompare(b.nama)).forEach(w => {
    tableRows.push([String(rowNum++), w.nama, 'Lunas', fmtNum(SOHIBUL_PER), fmtNum(KAS_PER), fmtNum(TOTAL_PER)]);
  });
  // Tidak hadir, talangan BELUM lunas — paling bawah, tetap dihitung
  talanganList.sort((a, b) => a.nama.localeCompare(b.nama)).forEach(w => {
    tableRows.push([String(rowNum++), w.nama, 'Talangan', fmtNum(SOHIBUL_PER), fmtNum(KAS_PER), fmtNum(TOTAL_PER)]);
  });

  // Baris TOTAL (foot) — jumlah seluruh pembayar; selalu di bawah semua nama.
  const totalSohibul = payingCount * SOHIBUL_PER;
  const totalKas     = payingCount * KAS_PER;
  const totalSemua   = payingCount * TOTAL_PER;

  const PDPT_COL = {
    0: { cellWidth: 8, halign: 'center' as const },
    1: { cellWidth: 'auto' as const },
    2: { cellWidth: 26, halign: 'center' as const },
    3: { cellWidth: 26, halign: 'right' as const },
    4: { cellWidth: 18, halign: 'right' as const },
    5: { cellWidth: 22, halign: 'right' as const },
  };
  autoTable(doc, {
    ...TABLE,
    startY: Y + 7,
    head: [['NO', 'NAMA ANGGOTA', 'STATUS', 'SOHIBUL BAIT (Rp)', 'KAS (Rp)', 'TOTAL (Rp)']],
    body: tableRows,
    foot: [['', `TOTAL · ${payingCount} pembayar`, '', fmtNum(totalSohibul), fmtNum(totalKas), fmtNum(totalSemua)]],
    showFoot: 'lastPage',
    margin: { left: M, right: M, top: LANJUT_TOP },
    columnStyles: PDPT_COL,
    didParseCell(data) {
      alignHeadFoot(data, PDPT_COL);
      if (data.section !== 'body') return;
      const status = tableRows[data.row.index]?.[2] ?? '';

      // Row 0 (Sohibul Bait) — ditebalkan, tanpa blok fill
      /* Tebal, tinta netral — paritas baris Sohibul Bait di PDF Absensi, dua
         dokumen yang tombolnya bersebelahan di sheet detail tarikan. */
      if (data.row.index === 0 && sohibul) {
        data.cell.styles.fontStyle = 'bold';
      }
      // STATUS badge colors
      if (data.column.index === 2) {
        if (status === 'Lunas') {
          data.cell.styles.textColor = C.pos;
          data.cell.styles.fontStyle = 'bold';
        } else if (status === 'Talangan') {
          /* AMBER, bukan merah (29 Sep 2026): merah = uang KELUAR, sedangkan ini
             iuran yang DITALANGI kas — amber = talangan di seluruh app (tag
             "Belum lunas" di sheet yang sama, halaman Talangan, struk WA). */
          data.cell.styles.textColor = C.warn;
          data.cell.styles.fontStyle = 'bold';
        } else if (status === 'Titip') {
          // Iuran masuk (bukan talangan) — tandai bold, warna default.
          data.cell.styles.fontStyle = 'bold';
        }
      }
      // Nominal baris talangan ikut amber (belum disetor tunai)
      if (status === 'Talangan' && data.column.index >= 3) {
        data.cell.styles.textColor = C.warn;
      }
    },
  });

  // ── Rincian pendapatan Sohibul Bait (gaya tutup buku) ─────
  // Guard: label + ringkasan (2 baris + total) tetap satu blok utuh
  const afterY: number = ensureSpace(doc, (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8, 44);

  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5);
  doc.setTextColor(C.faint[0], C.faint[1], C.faint[2]);
  teksKananBerspasi(doc, 'RINCIAN PENDAPATAN SOHIBUL BAIT', W - M, afterY + 1, 0.4);

  const sumY = drawSummary(doc, afterY + 2, [
    { label: 'Pendapatan Kotor', value: rp(pendapatanKotor), tone: 'pos' },
    { label: 'Potongan Admin',   value: `-${rp(POTONGAN_ADMIN)}`, tone: 'neg' },
  ], { label: 'Diterima Bersih', value: rp(pendapatanBersih) }, W, M); // label = sheet detail (29 Sep 2026)

  drawSignatures(doc, ensureSpace(doc, sumY + 14, SIGN_H), W, M, { dateline: `Depok, ${tanggalCetak}` });

  const H = doc.internal.pageSize.getHeight();
  drawContinuationHeaders(doc, { W, M, title: IDENT.title, subtitle: `${IDENT.subtitle} · ${docCode}` });
  drawFooter(doc, W, H, tanggalCetak);

  return { doc, filename: `Rincian-Pendapatan-Tarikan-${tarikan.nomor}-${now.getFullYear()}.pdf` };
}

export function generatePendapatanPDF(
  tarikan: Tarikan,
  wargaList: Warga[],
  absensiMap: Record<string, AbsensiStatus>,
  talanganLunasSet: Set<string>,
) {
  const { doc, filename } = buildPendapatanPDF(tarikan, wargaList, absensiMap, talanganLunasSet);
  return outputPdf(doc, filename);
}
