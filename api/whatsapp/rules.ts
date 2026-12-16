import type { WhatsAppRules } from '../../src/types/delivery.js';
import {
  type ApiRequest,
  type ApiResponse,
  loadOverlay,
  readJsonBody,
  saveOverlay,
  sendJson,
} from '../_runtime.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'PUT') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    const overlay = loadOverlay();
    const body = await readJsonBody<Partial<WhatsAppRules>>(req);
    overlay.rules = { ...overlay.rules, ...body };
    saveOverlay(overlay);
    sendJson(res, 200, { rules: overlay.rules });
  } catch (err) {
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan WhatsApp.',
    });
  }
}
