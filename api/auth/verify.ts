import {
  type ApiRequest,
  type ApiResponse,
  fetchLiveSheetSnapshot,
  readJsonBody,
} from '../_runtime';

const CLIENT_USERNAME = 'SMT';
const CLIENT_PASS = 'J370';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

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
      res.status(200).json({
        ok: true,
        role: 'client',
        account: {
          name: 'SMT',
          role: 'Client Tracking Monitor',
        },
      });
      return;
    }
    res.status(401).json({
      ok: false,
      error: 'Username atau password Client tidak valid (default: SMT / J370).',
    });
    return;
  }

  const live = await fetchLiveSheetSnapshot({ cacheMs: 15_000 });
  const found = live.accounts.find(
    (a) =>
      a.name.toUpperCase() === cleanName.toUpperCase() &&
      a.pin === cleanPin
  );
  if (!found) {
    res.status(401).json({
      ok: false,
      error: 'Nama atau PIN operator tidak sesuai dengan sheet USER_AKUN.',
    });
    return;
  }

  res.status(200).json({
    ok: true,
    role: 'operator',
    account: { name: found.name, role: found.role },
  });
}
