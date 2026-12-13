import type { WhatsAppRules } from '../../src/types/delivery';
import {
  type ApiRequest,
  type ApiResponse,
  loadOverlay,
  readJsonBody,
  saveOverlay,
} from '../_runtime';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'PUT') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const overlay = loadOverlay();
  const body = await readJsonBody<Partial<WhatsAppRules>>(req);
  overlay.rules = { ...overlay.rules, ...body };
  saveOverlay(overlay);
  res.status(200).json({ rules: overlay.rules });
}
