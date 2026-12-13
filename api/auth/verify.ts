import {
  type ApiRequest,
  type ApiResponse,
  loadSeed,
  readJsonBody,
} from '../_runtime';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const { name, pin } = await readJsonBody<{ name?: string; pin?: string }>(req);
  const { accounts } = loadSeed();
  const found = accounts.find(
    (a) =>
      a.name.toUpperCase() === String(name ?? '').trim().toUpperCase() &&
      a.pin === String(pin ?? '').trim()
  );
  if (!found) {
    res.status(401).json({
      ok: false,
      error: 'PIN operator tidak sesuai dengan USER_AKUN.',
    });
    return;
  }
  res.status(200).json({
    ok: true,
    account: { name: found.name, role: found.role },
  });
}
