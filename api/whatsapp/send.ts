import type { WhatsAppNotification } from '../../src/types/delivery.js';
import { buildWaMeUrl, buildWhatsAppMessage } from '../../src/utils/sheetParser.js';
import {
  type ApiRequest,
  type ApiResponse,
  applyOverlay,
  dispatchWebhookIfConfigured,
  fetchLiveSheetSnapshot,
  loadOverlay,
  readJsonBody,
  saveOverlay,
  sendJson,
} from '../_runtime.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const { doId, phone, customMessage } = await readJsonBody<{
      doId: string;
      phone?: string;
      customMessage?: string;
    }>(req);

    const live = await fetchLiveSheetSnapshot({ cacheMs: 15_000 });
    const overlay = loadOverlay();
    const order = applyOverlay(live.orders, overlay).find((o) => o.id === doId);
    if (!order) {
      sendJson(res, 404, { error: 'DO tidak ditemukan' });
      return;
    }

    const targetPhone = phone?.trim() || order.phone || '';
    if (phone?.trim()) {
      if (overlay.customOrders.some((o) => o.id === order.id)) {
        const idx = overlay.customOrders.findIndex((o) => o.id === order.id);
        overlay.customOrders[idx] = { ...order, phone: targetPhone };
      } else {
        overlay.overrides[order.id] = {
          ...(overlay.overrides[order.id] ?? {}),
          phone: targetPhone,
        };
      }
    }

    const message =
      customMessage?.trim() ||
      buildWhatsAppMessage(order, order.stage, overlay.rules.senderName);
    const notif: WhatsAppNotification = {
      id: `wa-manual-${Date.now()}`,
      doId: order.id,
      noDo: order.noDo,
      customerName: order.customerName,
      phone: targetPhone || 'Belum diisi (Link wa.me)',
      stage: order.stage,
      message,
      channel: overlay.rules.webhookUrl ? 'webhook' : 'manual',
      status: 'terkirim',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      waUrl: buildWaMeUrl(targetPhone, message),
    };

    if (overlay.rules.webhookUrl && targetPhone) {
      notif.status = await dispatchWebhookIfConfigured(overlay.rules.webhookUrl, notif);
    }

    overlay.notifications = [notif, ...overlay.notifications].slice(0, 80);
    saveOverlay(overlay);
    sendJson(res, 200, { notification: notif });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Gagal mengirim notifikasi WhatsApp.',
    });
  }
}
