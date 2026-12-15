import {
  type ApiRequest,
  type ApiResponse,
  applyOverlay,
  fetchLiveSheetSnapshot,
  loadOverlay,
} from './_runtime';

export default async function handler(_req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const live = await fetchLiveSheetSnapshot();
  const overlay = loadOverlay();

  res.status(200).json({
    orders: applyOverlay(live.orders, overlay),
    accounts: live.accounts.map((a) => ({ name: a.name, role: a.role })),
    lastSyncedAt: live.lastSyncedAt,
    syncSource: live.syncSource,
    warning: live.warning,
  });
}
