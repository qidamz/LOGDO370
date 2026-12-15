import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LogOut,
  MapPin,
  Package,
  PackageSearch,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react';
import type { DOStage, DeliveryOrder } from '../../types/delivery';
import { STAGE_LABELS, STAGE_ORDER, STAGE_SHORT_LABELS } from '../../utils/sheetParser';
import { InteractiveRouteMap } from '../dashboard/InteractiveRouteMap';

interface ClientTrackerViewProps {
  orders: DeliveryOrder[];
  clientName: string;
  syncSource: 'google-sheets-live' | 'sheet-snapshot';
  lastSyncedAt: string;
  syncing: boolean;
  onSync: () => Promise<void>;
  onSignOut: () => void;
}

const STAGE_BADGE_CLASSES: Record<DOStage, string> = {
  persiapan: 'bg-amber-500/20 text-amber-200 border-amber-400/35',
  siap_kirim: 'bg-sky-500/20 text-sky-200 border-sky-400/35',
  dalam_pengiriman: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35',
  diterima: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
};

export function ClientTrackerView({
  orders,
  clientName,
  syncSource,
  lastSyncedAt,
  syncing,
  onSync,
  onSignOut,
}: ClientTrackerViewProps) {
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<DOStage | 'all'>('all');

  const trimmed = submittedQuery.trim().toLowerCase();

  const matchedOrders = useMemo(() => {
    if (!trimmed) return [];
    return orders.filter(
      (o) =>
        o.noDo.toLowerCase().includes(trimmed) ||
        o.noReceipt.toLowerCase().includes(trimmed)
    );
  }, [orders, trimmed]);

  const activeOrder = useMemo(() => {
    if (matchedOrders.length === 0) return null;
    return matchedOrders.find((o) => o.id === selectedId) ?? matchedOrders[0];
  }, [matchedOrders, selectedId]);

  const sampleSuggestions = useMemo(() => {
    const valid = orders.filter(
      (o) => o.noDo && o.noDo !== '-' && o.noReceipt && o.noReceipt !== '-'
    );
    return valid.slice(0, 4);
  }, [orders]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(query);
    setSelectedId(null);
  };

  const noopAsync = async () => {};

  return (
    <div
      data-testid="client-tracker-root"
      className="min-h-screen w-full bg-[#09121A] text-slate-100 flex flex-col p-3 lg:p-5 gap-4 relative overflow-x-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(19,68,124,0.28),transparent_44%),radial-gradient(circle_at_85%_85%,rgba(14,165,233,0.12),transparent_42%)]"
      />

      {/* Top Header */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#101B25]/92 border border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#13447C] text-white flex items-center justify-center">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-display font-bold text-white leading-tight">
              Informa Cilegon · Portal Pantau DO Client
            </h1>
            <p className="text-[11px] text-slate-400">
              Mode Read-Only ({clientName}) ·{' '}
              {syncSource === 'google-sheets-live'
                ? `${orders.length} DO Live Terhubung`
                : `${orders.length} DO Snapshot`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void onSync()}
            disabled={syncing}
            title={`Terakhir sinkron: ${new Date(lastSyncedAt).toLocaleTimeString('id-ID')}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Menyinkronkan...' : 'Sync Live'}</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/10 text-slate-200 hover:text-red-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      {/* Search Card */}
      <section className="relative z-10 max-w-4xl w-full mx-auto rounded-2xl bg-[#101B25]/92 border border-white/10 p-5 shadow-xl">
        <div className="flex items-center gap-2 text-xs font-medium text-sky-300 mb-1.5">
          <PackageSearch className="w-4 h-4" />
          <span>Lacak Status Pengiriman Barang (Hanya Baca)</span>
        </div>
        <h2 className="text-lg sm:text-xl font-display font-bold text-white">
          Masukkan Nomor Receipt atau Nomor DO
        </h2>

        <form onSubmit={handleSearch} className="mt-3 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Contoh: F2.XK.000576 atau UF2.1.20261201.1"
              aria-label="Cari Nomor Receipt atau Nomor DO"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono rounded-xl bg-[#09121A] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#13447C] hover:bg-[#19579E] text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            Lacak Status DO
          </button>
        </form>

        {sampleSuggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
            <span>Contoh pencarian cepat:</span>
            {sampleSuggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  const token = item.noReceipt !== '-' ? item.noReceipt : item.noDo;
                  setQuery(token);
                  setSubmittedQuery(token);
                  setSelectedId(item.id);
                }}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-sky-500/20 border border-white/10 text-sky-200 font-mono cursor-pointer"
              >
                {item.noReceipt !== '-' ? item.noReceipt : item.noDo}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Results Body */}
      <main className="relative z-10 max-w-6xl w-full mx-auto flex-1">
        {!trimmed ? (
          <div className="rounded-2xl bg-[#101B25]/80 border border-white/10 p-8 text-center text-sm text-slate-400">
            Masukkan <strong>Nomor Receipt</strong> atau <strong>Nomor DO</strong> di atas untuk memantau progres pengiriman Anda secara real-time.
          </div>
        ) : matchedOrders.length === 0 ? (
          <div className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-8 text-center">
            <p className="text-base font-display font-bold text-white">
              Data DO / Receipt &ldquo;{submittedQuery}&rdquo; tidak ditemukan
            </p>
            <p className="text-xs text-slate-400 mt-1.5">
              Periksa kembali penulisan Nomor DO atau Nomor Receipt pada nota transaksi Informa Cilegon Center Mall.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Left: Status Card + Timeline + Multiple matches list */}
            <div className="xl:col-span-5 flex flex-col gap-3.5">
              {matchedOrders.length > 1 && (
                <div className="rounded-2xl bg-[#101B25]/92 border border-white/10 p-3.5">
                  <p className="text-xs font-semibold text-slate-300 mb-2">
                    Ditemukan {matchedOrders.length} kecocokan:
                  </p>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto os-scroll pr-1">
                    {matchedOrders.map((item) => {
                      const active = item.id === activeOrder?.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-sky-500/20 border-sky-400/45 text-white'
                              : 'bg-white/[0.03] border-white/8 text-slate-300 hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-sky-300">
                              {item.noDo}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {STAGE_SHORT_LABELS[item.stage]}
                            </span>
                          </div>
                          <p className="truncate mt-0.5 text-slate-200">
                            {item.customerName} · Receipt: {item.noReceipt}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeOrder && (
                <section
                  data-testid="client-do-status-card"
                  className="rounded-2xl bg-[#101B25]/92 border border-white/10 p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono text-sky-300">
                        DO: {activeOrder.noDo}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                        Receipt: {activeOrder.noReceipt}
                      </p>
                      <h3 className="text-lg font-display font-bold text-white mt-1.5">
                        {activeOrder.customerName}
                      </h3>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                        STAGE_BADGE_CLASSES[activeOrder.stage]
                      }`}
                    >
                      {STAGE_LABELS[activeOrder.stage]}
                    </span>
                  </div>

                  {/* 4-Stage Progress Bar */}
                  <div>
                    <div className="grid grid-cols-4 gap-1.5 mb-2">
                      {STAGE_ORDER.map((st, idx) => {
                        const currentIdx = STAGE_ORDER.indexOf(activeOrder.stage);
                        const done = idx <= currentIdx;
                        return (
                          <div key={st} className="space-y-1">
                            <div
                              className={`h-2 rounded-full ${
                                done ? 'bg-sky-400' : 'bg-white/10'
                              }`}
                            />
                            <p
                              className={`text-[10px] truncate ${
                                done ? 'text-sky-200 font-semibold' : 'text-slate-500'
                              }`}
                            >
                              {STAGE_SHORT_LABELS[st]}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-3 border-y border-white/10 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[11px]">Jumlah Koli</span>
                      <span className="font-mono font-semibold text-white inline-flex items-center gap-1 mt-0.5">
                        <Package className="w-3.5 h-3.5 text-sky-400" />
                        {activeOrder.koli} Koli
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">No. Request Transport</span>
                      <span className="font-mono font-semibold text-white block mt-0.5">
                        {activeOrder.noRt || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">Tab / Jadwal</span>
                      <span className="font-mono text-slate-200 block mt-0.5">
                        {activeOrder.sheetTabTitle || activeOrder.deliveryDate}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">Keterangan Sheet</span>
                      <span className="text-slate-200 block mt-0.5 truncate" title={activeOrder.rawStatus}>
                        {activeOrder.rawStatus}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-slate-300 flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-white">{activeOrder.cityCategory}</p>
                      <p className="text-slate-400 mt-0.5 leading-relaxed">
                        {activeOrder.address}
                      </p>
                    </div>
                  </div>

                  {/* Timeline */}
                  <div className="pt-2 border-t border-white/10">
                    <h4 className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-400" />
                      <span>Riwayat Status</span>
                    </h4>
                    <div className="space-y-2">
                      {activeOrder.timeline.map((ev, i) => (
                        <div
                          key={`${ev.stage}-${i}`}
                          className="flex items-start gap-2 text-[11px]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-200">
                              {ev.label}
                            </p>
                            <p className="text-slate-400">
                              {ev.timestamp} · {ev.note}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}
            </div>

            {/* Right: Read-only Google Maps Route Preview */}
            <div className="xl:col-span-7 min-h-[420px]">
              <InteractiveRouteMap
                orders={matchedOrders}
                selectedOrderId={activeOrder?.id ?? null}
                onSelectOrder={(o) => setSelectedId(o?.id ?? null)}
                onAdvanceStage={noopAsync}
                onUpdatePhone={noopAsync}
                onSendWhatsApp={noopAsync}
                stageFilter={stageFilter}
                onStageFilterChange={setStageFilter}
                readOnly
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
