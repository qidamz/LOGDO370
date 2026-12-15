/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import seedData from './data/sheetSeed.json';
import {
  DashboardOS,
  type DashboardTab,
} from './components/dashboard/DashboardOS';
import { LogisticsWorld3D } from './components/three/LogisticsWorld3D';
import type {
  DOStage,
  DeliveryOrder,
  Scene3DId,
  WhatsAppNotification,
  WhatsAppRules,
} from './types/delivery';
import {
  STAGE_LABELS,
  computeDashboardStats,
  computeOrdersSignature,
  parseLogbookCsv,
  parseUserAccounts,
} from './utils/sheetParser';

const INITIAL_ORDERS = parseLogbookCsv(seedData.logbookCsv);
const INITIAL_ACCOUNTS = parseUserAccounts(seedData.usersCsv).map((a) => ({
  name: a.name,
  role: a.role,
}));

const DEFAULT_RULES: WhatsAppRules = {
  onPersiapan: true,
  onSiapKirim: true,
  onDalamPengiriman: true,
  onDiterima: true,
  webhookUrl: '',
  senderName: 'Informa Cilegon Center Mall',
  autoOpenWa: false,
};

export default function App() {
  const initialQuery = useMemo(
    () => new URLSearchParams(window.location.search),
    []
  );
  const [viewMode, setViewMode] = useState<'world3d' | 'dashboard'>(() =>
    initialQuery.get('autostart') === '1' ||
    initialQuery.get('view') === 'dashboard'
      ? 'dashboard'
      : 'world3d'
  );
  const [activeScene, setActiveScene] = useState<Scene3DId>(1);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>(() => {
    const t = initialQuery.get('tab');
    if (
      t === 'overview' ||
      t === 'map' ||
      t === 'logbook' ||
      t === 'recap' ||
      t === 'whatsapp' ||
      t === 'team'
    ) {
      return t;
    }
    return 'overview';
  });

  const [orders, setOrders] = useState<DeliveryOrder[]>(INITIAL_ORDERS);
  const [accounts, setAccounts] = useState<Array<{ name: string; role: string }>>(
    INITIAL_ACCOUNTS
  );
  const [activeOperator, setActiveOperator] = useState<string>(
    INITIAL_ACCOUNTS[0]?.name ?? 'ALI'
  );
  const [notifications, setNotifications] = useState<WhatsAppNotification[]>(
    []
  );
  const [rules, setRules] = useState<WhatsAppRules>(DEFAULT_RULES);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    INITIAL_ORDERS[0]?.id ?? null
  );
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [syncSource, setSyncSource] = useState<
    'google-sheets-live' | 'sheet-snapshot'
  >('sheet-snapshot');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(
    new Date().toISOString()
  );
  const [syncing, setSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const orderSignatureRef = useRef<string>(
    computeOrdersSignature(INITIAL_ORDERS)
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/bootstrap', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        if (Array.isArray(data.orders) && data.orders.length > 0) {
          setOrders(data.orders);
          orderSignatureRef.current = computeOrdersSignature(data.orders);
        }
        if (Array.isArray(data.accounts) && data.accounts.length > 0) {
          setAccounts(data.accounts);
        }
        if (Array.isArray(data.notifications)) {
          setNotifications(data.notifications);
        }
        if (data.rules) {
          setRules(data.rules);
        }
        if (data.syncSource) {
          setSyncSource(data.syncSource);
        }
        if (data.lastSyncedAt) {
          setLastSyncedAt(data.lastSyncedAt);
        }
      })
      .catch(() => {
        // Seed state remains active if backend unreachable
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const syncFromServer = useCallback(
    async (silent: boolean) => {
      if (!silent) setSyncing(true);
      try {
        const res = await fetch(`/api/sync?_t=${Date.now()}`, {
          method: 'POST',
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.orders) && data.orders.length > 0) {
          const nextSig = computeOrdersSignature(data.orders);
          const changed = nextSig !== orderSignatureRef.current;
          orderSignatureRef.current = nextSig;
          setOrders(data.orders);
          if (silent && changed) {
            showToast(
              `Data Google Sheet diperbarui realtime (${data.orders.length} DO).`
            );
          }
        }
        if (Array.isArray(data.accounts) && data.accounts.length > 0) {
          setAccounts(data.accounts);
        }
        setSyncSource(data.syncSource ?? 'sheet-snapshot');
        setLastSyncedAt(data.lastSyncedAt ?? new Date().toISOString());
        if (!silent) {
          showToast(
            data.syncSource === 'google-sheets-live'
              ? `Sinkronisasi Google Sheet live berhasil (${data.orders.length} DO).`
              : `Data logbook diperbarui (${data.orders.length} DO).`
          );
        }
      } catch {
        // Non-fatal background sync error
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [showToast]
  );

  // Automatic real-time polling every 15s + immediate sync on tab focus
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncFromServer(true);
      }
    }, 15_000);

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        void syncFromServer(true);
      }
    };
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [syncFromServer]);

  const stats = useMemo(
    () => computeDashboardStats(orders, selectedDay),
    [orders, selectedDay]
  );

  const handleSyncSheet = async () => {
    await syncFromServer(false);
  };

  const handleAdvanceStage = async (order: DeliveryOrder, nextStage: DOStage) => {
    const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stage: nextStage,
        operatorName: activeOperator,
        triggerWhatsapp: true,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        order: DeliveryOrder;
        notification: WhatsAppNotification | null;
      };
      setOrders((prev) =>
        prev.map((o) => (o.id === data.order.id ? data.order : o))
      );
      if (data.notification) {
        setNotifications((prev) => [data.notification!, ...prev]);
        showToast(
          `Status ${data.order.noDo} -> ${STAGE_LABELS[nextStage]} · Notif WA otomatis tercatat`
        );
      } else {
        showToast(`Status ${data.order.noDo} diperbarui ke ${STAGE_LABELS[nextStage]}`);
      }
    }
  };

  const handleUpdatePhone = async (order: DeliveryOrder, phone: string) => {
    const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, triggerWhatsapp: false }),
    });
    if (res.ok) {
      const data = (await res.json()) as { order: DeliveryOrder };
      setOrders((prev) =>
        prev.map((o) => (o.id === data.order.id ? data.order : o))
      );
      showToast(`Nomor WA ${data.order.customerName} disimpan.`);
    }
  };

  const handleSendWhatsApp = async (
    order: DeliveryOrder,
    phone?: string,
    customMessage?: string
  ) => {
    const res = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        doId: order.id,
        phone: phone ?? order.phone,
        customMessage,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { notification: WhatsAppNotification };
      setNotifications((prev) => [data.notification, ...prev]);
      if (phone) {
        setOrders((prev) =>
          prev.map((o) => (o.id === order.id ? { ...o, phone } : o))
        );
      }
      showToast(`Notifikasi WhatsApp untuk ${order.noDo} siap dikirim.`);
    }
  };

  const handleCreateOrder = async (payload: {
    noDo: string;
    noReceipt: string;
    customerName: string;
    address: string;
    koli: number;
    smtName: string;
    deliveryDate: string;
    noRt: string;
    phone: string;
    stage: DOStage;
  }) => {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        order: DeliveryOrder;
        notification: WhatsAppNotification | null;
      };
      setOrders((prev) => [data.order, ...prev]);
      setSelectedOrderId(data.order.id);
      if (data.notification) {
        setNotifications((prev) => [data.notification!, ...prev]);
      }
      showToast(`DO ${data.order.noDo} ditambahkan ke logbook.`);
    }
  };

  const handleUpdateRules = async (next: WhatsAppRules) => {
    setRules(next);
    await fetch('/api/whatsapp/rules', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    showToast('Pengaturan notifikasi WhatsApp disimpan.');
  };

  if (viewMode === 'world3d') {
    return (
      <LogisticsWorld3D
        orders={orders}
        stats={stats}
        activeScene={activeScene}
        syncSource={syncSource}
        onSelectScene={setActiveScene}
        onOpenDashboard={(tab = 'overview') => {
          setDashboardTab(tab);
          setViewMode('dashboard');
        }}
        onSelectOrderFrom3D={(order) => {
          setSelectedOrderId(order.id);
          setDashboardTab('overview');
          setViewMode('dashboard');
        }}
      />
    );
  }

  return (
    <DashboardOS
      orders={orders}
      stats={stats}
      accounts={accounts}
      activeOperator={activeOperator}
      onSwitchOperator={setActiveOperator}
      notifications={notifications}
      rules={rules}
      activeTab={dashboardTab}
      onTabChange={setDashboardTab}
      selectedOrderId={selectedOrderId}
      onSelectOrderId={setSelectedOrderId}
      selectedDay={selectedDay}
      onSelectDay={setSelectedDay}
      syncSource={syncSource}
      lastSyncedAt={lastSyncedAt}
      syncing={syncing}
      onSyncSheet={handleSyncSheet}
      onAdvanceStage={handleAdvanceStage}
      onUpdatePhone={handleUpdatePhone}
      onSendWhatsApp={handleSendWhatsApp}
      onCreateOrder={handleCreateOrder}
      onUpdateRules={handleUpdateRules}
      onBackTo3D={() => setViewMode('world3d')}
      onNotify={showToast}
      toastMessage={toastMessage}
    />
  );
}
