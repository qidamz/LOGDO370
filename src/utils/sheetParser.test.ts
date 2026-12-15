import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildAppendRowValues,
  buildGoogleSheetCsvUrl,
  buildWaMeUrl,
  buildWhatsAppMessage,
  classifyAddressCity,
  colIndexToLetter,
  computeCityContributions,
  computeDashboardStats,
  computeOrdersSignature,
  geocodeAddressBanten,
  getNextStage,
  isExcludedLogBookTab,
  isExcludedMetaSheet,
  isUserAccountTab,
  isWaOutboxTab,
  normalizeDeliveryDateCell,
  normalizeDoStatus,
  normalizeIndonesianPhone,
  parseCsvRows,
  parseHtmlViewSheetTabs,
  parseLogbookCsv,
  parseLogbookRowsWithMeta,
  parseSheetTabDate,
  parseUserAccountRows,
  parseUserAccounts,
  parseWaOutboxRows,
  resolveActiveSheetPeriod,
} from './sheetParser';

test('parseUserAccounts parses USER_AKUN CSV correctly', () => {
  const accounts = parseUserAccounts('ALI,112233\nFIRHAN,445566\nKING EMYU,999999\n');
  assert.equal(accounts.length, 3);
  assert.deepEqual(accounts[0], {
    name: 'ALI',
    pin: '112233',
    role: 'DO Operations Coordinator',
  });
  assert.equal(accounts[2].role, 'Store Logistics Lead');
});

test('parseCsvRows preserves quoted commas inside addresses', () => {
  const rows = parseCsvRows('1,"F2.XK.000601","KOMP. TAMAN LOPANG, KEC SER",4');
  assert.equal(rows.length, 1);
  assert.equal(rows[0][2], 'KOMP. TAMAN LOPANG, KEC SER');
});

test('normalizeDoStatus maps real spreadsheet statuses to 4 canonical stages', () => {
  assert.equal(normalizeDoStatus('Persiapan Barang', '').stage, 'persiapan');
  assert.equal(normalizeDoStatus('Siap Kirim', 'RT30729113').stage, 'siap_kirim');
  assert.equal(normalizeDoStatus('C137', 'RT30729114').stage, 'siap_kirim');
  assert.equal(
    normalizeDoStatus('C-162, PENDING INFO YOGA TUNGGU STO', 'RT30730331').health,
    'pending'
  );
  assert.equal(
    normalizeDoStatus('SUDAH DIBAWA CUSTOMER, DONE RCB', '').stage,
    'diterima'
  );
  assert.equal(normalizeDoStatus('SEWA, DONE RB', 'RT28564089').fleetType, 'Armada Sewa');
  assert.equal(normalizeDoStatus('SEWA, DONE RB', 'RT28564089').stage, 'diterima');
});

test('parseLogbookCsv parses bundled Google Sheet seed into 126 valid DO records', () => {
  const seedPath = path.resolve(process.cwd(), 'src/data/sheetSeed.json');
  const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  const orders = parseLogbookCsv(seed.logbookCsv);
  assert.equal(orders.length, 126);
  assert.equal(orders[0].noDo, 'F2.XK.000576');
  assert.equal(orders[0].customerName, 'EVA SELIA');
  assert.equal(orders[0].koli, 4);
  assert.equal(orders[0].stage, 'siap_kirim');

  const stats = computeDashboardStats(orders, null);
  assert.equal(stats.totalDo, 126);
  assert.ok(stats.totalKoli > 126);
  assert.equal(stats.dailyVolume.length, 31);
  assert.ok(stats.completionRate > 0 && stats.completionRate <= 100);

  const citySummary = computeCityContributions(orders);
  assert.equal(citySummary.length, 7);
  assert.equal(
    citySummary.reduce((acc, c) => acc + c.totalDo, 0),
    126
  );
  assert.ok(citySummary[0].totalDo >= citySummary[1].totalDo);
});

test('classifyAddressCity classifies Banten cities and outside Banten accurately', () => {
  assert.equal(
    classifyAddressCity('PCI BLOK B21 NO.08 KEL.KEDALEMAN KEC.CIBEBER, KOTA.CILEGON'),
    'Kota Cilegon'
  );
  assert.equal(
    classifyAddressCity('PERUM TAMAN MUTIARA INDAH 1 KEL KALIGANDU, KEC SERANG KOTA SERANG'),
    'Kota Serang'
  );
  assert.equal(
    classifyAddressCity('TAMAN KRAKATAU ZONA RIVERSIDE M8 NO 04 KEL MARGATANI KEC KRAMATWATU'),
    'Kab. Serang'
  );
  assert.equal(
    classifyAddressCity('ADE BRATA KP. LAMPE 02/06, CIGONDANG, LABUAN, PANDEGLANG, BANTEN'),
    'Kab. Pandeglang'
  );
  assert.equal(
    classifyAddressCity('BTN ROYAL GARDEN BLOK E NO27 KEC RANGKASBITUNG KAB LEBAK'),
    'Kab. Lebak'
  );
  assert.equal(
    classifyAddressCity('JL BSD RAYA UTAMA, LENGKONG KULON, PANGADEGAN , TANGERANG'),
    'Kota Tangerang'
  );
  assert.equal(
    classifyAddressCity('JL. IR. H. JUANDA NO 82, KEC. BUNGUR SARI, KAB. TASIKMALAYA'),
    'Luar Banten'
  );
});

test('geocodeAddressBanten locates Cilegon and Serang addresses near Banten', () => {
  const cilegon = geocodeAddressBanten('PCI BLOK D2 NO 56 KEL. CIBEBER', 'INDRO', 5);
  assert.ok(cilegon.lat < -5.8 && cilegon.lat > -6.2);
  assert.ok(cilegon.lng > 105.9 && cilegon.lng < 106.2);
  assert.equal(cilegon.region, 'Cilegon · Cibeber');
});

test('WhatsApp message and phone normalization produce valid wa.me links', () => {
  assert.equal(normalizeIndonesianPhone('0812-3456-7890'), '6281234567890');
  const sampleOrder = {
    id: 'do-1',
    no: 1,
    noDo: 'F2.XK.000576',
    noReceipt: 'UF2.1.20261128.2',
    customerName: 'EVA SELIA',
    address: 'PERUMAHAN BUMI HARAPAN SEJAHTERA',
    koli: 4,
    smtName: 'AMELIA',
    deliveryDate: '2026-12-01',
    dayNumber: 1,
    noRt: 'RT30729113',
    rawStatus: 'Siap Kirim',
    stage: 'siap_kirim' as const,
    health: 'normal' as const,
    fleetType: 'Armada Store' as const,
    region: 'Cilegon',
    cityCategory: 'Kota Cilegon' as const,
    lat: -6.02,
    lng: 106.05,
    distanceKm: 3.4,
    etaMinutes: 18,
    phone: '081234567890',
    updatedAt: '2026-12-01T09:00:00',
    timeline: [],
  };
  const msg = buildWhatsAppMessage(sampleOrder, getNextStage('siap_kirim'));
  assert.match(msg, /Dalam Pengiriman/);
  assert.match(msg, /F2\.XK\.000576/);
  const url = buildWaMeUrl(sampleOrder.phone, msg);
  assert.ok(url.startsWith('https://wa.me/6281234567890?text='));

  const liveUrl = buildGoogleSheetCsvUrl('2031344989', 12345);
  assert.ok(liveUrl.includes('13rWYsOQR-AwR32kbKmC-KO8zHS0JCED7lD1zMf50iaM'));
  assert.ok(liveUrl.endsWith('&_t=12345'));

  const sig1 = computeOrdersSignature([sampleOrder]);
  const sig2 = computeOrdersSignature([{ ...sampleOrder, stage: 'diterima' }]);
  assert.notEqual(sig1, sig2);
});

test('colIndexToLetter and parseLogbookRowsWithMeta track exact Google Sheets coordinates', () => {
  assert.equal(colIndexToLetter(0), 'A');
  assert.equal(colIndexToLetter(9), 'J');
  assert.equal(colIndexToLetter(10), 'K');
  assert.equal(colIndexToLetter(26), 'AA');

  const rows = [
    [
      '',
      'NO',
      'NOMOR DO',
      'NOMOR RECEIPT',
      'NAMA CUSTOMER',
      'ALAMAT CUSTOMER',
      'KOLI',
      'NAMA SMT',
      'TANGGAL PENGIRIMAN',
      'NOMOR REQUEST TRANSPORT',
      'KETERANGAN STATUS PENGIRIMAN',
    ],
    [
      '',
      '1',
      'F2.XK.000900',
      'UF2.1.20261215.1',
      'BUDI SANTOSO',
      'PCI BLOK D2 NO 12 CIBEBER CILEGON',
      '3',
      'AMELIA',
      '2026-12-15',
      'RT30999',
      'Siap Kirim',
    ],
  ];

  const { orders, layout } = parseLogbookRowsWithMeta(rows);
  assert.equal(orders.length, 1);
  assert.equal(orders[0].sheetRowNumber, 2);
  assert.equal(orders[0].statusColLetter, 'K');
  assert.equal(orders[0].rtColLetter, 'J');
  assert.equal(orders[0].noDo, 'F2.XK.000900');

  const appended = buildAppendRowValues(
    {
      no: 2,
      noDo: 'F2.XK.000901',
      noReceipt: '-',
      customerName: 'SITI',
      address: 'Cilegon',
      koli: 2,
      smtName: 'ALI',
      deliveryDate: '2026-12-15',
      noRt: 'RT31000',
      statusLabel: 'Persiapan Barang',
    },
    layout
  );
  assert.equal(appended[0], '');
  assert.equal(appended[layout.noDoCol], 'F2.XK.000901');
  assert.equal(appended[layout.statusCol], 'Persiapan Barang');

  const accounts = parseUserAccountRows([
    ['NAMA', 'PIN'],
    ['ALI', '112233'],
    ['KING EMYU', '999999'],
  ]);
  assert.equal(accounts.length, 2);
  assert.equal(accounts[1].role, 'Store Logistics Lead');
});

test('parseSheetTabDate and isExcludedMetaSheet support dynamic dates and exclude system sheets', () => {
  assert.equal(isUserAccountTab('USER AKUN'), true);
  assert.equal(isUserAccountTab('USER_AKUN'), true);
  assert.equal(isWaOutboxTab('WA OUTBOX'), true);
  assert.equal(isWaOutboxTab('WA_OUTBOX'), true);
  assert.equal(isExcludedLogBookTab('LOG_BOOK'), true);
  assert.equal(isExcludedMetaSheet('LOG BOOK'), true);
  assert.equal(isExcludedMetaSheet('01.12.2026'), false);

  assert.equal(parseSheetTabDate('LOG_BOOK'), null);
  assert.equal(parseSheetTabDate('USER AKUN'), null);
  assert.equal(parseSheetTabDate('WA OUTBOX'), null);

  const dec = parseSheetTabDate('01.12.2026');
  assert.ok(dec);
  assert.equal(dec.day, 1);
  assert.equal(dec.month, 12);
  assert.equal(dec.year, 2026);
  assert.equal(dec.monthName, 'Desember');
  assert.equal(dec.daysInMonth, 31);
  assert.equal(dec.isoDate, '2026-12-01');
  assert.equal(dec.label, '01 Desember 2026');

  const febLeap = parseSheetTabDate('15-02-2028');
  assert.ok(febLeap);
  assert.equal(febLeap.daysInMonth, 29);
  assert.equal(febLeap.monthName, 'Februari');

  const jan = parseSheetTabDate('JANUARI 2027');
  assert.ok(jan);
  assert.equal(jan.day, null);
  assert.equal(jan.month, 1);
  assert.equal(jan.year, 2027);
  assert.equal(jan.label, 'Januari 2027');

  assert.equal(normalizeDeliveryDateCell('15/01/2027', '2027-01-01'), '2027-01-15');
  assert.equal(normalizeDeliveryDateCell('', '2027-01-01'), '2027-01-01');

  const resolved = resolveActiveSheetPeriod('05.01.2027', []);
  assert.equal(resolved.monthName, 'Januari');
  assert.equal(resolved.year, 2027);
  assert.equal(resolved.isoDate, '2027-01-05');
});

test('parseWaOutboxRows parses WA OUTBOX history rows accurately', () => {
  const outbox = parseWaOutboxRows([
    ['WAKTU', 'NOMOR DO', 'NAMA CUSTOMER', 'NO WA', 'PESAN', 'STATUS'],
    ['2026-12-01 09:15', 'F2.XK.000576', 'EVA SELIA', '081234567890', 'Barang Siap Kirim', 'TERKIRIM'],
    ['2026-12-01 10:00', 'F2.XK.000577', 'BUDI', '081298765432', 'Barang Sudah Diterima', 'QUEUE'],
  ]);
  assert.equal(outbox.length, 2);
  assert.equal(outbox[0].noDo, 'F2.XK.000577');
  assert.equal(outbox[0].status, 'antrean');
  assert.equal(outbox[1].status, 'terkirim');
});

test('parseHtmlViewSheetTabs and real 10-col HARI/PENGIRIMAN/KETERANGAN sheet parsing work cleanly', () => {
  const sampleHtml = `
    <script>
      items.push({name: "USER_AKUN", gid: "1904110207"});
      items.push({name: "WA_OUTBOX_LOG", gid: "666946169"});
      items.push({name: "16.12.26", gid: "123456"});
      items.push({name: "22.12.26", gid: "789012"});
    </script>
  `;
  const tabs = parseHtmlViewSheetTabs(sampleHtml);
  assert.equal(tabs.length, 4);
  assert.equal(isWaOutboxTab('WA_OUTBOX_LOG'), true);
  assert.equal(tabs[2].title, '16.12.26');

  const liveRows = [
    [
      'NO',
      'NO DO',
      'NO RECEIPT',
      'NAMA CUSTOMER',
      'ALAMAT CUSTOMER',
      'KOLI',
      'HARI',
      'PENGIRIMAN',
      'NO RT',
      'KETERANGAN',
    ],
    [
      '1',
      'F2.WG.000288',
      'UF2.1.20261216.1',
      'IBU RIZKA ARMAN',
      'TAMAN KRAKATAU KRAMATWATU SERANG',
      '2',
      'RABU',
      '16.12.26',
      'RT28554604',
      'Siap Kirim',
    ],
    [
      '',
      'UF2.36.20250712.1',
      '',
      'AMMELIA FOOTER NOTE',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
  ];

  const { orders } = parseLogbookRowsWithMeta(liveRows, '2026-12-16', {
    tabTitle: '16.12.26',
    gid: '123456',
  });
  assert.equal(orders.length, 1);
  assert.equal(orders[0].smtName, 'Tim Store Cilegon');
  assert.equal(orders[0].deliveryDate, '2026-12-16');
  assert.equal(orders[0].sheetTabTitle, '16.12.26');
  assert.equal(orders[0].stage, 'siap_kirim');
  assert.ok(orders[0].id.includes('161226'));
});



