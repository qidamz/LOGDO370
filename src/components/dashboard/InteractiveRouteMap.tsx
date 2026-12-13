import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  Plus,
  RotateCcw,
  Truck,
  X,
} from 'lucide-react';
import type { DOStage, DeliveryOrder } from '../../types/delivery';
import {
  STAGE_LABELS,
  STAGE_ORDER,
  STAGE_SHORT_LABELS,
  STORE_HUB,
  buildWaMeUrl,
  buildWhatsAppMessage,
  getNextStage,
} from '../../utils/sheetParser';

interface InteractiveRouteMapProps {
  orders: DeliveryOrder[];
  selectedOrderId: string | null;
  onSelectOrder: (order: DeliveryOrder | null) => void;
  onAdvanceStage: (order: DeliveryOrder, nextStage: DOStage) => Promise<void>;
  onUpdatePhone: (order: DeliveryOrder, phone: string) => Promise<void>;
  onSendWhatsApp: (order: DeliveryOrder, phone?: string) => Promise<void>;
  stageFilter: DOStage | 'all';
  onStageFilterChange: (stage: DOStage | 'all') => void;
  compact?: boolean;
}

const STAGE_PIN_COLORS: Record<
  DOStage,
  { dot: string; ring: string; label: string; text: string }
> = {
  persiapan: {
    dot: 'bg-amber-400',
    ring: 'border-amber-400/50',
    label: 'Persiapan',
    text: 'text-amber-300',
  },
  siap_kirim: {
    dot: 'bg-sky-400',
    ring: 'border-sky-400/50',
    label: 'Siap Kirim',
    text: 'text-sky-300',
  },
  dalam_pengiriman: {
    dot: 'bg-cyan-300',
    ring: 'border-cyan-300/60',
    label: 'Dikirim',
    text: 'text-cyan-200',
  },
  diterima: {
    dot: 'bg-emerald-400',
    ring: 'border-emerald-400/50',
    label: 'Diterima',
    text: 'text-emerald-300',
  },
};

type MapScope = 'banten' | 'jawa';

const VIEW_BOUNDS: Record<
  MapScope,
  { minLat: number; maxLat: number; minLng: number; maxLng: number }
> = {
  banten: {
    minLat: -6.42,
    maxLat: -5.85,
    minLng: 105.78,
    maxLng: 106.35,
  },
  jawa: {
    minLat: -7.55,
    maxLat: -5.75,
    minLng: 105.6,
    maxLng: 113.1,
  },
};

function projectCoords(
  lat: number,
  lng: number,
  scope: MapScope
): { x: number; y: number; inBounds: boolean } {
  const b = VIEW_BOUNDS[scope];
  const x = ((lng - b.minLng) / (b.maxLng - b.minLng)) * 1000;
  const y = ((b.maxLat - lat) / (b.maxLat - b.minLat)) * 620;
  const inBounds = x >= 15 && x <= 985 && y >= 15 && y <= 605;
  return { x, y, inBounds };
}

export function InteractiveRouteMap({
  orders,
  selectedOrderId,
  onSelectOrder,
  onAdvanceStage,
  onUpdatePhone,
  onSendWhatsApp,
  stageFilter,
  onStageFilterChange,
  compact = false,
}: InteractiveRouteMapProps) {
  const [scope, setScope] = useState<MapScope>('banten');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [phoneDraft, setPhoneDraft] = useState('');
  const [editingPhoneFor, setEditingPhoneFor] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const filteredOrders = useMemo(() => {
    const base =
      stageFilter === 'all'
        ? orders
        : orders.filter((o) => o.stage === stageFilter);
    const prioritized = [...base].sort((a, b) => {
      if (a.id === selectedOrderId) return -1;
      if (b.id === selectedOrderId) return 1;
      const weight = (s: DOStage) =>
        s === 'dalam_pengiriman' ? 0 : s === 'siap_kirim' ? 1 : s === 'persiapan' ? 2 : 3;
      return weight(a.stage) - weight(b.stage);
    });
    return prioritized.slice(0, 22);
  }, [orders, stageFilter, selectedOrderId]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const hubPos = useMemo(
    () => projectCoords(STORE_HUB.lat, STORE_HUB.lng, scope),
    [scope]
  );

  const mappedPins = useMemo(() => {
    return filteredOrders
      .map((order) => {
        const pt = projectCoords(order.lat, order.lng, scope);
        return { order, ...pt };
      })
      .filter((p) => p.inBounds);
  }, [filteredOrders, scope]);

  const selectedPos = useMemo(() => {
    if (!selectedOrder) return null;
    return projectCoords(selectedOrder.lat, selectedOrder.lng, scope);
  }, [selectedOrder, scope]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, a')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan({
      x: Math.max(-280, Math.min(280, dragRef.current.origX + dx)),
      y: Math.max(-180, Math.min(180, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const resetViewport = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div
      className="relative w-full h-full min-h-[380px] rounded-2xl overflow-hidden bg-[#0E1A24] border border-white/10 select-none"
      data-testid="interactive-route-map"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Top Map Toolbar: Scope & Stage Layer Filter (Halora style) */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B141D]/90 border border-white/10">
          <button
            type="button"
            onClick={() => {
              setScope('banten');
              resetViewport();
            }}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              scope === 'banten'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Banten &amp; Cilegon
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('jawa');
              resetViewport();
            }}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              scope === 'jawa'
                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Jawa &amp; Ekspedisi
          </button>
        </div>

        {/* Stage Layer Filter matching Halora right map pills */}
        <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl bg-[#0B141D]/90 border border-white/10 overflow-x-auto max-w-full">
          {(['all', ...STAGE_ORDER] as const).map((st) => {
            const active = stageFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => onStageFilterChange(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st === 'all' ? 'Semua' : STAGE_SHORT_LABELS[st]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pan + Zoom Map Canvas */}
      <div
        className="w-full h-full cursor-grab active:cursor-grabbing transition-transform duration-150 ease-out"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
      >
        <svg
          viewBox="0 0 1000 620"
          className="w-full h-full object-cover"
          preserveAspectRatio="xMidYMid slice"
          aria-label="Peta Rute Pengiriman Banten dan Jawa"
        >
          <defs>
            <radialGradient id="seaGlow" cx="25%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#16324A" />
              <stop offset="55%" stopColor="#0D1E2D" />
              <stop offset="100%" stopColor="#09131C" />
            </radialGradient>
            <linearGradient id="landGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#182634" />
              <stop offset="100%" stopColor="#101B26" />
            </linearGradient>
            <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.85" />
            </linearGradient>
          </defs>

          {/* Deep Ocean Base */}
          <rect width="1000" height="620" fill="url(#seaGlow)" />

          {/* Subtle Geospatial Grid */}
          <g stroke="rgba(148,163,184,0.07)" strokeWidth="1">
            {Array.from({ length: 12 }, (_, i) => (
              <line key={`vx-${i}`} x1={i * 90} y1={0} x2={i * 90} y2={620} />
            ))}
            {Array.from({ length: 8 }, (_, i) => (
              <line key={`hz-${i}`} x1={0} y1={i * 85} x2={1000} y2={i * 85} />
            ))}
          </g>

          {scope === 'banten' ? (
            <>
              {/* Banten Peninsula Landmass */}
              <path
                d="M 420 55 L 540 65 L 690 120 L 920 140 L 1000 180 L 1000 620 L 65 620 L 70 480 L 145 380 L 220 280 L 295 210 L 365 120 Z"
                fill="url(#landGrad)"
                stroke="rgba(56, 189, 248, 0.22)"
                strokeWidth="2"
              />
              {/* Bathymetry Coast Contour */}
              <path
                d="M 410 42 L 548 52 L 698 106 L 930 128 L 1000 165"
                fill="none"
                stroke="rgba(56, 189, 248, 0.12)"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />

              {/* Major Arteries: Tol Tangerang-Merak, Jl. Raya Anyer, Serang-Pandeglang */}
              <path
                d="M 355 152 Q 470 198 635 280 T 940 340"
                fill="none"
                stroke="rgba(148, 163, 184, 0.28)"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M 465 182 Q 360 250 245 255 T 120 495"
                fill="none"
                stroke="rgba(148, 163, 184, 0.2)"
                strokeWidth="2.5"
                strokeDasharray="5 5"
              />
              <path
                d="M 650 298 Q 620 420 540 530"
                fill="none"
                stroke="rgba(148, 163, 184, 0.2)"
                strokeWidth="2.5"
              />

              {/* Topographic Area Labels */}
              <g fill="rgba(148,163,184,0.45)" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif">
                <text x="415" y="95">SURALAYA · MERAK</text>
                <text x="200" y="245">ANYER</text>
                <text x="640" y="255">KOTA SERANG</text>
                <text x="770" y="295">CIRUAS</text>
                <text x="110" y="540">LABUAN · PANDEGLANG</text>
                <text x="790" y="560">LEBAK · RANGKASBITUNG</text>
              </g>
            </>
          ) : (
            <>
              {/* Java Corridor Landmass */}
              <path
                d="M 15 110 L 210 135 L 430 165 L 720 190 L 985 260 L 985 595 L 15 585 Z"
                fill="url(#landGrad)"
                stroke="rgba(56, 189, 248, 0.22)"
                strokeWidth="2"
              />
              <path
                d="M 62 125 Q 240 165 360 245 T 690 365 T 930 515"
                fill="none"
                stroke="rgba(148, 163, 184, 0.28)"
                strokeWidth="3"
                strokeDasharray="6 6"
              />
              <g fill="rgba(148,163,184,0.45)" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif">
                <text x="45" y="100">CILEGON HUB</text>
                <text x="165" y="210">JABODETABEK</text>
                <text x="345" y="455">TASIKMALAYA</text>
                <text x="890" y="470">SURABAYA</text>
              </g>
            </>
          )}

          {/* Active Route Lines from Store Hub to En-Route Vehicles */}
          {mappedPins
            .filter((p) => p.order.stage === 'dalam_pengiriman' || p.order.stage === 'siap_kirim')
            .slice(0, 8)
            .map(({ order, x, y }) => (
              <path
                key={`route-${order.id}`}
                d={`M ${hubPos.x} ${hubPos.y} Q ${(hubPos.x + x) / 2} ${
                  Math.min(hubPos.y, y) - 26
                } ${x} ${y}`}
                fill="none"
                stroke="rgba(56, 189, 248, 0.28)"
                strokeWidth="1.6"
                strokeDasharray="4 4"
              />
            ))}

          {/* Highlighted Route to Selected Order */}
          {selectedPos && (
            <path
              d={`M ${hubPos.x} ${hubPos.y} Q ${(hubPos.x + selectedPos.x) / 2} ${
                Math.min(hubPos.y, selectedPos.y) - 38
              } ${selectedPos.x} ${selectedPos.y}`}
              fill="none"
              stroke="url(#routeGrad)"
              strokeWidth="3"
            />
          )}
        </svg>

        {/* Interactive DOM Pins Layer over SVG */}
        <div className="absolute inset-0 pointer-events-none">
          {/* Central ST Cilegon Store Hub Pin */}
          <div
            style={{
              left: `${(hubPos.x / 1000) * 100}%`,
              top: `${(hubPos.y / 620) * 100}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
          >
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#C81E1E] text-white text-[11px] font-semibold shadow-md border border-white/25 whitespace-nowrap">
              <Truck className="w-3 h-3" />
              <span>ST Cilegon Hub</span>
            </div>
          </div>

          {/* Delivery Order Pins (Halora Pond-pin aesthetic) */}
          {mappedPins.map(({ order, x, y }) => {
            const style = STAGE_PIN_COLORS[order.stage];
            const isSelected = order.id === selectedOrderId;
            return (
              <button
                key={order.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectOrder(order);
                  setEditingPhoneFor(null);
                }}
                aria-label={`Pilih DO ${order.noDo} - ${order.customerName}`}
                style={{
                  left: `${(x / 1000) * 100}%`,
                  top: `${(y / 620) * 100}%`,
                }}
                className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium transition-all whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'z-30 bg-sky-500/40 text-white border border-sky-300 shadow-lg scale-105'
                    : `z-10 bg-[#0B141D]/90 text-slate-200 border ${style.ring} hover:border-sky-300/70 hover:z-20`
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${style.dot} shrink-0`} />
                <span className="font-mono text-[10px] text-slate-200">
                  {order.noDo.slice(0, 10)}
                </span>
                {!compact && isSelected && (
                  <span className={`text-[10px] ${style.text}`}>
                    · {order.koli}K
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom-Left Map Legend */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-xl bg-[#0B141D]/90 border border-white/10 text-[11px] text-slate-300">
        {STAGE_ORDER.map((st) => (
          <span key={st} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className={`w-2 h-2 rounded-full ${STAGE_PIN_COLORS[st].dot}`} />
            <span>{STAGE_SHORT_LABELS[st]}</span>
          </span>
        ))}
      </div>

      {/* Bottom-Right Map Zoom Controls */}
      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 p-1 rounded-xl bg-[#0B141D]/90 border border-white/10">
        <button
          type="button"
          aria-label="Perbesar Peta"
          onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Perkecil Peta"
          onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.25).toFixed(2))))}
          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Reset Posisi Peta"
          onClick={resetViewport}
          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Floating Glass Inspector Card (matching Halora Pond 04 popup at Video 2 00:05!) */}
      {selectedOrder && (
        <div
          data-testid="map-inspector-card"
          className="absolute right-3 top-14 z-30 w-[278px] max-w-[calc(100%-1.5rem)] rounded-2xl bg-[#101C28]/92 backdrop-blur-md border border-white/15 p-3.5 shadow-2xl text-slate-100"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    STAGE_PIN_COLORS[selectedOrder.stage].text
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      STAGE_PIN_COLORS[selectedOrder.stage].dot
                    }`}
                  />
                  {STAGE_LABELS[selectedOrder.stage]}
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-slate-400">{selectedOrder.noRt}</span>
              </div>
              <h3 className="mt-1 text-base font-display font-bold text-white leading-snug">
                {selectedOrder.customerName}
              </h3>
              <p className="text-xs font-mono text-sky-300 mt-0.5">
                {selectedOrder.noDo}
              </p>
            </div>
            <button
              type="button"
              aria-label="Tutup detail DO"
              onClick={() => onSelectOrder(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Koli & Distance Readout */}
          <div className="mt-3 grid grid-cols-3 gap-2 py-2.5 border-y border-white/10 text-xs tabular-nums">
            <div>
              <span className="text-slate-400 block text-[11px]">Jumlah</span>
              <span className="font-mono font-semibold text-white text-sm">
                {selectedOrder.koli} Koli
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Jarak</span>
              <span className="font-mono font-semibold text-white text-sm">
                {selectedOrder.distanceKm} km
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Estimasi</span>
              <span className="font-mono font-semibold text-white text-sm">
                ±{selectedOrder.etaMinutes} mnt
              </span>
            </div>
          </div>

          <p className="mt-2.5 text-xs text-slate-300 leading-relaxed line-clamp-2">
            <MapPin className="w-3.5 h-3.5 inline mr-1 text-sky-400 -mt-0.5" />
            {selectedOrder.address}
          </p>

          {/* WhatsApp Phone Inline Input */}
          <div className="mt-3 flex items-center gap-2">
            {editingPhoneFor === selectedOrder.id ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusyId(selectedOrder.id);
                  await onUpdatePhone(selectedOrder, phoneDraft);
                  setEditingPhoneFor(null);
                  setBusyId(null);
                }}
                className="flex items-center gap-1.5 w-full"
              >
                <input
                  type="tel"
                  value={phoneDraft}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  aria-label="Nomor WhatsApp Customer"
                  className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded-lg bg-[#09121A] border border-white/15 text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={busyId === selectedOrder.id}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  Simpan
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingPhoneFor(selectedOrder.id);
                  setPhoneDraft(selectedOrder.phone || '');
                }}
                className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-sky-300 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-mono">
                  {selectedOrder.phone || 'Tambah No. WA Customer'}
                </span>
              </button>
            )}
          </div>

          {/* Primary Action Buttons */}
          <div className="mt-3.5 flex flex-col gap-2">
            {selectedOrder.stage !== 'diterima' ? (
              <button
                type="button"
                disabled={busyId === selectedOrder.id}
                onClick={async () => {
                  setBusyId(selectedOrder.id);
                  await onAdvanceStage(
                    selectedOrder,
                    getNextStage(selectedOrder.stage)
                  );
                  setBusyId(null);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>
                  Lanjut ke {STAGE_LABELS[getNextStage(selectedOrder.stage)]}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Barang Sudah Diterima Customer</span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyId === selectedOrder.id}
                onClick={async () => {
                  setBusyId(selectedOrder.id);
                  await onSendWhatsApp(selectedOrder, selectedOrder.phone);
                  setBusyId(null);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/30 transition-colors cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Notif WA Otomatis</span>
              </button>
              <a
                href={buildWaMeUrl(
                  selectedOrder.phone,
                  buildWhatsAppMessage(selectedOrder, selectedOrder.stage)
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-medium rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 whitespace-nowrap"
              >
                Buka WA
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
