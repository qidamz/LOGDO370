export type DOStage =
  | 'persiapan'
  | 'siap_kirim'
  | 'dalam_pengiriman'
  | 'diterima';

export type DOHealth = 'normal' | 'pending' | 'sewa' | 'reschedule';

export type FleetType =
  | 'Armada Store'
  | 'Armada Sewa'
  | 'Pickup Customer'
  | 'Ekspedisi / STO';

export interface TimelineEntry {
  stage: DOStage;
  label: string;
  timestamp: string;
  operator?: string;
  note?: string;
}

export type CityCategory =
  | 'Kota Cilegon'
  | 'Kota Serang'
  | 'Kab. Serang'
  | 'Kab. Lebak'
  | 'Kab. Pandeglang'
  | 'Kota Tangerang'
  | 'Luar Banten';

export interface CityContributionPoint {
  city: CityCategory;
  totalDo: number;
  totalKoli: number;
  deliveredDo: number;
  activeDo: number;
  percentage: number;
  avgDistanceKm: number;
  topAreas: string[];
}

export interface DeliveryOrder {
  id: string;
  no: number;
  noDo: string;
  noReceipt: string;
  customerName: string;
  address: string;
  koli: number;
  smtName: string;
  deliveryDate: string;
  dayNumber: number;
  noRt: string;
  rawStatus: string;
  stage: DOStage;
  health: DOHealth;
  fleetType: FleetType;
  region: string;
  cityCategory: CityCategory;
  lat: number;
  lng: number;
  distanceKm: number;
  etaMinutes: number;
  phone: string;
  updatedAt: string;
  timeline: TimelineEntry[];
  sheetRowNumber?: number;
  sheetTabTitle?: string;
  sheetGid?: string;
  statusColLetter?: string;
  rtColLetter?: string;
}

export type UserRole = 'operator' | 'client';

export interface DriveSpreadsheetItem {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount?: number;
  columnCount?: number;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  sheets: SheetTabInfo[];
}

export interface OperatorAccount {
  name: string;
  pin: string;
  role: string;
}

export interface WhatsAppNotification {
  id: string;
  doId: string;
  noDo: string;
  customerName: string;
  phone: string;
  stage: DOStage;
  message: string;
  channel: 'auto-rule' | 'manual' | 'webhook';
  status: 'terkirim' | 'antrean' | 'simulasi';
  createdAt: string;
  waUrl: string;
}

export interface WhatsAppRules {
  onPersiapan: boolean;
  onSiapKirim: boolean;
  onDalamPengiriman: boolean;
  onDiterima: boolean;
  webhookUrl: string;
  senderName: string;
  autoOpenWa: boolean;
}

export interface DailyVolumePoint {
  day: number;
  label: string;
  totalDo: number;
  totalKoli: number;
  deliveredDo: number;
}

export interface DashboardStats {
  totalDo: number;
  totalKoli: number;
  completionRate: number;
  counts: {
    persiapan: number;
    siap_kirim: number;
    dalam_pengiriman: number;
    diterima: number;
    pending: number;
  };
  dailyVolume: DailyVolumePoint[];
}

export interface ActiveSheetPeriod {
  tabTitle: string;
  day: number | null;
  month: number;
  year: number;
  monthName: string;
  monthShort: string;
  daysInMonth: number;
  isoDate: string;
  label: string;
}

export type Scene3DId = 1 | 2 | 3 | 4 | 5;
export type LightingMode = 'auto' | 'day' | 'night';

