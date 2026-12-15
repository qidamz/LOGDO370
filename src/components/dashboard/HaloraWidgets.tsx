import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  Package,
  Truck,
} from 'lucide-react';
import type {
  ActiveSheetPeriod,
  DOStage,
  DashboardStats,
  DeliveryOrder,
  WhatsAppNotification,
} from '../../types/delivery';
import {
  STAGE_LABELS,
  STAGE_ORDER,
  STAGE_SHORT_LABELS,
  getNextStage,
} from '../../utils/sheetParser';

interface StoreOverviewPanelProps {
  stats: DashboardStats;
  selectedDay: number | null;
  onSelectDay: (day: number | null) => void;
  activePeriod: ActiveSheetPeriod;
  dataScope?: 'all' | 'tab';
  onDataScopeChange?: (scope: 'all' | 'tab') => void;
  activeTabTitle?: string;
  totalAllDo?: number;
}

export function StoreOverviewPanel({
  stats,
  selectedDay,
  onSelectDay,
  activePeriod,
  dataScope = 'all',
  onDataScopeChange,
  activeTabTitle,
  totalAllDo,
}: StoreOverviewPanelProps) {
  const daysWithData = stats.dailyVolume.filter((d) => d.totalDo > 0).slice(0, 12);
  const arcRadius = 38;
  const arcCircumference = Math.PI * arcRadius;
  const arcOffset =
    arcCircumference - (stats.completionRate / 100) * arcCircumference;

  return (
    <section
      aria-label="Ringkasan Store"
      className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <h2 className="text-sm font-display font-semibold text-white">
          Store Overview
        </h2>
        <span className="text-[11px] text-slate-400 tabular-nums">
          {selectedDay
            ? `Tgl ${String(selectedDay).padStart(2, '0')} ${activePeriod.monthShort} ${activePeriod.year}`
            : dataScope === 'all'
              ? `Resume Semua (${activePeriod.monthName} ${activePeriod.year})`
              : `Tab ${activeTabTitle || activePeriod.tabTitle}`}
        </span>
      </div>

      {onDataScopeChange && (
        <div className="mb-3 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#09121A] border border-white/10 text-[11px]">
          <button
            type="button"
            onClick={() => {
              onSelectDay(null);
              onDataScopeChange('all');
            }}
            className={`py-1 px-2 rounded-lg font-medium transition-colors truncate cursor-pointer ${
              dataScope === 'all'
                ? 'bg-[#13447C] text-white font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Resume Semua{typeof totalAllDo === 'number' ? ` (${totalAllDo})` : ''}
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectDay(null);
              onDataScopeChange('tab');
            }}
            className={`py-1 px-2 rounded-lg font-medium transition-colors truncate cursor-pointer ${
              dataScope === 'tab'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Tab {activeTabTitle || activePeriod.tabTitle}
          </button>
        </div>
      )}

      {/* 2x2 Halora KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* KPI 1: Total DO + Sparkline */}
        <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>DO Terjadwal</span>
            <Truck className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-display font-bold text-white tabular-nums">
              {stats.totalDo}
            </span>
            <span className="text-[11px] font-medium text-sky-300">
              {stats.counts.siap_kirim + stats.counts.dalam_pengiriman} aktif
            </span>
          </div>
          <svg viewBox="0 0 120 26" className="w-full h-6 mt-1.5">
            <path
              d="M 2 20 C 20 18, 30 12, 48 14 C 66 16, 78 6, 98 8 L 118 4"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* KPI 2: Date Circle Selector (Halora Ponds in range style) */}
        <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Tanggal Kirim</span>
            {selectedDay && (
              <button
                type="button"
                onClick={() => onSelectDay(null)}
                className="text-[10px] text-sky-300 hover:text-sky-200 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {daysWithData.map((d) => {
              const active = selectedDay === d.day;
              return (
                <button
                  key={d.day}
                  type="button"
                  onClick={() => onSelectDay(active ? null : d.day)}
                  title={`${d.label} ${activePeriod.monthShort} ${activePeriod.year}: ${d.totalDo} DO`}
                  className={`h-6 rounded-full text-[10px] font-mono font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-400 text-slate-950 font-bold'
                      : 'bg-white/5 text-slate-300 border border-white/10 hover:border-sky-400/50'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* KPI 3: Total Koli + Area Sparkline */}
        <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Total Koli</span>
            <Package className="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-display font-bold text-white tabular-nums">
              {stats.totalKoli}
            </span>
            <span className="text-[11px] text-emerald-300">unit</span>
          </div>
          <svg viewBox="0 0 120 26" className="w-full h-6 mt-1.5">
            <path
              d="M 2 22 L 24 19 L 46 21 L 68 13 L 92 10 L 118 5 L 118 26 L 2 26 Z"
              fill="rgba(34,211,238,0.16)"
            />
            <path
              d="M 2 22 L 24 19 L 46 21 L 68 13 L 92 10 L 118 5"
              fill="none"
              stroke="#22D3EE"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* KPI 4: Semicircular Completion Gauge (Halora Salt Purity 98% style) */}
        <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between text-[11px] text-slate-400">
            <span>Terkirim</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="relative mt-1 flex flex-col items-center">
            <svg viewBox="0 0 100 56" className="w-24 h-14">
              <path
                d="M 12 50 A 38 38 0 0 1 88 50"
                fill="none"
                stroke="rgba(148,163,184,0.2)"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M 12 50 A 38 38 0 0 1 88 50"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={arcCircumference}
                strokeDashoffset={arcOffset}
              />
            </svg>
            <div className="-mt-6 text-center">
              <span
                data-testid="completion-rate-value"
                className="text-lg font-display font-bold text-white tabular-nums"
              >
                {stats.completionRate}%
              </span>
              <span className="block text-[9px] text-slate-400">DO Selesai</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface ActiveTaskCardProps {
  order: DeliveryOrder | null;
  onAdvanceStage: (order: DeliveryOrder, nextStage: DOStage) => Promise<void>;
}

export function ActiveTaskCard({ order, onAdvanceStage }: ActiveTaskCardProps) {
  const [updating, setUpdating] = useState(false);
  if (!order) return null;

  const stepIndex = STAGE_ORDER.indexOf(order.stage) + 1;
  const pct = Math.round((stepIndex / 4) * 100);

  return (
    <section
      aria-label="Progres Delivery Order Aktif"
      className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-mono text-sky-300 truncate">
            {order.noDo} · {order.noRt}
          </p>
          <h3 className="text-sm font-display font-semibold text-white truncate mt-0.5">
            {order.customerName}
          </h3>
        </div>
        <span className="text-[11px] text-slate-400 shrink-0 truncate max-w-[110px]">
          {order.smtName}
        </span>
      </div>

      {/* 4 Segmented Halora Progress Blocks */}
      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
        <span>
          Tahap {stepIndex}/4 · {STAGE_LABELS[order.stage]}
        </span>
        <span className="font-mono text-white font-semibold">{pct}%</span>
      </div>
      <div className="mt-1.5 grid grid-cols-4 gap-1.5">
        {STAGE_ORDER.map((st, idx) => {
          const filled = idx < stepIndex;
          return (
            <div
              key={st}
              title={STAGE_LABELS[st]}
              className={`h-2.5 rounded-md transition-colors ${
                filled ? 'bg-sky-400' : 'bg-white/10'
              }`}
            />
          );
        })}
      </div>

      {order.stage !== 'diterima' && (
        <button
          type="button"
          disabled={updating}
          onClick={async () => {
            setUpdating(true);
            await onAdvanceStage(order, getNextStage(order.stage));
            setUpdating(false);
          }}
          className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-semibold rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/30 transition-colors cursor-pointer disabled:opacity-50"
        >
          <span>Update ke {STAGE_LABELS[getNextStage(order.stage)]}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </section>
  );
}

interface RecentWhatsAppCardProps {
  notifications: WhatsAppNotification[];
  onOpenWhatsAppCenter: () => void;
}

export function RecentWhatsAppCard({
  notifications,
  onOpenWhatsAppCenter,
}: RecentWhatsAppCardProps) {
  const latest = notifications.slice(0, 3);

  return (
    <section
      aria-label="Notifikasi WhatsApp Terbaru"
      className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <h3 className="text-sm font-display font-semibold text-white">
          Notifikasi WhatsApp
        </h3>
        <button
          type="button"
          onClick={onOpenWhatsAppCenter}
          className="text-[11px] font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
        >
          Lihat semua
        </button>
      </div>

      {latest.length === 0 ? (
        <p className="text-xs text-slate-400 py-3">
          Belum ada notifikasi WhatsApp terkirim.
        </p>
      ) : (
        <div className="space-y-2.5" data-testid="recent-wa-list">
          {latest.map((item) => {
            const initials = item.customerName
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0])
              .join('')
              .toUpperCase();
            return (
              <div
                key={item.id}
                className="flex items-start gap-2.5 text-xs border-b border-white/6 pb-2 last:border-b-0 last:pb-0"
              >
                <div className="w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                  {initials || 'WA'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100 truncate">
                      {item.customerName}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {item.createdAt.slice(-5)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                    <MessageCircle className="w-3 h-3 inline mr-1 text-emerald-400 -mt-0.5" />
                    {item.noDo} · {STAGE_SHORT_LABELS[item.stage]}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

interface StatusMixDonutProps {
  stats: DashboardStats;
}

export function StatusMixDonut({ stats }: StatusMixDonutProps) {
  const total = Math.max(1, stats.totalDo);
  const segments: Array<{
    key: DOStage;
    label: string;
    count: number;
    color: string;
  }> = [
    { key: 'diterima', label: 'Diterima', count: stats.counts.diterima, color: '#34D399' },
    { key: 'siap_kirim', label: 'Siap Kirim', count: stats.counts.siap_kirim, color: '#38BDF8' },
    { key: 'dalam_pengiriman', label: 'Dikirim', count: stats.counts.dalam_pengiriman, color: '#22D3EE' },
    { key: 'persiapan', label: 'Persiapan', count: stats.counts.persiapan, color: '#FBBF24' },
  ];

  const r = 34;
  const c = 2 * Math.PI * r;
  let offsetAcc = 0;

  return (
    <section
      aria-label="Distribusi Status DO"
      className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4 flex items-center gap-4"
    >
      <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 90 90" className="w-24 h-24 -rotate-90">
          <circle
            cx="45"
            cy="45"
            r={r}
            fill="none"
            stroke="rgba(148,163,184,0.14)"
            strokeWidth="10"
          />
          {segments.map((seg) => {
            const len = (seg.count / total) * c;
            const dashOffset = -offsetAcc;
            offsetAcc += len;
            if (seg.count === 0) return null;
            return (
              <circle
                key={seg.key}
                cx="45"
                cy="45"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="10"
                strokeDasharray={`${Math.max(2, len - 2)} ${c}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-base font-display font-bold text-white tabular-nums">
            {stats.totalDo}
          </span>
          <span className="text-[9px] text-slate-400">DO</span>
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-1.5">
        <h3 className="text-xs font-display font-semibold text-white">
          Distribusi Status DO
        </h3>
        {segments.map((seg) => {
          const pct = Math.round((seg.count / total) * 100);
          return (
            <div
              key={seg.key}
              className="flex items-center justify-between text-[11px] tabular-nums"
            >
              <span className="flex items-center gap-1.5 text-slate-300 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span>{seg.label}</span>
              </span>
              <span className="font-mono text-slate-200">
                {pct}% ({seg.count})
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface DailyDispatchChartProps {
  stats: DashboardStats;
  selectedDay: number | null;
  onSelectDay: (day: number | null) => void;
  activePeriod: ActiveSheetPeriod;
  dataScope?: 'all' | 'tab';
}

export function DailyDispatchChart({
  stats,
  selectedDay,
  onSelectDay,
  activePeriod,
  dataScope = 'all',
}: DailyDispatchChartProps) {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const maxKoli = Math.max(
    1,
    ...stats.dailyVolume.map((d) => d.totalKoli)
  );
  const activeHover = stats.dailyVolume.find((d) => d.day === hoveredDay);

  return (
    <section
      aria-label={`Volume Pengiriman Harian ${activePeriod.monthName} ${activePeriod.year}`}
      className="rounded-2xl bg-[#101B25]/90 border border-white/10 p-4 flex flex-col justify-between"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div>
          <h3 className="text-xs font-display font-semibold text-white">
            Jadwal Kirim {activePeriod.monthName} {activePeriod.year}
          </h3>
          <p className="text-[11px] text-slate-400">
            {activeHover
              ? `Tgl ${activeHover.label} ${activePeriod.monthShort} ${activePeriod.year} · ${activeHover.totalDo} DO (${activeHover.totalKoli} Koli)`
              : dataScope === 'all'
                ? `Resume Semua Tab Tanggal (${stats.totalDo} DO) · Klik bar tanggal untuk filter`
                : `Sheet aktif: ${activePeriod.tabTitle} · Klik tanggal untuk filter`}
          </p>
        </div>
        {selectedDay && (
          <button
            type="button"
            onClick={() => onSelectDay(null)}
            className="px-2 py-1 text-[10px] font-medium rounded-lg bg-white/10 text-sky-300 hover:bg-white/15 cursor-pointer"
          >
            Semua Tanggal
          </button>
        )}
      </div>

      {/* Glowing Halora Bar Chart */}
      <div className="flex items-end gap-1 h-24 pt-2">
        {stats.dailyVolume.map((point) => {
          const heightPct = Math.max(
            8,
            Math.round((point.totalKoli / maxKoli) * 100)
          );
          const isSelected = selectedDay === point.day;
          const isHovered = hoveredDay === point.day;
          return (
            <button
              key={point.day}
              type="button"
              onMouseEnter={() => setHoveredDay(point.day)}
              onMouseLeave={() => setHoveredDay(null)}
              onClick={() => onSelectDay(isSelected ? null : point.day)}
              aria-label={`Tanggal ${point.label} ${activePeriod.monthName} ${activePeriod.year}: ${point.totalDo} DO`}
              className="flex-1 h-full flex flex-col items-center justify-end group cursor-pointer"
            >
              <div
                className={`w-full max-w-[10px] rounded-t-full transition-all ${
                  isSelected
                    ? 'bg-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.75)]'
                    : isHovered
                      ? 'bg-sky-400'
                      : point.totalDo > 0
                        ? 'bg-sky-500/45 group-hover:bg-sky-400/80'
                        : 'bg-white/8'
                }`}
                style={{ height: `${heightPct}%` }}
              />
            </button>
          );
        })}
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-slate-500">
        <span>01 {activePeriod.monthShort}</span>
        <span>10 {activePeriod.monthShort}</span>
        <span>20 {activePeriod.monthShort}</span>
        <span>
          {String(activePeriod.daysInMonth).padStart(2, '0')} {activePeriod.monthShort}
        </span>
      </div>
    </section>
  );
}
