import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  LocateFixed,
  Navigation,
  RefreshCw,
  ShieldAlert,
  Store,
  XCircle,
} from 'lucide-react';
import type { SantaAnitaBusiness, WeatherTelemetry } from '../types/climate';

const SANTA_ANITA_CENTER = { lat: -12.0453, lng: -76.9717 };
const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

interface SantaAnitaMapProps {
  weather: WeatherTelemetry | null;
  simulateDisaster: boolean;
}

type StatusFilter = 'all' | 'open' | 'closed' | 'weather-safe';
type CategoryFilter = 'all' | 'food' | 'health' | 'shopping' | 'parks';

function MapCameraController({ target }: { target: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (map && target) {
      map.panTo(target);
    }
  }, [map, target]);
  return null;
}

function BusinessMarker({
  business,
  isSelected,
  onSelect,
  onClose,
}: {
  business: SantaAnitaBusiness;
  isSelected: boolean;
  onSelect: () => void;
  onClose: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const pinColors = useMemo(() => {
    if (business.openNow === false || business.businessStatus !== 'OPERATIONAL') {
      return { background: '#DC2626', borderColor: '#991B1B', glyphColor: '#FFFFFF' };
    }
    if (business.weatherImpact === 'affected' || business.weatherImpact === 'caution') {
      return { background: '#D97706', borderColor: '#92400E', glyphColor: '#FFFFFF' };
    }
    return { background: '#16A34A', borderColor: '#166534', glyphColor: '#FFFFFF' };
  }, [business.openNow, business.businessStatus, business.weatherImpact]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={business.location}
        title={business.name}
        onClick={onSelect}
      >
        <Pin
          background={pinColors.background}
          borderColor={pinColors.borderColor}
          glyphColor={pinColors.glyphColor}
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose} maxWidth={270}>
          <div className="p-1 text-slate-900 space-y-1.5">
            <p className="text-sm font-semibold leading-snug">{business.name}</p>
            <p className="text-xs text-slate-600">{business.primaryTypeLabel}</p>
            <p className="text-xs text-slate-500">{business.address}</p>
            <div className="pt-1 flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span
                className={
                  business.openNow === false ? 'text-red-600' : 'text-emerald-700'
                }
              >
                {business.openNow === true
                  ? 'Abierto ahora'
                  : business.openNow === false
                  ? 'Cerrado ahora'
                  : 'Horario no confirmado'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-700 font-medium">{business.weatherNote}</span>
            </div>
            {business.googleMapsUri && (
              <a
                href={business.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-blue-600 hover:underline"
              >
                Abrir en Google Maps
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function SantaAnitaMap({ weather, simulateDisaster }: SantaAnitaMapProps) {
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLabel, setLocationLabel] = useState('Óvalo Santa Anita (referencia)');
  const [cameraTarget, setCameraTarget] = useState<{ lat: number; lng: number } | null>(null);
  const [businesses, setBusinesses] = useState<SantaAnitaBusiness[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const hasSevereAlert = simulateDisaster || (weather?.alerts?.length ?? 0) > 0;

  const fetchBusinesses = useCallback(
    async (center: { lat: number; lng: number }, cat: CategoryFilter) => {
      setLoadingPlaces(true);
      setPlacesError(null);
      try {
        const res = await fetch('/api/places/santa-anita', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lat: center.lat,
            lng: center.lng,
            category: cat,
            rainPercent: weather?.rainPercent ?? 10,
            heatPercent: weather?.heatPercent ?? 45,
            hasSevereAlert,
          }),
        });

        const data = await res.json();
        if (res.status === 429 || data?.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setPlacesError('Se alcanzó la cuota diaria de consultas de lugares.');
          setBusinesses([]);
          return;
        }

        if (!res.ok) {
          throw new Error(data?.error || 'No se pudieron cargar negocios cercanos.');
        }

        setBusinesses(Array.isArray(data.places) ? data.places : []);
      } catch (err) {
        setPlacesError(
          err instanceof Error ? err.message : 'Error al consultar negocios en Santa Anita.'
        );
      } finally {
        setLoadingPlaces(false);
      }
    },
    [weather?.rainPercent, weather?.heatPercent, hasSevereAlert]
  );

  useEffect(() => {
    const searchCenter = userLocation || SANTA_ANITA_CENTER;
    fetchBusinesses(searchCenter, categoryFilter);
  }, [userLocation, categoryFilter, fetchBusinesses]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocationLabel('Óvalo Santa Anita (GPS no disponible en navegador)');
      setUserLocation(SANTA_ANITA_CENTER);
      setCameraTarget(SANTA_ANITA_CENTER);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        // Keep map focused in Santa Anita if user is testing remotely, or show actual coords
        const distApprox =
          Math.abs(coords.lat - SANTA_ANITA_CENTER.lat) +
          Math.abs(coords.lng - SANTA_ANITA_CENTER.lng);
        if (distApprox > 0.25) {
          setLocationLabel('Ubicación detectada · Vista centrada en Santa Anita');
          setUserLocation(SANTA_ANITA_CENTER);
          setCameraTarget(SANTA_ANITA_CENTER);
        } else {
          setLocationLabel('Tu ubicación GPS actual en Santa Anita');
          setUserLocation(coords);
          setCameraTarget(coords);
        }
        setLocating(false);
      },
      () => {
        setLocationLabel('Óvalo Santa Anita (permiso GPS no concedido)');
        setUserLocation(SANTA_ANITA_CENTER);
        setCameraTarget(SANTA_ANITA_CENTER);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const filteredBusinesses = useMemo(() => {
    return businesses.filter((b) => {
      if (statusFilter === 'open') return b.openNow === true;
      if (statusFilter === 'closed') return b.openNow === false;
      if (statusFilter === 'weather-safe') {
        return b.openNow !== false && (b.weatherImpact === 'optimal' || b.weatherImpact === 'sheltered');
      }
      return true;
    });
  }, [businesses, statusFilter]);

  const counts = useMemo(() => {
    let open = 0;
    let closed = 0;
    let safe = 0;
    for (const b of businesses) {
      if (b.openNow === true) open += 1;
      if (b.openNow === false) closed += 1;
      if (b.openNow !== false && (b.weatherImpact === 'optimal' || b.weatherImpact === 'sheltered')) {
        safe += 1;
      }
    }
    return { open, closed, safe, total: businesses.length };
  }, [businesses]);

  return (
    <div className="space-y-6">
      {/* Map Controls & Weather Impact Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Mapa interactivo de Santa Anita
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {locationLabel} · <span className="font-mono tabular-nums">{counts.open}</span> abiertos ·{' '}
            <span className="font-mono tabular-nums">{counts.closed}</span> cerrados
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            {locating ? 'Ubicando...' : 'Dónde estoy'}
          </button>

          <button
            type="button"
            onClick={() => fetchBusinesses(userLocation || SANTA_ANITA_CENTER, categoryFilter)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingPlaces ? 'animate-spin' : ''}`} aria-hidden="true" />
            Actualizar locales
          </button>
        </div>
      </div>

      {/* Category & Open/Weather Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filtrar por estado"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90 p-1"
        >
          {(
            [
              { id: 'all', label: `Todos (${counts.total})` },
              { id: 'open', label: `Abiertos (${counts.open})` },
              { id: 'closed', label: `Cerrados (${counts.closed})` },
              { id: 'weather-safe', label: `Aptos por clima (${counts.safe})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label="Filtrar por rubro"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90 p-1"
        >
          {(
            [
              { id: 'all', label: 'Todos los rubros' },
              { id: 'food', label: 'Comida y Cafés' },
              { id: 'health', label: 'Farmacias y Salud' },
              { id: 'shopping', label: 'Tiendas y Centros' },
              { id: 'parks', label: 'Parques y Plazas' },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                categoryFilter === cat.id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Google Map + Business List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Map Canvas */}
        <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 h-[440px] lg:h-[540px] relative">
          {MAPS_API_KEY ? (
            <APIProvider apiKey={MAPS_API_KEY} language="es" region="PE">
              <GoogleMap
                defaultCenter={SANTA_ANITA_CENTER}
                defaultZoom={15}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                <MapCameraController target={cameraTarget} />

                {/* Current User / Reference Marker */}
                <AdvancedMarker
                  position={userLocation || SANTA_ANITA_CENTER}
                  title="Tu ubicación en Santa Anita"
                >
                  <div className="flex flex-col items-center">
                    <div className="rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white shadow-md whitespace-nowrap">
                      Estás aquí
                    </div>
                    <div className="mt-1 h-4 w-4 rounded-full border-2 border-white bg-blue-600 shadow-md" />
                  </div>
                </AdvancedMarker>

                {filteredBusinesses.map((biz) => (
                  <BusinessMarker
                    key={biz.id}
                    business={biz}
                    isSelected={selectedId === biz.id}
                    onSelect={() => {
                      setSelectedId(biz.id);
                      setCameraTarget(biz.location);
                    }}
                    onClose={() => setSelectedId(null)}
                  />
                ))}
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-500">
              Mapa de Google Maps esperando clave de configuración.
            </div>
          )}

          {/* Legend overlay */}
          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-lg bg-white/95 dark:bg-slate-950/95 px-3 py-2 text-[11px] font-medium text-slate-700 dark:text-slate-200 shadow-sm border border-slate-200/80 dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
              Abierto
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" aria-hidden="true" />
              Precaución por clima
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
              Cerrado
            </span>
          </div>
        </div>

        {/* Business Directory List */}
        <div className="lg:col-span-5 flex flex-col rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 h-[440px] lg:h-[540px]">
          <div className="border-b border-slate-100 dark:border-slate-800 px-5 py-3.5 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Negocios en Santa Anita ({filteredBusinesses.length})
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {hasSevereAlert
                ? 'Alerta activa'
                : (weather?.rainPercent ?? 0) >= 55
                ? 'Clima lluvioso'
                : 'Clima estable'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {loadingPlaces && (
              <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Consultando negocios cercanos en Santa Anita...
              </div>
            )}

            {!loadingPlaces && placesError && (
              <div className="p-6 text-center text-sm text-red-600 dark:text-red-400">
                {placesError}
              </div>
            )}

            {!loadingPlaces && !placesError && filteredBusinesses.length === 0 && (
              <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No hay negocios que coincidan con este filtro. Prueba seleccionando "Todos".
              </div>
            )}

            {!loadingPlaces &&
              filteredBusinesses.map((biz) => {
                const selected = selectedId === biz.id;
                return (
                  <button
                    key={biz.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(biz.id);
                      setCameraTarget(biz.location);
                    }}
                    className={`w-full text-left px-5 py-3.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                      selected ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {biz.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {biz.primaryTypeLabel} · {biz.address}
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                          biz.openNow === true
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : biz.openNow === false
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {biz.openNow === true ? (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : biz.openNow === false ? (
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {biz.openNow === true
                          ? 'Abierto'
                          : biz.openNow === false
                          ? 'Cerrado'
                          : 'Consultar'}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          biz.weatherImpact === 'affected'
                            ? 'text-red-600 dark:text-red-400'
                            : biz.weatherImpact === 'caution'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {biz.weatherImpact === 'affected' || biz.weatherImpact === 'caution' ? (
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : biz.weatherImpact === 'sheltered' ? (
                          <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {biz.weatherNote}
                      </span>

                      {typeof biz.rating === 'number' && (
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          ★ {biz.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
