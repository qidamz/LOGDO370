import type { DOStage, WhatsAppNotification } from '../../src/types/delivery';
import {
  STAGE_LABELS,
  buildWaMeUrl,
  buildWhatsAppMessage,
  parseLogbookCsv,
  parseSheetTabDate,
} from '../../src/utils/sheetParser';
import {
  type ApiRequest,
  type ApiResponse,
  applyOverlay,
  fetchLiveSheetSnapshot,
  loadOverlay,
  pushToGasIfConfigured,
  readJsonBody,
  saveOverlay,
  shouldAutoNotify,
} from '../_runtime';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = await readJsonBody<{
    noDo: string;
    noReceipt?: string;
    customerName: string;
    address: string;
    koli?: number;
    smtName?: string;
    deliveryDate?: string;
    noRt?: string;
    phone?: string;
    stage?: DOStage;
    sheetTabTitle?: string;
  }>(req);

  if (!body.noDo?.trim() || !body.customerName?.trim() || !body.address?.trim()) {
    res.status(400).json({ error: 'Nomor DO, Nama Customer, dan Alamat wajib diisi.' });
    return;
  }

  const live = await fetchLiveSheetSnapshot({ cacheMs: 15_000 });
  const overlay = loadOverlay();

  const targetTab = body.sheetTabTitle || live.activeTabTitle;
  const tabPeriod = parseSheetTabDate(targetTab);
  const deliveryDate = body.deliveryDate || tabPeriod?.isoDate || '2026-12-01';

  const csvLine = `0,"${body.noDo.replace(/"/g, '""')}","${(body.noReceipt ?? '').replace(/"/g, '""')}","${body.customerName.replace(/"/g, '""')}","${body.address.replace(/"/g, '""')}",${body.koli ?? 1},"${(body.smtName ?? 'Tim Store Cilegon').replace(/"/g, '""')}",${deliveryDate},"${(body.noRt ?? '').replace(/"/g, '""')}","${STAGE_LABELS[body.stage ?? 'persiapan']}"`;
  const parsed = parseLogbookCsv(
    `NO,NOMOR DO,NOMOR RECEIPT,NAMA CUSTOMER,ALAMAT CUSTOMER,KOLI,NAMA SMT,TANGGAL PENGIRIMAN,NOMOR REQUEST TRANSPORT,KETERANGAN STATUS PENGIRIMAN\n${csvLine}`,
    deliveryDate,
    { tabTitle: targetTab }
  );
  const newOrder = parsed[0];
  if (!newOrder) {
    res.status(400).json({ error: 'Format DO tidak valid.' });
    return;
  }

  newOrder.id = `do-custom-${Date.now()}`;
  newOrder.no = applyOverlay(live.orders, overlay).length + 1;
  newOrder.phone = body.phone?.trim() ?? '';
  newOrder.sheetTabTitle = targetTab;
  if (body.stage) newOrder.stage = body.stage;

  overlay.customOrders = [newOrder, ...overlay.customOrders];

  let notification: WhatsAppNotification | null = null;
  if (shouldAutoNotify(newOrder.stage, overlay.rules)) {
    const msg = buildWhatsAppMessage(newOrder, newOrder.stage, overlay.rules.senderName);
    notification = {
      id: `wa-${Date.now()}`,
      doId: newOrder.id,
      noDo: newOrder.noDo,
      customerName: newOrder.customerName,
      phone: newOrder.phone || 'Belum diisi (Link wa.me)',
      stage: newOrder.stage,
      message: msg,
      channel: 'auto-rule',
      status: 'terkirim',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      waUrl: buildWaMeUrl(newOrder.phone, msg),
    };
    overlay.notifications = [notification, ...overlay.notifications].slice(0, 80);
  }

  saveOverlay(overlay);
  await pushToGasIfConfigured({
    action: 'createOrder',
    sheetTabTitle: targetTab,
    noDo: newOrder.noDo,
    noReceipt: newOrder.noReceipt,
    customerName: newOrder.customerName,
    address: newOrder.address,
    koli: newOrder.koli,
    smtName: newOrder.smtName,
    deliveryDate: newOrder.deliveryDate,
    noRt: newOrder.noRt,
    rawStatus: newOrder.rawStatus,
  });

  res.status(201).json({ order: newOrder, notification });
}
