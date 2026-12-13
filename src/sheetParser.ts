import type {
  DOHealth,
  DOStage,
  DailyVolumePoint,
  DashboardStats,
  DeliveryOrder,
  FleetType,
  OperatorAccount,
} from '../types/delivery';

export const STORE_HUB = {
  name: 'ST Cilegon · Informa Cilegon Center Mall',
  shortName: 'ST Cilegon Hub',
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

export function parseUserAccounts(csvText: string): OperatorAccount[] {
  const rows = parseCsvRows(csvText);
  const accounts: OperatorAccount[] = [];

  for (const row of rows) {
    const name = (row[0] ?? '').trim();
    const pin = (row[1] ?? '').trim();
    if (!name || !pin) continue;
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
  { keywords: ['JONGGOL', 'CITRA INDAH'], region: 'Bogor · Jonggol', lat: -6.4628, lng: 107.0439 },
  { keywords: ['CIPUTAT', 'CIRENDEU'], region: 'Tangsel · Ciputat', lat: -6.3105, lng: 106.7621 },
  { keywords: ['ALAM SUTERA', 'ALSUT'], region: 'Tangerang · Alsut', lat: -6.2238, lng: 106.6524 },
  { keywords: ['LABUAN', 'CIGONDANG', 'PANDEGLANG', 'MAJASARI', 'KARATON', 'GARDU TANJAK'], region: 'Pandeglang · Labuan', lat: -6.3082, lng: 105.8415 },
  { keywords: ['LEBAK', 'RANGKASBITUNG', 'CILELES', 'SAJIR'], region: 'Lebak · Rangkasbitung', lat: -6.3591, lng: 106.2489 },
  { keywords: ['ANYER', 'MEKARSARI'], region: 'Anyer', lat: -6.0719, lng: 105.9154 },
  { keywords: ['SURALAYA', 'PULOAMPEL', 'MARGASARI'], region: 'Suralaya · Puloampel', lat: -5.8938, lng: 106.0315 },
  { keywords: ['GEROGOL', 'GROGOL', 'KOTASARI', 'GEREM', 'BROWNSTONE'], region: 'Cilegon · Gerogol', lat: -5.9735, lng: 106.0172 },
  { keywords: ['PURWAKARTA', 'KEBON DALEM', 'KEBONDALEM', 'GRAND CENDANA', 'METRO CILEGON', 'YASIN BEJI'], region: 'Cilegon · Purwakarta', lat: -6.0005, lng: 106.0462 },
  { keywords: ['CITANGKIL', 'KRENCENG', 'TAMANSARI', 'KEBON SARI', 'SUTAMI'], region: 'Cilegon · Citangkil', lat: -6.0174, lng: 106.0145 },
  { keywords: ['CIBEBER', 'PCI', 'KEDALEMAN', 'GRAND CILEGON', 'GOLDEN PARADISE', 'BENDUNGAN', 'CIWEDUS'], region: 'Cilegon · Cibeber', lat: -6.0342, lng: 106.0684 },
  { keywords: ['JOMBANG', 'MASIGIT', 'PANGGUNGRAWI', 'SUKMAJAYA', 'BAGENDUNG', 'GRAND SUTERA'], region: 'Cilegon · Pusat', lat: -6.0155, lng: 106.0518 },
  { keywords: ['TAMAN KRAKATAU', 'KRAMATWATU', 'SERDANG', 'WARINGIN KURUNG', 'MARGATANI'], region: 'Kramatwatu · Serdang', lat: -6.0548, lng: 106.1124 },
  { keywords: ['PONTANG', 'CIRUAS', 'PELAWAD', 'PELAWAT'], region: 'Serang Timur · Ciruas', lat: -6.1035, lng: 106.2385 },
  { keywords: ['CIPOCOK', 'BANJAR AGUNG', 'BANJARSARI', 'PRIME POINT', 'KARUNDANG', 'CITRA GADING', 'TAKTAKAN', 'SEPANG', 'PANGGUNGJATI'], region: 'Serang · Cipocok / Taktakan', lat: -6.1432, lng: 106.1618 },
  { keywords: ['SERANG', 'LOPANG', 'UNYUR', 'CIPARE', 'CIMUNCANG', 'LONTAR', 'KARANGANTU', 'BANTEN LESTARI', 'CITRA GARDEN BMW', 'TAMBAK'], region: 'Kota Serang', lat: -6.1149, lng: 106.1503 },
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

export function parseLogbookCsv(csvText: string): DeliveryOrder[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return [];

  const headerIdx = rows.findIndex(
    (r) =>
      r.some((c) => c.trim().toUpperCase() === 'NOMOR DO') ||
      r.some((c) => c.trim().toUpperCase() === 'NO DO')
  );
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;

  const orders: DeliveryOrder[] = [];

  for (let i = startRow; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 5) continue;

    // Sheet LOGBOOK_DATA has leading empty col A (index 0)
    const offset = (r[0] ?? '').trim() === '' ? 1 : 0;
    const noRaw = (r[offset] ?? '').trim();
    const noDo = (r[offset + 1] ?? '').trim();
    const noReceipt = (r[offset + 2] ?? '').trim();
    const customerName = (r[offset + 3] ?? '').trim();
    const address = (r[offset + 4] ?? '').trim();
    const koliRaw = (r[offset + 5] ?? '').trim();
    const smtName = (r[offset + 6] ?? '').trim() || 'Tim Store Cilegon';
    const deliveryDate = (r[offset + 7] ?? '').trim() || '2026-12-01';
    const noRt = (r[offset + 8] ?? '').trim();
    const rawStatus = (r[offset + 9] ?? '').trim() || 'Persiapan Barang';

    if (!noDo && !customerName) continue;

    const no = Number.parseInt(noRaw, 10) || orders.length + 1;
    const koliParsed = Number.parseInt(koliRaw, 10);
    const koli = Number.isFinite(koliParsed) && koliParsed > 0 ? koliParsed : 1;

    const dayMatch = deliveryDate.match(/(\d{2})$/);
    const dayNumber = dayMatch ? Math.min(31, Math.max(1, Number.parseInt(dayMatch[1], 10))) : 1;

    const { stage, health, fleetType } = normalizeDoStatus(rawStatus, noRt);
    const geo = geocodeAddressBanten(address, customerName, no);

    const id = `do-${no}-${noDo.replace(/[^a-zA-Z0-9]/g, '').slice(0, 14) || i}`;
    const timeline: DeliveryOrder['timeline'] = [
      {
        stage: 'persiapan',
        label: 'Pesanan masuk logbook store',
        timestamp: `${deliveryDate} 08:30`,
        operator: smtName,
        note: `${koli} koli terdaftar`,
      },
    ];

    if (stage === 'siap_kirim' || stage === 'dalam_pengiriman' || stage === 'diterima') {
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
      lat: geo.lat,
      lng: geo.lng,
      distanceKm: geo.distanceKm,
      etaMinutes: geo.etaMinutes,
      phone: '',
      updatedAt: `${deliveryDate}T09:00:00`,
      timeline,
    });
  }

  return orders;
}

export function getNextStage(current: DOStage): DOStage {
  const idx = STAGE_ORDER.indexOf(current);
  if (idx < 0 || idx >= STAGE_ORDER.length - 1) return 'diterima';
  return STAGE_ORDER[idx + 1];
}

export function buildWhatsAppMessage(
  order: DeliveryOrder,
  stage: DOStage,
  senderName = 'ST Cilegon Logistics'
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
  selectedDay: number | null = null
): DashboardStats {
  const dailyVolume: DailyVolumePoint[] = Array.from({ length: 31 }, (_, i) => ({
    day: i + 1,
    label: String(i + 1).padStart(2, '0'),
    totalDo: 0,
    totalKoli: 0,
    deliveredDo: 0,
  }));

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
