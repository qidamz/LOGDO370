import {
  type ApiRequest,
  type ApiResponse,
  fetchLiveSheetSnapshot,
  loadSeed,
  readJsonBody,
  sendJson,
} from '../_runtime.js';

const CLIENT_USERNAME = 'SMT';
const CLIENT_PASS = 'J370';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  try {
    const { mode, name, pin } = await readJsonBody<{
      mode?: 'operator' | 'client';
      name?: string;
      pin?: string;
    }>(req);

    const cleanName = String(name ?? '').trim();
    const cleanPin = String(pin ?? '').trim();

    if (mode === 'client' || cleanName.toUpperCase() === CLIENT_USERNAME) {
      if (
        cleanName.toUpperCase() === CLIENT_USERNAME &&
        cleanPin.toUpperCase() === CLIENT_PASS
      ) {
        sendJson(res, 200, {
          ok: true,
          role: 'client',
          account: {
            name: 'SMT',
            role: 'Client Tracking Monitor',
          },
        });
        return;
      }
      sendJson(res, 401, {
        ok: false,
        error: 'Username atau password Client tidak valid (default: SMT / J370).',
      });
      return;
    }

    let accounts = loadSeed().accounts;
    try {
      const live = await fetchLiveSheetSnapshot({ cacheMs: 15_000 });
      if (live.accounts.length > 0) accounts = live.accounts;
    } catch {
      // Fall back cleanly to seed USER_AKUN accounts
    }

    const found = accounts.find(
      (a) =>
        a.name.toUpperCase() === cleanName.toUpperCase() &&
        a.pin === cleanPin
    );
    if (!found) {
      sendJson(res, 401, {
        ok: false,
        error: 'Nama atau PIN operator tidak sesuai dengan sheet USER_AKUN.',
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      role: 'operator',
      account: { name: found.name, role: found.role },
    });
  } catch (err) {
    sendJson(res, 400, {
      ok: false,
      error: err instanceof Error ? err.message : 'Permintaan verifikasi tidak valid.',
    });
  }
}
