import { SHEET_SEED } from '../data/sheetSeed';
import type {
  DeliveryOrder,
  OperatorAccount,
  SheetTabInfo,
  UserRole,
  WhatsAppNotification,
  WhatsAppRules,
} from '../types/delivery';
import {
  LOGBOOK_GID,
  SHEET_ID,
  USER_AKUN_GID,
  buildGoogleSheetCsvUrl,
  buildWaMeUrl,
  buildWhatsAppMessage,
  parseLogbookCsv,
  parseUserAccounts,
} from '../utils/sheetParser';

export interface ClientFallbackSnapshot {
  spreadsheetId: string;
  spreadsheetTitle: string;
  tabs: SheetTabInfo[];
  activeTabTitle: string;
  orders: DeliveryOrder[];
  accounts: Array<{ name: string; role: string }>;
  notifications: WhatsAppNotification[];
  rules: WhatsAppRules;
  lastSyncedAt: string;
  syncSource: 'google-sheets-live' | 'sheet-snapshot';
  warning?: string;
}

const DEFAULT_RULES: WhatsAppRules = {
  onPersiapan: true,
  onSiapKirim: true,
  onDalamPengiriman: true,
  onDiterima: true,
  webhookUrl: '',
  senderName: 'Informa Cilegon Center Mall',
  autoOpenWa: false,
};

async function fetchCsvWithTimeout(url: string, timeoutMs = 4500): Promise<string> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    window.clearTimeout(timer);
  }
}

function getSeedBundle(): {
  orders: DeliveryOrder[];
  accounts: OperatorAccount[];
} {
  return {
    orders: parseLogbookCsv(SHEET_SEED.logbookCsv, '2026-12-01', {
      tabTitle: '01.12.26',
      gid: LOGBOOK_GID,
    }),
    accounts: parseUserAccounts(SHEET_SEED.usersCsv),
  };
}

export async function buildClientFallbackSnapshot(
  reason: string
): Promise<ClientFallbackSnapshot> {
  const seed = getSeedBundle();
  const bust = Date.now();

  let orders = seed.orders;
  let accounts = seed.accounts;
  const syncSource: 'google-sheets-live' | 'sheet-snapshot' = 'sheet-snapshot';

  try {
    const usersCsv = await fetchCsvWithTimeout(
      buildGoogleSheetCsvUrl(USER_AKUN_GID, bust, SHEET_ID)
    );
    if (usersCsv.trim()) {
      const parsedUsers = parseUserAccounts(usersCsv);
      if (parsedUsers.length > 0) accounts = parsedUsers;
    }
  } catch {
    // Keep bundled snapshot cleanly
  }

  const notifications: WhatsAppNotification[] = orders
    .slice(0, 6)
    .map((order, idx) => {
      const msg = buildWhatsAppMessage(
        order,
        order.stage,
        DEFAULT_RULES.senderName
      );
      const phone = order.phone || `08128000010${idx}`;
      return {
        id: `wa-fallback-${order.id}`,
        doId: order.id,
        noDo: order.noDo,
        customerName: order.customerName,
        phone,
        stage: order.stage,
        message: msg,
        channel: 'auto-rule',
        status: 'terkirim',
        createdAt: `${order.deliveryDate} 10:${String(10 + idx * 7).padStart(2, '0')}`,
        waUrl: buildWaMeUrl(phone, msg),
      };
    });

  return {
    spreadsheetId: SHEET_ID,
    spreadsheetTitle: 'Logbook Delivery Order Informa Cilegon',
    tabs: [{ sheetId: Number.parseInt(LOGBOOK_GID, 10), title: '01.12.26' }],
    activeTabTitle: '01.12.26',
    orders,
    accounts: accounts.map((a) => ({ name: a.name, role: a.role })),
    notifications,
    rules: { ...DEFAULT_RULES },
    lastSyncedAt: new Date().toISOString(),
    syncSource,
    warning: `Mode snapshot aktif (${reason}).`,
  };
}

export async function verifyCredentialsFallback(payload: {
  mode: UserRole;
  name: string;
  pin: string;
}): Promise<{
  ok: boolean;
  role?: UserRole;
  account?: { name: string; role: string };
  error?: string;
}> {
  const cleanName = payload.name.trim();
  const cleanPin = payload.pin.trim();

  if (payload.mode === 'client' || cleanName.toUpperCase() === 'SMT') {
    if (
      cleanName.toUpperCase() === 'SMT' &&
      cleanPin.toUpperCase() === 'J370'
    ) {
      return {
        ok: true,
        role: 'client',
        account: { name: 'SMT', role: 'Client Tracking Monitor' },
      };
    }
    return {
      ok: false,
      error: 'Username atau password Client tidak valid (default: SMT / J370).',
    };
  }

  let accounts = parseUserAccounts(SHEET_SEED.usersCsv);
  try {
    const csv = await fetchCsvWithTimeout(
      buildGoogleSheetCsvUrl(USER_AKUN_GID, Date.now(), SHEET_ID),
      4000
    );
    const liveAccounts = parseUserAccounts(csv);
    if (liveAccounts.length > 0) accounts = liveAccounts;
  } catch {
    // Use bundled USER_AKUN seed cleanly
  }

  const found = accounts.find(
    (a) =>
      a.name.toUpperCase() === cleanName.toUpperCase() && a.pin === cleanPin
  );
  if (!found) {
    return {
      ok: false,
      error: 'Nama atau PIN operator tidak sesuai dengan sheet USER_AKUN.',
    };
  }
  return {
    ok: true,
    role: 'operator',
    account: { name: found.name, role: found.role },
  };
}
