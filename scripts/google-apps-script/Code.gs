/**
 * ============================================================================
 * GOOGLE APPS SCRIPT — CILEGON DO REAL-TIME MONITOR & AUTO-WHATSAPP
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
 * 6. Untuk auto-WA saat kolom Status diedit langsung di Sheet:
 *    - Menu Triggers (ikon jam) -> Add Trigger -> pilih `onSheetEditAutoWA`
 *    - Event source: From spreadsheet -> Event type: On edit.
 */

const CONFIG = {
  SPREADSHEET_ID: '13rWYsOQR-AwR32kbKmC-KO8zHS0JCED7lD1zMf50iaM',
  LOGBOOK_SHEET: 'LOGBOOK_DATA',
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

/**
 * HTTP GET Web App Endpoint — membaca data LOGBOOK_DATA & USER_AKUN
 */
function doGet(e) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(CONFIG.LOGBOOK_SHEET);
  const usersSheet = ss.getSheetByName(CONFIG.USERS_SHEET);

  const values = sheet ? sheet.getDataRange().getDisplayValues() : [];
  const orders = [];
  for (let i = 1; i < values.length; i++) {
    const r = values[i];
    const offset = String(r[0] || '').trim() === '' ? 1 : 0;
    const noDo = String(r[offset + 1] || '').trim();
    const customerName = String(r[offset + 3] || '').trim();
    if (!noDo && !customerName) continue;

    const address = String(r[offset + 4] || '').trim();
    const noRt = String(r[offset + 8] || '').trim();
    const rawStatus = String(r[offset + 9] || '').trim() || 'Persiapan Barang';

    orders.push({
      rowIndex: i + 1,
      no: Number(r[offset]) || orders.length + 1,
      noDo: noDo,
      noReceipt: String(r[offset + 2] || '').trim() || '-',
      customerName: customerName,
      address: address,
      cityCategory: classifyCityBanten_(address, customerName),
      koli: Number(r[offset + 5]) || 1,
      smtName: String(r[offset + 6] || '').trim() || 'Tim Store Cilegon',
      deliveryDate: String(r[offset + 7] || '').trim() || '2026-12-01',
      noRt: noRt || '-',
      rawStatus: rawStatus,
      stage: normalizeStage_(rawStatus, noRt),
    });
  }

  const userRows = usersSheet ? usersSheet.getDataRange().getDisplayValues() : [];
  const accounts = [];
  for (let u = 0; u < userRows.length; u++) {
    const name = String(userRows[u][0] || '').trim();
    if (!name) continue;
    accounts.push({ name: name });
  }

  return jsonOut_({
    ok: true,
    orders: orders,
    accounts: accounts,
    generatedAt: new Date().toISOString(),
  });
}

/**
 * HTTP POST Web App Endpoint — update status DO / tambah DO / kirim WA
 */
function doPost(e) {
  try {
    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = payload.action || 'updateStatus';
    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(CONFIG.LOGBOOK_SHEET);
    if (!sheet) return jsonOut_({ ok: false, error: 'Sheet LOGBOOK_DATA tidak ditemukan' });

    if (action === 'updateStatus') {
      const data = sheet.getDataRange().getDisplayValues();
      const targetDo = String(payload.noDo || '').trim();
      for (let i = 1; i < data.length; i++) {
        const offset = String(data[i][0] || '').trim() === '' ? 1 : 0;
        if (String(data[i][offset + 1] || '').trim() === targetDo) {
          if (payload.noRt !== undefined) {
            sheet.getRange(i + 1, offset + 9).setValue(payload.noRt);
          }
          if (payload.rawStatus) {
            sheet.getRange(i + 1, offset + 10).setValue(payload.rawStatus);
          }
          const waResult = dispatchWhatsAppGateway_({
            noDo: targetDo,
            customerName: data[i][offset + 3],
            address: data[i][offset + 4],
            status: payload.rawStatus || data[i][offset + 9],
            phone: payload.phone || '',
          });
          return jsonOut_({ ok: true, row: i + 1, whatsapp: waResult });
        }
      }
      return jsonOut_({ ok: false, error: 'Nomor DO tidak ditemukan di sheet' });
    }

    if (action === 'createOrder') {
      const lastRow = sheet.getLastRow();
      const nextNo = Math.max(1, lastRow);
      sheet.appendRow([
        '',
        nextNo,
        payload.noDo || '',
        payload.noReceipt || '-',
        payload.customerName || '',
        payload.address || '',
        payload.koli || 1,
        payload.smtName || 'Tim Store Cilegon',
        payload.deliveryDate || Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'),
        payload.noRt || '',
        payload.rawStatus || 'Persiapan Barang',
      ]);
      return jsonOut_({ ok: true, created: payload.noDo });
    }

    return jsonOut_({ ok: false, error: 'Action tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

/**
 * Installable Trigger: otomatis kirim WhatsApp saat status DO diedit langsung di Google Sheet
 */
function onSheetEditAutoWA(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== CONFIG.LOGBOOK_SHEET) return;

  const row = e.range.getRow();
  const col = e.range.getColumn();
  if (row <= 1) return;

  // Kolom J (10) atau K (11) adalah kolom KETERANGAN STATUS PENGIRIMAN
  if (col !== 10 && col !== 11) return;

  const rowVals = sheet.getRange(row, 1, 1, 11).getDisplayValues()[0];
  const offset = String(rowVals[0] || '').trim() === '' ? 1 : 0;
  const info = {
    noDo: String(rowVals[offset + 1] || '').trim(),
    customerName: String(rowVals[offset + 3] || '').trim(),
    address: String(rowVals[offset + 4] || '').trim(),
    koli: String(rowVals[offset + 5] || '1').trim(),
    noRt: String(rowVals[offset + 8] || '-').trim(),
    status: String(rowVals[offset + 9] || '').trim(),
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
    'Update Delivery Order ST Cilegon:\n' +
    '• No. DO: *' + info.noDo + '*\n' +
    '• No. RT: ' + (info.noRt || '-') + '\n' +
    '• Status Terbaru: *' + info.status + '*\n' +
    '• Alamat: ' + info.address + '\n\n' +
    'Terima kasih.\n— ST Cilegon Logistics';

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
