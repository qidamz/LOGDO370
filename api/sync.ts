import {
  type ApiRequest,
  type ApiResponse,
  LOGBOOK_GID,
  SHEET_ID,
  applyOverlay,
  fetchLiveSheetSnapshot,
  getQueryParam,
  loadOverlay,
  loadSeed,
  sendJson,
} from './_runtime.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  try {
    const tabParam = getQueryParam(req, 'tab');
    const sheetParam = getQueryParam(req, 'sheetId');

    const live = await fetchLiveSheetSnapshot({
      spreadsheetId: sheetParam || undefined,
      preferredTab: tabParam || null,
      cacheMs: 0,
    });
    const overlay = loadOverlay();

    sendJson(res, 200, {
      spreadsheetId: live.spreadsheetId,
      spreadsheetTitle: live.spreadsheetTitle,
      tabs: live.tabs,
      activeTabTitle: live.activeTabTitle,
      orders: applyOverlay(live.orders, overlay),
      accounts: live.accounts.map((a) => ({ name: a.name, role: a.role })),
      notifications: [
        ...overlay.notifications,
        ...live.outboxNotifications.filter(
          (o) => !overlay.notifications.some((n) => n.id === o.id)
        ),
      ].slice(0, 80),
      lastSyncedAt: live.lastSyncedAt,
      syncSource: live.syncSource,
      warning: live.warning,
    });
  } catch (err) {
    const seed = loadSeed();
    const overlay = loadOverlay();
    sendJson(res, 200, {
      spreadsheetId: SHEET_ID,
      spreadsheetTitle: 'Logbook Delivery Order Informa Cilegon',
      tabs: [{ sheetId: Number.parseInt(LOGBOOK_GID, 10), title: '01.12.26' }],
      activeTabTitle: '01.12.26',
      orders: applyOverlay(seed.orders, overlay),
      accounts: seed.accounts.map((a) => ({ name: a.name, role: a.role })),
      notifications: overlay.notifications.slice(0, 80),
      lastSyncedAt: new Date().toISOString(),
      syncSource: 'sheet-snapshot',
      warning:
        err instanceof Error
          ? `Fallback snapshot sync: ${err.message}`
          : 'Fallback snapshot sync digunakan.',
    });
  }
}
