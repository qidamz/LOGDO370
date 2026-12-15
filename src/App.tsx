/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  AuthLoadingScreen,
  GoogleConnectScreen,
} from './components/auth/GoogleConnectScreen';
import {
  DashboardOS,
  type DashboardTab,
} from './components/dashboard/DashboardOS';
import { DriveSpreadsheetModal } from './components/dashboard/DriveSpreadsheetModal';
import {
  SheetActionModal,
  type PendingSheetMutation,
} from './components/dashboard/SheetActionModal';
import { LogisticsWorld3D } from './components/three/LogisticsWorld3D';
import {
  clearAccessToken,
  getAccessToken,
  initGoogleAuth,
  logoutGoogle,
  signInWithGoogle,
} from './services/googleAuth';
import {
  GoogleApiError,
  appendSheetRow,
  createNewLogbookSpreadsheet,
  fetchSheetValues,
  fetchSpreadsheetMeta,
  getOperationalDateTabs,
  listDriveSpreadsheets,
  selectPreferredLogbookTab,
  updateSheetCellRange,
} from './services/googleSheetsApi';
import type {
  DOStage,
  DeliveryOrder,
  DriveSpreadsheetItem,
  Scene3DId,
  SpreadsheetMeta,
  WhatsAppNotification,
  WhatsAppRules,
} from './types/delivery';
import {
  SHEET_ID,
  STAGE_LABELS,
  type SheetColumnLayout,
  buildAppendRowValues,
  buildWaMeUrl,
  buildWhatsAppMessage,
  computeDashboardStats,
  computeOrdersSignature,
  isExcludedMetaSheet,
  isUserAccountTab,
  isWaOutboxTab,
  parseLogbookRowsWithMeta,
  parseSheetTabDate,
  parseUserAccountRows,
  parseWaOutboxRows,
  resolveActiveSheetPeriod,
} from './utils/sheetParser';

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

  // Google Workspace OAuth Gate State
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Active Google Spreadsheet & Drive State
  const [activeSpreadsheetId, setActiveSpreadsheetId] =
    useState<string>(SHEET_ID);
  const [activeMeta, setActiveMeta] = useState<SpreadsheetMeta | null>(null);
  const [activeTabTitle, setActiveTabTitle] = useState<string>('');
  const [sheetLayout, setSheetLayout] = useState<SheetColumnLayout | null>(null);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  // Drive Picker Modal State
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetItem[]>([]);
  const [loadingDriveFiles, setLoadingDriveFiles] = useState(false);
  const [driveFilesError, setDriveFilesError] = useState<string | null>(null);

  // Mandatory Confirmation Dialog for Mutating Workspace Calls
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

  // Live Google Sheets Workspace Data (starts empty — never seeded when signed out)
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [accounts, setAccounts] = useState<Array<{ name: string; role: string }>>(
    []
  );
  const [activeOperator, setActiveOperator] = useState<string>('Operator Store');
  const [notifications, setNotifications] = useState<WhatsAppNotification[]>(
    []
  );
  const [rules, setRules] = useState<WhatsAppRules>(DEFAULT_RULES);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(
    new Date().toISOString()
  );
  const [syncing, setSyncing] = useState(false);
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

  const handleWorkspaceApiError = useCallback((err: unknown): string => {
    if (err instanceof GoogleApiError && err.status === 401) {
      clearAccessToken();
      setNeedsAuth(true);
      setAuthNotice(
        'Sesi Google berakhir atau akses perlu otorisasi ulang. Silakan Sign in with Google kembali.'
      );
      return 'Otorisasi Google berakhir (401).';
    }
    return err instanceof Error
      ? err.message
      : 'Gagal terhubung ke Google Sheets API.';
  }, []);

  const loadSpreadsheet = useCallback(
    async (
      spreadsheetId: string,
      preferredTabName?: string | null,
      options?: { silent?: boolean; explicitToken?: string }
    ) => {
      const token = options?.explicitToken ?? (await getAccessToken());
      if (!token) {
        setNeedsAuth(true);
        return;
      }

      if (!options?.silent) {
        setLoadingSheet(true);
      }
      setSheetError(null);

      try {
        const meta = await fetchSpreadsheetMeta(token, spreadsheetId);
        const chosenTab = selectPreferredLogbookTab(
          meta.sheets,
          preferredTabName
        );
        if (!chosenTab) {
          throw new Error('Spreadsheet tidak memiliki tab sheet yang dapat dibaca.');
        }

        const tabDate = parseSheetTabDate(chosenTab.title);
        const values = await fetchSheetValues(
          token,
          meta.spreadsheetId,
          chosenTab.title
        );
        const parsed = parseLogbookRowsWithMeta(
          values,
          tabDate?.isoDate ?? '2026-12-01'
        );

        const nextSig = computeOrdersSignature(parsed.orders);
        const changed = nextSig !== orderSignatureRef.current;
        orderSignatureRef.current = nextSig;

        setActiveSpreadsheetId(meta.spreadsheetId);
        setActiveMeta(meta);
        setActiveTabTitle(chosenTab.title);
        setSheetLayout(parsed.layout);
        setOrders(parsed.orders);
        setSelectedOrderId((prev) =>
          prev && parsed.orders.some((o) => o.id === prev)
            ? prev
            : (parsed.orders[0]?.id ?? null)
        );
        setLastSyncedAt(new Date().toISOString());

        // Optional USER AKUN / USER_AKUN tab read if present in the spreadsheet
        const userTab = meta.sheets.find((s) => isUserAccountTab(s.title));
        if (userTab) {
          try {
            const userRows = await fetchSheetValues(
              token,
              meta.spreadsheetId,
              userTab.title,
              'A1:C50'
            );
            const parsedAcc = parseUserAccountRows(userRows).map((a) => ({
              name: a.name,
              role: a.role,
            }));
            if (parsedAcc.length > 0) {
              setAccounts(parsedAcc);
              setActiveOperator((prev) =>
                parsedAcc.some((a) => a.name === prev) ? prev : parsedAcc[0].name
              );
            }
          } catch {
            // Optional operator tab read failure does not block DO monitoring
          }
        }

        // Optional WA OUTBOX / WA_OUTBOX tab read if present in the spreadsheet
        const outboxTab = meta.sheets.find((s) => isWaOutboxTab(s.title));
        if (outboxTab) {
          try {
            const outboxRows = await fetchSheetValues(
              token,
              meta.spreadsheetId,
              outboxTab.title,
              'A1:G100'
            );
            const parsedNotifs = parseWaOutboxRows(outboxRows);
            if (parsedNotifs.length > 0) {
              setNotifications((prev) => {
                const localUnsaved = prev.filter(
                  (n) => !n.id.startsWith('outbox-')
                );
                return [...localUnsaved, ...parsedNotifs].slice(0, 60);
              });
            }
          } catch {
            // Optional WA outbox read failure does not block DO monitoring
          }
        }

        if (options?.silent && changed) {
          showToast(
            `Google Sheets diperbarui realtime (${parsed.orders.length} DO).`
          );
        }
      } catch (err) {
        const msg = handleWorkspaceApiError(err);
        setSheetError(msg);
      } finally {
        if (!options?.silent) {
          setLoadingSheet(false);
        }
      }
    },
    [handleWorkspaceApiError, showToast]
  );

  const loadDriveFiles = useCallback(
    async (search = '') => {
      const token = await getAccessToken();
      if (!token) {
        setNeedsAuth(true);
        return;
      }
      setLoadingDriveFiles(true);
      setDriveFilesError(null);
      try {
        const list = await listDriveSpreadsheets(token, search);
        setDriveFiles(list);
      } catch (err) {
        setDriveFilesError(handleWorkspaceApiError(err));
      } finally {
        setLoadingDriveFiles(false);
      }
    },
    [handleWorkspaceApiError]
  );

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, accessToken) => {
        setGoogleUser(signedInUser);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        if (signedInUser.displayName || signedInUser.email) {
          setActiveOperator(
            signedInUser.displayName || signedInUser.email || 'Operator Store'
          );
        }
        void loadSpreadsheet(activeSpreadsheetId, activeTabTitle || null, {
          explicitToken: accessToken,
        });
      },
      () => {
        setGoogleUser(null);
        setOrders([]);
        setAccounts([]);
        setActiveMeta(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await signInWithGoogle();
      if (result) {
        setGoogleUser(result.user);
        setNeedsAuth(false);
        if (result.user.displayName || result.user.email) {
          setActiveOperator(
            result.user.displayName || result.user.email || 'Operator Store'
          );
        }
        await loadSpreadsheet(activeSpreadsheetId, activeTabTitle || null, {
          explicitToken: result.accessToken,
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup')
          ? 'Pop-up login Google diblokir atau ditutup. Izinkan pop-up browser lalu coba lagi.'
          : 'Login Google dibatalkan atau gagal. Silakan coba lagi.';
      setAuthNotice(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logoutGoogle();
    setOrders([]);
    setAccounts([]);
    setActiveMeta(null);
    setActiveTabTitle('');
    setNotifications([]);
    setSelectedOrderId(null);
    setNeedsAuth(true);
  };

  const syncFromGoogleSheets = useCallback(
    async (silent: boolean) => {
      if (needsAuth || isCheckingAuth) return;
      if (!silent) setSyncing(true);
      try {
        await loadSpreadsheet(activeSpreadsheetId, activeTabTitle || null, {
          silent,
        });
        if (!silent) {
          showToast('Sinkronisasi Google Sheets selesai.');
        }
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [
      activeSpreadsheetId,
      activeTabTitle,
      isCheckingAuth,
      loadSpreadsheet,
      needsAuth,
      showToast,
    ]
  );

  // Automatic real-time polling every 15s + immediate sync on tab focus
  useEffect(() => {
    if (needsAuth || isCheckingAuth) return;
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
  }, [isCheckingAuth, needsAuth, syncFromGoogleSheets]);

  const activePeriod = useMemo(
    () => resolveActiveSheetPeriod(activeTabTitle, orders),
    [activeTabTitle, orders]
  );

  const operationalTabs = useMemo(() => {
    if (!activeMeta) return [];
    const dateTabs = getOperationalDateTabs(activeMeta.sheets).map((d) => d.tab);
    if (dateTabs.length > 0) return dateTabs;
    return activeMeta.sheets.filter((s) => !isExcludedMetaSheet(s.title));
  }, [activeMeta]);

  const stats = useMemo(
    () =>
      computeDashboardStats(orders, selectedDay, activePeriod.daysInMonth),
    [orders, selectedDay, activePeriod.daysInMonth]
  );

  // Queue Google Sheets stage update behind explicit user confirmation dialog
  const handleAdvanceStage = async (
    order: DeliveryOrder,
    nextStage: DOStage
  ) => {
    const colLetter =
      order.statusColLetter ?? sheetLayout?.statusColLetter ?? 'K';
    const rowNum = order.sheetRowNumber;
    const cellRange = rowNum ? `${colLetter}${rowNum}` : 'Baris logbook';
    setPendingMutation({
      type: 'update_stage',
      order,
      nextStage,
      spreadsheetTitle: activeMeta?.title ?? activeSpreadsheetId,
      sheetTitle: activeTabTitle || operationalTabs[0]?.title || 'Sheet1',
      cellRange,
    });
  };

  // Queue new DO row append behind explicit user confirmation dialog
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
      spreadsheetTitle: activeMeta?.title ?? activeSpreadsheetId,
      sheetTitle: activeTabTitle || operationalTabs[0]?.title || 'Sheet1',
    });
  };

  // Execute confirmed Workspace API mutation
  const handleConfirmSheetMutation = async () => {
    if (!pendingMutation) return;
    const token = await getAccessToken();
    if (!token) {
      setPendingMutation(null);
      setNeedsAuth(true);
      return;
    }

    setMutationBusy(true);
    try {
      if (pendingMutation.type === 'update_stage') {
        const { order, nextStage, sheetTitle } = pendingMutation;
        const nextStatusLabel = STAGE_LABELS[nextStage];
        if (order.sheetRowNumber) {
          const colLetter =
            order.statusColLetter ?? sheetLayout?.statusColLetter ?? 'K';
          await updateSheetCellRange(
            token,
            activeSpreadsheetId,
            sheetTitle,
            `${colLetter}${order.sheetRowNumber}`,
            [[nextStatusLabel]]
          );
        }

        const nowStamp = new Date()
          .toISOString()
          .slice(0, 16)
          .replace('T', ' ');
        const updatedOrder: DeliveryOrder = {
          ...order,
          stage: nextStage,
          rawStatus: nextStatusLabel,
          updatedAt: new Date().toISOString(),
          timeline: [
            ...order.timeline,
            {
              stage: nextStage,
              label: nextStatusLabel,
              timestamp: nowStamp,
              operator: activeOperator,
              note: `Tersimpan ke Google Sheet (${sheetTitle})`,
            },
          ],
        };

        setOrders((prev) =>
          prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
        );

        const msg = buildWhatsAppMessage(
          updatedOrder,
          nextStage,
          rules.senderName
        );
        const notif: WhatsAppNotification = {
          id: `wa-${Date.now()}`,
          doId: updatedOrder.id,
          noDo: updatedOrder.noDo,
          customerName: updatedOrder.customerName,
          phone: updatedOrder.phone || 'Belum diisi (Link wa.me)',
          stage: nextStage,
          message: msg,
          channel: 'auto-rule',
          status: 'terkirim',
          createdAt: nowStamp,
          waUrl: buildWaMeUrl(updatedOrder.phone, msg),
        };
        setNotifications((prev) => [notif, ...prev]);
        showToast(
          `Google Sheet diperbarui: ${updatedOrder.noDo} -> ${nextStatusLabel}`
        );
      } else if (pendingMutation.type === 'append_order') {
        const { payload, sheetTitle } = pendingMutation;
        const nextNo = orders.length + 1;
        const rowValues = buildAppendRowValues(
          {
            no: nextNo,
            noDo: payload.noDo,
            noReceipt: payload.noReceipt,
            customerName: payload.customerName,
            address: payload.address,
            koli: payload.koli,
            smtName: payload.smtName,
            deliveryDate: payload.deliveryDate,
            noRt: payload.noRt,
            statusLabel: STAGE_LABELS[payload.stage],
          },
          sheetLayout ?? undefined
        );

        await appendSheetRow(token, activeSpreadsheetId, sheetTitle, rowValues);
        await loadSpreadsheet(activeSpreadsheetId, sheetTitle, {
          silent: true,
        });
        showToast(`DO ${payload.noDo} berhasil ditambahkan ke Google Sheets.`);
      } else if (pendingMutation.type === 'create_spreadsheet') {
        const createdMeta = await createNewLogbookSpreadsheet(
          token,
          pendingMutation.title
        );
        setDriveModalOpen(false);
        await loadSpreadsheet(createdMeta.spreadsheetId, 'LOGBOOK_DATA');
        showToast(`Spreadsheet "${createdMeta.title}" berhasil dibuat.`);
      }
      setPendingMutation(null);
    } catch (err) {
      const msg = handleWorkspaceApiError(err);
      setSheetError(msg);
      showToast(msg);
      setPendingMutation(null);
    } finally {
      setMutationBusy(false);
    }
  };

  const handleUpdatePhone = async (order: DeliveryOrder, phone: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, phone } : o))
    );
    showToast(`Nomor WA ${order.customerName} diperbarui.`);
  };

  const handleSendWhatsApp = async (
    order: DeliveryOrder,
    phone?: string,
    customMessage?: string
  ) => {
    const targetPhone = phone?.trim() || order.phone || '';
    const message =
      customMessage?.trim() ||
      buildWhatsAppMessage(order, order.stage, rules.senderName);
    const notif: WhatsAppNotification = {
      id: `wa-manual-${Date.now()}`,
      doId: order.id,
      noDo: order.noDo,
      customerName: order.customerName,
      phone: targetPhone || 'Belum diisi (Link wa.me)',
      stage: order.stage,
      message,
      channel: rules.webhookUrl ? 'webhook' : 'manual',
      status: 'terkirim',
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      waUrl: buildWaMeUrl(targetPhone, message),
    };
    setNotifications((prev) => [notif, ...prev]);
    if (targetPhone && targetPhone !== order.phone) {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, phone: targetPhone } : o))
      );
    }
    showToast(`Notifikasi WhatsApp untuk ${order.noDo} siap dikirim.`);
  };

  const handleUpdateRules = async (next: WhatsAppRules) => {
    setRules(next);
    showToast('Pengaturan notifikasi WhatsApp disimpan.');
  };

  const handleOpenDrivePicker = () => {
    setDriveModalOpen(true);
    void loadDriveFiles();
  };

  if (isCheckingAuth) {
    return <AuthLoadingScreen />;
  }

  if (needsAuth) {
    return (
      <GoogleConnectScreen
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const effectiveAccounts =
    accounts.length > 0
      ? accounts
      : [
          {
            name: activeOperator,
            role: googleUser?.email || 'Google Workspace Operator',
          },
        ];

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';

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

      {viewMode === 'world3d' ? (
        <LogisticsWorld3D
          orders={orders}
          stats={stats}
          activeScene={activeScene}
          syncSource="google-sheets-live"
          activeSheetTitle={activeMeta?.title}
          activeTabTitle={activeTabTitle}
          activePeriodLabel={activePeriod.label}
          userEmail={googleUser?.email}
          loadingSheet={loadingSheet}
          sheetError={sheetError}
          onRetrySheet={() => void syncFromGoogleSheets(false)}
          onOpenDrivePicker={handleOpenDrivePicker}
          onSignOut={() => void handleSignOut()}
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
          orders={orders}
          stats={stats}
          activePeriod={activePeriod}
          operationalTabs={operationalTabs}
          onSelectTab={(tabTitle) => {
            setSelectedDay(null);
            void loadSpreadsheet(activeSpreadsheetId, tabTitle);
          }}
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
          syncSource="google-sheets-live"
          lastSyncedAt={lastSyncedAt}
          syncing={syncing}
          loadingSheet={loadingSheet}
          sheetError={sheetError}
          activeSpreadsheetTitle={activeMeta?.title}
          activeTabTitle={activeTabTitle}
          userEmail={googleUser?.email}
          onRetrySheet={() => void syncFromGoogleSheets(false)}
          onOpenDrivePicker={handleOpenDrivePicker}
          onSignOut={() => void handleSignOut()}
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

      <DriveSpreadsheetModal
        open={driveModalOpen}
        onClose={() => setDriveModalOpen(false)}
        files={driveFiles}
        loadingFiles={loadingDriveFiles}
        filesError={driveFilesError}
        activeSpreadsheetId={activeSpreadsheetId}
        activeMeta={activeMeta}
        activeTabTitle={activeTabTitle}
        onRefreshDriveFiles={loadDriveFiles}
        onSelectSpreadsheet={async (id, preferredTab) => {
          setSelectedDay(null);
          await loadSpreadsheet(id, preferredTab ?? null);
          setDriveModalOpen(false);
        }}
        onSelectTab={async (tabTitle) => {
          setSelectedDay(null);
          await loadSpreadsheet(activeSpreadsheetId, tabTitle);
          setDriveModalOpen(false);
        }}
        onRequestCreateSpreadsheet={(title) =>
          setPendingMutation({ type: 'create_spreadsheet', title })
        }
      />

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
