import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  DOStage,
  DeliveryOrder,
  OperatorAccount,
  WhatsAppNotification,
  WhatsAppRules,
} from './src/types/delivery';
import {
  LOGBOOK_GID,
  SHEET_ID,
  STAGE_LABELS,
  USER_AKUN_GID,
  buildGoogleSheetCsvUrl,
  buildWaMeUrl,
  buildWhatsAppMessage,
  parseLogbookCsv,
  parseUserAccounts,
} from './src/utils/sheetParser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface PersistedOverlay {
  overrides: Record<
    string,
    Partial<Pick<DeliveryOrder, 'stage' | 'rawStatus' | 'noRt' | 'phone' | 'koli' | 'fleetType' | 'timeline' | 'updatedAt'>>
  >;
  customOrders: DeliveryOrder[];
  notifications: WhatsAppNotification[];
  rules: WhatsAppRules;
}

const DEFAULT_RULES: WhatsAppRules = {
  onPersiapan: true,
  onSiapKirim: true,
  onDalamPengiriman: true,
  onDiterima: true,
  webhookUrl: '',
  senderName: 'Informa Cilegon Center Mall',
  autoOpenWa: false,
};

const DATA_DIR = path.resolve(__dirname, '.data');
const STATE_FILE = path.join(DATA_DIR, 'monitor_state.json');

function loadSeedData(): { orders: DeliveryOrder[]; accounts: OperatorAccount[] } {
  const seedPath = path.resolve(__dirname, 'src/data/sheetSeed.json');
  const raw = fs.readFileSync(seedPath, 'utf8');
  const parsed = JSON.parse(raw) as { logbookCsv: string; usersCsv: string };
  return {
    orders: parseLogbookCsv(parsed.logbookCsv),
    accounts: parseUserAccounts(parsed.usersCsv),
  };
}

function loadOverlay(): PersistedOverlay {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<PersistedOverlay>;
      return {
        overrides: parsed.overrides ?? {},
        customOrders: parsed.customOrders ?? [],
        notifications: parsed.notifications ?? [],
        rules: { ...DEFAULT_RULES, ...(parsed.rules ?? {}) },
      };
    }
  } catch {
    // Fallback cleanly to defaults
  }
  return {
    overrides: {},
    customOrders: [],
    notifications: [],
    rules: { ...DEFAULT_RULES },
  };
}

function saveOverlay(overlay: PersistedOverlay) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(overlay, null, 2));
  } catch {
    // Ignore write failure on read-only filesystem
  }
}

function seedInitialNotifications(
  orders: DeliveryOrder[],
  rules: WhatsAppRules
): WhatsAppNotification[] {
  const samples = orders.slice(0, 6);
  return samples.map((order, idx) => {
    const msg = buildWhatsAppMessage(order, order.stage, rules.senderName);
    const phone = order.phone || '08128000010' + idx;
    return {
      id: `wa-seed-${order.id}`,
      doId: order.id,
      noDo: order.noDo,
      customerName: order.customerName,
      phone,
      stage: order.stage,
      message: msg,
      channel: 'auto-rule',
      status: 'terkirim',
      createdAt: `${order.deliveryDate} 10:${String(10 + idx * 7).padStart(2, '0')}`,
      waUrl: buildWaMeUrl(phone, msg),
    };
  });
}

function applyOverlay(
  baseOrders: DeliveryOrder[],
  overlay: PersistedOverlay
): DeliveryOrder[] {
  const merged = baseOrders.map((order) => {
    const ov = overlay.overrides[order.id];
    if (!ov) return order;
    return { ...order, ...ov };
  });
  return [...overlay.customOrders, ...merged];
}

function shouldAutoNotify(stage: DOStage, rules: WhatsAppRules): boolean {
  switch (stage) {
    case 'persiapan':
      return rules.onPersiapan;
    case 'siap_kirim':
      return rules.onSiapKirim;
    case 'dalam_pengiriman':
      return rules.onDalamPengiriman;
    case 'diterima':
      return rules.onDiterima;
  }
}

async function dispatchWebhookIfConfigured(
  webhookUrl: string,
  notification: WhatsAppNotification
): Promise<'terkirim' | 'simulasi'> {
  const trimmed = webhookUrl.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
    return 'simulasi';
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(trimmed, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        target: notification.phone,
        message: notification.message,
        noDo: notification.noDo,
        customerName: notification.customerName,
        stage: notification.stage,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok ? 'terkirim' : 'simulasi';
  } catch {
    return 'simulasi';
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const seed = loadSeedData();
  let baseOrders = seed.orders;
  let accounts = seed.accounts;
  const overlay = loadOverlay();
  if (overlay.notifications.length === 0) {
    overlay.notifications = seedInitialNotifications(baseOrders, overlay.rules);
    saveOverlay(overlay);
  }
  let lastSyncedAt = new Date().toISOString();
  let lastFetchEpoch = 0;
  let syncSource: 'google-sheets-live' | 'sheet-snapshot' = 'sheet-snapshot';
  let inflightSync: Promise<string | undefined> | null = null;

  async function refreshLiveSheet(force = false): Promise<string | undefined> {
    const now = Date.now();
    if (!force && syncSource === 'google-sheets-live' && now - lastFetchEpoch < 5000) {
      return undefined;
    }
    if (inflightSync) return inflightSync;

    inflightSync = (async () => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6500);
        const bust = Date.now();
        const [logbookRes, usersRes] = await Promise.all([
          fetch(buildGoogleSheetCsvUrl(LOGBOOK_GID, bust), {
            cache: 'no-store',
            signal: controller.signal,
          }),
          fetch(buildGoogleSheetCsvUrl(USER_AKUN_GID, bust), {
            cache: 'no-store',
            signal: controller.signal,
          }),
        ]);
        clearTimeout(timer);

        if (!logbookRes.ok) {
          throw new Error(`Sheet HTTP ${logbookRes.status}`);
        }

        const logbookCsv = await logbookRes.text();
        const parsedOrders = parseLogbookCsv(logbookCsv);
        if (parsedOrders.length > 0) {
          baseOrders = parsedOrders;
        }

        if (usersRes.ok) {
          const usersCsv = await usersRes.text();
          const parsedAccounts = parseUserAccounts(usersCsv);
          if (parsedAccounts.length > 0) {
            accounts = parsedAccounts;
          }
        }

        lastFetchEpoch = Date.now();
        lastSyncedAt = new Date().toISOString();
        syncSource = 'google-sheets-live';
        return undefined;
      } catch (error) {
        syncSource = lastFetchEpoch > 0 ? 'google-sheets-live' : 'sheet-snapshot';
        return error instanceof Error ? error.message : 'Sync fallback to snapshot';
      } finally {
        inflightSync = null;
      }
    })();

    return inflightSync;
  }

  // Warm up live Google Sheet immediately on server boot
  void refreshLiveSheet(true);

  app.get('/api/bootstrap', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const warning = await refreshLiveSheet(false);
    res.json({
      orders: applyOverlay(baseOrders, overlay),
      accounts: accounts.map((a) => ({ name: a.name, role: a.role })),
      notifications: overlay.notifications,
      rules: overlay.rules,
      lastSyncedAt,
      syncSource,
      warning,
    });
  });

  app.post('/api/sync', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    const warning = await refreshLiveSheet(true);
    res.json({
      orders: applyOverlay(baseOrders, overlay),
      accounts: accounts.map((a) => ({ name: a.name, role: a.role })),
      lastSyncedAt,
      syncSource,
      warning,
    });
  });

  app.post('/api/auth/verify', (req, res) => {
    const { name, pin } = req.body as { name?: string; pin?: string };
    const found = accounts.find(
      (a) =>
        a.name.toUpperCase() === String(name ?? '').trim().toUpperCase() &&
        a.pin === String(pin ?? '').trim()
    );
    if (!found) {
      res.status(401).json({ ok: false, error: 'PIN operator tidak sesuai dengan USER_AKUN.' });
      return;
    }
    res.json({ ok: true, account: { name: found.name, role: found.role } });
  });

  app.patch('/api/orders/:id', async (req, res) => {
    const { id } = req.params;
    const body = req.body as Partial<DeliveryOrder> & {
      operatorName?: string;
      note?: string;
      triggerWhatsapp?: boolean;
    };

    const allOrders = applyOverlay(baseOrders, overlay);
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
      const msg = buildWhatsAppMessage(
        updatedOrder,
        nextStage,
        overlay.rules.senderName
      );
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
        const dispatchRes = await dispatchWebhookIfConfigured(
          overlay.rules.webhookUrl,
          notif
        );
        notif.status = dispatchRes;
      }
      overlay.notifications = [notif, ...overlay.notifications].slice(0, 80);
      createdNotification = notif;
    }

    saveOverlay(overlay);
    res.json({ order: updatedOrder, notification: createdNotification });
  });

  app.post('/api/orders', async (req, res) => {
    const body = req.body as {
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
    };

    if (!body.noDo?.trim() || !body.customerName?.trim() || !body.address?.trim()) {
      res.status(400).json({ error: 'Nomor DO, Nama Customer, dan Alamat wajib diisi.' });
      return;
    }

    const csvLine = `0,"${body.noDo.replace(/"/g, '""')}","${(body.noReceipt ?? '').replace(/"/g, '""')}","${body.customerName.replace(/"/g, '""')}","${body.address.replace(/"/g, '""')}",${body.koli ?? 1},"${(body.smtName ?? 'Tim Store Cilegon').replace(/"/g, '""')}",${body.deliveryDate ?? '2026-12-12'},"${(body.noRt ?? '').replace(/"/g, '""')}","${STAGE_LABELS[body.stage ?? 'persiapan']}"`;
    const parsed = parseLogbookCsv(`NO,NOMOR DO,NOMOR RECEIPT,NAMA CUSTOMER,ALAMAT CUSTOMER,KOLI,NAMA SMT,TANGGAL PENGIRIMAN,NOMOR REQUEST TRANSPORT,KETERANGAN STATUS PENGIRIMAN\n${csvLine}`);
    const newOrder = parsed[0];
    if (!newOrder) {
      res.status(400).json({ error: 'Format DO tidak valid.' });
      return;
    }
    newOrder.id = `do-custom-${Date.now()}`;
    newOrder.no = applyOverlay(baseOrders, overlay).length + 1;
    newOrder.phone = body.phone?.trim() ?? '';
    if (body.stage) {
      newOrder.stage = body.stage;
    }

    overlay.customOrders = [newOrder, ...overlay.customOrders];

    let notification: WhatsAppNotification | null = null;
    if (shouldAutoNotify(newOrder.stage, overlay.rules)) {
      const msg = buildWhatsAppMessage(
        newOrder,
        newOrder.stage,
        overlay.rules.senderName
      );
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
    res.status(201).json({ order: newOrder, notification });
  });

  app.post('/api/whatsapp/send', async (req, res) => {
    const { doId, phone, customMessage } = req.body as {
      doId: string;
      phone?: string;
      customMessage?: string;
    };

    const allOrders = applyOverlay(baseOrders, overlay);
    const order = allOrders.find((o) => o.id === doId);
    if (!order) {
      res.status(404).json({ error: 'DO tidak ditemukan' });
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
      notif.status = await dispatchWebhookIfConfigured(
        overlay.rules.webhookUrl,
        notif
      );
    }

    overlay.notifications = [notif, ...overlay.notifications].slice(0, 80);
    saveOverlay(overlay);
    res.json({ notification: notif });
  });

  app.put('/api/whatsapp/rules', (req, res) => {
    overlay.rules = {
      ...overlay.rules,
      ...(req.body as Partial<WhatsAppRules>),
    };
    saveOverlay(overlay);
    res.json({ rules: overlay.rules });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Cilegon DO server listening on http://localhost:${port}`);
  });
}

startServer();
