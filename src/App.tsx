/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { StoreLoginScreen } from './components/auth/StoreLoginScreen';
import { ClientTrackerView } from './components/client/ClientTrackerView';
import {
  DashboardOS,
  type DashboardTab,
} from './components/dashboard/DashboardOS';
import {
  SheetActionModal,
  type PendingSheetMutation,
} from './components/dashboard/SheetActionModal';
import { LogisticsWorld3D } from './components/three/LogisticsWorld3D';
import type {
  DOStage,
  DeliveryOrder,
  Scene3DId,
  SheetTabInfo,
  UserRole,
  WhatsAppNotification,
  WhatsAppRules,
} from './types/delivery';
import {
  buildClientFallbackSnapshot,
  verifyCredentialsFallback,
} from './services/clientSheetFallback';
import {
  SHEET_ID,
  STAGE_LABELS,
  computeDashboardStats,
  computeOrdersSignature,
  parseSheetTabDate,
  resolveActiveSheetPeriod,
} from './utils/sheetParser';

const SESSION_STORAGE_KEY = 'cilegon_do_session_v1';

interface AuthSession {
  role: UserRole;
  operatorName: string;
}

interface BootstrapApiPayload {
  spreadsheetId: string;
  spreadsheetTitle: string;
  tabs: SheetTabInfo[];
  activeTabTitle: string;
  orders: DeliveryOrder[];
  accounts: Array<{ name: string; role: string }>;
  notifications: WhatsAppNotification[];
  rules: WhatsAppRules;
  lastSyncedAt: string;
  syncSource: 'google-sheets-live' | 'sheet-snapshot';
  warning?: string;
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

function readInitialSession(query: URLSearchParams): AuthSession | null {
  if (query.get('autostart') === '1') {
    return { role: 'operator', operatorName: 'Operator Store' };
  }
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      (parsed.role === 'operator' || parsed.role === 'client') &&
      typeof parsed.operatorName === 'string' &&
      parsed.operatorName.trim().length > 0
    ) {
      return { role: parsed.role, operatorName: parsed.operatorName };
    }
  } catch {
    // Ignore storage parse failure
  }
  return null;
}

export default function App() {
  const initialQuery = useMemo(
    () => new URLSearchParams(window.location.search),
    []
  );

  // Role-Based Store Auth Session (auto-connects Google Sheets in background without OAuth popups)
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    readInitialSession(initialQuery)
  );

  // Active Google Spreadsheet & Multi-Tab State
  const [activeSpreadsheetTitle, setActiveSpreadsheetTitle] = useState<string>(
    'Logbook Delivery Order Informa Cilegon'
  );
  const [operationalTabs, setOperationalTabs] = useState<SheetTabInfo[]>([]);
  const [activeTabTitle, setActiveTabTitle] = useState<string>('');
  const [dataScope, setDataScope] = useState<'all' | 'tab'>('all');
  const [loadingSheet, setLoadingSheet] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncSource, setSyncSource] = useState<
    'google-sheets-live' | 'sheet-snapshot'
  >('google-sheets-live');
  const [sheetError, setSheetError] = useState<string | null>(null);

  // Mutation Confirmation Dialog
  const [pendingMutation, setPendingMutation] =
    useState<PendingSheetMutation | null>(null);
  const [mutationBusy, setMutationBusy] = useState(false);

  // Core 3D & Dashboard UI State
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

  // Live Multi-Tab Google Sheets Data
  const [allOrders, setAllOrders] = useState<DeliveryOrder[]>([]);
  const [accounts, setAccounts] = useState<Array<{ name: string; role: string }>>(
    []
  );
  const [activeOperator, setActiveOperator] = useState<string>(
    () => authSession?.operatorName || 'Operator Store'
  );
  const [notifications, setNotifications] = useState<WhatsAppNotification[]>(
    []
  );
  const [rules, setRules] = useState<WhatsAppRules>(DEFAULT_RULES);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(
    new Date().toISOString()
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const orderSignatureRef = useRef<string>('');

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const applyServerSnapshot = useCallback(
    (payload: BootstrapApiPayload, options?: { silent?: boolean }) => {
      const nextSig = computeOrdersSignature(payload.orders);
      const changed =
        orderSignatureRef.current.length > 0 &&
        nextSig !== orderSignatureRef.current;
      orderSignatureRef.current = nextSig;

      setActiveSpreadsheetTitle(
        payload.spreadsheetTitle || 'Logbook Delivery Order Informa Cilegon'
      );
      setOperationalTabs(payload.tabs ?? []);
      setActiveTabTitle((prev) =>
        prev && payload.tabs.some((t) => t.title === prev)
          ? prev
          : payload.activeTabTitle || payload.tabs[0]?.title || ''
      );
      setAllOrders(payload.orders ?? []);
      setAccounts(payload.accounts ?? []);
      setNotifications(payload.notifications ?? []);
      if (payload.rules) setRules(payload.rules);
      setSyncSource(payload.syncSource ?? 'google-sheets-live');
      setLastSyncedAt(payload.lastSyncedAt || new Date().toISOString());
      setSheetError(payload.warning ?? null);

      setSelectedOrderId((prev) =>
        prev && payload.orders.some((o) => o.id === prev)
          ? prev
          : (payload.orders[0]?.id ?? null)
      );

      if (options?.silent && changed) {
        showToast(
          `Database Google Sheets diperbarui (${payload.orders.length} DO).`
        );
      }
    },
    [showToast]
  );

  // Automatic initial connection to Google Sheets database on mount (Zero OAuth popup)
  const bootstrapLiveDatabase = useCallback(async () => {
    setLoadingSheet(true);
    setSheetError(null);
    try {
      const res = await fetch('/api/bootstrap', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} saat menghubungkan database.`);
      }
      const data = (await res.json()) as BootstrapApiPayload;
      applyServerSnapshot(data, { silent: false });
    } catch (err) {
      const reason =
        err instanceof Error
          ? err.message
          : 'Gagal terhubung otomatis ke database Google Sheets.';
      try {
        const fallback = await buildClientFallbackSnapshot(reason);
        applyServerSnapshot(fallback, { silent: false });
      } catch {
        setSyncSource('sheet-snapshot');
        setSheetError(reason);
      }
    } finally {
      setLoadingSheet(false);
    }
  }, [applyServerSnapshot]);

  useEffect(() => {
    void bootstrapLiveDatabase();
  }, [bootstrapLiveDatabase]);

  const syncFromGoogleSheets = useCallback(
    async (silent: boolean) => {
      if (!silent) setSyncing(true);
      try {
        const res = await fetch('/api/sync', { cache: 'no-store' });
        if (!res.ok) {
          throw new Error(`Sync HTTP ${res.status}`);
        }
        const data = (await res.json()) as BootstrapApiPayload;
        applyServerSnapshot(data, { silent });
        if (!silent) {
          showToast(
            `Sinkronisasi selesai (${data.orders.length} DO · ${data.tabs.length} tab).`
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal menyinkronkan sheet.';
        if (allOrders.length === 0) {
          try {
            const fallback = await buildClientFallbackSnapshot(msg);
            applyServerSnapshot(fallback, { silent });
            if (!silent) {
              showToast(`Database dimuat (${fallback.orders.length} DO).`);
            }
            return;
          } catch {
            // keep error below
          }
        }
        setSheetError(msg);
        if (!silent) showToast(msg);
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [allOrders.length, applyServerSnapshot, showToast]
  );

  // Automatic real-time polling every 15s + immediate sync on tab focus
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncFromGoogleSheets(true);
      }
    }, 15_000);

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        void syncFromGoogleSheets(true);
      }
    };
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [syncFromGoogleSheets]);

  const handleStoreLogin = async (payload: {
    mode: UserRole;
    name: string;
    pin: string;
  }): Promise<string | null> => {
    const commitSession = (role: UserRole, operatorName: string) => {
      const nextSession: AuthSession = { role, operatorName };
      setAuthSession(nextSession);
      setActiveOperator(operatorName);
      try {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
      } catch {
        // Ignore storage write error
      }
    };

    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.status >= 500) {
        throw new Error(`Server auth HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        ok?: boolean;
        role?: UserRole;
        account?: { name: string; role: string };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.role || !data.account) {
        return data.error || 'Kredensial tidak valid.';
      }
      commitSession(data.role, data.account.name);
      return null;
    } catch {
      const fallback = await verifyCredentialsFallback(payload);
      if (fallback.ok && fallback.role && fallback.account) {
        commitSession(fallback.role, fallback.account.name);
        return null;
      }
      return fallback.error || 'Gagal menghubungi server verifikasi akun.';
    }
  };

  const handleSignOut = () => {
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage clear error
    }
    setAuthSession(null);
  };

  // Scope orders: "Resume Semua Data" ('all') across all operational tabs OR specific selected date tab ('tab')
  const scopedOrders = useMemo(() => {
    if (dataScope === 'all' || !activeTabTitle) return allOrders;
    const tabDay = parseSheetTabDate(activeTabTitle)?.day;
    return allOrders.filter(
      (o) =>
        o.sheetTabTitle === activeTabTitle ||
        (!o.sheetTabTitle && tabDay != null && o.dayNumber === tabDay)
    );
  }, [allOrders, dataScope, activeTabTitle]);

  const activePeriod = useMemo(
    () => resolveActiveSheetPeriod(activeTabTitle, scopedOrders),
    [activeTabTitle, scopedOrders]
  );

  const stats = useMemo(
    () =>
      computeDashboardStats(
        scopedOrders,
        selectedDay,
        activePeriod.daysInMonth
      ),
    [scopedOrders, selectedDay, activePeriod.daysInMonth]
  );

  // Queue stage update behind confirmation modal
  const handleAdvanceStage = async (
    order: DeliveryOrder,
    nextStage: DOStage
  ) => {
    const colLetter = order.statusColLetter ?? 'K';
    const rowNum = order.sheetRowNumber;
    const cellRange = rowNum ? `${colLetter}${rowNum}` : 'Baris logbook';
    setPendingMutation({
      type: 'update_stage',
      order,
      nextStage,
      spreadsheetTitle: activeSpreadsheetTitle,
      sheetTitle:
        order.sheetTabTitle ||
        activeTabTitle ||
        operationalTabs[0]?.title ||
        '01.12.26',
      cellRange,
    });
  };

  // Queue new DO row append behind confirmation modal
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
    setPendingMutation({
      type: 'append_order',
      payload,
      spreadsheetTitle: activeSpreadsheetTitle,
      sheetTitle:
        activeTabTitle || operationalTabs[0]?.title || '01.12.26',
    });
  };

  // Commit confirmed mutation via backend API (writes overlay + forwards to GAS_WEBAPP_URL)
  const handleConfirmSheetMutation = async () => {
    if (!pendingMutation) return;
    setMutationBusy(true);
    try {
      if (pendingMutation.type === 'update_stage') {
        const { order, nextStage, sheetTitle } = pendingMutation;
        const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stage: nextStage,
            operatorName: activeOperator,
            note: `Update status ke ${STAGE_LABELS[nextStage]} (${sheetTitle})`,
          }),
        });
        if (!res.ok) {
          throw new Error(`Gagal update DO (HTTP ${res.status})`);
        }
        const data = (await res.json()) as {
          order: DeliveryOrder;
          notification: WhatsAppNotification | null;
        };
        setAllOrders((prev) =>
          prev.map((o) => (o.id === data.order.id ? data.order : o))
        );
        if (data.notification) {
          setNotifications((prev) => [data.notification!, ...prev].slice(0, 80));
        }
        showToast(
          `Status DO ${data.order.noDo} diperbarui ke ${STAGE_LABELS[nextStage]}.`
        );
      } else if (pendingMutation.type === 'append_order') {
        const { payload, sheetTitle } = pendingMutation;
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            sheetTabTitle: sheetTitle,
          }),
        });
        if (!res.ok) {
          throw new Error(`Gagal menambah DO (HTTP ${res.status})`);
        }
        const data = (await res.json()) as {
          order: DeliveryOrder;
          notification: WhatsAppNotification | null;
        };
        setAllOrders((prev) => [data.order, ...prev]);
        setSelectedOrderId(data.order.id);
        if (data.notification) {
          setNotifications((prev) => [data.notification!, ...prev].slice(0, 80));
        }
        showToast(`DO ${data.order.noDo} ditambahkan ke ${sheetTitle}.`);
      }
      setPendingMutation(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan.';
      setSheetError(msg);
      showToast(msg);
      setPendingMutation(null);
    } finally {
      setMutationBusy(false);
    }
  };

  const handleUpdatePhone = async (order: DeliveryOrder, phone: string) => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, triggerWhatsapp: false }),
      });
      if (!res.ok) throw new Error('Gagal menyimpan nomor WhatsApp.');
      const data = (await res.json()) as { order: DeliveryOrder };
      setAllOrders((prev) =>
        prev.map((o) => (o.id === data.order.id ? data.order : o))
      );
      showToast(`Nomor WA ${order.customerName} diperbarui.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memperbarui nomor WA.'
      );
    }
  };

  const handleSendWhatsApp = async (
    order: DeliveryOrder,
    phone?: string,
    customMessage?: string
  ) => {
    try {
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doId: order.id,
          phone,
          customMessage,
        }),
      });
      if (!res.ok) throw new Error('Gagal membuat notifikasi WhatsApp.');
      const data = (await res.json()) as { notification: WhatsAppNotification };
      setNotifications((prev) => [data.notification, ...prev].slice(0, 80));
      if (phone?.trim()) {
        setAllOrders((prev) =>
          prev.map((o) =>
            o.id === order.id ? { ...o, phone: phone.trim() } : o
          )
        );
      }
      showToast(`Notifikasi WhatsApp untuk ${order.noDo} siap dikirim.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengirim notifikasi WA.'
      );
    }
  };

  const handleUpdateRules = async (next: WhatsAppRules) => {
    setRules(next);
    try {
      await fetch('/api/whatsapp/rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
    } catch {
      // Keep local rule state even on transient network error
    }
    showToast('Pengaturan notifikasi WhatsApp disimpan.');
  };

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

  if (!authSession) {
    return (
      <StoreLoginScreen
        accounts={accounts}
        totalDo={allOrders.length}
        totalTabs={operationalTabs.length}
        syncSource={syncSource}
        loadingSheet={loadingSheet}
        sheetError={sheetError}
        onRetrySync={() => void bootstrapLiveDatabase()}
        onLogin={handleStoreLogin}
      />
    );
  }

  const effectiveAccounts =
    accounts.length > 0
      ? accounts
      : [
          {
            name: activeOperator,
            role: 'Operator Store',
          },
        ];

  return (
    <APIProvider
      apiKey={mapsApiKey}
      language="id"
      region="ID"
      libraries={['marker', 'routes']}
    >
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-[100] w-full bg-amber-50 border-b border-amber-300 px-4 py-2 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2 shadow-sm"
        >
          <span>
            <strong>Kuota Demo Google Maps API Habis:</strong> Peta Google Maps sementara tidak dapat dimuat karena batas kuota demo.{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-900 hover:text-amber-700"
            >
              Pelajari cara menggunakan API Key pribadi
            </a>
            .
          </span>
          <button
            type="button"
            onClick={() => setMapsQuotaExceeded(false)}
            className="px-2 py-0.5 rounded bg-amber-200/80 hover:bg-amber-300 text-amber-950 font-medium cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {authSession.role === 'client' ? (
        <ClientTrackerView
          orders={allOrders}
          clientName={authSession.operatorName}
          syncSource={syncSource}
          lastSyncedAt={lastSyncedAt}
          syncing={syncing}
          onSync={() => syncFromGoogleSheets(false)}
          onSignOut={handleSignOut}
        />
      ) : viewMode === 'world3d' ? (
        <LogisticsWorld3D
          orders={scopedOrders}
          stats={stats}
          activeScene={activeScene}
          syncSource={syncSource}
          activeSheetTitle={activeSpreadsheetTitle}
          activeTabTitle={
            dataScope === 'all'
              ? `Semua Tab (${allOrders.length} DO)`
              : activeTabTitle
          }
          activePeriodLabel={
            dataScope === 'all'
              ? `Resume Semua Data (${activePeriod.monthName} ${activePeriod.year})`
              : activePeriod.label
          }
          userEmail={`${activeOperator} · Sheet ID ${SHEET_ID.slice(0, 6)}...`}
          loadingSheet={loadingSheet}
          sheetError={sheetError}
          onRetrySheet={() => void syncFromGoogleSheets(false)}
          onSignOut={handleSignOut}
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
      ) : (
        <DashboardOS
          orders={scopedOrders}
          stats={stats}
          activePeriod={activePeriod}
          operationalTabs={operationalTabs}
          onSelectTab={(tabTitle) => {
            setSelectedDay(null);
            setActiveTabTitle(tabTitle);
            setDataScope('tab');
          }}
          dataScope={dataScope}
          onDataScopeChange={(scope) => {
            setSelectedDay(null);
            setDataScope(scope);
          }}
          totalAllDo={allOrders.length}
          accounts={effectiveAccounts}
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
          loadingSheet={loadingSheet}
          sheetError={sheetError}
          activeSpreadsheetTitle={activeSpreadsheetTitle}
          activeTabTitle={activeTabTitle}
          userEmail={`Operator: ${activeOperator}`}
          onRetrySheet={() => void syncFromGoogleSheets(false)}
          onSignOut={handleSignOut}
          onSyncSheet={() => syncFromGoogleSheets(false)}
          onAdvanceStage={handleAdvanceStage}
          onUpdatePhone={handleUpdatePhone}
          onSendWhatsApp={handleSendWhatsApp}
          onCreateOrder={handleCreateOrder}
          onUpdateRules={handleUpdateRules}
          onBackTo3D={() => setViewMode('world3d')}
          onNotify={showToast}
          toastMessage={toastMessage}
        />
      )}

      <SheetActionModal
        mutation={pendingMutation}
        busy={mutationBusy}
        onConfirm={handleConfirmSheetMutation}
        onCancel={() => {
          if (!mutationBusy) setPendingMutation(null);
        }}
      />
    </APIProvider>
  );
}
