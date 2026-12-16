import type {
  ActiveSheetPeriod,
  CityCategory,
  CityContributionPoint,
  DOHealth,
  DOStage,
  DailyVolumePoint,
  DashboardStats,
  DeliveryOrder,
  FleetType,
  OperatorAccount,
  SheetTabInfo,
  WhatsAppNotification,
} from '../types/delivery.js';

export const SHEET_ID = '13rWYsOQR-AwR32kbKmC-KO8zHS0JCED7lD1zMf50iaM';
export const LOGBOOK_GID = '2031344989';
export const USER_AKUN_GID = '1904110207';

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const INDONESIAN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function isUserAccountTab(title: string): boolean {
  return /^USER[\s_-]*AKUN$/i.test(title.trim());
}

export function isWaOutboxTab(title: string): boolean {
  return /^WA[\s_-]*OUTBOX(?:[\s_-]*LOG)?$/i.test(title.trim());
}

export function isExcludedLogBookTab(title: string): boolean {
  return /^LOG[\s_-]*BOOK$/i.test(title.trim());
}

export function isExcludedMetaSheet(title: string): boolean {
  const clean = title.trim();
  return (
    isUserAccountTab(clean) ||
    isWaOutboxTab(clean) ||
    isExcludedLogBookTab(clean)
  );
}

function makePeriod(
  tabTitle: string,
  day: number | null,
  month: number,
  year: number
): ActiveSheetPeriod {
  const safeMonth = Math.min(12, Math.max(1, month));
  const safeYear = year < 100 ? 2000 + year : year;
  const daysInMonth = new Date(safeYear, safeMonth, 0).getDate();
  const safeDay =
    day !== null ? Math.min(daysInMonth, Math.max(1, day)) : null;
  const monthName = INDONESIAN_MONTHS[safeMonth - 1];
  const monthShort = INDONESIAN_MONTHS_SHORT[safeMonth - 1];
  const isoDay = String(safeDay ?? 1).padStart(2, '0');
  const isoMonth = String(safeMonth).padStart(2, '0');
  const isoDate = `${safeYear}-${isoMonth}-${isoDay}`;
  const label = safeDay
    ? `${isoDay} ${monthName} ${safeYear}`
    : `${monthName} ${safeYear}`;

  return {
    tabTitle,
    day: safeDay,
    month: safeMonth,
    year: safeYear,
    monthName,
    monthShort,
    daysInMonth,
    isoDate,
    label,
  };
}

export function parseSheetTabDate(tabTitle: string): ActiveSheetPeriod | null {
  const trimmed = tabTitle.trim();
  if (!trimmed || isExcludedMetaSheet(trimmed)) return null;

  // DD.MM.YYYY / DD-MM-YYYY / DD/MM/YYYY / DD_MM_YY
  const dmyMatch = trimmed.match(
    /^(\d{1,2})[./_-](\d{1,2})[./_-](\d{2,4})(?:\b|$)/
  );
  if (dmyMatch) {
    const day = Number.parseInt(dmyMatch[1], 10);
    const month = Number.parseInt(dmyMatch[2], 10);
    const year = Number.parseInt(dmyMatch[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return makePeriod(trimmed, day, month, year);
    }
  }

  // YYYY-MM-DD / YYYY.MM.DD
  const ymdMatch = trimmed.match(/^(\d{4})[./_-](\d{1,2})[./_-](\d{1,2})(?:\b|$)/);
  if (ymdMatch) {
    const year = Number.parseInt(ymdMatch[1], 10);
    const month = Number.parseInt(ymdMatch[2], 10);
    const day = Number.parseInt(ymdMatch[3], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return makePeriod(trimmed, day, month, year);
    }
  }

  // Month name + year (e.g., "DESEMBER 2026" or "01 JAN 2027")
  const upper = trimmed.toUpperCase();
  for (let i = 0; i < INDONESIAN_MONTHS.length; i++) {
    const full = INDONESIAN_MONTHS[i].toUpperCase();
    const short = INDONESIAN_MONTHS_SHORT[i].toUpperCase();
    const monthRegex = new RegExp(`\\b(${full}|${short})\\b`);
    if (monthRegex.test(upper)) {
      const yearMatch = upper.match(/\b(20\d{2})\b/);
      const dayMatch = upper.match(/^\s*(\d{1,2})\b/);
      const year = yearMatch
        ? Number.parseInt(yearMatch[1], 10)
        : new Date().getFullYear();
      const day = dayMatch ? Number.parseInt(dayMatch[1], 10) : null;
      return makePeriod(
        trimmed,
        day && day >= 1 && day <= 31 ? day : null,
        i + 1,
        year
      );
    }
  }

  // MM.YYYY
  const myMatch = trimmed.match(/^(\d{1,2})[./_-](20\d{2})$/);
  if (myMatch) {
    const month = Number.parseInt(myMatch[1], 10);
    const year = Number.parseInt(myMatch[2], 10);
    if (month >= 1 && month <= 12) {
      return makePeriod(trimmed, null, month, year);
    }
  }

  return null;
}

export function normalizeDeliveryDateCell(
  raw: string,
  fallbackIsoDate: string
): string {
  const cleaned = raw.trim();
  if (!cleaned) return fallbackIsoDate;

  const isoMatch = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number.parseInt(isoMatch[1], 10);
    const m = Math.min(12, Math.max(1, Number.parseInt(isoMatch[2], 10)));
    const d = Math.min(31, Math.max(1, Number.parseInt(isoMatch[3], 10)));
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  const dmyMatch = cleaned.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (dmyMatch) {
    const d = Math.min(31, Math.max(1, Number.parseInt(dmyMatch[1], 10)));
    const m = Math.min(12, Math.max(1, Number.parseInt(dmyMatch[2], 10)));
    const rawY = Number.parseInt(dmyMatch[3], 10);
    const y = rawY < 100 ? 2000 + rawY : rawY;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  return fallbackIsoDate;
}

export function resolveActiveSheetPeriod(
  tabTitle: string,
  orders: DeliveryOrder[],
  referenceDate: Date = new Date()
): ActiveSheetPeriod {
  const fromTab = parseSheetTabDate(tabTitle);
  if (fromTab) return fromTab;

  const sampleDate = orders.find((o) => /^\d{4}-\d{2}-\d{2}$/.test(o.deliveryDate))
    ?.deliveryDate;
  if (sampleDate) {
    const [y, m] = sampleDate.split('-').map((n) => Number.parseInt(n, 10));
    if (y > 2000 && m >= 1 && m <= 12) {
      return makePeriod(tabTitle || 'Sheet Aktif', null, m, y);
    }
  }

  return makePeriod(
    tabTitle || 'Sheet Aktif',
    null,
    referenceDate.getMonth() + 1,
    referenceDate.getFullYear()
  );
}

export function parseWaOutboxRows(rows: string[][]): WhatsAppNotification[] {
  if (rows.length < 2) return [];
  const header = rows[0].map((c) => c.trim().toUpperCase());
  const findCol = (patterns: string[], fallback: number): number => {
    const idx = header.findIndex((cell) => patterns.some((p) => cell.includes(p)));
    return idx >= 0 ? idx : fallback;
  };
  const dateCol = findCol(['TANGGAL', 'WAKTU', 'TIME', 'DATE'], 0);
  const doCol = findCol(['NOMOR DO', 'NO DO', 'DO'], 1);
  const custCol = findCol(['CUSTOMER', 'NAMA'], 2);
  const phoneCol = findCol(['WA', 'HP', 'PHONE', 'NOMOR', 'TUJUAN'], 3);
  const msgCol = findCol(['PESAN', 'MESSAGE', 'ISI'], 4);
  const statusCol = findCol(['STATUS'], 5);

  const items: WhatsAppNotification[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 2) continue;
    const noDo = (r[doCol] ?? '').trim();
    const customerName = (r[custCol] ?? '').trim();
    const message = (r[msgCol] ?? '').trim();
    if (!noDo && !customerName && !message) continue;
    const phone = (r[phoneCol] ?? '').trim() || 'WA Outbox Sheet';
    const createdAt = (r[dateCol] ?? '').trim() || '-';
    const rawStat = (r[statusCol] ?? '').trim().toUpperCase();
    const { stage } = normalizeDoStatus(rawStat || message, '');
    items.push({
      id: `outbox-${i}-${noDo.replace(/[^a-zA-Z0-9]/g, '')}`,
      doId: noDo || `outbox-${i}`,
      noDo: noDo || '-',
      customerName: customerName || 'Customer',
      phone,
      stage,
      message: message || `Status log WA Outbox: ${rawStat || 'Tercatat'}`,
      channel: 'auto-rule',
      status: rawStat.includes('QUEUE') || rawStat.includes('ANTRE') ? 'antrean' : 'terkirim',
      createdAt,
      waUrl: buildWaMeUrl(phone, message || `Update DO ${noDo}`),
    });
  }
  return items.reverse().slice(0, 50);
}

export function buildGoogleSheetCsvUrl(
  gid: string,
  cacheBust: number = Date.now(),
  spreadsheetId: string = SHEET_ID
): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${encodeURIComponent(
    gid
  )}&_t=${cacheBust}`;
}

export function buildGoogleSheetHtmlViewUrl(
  spreadsheetId: string = SHEET_ID,
  cacheBust: number = Date.now()
): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/htmlview?_t=${cacheBust}`;
}

export function parseHtmlViewSheetTabs(html: string): SheetTabInfo[] {
  const tabs: SheetTabInfo[] = [];
  const seen = new Set<string>();
  const regex =
    /items\.push\(\{\s*name:\s*"((?:[^"\\]|\\.)*)"[^}]*?gid:\s*"([^"]+)"/g;
  for (const match of html.matchAll(regex)) {
    const rawName = match[1]
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\')
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) =>
        String.fromCharCode(Number.parseInt(hex, 16))
      )
      .trim();
    const gid = match[2].trim();
    const numId = Number.parseInt(gid, 10);
    if (!rawName || !gid || seen.has(gid)) continue;
    seen.add(gid);
    tabs.push({
      sheetId: Number.isFinite(numId) ? numId : tabs.length + 1,
      title: rawName,
    });
  }
  return tabs;
}

export function computeOrdersSignature(orders: DeliveryOrder[]): string {
  return `${orders.length}|${orders
    .map((o) => `${o.id}:${o.noDo}:${o.rawStatus}:${o.stage}:${o.koli}:${o.noRt}`)
    .join(';')}`;
}

export const STORE_HUB = {
  name: 'Informa Cilegon Center Mall',
  shortName: 'Informa Cilegon Mall',
  lat: -6.0138,
  lng: 106.0532,
  address: 'Jl. Ahmad Yani, Sukmajaya, Kec. Jombang, Kota Cilegon',
} as const;

export const STAGE_ORDER: DOStage[] = [
  'persiapan',
  'siap_kirim',
  'dalam_pengiriman',
  'diterima',
];

export const STAGE_LABELS: Record<DOStage, string> = {
  persiapan: 'Persiapan Barang',
  siap_kirim: 'Siap Kirim',
  dalam_pengiriman: 'Dalam Pengiriman',
  diterima: 'Diterima Customer',
};

export const STAGE_SHORT_LABELS: Record<DOStage, string> = {
  persiapan: 'Persiapan',
  siap_kirim: 'Siap Kirim',
  dalam_pengiriman: 'Dikirim',
  diterima: 'Diterima',
};

export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

export function colIndexToLetter(index: number): string {
  let n = Math.max(0, Math.floor(index));
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function parseUserAccountRows(rows: string[][]): OperatorAccount[] {
  const accounts: OperatorAccount[] = [];

  for (const row of rows) {
    const first = (row[0] ?? '').trim();
    const second = (row[1] ?? '').trim();
    const name = first || second;
    const pin = first ? second : (row[2] ?? '').trim();
    if (!name || !pin) continue;
    if (name.toUpperCase() === 'NAMA' || name.toUpperCase() === 'USER') continue;
    accounts.push({
      name,
      pin,
      role:
        name === 'KING EMYU'
          ? 'Store Logistics Lead'
          : 'DO Operations Coordinator',
    });
  }

  return accounts;
}

export function parseUserAccounts(csvText: string): OperatorAccount[] {
  return parseUserAccountRows(parseCsvRows(csvText));
}

export function normalizeDoStatus(
  rawStatusInput: string,
  noRtInput: string
): { stage: DOStage; health: DOHealth; fleetType: FleetType } {
  const upper = rawStatusInput.trim().toUpperCase();
  const hasRt = noRtInput.trim().length > 0;

  let fleetType: FleetType = 'Armada Store';
  if (upper.includes('SUDAH DIBAWA CUSTOMER') || upper.includes('PICKUP')) {
    fleetType = 'Pickup Customer';
  } else if (upper.includes('SEWA')) {
    fleetType = 'Armada Sewa';
  } else if (upper.includes('STO') || upper.includes('TAKE') || upper.includes('KARAWANG')) {
    fleetType = 'Ekspedisi / STO';
  }

  let health: DOHealth = 'normal';
  if (upper.includes('PENDING') || upper.includes('TUNGGU')) {
    health = 'pending';
  } else if (upper.includes('RESCHEDULE') || upper.includes('GANTI BOOKING')) {
    health = 'reschedule';
  } else if (upper.includes('SEWA')) {
    health = 'sewa';
  }

  // Determine canonical stage
  if (
    upper.includes('SUDAH DIBAWA CUSTOMER') ||
    upper.includes('DONE RB') ||
    upper.includes('DONE RCB') ||
    upper.includes('DONE TAKE') ||
    upper.includes('TERKIRIM') ||
    upper.includes('DITERIMA') ||
    /\bDONE\b/.test(upper)
  ) {
    return { stage: 'diterima', health, fleetType };
  }

  if (
    upper.includes('DIKIRIM') ||
    upper.includes('DALAM PENGIRIMAN') ||
    upper.includes('OTW')
  ) {
    return { stage: 'dalam_pengiriman', health, fleetType };
  }

  if (
    upper.includes('PENDING') ||
    upper.includes('TUNGGU') ||
    upper.includes('PERSIAPAN') ||
    upper.includes('RESCHEDULE') ||
    upper.includes('GANTI BOOKING') ||
    upper.includes('RUPA')
  ) {
    return { stage: 'persiapan', health, fleetType };
  }

  if (
    upper.includes('SIAP KIRIM') ||
    upper.includes('TD ') ||
    upper.includes('ORPACK') ||
    /^C[-\s]?\d+/.test(upper) ||
    (hasRt && upper.length > 0)
  ) {
    return { stage: 'siap_kirim', health, fleetType };
  }

  return {
    stage: hasRt ? 'siap_kirim' : 'persiapan',
    health,
    fleetType,
  };
}

export const CITY_CATEGORIES: CityCategory[] = [
  'Kota Cilegon',
  'Kota Serang',
  'Kab. Serang',
  'Kab. Pandeglang',
  'Kab. Lebak',
  'Kota Tangerang',
  'Luar Banten',
];

export function classifyAddressCity(
  address: string,
  customerName = ''
): CityCategory {
  const combined = `${customerName} ${address}`.toUpperCase();

  // 1. Luar Banten (Ekspedisi / Jabodetabek non-Tangerang / Jawa Barat / Jawa Timur)
  if (
    /SURABAYA|TEGALSARI|EMBONG MALANG|TASIKMALAYA|BUNGUR SARI|CIANJUR|BOGOR|JONGGOL|CITRA INDAH|JAWA BARAT|PAJAJARAN|SUKASARI/.test(
      combined
    )
  ) {
    return 'Luar Banten';
  }

  // 2. Kota Tangerang / Tangerang Raya
  if (
    /TANGERANG|ALAM SUTERA|ALSUT|BSD\b|KARAWACI|KELAPADUA|KELAPA DUA|BENCONGAN|CIPUTAT|CIRENDEU|TANGSEL/.test(
      combined
    )
  ) {
    return 'Kota Tangerang';
  }

  // 3. Kab. Pandeglang
  if (
    /PANDEGLANG|PDLG|LABUAN|CIGONDANG|MENES|ALASWANGI|MAJASARI|KARATON|SARUNI|GARDU TANJAK/.test(
      combined
    )
  ) {
    return 'Kab. Pandeglang';
  }

  // 4. Kab. Lebak
  if (
    /RANGKASBITUNG|WARUNGGUNUNG|CILELES|SAJIR|KAB\.?\s*LEBAK|\bLEBAK\b/.test(
      combined
    )
  ) {
    return 'Kab. Lebak';
  }

  // 5. Kab. Serang (before Kota Serang so Serang Timur/Barat & Taman Krakatau/BMW match accurately)
  if (
    /KAB\.?\s*SERANG|KAB\.?\s*SRG|KRAMATWATU|SERDANG|TAMAN KRAKATAU|MARGATANI|WARINGIN\s*KURUNG|WARINGINKURUNG|SUKABARES|PULOAMPEL|MARGASARI|BOJONEGARA|MANGKUNEGARA|ANYER|CIKONENG|MEKARSARI|CIRUAS|PELAWAD|PELAWAT|PONTANG|PABUARAN|SINDANGHEULA|PAMARAYAN|DAHU|CITRA GARDEN BMW|PURI TAMBAK|TAMBAK|VILA PERMATA HIJAU|VILLA PERMATA HIJAU/.test(
      combined
    )
  ) {
    return 'Kab. Serang';
  }

  // 6. Kota Serang
  if (
    /KOTA\.?\s*SERANG|KEC\.?\s*SERANG|CIPOCOK|CIPOCO|BANJAR\s*AGUNG|BANJARSARI|PRIME POINT|KARUNDANG|CITRA GADING|TAKTAKAN|PANGGUNGJATI|SEPANG|WIDYA RESIDENCE|WIDYA ASRI|LOPANG|UNYUR|BANTEN LESTARI|CIPARE|CIMUNCANG|LONTAR|KARANGANTU|KASEMEN|KALIGANDU|TAMAN MUTIARA|KAGUNGAN|RAHAYU RESIDENCE|KP3B|PALIMA|LOTTE MART|KEPANDEAN|SEION|GRIYA PRAJA|CITRALAND PURI SERANG|PURI SERANG HIJAU|GRAND SERANG|GRAHA RINJANI|KEL\.?\s*KIARA|\bSERANG\b/.test(
      combined
    )
  ) {
    return 'Kota Serang';
  }

  // 7. Kota Cilegon (explicit keywords + fallback for Store Cilegon home zone)
  if (
    /CILEGON|PCI|KEDALEMAN|CIBEBER|CIBEBE|JOMBANG|MASIGIT|PANGGUNGRAWI|SUKMAJAYA|BAGENDUNG|GRAND SUTERA|PURWAKARTA|PURWAARTA|PURAKARTA|KEBON\s*DALEM|KEBONDALEM|KOTABUMI|GRAND CENDANA|METRO CILEGON|YASIN BEJI|KHYSIN BJI|CITANGKIL|KRENCENG|KEBON\s*SARI|SUTAMI|SUTANI|GEROGOL|GROGOL|KOTASARI|GEREM|BROWNSTONE|PULOMERA|PULOMERAK|MERAK|SURALAYA|TAMAN\s*SARI|TAMANSARI|ARGA BAJAPURA|ARGA MALABAR|BENDUNGAN|CIWEDUS|PEGANTUNGAN|SUMAMPIR|SAMBIRATA|INFORMA CILEGON|PURI CILEGON|GRAND CILEGON|GOLDEN PARADISE|CAMELIA RESIDENCE|BCA BUKIT|BUKIT 12|TAMAN PESONA|BUMI HARAPAN SEJAHTERA/.test(
      combined
    )
  ) {
    return 'Kota Cilegon';
  }

  return 'Kota Cilegon';
}

interface GeoAnchor {
  keywords: string[];
  region: string;
  lat: number;
  lng: number;
}

const GEO_ANCHORS: GeoAnchor[] = [
  { keywords: ['SURABAYA', 'TEGALSARI', 'EMBONG MALANG'], region: 'Surabaya (Ekspedisi)', lat: -7.2625, lng: 112.7395 },
  { keywords: ['TASIKMALAYA', 'BUNGUR SARI'], region: 'Tasikmalaya', lat: -7.3196, lng: 108.2029 },
  { keywords: ['CIANJUR'], region: 'Cianjur', lat: -6.8204, lng: 107.1425 },
  { keywords: ['PAJAJARAN', 'SUKASARI', 'BOGOR', 'JONGGOL', 'CITRA INDAH'], region: 'Bogor · Jabar', lat: -6.5628, lng: 106.8439 },
  { keywords: ['CIPUTAT', 'CIRENDEU'], region: 'Tangsel · Ciputat', lat: -6.3105, lng: 106.7621 },
  { keywords: ['ALAM SUTERA', 'ALSUT', 'BSD', 'KARAWACI', 'KELAPADUA', 'TANGERANG'], region: 'Tangerang Raya', lat: -6.2238, lng: 106.6424 },
  { keywords: ['LABUAN', 'CIGONDANG', 'PANDEGLANG', 'MAJASARI', 'KARATON', 'GARDU TANJAK', 'MENES', 'SARUNI'], region: 'Pandeglang · Labuan', lat: -6.3082, lng: 105.8415 },
  { keywords: ['LEBAK', 'RANGKASBITUNG', 'CILELES', 'SAJIR', 'WARUNGGUNUNG'], region: 'Lebak · Rangkasbitung', lat: -6.3591, lng: 106.2489 },
  { keywords: ['ANYER', 'MEKARSARI', 'CIKONENG'], region: 'Anyer', lat: -6.0719, lng: 105.9154 },
  { keywords: ['SURALAYA', 'PULOAMPEL', 'MARGASARI', 'BOJONEGARA', 'MANGKUNEGARA'], region: 'Suralaya · Bojonegara', lat: -5.9238, lng: 106.0515 },
  { keywords: ['GEROGOL', 'GROGOL', 'KOTASARI', 'GEREM', 'BROWNSTONE', 'PULOMERA', 'TAMAN SARI'], region: 'Cilegon · Gerogol', lat: -5.9735, lng: 106.0172 },
  { keywords: ['PURWAKARTA', 'PURWAARTA', 'PURAKARTA', 'KEBON DALEM', 'KEBONDALEM', 'KOTABUMI', 'GRAND CENDANA', 'METRO CILEGON', 'YASIN BEJI', 'KHYSIN BJI'], region: 'Cilegon · Purwakarta', lat: -6.0005, lng: 106.0462 },
  { keywords: ['CITANGKIL', 'KRENCENG', 'TAMANSARI', 'KEBON SARI', 'SUTAMI', 'SUTANI'], region: 'Cilegon · Citangkil', lat: -6.0174, lng: 106.0145 },
  { keywords: ['CIBEBER', 'CIBEBE', 'PCI', 'KEDALEMAN', 'GRAND CILEGON', 'GOLDEN PARADISE', 'BENDUNGAN', 'CIWEDUS', 'BUMI HARAPAN SEJAHTERA'], region: 'Cilegon · Cibeber', lat: -6.0342, lng: 106.0684 },
  { keywords: ['JOMBANG', 'MASIGIT', 'PANGGUNGRAWI', 'SUKMAJAYA', 'BAGENDUNG', 'GRAND SUTERA', 'INFORMA CILEGON'], region: 'Cilegon · Pusat', lat: -6.0155, lng: 106.0518 },
  { keywords: ['TAMAN KRAKATAU', 'KRAMATWATU', 'SERDANG', 'WARINGIN KURUNG', 'WARINGINKURUNG', 'MARGATANI', 'VILA PERMATA', 'VILLA PERMATA', 'CITRA GARDEN BMW'], region: 'Kramatwatu · Kab. Serang', lat: -6.0548, lng: 106.1124 },
  { keywords: ['PONTANG', 'CIRUAS', 'PELAWAD', 'PELAWAT', 'PABUARAN', 'PAMARAYAN'], region: 'Kab. Serang · Ciruas', lat: -6.1035, lng: 106.2385 },
  { keywords: ['CIPOCOK', 'CIPOCO', 'BANJAR AGUNG', 'BANJARSARI', 'PRIME POINT', 'KARUNDANG', 'CITRA GADING', 'TAKTAKAN', 'SEPANG', 'PANGGUNGJATI', 'PALIMA', 'KP3B'], region: 'Kota Serang · Cipocok', lat: -6.1432, lng: 106.1618 },
  { keywords: ['SERANG', 'LOPANG', 'UNYUR', 'CIPARE', 'CIMUNCANG', 'LONTAR', 'KARANGANTU', 'KASEMEN', 'BANTEN LESTARI', 'TAMBAK', 'KIARA'], region: 'Kota Serang', lat: -6.1149, lng: 106.1503 },
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function geocodeAddressBanten(
  address: string,
  customerName: string,
  index: number
): { lat: number; lng: number; region: string; distanceKm: number; etaMinutes: number } {
  const combined = `${customerName} ${address}`.toUpperCase();
  let matched: GeoAnchor | null = null;

  for (const anchor of GEO_ANCHORS) {
    if (anchor.keywords.some((kw) => combined.includes(kw))) {
      matched = anchor;
      break;
    }
  }

  const baseLat = matched ? matched.lat : STORE_HUB.lat - 0.015;
  const baseLng = matched ? matched.lng : STORE_HUB.lng + 0.025;
  const region = matched ? matched.region : 'Area Cilegon & Sekitarnya';

  const jitterA = (hashSeed(`${combined}-${index}-lat`) - 0.5) * 0.014;
  const jitterB = (hashSeed(`${combined}-${index}-lng`) - 0.5) * 0.014;

  const lat = Number((baseLat + jitterA).toFixed(5));
  const lng = Number((baseLng + jitterB).toFixed(5));
  const distanceKm = Number(
    Math.max(1.2, haversineKm(STORE_HUB.lat, STORE_HUB.lng, lat, lng)).toFixed(1)
  );
  const etaMinutes = Math.max(12, Math.round(distanceKm * 2.4 + 10));

  return { lat, lng, region, distanceKm, etaMinutes };
}

export interface SheetColumnLayout {
  leadingOffset: number;
  noCol: number;
  noDoCol: number;
  noReceiptCol: number;
  customerCol: number;
  addressCol: number;
  koliCol: number;
  smtCol: number;
  dateCol: number;
  noRtCol: number;
  statusCol: number;
  statusColLetter: string;
  rtColLetter: string;
}

function detectSheetColumnLayout(rows: string[][]): {
  startRow: number;
  layout: SheetColumnLayout;
} {
  const headerIdx = rows.findIndex((r) =>
    r.some((c) => {
      const u = c.trim().toUpperCase();
      return (
        u === 'NOMOR DO' ||
        u === 'NO DO' ||
        u === 'NO. DO' ||
        u.includes('NOMOR DO')
      );
    })
  );

  if (headerIdx < 0) {
    return {
      startRow: 1,
      layout: {
        leadingOffset: 1,
        noCol: 1,
        noDoCol: 2,
        noReceiptCol: 3,
        customerCol: 4,
        addressCol: 5,
        koliCol: 6,
        smtCol: 7,
        dateCol: 8,
        noRtCol: 9,
        statusCol: 10,
        statusColLetter: colIndexToLetter(10),
        rtColLetter: colIndexToLetter(9),
      },
    };
  }

  const header = rows[headerIdx].map((c) => c.trim().toUpperCase());
  const leadingOffset = (header[0] ?? '') === '' ? 1 : 0;

  const findCol = (patterns: string[], fallback: number): number => {
    const idx = header.findIndex((cell) =>
      patterns.some((p) => cell.includes(p))
    );
    return idx >= 0 ? idx : fallback;
  };

  const noIdx = header.findIndex(
    (cell) => cell === 'NO' || cell === 'NO.' || cell === 'NO URUT'
  );
  const noCol = noIdx >= 0 ? noIdx : leadingOffset;
  const noDoCol = findCol(['NOMOR DO', 'NO DO', 'NO. DO'], leadingOffset + 1);
  const noReceiptCol = findCol(
    ['NOMOR RECEIPT', 'NO RECEIPT', 'RECEIPT'],
    leadingOffset + 2
  );
  const customerCol = findCol(
    ['NAMA CUSTOMER', 'CUSTOMER'],
    leadingOffset + 3
  );
  const addressCol = findCol(
    ['ALAMAT CUSTOMER', 'ALAMAT'],
    leadingOffset + 4
  );
  const koliCol = findCol(['KOLI', 'QTY'], leadingOffset + 5);
  const explicitSmtIdx = header.findIndex((cell) =>
    ['NAMA SMT', 'SMT'].some((p) => cell.includes(p))
  );
  const hasHariCol = header.some((cell) => cell === 'HARI' || cell === 'DAY');
  const smtCol =
    explicitSmtIdx >= 0 ? explicitSmtIdx : hasHariCol ? -1 : leadingOffset + 6;
  const dateCol = findCol(
    ['TANGGAL PENGIRIMAN', 'PENGIRIMAN', 'TANGGAL', 'TGL'],
    leadingOffset + 7
  );
  const noRtCol = findCol(
    ['NOMOR REQUEST TRANSPORT', 'REQUEST TRANSPORT', 'NO RT', 'NO. RT'],
    leadingOffset + 8
  );
  const statusCol = findCol(
    ['KETERANGAN STATUS', 'STATUS PENGIRIMAN', 'KETERANGAN', 'STATUS'],
    leadingOffset + 9
  );

  return {
    startRow: headerIdx + 1,
    layout: {
      leadingOffset,
      noCol,
      noDoCol,
      noReceiptCol,
      customerCol,
      addressCol,
      koliCol,
      smtCol,
      dateCol,
      noRtCol,
      statusCol,
      statusColLetter: colIndexToLetter(statusCol),
      rtColLetter: colIndexToLetter(noRtCol),
    },
  };
}

export function buildAppendRowValues(
  payload: {
    no: number;
    noDo: string;
    noReceipt: string;
    customerName: string;
    address: string;
    koli: number;
    smtName: string;
    deliveryDate: string;
    noRt: string;
    statusLabel: string;
  },
  layout?: SheetColumnLayout
): string[] {
  const l = layout ?? {
    leadingOffset: 1,
    noCol: 1,
    noDoCol: 2,
    noReceiptCol: 3,
    customerCol: 4,
    addressCol: 5,
    koliCol: 6,
    smtCol: 7,
    dateCol: 8,
    noRtCol: 9,
    statusCol: 10,
    statusColLetter: 'K',
    rtColLetter: 'J',
  };
  const maxCol = Math.max(
    l.noCol,
    l.noDoCol,
    l.noReceiptCol,
    l.customerCol,
    l.addressCol,
    l.koliCol,
    l.smtCol,
    l.dateCol,
    l.noRtCol,
    l.statusCol
  );
  const row = Array.from({ length: maxCol + 1 }, () => '');
  row[l.noCol] = String(payload.no);
  row[l.noDoCol] = payload.noDo;
  row[l.noReceiptCol] = payload.noReceipt || '-';
  row[l.customerCol] = payload.customerName;
  row[l.addressCol] = payload.address;
  row[l.koliCol] = String(payload.koli);
  if (l.smtCol >= 0) {
    row[l.smtCol] = payload.smtName || 'Tim Store Cilegon';
  }
  row[l.dateCol] = payload.deliveryDate;
  row[l.noRtCol] = payload.noRt || '';
  row[l.statusCol] = payload.statusLabel;
  return row;
}

export function parseLogbookRowsWithMeta(
  rows: string[][],
  defaultDeliveryDate = '2026-12-01',
  sheetMeta?: { tabTitle?: string; gid?: string }
): {
  orders: DeliveryOrder[];
  layout: SheetColumnLayout;
} {
  const { startRow, layout } = detectSheetColumnLayout(rows);
  if (rows.length < 2) {
    return { orders: [], layout };
  }

  const tabSlug = sheetMeta?.tabTitle
    ? sheetMeta.tabTitle.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)
    : '';
  const orders: DeliveryOrder[] = [];

  for (let i = startRow; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 3) continue;

    const noRaw = (r[layout.noCol] ?? '').trim();
    const noDo = (r[layout.noDoCol] ?? '').trim();
    const noReceipt = (r[layout.noReceiptCol] ?? '').trim();
    const customerName = (r[layout.customerCol] ?? '').trim();
    const address = (r[layout.addressCol] ?? '').trim();
    const koliRaw = (r[layout.koliCol] ?? '').trim();
    const smtName =
      (layout.smtCol >= 0 ? (r[layout.smtCol] ?? '').trim() : '') ||
      'Tim Store Cilegon';
    const deliveryDate = normalizeDeliveryDateCell(
      r[layout.dateCol] ?? '',
      defaultDeliveryDate
    );
    const noRt = (r[layout.noRtCol] ?? '').trim();
    const rawStatus = (r[layout.statusCol] ?? '').trim() || 'Persiapan Barang';

    if (!noDo && !customerName) continue;
    if (!noRaw && !address && !koliRaw && /^U[A-Z0-9]{1,4}\./i.test(noDo)) {
      continue;
    }

    const no = Number.parseInt(noRaw, 10) || orders.length + 1;
    const koliParsed = Number.parseInt(koliRaw, 10);
    const koli = Number.isFinite(koliParsed) && koliParsed > 0 ? koliParsed : 1;

    const dayMatch = deliveryDate.match(/-(\d{2})$/);
    const dayNumber = dayMatch
      ? Math.min(31, Math.max(1, Number.parseInt(dayMatch[1], 10)))
      : 1;

    const { stage, health, fleetType } = normalizeDoStatus(rawStatus, noRt);
    const geo = geocodeAddressBanten(address, customerName, no);

    const doSlug = noDo.replace(/[^a-zA-Z0-9]/g, '').slice(0, 14) || String(i);
    const id = tabSlug
      ? `do-${tabSlug}-${i}-${doSlug}`
      : `do-${no}-${doSlug}`;
    const timeline: DeliveryOrder['timeline'] = [
      {
        stage: 'persiapan',
        label: 'Pesanan masuk logbook store',
        timestamp: `${deliveryDate} 08:30`,
        operator: smtName,
        note: `${koli} koli terdaftar`,
      },
    ];

    if (
      stage === 'siap_kirim' ||
      stage === 'dalam_pengiriman' ||
      stage === 'diterima'
    ) {
      timeline.push({
        stage: 'siap_kirim',
        label: 'Barang selesai dikemas & siap kirim',
        timestamp: `${deliveryDate} 10:15`,
        operator: 'Gudang ST Cilegon',
        note: noRt ? `RT: ${noRt}` : 'Menunggu jadwal muat',
      });
    }
    if (stage === 'dalam_pengiriman' || stage === 'diterima') {
      timeline.push({
        stage: 'dalam_pengiriman',
        label: `${fleetType} berangkat menuju alamat`,
        timestamp: `${deliveryDate} 13:00`,
        operator: fleetType,
        note: `Estimasi ${geo.etaMinutes} menit (${geo.distanceKm} km)`,
      });
    }
    if (stage === 'diterima') {
      timeline.push({
        stage: 'diterima',
        label: 'Barang diterima customer',
        timestamp: `${deliveryDate} 15:40`,
        operator: fleetType,
        note: rawStatus,
      });
    }

    orders.push({
      id,
      no,
      noDo: noDo || `DO-CLG-${String(no).padStart(4, '0')}`,
      noReceipt: noReceipt || '-',
      customerName: customerName || 'Customer Store',
      address: address || 'Cilegon, Banten',
      koli,
      smtName,
      deliveryDate,
      dayNumber,
      noRt: noRt || '-',
      rawStatus,
      stage,
      health,
      fleetType,
      region: geo.region,
      cityCategory: classifyAddressCity(address, customerName),
      lat: geo.lat,
      lng: geo.lng,
      distanceKm: geo.distanceKm,
      etaMinutes: geo.etaMinutes,
      phone: '',
      updatedAt: `${deliveryDate}T09:00:00`,
      timeline,
      sheetRowNumber: i + 1,
      sheetTabTitle: sheetMeta?.tabTitle,
      sheetGid: sheetMeta?.gid,
      statusColLetter: layout.statusColLetter,
      rtColLetter: layout.rtColLetter,
    });
  }

  return { orders, layout };
}

export function parseLogbookRows(
  rows: string[][],
  defaultDeliveryDate = '2026-12-01',
  sheetMeta?: { tabTitle?: string; gid?: string }
): DeliveryOrder[] {
  return parseLogbookRowsWithMeta(rows, defaultDeliveryDate, sheetMeta).orders;
}

export function parseLogbookCsv(
  csvText: string,
  defaultDeliveryDate = '2026-12-01',
  sheetMeta?: { tabTitle?: string; gid?: string }
): DeliveryOrder[] {
  return parseLogbookRows(parseCsvRows(csvText), defaultDeliveryDate, sheetMeta);
}

export function getNextStage(current: DOStage): DOStage {
  const idx = STAGE_ORDER.indexOf(current);
  if (idx < 0 || idx >= STAGE_ORDER.length - 1) return 'diterima';
  return STAGE_ORDER[idx + 1];
}

export function buildWhatsAppMessage(
  order: DeliveryOrder,
  stage: DOStage,
  senderName = 'Informa Cilegon Center Mall'
): string {
  const rtLine = order.noRt && order.noRt !== '-' ? `\n• No. RT: ${order.noRt}` : '';
  const receiptLine =
    order.noReceipt && order.noReceipt !== '-' ? `\n• No. Receipt: ${order.noReceipt}` : '';

  switch (stage) {
    case 'persiapan':
      return `Halo Bapak/Ibu *${order.customerName}*,\n\nPesanan Delivery Order Anda sedang dalam tahap *Persiapan Barang* di Gudang ST Cilegon.\n• No. DO: *${order.noDo}*${receiptLine}\n• Jumlah: ${order.koli} Koli\n• Jadwal Kirim: ${order.deliveryDate}\n\nKami akan segera menginformasikan kembali saat barang siap dikirim.\n— ${senderName}`;
    case 'siap_kirim':
      return `Halo Bapak/Ibu *${order.customerName}*,\n\nKabar baik! Barang pesanan Anda sudah *Siap Kirim* dan terjadwal untuk pengiriman (${order.fleetType}).\n• No. DO: *${order.noDo}*${receiptLine}${rtLine}\n• Jumlah: ${order.koli} Koli\n• Alamat: ${order.address}\n\nMohon pastikan ada penerima di lokasi.\n— ${senderName}`;
    case 'dalam_pengiriman':
      return `Halo Bapak/Ibu *${order.customerName}*,\n\nArmada kami (*${order.fleetType}*) sedang *Dalam Pengiriman* menuju lokasi Anda (estimasi ±${order.etaMinutes} menit).\n• No. DO: *${order.noDo}*${rtLine}\n• Jumlah: ${order.koli} Koli\n• Tujuan: ${order.address}\n\nTerima kasih telah menunggu.\n— ${senderName}`;
    case 'diterima':
      return `Halo Bapak/Ibu *${order.customerName}*,\n\nDelivery Order Anda telah *Diterima dengan Baik*.\n• No. DO: *${order.noDo}*${receiptLine}${rtLine}\n• Jumlah: ${order.koli} Koli\n\nTerima kasih telah berbelanja di Store Cilegon! Jika ada kendala perakitan atau layanan purna jual, silakan balas pesan ini.\n— ${senderName}`;
  }
}

export function normalizeIndonesianPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildWaMeUrl(phone: string, message: string): string {
  const normalized = normalizeIndonesianPhone(phone);
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function computeDashboardStats(
  orders: DeliveryOrder[],
  selectedDay: number | null = null,
  daysInMonth = 31
): DashboardStats {
  const safeDays = Math.min(31, Math.max(28, daysInMonth));
  const dailyVolume: DailyVolumePoint[] = Array.from(
    { length: safeDays },
    (_, i) => ({
      day: i + 1,
      label: String(i + 1).padStart(2, '0'),
      totalDo: 0,
      totalKoli: 0,
      deliveredDo: 0,
    })
  );

  for (const o of orders) {
    const slot = dailyVolume[o.dayNumber - 1];
    if (slot) {
      slot.totalDo += 1;
      slot.totalKoli += o.koli;
      if (o.stage === 'diterima') slot.deliveredDo += 1;
    }
  }

  const scoped = selectedDay
    ? orders.filter((o) => o.dayNumber === selectedDay)
    : orders;

  const counts = {
    persiapan: 0,
    siap_kirim: 0,
    dalam_pengiriman: 0,
    diterima: 0,
    pending: 0,
  };

  let totalKoli = 0;

  for (const o of scoped) {
    totalKoli += o.koli;
    counts[o.stage] += 1;
    if (o.health === 'pending' || o.health === 'reschedule') {
      counts.pending += 1;
    }
  }

  const totalDo = scoped.length;
  const completionRate =
    totalDo > 0 ? Math.round((counts.diterima / totalDo) * 100) : 0;

  return {
    totalDo,
    totalKoli,
    completionRate,
    counts,
    dailyVolume,
  };
}

export function computeCityContributions(
  orders: DeliveryOrder[]
): CityContributionPoint[] {
  const totalScope = Math.max(1, orders.length);
  const buckets = new Map<
    CityCategory,
    {
      totalDo: number;
      totalKoli: number;
      deliveredDo: number;
      activeDo: number;
      distanceSum: number;
      areaCounts: Map<string, number>;
    }
  >();

  for (const city of CITY_CATEGORIES) {
    buckets.set(city, {
      totalDo: 0,
      totalKoli: 0,
      deliveredDo: 0,
      activeDo: 0,
      distanceSum: 0,
      areaCounts: new Map(),
    });
  }

  for (const o of orders) {
    const city = o.cityCategory ?? classifyAddressCity(o.address, o.customerName);
    const bucket = buckets.get(city)!;
    bucket.totalDo += 1;
    bucket.totalKoli += o.koli;
    bucket.distanceSum += o.distanceKm;
    if (o.stage === 'diterima') {
      bucket.deliveredDo += 1;
    } else {
      bucket.activeDo += 1;
    }
    bucket.areaCounts.set(o.region, (bucket.areaCounts.get(o.region) ?? 0) + 1);
  }

  const points: CityContributionPoint[] = [];
  for (const [city, bucket] of buckets.entries()) {
    const topAreas = [...bucket.areaCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    points.push({
      city,
      totalDo: bucket.totalDo,
      totalKoli: bucket.totalKoli,
      deliveredDo: bucket.deliveredDo,
      activeDo: bucket.activeDo,
      percentage:
        orders.length > 0 ? Number(((bucket.totalDo / totalScope) * 100).toFixed(1)) : 0,
      avgDistanceKm:
        bucket.totalDo > 0
          ? Number((bucket.distanceSum / bucket.totalDo).toFixed(1))
          : 0,
      topAreas,
    });
  }

  return points.sort((a, b) => {
    if (b.totalDo !== a.totalDo) return b.totalDo - a.totalDo;
    return b.totalKoli - a.totalKoli;
  });
}

