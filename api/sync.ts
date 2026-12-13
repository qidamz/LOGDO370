import { parseLogbookCsv, parseUserAccounts } from '../src/utils/sheetParser';
import {
  type ApiRequest,
  type ApiResponse,
  LOGBOOK_GID,
  SHEET_ID,
  USER_AKUN_GID,
  applyOverlay,
  loadOverlay,
  loadSeed,
} from './_runtime';

export default async function handler(_req: ApiRequest, res: ApiResponse) {
  const seed = loadSeed();
  const overlay = loadOverlay();
  let orders = seed.orders;
  let accounts = seed.accounts;
  let syncSource: 'google-sheets-live' | 'sheet-snapshot' = 'sheet-snapshot';
  let warning: string | undefined;

  try {
    const [logbookRes, usersRes] = await Promise.all([
      fetch(
        `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${LOGBOOK_GID}`
      ),
      fetch(
        `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${USER_AKUN_GID}`
      ),
    ]);

    if (!logbookRes.ok) {
      throw new Error(`Sheet HTTP ${logbookRes.status}`);
    }

    const parsedOrders = parseLogbookCsv(await logbookRes.text());
    if (parsedOrders.length > 0) {
      orders = parsedOrders;
    }

    if (usersRes.ok) {
      const parsedUsers = parseUserAccounts(await usersRes.text());
      if (parsedUsers.length > 0) {
        accounts = parsedUsers;
      }
    }

    syncSource = 'google-sheets-live';
  } catch (err) {
    warning = err instanceof Error ? err.message : 'Sync fallback to snapshot';
  }

  res.status(200).json({
    orders: applyOverlay(orders, overlay),
    accounts: accounts.map((a) => ({ name: a.name, role: a.role })),
    lastSyncedAt: new Date().toISOString(),
    syncSource,
    warning,
  });
}
