import {
  type ApiRequest,
  type ApiResponse,
  applyOverlay,
  loadOverlay,
  loadSeed,
  saveOverlay,
  seedInitialNotifications,
} from './_runtime';

export default async function handler(_req: ApiRequest, res: ApiResponse) {
  const seed = loadSeed();
  const overlay = loadOverlay();
  if (overlay.notifications.length === 0) {
    overlay.notifications = seedInitialNotifications(seed.orders, overlay.rules);
    saveOverlay(overlay);
  }
  res.status(200).json({
    orders: applyOverlay(seed.orders, overlay),
    accounts: seed.accounts.map((a) => ({ name: a.name, role: a.role })),
    notifications: overlay.notifications,
    rules: overlay.rules,
    lastSyncedAt: new Date().toISOString(),
    syncSource: 'sheet-snapshot',
  });
}
