import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { SHEET_SEED } from '../src/data/sheetSeed.js';
import type {
  DOStage,
  DeliveryOrder,
  OperatorAccount,
  SheetTabInfo,
  WhatsAppNotification,
  WhatsAppRules,
} from '../src/types/delivery.js';
import {
  LOGBOOK_GID,
  SHEET_ID,
  USER_AKUN_GID,
  buildGoogleSheetCsvUrl,
  buildGoogleSheetHtmlViewUrl,
  buildWaMeUrl,
  buildWhatsAppMessage,
  isExcludedMetaSheet,
  isUserAccountTab,
  isWaOutboxTab,
  parseCsvRows,
  parseHtmlViewSheetTabs,
  parseLogbookCsv,
  parseLogbookRowsWithMeta,
  parseSheetTabDate,
  parseUserAccountRows,
  parseUserAccounts,
  parseWaOutboxRows,
} from '../src/utils/sheetParser.js';
import {
  getOperationalDateTabs,
  selectPreferredLogbookTab,
} from '../src/services/googleSheetsApi.js';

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

export interface LiveSheetSnapshot {
  spreadsheetId: string;
  spreadsheetTitle: string;
  tabs: SheetTabInfo[];
  activeTabTitle: string;
  orders: DeliveryOrder[];
  accounts: OperatorAccount[];
  outboxNotifications: WhatsAppNotification[];
  syncSource: 'google-sheets-live' | 'sheet-snapshot';
  lastSyncedAt: string;
  warning?: string;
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

const LOCAL_DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = fs.existsSync(LOCAL_DATA_DIR) || process.env.NODE_ENV !== 'production'
  ? path.join(LOCAL_DATA_DIR, 'monitor_state.json')
  : path.join('/tmp', 'cilegon_do_monitor_state.json');

let cachedSnapshot: { data: LiveSheetSnapshot; fetchedAt: number } | null = null;
let inflightSnapshot: Promise<LiveSheetSnapshot> | null = null;

export function loadSeed(): { orders: DeliveryOrder[]; accounts: OperatorAccount[] } {
  try {
    return {
      orders: parseLogbookCsv(SHEET_SEED.logbookCsv, '2026-12-01', {
        tabTitle: '01.12.26',
        gid: LOGBOOK_GID,
      }),
      accounts: parseUserAccounts(SHEET_SEED.usersCsv),
    };
  } catch {
    return { orders: [], accounts: [] };
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 5000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Sheet HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBufferWithTimeout(url: string, timeoutMs = 6000): Promise<Buffer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Sheet XLSX HTTP ${res.status}`);
    }
    return Buffer.from(await res.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

function buildGoogleSheetXlsxUrl(spreadsheetId: string, bust: number): string {
  return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/export?format=xlsx&_t=${bust}`;
}

export async function fetchLiveSheetSnapshot(options?: {
  spreadsheetId?: string;
  preferredTab?: string | null;
  cacheMs?: number;
}): Promise<LiveSheetSnapshot> {
  const spreadsheetId = options?.spreadsheetId || SHEET_ID;
  const cacheMs = options?.cacheMs ?? 8000;
  const now = Date.now();

  if (
    cacheMs > 0 &&
    cachedSnapshot &&
    cachedSnapshot.data.spreadsheetId === spreadsheetId &&
    now - cachedSnapshot.fetchedAt < cacheMs
  ) {
    if (
      options?.preferredTab &&
      cachedSnapshot.data.tabs.some((t) => t.title === options.preferredTab)
    ) {
      return {
        ...cachedSnapshot.data,
        activeTabTitle: options.preferredTab,
      };
    }
    return cachedSnapshot.data;
  }

  if (inflightSnapshot && cacheMs > 0) {
    return inflightSnapshot;
  }

  const run = async (): Promise<LiveSheetSnapshot> => {
    const seed = loadSeed();
    const bust = Date.now();
    try {
      // Fetch full XLSX workbook (all tabs in 1 HTTP call!) + htmlview tab metadata concurrently
      const [xlsxRes, htmlRes] = await Promise.allSettled([
        fetchBufferWithTimeout(buildGoogleSheetXlsxUrl(spreadsheetId, bust), 6500),
        fetchTextWithTimeout(buildGoogleSheetHtmlViewUrl(spreadsheetId, bust), 4500),
      ]);

      const html = htmlRes.status === 'fulfilled' ? htmlRes.value : '';
      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      const spreadsheetTitle = titleMatch?.[1]
        ? titleMatch[1].replace(/\s*-\s*Google Sheets\s*$/i, '').trim()
        : 'Logbook Delivery Order Informa Cilegon';

      const discoveredTabs = html ? parseHtmlViewSheetTabs(html) : [];
      const gidByTitle = new Map(discoveredTabs.map((t) => [t.title, t.sheetId]));

      if (xlsxRes.status === 'fulfilled' && xlsxRes.value.length > 0) {
        const wb = XLSX.read(xlsxRes.value, { type: 'buffer' });
        let parsedAccounts: OperatorAccount[] = seed.accounts;
        let outboxNotifications: WhatsAppNotification[] = [];
        const allOrders: DeliveryOrder[] = [];
        const nonEmptyTabTitles = new Set<string>();
        const workbookTabs: SheetTabInfo[] = [];

        wb.SheetNames.forEach((name, idx) => {
          const ws = wb.Sheets[name];
          if (!ws) return;
          const rows = XLSX.utils
            .sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: '' })
            .map((row) => (Array.isArray(row) ? row.map((c) => String(c ?? '')) : []));

          if (isUserAccountTab(name)) {
            const acc = parseUserAccountRows(rows);
            if (acc.length > 0) parsedAccounts = acc;
            return;
          }
          if (isWaOutboxTab(name)) {
            outboxNotifications = parseWaOutboxRows(rows);
            return;
          }
          if (isExcludedMetaSheet(name)) {
            return;
          }

          const gidNum = gidByTitle.get(name) ?? idx + 1;
          workbookTabs.push({ sheetId: gidNum, title: name });

          const period = parseSheetTabDate(name);
          const { orders } = parseLogbookRowsWithMeta(
            rows,
            period?.isoDate ?? '2026-12-01',
            { tabTitle: name, gid: String(gidNum) }
          );
          if (orders.length > 0) {
            nonEmptyTabTitles.add(name);
            allOrders.push(...orders);
          }
        });

        const dateTabItems = getOperationalDateTabs(workbookTabs);
        const operationalTabs =
          dateTabItems.length > 0 ? dateTabItems.map((d) => d.tab) : workbookTabs;

        const preferred =
          selectPreferredLogbookTab(
            operationalTabs.filter((t) => nonEmptyTabTitles.has(t.title)),
            options?.preferredTab ?? null
          ) ?? selectPreferredLogbookTab(operationalTabs, options?.preferredTab ?? null);

        const snapshot: LiveSheetSnapshot = {
          spreadsheetId,
          spreadsheetTitle,
          tabs: operationalTabs,
          activeTabTitle: preferred?.title ?? operationalTabs[0]?.title ?? '01.12.26',
          orders: allOrders.length > 0 ? allOrders : seed.orders,
          accounts: parsedAccounts.length > 0 ? parsedAccounts : seed.accounts,
          outboxNotifications,
          syncSource: allOrders.length > 0 ? 'google-sheets-live' : 'sheet-snapshot',
          lastSyncedAt: new Date().toISOString(),
        };

        cachedSnapshot = { data: snapshot, fetchedAt: Date.now() };
        return snapshot;
      }

      if (!html) {
        throw new Error('Tidak dapat mengunduh spreadsheet live (XLSX/HTML timeout).');
      }

      // Secondary CSV path if XLSX failed while htmlview succeeded
      const userTab = discoveredTabs.find((t) => isUserAccountTab(t.title));
      const outboxTab = discoveredTabs.find((t) => isWaOutboxTab(t.title));
      const dateTabItems = getOperationalDateTabs(discoveredTabs);
      const operationalTabs: SheetTabInfo[] =
        dateTabItems.length > 0
          ? dateTabItems.map((d) => d.tab)
          : discoveredTabs.filter((t) => !isExcludedMetaSheet(t.title));

      const tabsToFetch =
        operationalTabs.length > 0
          ? operationalTabs
          : [{ sheetId: Number.parseInt(LOGBOOK_GID, 10), title: 'LOGBOOK_DATA' }];

      const [usersResult, outboxResult, tabResults] = await Promise.all([
        fetchTextWithTimeout(
          buildGoogleSheetCsvUrl(
            String(userTab?.sheetId ?? USER_AKUN_GID),
            bust,
            spreadsheetId
          ),
          4500
        ).then(
          (value) => ({ ok: true as const, value }),
          () => ({ ok: false as const, value: '' })
        ),
        outboxTab
          ? fetchTextWithTimeout(
              buildGoogleSheetCsvUrl(String(outboxTab.sheetId), bust, spreadsheetId),
              4500
            ).then(
              (value) => ({ ok: true as const, value }),
              () => ({ ok: false as const, value: '' })
            )
          : Promise.resolve({ ok: false as const, value: '' }),
        Promise.allSettled(
          tabsToFetch.slice(0, 10).map(async (tab) => {
            const csv = await fetchTextWithTimeout(
              buildGoogleSheetCsvUrl(String(tab.sheetId), bust, spreadsheetId),
              4500
            );
            const period = parseSheetTabDate(tab.title);
            const orders = parseLogbookCsv(csv, period?.isoDate ?? '2026-12-01', {
              tabTitle: tab.title,
              gid: String(tab.sheetId),
            });
            return { tab, orders };
          })
        ),
      ]);

      const parsedAccounts = usersResult.ok
        ? parseUserAccounts(usersResult.value)
        : seed.accounts;
      const outboxNotifications =
        outboxResult.ok && outboxResult.value.trim()
          ? parseWaOutboxRows(parseCsvRows(outboxResult.value))
          : [];

      const allOrders: DeliveryOrder[] = [];
      const nonEmptyTabTitles = new Set<string>();
      for (const res of tabResults) {
        if (res.status === 'fulfilled' && res.value.orders.length > 0) {
          nonEmptyTabTitles.add(res.value.tab.title);
          allOrders.push(...res.value.orders);
        }
      }

      const preferred =
        selectPreferredLogbookTab(
          tabsToFetch.filter((t) => nonEmptyTabTitles.has(t.title)),
          options?.preferredTab ?? null
        ) ?? selectPreferredLogbookTab(tabsToFetch, options?.preferredTab ?? null);

      const snapshot: LiveSheetSnapshot = {
        spreadsheetId,
        spreadsheetTitle,
        tabs: operationalTabs,
        activeTabTitle: preferred?.title ?? operationalTabs[0]?.title ?? '01.12.26',
        orders: allOrders.length > 0 ? allOrders : seed.orders,
        accounts: parsedAccounts.length > 0 ? parsedAccounts : seed.accounts,
        outboxNotifications,
        syncSource: allOrders.length > 0 ? 'google-sheets-live' : 'sheet-snapshot',
        lastSyncedAt: new Date().toISOString(),
      };

      cachedSnapshot = { data: snapshot, fetchedAt: Date.now() };
      return snapshot;
    } catch (err) {
      if (cachedSnapshot) {
        return {
          ...cachedSnapshot.data,
          warning: err instanceof Error ? err.message : 'Menggunakan cache live sheet terakhir',
        };
      }
      return {
        spreadsheetId,
        spreadsheetTitle: 'Logbook Delivery Order Informa Cilegon',
        tabs: [{ sheetId: Number.parseInt(LOGBOOK_GID, 10), title: '01.12.26' }],
        activeTabTitle: '01.12.26',
        orders: seed.orders,
        accounts: seed.accounts,
        outboxNotifications: [],
        syncSource: 'sheet-snapshot',
        lastSyncedAt: new Date().toISOString(),
        warning: err instanceof Error ? err.message : 'Sync fallback to snapshot',
      };
    } finally {
      inflightSnapshot = null;
    }
  };

  inflightSnapshot = run();
  return inflightSnapshot;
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
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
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

export function getQueryParam(req: ApiRequest, key: string): string | undefined {
  const fromQuery = req.query?.[key];
  if (Array.isArray(fromQuery)) return fromQuery[0];
  if (typeof fromQuery === 'string') return fromQuery;
  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      return parsed.searchParams.get(key) ?? undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function sendJson(res: ApiResponse, statusCode: number, payload: unknown): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(payload);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export async function readJsonBody<T>(req: ApiRequest): Promise<T> {
  if (req.body && typeof req.body === 'object') return req.body as T;
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as T;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}
