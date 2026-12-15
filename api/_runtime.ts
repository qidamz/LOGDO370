import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import seedData from '../src/data/sheetSeed.json';
import type {
  DOStage,
  DeliveryOrder,
  OperatorAccount,
  WhatsAppNotification,
  WhatsAppRules,
} from '../src/types/delivery';
import {
  LOGBOOK_GID,
  SHEET_ID,
  USER_AKUN_GID,
  buildGoogleSheetCsvUrl,
  buildWaMeUrl,
  buildWhatsAppMessage,
  parseLogbookCsv,
  parseUserAccounts,
} from '../src/utils/sheetParser';

export { SHEET_ID, LOGBOOK_GID, USER_AKUN_GID };

export type ApiRequest = IncomingMessage & {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
};

export type ApiResponse = ServerResponse & {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
};

export interface PersistedOverlay {
  overrides: Record<
    string,
    Partial<
      Pick<
        DeliveryOrder,
        | 'stage'
        | 'rawStatus'
        | 'noRt'
        | 'phone'
        | 'koli'
        | 'fleetType'
        | 'timeline'
        | 'updatedAt'
      >
    >
  >;
  customOrders: DeliveryOrder[];
  notifications: WhatsAppNotification[];
  rules: WhatsAppRules;
}

export const DEFAULT_RULES: WhatsAppRules = {
  onPersiapan: true,
  onSiapKirim: true,
  onDalamPengiriman: true,
  onDiterima: true,
  webhookUrl: process.env.WHATSAPP_WEBHOOK_URL || '',
  senderName: 'Informa Cilegon Center Mall',
  autoOpenWa: false,
};

const STATE_FILE = path.join('/tmp', 'cilegon_do_monitor_state.json');

export function loadSeed(): { orders: DeliveryOrder[]; accounts: OperatorAccount[] } {
  return {
    orders: parseLogbookCsv(seedData.logbookCsv),
    accounts: parseUserAccounts(seedData.usersCsv),
  };
}

export async function fetchLiveSheetSnapshot(): Promise<{
  orders: DeliveryOrder[];
  accounts: OperatorAccount[];
  syncSource: 'google-sheets-live' | 'sheet-snapshot';
  lastSyncedAt: string;
  warning?: string;
}> {
  const seed = loadSeed();
  const bust = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const [logbookRes, usersRes] = await Promise.all([
      fetch(buildGoogleSheetCsvUrl(LOGBOOK_GID, bust), {
        cache: 'no-store',
        signal: controller.signal,
      }),
      fetch(buildGoogleSheetCsvUrl(USER_AKUN_GID, bust), {
        cache: 'no-store',
        signal: controller.signal,
      }),
    ]);
    clearTimeout(timer);

    if (!logbookRes.ok) {
      throw new Error(`Sheet HTTP ${logbookRes.status}`);
    }

    const parsedOrders = parseLogbookCsv(await logbookRes.text());
    const parsedAccounts = usersRes.ok
      ? parseUserAccounts(await usersRes.text())
      : seed.accounts;

    return {
      orders: parsedOrders.length > 0 ? parsedOrders : seed.orders,
      accounts: parsedAccounts.length > 0 ? parsedAccounts : seed.accounts,
      syncSource: 'google-sheets-live',
      lastSyncedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      orders: seed.orders,
      accounts: seed.accounts,
      syncSource: 'sheet-snapshot',
      lastSyncedAt: new Date().toISOString(),
      warning: err instanceof Error ? err.message : 'Sync fallback to snapshot',
    };
  }
}

export function loadOverlay(): PersistedOverlay {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(STATE_FILE, 'utf8')
      ) as Partial<PersistedOverlay>;
      return {
        overrides: parsed.overrides ?? {},
        customOrders: parsed.customOrders ?? [],
        notifications: parsed.notifications ?? [],
        rules: { ...DEFAULT_RULES, ...(parsed.rules ?? {}) },
      };
    }
  } catch {
    // Fallback cleanly
  }
  return {
    overrides: {},
    customOrders: [],
    notifications: [],
    rules: { ...DEFAULT_RULES },
  };
}

export function saveOverlay(overlay: PersistedOverlay): void {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(overlay));
  } catch {
    // Ignore on read-only runtime
  }
}

export function seedInitialNotifications(
  orders: DeliveryOrder[],
  rules: WhatsAppRules
): WhatsAppNotification[] {
  return orders.slice(0, 6).map((order, idx) => {
    const msg = buildWhatsAppMessage(order, order.stage, rules.senderName);
    const phone = order.phone || `08128000010${idx}`;
    return {
      id: `wa-seed-${order.id}`,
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
}

export function applyOverlay(
  baseOrders: DeliveryOrder[],
  overlay: PersistedOverlay
): DeliveryOrder[] {
  const merged = baseOrders.map((order) => {
    const ov = overlay.overrides[order.id];
    return ov ? { ...order, ...ov } : order;
  });
  return [...overlay.customOrders, ...merged];
}

export function shouldAutoNotify(stage: DOStage, rules: WhatsAppRules): boolean {
  switch (stage) {
    case 'persiapan':
      return rules.onPersiapan;
    case 'siap_kirim':
      return rules.onSiapKirim;
    case 'dalam_pengiriman':
      return rules.onDalamPengiriman;
    case 'diterima':
      return rules.onDiterima;
  }
}

export async function dispatchWebhookIfConfigured(
  webhookUrl: string,
  notification: WhatsAppNotification
): Promise<'terkirim' | 'simulasi'> {
  const trimmed = webhookUrl.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return 'simulasi';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(trimmed, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target: notification.phone,
        message: notification.message,
        noDo: notification.noDo,
        customerName: notification.customerName,
        stage: notification.stage,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok ? 'terkirim' : 'simulasi';
  } catch {
    return 'simulasi';
  }
}

export async function pushToGasIfConfigured(payload: Record<string, unknown>): Promise<void> {
  const gasUrl = process.env.GAS_WEBAPP_URL?.trim();
  if (!gasUrl || !/^https?:\/\//i.test(gasUrl)) return;
  try {
    await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-fatal GAS bridge failure
  }
}

export async function readJsonBody<T>(req: ApiRequest): Promise<T> {
  if (req.body && typeof req.body === 'object') return req.body as T;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}
