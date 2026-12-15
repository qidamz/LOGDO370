/**
 * ============================================================================
 * GOOGLE APPS SCRIPT — INFORMA CILEGON DO MONITOR & AUTO-WHATSAPP
 * Spreadsheet ID: 13rWYsOQR-AwR32kbKmC-KO8zHS0JCED7lD1zMf50iaM
 * ============================================================================
 * Cara Pasang:
 * 1. Buka Google Spreadsheet Anda -> Ekstensi -> Apps Script.
 * 2. Salin seluruh kode ini ke file Code.gs, lalu Simpan (Ctrl+S).
 * 3. (Opsional) Atur Script Properties (ikon roda gigi -> Project Settings):
 *    - WHATSAPP_WEBHOOK_URL : URL gateway WA Anda (mis. Fonnte / Wablas / Custom)
 *    - WHATSAPP_API_TOKEN   : Token Authorization gateway (jika diperlukan)
 * 4. Klik "Deploy" -> "New deployment" -> Type: "Web app"
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin URL Web App untuk diintegrasikan ke Vercel (env GAS_WEBAPP_URL).
 * 6. Untuk auto-WA saat kolom Status/Keterangan diedit langsung di Sheet:
 *    - Menu Triggers (ikon jam) -> Add Trigger -> pilih `onSheetEditAutoWA`
 *    - Event source: From spreadsheet -> Event type: On edit.
 */

const CONFIG = {
  SPREADSHEET_ID: '13rWYsOQR-AwR32kbKmC-KO8zHS0JCED7lD1zMf50iaM',
  FALLBACK_LOGBOOK_SHEET: 'LOGBOOK_DATA',
  USERS_SHEET: 'USER_AKUN',
  WA_LOG_SHEET: 'WA_OUTBOX_LOG',
};

function getSpreadsheet_() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (_) {}
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function isMetaSheet_(name) {
  const upper = String(name || '').trim().toUpperCase().replace(/\s+/g, '_');
  return (
    upper === 'USER_AKUN' ||
    upper === 'WA_OUTBOX_LOG' ||
    upper === 'WA_OUTBOX' ||
    upper === 'LOG_BOOK'
  );
}

function parseTabDateScore_(name) {
  const m = String(name || '').trim().match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2,4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  let year = Number(m[3]);
  if (year < 100) year += 2000;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return year * 10000 + month * 100 + day;
}

function getOperationalSheets_(ss) {
  const sheets = ss.getSheets().filter((s) => !isMetaSheet_(s.getName()));
  const dated = sheets
    .map((s) => ({ sheet: s, score: parseTabDateScore_(s.getName()) }))
    .filter((item) => item.score !== null)
    .sort((a, b) => b.score - a.score);
  if (dated.length > 0) return dated.map((d) => d.sheet);
  return sheets;
}

function resolveTargetSheet_(ss, preferredTitle) {
  if (preferredTitle) {
    const exact = ss.getSheetByName(String(preferredTitle).trim());
    if (exact && !isMetaSheet_(exact.getName())) return exact;
  }
  const todayTitle = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd.MM.yy');
  const todaySheet = ss.getSheetByName(todayTitle);
  if (todaySheet) return todaySheet;

  const ops = getOperationalSheets_(ss);
  if (ops.length > 0) return ops[0];
  return ss.getSheetByName(CONFIG.FALLBACK_LOGBOOK_SHEET);
}

function detectColumns_(headerRow) {
  const layout = {
    headerRowIndex: 0,
    noCol: 0,
    noDoCol: 1,
    noReceiptCol: 2,
    customerCol: 3,
    addressCol: 4,
    koliCol: 5,
    smtCol: -1,
    dateCol: 7,
    rtCol: 8,
    statusCol: 9,
  };

  const upper = headerRow.map((h) => String(h || '').trim().toUpperCase());
  const firstNonEmpty = upper.findIndex((h) => h.length > 0);
  const offset = firstNonEmpty > 0 ? firstNonEmpty : 0;

  layout.noCol = offset;
  layout.noDoCol = offset + 1;
  layout.noReceiptCol = offset + 2;
  layout.customerCol = offset + 3;
  layout.addressCol = offset + 4;
  layout.koliCol = offset + 5;
  layout.dateCol = offset + 7;
  layout.rtCol = offset + 8;
  layout.statusCol = offset + 9;

  for (let c = 0; c < upper.length; c++) {
    const h = upper[c];
    if (!h) continue;
    if (h === 'NO' || h === 'NO.') layout.noCol = c;
    else if (h.indexOf('NO DO') !== -1 || h.indexOf('NOMOR DO') !== -1) layout.noDoCol = c;
    else if (h.indexOf('RECEIPT') !== -1) layout.noReceiptCol = c;
    else if (h.indexOf('CUSTOMER') !== -1) layout.customerCol = c;
    else if (h.indexOf('ALAMAT') !== -1) layout.addressCol = c;
    else if (h.indexOf('KOLI') !== -1) layout.koliCol = c;
    else if (h.indexOf('SMT') !== -1) layout.smtCol = c;
    else if (h.indexOf('TANGGAL') !== -1 || h.indexOf('PENGIRIMAN') !== -1) layout.dateCol = c;
    else if (h.indexOf('RT') !== -1 || h.indexOf('REQUEST TRANSPORT') !== -1) layout.rtCol = c;
    else if (h.indexOf('STATUS') !== -1 || h.indexOf('KETERANGAN') !== -1) layout.statusCol = c;
  }
  return layout;
}

function classifyCityBanten_(address, customerName) {
  const combined = ((customerName || '') + ' ' + (address || '')).toUpperCase();
  if (/SURABAYA|TEGALSARI|EMBONG MALANG|TASIKMALAYA|BUNGUR SARI|CIANJUR|BOGOR|JONGGOL|CITRA INDAH|JAWA BARAT|PAJAJARAN|SUKASARI/.test(combined)) {
    return 'Luar Banten';
  }
  if (/TANGERANG|ALAM SUTERA|ALSUT|BSD\b|KARAWACI|KELAPADUA|KELAPA DUA|BENCONGAN|CIPUTAT|CIRENDEU|TANGSEL/.test(combined)) {
    return 'Kota Tangerang';
  }
  if (/PANDEGLANG|PDLG|LABUAN|CIGONDANG|MENES|ALASWANGI|MAJASARI|KARATON|SARUNI|GARDU TANJAK/.test(combined)) {
    return 'Kab. Pandeglang';
  }
  if (/RANGKASBITUNG|WARUNGGUNUNG|CILELES|SAJIR|KAB\.?\s*LEBAK|\bLEBAK\b/.test(combined)) {
    return 'Kab. Lebak';
  }
  if (/KAB\.?\s*SERANG|KAB\.?\s*SRG|KRAMATWATU|SERDANG|TAMAN KRAKATAU|MARGATANI|WARINGIN\s*KURUNG|WARINGINKURUNG|SUKABARES|PULOAMPEL|MARGASARI|BOJONEGARA|MANGKUNEGARA|ANYER|CIKONENG|MEKARSARI|CIRUAS|PELAWAD|PELAWAT|PONTANG|PABUARAN|SINDANGHEULA|PAMARAYAN|DAHU|CITRA GARDEN BMW|PURI TAMBAK|TAMBAK|VILA PERMATA HIJAU|VILLA PERMATA HIJAU/.test(combined)) {
    return 'Kab. Serang';
  }
  if (/KOTA\.?\s*SERANG|KEC\.?\s*SERANG|CIPOCOK|CIPOCO|BANJAR\s*AGUNG|BANJARSARI|PRIME POINT|KARUNDANG|CITRA GADING|TAKTAKAN|PANGGUNGJATI|SEPANG|WIDYA RESIDENCE|WIDYA ASRI|LOPANG|UNYUR|BANTEN LESTARI|CIPARE|CIMUNCANG|LONTAR|KARANGANTU|KASEMEN|KALIGANDU|TAMAN MUTIARA|KAGUNGAN|RAHAYU RESIDENCE|KP3B|PALIMA|LOTTE MART|KEPANDEAN|SEION|GRIYA PRAJA|CITRALAND PURI SERANG|PURI SERANG HIJAU|GRAND SERANG|GRAHA RINJANI|KEL\.?\s*KIARA|\bSERANG\b/.test(combined)) {
    return 'Kota Serang';
  }
  return 'Kota Cilegon';
}

function normalizeStage_(rawStatus, noRt) {
  const upper = String(rawStatus || '').trim().toUpperCase();
  if (/SUDAH DIBAWA CUSTOMER|DONE RB|DONE RCB|DONE TAKE|TERKIRIM|DITERIMA|\bDONE\b/.test(upper)) {
    return 'diterima';
  }
  if (/DIKIRIM|DALAM PENGIRIMAN|OTW/.test(upper)) {
    return 'dalam_pengiriman';
  }
  if (/PENDING|TUNGGU|PERSIAPAN|RESCHEDULE|GANTI BOOKING|RUPA/.test(upper)) {
    return 'persiapan';
  }
  if (/SIAP KIRIM|TD |ORPACK/.test(upper) || /^C[-\s]?\d+/.test(upper) || (noRt && upper.length > 0)) {
    return 'siap_kirim';
  }
  return noRt ? 'siap_kirim' : 'persiapan';
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function readSheetOrders_(sheet) {
  const values = sheet ? sheet.getDataRange().getDisplayValues() : [];
  if (values.length < 2) return [];
  const layout = detectColumns_(values[0]);
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    const noRaw = String(r[layout.noCol] || '').trim();
    const noDo = String(r[layout.noDoCol] || '').trim();
    const customerName = String(r[layout.customerCol] || '').trim();
    const address = String(r[layout.addressCol] || '').trim();
    const koliRaw = String(r[layout.koliCol] || '').trim();
    if (!noDo && !customerName) continue;
    if (!noRaw && !address && !koliRaw && /^U[A-Z0-9]{1,4}\./i.test(noDo)) continue;

    const noRt = String(r[layout.rtCol] || '').trim();
    const rawStatus = String(r[layout.statusCol] || '').trim() || 'Persiapan Barang';

    out.push({
      sheetTabTitle: sheet.getName(),
      rowIndex: i + 1,
      no: Number(noRaw) || out.length + 1,
      noDo: noDo,
      noReceipt: String(r[layout.noReceiptCol] || '').trim() || '-',
      customerName: customerName,
      address: address,
      cityCategory: classifyCityBanten_(address, customerName),
      koli: Number(koliRaw) || 1,
      smtName: layout.smtCol >= 0 ? String(r[layout.smtCol] || '').trim() || 'Tim Store Cilegon' : 'Tim Store Cilegon',
      deliveryDate: String(r[layout.dateCol] || '').trim() || sheet.getName(),
      noRt: noRt || '-',
      rawStatus: rawStatus,
      stage: normalizeStage_(rawStatus, noRt),
    });
  }
  return out;
}

/**
 * HTTP GET Web App Endpoint — membaca semua tab tanggal operasional & USER_AKUN
 */
function doGet(e) {
  const ss = getSpreadsheet_();
  const requestedTab = e && e.parameter && e.parameter.tab ? String(e.parameter.tab) : '';
  const opsSheets = requestedTab
    ? [resolveTargetSheet_(ss, requestedTab)].filter(Boolean)
    : getOperationalSheets_(ss);

  const orders = [];
  for (let s = 0; s < opsSheets.length; s++) {
    const sheetOrders = readSheetOrders_(opsSheets[s]);
    for (let k = 0; k < sheetOrders.length; k++) {
      orders.push(sheetOrders[k]);
    }
  }

  const usersSheet = ss.getSheetByName(CONFIG.USERS_SHEET) || ss.getSheetByName('USER AKUN');
  const userRows = usersSheet ? usersSheet.getDataRange().getDisplayValues() : [];
  const accounts = [];
  for (let u = 0; u < userRows.length; u++) {
    const name = String(userRows[u][0] || '').trim();
    if (!name || name.toUpperCase() === 'NAMA') continue;
    accounts.push({ name: name });
  }

  return jsonOut_({
    ok: true,
    tabs: opsSheets.map((s) => s.getName()),
    orders: orders,
    accounts: accounts,
    generatedAt: new Date().toISOString(),
  });
}

/**
 * HTTP POST Web App Endpoint — update status DO / tambah DO / kirim WA di tab tanggal dinamis
 */
function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = payload.action || 'updateStatus';
    const ss = getSpreadsheet_();

    if (action === 'updateStatus') {
      const targetDo = String(payload.noDo || '').trim();
      const candidateSheets = [];
      const primary = resolveTargetSheet_(ss, payload.sheetTabTitle);
      if (primary) candidateSheets.push(primary);
      const ops = getOperationalSheets_(ss);
      for (let s = 0; s < ops.length; s++) {
        if (!primary || ops[s].getName() !== primary.getName()) {
          candidateSheets.push(ops[s]);
        }
      }

      for (let s = 0; s < candidateSheets.length; s++) {
        const sheet = candidateSheets[s];
        const data = sheet.getDataRange().getDisplayValues();
        if (data.length < 2) continue;
        const layout = detectColumns_(data[0]);
        for (let i = 1; i < data.length; i++) {
          if (String(data[i][layout.noDoCol] || '').trim() === targetDo) {
            if (payload.noRt !== undefined) {
              sheet.getRange(i + 1, layout.rtCol + 1).setValue(payload.noRt);
            }
            if (payload.rawStatus) {
              sheet.getRange(i + 1, layout.statusCol + 1).setValue(payload.rawStatus);
            }
            const waResult = dispatchWhatsAppGateway_({
              noDo: targetDo,
              customerName: data[i][layout.customerCol],
              address: data[i][layout.addressCol],
              noRt: payload.noRt !== undefined ? payload.noRt : data[i][layout.rtCol],
              status: payload.rawStatus || data[i][layout.statusCol],
              phone: payload.phone || '',
            });
            return jsonOut_({ ok: true, sheetTabTitle: sheet.getName(), row: i + 1, whatsapp: waResult });
          }
        }
      }
      return jsonOut_({ ok: false, error: 'Nomor DO tidak ditemukan di sheet operasional' });
    }

    if (action === 'createOrder') {
      const sheet = resolveTargetSheet_(ss, payload.sheetTabTitle);
      if (!sheet) return jsonOut_({ ok: false, error: 'Tab tanggal operasional tidak ditemukan' });

      const data = sheet.getDataRange().getDisplayValues();
      const layout = data.length > 0 ? detectColumns_(data[0]) : detectColumns_([]);
      const width = Math.max(layout.statusCol + 1, 10);
      const row = new Array(width).fill('');
      const nextNo = Math.max(1, sheet.getLastRow());

      row[layout.noCol] = nextNo;
      row[layout.noDoCol] = payload.noDo || '';
      row[layout.noReceiptCol] = payload.noReceipt || '-';
      row[layout.customerCol] = payload.customerName || '';
      row[layout.addressCol] = payload.address || '';
      row[layout.koliCol] = payload.koli || 1;
      if (layout.smtCol >= 0) {
        row[layout.smtCol] = payload.smtName || 'Tim Store Cilegon';
      }
      row[layout.dateCol] = payload.deliveryDate || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
      row[layout.rtCol] = payload.noRt || '';
      row[layout.statusCol] = payload.rawStatus || 'Persiapan Barang';

      sheet.appendRow(row);
      return jsonOut_({ ok: true, sheetTabTitle: sheet.getName(), created: payload.noDo });
    }

    return jsonOut_({ ok: false, error: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

/**
 * Installable Trigger: otomatis kirim WhatsApp saat kolom Status/Keterangan diedit di tab tanggal mana pun
 */
function onSheetEditAutoWA(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (isMetaSheet_(sheet.getName())) return;

  const row = e.range.getRow();
  const col = e.range.getColumn();
  if (row <= 1) return;

  const headerVals = sheet.getRange(1, 1, 1, Math.max(12, sheet.getLastColumn())).getDisplayValues()[0];
  const layout = detectColumns_(headerVals);
  if (col !== layout.statusCol + 1) return;

  const rowVals = sheet.getRange(row, 1, 1, Math.max(12, sheet.getLastColumn())).getDisplayValues()[0];
  const info = {
    noDo: String(rowVals[layout.noDoCol] || '').trim(),
    customerName: String(rowVals[layout.customerCol] || '').trim(),
    address: String(rowVals[layout.addressCol] || '').trim(),
    koli: String(rowVals[layout.koliCol] || '1').trim(),
    noRt: String(rowVals[layout.rtCol] || '-').trim(),
    status: String(rowVals[layout.statusCol] || '').trim(),
    phone: '',
  };

  if (!info.noDo) return;
  dispatchWhatsAppGateway_(info);
}

function dispatchWhatsAppGateway_(info) {
  const props = PropertiesService.getScriptProperties();
  const webhookUrl = props.getProperty('WHATSAPP_WEBHOOK_URL') || '';
  const apiToken = props.getProperty('WHATSAPP_API_TOKEN') || '';

  const message =
    'Halo Bapak/Ibu *' + info.customerName + '*,\n\n' +
    'Update Delivery Order Informa Cilegon Center Mall:\n' +
    '• No. DO: *' + info.noDo + '*\n' +
    '• No. RT: ' + (info.noRt || '-') + '\n' +
    '• Status Terbaru: *' + info.status + '*\n' +
    '• Alamat: ' + info.address + '\n\n' +
    'Terima kasih.\n— Informa Cilegon Center Mall Logistics';

  let deliveryResult = 'LOGGED_ONLY';
  if (webhookUrl) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (apiToken) headers['Authorization'] = apiToken;
      const resp = UrlFetchApp.fetch(webhookUrl, {
        method: 'post',
        contentType: 'application/json',
        headers: headers,
        payload: JSON.stringify({
          target: info.phone,
          message: message,
          noDo: info.noDo,
          customerName: info.customerName,
          status: info.status,
        }),
        muteHttpExceptions: true,
      });
      deliveryResult = 'HTTP_' + resp.getResponseCode();
    } catch (err) {
      deliveryResult = 'ERROR: ' + String(err);
    }
  }

  logWhatsAppOutbox_(info, message, deliveryResult);
  return deliveryResult;
}

function logWhatsAppOutbox_(info, message, status) {
  const ss = getSpreadsheet_();
  let logSheet = ss.getSheetByName(CONFIG.WA_LOG_SHEET);
  if (!logSheet) {
    logSheet = ss.insertSheet(CONFIG.WA_LOG_SHEET);
    logSheet.appendRow(['TIMESTAMP', 'NO_DO', 'CUSTOMER', 'STATUS_DO', 'RESULT', 'MESSAGE']);
  }
  logSheet.appendRow([
    Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss'),
    info.noDo,
    info.customerName,
    info.status,
    status,
    message,
  ]);
}
