import { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  MapPin,
  Package,
  TrendingUp,
} from 'lucide-react';
import type {
  ActiveSheetPeriod,
  CityCategory,
  CityContributionPoint,
  DeliveryOrder,
} from '../../types/delivery';
import { exportRecapToPdf, exportRecapToXls } from '../../utils/exportReport';
import {
  STAGE_SHORT_LABELS,
  computeCityContributions,
} from '../../utils/sheetParser';

interface CityRecapViewProps {
  orders: DeliveryOrder[];
  activePeriod: ActiveSheetPeriod;
  selectedDay: number | null;
  onSelectDay: (day: number | null) => void;
  onInspectOrder: (order: DeliveryOrder) => void;
  onNotifyExport: (msg: string) => void;
}

const CITY_COLORS: Record<CityCategory, string> = {
  'Kota Cilegon': '#38BDF8',
  'Kota Serang': '#22D3EE',
  'Kab. Serang': '#60A5FA',
  'Kab. Pandeglang': '#34D399',
  'Kab. Lebak': '#FBBF24',
  'Kota Tangerang': '#A78BFA',
  'Luar Banten': '#FB7185',
};

export function CityRecapView({
  orders,
  activePeriod,
  selectedDay,
  onSelectDay,
  onInspectOrder,
  onNotifyExport,
}: CityRecapViewProps) {
  const [selectedCity, setSelectedCity] = useState<CityCategory | 'all'>('all');

  const contributions: CityContributionPoint[] = useMemo(
    () => computeCityContributions(orders),
    [orders]
  );

  const scopedOrders = useMemo(() => {
    if (selectedCity === 'all') return orders;
    return orders.filter((o) => o.cityCategory === selectedCity);
  }, [orders, selectedCity]);

  const topCity = contributions[0];
  const scopeLabel =
    selectedCity === 'all'
      ? selectedDay
        ? `Tgl ${String(selectedDay).padStart(2, '0')} ${activePeriod.monthShort} ${activePeriod.year}`
        : `Semua Wilayah (${activePeriod.monthShort} ${activePeriod.year})`
      : `${selectedCity}${
          selectedDay
            ? ` · Tgl ${String(selectedDay).padStart(2, '0')} ${activePeriod.monthShort}`
            : ` · ${activePeriod.monthShort} ${activePeriod.year}`
        }`;

  const maxDo = Math.max(1, ...contributions.map((c) => c.totalDo));

  const handleExportXls = () => {
    const scopedContribs =
      selectedCity === 'all'
        ? contributions
        : contributions.filter((c) => c.city === selectedCity);
    const fname = exportRecapToXls(scopedOrders, scopedContribs, scopeLabel);
    onNotifyExport(`File Excel ${fname} berhasil diekspor.`);
  };

  const handleExportPdf = () => {
    const scopedContribs =
      selectedCity === 'all'
        ? contributions
        : contributions.filter((c) => c.city === selectedCity);
    const fname = exportRecapToPdf(scopedOrders, scopedContribs, scopeLabel);
    onNotifyExport(`File PDF ${fname} berhasil diekspor.`);
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Top Bar: Summary + Date Filter + Export XLS & PDF */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#101B25]/90 border border-white/10 p-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-sky-400" />
            <h2 className="text-base font-display font-bold text-white">
              Rekapitulasi Kontribusi Pengiriman per Wilayah
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Klasifikasi otomatis alamat ke Kota/Kabupaten Banten &amp; Luar Banten ({orders.length} DO teranalisis)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-slate-400 flex items-center gap-2">
            <span>Tanggal:</span>
            <select
              aria-label="Filter tanggal rekapitulasi"
              value={selectedDay ?? ''}
              onChange={(e) =>
                onSelectDay(e.target.value ? Number(e.target.value) : null)
              }
              className="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#09121A] border border-white/15 text-slate-100 focus:outline-none focus:border-sky-400"
            >
              <option value="">
                Semua (01–{String(activePeriod.daysInMonth).padStart(2, '0')} {activePeriod.monthShort} {activePeriod.year})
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
            onClick={handleExportXls}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export XLS</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* KPI Strip: Top Contributor + Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-slate-400">Kontributor Terbanyak #1</p>
            <p className="text-lg font-display font-bold text-white mt-0.5">
              {topCity ? topCity.city : '-'}
            </p>
            <p className="text-xs text-sky-300 font-mono mt-0.5 tabular-nums">
              {topCity ? `${topCity.totalDo} DO (${topCity.percentage}%) · ${topCity.totalKoli} Koli` : '-'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5 text-sky-300" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-slate-400">Wilayah Terlayani</p>
            <p className="text-lg font-display font-bold text-white mt-0.5 tabular-nums">
              {contributions.filter((c) => c.totalDo > 0).length} Kota / Kab
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Banten Raya + Ekspedisi Luar Banten
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5 text-cyan-300" />
          </div>
        </div>

        <div className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-slate-400">Cakupan Laporan Aktif</p>
            <p className="text-lg font-display font-bold text-white mt-0.5 tabular-nums">
              {scopedOrders.length} DO · {scopedOrders.reduce((s, o) => s + o.koli, 0)} Koli
            </p>
            <p className="text-xs text-emerald-300 mt-0.5 flex items-center gap-1">
              <Download className="w-3 h-3" />
              <span>Siap unduh XLS &amp; PDF</span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5 text-emerald-300" />
          </div>
        </div>
      </div>

      {/* Main Split: Ranked City Bars + Filtered DO Classification Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 flex-1 min-h-0">
        {/* Left: Ranked City Contribution List */}
        <section
          aria-label="Ranking Kontribusi Wilayah"
          className="xl:col-span-5 rounded-2xl bg-[#101B25]/90 border border-white/10 p-3.5 flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-display font-semibold text-white">
              Peringkat Kontribusi Alamat
            </h3>
            {selectedCity !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCity('all')}
                className="text-[11px] text-sky-300 hover:text-sky-200 cursor-pointer"
              >
                Reset Filter Kota
              </button>
            )}
          </div>

          <div className="space-y-2">
            {contributions.map((c, idx) => {
              const active = selectedCity === c.city;
              const barWidth = Math.max(4, Math.round((c.totalDo / maxDo) * 100));
              return (
                <button
                  key={c.city}
                  type="button"
                  onClick={() => setSelectedCity(active ? 'all' : c.city)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 border-sky-400/50'
                      : 'bg-white/[0.03] border-white/8 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-white/10 font-mono text-[10px] font-bold text-slate-200 inline-flex items-center justify-center shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold text-white truncate">
                        {c.city}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-slate-100 shrink-0 tabular-nums">
                      {c.totalDo} DO ({c.percentage}%)
                    </span>
                  </div>

                  <div className="mt-2 h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: CITY_COLORS[c.city],
                      }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                    <span>
                      {c.totalKoli} Koli · {c.deliveredDo} selesai · avg {c.avgDistanceKm} km
                    </span>
                    <span className="truncate max-w-[140px] text-slate-300">
                      {c.topAreas[0] ?? '-'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Detailed Classified Orders Table */}
        <section
          aria-label="Detail Klasifikasi Alamat DO"
          className="xl:col-span-7 rounded-2xl bg-[#101B25]/90 border border-white/10 overflow-hidden flex flex-col min-h-[360px]"
        >
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-display font-semibold text-white">
                Detail Alamat Terklasifikasi ({scopedOrders.length} DO)
              </h3>
              <p className="text-[11px] text-slate-400">
                {selectedCity === 'all'
                  ? 'Klik kota di sebelah kiri untuk memfilter daftar alamat'
                  : `Menampilkan pengiriman khusus wilayah ${selectedCity}`}
              </p>
            </div>
            <span className="text-[11px] font-mono text-sky-300">
              {scopedOrders.reduce((s, o) => s + o.koli, 0)} Koli
            </span>
          </div>

          <div className="flex-1 overflow-auto os-scroll">
            <table className="w-full table-fixed text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#0D1620] text-slate-400 border-b border-white/10">
                <tr>
                  <th className="w-[104px] py-2.5 px-2.5 font-medium">No. DO</th>
                  <th className="py-2.5 px-2 font-medium">Customer &amp; Alamat</th>
                  <th className="w-[132px] py-2.5 px-2 font-medium">Wilayah</th>
                  <th className="w-[46px] py-2.5 px-2 font-medium text-right">Koli</th>
                  <th className="w-[96px] py-2.5 px-2.5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {scopedOrders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => onInspectOrder(order)}
                    className="hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                      <span className="font-mono font-semibold text-white">
                        {order.noDo}
                      </span>
                      <span className="block text-[10px] font-mono text-slate-400">
                        {order.deliveryDate}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 align-top min-w-0">
                      <p className="font-medium text-slate-100 truncate">
                        {order.customerName}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {order.address}
                      </p>
                    </td>
                    <td className="py-2.5 px-2 align-top min-w-0">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-100 max-w-full">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: CITY_COLORS[order.cityCategory] }}
                        />
                        <span className="truncate">{order.cityCategory}</span>
                      </span>
                      <span className="block text-[10px] text-slate-400 truncate">
                        {order.region}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 align-top text-right font-mono font-semibold text-slate-100 tabular-nums">
                      {order.koli}
                    </td>
                    <td className="py-2.5 px-2.5 align-top text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center justify-end gap-1 text-[11px] font-medium ${
                          order.stage === 'diterima'
                            ? 'text-emerald-300'
                            : order.stage === 'dalam_pengiriman'
                              ? 'text-cyan-300'
                              : order.stage === 'siap_kirim'
                                ? 'text-sky-300'
                                : 'text-amber-300'
                        }`}
                      >
                        {order.stage === 'diterima' && (
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                        )}
                        <span>{STAGE_SHORT_LABELS[order.stage]}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
