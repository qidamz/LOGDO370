import type { DeliveryOrder, WhatsAppNotification } from '../../src/types/delivery';
import {
  STAGE_LABELS,
  buildWaMeUrl,
  buildWhatsAppMessage,
} from '../../src/utils/sheetParser';
import {
  type ApiRequest,
  type ApiResponse,
  applyOverlay,
  dispatchWebhookIfConfigured,
  fetchLiveSheetSnapshot,
  loadOverlay,
  pushToGasIfConfigured,
  readJsonBody,
  saveOverlay,
  shouldAutoNotify,
} from '../_runtime';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'PATCH') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawId = req.query?.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId ?? '';
  const body = await readJsonBody<
    Partial<DeliveryOrder> & {
      operatorName?: string;
      note?: string;
      triggerWhatsapp?: boolean;
    }
  >(req);

  const live = await fetchLiveSheetSnapshot({ cacheMs: 15_000 });
  const overlay = loadOverlay();
  const allOrders = applyOverlay(live.orders, overlay);
  const existing = allOrders.find((o) => o.id === id);

  if (!existing) {
    res.status(404).json({ error: 'Delivery Order tidak ditemukan' });
    return;
  }

  const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const nextStage = body.stage ?? existing.stage;
  const stageChanged = nextStage !== existing.stage;

  const updatedTimeline = [...existing.timeline];
  if (stageChanged) {
    updatedTimeline.push({
      stage: nextStage,
      label: STAGE_LABELS[nextStage],
      timestamp: nowStamp,
      operator: body.operatorName || 'Operator Store',
      note: body.note || `Update status ke ${STAGE_LABELS[nextStage]}`,
    });
  }

  const updatedOrder: DeliveryOrder = {
    ...existing,
    stage: nextStage,
    rawStatus:
      body.rawStatus ??
      (stageChanged ? STAGE_LABELS[nextStage] : existing.rawStatus),
    noRt: body.noRt !== undefined ? body.noRt : existing.noRt,
    phone: body.phone !== undefined ? body.phone : existing.phone,
    koli: body.koli !== undefined ? body.koli : existing.koli,
    fleetType: body.fleetType ?? existing.fleetType,
    updatedAt: new Date().toISOString(),
    timeline: updatedTimeline,
  };

  const customIdx = overlay.customOrders.findIndex((o) => o.id === id);
  if (customIdx >= 0) {
    overlay.customOrders[customIdx] = updatedOrder;
  } else {
    overlay.overrides[id] = {
      stage: updatedOrder.stage,
      rawStatus: updatedOrder.rawStatus,
      noRt: updatedOrder.noRt,
      phone: updatedOrder.phone,
      koli: updatedOrder.koli,
      fleetType: updatedOrder.fleetType,
      timeline: updatedOrder.timeline,
      updatedAt: updatedOrder.updatedAt,
    };
  }

  let createdNotification: WhatsAppNotification | null = null;
  const wantsNotify =
    body.triggerWhatsapp !== false &&
    stageChanged &&
    shouldAutoNotify(nextStage, overlay.rules);

  if (wantsNotify) {
    const msg = buildWhatsAppMessage(updatedOrder, nextStage, overlay.rules.senderName);
    const waTarget = updatedOrder.phone || '';
    const notif: WhatsAppNotification = {
      id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      doId: updatedOrder.id,
      noDo: updatedOrder.noDo,
      customerName: updatedOrder.customerName,
      phone: waTarget || 'Belum diisi (Link wa.me)',
      stage: nextStage,
      message: msg,
      channel: overlay.rules.webhookUrl ? 'webhook' : 'auto-rule',
      status: 'terkirim',
      createdAt: nowStamp,
      waUrl: buildWaMeUrl(waTarget, msg),
    };
    if (overlay.rules.webhookUrl && waTarget) {
      notif.status = await dispatchWebhookIfConfigured(overlay.rules.webhookUrl, notif);
    }
    overlay.notifications = [notif, ...overlay.notifications].slice(0, 80);
    createdNotification = notif;
  }

  saveOverlay(overlay);
  await pushToGasIfConfigured({
    action: 'updateStatus',
    sheetTabTitle: updatedOrder.sheetTabTitle,
    noDo: updatedOrder.noDo,
    noRt: updatedOrder.noRt,
    rawStatus: updatedOrder.rawStatus,
    phone: updatedOrder.phone,
    operatorName: body.operatorName,
  });

  res.status(200).json({ order: updatedOrder, notification: createdNotification });
}
