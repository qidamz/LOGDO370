import {
  type ApiRequest,
  type ApiResponse,
  applyOverlay,
  fetchLiveSheetSnapshot,
  loadOverlay,
  saveOverlay,
  seedInitialNotifications,
} from './_runtime';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const tabParam = Array.isArray(req.query?.tab) ? req.query?.tab[0] : req.query?.tab;
  const sheetParam = Array.isArray(req.query?.sheetId)
    ? req.query?.sheetId[0]
    : req.query?.sheetId;

  const live = await fetchLiveSheetSnapshot({
    spreadsheetId: sheetParam || undefined,
    preferredTab: tabParam || null,
    cacheMs: 8000,
  });
  const overlay = loadOverlay();
  if (overlay.notifications.length === 0 && live.outboxNotifications.length === 0) {
    overlay.notifications = seedInitialNotifications(live.orders, overlay.rules);
    saveOverlay(overlay);
  }

  const mergedNotifications = [
    ...overlay.notifications,
    ...live.outboxNotifications.filter(
      (o) => !overlay.notifications.some((n) => n.id === o.id)
    ),
  ].slice(0, 80);

  res.status(200).json({
    spreadsheetId: live.spreadsheetId,
    spreadsheetTitle: live.spreadsheetTitle,
    tabs: live.tabs,
    activeTabTitle: live.activeTabTitle,
    orders: applyOverlay(live.orders, overlay),
    accounts: live.accounts.map((a) => ({ name: a.name, role: a.role })),
    notifications: mergedNotifications,
    rules: overlay.rules,
    lastSyncedAt: live.lastSyncedAt,
    syncSource: live.syncSource,
    warning: live.warning,
  });
}
