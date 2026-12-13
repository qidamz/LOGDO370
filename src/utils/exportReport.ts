import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { CityContributionPoint, DeliveryOrder } from '../types/delivery';
import { STAGE_LABELS } from './sheetParser';

export function exportRecapToXls(
  orders: DeliveryOrder[],
  contributions: CityContributionPoint[],
  scopeLabel = 'Semua Periode'
): string {
  const wb = XLSX.utils.book_new();

  const summaryRows = contributions.map((c, idx) => ({
    Ranking: idx + 1,
    'Kota / Kabupaten': c.city,
    'Jumlah DO': c.totalDo,
    'Kontribusi (%)': `${c.percentage}%`,
    'Total Koli': c.totalKoli,
    'DO Selesai': c.deliveredDo,
    'DO Proses/Aktif': c.activeDo,
    'Rata-rata Jarak (km)': c.avgDistanceKm,
    'Area Dominan': c.topAreas.join(', ') || '-',
  }));

  const detailRows = orders.map((o, idx) => ({
    No: idx + 1,
    'Nomor DO': o.noDo,
    'Nomor Receipt': o.noReceipt,
    Customer: o.customerName,
    'Kota / Kabupaten': o.cityCategory,
    'Area / Kecamatan': o.region,
    Alamat: o.address,
    Koli: o.koli,
    'Tanggal Kirim': o.deliveryDate,
    'No. RT': o.noRt,
    Armada: o.fleetType,
    Status: STAGE_LABELS[o.stage],
    'Keterangan Sheet': o.rawStatus,
  }));

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 9 },
    { wch: 20 },
    { wch: 12 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 20 },
    { wch: 36 },
  ];

  const wsDetail = XLSX.utils.json_to_sheet(detailRows);
  wsDetail['!cols'] = [
    { wch: 5 },
    { wch: 16 },
    { wch: 20 },
    { wch: 28 },
    { wch: 18 },
    { wch: 22 },
    { wch: 46 },
    { wch: 7 },
    { wch: 14 },
    { wch: 13 },
    { wch: 16 },
    { wch: 18 },
    { wch: 26 },
  ];

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekap Wilayah');
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Detail DO');

  const safeScope = scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const filename = `rekap-do-cilegon-${safeScope}.xls`;
  XLSX.writeFile(wb, filename, { bookType: 'biff8' });
  return filename;
}

export function exportRecapToPdf(
  orders: DeliveryOrder[],
  contributions: CityContributionPoint[],
  scopeLabel = 'Semua Periode'
): string {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const totalKoli = orders.reduce((acc, o) => acc + o.koli, 0);
  const delivered = orders.filter((o) => o.stage === 'diterima').length;
  const pct = orders.length > 0 ? Math.round((delivered / orders.length) * 100) : 0;

  doc.setFillColor(19, 68, 124);
  doc.rect(0, 0, 297, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('REKAPITULASI PENGIRIMAN DELIVERY ORDER — ST CILEGON', 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Periode: ${scopeLabel}   |   Total DO: ${orders.length}   |   Total Koli: ${totalKoli}   |   Selesai: ${delivered} (${pct}%)   |   Dicetak: ${new Date().toLocaleString('id-ID')}`,
    14,
    18
  );

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Peringkat Kontribusi Pengiriman Berdasarkan Kota / Kabupaten', 14, 33);

  autoTable(doc, {
    startY: 36,
    head: [
      [
        'Rank',
        'Kota / Kabupaten',
        'Total DO',
        'Kontribusi',
        'Total Koli',
        'Selesai',
        'Aktif',
        'Rata2 Jarak',
        'Area Terbanyak',
      ],
    ],
    body: contributions.map((c, idx) => [
      String(idx + 1),
      c.city,
      String(c.totalDo),
      `${c.percentage}%`,
      String(c.totalKoli),
      String(c.deliveredDo),
      String(c.activeDo),
      `${c.avgDistanceKm} km`,
      c.topAreas.join(', ') || '-',
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [19, 68, 124], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [241, 245, 249] },
  });

  const lastY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 95;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Daftar Detail Delivery Order Terklasifikasi', 14, lastY + 10);

  autoTable(doc, {
    startY: lastY + 13,
    head: [
      [
        'No',
        'No. DO',
        'Customer',
        'Kota / Kab',
        'Alamat',
        'Koli',
        'Tgl Kirim',
        'Status',
      ],
    ],
    body: orders.map((o, idx) => [
      String(idx + 1),
      o.noDo,
      o.customerName,
      o.cityCategory,
      o.address,
      String(o.koli),
      o.deliveryDate,
      STAGE_LABELS[o.stage],
    ]),
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 26 },
      2: { cellWidth: 42 },
      3: { cellWidth: 28 },
      4: { cellWidth: 94 },
      5: { cellWidth: 12, halign: 'right' },
      6: { cellWidth: 22 },
      7: { cellWidth: 32 },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  const safeScope = scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const filename = `rekap-do-cilegon-${safeScope}.pdf`;
  doc.save(filename);
  return filename;
}
