/// <reference types="google.maps" />
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  APILoadingStatus,
  AdvancedMarker,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  CheckCircle2,
  Layers,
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
  readOnly?: boolean;
}

const STAGE_PIN_COLORS: Record<
  DOStage,
  { dot: string; ring: string; label: string; text: string; hex: string }
> = {
  persiapan: {
    dot: 'bg-amber-400',
    ring: 'border-amber-400/60',
    label: 'Persiapan',
    text: 'text-amber-300',
    hex: '#FBBF24',
  },
  siap_kirim: {
    dot: 'bg-sky-400',
    ring: 'border-sky-400/60',
    label: 'Siap Kirim',
    text: 'text-sky-300',
    hex: '#38BDF8',
  },
  dalam_pengiriman: {
    dot: 'bg-cyan-300',
    ring: 'border-cyan-300/70',
    label: 'Dikirim',
    text: 'text-cyan-200',
    hex: '#22D3EE',
  },
  diterima: {
    dot: 'bg-emerald-400',
    ring: 'border-emerald-400/60',
    label: 'Diterima',
    text: 'text-emerald-300',
    hex: '#34D399',
  },
};

type MapScope = 'banten' | 'jawa';
type GoogleMapStyleId = 'roadmap' | 'hybrid' | 'terrain';

const SCOPE_VIEW: Record<
  MapScope,
  { center: google.maps.LatLngLiteral; zoom: number }
> = {
  banten: {
    center: { lat: -6.085, lng: 106.105 },
    zoom: 11,
  },
  jawa: {
    center: { lat: -6.72, lng: 108.45 },
    zoom: 7,
  },
};

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

interface RouteMetrics {
  orderId: string;
  distanceKm: number;
  etaMinutes: number;
}

function SelectedOrderRouteLayer({
  originLat,
  originLng,
  destLat,
  destLng,
  orderId,
  onRouteMetrics,
}: {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  orderId: string;
  onRouteMetrics: (metrics: RouteMetrics | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);

  const onMetricsRef = useRef(onRouteMetrics);
  onMetricsRef.current = onRouteMetrics;

  useEffect(() => {
    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${originLat},${originLng}->${destLat},${destLng}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        if (!routes || routes.length === 0) {
          onMetricsRef.current(null);
          return;
        }
        const route = routes[0];
        const newPolylines = route.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#1D4ED8',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (route.viewport) {
          map.fitBounds(route.viewport, 68);
        }

        const meters =
          typeof route.distanceMeters === 'number' ? route.distanceMeters : 0;
        const millis =
          typeof route.durationMillis === 'number' ? route.durationMillis : 0;
        if (meters > 0 && millis > 0) {
          onMetricsRef.current({
            orderId,
            distanceKm: Number((meters / 1000).toFixed(1)),
            etaMinutes: Math.max(5, Math.round(millis / 60000)),
          });
        }
      })
      .catch(() => {
        if (cancelled) return;
        // Latch failed key so identical inputs never auto-retry
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onMetricsRef.current(null);
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originLat, originLng, destLat, destLng, orderId]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function MapViewportControls({ scope }: { scope: MapScope }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const target = SCOPE_VIEW[scope];
    map.panTo(target.center);
    map.setZoom(target.zoom);
  }, [map, scope]);

  const zoomBy = (delta: number) => {
    if (!map) return;
    const current = map.getZoom() ?? 11;
    map.setZoom(Math.max(5, Math.min(19, current + delta)));
  };

  const resetViewport = () => {
    if (!map) return;
    const target = SCOPE_VIEW[scope];
    map.panTo(target.center);
    map.setZoom(target.zoom);
  };

  return (
    <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 p-1 rounded-xl bg-[#0B141D]/90 border border-white/15 shadow-lg">
      <button
        type="button"
        aria-label="Perbesar Peta"
        onClick={() => zoomBy(1)}
        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Perkecil Peta"
        onClick={() => zoomBy(-1)}
        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        aria-label="Reset Posisi Peta"
        onClick={resetViewport}
        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>
    </div>
  );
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
  readOnly = false,
}: InteractiveRouteMapProps) {
  const [scope, setScope] = useState<MapScope>('banten');
  const [mapTypeId, setMapTypeId] = useState<GoogleMapStyleId>('roadmap');
  const [phoneDraft, setPhoneDraft] = useState('');
  const [editingPhoneFor, setEditingPhoneFor] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);

  const loadingStatus = useApiLoadingStatus();
  const hasMapsKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  const filteredOrders = useMemo(() => {
    const base =
      stageFilter === 'all'
        ? orders
        : orders.filter((o) => o.stage === stageFilter);
    const prioritized = [...base].sort((a, b) => {
      if (a.id === selectedOrderId) return -1;
      if (b.id === selectedOrderId) return 1;
      const weight = (s: DOStage) =>
        s === 'dalam_pengiriman'
          ? 0
          : s === 'siap_kirim'
            ? 1
            : s === 'persiapan'
              ? 2
              : 3;
      return weight(a.stage) - weight(b.stage);
    });
    return prioritized.slice(0, 32);
  }, [orders, stageFilter, selectedOrderId]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const activeMetrics =
    selectedOrder && routeMetrics?.orderId === selectedOrder.id
      ? routeMetrics
      : null;

  return (
    <div
      className="relative w-full h-full min-h-[380px] rounded-2xl overflow-hidden bg-[#0E1A24] border border-white/10 select-none"
      data-testid="interactive-route-map"
    >
      {/* Top Map Toolbar: Scope, Map Style (Roadmap/Satellite/Terrain) & Stage Layer Filter */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B141D]/90 border border-white/15 shadow-lg">
            <button
              type="button"
              onClick={() => setScope('banten')}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'banten'
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Banten &amp; Cilegon
            </button>
            <button
              type="button"
              onClick={() => setScope('jawa')}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'jawa'
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/30'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Jawa &amp; Ekspedisi
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B141D]/90 border border-white/15 shadow-lg">
            <Layers className="w-3.5 h-3.5 text-sky-300 ml-1.5 mr-0.5" />
            {(
              [
                { id: 'roadmap', label: 'Peta' },
                { id: 'hybrid', label: 'Satelit' },
                { id: 'terrain', label: 'Medan' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setMapTypeId(mode.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mapTypeId === mode.id
                    ? 'bg-white text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stage Layer Filter */}
        <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl bg-[#0B141D]/90 border border-white/15 shadow-lg overflow-x-auto max-w-full">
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
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {st === 'all' ? 'Semua' : STAGE_SHORT_LABELS[st]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Real Google Maps Canvas */}
      {!hasMapsKey ||
      loadingStatus === APILoadingStatus.AUTH_FAILURE ||
      loadingStatus === APILoadingStatus.FAILED ? (
        <div className="w-full h-full min-h-[380px] flex flex-col items-center justify-center p-6 text-center bg-[#0D1A26]">
          <MapPin className="w-8 h-8 text-sky-400 mb-2" />
          <p className="text-sm font-display font-semibold text-white">
            Google Maps Sedang Tidak Tersedia
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-md">
            Pastikan kunci API Google Maps aktif dan kuota tersedia. Anda tetap dapat memilih DO dari daftar antrean di samping.
          </p>
        </div>
      ) : (
        <div className="w-full h-full min-h-[380px]">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={SCOPE_VIEW.banten.center}
            defaultZoom={SCOPE_VIEW.banten.zoom}
            mapTypeId={mapTypeId}
            gestureHandling="greedy"
            disableDefaultUI
            clickableIcons={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {/* Central ST Cilegon Store Hub AdvancedMarker */}
            <AdvancedMarker
              position={{ lat: STORE_HUB.lat, lng: STORE_HUB.lng }}
              title={STORE_HUB.name}
              zIndex={40}
            >
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#13447C] text-white text-[11px] font-semibold shadow-lg border-2 border-white whitespace-nowrap">
                <Truck className="w-3.5 h-3.5 text-amber-300" />
                <span>ST Cilegon Hub</span>
              </div>
            </AdvancedMarker>

            {/* Delivery Order Markers */}
            {filteredOrders.map((order) => {
              const style = STAGE_PIN_COLORS[order.stage];
              const isSelected = order.id === selectedOrderId;
              return (
                <AdvancedMarker
                  key={order.id}
                  position={{ lat: order.lat, lng: order.lng }}
                  title={`${order.noDo} — ${order.customerName}`}
                  zIndex={isSelected ? 50 : 20}
                  onClick={() => {
                    onSelectOrder(order);
                    setEditingPhoneFor(null);
                  }}
                >
                  <div
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium transition-transform whitespace-nowrap shadow-md cursor-pointer ${
                      isSelected
                        ? 'bg-[#13447C] text-white border-2 border-sky-300 scale-110 shadow-xl'
                        : `bg-[#0B141D]/92 text-slate-100 border ${style.ring} hover:border-sky-300`
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${style.dot} shrink-0`}
                    />
                    <span className="font-mono text-[10px]">
                      {order.noDo.slice(0, 10)}
                    </span>
                    {!compact && isSelected && (
                      <span className={`text-[10px] ${style.text}`}>
                        · {order.koli}K
                      </span>
                    )}
                  </div>
                </AdvancedMarker>
              );
            })}

            {/* Real Google Routes API Polyline for Selected Delivery Order */}
            {selectedOrder && (
              <SelectedOrderRouteLayer
                originLat={STORE_HUB.lat}
                originLng={STORE_HUB.lng}
                destLat={selectedOrder.lat}
                destLng={selectedOrder.lng}
                orderId={selectedOrder.id}
                onRouteMetrics={setRouteMetrics}
              />
            )}

            <MapViewportControls scope={scope} />
          </GoogleMap>
        </div>
      )}

      {/* Bottom-Left Map Legend */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-xl bg-[#0B141D]/90 border border-white/15 shadow-lg text-[11px] text-slate-200">
        {STAGE_ORDER.map((st) => (
          <span
            key={st}
            className="inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span
              className={`w-2 h-2 rounded-full ${STAGE_PIN_COLORS[st].dot}`}
            />
            <span>{STAGE_SHORT_LABELS[st]}</span>
          </span>
        ))}
      </div>

      {/* Floating Glass Inspector Card */}
      {selectedOrder && (
        <div
          data-testid="map-inspector-card"
          className="absolute right-3 top-14 z-30 w-[282px] max-w-[calc(100%-1.5rem)] rounded-2xl bg-[#101C28]/92 backdrop-blur-md border border-white/15 p-3.5 shadow-2xl text-slate-100"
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
                <span className="font-mono text-slate-400">
                  {selectedOrder.noRt}
                </span>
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

          {/* Koli & Distance Readout (upgraded with Google Routes distance/duration when ready) */}
          <div className="mt-3 grid grid-cols-3 gap-2 py-2.5 border-y border-white/10 text-xs tabular-nums">
            <div>
              <span className="text-slate-400 block text-[11px]">Jumlah</span>
              <span className="font-mono font-semibold text-white text-sm">
                {selectedOrder.koli} Koli
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">
                {activeMetrics ? 'Rute Jalan' : 'Jarak'}
              </span>
              <span className="font-mono font-semibold text-white text-sm">
                {activeMetrics
                  ? activeMetrics.distanceKm
                  : selectedOrder.distanceKm}{' '}
                km
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Estimasi</span>
              <span className="font-mono font-semibold text-white text-sm">
                ±
                {activeMetrics
                  ? activeMetrics.etaMinutes
                  : selectedOrder.etaMinutes}{' '}
                mnt
              </span>
            </div>
          </div>

          <p className="mt-2.5 text-xs text-slate-300 leading-relaxed line-clamp-2">
            <MapPin className="w-3.5 h-3.5 inline mr-1 text-sky-400 -mt-0.5" />
            {selectedOrder.address}
          </p>

          {!readOnly && (
            <>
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
            </>
          )}
        </div>
      )}
    </div>
  );
}
