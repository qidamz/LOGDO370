import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  MapPin,
  MessageCircle,
  Plus,
  X,
} from 'lucide-react';
import type {
  ActiveSheetPeriod,
  DOStage,
  DeliveryOrder,
} from '../../types/delivery';
import { exportRecapToPdf, exportRecapToXls } from '../../utils/exportReport';
import {
  STAGE_LABELS,
  STAGE_ORDER,
  STAGE_SHORT_LABELS,
  computeCityContributions,
  getNextStage,
} from '../../utils/sheetParser';

interface LogbookTableViewProps {
  orders: DeliveryOrder[];
  activePeriod: ActiveSheetPeriod;
  selectedDay: number | null;
  onSelectDay: (day: number | null) => void;
  stageFilter: DOStage | 'all';
  onStageFilterChange: (stage: DOStage | 'all') => void;
  onSelectOrderOnMap: (order: DeliveryOrder) => void;
  onAdvanceStage: (order: DeliveryOrder, nextStage: DOStage) => Promise<void>;
  onSendWhatsApp: (order: DeliveryOrder) => Promise<void>;
  onCreateOrder: (payload: {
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
  }) => Promise<void>;
  onNotifyExport?: (msg: string) => void;
}

const STAGE_TEXT_COLORS: Record<DOStage, string> = {
  persiapan: 'text-amber-300',
  siap_kirim: 'text-sky-300',
  dalam_pengiriman: 'text-cyan-200',
  diterima: 'text-emerald-300',
};

export function LogbookTableView({
  orders,
  activePeriod,
  selectedDay,
  onSelectDay,
  stageFilter,
  onStageFilterChange,
  onSelectOrderOnMap,
  onAdvanceStage,
  onSendWhatsApp,
  onCreateOrder,
  onNotifyExport,
}: LogbookTableViewProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    noDo: '',
    noReceipt: '',
    customerName: '',
    address: '',
    koli: 1,
    smtName: 'Tim Store Cilegon',
    deliveryDate: activePeriod.isoDate,
    noRt: '',
    phone: '',
    stage: 'persiapan' as DOStage,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formState.noDo.trim() ||
      !formState.customerName.trim() ||
      !formState.address.trim()
    ) {
      setFormError('Nomor DO, Nama Customer, dan Alamat wajib diisi.');
      return;
    }
    setFormError(null);
    await onCreateOrder(formState);
    setShowAddModal(false);
    setFormState({
      noDo: '',
      noReceipt: '',
      customerName: '',
      address: '',
      koli: 1,
      smtName: 'Tim Store Cilegon',
      deliveryDate: activePeriod.isoDate,
      noRt: '',
      phone: '',
      stage: 'persiapan',
    });
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Toolbar: Stage Tabs + Day Sheet Selector + Add DO Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#101B25]/90 border border-white/10">
          {(['all', ...STAGE_ORDER] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onStageFilterChange(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                stageFilter === st
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {st === 'all' ? 'Semua Status' : STAGE_SHORT_LABELS[st]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400 flex items-center gap-2">
            <span>Tanggal ({activePeriod.monthShort} {activePeriod.year}):</span>
            <select
              aria-label={`Filter Tanggal ${activePeriod.monthName} ${activePeriod.year}`}
              value={selectedDay ?? ''}
              onChange={(e) =>
                onSelectDay(e.target.value ? Number(e.target.value) : null)
              }
              className="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#101B25] border border-white/15 text-slate-100 focus:outline-none focus:border-sky-400"
            >
              <option value="">
                Semua (01–{String(activePeriod.daysInMonth).padStart(2, '0')} {activePeriod.monthShort})
              </option>
              {Array.from({ length: activePeriod.daysInMonth }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {String(d).padStart(2, '0')}.{String(activePeriod.month).padStart(2, '0')}.{activePeriod.year}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => {
              const fname = exportRecapToXls(
                orders,
                computeCityContributions(orders),
                selectedDay
                  ? `Tgl-${String(selectedDay).padStart(2, '0')}-${activePeriod.monthShort}-${activePeriod.year}`
                  : `${activePeriod.monthShort}-${activePeriod.year}`
              );
              onNotifyExport?.(`File Excel ${fname} berhasil diunduh.`);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>XLS</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const fname = exportRecapToPdf(
                orders,
                computeCityContributions(orders),
                selectedDay
                  ? `Tgl-${String(selectedDay).padStart(2, '0')}-${activePeriod.monthShort}-${activePeriod.year}`
                  : `${activePeriod.monthShort}-${activePeriod.year}`
              );
              onNotifyExport?.(`File PDF ${fname} berhasil diunduh.`);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 border border-white/15 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah DO</span>
          </button>
        </div>
      </div>

      {/* Data Grid */}
      <div className="flex-1 min-h-0 rounded-2xl bg-[#101B25]/90 border border-white/10 overflow-hidden flex flex-col">
        <div className="overflow-auto os-scroll flex-1">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[#0D1620] text-slate-400 border-b border-white/10">
              <tr>
                <th className="py-3 px-3 font-medium">No. DO &amp; Receipt</th>
                <th className="py-3 px-2.5 font-medium">Customer &amp; Alamat</th>
                <th className="py-3 px-2 font-medium text-right">Koli</th>
                <th className="py-3 px-2.5 font-medium">Tanggal / RT</th>
                <th className="py-3 px-2.5 font-medium">Status</th>
                <th className="py-3 px-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Tidak ada Delivery Order yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-2.5 px-3 align-top whitespace-nowrap">
                      <p className="font-mono font-semibold text-white">
                        {order.noDo}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                        {order.noReceipt}
                      </p>
                    </td>
                    <td className="py-2.5 px-2.5 align-top max-w-[230px]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-slate-100 truncate">
                          {order.customerName}
                        </p>
                        <span className="text-[10px] font-mono text-sky-300 shrink-0">
                          {order.cityCategory}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {order.address}
                      </p>
                    </td>
                    <td className="py-2.5 px-2 align-top text-right font-mono font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                      {order.koli}
                    </td>
                    <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                      <p className="font-mono text-slate-200">
                        {order.deliveryDate}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                        {order.noRt} · {order.fleetType}
                      </p>
                    </td>
                    <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                      <span
                        className={`font-semibold ${STAGE_TEXT_COLORS[order.stage]}`}
                      >
                        {STAGE_LABELS[order.stage]}
                      </span>
                      <p className="text-[11px] text-slate-400 truncate max-w-[140px] mt-0.5">
                        {order.rawStatus}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="Lihat di Peta"
                          aria-label={`Lihat ${order.noDo} di peta`}
                          onClick={() => onSelectOrderOnMap(order)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Kirim Notifikasi WhatsApp"
                          aria-label={`Kirim WhatsApp untuk ${order.noDo}`}
                          onClick={() => onSendWhatsApp(order)}
                          className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                        {order.stage !== 'diterima' ? (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={async () => {
                              setBusyId(order.id);
                              await onAdvanceStage(order, getNextStage(order.stage));
                              setBusyId(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/25 cursor-pointer disabled:opacity-50"
                          >
                            <span>{STAGE_SHORT_LABELS[getNextStage(order.stage)]}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Selesai</span>
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add DO Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-do-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#101C28] border border-white/15 p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 id="add-do-title" className="text-base font-display font-bold text-white">
                Input Delivery Order Baru
              </h2>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
              {formError && (
                <p className="p-2.5 rounded-lg bg-red-500/15 border border-red-400/30 text-red-200">
                  {formError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300">Nomor DO *</span>
                  <input
                    type="text"
                    required
                    value={formState.noDo}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, noDo: e.target.value }))
                    }
                    placeholder="F2.XL.000120"
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#09121A] border border-white/15 text-white font-mono focus:outline-none focus:border-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300">Nomor Receipt</span>
                  <input
                    type="text"
                    value={formState.noReceipt}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, noReceipt: e.target.value }))
                    }
                    placeholder="UF2.1.20261212.1"
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#09121A] border border-white/15 text-white font-mono focus:outline-none focus:border-sky-400"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300">Nama Customer *</span>
                  <input
                    type="text"
                    required
                    value={formState.customerName}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, customerName: e.target.value }))
                    }
                    placeholder="Budi Santoso"
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#09121A] border border-white/15 text-white focus:outline-none focus:border-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300">No. WhatsApp Customer</span>
                  <input
                    type="tel"
                    value={formState.phone}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, phone: e.target.value }))
                    }
                    placeholder="081234567890"
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#09121A] border border-white/15 text-white font-mono focus:outline-none focus:border-sky-400"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-slate-300">Alamat Pengiriman *</span>
                <input
                  type="text"
                  required
                  value={formState.address}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, address: e.target.value }))
                  }
                  placeholder="Perum PCI Blok D2 No 12 Cibeber Cilegon"
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-[#09121A] border border-white/15 text-white focus:outline-none focus:border-sky-400"
                />
              </label>

              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-slate-300">Koli</span>
                  <input
                    type="number"
                    min={1}
                    value={formState.koli}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        koli: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#09121A] border border-white/15 text-white font-mono focus:outline-none focus:border-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300">Tanggal Kirim</span>
                  <input
                    type="date"
                    value={formState.deliveryDate}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, deliveryDate: e.target.value }))
                    }
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#09121A] border border-white/15 text-white font-mono focus:outline-none focus:border-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300">Status Awal</span>
                  <select
                    value={formState.stage}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        stage: e.target.value as DOStage,
                      }))
                    }
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#09121A] border border-white/15 text-white focus:outline-none focus:border-sky-400"
                  >
                    {STAGE_ORDER.map((st) => (
                      <option key={st} value={st}>
                        {STAGE_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold cursor-pointer"
                >
                  Simpan DO &amp; Kirim Notif WA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
